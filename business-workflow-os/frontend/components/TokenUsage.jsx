'use client';

import { useEffect, useState } from 'react';
import { Cpu } from 'lucide-react';
import { api } from '../lib/api';
import { TOKEN_LIMIT_DAILY, tokenEstimate } from '../lib/mock';

// Signature top-bar token counter: a pill container with a thick glowing
// progress bar — the usage state of the platform at a glance.
export default function TokenUsage() {
    const [used, setUsed] = useState(null);

    useEffect(() => {
        let cancelled = false;
        api.getHistory(200)
            .then((data) => {
                if (!cancelled) setUsed(tokenEstimate((data?.workflows || []).length));
            })
            .catch(() => {
                if (!cancelled) setUsed(tokenEstimate(0));
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const value = used ?? 0;
    const pct = Math.min(100, Math.round((value / TOKEN_LIMIT_DAILY) * 100));

    return (
        <div className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3.5 py-2 shadow-card">
            <span className="icon-tile-accent icon-tile">
                <Cpu className="h-4 w-4" />
            </span>
            <div className="min-w-0">
                <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-sm font-semibold text-ink">{value.toLocaleString()}</span>
                    <span className="font-mono text-[11px] text-faint">/ {TOKEN_LIMIT_DAILY.toLocaleString()}</span>
                </div>
                <div className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-line">
                    <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, background: 'linear-gradient(90deg, #2563eb, #60a5fa)', boxShadow: '0 0 10px rgba(59, 130, 246, 0.6)' }}
                    />
                </div>
            </div>
        </div>
    );
}
