'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CreditCard, Loader2, Play, UserPlus, Wallet } from 'lucide-react';
import { api } from '../lib/api';

// One-click demo presets. Each button fires a real workflow run against the
// backend with sensible fields and lands the user on the live status page —
// the fastest way to see the agent pipeline in action from an empty view.

const PRESETS = [
    {
        key: 'refund',
        label: 'Process a refund',
        sub: 'Auto-approves ($25 < $100 limit)',
        icon: CreditCard,
        payload: { workflow_type: 'refund', fields: { order_id: '12345', customer: 'Jane Doe', reason: 'item not received', amount: '25.00' } },
    },
    {
        key: 'vendor',
        label: 'Onboard a vendor',
        sub: 'No approval gate',
        icon: UserPlus,
        payload: { workflow_type: 'vendor_onboarding', fields: { vendor_name: 'Acme Supplies Inc', details: 'Tier 1 supplier, net-30 terms' } },
    },
    {
        key: 'expense',
        label: 'Approve an expense',
        sub: 'Auto-approves ($150 < $500 limit)',
        icon: Wallet,
        payload: { workflow_type: 'expense_approval', fields: { expense_id: 'EXP-0001', employee: 'Sam Lee', amount: '150.00' } },
    },
];

export default function QuickActions({ label = 'Run a demo workflow' }) {
    const router = useRouter();
    const [busy, setBusy] = useState('');
    const [error, setError] = useState(null);

    const run = async (preset) => {
        if (busy) return;
        setBusy(preset.key);
        setError(null);
        try {
            const result = await api.triggerWorkflow(preset.payload);
            router.push(`/status/${result.workflow_id}`);
        } catch (err) {
            setError(err.message);
            setBusy('');
        }
    };

    return (
        <div>
            <p className="mb-2.5 text-xs font-medium text-muted">{label}</p>
            <div className="flex flex-wrap gap-2">
                {PRESETS.map((preset) => {
                    const isBusy = busy === preset.key;
                    return (
                        <button
                            key={preset.key}
                            type="button"
                            onClick={() => run(preset)}
                            disabled={!!busy && !isBusy}
                            className="btn-ghost items-start px-3.5 py-2.5 text-left"
                        >
                            {isBusy ? (
                                <Loader2 className="mt-0.5 h-4 w-4 animate-spin text-accent" />
                            ) : (
                                <preset.icon className="mt-0.5 h-4 w-4 text-accent-dark" />
                            )}
                            <span>
                                <span className="block text-xs font-medium text-ink">{preset.label}</span>
                                <span className="block text-[10px] font-normal text-faint">{preset.sub}</span>
                            </span>
                        </button>
                    );
                })}
            </div>
            {error && <p className="mt-2 text-xs text-danger-dark">{error}</p>}
        </div>
    );
}
