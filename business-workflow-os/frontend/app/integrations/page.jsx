'use client';

import { useState } from 'react';
import { Plug, RefreshCw } from 'lucide-react';
import { INTEGRATIONS } from '../../lib/mock';
import IntegrationIcon from '../../components/IntegrationIcon';

export default function IntegrationsPage() {
    const [states, setStates] = useState(() => Object.fromEntries(INTEGRATIONS.map((i) => [i.id, i.status])));
    const [syncing, setSyncing] = useState({});

    const toggle = (integration) => {
        const next = states[integration.id] === 'connected' ? 'disconnected' : 'connected';
        setStates((prev) => ({ ...prev, [integration.id]: next }));
    };

    const sync = async (id) => {
        setSyncing((prev) => ({ ...prev, [id]: true }));
        await new Promise((resolve) => setTimeout(resolve, 800));
        setSyncing((prev) => ({ ...prev, [id]: false }));
    };

    return (
        <div className="mx-auto max-w-5xl">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-ink">Integrations</h1>
                    <p className="mt-1 text-sm text-muted">
                        The tool layer the agents act through — reading order data, writing records, and sending messages.
                    </p>
                </div>
                <div className="flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-1.5 text-xs text-muted">
                    <Plug className="h-3.5 w-3.5 text-accent" />
                    {Object.values(states).filter((s) => s === 'connected').length} of {INTEGRATIONS.length} connected
                </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                {INTEGRATIONS.map((integration) => {
                    const connected = states[integration.id] === 'connected';
                    return (
                        <article
                            key={integration.id}
                            className={`rounded-lg border bg-surface p-5 ${connected ? 'border-line' : 'border-dashed border-line-strong bg-canvas/40'}`}
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white">
                                    <IntegrationIcon id={integration.id} className="h-5 w-5" />
                                </div>
                                <span
                                    className={`flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                        connected ? 'bg-success-soft text-success-dark' : 'bg-faint/15 text-faint'
                                    }`}
                                >
                                    <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-success' : 'bg-faint'}`} />
                                    {connected ? 'Connected' : 'Disconnected'}
                                </span>
                            </div>

                            <h2 className="mt-3 text-sm font-semibold text-ink">{integration.name}</h2>
                            <p className="mt-1 text-xs leading-relaxed text-muted">{integration.description}</p>

                            <dl className="mt-3 space-y-1 text-xs">
                                <div className="flex justify-between gap-2">
                                    <dt className="text-faint">Detail</dt>
                                    <dd className="font-mono text-body">{integration.meta}</dd>
                                </div>
                                {connected ? (
                                    <div className="flex justify-between gap-2">
                                        <dt className="text-faint">Last synced</dt>
                                        <dd className="text-muted">{integration.lastSynced}</dd>
                                    </div>
                                ) : null}
                            </dl>

                            <div className="mt-4 flex gap-2">
                                {connected ? (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => sync(integration.id)}
                                            disabled={syncing[integration.id]}
                                            className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:bg-canvas hover:text-ink disabled:opacity-50"
                                        >
                                            <RefreshCw className={`h-3.5 w-3.5 ${syncing[integration.id] ? 'animate-spin' : ''}`} />
                                            {syncing[integration.id] ? 'Syncing…' : 'Sync now'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => toggle(integration)}
                                            className="flex-1 rounded-md border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:border-danger/40 hover:text-danger-dark"
                                        >
                                            Disconnect
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => toggle(integration)}
                                        className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white transition hover:bg-accent-dark"
                                    >
                                        <Plug className="h-3.5 w-3.5" /> Reconnect
                                    </button>
                                )}
                            </div>
                        </article>
                    );
                })}
            </div>

            <p className="mt-6 text-[11px] text-faint">
                Google Sheets and Docs power the Reporting agent’s outputs; WhatsApp and Gmail are how the Intake agent reaches customers.
            </p>
        </div>
    );
}
