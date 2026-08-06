"""Optional external integrations exposed as CrewAI tools.

These tools let workflow agents reach real-world systems:

- ``send_whatsapp_msg``  - WhatsApp notifications via the Twilio SDK
- ``send_email``         - email notifications via the standard-library SMTP client
- ``append_to_sheet``    - Google Sheets row appends via ``gspread``
- ``create_google_doc``  - Google Docs creation via the Google Client API

Design notes:

- Every third-party SDK is imported **lazily inside its tool** so the rest of
  the backend (agents, API, offline mock demo) keeps working even when these
  optional packages are not installed or not yet configured.
- Each tool reads its configuration from environment variables and returns a
  short status string instead of raising, so a CrewAI agent always receives a
  graceful, explainable result when a provider is missing or the call fails.
"""

from __future__ import annotations

import os
import re
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Any

from crewai.tools import tool

_GOOGLE_DOCS_SCOPES = ["https://www.googleapis.com/auth/documents"]


def _as_whatsapp(number: str) -> str:
    """Ensure a phone number carries the ``whatsapp:`` prefix Twilio expects."""
    number = number.strip()
    return number if number.startswith("whatsapp:") else f"whatsapp:{number}"


def _looks_like_html(body: str) -> bool:
    """Heuristic: does the body contain HTML markup so it needs an HTML email?"""
    return bool(re.search(r"</?[a-zA-Z][^>]*>", body))


def _build_email_message(sender: str, recipient: str, subject: str, body: str) -> MIMEMultipart:
    """Build a MIME message, sending plaintext when possible and a plain-text
    fallback alongside HTML when the body contains markup."""
    msg = MIMEMultipart("alternative")
    msg["From"] = sender
    msg["To"] = recipient
    msg["Subject"] = subject
    if _looks_like_html(body):
        plain_text = re.sub(r"<[^>]+>", " ", body)
        msg.attach(MIMEText(plain_text, "plain", "utf-8"))
        msg.attach(MIMEText(body, "html", "utf-8"))
    else:
        msg.attach(MIMEText(body, "plain", "utf-8"))
    return msg


@tool
def send_whatsapp_msg(to_phone: str, message_text: str) -> str:
    """Send a WhatsApp message to a customer or operator.

    Use this tool to push a WhatsApp notification with a short update or link,
    for example when a workflow completes, pauses for human approval, or needs
    manual attention. Provide the recipient phone number and the message body.
    The recipient number is automatically formatted with the ``whatsapp:``
    prefix. Requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and
    TWILIO_WHATSAPP_NUMBER environment variables.
    """
    account_sid = os.getenv("TWILIO_ACCOUNT_SID")
    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    twilio_number = os.getenv("TWILIO_WHATSAPP_NUMBER")
    if not account_sid or not auth_token or not twilio_number:
        return (
            "Error: Twilio is not configured. Set TWILIO_ACCOUNT_SID, "
            "TWILIO_AUTH_TOKEN and TWILIO_WHATSAPP_NUMBER in the environment."
        )
    try:
        from twilio.rest import Client
    except ImportError:
        return "Error: the 'twilio' package is not installed (pip install twilio)."
    try:
        client = Client(account_sid, auth_token)
        message = client.messages.create(
            from_=_as_whatsapp(twilio_number),
            to=_as_whatsapp(to_phone),
            body=message_text,
        )
        return f"WhatsApp message sent to {to_phone}: sid={message.sid}."
    except Exception as exc:
        return f"Error sending WhatsApp message to {to_phone}: {exc}"


@tool
def send_email(to_email: str, subject: str, body: str) -> str:
    """Send an email notification to a stakeholder.

    Use this tool to notify customers, vendors, or operators by email when a
    workflow produces a final report, needs an approval decision, or must share
    a result. Provide the recipient address, a short subject, and the message
    body (plaintext or HTML). Requires SMTP_SERVER, SMTP_PORT, SENDER_EMAIL and
    SENDER_PASSWORD environment variables.
    """
    server = os.getenv("SMTP_SERVER")
    port_raw = os.getenv("SMTP_PORT", "587")
    sender_email = os.getenv("SENDER_EMAIL")
    sender_password = os.getenv("SENDER_PASSWORD")
    if not server or not sender_email or not sender_password:
        return (
            "Error: SMTP is not configured. Set SMTP_SERVER, SMTP_PORT, "
            "SENDER_EMAIL and SENDER_PASSWORD in the environment."
        )
    try:
        message = _build_email_message(sender_email, to_email, subject, body)
        with smtplib.SMTP(server, int(port_raw), timeout=30) as smtp:
            smtp.starttls()
            smtp.login(sender_email, sender_password)
            smtp.send_message(message)
        return f"Email sent to {to_email} with subject {subject!r}."
    except Exception as exc:
        return f"Error sending email to {to_email}: {exc}"


@tool
def append_to_sheet(sheet_name: str, row_data: list[Any]) -> str:
    """Append one row of data to the first sheet of a Google Sheet.

    Use this tool to record workflow results (report rows, refund summaries,
    audit entries) into a Google Sheet for tracking. Provide the spreadsheet
    name and the row cells as a list. Requires GOOGLE_APPLICATION_CREDENTIALS
    pointing to a service-account JSON file with access to the spreadsheet.
    """
    credentials_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")
    if not credentials_path:
        return (
            "Error: Google is not configured. Set GOOGLE_APPLICATION_CREDENTIALS "
            "to the service-account JSON file path."
        )
    try:
        import gspread
    except ImportError:
        return "Error: the 'gspread' package is not installed (pip install gspread)."
    try:
        client = gspread.service_account(filename=credentials_path)
        worksheet = client.open(sheet_name).sheet1
        worksheet.append_row(row_data, value_input_option="USER_ENTERED")
        return f"Appended a {len(row_data)}-cell row to sheet {sheet_name!r}."
    except Exception as exc:
        return f"Error appending to sheet {sheet_name!r}: {exc}"


@tool
def create_google_doc(title: str, content: str) -> str:
    """Create a new Google Doc and write content into it.

    Use this tool to generate a shareable document (final report, invoice,
    contract summary) from workflow output. Provide a title and the full body
    text. Requires GOOGLE_APPLICATION_CREDENTIALS pointing to a service-account
    JSON file that has the Google Docs API enabled for the project.
    """
    credentials_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")
    if not credentials_path:
        return (
            "Error: Google is not configured. Set GOOGLE_APPLICATION_CREDENTIALS "
            "to the service-account JSON file path."
        )
    try:
        from google.oauth2.service_account import Credentials
        from googleapiclient.discovery import build
    except ImportError:
        return (
            "Error: the Google client packages are not installed "
            "(pip install google-api-python-client google-auth)."
        )
    try:
        creds = Credentials.from_service_account_file(
            credentials_path, scopes=_GOOGLE_DOCS_SCOPES
        )
        docs_service = build("docs", "v1", credentials=creds)
        document = docs_service.documents().create(body={"title": title}).execute()
        document_id = document["documentId"]
        requests = [{"insertText": {"location": {"index": 1}, "text": content}}]
        docs_service.documents().batchUpdate(
            documentId=document_id, body={"requests": requests}
        ).execute()
        return f"Google Doc created: id={document_id} title={title!r}."
    except Exception as exc:
        return f"Error creating Google Doc {title!r}: {exc}"
