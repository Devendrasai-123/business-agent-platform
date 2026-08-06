'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Loader2, ShieldAlert, X } from 'lucide-react';
import { api } from '../lib/api';
import { formatDateTime, formatMoney, timeAgo } from '../lib/format';
import { workflowLabel } from '../lib/ui';
import EmptyState from './EmptyState';

// Approval queue. Amber is reserved for this "needs a human" state and appears
// nowhere else. `highlightId` dims everything except the workflow being viewed.
export default function CommandCenter({ highlightId, onResolved, compact = false }) {
    const [approvals, setApprovals] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState({});
    const [error, setError] = useState(null);
    const [flash, setFlash] = useState('');

    const load = useCallback(async () => {
        try {
            const data = await api.getApprovals('pending');
            setApprovals(data || []);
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
            setFlash(`Approval ${decision}.`);
            onResolved?.();
            setTimeout(() => setFlash(''), 3000);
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

    const items = highlightId ? approvals.filter((a) => a.workflow_id === highlightId) : approvals;
    const hidden = highlightId ? approvals.length - items.length : 0;

    return (
        <section className="overflow-hidden rounded-xl border border-warning/30 bg-surface shadow-card">
            <header className="flex items-center justify-between border-b border-line bg-warning-soft/60 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                    <span className="icon-tile icon-tile-accent">
                        <ShieldAlert className="h-4 w-4" />
                    </span>
                    <div>
                        <h2 className="text-sm font-semibold text-ink">Pending approvals</h2>
                        {!compact && <p className="text-[11px] text-muted">A human decision is required</p>}
                    </div>
                </div>
                {items.length > 0 && (
                    <span className="rounded-full bg-warning px-2 py-0.5 text-[11px] font-semibold text-black">{items.length}</span>
                )}
            </header>

            <div className="divide-y divide-line">
                {loading && approvals.length === 0 ? (
                    <div className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-muted">
                        <Loader2 className="h-4 w-4 animate-spin text-accent" /> Checking…
                    </div>
                ) : items.length === 0 ? (
                    <EmptyState
                        icon={ShieldAlert}
                        title="Nothing needs approval"
                        description="Most workflows run fully autonomous — this queue only fills when the Decision agent escalates."
                    />
                ) : (
                    items.map((approval) => {
                        const isBusy = !!busy[approval.id];
                        return (
                            <article key={approval.id} className="px-5 py-4">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-medium text-ink">{workflowLabel(approval.workflow_type)}</span>
                                    {approval.amount != null && (
                                        <span className="font-mono text-sm font-semibold text-ink">{formatMoney(approval.amount)}</span>
                                    )}
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-muted">{approval.reason}</p>
                                <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-faint">
                                    <span>{approval.id}</span>
                                    <span>·</span>
                                    <span title={formatDateTime(approval.created_at)}>{timeAgo(approval.created_at)}</span>
                                </div>
                                <div className="mt-2.5 flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => resolve(approval.id, 'approved')}
                                        disabled={isBusy}
                                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-b from-[#3b82f6] to-[#2563eb] px-3 py-1.5 text-xs font-medium text-white shadow-[0_0_14px_rgba(59,130,246,0.35)] transition hover:brightness-110 disabled:opacity-50"
                                    >
                                        {isBusy && busy[approval.id] === 'approved' ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                            <Check className="h-3.5 w-3.5" />
                                        )}
                                        Approve
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => resolve(approval.id, 'rejected')}
                                        disabled={isBusy}
                                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted transition hover:border-line-strong hover:bg-surface-alt hover:text-ink disabled:opacity-50"
                                    >
                                        {isBusy && busy[approval.id] === 'rejected' ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                            <X className="h-3.5 w-3.5" />
                                        )}
                                        Reject
                                    </button>
                                </div>
                            </article>
                        );
                    })
                )}
            </div>

            {hidden > 0 && (
                <footer className="border-t border-line px-4 py-2 text-center text-[11px] text-faint">
                    {hidden} other pending approval{hidden === 1 ? '' : 's'} hidden on this view
                </footer>
            )}
            {flash && (
                <footer className="border-t border-line bg-success-soft px-4 py-2 text-center text-xs text-success-dark">{flash}</footer>
            )}
            {error && (
                <footer className="border-t border-line bg-danger-soft px-4 py-2 text-center text-xs text-danger-dark">{error}</footer>
            )}
        </section>
    );
}
