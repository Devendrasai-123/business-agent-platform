"""File-backed implementation of the persistence contract.

This module is the swap-in target for Laptop 4's Supabase layer. Every public
function here mirrors the exact signature used by ``backend/persistence/store.py``
(which delegates here when this module is importable). Laptop 4 replaces the
bodies with Supabase queries, keeping the same names, signatures, and shapes,
and the whole platform moves to Supabase with zero changes elsewhere.

A best-effort write-through mirror to the user's live Supabase project runs on
a background worker via ``supabase_mirror`` when ``SUPABASE_URL``/``SUPABASE_KEY``
are configured; it never blocks or breaks the file path (see
``backend/db/supabase_mirror.py``).

Concurrency
-----------
``_DATA`` is a module-global cache. Every public function performs its entire
``_load() -> mutate -> _persist()`` cycle while holding ``_LOCK``. This makes
read-modify-write atomic within the process so a concurrent read (e.g. status
polling) can never replace the global cache between another writer's load and
persist, which previously caused randomly dropped step_outputs/status updates.

Shapes
------
workflow record
    {id, workflow_type, fields, request, status, current_agent, reason,
     step_outputs, report, resume_step, paused_at, created_at, updated_at}
approval record
    {id, workflow_id, workflow_type, requested_action, reason, amount, status,
     resolved_by, resolved_at, created_at}
long-memory entry
    {workflow_id, workflow_type, summary, learnings, created_at}
"""

from __future__ import annotations

import datetime
import json
import os
import threading
import uuid
from typing import Any

_LOCK = threading.RLock()
_DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
_DATA_FILE = os.path.join(_DATA_DIR, "db_state.json")
_REGISTRY_FILE = os.path.join(_DATA_DIR, "workflow_registry.json")

_DATA: dict[str, Any] = {"workflows": {}, "approvals": {}, "long_memory": []}


_MIRROR: Any | None = None
_MIRROR_LOADED = False


def _mirror() -> Any | None:
    """Lazily import the Supabase write-through mirror (never raises)."""
    global _MIRROR, _MIRROR_LOADED
    if not _MIRROR_LOADED:
        _MIRROR_LOADED = True
        try:
            from . import supabase_mirror

            _MIRROR = supabase_mirror
        except Exception:
            _MIRROR = None
    return _MIRROR


def _now() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def _load() -> None:
    global _DATA
    if os.path.exists(_DATA_FILE):
        try:
            with open(_DATA_FILE, "r", encoding="utf-8") as fh:
                loaded = json.load(fh)
            if isinstance(loaded, dict):
                loaded.setdefault("workflows", {})
                loaded.setdefault("approvals", {})
                loaded.setdefault("long_memory", [])
                _DATA = loaded
        except (json.JSONDecodeError, OSError):
            pass


def _persist() -> None:
    try:
        os.makedirs(_DATA_DIR, exist_ok=True)
        with open(_DATA_FILE, "w", encoding="utf-8") as fh:
            json.dump(_DATA, fh, indent=2, default=str)
    except OSError:
        pass


# ------------------------------------------------------------------- workflows


def create_workflow(workflow_type: str, fields: dict[str, Any], request: str = "") -> dict[str, Any]:
    with _LOCK:
        _load()
        wf_id = f"wf_{uuid.uuid4().hex[:12]}"
        record = {
            "id": wf_id,
            "workflow_type": workflow_type,
            "fields": fields,
            "request": request,
            "status": "running",
            "current_agent": None,
            "reason": None,
            "step_outputs": [],
            "report": None,
            "resume_step": None,
            "paused_at": None,
            "created_at": _now(),
            "updated_at": _now(),
        }
        _DATA["workflows"][wf_id] = record
        _persist()
        mirror = _mirror()
        if mirror is not None:
            mirror.emit_workflow(record, created=True)
        return dict(record)


def get_workflow(workflow_id: str) -> dict[str, Any] | None:
    with _LOCK:
        _load()
        record = _DATA["workflows"].get(workflow_id)
        return dict(record) if record else None


def update_workflow_status(
    workflow_id: str,
    status: str,
    current_agent: str | None = None,
    reason: str | None = None,
    resume_step: str | None = None,
) -> dict[str, Any] | None:
    with _LOCK:
        _load()
        record = _DATA["workflows"].get(workflow_id)
        if record is None:
            return None
        record["status"] = status
        if current_agent is not None:
            record["current_agent"] = current_agent
        record["reason"] = reason
        if resume_step is not None:
            record["resume_step"] = resume_step
        record["updated_at"] = _now()
        _persist()
        mirror = _mirror()
        if mirror is not None:
            mirror.emit_workflow(record)
        return dict(record)


