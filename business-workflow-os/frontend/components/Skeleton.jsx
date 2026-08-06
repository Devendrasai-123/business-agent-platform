// Dark-gray pulsing placeholder blocks used while content loads.

export default function Skeleton({ className = '' }) {
    return <div className={`animate-pulse rounded-md bg-line ${className}`} />;
}

export function SkeletonRows({ rows = 3, className = 'h-10' }) {
    return (
        <div className="space-y-2.5">
            {Array.from({ length: rows }).map((_, i) => (
                <Skeleton key={i} className={className} />
            ))}
        </div>
    );
}
