"""Deterministic static pre-analysis helpers for CodeRefine."""

import ast
import re
from collections import defaultdict
from typing import Any, Dict, List, Tuple


SECURITY_PATTERNS: List[Tuple[str, str, str, str]] = [
    (
        r"\beval\s*\(",
        "Unsafe eval() usage",
        "Dynamic evaluation with eval() can lead to arbitrary code execution if inputs are untrusted.",
        "high",
    ),
    (
        r"\bexec\s*\(",
        "Unsafe exec() usage",
        "Executing dynamic strings with exec() introduces severe code injection risk.",
        "high",
    ),
    (
        r"shell\s*=\s*True",
        "Subprocess shell=True detected",
        "Passing shell=True to subprocess calls enables shell command injection; pass an argument list instead.",
        "high",
    ),
    (
        r"\bpickle\.(loads|load)\s*\(",
        "Insecure deserialization via pickle",
        "Deserializing untrusted data with pickle can execute arbitrary code.",
        "high",
    ),
    (
        r"(?i)(password|secret|api_key|token)\s*=\s*['\"][^'\"]{4,}['\"]",
        "Potential hardcoded credential",
        "Secrets or credentials should be loaded from environment variables rather than hardcoded in source files.",
        "high",
    ),
    (
        r"(?i)\.execute\s*\(\s*f?['\"].*(SELECT|INSERT|UPDATE|DELETE).*(\+|%s|\{)",
        "Potential SQL injection",
        "String formatting or concatenation inside SQL queries should be replaced with parameterized queries.",
        "high",
    ),
    (
        r"\b(gets|strcpy|strcat|sprintf)\s*\(",
        "Unsafe C/C++ buffer function",
        "Unbounded string/buffer functions can cause buffer overflows; prefer bounded alternatives like fgets/snprintf/strncpy.",
        "high",
    ),
    (
        r"(\.innerHTML\s*=|dangerouslySetInnerHTML|document\.write\s*\()",
        "Potential XSS sink",
        "Writing unescaped HTML directly to the DOM can expose the application to Cross-Site Scripting (XSS).",
        "medium",
    ),
]


def _check_python_ast(code: str) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    syntax_logical: List[Dict[str, Any]] = []
    quality_issues: List[Dict[str, Any]] = []

    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        syntax_logical.append(
            {
                "title": "Python SyntaxError",
                "description": exc.msg or "Invalid Python syntax.",
                "line": exc.lineno or 1,
                "severity": "high",
            }
        )
        return syntax_logical, quality_issues

    for node in ast.walk(tree):
        if isinstance(node, ast.ExceptHandler) and node.type is None:
            quality_issues.append(
                {
                    "title": "Bare except clause",
                    "description": "Catching all exceptions without specifying an exception type can hide bugs and interrupt signals.",
                    "line": node.lineno,
                    "severity": "medium",
                }
            )
        elif isinstance(node, ast.FunctionDef):
            for default in node.args.defaults:
                if isinstance(default, (ast.List, ast.Dict, ast.Set)):
                    syntax_logical.append(
                        {
                            "title": f"Mutable default argument in '{node.name}'",
                            "description": "Mutable default arguments are shared across function calls; default to None and initialize inside the function.",
                            "line": node.lineno,
                            "severity": "medium",
                        }
                    )
                    break
        elif isinstance(node, ast.Compare):
            for op, comparator in zip(node.ops, node.comparators):
                if isinstance(op, (ast.Eq, ast.NotEq)) and isinstance(
                    comparator, ast.Constant
                ) and comparator.value is None:
                    quality_issues.append(
                        {
                            "title": "Comparison to None using == or !=",
                            "description": "Use 'is None' or 'is not None' when comparing against None.",
                            "line": node.lineno,
                            "severity": "low",
                        }
                    )

    return syntax_logical, quality_issues


