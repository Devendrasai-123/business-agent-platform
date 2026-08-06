"""Wire the 6 agents and tasks into a sequential CrewAI crew.

Two execution paths share the same agent/task definitions:

- ``run_crew``: a standard ``Crew.kickoff`` (Process.sequential) - the canonical
  CrewAI path used for the Feature 2 test checkpoint.
- ``execute_task`` / ``update_llm_context``: low-level primitives the background
  runner uses to run each task individually, which gives the platform full
  control over live status updates, retries, approval pause/resume, and error
  handling.
"""

from __future__ import annotations

from typing import Any, Callable

from crewai import Crew, Process, Task

from ..config.litellm_config import get_llm, provider_name
from .agents import AGENT_ORDER, make_agents
from .tasks import build_tasks

AGENT_ORDER = AGENT_ORDER


def update_llm_context(context: dict[str, Any]) -> None:
    """Push the run context into the shared LLM (used by the offline mock)."""
    llm = get_llm()
    if hasattr(llm, "set_context"):
        llm.set_context(context)


def execute_task(task: Task, agent: Any, context: str = "") -> str:
    """Run a single agent task synchronously and return its output text."""
    from crewai.agent.core import Agent as CrewAgent

    agent_obj: CrewAgent = agent
    output = task.execute_sync(agent=agent_obj, context=context)
    raw = output.raw if hasattr(output, "raw") else str(output)
    return raw if raw is not None else str(output)


def build_crew() -> Crew:
    """Build the full sequential crew (canonical CrewAI path)."""
    agents = make_agents()
    tasks = build_tasks(agents)
    return Crew(
        agents=list(agents.values()),
        tasks=list(tasks.values()),
        process=Process.sequential,
        verbose=True,
    )


def run_crew(inputs: dict[str, Any]) -> Any:
    """Run the whole crew in one kickoff (used by the test checkpoint)."""
    crew = build_crew()
    return crew.kickoff(inputs=inputs)


def test_checkpoint() -> dict[str, str]:
    """Feature 2 TEST CHECKPOINT: run the dummy refund task through all 6 agents.

    No real APIs, no store writes - just confirms the sequential chain works end
    to end and prints each agent's output to the terminal.
    """
    dummy_fields = {
        "order_id": "12345",
        "customer": "Jane Doe",
        "reason": "item not received",
        "amount": 25.0,
    }
    context: dict[str, Any] = {
        "workflow_id": "wf_test_checkpoint",
        "workflow_type": "refund",
        "fields": dummy_fields,
        "registry": {
            "name": "refund",
            "auto_approve_limit": 100.0,
            "steps": [
                {
                    "step_name": "check_refund_eligibility",
                    "agent_assigned": "decision",
                    "requires_decision": True,
                    "decision_type": "approval_limit_check",
                },
                {
                    "step_name": "process_refund",
                    "agent_assigned": "execution",
                    "requires_decision": False,
                    "decision_type": None,
                },
                {
                    "step_name": "validate_refund",
                    "agent_assigned": "validation",
                    "requires_decision": False,
                    "decision_type": None,
                },
            ],
            "validation_criteria": [
                {"required_field": "refund_id", "description": "Refund returns a refund_id"},
                {"required_field": "success", "description": "Refund reports success"},
            ],
        },
        "long_memory": [],
        "outputs": {},
    }

    agents = make_agents()
    tasks = build_tasks(agents)
    outputs: dict[str, str] = {}
    prev: str = ""

    print("\n" + "=" * 72)
    print(f"  TEST CHECKPOINT - dummy refund request (provider: {provider_name()})")
    print("=" * 72)
    print("  INPUT: customer refund request, order_id: 12345, reason: item not received")

    for key in AGENT_ORDER:
        update_llm_context(context)
        output = execute_task(tasks[key], agents[key], context=prev)
        outputs[key] = output
        prev = output
        context["outputs"][key] = output
        print("\n" + "-" * 72)
        print(f"  [{key.upper()} AGENT OUTPUT]")
        print("-" * 72)
        print(output)

    print("\n" + "=" * 72)
    print("  CHECKPOINT PASSED: chain completed through all 6 agents")
    print("=" * 72)
    return outputs


if __name__ == "__main__":
    test_checkpoint()
