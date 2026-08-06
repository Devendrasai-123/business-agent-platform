'use client';

import { useEffect, useState } from 'react';
import { RadioTower } from 'lucide-react';
import { api } from '../lib/api';

// Subtle top-bar health indicator. Pings GET /health on an interval and folds
// the result into a quiet pill — Connected / Connecting / Offline — instead of
// an intrusive full-screen banner. An expanding halo ring keeps it alive
// without flashing.

const STATES = {
    connecting: {
        label: 'Connecting',
        dot: 'bg-warning',
        ring: 'bg-warning/30',
        text: 'text-warning-dark',
        glow: 'shadow-[0_0_10px_rgba(245,158,11,0.45)]',
    },
    connected: {
        label: 'Connected',
        dot: 'bg-success',
        ring: 'bg-success/30',
        text: 'text-success-dark',
        glow: 'shadow-[0_0_10px_rgba(16,185,129,0.5)]',
    },
    offline: {
        label: 'Offline',
        dot: 'bg-danger',
        ring: 'bg-danger/30',
        text: 'text-danger-dark',
        glow: '',
    },
};

export default function HealthPill({ intervalMs = 10000 }) {
    const [state, setState] = useState('connecting');
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        let cancelled = false;
        async function ping() {
            try {
                const data = await api.getHealth();
                if (!cancelled) setState(data?.status === 'ok' ? 'connected' : 'offline');
            } catch {
                if (!cancelled) setState('offline');
            }
        }
        ping();
        const timer = setInterval(ping, intervalMs);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [intervalMs, retry]);

    const s = STATES[state];

    return (
        <button
            type="button"
            onClick={() => setRetry((r) => r + 1)}
            title="Backend API connectivity — click to re-check"
            className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-medium text-muted shadow-card transition hover:border-line-strong hover:text-ink"
        >
            <span className="relative flex h-2 w-2">
                {state !== 'offline' && <span className={`absolute inline-flex h-full w-full animate-ping-slow rounded-full ${s.ring}`} />}
                <span className={`relative inline-flex h-2 w-2 rounded-full ${s.dot} ${s.glow}`} />
            </span>
            <span className={s.text}>{s.label}</span>
            <RadioTower className="h-3 w-3 text-faint" />
        </button>
    );
}
