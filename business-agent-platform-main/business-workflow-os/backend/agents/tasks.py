<<<<<<< HEAD
"""CrewAI task definitions per agent."""

TASKS = {
    "intake_agent": ["normalize_request", "identify_workflow"],
    "policy_agent": ["check_rules", "request_approval_if_needed"],
    "crm_agent": ["fetch_customer", "update_customer_state"],
    "refund_agent": ["calculate_refund", "execute_refund"],
    "comms_agent": ["draft_response", "log_message"],
    "qa_agent": ["verify_results", "compile_report"],
}
=======
"""CrewAI task definitions bound to the six agents.

``expected_output`` is deliberately SPECIFIC: vague expected_output makes
CrewAI agents ramble. Each task names exact JSON fields the agent must emit so
downstream agents can consume them programmatically.
"""

from __future__ import annotations


def build_tasks(agents: dict) -> list:
    """Build the six sequential CrewAI Task objects (lazy import).

    Returns an empty list when crewai is unavailable; the deterministic engine
    does not need these objects.
    """
    try:
        from crewai import Task
    except ImportError:
        return []

    tasks = [
        Task(
            description=(
                "Parse the incoming request `{request}`. Extract structured entities "
                "(customer_id, order_id, amount, reason, vendor_name, tax_id, expense_id, "
                "purpose) and classify the workflow type. Output a JSON object with fields: "
                "task (a structured task object) and classification (workflow_type, "
                "confidence, matched_signals)."
            ),
            expected_output=(
                "JSON object with fields: task (structured request: type, entities, "
                "urgency, source) and classification (workflow_type, confidence, "
                "matched_signals)."
            ),
            agent=agents["intake_agent"],
        ),
        Task(
            description=(
                "Using the structured task `{task}` and the workflow template from the "
                "registry, produce an ordered step-by-step plan. Query Long Memory "
                "(`{workflow_type}`) for similar past runs and reference them. Output a "
                "JSON object with fields: workflow_type, description, steps (array of "
                "objects with step_name and agent_assigned), decision_points, "
                "execution (tool + action), validation_criteria, reference_past_runs."
            ),
            expected_output=(
                "JSON object with fields: workflow_type, description, steps (array of "
                "{step_name, agent_assigned}), decision_points, execution {tool, action}, "
                "validation_criteria, reference_past_runs."
            ),
            agent=agents["planning_agent"],
        ),
        Task(
            description=(
                "Resolve every decision branch point from `{plan}` against business policy. "
                "For EACH decision you MUST output a written rationale - this is the audit "
                "trail, it is mandatory. If a case must escalate to a human, call "
                "create_approval() and report the approval_id. Output a JSON object with "
                "fields: decisions (array of {branch_point, decision, rationale, "
                "decided_at}) and overall (approved or escalated)."
            ),
            expected_output=(
                "JSON object with fields: decisions (array of {branch_point, decision, "
                "rationale, decided_at}) and overall (approved or escalated)."
            ),
            agent=agents["decision_agent"],
        ),
        Task(
            description=(
                "Execute the approved action by CALLING the connector tool for workflow_type "
                "`{workflow_type}` with parameters `{execution_params}`. Never invent a "
                "result - return what the tool actually returned. Output a JSON object with "
                "fields: tool, action, params, result, retries."
            ),
            expected_output=(
                "JSON object with fields: tool, action, params, result (status, refund_id/"
                "vendor_id/approval_id, ...), retries."
            ),
            agent=agents["execution_agent"],
            tools=agents["execution_agent"].tools,
        ),
        Task(
            description=(
                "Validate the execution result `{execution_result}` against the "
                "validation_criteria for this workflow type. Output a JSON object with "
                "fields: passed (bool), status, issues (array of strings), rules_checked."
            ),
            expected_output=(
                "JSON object with fields: passed (bool), status (pass/fail), issues "
                "(array), rules_checked (array)."
            ),
            agent=agents["validation_agent"],
        ),
        Task(
            description=(
                "Compile the full run history into a final report. Call save_report() to "
                "persist it and write a summary of this run to Long Memory. Output a JSON "
                "object with fields: summary (plain English), report (structured JSON with "
                "plan, decisions_made, execution, validation, learnings), learnings."
            ),
            expected_output=(
                "JSON object with fields: summary (string), report (object), learnings "
                "(array of strings)."
            ),
            agent=agents["reporting_agent"],
        ),
    ]
    return tasks
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
