"""Wire agents and tasks into a crew runner."""

from .agents import AGENT_ROSTER
from .tasks import TASKS


def build_crew() -> dict:
    return {"agents": AGENT_ROSTER, "tasks": TASKS}


def run_crew(workflow_name: str) -> dict:
    return {"workflow": workflow_name, "status": "queued", "crew": build_crew()}
