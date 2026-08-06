'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, CreditCard, Loader2, Play, UserPlus, Wallet } from 'lucide-react';
import { api } from '../lib/api';
import { getWorkflowDef, workflowDefsFromHistory } from '../lib/workflows';
import { formatMoney } from '../lib/format';

const TYPE_ICONS = { refund: CreditCard, vendor_onboarding: UserPlus, expense_approval: Wallet };

const inputClass =
    'w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-body placeholder-faint outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20';

export default function WorkflowForm() {
    const router = useRouter();
    const [defs, setDefs] = useState([]);
    const [selectedType, setSelectedType] = useState('');
    const [fields, setFields] = useState({});
    const [requestText, setRequestText] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        let cancelled = false;
        api.getWorkflows()
            .then((data) => {
                if (cancelled) return;
                setDefs(workflowDefsFromHistory((data?.workflows || []).map((w) => w.workflow_type)));
            })
            .catch(() => {
                if (!cancelled) setDefs(workflowDefsFromHistory([]));
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const selectedDef = useMemo(() => getWorkflowDef(selectedType), [selectedType]);

    const updateField = (key, value) => setFields((prev) => ({ ...prev, [key]: value }));

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!selectedType || submitting) return;
        setSubmitting(true);
        setError(null);
        try {
            const result = await api.triggerWorkflow({
                workflow_type: selectedType,
                fields,
                request: requestText.trim(),
            });
            router.push(`/status/${result.workflow_id}`);
        } catch (err) {
            setError(err.message);
            setSubmitting(false);
        }
    };

    return (
        <div className="mx-auto max-w-2xl">
            <div className="mb-6">
                <h1 className="text-2xl font-semibold tracking-tight text-ink">Start a new workflow</h1>
                <p className="mt-1 text-sm text-muted">
                    Choose a workflow type and the six-agent pipeline handles it end to end — intake to reporting.
                </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Workflow type — selectable cards */}
                <div>
                    <label className="mb-2 block text-sm font-medium text-ink">Workflow type</label>
                    <div className="grid gap-2 sm:grid-cols-3">
                        {defs.map((def) => {
                            const Icon = TYPE_ICONS[def.type] || Play;
                            const active = selectedType === def.type;
                            return (
                                <button
                                    key={def.type}
                                    type="button"
                                    onClick={() => {
                                        setSelectedType(def.type);
                                        setFields({});
                                    }}
                                    className={`flex flex-col items-start gap-2 rounded-lg border p-3.5 text-left transition ${
                                        active
                                            ? 'border-accent bg-accent-soft ring-1 ring-accent/30'
                                            : 'border-line bg-surface hover:border-line-strong'
                                    }`}
                                >
                                    <span className={`flex h-8 w-8 items-center justify-center rounded-md ${active ? 'bg-accent text-white' : 'bg-canvas text-muted ring-1 ring-line'}`}>
                                        <Icon className="h-4 w-4" />
                                    </span>
                                    <span>
                                        <span className="block text-sm font-medium text-ink">{def.label}</span>
                                        <span className="mt-0.5 block text-[11px] leading-snug text-muted">
                                            {def.autoApproveLimit != null ? `Auto-approve up to ${formatMoney(def.autoApproveLimit)}` : 'No approval gate'}
                                        </span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Dynamic fields */}
                {selectedDef && (
                    <div className="rounded-lg border border-line bg-surface p-4">
                        <h2 className="text-sm font-medium text-ink">Request details</h2>
                        <p className="mt-0.5 text-xs text-faint">Fields for {selectedDef.label}</p>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                            {selectedDef.fields.map((field) => (
                                <div key={field.key} className={field.key === 'reason' ? 'sm:col-span-2' : ''}>
                                    <label className="mb-1.5 block text-xs font-medium text-muted">
                                        {field.label}
                                        {field.required && <span className="text-accent"> *</span>}
                                    </label>
                                    <input
                                        type={field.type}
                                        required={field.required}
                                        placeholder={field.placeholder}
                                        value={fields[field.key] ?? ''}
                                        onChange={(event) => updateField(field.key, event.target.value)}
                                        className={inputClass}
                                    />
                                </div>
                            ))}
                        </div>
                        <div className="mt-4">
                            <label className="mb-1.5 block text-xs font-medium text-muted">
                                Request description <span className="font-normal text-faint">(optional)</span>
                            </label>
                            <textarea
                                rows={2}
                                placeholder="e.g. Customer wants a refund for order 12345 because the item never arrived."
                                value={requestText}
                                onChange={(event) => setRequestText(event.target.value)}
                                className={`${inputClass} resize-none`}
                            />
                        </div>
                    </div>
                )}

                {error && (
                    <div className="rounded-lg border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-danger-dark">{error}</div>
                )}

                <button
                    type="submit"
                    disabled={!selectedDef || submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {submitting ? (
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" /> Starting pipeline…
                        </>
                    ) : (
                        <>
                            <Play className="h-4 w-4" /> Start workflow
                            <ArrowRight className="h-4 w-4" />
                        </>
                    )}
                </button>
                <p className="text-center text-xs text-faint">
                    Requests above the auto-approve limit pause for a human decision instead of running automatically.
                </p>
            </form>
        </div>
    );
}
