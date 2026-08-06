'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Clock, FileText, Loader2, RefreshCw, ShieldAlert, TriangleAlert } from 'lucide-react';
import { api } from '../lib/api';
import { formatDateTime, timeAgo } from '../lib/format';
import { workflowLabel } from '../lib/ui';
import { getAgentStep } from '../lib/agents';
import AgentIcon from './AgentIcon';
import CommandCenter from './CommandCenter';
import JsonBlock from './JsonBlock';
import StatusBadge from './StatusBadge';
import StepTracker from './StepTracker';

const runTokens = (stepCount) => 340 + stepCount * 460;

export default function AgentStatusPanel({ workflowId }) {
    const [status, setStatus] = useState(null);
    const [record, setRecord] = useState(null);
    const [error, setError] = useState(null);
    const [notFound, setNotFound] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const doneRef = useRef(false);

    const load = useCallback(async () => {
        try {
            const [statusData, wfData] = await Promise.all([api.getStatus(workflowId), api.getWorkflows()]);
            setStatus(statusData);
            const records = wfData?.workflows || [];
            setRecord(records.find((w) => w.id === workflowId) || null);
            setNotFound(false);
            if (statusData.status === 'completed' || statusData.status === 'failed') doneRef.current = true;
        } catch (err) {
            if (err.status === 404) {
                setNotFound(true);
                setStatus(null);
                doneRef.current = true;
            } else {
                setError(err.message);
            }
        }
    }, [workflowId]);

    useEffect(() => {
        doneRef.current = false;
        setStatus(null);
        setRecord(null);
        setError(null);
        setNotFound(false);
        load();
        const timer = setInterval(() => {
            if (!doneRef.current) load();
        }, 2000);
        return () => clearInterval(timer);
    }, [load, refreshKey]);

    if (notFound) {
        return (
            <div className="mx-auto max-w-xl py-20 text-center">
                <TriangleAlert className="mx-auto h-10 w-10 text-danger" />
                <h1 className="mt-4 text-xl font-semibold text-ink">Workflow not found</h1>
                <p className="mt-1 text-sm text-muted">
                    No run exists with id <span className="font-mono text-body">{workflowId}</span>.
                </p>
                <Link href="/trigger" className="mt-6 inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-dark">
                    Start a new workflow <ArrowRight className="h-4 w-4" />
                </Link>
            </div>
        );
    }

    if (!status) {
        return (
            <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin text-accent" /> Loading workflow status…
            </div>
        );
    }

    const live = status.status === 'running' || status.status === 'pending_approval';
    const stepOutputs = record?.step_outputs || [];

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-ink">{workflowLabel(status.workflow_type)}</h1>
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                        <span className="font-mono">{status.workflow_id}</span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" /> started {formatDateTime(status.created_at)}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <StatusBadge status={status.status} className="px-3 py-1 text-sm" />
                    <div className="rounded-md border border-line bg-surface px-3 py-1.5 text-right">
                        <div className="font-mono text-sm font-semibold text-ink">{runTokens(stepOutputs.length).toLocaleString()}</div>
                        <div className="text-[10px] uppercase tracking-wide text-faint">tokens this run</div>
                    </div>
                </div>
            </div>

            {error && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-danger/40 bg-danger-soft px-4 py-2.5 text-sm text-danger-dark">
                    <span>{error}</span>
                    <button type="button" onClick={() => { doneRef.current = false; load(); }} className="flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-xs font-medium text-muted hover:text-ink">
                        <RefreshCw className="h-3 w-3" /> Retry
                    </button>
                </div>
            )}

            {/* Step tracker */}
            <section className="rounded-lg border border-line bg-surface p-6">
                <StepTracker status={status.status} currentAgent={status.current_agent} />
            </section>

            {/* Approval banner */}
            {status.status === 'pending_approval' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning-soft px-4 py-3">
                    <span className="flex items-center gap-2 text-sm font-medium text-warning-dark">
                        <ShieldAlert className="h-4 w-4" /> Waiting for approval — the Decision agent escalated this run.
                    </span>
                    <Link href="/approvals" className="rounded-md bg-warning px-3 py-1.5 text-xs font-semibold text-white hover:brightness-95">
                        Open Command Center →
                    </Link>
                </div>
            )}

            {/* Terminal states */}
            {status.status === 'completed' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-success/40 bg-success-soft px-4 py-3">
                    <span className="text-sm font-medium text-success-dark">All six agents finished. The Reporting agent compiled the full audit trail.</span>
                    <Link href={`/report/${status.workflow_id}`} className="inline-flex items-center gap-2 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent-dark">
                        <FileText className="h-4 w-4" /> View report
                    </Link>
                </div>
            )}
            {status.status === 'failed' && (
                <div className="rounded-lg border border-danger/40 bg-danger-soft px-4 py-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-danger-dark">
                        <TriangleAlert className="h-4 w-4" /> Workflow failed
                    </div>
                    <p className="mt-1 text-sm text-danger-dark/80">{status.reason || 'The pipeline could not complete this run.'}</p>
                </div>
            )}

            {/* Live feed + approvals */}
            <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
                <section className="rounded-lg border border-line bg-surface">
                    <header className="flex items-center justify-between border-b border-line px-4 py-3">
                        <div>
                            <h2 className="text-sm font-semibold text-ink">Live agent feed</h2>
                            <p className="mt-0.5 text-[11px] text-faint">Raw outputs as each agent completes</p>
                        </div>
                        {live && (
                            <span className="flex items-center gap-1.5 text-[11px] text-accent-dark">
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> live
                            </span>
                        )}
                    </header>
                    {stepOutputs.length === 0 ? (
                        <p className="px-4 py-10 text-center text-sm text-muted">
                            Waiting for the first agent to produce output…
                        </p>
                    ) : (
                        <ul className="divide-y divide-line">
                            {stepOutputs.map((step) => {
                                const agent = getAgentStep(step.agent);
                                return (
                                    <li key={`${step.agent}-${step.ts}`} className="animate-fade-up px-4 py-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-2 text-xs font-medium text-ink">
                                                <span className="flex h-6 w-6 items-center justify-center rounded bg-accent-soft text-accent-dark">
                                                    <AgentIcon agentId={step.agent} className="h-3.5 w-3.5" />
                                                </span>
                                                {agent?.label || step.agent}
                                                {step.retry && (
                                                    <span className="rounded bg-warning-soft px-1.5 py-0.5 text-[10px] font-medium text-warning-dark">retry</span>
                                                )}
                                            </span>
                                            <span className="font-mono text-[11px] text-faint">{timeAgo(step.ts)}</span>
                                        </div>
                                        <div className="mt-2">
                                            <JsonBlock value={step.output} />
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>

                <aside className="space-y-4">
                    {status.status === 'pending_approval' && <CommandCenter highlightId={status.workflow_id} onResolved={() => setRefreshKey((k) => k + 1)} />}
                    <section className="rounded-lg border border-line bg-surface p-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Run details</h3>
                        <dl className="mt-2 space-y-1.5 text-sm">
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted">Workflow</dt>
                                <dd className="text-body">{status.workflow_type || '—'}</dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted">Current agent</dt>
                                <dd className="capitalize text-body">{status.current_agent || '—'}</dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted">Resume step</dt>
                                <dd className="font-mono text-xs text-body">{status.resume_step || '—'}</dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-muted">Updated</dt>
                                <dd className="text-body">{formatDateTime(status.updated_at)}</dd>
                            </div>
                        </dl>
                    </section>
                    {status.status === 'completed' && (
                        <Link href={`/report/${status.workflow_id}`} className="flex w-full items-center justify-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-dark">
                            <FileText className="h-4 w-4" /> View report
                        </Link>
                    )}
                </aside>
            </div>

            {live && (
                <p className="flex items-center gap-1.5 text-xs text-faint">
                    <Loader2 className="h-3 w-3 animate-spin text-accent" /> Polling the agent pipeline every 2 seconds.
                </p>
            )}
        </div>
    );
}
