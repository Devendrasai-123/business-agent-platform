"""Tolerant .env loader shared by the integrations modules.

Reads ``backend/.env`` then the repository-root ``.env`` (the same locations
and rules as ``backend/config/litellm_config.py``):

- malformed lines never crash startup,
- an explicitly exported shell variable always wins (``setdefault``).

Integrations read their credentials through :func:`getenv` after a call to
:func:`load_env`.
"""

from __future__ import annotations

import os

_CANDIDATES = (
    os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"),
    os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), ".env"),
)

_LOADED = False


def load_env() -> None:
    global _LOADED
    if _LOADED:
        return
    for path in _CANDIDATES:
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


def getenv(key: str, default: str | None = None) -> str | None:
    load_env()
    return os.getenv(key, default)


def has_env(*keys: str) -> bool:
    return all(getenv(k) for k in keys)


def resolve_creds_path(*keys: str) -> str | None:
    for key in keys:
        value = getenv(key)
        if value:
            path = value.strip().strip('"').strip("'")
            if path and os.path.exists(path):
                return path
    return None
