<<<<<<< HEAD
"""DAG and step runner logic."""

from dataclasses import dataclass, field
from typing import Any


@dataclass
class WorkflowStep:
    name: str
    depends_on: list[str] = field(default_factory=list)


class WorkflowEngine:
    def __init__(self) -> None:
        self.steps: dict[str, WorkflowStep] = {}

    def add_step(self, step: WorkflowStep) -> None:
        self.steps[step.name] = step

    def run(self, workflow_name: str, payload: dict[str, Any]) -> dict[str, Any]:
        return {"workflow": workflow_name, "payload": payload, "steps": list(self.steps)}
=======
"""Agent workflow engine: deterministic six-agent chain, DB-driven.

This is the execution core for the live demo. It runs the same six-agent chain
CrewAI would run, but with pure-Python step functions so it needs no API key.
It implements the hard requirements for judges:

    * Feature 7 - updates workflow status in the DB after EACH agent completes
    * Feature 9 - retry-once on a failing Execution Agent connector call
    * Feature 10 - pauses at pending_approval and resumes from the checkpoint
    * Feature 11 - any unhandled error => status "failed" with a clear reason
"""

from __future__ import annotations

import os
import re
import time
from typing import Any, Optional

from .. import persistence as db
from ..agents.agents import AGENT_NAMES
from ..agents.tools import execute_action
from ..memory.memory_store import get_long_memory

# Fallback policy thresholds (the registry supplies per-type limits).
POLICIES = {
    "refund_auto_approval_max": 500.0,
    "expense_auto_approval_max": 250.0,
}

# Small delay between agents so the frontend's live status polling visibly
# advances through each agent during a demo (env-tunable, default 0.4s).
STEP_DELAY = float(os.getenv("STEP_DELAY", "0.4"))


def _now() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


# --------------------------------------------------------------------------
# 1. Intake Agent
# --------------------------------------------------------------------------

WORKFLOW_KEYWORDS = {
    "refund": ["refund", "return", "reimburse", "money back", "damaged", "order", "paid"],
    "vendor_onboarding": ["vendor", "onboard", "supplier", "new partner", "invoice"],
    "expense_approval": ["expense", "receipt", "mileage", "travel", "reimbursement"],
}

_ORD_RE = re.compile(r"\bORD[-_ ]?\d+\b", re.IGNORECASE)
_CUST_RE = re.compile(r"\bCUST[-_ ]?\d+\b", re.IGNORECASE)
_AMT_RE = re.compile(r"\$\s?(\d+(?:\.\d{1,2})?)", re.IGNORECASE)

_ENTITY_KEYS = (
    "customer_id",
    "order_id",
    "amount",
    "reason",
    "vendor_name",
    "tax_id",
    "expense_id",
    "purpose",
    "documented",
)


def _extract_entities(payload: dict, raw_text: str) -> dict:
    entities: dict[str, Any] = {}
    for key in _ENTITY_KEYS:
        if payload.get(key) is not None:
            entities[key] = payload[key]
    text = raw_text or ""
    if "customer_id" not in entities:
        m = _CUST_RE.search(text)
        if m:
            entities["customer_id"] = m.group(0)
    if "order_id" not in entities:
        m = _ORD_RE.search(text)
        if m:
            entities["order_id"] = m.group(0)
    if "amount" not in entities:
        m = _AMT_RE.search(text)
        if m:
            try:
                entities["amount"] = float(m.group(1))
            except ValueError:
                pass
    entities.setdefault("reason", "")
    return entities


