"""External integrations package (Google Sheets/Docs, Gmail, Twilio WhatsApp).

Every module here wraps a real external system with graceful error handling:
a third-party SDK is imported lazily, credentials are read from the environment
(via :mod:`backend.integrations._env`), and every public function returns a
clear ``{"ok": bool, ...}`` result instead of raising, so a failed external
call never crashes a workflow run.
"""
