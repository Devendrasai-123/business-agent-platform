'use client';

import { ArrowRight } from 'lucide-react';

// Visual workflow pipeline: a step-by-step node chain
//   [ Node ] ➔ [ Node ] ➔ [ Node ]
// where each node shows an icon + label (+ optional sublabel) and is tinted by
// its state. Used to make automated business tasks readable at a glance.

const NODE_STYLE = {
    idle: {
        tile: 'icon-tile',
        text: 'text-ink',
        sub: 'text-faint',
        ring: '',
        glow: '',
    },
    active: {
        tile: 'icon-tile-accent',
        text: 'text-ink',
        sub: 'text-accent-dark',
        ring: 'ring-1 ring-accent/50',
        glow: 'shadow-glow-sm',
    },
    awaiting: {
        tile: 'icon-tile bg-warning-soft text-warning-dark border-warning/40',
        text: 'text-ink',
        sub: 'text-warning-dark',
        ring: 'ring-1 ring-warning/50',
        glow: '',
    },
    error: {
        tile: 'icon-tile bg-danger-soft text-danger-dark border-danger/40',
        text: 'text-ink',
        sub: 'text-danger-dark',
        ring: 'ring-1 ring-danger/50',
        glow: '',
    },
    done: {
        tile: 'icon-tile bg-success-soft text-success-dark border-success/40',
        text: 'text-ink',
        sub: 'text-success-dark',
        ring: '',
        glow: '',
    },
};

export default function PipelineFlow({ steps = [], className = '' }) {
    if (!steps.length) return null;

    return (
        <div className={`flex flex-wrap items-center gap-2 ${className}`}>
            {steps.map((step, i) => {
                const Icon = step.icon;
                const style = NODE_STYLE[step.state] || NODE_STYLE.idle;
                const isLast = i === steps.length - 1;
                return (
                    <div key={step.id} className="flex items-center gap-2">
                        {/* Node */}
                        <div
                            className={`flex items-center gap-2.5 rounded-xl border border-line bg-surface py-2 pl-2.5 pr-3.5 shadow-card transition ${style.ring} ${step.state === 'active' ? style.glow : ''} ${
                                step.state === 'active' || step.state === 'awaiting' ? 'animate-fade-up' : ''
                            }`}
                        >
                            <span className={style.tile}>
                                {Icon ? <Icon className="h-4 w-4" /> : <span className="text-[10px]">{i + 1}</span>}
                            </span>
                            <span>
                                <span className={`block text-xs font-medium ${style.text}`}>{step.label}</span>
                                {step.sublabel && <span className={`block text-[10px] ${style.sub}`}>{step.sublabel}</span>}
                            </span>
                        </div>
                        {/* Connector */}
                        {!isLast && (
                            <span className="flex items-center text-faint">
                                <ArrowRight className="h-4 w-4" />
                            </span>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