def step_intake(raw_text: str, payload: dict) -> dict:
    """Parse the request into a structured task and classify the workflow."""
    payload = dict(payload or {})
    search_text = " ".join(
        filter(
            None,
            [raw_text or "", " ".join(f"{k}={v}" for k, v in payload.items())],
        )
    ).lower()

    hint = payload.pop("workflow_type", None) or payload.pop("type", None)
    if hint in WORKFLOW_KEYWORDS:
        wf_type = hint
        matched = [hint]
        confidence = 0.95
    else:
        scores = {
            name: sum(1 for kw in kws if kw in search_text)
            for name, kws in WORKFLOW_KEYWORDS.items()
        }
        best = max(scores, key=lambda k: scores[k])
        if scores[best] == 0:
            wf_type, matched, confidence = "refund", [], 0.5
        else:
            wf_type = best
            matched = [kw for kw in WORKFLOW_KEYWORDS[wf_type] if kw in search_text]
            confidence = round(min(0.5 + 0.1 * len(matched), 0.98), 2)

    task = {
        "type": wf_type,
        "entities": _extract_entities(payload, raw_text or ""),
        "urgency": "normal",
        "source": "api",
        "parsed_at": _now(),
    }
    return {
        "task": task,
        "classification": {
            "workflow_type": wf_type,
            "confidence": confidence,
            "matched_signals": matched,
        },
    }


# --------------------------------------------------------------------------
# 2. Planning Agent
# --------------------------------------------------------------------------

_DEFAULT_TEMPLATES = {
    "refund": {
        "description": "Customer refund request workflow",
        "plan_steps": [
            "verify_eligibility",
            "verify_payment",
            "compute_refund_amount",
            "process_refund",
            "notify_customer",
        ],
        "decision_points": ["refund_amount_within_auto_approve_limit"],
        "auto_approval_limit": 500.0,
        "execution_tool": "process_refund",
        "validation_criteria": ["refund_id present", "status is success", "amount is positive"],
    },
    "vendor_onboarding": {
        "description": "Vendor onboarding workflow",
        "plan_steps": [
            "collect_documents",
            "run_kyc_check",
            "create_vendor_record",
            "notify_vendor",
        ],
        "decision_points": ["kyc_documents_complete"],
        "auto_approval_limit": None,
        "execution_tool": "onboard_vendor",
        "validation_criteria": ["vendor_id present", "status is success", "kyc_status is passed"],
    },
    "expense_approval": {
        "description": "Expense approval workflow",
        "plan_steps": [
            "verify_receipt",
            "check_policy",
            "apply_approval_workflow",
            "reimburse_expense",
        ],
        "decision_points": ["expense_amount_within_auto_approve_limit"],
        "auto_approval_limit": 250.0,
        "execution_tool": "approve_expense",
        "validation_criteria": ["approval_id present", "status is success", "amount is positive"],
    },
}


def step_planning(task: dict, registry: list) -> dict:
    """Build the ordered step plan from the registry template + Long Memory."""
    wf_type = task.get("type", "refund")
    template = next((w for w in (registry or []) if w.get("name") == wf_type), None)
    if template is None:
        template = _DEFAULT_TEMPLATES.get(wf_type, _DEFAULT_TEMPLATES["refund"])

    steps = [
        {"step_name": s, "agent_assigned": "execution_agent"}
        for s in template.get("plan_steps", [])
    ]
    return {
        "workflow_type": wf_type,
        "description": template.get("description", ""),
        "steps": steps,
        "decision_points": list(template.get("decision_points", [])),
        "auto_approval_limit": template.get("auto_approval_limit"),
        "execution": {
            "tool": template.get("execution_tool", ""),
            "action": template.get("execution_tool", ""),
        },
        "validation_criteria": list(template.get("validation_criteria", [])),
        "reference_past_runs": get_long_memory(wf_type, limit=5),
        "planned_at": _now(),
    }


# --------------------------------------------------------------------------
# 3. Decision Agent
# --------------------------------------------------------------------------

