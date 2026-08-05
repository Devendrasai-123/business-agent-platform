// Mock data layer: simulates the backend contract in-memory so the frontend can be
// built and demoed before the real API is ready. Swap out lib/api.js when the real
// backend ships — this file is never used in production mode.

export const AGENT_CHAIN = [
    {
        key: 'intake_agent',
        display: 'Intake Agent',
        role: 'Collects request context and routes the workflow',
    },
    {
        key: 'policy_agent',
        display: 'Policy Agent',
        role: 'Checks business rules and approval requirements',
    },
    {
        key: 'crm_agent',
        display: 'CRM Agent',
        role: 'Reads and updates customer records',
    },
    {
        key: 'refund_agent',
        display: 'Refund Agent',
        role: 'Handles refund-related actions',
    },
    {
        key: 'comms_agent',
        display: 'Comms Agent',
        role: 'Prepares customer-facing updates',
    },
    {
        key: 'qa_agent',
        display: 'QA Agent',
        role: 'Validates the final outcome and report',
    },
];

const AGENT_MAP = Object.fromEntries(AGENT_CHAIN.map((a) => [a.key, a]));

export const WORKFLOW_TYPES = [
    {
        key: 'refund',
        name: 'Customer Refund Request',
        description:
            'Process a customer refund end to end — intake, policy check, order lookup, payout, notification, and validation.',
        fields: [
            { key: 'customer_email', label: 'Customer email', type: 'email', required: true },
            { key: 'order_id', label: 'Order ID', type: 'text', required: true },
            { key: 'amount', label: 'Refund amount (USD)', type: 'number', required: true },
            {
                key: 'reason',
                label: 'Reason',
                type: 'select',
                required: true,
                options: ['Damaged item', 'Wrong item', 'Changed my mind', 'Service issue', 'Other'],
            },
            {
                key: 'refund_method',
                label: 'Refund method',
                type: 'select',
                required: true,
                options: ['Original payment', 'Store credit'],
            },
        ],
    },
    {
        key: 'onboarding',
        name: 'Customer Onboarding',
        description:
            'Create and activate a new customer account across systems with no human in the loop.',
        fields: [
            { key: 'company_name', label: 'Company name', type: 'text', required: true },
            { key: 'contact_email', label: 'Contact email', type: 'email', required: true },
            {
                key: 'plan',
                label: 'Plan',
                type: 'select',
                required: true,
                options: ['Starter', 'Growth', 'Enterprise'],
            },
        ],
    },
];

const WORKFLOW_TYPE_MAP = Object.fromEntries(WORKFLOW_TYPES.map((w) => [w.key, w]));

// Per-workflow step plans. Each step runs for durationMs before the next begins.
// Details/decisions are generated when a step completes (see STEP_OUTCOMES).
const PLANS = {
    refund: [
        { agent: 'intake_agent', task: 'normalize_request', duration_ms: 2200 },
        { agent: 'policy_agent', task: 'check_rules', duration_ms: 2200 },
        { agent: 'crm_agent', task: 'fetch_customer', duration_ms: 2200 },
        { agent: 'refund_agent', task: 'execute_refund', duration_ms: 2600 },
        { agent: 'comms_agent', task: 'draft_response', duration_ms: 2000 },
        { agent: 'qa_agent', task: 'verify_results', duration_ms: 2200 },
    ],
    onboarding: [
        { agent: 'intake_agent', task: 'normalize_request', duration_ms: 2200 },
        { agent: 'policy_agent', task: 'check_rules', duration_ms: 2200 },
        { agent: 'crm_agent', task: 'update_customer_state', duration_ms: 2400 },
        { agent: 'refund_agent', task: 'provision_workspace', duration_ms: 2600 },
        { agent: 'comms_agent', task: 'log_message', duration_ms: 2000 },
        { agent: 'qa_agent', task: 'verify_results', duration_ms: 2200 },
    ],
};

const AUTO_REFUND_LIMIT = 300;
const POLICY_REFUND = 'Policy R-14 caps automatic refunds at $300. Amounts above the cap require a human approver.';

function stepState(status) {
    return { started_at: null, completed_at: null };
}

function buildWorkflow(id, name, payload) {
    const plan = PLANS[name] || PLANS.refund;
    const type = WORKFLOW_TYPE_MAP[name] || WORKFLOW_TYPE_MAP.refund;
    const steps = plan.map((p) => ({
        agent: p.agent,
        task: p.task,
        status: 'pending',
        detail: null,
        started_at: null,
        completed_at: null,
    }));
    return {
        id,
        name,
        label: type.name,
        payload,
        amount: Number(payload.amount) || 0,
        created_at: isoNow(),
        completed_at: null,
        status: 'queued',
        current_agent: null,
        advancing_since: null,
        steps,
        approvals: [],
        decisions: [],
        execution_results: [],
        validation: null,
        report: null,
    };
}

