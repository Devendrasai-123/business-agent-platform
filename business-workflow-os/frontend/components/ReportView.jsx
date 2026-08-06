'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, ChevronDown, Clock, Eye, EyeOff, FileText, Loader2, TriangleAlert } from 'lucide-react';
import { api } from '../lib/api';
import { AGENT_STEPS } from '../lib/agents';
import { getWorkflowDef } from '../lib/workflows';
import { formatDateTime } from '../lib/format';
import AgentIcon from './AgentIcon';
import JsonBlock from './JsonBlock';
import StatusBadge from './StatusBadge';

// Maps each agent to its "contribution" section of the final report.
function auditSources(report, record) {
    const byAgent = {};
    (record?.step_outputs || []).forEach((entry) => {
        byAgent[entry.agent] = entry.output;
    });
    const reportSections = {
        intake: null,
        planning: report?.plan,
        decision: report?.decisions_made,
        execution: report?.execution,
        validation: report?.validation,
        reporting: report,
    };
    return AGENT_STEPS.map((step) => ({ ...step, raw: byAgent[step.id] !== undefined ? byAgent[step.id] : reportSections[step.id] }));
}

export default function ReportView({ workflowId }) {
    const [report, setReport] = useState(null);
    const [record, setRecord] = useState(null);
    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [notFound, setNotFound] = useState(false);
    const [showRaw, setShowRaw] = useState(false);

    useEffect(() => {
        let cancelled = false;
        async function load() {
            setLoading(true);
            setError(null);
            const [reportRes, historyRes, statusRes] = await Promise.allSettled([
                api.getReport(workflowId),
                api.getWorkflows(),
                api.getStatus(workflowId),
            ]);
            if (cancelled) return;
            if (reportRes.status === 'rejected') {
                if (reportRes.reason?.status === 404) setNotFound(true);
                else setError(reportRes.reason.message);
            } else {
                setReport(reportRes.value);
                setNotFound(false);
            }
            if (historyRes.status === 'fulfilled') {
                const records = historyRes.value?.workflows || [];
                setRecord(records.find((w) => w.id === workflowId) || null);
            }
            if (statusRes.status === 'fulfilled') setStatus(statusRes.value);
            setLoading(false);
        }
        load();
        return () => {
            cancelled = true;
        };
    }, [workflowId]);

    if (loading) {
        return (
            <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin text-accent" /> Loading report…
            </div>
        );
    }

    if (notFound) {
        return (
            <div className="mx-auto max-w-xl py-16 text-center">
                <TriangleAlert className="mx-auto h-10 w-10 text-danger" />
                <h1 className="mt-4 text-xl font-semibold text-ink">Report not ready yet</h1>
                <p className="mt-1 text-sm text-muted">
                    The Reporting agent has not persisted a report for <span className="font-mono text-body">{workflowId}</span>.
                </p>
                <Link
                    href={`/status/${workflowId}`}
                    className="mt-6 inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-dark"
                >
                    View live status <ArrowRight className="h-4 w-4" />
                </Link>
            </div>
        );
    }

    if (!report) {
        return (
            <div className="py-16 text-center text-sm text-danger-dark">
                {error || 'Could not load this report.'}
            </div>
        );
    }

    const def = getWorkflowDef(report.workflow_type);
    const completedAt = status?.status === 'completed' ? status.updated_at : report.completed_at || null;
    const decisions = Array.isArray(report.decisions_made) ? report.decisions_made : [];
    const execution = Array.isArray(report.execution) ? report.execution : [];
    const plan = report.plan;
    const validation = report.validation;
    const audit = auditSources(report, record);

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-ink">{def?.label || report.workflow_type || 'Workflow'} — Report</h1>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span className="font-mono">{report.workflow_id}</span>
                        {completedAt && (
                            <>
                                <span>·</span>
                                <span className="flex items-center gap-1">
                                    <Clock className="h-3 w-3" /> completed {formatDateTime(completedAt)}
                                </span>
                            </>
                        )}
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <StatusBadge status={report.status} />
                    {report.final_reference_id && (
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[11px] font-medium text-accent-dark">ref {report.final_reference_id}</span>
                    )}
                </div>
            </div>

            {/* Summary — most prominent */}
            <section className="rounded-lg border border-line bg-surface p-5">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                    <FileText className="h-3.5 w-3.5 text-accent" /> Summary
                </h2>
                <p className="mt-2 text-base leading-relaxed text-body">{report.summary}</p>
                {report.learnings && (
                    <p className="mt-3 border-t border-line pt-3 text-xs text-muted">
                        <span className="font-medium text-ink">Learnings stored to long-term memory: </span>
                        {report.learnings}
                    </p>
                )}
            </section>

            {/* Agent contributions */}
            <section>
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">What each agent decided</h2>
                <div className="space-y-3">
                    {/* Planning */}
                    <article className="rounded-lg border border-line bg-surface p-4">
                        <header className="flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded bg-accent-soft text-accent-dark">
                                <AgentIcon agentId="planning" className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-semibold text-ink">Planning Agent</h3>
                        </header>
                        {plan?.plan_summary && <p className="mt-2 text-sm text-body">{plan.plan_summary}</p>}
                        {Array.isArray(plan?.steps) && (
                            <ul className="mt-3 space-y-1.5">
                                {plan.steps.map((step, i) => (
                                    <li key={`${step.step_name}-${i}`} className="flex items-center gap-2 text-sm">
                                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-canvas text-[10px] text-muted">{i + 1}</span>
                                        <span className="text-body">{step.step_name}</span>
                                        <span className="font-mono text-[11px] text-faint">{step.agent_assigned}</span>
                                        {step.requires_decision && <span className="rounded bg-warning-soft px-1.5 py-0.5 text-[10px] font-medium text-warning-dark">decision</span>}
                                    </li>
                                ))}
                            </ul>
                        )}
                        {!plan && <p className="mt-2 text-sm text-faint">No plan recorded.</p>}
                    </article>

                    {/* Decision — the "why", judge highlight */}
                    <article className="rounded-lg border border-accent/30 bg-accent-soft p-4">
                        <header className="flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded bg-accent text-white">
                                <AgentIcon agentId="decision" className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-semibold text-accent-dark">Decision Agent — the &quot;why&quot;</h3>
                        </header>
                        {decisions.length === 0 ? (
                            <p className="mt-2 text-sm text-muted">No decisions recorded.</p>
                        ) : (
                            <ul className="mt-3 space-y-3">
                                {decisions.map((decision, i) => (
                                    <li key={i} className="rounded-lg border border-line bg-surface p-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="text-xs font-medium text-muted">{decision.decision_type}</span>
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                                    decision.decision === 'auto_approved'
                                                        ? 'bg-success-soft text-success-dark'
                                                        : 'bg-warning-soft text-warning-dark'
                                                }`}
                                            >
                                                {decision.decision}
                                            </span>
                                        </div>
                                        <p className="mt-2 text-sm leading-relaxed text-body">{decision.rationale}</p>
                                        {decision.approval_id && (
                                            <span className="mt-2 inline-block rounded bg-warning-soft px-1.5 py-0.5 font-mono text-[11px] text-warning-dark">
                                                approval {decision.approval_id}
                                            </span>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </article>

                    {/* Execution */}
                    <article className="rounded-lg border border-line bg-surface p-4">
                        <header className="flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded bg-accent-soft text-accent-dark">
                                <AgentIcon agentId="execution" className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-semibold text-ink">Execution Agent — what actually ran</h3>
                        </header>
                        {execution.length === 0 ? (
                            <p className="mt-2 text-sm text-faint">No execution steps recorded.</p>
                        ) : (
                            <ul className="mt-3 space-y-2">
                                {execution.map((action, i) => {
                                    const refId = action.details?.['refund_id'] || action.details?.['vendor_id'] || action.details?.['approval_id'];
                                    return (
                                        <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                                    action.status === 'success' ? 'bg-success-soft text-success-dark' : 'bg-danger-soft text-danger-dark'
                                                }`}
                                            >
                                                {action.status}
                                            </span>
                                            <span className="font-mono text-xs text-muted">{action.tool}</span>
                                            <span className="text-body">{action.step_name}</span>
                                            {refId && <span className="font-mono text-xs text-faint">{refId}</span>}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </article>

                    {/* Validation */}
                    <article className="rounded-lg border border-line bg-surface p-4">
                        <header className="flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded bg-accent-soft text-accent-dark">
                                <AgentIcon agentId="validation" className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-semibold text-ink">Validation Agent</h3>
                            {validation?.validated !== undefined && (
                                <span
                                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                        validation.validated ? 'bg-success-soft text-success-dark' : 'bg-danger-soft text-danger-dark'
                                    }`}
                                >
                                    {validation.validated ? 'passed' : 'failed'}
                                </span>
                            )}
                        </header>
                        {Array.isArray(validation?.issues) && validation.issues.length > 0 && (
                            <ul className="mt-2 list-inside list-disc text-sm text-danger-dark">
                                {validation.issues.map((issue, i) => (
                                    <li key={i}>{issue}</li>
                                ))}
                            </ul>
                        )}
                        {Array.isArray(validation?.checks) && (
                            <ul className="mt-3 space-y-1">
                                {validation.checks.map((check, i) => (
                                    <li key={i} className="flex items-center gap-2 text-sm">
                                        {check.met ? <Check className="h-3.5 w-3.5 text-success" /> : <span className="text-danger">✕</span>}
                                        <span className="text-body">{check.criterion}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {!validation && <p className="mt-2 text-sm text-faint">No validation record.</p>}
                    </article>
                </div>
            </section>

            {/* Audit trail */}
            <section>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Audit trail — raw inputs & outputs per agent</h2>
                    <button
                        type="button"
                        onClick={() => setShowRaw((v) => !v)}
                        className="flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-muted transition-colors hover:border-accent hover:text-accent-dark"
                    >
                        {showRaw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {showRaw ? 'Hide raw audit' : 'View raw audit trail'}
                    </button>
                </div>
                <div className="space-y-2">
                    {audit.map((step) => (
                        <details key={step.id} className="group rounded-lg border border-line bg-surface">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3">
                                <span className="flex items-center gap-3">
                                    <span className="flex h-7 w-7 items-center justify-center rounded bg-canvas text-accent-dark">
                                        <AgentIcon agentId={step.id} className="h-4 w-4" />
                                    </span>
                                    <span>
                                        <span className="block text-sm font-medium text-ink">{step.label} Agent</span>
                                        <span className="block text-[11px] text-faint">{step.subtitle}</span>
                                    </span>
                                </span>
                                <ChevronDown className="h-4 w-4 text-faint transition-transform group-open:rotate-180" />
                            </summary>
                            <div className="border-t border-line px-4 py-3">
                                {step.raw === null || step.raw === undefined ? (
                                    <p className="text-sm text-faint">No raw output recorded for this phase.</p>
                                ) : showRaw ? (
                                    <JsonBlock value={step.raw} />
                                ) : (
                                    <JsonBlock value={step.raw} maxHeight="max-h-40" />
                                )}
                            </div>
                        </details>
                    ))}
                </div>
            </section>
        </div>
    );
}
