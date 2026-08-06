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
            <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-line bg-surface md:flex">
                <Link href="/" className="flex items-center gap-2.5 px-5 py-4">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent">
                        <Workflow className="h-5 w-5 text-white" />
                    </span>
                    <span className="text-sm font-semibold tracking-tight text-ink">
                        Business Workflow <span className="text-accent-dark">OS</span>
                    </span>
                </Link>

                <nav className="mt-2 flex-1 space-y-0.5 px-3">
                    {NAV.map((item) => {
                        const active = isActive(item.href);
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors ${
                                    active ? 'bg-accent-soft font-medium text-accent-dark' : 'text-muted hover:bg-canvas hover:text-ink'
                                }`}
                            >
                                <item.icon className={`h-4 w-4 ${active ? 'text-accent' : 'text-faint'}`} />
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="border-t border-line p-3">
                    <div className="flex items-center gap-2.5 rounded-md px-3 py-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-dark">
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
                <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-line bg-surface/90 px-6 backdrop-blur">
                    <span className="font-mono text-xs text-faint md:hidden">Business Workflow OS</span>
                    <span className="hidden md:block" />
                    <div className="flex items-center gap-4">
                        <TokenUsage />
                        <button
                            type="button"
                            className="relative flex h-8 w-8 items-center justify-center rounded-md text-muted ring-1 ring-line transition hover:bg-canvas hover:text-ink"
                            aria-label="Notifications"
                        >
                            <Bell className="h-4 w-4" />
                            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-accent" />
                        </button>
                        <span className="hidden h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-dark sm:flex">
                            BP
                        </span>
                    </div>
                </header>

                <main className="flex-1 px-6 py-6 md:px-8">{children}</main>
            </div>
        </div>
    );
}
