<<<<<<< HEAD
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { getWorkflowStatus, resolveApproval } from '../lib/api';
import CommandCenter from './CommandCenter';

const STATUS_STYLES = {
    queued: 'bg-slate-100 text-slate-600',
    in_progress: 'bg-blue-100 text-blue-700',
    awaiting_approval: 'bg-amber-100 text-amber-700',
    completed: 'bg-green-100 text-green-700',
    cancelled: 'bg-red-100 text-red-700',
    failed: 'bg-red-100 text-red-700',
};

const STEP_ORDER = [
    'intake_agent',
    'policy_agent',
    'crm_agent',
    'refund_agent',
    'comms_agent',
    'qa_agent',
];

function formatClock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(s / 60);
    return m > 0 ? `${m}m ${s % 60}s` : `${s}s`;
}

function StepRow({ step, isCurrent }) {
    const icon = (() => {
        switch (step.status) {
            case 'completed':
                return (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-green-500 text-xs font-bold text-white">
                        ✓
                    </span>
                );
            case 'active':
                return (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-blue-500 bg-blue-50">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-blue-500" />
                    </span>
                );
            case 'awaiting_approval':
            case 'blocked':
                return (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">
                        !
                    </span>
                );
            default:
                return (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-white">
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                    </span>
                );
        }
    })();

    return (
        <li className="relative flex gap-4 pb-8 last:pb-0">
            {isCurrent && (
                <span className="absolute left-3 top-7 -bottom-4 w-px bg-slate-200" aria-hidden="true" />
            )}
            {icon}
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{step.display}</p>
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                        {step.started_at && <span>started {timeAgo(step.started_at)}</span>}
                        {step.completed_at && <span>done {timeAgo(step.completed_at)}</span>}
                    </div>
                </div>
                <p className="text-xs text-slate-500">{step.role}</p>
                <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500">
                    {step.task}
                </span>
                {step.detail && <p className="mt-2 text-sm text-slate-600">{step.detail}</p>}
                {step.status === 'active' && (
                    <p className="mt-2 text-sm text-blue-600">Agent working…</p>
                )}
                {step.status === 'blocked' && (
                    <p className="mt-2 text-sm text-red-600">Stopped — approval was rejected.</p>
                )}
            </div>
        </li>
    );
}

function timeAgo(iso) {
    const diff = Date.now() - new Date(iso).getTime();
    const s = Math.floor(diff / 1000);
    if (s < 3) return 'just now';
    if (s < 60) return `${s}s ago`;
    return `${Math.floor(s / 60)}m ago`;
}

