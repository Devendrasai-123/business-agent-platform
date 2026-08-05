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
