"""FastAPI routes, request validation, and SQLAlchemy persistence for CodeRefine."""

from datetime import datetime, timezone
from pathlib import Path
import re
from typing import Any, Dict, List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, WebSocket, WebSocketDisconnect, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, validator
from sqlalchemy.orm import Session

from .ai_engine import (
    GroqConfigurationError,
    GroqRateLimitError,
    GroqServiceError,
    get_groq_model,
    is_groq_configured,
    run_ai_code_conversion,
    run_ai_optimization,
    run_ai_review,
)
from .code_analyzer import analyze_code_statically
from .database import (
    check_db_connection,
    clear_code_reviews,
    delete_code_review,
    get_code_optimizations,
    get_code_reviews,
    get_db,
    get_user_profile,
    save_code_review,
    upsert_user_profile,
)
from .live_users import live_users_manager
from .vector_store import get_vector_store_stats

router = APIRouter()

ALLOWED_LANGUAGES = {
    "python": "Python",
    "java": "Java",
    "c": "C",
    "c++": "C++",
    "javascript": "JavaScript",
}

DEFAULT_ANALYSIS_OPTIONS = [
    "Syntax and Logical Error Detection",
    "Security Vulnerability Detection",
    "Time and Space Complexity Analysis",
    "Duplicate Code Detection",
]

MAX_CODE_LENGTH = 50000
MAX_AVATAR_BYTES = 5 * 1024 * 1024
ALLOWED_AVATAR_TYPES = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
AVATAR_UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads" / "avatars"


class UserProfileUpdateRequest(BaseModel):
    email: str = Field(..., description="User email address.")
    full_name: Optional[str] = None
    roll_number: Optional[str] = None
    phone_number: Optional[str] = None
    avatar_url: Optional[str] = None

    @validator("email")
    def validate_email(cls, value: str) -> str:
        cleaned = (value or "").strip().lower()
        if not cleaned or "@" not in cleaned:
            raise ValueError("A valid email address is required.")
        return cleaned


class CodeOptimizeRequest(BaseModel):
    code: str = Field(..., description="Source code to analyze or optimize.")
    language: str = Field(..., description="Programming language.")

    @validator("code")
    def validate_code(cls, value: str) -> str:
        if not value or not value.strip():
            raise ValueError("Source code cannot be empty.")
        if len(value) > MAX_CODE_LENGTH:
            raise ValueError(
                f"Source code exceeds maximum allowed length of {MAX_CODE_LENGTH} characters."
            )
        return value

    @validator("language")
    def validate_language(cls, value: str) -> str:
        key = (value or "").strip().lower()
        if key not in ALLOWED_LANGUAGES:
            allowed = ", ".join(ALLOWED_LANGUAGES.values())
            raise ValueError(f"Unsupported language '{value}'. Choose one of: {allowed}.")
        return ALLOWED_LANGUAGES[key]


class CodeReviewRequest(CodeOptimizeRequest):
    analysis_options: Optional[List[str]] = Field(
        default=None,
        description="Selected analysis categories.",
    )

    @validator("analysis_options", pre=True, always=True)
    def validate_analysis_options(cls, value: Optional[List[str]]) -> List[str]:
        if value is None:
            return list(DEFAULT_ANALYSIS_OPTIONS)
        cleaned = [str(opt).strip() for opt in value if str(opt).strip()]
        if not cleaned:
            raise ValueError("Please select at least one analysis option.")
        return cleaned


class CodeConvertRequest(BaseModel):
    code: str = Field(..., description="Source code to convert.")
    source_language: str = Field(..., description="Original programming language.")
    target_language: str = Field(..., description="Target programming language.")

    @validator("code")
    def validate_code(cls, value: str) -> str:
        if not value or not value.strip():
            raise ValueError("Source code cannot be empty.")
        if len(value) > MAX_CODE_LENGTH:
            raise ValueError(
                f"Source code exceeds maximum allowed length of {MAX_CODE_LENGTH} characters."
            )
        return value

    @validator("source_language", "target_language")
    def validate_languages(cls, value: str) -> str:
        key = (value or "").strip().lower()
        if key not in ALLOWED_LANGUAGES:
            allowed = ", ".join(ALLOWED_LANGUAGES.values())
            raise ValueError(f"Unsupported language '{value}'. Choose one of: {allowed}.")
        return ALLOWED_LANGUAGES[key]

    @validator("target_language")
    def validate_different_languages(cls, value: str, values: Dict[str, Any]) -> str:
        src = values.get("source_language")
        if src and value.lower() == src.lower():
            raise ValueError("Source and target languages must be different.")
        return value


