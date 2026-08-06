"""Twilio WhatsApp integration via the ``twilio`` SDK.

Credentials are read from the environment (never hardcoded):

    TWILIO_ACCOUNT_SID      Twilio account SID
    TWILIO_AUTH_TOKEN       Twilio auth token
    TWILIO_WHATSAPP_NUMBER  the sandbox/live WhatsApp number, e.g.
                            ``whatsapp:+14155238886``
    DEMO_WHATSAPP_NUMBER    your own WhatsApp number for demo sends

``send_whatsapp_message`` sends through the Twilio sandbox.
``receive_whatsapp_webhook`` parses Twilio's incoming form-encoded webhook
payload (used by the ``POST /webhooks/whatsapp`` route) into a clean dict.
Every function returns a ``{"ok": bool, ...}`` result and never raises.
"""

from __future__ import annotations

from typing import Any

from . import _env


def _as_whatsapp(number: str) -> str:
    """Ensure a phone number carries the ``whatsapp:`` prefix Twilio expects."""
    number = (number or "").strip()
    return number if number.startswith("whatsapp:") else f"whatsapp:{number}"


def send_whatsapp_message(to_number: str, message_text: str) -> dict[str, Any]:
    """Send a WhatsApp message via the Twilio sandbox.

    ``to_number`` may be passed with or without the ``whatsapp:`` prefix.
    Returns ``{"ok": True, "sid": ...}`` on success.
    """
    account_sid = _env.getenv("TWILIO_ACCOUNT_SID")
    auth_token = _env.getenv("TWILIO_AUTH_TOKEN")
    twilio_number = _env.getenv("TWILIO_WHATSAPP_NUMBER")
    if not account_sid or not auth_token or not twilio_number:
        return {
            "ok": False,
            "error": (
                "Twilio is not configured. Set TWILIO_ACCOUNT_SID, "
                "TWILIO_AUTH_TOKEN and TWILIO_WHATSAPP_NUMBER."
            ),
        }
    try:
        from twilio.rest import Client
    except ImportError:
        return {"ok": False, "error": "The 'twilio' package is not installed."}
    try:
        client = Client(account_sid, auth_token)
        message = client.messages.create(
            from_=_as_whatsapp(twilio_number),
            to=_as_whatsapp(to_number),
            body=message_text,
        )
        return {"ok": True, "sid": message.sid, "to": to_number}
    except Exception as exc:
        print(f"[integrations.whatsapp] send to {to_number} failed: {type(exc).__name__}: {exc}")
        return {"ok": False, "error": str(exc)}


def send_demo_whatsapp(message_text: str) -> dict[str, Any]:
    """Convenience wrapper that sends to your own ``DEMO_WHATSAPP_NUMBER``."""
    to_number = _env.getenv("DEMO_WHATSAPP_NUMBER")
    if not to_number:
        return {"ok": False, "error": "Set DEMO_WHATSAPP_NUMBER in the environment."}
    return send_whatsapp_message(to_number, message_text)


def receive_whatsapp_webhook(request_body: Any) -> dict[str, Any]:
    """Parse Twilio's incoming webhook payload into a clean dict.

    Accepts a form-encoded ``request.form()`` dict (FastAPI/Starlette) or a
    plain dict (e.g. ``request.form_dict``), and reads the ``From`` and ``Body``
    fields Twilio posts. Returns ``{"from_number": str, "message_text": str}``.
    """
    try:
        if hasattr(request_body, "dict"):
            data = request_body.dict()
        elif isinstance(request_body, dict):
            data = request_body
        else:
            data = dict(request_body or {})
    except Exception:
        data = {}

    from_number = str(data.get("From", "") or "").strip()
    message_text = str(data.get("Body", "") or "").strip()

    if not from_number:
        return {"ok": False, "error": "Missing 'From' field in Twilio webhook payload."}
    if not message_text:
        return {"ok": False, "error": "Missing 'Body' field in Twilio webhook payload."}

    return {
        "ok": True,
        "from_number": from_number,
        "message_text": message_text,
    }
