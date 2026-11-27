'use client';
// Phone-app versions of the website's server-side page checks. In the app every screen is a
// bundled file, so "who is signed in" is asked of the API instead. The API still enforces it:
// these only decide which screen to show.
import { Suspense, useEffect, useState } from 'react';
import { ApiError, api, apiUrl, go } from '@/lib/client';
import { syncNativeReminders } from '@/lib/native';
import { AppShell } from './app-shell';
import { Loading } from './ui';

type Me = { firstName: string; lastName: string; username: string; unread: number; browserNotifications: boolean; onboardingComplete: boolean };

function Splash() {
  return <div className="flex min-h-dvh items-center justify-center"><Loading /></div>;
}

/** Signed-in area: sends signed-out users to sign in and new users to onboarding. */
export function NativeAppGate({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    api<Me>('/api/me')
      .then((m) => {
        if (!alive) return;
        if (!m.onboardingComplete) return go('/onboarding', { replace: true });
        setMe(m);
        syncNativeReminders();
      })
      .catch((e) => { if (alive && !(e instanceof ApiError && e.status === 401)) setFailed(true); }); // 401 → api() opens sign-in
    return () => { alive = false; };
  }, [attempt]);
  if (failed) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="font-medium">Can’t reach FuelWell</p>
        <p className="text-sm text-muted">Check your internet connection and try again.</p>
        <button className="btn btn-primary mt-2" onClick={() => { setFailed(false); setAttempt((a) => a + 1); }}>Try again</button>
      </div>
    );
  }
  if (!me) return <Splash />;
  return <AppShell me={me}><Suspense fallback={<Loading />}>{children}</Suspense></AppShell>;
}

/** Onboarding: only for signed-in users who haven't finished it. */
export function NativeOnboardingGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    api<Me>('/api/me')
      .then((m) => { if (!alive) return; if (m.onboardingComplete) go('/dashboard', { replace: true }); else setReady(true); })
      .catch(() => {}); // 401 → api() opens sign-in
    return () => { alive = false; };
  }, []);
  return ready ? <>{children}</> : <Splash />;
}

/** First screen: signed-in users go straight into the app; everyone else sees the welcome page. */
export function NativeStart({ children }: { children: React.ReactNode }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let alive = true;
    // Plain fetch: a 401 here just means "show the welcome page", not "open sign-in".
    fetch(apiUrl('/api/me'), { cache: 'no-store' })
      .then(async (r) => {
        if (!alive) return;
        if (!r.ok) return setShow(true);
        const m = (await r.json()) as Me;
        go(m.onboardingComplete ? '/dashboard' : '/onboarding', { replace: true });
      })
      .catch(() => { if (alive) setShow(true); });
    return () => { alive = false; };
  }, []);
  return show ? <>{children}</> : <Splash />;
}

/** Client-side redirect for retired pages. */
export function NativeRedirect({ to }: { to: string }) {
  useEffect(() => { go(to, { replace: true }); }, [to]);
  return <Splash />;
}