const isoNow = () => new Date().toISOString();
const money = (n) => `$${Number(n || 0).toFixed(2)}`;

// Step-outcome generators, keyed by workflow name and agent. This is where the
// agent reasoning (decisions + rationale) the judges care about lives.
const STEP_OUTCOMES = {
    refund: {
        intake_agent(wf) {
            const { customer_email, order_id, reason } = wf.payload;
            return {
                detail: `Collected the incoming request, extracted key fields, and classified the intent as a refund for order ${order_id}.`,
                decision: {
                    agent: 'intake_agent',
                    decision: 'Routed request to the refund workflow',
                    rationale: `The request contains a clear refund intent for order ${order_id} from ${customer_email} (reason: ${reason || 'not provided'}). No ambiguity detected, so it was routed to the refund workflow without redirection.`,
                    severity: 'automatic',
                },
                execution: [
                    {
                        action: 'Classified request',
                        target: `order ${order_id}`,
                        result: 'Refund workflow matched',
                    },
                ],
            };
        },
        policy_agent(wf) {
            const amount = wf.amount;
            if (amount > AUTO_REFUND_LIMIT) {
                return {
                    detail: `Checked policy R-14 against the requested $${amount}. The amount exceeds the $300 automatic threshold, so the policy agent escalated for human approval.`,
                    decision: {
                        agent: 'policy_agent',
                        decision: `Escalated for human approval ($${amount} > $${AUTO_REFUND_LIMIT} threshold)`,
                        rationale: `${POLICY_REFUND} ${money(amount)} exceeds the cap, so policy_agent raised an approval request in the Command Center instead of proceeding automatically.`,
                        severity: 'policy_escalation',
                    },
                    approval: {
                        agent: 'policy_agent',
                        task: 'request_approval_if_needed',
                        reason: `Refund of ${money(amount)} exceeds the ${money(AUTO_REFUND_LIMIT)} automatic threshold (Policy R-14).`,
                        request_summary: `Refund ${money(amount)} for order ${wf.payload.order_id} from ${wf.payload.customer_email}.`,
                    },
                };
            }
            return {
                detail: `Checked policy R-14 against the requested $${amount}. The amount is within the $300 automatic threshold, so no human approval is required.`,
                decision: {
                    agent: 'policy_agent',
                    decision: 'Auto-approved within policy threshold',
                    rationale: `${POLICY_REFUND} ${money(amount)} is within the cap, so policy_agent approved the refund without human sign-off.`,
                    severity: 'automatic',
                },
            };
        },
        crm_agent(wf) {
            const { customer_email, order_id } = wf.payload;
            return {
                detail: `Fetched the customer record for ${customer_email}, verified order ${order_id}, and confirmed eligibility for a refund.`,
                decision: {
                    agent: 'crm_agent',
                    decision: 'Order eligible for refund',
                    rationale: `Order ${order_id} belongs to ${customer_email} and falls within the 90-day refund window. No prior refund was issued for this order.`,
                    severity: 'automatic',
                },
                execution: [
                    {
                        action: 'Fetched customer record',
                        target: customer_email,
                        result: 'Customer found, account active',
                    },
                    {
                        action: 'Verified order eligibility',
                        target: order_id,
                        result: 'Order exists and is eligible',
                    },
                ],
            };
        },
        refund_agent(wf) {
            const { refund_method } = wf.payload;
            const amount = wf.amount;
            return {
                detail: `Calculated the refundable amount (${money(amount)} gross, $0.00 restocking fee) and issued the payout via ${refund_method}.`,
                decision: {
                    agent: 'refund_agent',
                    decision: `Issued refund of ${money(amount)} via ${refund_method}`,
                    rationale: `Refundable amount = gross order value minus the policy-defined restocking fee ($0.00 applied here). Executed the payout through the payment provider and recorded the result against the order.`,
                    severity: 'automatic',
                },
                execution: [
                    {
                        action: 'Calculated refund',
                        target: `order ${wf.payload.order_id}`,
                        result: `${money(amount)} gross - $0.00 restocking fee = ${money(amount)} net`,
                    },
                    {
                        action: 'Executed refund',
                        target: refund_method,
                        result: `Payout of ${money(amount)} sent via ${refund_method}`,
                    },
                ],
            };
        },
        comms_agent(wf) {
            const { customer_email } = wf.payload;
            return {
                detail: `Drafted and queued a confirmation email to ${customer_email} with the refund amount and order reference.`,
                decision: {
                    agent: 'comms_agent',
                    decision: 'Customer notified of the outcome',
                    rationale: `Customers receive a confirmation that references the refund amount (${money(wf.amount)}), the order, and the expected timeline. Email was queued and logged.`,
                    severity: 'automatic',
                },
                execution: [
                    {
                        action: 'Drafted confirmation email',
                        target: customer_email,
                        result: 'Email queued and logged',
                    },
                ],
            };
        },
        qa_agent(wf) {
            return {
                detail: 'Verified the refund was recorded, the customer was notified, and all policy/escalation steps were captured.',
                decision: {
                    agent: 'qa_agent',
                    decision: 'Workflow validated and complete',
                    rationale: 'All validation checks passed: payout recorded against the order, customer notification sent, and the policy escalation (including the human approval) captured in the audit trail.',
                    severity: 'automatic',
                },
                validation: {
                    status: 'passed',
                    checks: [
                        { name: 'Refund recorded', result: 'passed', detail: 'Payout logged against the order' },
                        { name: 'Customer notified', result: 'passed', detail: 'Email status: sent' },
                        { name: 'Policy compliance', result: 'passed', detail: 'Approval captured where required' },
                    ],
                },
            };
        },
    },
    onboarding: {
        intake_agent(wf) {
            const { company_name, contact_email } = wf.payload;
            return {
                detail: `Collected onboarding details for ${company_name} and identified the onboarding workflow.`,
                decision: {
                    agent: 'intake_agent',
                    decision: 'Routed to the onboarding workflow',
                    rationale: `Request contains a full company profile (${company_name}, ${contact_email}). Required fields are present, so it was routed to the onboarding workflow.`,
                    severity: 'automatic',
                },
                execution: [
                    { action: 'Validated form', target: company_name, result: 'All required fields present' },
                ],
            };
        },
        policy_agent(wf) {
            return {
                detail: `Checked eligibility rules for the ${wf.payload.plan} plan. All standard checks passed, so onboarding proceeds automatically.`,
                decision: {
                    agent: 'policy_agent',
                    decision: 'Eligibility confirmed, no approval required',
                    rationale: `${wf.payload.company_name} matches standard onboarding eligibility and the ${wf.payload.plan} plan does not trigger an approval requirement.`,
                    severity: 'automatic',
                },
            };
        },
        crm_agent(wf) {
            const { company_name, contact_email } = wf.payload;
            return {
                detail: `Created the customer record for ${company_name} and linked ${contact_email} as the primary contact.`,
                decision: {
                    agent: 'crm_agent',
                    decision: 'Customer account created',
                    rationale: `A new account was provisioned for ${company_name}. Contact email ${contact_email} was set as primary.`,
                    severity: 'automatic',
                },
                execution: [
                    { action: 'Created customer record', target: company_name, result: 'Account created' },
                ],
            };
        },
        refund_agent(wf) {
            const { company_name } = wf.payload;
            return {
                detail: `Provisioned the ${wf.payload.plan} workspace and enabled the standard feature set for ${company_name}.`,
                decision: {
                    agent: 'refund_agent',
                    decision: 'Workspace provisioned',
                    rationale: `The ${wf.payload.plan} plan workspace was provisioned with the standard feature set.`,
                    severity: 'automatic',
                },
                execution: [
                    { action: 'Provisioned workspace', target: company_name, result: `${wf.payload.plan} plan activated` },
                ],
            };
        },
        comms_agent(wf) {
            const { contact_email } = wf.payload;
            return {
                detail: `Sent the welcome email to ${contact_email} with login instructions.`,
                decision: {
                    agent: 'comms_agent',
                    decision: 'Customer notified of activation',
                    rationale: `A welcome email with login instructions was sent to ${contact_email}.`,
                    severity: 'automatic',
                },
                execution: [
                    { action: 'Sent welcome email', target: contact_email, result: 'Email sent and logged' },
                ],
            };
        },
        qa_agent(wf) {
            return {
                detail: 'Verified the account is active, the workspace is provisioned, and the welcome email was delivered.',
                decision: {
                    agent: 'qa_agent',
                    decision: 'Onboarding validated and complete',
                    rationale: 'All checks passed: account active, workspace provisioned, and welcome email delivered.',
                    severity: 'automatic',
                },
                validation: {
                    status: 'passed',
                    checks: [
                        { name: 'Account active', result: 'passed', detail: 'Account status: active' },
                        { name: 'Workspace provisioned', result: 'passed', detail: 'Workspace status: active' },
                        { name: 'Welcome email delivered', result: 'passed', detail: 'Email status: delivered' },
                    ],
                },
            };
        },
    },
};