def _check_brace_balance(code: str) -> List[Dict[str, Any]]:
    pairs = {"(": ")", "[": "]", "{": "}"}
    closing = {v: k for k, v in pairs.items()}
    stack: List[Tuple[str, int]] = []
    issues: List[Dict[str, Any]] = []

    in_single = False
    in_double = False
    escaped = False

    for lineno, line in enumerate(code.splitlines(), start=1):
        for ch in line:
            if escaped:
                escaped = False
                continue
            if ch == "\\" and (in_single or in_double):
                escaped = True
                continue
            if ch == "'" and not in_double:
                in_single = not in_single
                continue
            if ch == '"' and not in_single:
                in_double = not in_double
                continue
            if in_single or in_double:
                continue

            if ch in pairs:
                stack.append((ch, lineno))
            elif ch in closing:
                if not stack or stack[-1][0] != closing[ch]:
                    issues.append(
                        {
                            "title": f"Unmatched closing '{ch}'",
                            "description": f"Found unexpected closing '{ch}' without a matching '{closing[ch]}'.",
                            "line": lineno,
                            "severity": "high",
                        }
                    )
                    return issues
                stack.pop()

    if stack:
        unclosed_char, unclosed_line = stack[-1]
        issues.append(
            {
                "title": f"Unclosed '{unclosed_char}'",
                "description": f"Opening '{unclosed_char}' on line {unclosed_line} does not have a matching closing '{pairs[unclosed_char]}'.",
                "line": unclosed_line,
                "severity": "high",
            }
        )

    return issues


def _detect_duplicates(code: str) -> List[Dict[str, Any]]:
    lines = code.splitlines()
    normalized: List[Tuple[int, str]] = []
    for idx, raw in enumerate(lines, start=1):
        stripped = re.sub(r"\s+", " ", raw.strip())
        if not stripped or stripped in {"{", "}", "};", ")", "pass"}:
            continue
        if stripped.startswith(("#", "//", "/*", "*")):
            continue
        normalized.append((idx, stripped))

    duplicates: List[Dict[str, Any]] = []
    seen_blocks: Dict[Tuple[str, ...], int] = {}

    if len(normalized) >= 3:
        for i in range(len(normalized) - 2):
            block = (
                normalized[i][1],
                normalized[i + 1][1],
                normalized[i + 2][1],
            )
            start_line = normalized[i][0]
            if block in seen_blocks:
                first_line = seen_blocks[block]
                duplicates.append(
                    {
                        "title": "Repeated code block detected",
                        "description": f"3-statement block starting at line {start_line} duplicates the block starting at line {first_line}. Consider extracting a reusable helper.",
                        "line": start_line,
                        "severity": "medium",
                    }
                )
            else:
                seen_blocks[block] = start_line

    # Also detect identical substantial lines repeated >= 2 times if no block duplicate was found
    if not duplicates:
        line_occurrences: Dict[str, List[int]] = defaultdict(list)
        for lineno, text in normalized:
            if len(text) >= 24:
                line_occurrences[text].append(lineno)
        for text, occ in line_occurrences.items():
            if len(occ) >= 2:
                duplicates.append(
                    {
                        "title": "Duplicate statement detected",
                        "description": f"Identical statement appears on lines {', '.join(map(str, occ))}: {text[:70]}",
                        "line": occ[1],
                        "severity": "low",
                    }
                )

    return duplicates[:5]


def _scan_security(code: str) -> List[Dict[str, Any]]:
    findings: List[Dict[str, Any]] = []
    for lineno, line in enumerate(code.splitlines(), start=1):
        for pattern, title, description, severity in SECURITY_PATTERNS:
            if re.search(pattern, line):
                findings.append(
                    {
                        "title": title,
                        "description": description,
                        "line": lineno,
                        "severity": severity,
                    }
                )
    return findings


def analyze_code_statically(code: str, language: str) -> Dict[str, Any]:
    """Run deterministic static checks to enrich AI review and optimization."""
    lang = language.strip().lower()
    syntax_logical: List[Dict[str, Any]] = []
    quality_issues: List[Dict[str, Any]] = []

    if lang == "python":
        syntax_logical, quality_issues = _check_python_ast(code)
    else:
        syntax_logical = _check_brace_balance(code)

    security_findings = _scan_security(code)
    duplicate_findings = _detect_duplicates(code)

    lines = code.splitlines()
    loop_lines = [
        idx
        for idx, line in enumerate(lines, start=1)
        if re.search(r"\b(for|while)\b", line)
    ]

    return {
        "line_count": len(lines),
        "char_count": len(code),
        "loop_line_numbers": loop_lines[:15],
        "syntax_logical_errors": syntax_logical,
        "security_vulnerabilities": security_findings,
        "duplicate_code": duplicate_findings,
        "quality_issues": quality_issues,
    }
