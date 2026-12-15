import type { Metadata } from 'next';

import './globals.css';
import { Providers } from '@/providers/providers';
import { Toaster } from '@/components/ui/sonner';

export const metadata: Metadata = {
  title: {
    default: 'Tec Manage',
    template: '%s | Tec Manage',
  },
  description: 'ระบบบริหารจัดการครุภัณฑ์และงานซ่อมบำรุง',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <Providers>{children}</Providers>
        <Toaster />
      </body>
    </html>
  );
}
