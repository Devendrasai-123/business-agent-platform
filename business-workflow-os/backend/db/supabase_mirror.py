"""Best-effort write-through mirror of the file store into the user's Supabase.

The JSON file in ``backend/db/queries.py`` remains the authoritative store; this
module keeps a copy of every write in Supabase so the team's Supabase tables are
live without risking the demo. Writes are enqueued and applied on a background
worker so Supabase latency/outage can never block a workflow run.

Mapping notes (Supabase schema differs from the file shape):
    * ``workflow_runs.id`` is a Postgres ``uuid`` but the file store uses
      ``wf_<hex>`` ids, so every file id is mapped to a stable
      ``uuid5("business-workflow-os/<id>")``. The derived id is used for
      ``workflow_run_id`` foreign keys too, keeping the mirror self-consistent.
    * ``workflow_runs`` has no ``fields``/``request``/``step_outputs``/``reason``
      columns; only ``workflow_type/status/current_agent/timestamps`` are kept.
    * ``agent_output_history.output_data`` receives the raw agent output (jsonb).
    * ``approvals.description`` receives the requested action + reason.
    * ``long_memory`` does not exist in the user's project; those writes are
      skipped (counted, never failing).

Nothing here ever logs keys or secrets. Supabase failures increment counters
exposed via ``stats()`` / ``status()``.
"""

from __future__ import annotations

import queue
import threading
import uuid
from typing import Any

from . import supabase_client as _sb

_NS = uuid.UUID("b7b2a6f4-6a1c-4f2e-9a3d-8c1b5e7a9f0d")
_EVENT_PREFIX = "business-workflow-os/"

_QUEUE: "queue.Queue[tuple[str, dict[str, Any]] | None]" = queue.Queue(maxsize=2000)
_LOCK = threading.Lock()
_WORKER: threading.Thread | None = None
_STATS = {
    "enqueued": 0,
    "applied": 0,
    "failed": 0,
    "skipped_missing_table": 0,
    "dropped_full_queue": 0,
}
_LAST_ERROR: str | None = None
_BUSY = threading.Event()
_BUSY.set()


def _sb_id(file_id: str) -> str:
    return str(uuid.uuid5(_NS, _EVENT_PREFIX + file_id))


# Supabase ``workflow_runs.status`` only accepts running/completed/failed
# (CHECK constraint 23514). In-flight file statuses are folded to ``running``;
# the authoritative file store keeps the real status (paused, pending_approval).
_STATUS_MAP = {
    "pending_approval": "running",
    "paused": "running",
    "pending": "running",
}


def _map_status(status: str | None) -> str | None:
    if status is None:
        return None
    return _STATUS_MAP.get(status, status)


def enabled() -> bool:
    try:
        return _sb.configured()
    except Exception:
        return False


def stats() -> dict[str, Any]:
    with _LOCK:
        return dict(_STATS)


def status() -> dict[str, Any]:
    """Human-safe mirror status (no keys)."""
    try:
        configured = _sb.configured()
    except Exception:
        configured = False
    with _LOCK:
        last_error = _LAST_ERROR
    return {
        "enabled": configured,
        **stats(),
        "queue_backlog": _QUEUE.qsize(),
        "last_error": last_error,
    }


def emit(kind: str, payload: dict[str, Any]) -> None:
    """Enqueue an event for the background worker. Never raises."""
    try:
        _start_worker()
    except Exception:
        return
    with _LOCK:
        _STATS["enqueued"] += 1
    try:
        _QUEUE.put((kind, payload), block=False)
    except queue.Full:
        with _LOCK:
            _STATS["dropped_full_queue"] += 1


def flush(timeout: float = 15.0) -> bool:
    """Block until the worker drains the queue and finishes in-flight work."""
    deadline = timeout
    while deadline > 0:
        with _LOCK:
            idle = _BUSY.is_set()
        if idle and _QUEUE.empty():
            return True
        worker = _WORKER
        if not (worker and worker.is_alive()):
            return _QUEUE.empty()
        worker.join(timeout=min(0.25, deadline))
        deadline -= 0.25
    return False


def _start_worker() -> None:
    global _WORKER
    with _LOCK:
        if _WORKER is None or not _WORKER.is_alive():
            _WORKER = threading.Thread(target=_run, name="supabase-mirror", daemon=True)
            _WORKER.start()


