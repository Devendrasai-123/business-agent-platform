'use client';

export default function StatTile({ label, value, sub, icon: Icon }) {
    return (
        <div className="rounded-lg border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-muted">{label}</span>
                {Icon && <Icon className="h-4 w-4 text-faint" />}
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-ink">{value}</div>
            {sub && <div className="mt-1 text-xs text-faint">{sub}</div>}
        </div>
    );
}
