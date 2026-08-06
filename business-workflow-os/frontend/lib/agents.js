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

/**
 * Resolve a single agent's pipeline state from a run's status + current agent.
 * States: done | active | awaiting | failed | upcoming | idle
 */
function stateForAgent(status, currentAgent, agentId) {
    const idx = AGENT_ORDER.indexOf(agentId);
    const activeIdx = currentAgent ? AGENT_ORDER.indexOf(currentAgent) : -1;
    if (status === 'completed') return 'done';
    if (status === 'failed') {
        if (activeIdx === -1) return 'upcoming';
        if (idx < activeIdx) return 'done';
        if (idx === activeIdx) return 'failed';
        return 'upcoming';
    }
    if (status === 'pending_approval') {
        if (activeIdx === -1) return 'upcoming';
        if (idx < activeIdx) return 'done';
        if (idx === activeIdx) return 'awaiting';
        return 'upcoming';
    }
    if (activeIdx === -1) return 'upcoming';
    if (idx < activeIdx) return 'done';
    if (idx === activeIdx) return 'active';
    return 'upcoming';
}

/** Full pipeline in order, each step annotated with its current state. */
export function agentPipelineStates(status, currentAgent) {
    return AGENT_STEPS.map((step) => ({ ...step, state: stateForAgent(status, currentAgent, step.id) }));
}
