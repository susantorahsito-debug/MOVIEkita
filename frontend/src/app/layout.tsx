import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans, Space_Mono } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { SmoothScrollProvider } from '@/components/motion/SmoothScrollProvider';
import { CustomCursor } from '@/components/motion/CustomCursor';
import { EditorialNavbar } from '@/components/layout/EditorialNavbar';
import { EditorialFooter } from '@/components/layout/EditorialFooter';
import { CinemaConciergeWidget } from '@/components/ai/CinemaConciergeWidget';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
});

const spaceMono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-space-mono',
});

export const metadata: Metadata = {
  title: 'MOVIEkita — Cinema Ticketing & Editorial Film Archive',
  description:
    'Making Every Movie Experience Easier, Faster, and More Enjoyable. Temukan film, pilih jadwal dan kursi bioskop, serta dapatkan e-ticket digital.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${cormorant.variable} ${jakarta.variable} ${spaceMono.variable}`}
    >
      <body className="film-grain min-h-screen flex flex-col bg-[#0D0D0D] text-[#F5F7FA]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-[#E64B33] focus:text-white focus:px-4 focus:py-2 focus:font-mono focus:text-xs"
        >
          Lewati ke konten utama
        </a>
        <AuthProvider>
          <SmoothScrollProvider>
            <CustomCursor />
            <EditorialNavbar />
            <main id="main-content" className="flex-1 pt-20">
              {children}
            </main>
            <EditorialFooter />
            <CinemaConciergeWidget />
          </SmoothScrollProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
