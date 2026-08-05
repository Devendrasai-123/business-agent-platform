"""CrewAI task definitions per agent."""

TASKS = {
    "intake_agent": ["normalize_request", "identify_workflow"],
    "policy_agent": ["check_rules", "request_approval_if_needed"],
    "crm_agent": ["fetch_customer", "update_customer_state"],
    "refund_agent": ["calculate_refund", "execute_refund"],
    "comms_agent": ["draft_response", "log_message"],
    "qa_agent": ["verify_results", "compile_report"],
}
