'use client';

import { X } from 'lucide-react';

// Reusable modal dialog: dimmed backdrop + centered elevated card with a
// header (title + close) and optional footer. Styled with the same design
// tokens as the rest of the app.

export default function Modal({ open, onClose, title, subtitle, children, footer, size = 'max-w-lg' }) {
    if (!open) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className={`relative w-full ${size} animate-fade-up card p-6`}
            >
                <header className="flex items-start justify-between gap-4">
                    <div>
                        <h3 className="text-base font-semibold tracking-[-0.01em] text-ink">{title}</h3>
                        {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close dialog"
                        className="icon-tile transition hover:border-line-strong hover:text-ink"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </header>

                <div className="mt-5">{children}</div>

                {footer && <footer className="mt-6 border-t border-line pt-4">{footer}</footer>}
            </div>
        </div>
    );
}
