export const metadata = {
    title: 'Business Workflow OS',
    description: 'Workflow dashboard and agent orchestration UI',
};

export default function RootLayout({ children }) {
    return (
        <html lang="en">
            <body>{children}</body>
        </html>
    );
}