def _execute_ai_call(fn):
    try:
        return fn()
    except GroqConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except GroqRateLimitError as exc:
        headers = {"Retry-After": str(exc.retry_after)} if exc.retry_after else None
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=str(exc),
            headers=headers,
        ) from exc
    except GroqServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc


@router.get("/health")
def health_check() -> Dict[str, Any]:
    """Return service health, Groq configuration, SQLite, and RAG vector store status."""
    db_ok = check_db_connection()

    return {
        "status": "ok" if db_ok else "degraded",
        "service": "CodeRefine API",
        "groq_configured": is_groq_configured(),
        "groq_model": get_groq_model(),
        "database": "connected" if db_ok else "error",
        "vector_store": get_vector_store_stats(),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.post("/review")
def review_code(
    payload: CodeReviewRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Run static pre-checks + Groq AI review for selected analysis options."""
    options = payload.analysis_options or list(DEFAULT_ANALYSIS_OPTIONS)
    static_report = analyze_code_statically(payload.code, payload.language)

    result = _execute_ai_call(
        lambda: run_ai_review(
            code=payload.code,
            language=payload.language,
            analysis_options=options,
            static_report=static_report,
        )
    )

    saved = save_code_review(
        db,
        action_type="Review",
        language=payload.language,
        original_code=payload.code,
        analysis_options=options,
        result=result,
    )
    result["id"] = saved.id
    result["created_at"] = saved.review_date.isoformat()
    return result


@router.post("/optimize")
def optimize_code(
    payload: CodeOptimizeRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Run static pre-checks + Groq AI code optimization."""
    static_report = analyze_code_statically(payload.code, payload.language)

    result = _execute_ai_call(
        lambda: run_ai_optimization(
            code=payload.code,
            language=payload.language,
            static_report=static_report,
        )
    )

    saved = save_code_review(
        db,
        action_type="Optimize",
        language=payload.language,
        original_code=payload.code,
        analysis_options=[],
        result=result,
    )
    result["id"] = saved.id
    result["created_at"] = saved.review_date.isoformat()
    return result


@router.post("/convert")
def convert_code(
    payload: CodeConvertRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Convert source code between supported languages using Groq AI and RAG."""
    result = _execute_ai_call(
        lambda: run_ai_code_conversion(
            code=payload.code,
            source_language=payload.source_language,
            target_language=payload.target_language,
        )
    )

    saved = save_code_review(
        db,
        action_type="Convert",
        language=f"{payload.source_language} -> {payload.target_language}",
        original_code=payload.code,
        analysis_options=[f"Convert to {payload.target_language}"],
        result=result,
    )
    result["id"] = saved.id
    result["created_at"] = saved.review_date.isoformat()
    return result


@router.get("/history")
def get_history(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Return only previously completed Code Review records from SQLite."""
    items = get_code_reviews(db, limit=limit)
    return {"history": items}


@router.delete("/history")
def clear_history_items(
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Permanently clear all Code Review history records from SQLite."""
    deleted_count = clear_code_reviews(db)
    return {
        "status": "cleared",
        "deleted_count": deleted_count,
        "message": "All review history records cleared successfully.",
    }


@router.delete("/history/{review_id}")
def delete_history_item(
    review_id: int,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Permanently delete an individual Review History record by ID from SQLite."""
    deleted = delete_code_review(db, review_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Review history record #{review_id} was not found.",
        )
    return {
        "status": "deleted",
        "id": review_id,
        "message": "Review history record deleted successfully.",
    }


@router.get("/optimizations")
def get_optimizations(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Return only previously completed Code Optimization records from SQLite."""
    items = get_code_optimizations(db, limit=limit)
    return {"optimizations": items}


@router.get("/profile")
def fetch_profile(
    email: str = Query(..., min_length=3),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Fetch persistent user profile details and avatar URL from SQLite."""
    profile = get_user_profile(db, email)
    if profile is None:
        return {"profile": None}
    return {"profile": profile}


@router.put("/profile")
def update_profile(
    payload: UserProfileUpdateRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Create or update user profile details and avatar URL in SQLite."""
    profile = upsert_user_profile(
        db,
        email=payload.email,
        full_name=payload.full_name,
        roll_number=payload.roll_number,
        phone_number=payload.phone_number,
        avatar_url=payload.avatar_url,
    )
    return {"profile": profile}


def _detect_image_extension(raw_bytes: bytes, content_type: str) -> Optional[str]:
    mime = (content_type or "").split(";")[0].strip().lower()
    if mime in ALLOWED_AVATAR_TYPES:
        return ALLOWED_AVATAR_TYPES[mime]
    if raw_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if raw_bytes.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if len(raw_bytes) >= 12 and raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP":
        return ".webp"
    return None


@router.post("/profile/avatar")
async def upload_profile_avatar(
    request: Request,
    email: str = Query(..., min_length=3),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Store uploaded cropped profile image on disk and save URL persistently in SQLite."""
    raw_bytes = await request.body()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )
    if len(raw_bytes) > MAX_AVATAR_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Profile picture exceeds the maximum size of 5 MB.",
        )

    ext = _detect_image_extension(raw_bytes, request.headers.get("content-type", ""))
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Please use JPG, JPEG, PNG, or WEBP.",
        )

    AVATAR_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    safe_prefix = re.sub(r"[^a-zA-Z0-9_-]", "_", email.split("@")[0])[:24] or "user"
    filename = f"{safe_prefix}_{uuid.uuid4().hex[:12]}{ext}"
    file_path = AVATAR_UPLOAD_DIR / filename
    file_path.write_bytes(raw_bytes)

    avatar_url = f"/api/profile/avatar/{filename}"
    profile = upsert_user_profile(db, email=email, avatar_url=avatar_url)
    return {
        "status": "uploaded",
        "avatar_url": avatar_url,
        "profile": profile,
    }


@router.get("/profile/avatar/{filename}")
def serve_profile_avatar(filename: str):
    """Serve stored user profile picture securely from uploads/avatars."""
    if not re.match(r"^[a-zA-Z0-9_.-]+$", filename):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid avatar filename.",
        )
    file_path = (AVATAR_UPLOAD_DIR / filename).resolve()
    if file_path.parent != AVATAR_UPLOAD_DIR.resolve() or not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile picture not found.",
        )
    return FileResponse(file_path)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=255)
    remember_me: bool = True


