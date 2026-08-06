"""CrewAI task definitions, one per agent.

Descriptions are deliberately explicit about the exact JSON shape expected so
agents do not ramble - vague ``expected_output`` strings are the #1 cause of
unstructured agent output in CrewAI.
"""

from __future__ import annotations

from crewai import Agent, Task


def build_tasks(agents: dict[str, Agent]) -> dict[str, Task]:
    """Build one task per agent. The runner injects context per step."""
    intake_task = Task(
        description=(
            "Parse the raw business request given in the context into a structured "
            "task and classify it into exactly ONE of these workflow types: "
            "refund, vendor_onboarding, expense_approval.\n\n"
            "Extract every relevant field from the request (order_id, customer, "
            "reason, amount, vendor_name, expense_id, details). If an amount is "
            "mentioned without a currency, assume USD.\n\n"
            "Respond ONLY with a JSON object containing these fields:\n"
            '- "request_id": string\n'
            '- "workflow_type": one of "refund", "vendor_onboarding", "expense_approval"\n'
            '- "confidence": "high" | "medium" | "low"\n'
            '- "task": object with the extracted fields\n'
            '- "classification_rationale": one sentence explaining the classification\n'
            "Do not include any text outside the JSON object."
        ),
        expected_output=(
            "A JSON object with fields: request_id, workflow_type, confidence, task, "
            "classification_rationale."
        ),
        agent=agents["intake"],
    )

    planning_task = Task(
        description=(
            "Produce an ordered step-by-step execution plan for the classified "
            "workflow task in the context.\n\n"
            "Use the workflow template for the workflow_type and any past similar "
            "runs from long-term memory that are provided in the context. Each plan "
            "step must name the agent that handles it (decision, execution, or "
            "validation) and carry the concrete parameters to act on.\n\n"
            "Respond ONLY with a JSON object containing these fields:\n"
            '- "workflow_type": string\n'
            '- "plan_summary": one sentence describing the plan\n'
            '- "steps": array of objects, each with "step_name", '
            '"agent_assigned" ("decision"|"execution"|"validation"), "description", '
            '"params", "requires_decision" (bool), and "decision_type" (or null)\n'
            '- "long_memory_references": array of past-run summaries you referenced\n'
            "Do not include any text outside the JSON object."
        ),
        expected_output=(
            "A JSON object with fields: workflow_type, plan_summary, steps, "
            "long_memory_references. Each step has step_name, agent_assigned, "
            "description, params, requires_decision, decision_type."
        ),
        agent=agents["planning"],
    )

    decision_task = Task(
        description=(
            "Resolve every judgment branch point in the plan provided in the "
            "context. For every step with requires_decision=true, decide between "
            '"auto_approved" and "requires_human_approval" by applying the business '
            "rules and thresholds in the context.\n\n"
            "CRITICAL: every decision MUST include a written rationale string - this "
            "is the platform's audit trail and judge-facing differentiator. Never "
            "omit the 'why'.\n\n"
            "If any decision is requires_human_approval, call the create_approval "
            "tool with the workflow_id, a concise reason, and the requested_action, "
            "then include the returned approval_id in your response.\n\n"
            "Respond ONLY with a JSON object containing these fields:\n"
            '- "needs_approval": boolean\n'
            '- "decisions": array of objects, each with "decision_type", "decision" '
            '("auto_approved"|"requires_human_approval"), "rationale" (mandatory), '
            'and "approval_id" (when created)\n'
            '- "approval": object or null (with approval_id, status, reason)\n'
            "Do not include any text outside the JSON object."
        ),
        expected_output=(
            "A JSON object with fields: needs_approval, decisions, approval. Every "
            "decision object includes a mandatory rationale string."
        ),
        agent=agents["decision"],
    )

    execution_task = Task(
        description=(
            "Execute the execution steps from the plan provided in the context. "
            "For each step you MUST actually call the matching connector tool - "
            "process_refund, onboard_vendor, or approve_expense - using the exact "
            "parameters from the plan. Never just describe an action in words; the "
            "connector must really run.\n\n"
            "Capture the result returned by the tool for every executed step.\n\n"
            "Respond ONLY with a JSON object containing this field:\n"
            '- "action_results": array of objects, each with "step_name", "tool", '
            '"status" ("success"|"failed"), and "details" (the tool result)\n'
            "Do not include any text outside the JSON object."
        ),
        expected_output=(
            "A JSON object with an action_results array. Each entry has step_name, "
            "tool, status, and details."
        ),
        agent=agents["execution"],
    )

    validation_task = Task(
        description=(
            "Validate the execution results from the context against the business "
            "rules and completeness criteria for this workflow type. Check that each "
            "step succeeded and that the results carry the required identifiers "
            "(refund_id, vendor_id, or approval_id as applicable).\n\n"
            "Respond ONLY with a JSON object containing these fields:\n"
            '- "validated": boolean\n'
            '- "status": "passed" or "failed"\n'
            '- "issues": array of strings describing anything that did not pass\n'
            '- "checks": array of objects, each with "criterion" and "met" (bool)\n'
            "Do not include any text outside the JSON object."
        ),
        expected_output=(
            "A JSON object with fields: validated, status, issues, checks. Issues is "
            "an empty array when everything passes."
        ),
        agent=agents["validation"],
    )

    reporting_task = Task(
        description=(
            "Compile the full run - plan, decisions with rationale, execution "
            "results, and validation outcome - into a final human-readable report "
            "using the full run history in the context.\n\n"
            "Call the save_run_report tool with the workflow_id and report_json "
            "(the full report object) to persist it and write learnings to long-term "
            "memory.\n\n"
            "Respond ONLY with a JSON object containing these fields:\n"
            '- "workflow_id": string\n'
            '- "workflow_type": string\n'
            '- "status": "completed" | "pending_approval" | "failed"\n'
            '- "agents_used": array of agent role names\n'
            '- "plan": array of plan steps\n'
            '- "decisions_made": array of decisions, each INCLUDING its rationale\n'
            '- "execution": array of action results\n'
            '- "validation": the validation object\n'
            '- "summary": a plain-English paragraph for humans\n'
            '- "learnings": one or two sentences on what this run taught the platform\n'
            "Do not include any text outside the JSON object."
        ),
        expected_output=(
            "A JSON object with fields: workflow_id, workflow_type, status, "
            "agents_used, plan, decisions_made, execution, validation, summary, "
            "learnings. decisions_made entries always include their rationale."
        ),
        agent=agents["reporting"],
    )

    return {
        "intake": intake_task,
        "planning": planning_task,
        "decision": decision_task,
        "execution": execution_task,
        "validation": validation_task,
        "reporting": reporting_task,
    }
