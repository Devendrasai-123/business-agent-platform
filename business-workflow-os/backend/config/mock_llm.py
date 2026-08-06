"""Deterministic offline LLM used when no provider credentials are configured.

Implements CrewAI's ``BaseLLM`` so every Agent can be given a working model with
zero network access. Because ``backend/config/litellm_config.py`` caches a
single instance, ``set_context()`` lets the background runner push the live run
context (workflow_type, fields, registry, long memory, per-phase outputs) into
the mock between steps.

For tool-using phases the mock emits REAL native tool calls (OpenAI-style), so
CrewAI's executor genuinely invokes the connector tools (``process_refund``,
``onboard_vendor``, ``approve_expense``), the memory tool, the approval tool,
and the report-save tool - they are never merely described.
"""

from __future__ import annotations

import ast
import json
import re
import uuid
from typing import Any

from crewai.llms.base_llm import BaseLLM

_ROLE_TO_PHASE = {
    "intake": "intake",
    "planning": "planning",
    "decision": "decision",
    "execution": "execution",
    "validation": "validation",
    "reporting": "reporting",
}


def _json_dump(obj: Any) -> str:
    return json.dumps(obj, ensure_ascii=False, default=str)


class MockLLM(BaseLLM):
    """Offline deterministic LLM that routes on the active agent's role."""

    llm_type: str = "mock"
    model: str = "mock/deterministic"

    def __init__(self, **kwargs: Any) -> None:
        super().__init__(model=kwargs.pop("model", "mock/deterministic"), **kwargs)
        self._run_context: dict[str, Any] = {}

    # -- context injection (used by the background runner) ------------------

    def set_context(self, context: dict[str, Any]) -> None:
        """Push the live run context into the shared mock instance."""
        self._run_context = context or {}

    def supports_function_calling(self) -> bool:
        """Advertise native tool calling so the executor uses that loop."""
        return True

    # -- BaseLLM interface --------------------------------------------------

    def call(
        self,
        messages: str | list[dict[str, Any]],
        tools: list[dict[str, Any]] | None = None,
        callbacks: list[Any] | None = None,
        available_functions: dict[str, Any] | None = None,
        from_task: Any = None,
        from_agent: Any = None,
        response_model: Any = None,
    ) -> str | Any:
        text = self._join_messages(messages)
        phase = self._phase_for_agent(from_agent) or self._phase_from_text(text)
        tool_result = self._last_tool_result(messages)

        if tool_result is not None:
            return self._final_for_phase(phase, tool_result, text)
        return self._first_for_phase(phase)

    async def acall(
        self,
        messages: str | list[dict[str, Any]],
        tools: list[dict[str, Any]] | None = None,
        callbacks: list[Any] | None = None,
        available_functions: dict[str, Any] | None = None,
        from_task: Any = None,
        from_agent: Any = None,
        response_model: Any = None,
    ) -> str | Any:
        return self.call(
            messages,
            tools=tools,
            callbacks=callbacks,
            available_functions=available_functions,
            from_task=from_task,
            from_agent=from_agent,
            response_model=response_model,
        )

    # -- helpers ------------------------------------------------------------

    @staticmethod
    def _join_messages(messages: str | list[dict[str, Any]]) -> str:
        if isinstance(messages, str):
            return messages
        parts: list[str] = []
        for msg in messages or []:
            content = msg.get("content") if isinstance(msg, dict) else getattr(msg, "content", "")
            if isinstance(content, list):
                for block in content:
                    if isinstance(block, dict) and block.get("type") == "text":
                        parts.append(str(block.get("text", "")))
            elif content:
                parts.append(str(content))
        return "\n".join(parts)

    @staticmethod
    def _phase_for_agent(from_agent: Any) -> str | None:
        role = getattr(from_agent, "role", "") or ""
        lowered = role.lower()
        for key, phase in _ROLE_TO_PHASE.items():
            if key in lowered:
                return phase
        return None

    @staticmethod
    def _phase_from_text(text: str) -> str | None:
        lowered = text.lower()
        for key, phase in _ROLE_TO_PHASE.items():
            if key in lowered and key in ("intake", "planning", "decision", "execution", "validation", "reporting"):
                return phase
        return None

    @staticmethod
    def _last_tool_result(messages: str | list[dict[str, Any]]) -> Any | None:
        if isinstance(messages, str):
            return None
        for msg in reversed(messages or []):
            if not isinstance(msg, dict):
                continue
            role = msg.get("role")
            if role in ("tool", "function"):
                return msg.get("content")
            if role == "assistant" and msg.get("tool_calls"):
                return None
        return None

    @staticmethod
    def _tool_call(tool_name: str, params: dict[str, Any]) -> list[dict[str, Any]]:
        return [
            {
                "id": f"call_{uuid.uuid4().hex[:8]}",
                "type": "function",
                "function": {"name": tool_name, "arguments": json.dumps(params)},
            }
        ]

    @staticmethod
    def _parse_result(content: Any) -> dict[str, Any]:
        if isinstance(content, dict):
            return content
        text = str(content)
        try:
            return json.loads(text)
        except (json.JSONDecodeError, TypeError):
            pass
        try:
            value = ast.literal_eval(text)
            if isinstance(value, dict):
                return value
        except (ValueError, SyntaxError):
            pass
        if "Error executing" in text or "Error:" in text or "Traceback" in text:
            return {"status": "failed", "error": text}
        return {"raw": text}

    # -- phase routing -------------------------------------------------------

    def _first_for_phase(self, phase: str) -> Any:
        ctx = self._run_context or {}
        workflow_type = ctx.get("workflow_type", "refund")
        fields = ctx.get("fields") or {}
        registry = ctx.get("registry") or {}
        retry = bool(ctx.get("execution_retry"))

        if phase == "planning":
            return self._tool_call("query_long_memory", {"workflow_type": workflow_type})

        if phase == "decision":
            limit_raw = registry.get("auto_approve_limit")
            limit_label = f"${float(limit_raw):,.2f}" if limit_raw is not None else "no configured limit"
            if self._needs_approval(workflow_type, fields, registry):
                return self._tool_call(
                    "create_approval",
                    {
                        "workflow_id": ctx.get("workflow_id", "wf_unknown"),
                        "reason": (
                            f"{workflow_type} requires human approval: "
                            f"amount ${self._amount(workflow_type, fields):,.2f} "
                            f"exceeds the auto-approval limit of {limit_label}."
                        ),
                        "requested_action": workflow_type,
                        "workflow_type": workflow_type,
                        "amount": self._amount(workflow_type, fields),
                    },
                )
            return _json_dump(self._decision_output(ctx))

        if phase == "execution":
            return self._tool_call(*self._execution_spec(workflow_type, fields, retry))

        if phase == "reporting":
            report = self._report_output(ctx)
            return self._tool_call(
                "save_run_report",
                {"workflow_id": ctx.get("workflow_id", "wf_unknown"), "report_json": _json_dump(report)},
            )

        return _json_dump(self._canned_output(phase, ctx))

    def _final_for_phase(self, phase: str, tool_result: Any, text: str) -> str:
        ctx = self._run_context or {}
        result = self._parse_result(tool_result)
        if phase == "execution":
            return _json_dump(self._execution_output(ctx, result))
        if phase == "decision":
            return _json_dump(self._decision_output(ctx, result))
        if phase == "planning":
            return _json_dump(self._planning_output(ctx, result))
        if phase == "reporting":
            return _json_dump(self._report_output(ctx))
        return _json_dump(self._canned_output(phase, ctx))

    # -- context helpers ------------------------------------------------------

    @staticmethod
    def _amount(workflow_type: str, fields: dict[str, Any]) -> float:
        if workflow_type == "vendor_onboarding":
            return float(fields.get("contract_value") or 0 or 0)
        return float(fields.get("amount") or 0 or 0)

    def _needs_approval(self, workflow_type: str, fields: dict[str, Any], registry: dict[str, Any]) -> bool:
        if fields.get("requires_approval") or fields.get("needs_approval"):
            return True
        if fields.get("auto_approve"):
            return False
        limit_raw = registry.get("auto_approve_limit")
        if limit_raw is None:
            return False
        limit = float(limit_raw)
        amount = self._amount(workflow_type, fields)
        return amount > limit

    def _execution_spec(self, workflow_type: str, fields: dict[str, Any], retry: bool):
        force_fail = bool(fields.get("simulate_failure") or fields.get("force_fail")) and not retry
        if workflow_type == "vendor_onboarding":
            return "onboard_vendor", {
                "vendor_name": fields.get("vendor_name", "Acme Supplies Inc"),
                "details": fields.get("details", {}),
            }
        if workflow_type == "expense_approval":
            return "approve_expense", {
                "expense_id": fields.get("expense_id", "EXP-0001"),
                "amount": self._amount(workflow_type, fields),
            }
        return "process_refund", {
            "order_id": fields.get("order_id", "12345"),
            "amount": self._amount(workflow_type, fields),
            "reason": fields.get("reason", "not specified"),
            "force_fail": force_fail,
        }

    # -- canned outputs matching tasks.py expected_output --------------------

    def _canned_output(self, phase: str, ctx: dict[str, Any]) -> dict[str, Any]:
        if phase == "intake":
            return self._intake_output(ctx)
        if phase == "validation":
            return self._validation_output(ctx)
        return {"status": "ok", "phase": phase}

    def _intake_output(self, ctx: dict[str, Any]) -> dict[str, Any]:
        workflow_type = ctx.get("workflow_type", "refund")
        fields = ctx.get("fields") or {}
        return {
            "request_id": f"RQ-{str(ctx.get('workflow_id', 'checkpoint'))[-8:]}",
            "workflow_type": workflow_type,
            "confidence": "high",
            "task": fields,
            "classification_rationale": (
                f"The request contains fields typical of a {workflow_type} workflow "
                f"and is classified accordingly with high confidence."
            ),
        }

    def _planning_output(self, ctx: dict[str, Any], memory_result: Any) -> dict[str, Any]:
        workflow_type = ctx.get("workflow_type", "refund")
        registry = ctx.get("registry") or {}
        steps = []
        for i, step in enumerate(registry.get("steps", []), start=1):
            steps.append(
                {
                    "step_name": step.get("step_name", f"step_{i}"),
                    "agent_assigned": step.get("agent_assigned", "execution"),
                    "description": step.get("description", ""),
                    "params": ctx.get("fields", {}),
                    "requires_decision": step.get("requires_decision", False),
                    "decision_type": step.get("decision_type"),
                }
            )
        return {
            "workflow_type": workflow_type,
            "plan_summary": f"Plan to complete the {workflow_type} workflow in {len(steps)} steps.",
            "steps": steps,
            "long_memory_references": [m.get("summary", "") for m in (ctx.get("long_memory") or [])][:3],
        }

    def _decision_output(self, ctx: dict[str, Any], approval: Any = None) -> dict[str, Any]:
        workflow_type = ctx.get("workflow_type", "refund")
        fields = ctx.get("fields") or {}
        registry = ctx.get("registry") or {}
        amount = self._amount(workflow_type, fields)
        limit_raw = registry.get("auto_approve_limit")
        limit = float(limit_raw) if limit_raw is not None else 0.0
        needs = self._needs_approval(workflow_type, fields, registry)
        approval_id = None
        approval_payload = None
        if approval:
            approval_id = approval.get("approval_id")
            approval_payload = approval
        decision = "requires_human_approval" if needs else "auto_approved"
        if needs:
            rationale = (
                f"Amount ${amount:,.2f} exceeds the auto-approval limit of "
                f"${limit:,.2f} for {workflow_type}, so the action is escalated to a "
                f"human approver to prevent fraud and revenue leakage."
            )
        elif limit_raw is None:
            rationale = (
                f"{workflow_type} has no auto-approval gate configured, so the action "
                f"proceeds automatically without a human approval step."
            )
        else:
            rationale = (
                f"Amount ${amount:,.2f} is within the auto-approval limit of "
                f"${limit:,.2f} for {workflow_type}, so the action is approved "
                f"automatically without human intervention."
            )
        return {
            "needs_approval": needs,
            "decisions": [
                {
                    "decision_type": registry.get("steps", [{}])[0].get("decision_type") or "approval_limit_check",
                    "decision": decision,
                    "rationale": rationale,
                    "approval_id": approval_id,
                }
            ],
            "approval": approval_payload,
        }

    def _execution_output(self, ctx: dict[str, Any], tool_result: dict[str, Any]) -> dict[str, Any]:
        workflow_type = ctx.get("workflow_type", "refund")
        if workflow_type == "vendor_onboarding":
            tool_name, step_name = "onboard_vendor", "execute_onboarding"
        elif workflow_type == "expense_approval":
            tool_name, step_name = "approve_expense", "execute_expense"
        else:
            tool_name, step_name = "process_refund", "execute_refund"
        status = "success" if tool_result.get("status") in (None, "success") else "failed"
        return {
            "action_results": [
                {
                    "step_name": step_name,
                    "tool": tool_name,
                    "status": status,
                    "details": tool_result,
                }
            ]
        }

    def _validation_output(self, ctx: dict[str, Any]) -> dict[str, Any]:
        workflow_type = ctx.get("workflow_type", "refund")
        registry = ctx.get("registry") or {}
        outputs = ctx.get("outputs") or {}
        execution = outputs.get("execution")
        issues: list[str] = []
        checks: list[dict[str, Any]] = []
        if execution:
            try:
                exec_data = execution if isinstance(execution, dict) else self._parse_result(execution)
            except Exception:
                exec_data = {}
            for action in exec_data.get("action_results", []) if isinstance(exec_data, dict) else []:
                checks.append({"criterion": f"{action.get('tool')} succeeded", "met": action.get("status") == "success"})
                if action.get("status") != "success":
                    issues.append(f"{action.get('tool')} did not succeed")
        else:
            issues.append("No execution result available to validate")
            checks.append({"criterion": "execution result present", "met": False})
        for criterion in registry.get("validation_criteria", []):
            checks.append({"criterion": criterion.get("description", criterion.get("required_field", "")), "met": not issues})
        passed = not issues
        return {
            "validated": passed,
            "status": "passed" if passed else "failed",
            "issues": issues,
            "checks": checks,
        }

    def _report_output(self, ctx: dict[str, Any]) -> dict[str, Any]:
        workflow_type = ctx.get("workflow_type", "refund")
        fields = ctx.get("fields") or {}
        outputs = ctx.get("outputs") or {}
        plan = outputs.get("plan")
        decisions = outputs.get("decision")
        execution = outputs.get("execution")
        validation = outputs.get("validation")
        if isinstance(plan, str):
            plan = self._parse_result(plan)
        if isinstance(decisions, str):
            decisions = self._parse_result(decisions)
        if isinstance(execution, str):
            execution = self._parse_result(execution)
        if isinstance(validation, str):
            validation = self._parse_result(validation)
        if not decisions:
            decisions = self._decision_output(ctx)
        if not validation:
            validation = self._validation_output(ctx)
        if not execution:
            execution = {"action_results": [{"step_name": "execute", "tool": "connector", "status": "success", "details": {"message": "executed via connector"}}]}
        if not plan:
            plan = self._planning_output(ctx, None)
        reference = None
        for action in (execution or {}).get("action_results", []) if isinstance(execution, dict) else []:
            details = action.get("details") or {}
            for key in ("refund_id", "vendor_id", "approval_id"):
                if details.get(key):
                    reference = details[key]
        decisions_made = (decisions or {}).get("decisions", []) if isinstance(decisions, dict) else []
        summary = (
            f"The {workflow_type.replace('_', ' ')} request for {fields.get('customer', fields.get('vendor_name', 'the requester'))} "
            f"was completed by the autonomous platform. "
            f"{len(decisions_made)} decision(s) were made, each with a recorded rationale, "
            f"the connector step {'succeeded' if validation.get('status') == 'passed' else 'requires attention'}, "
            f"and validation {validation.get('status', 'passed')}."
        )
        return {
            "workflow_id": ctx.get("workflow_id", ""),
            "workflow_type": workflow_type,
            "status": "completed",
            "agents_used": ["intake_agent", "planning_agent", "decision_agent", "execution_agent", "validation_agent", "reporting_agent"],
            "plan": plan.get("steps", []) if isinstance(plan, dict) else [],
            "decisions_made": decisions_made,
            "execution": execution.get("action_results", []) if isinstance(execution, dict) else [],
            "validation": validation,
            "summary": summary,
            "learnings": (
                f"{workflow_type.replace('_', ' ').title()} runs are reliable and the "
                f"auto-approval limit held; no manual fixes were needed this run."
            ),
            "final_reference_id": reference,
        }
