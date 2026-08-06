// Realistic demo data for features the backend does not expose yet
// (conversations, integrations, token usage, memory). Where real backend data
// exists it is merged in by the components — see buildActivityFeed(),
// tokenEstimate() and memoryLongTerm() which accept live workflow records.

export const TOKEN_LIMIT_DAILY = 100000;
const BASE_TOKENS_PER_RUN = 1850; // approx across 6 agent steps + tool calls

/** Deterministic token estimate derived from real run count + the date. */
export function tokenEstimate(runCount) {
    const now = new Date();
    const dayBase =
        ((now.getUTCFullYear() * 100 + now.getUTCMonth()) * 100 + now.getUTCDate()) * 137 % 12000;
    return Math.round(dayBase + (runCount || 0) * BASE_TOKENS_PER_RUN);
}

/** 7-day series for the usage chart; last point = today's estimate. */
export function tokenSeries(runCount) {
    const today = tokenEstimate(runCount);
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return days.map((day, i) => {
        const multiplier = [0.55, 0.72, 0.48, 0.9, 0.66, 1.08, 1][i];
        return { day, tokens: i === 6 ? today : Math.round(today * multiplier) };
    });
}

export const INTEGRATIONS = [
    {
        id: 'whatsapp',
        name: 'WhatsApp',
        description: 'Customer conversations and refund requests via WhatsApp Business API.',
        status: 'connected',
        lastSynced: '2 min ago',
        meta: '+1 (555) 010-2234',
    },
    {
        id: 'sheets',
        name: 'Google Sheets',
        description: 'Reads order data and writes completed-workflow records to spreadsheets.',
        status: 'connected',
        lastSynced: '18 min ago',
        meta: 'orders-tracker / agent-runs',
    },
    {
        id: 'docs',
        name: 'Google Docs',
        description: 'Generates refund notices and vendor onboarding summaries as documents.',
        status: 'connected',
        lastSynced: '1 hr ago',
        meta: 'auto-generated',
    },
    {
        id: 'gmail',
        name: 'Gmail',
        description: 'Sends customer notifications and receipts for approved actions.',
        status: 'disconnected',
        lastSynced: null,
        meta: 're-auth required',
    },
];

export const CONVERSATIONS = [
    {
        id: 'conv_1',
        channel: 'whatsapp',
        name: 'Maria Gomez',
        contact: '+1 (555) 010-2234',
        lastMessage: 'Hi! I never got the refund for my order #A-8821.',
        updatedAt: '2026-08-06T09:12:00+00:00',
        unread: 1,
        linkedWorkflowId: null,
        handledByAgent: 'intake',
        messages: [
            { id: 'm1', from: 'customer', text: 'Hi! I never got the refund for my order #A-8821.', ts: '2026-08-06T09:11:00+00:00' },
            { id: 'm2', from: 'agent', agentId: 'intake', text: "Thanks Maria, I can help with that. Let me pull up order A-8821 — just confirming it's the $79.99 item returned on July 28.", ts: '2026-08-06T09:12:00+00:00' },
            { id: 'm3', from: 'system', text: 'Linked workflow wf_7a005b6baf24 — refund request opened.', ts: '2026-08-06T09:12:05+00:00' },
        ],
    },
    {
        id: 'conv_2',
        channel: 'whatsapp',
        name: 'David Chen',
        contact: '+1 (555) 010-8890',
        lastMessage: 'Order says delivered but I did not receive it.',
        updatedAt: '2026-08-06T08:47:00+00:00',
        unread: 0,
        linkedWorkflowId: null,
        handledByAgent: null,
        messages: [
            { id: 'm1', from: 'customer', text: 'Order says delivered but I did not receive it.', ts: '2026-08-06T08:46:00+00:00' },
            { id: 'm2', from: 'agent', agentId: 'intake', text: "Sorry about that David. I've opened a trace on the carrier — I'll message you as soon as they respond.", ts: '2026-08-06T08:47:00+00:00' },
        ],
    },
    {
        id: 'conv_3',
        channel: 'gmail',
        name: 'Priya Nair',
        contact: 'priya.nair@acme.com',
        lastMessage: 'Vendor onboarding — we are ready to start.',
        updatedAt: '2026-08-05T16:30:00+00:00',
        unread: 0,
        linkedWorkflowId: null,
        handledByAgent: 'intake',
        messages: [
            { id: 'm1', from: 'customer', text: 'Hi, we would like to start onboarding as a vendor for your marketplace.', ts: '2026-08-05T16:20:00+00:00' },
            { id: 'm2', from: 'agent', agentId: 'intake', text: 'Great — send over your legal entity name and W-9 and I will kick off the onboarding flow.', ts: '2026-08-05T16:24:00+00:00' },
            { id: 'm3', from: 'customer', text: 'Vendor onboarding — we are ready to start.', ts: '2026-08-05T16:30:00+00:00' },
        ],
    },
    {
        id: 'conv_4',
        channel: 'gmail',
        name: 'Luis Torres',
        contact: 'luis.torres@gmail.com',
        lastMessage: 'Expense receipt attached — $620 flight.',
        updatedAt: '2026-08-05T14:05:00+00:00',
        unread: 0,
        linkedWorkflowId: null,
        handledByAgent: null,
        messages: [
            { id: 'm1', from: 'customer', text: 'Expense receipt attached — $620 flight.', ts: '2026-08-05T14:04:00+00:00' },
            { id: 'm2', from: 'agent', agentId: 'intake', text: "Got it. That's above your spending authority, so a human will review it. I'll let you know when it's resolved.", ts: '2026-08-05T14:05:00+00:00' },
        ],
    },
];

