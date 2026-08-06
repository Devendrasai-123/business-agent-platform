"""Business Workflow OS backend.

Package-level setup: force UTF-8 console output (CrewAI prints emoji that crash
on the Windows cp1252 console) and disable CrewAI telemetry/tracing noise.
"""

import os
import sys

os.environ.setdefault("CREWAI_TELEMETRY_OPTOUT", "true")
os.environ.setdefault("CREWAI_TRACING_ENABLED", "false")
os.environ.setdefault("OTEL_SDK_DISABLED", "true")

for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8", errors="replace")
    except (AttributeError, ValueError):
        pass
