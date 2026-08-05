"""FastAPI app with workflow routes."""

from fastapi import FastAPI

from .background_runner import run_background
from .models import WorkflowStatusResponse, WorkflowTriggerRequest

app = FastAPI(title="Business Workflow OS")


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/workflows/trigger", response_model=WorkflowStatusResponse)
def trigger_workflow(request: WorkflowTriggerRequest) -> WorkflowStatusResponse:
    result = run_background(request.workflow_name)
    return WorkflowStatusResponse(workflow_id=f"wf_{request.workflow_name}", status=result["status"])
