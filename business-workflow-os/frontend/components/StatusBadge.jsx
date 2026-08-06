'use client';

import { STATUS_BADGE, STATUS_DOT, STATUS_PULSE, statusLabel } from '../lib/ui';

// Status pill with a colored, pulsing status dot for in-flight states.

export default function StatusBadge({ status, label, icon: Icon, className = '' }) {
    const pulse = STATUS_PULSE.has(status);
    const dot = STATUS_DOT[status];
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE[status] || 'bg-line text-muted'} ${className}`}
        >
            {dot && (
                <span className="relative flex h-1.5 w-1.5">
                    {pulse && <span className={`absolute inline-flex h-full w-full animate-ping-slow rounded-full ${dot}/40`} />}
                    <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${dot}`} />
                </span>
            )}
            {Icon && <Icon className="h-3 w-3" />}
            {label || statusLabel(status)}
        </span>
    );
}
