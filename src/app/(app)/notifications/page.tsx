'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Award, Bell, CheckCheck, ClipboardList, Trash2, Trophy } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Button, Card, Empty, Loading, PageHeader, Tabs, cx } from '@/components/ui';
import { RemindersPanel } from '@/components/reminders-panel';

type N = { id: string; type: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string };
const ICON: Record<string, typeof Bell> = { achievement: Award, challenge: Trophy, report: ClipboardList, reminder: Bell };

function Inner() {
  const sp = useSearchParams();
  const [tab, setTab] = useState<'inbox' | 'reminders'>(sp.get('tab') === 'reminders' ? 'reminders' : 'inbox');
  const { data, reload } = useApi<{ notifications: N[]; unread: number }>('/api/notifications');
  async function markAll() { await api('/api/notifications', { method: 'PUT', body: { all: true } }); reload(true); changed(); }
  async function clear() { await api('/api/notifications', { method: 'DELETE' }); reload(true); changed(); }
  async function read(n: N) { if (!n.readAt) { await api('/api/notifications', { method: 'PUT', body: { ids: [n.id] } }); changed(); } }
  return (
    <div>
      <PageHeader title="Notifications" subtitle="Your notification center and reminder settings." actions={tab === 'inbox' && data?.notifications.length ? <><Button size="sm" variant="secondary" onClick={markAll}><CheckCheck className="h-4 w-4" />Mark all read</Button><Button size="sm" variant="ghost" onClick={clear}><Trash2 className="h-4 w-4" />Clear</Button></> : null} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'inbox', label: `Inbox${data?.unread ? ` (${data.unread})` : ''}` }, { value: 'reminders', label: 'Reminder settings' }]} />
      {tab === 'reminders' ? <RemindersPanel /> : !data ? <Loading /> : !data.notifications.length ? <Card><Empty icon={<Bell className="h-5 w-5" />} title="You’re all caught up" text="Reminders, badges and weekly reviews will appear here." /></Card> : (
        <Card className="divide-y divide-line">
          {data.notifications.map((n) => {
            const I = ICON[n.type] ?? Bell;
            const inner = (
              <div className={cx('flex gap-3 p-4', !n.readAt && 'bg-brand-soft/30')}>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-subtle text-muted"><I className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{n.title}</p>
                  {n.body && <p className="text-sm text-muted">{n.body}</p>}
                  <p className="mt-1 text-xs text-faint">{new Date(n.createdAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' })}</p>
                </div>
                {!n.readAt && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />}
              </div>
            );
            return n.link ? <Link key={n.id} href={n.link} onClick={() => read(n)} className="block hover:bg-subtle">{inner}</Link> : <div key={n.id} onClick={() => read(n)}>{inner}</div>;
          })}
        </Card>
      )}
    </div>
  );
}
export default function NotificationsPage() { return <Suspense fallback={<Loading />}><Inner /></Suspense>; }
