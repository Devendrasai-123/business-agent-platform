// Canonical workflow type definitions for the frontend. Mirrors the backend
// workflow registry (backend/data/workflow_registry.json). GET /workflows is
// used to confirm which types have real history, but the form always has the
// full supported set available.

export const WORKFLOW_DEFS = [
    {
        type: 'refund',
        label: 'Customer Refund Request',
        description: 'Process a refund against an order, checking eligibility and auto-approve limits before issuing money.',
        autoApproveLimit: 100,
        fields: [
            { key: 'order_id', label: 'Order ID', placeholder: 'e.g. 12345', type: 'text', required: true },
            { key: 'customer', label: 'Customer name', placeholder: 'e.g. Jane Doe', type: 'text', required: true },
            { key: 'reason', label: 'Reason', placeholder: 'e.g. item not received', type: 'text', required: true },
            { key: 'amount', label: 'Amount (USD)', placeholder: 'e.g. 25.00', type: 'number', required: true },
        ],
    },
    {
        type: 'vendor_onboarding',
        label: 'Vendor Onboarding',
        description: 'Create a new vendor record in the CRM with the supplied details.',
        autoApproveLimit: null,
        fields: [
            { key: 'vendor_name', label: 'Vendor name', placeholder: 'e.g. Acme Supplies Inc', type: 'text', required: true },
            { key: 'details', label: 'Vendor details', placeholder: 'e.g. Tier 1 supplier, net-30 terms', type: 'text', required: false },
        ],
    },
    {
        type: 'expense_approval',
        label: 'Expense Approval',
        description: 'Approve an employee expense, checking it against the auto-approve spending authority.',
        autoApproveLimit: 500,
        fields: [
            { key: 'expense_id', label: 'Expense ID', placeholder: 'e.g. EXP-0001', type: 'text', required: true },
            { key: 'employee', label: 'Employee', placeholder: 'e.g. Sam Lee', type: 'text', required: true },
            { key: 'amount', label: 'Amount (USD)', placeholder: 'e.g. 150.00', type: 'number', required: true },
        ],
    },
];

export function getWorkflowDef(type) {
    return WORKFLOW_DEFS.find((def) => def.type === type) || null;
}

/** Order WORKFLOW_DEFS by the workflow_types present in GET /workflows history. */
export function workflowDefsFromHistory(workflowTypes) {
    const seen = new Set((workflowTypes || []).filter(Boolean));
    if (seen.size === 0) return WORKFLOW_DEFS;
    const ordered = WORKFLOW_DEFS.filter((def) => seen.has(def.type));
    return ordered.length > 0 ? ordered : WORKFLOW_DEFS;
}
