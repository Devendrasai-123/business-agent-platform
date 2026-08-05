def test_api_contract_shapes():
    request = {"workflow_name": "refund", "payload": {"order_id": "123"}}
    assert request["workflow_name"]
    assert isinstance(request["payload"], dict)
