import Link from 'next/link';
import { Logo } from '@/components/logo';
import { LegalLinks } from '@/components/legal';
import { CookieNotice } from '@/components/cookie-notice';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pb-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
        <Link href="/" aria-label="FuelWell home"><Logo /></Link>
        <Link href="/support" className="text-sm text-muted hover:text-ink">Help</Link>
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-4 pb-12 pt-4 sm:items-center sm:pt-0">
        <div className="w-full max-w-md animate-fade-up">{children}</div>
      </main>
      <footer className="px-4 pb-8 text-center text-xs text-muted"><LegalLinks /></footer>
      <CookieNotice />
    </div>
  );
}
