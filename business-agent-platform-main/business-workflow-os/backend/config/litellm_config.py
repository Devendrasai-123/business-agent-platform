<<<<<<< HEAD
"""LiteLLM configuration for NVIDIA NIM models."""

NIM_MODEL = "meta/llama3-70b-instruct"
=======
"""LiteLLM configuration for NVIDIA NIM models, driven by environment variables.

Environment variables (all optional):

* ``NIM_MODEL``       - model name served by the NIM endpoint (default: a Llama 3.3 70B)
* ``NIM_BASE_URL``    - OpenAI-compatible base URL (default: NVIDIA hosted NIM)
* ``NIM_API_KEY``     - API key for the NIM endpoint (empty = deterministic mode)
* ``NIM_PROVIDER``    - LiteLLM provider prefix (default ``nim``)
* ``NIM_TEMPERATURE`` - sampling temperature (default 0.2)
* ``NIM_MAX_TOKENS``  - max output tokens (default 2048)
"""

from __future__ import annotations

import os

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:  # python-dotenv not installed yet - env vars still honored
    pass

NIM_MODEL = os.getenv("NIM_MODEL", "meta/llama-3.3-70b-instruct")
NIM_BASE_URL = os.getenv("NIM_BASE_URL", "https://integrate.api.nvidia.com/v1")
NIM_API_KEY = os.getenv("NIM_API_KEY", "")
NIM_PROVIDER = os.getenv("NIM_PROVIDER", "nim")
NIM_TEMPERATURE = float(os.getenv("NIM_TEMPERATURE", "0.2"))
NIM_MAX_TOKENS = int(os.getenv("NIM_MAX_TOKENS", "2048"))


def has_llm_credentials() -> bool:
    """True when an API key is configured, i.e. the CrewAI+LLM path can run."""
    return bool(NIM_API_KEY)


def model_id() -> str:
    """LiteLLM model string, e.g. ``nim/meta/llama-3.3-70b-instruct``."""
    return f"{NIM_PROVIDER}/{NIM_MODEL}"


def build_llm():
    """Return a CrewAI ``LLM`` instance bound to NVIDIA NIM.

    Returns ``None`` when NIM credentials are absent (the deterministic engine
    is used instead) or when crewai is not installed.
    """
    if not has_llm_credentials():
        return None
    try:
        from crewai import LLM

        return LLM(
            model=model_id(),
            base_url=NIM_BASE_URL,
            api_key=NIM_API_KEY,
            temperature=NIM_TEMPERATURE,
            max_tokens=NIM_MAX_TOKENS,
        )
    except Exception:
        return None
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
