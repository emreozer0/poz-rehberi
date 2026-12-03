import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Poz Rehberi',
  description: 'Canlı poz rehberi ve kamera uygulaması',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'Poz Rehberi', statusBarStyle: 'black-translucent' },
  icons: { apple: '/pwa-icon/180', icon: '/pwa-icon/192' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#000000',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body>{children}</body>
    </html>
  );
}
