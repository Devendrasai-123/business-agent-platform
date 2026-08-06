'use client';

// Consistent empty-state treatment: a quiet line icon + friendly text.
export default function EmptyState({ icon: Icon, title, description, action }) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            {Icon && (
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-alt text-muted shadow-card">
                    <Icon className="h-5 w-5" />
                </span>
            )}
            <h3 className="mt-3 text-sm font-medium text-ink">{title}</h3>
            {description && <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{description}</p>}
            {action}
        </div>
    );
}
