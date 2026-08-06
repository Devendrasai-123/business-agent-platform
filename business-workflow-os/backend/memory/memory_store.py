"""Memory layer: wraps backend/persistence/store.py (no DB logic lives here).

Long Memory  - summaries of past runs of the same workflow type, used by the
               Planning Agent to learn from previous executions.
Short Memory - live state of the current run (workflow record / resume point),
               used by the background runner to pause and resume across
               human-approval gates.

Laptop 4 owns the actual persistence (Supabase). These helpers only add the
agent-facing vocabulary on top of the persistence contract.
"""

from __future__ import annotations

from typing import Any

from ..persistence import store


def get_long_memory(workflow_type: str | None = None, limit: int = 5) -> list[dict[str, Any]]:
    """Return past similar runs so the Planning Agent can reference learnings."""
    return store.get_long_memory(workflow_type=workflow_type, limit=limit)


def write_run_summary(workflow_id: str, summary: dict[str, Any]) -> None:
    """Persist the Reporting Agent's learning back to Long Memory.

    ``summary`` is a dict with keys: workflow_type, summary, learnings.
    """
    store.save_run_summary(
        workflow_id,
        {
            "workflow_type": summary.get("workflow_type"),
            "summary": summary.get("summary", ""),
            "learnings": summary.get("learnings", ""),
        },
    )


def get_session_context(workflow_id: str) -> dict[str, Any] | None:
    """Short Memory: current run's state so far (resume point for approvals)."""
    return store.get_workflow(workflow_id)
