'use client';

// Consistent empty-state treatment: a quiet line icon + friendly text.
export default function EmptyState({ icon: Icon, title, description, action }) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            {Icon && (
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-canvas ring-1 ring-line">
                    <Icon className="h-5 w-5 text-faint" />
                </span>
            )}
            <h3 className="mt-3 text-sm font-medium text-ink">{title}</h3>
            {description && <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{description}</p>}
            {action}
        </div>
    );
}