// ---------- simulation engine ----------

const store = new Map();

function pendingApproval(wf) {
    return wf.approvals.find((a) => a.status === 'pending');
}

function onStepComplete(wf, step) {
    const outcomes = (STEP_OUTCOMES[wf.name] || STEP_OUTCOMES.refund)[step.agent];
    if (!outcomes) return;
    const out = outcomes(wf);
    step.detail = out.detail || null;
    if (out.decision) wf.decisions.push({ ...out.decision, timestamp: isoNow() });
    if (out.execution) {
        wf.execution_results.push(...out.execution.map((e) => ({ agent: step.agent, ...e })));
    }
    if (out.validation) wf.validation = out.validation;
    if (out.approval) {
        wf.approvals.push({
            id: `appr_${wf.id}_${wf.approvals.length + 1}`,
            workflow_id: wf.id,
            workflow_name: wf.name,
            workflow_label: wf.label,
            status: 'pending',
            created_at: isoNow(),
            decided_at: null,
            decision: null,
            ...out.approval,
        });
    }
}

function advance(wf) {
    const t = Date.now();
    if (wf.status === 'completed' || wf.status === 'cancelled' || wf.status === 'failed') return;

    if (wf.advancing_since === null) wf.advancing_since = t;

    let progressed = true;
    while (progressed) {
        progressed = false;

        const pending = pendingApproval(wf);
        if (pending) {
            wf.status = 'awaiting_approval';
            wf.current_agent = pending.agent;
            return;
        }

        const cur = wf.steps.find((s) => s.status === 'active' || s.status === 'pending');
        if (!cur) {
            wf.status = 'completed';
            wf.current_agent = null;
            wf.completed_at = isoNow();
            buildReport(wf);
            return;
        }

        if (cur.status === 'pending') {
            cur.status = 'active';
            cur.started_at = isoNow();
        }

        const elapsed = t - wf.advancing_since;
        const planStep = (PLANS[wf.name] || PLANS.refund).find((p) => p.agent === cur.agent);
        const duration = planStep ? planStep.duration_ms : 2000;

        if (elapsed >= duration) {
            cur.status = 'completed';
            cur.completed_at = isoNow();
            wf.advancing_since = t;
            onStepComplete(wf, cur);
            progressed = true;
        } else {
            wf.status = 'in_progress';
            wf.current_agent = cur.agent;
            return;
        }
    }
}

