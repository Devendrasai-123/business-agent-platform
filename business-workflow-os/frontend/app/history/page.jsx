'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2, History as HistoryIcon } from 'lucide-react';
import { api } from '../../lib/api';
import { getWorkflowDef } from '../../lib/workflows';
import { formatDateTime, timeAgo } from '../../lib/format';
import { statusLabel } from '../../lib/ui';
import EmptyState from '../../components/EmptyState';
import QuickActions from '../../components/QuickActions';
import StatusBadge from '../../components/StatusBadge';

const FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'completed', label: 'Completed' },
    { key: 'failed', label: 'Failed' },
    { key: 'running', label: 'Running' },
    { key: 'pending_approval', label: 'Awaiting approval' },
];

export default function HistoryPage() {
    const [runs, setRuns] = useState([]);
    const [filter, setFilter] = useState('all');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let cancelled = false;
        async function load() {
            try {
                const data = await api.getHistory(100);
                if (!cancelled) setRuns(data?.workflows || []);
            } catch (err) {
                if (!cancelled) setError(err.message);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }
        load();
        return () => {
            cancelled = true;
        };
    }, []);

    const filtered = useMemo(() => (filter === 'all' ? runs : runs.filter((r) => r.status === filter)), [runs, filter]);

    const linkFor = (run) => (run.status === 'completed' ? `/report/${run.id}` : `/status/${run.id}`);

    return (
        <div className="mx-auto max-w-4xl">
            <div className="mb-8">
                <h1 className="page-title">Workflow history</h1>
                <p className="page-subtitle">Every run the platform has executed, newest first.</p>
            </div>

            <div className="mb-5 flex flex-wrap gap-2">
                {FILTERS.map((f) => (
                    <button
                        key={f.key}
                        type="button"
                        onClick={() => setFilter(f.key)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                            filter === f.key ? 'btn-primary' : 'border border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                        }`}
                    >
                        {f.label}
                        {f.key !== 'all' && <span className="ml-1 opacity-60">{runs.filter((r) => r.status === f.key).length}</span>}
                    </button>
                ))}
            </div>

            {error && <div className="rounded-lg border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-danger-dark">{error}</div>}

            {loading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
                    <Loader2 className="h-4 w-4 animate-spin text-accent" /> Loading…
                </div>
            ) : filtered.length === 0 ? (
                <div className="card">
                    <EmptyState
                        icon={HistoryIcon}
                        title={filter === 'all' ? 'No workflow runs yet' : 'No runs match this filter'}
                        description={
                            filter === 'all'
                                ? 'Every run the platform executes will land here. Fire a one-click demo to populate the history.'
                                : 'Try a different filter — or run a demo workflow to see results.'
                        }
                        action={<QuickActions />}
                    />
                </div>
            ) : (
                <div className="card overflow-hidden">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-faint">
                                <th className="px-5 py-3.5 font-medium">Workflow</th>
                                <th className="hidden px-4 py-3.5 font-medium sm:table-cell">Workflow ID</th>
                                <th className="px-4 py-3.5 font-medium">Status</th>
                                <th className="px-4 py-3.5 font-medium">Started</th>
                                <th className="px-4 py-3.5" />
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                            {filtered.map((run) => {
                                const def = getWorkflowDef(run.workflow_type);
                                return (
                                    <tr key={run.id} className="group transition hover:bg-surface-alt/50">
                                        <td className="px-5 py-4">
                                            <Link href={linkFor(run)} className="font-medium text-ink group-hover:text-accent-dark">
                                                {def?.label || run.workflow_type || 'Workflow'}
                                            </Link>
                                        </td>
                                        <td className="hidden px-4 py-4 font-mono text-xs text-faint sm:table-cell">{run.id}</td>
                                        <td className="px-4 py-4">
                                            <StatusBadge status={run.status} label={statusLabel(run.status)} />
                                        </td>
                                        <td className="px-4 py-4 text-muted" title={formatDateTime(run.created_at)}>
                                            {timeAgo(run.created_at)}
                                        </td>
                                        <td className="px-4 py-4 text-right">
                                            <Link
                                                href={linkFor(run)}
                                                className="inline-flex items-center gap-1 text-xs font-medium text-faint transition group-hover:text-accent-dark"
                                            >
                                                Open <ArrowRight className="h-3 w-3" />
                                            </Link>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
