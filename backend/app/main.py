"""FastAPI application entry point for CodeRefine (serves API + built React frontend)."""

import os
from pathlib import Path
from typing import List

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

# Load backend/.env before importing database/routes (never hardcode API keys)
BACKEND_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BACKEND_DIR / ".env"
load_dotenv(dotenv_path=ENV_PATH)

from .database import init_db  # noqa: E402
from .live_users import live_users_manager  # noqa: E402
from .routes import router as api_router  # noqa: E402

FRONTEND_DIST_DIR = BACKEND_DIR.parent / "frontend" / "dist"
FRONTEND_ASSETS_DIR = FRONTEND_DIST_DIR / "assets"
FRONTEND_INDEX_FILE = FRONTEND_DIST_DIR / "index.html"


DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    "https://code-refine-rmgu.onrender.com",
    "https://coderefine-frontend.onrender.com",
]


def get_cors_origins() -> List[str]:
    raw = os.getenv("CORS_ORIGINS", "")
    configured = [
        origin.strip().rstrip("/")
        for origin in raw.split(",")
        if origin.strip()
    ]
    merged: List[str] = []
    for origin in [*DEFAULT_CORS_ORIGINS, *configured]:
        if origin not in merged:
            merged.append(origin)
    return merged


app = FastAPI(
    title="CodeRefine API",
    description="AI-Powered Code Review & Optimization Engine using FastAPI and Groq AI.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup() -> None:
    init_db()
    live_users_manager.start_cleanup_loop()


@app.on_event("shutdown")
async def on_shutdown() -> None:
    await live_users_manager.stop_cleanup_loop()


app.include_router(api_router, prefix="/api")

if FRONTEND_ASSETS_DIR.exists():
    app.mount(
        "/assets",
        StaticFiles(directory=str(FRONTEND_ASSETS_DIR)),
        name="frontend-assets",
    )


@app.get("/", include_in_schema=False)
def serve_frontend_root():
    if FRONTEND_INDEX_FILE.exists():
        return FileResponse(str(FRONTEND_INDEX_FILE))
    return JSONResponse(
        {
            "service": "CodeRefine Backend",
            "docs": "/docs",
            "health": "/api/health",
        }
    )


@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend_spa(full_path: str):
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found.")

    if FRONTEND_DIST_DIR.exists():
        candidate = (FRONTEND_DIST_DIR / full_path).resolve()
        dist_root = FRONTEND_DIST_DIR.resolve()
        if (
            str(candidate).startswith(str(dist_root) + os.sep)
            and candidate.is_file()
        ):
            return FileResponse(str(candidate))

    if FRONTEND_INDEX_FILE.exists():
        return FileResponse(str(FRONTEND_INDEX_FILE))

    raise HTTPException(status_code=404, detail="Not found.")
