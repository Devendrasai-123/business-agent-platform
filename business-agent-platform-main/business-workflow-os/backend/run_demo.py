"""Phase 1/2 demo: run the full six-agent chain on a hardcoded refund request.

This confirms the chain works with no real APIs and no NIM key - the
deterministic engine executes every agent step and prints each agent's output.

Usage (from the repo root):

    python backend/run_demo.py

It also writes the final report JSON to ``backend/data/demo_report.json`` and
appends learnings to Long Memory (``backend/data/long_memory.json``).
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend import persistence as db
from backend.agents.agents import AGENT_NAMES, get_agent_definition
from backend.workflow_engine.engine import run_deterministic

DUMMY_REQUEST = {
    "workflow_type": None,
    "raw_text": (
        "Customer Jane Doe wants a refund for order #ORD-1042. She paid $129.99 and "
        "the item arrived damaged."
    ),
    "payload": {
        "customer_id": "CUST-12345",
        "order_id": "ORD-1042",
        "amount": 129.99,
        "reason": "item arrived damaged",
    },
    "mode": "deterministic",
}


def main() -> None:
    workflow_id = db.create_workflow("refund", DUMMY_REQUEST)

    report = run_deterministic(workflow_id, DUMMY_REQUEST)
    structured = report.get("report") or {}
    agent_outputs = structured.get("agent_outputs", {})

    print("=" * 72)
    print("SIX-AGENT CHAIN OUTPUT (hardcoded refund request)")
    print("=" * 72)
    for name in AGENT_NAMES:
        definition = get_agent_definition(name)
        print(f"\n--- {name}: {definition['role']} ---")
        print(json.dumps(agent_outputs.get(name, {}), indent=2, ensure_ascii=False))

    print("\n" + "=" * 72)
    print("FINAL REPORT (Reporting Agent - plain-English summary)")
    print("=" * 72)
    print(report.get("summary"))

    out_dir = Path(__file__).resolve().parent / "data"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_file = out_dir / "demo_report.json"
    out_file.write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print(f"\nFull report JSON written to: {out_file}")
    print(
        "Learnings appended to Long Memory at: "
        f"{out_dir / 'long_memory.json'}"
    )


if __name__ == "__main__":
    main()
