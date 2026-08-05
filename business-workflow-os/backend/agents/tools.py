"""Mock connector tools for CRM, refunds, and other integrations."""


def fake_crm_lookup(customer_id: str) -> dict:
    return {"customer_id": customer_id, "status": "mocked"}


def fake_refund_request(order_id: str, amount: float) -> dict:
    return {"order_id": order_id, "amount": amount, "status": "mocked"}
