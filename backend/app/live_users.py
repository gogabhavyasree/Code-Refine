"""Real-time active user session tracking and WebSocket broadcast manager."""

from __future__ import annotations

import asyncio
import secrets
import time
from typing import Dict, Optional, Set

from fastapi import WebSocket


class LiveUsersManager:
    """Tracks authenticated active user sessions and broadcasts online counts."""

    def __init__(self, session_timeout_seconds: float = 15.0) -> None:
        self.session_timeout_seconds = session_timeout_seconds
        # Maps session_token -> {"email": str, "last_seen": float}
        self._sessions: Dict[str, Dict[str, object]] = {}
        # Connected WebSocket clients (both login-page viewers and dashboard users)
        self._connections: Set[WebSocket] = set()
        self._lock = asyncio.Lock()
        self._cleanup_task: Optional[asyncio.Task] = None

    def start_cleanup_loop(self) -> None:
        """Start background task that expires inactive sessions."""
        if self._cleanup_task is None or self._cleanup_task.done():
            self._cleanup_task = asyncio.create_task(self._cleanup_loop())

    async def stop_cleanup_loop(self) -> None:
        """Cancel background cleanup task on shutdown."""
        if self._cleanup_task and not self._cleanup_task.done():
            self._cleanup_task.cancel()
            try:
                await self._cleanup_task
            except asyncio.CancelledError:
                pass

    async def _cleanup_loop(self) -> None:
        while True:
            await asyncio.sleep(5)
            await self.prune_expired_sessions()

    def _unique_online_user_count(self) -> int:
        """Count distinct authenticated users currently active."""
        emails = {
            str(meta["email"]).lower()
            for meta in self._sessions.values()
            if meta.get("email")
        }
        return len(emails)

    @property
    def online_count(self) -> int:
        return self._unique_online_user_count()

    async def register_session(self, email: str, token: Optional[str] = None) -> str:
        """Register or refresh an authenticated session and broadcast if count changed."""
        normalized_email = email.strip().lower()
        session_token = token or secrets.token_urlsafe(32)
        now = time.monotonic()

        async with self._lock:
            prev_count = self._unique_online_user_count()
            self._sessions[session_token] = {
                "email": normalized_email,
                "last_seen": now,
            }
            new_count = self._unique_online_user_count()

        if new_count != prev_count:
            await self.broadcast_count(new_count)
        return session_token

    async def heartbeat(self, token: str, email: Optional[str] = None) -> bool:
        """Update last_seen for an active session. Returns True if session exists."""
        if not token:
            return False
        now = time.monotonic()
        should_broadcast = False
        new_count = 0

        async with self._lock:
            if token in self._sessions:
                self._sessions[token]["last_seen"] = now
                return True
            if email:
                # Re-register valid authenticated user session if server restarted
                prev_count = self._unique_online_user_count()
                self._sessions[token] = {
                    "email": email.strip().lower(),
                    "last_seen": now,
                }
                new_count = self._unique_online_user_count()
                should_broadcast = new_count != prev_count
            else:
                return False

        if should_broadcast:
            await self.broadcast_count(new_count)
        return True

    async def remove_session(self, token: Optional[str] = None, email: Optional[str] = None) -> None:
        """Remove a session on explicit logout and broadcast updated count."""
        async with self._lock:
            prev_count = self._unique_online_user_count()
            if token and token in self._sessions:
                del self._sessions[token]
            elif email:
                target = email.strip().lower()
                to_delete = [
                    tok
                    for tok, meta in self._sessions.items()
                    if str(meta.get("email", "")).lower() == target
                ]
                for tok in to_delete:
                    del self._sessions[tok]
            new_count = self._unique_online_user_count()

        if new_count != prev_count:
            await self.broadcast_count(new_count)

    async def prune_expired_sessions(self) -> None:
        """Remove sessions that have not sent a heartbeat within the timeout."""
        now = time.monotonic()
        async with self._lock:
            prev_count = self._unique_online_user_count()
            expired = [
                tok
                for tok, meta in self._sessions.items()
                if now - float(meta.get("last_seen", 0.0)) > self.session_timeout_seconds
            ]
            for tok in expired:
                del self._sessions[tok]
            new_count = self._unique_online_user_count()

        if new_count != prev_count:
            await self.broadcast_count(new_count)

    async def connect(self, websocket: WebSocket) -> None:
        """Accept a WebSocket connection and send the current online count."""
        await websocket.accept()
        async with self._lock:
            self._connections.add(websocket)
            count = self._unique_online_user_count()
        await self._send_safe(websocket, {"type": "online_users", "count": count})

    async def disconnect(self, websocket: WebSocket) -> None:
        """Remove a WebSocket connection."""
        async with self._lock:
            self._connections.discard(websocket)

    async def broadcast_count(self, count: Optional[int] = None) -> None:
        """Broadcast the current online user count to all connected WebSockets."""
        async with self._lock:
            if count is None:
                count = self._unique_online_user_count()
            connections = list(self._connections)

        payload = {"type": "online_users", "count": count}
        stale: list[WebSocket] = []
        for ws in connections:
            ok = await self._send_safe(ws, payload)
            if not ok:
                stale.append(ws)

        if stale:
            async with self._lock:
                for ws in stale:
                    self._connections.discard(ws)

    @staticmethod
    async def _send_safe(websocket: WebSocket, payload: dict) -> bool:
        try:
            await websocket.send_json(payload)
            return True
        except Exception:
            return False


live_users_manager = LiveUsersManager(session_timeout_seconds=15.0)