def step_decision(task: dict, plan: Optional[dict], workflow_id: str) -> dict:
    """Resolve branch points against policy; ALWAYS log a rationale.

    When a case must go to a human, call db.create_approval() and report the
    approval_id so the runner can pause the workflow (Feature 10).
    """
    decisions: list[dict] = []
    overall = "approved"
    wf_type = task.get("type", "refund")
    amount = float(task.get("entities", {}).get("amount") or 0.0)
    limit = (plan or {}).get("auto_approval_limit")

    if wf_type in ("refund", "expense_approval"):
        threshold = float(limit) if limit is not None else float(
            POLICIES["refund_auto_approval_max" if wf_type == "refund" else "expense_auto_approval_max"]
        )
        policy_id = "REF-12" if wf_type == "refund" else "EXP-07"
        noun = "refund" if wf_type == "refund" else "expense"
        branch = f"Is the {noun} amount within the auto-approve limit?"
        if amount > threshold:
            overall = "escalated"
            decision = "ESCALATE_TO_HUMAN"
            rationale = (
                f"{noun.capitalize()} of ${amount:.2f} exceeds the ${threshold:.0f} "
                f"auto-approval limit (POLICY {policy_id}). A human must sign off."
            )
        else:
            decision = "APPROVE"
            rationale = (
                f"{noun.capitalize()} of ${amount:.2f} is within the ${threshold:.0f} "
                f"auto-approval limit (POLICY {policy_id}). Approved automatically."
            )
        decisions.append({
            "branch_point": branch,
            "decision": decision,
            "rationale": rationale,
            "agent": "decision_agent",
            "decided_at": _now(),
        })
    elif wf_type == "vendor_onboarding":
        entities = task.get("entities", {})
        docs_ok = bool(entities.get("documented") or entities.get("vendor_name"))
        branch = "Are KYC documents complete?"
        if docs_ok:
            decision = "PROCEED"
            rationale = (
                "Vendor provided an identifier (name/tax_id); KYC records look complete "
                "(POLICY VND-03). Proceeding with onboarding."
            )
        else:
            overall = "escalated"
            decision = "REQUEST_MORE_INFO"
            rationale = (
                "Vendor onboarding requires documentation (POLICY VND-03). Escalating to "
                "the human approval gate to request missing documents."
            )
        decisions.append({
            "branch_point": branch,
            "decision": decision,
            "rationale": rationale,
            "agent": "decision_agent",
            "decided_at": _now(),
        })

    # Human approval hook for exceptions (Feature 10).
    if overall == "escalated":
        approval_id = db.create_approval(
            workflow_id,
            branch_point=decisions[-1]["branch_point"],
            context={
                "workflow_type": wf_type,
                "amount": amount,
                "rationale": decisions[-1]["rationale"],
            },
            amount=amount,
        )
        decisions[-1]["approval_id"] = approval_id

    return {"decisions": decisions, "overall": overall, "resolved_at": _now()}


# --------------------------------------------------------------------------
# 4. Execution Agent (Feature 9: retry-once)
# --------------------------------------------------------------------------

def _simulate_failure_enabled() -> bool:
    return os.getenv("SIMULATE_FAILURE", "").lower() == "true"


def step_execution(
    task: dict, plan: Optional[dict], workflow_id: str, simulate_failure: bool = False
) -> dict:
    """Perform the action by CALLING the connector tool, retrying once on failure."""
    wf_type = task.get("type", "refund")
    entities = task.get("entities", {})

    if wf_type == "refund":
        params: dict[str, Any] = {
            "order_id": entities.get("order_id", "UNKNOWN"),
            "amount": entities.get("amount", 0.0),
            "reason": entities.get("reason", ""),
        }
    elif wf_type == "vendor_onboarding":
        params = {
            "vendor_name": entities.get("vendor_name", "Acme Vendor"),
            "details": {"tax_id": entities.get("tax_id", "")},
        }
    elif wf_type == "expense_approval":
        params = {
            "expense_id": entities.get("expense_id", "EXP-0001"),
            "amount": entities.get("amount", 0.0),
            "purpose": entities.get("purpose", ""),
        }
    else:
        params = {}

    tool_name = (plan or {}).get("execution", {}).get("tool") or f"mock_{wf_type}"

    # Attempt 1.
    result = execute_action(wf_type, params, fail_first=simulate_failure)
    retries = 0
    if result.get("status") == "failure":
        # Feature 9: automatically retry ONCE, and log the retry to the agent history.
        retries = 1
        print(f"[ENGINE] Execution failed once for {wf_type} - retrying (Feature 9): "
              f"{result.get('error')}")
        db.log_agent_output(
            workflow_id,
            "execution_agent",
            {"event": "retry", "attempt": 1, "error": result.get("error")},
        )
        result = execute_action(wf_type, params, fail_first=False)

    return {
        "tool": tool_name,
        "action": tool_name,
        "params": params,
        "result": result,
        "retries": retries,
    }


