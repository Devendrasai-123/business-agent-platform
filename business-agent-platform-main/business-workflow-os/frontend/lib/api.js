<<<<<<< HEAD
// Centralized API layer for the Business Workflow OS frontend.
//
// All server interaction goes through this file. In mock mode (the default, when
// NEXT_PUBLIC_API_BASE_URL is unset) the functions resolve against the in-memory
// simulation in ./mockData.js. To point at the real backend later, set
// NEXT_PUBLIC_API_BASE_URL and the same functions will hit these endpoints:
//
//   GET  {base}/workflows/types            -> workflow registry + form fields
//   POST {base}/workflows/trigger          -> { workflow_name, payload } -> { workflow_id, status }
//   GET  {base}/workflows/{id}/status      -> live status + progress + approvals
//   GET  {base}/approvals?status=pending   -> pending human approvals
//   POST {base}/approvals/{id}/resolve     -> { decision: 'approved' | 'rejected' }
//   GET  {base}/workflows/{id}/report      -> final report
//   GET  {base}/workflows/recent           -> recently triggered workflows
//
// The mock responses are shaped to match this contract, so switching backends
// should not require any UI changes.

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || '';
const USE_MOCKS = !API_BASE;

import {
    mockListWorkflowTypes,
    mockTriggerWorkflow,
    mockGetWorkflowStatus,
    mockListApprovals,
    mockListRecentWorkflows,
    mockResolveApproval,
    mockGetWorkflowReport,
} from './mockData';

async function request(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
    });
    if (!res.ok) {
        throw new Error(`API error ${res.status} on ${path}`);
    }
    return res.json();
}

export async function listWorkflowTypes() {
    if (USE_MOCKS) return mockListWorkflowTypes();
    return request('/workflows/types');
}

export async function triggerWorkflow({ workflowName, payload }) {
    if (USE_MOCKS) return mockTriggerWorkflow({ workflowName, payload });
    return request('/workflows/trigger', {
        method: 'POST',
        body: JSON.stringify({ workflow_name: workflowName, payload }),
    });
}

export async function getWorkflowStatus(workflowId) {
    if (USE_MOCKS) return mockGetWorkflowStatus(workflowId);
    return request(`/workflows/${encodeURIComponent(workflowId)}/status`);
}

export async function listApprovals(status = 'pending') {
    if (USE_MOCKS) return mockListApprovals(status);
    return request(`/approvals?status=${encodeURIComponent(status)}`);
}

export async function listRecentWorkflows(limit = 8) {
    if (USE_MOCKS) return mockListRecentWorkflows(limit);
    return request(`/workflows/recent?limit=${limit}`);
}

export async function resolveApproval(approvalId, decision) {
    if (USE_MOCKS) return mockResolveApproval(approvalId, decision);
    return request(`/approvals/${encodeURIComponent(approvalId)}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
    });
}

export async function getWorkflowReport(workflowId) {
    if (USE_MOCKS) return mockGetWorkflowReport(workflowId);
    return request(`/workflows/${encodeURIComponent(workflowId)}/report`);
=======
export async function triggerWorkflow(payload) {
    return {
        ok: true,
        payload,
    };
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
}
