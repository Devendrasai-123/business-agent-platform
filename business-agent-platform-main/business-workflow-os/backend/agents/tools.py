<<<<<<< HEAD
"""Mock connector tools for CRM, refunds, and other integrations."""


def fake_crm_lookup(customer_id: str) -> dict:
    return {"customer_id": customer_id, "status": "mocked"}


def fake_refund_request(order_id: str, amount: float) -> dict:
    return {"order_id": order_id, "amount": amount, "status": "mocked"}
=======
"""Mock connector tools the Execution Agent calls - one per workflow type.

These are the "real systems" for the demo. Each function PRINTS when invoked so
judges can see the mock API was actually hit (not just described in text), and
returns a canned success payload. Swap the internals for real API calls later
without touching orchestration.

Functions:
    * process_refund(order_id, amount)   -> refund workflow
    * onboard_vendor(vendor_name, details) -> vendor onboarding workflow
    * approve_expense(expense_id, amount) -> expense approval workflow

Also exposes CrewAI ``@tool`` wrappers (Feature 3) and the deterministic
dispatch helper :func:`execute_action`.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional
from uuid import uuid4


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def process_refund(order_id: str, amount: float, reason: str = "") -> dict:
    """Execute a refund against the mock payments/refund API."""
    print(f"[MOCK-CONNECTOR] process_refund called: order_id={order_id!r}, amount={amount}")
    return {
        "status": "success",
        "refund_id": f"RFND-{uuid4().hex[:8].upper()}",
        "order_id": order_id,
        "amount": round(float(amount), 2),
        "currency": "USD",
        "reason": reason,
        "source": "mock_refund_api",
        "called_at": _now(),
    }


def onboard_vendor(vendor_name: str, details: Optional[dict] = None) -> dict:
    """Create a vendor record in the mock vendor management system."""
    print(f"[MOCK-CONNECTOR] onboard_vendor called: vendor_name={vendor_name!r}")
    return {
        "status": "success",
        "vendor_id": f"VEN-{uuid4().hex[:8].upper()}",
        "vendor_name": vendor_name,
        "tax_id": (details or {}).get("tax_id", "not_provided"),
        "kyc_status": "passed",
        "source": "mock_vendor_api",
        "called_at": _now(),
    }


def approve_expense(expense_id: str, amount: float, purpose: str = "") -> dict:
    """Approve and reimburse an expense in the mock finance system."""
    print(f"[MOCK-CONNECTOR] approve_expense called: expense_id={expense_id!r}, amount={amount}")
    return {
        "status": "success",
        "approval_id": f"APPR-{uuid4().hex[:8].upper()}",
        "expense_id": expense_id,
        "amount": round(float(amount), 2),
        "currency": "USD",
        "purpose": purpose,
        "source": "mock_expense_api",
        "called_at": _now(),
    }


# Registry: workflow_type -> connector function the Execution Agent calls.
MOCK_TOOLS = {
    "refund": process_refund,
    "vendor_onboarding": onboard_vendor,
    "expense_approval": approve_expense,
}


def execute_action(
    workflow_type: str, params: dict, fail_first: bool = False
) -> dict:
    """Dispatch an execution step to the connector tool for the workflow type.

    When ``fail_first`` is True, the first attempt returns a simulated failure
    so Feature 9 (retry-once) can be demonstrated deterministically.
    """
    tool = MOCK_TOOLS.get(workflow_type)
    if tool is None:
        return {
            "status": "failure",
            "error": f"No connector tool registered for workflow type '{workflow_type}'.",
        }
    if fail_first:
        print(
            f"[MOCK-CONNECTOR] simulated outage for {tool.__name__}: first attempt FAILS"
        )
        return {
            "status": "failure",
            "error": "Simulated connector outage (Feature 9 retry trigger)",
            "source": tool.__name__,
            "called_at": _now(),
        }
    return tool(**params)


# --------------------------------------------------------------------------
# CrewAI tool wrappers (Feature 3 + cross-agent tools)
# --------------------------------------------------------------------------

def build_tools(agent_name: str) -> list:
    """Return CrewAI Tool objects for an agent (lazy crewai import).

    * execution_agent -> the three mock connector tools
    * planning_agent  -> query_long_memory (past similar runs)
    * decision_agent  -> create_approval (human approval hook)
    * reporting_agent -> save_report (persist final report)
    """
    try:
        from crewai import tool
    except ImportError:
        return []
    import json

    from .. import persistence as db

    @tool("Process Refund")
    def process_refund_tool(order_id: str, amount: float) -> str:
        """Process a customer refund for order_id with the given amount."""
        return json.dumps(process_refund(order_id, amount))

    @tool("Onboard Vendor")
    def onboard_vendor_tool(vendor_name: str, details: str = "{}") -> str:
        """Onboard a new vendor with name and a JSON details string."""
        try:
            details_dict = json.loads(details or "{}")
        except ValueError:
            details_dict = {}
        return json.dumps(onboard_vendor(vendor_name, details_dict))

    @tool("Approve Expense")
    def approve_expense_tool(expense_id: str, amount: float) -> str:
        """Approve and reimburse expense_id for the given amount."""
        return json.dumps(approve_expense(expense_id, amount))

    @tool("Query Long Memory")
    def query_long_memory_tool(workflow_type: str) -> str:
        """Fetch past similar workflow runs from Long Memory for planning context."""
        return json.dumps(db.get_long_memory(workflow_type, limit=5))

    @tool("Create Approval")
    def create_approval_tool(workflow_id: str, branch_point: str, rationale: str, amount: float = 0.0) -> str:
        """Create a pending human approval for an exception. Returns approval_id."""
        approval_id = db.create_approval(
            workflow_id,
            branch_point=branch_point,
            context={"workflow_type": workflow_id, "rationale": rationale},
            amount=amount,
        )
        return json.dumps({"approval_id": approval_id, "status": "pending"})

    @tool("Save Report")
    def save_report_tool(workflow_id: str, report_json: str) -> str:
        """Persist the final report JSON for a completed workflow run."""
        try:
            report = json.loads(report_json or "{}")
        except ValueError:
            report = {"raw": report_json}
        summary = report.get("summary", "")
        db.save_report(workflow_id, report, summary)
        return json.dumps({"status": "saved", "workflow_id": workflow_id})

    TOOL_MAP = {
        "execution_agent": [process_refund_tool, onboard_vendor_tool, approve_expense_tool],
        "planning_agent": [query_long_memory_tool],
        "decision_agent": [create_approval_tool],
        "reporting_agent": [save_report_tool],
    }
    return TOOL_MAP.get(agent_name, [])
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
