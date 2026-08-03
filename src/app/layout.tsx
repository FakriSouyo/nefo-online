import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { GeistPixelSquare } from 'geist/font/pixel';
import { Providers } from './providers';
import './globals.css';
import './print.css';

export const metadata: Metadata = {
  title: 'NEFO F&B',
  description: 'NEFO F&B point of sale',
  applicationName: 'NEFO F&B',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = { themeColor: '#1784cb' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>): React.ReactElement {
  return (
    <html lang="id" className={`${GeistSans.variable} ${GeistMono.variable} ${GeistPixelSquare.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
