'use client';

export default function StatTile({ label, value, sub, icon: Icon }) {
    return (
        <div className="card p-5 transition-shadow duration-300 hover:shadow-card-hover">
            <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wider text-faint">{label}</span>
                {Icon && (
                    <span className="icon-tile icon-tile-accent">
                        <Icon className="h-4 w-4" />
                    </span>
                )}
            </div>
            <div className="mt-3 font-mono text-3xl font-semibold tracking-[-0.02em] text-ink">{value}</div>
            {sub && <div className="mt-1.5 text-xs text-faint">{sub}</div>}
        </div>
    );
}
