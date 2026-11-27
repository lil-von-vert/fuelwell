import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { ToastProvider } from '@/components/toast';
import { ServiceWorkerRegister } from '@/components/sw-register';
import { NativeBridge } from '@/components/native-bridge';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'FuelWell — Personal nutrition & fitness', template: '%s · FuelWell' },
  description: 'Personalised meal plans, AI food scanning, hydration, workouts and habit tracking in one place.',
  applicationName: 'FuelWell',
  appleWebApp: { capable: true, title: 'FuelWell', statusBarStyle: 'default' },
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-dvh font-sans">
        <a href="#main" className="skip-link">Skip to content</a>
        <ToastProvider>{children}</ToastProvider>
        <ServiceWorkerRegister />
        <NativeBridge />
      </body>
    </html>
  );
}
