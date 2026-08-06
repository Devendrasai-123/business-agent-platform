"""LiteLLM configuration for NVIDIA NIM / Google Gemini models.

Provider resolution order:
    1. ``NIM_API_KEY`` set        -> NVIDIA NIM via LiteLLM
    2. ``GEMINI_API_KEY`` set     -> Google Gemini via LiteLLM
    3. neither                    -> deterministic offline ``MockLLM`` so the
                                     full 6-agent chain still runs for the test
                                     checkpoint and the live demo.
"""

from __future__ import annotations

import os

from crewai.llm import LLM

NIM_MODEL = os.getenv("NIM_MODEL", "meta/llama3-70b-instruct")
NIM_BASE_URL = os.getenv("NIM_BASE_URL", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")

_PROVIDER_LABEL: str = "unconfigured"
_CACHED_LLM = None


def _load_env_tolerant() -> None:
    """Load .env files without crashing on malformed lines (like the pasted
    SUPABASE_URL line that breaks python-dotenv). Reads backend/.env then the
    repository-root .env. Uses setdefault so a real shell env wins."""
    candidates = [
        os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"),
        os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), ".env"),
    ]
    for path in candidates:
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


_load_env_tolerant()

AI_PROVIDER = os.getenv("AI_PROVIDER", "").strip().lower()


def _provider_label() -> str:
    if AI_PROVIDER == "mock":
        return "offline-mock"
    if os.getenv("NIM_API_KEY") or os.getenv("NVIDIA_NIM_API_KEY"):
        return "nvidia-nim"
    if os.getenv("GEMINI_API_KEY"):
        return "google-gemini"
    return "offline-mock"


def get_llm() -> LLM:
    """Return the configured (cached) LLM shared by all 6 agents."""
    global _PROVIDER_LABEL, _CACHED_LLM
    _PROVIDER_LABEL = _provider_label()

    if _CACHED_LLM is not None:
        return _CACHED_LLM

    nim_key = os.getenv("NIM_API_KEY") or os.getenv("NVIDIA_NIM_API_KEY") or os.getenv("NVIDIA_API_KEY")
    if AI_PROVIDER == "mock":
        nim_key = ""

    if nim_key:
        base_url = NIM_BASE_URL or None
        _CACHED_LLM = LLM(
            model=f"nvidia_nim/{NIM_MODEL}",
            api_key=nim_key,
            base_url=base_url,
            temperature=0.2,
        )
        return _CACHED_LLM

    gemini_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if AI_PROVIDER == "mock":
        gemini_key = ""
    if gemini_key:
        _CACHED_LLM = LLM(
            model=f"gemini/{GEMINI_MODEL}",
            api_key=gemini_key,
            temperature=0.2,
            is_litellm=True,
        )
        return _CACHED_LLM

    from .mock_llm import MockLLM

    # Offline path must be deterministic: disable the connector's random
    # transient-failure so the test checkpoint and demo don't flake. A value
    # explicitly exported by the user is preserved (setdefault), and the retry
    # path can still be demonstrated deterministically via ``simulate_failure``.
    os.environ.setdefault("CONNECTOR_FAIL_CHANCE", "0")

    llm = MockLLM(model="mock/deterministic")

    _CACHED_LLM = llm
    return llm


def provider_name() -> str:
    """Human-readable label for the active model provider."""
    return _PROVIDER_LABEL
