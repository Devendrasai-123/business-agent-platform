'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Brain, Lightbulb, Loader2, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { longTermMemory } from '../../lib/mock';
import { timeAgo } from '../../lib/format';
import { workflowLabel } from '../../lib/ui';

const TYPE_LEGEND = {
    refund: 'Refund',
    vendor_onboarding: 'Vendor onboarding',
    expense_approval: 'Expense approval',
};

export default function MemoryPage() {
    const [records, setRecords] = useState([]);
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        api.getWorkflows()
            .then((data) => {
                if (!cancelled) setRecords(data?.workflows || []);
            })
            .catch(() => {})
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const memories = useMemo(() => longTermMemory(records), [records]);
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return memories;
        return memories.filter((m) => (m.summary || '').toLowerCase().includes(q) || (m.type || '').toLowerCase().includes(q) || (m.source || '').toLowerCase().includes(q));
    }, [memories, query]);

    const recentRuns = useMemo(
        () =>
            [...records]
                .sort((a, b) => (b.updated_at || b.created_at || '').localeCompare(a.updated_at || a.created_at || ''))
                .slice(0, 6),
        [records],
    );

    return (
        <div className="mx-auto max-w-5xl">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-ink">Memory</h1>
                    <p className="mt-1 text-sm text-muted">Knowledge the agents keep. Long-term memory distills lessons from every run; short-term is the live session context.</p>
                </div>
                <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search memory…"
                        className="w-64 rounded-md border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none placeholder:text-faint focus:border-accent"
                    />
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
                {/* Long-term memory */}
                <section>
                    <div className="mb-3 flex items-center justify-between">
                        <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                            <Lightbulb className="h-3.5 w-3.5 text-accent" /> Long-term memory
                        </h2>
                        <span className="text-[11px] text-faint">{filtered.length} entries</span>
                    </div>
                    {loading ? (
                        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
                            <Loader2 className="h-4 w-4 animate-spin text-accent" /> Loading…
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-line-strong py-16 text-center text-sm text-faint">
                            No memory entries match “{query}”.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filtered.map((mem) => (
                                <article key={mem.id} className="rounded-lg border border-line bg-surface p-4">
                                    <p className="text-sm leading-relaxed text-body">{mem.summary}</p>
                                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                        <span className="rounded bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent-dark">
                                            {TYPE_LEGEND[mem.type] || mem.type}
                                        </span>
                                        <span className="text-[11px] text-faint">{mem.source}</span>
                                        <span className="text-[11px] text-faint">·</span>
                                        <span className="text-[11px] text-faint">{timeAgo(mem.created_at)}</span>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>

                {/* Short-term session context */}
                <aside>
                    <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                        <Brain className="h-3.5 w-3.5 text-accent" /> Short-term session
                    </h2>
                    <div className="rounded-lg border border-line bg-surface">
                        {recentRuns.length === 0 ? (
                            <p className="px-4 py-8 text-center text-sm text-faint">No runs in this session yet.</p>
                        ) : (
                            <div className="divide-y divide-line">
                                {recentRuns.map((run) => {
                                    const fields = run.fields || {};
                                    const fieldEntries = Object.entries(fields).slice(0, 3);
                                    return (
                                        <Link key={run.id} href={run.status === 'completed' ? `/report/${run.id}` : `/status/${run.id}`} className="block px-4 py-3 transition hover:bg-canvas">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-sm font-medium text-ink">{workflowLabel(run.workflow_type)}</span>
                                                <span className="font-mono text-[10px] text-faint">{timeAgo(run.updated_at || run.created_at)}</span>
                                            </div>
                                            <div className="mt-1.5 flex flex-wrap gap-1">
                                                {fieldEntries.map(([key, value]) => (
                                                    <span key={key} className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-muted">
                                                        {key}: {String(value)}
                                                    </span>
                                                ))}
                                            </div>
                                        </Link>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                    <p className="mt-3 text-[11px] leading-relaxed text-faint">
                        Short-term context is reconstructed from the last few runs in this session — the agents use it to keep replies consistent within a conversation.
                    </p>
                </aside>
            </div>
        </div>
    );
}
