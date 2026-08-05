<<<<<<< HEAD
"""Pydantic request and response schemas."""

from pydantic import BaseModel


class WorkflowTriggerRequest(BaseModel):
    workflow_name: str
    payload: dict = {}


class WorkflowStatusResponse(BaseModel):
    workflow_id: str
    status: str
=======
"""Pydantic request and response schemas for the workflow API.

The API contract:

* ``POST /workflow/trigger``  -> :class:`WorkflowTriggerResponse`
* ``GET  /workflow/status/{id}`` -> :class:`WorkflowStatusResponse`
* ``GET  /workflow/report/{id}`` -> :class:`WorkflowReportResponse`
"""

from __future__ import annotations

from typing import Any, Optional

from pydantic import BaseModel, Field

ALLOWED_MODES = ("auto", "crewai", "deterministic")


class WorkflowTriggerRequest(BaseModel):
    """Body accepted by ``POST /workflow/trigger``.

    At least one of ``raw_text`` or ``payload`` should be provided. ``payload``
    wins over ``raw_text`` when both carry the same entity.
    """

    workflow_type: Optional[str] = Field(
        default=None,
        description=(
            "Optional hint for the workflow type: refund, vendor_onboarding, or "
            "expense_approval. The Intake Agent classifies when omitted."
        ),
    )
    payload: dict[str, Any] = Field(
        default_factory=dict,
        description="Structured request fields (customer_id, order_id, amount, ...).",
    )
    raw_text: Optional[str] = Field(
        default=None,
        description="Raw free-text request for the Intake Agent to parse and classify.",
    )
    mode: Optional[str] = Field(
        default="auto",
        description=(
            "Execution mode: auto (CrewAI+LLM when NIM credentials exist, else "
            "deterministic), crewai (force LLM path), or deterministic (offline-safe)."
        ),
    )


class WorkflowTriggerResponse(BaseModel):
    """Returned by ``POST /workflow/trigger`` (HTTP 202)."""

    workflow_id: str
    status: str
    message: str


class WorkflowStatusResponse(BaseModel):
    """Returned by ``GET /workflow/status/{workflow_id}``."""

    workflow_id: str
    status: str = Field(
        description="queued, running, awaiting_approval, approved, completed, or failed"
    )
    workflow_type: Optional[str] = None
    current_agent: Optional[str] = Field(
        default=None, description="Which agent is active right now (None when done)."
    )
    completed_agents: list[str] = []
    pending_agents: list[str] = []
    progress: dict[str, Any] = Field(
        default_factory=dict, description="e.g. {completed, total, percent}"
    )
    error: Optional[str] = None


class WorkflowReportResponse(BaseModel):
    """Returned by ``GET /workflow/report/{workflow_id}`` (HTTP 200 once done)."""

    workflow_id: str
    status: str
    workflow_type: Optional[str] = None
    summary: Optional[str] = Field(
        default=None, description="Plain-English summary written by the Reporting Agent."
    )
    report: Optional[dict[str, Any]] = Field(
        default=None,
        description="Structured report: plan, decisions, approval, execution, validation.",
    )
    decisions_made: list[dict[str, Any]] = Field(
        default_factory=list,
        description=(
            "Every Decision Agent branch decision with its written rationale "
            "(audit trail the judges can inspect)."
        ),
    )
    agent_outputs: dict[str, Any] = Field(
        default_factory=dict,
        description="Per-agent outputs for the full run, keyed by agent name.",
    )
    error: Optional[str] = None


class WorkflowListItem(BaseModel):
    """One row of the ``GET /workflows/history`` listing."""

    workflow_id: str
    workflow_type: Optional[str] = None
    status: str
    summary: Optional[str] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None


class ApprovalResponse(BaseModel):
    """An approval record returned by ``GET /approvals``."""

    approval_id: str
    workflow_id: str
    branch_point: str = Field(
        description="The decision point that triggered the human gate."
    )
    context: dict[str, Any] = Field(
        default_factory=dict, description="Workflow type, amount, rationale, etc."
    )
    amount: Optional[float] = None
    status: str = Field(description="pending or resolved")
    decision: Optional[str] = Field(
        default=None, description="approved or rejected once resolved."
    )
    approver: Optional[str] = None
    created_at: Optional[str] = None
    resolved_at: Optional[str] = None


class ApprovalResolveRequest(BaseModel):
    """Body accepted by ``POST /approvals/{approval_id}/resolve``."""

    decision: str = Field(
        description="approved (resumes the paused workflow) or rejected."
    )
    approver: Optional[str] = Field(
        default=None, description="Whoever pressed the button in the dashboard."
    )
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
