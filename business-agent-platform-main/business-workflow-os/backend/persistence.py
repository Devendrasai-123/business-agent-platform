"""Persistence adapter: Supabase (Laptop 4's queries.py) with a local JSON fallback.

Laptop 4 owns the real Supabase implementation in ``backend/db/queries.py``.
This module is the ONLY place the rest of the backend talks to storage. It
delegates to ``queries.py`` when that file exists, and otherwise falls back to
a local JSON-backed store so the demo runs live with zero setup.

To switch to Supabase, implement these functions in ``backend/db/queries.py``
with these EXACT signatures (this is the contract to coordinate with Laptop 4):

    create_workflow(workflow_type, payload) -> workflow_id (str)
    get_workflow(workflow_id) -> dict
    update_workflow_status(workflow_id, status, current_agent=None) -> None
    update_workflow_state(workflow_id, state) -> None
    log_agent_output(workflow_id, agent_name, output) -> None
    save_report(workflow_id, report, summary) -> None
    get_report(workflow_id) -> dict | None
    get_workflow_history(limit=50) -> list[dict]
    get_workflow_registry() -> list[dict]
    create_approval(workflow_id, branch_point, context, amount=None) -> approval_id (str)
    get_approval(approval_id) -> dict
    resolve_approval(approval_id, decision, approver=None) -> None
    get_pending_approvals() -> list[dict]
    get_long_memory(workflow_type, limit=5) -> list[dict]
    write_run_summary(workflow_id, summary, learnings=None) -> None
    get_session_context(workflow_id) -> dict

When Laptop 4's file lands with these, every call below automatically routes
to Supabase. Until then the local JSON store is used, so nothing blocks.
"""

from __future__ import annotations

import json
import os
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional
from uuid import uuid4

DATA_DIR = Path(__file__).resolve().parent / "data"

_lock = threading.Lock()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# --------------------------------------------------------------------------
# Local fallback store (JSON files under backend/data/)
# --------------------------------------------------------------------------