# --------------------------------------------------------------------------
# 5. Validation Agent
# --------------------------------------------------------------------------

VALIDATION_RULES = {
    "refund": [
        "Refund API returned status=success",
        "Refund API returned a refund_id",
        "Refunded amount is positive",
    ],
    "vendor_onboarding": [
        "Vendor API returned status=success",
        "Vendor API returned a vendor_id",
        "Vendor KYC status is passed",
    ],
    "expense_approval": [
        "Expense API returned status=success",
        "Expense API returned an approval_id",
        "Reimbursed amount is positive",
    ],
}


def _as_float(value: Any) -> float:
    try:
        return float(value or 0.0)
    except (TypeError, ValueError):
        return 0.0


def _check_rules(wf_type: str, result: dict) -> list[str]:
    issues: list[str] = []
    amount = _as_float(result.get("amount"))
    if wf_type == "refund":
        if result.get("status") != "success":
            issues.append("Refund API did not return status=success")
        if not result.get("refund_id"):
            issues.append("Refund API response is missing refund_id")
        if amount <= 0:
            issues.append("Refund amount must be positive")
    elif wf_type == "vendor_onboarding":
        if result.get("status") != "success":
            issues.append("Vendor API did not return status=success")
        if not result.get("vendor_id"):
            issues.append("Vendor API response is missing vendor_id")
        if result.get("kyc_status") != "passed":
            issues.append("Vendor KYC status is not passed")
    elif wf_type == "expense_approval":
        if result.get("status") != "success":
            issues.append("Expense API did not return status=success")
        if not result.get("approval_id"):
            issues.append("Expense API response is missing approval_id")
        if amount <= 0:
            issues.append("Reimbursed amount must be positive")
    return issues


def step_validation(task: dict, execution: dict) -> dict:
    """Check the execution result against business rules and completeness."""
    wf_type = task.get("type", "refund")
    result = execution.get("result", {})
    issues = _check_rules(wf_type, result)
    passed = not issues
    return {
        "passed": passed,
        "status": "pass" if passed else "fail",
        "issues": issues,
        "rules_checked": list(VALIDATION_RULES.get(wf_type, [])),
        "validated_at": _now(),
    }


# --------------------------------------------------------------------------
# 6. Reporting Agent
# --------------------------------------------------------------------------

