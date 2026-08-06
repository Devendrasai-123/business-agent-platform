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
    _bootstrap_credentials()
    _LOADED = True


def _bootstrap_credentials() -> None:
    """Materialize inline Google service-account JSON for serverless deploys.

    Render/Vercel cannot ship a credentials file, so the service-account JSON
    is provided as the ``GOOGLE_CREDENTIALS_JSON`` env var. If it is set and no
    path-based variable already points at an existing file, write it to a
    temporary file and expose it via ``GOOGLE_SHEETS_CREDENTIALS_PATH`` (the
    primary key used by both the Sheets and Docs integrations).
    """
    inline = os.environ.get("GOOGLE_CREDENTIALS_JSON")
    if not inline:
        return
    for key in ("GOOGLE_SHEETS_CREDENTIALS_PATH", "GOOGLE_APPLICATION_CREDENTIALS"):
        value = os.environ.get(key)
        if value and os.path.exists(value.strip().strip('"').strip("'")):
            return
    try:
        import json
        import tempfile

        json.loads(inline)
    except (ValueError, TypeError):
        return
    fd, path = tempfile.mkstemp(suffix=".json", prefix="gcp_creds_")
    with os.fdopen(fd, "w", encoding="utf-8") as fh:
        fh.write(inline)
    os.environ["GOOGLE_SHEETS_CREDENTIALS_PATH"] = path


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
