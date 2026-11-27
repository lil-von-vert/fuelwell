'use client';
import { useEffect, useState } from 'react';
import { BellRing, RotateCcw } from 'lucide-react';
import { api, IS_NATIVE, useApi } from '@/lib/client';
import { notificationPermission, requestNotificationPermission, syncNativeReminders } from '@/lib/native';
import { Badge, Button, Card, Chips, Input, Loading, Notice, SectionTitle, Select, Switch } from './ui';
import { DAY_SHORT } from '@/lib/shared/dates';
import { useToast } from './toast';

type Reminder = { id: string; key: string; category: string; label: string; time: string; days: number[]; enabled: boolean; auto: boolean };
type Settings = { inApp: boolean; browser: boolean; quietStart: string; quietEnd: string; hydrationIntervalMin: number; maxPerDay: number };
const CAT_LABEL: Record<string, string> = { meals: 'Meals', hydration: 'Hydration', fitness: 'Fitness', sleep: 'Sleep', other: 'Other' };

export function RemindersPanel() {
  const { data, reload } = useApi<{ reminders: Reminder[]; settings: Settings; tz: string }>('/api/reminders');
  const toast = useToast();
  const [perm, setPerm] = useState<string>('default');
  useEffect(() => {
    if (IS_NATIVE) { notificationPermission().then(setPerm).catch(() => setPerm('unsupported')); return; }
    if (typeof Notification !== 'undefined') setPerm(Notification.permission); else setPerm('unsupported');
  }, []);
  if (!data) return <Loading />;
  async function putR(id: string, p: Partial<Reminder> & { resetToSchedule?: boolean }) {
    try { await api('/api/reminders', { method: 'PUT', body: { reminder: { id, ...p } } }); reload(true); syncNativeReminders(); } catch (e) { toast.error((e as Error).message); }
  }
  async function putS(p: Record<string, unknown>) {
    try { await api('/api/reminders', { method: 'PUT', body: { settings: p } }); reload(true); syncNativeReminders(); } catch (e) { toast.error((e as Error).message); }
  }
  async function enableBrowser(on: boolean) {
    if (IS_NATIVE) {
      // The system prompt appears only here, when the user turns phone reminders on.
      if (on && perm !== 'granted') {
        const p = await requestNotificationPermission().catch(() => 'denied');
        setPerm(p);
        if (p !== 'granted') { toast.error('Notifications are off for FuelWell. You can turn them on in your phone’s Settings.'); return; }
      }
      await putS({ browserNotifications: on });
      return;
    }
    if (on && typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      const p = await Notification.requestPermission();
      setPerm(p);
      if (p !== 'granted') { toast.error('Notifications were blocked in your browser settings.'); return; }
    }
    await putS({ browserNotifications: on });
  }
  const s = data.settings;
  return (
    <div className="space-y-5">
      <Card className="card-pad">
        <SectionTitle>Delivery</SectionTitle>
        <div className="divide-y divide-line">
          <div className="py-2"><Switch label="In-app notifications" description="Shown in the notification center and as pop-ups while FuelWell is open." checked={s.inApp} onChange={(b) => putS({ inAppNotifications: b })} /></div>
          <div className="py-2">{IS_NATIVE
            ? <Switch label="Phone notifications" description={perm === 'denied' ? 'Notifications are off for FuelWell in your phone’s Settings. Turn them on there, then come back.' : perm === 'unsupported' ? 'Not available on this device.' : 'Reminders show on your phone at the times below, even when FuelWell is closed.'} checked={s.browser && perm === 'granted'} disabled={perm === 'unsupported' || perm === 'denied'} onChange={enableBrowser} />
            : <Switch label="Browser / device notifications" description={perm === 'unsupported' ? 'Not supported in this browser.' : perm === 'denied' ? 'Blocked in browser settings — allow notifications for this site to enable.' : 'System notifications while FuelWell is open in a tab (requires permission).'} checked={s.browser && perm === 'granted'} disabled={perm === 'unsupported' || perm === 'denied'} onChange={enableBrowser} />}</div>
          <div className="grid gap-3 py-3 sm:grid-cols-3">
            <label className="text-sm"><span className="mb-1 block font-medium">Quiet hours start</span><Input type="time" value={s.quietStart} onChange={(e) => putS({ quietStart: e.target.value })} /></label>
            <label className="text-sm"><span className="mb-1 block font-medium">Quiet hours end</span><Input type="time" value={s.quietEnd} onChange={(e) => putS({ quietEnd: e.target.value })} /></label>
            <label className="text-sm"><span className="mb-1 block font-medium">Max per day</span><Select value={String(s.maxPerDay)} onChange={(e) => putS({ maxPerDay: Number(e.target.value) })} options={[3, 5, 8, 12, 20].map((n) => ({ value: String(n), label: `${n} reminders` }))} /></label>
          </div>
          <div className="py-3"><label className="text-sm"><span className="mb-1 block font-medium">Hydration reminder frequency</span><Select className="max-w-[220px]" value={String(s.hydrationIntervalMin)} onChange={(e) => putS({ hydrationIntervalMin: Number(e.target.value) })} options={[60, 90, 120, 180, 240].map((n) => ({ value: String(n), label: `Every ${n >= 120 ? `${n / 60} hours` : `${n} min`}` }))} /></label></div>
        </div>
        <Notice className="mt-2" icon={<BellRing className="h-4 w-4 text-water" />}>Reminders follow your time zone ({data.tz}). They fire while FuelWell is open in a browser tab or installed app window. Background push (when the app is fully closed) needs Web Push to be configured on the server — see the README.</Notice>
      </Card>
      <Card className="card-pad">
        <SectionTitle>Reminders</SectionTitle>
        <div className="divide-y divide-line">
          {data.reminders.map((r) => (
            <div key={r.id} className="py-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-medium">{r.label}<Badge>{CAT_LABEL[r.category]}</Badge>{r.auto ? <Badge tone="brand">Follows schedule</Badge> : <Badge tone="warn">Custom</Badge>}</p>
                  {r.key === 'water' && <p className="text-xs text-muted">Starts at this time, repeats on your chosen frequency until an hour before bed.</p>}
                  {r.key === 'event' && <p className="text-xs text-muted">The evening before each special event.</p>}
                </div>
                {r.key !== 'event' && <Input type="time" aria-label={`${r.label} time`} className="h-9 w-[120px]" value={r.time} onChange={(e) => putR(r.id, { time: e.target.value })} />}
                <div className="w-12"><Switch ariaLabel={`${r.label} reminder`} checked={r.enabled} onChange={(b) => putR(r.id, { enabled: b })} /></div>
              </div>
              {r.enabled && r.key !== 'event' && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Chips options={[1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: String(d), label: DAY_SHORT[d] }))} value={r.days.map(String)} onChange={(d) => putR(r.id, { days: d.map(Number) })} />
                  {!r.auto && <Button size="sm" variant="ghost" onClick={() => putR(r.id, { resetToSchedule: true })}><RotateCcw className="h-3.5 w-3.5" />Use my schedule</Button>}
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
