"""Gmail integration via the standard-library ``smtplib`` + ``email.mime``.

Credentials are read from the environment (never hardcoded):

    GMAIL_ADDRESS        the sending Gmail address
    GMAIL_APP_PASSWORD   a 16-character Google App Password (not the login pw)

Uses Gmail's SMTP (``smtplib.SMTP`` on 587 with STARTTLS). ``SMTPException``
is caught explicitly and converted into a clear failure result so a failed
send never crashes the workflow chain.
"""

from __future__ import annotations

import smtplib
from email.mime.text import MIMEText
from typing import Any

from . import _env

_SMTP_HOST = "smtp.gmail.com"
_SMTP_PORT = 587


def _sender() -> tuple[str, str]:
    address = _env.getenv("GMAIL_ADDRESS")
    password = _env.getenv("GMAIL_APP_PASSWORD")
    if not address or not password:
        raise RuntimeError(
            "Email is not configured. Set GMAIL_ADDRESS and GMAIL_APP_PASSWORD."
        )
    return address, password


def _send(to_email: str, subject: str, body_text: str) -> dict[str, Any]:
    """Send a plain-text email and return a result dict (never raises)."""
    try:
        sender, password = _sender()
    except RuntimeError as exc:
        return {"ok": False, "error": str(exc)}

    msg = MIMEText(body_text, "plain", "utf-8")
    msg["From"] = sender
    msg["To"] = to_email
    msg["Subject"] = subject

    try:
        with smtplib.SMTP(_SMTP_HOST, _SMTP_PORT, timeout=30) as smtp:
            smtp.starttls()
            smtp.login(sender, password)
            smtp.send_message(msg)
        return {
            "ok": True,
            "to": to_email,
            "subject": subject,
            "provider": "gmail-smtp",
        }
    except smtplib.SMTPException as exc:
        return _failure("send", exc, to_email=to_email)
    except Exception as exc:
        return _failure("send", exc, to_email=to_email)


def send_confirmation_email(to_email: str, subject: str, body_text: str) -> dict[str, Any]:
    """Send a plain-text confirmation email."""
    return _send(to_email, subject, body_text)


def send_workflow_report_email(to_email: str, workflow_type: str, summary: str, status: str) -> dict[str, Any]:
    """Send a formatted report email for a completed/failed workflow run."""
    subject = f"Workflow {workflow_type} - {status}"
    body = (
        f"Business Workflow OS\n"
        f"====================\n\n"
        f"Workflow: {workflow_type}\n"
        f"Status:   {status}\n\n"
        f"Summary:\n{summary or '(no summary available)'}\n\n"
        f"-- sent automatically by the Business Workflow OS platform"
    )
    return _send(to_email, subject, body)


def _failure(operation: str, exc: Exception, to_email: str | None = None) -> dict[str, Any]:
    target = f" to {to_email}" if to_email else ""
    print(f"[integrations.email] {operation}{target} failed: {type(exc).__name__}: {exc}")
    return {"ok": False, "operation": operation, "error": str(exc)}
