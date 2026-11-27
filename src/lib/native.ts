'use client';
// Phone-app features (iOS/Android build only). Plugins are loaded on demand so the website
// never runs them; every function is a no-op on the web.
import { IS_NATIVE, api } from './client';

type Planned = { date: string; time: string; title: string; body: string; link?: string };

/** 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale', or 'unsupported' on the web. */
export async function notificationPermission(): Promise<string> {
  if (!IS_NATIVE) return 'unsupported';
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  return (await LocalNotifications.checkPermissions()).display;
}

/** Shows the system permission prompt (only call this when the user turns reminders on). */
export async function requestNotificationPermission(): Promise<string> {
  if (!IS_NATIVE) return 'unsupported';
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  return (await LocalNotifications.requestPermissions()).display;
}

async function cancelPending() {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
}

let syncing: Promise<void> | null = null;

/**
 * Replaces the reminders scheduled on the phone with the next week's from the server (same
 * rules as in-app reminders: chosen days, quiet hours, daily limit). Runs at start-up, when the
 * app comes back to the foreground and after reminder settings change.
 */
export function syncNativeReminders(): Promise<void> {
  if (!IS_NATIVE) return Promise.resolve();
  if (!syncing) syncing = doSync().catch(() => {}).finally(() => { syncing = null; });
  return syncing;
}

async function doSync() {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  if ((await LocalNotifications.checkPermissions()).display !== 'granted') return cancelPending();
  let data: { enabled: boolean; items: Planned[] };
  try {
    data = await api('/api/reminders/native');
  } catch {
    return; // offline or signed out: keep what is already scheduled
  }
  await cancelPending();
  if (!data.enabled) return;
  const soon = Date.now() + 30_000;
  const list = data.items
    .map((it) => {
      const [y, m, d] = it.date.split('-').map(Number);
      const [hh, mm] = it.time.split(':').map(Number);
      return { ...it, at: new Date(y, m - 1, d, hh, mm) };
    })
    .filter((it) => it.at.getTime() > soon)
    .slice(0, 60); // iOS keeps at most 64 pending notifications per app
  if (!list.length) return;
  await LocalNotifications.schedule({
    notifications: list.map((it, i) => ({
      id: i + 1,
      title: it.title,
      body: it.body || 'Tap to open FuelWell.',
      schedule: { at: it.at, allowWhileIdle: true },
      extra: { link: it.link ?? null },
    })),
  });
}

/** Removes every scheduled reminder (used when nobody is signed in). */
export async function clearNativeReminders() {
  if (!IS_NATIVE) return;
  try { await cancelPending(); } catch { /* plugin unavailable */ }
}

/** Saves the user's data export as a JSON file and opens the share sheet (Files, email, AirDrop…). */
export async function shareDataExport() {
  const data = await api<unknown>('/api/account/export');
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  const name = `fuelwell-data-${new Date().toISOString().slice(0, 10)}.json`;
  const file = await Filesystem.writeFile({ path: name, data: JSON.stringify(data, null, 2), directory: Directory.Cache, encoding: Encoding.UTF8 });
  try {
    await Share.share({ title: 'Your FuelWell data', files: [file.uri] });
  } catch (e) {
    if (!/cancel/i.test((e as Error).message ?? '')) throw e; // closing the share sheet isn't an error
  }
}
