'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { TOKEN_LIMIT_DAILY, tokenEstimate } from '../lib/mock';

// Persistent top-bar token counter: monospace number + thin blue progress bar.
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
        <div className="text-right">
            <div className="font-mono text-xs text-muted">
                {value.toLocaleString()} <span className="text-faint">/ {TOKEN_LIMIT_DAILY.toLocaleString()} tokens today</span>
            </div>
            <div className="mt-1 h-1 w-36 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
}