export default function AgentStatusPanel() {
    const { id } = useParams();
    const router = useRouter();
    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    const [resolvingId, setResolvingId] = useState(null);
    const [clock, setClock] = useState(0);
    const timerRef = useRef(null);

    const refresh = useCallback(async () => {
        try {
            const status = await getWorkflowStatus(id);
            if (status) setData(status);
        } catch (err) {
            setError('Could not load workflow status.');
        }
    }, [id]);

    useEffect(() => {
        refresh();
        timerRef.current = setInterval(refresh, 1200);
        return () => clearInterval(timerRef.current);
    }, [refresh]);

    useEffect(() => {
        if (!data) return;
        const t = setInterval(() => {
            const start = new Date(data.created_at).getTime();
            setClock(Date.now() - start);
        }, 500);
        return () => clearInterval(t);
    }, [data && data.created_at]);

    useEffect(() => {
        if (data && (data.status === 'completed' || data.status === 'cancelled' || data.status === 'failed')) {
            clearInterval(timerRef.current);
        }
    }, [data && data.status]);

    const handleResolve = async (approvalId, decision) => {
        setResolvingId(approvalId);
        try {
            await resolveApproval(approvalId, decision);
            await refresh();
        } catch (err) {
            setError('Could not record your decision.');
        } finally {
            setResolvingId(null);
        }
    };

    if (error && !data) {
        return (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
            </div>
        );
    }
    if (!data) {
        return <p className="text-sm text-slate-500">Loading workflow…</p>;
    }

    const orderedSteps = STEP_ORDER.map((key) => data.progress.find((s) => s.agent === key)).filter(
        Boolean
    );
    const currentIndex = orderedSteps.findIndex(
        (s) => s.status === 'active' || s.status === 'awaiting_approval'
    );
    const pendingApprovals = data.approvals.filter((a) => a.status === 'pending');

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-semibold text-slate-900">{data.workflow_label}</h1>
                    <p className="mt-1 font-mono text-xs text-slate-400">{data.workflow_id}</p>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-sm text-slate-500">Elapsed {formatClock(clock)}</span>
                    <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLES[data.status] || 'bg-slate-100 text-slate-600'}`}
                    >
                        {data.status.replace('_', ' ')}
                    </span>
                </div>
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {data.status === 'completed' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 px-5 py-4">
                    <p className="text-sm font-medium text-green-800">
                        Workflow completed — the agent crew finished with all checks passing.
                    </p>
                    <Link
                        href={`/report/${data.workflow_id}`}
                        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
                    >
                        View final report
                    </Link>
                </div>
            )}

            {data.status === 'cancelled' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4">
                    <p className="text-sm font-medium text-red-800">
                        Workflow cancelled — a human rejected the approval request.
                    </p>
                    <Link
                        href={`/report/${data.workflow_id}`}
                        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
                    >
                        View report
                    </Link>
                </div>
            )}

            {data.status === 'awaiting_approval' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4">
                    <p className="text-sm font-medium text-amber-800">
                        Waiting on a human decision in the Command Center below before the crew can
                        continue.
                    </p>
                </div>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2">
                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                        <div className="mb-5 flex items-center justify-between">
                            <h2 className="text-sm font-semibold text-slate-900">Agent chain</h2>
                            <span className="text-xs text-slate-400">
                                {orderedSteps.filter((s) => s.status === 'completed').length}/6
                                steps complete
                            </span>
                        </div>

                        <div className="mb-6 flex items-center justify-between">
                            {orderedSteps.map((s, i) => (
                                <div key={s.agent} className="flex flex-1 items-center">
                                    <div className="flex flex-col items-center gap-1.5">
                                        <span
                                            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                                                s.status === 'completed'
                                                    ? 'bg-green-500 text-white'
                                                    : s.status === 'active' ||
                                                      s.status === 'awaiting_approval'
                                                    ? 'bg-blue-500 text-white ring-4 ring-blue-100'
                                                    : 'bg-slate-200 text-slate-500'
                                            }`}
                                        >
                                            {i + 1}
                                        </span>
                                        <span
                                            className={`text-[10px] uppercase tracking-wide ${
                                                i === currentIndex ? 'text-slate-900' : 'text-slate-400'
                                            }`}
                                        >
                                            {s.display.replace(' Agent', '')}
                                        </span>
                                    </div>
                                    {i < orderedSteps.length - 1 && (
                                        <div
                                            className={`mx-1 mb-5 h-px flex-1 ${
                                                s.status === 'completed' ? 'bg-green-400' : 'bg-slate-200'
                                            }`}
                                        />
                                    )}
                                </div>
                            ))}
                        </div>

                        <ul>
                            {orderedSteps.map((s) => (
                                <StepRow
                                    key={s.agent}
                                    step={s}
                                    isCurrent={s.status === 'active' || s.status === 'awaiting_approval'}
                                />
                            ))}
                        </ul>
                    </section>
                </div>

                <div className="lg:col-span-1">
                    <CommandCenter
                        approvals={data.approvals}
                        onResolve={handleResolve}
                        resolvingId={resolvingId}
                    />
                    <div className="mt-6">
                        <button
                            onClick={() => router.push(`/report/${data.workflow_id}`)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                        >
                            View report
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
=======
export default function AgentStatusPanel() {
    return <section>Agent status panel</section>;
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
}
