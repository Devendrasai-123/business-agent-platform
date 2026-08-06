'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, History, MessageSquare, MemoryStick, Plug, Settings, ShieldCheck, Workflow, Zap } from 'lucide-react';
import TokenUsage from './TokenUsage';

const NAV = [
    { href: '/', label: 'Dashboard', icon: Workflow },
    { href: '/trigger', label: 'New Workflow', icon: Zap },
    { href: '/approvals', label: 'Approvals', icon: ShieldCheck },
    { href: '/conversations', label: 'Conversations', icon: MessageSquare },
    { href: '/memory', label: 'Memory', icon: MemoryStick },
    { href: '/integrations', label: 'Integrations', icon: Plug },
    { href: '/history', label: 'History', icon: History },
    { href: '/settings', label: 'Settings', icon: Settings },
];

export default function AppShell({ children }) {
    const pathname = usePathname();
    const isActive = (href) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

    return (
        <div className="flex min-h-screen">
            {/* Sidebar */}
            <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-[#0d0d10] md:flex">
                <Link href="/" className="flex items-center gap-3 px-5 py-5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg shadow-glow-sm" style={{ background: 'linear-gradient(180deg, #3b82f6, #2563eb)' }}>
                        <Workflow className="h-5 w-5 text-white" />
                    </span>
                    <span className="text-sm font-semibold tracking-tight text-ink">
                        Business Workflow <span className="text-accent-dark">OS</span>
                    </span>
                </Link>

                <nav className="mt-1 flex-1 space-y-1 px-3">
                    {NAV.map((item) => {
                        const active = isActive(item.href);
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors ${
                                    active ? 'bg-accent-soft text-ink' : 'text-muted hover:bg-surface hover:text-ink'
                                }`}
                            >
                                {active && (
                                    <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full shadow-glow-sm" style={{ background: 'linear-gradient(180deg, #3b82f6, #60a5fa)' }} />
                                )}
                                <span className={`icon-tile ${active ? 'icon-tile-accent' : ''}`}>
                                    <item.icon className="h-4 w-4" />
                                </span>
                                <span className={`text-sm ${active ? 'font-medium' : ''}`}>{item.label}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="border-t border-line p-3">
                    <div className="flex items-center gap-3 rounded-lg px-3 py-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-dark">
                            BP
                        </span>
                        <span className="min-w-0">
                            <span className="block truncate text-xs font-medium text-ink">Business Owner</span>
                            <span className="block text-[11px] text-faint">Pro plan</span>
                        </span>
                    </div>
                </div>
            </aside>

            {/* Main column */}
            <div className="flex min-w-0 flex-1 flex-col">
                {/* Top bar */}
                <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-line bg-[#0d0d10]/85 px-6 backdrop-blur md:px-10">
                    <span className="font-mono text-xs text-faint md:hidden">Business Workflow OS</span>
                    <span className="hidden md:block" />
                    <div className="flex items-center gap-4">
                        <TokenUsage />
                        <button
                            type="button"
                            className="icon-tile relative transition hover:border-line-strong hover:text-ink"
                            aria-label="Notifications"
                        >
                            <Bell className="h-4 w-4" />
                            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent shadow-glow-sm" />
                        </button>
                        <span className="hidden h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-dark sm:flex">
                            BP
                        </span>
                    </div>
                </header>

                <main className="flex-1 px-6 py-8 md:px-10 md:py-10">{children}</main>
            </div>
        </div>
    );
}
