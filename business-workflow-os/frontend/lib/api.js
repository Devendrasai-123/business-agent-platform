// Centralized API client. Every backend call in this codebase goes through here.
// Override the base URL with NEXT_PUBLIC_API_BASE_URL if the backend is not on
// 127.0.0.1:8177.

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8177';

async function request(path, options = {}) {
    let res;
    try {
        res = await fetch(`${API_BASE}${path}`, {
            headers: { 'Content-Type': 'application/json' },
            ...options,
        });
    } catch (err) {
        const error = new Error(`Cannot reach the workflow backend at ${API_BASE}. Is it running?`);
        error.status = 0;
        error.cause = err;
        throw error;
    }

    let data = null;
    try {
        data = await res.json();
    } catch {
        // no body
    }

    if (!res.ok) {
        const detail =
            (typeof data?.detail === 'string' && data.detail) ||
            (Array.isArray(data?.detail) && data.detail.map((d) => d.msg).join('; ')) ||
            `Request failed with status ${res.status}`;
        const error = new Error(detail);
        error.status = res.status;
        error.data = data;
        throw error;
    }
    return data;
}

export const api = {
    /** GET /workflows — full list of known workflow runs (rich records incl. step_outputs). */
    getWorkflows: () => request('/workflows'),

    /** GET /workflows/history?limit — recent runs, newest first. */
    getHistory: (limit = 50) => request(`/workflows/history?limit=${limit}`),

    /** POST /workflow/trigger — start a new workflow run. */
    triggerWorkflow: (payload) => request('/workflow/trigger', { method: 'POST', body: JSON.stringify(payload) }),

    /** GET /workflow/status/{id} — live status of a run. */
    getStatus: (id) => request(`/workflow/status/${encodeURIComponent(id)}`),

    /** GET /workflow/report/{id} — final report persisted by the Reporting agent. */
    getReport: (id) => request(`/workflow/report/${encodeURIComponent(id)}`),

    /** GET /approvals?status= — human-approval queue. */
    getApprovals: (status = 'pending') => request(`/approvals?status=${encodeURIComponent(status)}`),

    /** POST /approvals/{id}/resolve — approve or reject a pending approval. */
    resolveApproval: (id, decision, resolvedBy = 'human') =>
        request(`/approvals/${encodeURIComponent(id)}/resolve`, {
            method: 'POST',
            body: JSON.stringify({ decision, resolved_by: resolvedBy }),
        }),

    /** GET /health — liveness probe + Supabase mirror status. */
    getHealth: () => request('/health'),
};

export { API_BASE };
