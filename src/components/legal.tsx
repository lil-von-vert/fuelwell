import Link from 'next/link';
import { Logo } from './logo';
import { LEGAL, LEGAL_LINKS } from '@/lib/legal';

export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={className}>
      <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        {LEGAL_LINKS.map((l) => <li key={l.href}><Link href={l.href} className="underline-offset-2 hover:text-ink hover:underline">{l.label}</Link></li>)}
      </ul>
    </nav>
  );
}

export function LegalShell({ title, intro, children }: { title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 pb-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
        <Link href="/" aria-label="FuelWell home"><Logo /></Link>
        <Link href="/login" className="text-sm font-medium text-muted hover:text-ink">Sign in</Link>
      </header>
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 pb-12 sm:px-6">
        <h1 className="mt-4 text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated {LEGAL.updated}</p>
        {intro && <div className="mt-4 text-[15px] leading-relaxed text-muted">{intro}</div>}
        {children}
      </main>
      <footer className="border-t border-line px-4 py-8 text-center text-sm text-muted">
        <LegalLinks />
        <p className="mt-3 text-xs">© {new Date().getFullYear()} {LEGAL.operator}. General wellness information — not medical advice.</p>
      </footer>
    </div>
  );
}

export function S({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-muted [&_b]:text-ink [&_a]:font-medium [&_a]:text-ink [&_a]:underline [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">{children}</div>
    </section>
  );
}

/** How to reach us: the support form, plus an email address if one is configured. */
export function ContactLine() {
  return (
    <>Contact us through the <Link href="/support">support form</Link>{LEGAL.email ? <> or by email at <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></> : null}.</>
  );
}
