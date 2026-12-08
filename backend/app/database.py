"""SQLAlchemy SQLite database configuration and CodeReview model for CodeRefine."""

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Generator, List, Optional

from sqlalchemy import Column, DateTime, Integer, String, Text, create_engine, text
from sqlalchemy.orm import Session, declarative_base, sessionmaker


def get_database_path() -> Path:
    raw = os.getenv("DATABASE_PATH", "coderefine.db").strip() or "coderefine.db"
    path = Path(raw)
    if not path.is_absolute():
        backend_root = Path(__file__).resolve().parent.parent
        path = backend_root / path
    return path


DATABASE_URL = f"sqlite:///{get_database_path()}"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class CodeReview(Base):
    """Stores code review and optimization results in coderefine.db."""

    __tablename__ = "CodeReview"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    programming_language = Column(String(50), nullable=False)
    original_code = Column(Text, nullable=False)
    detected_errors = Column(Text, nullable=False)
    optimized_code = Column(Text, nullable=True, default="")
    ai_suggestions = Column(Text, nullable=False)
    review_date = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    def to_history_dict(self) -> Dict[str, Any]:
        """Serialize CodeReview row into the JSON shape expected by the frontend."""
        try:
            errors_payload = json.loads(self.detected_errors or "{}")
        except json.JSONDecodeError:
            errors_payload = {}

        try:
            suggestions_payload = json.loads(self.ai_suggestions or "{}")
        except json.JSONDecodeError:
            suggestions_payload = {}

        review_date_iso = (
            self.review_date.isoformat()
            if isinstance(self.review_date, datetime)
            else str(self.review_date)
        )

        record: Dict[str, Any] = {
            "id": self.id,
            "type": suggestions_payload.get("type", "Review"),
            "language": self.programming_language,
            "code": self.original_code,
            "analysis_options": suggestions_payload.get("analysis_options", []),
            "quality_score": suggestions_payload.get("quality_score"),
            "bugs": errors_payload.get("bugs", []),
            "errors": errors_payload.get("errors", []),
            "syntax_logical_errors": errors_payload.get("syntax_logical_errors", []),
            "security_vulnerabilities": errors_payload.get(
                "security_vulnerabilities", []
            ),
            "duplicate_code": errors_payload.get("duplicate_code", []),
            "quality_issues": errors_payload.get("quality_issues", []),
            "optimized_code": self.optimized_code or "",
            "ai_explanations": suggestions_payload.get("ai_explanations", []),
            "created_at": review_date_iso,
            "review_date": review_date_iso,
        }

        if errors_payload.get("complexity_analysis") is not None:
            record["complexity_analysis"] = errors_payload["complexity_analysis"]

        return record


class UserProfile(Base):
    """Stores persistent user profile details and uploaded avatar URL in coderefine.db."""

    __tablename__ = "UserProfile"

    email = Column(String(255), primary_key=True, index=True)
    full_name = Column(String(255), nullable=True, default="")
    roll_number = Column(String(100), nullable=True, default="")
    phone_number = Column(String(50), nullable=True, default="")
    avatar_url = Column(Text, nullable=True, default="")
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    def to_profile_dict(self) -> Dict[str, Any]:
        return {
            "email": self.email,
            "full_name": self.full_name or "",
            "roll_number": self.roll_number or "",
            "phone_number": self.phone_number or "",
            "avatar_url": self.avatar_url or "",
            "updated_at": (
                self.updated_at.isoformat()
                if isinstance(self.updated_at, datetime)
                else str(self.updated_at)
            ),
        }


def init_db() -> None:
    """Create tables in coderefine.db without removing any existing data."""
    db_path = get_database_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a SQLAlchemy Session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_db_connection() -> bool:
    """Verify SQLite database connectivity via SQLAlchemy."""
    try:
        init_db()
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


