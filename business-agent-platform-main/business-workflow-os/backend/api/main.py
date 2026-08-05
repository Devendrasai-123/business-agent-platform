<<<<<<< HEAD
"""FastAPI app with workflow routes."""

from fastapi import FastAPI

from .background_runner import run_background
from .models import WorkflowStatusResponse, WorkflowTriggerRequest

app = FastAPI(title="Business Workflow OS")
=======
"""FastAPI application for the Business Workflow OS backend.

Endpoints:

* ``GET  /health``                          - liveness probe
* ``POST /workflow/trigger``                - start a six-agent run in background
* ``GET  /workflow/status/{workflow_id}``   - which agent is currently active
* ``GET  /workflow/report/{workflow_id}``   - final Reporting Agent report
* ``GET  /workflows``                       - registered workflow templates
* ``GET  /workflows/history``               - past run history
* ``GET  /approvals``                       - pending human approvals
* ``POST /approvals/{approval_id}/resolve`` - approve/reject + resume on approve
"""

from __future__ import annotations

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .. import persistence as db
from ..agents.agents import AGENT_NAMES
from .background_runner import run_manager
from .models import (
    ALLOWED_MODES,
    ApprovalResolveRequest,
    ApprovalResponse,
    WorkflowListItem,
    WorkflowReportResponse,
    WorkflowStatusResponse,
    WorkflowTriggerRequest,
    WorkflowTriggerResponse,
)

app = FastAPI(
    title="Business Workflow OS",
    description=(
        "Autonomous multi-agent workflow platform. Six CrewAI agents (intake, planning, "
        "decision, execution, validation, reporting) collaborate sequentially to run "
        "business workflows end to end, with a human approval hook for exceptions."
    ),
    version="0.1.0",
)

# Demo: open CORS so the Next.js dashboard on another port can call us.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1


@app.get("/health")
def health() -> dict:
<<<<<<< HEAD
    return {"status": "ok"}


@app.post("/workflows/trigger", response_model=WorkflowStatusResponse)
def trigger_workflow(request: WorkflowTriggerRequest) -> WorkflowStatusResponse:
    result = run_background(request.workflow_name)
    return WorkflowStatusResponse(workflow_id=f"wf_{request.workflow_name}", status=result["status"])
=======
    return {"status": "ok", "service": "business-workflow-os-backend"}


@app.post(
    "/workflow/trigger",
    response_model=WorkflowTriggerResponse,
    status_code=202,
    summary="Trigger a workflow run",
)
def trigger_workflow(request: WorkflowTriggerRequest) -> WorkflowTriggerResponse:
    """Start the six-agent chain in the background and return a workflow_id."""
    if not (request.raw_text or request.payload):
        raise HTTPException(
            status_code=422,
            detail="Provide at least one of 'raw_text' or 'payload'.",
        )
    if request.mode not in ALLOWED_MODES:
        raise HTTPException(
            status_code=422,
            detail=f"mode must be one of: {', '.join(ALLOWED_MODES)}.",
        )
    run = run_manager.start(request.model_dump())
    return WorkflowTriggerResponse(
        workflow_id=run["workflow_id"],
        status=run["status"],
        message=f"Workflow queued. Track it at GET /workflow/status/{run['workflow_id']}",
    )


@app.get(
    "/workflow/status/{workflow_id}",
    response_model=WorkflowStatusResponse,
    summary="Get live run status",
)
def workflow_status(workflow_id: str) -> WorkflowStatusResponse:
    """Return which agent is currently active and the run's overall progress."""
    run = run_manager.get(workflow_id)
    if run is None:
        raise HTTPException(status_code=404, detail=f"Unknown workflow_id: {workflow_id}")

    completed = len(run["completed_agents"])
    total = max(len(AGENT_NAMES), 1)
    percent = int(round(completed / total * 100))
    return WorkflowStatusResponse(
        workflow_id=run["workflow_id"],
        status=run["status"],
        workflow_type=run.get("workflow_type"),
        current_agent=run.get("current_agent"),
        completed_agents=list(run["completed_agents"]),
        pending_agents=list(run["pending_agents"]),
        progress={
            "completed": completed,
            "total": total,
            "percent": percent,
            "agent_names": list(AGENT_NAMES),
        },
        error=run.get("error"),
    )


@app.get(
    "/workflow/report/{workflow_id}",
    response_model=WorkflowReportResponse,
    summary="Get the final Reporting Agent report",
)
def workflow_report(workflow_id: str) -> WorkflowReportResponse:
    """Return the final report compiled by the Reporting Agent."""
    run = run_manager.get(workflow_id)
    if run is None:
        raise HTTPException(status_code=404, detail=f"Unknown workflow_id: {workflow_id}")
    if run["status"] != "completed":
        raise HTTPException(
            status_code=409,
            detail=f"Workflow not completed yet. Current status: {run['status']}",
        )

    report = run.get("report") or {}
    return WorkflowReportResponse(
        workflow_id=run["workflow_id"],
        status="completed",
        workflow_type=run.get("workflow_type"),
        summary=run.get("summary"),
        report=report,
        decisions_made=report.get("decisions_made", []),
        agent_outputs=report.get("agent_outputs", {}),
        error=run.get("error"),
    )


@app.get(
    "/workflows",
    summary="List registered workflow templates",
)
def list_workflows() -> dict:
    """Return the workflow registry (plan templates) so the dashboard can render them."""
    return {"workflows": db.get_workflow_registry()}


@app.get(
    "/workflows/history",
    response_model=list[WorkflowListItem],
    summary="List past workflow runs",
)
def workflow_history(limit: int = Query(default=50, ge=1, le=500)) -> list[WorkflowListItem]:
    """Return recent runs (newest first) for the dashboard history panel."""
    return [
        WorkflowListItem(**item)
        for item in db.get_workflow_history(limit=limit)
    ]


@app.get(
    "/approvals",
    response_model=list[ApprovalResponse],
    summary="List pending human approvals",
)
def list_approvals(status: str = Query(default="pending")) -> list[ApprovalResponse]:
    """Return approvals. Only ``status=pending`` is currently implemented."""
    if status != "pending":
        raise HTTPException(
            status_code=422,
            detail="Only status=pending is supported right now.",
        )
    return [ApprovalResponse(**item) for item in db.get_pending_approvals()]


@app.post(
    "/approvals/{approval_id}/resolve",
    response_model=ApprovalResponse,
    summary="Resolve a pending approval (approve resumes the workflow)",
)
def resolve_approval(
    approval_id: str, body: ApprovalResolveRequest
) -> ApprovalResponse:
    """Record a human decision.

    * ``approved`` - the paused workflow is resumed from its checkpoint.
    * ``rejected`` - the workflow stays paused as ``awaiting_approval``/failed.
    """
    if body.decision not in ("approved", "rejected"):
        raise HTTPException(
            status_code=422,
            detail="decision must be 'approved' or 'rejected'.",
        )
    approval = db.get_approval(approval_id)
    if approval is None:
        raise HTTPException(status_code=404, detail=f"Unknown approval_id: {approval_id}")
    if approval.get("status") != "pending":
        raise HTTPException(
            status_code=409,
            detail=f"Approval already resolved as {approval.get('decision')}.",
        )

    db.resolve_approval(approval_id, body.decision, approver=body.approver)

    if body.decision == "approved":
        workflow_id = approval.get("workflow_id")
        run = run_manager.get(workflow_id)
        if run and run["status"] in ("pending_approval", "awaiting_approval", "running"):
            run_manager.resume(workflow_id)

    return ApprovalResponse(**db.get_approval(approval_id))
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