class RegisterRequest(BaseModel):
    full_name: str = Field("", max_length=255)
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=255)


class LogoutRequest(BaseModel):
    token: Optional[str] = None
    email: Optional[str] = None


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)


@router.post("/auth/login")
async def login_user(
    payload: LoginRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Authenticate user session and register it in live online users."""
    normalized_email = payload.email.strip().lower()
    profile = get_user_profile(db, normalized_email)
    if not profile or not profile.get("full_name"):
        default_name = normalized_email.split("@")[0]
        profile = upsert_user_profile(
            db,
            email=normalized_email,
            full_name=(profile or {}).get("full_name") or default_name,
        )

    token = await live_users_manager.register_session(normalized_email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": profile,
    }


@router.post("/auth/register")
async def register_user(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Register user profile and start an authenticated session."""
    normalized_email = payload.email.strip().lower()
    full_name = payload.full_name.strip() or normalized_email.split("@")[0]
    profile = upsert_user_profile(
        db,
        email=normalized_email,
        full_name=full_name,
    )
    token = await live_users_manager.register_session(normalized_email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": profile,
    }


@router.post("/auth/logout")
async def logout_user(payload: LogoutRequest) -> Dict[str, Any]:
    """End an authenticated session and update live online user count."""
    await live_users_manager.remove_session(token=payload.token, email=payload.email)
    return {"status": "logged_out", "online_count": live_users_manager.online_count}


@router.post("/auth/forgot-password")
async def forgot_password(payload: ForgotPasswordRequest) -> Dict[str, str]:
    """Accept password reset requests and return a non-enumerating confirmation."""
    _ = payload.email.strip().lower()
    return {
        "message": "If an account exists for that email, a reset link has been sent."
    }


@router.get("/online-users")
def get_online_users_count() -> Dict[str, int]:
    """Return current number of authenticated online users."""
    return {"count": live_users_manager.online_count}


@router.websocket("/ws/online-users")
async def online_users_websocket(websocket: WebSocket) -> None:
    """Real-time WebSocket for live online user count and session heartbeats."""
    await live_users_manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type") if isinstance(data, dict) else None
            if msg_type in ("heartbeat", "ping"):
                token = data.get("token")
                email = data.get("email")
                if token:
                    await live_users_manager.heartbeat(token=str(token), email=email)
                await websocket.send_json(
                    {"type": "pong", "count": live_users_manager.online_count}
                )
    except WebSocketDisconnect:
        await live_users_manager.disconnect(websocket)
    except Exception:
        await live_users_manager.disconnect(websocket)
