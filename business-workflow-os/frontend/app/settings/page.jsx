'use client';

import { useState } from 'react';
import { Bell, KeyRound, ShieldCheck, SlidersHorizontal, User } from 'lucide-react';
import { TOKEN_LIMIT_DAILY } from '../../lib/mock';
import IntegrationIcon from '../../components/IntegrationIcon';
import Modal from '../../components/Modal';

function Field({ label, value }) {
    return (
        <label className="block">
            <span className="text-xs font-medium text-muted">{label}</span>
            <input type="text" defaultValue={value} className="input mt-1.5" />
        </label>
    );
}

const CONNECTOR_STATUS = [
    { id: 'whatsapp', name: 'WhatsApp', keys: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_WHATSAPP_NUMBER'], healthy: true },
    { id: 'gmail', name: 'Gmail / SMTP', keys: ['GMAIL_ADDRESS', 'GMAIL_APP_PASSWORD'], healthy: false },
    { id: 'sheets', name: 'Google Sheets', keys: ['GOOGLE_SHEETS_CREDENTIALS_PATH', 'GOOGLE_SHEET_ID'], healthy: true },
    { id: 'docs', name: 'Google Docs', keys: ['GOOGLE_DOC_ID', 'GOOGLE_CREDENTIALS_JSON'], healthy: true },
];

export default function SettingsPage() {
    const [notifyApprovals, setNotifyApprovals] = useState(true);
    const [notifyFailures, setNotifyFailures] = useState(true);
    const [notifyDigest, setNotifyDigest] = useState(false);
    const [tokenAlert, setTokenAlert] = useState('80');
    const [saved, setSaved] = useState(false);
    const [oauthOpen, setOauthOpen] = useState(false);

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
        <div className="mx-auto max-w-2xl space-y-8">
            <div>
                <h1 className="page-title">Settings</h1>
                <p className="page-subtitle">Your workspace, notification, and budget preferences.</p>
            </div>

            {saved && <div className="rounded-lg border border-success/40 bg-success-soft px-4 py-2.5 text-sm text-success-dark">Settings saved.</div>}

            {/* Account */}
            <section className="card p-6">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-faint">
                    <User className="h-3.5 w-3.5 text-accent" /> Account
                </h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <Field label="Owner name" value="Jordan Lee" />
                    <Field label="Company" value="Nimbus Goods Inc." />
                    <Field label="Email" value="jordan@nimbusgoods.com" />
                    <Field label="Workspace" value="Nimbus — Operations" />
                </div>
            </section>

            {/* Token budget */}
            <section className="card p-6">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-faint">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-accent" /> Token budget
                </h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <label className="block">
                        <span className="text-xs font-medium text-muted">Daily limit</span>
                        <div className="input mt-1.5 font-mono text-ink">{TOKEN_LIMIT_DAILY.toLocaleString()}</div>
                    </label>
                    <label className="block">
                        <span className="text-xs font-medium text-muted">Alert me at</span>
                        <select
                            value={tokenAlert}
                            onChange={(e) => setTokenAlert(e.target.value)}
                            className="select mt-1.5"
                        >
                            <option value="60">60% of daily limit</option>
                            <option value="80">80% of daily limit</option>
                            <option value="100">When the limit is reached</option>
                        </select>
                    </label>
                </div>
            </section>

            {/* Notifications */}
            <section className="card p-6">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-faint">
                    <Bell className="h-3.5 w-3.5 text-accent" /> Notifications
                </h2>
                <div className="mt-5 space-y-4">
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
            <section className="card p-6">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-faint">
                    <KeyRound className="h-3.5 w-3.5 text-accent" /> Integrations
                </h2>
                <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                    <ShieldCheck className="h-4 w-4 text-success" /> Gmail needs re-authentication. Other tools are healthy.
                </p>
                <button type="button" className="btn-ghost mt-4" onClick={() => setOauthOpen(true)}>
                    <KeyRound className="h-4 w-4" /> Manage OAuth connections
                </button>
            </section>

            <div className="flex justify-end">
                <button type="button" onClick={save} className="btn-primary px-6">
                    Save changes
                </button>
            </div>

            {/* OAuth connection status */}
            <Modal
                open={oauthOpen}
                onClose={() => setOauthOpen(false)}
                title="Connector credentials"
                subtitle="Where each tool reads its configuration from — never shown on screen, only the keys and health."
            >
                <div className="divide-y divide-line">
                    {CONNECTOR_STATUS.map((conn) => (
                        <div key={conn.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                            <span className="icon-tile mt-0.5 h-9 w-9 rounded-xl bg-surface-alt">
                                <IntegrationIcon id={conn.id} className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-medium text-ink">{conn.name}</span>
                                    <span
                                        className={`flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                            conn.healthy ? 'bg-success-soft text-success-dark' : 'bg-warning-soft text-warning-dark'
                                        }`}
                                    >
                                        <span className={`h-1.5 w-1.5 rounded-full ${conn.healthy ? 'bg-success shadow-[0_0_8px_rgba(16,185,129,0.6)]' : 'bg-warning shadow-[0_0_8px_rgba(245,158,11,0.6)]'}`} />
                                        {conn.healthy ? 'Healthy' : 'Action needed'}
                                    </span>
                                </div>
                                <p className="mt-1 font-mono text-[11px] leading-relaxed text-faint">{conn.keys.join(' · ')}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </Modal>
        </div>
    );
}
