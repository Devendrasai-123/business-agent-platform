<<<<<<< HEAD
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { getWorkflowReport } from '../lib/api';

const SEVERITY_STYLES = {
    automatic: 'bg-slate-100 text-slate-600',
    policy_escalation: 'bg-amber-100 text-amber-700',
    human_decision: 'bg-indigo-100 text-indigo-700',
};

const STEP_STATUS = {
    completed: 'text-green-600',
    blocked: 'text-red-600',
    pending: 'text-slate-400',
    active: 'text-blue-600',
};

function Section({ title, subtitle, children }) {
    return (
        <section className="rounded-xl border border-slate-200 bg-white">
            <header className="border-b border-slate-200 px-5 py-3">
                <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
                {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
            </header>
            <div className="p-5">{children}</div>
        </section>
    );
}

export default function ReportView() {
    const { id } = useParams();
    const [report, setReport] = useState(null);
    const [error, setError] = useState(null);
    const [ready, setReady] = useState(false);
    const timerRef = useRef(null);

    const fetchReport = useCallback(async () => {
        try {
            const r = await getWorkflowReport(id);
            if (r && r.status && (r.status === 'completed' || r.status === 'cancelled')) {
                setReport(r);
                setReady(true);
                clearInterval(timerRef.current);
            } else if (r) {
                setReport(r);
            }
        } catch (err) {
            setError('Could not load the report.');
        }
    }, [id]);

    useEffect(() => {
        fetchReport();
        timerRef.current = setInterval(fetchReport, 1500);
        return () => clearInterval(timerRef.current);
    }, [fetchReport]);

    if (error && !report) {
        return (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
            </div>
        );
    }
    if (!report) {
        return <p className="text-sm text-slate-500">Loading report…</p>;
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-semibold text-slate-900">{report.workflow_label}</h1>
                    <p className="mt-1 font-mono text-xs text-slate-400">{report.workflow_id}</p>
                </div>
                <div className="flex items-center gap-3">
                    {!ready && (
                        <span className="text-xs text-slate-400">Workflow still running — checking…</span>
                    )}
                    <span
                        className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                            report.status === 'completed'
                                ? 'bg-green-100 text-green-700'
                                : 'bg-red-100 text-red-700'
                        }`}
                    >
                        {report.status}
                    </span>
                    <Link
                        href={`/status/${report.workflow_id}`}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                        Back to live status
                    </Link>
                </div>
            </div>

            {!ready && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
                    The workflow is still running. This report will update automatically when the
                    agents finish.
                </div>
            )}

            <Section
                title="Plain-English summary"
                subtitle="What happened, in one paragraph"
            >
                <p className="text-sm leading-relaxed text-slate-700">{report.summary}</p>
            </Section>

            <Section
                title="Decisions & rationale"
                subtitle="Why each agent acted the way it did"
            >
                {report.decisions && report.decisions.length > 0 ? (
                    <ul className="space-y-4">
                        {report.decisions.map((d, i) => (
                            <li
                                key={i}
                                className="rounded-lg border border-slate-200 bg-slate-50/60 p-4"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-sm font-semibold text-slate-900">
                                        {d.agent === 'human_approver'
                                            ? 'Human Approver'
                                            : d.agent.replace('_', ' ')}
                                    </p>
                                    <div className="flex items-center gap-2">
                                        {d.timestamp && (
                                            <span className="text-xs text-slate-400">
                                                {new Date(d.timestamp).toLocaleTimeString()}
                                            </span>
                                        )}
                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                                                SEVERITY_STYLES[d.severity] || 'bg-slate-100 text-slate-600'
                                            }`}
                                        >
                                            {d.severity.replace('_', ' ')}
                                        </span>
                                    </div>
                                </div>
                                <p className="mt-1 text-sm font-medium text-slate-800">{d.decision}</p>
                                <p className="mt-1 text-sm leading-relaxed text-slate-600">{d.rationale}</p>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-slate-500">No decisions were recorded.</p>
                )}
            </Section>

            <div className="grid gap-6 lg:grid-cols-2">
                <Section title="Steps taken" subtitle="The agent chain, in order">
                    <ul className="space-y-3">
                        {report.steps &&
                            report.steps.map((s) => (
                                <li key={s.agent} className="text-sm">
                                    <div className="flex items-center justify-between">
                                        <span className="font-medium text-slate-800">{s.display}</span>
                                        <span
                                            className={`text-xs capitalize ${STEP_STATUS[s.status] || 'text-slate-400'}`}
                                        >
                                            {s.status}
                                        </span>
                                    </div>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        {s.task} · {s.role}
                                    </p>
                                </li>
                            ))}
                    </ul>
                </Section>

                <Section title="Execution results" subtitle="Actions taken against systems">
                    {report.execution_results && report.execution_results.length > 0 ? (
                        <ul className="space-y-3">
                            {report.execution_results.map((e, i) => (
                                <li
                                    key={i}
                                    className="rounded-lg border border-slate-200 px-3 py-2.5"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-sm font-medium text-slate-800">
                                            {e.action}
                                        </p>
                                        <span className="text-xs text-slate-400">{e.agent}</span>
                                    </div>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        {e.target && <span className="font-mono">{e.target} · </span>}
                                        {e.result}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-slate-500">No external actions were taken.</p>
                    )}
                </Section>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <Section title="Validation" subtitle="QA agent final checks">
                    {report.validation ? (
                        <div>
                            <span
                                className={`inline-block rounded-full px-3 py-1 text-xs font-medium capitalize ${
                                    report.validation.status === 'passed'
                                        ? 'bg-green-100 text-green-700'
                                        : report.validation.status === 'failed'
                                        ? 'bg-red-100 text-red-700'
                                        : 'bg-slate-100 text-slate-600'
                                }`}
                            >
                                {report.validation.status}
                            </span>
                            <ul className="mt-4 space-y-2">
                                {(report.validation.checks || []).map((c, i) => (
                                    <li key={i} className="flex items-center justify-between text-sm">
                                        <span className="text-slate-700">{c.name}</span>
                                        <span
                                            className={`capitalize ${
                                                c.result === 'passed' ? 'text-green-600' : 'text-red-600'
                                            }`}
                                        >
                                            {c.result}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : (
                        <p className="text-sm text-slate-500">Validation has not run yet.</p>
                    )}
                </Section>

                <Section title="Approval trail" subtitle="Human decisions captured on the exception path">
                    {report.approvals && report.approvals.length > 0 ? (
                        <ul className="space-y-3">
                            {report.approvals.map((a) => (
                                <li
                                    key={a.id}
                                    className="rounded-lg border border-slate-200 px-3 py-2.5"
                                >
                                    <p className="text-sm text-slate-700">{a.reason}</p>
                                    <p className="mt-1 text-xs text-slate-500">
                                        {a.agent} · status:{' '}
                                        <span className="capitalize">{a.status}</span>
                                        {a.decided_at &&
                                            ` · decided ${new Date(a.decided_at).toLocaleTimeString()}`}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-slate-500">
                            No human approvals were required for this workflow.
                        </p>
                    )}
                </Section>
            </div>
        </div>
    );
=======
export default function ReportView() {
    return <section>Final report view</section>;
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
}
