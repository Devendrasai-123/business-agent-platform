<<<<<<< HEAD
'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { listWorkflowTypes, triggerWorkflow } from '../lib/api';

const inputClasses =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200';

export default function WorkflowForm() {
    const router = useRouter();
    const [workflows, setWorkflows] = useState([]);
    const [selected, setSelected] = useState(null);
    const [form, setForm] = useState({});
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        listWorkflowTypes()
            .then((types) => {
                setWorkflows(types);
                if (types.length > 0) setSelected(types[0]);
            })
            .catch(() => setError('Could not load workflow types.'))
            .finally(() => setLoading(false));
    }, []);

    const handleField = useCallback(
        (key, value) => setForm((f) => ({ ...f, [key]: value })),
        []
    );

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selected || submitting) return;
        setSubmitting(true);
        setError(null);
        try {
            const missing = selected.fields.filter((f) => f.required && !form[f.key]);
            if (missing.length > 0) {
                setError(`Please fill in: ${missing.map((f) => f.label).join(', ')}`);
                setSubmitting(false);
                return;
            }
            const res = await triggerWorkflow({
                workflowName: selected.key,
                payload: form,
            });
            router.push(`/status/${res.workflow_id}`);
        } catch (err) {
            setError('Failed to trigger the workflow. Please try again.');
            setSubmitting(false);
        }
    };

    if (loading) {
        return <p className="text-sm text-slate-500">Loading workflow types…</p>;
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-xl font-semibold text-slate-900">Trigger a workflow</h1>
                <p className="mt-1 text-sm text-slate-500">
                    Pick a workflow type, fill in the request, and the agent crew runs it end to end.
                </p>
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-5">
                <div className="space-y-3 lg:col-span-3">
                    <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                        Workflow type
                    </h2>
                    {workflows.map((w) => (
                        <button
                            type="button"
                            key={w.key}
                            onClick={() => setSelected(w)}
                            className={`w-full rounded-xl border p-4 text-left transition ${
                                selected?.key === w.key
                                    ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                                    : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                        >
                            <div className="flex items-center justify-between">
                                <span className="font-medium text-slate-900">{w.name}</span>
                                <span className="text-xs text-slate-400">{w.key}</span>
                            </div>
                            <p className="mt-1 text-sm text-slate-500">{w.description}</p>
                        </button>
                    ))}
                </div>

                {selected && (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2 lg:self-start">
                        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                            Request details
                        </h2>
                        {selected.fields.map((field) => (
                            <label key={field.key} className="block">
                                <span className="mb-1 block text-sm font-medium text-slate-700">
                                    {field.label}
                                    {field.required && <span className="text-red-500"> *</span>}
                                </span>
                                {field.type === 'select' ? (
                                    <select
                                        className={inputClasses}
                                        value={form[field.key] || ''}
                                        onChange={(e) => handleField(field.key, e.target.value)}
                                    >
                                        <option value="">Select…</option>
                                        {field.options.map((opt) => (
                                            <option key={opt} value={opt}>
                                                {opt}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        className={inputClasses}
                                        type={field.type}
                                        placeholder={field.placeholder || ''}
                                        value={form[field.key] || ''}
                                        onChange={(e) => handleField(field.key, e.target.value)}
                                    />
                                )}
                            </label>
                        ))}
                        <button
                            type="submit"
                            disabled={submitting}
                            className="mt-2 w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {submitting ? 'Starting…' : 'Run workflow'}
                        </button>
                    </div>
                )}
            </form>
        </div>
    );
=======
export default function WorkflowForm() {
    return <form>Trigger workflow form</form>;
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
}
