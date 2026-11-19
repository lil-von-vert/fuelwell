'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, LogOut, Plus } from 'lucide-react';
import { Logo, LogoMark } from './logo';
import { BOTTOM_NAV, QUICK_ADD, SIDEBAR } from './nav';
import { cx } from './ui';
import { api, changed } from '@/lib/client';
import { useToast } from './toast';

type Me = { firstName: string; lastName: string; username: string; unread: number; browserNotifications: boolean };

function isActive(path: string, href: string) {
  return path === href || (href !== '/dashboard' && path.startsWith(href + '/'));
}

/** Pages reached from "More"/"Profile" keep that tab highlighted. */
const MORE_PAGES = ['/settings', '/notifications', '/integrations', '/routine', '/assistant', '/learn', '/challenges', '/reports', '/habits', '/hydration', '/fasting', '/events', '/grocery'];
function moreActive(path: string) {
  return MORE_PAGES.some((p) => path === p || path.startsWith(p + '/'));
}

export function AppShell({ me, children }: { me: Me; children: React.ReactNode }) {
  const path = usePathname();
  const [unread, setUnread] = useState(me.unread);
  const toast = useToast();
  const lastFire = useRef(0);
  const [quick, setQuick] = useState(false);

  // In-app notification runner: asks the server for due reminders once a minute while the app is open.
  const tick = useCallback(async () => {
    if (Date.now() - lastFire.current < 50_000) return;
    lastFire.current = Date.now();
    try {
      const r = await api<{ fired: { title: string; body: string; link?: string }[]; unread: number; browser: boolean }>('/api/notifications/due', { method: 'POST' });
      setUnread(r.unread);
      for (const n of r.fired) {
        if (r.browser && 'Notification' in window && Notification.permission === 'granted') {
          const note = new Notification(n.title, { body: n.body, icon: '/icon.svg', tag: n.title });
          note.onclick = () => { window.focus(); if (n.link) window.location.href = n.link; };
        } else toast.info(`${n.title} — ${n.body}`);
      }
    } catch { /* offline or signed out */ }
  }, [toast]);

  useEffect(() => {
    tick();
    const t = setInterval(tick, 60_000);
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    const onChange = () => api<{ unread: number }>('/api/me').then((m) => setUnread(m.unread)).catch(() => {});
    window.addEventListener('fw:changed', onChange);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('fw:changed', onChange); };
  }, [tick]);

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  const bell = (
    <Link href="/notifications" className="relative btn btn-ghost btn-icon" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
      <Bell className="h-5 w-5" />
      {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">{unread > 9 ? '9+' : unread}</span>}
    </Link>
  );

  return (
    <div className="min-h-dvh md:flex">
      {/* Sidebar: icon rail on tablets, full sidebar on desktop */}
      <aside className="sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface md:flex md:w-[76px] lg:w-64">
        <div className="flex h-16 items-center px-4 lg:px-5">
          <Link href="/dashboard" className="hidden lg:block"><Logo /></Link>
          <Link href="/dashboard" className="mx-auto lg:hidden"><LogoMark className="h-9 w-9" /></Link>
        </div>
        <nav className="no-scrollbar mt-2 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {SIDEBAR.map((it) => {
            const on = isActive(path, it.href) || (it.href === '/me' && moreActive(path));
            return (
              <Link key={it.href} href={it.href} title={it.label}
                className={cx('group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition md:justify-center lg:justify-start', on ? 'bg-subtle text-ink' : 'text-muted hover:bg-subtle hover:text-ink')}>
                <it.icon className="h-5 w-5 shrink-0" />
                <span className="hidden lg:inline">{it.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-line p-3">
          <div className="flex items-center gap-2 md:justify-center lg:justify-between">
            <Link href="/settings" className="hidden min-w-0 items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-subtle lg:flex">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-ink">{me.firstName[0]}{me.lastName[0]}</span>
              <span className="min-w-0"><span className="block truncate text-sm font-medium">{me.firstName} {me.lastName}</span><span className="block truncate text-xs text-muted">@{me.username}</span></span>
            </Link>
            <button onClick={logout} className="btn btn-ghost btn-icon" title="Sign out" aria-label="Sign out"><LogOut className="h-[18px] w-[18px]" /></button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-bg/85 px-4 backdrop-blur md:h-16 md:px-6">
          <Link href="/dashboard" className="md:hidden"><Logo /></Link>
          <div className="hidden text-sm text-muted md:block">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          <div className="flex items-center gap-1">{bell}</div>
        </header>
        <main id="main" className="mx-auto w-full min-w-0 max-w-6xl px-4 pb-28 pt-5 sm:px-6 md:pb-12 md:pt-6">{children}</main>
      </div>

      {/* Phones: floating pill navigation + round quick-add button */}
      {quick && <button className="fixed inset-0 z-40 bg-black/30 md:hidden" aria-label="Close" onClick={() => setQuick(false)} />}
      <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4 pb-[max(env(safe-area-inset-bottom),14px)] md:hidden" aria-label="Primary">
        {quick && (
          <div className="pointer-events-auto mb-3 ml-auto grid w-full max-w-sm grid-cols-2 gap-2 rounded-[28px] bg-surface p-3 shadow-pop">
            {QUICK_ADD.map((it) => (
              <Link key={it.href} href={it.href} onClick={() => setQuick(false)} className="flex flex-col items-center gap-2 rounded-2xl bg-subtle px-3 py-4 text-[15px] font-semibold active:scale-[0.98]">
                <it.icon className="h-7 w-7" />{it.label}
              </Link>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-line bg-white/85 p-1.5 shadow-card backdrop-blur-xl">
            {BOTTOM_NAV.map((it) => {
              const on = isActive(path, it.href) || (it.href === '/me' && moreActive(path));
              return (
                <Link key={it.href} href={it.href} aria-label={it.label} onClick={() => setQuick(false)}
                  className={cx('flex h-[58px] w-[58px] items-center justify-center rounded-full transition', on ? 'bg-white text-ink shadow-[0_1px_4px_rgb(0_0_0/0.12)]' : 'text-faint')}>
                  <it.icon className="h-7 w-7" strokeWidth={on ? 2.4 : 2} />
                </Link>
              );
            })}
          </div>
          <button onClick={() => setQuick((v) => !v)} aria-label={quick ? 'Close quick add' : 'Quick add'} aria-expanded={quick}
            className="pointer-events-auto flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full bg-ink text-white shadow-pop transition active:scale-95">
            <Plus className={cx('h-9 w-9 transition-transform', quick && 'rotate-45')} strokeWidth={2.25} />
          </button>
        </div>
      </nav>
    </div>
  );
}

export { changed };
