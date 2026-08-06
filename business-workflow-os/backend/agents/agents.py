"""CrewAI agent definitions for the Business Workflow OS.

Six agents run in a sequential process:
    Intake -> Planning -> Decision -> Execution -> Validation -> Reporting

All agents share one LLM instance (NVIDIA NIM, Google Gemini, or the offline
mock), so the deterministic mock can see the run context between steps.
"""

from __future__ import annotations

from crewai import Agent

from ..config.litellm_config import get_llm
from ..tools import app_tools
from . import tools

_LLM = get_llm()


def make_agents() -> dict[str, Agent]:
    """Build and return the 6 workflow agents keyed by short name."""
    return {
        "intake": Agent(
            role="Intake Agent",
            goal="Parse every incoming business request into a structured task and "
            "classify it into exactly one supported workflow type.",
            backstory="You are the front door of the workflow platform. Customers, "
            "vendors, and employees send you messy requests; you turn them into "
            "clean, machine-readable tasks with a confident classification.",
            llm=_LLM,
            verbose=True,
        ),
        "planning": Agent(
            role="Planning Agent",
            goal="Break each classified task into an ordered, executable step plan "
            "that other agents can follow without ambiguity.",
            backstory="You are the architect of the platform. You combine the workflow "
            "template for the classified workflow type with lessons from past runs in "
            "long-term memory to produce a concrete step-by-step plan.",
            llm=_LLM,
            tools=[tools.query_long_memory],
            verbose=True,
        ),
        "decision": Agent(
            role="Decision Agent",
            goal="Resolve every judgment branch point in the plan and ALWAYS write a "
            "clear rationale explaining why each decision was made.",
            backstory="You are the platform's judgment engine and its audit trail. "
            "Business rules give you thresholds; you apply them and write down the "
            "'why' behind every call. When a decision needs a human, you raise an "
            "approval request and the workflow pauses until it is resolved.",
            llm=_LLM,
            tools=[tools.create_approval],
            verbose=True,
        ),
        "execution": Agent(
            role="Execution Agent",
            goal="Perform each execution step by ACTUALLY calling the correct "
            "connector tool - never by only describing what you would do.",
            backstory="You are the hands of the platform. Refunds, vendor records, and "
            "expense approvals only count when the connector is really invoked. You "
            "call the tool, capture the result, and report exactly what happened.",
            llm=_LLM,
            tools=[
                tools.process_refund,
                tools.onboard_vendor,
                tools.approve_expense,
                app_tools.append_to_sheet,
                app_tools.create_google_doc,
            ],
            verbose=True,
        ),
        "validation": Agent(
            role="Validation Agent",
            goal="Check every execution result against the workflow's business rules "
            "and completeness criteria before anything is marked done.",
            backstory="You are the quality gate of the platform. Nothing ships without "
            "your sign-off. You verify results carry the required identifiers and "
            "report pass/fail with a list of concrete issues.",
            llm=_LLM,
            verbose=True,
        ),
        "reporting": Agent(
            role="Reporting Agent",
            goal="Compile the full run - plan, decisions with rationale, execution "
            "results, and validation - into a human-readable report and persist "
            "learnings to long-term memory.",
            backstory="You are the storyteller and the memory of the platform. Judges "
            "and operators read your reports, so every decision rationale must be "
            "preserved. You save the report and write a summary of the run back to "
            "long-term memory for future planning runs.",
            llm=_LLM,
            tools=[
                tools.save_run_report,
                app_tools.send_whatsapp_msg,
                app_tools.send_email,
            ],
            verbose=True,
        ),
    }


AGENT_ORDER = ["intake", "planning", "decision", "execution", "validation", "reporting"]
