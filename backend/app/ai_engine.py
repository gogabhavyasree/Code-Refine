"""Groq AI integration for CodeRefine code review and optimization."""

import json
import logging
import os
import re
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from groq import APIError, AuthenticationError, BadRequestError, Groq, RateLimitError

from .embeddings import EmbeddingError
from .vector_store import VectorStoreError, retrieve_relevant_docs

logger = logging.getLogger(__name__)
DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b"
FALLBACK_GROQ_MODELS = ("openai/gpt-oss-20b", "qwen/qwen3.8-27b")
MAX_RATE_LIMIT_ATTEMPTS = 3
BACKOFF_BASE_SECONDS = 1.0
ENV_PATH = Path(__file__).resolve().parent.parent / ".env"


class GroqConfigurationError(Exception):
    """Raised when GROQ_API_KEY is missing or unconfigured."""


class GroqServiceError(Exception):
    """Raised when the Groq API call fails or returns invalid output."""


class GroqRateLimitError(GroqServiceError):
    """Raised when Groq AI returns 429 rate limits after retries and fallbacks."""

    def __init__(self, message: str, retry_after: Optional[int] = None) -> None:
        super().__init__(message)
        self.retry_after = retry_after


def _reload_env() -> None:
    if ENV_PATH.exists():
        load_dotenv(dotenv_path=ENV_PATH, override=True)


def is_groq_configured() -> bool:
    _reload_env()
    api_key = (os.getenv("GROQ_API_KEY") or "").strip()
    return bool(api_key and api_key != "your_groq_api_key_here")


def get_groq_model() -> str:
    _reload_env()
    return (os.getenv("GROQ_MODEL") or DEFAULT_GROQ_MODEL).strip() or DEFAULT_GROQ_MODEL


def _get_client() -> Groq:
    _reload_env()
    api_key = (os.getenv("GROQ_API_KEY") or "").strip()
    if not api_key or api_key == "your_groq_api_key_here":
        raise GroqConfigurationError(
            "GROQ_API_KEY is not configured. Add your Groq API key to backend/.env and try again."
        )
    return Groq(api_key=api_key)


def _strip_code_fences(text: str) -> str:
    stripped = (text or "").strip()
    if stripped.startswith("```"):
        stripped = re.sub(r"^```[a-zA-Z0-9_-]*\s*", "", stripped, count=1)
        stripped = re.sub(r"\s*```$", "", stripped, count=1)
    return stripped.strip()


def _try_parse_json_dict(candidate: str) -> Optional[Dict[str, Any]]:
    if not candidate:
        return None
    attempts = [
        candidate,
        re.sub(r",\s*([}\]])", r"\1", candidate),
    ]
    for text in attempts:
        for strict_mode in (True, False):
            try:
                parsed = json.loads(text, strict=strict_mode)
                if isinstance(parsed, dict):
                    return parsed
            except json.JSONDecodeError:
                pass
    return None


def _extract_json_object(raw_text: str) -> Dict[str, Any]:
    cleaned = _strip_code_fences(raw_text)
    if not cleaned:
        raise GroqServiceError("Groq AI returned an empty response.")

    parsed = _try_parse_json_dict(cleaned)
    if parsed is not None:
        return parsed

    first_brace = cleaned.find("{")
    if first_brace != -1:
        sliced = cleaned[first_brace:]
        for strict_mode in (True, False):
            try:
                decoder = json.JSONDecoder(strict=strict_mode)
                obj, _ = decoder.raw_decode(sliced)
                if isinstance(obj, dict):
                    return obj
            except json.JSONDecodeError:
                pass

    match = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if match:
        parsed = _try_parse_json_dict(match.group(0))
        if parsed is not None:
            return parsed

    raise GroqServiceError("Groq AI returned a response that could not be parsed as JSON.")


def _extract_failed_generation(exc: BadRequestError) -> str:
    body = getattr(exc, "body", None)
    if isinstance(body, dict):
        err = body.get("error") if isinstance(body.get("error"), dict) else body
        fg = err.get("failed_generation")
        if isinstance(fg, str):
            return fg
    return ""


