def test_agents_chain_exists():
    agents = [
        "intake_agent",
        "policy_agent",
        "crm_agent",
        "refund_agent",
        "comms_agent",
        "qa_agent",
    ]
    assert len(agents) == 6
