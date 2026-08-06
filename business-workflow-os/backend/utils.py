"""Small helpers shared across the backend."""

from __future__ import annotations

import json
import re
from typing import Any


def extract_json(text: str) -> dict[str, Any] | list[Any] | None:
    """Extract the first JSON object/array from agent output text.

    Tolerates markdown code fences and prose around the JSON.
    """
    if not isinstance(text, str):
        return None

    stripped = text.strip()
    if stripped.startswith("```"):
        stripped = re.sub(r"^```(?:json)?\s*", "", stripped)
        stripped = re.sub(r"\s*```$", "", stripped).strip()

    try:
        return json.loads(stripped)
    except json.JSONDecodeError:
        pass

    start = stripped.find("{")
    if start != -1:
        end = stripped.rfind("}")
        if end > start:
            try:
                return json.loads(stripped[start : end + 1])
            except json.JSONDecodeError:
                pass

    start = stripped.find("[")
    if start != -1:
        end = stripped.rfind("]")
        if end > start:
            try:
                return json.loads(stripped[start : end + 1])
            except json.JSONDecodeError:
                pass

    return None


def safe_dict(text: str) -> dict[str, Any]:
    result = extract_json(text)
    if isinstance(result, dict):
        return result
    if isinstance(result, list):
        return {"items": result}
    return {}