def _format_groq_error(exc: APIError) -> str:
    body = getattr(exc, "body", None)
    if isinstance(body, dict):
        err = body.get("error") if isinstance(body.get("error"), dict) else body
        msg = err.get("message")
        if isinstance(msg, str) and msg.strip():
            return f"Groq AI API error: {msg.strip()}"
    return f"Groq AI API error: {getattr(exc, 'message', str(exc))}"


def _normalize_issue_list(items: Any) -> List[Dict[str, Any]]:
    if not isinstance(items, list):
        return []
    normalized: List[Dict[str, Any]] = []
    for item in items:
        if isinstance(item, str) and item.strip():
            normalized.append({"title": item.strip(), "description": ""})
        elif isinstance(item, dict):
            title = str(
                item.get("title")
                or item.get("issue")
                or item.get("message")
                or "Code Finding"
            ).strip()
            desc = str(
                item.get("description") or item.get("suggestion") or item.get("details") or ""
            ).strip()
            entry: Dict[str, Any] = {"title": title, "description": desc}
            if item.get("line") is not None:
                entry["line"] = item.get("line")
            if item.get("severity"):
                entry["severity"] = str(item.get("severity")).lower()
            normalized.append(entry)
    return normalized


def _merge_unique_findings(
    ai_items: List[Dict[str, Any]],
    static_items: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    merged = list(ai_items)
    seen = {
        (item.get("title", "").lower(), item.get("line"))
        for item in merged
    }
    for s_item in static_items:
        key = (s_item.get("title", "").lower(), s_item.get("line"))
        if key not in seen:
            merged.append(s_item)
            seen.add(key)
    return merged


def _retrieve_rag_context(
    *,
    code: str,
    language: str,
    static_report: Dict[str, Any],
    analysis_options: Optional[List[str]] = None,
    top_k: int = 2,
) -> List[Dict[str, Any]]:
    """Query ChromaDB for programming guidelines relevant to the submitted code."""
    static_titles: List[str] = []
    for key in (
        "syntax_logical_errors",
        "security_vulnerabilities",
        "duplicate_code",
        "quality_issues",
    ):
        for item in static_report.get(key, []) or []:
            if isinstance(item, dict) and item.get("title"):
                static_titles.append(str(item["title"]))

    query_parts = [f"Language: {language}"]
    if analysis_options:
        query_parts.append(f"Focus areas: {', '.join(analysis_options)}")
    if static_titles:
        query_parts.append(f"Detected signals: {', '.join(static_titles[:8])}")
    query_parts.append(f"Code snippet:\n{code[:1500]}")

    query_text = "\n".join(query_parts)

    try:
        return retrieve_relevant_docs(query_text, language=language, top_k=top_k)
    except (EmbeddingError, VectorStoreError) as exc:
        logger.warning("RAG retrieval skipped due to vector store error: %s", exc)
        return []


def _format_rag_context(rag_docs: List[Dict[str, Any]]) -> str:
    if not rag_docs:
        return "No external guideline chunks retrieved (knowledge base empty or unavailable)."

    blocks: List[str] = []
    for idx, doc in enumerate(rag_docs, start=1):
        source = doc.get("source") or "knowledge_base"
        section = doc.get("section") or "General"
        content = (doc.get("content") or "").strip()
        if len(content) > 650:
            content = f"{content[:650].rstrip()}..."
        blocks.append(f"[{idx}] Source: {source} | Section: {section}\n{content}")
    return "\n\n".join(blocks)


def _compact_static_context(static_report: Dict[str, Any]) -> str:
    compact = {
        k: v
        for k, v in (static_report or {}).items()
        if v not in (None, [], {}, "")
    }
    return json.dumps(compact, separators=(",", ":"))


def _extract_retry_after_seconds(exc: RateLimitError) -> Optional[float]:
    response = getattr(exc, "response", None)
    headers = getattr(response, "headers", None) if response is not None else None
    if headers:
        retry_after = headers.get("retry-after") or headers.get("x-ratelimit-reset-tokens")
        if retry_after:
            match = re.search(r"(\d+(?:\.\d+)?)\s*(ms|s|m)?", str(retry_after), re.IGNORECASE)
            if match:
                val = float(match.group(1))
                unit = (match.group(2) or "s").lower()
                if unit == "ms":
                    return val / 1000.0
                if unit == "m":
                    return val * 60.0
                return val

    msg_match = re.search(
        r"try again in\s+(\d+(?:\.\d+)?)\s*(ms|s|m)",
        str(exc),
        re.IGNORECASE,
    )
    if msg_match:
        val = float(msg_match.group(1))
        unit = msg_match.group(2).lower()
        if unit == "ms":
            return val / 1000.0
        if unit == "m":
            return val * 60.0
        return val
    return None


def _summarize_rag_references(rag_docs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    return [
        {
            "source": doc.get("source", ""),
            "section": doc.get("section", ""),
            "language": doc.get("language", ""),
            "distance": doc.get("distance"),
        }
        for doc in rag_docs
    ]


def _call_single_model_json(
    client: Groq,
    model: str,
    system_prompt: str,
    user_prompt: str,
) -> Dict[str, Any]:
    def _invoke(use_json_mode: bool, extra_instruction: str = "") -> str:
        sys_msg = (
            f"{system_prompt} {extra_instruction}".strip()
            if extra_instruction
            else system_prompt
        )
        kwargs: Dict[str, Any] = {
            "model": model,
            "temperature": 0.1,
            "max_completion_tokens": 2500,
            "messages": [
                {"role": "system", "content": sys_msg},
                {"role": "user", "content": user_prompt},
            ],
        }
        if model.startswith("openai/gpt-oss"):
            kwargs["reasoning_effort"] = "low"
        if use_json_mode:
            kwargs["response_format"] = {"type": "json_object"}
        completion = client.chat.completions.create(**kwargs)
        return completion.choices[0].message.content if completion.choices else ""

    try:
        content = _invoke(use_json_mode=True)
        try:
            return _extract_json_object(content or "")
        except GroqServiceError:
            retry_content = _invoke(
                use_json_mode=False,
                extra_instruction=(
                    "Output ONLY one valid JSON object. Properly escape all double quotes "
                    "and newlines inside string values, and do not wrap in markdown."
                ),
            )
            return _extract_json_object(retry_content or "")
    except BadRequestError as exc:
        failed_gen = _extract_failed_generation(exc)
        if failed_gen:
            recovered = _try_parse_json_dict(_strip_code_fences(failed_gen))
            if recovered is not None:
                logger.info("Recovered JSON from Groq failed_generation payload.")
                return recovered

        logger.warning(
            "Groq strict JSON validation failed on %s (%s); retrying without response_format.",
            model,
            _format_groq_error(exc),
        )
        try:
            retry_content = _invoke(
                use_json_mode=False,
                extra_instruction=(
                    "Output ONLY one valid JSON object matching the requested schema. "
                    "Escape all double quotes (\\\") and newlines (\\n) inside string values, "
                    "and include no text outside the JSON object."
                ),
            )
            return _extract_json_object(retry_content or "")
        except BadRequestError as retry_exc:
            raise GroqServiceError(_format_groq_error(retry_exc)) from retry_exc
        except APIError as retry_exc:
            raise GroqServiceError(_format_groq_error(retry_exc)) from retry_exc


def _call_external_fallback_provider(
    system_prompt: str,
    user_prompt: str,
) -> Optional[Dict[str, Any]]:
    """Use an optional external provider (OpenAI or Gemini) if configured in backend/.env."""
    _reload_env()

    openai_key = (os.getenv("OPENAI_API_KEY") or "").strip()
    if openai_key and not openai_key.startswith("your_"):
        openai_model = (os.getenv("OPENAI_FALLBACK_MODEL") or "gpt-4o-mini").strip()
        payload = json.dumps(
            {
                "model": openai_model,
                "temperature": 0.1,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            "https://api.openai.com/v1/chat/completions",
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {openai_key}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            content = (
                data.get("choices", [{}])[0].get("message", {}).get("content") or ""
            )
            logger.info("Completed AI request via OpenAI fallback provider (%s).", openai_model)
            return _extract_json_object(content)
        except Exception as exc:
            logger.warning("OpenAI fallback provider failed: %s", exc)

    gemini_key = (
        os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or ""
    ).strip()
    if gemini_key and not gemini_key.startswith("your_"):
        gemini_model = (os.getenv("GEMINI_FALLBACK_MODEL") or "gemini-2.0-flash").strip()
        endpoint = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{gemini_model}:generateContent?key={gemini_key}"
        )
        payload = json.dumps(
            {
                "systemInstruction": {"parts": [{"text": system_prompt}]},
                "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                "generationConfig": {
                    "temperature": 0.1,
                    "responseMimeType": "application/json",
                },
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            endpoint,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            parts = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [])
            )
            content = "".join(p.get("text", "") for p in parts if isinstance(p, dict))
            logger.info("Completed AI request via Gemini fallback provider (%s).", gemini_model)
            return _extract_json_object(content)
        except Exception as exc:
            logger.warning("Gemini fallback provider failed: %s", exc)

    return None


def _call_groq_json(system_prompt: str, user_prompt: str) -> Dict[str, Any]:
    client = _get_client()
    primary_model = get_groq_model()
    candidate_models = [primary_model] + [
        m for m in FALLBACK_GROQ_MODELS if m != primary_model
    ]

    last_rate_exc: Optional[RateLimitError] = None
    last_wait: Optional[float] = None

    for model in candidate_models:
        for attempt in range(MAX_RATE_LIMIT_ATTEMPTS):
            try:
                return _call_single_model_json(client, model, system_prompt, user_prompt)
            except AuthenticationError as exc:
                raise GroqConfigurationError(
                    "Invalid GROQ_API_KEY. Please verify your Groq API key in backend/.env."
                ) from exc
            except RateLimitError as exc:
                last_rate_exc = exc
                wait_seconds = _extract_retry_after_seconds(exc)
                last_wait = wait_seconds

                # Skip long waits if a fallback model is still available
                has_fallback = model != candidate_models[-1]
                if has_fallback and wait_seconds is not None and wait_seconds > 8.0:
                    logger.warning(
                        "Groq 429 on %s requires %.1fs wait; failing over to next model.",
                        model,
                        wait_seconds,
                    )
                    break

                if attempt < MAX_RATE_LIMIT_ATTEMPTS - 1:
                    exp_backoff = BACKOFF_BASE_SECONDS * (2**attempt)
                    delay = (
                        min(max(exp_backoff, wait_seconds + 0.3), 8.0)
                        if wait_seconds is not None
                        else exp_backoff
                    )
                    logger.warning(
                        "Groq 429 rate limit on %s (attempt %d/%d); retrying in %.2fs.",
                        model,
                        attempt + 1,
                        MAX_RATE_LIMIT_ATTEMPTS,
                        delay,
                    )
                    time.sleep(delay)
                    continue

                logger.warning(
                    "Exhausted %d retry attempts on %s; trying fallback model if available.",
                    MAX_RATE_LIMIT_ATTEMPTS,
                    model,
                )
                break
            except APIError as exc:
                msg = _format_groq_error(exc)
                if "model_not_found" in msg.lower() and model != candidate_models[-1]:
                    logger.warning("Model %s unavailable; trying fallback.", model)
                    break
                raise GroqServiceError(msg) from exc
            except GroqServiceError:
                raise
            except Exception as exc:
                raise GroqServiceError(f"Failed to communicate with Groq AI: {exc}") from exc

    fallback_result = _call_external_fallback_provider(system_prompt, user_prompt)
    if fallback_result is not None:
        return fallback_result

    if last_rate_exc is not None:
        retry_seconds = max(1, int(round(last_wait))) if last_wait else None
        wait_hint = (
            f" Please wait about {retry_seconds} seconds and click Retry."
            if retry_seconds
            else " Please wait a few seconds and click Retry."
        )
        raise GroqRateLimitError(
            f"Groq AI is temporarily busy (rate limit 429).{wait_hint}",
            retry_after=retry_seconds,
        ) from last_rate_exc

    raise GroqServiceError("Groq AI request failed across all configured models.")


def run_ai_review(
    code: str,
    language: str,
    analysis_options: List[str],
    static_report: Dict[str, Any],
) -> Dict[str, Any]:
    """Perform AI-powered code review using Groq AI and selected analysis options."""
    selected_lower = {opt.lower() for opt in analysis_options}
    want_syntax = any("syntax" in opt or "logical" in opt for opt in selected_lower)
    want_security = any("security" in opt for opt in selected_lower)
    want_complexity = any("complexity" in opt for opt in selected_lower)
    want_duplicate = any("duplicate" in opt for opt in selected_lower)

    rag_docs = _retrieve_rag_context(
        code=code,
        language=language,
        static_report=static_report,
        analysis_options=analysis_options,
    )
    rag_context_text = _format_rag_context(rag_docs)

    system_prompt = (
        "You are CodeRefine, a senior software engineer and static/security code reviewer. "
        "Analyze only what is actually present in the user's source code. Never invent bugs or fake issues. "
        "Use the retrieved programming guidelines as reference context when applicable. "
        "Respond strictly with a single valid JSON object matching the requested schema."
    )

    user_prompt = f"""
Analyze the following {language} code according to the selected analysis options:
Selected Analysis Options: {json.dumps(analysis_options)}

Relevant Programming Guidelines (RAG Context):
{rag_context_text}

Static Pre-Analysis Context (verify against the actual code):
{_compact_static_context(static_report)}

Source Code ({language}):
```
{code}
```

Return a JSON object with this exact structure:
{{
  "quality_score": <integer 0-100>,
  "bugs": [{{"title": "...", "description": "...", "line": <int or null>, "severity": "low|medium|high"}}],
  "errors": [{{"title": "...", "description": "...", "line": <int or null>, "severity": "low|medium|high"}}],
  "syntax_logical_errors": [{{"title": "...", "description": "...", "line": <int or null>, "severity": "low|medium|high"}}],
  "security_vulnerabilities": [{{"title": "...", "description": "...", "line": <int or null>, "severity": "low|medium|high"}}],
  "duplicate_code": [{{"title": "...", "description": "...", "line": <int or null>, "severity": "low|medium|high"}}],
  "complexity_analysis": {{
    "time_complexity": "O(...)",
    "space_complexity": "O(...)",
    "explanation": "1-2 short sentences in simple everyday words explaining the time and space complexity."
  }},
  "quality_issues": [{{"title": "...", "description": "...", "line": <int or null>, "severity": "low|medium|high"}}],
  "optimized_code": "",
  "ai_explanations": ["Short simple point 1", "Short simple point 2"]
}}

Rules:
- Only populate "syntax_logical_errors" if Syntax/Logical detection was requested; otherwise return [].
- Only populate "security_vulnerabilities" if Security Vulnerability detection was requested; otherwise return [].
- Only populate "duplicate_code" if Duplicate Code detection was requested; otherwise return [].
- Only populate "complexity_analysis" if Time and Space Complexity analysis was requested; otherwise set it to null.
- For "complexity_analysis.time_complexity" and "complexity_analysis.space_complexity", put ONLY concise Big-O notation (for example "O(n)", "O(n^2)", "O(1)") with no extra explanation text inside those two fields.
- Keep "complexity_analysis.explanation", bug descriptions, and "ai_explanations" simple, clear, and easy to read (short plain-English sentences, no repetitive wording).
- Do not repeat the same finding across both "bugs" and "syntax_logical_errors".
- Leave "optimized_code" as an empty string "" for Code Review so JSON output remains concise and valid.
- Always include accurate "quality_issues" and concise "ai_explanations".
""".strip()

    ai_data = _call_groq_json(system_prompt, user_prompt)

    syntax_logical = (
        _merge_unique_findings(
            _normalize_issue_list(ai_data.get("syntax_logical_errors")),
            static_report.get("syntax_logical_errors", []),
        )
        if want_syntax
        else []
    )
    security = (
        _merge_unique_findings(
            _normalize_issue_list(ai_data.get("security_vulnerabilities")),
            static_report.get("security_vulnerabilities", []),
        )
        if want_security
        else []
    )
    duplicates = (
        _merge_unique_findings(
            _normalize_issue_list(ai_data.get("duplicate_code")),
            static_report.get("duplicate_code", []),
        )
        if want_duplicate
        else []
    )
    quality_issues = _merge_unique_findings(
        _normalize_issue_list(ai_data.get("quality_issues")),
        static_report.get("quality_issues", []),
    )

    complexity_raw = ai_data.get("complexity_analysis") if want_complexity else None
    complexity: Optional[Dict[str, Any]] = None
    if want_complexity and isinstance(complexity_raw, dict):
        complexity = {
            "time_complexity": str(complexity_raw.get("time_complexity") or "Unknown"),
            "space_complexity": str(complexity_raw.get("space_complexity") or "Unknown"),
            "explanation": str(complexity_raw.get("explanation") or ""),
        }

    explanations_raw = ai_data.get("ai_explanations")
    explanations = (
        [str(item).strip() for item in explanations_raw if str(item).strip()]
        if isinstance(explanations_raw, list)
        else []
    )

    score = ai_data.get("quality_score")
    if isinstance(score, (int, float)):
        score = max(0, min(100, int(round(score))))
    else:
        score = None

    result: Dict[str, Any] = {
        "language": language,
        "analysis_options": analysis_options,
        "quality_score": score,
        "bugs": _normalize_issue_list(ai_data.get("bugs")),
        "errors": _normalize_issue_list(ai_data.get("errors")),
        "quality_issues": quality_issues,
        "optimized_code": str(ai_data.get("optimized_code") or "").strip(),
        "ai_explanations": explanations,
        "rag_references": _summarize_rag_references(rag_docs),
    }

    if want_syntax:
        result["syntax_logical_errors"] = syntax_logical
    if want_security:
        result["security_vulnerabilities"] = security
    if want_duplicate:
        result["duplicate_code"] = duplicates
    if want_complexity and complexity is not None:
        result["complexity_analysis"] = complexity

    return result


def run_ai_optimization(
    code: str,
    language: str,
    static_report: Dict[str, Any],
) -> Dict[str, Any]:
    """Perform AI-powered code optimization using Groq AI and RAG context."""
    rag_docs = _retrieve_rag_context(
        code=code,
        language=language,
        static_report=static_report,
        analysis_options=[
            "Time and Space Complexity Analysis",
            "Security Vulnerability Detection",
            "Code Quality",
        ],
    )
    rag_context_text = _format_rag_context(rag_docs)

    system_prompt = (
        "You are CodeRefine, an expert performance and clean-code engineer. "
        "Refactor and optimize the user's code while preserving exact intended behavior. "
        "Use the retrieved programming guidelines as reference context when applicable. "
        "Respond strictly with a single valid JSON object."
    )

    user_prompt = f"""
Optimize the following {language} code for performance, readability, security, and maintainability.

Relevant Programming Guidelines (RAG Context):
{rag_context_text}

Static Pre-Analysis Context:
{_compact_static_context(static_report)}

Source Code ({language}):
```
{code}
```

Return a JSON object with this exact structure:
{{
  "quality_score": <integer 0-100 reflecting the optimized solution>,
  "bugs": [{{"title": "...", "description": "...", "line": <int or null>, "severity": "low|medium|high"}}],
  "errors": [{{"title": "...", "description": "...", "line": <int or null>, "severity": "low|medium|high"}}],
  "quality_issues": [{{"title": "...", "description": "...", "line": <int or null>, "severity": "low|medium|high"}}],
  "complexity_analysis": {{
    "time_complexity": "O(...)",
    "space_complexity": "O(...)",
    "explanation": "1-2 short, simple sentences comparing original vs optimized time and space complexity."
  }},
  "optimized_code": "<complete runnable optimized source code>",
  "ai_explanations": ["Short simple explanation 1", "Short simple explanation 2"]
}}

Rules:
- Put ONLY concise Big-O notation in "time_complexity" and "space_complexity" (e.g. "O(n)", "O(1)").
- Keep explanations concise and easy to understand.
""".strip()

    ai_data = _call_groq_json(system_prompt, user_prompt)
    optimized_code = str(ai_data.get("optimized_code") or "").strip()
    if not optimized_code:
        raise GroqServiceError(
            "Groq AI did not return optimized code for this request."
        )

    complexity_raw = ai_data.get("complexity_analysis")
    complexity = None
    if isinstance(complexity_raw, dict):
        complexity = {
            "time_complexity": str(complexity_raw.get("time_complexity") or "Unknown"),
            "space_complexity": str(complexity_raw.get("space_complexity") or "Unknown"),
            "explanation": str(complexity_raw.get("explanation") or ""),
        }

    explanations_raw = ai_data.get("ai_explanations")
    explanations = (
        [str(item).strip() for item in explanations_raw if str(item).strip()]
        if isinstance(explanations_raw, list)
        else []
    )

    score = ai_data.get("quality_score")
    if isinstance(score, (int, float)):
        score = max(0, min(100, int(round(score))))
    else:
        score = None

    result: Dict[str, Any] = {
        "language": language,
        "quality_score": score,
        "bugs": _normalize_issue_list(ai_data.get("bugs")),
        "errors": _normalize_issue_list(ai_data.get("errors")),
        "quality_issues": _normalize_issue_list(ai_data.get("quality_issues")),
        "optimized_code": optimized_code,
        "ai_explanations": explanations,
        "rag_references": _summarize_rag_references(rag_docs),
    }
    if complexity is not None:
        result["complexity_analysis"] = complexity

    return result


def run_ai_code_conversion(
    code: str,
    source_language: str,
    target_language: str,
) -> Dict[str, Any]:
    """Convert code from source_language to target_language using Groq AI and RAG context."""
    target_docs = _retrieve_rag_context(
        code=code,
        language=target_language,
        static_report={},
        analysis_options=[
            "Syntax and Logical Error Prevention",
            "Code Quality",
        ],
        top_k=3,
    )
    source_docs = _retrieve_rag_context(
        code=code,
        language=source_language,
        static_report={},
        analysis_options=["Syntax and Logical Error Prevention"],
        top_k=2,
    )
    combined_rag = target_docs + source_docs
    rag_context_text = _format_rag_context(combined_rag)

    system_prompt = (
        "You are CodeRefine, an expert polyglot software engineer. "
        "Accurately translate source code from one programming language to another while preserving "
        "logic, edge cases, and idiomatic best practices of the target language. "
        "Explain the converted code in simple, beginner-friendly language. "
        "Respond strictly with a single valid JSON object."
    )

    user_prompt = f"""
Convert the following {source_language} code into idiomatic, runnable {target_language} code.

Relevant Programming Guidelines (RAG Context):
{rag_context_text}

Source Code ({source_language}):
```
{code}
```

Return a JSON object with this exact structure:
{{
  "converted_code": "<complete runnable {target_language} source code with proper indentation and newlines>",
  "explanation": [
    "Simple, easy-to-understand explanation point 1",
    "Simple, easy-to-understand explanation point 2"
  ],
  "key_differences": [
    "Key syntax or standard-library difference between {source_language} and {target_language}"
  ]
}}
""".strip()

    ai_data = _call_groq_json(system_prompt, user_prompt)
    converted_code = str(ai_data.get("converted_code") or "").strip()
    if not converted_code:
        raise GroqServiceError(
            "Groq AI did not return converted code for this request."
        )

    raw_explanation = ai_data.get("explanation") or ai_data.get("ai_explanations")
    explanation = (
        [str(item).strip() for item in raw_explanation if str(item).strip()]
        if isinstance(raw_explanation, list)
        else ([str(raw_explanation).strip()] if isinstance(raw_explanation, str) and raw_explanation.strip() else [])
    )

    raw_diffs = ai_data.get("key_differences")
    key_differences = (
        [str(item).strip() for item in raw_diffs if str(item).strip()]
        if isinstance(raw_diffs, list)
        else []
    )

    return {
        "source_language": source_language,
        "target_language": target_language,
        "language": target_language,
        "original_code": code,
        "converted_code": converted_code,
        "optimized_code": converted_code,
        "explanation": explanation,
        "ai_explanations": explanation,
        "key_differences": key_differences,
        "rag_references": _summarize_rag_references(combined_rag),
    }
