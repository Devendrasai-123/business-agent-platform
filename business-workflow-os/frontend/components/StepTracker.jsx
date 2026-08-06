'use client';

import { Check, Loader2, X } from 'lucide-react';
import { AGENT_ORDER, AGENT_STEPS } from '../lib/agents';
import AgentIcon from './AgentIcon';

function stepState(status, currentAgent, index) {
    const activeIdx = currentAgent ? AGENT_ORDER.indexOf(currentAgent) : -1;
    if (status === 'completed') return 'done';
    if (status === 'failed') {
        if (activeIdx === -1) return 'upcoming';
        if (index < activeIdx) return 'done';
        if (index === activeIdx) return 'failed';
        return 'upcoming';
    }
    if (status === 'pending_approval') {
        if (activeIdx === -1) return 'upcoming';
        if (index < activeIdx) return 'done';
        if (index === activeIdx) return 'awaiting';
        return 'upcoming';
    }
    if (activeIdx === -1) return 'upcoming';
    if (index < activeIdx) return 'done';
    if (index === activeIdx) return 'active';
    return 'upcoming';
}

// Horizontal step tracker: Intake → Planning → Decision → Execution →
// Validation → Reporting. The connector lines fill blue as agents complete.
export default function StepTracker({ status, currentAgent }) {
    const states = AGENT_STEPS.map((_, i) => stepState(status, currentAgent, i));

    return (
        <div className="flex items-center">
            {AGENT_STEPS.map((step, i) => {
                const state = states[i];
                const isLast = i === AGENT_STEPS.length - 1;
                const segmentFilled = i < AGENT_STEPS.length - 1 && states[i] === 'done';
                return (
                    <div key={step.id} className={`flex items-center ${isLast ? '' : 'flex-1'}`}>
                        {/* Node */}
                        <div className="flex flex-col items-center gap-1.5">
                            <div className="relative">
                                {state === 'done' && (
                                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-white shadow-[0_0_18px_rgba(59,130,246,0.4)]">
                                        <Check className="h-4 w-4" />
                                    </span>
                                )}
                                {state === 'active' && (
                                    <>
                                        <span className="absolute -inset-1 animate-ping rounded-full bg-accent/25" />
                                        <span className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-accent bg-surface text-accent shadow-[0_0_20px_rgba(59,130,246,0.5)]">
                                            <AgentIcon agentId={step.id} className="h-4 w-4" />
                                        </span>
                                    </>
                                )}
                                {state === 'awaiting' && (
                                    <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-warning bg-warning-soft text-warning-dark">
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    </span>
                                )}
                                {state === 'failed' && (
                                    <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-danger bg-danger-soft text-danger-dark">
                                        <X className="h-4 w-4" />
                                    </span>
                                )}
                                {state === 'upcoming' && (
                                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line-strong bg-surface text-faint">
                                        <AgentIcon agentId={step.id} className="h-4 w-4" />
                                    </span>
                                )}
                            </div>
                            <span
                                className={`text-xs font-medium ${
                                    state === 'active' || state === 'awaiting' || state === 'done' ? 'text-ink' : 'text-faint'
                                }`}
                            >
                                {step.label}
                            </span>
                        </div>
                        {/* Connector */}
                        {!isLast && (
                            <div className={`mx-2 mb-5 h-0.5 flex-1 rounded-full transition-colors duration-300 ${segmentFilled ? 'bg-accent' : 'bg-line-strong'}`} />
                        )}
                    </div>
                );
            })}
        </div>
    );
}
