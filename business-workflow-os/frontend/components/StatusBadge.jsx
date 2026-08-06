'use client';

import { STATUS_BADGE, statusLabel } from '../lib/ui';

export default function StatusBadge({ status, className = '' }) {
    return (
        <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE[status] || 'bg-line text-muted'} ${className}`}
        >
            {statusLabel(status)}
        </span>
    );
}
