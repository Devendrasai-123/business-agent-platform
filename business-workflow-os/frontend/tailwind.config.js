/** @type {import('tailwindcss').Config} */
module.exports = {
    content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
    theme: {
        extend: {
            colors: {
                canvas: 'var(--canvas)',
                surface: 'var(--surface)',
                'surface-alt': 'var(--surface-alt)',
                ink: 'var(--ink)',
                body: 'var(--body)',
                muted: 'var(--muted)',
                faint: 'var(--faint)',
                line: 'var(--line)',
                'line-strong': 'var(--line-strong)',
                accent: 'var(--accent)',
                'accent-dark': 'var(--accent-dark)',
                'accent-soft': 'var(--accent-soft)',
                success: 'var(--success)',
                'success-dark': 'var(--success-dark)',
                'success-soft': 'var(--success-soft)',
                warning: 'var(--warning)',
                'warning-dark': 'var(--warning-dark)',
                'warning-soft': 'var(--warning-soft)',
                danger: 'var(--danger)',
                'danger-dark': 'var(--danger-dark)',
                'danger-soft': 'var(--danger-soft)',
            },
            fontFamily: {
                sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
                mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
            },
            boxShadow: {
                card: '0 4px 24px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.03)',
                'card-hover': '0 8px 32px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.04)',
                // Selected state: soft blue halo around the border, not a flat line
                selected: '0 0 0 1px rgba(59, 130, 246, 0.5), 0 0 28px rgba(59, 130, 246, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.04)',
                glow: '0 0 24px rgba(59, 130, 246, 0.4), 0 0 0 1px rgba(96, 165, 250, 0.45)',
                'glow-sm': '0 0 14px rgba(59, 130, 246, 0.35)',
            },
        },
    },
    plugins: [],
};