def save_code_review(
    db: Session,
    *,
    action_type: str,
    language: str,
    original_code: str,
    analysis_options: List[str],
    result: Dict[str, Any],
) -> CodeReview:
    """Persist a successful review or optimization record into CodeReview."""
    errors_payload = {
        "bugs": result.get("bugs", []),
        "errors": result.get("errors", []),
        "syntax_logical_errors": result.get("syntax_logical_errors", []),
        "security_vulnerabilities": result.get("security_vulnerabilities", []),
        "duplicate_code": result.get("duplicate_code", []),
        "quality_issues": result.get("quality_issues", []),
        "complexity_analysis": result.get("complexity_analysis"),
    }

    suggestions_payload = {
        "type": action_type,
        "analysis_options": analysis_options,
        "quality_score": result.get("quality_score"),
        "ai_explanations": result.get("ai_explanations", []),
    }

    review = CodeReview(
        programming_language=language,
        original_code=original_code,
        detected_errors=json.dumps(errors_payload),
        optimized_code=result.get("optimized_code") or "",
        ai_suggestions=json.dumps(suggestions_payload),
        review_date=datetime.now(timezone.utc),
    )
    db.add(review)
    db.commit()
    db.refresh(review)
    return review


def _get_records_by_type(
    db: Session,
    target_type: str,
    limit: int = 50,
) -> List[Dict[str, Any]]:
    """Retrieve CodeReview rows matching target_type ('review' or 'optimize'), newest first."""
    target_lower = target_type.strip().lower()
    rows = db.query(CodeReview).order_by(CodeReview.id.desc()).all()

    matched: List[Dict[str, Any]] = []
    for row in rows:
        item = row.to_history_dict()
        item_type = str(item.get("type") or "Review").strip().lower()
        if item_type == target_lower:
            matched.append(item)
            if len(matched) >= limit:
                break
    return matched


def get_code_reviews(db: Session, limit: int = 50) -> List[Dict[str, Any]]:
    """Retrieve only Code Review records ordered newest first."""
    return _get_records_by_type(db, "review", limit=limit)


def get_code_optimizations(db: Session, limit: int = 50) -> List[Dict[str, Any]]:
    """Retrieve only Code Optimization records ordered newest first."""
    return _get_records_by_type(db, "optimize", limit=limit)


def delete_code_review(db: Session, review_id: int) -> bool:
    """Permanently delete a single CodeReview record by ID. Returns True if deleted."""
    row = db.query(CodeReview).filter(CodeReview.id == review_id).first()
    if row is None:
        return False
    db.delete(row)
    db.commit()
    return True


def clear_code_reviews(db: Session) -> int:
    """Permanently delete all Code Review history records while preserving Optimize/Convert rows."""
    rows = db.query(CodeReview).all()
    deleted_count = 0
    for row in rows:
        item = row.to_history_dict()
        if str(item.get("type") or "Review").strip().lower() == "review":
            db.delete(row)
            deleted_count += 1
    if deleted_count > 0:
        db.commit()
    return deleted_count


def get_user_profile(db: Session, email: str) -> Optional[Dict[str, Any]]:
    """Retrieve a user profile record by normalized email."""
    norm_email = (email or "").strip().lower()
    if not norm_email:
        return None
    row = db.query(UserProfile).filter(UserProfile.email == norm_email).first()
    return row.to_profile_dict() if row else None


def upsert_user_profile(
    db: Session,
    *,
    email: str,
    full_name: Optional[str] = None,
    roll_number: Optional[str] = None,
    phone_number: Optional[str] = None,
    avatar_url: Optional[str] = None,
) -> Dict[str, Any]:
    """Create or update a persistent UserProfile record in SQLite."""
    norm_email = (email or "").strip().lower()
    row = db.query(UserProfile).filter(UserProfile.email == norm_email).first()
    if row is None:
        row = UserProfile(
            email=norm_email,
            full_name=(full_name or "").strip(),
            roll_number=(roll_number or "").strip(),
            phone_number=(phone_number or "").strip(),
            avatar_url=avatar_url or "",
            updated_at=datetime.now(timezone.utc),
        )
        db.add(row)
    else:
        if full_name is not None:
            row.full_name = full_name.strip()
        if roll_number is not None:
            row.roll_number = roll_number.strip()
        if phone_number is not None:
            row.phone_number = phone_number.strip()
        if avatar_url is not None:
            row.avatar_url = avatar_url
        row.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(row)
    return row.to_profile_dict()
