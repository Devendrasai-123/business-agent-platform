<<<<<<< HEAD
"""Wire agents and tasks into a crew runner."""

from .agents import AGENT_ROSTER
from .tasks import TASKS


def build_crew() -> dict:
    return {"agents": AGENT_ROSTER, "tasks": TASKS}


def run_crew(workflow_name: str) -> dict:
    return {"workflow": workflow_name, "status": "queued", "crew": build_crew()}
=======
"""Crew wiring: assemble the six agents + six tasks into a sequential Crew.

Two execution modes:

* Deterministic mode (default, DB-driven) - runs the six-agent chain through
  pure-Python step functions in :mod:`backend.workflow_engine`. This is what
  powers the live demo: per-agent status updates, retry-once, and approval
  pause/resume are all implemented here and it needs no API key.
* CrewAI mode (LLM-native) - runs a real CrewAI ``Crew`` with NVIDIA NIM via
  LiteLLM when ``NIM_API_KEY`` is set and ``mode="crewai"`` is requested. The
  same six agents/tasks are wired and the final result is persisted to the DB.

Both modes write to the persistence adapter (Laptop 4's queries.py or the
local JSON fallback) so the frontend contract is identical.
"""

from __future__ import annotations

import json

from .agents import build_agents, AGENT_NAMES
from .tasks import build_tasks


def build_crew():
    """Assemble and return a CrewAI ``Crew`` (sequential process)."""
    try:
        from crewai import Crew, Process
    except ImportError:
        raise RuntimeError("crewai is not installed. Run: pip install crewai")

    agents = build_agents()
    if not agents:
        raise RuntimeError("crewai is not installed. Run: pip install crewai")
    tasks = build_tasks(agents)
    return Crew(
        agents=list(agents.values()),
        tasks=tasks,
        process=Process.sequential,
        verbose=True,
        # Custom Long/Short memory handled by backend.memory.memory_store.
        memory=False,
    )


def should_use_crewai(request: dict) -> bool:
    """Whether the request should run through the real CrewAI + LLM path."""
    from ..config.litellm_config import has_llm_credentials

    mode = (request or {}).get("mode", "auto")
    return mode == "crewai" or (mode == "auto" and has_llm_credentials())


def run_crew(workflow_id: str, request: dict) -> dict:
    """Execute the six-agent chain for ``workflow_id`` and return the report dict.

    Dispatches to CrewAI+LLM when configured, otherwise runs the deterministic
    engine (which handles status updates, retries, and approval pauses).
    """
    if should_use_crewai(request):
        return run_crewai(workflow_id, request)

    from ..workflow_engine.engine import advance_workflow

    advance_workflow(workflow_id)
    run = get_workflow_or_report(workflow_id)
    return run or {"workflow_id": workflow_id, "status": "failed"}


def run_crewai(workflow_id: str, request: dict) -> dict:
    """Run the real CrewAI crew with the LLM and persist the result to the DB."""
    from .. import persistence as db

    db.update_workflow_status(workflow_id, "running", current_agent="intake_agent")
    crew = build_crew()
    result = crew.kickoff(
        inputs={
            "request": request,
            "task": {},
            "plan": {},
            "workflow_type": request.get("workflow_type"),
            "execution_params": {},
            "execution_result": {},
        }
    )
    raw = getattr(result, "raw", None) or str(result)
    try:
        parsed = json.loads(raw)
        if not isinstance(parsed, dict):
            raise ValueError("crew output is not a dict")
    except (TypeError, ValueError):
        parsed = {"summary": raw, "report": {"raw": raw}, "learnings": []}

    report = parsed.get("report") or {"raw": raw}
    summary = parsed.get("summary") or "CrewAI run completed."
    learnings = parsed.get("learnings") or []
    db.save_report(workflow_id, report, summary)
    db.write_run_summary(workflow_id, summary, learnings)
    db.update_workflow_status(workflow_id, "completed", current_agent=None)
    return {
        "workflow_id": workflow_id,
        "status": "completed",
        "summary": summary,
        "report": report,
        "learnings": learnings,
    }


def get_workflow_or_report(workflow_id: str) -> dict:
    """Snapshot of the run record (used by the runner and demo)."""
    from .. import persistence as db

    run = db.get_workflow(workflow_id) or {}
    return {
        "workflow_id": run.get("workflow_id"),
        "workflow_type": run.get("workflow_type"),
        "status": run.get("status"),
        "current_agent": run.get("current_agent"),
        "summary": run.get("summary"),
        "report": run.get("report"),
        "state": run.get("state"),
        "error": run.get("error"),
        "agent_output_history": run.get("agent_output_history", []),
    }


def agent_names() -> list:
    return list(AGENT_NAMES)
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
