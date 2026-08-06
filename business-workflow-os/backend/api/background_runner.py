"""Background workflow orchestrator.

Runs the 6-agent chain step by step (instead of one ``Crew.kickoff``) so the
platform owns the lifecycle between phases:

- live status + ``current_agent`` updates in the persistence layer,
- per-phase output logging (with a ``retry`` flag),
- ONE automatic retry of the Execution phase after a connector failure,
- pause/resume across human-approval gates,
- error handling that marks a run ``failed`` with a human-readable reason.

Every phase reuses ``crew.update_llm_context`` + ``crew.execute_task`` so the
offline mock and the real LLM path share the exact same orchestration.
"""

from __future__ import annotations

import threading
import traceback
from typing import Any

from ..agents.agents import AGENT_ORDER, make_agents
from ..agents.crew import execute_task, update_llm_context
from ..agents.tasks import build_tasks
from ..config.litellm_config import provider_name
from ..memory import memory_store
from ..persistence import store
from ..utils import safe_dict


def _phase_after(phase: str) -> str | None:
    """Return the phase that follows ``phase`` in the agent chain (or None)."""
    try:
        idx = AGENT_ORDER.index(phase)
    except ValueError:
        return None
    return AGENT_ORDER[idx + 1] if idx + 1 < len(AGENT_ORDER) else None


def _build_context(record: dict[str, Any]) -> dict[str, Any]:
    """Reconstruct the live run context from the persisted record.

    Also rebuilds this run's accumulated outputs from the step log, so the
    Validation/Reporting agents see real Intake/Planning/Decision/Execution
    results and a resumed run picks up exactly where it stopped.
    """
    workflow_type = record.get("workflow_type") or ""
    return {
        "workflow_id": record.get("id"),
        "workflow_type": workflow_type,
        "fields": record.get("fields") or {},
        "request": record.get("request") or "",
        "registry": store.get_workflow_type_info(workflow_type) or {},
        "long_memory": memory_store.get_long_memory(workflow_type=workflow_type, limit=5),
        "outputs": {
            entry.get("agent"): entry.get("output")
            for entry in record.get("step_outputs") or []
            if entry.get("agent")
        },
        "execution_retry": False,
        "execution_retried": False,
    }


def _previous_output(record: dict[str, Any], start_phase: str) -> str:
    """Return the phase directly before ``start_phase``'s output for task context."""
    try:
        idx = AGENT_ORDER.index(start_phase)
    except ValueError:
        return ""
    prev_phase = AGENT_ORDER[idx - 1] if idx > 0 else None
    if prev_phase is None:
        return ""
    outputs = record.get("step_outputs") or []
    for entry in reversed(outputs):
        if entry.get("agent") == prev_phase:
            return str(entry.get("output") or "")
    return ""


def _run_workflow_phases(workflow_id: str) -> None:
    """Drive the chain from the record's current resume point to completion."""
    record = store.get_workflow(workflow_id)
    if record is None:
        return

    agents = make_agents()
    tasks = build_tasks(agents)

    start_phase = record.get("resume_step") or "intake"
    phases = AGENT_ORDER[AGENT_ORDER.index(start_phase):]
    context = _build_context(record)
    prev = _previous_output(record, start_phase)

    try:
        for phase in phases:
            context["execution_retry"] = False
            store.update_workflow_status(workflow_id, "running", current_agent=phase)
            update_llm_context(context)

            try:
                output = execute_task(tasks[phase], agents[phase], context=prev)
            except Exception as exc:
                # Automatic retry: only the Execution phase, exactly once.
                if phase == "execution" and not context["execution_retried"]:
                    store.log_agent_output(
                        workflow_id, phase, f"Execution failed, retrying: {exc}", retry=True
                    )
                    context["execution_retry"] = True
                    context["execution_retried"] = True
                    update_llm_context(context)
                    output = execute_task(tasks[phase], agents[phase], context=prev)
                else:
                    raise

            store.log_agent_output(workflow_id, phase, output)
            context["outputs"][phase] = output
            prev = output

            # Execution result driven retry: connector failed on the first pass.
            if phase == "execution" and not context["execution_retried"]:
                exec_data = safe_dict(output)
                failed = exec_data.get("status") == "failed" or "Error" in str(
                    exec_data.get("action_results", [])
                )
                if failed:
                    store.log_agent_output(
                        workflow_id, phase, "Execution result failed, retrying.", retry=True
                    )
                    context["execution_retry"] = True
                    context["execution_retried"] = True
                    update_llm_context(context)
                    retry_output = execute_task(tasks[phase], agents[phase], context=prev)
                    store.log_agent_output(workflow_id, phase, retry_output)
                    context["outputs"][phase] = retry_output
                    output = retry_output

            # Human-approval gate: pause after the Decision phase.
            if phase == "decision":
                decision = safe_dict(output)
                if decision.get("needs_approval"):
                    reason = "Awaiting human approval before executing the approved action."
                    store.update_workflow_status(
                        workflow_id,
                        "pending_approval",
                        current_agent="decision",
                        reason=reason,
                        resume_step=_phase_after("decision"),
                    )
                    return

        store.update_workflow_status(
            workflow_id, "completed", current_agent="reporting", reason=None, resume_step=None
        )
    except Exception as exc:
        traceback.print_exc()
        store.update_workflow_status(workflow_id, "failed", reason=str(exc), resume_step=None)


def trigger_workflow(workflow_type: str, fields: dict[str, Any], request: str = "") -> dict[str, Any]:
    """Validate, persist, and kick off a workflow run in the background.

    Raises ValueError when ``workflow_type`` is not in the workflow registry.
    """
    if store.get_workflow_type_info(workflow_type) is None:
        raise ValueError(f"Unsupported workflow_type '{workflow_type}'.")
    record = store.create_workflow(workflow_type=workflow_type, fields=fields, request=request)
    worker = threading.Thread(
        target=_run_workflow_phases,
        args=(record["id"],),
        name=f"wf-{record['id']}",
        daemon=True,
    )
    worker.start()
    return record


def resume_workflow(workflow_id: str) -> dict[str, Any] | None:
    """Continue a paused workflow from its stored resume point (background)."""
    record = store.get_workflow(workflow_id)
    if record is None or record.get("status") != "pending_approval":
        return record
    store.update_workflow_status(workflow_id, "running", reason=None)
    worker = threading.Thread(
        target=_run_workflow_phases,
        args=(workflow_id,),
        name=f"wf-resume-{workflow_id}",
        daemon=True,
    )
    worker.start()
    return record


def current_provider() -> str:
    """Label the active model provider for API responses."""
    try:
        return provider_name()
    except Exception:
        return "unknown"
