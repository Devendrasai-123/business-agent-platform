'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronDown, ExternalLink, Loader2, ShieldAlert, X } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDateTime, formatMoney, timeAgo } from '../../lib/format';
import { workflowLabel } from '../../lib/ui';
import EmptyState from '../../components/EmptyState';

export default function ApprovalsPage() {
    const [pending, setPending] = useState([]);
    const [resolved, setResolved] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState({});
    const [error, setError] = useState(null);

    const load = useCallback(async () => {
        try {
            const [pendingData, approvedData, rejectedData] = await Promise.all([
                api.getApprovals('pending'),
                api.getApprovals('approved'),
                api.getApprovals('rejected'),
            ]);
            setPending(pendingData || []);
            setResolved([...(approvedData || []), ...(rejectedData || [])].sort((a, b) => (b.resolved_at || '').localeCompare(a.resolved_at || '')));
            setError(null);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
        const timer = setInterval(load, 4000);
        return () => clearInterval(timer);
    }, [load]);

    const resolve = async (id, decision) => {
        if (busy[id]) return;
        setBusy((prev) => ({ ...prev, [id]: decision }));
        try {
            await api.resolveApproval(id, decision, 'human');
            await load();
        } catch (err) {
            setError(err.message);
            await load();
        } finally {
            setBusy((prev) => {
                const next = { ...prev };
                delete next[id];
                return next;
            });
        }
    };

    const renderItem = (approval, withActions) => {
        const isBusy = !!busy[approval.id];
        return (
            <article key={approval.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                        <span className={`flex h-8 w-8 items-center justify-center rounded ${withActions ? 'bg-warning-soft text-warning-dark' : approval.status === 'approved' ? 'bg-success-soft text-success-dark' : 'bg-danger-soft text-danger-dark'}`}>
                            {withActions ? <ShieldAlert className="h-4 w-4" /> : approval.status === 'approved' ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                        </span>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-ink">{workflowLabel(approval.workflow_type)}</span>
                                {approval.amount != null && <span className="font-mono text-sm font-semibold text-ink">{formatMoney(approval.amount)}</span>}
                            </div>
                            {approval.requested_action && <p className="text-xs text-muted">{approval.requested_action}</p>}
                        </div>
                    </div>
                    <Link href={`/status/${approval.workflow_id}`} className="flex items-center gap-1 text-xs font-medium text-accent-dark hover:underline">
                        Run <ExternalLink className="h-3 w-3" />
                    </Link>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-body">{approval.reason}</p>

                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-faint">
                    <span>{approval.id}</span>
                    <span>·</span>
                    <span title={formatDateTime(approval.created_at)}>requested {timeAgo(approval.created_at)}</span>
                    {approval.resolved_at && (
                        <>
                            <span>·</span>
                            <span title={formatDateTime(approval.resolved_at)}>
                                resolved {timeAgo(approval.resolved_at)} by {approval.resolved_by || 'human'}
                            </span>
                        </>
                    )}
                </div>

                {withActions && (
                    <div className="mt-3 flex gap-2">
                        <button
                            type="button"
                            onClick={() => resolve(approval.id, 'approved')}
                            disabled={isBusy}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-b from-[#3b82f6] to-[#2563eb] px-3 py-2 text-xs font-medium text-white shadow-[0_0_14px_rgba(59,130,246,0.35)] transition hover:brightness-110 disabled:opacity-50"
                        >
                            {isBusy && busy[approval.id] === 'approved' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                            Approve
                        </button>
                        <button
                            type="button"
                            onClick={() => resolve(approval.id, 'rejected')}
                            disabled={isBusy}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-muted transition hover:border-line-strong hover:bg-surface-alt hover:text-ink disabled:opacity-50"
                        >
                            {isBusy && busy[approval.id] === 'rejected' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                            Reject
                        </button>
                    </div>
                )}
            </article>
        );
    };

    return (
        <div className="mx-auto max-w-3xl space-y-8">
            <div>
                <h1 className="page-title">Command Center</h1>
                <p className="page-subtitle">
                    Human checkpoints. When the Decision agent escalates — refunds over policy, new vendors, expense caps — the run pauses here until you decide.
                </p>
            </div>

            {error && (
                <div className="rounded-lg border border-danger/40 bg-danger-soft px-4 py-2.5 text-sm text-danger-dark">{error}</div>
            )}

            {/* Pending */}
            <section className="overflow-hidden rounded-xl border border-warning/30 bg-surface shadow-card">
                <header className="flex items-center justify-between border-b border-line bg-warning-soft/60 px-5 py-4">
                    <div className="flex items-center gap-2.5">
                        <span className="icon-tile icon-tile-accent">
                            <ShieldAlert className="h-4 w-4" />
                        </span>
                        <h2 className="text-sm font-semibold text-ink">Pending approval</h2>
                    </div>
                    <span className="rounded-full bg-warning px-2 py-0.5 text-[11px] font-semibold text-black">{pending.length}</span>
                </header>
                <div className="divide-y divide-line">
                    {loading && pending.length === 0 ? (
                        <div className="flex items-center justify-center gap-2 px-5 py-10 text-sm text-muted">
                            <Loader2 className="h-4 w-4 animate-spin text-accent" /> Checking…
                        </div>
                    ) : pending.length === 0 ? (
                        <EmptyState
                            icon={ShieldAlert}
                            title="Nothing needs approval"
                            description="Most workflows run fully autonomous — this queue only fills when the Decision agent escalates."
                        />
                    ) : (
                        pending.map((a) => renderItem(a, true))
                    )}
                </div>
            </section>

            {/* Resolved */}
            <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
                <header className="flex items-center justify-between border-b border-line px-5 py-4">
                    <h2 className="text-sm font-semibold text-ink">Resolved</h2>
                    <span className="text-[11px] text-faint">{resolved.length} total</span>
                </header>
                {loading && resolved.length === 0 ? (
                    <div className="px-5 py-8 text-center text-sm text-muted">Loading…</div>
                ) : resolved.length === 0 ? (
                    <EmptyState icon={ChevronDown} title="No resolved approvals" description="Approvals you decide on will appear here." />
                ) : (
                    <div className="divide-y divide-line">
                        {resolved.map((a) => renderItem(a, false))}
                    </div>
                )}
            </section>
        </div>
    );
}
