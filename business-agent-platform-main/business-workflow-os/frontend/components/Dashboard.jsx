<<<<<<< HEAD
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { listApprovals, listRecentWorkflows, listWorkflowTypes } from '../lib/api';

const STATUS_DOT = {
    queued: 'bg-slate-400',
    in_progress: 'bg-blue-500 animate-pulse',
    awaiting_approval: 'bg-amber-500 animate-pulse',
    completed: 'bg-green-500',
    cancelled: 'bg-red-500',
    failed: 'bg-red-500',
};

export default function Dashboard() {
    const [types, setTypes] = useState([]);
    const [recent, setRecent] = useState([]);
    const [pendingCount, setPendingCount] = useState(0);
    const [pendingWorkflowId, setPendingWorkflowId] = useState(null);

    useEffect(() => {
        listWorkflowTypes()
            .then(setTypes)
            .catch(() => {});
        listRecentWorkflows()
            .then(setRecent)
            .catch(() => {});
        listApprovals('pending')
            .then((approvals) => {
                setPendingCount(approvals.length);
                if (approvals.length > 0) setPendingWorkflowId(approvals[0].workflow_id);
            })
            .catch(() => {});
    }, []);

    return (
        <div className="space-y-8">
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-8">
                <h1 className="text-2xl font-semibold text-slate-900">
                    Autonomous business workflows
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
                    Six AI agents — Intake, Policy, CRM, Refund, Comms, and QA — run a business
                    workflow end to end. Humans only step in on the exception path, in the Command
                    Center.
                </p>
                <div className="mt-5">
                    <Link
                        href="/trigger"
                        className="inline-block rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700"
                    >
                        Trigger a workflow
                    </Link>
                </div>
            </div>

            <section>
                <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
                    Workflow types
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                    {types.map((w) => (
                        <Link
                            key={w.key}
                            href="/trigger"
                            className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-sm"
                        >
                            <div className="flex items-center justify-between">
                                <h3 className="font-medium text-slate-900">{w.name}</h3>
                                <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                                    {w.key}
                                </span>
                            </div>
                            <p className="mt-1 text-sm text-slate-500">{w.description}</p>
                        </Link>
                    ))}
                </div>
            </section>

            <section>
                <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                        Command Center
                    </h2>
                    {pendingCount > 0 && pendingWorkflowId && (
                        <Link
                            href={`/status/${pendingWorkflowId}`}
                            className="text-sm font-medium text-amber-600 hover:text-amber-700"
                        >
                            {pendingCount} pending approval{pendingCount > 1 ? 's' : ''} →
                        </Link>
                    )}
                </div>
                <div
                    className={`rounded-xl border px-5 py-4 ${
                        pendingCount > 0
                            ? 'border-amber-200 bg-amber-50'
                            : 'border-slate-200 bg-white'
                    }`}
                >
                    {pendingCount > 0 ? (
                        <p className="text-sm text-amber-800">
                            A workflow is waiting on a human decision. Open the live status page to
                            approve or reject it.
                        </p>
                    ) : (
                        <p className="text-sm text-slate-500">
                            No pending human approvals — all exceptions are being handled by the
                            agents.
                        </p>
                    )}
                </div>
            </section>

            <section>
                <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
                    Recent workflows
                </h2>
                {recent.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center">
                        <p className="text-sm text-slate-500">
                            No workflows yet. Trigger one to see the agents work.
                        </p>
                        <Link
                            href="/trigger"
                            className="mt-3 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
                        >
                            Start a workflow
                        </Link>
                    </div>
                ) : (
                    <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                        {recent.map((w) => (
                            <li
                                key={w.workflow_id}
                                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <span
                                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                                            STATUS_DOT[w.status] || 'bg-slate-400'
                                        }`}
                                    />
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium text-slate-800">
                                            {w.workflow_label}
                                        </p>
                                        <p className="font-mono text-xs text-slate-400">
                                            {w.workflow_id}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="text-xs capitalize text-slate-500">
                                        {w.status.replace('_', ' ')}
                                    </span>
                                    <Link
                                        href={`/status/${w.workflow_id}`}
                                        className="text-sm font-medium text-slate-600 hover:text-slate-900"
                                    >
                                        Status
                                    </Link>
                                    <Link
                                        href={`/report/${w.workflow_id}`}
                                        className="text-sm font-medium text-slate-600 hover:text-slate-900"
                                    >
                                        Report
                                    </Link>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
=======
export default function Dashboard() {
    return <main>Business Workflow OS Dashboard</main>;
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
}
