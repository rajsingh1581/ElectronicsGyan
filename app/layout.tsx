import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import StructuredData from '@/components/StructuredData';
import WebMcpProvider from '@/components/WebMcpProvider';
import { AuthProvider } from '@/lib/AuthContext';
import { SITE_INFO, getSiteUrl } from '@/lib/siteConfig';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space',
  display: 'swap',
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Electronics Gyan – Embedded Tutorials, Projects & Compilers',
  description:
    'Learn RTOS, STM32, Arduino, Raspberry Pi, Python, C, and C++ with hardware schematics, code simulations, and online compilers at Electronics Gyan.',
  alternates: {
    canonical: '/',
    types: {
      'text/markdown': '/api/markdown?path=/',
    },
  },
  openGraph: {
    type: 'website',
    url: siteUrl,
    siteName: SITE_INFO.name,
    title: 'Electronics Gyan – Embedded Tutorials, Projects & Compilers',
    description:
      'Learn RTOS, STM32, Arduino, Raspberry Pi, Python, C, and C++ with hardware schematics, code simulations, and online compilers.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Electronics Gyan – Embedded Tutorials, Projects & Compilers',
    description:
      'Learn RTOS, STM32, Arduino, Raspberry Pi, Python, C, and C++ with hardware schematics, code simulations, and online compilers.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <head>
        <StructuredData />
      </head>
      <body className="min-h-screen flex flex-col" suppressHydrationWarning>
        <AuthProvider>
          <WebMcpProvider />
          <Navbar />
          <main className="flex-1">
            {children}
          </main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
