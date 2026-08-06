'use client';

import { getAgentStep } from '../lib/agents';
import AgentIcon from './AgentIcon';

// Live agent status badge. Derives a glowing, pulsing indicator from a run's
// status + current agent. States: idle (muted), active (blue pulse),
// awaiting (amber pulse), error (red), done (green). Used for run-level
// "which agent is doing what right now" indicators.

const STATE_STYLE = {
    idle: {
        dot: 'bg-faint',
        ring: 'bg-faint/20',
        glow: '',
        label: 'text-faint',
        chip: 'border-line bg-surface',
    },
    active: {
        dot: 'bg-accent',
        ring: 'bg-accent/30',
        glow: 'shadow-[0_0_10px_rgba(59,130,246,0.6)]',
        label: 'text-accent-dark',
        chip: 'border-accent/40 bg-accent-soft',
    },
    awaiting: {
        dot: 'bg-warning',
        ring: 'bg-warning/30',
        glow: 'shadow-[0_0_10px_rgba(245,158,11,0.6)]',
        label: 'text-warning-dark',
        chip: 'border-warning/40 bg-warning-soft',
    },
    error: {
        dot: 'bg-danger',
        ring: 'bg-danger/30',
        glow: 'shadow-[0_0_10px_rgba(239,68,68,0.6)]',
        label: 'text-danger-dark',
        chip: 'border-danger/40 bg-danger-soft',
    },
    done: {
        dot: 'bg-success',
        ring: 'bg-success/30',
        glow: '',
        label: 'text-success-dark',
        chip: 'border-line bg-surface',
    },
};

const PULSE_STATES = new Set(['active', 'awaiting']);

export default function AgentBadge({ agentId, status, currentAgent, label, className = '' }) {
    const step = getAgentStep(agentId);
    const state = status ? deriveState(status, currentAgent, agentId) : 'idle';
    const style = STATE_STYLE[state] || STATE_STYLE.idle;
    const text = label || step?.label || agentId;

    return (
        <span className={`inline-flex items-center gap-2 rounded-lg border px-2 py-1 text-xs font-medium ${style.chip} ${className}`}>
            <span className="relative flex h-2 w-2 shrink-0">
                {PULSE_STATES.has(state) && <span className={`absolute inline-flex h-full w-full animate-ping-slow rounded-full ${style.ring}`} />}
                <span className={`relative inline-flex h-2 w-2 rounded-full ${style.dot} ${style.glow}`} />
            </span>
            {agentId && <AgentIcon agentId={agentId} className="h-3.5 w-3.5" />}
            <span className={style.label}>{text}</span>
        </span>
    );
}

function deriveState(status, currentAgent, agentId) {
    const activeIdx = currentAgent ? currentAgent : null;
    const isCurrent = activeIdx === agentId;
    if (status === 'completed') return 'done';
    if (status === 'failed') return isCurrent ? 'error' : 'idle';
    if (status === 'pending_approval') return isCurrent ? 'awaiting' : 'idle';
    if (status === 'running') return isCurrent ? 'active' : 'idle';
    return 'idle';
}
