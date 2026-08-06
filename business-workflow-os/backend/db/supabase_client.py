"""Tiny Supabase REST client (no SDK dependency) plus configuration detection.

Env is read tolerantly from ``backend/.env`` then the repository-root ``.env``
(the same rule as ``backend/config/litellm_config.py``): an explicitly exported
shell variable always wins via ``setdefault``.

Config keys:
    SUPABASE_URL                       project URL (https://<ref>.supabase.co)
    SUPABASE_KEY or SUPABASE_SERVICE_ROLE_KEY
                                       service-role / secret key for backend access
"""

from __future__ import annotations

import os
from typing import Any

import httpx

_ENV_CANDIDATES = (
    os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"),
    os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), ".env"),
)

_LOADED = False

# Tables Laptop 4 created in Supabase (the mirror writes here).
REQUIRED_TABLES = (
    "workflow_runs",
    "reports",
    "agent_output_history",
    "workflow_registry",
    "approvals",
)

_AVAILABLE: bool | None = None


def load_env_tolerant() -> None:
    global _LOADED
    if _LOADED:
        return
    for path in _ENV_CANDIDATES:
        if not os.path.exists(path):
            continue
        try:
            with open(path, encoding="utf-8") as fh:
                for line in fh:
                    line = line.strip()
                    if not line or line.startswith("#") or "=" not in line:
                        continue
                    key, _, value = line.partition("=")
                    key = key.strip()
                    value = value.strip().strip('"').strip("'")
                    if key and value:
                        os.environ.setdefault(key, value)
        except OSError:
            continue
    _LOADED = True


def configured() -> bool:
    load_env_tolerant()
    return bool(
        os.getenv("SUPABASE_URL")
        and (os.getenv("SUPABASE_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY"))
    )


def _base_url() -> str:
    return (os.getenv("SUPABASE_URL") or "").rstrip("/")


def _key() -> str:
    return os.getenv("SUPABASE_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY") or ""


def headers(extra: str = "") -> dict[str, str]:
    key = _key()
    prefer = "return=representation" + (f",{extra}" if extra else "")
    return {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Prefer": prefer,
    }


def _client() -> httpx.Client:
    return httpx.Client(base_url=_base_url() + "/rest/v1", headers=headers(), timeout=8.0)


def available() -> bool:
    """True when Supabase is configured AND every required table is reachable."""
    global _AVAILABLE
    if _AVAILABLE is not None:
        return _AVAILABLE
    if not configured():
        _AVAILABLE = False
        return False
    try:
        with httpx.Client(base_url=_base_url() + "/rest/v1", headers=headers(), timeout=8.0) as c:
            for table in REQUIRED_TABLES:
                r = c.get(f"/{table}?limit=1")
                if r.status_code != 200:
                    _AVAILABLE = False
                    return False
        _AVAILABLE = True
    except Exception:
        _AVAILABLE = False
    return _AVAILABLE


def _raise(r: httpx.Response) -> None:
    try:
        msg = f"{r.status_code} {r.request.method} {r.url.path}: {r.text[:500]}"
    except Exception:
        msg = f"HTTP {r.status_code}"
    raise httpx.HTTPStatusError(msg, request=r.request, response=r)


def insert(table: str, rows: list[dict[str, Any]], on_conflict: str | None = None) -> list[dict[str, Any]]:
    """POST rows. With ``on_conflict`` this is an idempotent upsert."""
    params = {"on_conflict": on_conflict} if on_conflict else None
    prefer = "resolution=ignore-duplicates" if on_conflict else ""
    with httpx.Client(base_url=_base_url() + "/rest/v1", headers=headers(prefer), timeout=8.0) as c:
        r = c.post(f"/{table}", params=params, json=rows)
        if r.status_code not in (200, 201):
            _raise(r)
        return r.json()


def update(table: str, column: str, value: Any, body: dict[str, Any]) -> list[dict[str, Any]]:
    """PATCH rows matching ``column=eq.<value>``."""
    with httpx.Client(base_url=_base_url() + "/rest/v1", headers=headers(), timeout=8.0) as c:
        r = c.patch(f"/{table}?{column}=eq.{value}", json=body)
        if r.status_code != 200:
            _raise(r)
        return r.json()


def select(table: str, column: str, value: Any, limit: int = 10) -> list[dict[str, Any]]:
    with httpx.Client(base_url=_base_url() + "/rest/v1", headers=headers(), timeout=8.0) as c:
        r = c.get(f"/{table}?{column}=eq.{value}&limit={limit}")
        if r.status_code != 200:
            _raise(r)
        return r.json()


def select_all(table: str, limit: int = 50) -> list[dict[str, Any]]:
    with httpx.Client(base_url=_base_url() + "/rest/v1", headers=headers(), timeout=8.0) as c:
        r = c.get(f"/{table}?limit={limit}")
        if r.status_code != 200:
            _raise(r)
        return r.json()