def _run() -> None:
    while True:
        item = _QUEUE.get()
        if item is None:
            return
        _BUSY.clear()
        kind, payload = item
        try:
            _apply(kind, payload)
        except Exception as exc:
            with _LOCK:
                _STATS["failed"] += 1
                global _LAST_ERROR
                _LAST_ERROR = f"{kind}: {type(exc).__name__}: {exc}"
        finally:
            _BUSY.set()
            _QUEUE.task_done()


def _apply(kind: str, payload: dict[str, Any]) -> None:
    if kind == "workflow_created":
        _write_workflow(payload, created=True)
    elif kind == "workflow_updated":
        _write_workflow(payload, created=False)
    elif kind == "agent_output":
        _write_agent_output(payload)
    elif kind == "report":
        _write_report(payload)
    elif kind == "approval_created":
        _write_approval(payload, created=True)
    elif kind == "approval_resolved":
        _write_approval(payload, created=False)
    elif kind == "run_summary":
        _skip_missing_table("long_memory")
        return
    else:
        return
    with _LOCK:
        _STATS["applied"] += 1


def _skip_missing_table(table: str) -> None:
    with _LOCK:
        _STATS["skipped_missing_table"] += 1


def _write_workflow(payload: dict[str, Any], created: bool) -> None:
    row = {
        "id": _sb_id(payload["id"]),
        "workflow_type": payload.get("workflow_type"),
        "status": _map_status(payload.get("status")),
        "current_agent": payload.get("current_agent"),
        "created_at": payload.get("created_at"),
        "updated_at": payload.get("updated_at"),
    }
    if created:
        _sb.insert("workflow_runs", [row], on_conflict="id")
    else:
        _sb.update("workflow_runs", "id", _sb_id(payload["id"]), row)


def _write_agent_output(payload: dict[str, Any]) -> None:
    step = payload.get("step", {})
    row = {
        "id": str(uuid.uuid5(_NS, _EVENT_PREFIX + payload["id"] + "/" + str(step.get("ts", "")) + "/" + str(payload.get("agent", "")))),
        "workflow_run_id": _sb_id(payload["id"]),
        "agent_name": payload.get("agent"),
        "input_data": {},
        "output_data": step.get("output"),
        "rationale": "retry" if step.get("retry") else None,
        "timestamp": step.get("ts"),
    }
    _sb.insert("agent_output_history", [row])


def _write_report(payload: dict[str, Any]) -> None:
    report = payload.get("report", {}) or {}
    row = {
        "id": str(uuid.uuid5(_NS, _EVENT_PREFIX + payload["id"] + "/report")),
        "workflow_run_id": _sb_id(payload["id"]),
        "summary_text": report.get("summary") if isinstance(report, dict) else str(report),
        "full_report": report,
        "created_at": payload.get("updated_at"),
    }
    _sb.insert("reports", [row])


def _write_approval(payload: dict[str, Any], created: bool) -> None:
    row = {
        "id": _sb_id(payload["id"]),
        "workflow_run_id": _sb_id(payload["workflow_id"]),
        "description": f"{payload.get('requested_action', 'action')}: {payload.get('reason', '')}",
        "status": payload.get("status"),
        "requested_at": payload.get("created_at"),
        "resolved_at": payload.get("resolved_at"),
    }
    if created:
        _sb.insert("approvals", [row], on_conflict="id")
    else:
        _sb.update("approvals", "id", _sb_id(payload["id"]), row)


# ---------------------------------------------------------------- convenience


def emit_workflow(record: dict[str, Any], created: bool = False) -> None:
    emit("workflow_created" if created else "workflow_updated", record)


def emit_agent_output(workflow_id: str, agent: str, step: dict[str, Any]) -> None:
    emit("agent_output", {"id": workflow_id, "agent": agent, "step": step})


def emit_report(workflow_id: str, report: dict[str, Any], updated_at: str) -> None:
    emit("report", {"id": workflow_id, "report": report, "updated_at": updated_at})


def emit_approval(record: dict[str, Any], created: bool = False) -> None:
    emit("approval_created" if created else "approval_resolved", record)


def emit_run_summary(entry: dict[str, Any]) -> None:
    emit("run_summary", entry)