class LocalStore:
    """File-backed store that mirrors the Supabase tables for offline demo."""

    def __init__(self, data_dir: Path = DATA_DIR) -> None:
        self.data_dir = Path(data_dir)
        self.runs_dir = self.data_dir / "runs"
        self.approvals_dir = self.data_dir / "approvals"
        self.long_memory_file = self.data_dir / "long_memory.json"
        self.registry_file = self.data_dir / "workflow_registry.json"
        self.runs_dir.mkdir(parents=True, exist_ok=True)
        self.approvals_dir.mkdir(parents=True, exist_ok=True)

    # -- helpers ------------------------------------------------------------
    def _run_path(self, workflow_id: str) -> Path:
        return self.runs_dir / f"{workflow_id}.json"

    def _approval_path(self, approval_id: str) -> Path:
        return self.approvals_dir / f"{approval_id}.json"

    @staticmethod
    def _read_json(path: Path, default: Any) -> Any:
        if not path.exists():
            return default
        try:
            with open(path, "r", encoding="utf-8") as fh:
                return json.load(fh)
        except (json.JSONDecodeError, OSError):
            return default

    @staticmethod
    def _write_json(path: Path, data: Any) -> None:
        tmp = path.with_name(path.name + ".tmp")
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(data, fh, indent=2, ensure_ascii=False, default=str)
        os.replace(tmp, path)

    # -- workflows ----------------------------------------------------------
    def create_workflow(self, workflow_type: str, payload: Optional[dict] = None) -> str:
        workflow_id = f"wf_{uuid4().hex[:10]}"
        record = {
            "workflow_id": workflow_id,
            "workflow_type": workflow_type,
            "status": "queued",
            "current_agent": None,
            "created_at": _now(),
            "updated_at": _now(),
            "payload": payload or {},
            "state": None,
            "report": None,
            "summary": None,
            "error": None,
            "agent_output_history": [],
        }
        with _lock:
            self._write_json(self._run_path(workflow_id), record)
        return workflow_id

    def get_workflow(self, workflow_id: str) -> Optional[dict]:
        record = self._read_json(self._run_path(workflow_id), None)
        return record

    def _get_or_create_workflow(self, workflow_id: str) -> dict:
        record = self.get_workflow(workflow_id)
        if record is None:
            raise KeyError(f"Unknown workflow_id: {workflow_id}")
        return record

    def update_workflow_status(
        self, workflow_id: str, status: str, current_agent: Optional[str] = None
    ) -> None:
        with _lock:
            record = self._get_or_create_workflow(workflow_id)
            record["status"] = status
            record["current_agent"] = current_agent
            record["updated_at"] = _now()
            self._write_json(self._run_path(workflow_id), record)

    def update_workflow_state(self, workflow_id: str, state: dict) -> None:
        with _lock:
            record = self._get_or_create_workflow(workflow_id)
            record["state"] = state
            record["updated_at"] = _now()
            self._write_json(self._run_path(workflow_id), record)

    def log_agent_output(self, workflow_id: str, agent_name: str, output: Any) -> None:
        with _lock:
            record = self._get_or_create_workflow(workflow_id)
            record.setdefault("agent_output_history", []).append(
                {"agent": agent_name, "output": output, "logged_at": _now()}
            )
            record["updated_at"] = _now()
            self._write_json(self._run_path(workflow_id), record)

    def save_report(self, workflow_id: str, report: dict, summary: str) -> None:
        with _lock:
            record = self._get_or_create_workflow(workflow_id)
            record["report"] = report
            record["summary"] = summary
            record["updated_at"] = _now()
            self._write_json(self._run_path(workflow_id), record)

    def get_report(self, workflow_id: str) -> Optional[dict]:
        return self.get_workflow(workflow_id)

    def get_workflow_history(self, limit: int = 50) -> list[dict]:
        items = []
        for path in self.runs_dir.glob("*.json"):
            record = self._read_json(path, None)
            if record:
                items.append(
                    {
                        "workflow_id": record.get("workflow_id"),
                        "workflow_type": record.get("workflow_type"),
                        "status": record.get("status"),
                        "summary": record.get("summary"),
                        "created_at": record.get("created_at"),
                        "updated_at": record.get("updated_at"),
                    }
                )
        items.sort(key=lambda r: (r.get("updated_at") or ""), reverse=True)
        return items[:limit]

    # -- workflow registry ---------------------------------------------------
    def get_workflow_registry(self) -> list[dict]:
        data = self._read_json(self.registry_file, {"workflows": []})
        return data.get("workflows", [])

    # -- approvals ------------------------------------------------------------
    def create_approval(
        self,
        workflow_id: str,
        branch_point: str,
        context: Optional[dict] = None,
        amount: Optional[float] = None,
    ) -> str:
        approval_id = f"appr_{uuid4().hex[:10]}"
        record = {
            "approval_id": approval_id,
            "workflow_id": workflow_id,
            "branch_point": branch_point,
            "context": context or {},
            "amount": amount,
            "status": "pending",
            "decision": None,
            "approver": None,
            "created_at": _now(),
            "resolved_at": None,
        }
        with _lock:
            self._write_json(self._approval_path(approval_id), record)
        return approval_id

    def get_approval(self, approval_id: str) -> Optional[dict]:
        return self._read_json(self._approval_path(approval_id), None)

    def resolve_approval(
        self, approval_id: str, decision: str, approver: Optional[str] = None
    ) -> None:
        with _lock:
            record = self.get_approval(approval_id)
            if record is None:
                raise KeyError(f"Unknown approval_id: {approval_id}")
            record["status"] = "resolved"
            record["decision"] = decision
            record["approver"] = approver or "system"
            record["resolved_at"] = _now()
            self._write_json(self._approval_path(approval_id), record)

    def get_pending_approvals(self) -> list[dict]:
        items = []
        for path in self.approvals_dir.glob("*.json"):
            record = self._read_json(path, None)
            if record and record.get("status") == "pending":
                items.append(record)
        items.sort(key=lambda r: (r.get("created_at") or ""), reverse=True)
        return items

    # -- long memory (past runs + learnings) ----------------------------------
    def _load_long_memory(self) -> dict:
        data = self._read_json(self.long_memory_file, None)
        if data is None:
            data = {"runs": [], "learnings": []}
            with _lock:
                self._write_json(self.long_memory_file, data)
        return data

    def get_long_memory(self, workflow_type: str, limit: int = 5) -> list[dict]:
        data = self._load_long_memory()
        runs = [r for r in data.get("runs", []) if r.get("workflow_type") == workflow_type]
        runs.sort(key=lambda r: (r.get("created_at") or ""), reverse=True)
        return runs[:limit]

    def write_run_summary(
        self,
        workflow_id: str,
        summary: str,
        learnings: Optional[list] = None,
    ) -> None:
        with _lock:
            data = self._load_long_memory()
            data.setdefault("runs", []).append(
                {
                    "workflow_id": workflow_id,
                    "workflow_type": self.get_workflow(workflow_id).get("workflow_type")
                    if self.get_workflow(workflow_id)
                    else None,
                    "summary": summary,
                    "created_at": _now(),
                }
            )
            for learning in learnings or []:
                data.setdefault("learnings", []).append(
                    {"text": learning, "recorded_at": _now()}
                )
            self._write_json(self.long_memory_file, data)

    # -- session context (short memory) ---------------------------------------
    def get_session_context(self, workflow_id: str) -> Optional[dict]:
        return self.get_workflow(workflow_id)


# --------------------------------------------------------------------------
# Supabase delegation (calls Laptop 4's queries.py)
# --------------------------------------------------------------------------

try:
    from .db import queries as _supabase  # type: ignore

    _HAS_SUPABASE = True
