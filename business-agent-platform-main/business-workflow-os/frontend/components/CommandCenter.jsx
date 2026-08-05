<<<<<<< HEAD
'use client';

const DECISION_BADGES = {
    approved: 'bg-green-100 text-green-700',
    rejected: 'bg-red-100 text-red-700',
    pending: 'bg-amber-100 text-amber-700',
};

export default function CommandCenter({ approvals = [], onResolve, resolvingId = null }) {
    return (
        <section className="rounded-xl border border-slate-200 bg-white">
            <header className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                <div className="flex items-center gap-2">
                    <span className="flex h-2 w-2 rounded-full bg-amber-500" />
                    <h2 className="text-sm font-semibold text-slate-900">Command Center</h2>
                </div>
                <span className="text-xs text-slate-500">Human approvals · exception path</span>
            </header>

            <div className="p-5">
                {approvals.length === 0 ? (
                    <p className="text-sm text-slate-500">
                        No pending approvals. All exceptions are being handled automatically by the
                        agents.
                    </p>
                ) : (
                    <ul className="space-y-4">
                        {approvals.map((a) => (
                            <li
                                key={a.id}
                                className="rounded-lg border border-amber-200 bg-amber-50/50 p-4"
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium text-slate-900">
                                            {a.workflow_label}
                                            <span className="ml-2 font-normal text-slate-500">
                                                {a.workflow_id}
                                            </span>
                                        </p>
                                        <p className="mt-1 text-sm text-slate-700">{a.reason}</p>
                                        {a.request_summary && (
                                            <p className="mt-1 text-xs text-slate-500">
                                                {a.request_summary}
                                            </p>
                                        )}
                                        <p className="mt-2 text-xs text-slate-500">
                                            Raised by {a.agent} · task:{a.task}
                                        </p>
                                    </div>
                                    {a.status !== 'pending' ? (
                                        <span
                                            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium capitalize ${DECISION_BADGES[a.status]}`}
                                        >
                                            {a.status}
                                        </span>
                                    ) : (
                                        <div className="flex shrink-0 gap-2">
                                            <button
                                                onClick={() => onResolve(a.id, 'approved')}
                                                disabled={resolvingId === a.id}
                                                className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-500 disabled:opacity-50"
                                            >
                                                Approve
                                            </button>
                                            <button
                                                onClick={() => onResolve(a.id, 'rejected')}
                                                disabled={resolvingId === a.id}
                                                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-50"
                                            >
                                                Reject
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
=======
export default function CommandCenter() {
    return <section>Human approval panel</section>;
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
}
