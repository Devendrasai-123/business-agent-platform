'use client';

import { useState } from 'react';
import { Bell, KeyRound, ShieldCheck, SlidersHorizontal, User } from 'lucide-react';
import { TOKEN_LIMIT_DAILY } from '../../lib/mock';

function Field({ label, value }) {
    return (
        <label className="block">
            <span className="text-xs font-medium text-muted">{label}</span>
            <input
                type="text"
                defaultValue={value}
                className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            />
        </label>
    );
}

export default function SettingsPage() {
    const [notifyApprovals, setNotifyApprovals] = useState(true);
    const [notifyFailures, setNotifyFailures] = useState(true);
    const [notifyDigest, setNotifyDigest] = useState(false);
    const [tokenAlert, setTokenAlert] = useState('80');
    const [saved, setSaved] = useState(false);

    const save = () => {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
    };

    const toggles = [
        { key: 'notifyApprovals', label: 'New approval requests', sub: 'Notify me the moment a run pauses for a human decision.', value: notifyApprovals, set: setNotifyApprovals },
        { key: 'notifyFailures', label: 'Workflow failures', sub: 'Email me when a run fails after retries.', value: notifyFailures, set: setNotifyFailures },
        { key: 'notifyDigest', label: 'Daily digest', sub: 'A morning summary of yesterday’s runs and token spend.', value: notifyDigest, set: setNotifyDigest },
    ];

    return (
        <div className="mx-auto max-w-2xl space-y-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-ink">Settings</h1>
                <p className="mt-1 text-sm text-muted">Your workspace, notification, and budget preferences.</p>
            </div>

            {saved && <div className="rounded-lg border border-success/40 bg-success-soft px-4 py-2.5 text-sm text-success-dark">Settings saved.</div>}

            {/* Account */}
            <section className="rounded-lg border border-line bg-surface p-5">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                    <User className="h-3.5 w-3.5 text-accent" /> Account
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Field label="Owner name" value="Jordan Lee" />
                    <Field label="Company" value="Nimbus Goods Inc." />
                    <Field label="Email" value="jordan@nimbusgoods.com" />
                    <Field label="Workspace" value="Nimbus — Operations" />
                </div>
            </section>

            {/* Token budget */}
            <section className="rounded-lg border border-line bg-surface p-5">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-accent" /> Token budget
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <label className="block">
                        <span className="text-xs font-medium text-muted">Daily limit</span>
                        <div className="mt-1 rounded-md border border-line bg-canvas px-3 py-2 font-mono text-sm text-ink">
                            {TOKEN_LIMIT_DAILY.toLocaleString()}
                        </div>
                    </label>
                    <label className="block">
                        <span className="text-xs font-medium text-muted">Alert me at</span>
                        <select
                            value={tokenAlert}
                            onChange={(e) => setTokenAlert(e.target.value)}
                            className="mt-1 w-full rounded-md border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent"
                        >
                            <option value="60">60% of daily limit</option>
                            <option value="80">80% of daily limit</option>
                            <option value="100">When the limit is reached</option>
                        </select>
                    </label>
                </div>
            </section>

            {/* Notifications */}
            <section className="rounded-lg border border-line bg-surface p-5">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                    <Bell className="h-3.5 w-3.5 text-accent" /> Notifications
                </h2>
                <div className="mt-4 space-y-3">
                    {toggles.map((t) => (
                        <label key={t.key} className="flex items-center justify-between gap-4">
                            <span>
                                <span className="block text-sm font-medium text-ink">{t.label}</span>
                                <span className="block text-xs text-muted">{t.sub}</span>
                            </span>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={t.value}
                                onClick={() => t.set((v) => !v)}
                                className={`relative h-6 w-11 shrink-0 rounded-full transition ${t.value ? 'bg-accent' : 'bg-line-strong'}`}
                            >
                                <span
                                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition ${t.value ? 'left-[calc(100%-1.375rem)]' : 'left-0.5'}`}
                                />
                            </button>
                        </label>
                    ))}
                </div>
            </section>

            {/* Credentials */}
            <section className="rounded-lg border border-line bg-surface p-5">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                    <KeyRound className="h-3.5 w-3.5 text-accent" /> Integrations
                </h2>
                <p className="mt-2 flex items-center gap-2 text-sm text-muted">
                    <ShieldCheck className="h-4 w-4 text-success" /> Gmail needs re-authentication. Other tools are healthy.
                </p>
                <button
                    type="button"
                    className="mt-3 rounded-md border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:border-accent hover:text-accent-dark"
                >
                    Manage OAuth connections
                </button>
            </section>

            <div className="flex justify-end">
                <button
                    type="button"
                    onClick={save}
                    className="rounded-md bg-accent px-5 py-2 text-sm font-medium text-white transition hover:bg-accent-dark"
                >
                    Save changes
                </button>
            </div>
        </div>
    );
}
