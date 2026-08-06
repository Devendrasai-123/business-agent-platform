// The six agents in pipeline order. Each has a distinct lucide icon name (see
// components/AgentIcon.jsx) and a short description. In the light theme the
// "color" channel is replaced by the blue accent when an agent is active.

export const AGENT_STEPS = [
    { id: 'intake', label: 'Intake', subtitle: 'Classify & extract', icon: 'Inbox' },
    { id: 'planning', label: 'Planning', subtitle: 'Design the plan', icon: 'Route' },
    { id: 'decision', label: 'Decision', subtitle: 'Rules & rationale', icon: 'Split' },
    { id: 'execution', label: 'Execution', subtitle: 'Run connectors', icon: 'Zap' },
    { id: 'validation', label: 'Validation', subtitle: 'Verify results', icon: 'ShieldCheck' },
    { id: 'reporting', label: 'Reporting', subtitle: 'Audit & summary', icon: 'FileText' },
];

export const AGENT_ORDER = AGENT_STEPS.map((step) => step.id);

export function getAgentStep(id) {
    return AGENT_STEPS.find((step) => step.id === id) || null;
}
