'use client';

import Link from 'next/link';
import { MessageSquareWarning, RefreshCw, Workflow } from 'lucide-react';
import { timeAgo } from '../lib/format';
import AgentIcon from './AgentIcon';

const KIND_STYLE = {
    agent: 'text-body',
    approval: 'text-warning-dark',
    integration: 'text-accent-dark',
};

// Clean terminal-style feed of recent agent actions. Every entry links back
// to the workflow that produced it.
export default function ActivityFeed({ events }) {
    if (!events || events.length === 0) {
        return <p className="px-4 py-8 text-center text-sm text-muted">No activity yet.</p>;
    }
    return (
        <ul className="divide-y divide-line">
            {events.map((event) => (
                <li key={event.id} className="flex items-start gap-3 px-4 py-2.5">
                    <span className="mt-0.5 font-mono text-[11px] text-faint">{timeAgo(event.ts)}</span>
                    <span className="mt-0.5 shrink-0">
                        {event.agentId ? (
                            <span className="flex h-5 w-5 items-center justify-center rounded bg-accent-soft text-accent-dark">
                                <AgentIcon agentId={event.agentId} className="h-3 w-3" />
                            </span>
                        ) : (
                            <span className="flex h-5 w-5 items-center justify-center rounded bg-line text-muted">
                                <RefreshCw className="h-3 w-3" />
                            </span>
                        )}
                    </span>
                    <span className={`min-w-0 text-xs leading-relaxed ${KIND_STYLE[event.kind] || 'text-body'}`}>
                        {event.retry && (
                            <span className="mr-1 inline-block rounded bg-warning-soft px-1 py-0.5 text-[10px] font-medium text-warning-dark">
                                retry
                            </span>
                        )}
                        {event.message}
                        {event.workflowId && (
                            <Link
                                href={`/status/${event.workflowId}`}
                                className="ml-1.5 inline-flex items-center gap-1 font-mono text-[11px] text-accent hover:underline"
                            >
                                <Workflow className="h-3 w-3" />
                                {event.workflowId}
                            </Link>
                        )}
                        {event.kind === 'approval' && <MessageSquareWarning className="ml-1 inline h-3 w-3 text-warning" />}
                    </span>
                </li>
            ))}
        </ul>
    );
}
