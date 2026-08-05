<<<<<<< HEAD
"""Long-term and short-term memory read/write helpers."""

from dataclasses import dataclass, field


@dataclass
class MemoryStore:
    short_term: dict[str, object] = field(default_factory=dict)
    long_term: dict[str, object] = field(default_factory=dict)

    def read(self, key: str, scope: str = "short") -> object | None:
        store = self.long_term if scope == "long" else self.short_term
        return store.get(key)

    def write(self, key: str, value: object, scope: str = "short") -> None:
        store = self.long_term if scope == "long" else self.short_term
        store[key] = value
=======
"""Long Memory and Short Memory.

Feature 4: this layer wraps the persistence adapter (Laptop 4's queries.py or
the local JSON fallback) so agents get clean memory APIs without touching DB
details:

    * get_long_memory(workflow_type)  - past similar runs for the Planning Agent
    * write_run_summary(workflow_id, summary, learnings) - Reporting Agent
    * get_session_context(workflow_id) - Short Memory: this run's state so far

ShortMemory is an additional in-process key/value store for anything transient.
"""

from __future__ import annotations

import threading
from typing import Any, Optional

from .. import persistence as _db


def get_long_memory(workflow_type: str, limit: int = 5) -> list[dict]:
    """Long Memory: past similar workflow runs for Planning Agent context."""
    return _db.get_long_memory(workflow_type, limit)


def write_run_summary(
    workflow_id: str, summary: str, learnings: Optional[list] = None
) -> None:
    """Reporting Agent hook: persist this run's summary + learnings to Long Memory."""
    _db.write_run_summary(workflow_id, summary, learnings)


def get_session_context(workflow_id: str) -> Optional[dict]:
    """Short Memory: the current run's state so far."""
    return _db.get_session_context(workflow_id)


class ShortMemory:
    """In-process, session-scoped key/value memory (ephemeral)."""

    def __init__(self) -> None:
        self._store: dict[str, Any] = {}
        self._lock = threading.Lock()

    def read(self, key: str, default: Any = None) -> Any:
        with self._lock:
            return self._store.get(key, default)

    def write(self, key: str, value: Any) -> None:
        with self._lock:
            self._store[key] = value

    def delete(self, key: str) -> None:
        with self._lock:
            self._store.pop(key, None)


# Module-level singleton for transient in-process memory.
short_memory = ShortMemory()
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
