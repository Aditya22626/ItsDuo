import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'ItsDuo — Learn German', description: 'A little German every day.', icons: { icon: '/owl.svg' } };
export default function RootLayout({ children }: {
    children: React.ReactNode;
}) { return <html lang="en"><body>{children}</body></html>; }
