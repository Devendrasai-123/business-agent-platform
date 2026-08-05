<<<<<<< HEAD
"""Async workflow runner helpers."""

from ..agents.crew import run_crew


def run_background(workflow_name: str) -> dict:
    return run_crew(workflow_name)
=======
"""Background run management: thread-per-workflow, DB-backed status/report lookup.

``POST /workflow/trigger`` persists a run (via the persistence adapter) and
returns immediately with a ``workflow_id`` while the six-agent chain executes in
a daemon thread. Status and reports are read back from the persistence layer so
the API stays correct across restarts, approval pauses, and resumes.

The same helper is used to resume a workflow that paused for a human approval
(``POST /approvals/{id}/resolve`` with decision=approved).
"""

from __future__ import annotations

import threading
from typing import Optional

from .. import persistence as db
from ..agents.agents import AGENT_NAMES
from ..agents.crew import run_crew


class RunManager:
    """Registry of live runs: track threads, read truth from persistence."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._known: set[str] = set()

    def start(self, request: dict) -> dict:
        """Persist a new queued run and kick off its background thread.

        Returns the lightweight run envelope (workflow_id, status) that the
        trigger endpoint can return immediately.
        """
        workflow_type = (request or {}).get("workflow_type")
        # The engine reads the full trigger request back from run["payload"]
        # (raw_text, mode, workflow_type + entity payload), so store the whole
        # request dict here - not just the entity sub-payload.
        workflow_id = db.create_workflow(workflow_type, request or {})
        with self._lock:
            self._known.add(workflow_id)
        thread = threading.Thread(
            target=self._execute,
            args=(workflow_id, request),
            daemon=True,
        )
        thread.start()
        return {
            "workflow_id": workflow_id,
            "status": "queued",
            "workflow_type": workflow_type,
        }

    def _execute(self, workflow_id: str, request: dict) -> None:
        try:
            run_crew(workflow_id, request)
        except Exception as exc:  # noqa: BLE001 - surface any failure via status
            # Feature 11: the run must land on a clear "failed" status, never hang.
            db.update_workflow_status(workflow_id, "failed", current_agent=None)
            state = (db.get_workflow(workflow_id) or {}).get("state") or {}
            state.setdefault("error", f"Background runner failed: {str(exc)[:300]}")
            db.update_workflow_state(workflow_id, state)

    def resume(self, workflow_id: str) -> None:
        """Re-start a paused workflow from its saved checkpoint (approval gate)."""
        thread = threading.Thread(
            target=self._execute,
            args=(workflow_id, db.get_workflow(workflow_id).get("payload") or {}),
            daemon=True,
        )
        thread.start()

    def get(self, workflow_id: str) -> Optional[dict]:
        """Snapshot of a run read from the persistence layer, or None."""
        run = db.get_workflow(workflow_id)
        if run is None:
            return None
        completed = [
            entry.get("agent") for entry in run.get("agent_output_history", [])
            if entry.get("agent")
        ]
        pending = [a for a in AGENT_NAMES if a not in completed]
        return {
            "workflow_id": run.get("workflow_id"),
            "status": run.get("status", "queued"),
            "workflow_type": run.get("workflow_type"),
            "current_agent": run.get("current_agent"),
            "completed_agents": completed,
            "pending_agents": pending,
            "created_at": run.get("created_at"),
            "updated_at": run.get("updated_at"),
            "summary": run.get("summary"),
            "report": run.get("report"),
            "error": run.get("error"),
        }


# Module-level singleton used by the FastAPI app.
run_manager = RunManager()
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