def _build_summary(task, decisions, approval, execution, validation) -> str:
    wf_type = task.get("type", "refund")
    entities = task.get("entities", {})
    amount = _as_float(entities.get("amount"))
    decision_text = "approved automatically"
    if decisions and decisions[0]["decision"] in ("ESCALATE_TO_HUMAN", "REQUEST_MORE_INFO"):
        decision_text = "escalated for human review"
        if approval and approval.get("decision") == "approved":
            decision_text += " and approved by an approver"
    validation_text = "passed with no issues" if validation.get("passed") else (
        f"failed with issues: {validation.get('issues')}"
    )
    ref = (
        execution.get("result", {}).get("refund_id")
        or execution.get("result", {}).get("vendor_id")
        or execution.get("result", {}).get("approval_id")
        or "n/a"
    )
    if wf_type == "refund":
        return (
            f"Refund of ${amount:.2f} for order {entities.get('order_id', 'n/a')} "
            f"(customer {entities.get('customer_id', 'n/a')}) was classified as a refund "
            f"workflow, {decision_text}, executed via the {execution.get('tool')} connector "
            f"(reference {ref}), and validation {validation_text}."
        )
    if wf_type == "vendor_onboarding":
        return (
            f"Vendor onboarding for {entities.get('vendor_name', 'n/a')} was classified as "
            f"a vendor_onboarding workflow, {decision_text}, executed via the "
            f"{execution.get('tool')} connector (reference {ref}), and validation "
            f"{validation_text}."
        )
    return (
        f"Expense {entities.get('expense_id', 'n/a')} for ${amount:.2f} was classified as "
        f"an expense_approval workflow, {decision_text}, executed via the "
        f"{execution.get('tool')} connector (reference {ref}), and validation "
        f"{validation_text}."
    )


def _build_learnings(task, decisions, approval, execution, validation) -> list[str]:
    learnings: list[str] = []
    wf_type = task.get("type", "refund")
    if execution.get("result", {}).get("status") == "success":
        learnings.append(f"{wf_type} workflow completed successfully via {execution.get('tool')}.")
    if decisions:
        first = decisions[0]
        learnings.append(
            f"Decision ({wf_type}): {first.get('decision')} - {first.get('rationale')}"
        )
    if execution.get("retries", 0) > 0:
        learnings.append(
            f"{wf_type} execution required {execution.get('retries')} retry after a "
            "connector failure."
        )
    if not validation.get("passed"):
        learnings.append(
            f"Validation flagged issues for {wf_type}: {validation.get('issues')}"
        )
    if approval:
        learnings.append(
            f"Approval {approval.get('approval_id')} resolved as "
            f"{approval.get('decision')} by {approval.get('approver')}."
        )
    return learnings


def step_report(
    workflow_id: str,
    results: dict,
    task: dict,
    plan: Optional[dict],
    decisions: list[dict],
    approval: Optional[dict],
    execution: dict,
    validation: dict,
) -> dict:
    """Compile the final report, save it, and write a summary to Long Memory."""
    summary = _build_summary(task, decisions, approval, execution, validation)
    learnings = _build_learnings(task, decisions, approval, execution, validation)

    # Snapshot of per-agent outputs. The reporting agent's own entry holds only
    # summary + learnings to avoid a self-referential report cycle.
    snapshot = {name: results.get(name) for name in AGENT_NAMES}
    snapshot["reporting_agent"] = {"summary": summary, "learnings": learnings}

    report = {
        "workflow_type": task.get("type"),
        "plan": plan,
        "decisions_made": decisions,
        "approval": approval,
        "execution": execution,
        "validation": validation,
        "learnings": learnings,
        "agent_outputs": snapshot,
        "completed_at": _now(),
    }

    db.save_report(workflow_id, report, summary)
    db.write_run_summary(workflow_id, summary, learnings)
    print(f"[ENGINE] {workflow_id} report saved + learnings written to Long Memory")
    return {"summary": summary, "report": report, "learnings": learnings}


# --------------------------------------------------------------------------
# Orchestrator (Features 7, 10, 11)
# --------------------------------------------------------------------------