function buildReport(wf) {
    const finished = wf.status === 'completed';
    const cancelled = wf.status === 'cancelled';

    let summary;
    if (cancelled) {
        summary = `The ${wf.label} for ${wf.payload.customer_email || wf.payload.company_name} was stopped: a human rejected the policy escalation raised by policy_agent, so no payout was issued and the customer was notified of the decision. The rejection was captured in the audit trail.`;
    } else if (finished) {
        const refund = wf.name === 'refund';
        const esc = wf.decisions.find((d) => d.severity === 'policy_escalation');
        const human = wf.decisions.find((d) => d.severity === 'human_decision');
        if (refund) {
            const escPart = esc
                ? ` policy_agent escalated the ${money(wf.amount)} refund for human approval (it exceeded the $300 automatic threshold), the approval was ${human ? 'granted by a human in the Command Center' : 'auto-granted'},`
                : ` the ${money(wf.amount)} refund was within policy and processed automatically,`;
            summary = `The refund request from ${wf.payload.customer_email} for order ${wf.payload.order_id} was processed end to end. Intake routed it to the refund workflow,${escPart} and ${money(wf.amount)} was refunded via ${wf.payload.refund_method}. All validation checks passed and the customer was notified.`;
        } else {
            summary = `${wf.payload.company_name} was onboarded end to end with no human in the loop: the account was created, the ${wf.payload.plan} plan workspace was provisioned, and the welcome email was sent to ${wf.payload.contact_email}. All validation checks passed.`;
        }
    } else {
        summary = 'The workflow has not completed yet.';
    }

    const steps = wf.steps.map((s) => ({
        agent: s.agent,
        display: AGENT_MAP[s.agent].display,
        role: AGENT_MAP[s.agent].role,
        task: s.task,
        status: s.status,
        detail: s.detail,
        started_at: s.started_at,
        completed_at: s.completed_at,
    }));

    const approvals = wf.approvals.map((a) => ({
        id: a.id,
        agent: a.agent,
        task: a.task,
        reason: a.reason,
        status: a.status,
        decided_at: a.decided_at,
    }));

    wf.report = {
        workflow_id: wf.id,
        workflow_name: wf.name,
        workflow_label: wf.label,
        status: wf.status,
        summary,
        triggered_at: wf.created_at,
        completed_at: wf.completed_at,
        steps,
        decisions: wf.decisions,
        execution_results: wf.execution_results,
        validation: wf.validation,
        approvals,
    };
}

