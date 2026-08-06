// Renders a value as readable, syntax-shaded JSON (or plain text if it is not
// valid JSON). Used by the audit trail so judges can read exactly what each
// agent produced.

function stringify(value) {
    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (trimmed === '') return value;
        try {
            return JSON.stringify(JSON.parse(trimmed), null, 2);
        } catch {
            return value;
        }
    }
    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return String(value);
    }
}

export default function JsonBlock({ value, maxHeight = 'max-h-96' }) {
    const text = stringify(value);
    return (
        <pre className={`${maxHeight} overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-canvas p-3 font-mono text-xs leading-relaxed text-body`}>
            {text}
        </pre>
    );
}
