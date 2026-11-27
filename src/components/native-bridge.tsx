'use client';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { IS_NATIVE } from '@/lib/client';
import { clearNativeReminders, syncNativeReminders } from '@/lib/native';

/**
 * Phone-app glue (renders nothing, does nothing on the web):
 * - in-app navigation requested by `go()` (screens are bundled files, so no full page loads)
 * - Android back button: closes an open sheet, goes back, or leaves the app from the first screen
 * - tapping a reminder opens the screen it points to
 * - dark status-bar icons on FuelWell's white screens
 * - scheduled reminders are refreshed on resume and removed when nobody is signed in
 */
export function NativeBridge() {
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (!IS_NATIVE) return;
    if (path === '/login' || path === '/signup' || path === '/forgot-password') clearNativeReminders();
  }, [path]);

  useEffect(() => {
    if (!IS_NATIVE) return;
    const onNav = (e: Event) => {
      const { path: to, replace } = (e as CustomEvent<{ path: string; replace: boolean }>).detail;
      if (replace) router.replace(to);
      else router.push(to);
    };
    window.addEventListener('fw:navigate', onNav);
    const subs: { remove: () => Promise<void> }[] = [];
    let alive = true;
    (async () => {
      const [{ App }, { LocalNotifications }, { SystemBars, SystemBarsStyle }] = await Promise.all([
        import('@capacitor/app'), import('@capacitor/local-notifications'), import('@capacitor/core'),
      ]);
      if (!alive) return;
      SystemBars.setStyle({ style: SystemBarsStyle.Light }).catch(() => {});
      const add = async (p: Promise<{ remove: () => Promise<void> }>) => { const s = await p; if (alive) subs.push(s); else s.remove(); };
      await add(App.addListener('backButton', ({ canGoBack }) => {
        if (document.querySelector('[role="dialog"]')) {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          return;
        }
        if (canGoBack) window.history.back();
        else App.minimizeApp();
      }));
      await add(App.addListener('resume', () => { syncNativeReminders(); }));
      await add(LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
        const link = (notification.extra as { link?: unknown } | undefined)?.link;
        if (typeof link === 'string' && link.startsWith('/')) router.push(link);
      }));
    })();
    return () => {
      alive = false;
      window.removeEventListener('fw:navigate', onNav);
      subs.forEach((s) => s.remove());
    };
  }, [router]);

  return null;
}