export function getConversation(id) {
    return CONVERSATIONS.find((c) => c.id === id) || CONVERSATIONS[0];
}

// Distilled knowledge entries for long-term memory. Real run learnings are
// merged in by Memory.js.
export const MOCK_LONG_TERM_MEMORY = [
    {
        id: 'mem_lt_1',
        summary: 'Refund requests over $500 consistently require human approval regardless of order age.',
        source: 'Refund workflow · 12 runs',
        type: 'refund',
        created_at: '2026-08-04T09:00:00+00:00',
    },
    {
        id: 'mem_lt_2',
        summary: 'Vendors onboarded via WhatsApp thread complete the flow 2x faster when W-9 is attached to the first message.',
        source: 'Vendor onboarding · 7 runs',
        type: 'vendor_onboarding',
        created_at: '2026-08-03T15:00:00+00:00',
    },
    {
        id: 'mem_lt_3',
        summary: 'Expense approvals under $500 with a receipt attached pass validation without manual review.',
        source: 'Expense approval · 9 runs',
        type: 'expense_approval',
        created_at: '2026-08-02T11:00:00+00:00',
    },
    {
        id: 'mem_lt_4',
        summary: 'Duplicate refund requests are detected when the same order_id appears within a 30-day window.',
        source: 'System rule · auto-derived',
        type: 'refund',
        created_at: '2026-08-01T10:00:00+00:00',
    },
];

/** Merge real run learnings (from report payloads) with distilled mock entries. */
export function longTermMemory(records) {
    const real = (records || [])
        .filter((r) => r?.report?.learnings)
        .map((r) => ({
            id: `mem_${r.id}`,
            summary: r.report.learnings,
            source: `Run ${r.id.slice(0, 14)}…`,
            type: r.workflow_type,
            created_at: r.updated_at || r.created_at,
        }));
    return [...real, ...MOCK_LONG_TERM_MEMORY];
}

/**
 * Build the recent activity feed from real workflow step_outputs plus a few
 * platform events. Every entry stays traceable to a workflow_id.
 */
export function buildActivityFeed(records) {
    const events = [];
    (records || []).forEach((r) => {
        (r.step_outputs || []).forEach((step) => {
            events.push({
                id: `${r.id}_${step.agent}_${step.ts}`,
                ts: step.ts,
                workflowId: r.id,
                workflowType: r.workflow_type,
                agentId: step.agent,
                kind: 'agent',
                message: `${AGENT_LABEL[step.agent] || step.agent} produced output`,
                retry: !!step.retry,
            });
        });
        if (r.status === 'pending_approval') {
            events.push({
                id: `${r.id}_approval`,
                ts: r.updated_at,
                workflowId: r.id,
                workflowType: r.workflow_type,
                agentId: 'decision',
                kind: 'approval',
                message: 'Escalated for human approval',
            });
        }
    });
    events.push({
        id: 'evt_sync_1',
        ts: new Date(Date.now() - 1000 * 60 * 4).toISOString(),
        workflowId: null,
        kind: 'integration',
        message: 'Google Sheets sync — 14 rows written to "agent-runs"',
    });
    events.push({
        id: 'evt_sync_2',
        ts: new Date(Date.now() - 1000 * 60 * 22).toISOString(),
        workflowId: null,
        kind: 'integration',
        message: 'WhatsApp — message delivered to Maria Gomez',
    });
    return events.sort((a, b) => (b.ts || '').localeCompare(a.ts || ''));
}

const AGENT_LABEL = { intake: 'Intake', planning: 'Planning', decision: 'Decision', execution: 'Execution', validation: 'Validation', reporting: 'Reporting' };