except Exception:  # backend/db/queries.py not present yet
    _HAS_SUPABASE = False


class SupabaseStore:
    """Thin delegate to Laptop 4's queries.py functions."""

    @staticmethod
    def create_workflow(workflow_type: str, payload: Optional[dict] = None) -> str:
        return _supabase.create_workflow(workflow_type, payload)

    @staticmethod
    def get_workflow(workflow_id: str) -> Optional[dict]:
        return _supabase.get_workflow(workflow_id)

    @staticmethod
    def update_workflow_status(workflow_id: str, status: str, current_agent=None) -> None:
        _supabase.update_workflow_status(workflow_id, status, current_agent)

    @staticmethod
    def update_workflow_state(workflow_id: str, state: dict) -> None:
        _supabase.update_workflow_state(workflow_id, state)

    @staticmethod
    def log_agent_output(workflow_id: str, agent_name: str, output: Any) -> None:
        _supabase.log_agent_output(workflow_id, agent_name, output)

    @staticmethod
    def save_report(workflow_id: str, report: dict, summary: str) -> None:
        _supabase.save_report(workflow_id, report, summary)

    @staticmethod
    def get_report(workflow_id: str) -> Optional[dict]:
        return _supabase.get_report(workflow_id)

    @staticmethod
    def get_workflow_history(limit: int = 50) -> list[dict]:
        return _supabase.get_workflow_history(limit)

    @staticmethod
    def get_workflow_registry() -> list[dict]:
        return _supabase.get_workflow_registry()

    @staticmethod
    def create_approval(workflow_id, branch_point, context=None, amount=None) -> str:
        return _supabase.create_approval(workflow_id, branch_point, context, amount)

    @staticmethod
    def get_approval(approval_id: str) -> Optional[dict]:
        return _supabase.get_approval(approval_id)

    @staticmethod
    def resolve_approval(approval_id: str, decision: str, approver=None) -> None:
        _supabase.resolve_approval(approval_id, decision, approver)

    @staticmethod
    def get_pending_approvals() -> list[dict]:
        return _supabase.get_pending_approvals()

    @staticmethod
    def get_long_memory(workflow_type: str, limit: int = 5) -> list[dict]:
        return _supabase.get_long_memory(workflow_type, limit)

    @staticmethod
    def write_run_summary(workflow_id, summary, learnings=None) -> None:
        _supabase.write_run_summary(workflow_id, summary, learnings)

    @staticmethod
    def get_session_context(workflow_id: str) -> Optional[dict]:
        return _supabase.get_session_context(workflow_id)


def _backend() -> Any:
    if _HAS_SUPABASE:
        return SupabaseStore
    return LocalStore()


# --------------------------------------------------------------------------
# Public API - the rest of the backend ONLY imports these.
# --------------------------------------------------------------------------

def create_workflow(workflow_type: str, payload: Optional[dict] = None) -> str:
    return _backend().create_workflow(workflow_type, payload)


def get_workflow(workflow_id: str) -> Optional[dict]:
    return _backend().get_workflow(workflow_id)


def update_workflow_status(
    workflow_id: str, status: str, current_agent: Optional[str] = None
) -> None:
    _backend().update_workflow_status(workflow_id, status, current_agent)


def update_workflow_state(workflow_id: str, state: dict) -> None:
    _backend().update_workflow_state(workflow_id, state)


def log_agent_output(workflow_id: str, agent_name: str, output: Any) -> None:
    _backend().log_agent_output(workflow_id, agent_name, output)


def save_report(workflow_id: str, report: dict, summary: str) -> None:
    _backend().save_report(workflow_id, report, summary)


def get_report(workflow_id: str) -> Optional[dict]:
    return _backend().get_report(workflow_id)


def get_workflow_history(limit: int = 50) -> list[dict]:
    return _backend().get_workflow_history(limit)


def get_workflow_registry() -> list[dict]:
    return _backend().get_workflow_registry()


def create_approval(
    workflow_id: str,
    branch_point: str,
    context: Optional[dict] = None,
    amount: Optional[float] = None,
) -> str:
    return _backend().create_approval(workflow_id, branch_point, context, amount)


def get_approval(approval_id: str) -> Optional[dict]:
    return _backend().get_approval(approval_id)


def resolve_approval(approval_id: str, decision: str, approver: Optional[str] = None) -> None:
    _backend().resolve_approval(approval_id, decision, approver)


def get_pending_approvals() -> list[dict]:
    return _backend().get_pending_approvals()


def get_long_memory(workflow_type: str, limit: int = 5) -> list[dict]:
    return _backend().get_long_memory(workflow_type, limit)


def write_run_summary(
    workflow_id: str, summary: str, learnings: Optional[list] = None
) -> None:
    _backend().write_run_summary(workflow_id, summary, learnings)


def get_session_context(workflow_id: str) -> Optional[dict]:
    return _backend().get_session_context(workflow_id)
