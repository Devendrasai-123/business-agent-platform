"""FastAPI app exposing the Business Workflow OS API.

Endpoints:
- POST   /workflow/trigger              start a workflow (runs in background)
- GET    /workflow/status/{id}          live status of a run
- GET    /workflow/report/{id}          final report persisted by the Reporting Agent
- GET    /workflows                     all known workflows
- GET    /workflows/history             recent runs (newest first)
- GET    /approvals?status=pending      human-approval queue
- POST   /approvals/{id}/resolve        approve/reject a pending approval
- GET    /health                        liveness probe
"""

from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from ..integrations._env import getenv
from ..persistence import store
from .background_runner import current_provider, resume_workflow, trigger_workflow
from .models import (
    ApprovalResolveRequest,
    ApprovalResponse,
    WorkflowReportResponse,
    WorkflowStatusResponse,
    WorkflowTriggerRequest,
    WorkflowTriggerResponse,
)

app = FastAPI(title="Business Workflow OS", version="0.1.0")


@app.get("/")
def read_root():
    return {"status": "ok", "message": "Business Agent Platform API is running"}

# Browser requests are made with credentials (fetch default), so origins must be
# explicit (never "*"). Set ALLOWED_ORIGINS to a comma-separated list of the
# frontend origins: http://localhost:3000,http://127.0.0.1:3000,https://<app>.vercel.app
_default_origins = "http://localhost:3000,http://127.0.0.1:3000"
_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in (getenv("ALLOWED_ORIGINS", _default_origins) or _default_origins).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    mirror = {}
    try:
        from ..db.supabase_mirror import status as mirror_status

        mirror = mirror_status()
    except Exception:
        mirror = {"enabled": False, "note": "mirror unavailable"}
    return {"status": "ok", "supabase_mirror": mirror}


@app.post("/workflow/trigger", response_model=WorkflowTriggerResponse)
def trigger(request: WorkflowTriggerRequest) -> WorkflowTriggerResponse:
    try:
        record = trigger_workflow(
            workflow_type=request.workflow_type,
            fields=request.fields,
            request=request.request,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return WorkflowTriggerResponse(
        workflow_id=record["id"],
        status=record.get("status", "running"),
        current_agent=record.get("current_agent"),
        provider=current_provider(),
    )


@app.get("/workflow/status/{workflow_id}", response_model=WorkflowStatusResponse)
def status(workflow_id: str) -> WorkflowStatusResponse:
    record = store.get_workflow(workflow_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"Workflow '{workflow_id}' not found.")
    return WorkflowStatusResponse(
        workflow_id=record["id"],
        workflow_type=record.get("workflow_type"),
        status=record.get("status", "unknown"),
        current_agent=record.get("current_agent"),
        reason=record.get("reason"),
        resume_step=record.get("resume_step"),
        created_at=record.get("created_at"),
        updated_at=record.get("updated_at"),
    )


@app.get("/workflow/report/{workflow_id}", response_model=WorkflowReportResponse)
def report(workflow_id: str) -> WorkflowReportResponse:
    record = store.get_workflow(workflow_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"Workflow '{workflow_id}' not found.")
    report_data = store.get_report(workflow_id)
    if report_data is None:
        raise HTTPException(status_code=404, detail=f"No report for workflow '{workflow_id}' yet.")
    payload = dict(report_data)
    payload["workflow_id"] = payload.get("workflow_id") or workflow_id
    return WorkflowReportResponse(**payload)


@app.get("/workflows")
def list_workflows() -> dict:
    return {"workflows": list(store.get_workflow_history(limit=100))}


@app.get("/workflows/history")
def history(limit: int = 20) -> dict:
    return {"workflows": store.get_workflow_history(limit=limit)}


@app.get("/approvals", response_model=list[ApprovalResponse])
def approvals(status: str = "pending") -> list[ApprovalResponse]:
    if status not in ("pending", "approved", "rejected"):
        raise HTTPException(status_code=422, detail="status must be pending, approved, or rejected.")
    return [ApprovalResponse(**a) for a in store.get_approvals(status=status)]


@app.post("/approvals/{approval_id}/resolve", response_model=ApprovalResponse)
def resolve_approval(approval_id: str, body: ApprovalResolveRequest) -> ApprovalResponse:
    approval = store.get_approval(approval_id)
    if approval is None:
        raise HTTPException(status_code=404, detail=f"Approval '{approval_id}' not found.")
    if approval.get("status") != "pending":
        raise HTTPException(status_code=409, detail=f"Approval '{approval_id}' is already resolved.")

    workflow_id = approval.get("workflow_id")
    if body.decision == "approved":
        store.resolve_approval(approval_id, "approved", resolved_by=body.resolved_by)
        record = store.get_workflow(workflow_id) if workflow_id else None
        if record and record.get("status") == "pending_approval":
            resume_workflow(workflow_id)
        return ApprovalResponse(**store.get_approval(approval_id))
    else:
        store.resolve_approval(approval_id, "rejected", resolved_by=body.resolved_by)
        if workflow_id:
            store.update_workflow_status(
                workflow_id,
                "failed",
                reason=f"Workflow rejected by {body.resolved_by} at the human-approval gate.",
            )
        return ApprovalResponse(**store.get_approval(approval_id))
