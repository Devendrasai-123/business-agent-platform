"""Google Sheets integration via ``gspread`` + service-account credentials.

Credentials are read from the environment (never hardcoded):

    GOOGLE_SHEETS_CREDENTIALS_PATH  path to the service-account JSON file
    GOOGLE_SHEET_ID                 the spreadsheet id from its share URL

The service account must be given Editor access to the spreadsheet. Every
function returns a ``{"ok": bool, ...}`` result so a Sheets failure never
crashes the workflow chain.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from . import _env

# Matches the app_tools convention (scoped read/write on Sheets API).
_SHEETS_SCOPES = ["https://www.googleapis.com/auth/spreadsheets"]


def _credentials() -> Any:
    """Return gspread's service-account-backed client (lazy import, raises)."""
    from google.oauth2.service_account import Credentials
    import gspread

    path = _env.resolve_creds_path("GOOGLE_SHEETS_CREDENTIALS_PATH")
    if not path:
        raise RuntimeError(
            "Google Sheets is not configured. Set GOOGLE_SHEETS_CREDENTIALS_PATH "
            "to the service-account JSON path."
        )
    creds = Credentials.from_service_account_file(path, scopes=_SHEETS_SCOPES)
    return gspread.authorize(creds)


def _sheet() -> Any:
    """Open the configured spreadsheet and return its first worksheet."""
    client = _credentials()
    sheet_id = _env.getenv("GOOGLE_SHEET_ID")
    if not sheet_id:
        raise RuntimeError("Google Sheets is not configured. Set GOOGLE_SHEET_ID.")
    return client.open_by_key(sheet_id).sheet1


def log_workflow_to_sheet(workflow_id: str, workflow_type: str, status: str, details: Any = None) -> dict[str, Any]:
    """Append one row to the Google Sheet: timestamp, id, type, status, details.

    Returns ``{"ok": True, "row": N}`` on success and
    ``{"ok": False, "error": "..."}`` on any failure.
    """
    timestamp = datetime.now(timezone.utc).isoformat()
    details_text = _serialize_details(details)
    row = [timestamp, workflow_id, workflow_type, status, details_text]
    try:
        worksheet = _sheet()
        appended = worksheet.append_row(row, value_input_option="USER_ENTERED")
        return {"ok": True, "row": len(appended) if isinstance(appended, list) else None}
    except Exception as exc:
        return _failure("append", exc)


def get_sheet_data() -> dict[str, Any]:
    """Read every row as a list of dicts (first row is treated as the header).

    Returns ``{"ok": True, "rows": [{...}, ...], "headers": [...]}``.
    """
    try:
        worksheet = _sheet()
        records = worksheet.get_all_records()
        headers = worksheet.row_values(1) or []
        return {"ok": True, "rows": records, "headers": headers}
    except Exception as exc:
        return _failure("read", exc)


def _serialize_details(details: Any) -> str:
    if details is None:
        return ""
    if isinstance(details, str):
        return details
    try:
        import json

        return json.dumps(details, ensure_ascii=False, default=str)
    except Exception:
        return str(details)


def _failure(operation: str, exc: Exception) -> dict[str, Any]:
    print(f"[integrations.google_sheets] {operation} failed: {type(exc).__name__}: {exc}")
    return {"ok": False, "operation": operation, "error": str(exc)}