def _execute_agent(
    workflow_id: str, agent: str, state: dict, results: dict, request: dict
) -> dict:
    if agent == "intake_agent":
        raw_text = request.get("raw_text") or ""
        payload = dict(request.get("payload") or {})
        hint = request.get("workflow_type")
        if hint and "workflow_type" not in payload and "type" not in payload:
            payload["workflow_type"] = hint
        out = step_intake(raw_text, payload)
        state["task"] = out["task"]
        state["classification"] = out["classification"]
        return out

    if agent == "planning_agent":
        out = step_planning(state.get("task"), db.get_workflow_registry())
        state["plan"] = out
        return out

    if agent == "decision_agent":
        out = step_decision(state.get("task"), state.get("plan"), workflow_id)
        state["decisions"] = out["decisions"]
        if out["overall"] == "escalated":
            state["approval_id"] = out["decisions"][0].get("approval_id")
        return out

    if agent == "execution_agent":
        payload = request.get("payload") or {}
        simulate = bool(payload.get("simulate_failure")) or _simulate_failure_enabled()
        out = step_execution(
            state.get("task"), state.get("plan"), workflow_id, simulate_failure=simulate
        )
        state["execution"] = out
        return out

    if agent == "validation_agent":
        out = step_validation(state.get("task"), state.get("execution") or {})
        state["validation"] = out
        return out

    if agent == "reporting_agent":
        approval = None
        approval_id = state.get("approval_id")
        if approval_id:
            approval = db.get_approval(approval_id)
        out = step_report(
            workflow_id,
            results,
            state.get("task"),
            state.get("plan"),
            state.get("decisions", []),
            approval,
            state.get("execution") or {},
            state.get("validation") or {},
        )
        return out

    raise ValueError(f"Unknown agent: {agent}")


def _fail(workflow_id: str, agent: Optional[str], exc: Exception) -> None:
    reason = f"Unhandled error in {agent or 'unknown agent'}: {str(exc)[:300]}"
    print(f"[ENGINE] {workflow_id} FAILED: {reason}")
    db.update_workflow_status(workflow_id, "failed", current_agent=None)
    state = (db.get_workflow(workflow_id) or {}).get("state") or {}
    state["error"] = reason
    db.update_workflow_state(workflow_id, state)


def advance_workflow(workflow_id: str) -> None:
    """Run the six-agent chain forward from its saved checkpoint (resume-safe).

    Called once on trigger and again on approval resume. Updates the DB status
    after each agent, pauses at pending_approval when a decision escalates, and
    marks the run failed (clear reason, no stack trace) on any unhandled error.
    """
    run = db.get_workflow(workflow_id)
    if run is None:
        return
    if run.get("status") in ("completed", "failed"):
        return

    state = run.get("state") or {}
    results = state.setdefault("results", {})
    cursor = int(state.get("cursor", 0))
    request = run.get("payload") or {}
    current: Optional[str] = None

    try:
        while cursor < len(AGENT_NAMES):
            current = AGENT_NAMES[cursor]
            print(f"[ENGINE] {workflow_id} -> agent: {current}")
            db.update_workflow_status(workflow_id, "running", current_agent=current)
            time.sleep(STEP_DELAY)

            output = _execute_agent(workflow_id, current, state, results, request)
            results[current] = output
            db.log_agent_output(workflow_id, current, output)

            cursor += 1
            state["cursor"] = cursor
            db.update_workflow_state(workflow_id, state)

            if current == "decision_agent" and output.get("overall") == "escalated":
                # Feature 10: pause until a human resolves the approval.
                db.update_workflow_status(workflow_id, "pending_approval", current_agent=None)
                print(f"[ENGINE] {workflow_id} PAUSED awaiting approval")
                return

            if current == "reporting_agent":
                db.update_workflow_status(workflow_id, "completed", current_agent=None)
                return
    except Exception as exc:  # Feature 11: never let the run hang or 500 the poller
        _fail(workflow_id, current, exc)


def run_deterministic(workflow_id: str, request: dict) -> dict:
    """Entry point used by tests/demo: run to completion and return the report."""
    advance_workflow(workflow_id)
    run = db.get_workflow(workflow_id) or {}
    return {
        "workflow_id": run.get("workflow_id"),
        "status": run.get("status"),
        "workflow_type": run.get("workflow_type"),
        "summary": run.get("summary"),
        "report": run.get("report"),
        "error": run.get("error"),
    }
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
