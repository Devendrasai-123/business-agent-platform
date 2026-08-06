'use client';

import { Check, Loader2, X } from 'lucide-react';
import { AGENT_ORDER, AGENT_STEPS } from '../lib/agents';

// Full literal class maps so Tailwind's purger keeps them.
const DOT = {
    sky: 'bg-sky-400',
    violet: 'bg-violet-400',
    amber: 'bg-amber-400',
    emerald: 'bg-emerald-400',
    rose: 'bg-rose-400',
    blue: 'bg-blue-400',
};

//  status          currentAgent    -> per-step state
//  completed                        all done
//  failed                           steps before currentAgent done, current failed, rest muted
//  pending_approval                 steps before currentAgent done, current awaiting, rest muted
//  running                          steps before currentAgent done, current active, rest muted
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
    // running
    if (activeIdx === -1) return 'upcoming';
    if (index < activeIdx) return 'done';
    if (index === activeIdx) return 'active';
    return 'upcoming';
}

export default function AgentSteps({ status, currentAgent }) {
    return (
        <ol className="space-y-1">
            {AGENT_STEPS.map((step, index) => {
                const state = stepState(status, currentAgent, index);
                const isLast = index === AGENT_STEPS.length - 1;
                const color = step.color;
                return (
                    <li key={step.id} className="relative flex items-start gap-3 pb-1">
                        {!isLast && (
                            <span
                                className={`absolute left-[13px] top-8 bottom-0 w-px ${
                                    state === 'done' ? 'bg-emerald-500/40' : 'bg-zinc-800'
                                }`}
                            />
                        )}
                        {/* Leading indicator */}
                        <span className="relative mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center">
                            {state === 'done' && (
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 ring-1 ring-emerald-500/40">
                                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                                </span>
                            )}
                            {state === 'failed' && (
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-500/20 ring-1 ring-rose-500/40">
                                    <X className="h-3.5 w-3.5 text-rose-400" />
                                </span>
                            )}
                            {state === 'active' && (
                                <span className="relative flex h-6 w-6 items-center justify-center">
                                    <span className={`absolute h-6 w-6 animate-ping rounded-full ${DOT[color]} opacity-40`} />
                                    <span className={`relative h-3.5 w-3.5 rounded-full ${DOT[color]} shadow-lg`} />
                                </span>
                            )}
                            {state === 'awaiting' && (
                                <span className="flex h-6 w-6 items-center justify-center">
                                    <Loader2 className={`h-4 w-4 animate-spin ${DOT[color]}`} />
                                </span>
                            )}
                            {state === 'upcoming' && (
                                <span className="flex h-6 w-6 items-center justify-center">
                                    <span className="h-3 w-3 rounded-full bg-zinc-800 ring-1 ring-zinc-700" />
                                </span>
                            )}
                        </span>

                        {/* Label + state */}
                        <span className="flex flex-1 items-center justify-between gap-2 border-b border-zinc-900 py-2.5">
                            <span className="flex flex-col">
                                <span
                                    className={`text-sm font-medium ${
                                        state === 'upcoming' ? 'text-zinc-500' : state === 'done' ? 'text-zinc-200' : 'text-zinc-100'
                                    }`}
                                >
                                    {step.label}
                                </span>
                                <span className={`text-xs ${state === 'upcoming' ? 'text-zinc-600' : 'text-zinc-500'}`}>
                                    {step.subtitle}
                                </span>
                            </span>
                            <span className="flex items-center gap-2">
                                {state === 'done' && <span className="text-xs font-medium text-emerald-400">Done</span>}
                                {state === 'active' && (
                                    <span className="flex items-center gap-1 text-xs font-medium text-zinc-200">
                                        <Loader2 className="h-3 w-3 animate-spin" /> Running
                                    </span>
                                )}
                                {state === 'awaiting' && (
                                    <span className="flex items-center gap-1 text-xs font-medium text-amber-300">
                                        <Loader2 className="h-3 w-3 animate-spin" /> Awaiting approval
                                    </span>
                                )}
                                {state === 'failed' && <span className="text-xs font-medium text-rose-400">Failed</span>}
                                {state === 'upcoming' && <span className="text-xs text-zinc-600">Queued</span>}
                            </span>
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}
