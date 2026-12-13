'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, Bell, Camera, Droplet, Dumbbell, LineChart, LogOut, MessageSquareText, Plus, Search, X } from 'lucide-react';
import { Logo, LogoMark } from './logo';
import { BOTTOM_NAV, SIDEBAR } from './nav';
import { cx } from './ui';
import { api, changed, go } from '@/lib/client';
import { useToast } from './toast';
import { ActivityModal, ProgressModal, WaterModal } from './quick-actions';
import { AddWorkoutModal } from './workout-picker';
import { AiConsentHost } from './ai-consent';
import type { WaterUnit } from '@/lib/shared/units';

type Me = { firstName: string; lastName: string; username: string; unread: number; browserNotifications: boolean };
type MeLive = { today: string; units: { water: WaterUnit; weight: 'kg' | 'lb' }; aiConfigured: boolean; weightKg: number | null; unread: number };

function isActive(path: string, href: string) {
  return path === href || (href !== '/dashboard' && path.startsWith(href + '/'));
}
/** Pages that draw their own full-width header on phones. */
const IMMERSIVE = ['/dashboard', '/challenges', '/stats', '/settings'];

type Sheet = 'workout' | 'water' | 'activity' | 'progress' | null;

export function AppShell({ me, children }: { me: Me; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [unread, setUnread] = useState(me.unread);
  const toast = useToast();
  const lastFire = useRef(0);
  const [quick, setQuick] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null); // the + button that opened the panel
  const panel = useRef<HTMLDivElement>(null);
  /** Close the panel; `back` returns keyboard focus to the + button (not when an action opens a sheet or page). */
  const closeQuick = useCallback((back = true) => {
    setQuick(false);
    if (back) requestAnimationFrame(() => opener.current?.focus());
  }, []);
  const toggleQuick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (quick) return closeQuick();
    opener.current = e.currentTarget;
    setQuick(true);
  };
  const [sheet, setSheet] = useState<Sheet>(null);
  const [live, setLive] = useState<MeLive | null>(null);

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
          note.onclick = () => { window.focus(); if (n.link) go(n.link); };
        } else toast.info(`${n.title} — ${n.body}`);
      }
    } catch { /* offline or signed out */ }
  }, [toast]);

  const loadMe = useCallback(() => api<MeLive>('/api/me').then((m) => { setLive(m); setUnread(m.unread); }).catch(() => {}), []);
  useEffect(() => {
    tick();
    loadMe();
    const t = setInterval(tick, 60_000);
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('fw:changed', loadMe);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('fw:changed', loadMe); };
  }, [tick, loadMe]);

  // Opening moves focus to the first action; Escape closes and returns focus to the + button.
  useEffect(() => {
    if (!quick) return;
    panel.current?.querySelector<HTMLButtonElement>('li button')?.focus({ preventScroll: true });
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') closeQuick(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [quick, closeQuick]);
  useEffect(() => setQuick(false), [path]);

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' });
    go('/login', { replace: true });
  }

  const ai = live?.aiConfigured ?? false;
  const actions: { label: string; desc: string; icon: typeof Plus; run: () => void; show?: boolean }[] = [
    { label: 'Add food', desc: 'Search, pick a serving or type numbers', icon: Search, run: () => router.push('/log') },
    { label: 'Describe a meal', desc: 'Type what you ate — AI estimates it', icon: MessageSquareText, run: () => router.push('/log?describe=1'), show: ai },
    { label: 'Scan food', desc: 'Take a photo of your meal', icon: Camera, run: () => router.push('/scanner'), show: ai },
    { label: 'Log workout', desc: 'Type, minutes and calories burned', icon: Dumbbell, run: () => setSheet('workout') },
    { label: 'Log water', desc: 'Glass, bottle or your own amount', icon: Droplet, run: () => setSheet('water') },
    { label: 'Record activity', desc: 'Steps, active minutes and sleep', icon: Activity, run: () => setSheet('activity') },
    { label: 'Track fitness progress', desc: 'Weight and body measurements', icon: LineChart, run: () => setSheet('progress') },
  ];
  const immersive = IMMERSIVE.includes(path);

  return (
    <div className="min-h-dvh md:flex">
      {/* Sidebar: icon rail on tablets, full sidebar on desktop */}
      <aside className="sticky top-0 hidden h-dvh shrink-0 flex-col pt-[env(safe-area-inset-top)] border-r border-line bg-surface md:flex md:w-[76px] lg:w-64">
        <div className="flex h-16 items-center px-4 lg:px-5">
          <Link href="/dashboard" className="hidden lg:block"><Logo /></Link>
          <Link href="/dashboard" className="mx-auto lg:hidden"><LogoMark className="h-9 w-9" /></Link>
        </div>
        <nav className="no-scrollbar mt-2 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {SIDEBAR.map((it) => {
            const on = isActive(path, it.href);
            return (
              <Link key={it.href} href={it.href} title={it.label}
                className={cx('group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition md:justify-center lg:justify-start', on ? 'bg-brand-soft text-brand-ink' : 'text-muted hover:bg-subtle hover:text-ink')}>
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
        {/* Top bar (pages with their own header hide it on phones) */}
        <header className={cx('sticky top-0 z-30 h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between border-b border-line bg-bg/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur md:flex md:h-[calc(4rem+env(safe-area-inset-top))] md:px-6', immersive ? 'hidden' : 'flex')}>
          <Link href="/dashboard" className="md:hidden"><Logo /></Link>
          <div className="hidden text-sm text-muted md:block">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          <Link href="/notifications" className="relative btn btn-ghost btn-icon" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
            <Bell className="h-5 w-5" />
            {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">{unread > 9 ? '9+' : unread}</span>}
          </Link>
        </header>
        <main id="main" className="mx-auto w-full min-w-0 max-w-6xl px-4 pb-32 pt-5 sm:px-6 md:pb-12 md:pt-6">{children}</main>
      </div>

      {/* Quick-action panel (all screen sizes) */}
      {quick && <button tabIndex={-1} className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]" aria-label="Close quick actions" onClick={() => closeQuick()} />}
      {quick && (
        <div ref={panel} role="dialog" aria-label="Quick actions" className="pop-in fixed bottom-[calc(max(env(safe-area-inset-bottom),14px)+88px)] right-4 z-50 w-[min(360px,calc(100vw-32px))] rounded-[28px] bg-[#202020] p-3 text-white shadow-pop md:bottom-28 md:right-8">
          <div className="flex items-center justify-between px-3 pb-2 pt-1">
            <p className="text-[17px] font-semibold">Quick add</p>
            <button type="button" onClick={() => closeQuick()} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"><X className="h-5 w-5" /></button>
          </div>
          <ul>
            {actions.filter((a) => a.show !== false).map((a, i) => (
              <li key={a.label} className="stagger-in" style={{ animationDelay: `${40 + i * 35}ms` }}>
                <button type="button" onClick={() => { closeQuick(false); a.run(); }} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-white/10 active:bg-white/15">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10"><a.icon className="h-5 w-5" /></span>
                  <span className="min-w-0"><span className="block text-[15px] font-semibold">{a.label}</span><span className="block truncate text-[13px] text-white/60">{a.desc}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Phones: floating pill navigation; every screen: the round + button */}
      <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4 pb-[max(env(safe-area-inset-bottom),14px)] md:hidden" aria-label="Primary">
        <div className="flex items-center justify-between gap-3">
          <div className="glass pointer-events-auto flex items-center gap-1 rounded-full p-1.5">
            {BOTTOM_NAV.map((it) => {
              const on = isActive(path, it.href);
              return (
                <Link key={it.href} href={it.href} aria-label={it.label} aria-current={on ? 'page' : undefined}
                  className={cx('flex h-[56px] w-[56px] items-center justify-center rounded-full transition-all duration-200', on ? 'bg-white text-ink shadow-[0_2px_8px_rgb(0_0_0/0.14)]' : 'text-[#9a9aa0] hover:text-ink')}>
                  <it.icon className="h-[26px] w-[26px]" strokeWidth={on ? 2.4 : 2} />
                </Link>
              );
            })}
          </div>
          <PlusButton open={quick} onClick={toggleQuick} />
        </div>
      </nav>
      <div className="fixed bottom-8 right-8 z-50 hidden md:block"><PlusButton open={quick} onClick={toggleQuick} /></div>

      {live && (
        <>
          <AddWorkoutModal open={sheet === 'workout'} onClose={() => setSheet(null)} kg={live.weightKg ?? 60} today={live.today} />
          <WaterModal open={sheet === 'water'} onClose={() => setSheet(null)} unit={live.units.water} today={live.today} />
          <ActivityModal open={sheet === 'activity'} onClose={() => setSheet(null)} today={live.today} />
          <ProgressModal open={sheet === 'progress'} onClose={() => setSheet(null)} today={live.today} unit={live.units.weight} currentKg={live.weightKg} />
        </>
      )}
      <AiConsentHost />
    </div>
  );
}

function PlusButton({ open, onClick }: { open: boolean; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void }) {
  return (
    <button onClick={onClick} aria-label={open ? 'Close quick add' : 'Quick add'} aria-expanded={open}
      className="glass-dark pointer-events-auto flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-full text-white transition active:scale-95">
      <Plus className={cx('h-8 w-8 transition-transform duration-200', open && 'rotate-45')} strokeWidth={2.4} />
    </button>
  );
}

export { changed };
