"""Pydantic request and response schemas for the workflow API.

The shapes follow the brief (docs/api_contract.md is still a stub, so these are
the canonical shapes) and deliberately use ``extra="allow"`` so the API never
drops fields that agents or the store add later.
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class WorkflowTriggerRequest(BaseModel):
    """Body for POST /workflow/trigger."""

    workflow_type: str = Field(
        ...,
        description="Supported workflow type: refund, vendor_onboarding, expense_approval.",
    )
    fields: dict = Field(
        default_factory=dict,
        description="Workflow-specific input fields (order_id, amount, vendor_name, ...).",
    )
    request: str = Field(
        default="",
        description="Free-text description of the business request.",
    )


class WorkflowTriggerResponse(BaseModel):
    """Immediate acknowledgement returned before the run happens in background."""

    workflow_id: str
    status: str
    current_agent: str | None = None
    provider: str | None = None


class WorkflowStatusResponse(BaseModel):
    """Live state of a run, surfaced by GET /workflow/status/{workflow_id}."""

    model_config = ConfigDict(extra="allow")

    workflow_id: str
    workflow_type: str | None = None
    status: str
    current_agent: str | None = None
    reason: str | None = None
    resume_step: str | None = None
    created_at: str | None = None
    updated_at: str | None = None


class ApprovalResolveRequest(BaseModel):
    """Body for POST /approvals/{approval_id}/resolve."""

    decision: str = Field(..., pattern="^(approved|rejected)$")
    resolved_by: str = Field(default="human")


class ApprovalResponse(BaseModel):
    """A human-approval record surfaced by GET /approvals and resolve calls."""

    model_config = ConfigDict(extra="allow")

    id: str
    workflow_id: str
    workflow_type: str | None = None
    requested_action: str | None = None
    reason: str | None = None
    amount: float | None = None
    status: str | None = None
    resolved_by: str | None = None
    resolved_at: str | None = None
    created_at: str | None = None


class WorkflowReportResponse(BaseModel):
    """Final report persisted by the Reporting Agent."""

    model_config = ConfigDict(extra="allow")

    workflow_id: str
    workflow_type: str | None = None
    status: str | None = None
    summary: str | None = None
    decisions_made: list[dict] | None = None
    execution: list[dict] | None = None
    validation: dict | None = None
    final_reference_id: str | None = None
