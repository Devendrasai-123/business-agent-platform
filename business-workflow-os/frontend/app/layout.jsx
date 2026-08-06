import './globals.css';
import AppShell from '../components/AppShell';

export const metadata = {
    title: 'Business Workflow OS',
    description: 'Mission control for an autonomous multi-agent business workflow platform: refunds, vendor onboarding, and expense approvals with a human approval hook.',
};

export default function RootLayout({ children }) {
    return (
        <html lang="en">
            <body>
                <AppShell>{children}</AppShell>
            </body>
        </html>
    );
}