def log_agent_output(workflow_id: str, agent: str, output: Any, retry: bool = False) -> None:
    with _LOCK:
        _load()
        record = _DATA["workflows"].get(workflow_id)
        if record is None:
            return
        record["step_outputs"].append(
            {
                "agent": agent,
                "output": output,
                "retry": bool(retry),
                "ts": _now(),
            }
        )
        record["updated_at"] = _now()
        _persist()
        mirror = _mirror()
        if mirror is not None:
            mirror.emit_agent_output(workflow_id, agent, record["step_outputs"][-1])


def get_report(workflow_id: str) -> dict[str, Any] | None:
    with _LOCK:
        _load()
        record = _DATA["workflows"].get(workflow_id)
        return dict(record["report"]) if record and record.get("report") else None


def save_report(workflow_id: str, report: dict[str, Any]) -> dict[str, Any]:
    with _LOCK:
        _load()
        record = _DATA["workflows"].setdefault(
            workflow_id,
            {"id": workflow_id, "status": "running", "step_outputs": []},
        )
        record["report"] = report
        record["updated_at"] = _now()
        _persist()
        mirror = _mirror()
        if mirror is not None:
            mirror.emit_report(workflow_id, report, record["updated_at"])
        return dict(report)


# -------------------------------------------------------------------- registry


def get_workflow_registry() -> dict[str, Any]:
    try:
        with open(_REGISTRY_FILE, "r", encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, json.JSONDecodeError):
        return {"workflows": []}


def get_workflow_type_info(workflow_type: str) -> dict[str, Any] | None:
    for entry in get_workflow_registry().get("workflows", []):
        if entry.get("name") == workflow_type:
            return dict(entry)
    return None


# ------------------------------------------------------------------ approvals


def create_approval(
    workflow_id: str,
    reason: str,
    requested_action: str,
    workflow_type: str | None = None,
    amount: float | None = None,
) -> dict[str, Any]:
    with _LOCK:
        _load()
        approval_id = f"ap_{uuid.uuid4().hex[:10]}"
        record = {
            "id": approval_id,
            "workflow_id": workflow_id,
            "workflow_type": workflow_type,
            "requested_action": requested_action,
            "reason": reason,
            "amount": amount,
            "status": "pending",
            "resolved_by": None,
            "resolved_at": None,
            "created_at": _now(),
        }
        _DATA["approvals"][approval_id] = record
        _persist()
        mirror = _mirror()
        if mirror is not None:
            mirror.emit_approval(record, created=True)
        return dict(record)


def get_approval(approval_id: str) -> dict[str, Any] | None:
    with _LOCK:
        _load()
        record = _DATA["approvals"].get(approval_id)
        return dict(record) if record else None


def get_approvals(status: str | None = "pending") -> list[dict[str, Any]]:
    with _LOCK:
        _load()
        items = list(_DATA["approvals"].values())
    if status:
        items = [a for a in items if a.get("status") == status]
    return sorted(items, key=lambda a: a.get("created_at", ""), reverse=True)


def resolve_approval(approval_id: str, decision: str, resolved_by: str = "human") -> dict[str, Any] | None:
    if decision not in ("approved", "rejected"):
        raise ValueError("decision must be 'approved' or 'rejected'")
    with _LOCK:
        _load()
        record = _DATA["approvals"].get(approval_id)
        if record is None:
            return None
        record["status"] = decision
        record["resolved_by"] = resolved_by
        record["resolved_at"] = _now()
        _persist()
        mirror = _mirror()
        if mirror is not None:
            mirror.emit_approval(record)
        return dict(record)


# ------------------------------------------------------------- long-term memory


def save_run_summary(workflow_id: str, summary: dict[str, Any]) -> None:
    with _LOCK:
        _load()
        entry = {
            "workflow_id": workflow_id,
            "workflow_type": summary.get("workflow_type"),
            "summary": summary.get("summary", ""),
            "learnings": summary.get("learnings", ""),
            "created_at": _now(),
        }
        _DATA["long_memory"].append(entry)
        _persist()
        mirror = _mirror()
        if mirror is not None:
            mirror.emit_run_summary(entry)


def get_long_memory(workflow_type: str | None = None, limit: int = 5) -> list[dict[str, Any]]:
    with _LOCK:
        _load()
        items = list(_DATA["long_memory"])
    if workflow_type:
        items = [m for m in items if m.get("workflow_type") == workflow_type]
    return sorted(items, key=lambda m: m.get("created_at", ""), reverse=True)[:limit]


# -------------------------------------------------------------------- history


def get_workflow_history(limit: int = 20) -> list[dict[str, Any]]:
    with _LOCK:
        _load()
        items = list(_DATA["workflows"].values())
    items.sort(key=lambda w: w.get("created_at", ""), reverse=True)
    return items[:limit]
