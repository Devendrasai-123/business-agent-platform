<<<<<<< HEAD
import './globals.css';
import Link from 'next/link';

export const metadata = {
    title: 'Business Workflow OS',
    description: 'Autonomous multi-agent workflow orchestration dashboard',
=======
export const metadata = {
    title: 'Business Workflow OS',
    description: 'Workflow dashboard and agent orchestration UI',
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
};

export default function RootLayout({ children }) {
    return (
        <html lang="en">
<<<<<<< HEAD
            <body className="min-h-screen">
                <header className="border-b border-slate-200 bg-white">
                    <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
                        <Link href="/" className="flex items-center gap-2">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-white">
                                BW
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                                Business Workflow OS
                            </span>
                        </Link>
                        <nav className="flex items-center gap-4 text-sm">
                            <Link href="/" className="text-slate-600 hover:text-slate-900">
                                Dashboard
                            </Link>
                            <Link
                                href="/trigger"
                                className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
                            >
                                New workflow
                            </Link>
                        </nav>
                    </div>
                </header>
                <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
            </body>
=======
            <body>{children}</body>
>>>>>>> 1f518ee0ef618d16df1c62f64d8ea4283a0b2fa1
        </html>
    );
}
