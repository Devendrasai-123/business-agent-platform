"""Google Docs integration via ``google-api-python-client`` + service account.

Credentials are read from the environment (never hardcoded):

    GOOGLE_SHEETS_CREDENTIALS_PATH  service-account JSON (shared with Sheets)
    GOOGLE_DOC_ID                   the document id from its share URL

A single service account is used for both Sheets and Docs, so
``GOOGLE_SHEETS_CREDENTIALS_PATH`` is the primary source and the legacy
``GOOGLE_APPLICATION_CREDENTIALS`` is a fallback. The service account must be
given Edit access to the document. Every function returns a
``{"ok": bool, ...}`` result so a Docs failure never crashes the chain.
"""

from __future__ import annotations

from typing import Any

from . import _env

_DOCS_SCOPES = ["https://www.googleapis.com/auth/documents"]


def _service() -> Any:
    """Return the Docs API discovery service (lazy import, raises)."""
    from google.oauth2.service_account import Credentials
    from googleapiclient.discovery import build

    path = _env.resolve_creds_path("GOOGLE_SHEETS_CREDENTIALS_PATH", "GOOGLE_APPLICATION_CREDENTIALS")
    if not path:
        raise RuntimeError(
            "Google Docs is not configured. Set GOOGLE_SHEETS_CREDENTIALS_PATH "
            "to the service-account JSON path."
        )
    creds = Credentials.from_service_account_file(path, scopes=_DOCS_SCOPES)
    return build("docs", "v1", credentials=creds)


def _doc_id() -> str:
    doc_id = _env.getenv("GOOGLE_DOC_ID")
    if not doc_id:
        raise RuntimeError("Google Docs is not configured. Set GOOGLE_DOC_ID.")
    return doc_id


def append_report_to_doc(report_title: str, report_text: str) -> dict[str, Any]:
    """Insert a new report section at the TOP of the shared Google Doc.

    The title becomes a ``HEADING_1`` paragraph followed by the report text as
    body paragraphs, so the newest report always appears first. Returns
    ``{"ok": True, "document_id": ...}`` on success.
    """
    try:
        service = _service()
        doc_id = _doc_id()

        # Insert the report block at the very start of the document.
        block = f"{report_title}\n{report_text}\n"
        service.documents().batchUpdate(
            documentId=doc_id,
            body={
                "requests": [
                    {"insertText": {"location": {"index": 1}, "text": block}},
                    {
                        "updateParagraphStyle": {
                            "range": {"startIndex": 1, "endIndex": 1 + len(report_title)},
                            "paragraphStyle": {"namedStyleType": "HEADING_1"},
                            "fields": "namedStyleType",
                        }
                    },
                ]
            },
        ).execute()
        return {"ok": True, "document_id": doc_id, "title": report_title}
    except Exception as exc:
        return _failure("append", exc)


def _failure(operation: str, exc: Exception) -> dict[str, Any]:
    print(f"[integrations.google_docs] {operation} failed: {type(exc).__name__}: {exc}")
    return {"ok": False, "operation": operation, "error": str(exc)}
