'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowRight, CheckCircle2, Plug, Timer, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { INTEGRATIONS, buildActivityFeed, tokenEstimate } from '../lib/mock';
import { duration, timeAgo } from '../lib/format';
import { workflowLabel } from '../lib/ui';
import { agentPipelineStates } from '../lib/agents';
import AgentIcon from './AgentIcon';
import AgentBadge from './AgentBadge';
import ActivityFeed from './ActivityFeed';
import CommandCenter from './CommandCenter';
import EmptyState from './EmptyState';
import PipelineFlow from './PipelineFlow';
import QuickActions from './QuickActions';
import Skeleton from './Skeleton';
import StatTile from './StatTile';
import TokenChart from './TokenChart';

const LIVE_TONE = {
    running: 'bg-accent',
    pending_approval: 'bg-warning',
};

export default function Dashboard() {
    const [records, setRecords] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        let cancelled = false;
        api.getHistory(100)
            .then((data) => {
                if (!cancelled) setRecords(data?.workflows || []);
            })
            .catch((err) => {
                if (!cancelled) setError(err.message);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const stats = useMemo(() => {
        const runs = records || [];
        const today = new Date().toDateString();
        const completedToday = runs.filter((r) => r.status === 'completed' && new Date(r.created_at).toDateString() === today).length;
        const completed = runs.filter((r) => r.status === 'completed');
        const avgMs = completed.length
            ? completed.reduce((sum, r) => sum + (new Date(r.updated_at || r.created_at) - new Date(r.created_at)), 0) / completed.length
            : 0;
        const avgSecs = Math.max(0, Math.round(avgMs / 1000));
        const active = runs.filter((r) => r.status === 'running' || r.status === 'pending_approval');
        const connected = INTEGRATIONS.filter((i) => i.status === 'connected').length;
        return { runs, completedToday, avgSecs, active, connected, tokens: tokenEstimate(runs.length) };
    }, [records]);

    // Live pipeline: the newest in-flight run drives node states; idle when quiet.
    const pipeline = useMemo(() => {
        const latest = stats.active.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))[0];
        return agentPipelineStates(latest ? latest.status : null, latest ? latest.current_agent : null).map((step) => ({
            ...step,
            state: step.state === 'upcoming' ? 'idle' : step.state,
        }));
    }, [stats.active]);

    if (!records && !error) {
        return (
            <div className="space-y-6">
                <div className="h-8 w-56"><Skeleton className="h-full" /></div>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-24" />
                    ))}
                </div>
                <Skeleton className="h-64" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Page header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="page-title">Overview</h1>
                    <p className="page-subtitle">What your agents are doing right now.</p>
                </div>
                <Link href="/trigger" className="btn-primary">
                    <Zap className="h-4 w-4" /> Start workflow
                </Link>
            </div>

            {error && (
                <div className="rounded-lg border border-warning/40 bg-warning-soft px-4 py-2.5 text-sm text-warning-dark">{error}</div>
            )}

            {/* Quick stats */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatTile label="Completed today" value={stats.completedToday} icon={CheckCircle2} />
                <StatTile label="Avg completion" value={stats.avgSecs ? `${stats.avgSecs}s` : '—'} icon={Timer} />
                <StatTile label="Tokens today" value={stats.tokens.toLocaleString()} icon={Zap} sub={`${(stats.tokens / 100000).toFixed(1)}% of daily limit`} />
                <StatTile label="Integrations" value={`${stats.connected}/${INTEGRATIONS.length}`} icon={Plug} sub="connected" />
            </div>

            {/* Visual workflow pipeline */}
            <section className="card p-5">
                <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 className="text-sm font-semibold text-ink">Workflow pipeline</h2>
                        <p className="mt-0.5 text-[11px] text-faint">
                            {stats.active.length > 0 ? 'The active run is moving through this chain' : 'All agents idle — ready to run a workflow'}
                        </p>
                    </div>
                    {stats.active.length > 0 && (
                        <Link href={`/status/${stats.active[0].id}`} className="flex items-center gap-1 text-xs font-medium text-accent-dark hover:text-accent">
                            Open live run <ArrowRight className="h-3 w-3" />
                        </Link>
                    )}
                </header>
                <PipelineFlow steps={pipeline} />
            </section>

            {/* Active runs + pending approvals */}
            <div className="grid gap-6 lg:grid-cols-5">
                <section className="card lg:col-span-3">
                    <header className="flex items-center justify-between border-b border-line px-5 py-4">
                        <h2 className="text-sm font-semibold text-ink">Active agent runs</h2>
                        <Link href="/history" className="text-xs font-medium text-accent-dark hover:text-accent">
                            View all →
                        </Link>
                    </header>
                    {stats.active.length === 0 ? (
                        <EmptyState
                            icon={Activity}
                            title="No active runs"
                            description="Trigger a workflow to watch the agents work in real time — or fire a one-click demo below."
                            action={<QuickActions />}
                        />
                    ) : (
                        <ul className="divide-y divide-line">
                            {stats.active.map((run) => {
                                const waiting = run.status === 'pending_approval';
                                return (
                                    <li key={run.id}>
                                        <Link href={`/status/${run.id}`} className="flex items-center gap-4 px-5 py-4 transition hover:bg-surface-alt/60">
                                            <span className="icon-tile icon-tile-accent relative">
                                                <AgentIcon agentId={run.current_agent || 'intake'} className="h-4 w-4" />
                                                <span
                                                    className={`absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full ${LIVE_TONE[run.status] || 'bg-accent'} ${
                                                        !waiting ? 'animate-pulse' : ''
                                                    }`}
                                                />
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-sm font-medium text-ink">{workflowLabel(run.workflow_type)}</span>
                                                <span className="mt-0.5 block font-mono text-[11px] text-faint">{run.id}</span>
                                                {run.current_agent && (
                                                    <span className="mt-1.5 block">
                                                        <AgentBadge agentId={run.current_agent} status={run.status} currentAgent={run.current_agent} />
                                                    </span>
                                                )}
                                            </span>
                                            <span className="text-right">
                                                <span className={`block text-xs font-medium ${waiting ? 'text-warning-dark' : 'text-accent-dark'}`}>
                                                    {waiting ? 'Awaiting approval' : run.current_agent ? 'Running' : 'Starting…'}
                                                </span>
                                                <span className="block font-mono text-[11px] text-faint">{duration(run.created_at)} elapsed</span>
                                            </span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>

                <div className="lg:col-span-2">
                    <CommandCenter />
                </div>
            </div>

            {/* Activity + token usage */}
            <div className="grid gap-6 lg:grid-cols-5">
                <section className="card lg:col-span-3">
                    <header className="border-b border-line px-5 py-4">
                        <h2 className="text-sm font-semibold text-ink">Recent activity</h2>
                        <p className="mt-0.5 text-[11px] text-faint">Live log of agent actions across all runs</p>
                    </header>
                    <ActivityFeed events={buildActivityFeed(stats.runs)} />
                </section>

                <section className="card lg:col-span-2">
                    <header className="border-b border-line px-5 py-4">
                        <h2 className="text-sm font-semibold text-ink">Token usage</h2>
                        <p className="mt-0.5 text-[11px] text-faint">Last 7 days · {timeAgo(new Date().toISOString())}</p>
                    </header>
                    <div className="p-5">
                        <TokenChart runCount={stats.runs.length} />
                    </div>
                </section>
            </div>
        </div>
    );
}
