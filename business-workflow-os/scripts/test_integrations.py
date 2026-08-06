"""Independent smoke test for the integrations package.

Run:  python scripts/test_integrations.py
(Any credentials are read from backend/.env then the repo-root .env.)

Before a live test, fill in the integration env vars, then uncomment the LIVE
section at the bottom. Until then the graceful failure paths are exercised.
"""

import sys
import os

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, REPO)

from backend.integrations import email, google_docs, google_sheets, whatsapp  # noqa: E402


def show(name: str, result: dict) -> None:
    print(f"[{name}] ok={result.get('ok')} -> {result}")
    assert "ok" in result


print("=" * 60)
print("1. whatsapp.receive_whatsapp_webhook (pure parse, no network)")
parsed = whatsapp.receive_whatsapp_webhook(
    {"From": "whatsapp:+919876543210", "Body": "I want a refund for order 9001"}
)
print("   parsed:", parsed)
assert parsed["ok"] is True
assert parsed["from_number"] == "whatsapp:+919876543210"
assert parsed["message_text"] == "I want a refund for order 9001"
parsed_missing = whatsapp.receive_whatsapp_webhook({"From": "whatsapp:+1"})
assert parsed_missing["ok"] is False
print("   missing Body handled gracefully:", parsed_missing)

print("=" * 60)
print("2. Graceful failure paths (no credentials configured yet)")
show("email.send_confirmation_email", email.send_confirmation_email("test@example.com", "hi", "body"))
show("email.send_workflow_report_email", email.send_workflow_report_email("test@example.com", "refund", "summary", "completed"))
show("whatsapp.send_whatsapp_message", whatsapp.send_whatsapp_message("+919876543210", "hello"))
show("whatsapp.send_demo_whatsapp", whatsapp.send_demo_whatsapp("hello"))
show("sheets.log_workflow_to_sheet", google_sheets.log_workflow_to_sheet("wf_test1", "refund", "completed", {"amount": 25.0}))
show("sheets.get_sheet_data", google_sheets.get_sheet_data())
show("docs.append_report_to_doc", google_docs.append_report_to_doc("Refund Report", "body text"))

print("=" * 60)
print("GRACEFUL-PATH CHECKS PASSED")

print()
print("=" * 60)
print("LIVE CHECKS (uncomment after filling in credentials)")
print("""
# LIVE - Google Sheets
res = google_sheets.log_workflow_to_sheet("wf_live1", "refund", "completed", {"amount": 25.0})
print("sheet append:", res)
assert res["ok"]
data = google_sheets.get_sheet_data()
print("sheet rows:", len(data["rows"]), "headers:", data["headers"])
assert data["ok"]

# LIVE - Google Docs
res = google_docs.append_report_to_doc("Demo Report - Refund 9001", "The refund was processed successfully.")
print("doc append:", res)
assert res["ok"]

# LIVE - Email (to your own inbox)
res = email.send_workflow_report_email("you@gmail.com", "refund", "Refund 9001 completed.", "completed")
print("email:", res)
assert res["ok"]

# LIVE - WhatsApp (to your own demo number)
res = whatsapp.send_demo_whatsapp("Hello from Business Workflow OS - integration test.")
print("whatsapp:", res)
assert res["ok"]
""")
