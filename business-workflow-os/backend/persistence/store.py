"""Persistence layer with a swap-in seam for Laptop 4's ``/backend/db/queries.py``.

If ``backend/db/queries.py`` exists, every call here delegates to it so the
team can move to Supabase without touching the agents or API layer. Otherwise a
self-contained store (in-process dict + JSON file) is used so the demo runs
standalone.

Laptop 4 should implement ``backend/db/queries.py`` exposing the same function
names as the public functions in this module.
"""

from __future__ import annotations

import datetime
import importlib
import json
import os
import threading
import uuid
from typing import Any

_LOCK = threading.RLock()

_BASE_DIR = os.path.dirname(os.path.abspath(__file__))
_DATA_FILE = os.path.join(_BASE_DIR, "data.json")
_REGISTRY_FILE = os.path.join(_BASE_DIR, "..", "data", "workflow_registry.json")

_DATA: dict[str, Any] = {"workflows": {}, "approvals": {}, "long_memory": []}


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
        with open(_DATA_FILE, "w", encoding="utf-8") as fh:
            json.dump(_DATA, fh, indent=2, default=str)
    except OSError:
        pass


def _queries_module() -> Any | None:
    for name in ("backend.db.queries", "db.queries"):
        try:
            return importlib.import_module(name)
        except ImportError:
            continue
    return None


def _delegate(name: str, *args: Any, **kwargs: Any) -> Any:
    module = _queries_module()
    fn = getattr(module, name, None) if module else None
    if callable(fn):
        return fn(*args, **kwargs)
    return None


# ------------------------------------------------------------------ workflows


def create_workflow(workflow_type: str, fields: dict[str, Any], request: str = "") -> dict[str, Any]:
    external = _delegate("create_workflow", workflow_type, fields, request)
    if external is not None:
        return external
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
        return dict(record)


def get_workflow(workflow_id: str) -> dict[str, Any] | None:
    external = _delegate("get_workflow", workflow_id)
    if external is not None:
        return external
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
    external = _delegate(
        "update_workflow_status", workflow_id, status, current_agent, reason, resume_step
    )
    if external is not None:
        return external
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
        return dict(record)


def log_agent_output(workflow_id: str, agent: str, output: Any, retry: bool = False) -> None:
    external = _delegate("log_agent_output", workflow_id, agent, output, retry)
    if external is not None:
        return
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


def get_report(workflow_id: str) -> dict[str, Any] | None:
    external = _delegate("get_report", workflow_id)
    if external is not None:
        return external
    with _LOCK:
        _load()
        record = _DATA["workflows"].get(workflow_id)
        return dict(record["report"]) if record and record.get("report") else None


def save_report(workflow_id: str, report: dict[str, Any]) -> dict[str, Any]:
    external = _delegate("save_report", workflow_id, report)
    if external is not None:
        return external
    with _LOCK:
        _load()
        record = _DATA["workflows"].setdefault(
            workflow_id,
            {"id": workflow_id, "status": "running", "step_outputs": []},
        )
        record["report"] = report
        record["updated_at"] = _now()
        _persist()
        return dict(report)


# ------------------------------------------------------------------- registry


def get_workflow_registry() -> dict[str, Any]:
    external = _delegate("get_workflow_registry")
    if external is not None:
        return external
    try:
        with open(_REGISTRY_FILE, "r", encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, json.JSONDecodeError):
        return {"workflows": []}


def get_workflow_type_info(workflow_type: str) -> dict[str, Any] | None:
    external = _delegate("get_workflow_type_info", workflow_type)
    if external is not None:
        return external
    registry = get_workflow_registry()
    for entry in registry.get("workflows", []):
        if entry.get("name") == workflow_type:
            return entry
    return None


# ------------------------------------------------------------------ approvals


def create_approval(
    workflow_id: str,
    reason: str,
    requested_action: str,
    workflow_type: str | None = None,
    amount: float | None = None,
) -> dict[str, Any]:
    external = _delegate(
        "create_approval", workflow_id, reason, requested_action, workflow_type, amount
    )
    if external is not None:
        return external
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
        return dict(record)


def get_approval(approval_id: str) -> dict[str, Any] | None:
    external = _delegate("get_approval", approval_id)
    if external is not None:
        return external
    with _LOCK:
        _load()
        record = _DATA["approvals"].get(approval_id)
        return dict(record) if record else None


def get_approvals(status: str | None = "pending") -> list[dict[str, Any]]:
    external = _delegate("get_approvals", status)
    if external is not None:
        return external
    with _LOCK:
        _load()
        items = list(_DATA["approvals"].values())
    if status:
        items = [a for a in items if a.get("status") == status]
    return sorted(items, key=lambda a: a.get("created_at", ""), reverse=True)


def resolve_approval(approval_id: str, decision: str, resolved_by: str = "human") -> dict[str, Any] | None:
    external = _delegate("resolve_approval", approval_id, decision, resolved_by)
    if external is not None:
        return external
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
        return dict(record)


# ------------------------------------------------------------- long-term memory


def save_run_summary(workflow_id: str, summary: dict[str, Any]) -> None:
    external = _delegate("save_run_summary", workflow_id, summary)
    if external is not None:
        return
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


def get_long_memory(workflow_type: str | None = None, limit: int = 5) -> list[dict[str, Any]]:
    external = _delegate("get_long_memory", workflow_type, limit)
    if external is not None:
        return external
    with _LOCK:
        _load()
        items = list(_DATA["long_memory"])
    if workflow_type:
        items = [m for m in items if m.get("workflow_type") == workflow_type]
    return sorted(items, key=lambda m: m.get("created_at", ""), reverse=True)[:limit]


# -------------------------------------------------------------------- history


def get_workflow_history(limit: int = 20) -> list[dict[str, Any]]:
    external = _delegate("get_workflow_history", limit)
    if external is not None:
        return external
    with _LOCK:
        _load()
        items = list(_DATA["workflows"].values())
    items.sort(key=lambda w: w.get("created_at", ""), reverse=True)
    return items[:limit]
