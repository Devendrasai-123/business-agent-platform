"""Async workflow runner helpers."""

from ..agents.crew import run_crew


def run_background(workflow_name: str) -> dict:
    return run_crew(workflow_name)
