import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Thai_Looped } from 'next/font/google';
import { Toaster } from 'sonner';

import './globals.css';

// Looped Thai letters stay easy to tell apart in serial numbers and small tables.
const thai = IBM_Plex_Sans_Thai_Looped({
  weight: ['400', '500', '600', '700'], subsets: ['thai', 'latin'], variable: '--font-thai', display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'ระยอง โอเอ', template: '%s | ระยอง โอเอ' },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: '#0a5fa8' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="th" className={thai.variable}>
      <body>
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
