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
                card: '0 1px 2px rgba(16, 16, 20, 0.04)',
            },
        },
    },
    plugins: [],
};
