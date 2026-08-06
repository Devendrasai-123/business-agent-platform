'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { api } from '../lib/api';
import { buildActivityFeed } from '../lib/mock';
import { timeAgo } from '../lib/format';
import AgentIcon from './AgentIcon';

// Notifications bell: opens a quiet dropdown panel of the most recent agent
// activity, built from real workflow step_outputs via the same feed used on
// the dashboard. Closes on outside click.

export default function Notifications() {
    const [open, setOpen] = useState(false);
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(false);
    const panelRef = useRef(null);

    useEffect(() => {
        function onPointerDown(event) {
            if (panelRef.current && !panelRef.current.contains(event.target)) setOpen(false);
        }
        document.addEventListener('pointerdown', onPointerDown);
        return () => document.removeEventListener('pointerdown', onPointerDown);
    }, []);

    const toggle = async () => {
        const next = !open;
        setOpen(next);
        if (next && events.length === 0) {
            setLoading(true);
            try {
                const data = await api.getWorkflows();
                setEvents(buildActivityFeed(data?.workflows || []).slice(0, 8));
            } catch {
                setEvents([]);
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <div className="relative" ref={panelRef}>
            <button
                type="button"
                onClick={toggle}
                aria-label="Notifications"
                className="icon-tile relative transition hover:border-line-strong hover:text-ink"
            >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent shadow-glow-sm" />
            </button>

            {open && (
                <div className="absolute right-0 top-12 z-40 w-80 animate-fade-up overflow-hidden rounded-xl border border-line bg-surface shadow-card">
                    <header className="flex items-center justify-between border-b border-line px-4 py-3">
                        <span className="text-xs font-semibold text-ink">Notifications</span>
                        <span className="text-[11px] text-faint">{events.length} recent</span>
                    </header>
                    <div className="max-h-80 overflow-y-auto divide-y divide-line">
                        {loading ? (
                            <p className="px-4 py-8 text-center text-xs text-muted">Loading…</p>
                        ) : events.length === 0 ? (
                            <p className="px-4 py-8 text-center text-xs text-muted">Nothing yet — trigger a workflow to see it here.</p>
                        ) : (
                            events.map((event) => (
                                <div key={event.id} className="flex items-start gap-2.5 px-4 py-2.5">
                                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-accent-soft text-accent-dark">
                                        {event.agentId ? <AgentIcon agentId={event.agentId} className="h-3 w-3" /> : <Bell className="h-3 w-3" />}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs leading-relaxed text-body">{event.message}</p>
                                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-faint">
                                            <span>{timeAgo(event.ts)}</span>
                                            {event.workflowId && (
                                                <Link href={`/status/${event.workflowId}`} className="font-mono text-accent hover:underline" onClick={() => setOpen(false)}>
                                                    {event.workflowId}
                                                </Link>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
