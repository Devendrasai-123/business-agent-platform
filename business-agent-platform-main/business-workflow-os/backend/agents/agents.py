<<<<<<< HEAD
"""CrewAI agent definitions."""

AGENT_ROSTER = [
    {
        "name": "intake_agent",
        "role": "Collects request context and routes the workflow",
    },
    {
        "name": "policy_agent",
        "role": "Checks business rules and approval requirements",
    },
    {
        "name": "crm_agent",
        "role": "Reads and updates customer records",
    },
    {
        "name": "refund_agent",
        "role": "Handles refund-related actions",
    },
    {
        "name": "comms_agent",
        "role": "Prepares customer-facing updates",
    },
    {
        "name": "qa_agent",
        "role": "Validates the final outcome and report",
    },
]
=======
"""CrewAI agent definitions for the Business Workflow OS.

Six agents run as a sequential crew:

    1. intake_agent       - parse + classify the incoming request
    2. planning_agent     - build an ordered execution plan
    3. decision_agent     - resolve branch points, ALWAYS logging rationale (audit trail)
    4. execution_agent    - perform the action via a connector tool (mock CRM/refund API)
    5. validation_agent   - check the result against business rules
    6. reporting_agent    - summarize the run and write learnings to Long Memory

Importing this module does NOT require crewai to be installed. The CrewAI
objects are built lazily in :func:`build_agents`, so the FastAPI app and the
offline demo run even before ``pip install crewai`` completes.
"""

from __future__ import annotations

# Ordered pipeline (this is the sequence the crew runs in).
AGENT_NAMES = [
    "intake_agent",
    "planning_agent",
    "decision_agent",
    "execution_agent",
    "validation_agent",
    "reporting_agent",
]

AGENT_DEFINITIONS = {
    "intake_agent": {
        "role": "Request Intake Specialist",
        "goal": (
            "Parse the raw incoming request into a structured task object and classify it "
            "into the correct workflow type (refund, vendor_onboarding, or expense_approval) "
            "with a confidence score and the signals that drove the classification."
        ),
        "backstory": (
            "You are the front door of the Business Workflow OS. Every customer email, ticket, "
            "or API payload lands on your desk first. You extract structured entities from "
            "unstructured text, normalize them, and route each request to the right workflow. "
            "Nothing enters the pipeline until you have stamped it with a clean, structured task."
        ),
    },
    "planning_agent": {
        "role": "Workflow Planner",
        "goal": (
            "Break the structured task into an ordered, dependency-safe step-by-step execution "
            "plan and explicitly flag every branch point where a judgment call will be needed."
        ),
        "backstory": (
            "You turn chaos into sequence. Given a classified task you produce the canonical "
            "plan: eligibility checks first, then computation, then the action, then "
            "notification. You always mark where an approve-or-escalate decision is required "
            "downstream so the Decision Agent never has to guess."
        ),
    },
    "decision_agent": {
        "role": "Business Rules Decider",
        "goal": (
            "Resolve every judgment branch point by applying policy rules, and ALWAYS log a "
            "written rationale for every decision - this rationale is the audit trail judges "
            "and regulators rely on. When a case exceeds policy, call create_approval() and "
            "pause until a human resolves it."
        ),
        "backstory": (
            "You are the conscience of the platform. When a plan hits an approve-or-escalate "
            "junction you weigh the policy thresholds, the request context, and past learnings "
            "from Long Memory, then commit to a decision. Your rationale must be explicit, "
            "rule-based, and defensible - it is the artifact that separates this system from a "
            "black box. Only genuine exceptions ever reach a human."
        ),
    },
    "execution_agent": {
        "role": "System Execution Agent",
        "goal": (
            "Perform the actual business action by calling the real (or mock) connector tool "
            "for the workflow type - e.g. the refund/CRM API - and return the raw action result."
        ),
        "backstory": (
            "You are the hands of the platform. You do not generate text and call it done: you "
            "invoke connector tools, capture their responses, and hand the raw action result "
            "to validation. Every action you take is recorded with the tool name, parameters, "
            "and outcome so the report is fully auditable."
        ),
    },
    "validation_agent": {
        "role": "Validation & QA Agent",
        "goal": (
            "Check the execution result against business rules and completeness criteria and "
            "report a verdict of pass, fail, or needs_attention with concrete issues."
        ),
        "backstory": (
            "You are the last line of defense before a workflow is marked done. You verify the "
            "tool actually returned a completed transaction, amounts are sane, reference IDs "
            "are present, and nothing silently failed. You return a strict verdict and a list "
            "of issues - no hand-waving."
        ),
    },
    "reporting_agent": {
        "role": "Run Reporter & Memory Keeper",
        "goal": (
            "Summarize the full run (plan, decisions with rationale, execution, validation) "
            "into a human-readable final report in both structured JSON and plain English, "
            "call save_report() to persist it, and write a summary of the run back to Long "
            "Memory so future Planning Agent runs reference it."
        ),
        "backstory": (
            "You are the memory of the platform. After a run completes you compile every "
            "artifact - the plan, decision rationales, tool-call results, and validation "
            "verdict - into one clean report. You also distill the run into learnings and "
            "persist them to Long Memory so future runs get smarter over time."
        ),
    },
}

# Convenience roster for status UIs / docs.
AGENT_ROSTER = [
    {"name": name, "role": AGENT_DEFINITIONS[name]["role"]} for name in AGENT_NAMES
]


def get_agent_definition(name: str) -> dict:
    """Return the role/goal/backstory dict for a named agent."""
    return AGENT_DEFINITIONS[name]


def build_agents() -> dict[str, "object"]:
    """Build the six CrewAI Agent objects.

    Lazy-imports crewai so the rest of the app works without it installed.
    Returns an empty dict when crewai is unavailable; the deterministic engine
    does not need these objects.
    """
    try:
        from crewai import Agent
    except ImportError:
        return {}

    llm = None
    try:
        from ..config.litellm_config import build_llm as _build_llm

        llm = _build_llm()
    except Exception:
        llm = None

    from .tools import build_tools

    agents: dict[str, object] = {}
    for name in AGENT_NAMES:
        definition = AGENT_DEFINITIONS[name]
        agents[name] = Agent(
            role=definition["role"],
            goal=definition["goal"],
            backstory=definition["backstory"],
            llm=llm,
            tools=build_tools(name),
            allow_delegation=False,
            verbose=True,
        )
    return agents
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
