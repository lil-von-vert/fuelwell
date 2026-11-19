'use client';
import { useState } from 'react';
import { Apple, Award, BookOpen, Calendar, Camera, ChartColumn, ChefHat, Compass, Droplet, Droplets, Dumbbell, Flame, Leaf, Lock, Medal, Moon, PartyPopper, Star, Trophy, Utensils, Wheat, X } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Badge, Bar, Button, Card, ErrorBox, Loading, PageHeader, SectionTitle, Tabs, cx } from '@/components/ui';
import { fmtDate } from '@/lib/shared/dates';
import { useToast } from '@/components/toast';

const ICONS: Record<string, typeof Award> = { utensils: Utensils, camera: Camera, dumbbell: Dumbbell, flame: Flame, droplet: Droplet, droplets: Droplets, chef: ChefHat, trophy: Trophy, calendar: Calendar, star: Star, apple: Apple, leaf: Leaf, moon: Moon, compass: Compass, wheat: Wheat, book: BookOpen, medal: Medal, chart: ChartColumn, party: PartyPopper };

type Resp = {
  catalog: { id: string; name: string; description: string; period: string; target: number; reward: string; active: boolean; completedCount: number }[];
  active: { id: string; challengeId: string; name: string; description: string; period: string; target: number; progress: number; endDate: string; reward: string | null }[];
  history: { id: string; name: string; status: string; progress: number; target: number; endDate: string; completedAt: string | null }[];
  achievements: { id: string; name: string; description: string; icon: string; unlockedAt: string | null }[];
};

export default function ChallengesPage() {
  const { data, error, reload } = useApi<Resp>('/api/challenges');
  const [tab, setTab] = useState<'challenges' | 'badges' | 'history'>('challenges');
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  async function join(id: string) {
    setBusy(id);
    try { await api('/api/challenges', { body: { challengeId: id } }); toast.success('Challenge started — good luck!'); reload(true); changed(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  async function leave(id: string) {
    try { await api(`/api/challenges?id=${id}`, { method: 'DELETE' }); reload(true); } catch (e) { toast.error((e as Error).message); }
  }
  const unlocked = data.achievements.filter((a) => a.unlockedAt).length;
  return (
    <div>
      <PageHeader title="Challenges & Achievements" subtitle="Positive, sustainable challenges. Progress updates automatically from what you log." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'challenges', label: 'Challenges' }, { value: 'badges', label: `Badges (${unlocked}/${data.achievements.length})` }, { value: 'history', label: 'History' }]} />
      {tab === 'challenges' && (
        <div className="space-y-6">
          {data.active.length > 0 && (
            <section>
              <SectionTitle>Active</SectionTitle>
              <div className="grid gap-3 md:grid-cols-2">
                {data.active.map((c) => (
                  <Card key={c.id} className="card-pad">
                    <div className="flex items-start justify-between gap-2">
                      <div><p className="font-medium">{c.name}</p><p className="text-sm text-muted">{c.description}</p></div>
                      <button className="btn btn-ghost btn-icon h-8 w-8" title="Leave challenge" aria-label={`Leave challenge: ${c.name}`} onClick={() => leave(c.id)}><X className="h-4 w-4" /></button>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-muted"><span>{c.progress}/{c.target}</span><span>Ends {fmtDate(c.endDate)}</span></div>
                    <Bar value={c.progress} max={c.target} className="mt-1" />
                    {c.reward && <p className="mt-2 flex items-center gap-1.5 text-xs text-muted"><Award className="h-3.5 w-3.5 text-warn" />Reward: {c.reward} badge</p>}
                  </Card>
                ))}
              </div>
            </section>
          )}
          {(['daily', 'weekly', 'monthly'] as const).map((p) => (
            <section key={p}>
              <SectionTitle>{p[0].toUpperCase() + p.slice(1)} challenges</SectionTitle>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {data.catalog.filter((c) => c.period === p).map((c) => (
                  <Card key={c.id} className="card-pad flex flex-col">
                    <p className="font-medium">{c.name}</p>
                    <p className="mt-1 flex-1 text-sm text-muted">{c.description}</p>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-xs text-muted">{c.completedCount ? `Completed ${c.completedCount}×` : c.reward ? 'Earns a badge' : ''}</span>
                      {c.active ? <Badge tone="brand">In progress</Badge> : <Button size="sm" variant="soft" loading={busy === c.id} onClick={() => join(c.id)}>Start</Button>}
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ))}
          <p className="text-xs text-muted">FuelWell never offers challenges based on weight loss, calorie restriction, fasting or excessive exercise.</p>
        </div>
      )}
      {tab === 'badges' && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {data.achievements.map((a) => {
            const I = ICONS[a.icon] ?? Award;
            return (
              <Card key={a.id} className={cx('card-pad flex flex-col items-center text-center', !a.unlockedAt && 'opacity-60')}>
                <div className={cx('flex h-14 w-14 items-center justify-center rounded-2xl', a.unlockedAt ? 'bg-warn-soft text-warn' : 'bg-subtle text-faint')}>{a.unlockedAt ? <I className="h-7 w-7" /> : <Lock className="h-6 w-6" />}</div>
                <p className="mt-3 text-sm font-medium">{a.name}</p>
                <p className="mt-1 text-xs text-muted">{a.description}</p>
                {a.unlockedAt && <p className="mt-2 text-[11px] text-faint">{new Date(a.unlockedAt).toLocaleDateString()}</p>}
              </Card>
            );
          })}
        </div>
      )}
      {tab === 'history' && (
        <Card className="card-pad">
          {data.history.length ? (
            <div className="divide-y divide-line">
              {data.history.map((h) => (
                <div key={h.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="flex-1">{h.name}</span>
                  <span className="tabular text-muted">{h.progress}/{h.target}</span>
                  <Badge tone={h.status === 'completed' ? 'brand' : h.status === 'expired' ? 'neutral' : 'warn'}>{h.status === 'left' ? 'Left' : h.status[0].toUpperCase() + h.status.slice(1)}</Badge>
                  <span className="w-20 text-right text-xs text-muted">{fmtDate(h.endDate)}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-muted">Finished challenges will appear here. Expired challenges are just a fresh start — no penalties.</p>}
        </Card>
      )}
    </div>
  );
}
