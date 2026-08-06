'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { History, LayoutDashboard, Plus, Workflow } from 'lucide-react';

const LINKS = [
    { href: '/', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/trigger', label: 'New Workflow', icon: Plus },
    { href: '/history', label: 'History', icon: History },
];

export default function Nav() {
    const pathname = usePathname();
    const isActive = (href) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

    return (
        <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
                <Link href="/" className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 shadow-lg shadow-indigo-500/30">
                        <Workflow className="h-5 w-5 text-white" />
                    </span>
                    <span className="text-sm font-semibold tracking-tight text-zinc-100">
                        Business Workflow <span className="text-indigo-400">OS</span>
                    </span>
                </Link>
                <nav className="flex items-center gap-1">
                    {LINKS.map((link) => {
                        const active = isActive(link.href);
                        return (
                            <Link
                                key={link.href}
                                href={link.href}
                                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors ${
                                    active
                                        ? 'bg-zinc-800 text-zinc-100'
                                        : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                                }`}
                            >
                                <link.icon className="h-4 w-4" />
                                {link.label}
                            </Link>
                        );
                    })}
                </nav>
            </div>
        </header>
    );
}