function getWorkflow(id) {
    const wf = store.get(id);
    if (wf) advance(wf);
    return wf || null;
}

// ---------- public mock API ----------

export function mockListWorkflowTypes() {
    return WORKFLOW_TYPES.map(({ fields, ...rest }) => ({ ...rest, fields }));
}

export function mockTriggerWorkflow({ workflowName, payload }) {
    const id = `wf_${workflowName}_${Date.now().toString(36)}`;
    const wf = buildWorkflow(id, workflowName, payload || {});
    store.set(id, wf);
    advance(wf);
    return {
        workflow_id: id,
        status: wf.status,
        workflow_name: wf.name,
        workflow_label: wf.label,
    };
}

export function mockGetWorkflowStatus(id) {
    const wf = getWorkflow(id);
    if (!wf) return null;
    return {
        workflow_id: wf.id,
        workflow_name: wf.name,
        workflow_label: wf.label,
        status: wf.status,
        current_agent: wf.current_agent,
        created_at: wf.created_at,
        completed_at: wf.completed_at,
        progress: wf.steps.map((s) => ({
            agent: s.agent,
            display: AGENT_MAP[s.agent].display,
            role: AGENT_MAP[s.agent].role,
            task: s.task,
            status: s.status,
            detail: s.detail,
            started_at: s.started_at,
            completed_at: s.completed_at,
        })),
        approvals: wf.approvals.map(serializeApproval),
    };
}

export function mockListApprovals(status = 'pending') {
    const all = [];
    for (const wf of store.values()) {
        for (const a of wf.approvals) {
            if (status && a.status !== status) continue;
            all.push(serializeApproval(a));
        }
    }
    return all.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
}

export function mockListRecentWorkflows(limit = 8) {
    const all = [...store.values()].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    return all.slice(0, limit).map((wf) => ({
        workflow_id: wf.id,
        workflow_name: wf.name,
        workflow_label: wf.label,
        status: wf.status,
        current_agent: wf.current_agent,
        created_at: wf.created_at,
        completed_at: wf.completed_at,
        summary: wf.report ? wf.report.summary : null,
    }));
}

export function mockResolveApproval(approvalId, decision) {
    for (const wf of store.values()) {
        const a = wf.approvals.find((x) => x.id === approvalId);
        if (!a || a.status !== 'pending') continue;

        a.status = decision;
        a.decided_at = isoNow();

        if (decision === 'approved') {
            wf.status = 'in_progress';
            wf.advancing_since = Date.now();
            wf.decisions.push({
                agent: 'human_approver',
                decision: 'Approved the refund',
                rationale: 'A human approved the policy escalation raised by policy_agent in the Command Center.',
                severity: 'human_decision',
                timestamp: isoNow(),
            });
        } else {
            wf.status = 'cancelled';
            wf.current_agent = null;
            wf.completed_at = isoNow();
            for (const s of wf.steps) {
                if (s.status === 'pending' || s.status === 'active') s.status = 'blocked';
            }
            wf.decisions.push({
                agent: 'human_approver',
                decision: 'Rejected the refund',
                rationale: 'A human rejected the policy escalation raised by policy_agent in the Command Center, so the refund was stopped before any payout.',
                severity: 'human_decision',
                timestamp: isoNow(),
            });
            wf.execution_results.push({
                agent: 'refund_agent',
                action: 'Refund withheld',
                target: `order ${wf.payload.order_id}`,
                result: 'No payout issued — approval rejected',
            });
            buildReport(wf);
        }

        return {
            approval: serializeApproval(a),
            workflow_id: wf.id,
            status: wf.status,
        };
    }
    return null;
}

export function mockGetWorkflowReport(id) {
    const wf = getWorkflow(id);
    if (!wf) return null;
    if (!wf.report) buildReport(wf);
    return wf.report;
}

function serializeApproval(a) {
    return {
        id: a.id,
        workflow_id: a.workflow_id,
        workflow_name: a.workflow_name,
        workflow_label: a.workflow_label,
        agent: a.agent,
        task: a.task,
        reason: a.reason,
        request_summary: a.request_summary,
        status: a.status,
        created_at: a.created_at,
        decided_at: a.decided_at,
    };
}
