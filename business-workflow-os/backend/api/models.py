"""Pydantic request and response schemas."""

from pydantic import BaseModel


class WorkflowTriggerRequest(BaseModel):
    workflow_name: str
    payload: dict = {}


class WorkflowStatusResponse(BaseModel):
    workflow_id: str
    status: str
