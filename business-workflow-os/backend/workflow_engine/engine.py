"""DAG and step runner logic."""

from dataclasses import dataclass, field
from typing import Any


@dataclass
class WorkflowStep:
    name: str
    depends_on: list[str] = field(default_factory=list)


class WorkflowEngine:
    def __init__(self) -> None:
        self.steps: dict[str, WorkflowStep] = {}

    def add_step(self, step: WorkflowStep) -> None:
        self.steps[step.name] = step

    def run(self, workflow_name: str, payload: dict[str, Any]) -> dict[str, Any]:
        return {"workflow": workflow_name, "payload": payload, "steps": list(self.steps)}
