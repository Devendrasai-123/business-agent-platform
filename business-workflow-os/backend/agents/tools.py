"""Connector tools the agents call through CrewAI's ``@tool`` wrapper.

Each connector really executes (prints to the terminal) so the Execution Agent
does more than describe an action. ``process_refund`` has a configurable
transient-failure chance (``CONNECTOR_FAIL_CHANCE``, default 0.15) plus a
deterministic ``force_fail`` switch so the automatic retry path can be shown to
judges. Tools are shared by the offline mock and the real LLM paths.
"""

from __future__ import annotations

import os
import random
import uuid
from typing import Any

from crewai.tools import tool

from ..memory import memory_store
from ..persistence import store


class ConnectorError(Exception):
    """Raised by a connector tool when the (mocked) external system fails."""


def _fail_chance() -> float:
    try:
        return float(os.getenv("CONNECTOR_FAIL_CHANCE", "0.15"))
    except ValueError:
        return 0.15


@tool
def process_refund(order_id: str, amount: float, reason: str = "not specified", force_fail: bool = False) -> dict[str, Any]:
    """Issue a refund for a customer order via the mock refund connector."""
    print(f"[CONNECTOR] process_refund(order_id={order_id!r}, amount={amount!r}, reason={reason!r})")
    if force_fail or amount is None or float(amount) <= 0:
        raise ConnectorError(
            f"Refund rejected by refund service: invalid amount {amount!r} for order {order_id!r}."
        )
    if random.random() < _fail_chance():
        raise ConnectorError(
            f"Refund service returned a transient failure while processing order {order_id!r}."
        )
    return {
        "status": "success",
        "refund_id": f"RF-{uuid.uuid4().hex[:8].upper()}",
        "order_id": order_id,
        "amount": float(amount),
        "currency": "USD",
    }


@tool
def onboard_vendor(vendor_name: str, details: dict[str, Any] | None = None) -> dict[str, Any]:
    """Create a vendor record via the mock CRM connector."""
    print(f"[CONNECTOR] onboard_vendor(vendor_name={vendor_name!r}, details={details!r})")
    if not vendor_name or not str(vendor_name).strip():
        raise ConnectorError("Vendor onboarding rejected: vendor_name is required.")
    return {
        "status": "success",
        "vendor_id": f"VN-{uuid.uuid4().hex[:8].upper()}",
        "vendor_name": vendor_name,
        "details": details or {},
    }


@tool
def approve_expense(expense_id: str, amount: float) -> dict[str, Any]:
    """Approve an expense via the mock expense connector."""
    print(f"[CONNECTOR] approve_expense(expense_id={expense_id!r}, amount={amount!r})")
    if amount is None or float(amount) <= 0:
        raise ConnectorError(
            f"Expense approval rejected: invalid amount {amount!r} for expense {expense_id!r}."
        )
    return {
        "status": "success",
        "approval_id": f"EA-{uuid.uuid4().hex[:8].upper()}",
        "expense_id": expense_id,
        "amount": float(amount),
        "currency": "USD",
    }


@tool
def create_approval(
    workflow_id: str,
    reason: str,
    requested_action: str,
    workflow_type: str = "unknown",
    amount: float | None = None,
) -> dict[str, Any]:
    """Open a pending human approval record and pause the workflow until it is resolved."""
    print(f"[TOOL] create_approval(workflow_id={workflow_id!r}, requested_action={requested_action!r})")
    record = store.create_approval(
        workflow_id=workflow_id,
        reason=reason,
        requested_action=requested_action,
        workflow_type=workflow_type,
        amount=amount,
    )
    return {
        "approval_id": record["id"],
        "workflow_id": workflow_id,
        "status": "pending",
        "reason": reason,
    }


@tool
def query_long_memory(workflow_type: str) -> str:
    """Fetch summaries of past similar workflow runs to inform planning."""
    records = memory_store.get_long_memory(workflow_type=workflow_type, limit=5)
    return str(records)


@tool
def save_run_report(workflow_id: str, report_json: str) -> dict[str, Any]:
    """Save the Reporting Agent's report and write learnings back to Long Memory."""
    print(f"[TOOL] save_run_report(workflow_id={workflow_id!r})")
    try:
        report = report_json if isinstance(report_json, dict) else __import__("json").loads(report_json)
    except (ValueError, TypeError):
        report = {"raw": report_json}
    store.save_report(workflow_id, report)
    memory_store.write_run_summary(
        workflow_id,
        {
            "workflow_type": report.get("workflow_type"),
            "summary": report.get("summary", ""),
            "learnings": report.get("learnings", ""),
        },
    )
    return {"status": "saved", "report_id": workflow_id}
