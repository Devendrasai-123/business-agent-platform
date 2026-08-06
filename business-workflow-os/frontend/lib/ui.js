// Shared UI helpers: status badge styling, workflow labels, misc constants.

import { getWorkflowDef } from './workflows';

// workflow.status / approval.status -> badge classes (soft tint, dark text).
export const STATUS_BADGE = {
    running: 'bg-accent-soft text-accent-dark',
    pending_approval: 'bg-warning-soft text-warning-dark',
    completed: 'bg-success-soft text-success-dark',
    failed: 'bg-danger-soft text-danger-dark',
    pending: 'bg-warning-soft text-warning-dark',
    approved: 'bg-success-soft text-success-dark',
    rejected: 'bg-danger-soft text-danger-dark',
};

// workflow.status / approval.status -> glowing status dot color.
export const STATUS_DOT = {
    running: 'bg-accent',
    pending_approval: 'bg-warning',
    completed: 'bg-success',
    failed: 'bg-danger',
    pending: 'bg-warning',
    approved: 'bg-success',
    rejected: 'bg-danger',
};

// Statuses that should keep their dot pulsing (things still in motion).
export const STATUS_PULSE = new Set(['running', 'pending_approval', 'pending']);

export function statusLabel(status) {
    switch (status) {
        case 'pending_approval':
            return 'Awaiting approval';
        case 'completed':
            return 'Completed';
        case 'failed':
            return 'Failed';
        case 'running':
            return 'Running';
        case 'pending':
            return 'Pending';
        case 'approved':
            return 'Approved';
        case 'rejected':
            return 'Rejected';
        default:
            return status || 'Unknown';
    }
}

export function workflowLabel(type) {
    return getWorkflowDef(type)?.label || type || 'Workflow';
}
