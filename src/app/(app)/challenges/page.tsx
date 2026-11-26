'use client';
import { useState } from 'react';
import {
  Activity, Apple, Award, BookOpen, Calendar, Camera, ChartColumn, Check, ChefHat, Coffee, Compass, Droplet, Droplets, Dumbbell, Flame, Leaf, Lock,
  Medal, Moon, PartyPopper, PersonStanding, Star, Sunrise, Trophy, Utensils, Wheat,
} from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { ErrorBox, Loading, Modal, cx } from '@/components/ui';
import { Progress } from '@/components/kit';
import { fmtDate } from '@/lib/shared/dates';
import { useToast } from '@/components/toast';

const ICONS: Record<string, typeof Award> = {
  sunrise: Sunrise, activity: Activity, stretch: PersonStanding, droplet: Droplet, droplets: Droplets, leaf: Leaf, coffee: Coffee, dumbbell: Dumbbell,
  moon: Moon, apple: Apple, chef: ChefHat, compass: Compass, wheat: Wheat, book: BookOpen, utensils: Utensils, camera: Camera, flame: Flame,
  trophy: Trophy, calendar: Calendar, star: Star, medal: Medal, chart: ChartColumn, party: PartyPopper,
};
const TONES: Record<string, string> = {
  droplet: 'bg-water-soft text-water', droplets: 'bg-water-soft text-water', moon: 'bg-score-soft text-score', activity: 'bg-move-soft text-move',
  dumbbell: 'bg-move-soft text-move', stretch: 'bg-move-soft text-move', compass: 'bg-move-soft text-move', coffee: 'bg-gold-soft text-[#a77a00]',
  sunrise: 'bg-gold-soft text-[#a77a00]', wheat: 'bg-gold-soft text-[#a77a00]', book: 'bg-score-soft text-score',
};
const tone = (icon: string) => TONES[icon] ?? 'bg-brand-soft text-brand-ink';

type Item = {
  id: string; ucId: string | null; name: string; description: string; how: string; icon: string; period: 'daily' | 'weekly' | 'monthly';
  target: number; progress: number; points: number; status: 'in_progress' | 'available' | 'active' | 'completed' | 'collected';
  reward: string | null; endDate: string | null; timesDone?: number;
};
type Resp = {
  today: string; points: number; daily: Item[]; weekly: Item[]; monthly: Item[]; activeCount: number;
  history: { id: string; name: string; period: string; status: string; progress: number; target: number; startDate: string; endDate: string; points: number }[];
  achievements: { id: string; name: string; description: string; icon: string; unlockedAt: string | null }[];
};
type Tab = 'daily' | 'weekly' | 'monthly' | 'rewards';

export default function ChallengesPage() {
  const { data, error, reload } = useApi<Resp>('/api/challenges');
  const [tab, setTab] = useState<Tab>('daily');
  const [open, setOpen] = useState<Item | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();

  async function run(key: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(key);
    try { await fn(); toast.success(ok); setOpen(null); reload(true); changed(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  const start = (c: Item) => run(c.id, () => api('/api/challenges', { body: { challengeId: c.id } }), `Started “${c.name}”. Progress updates from what you log.`);
  const collect = (c: Item) => run(c.id, () => api('/api/challenges', { body: { collect: c.ucId } }), `+${c.points} points collected`);
  const leave = (c: Item) => run(c.id, () => api(`/api/challenges?id=${c.ucId}`, { method: 'DELETE' }), 'You left the challenge. No penalty — start again any time.');

  const doneToday = data ? data.daily.filter((c) => c.status === 'completed' || c.status === 'collected').length : 0;
  const toCollect = data ? [...data.daily, ...data.weekly, ...data.monthly].filter((c) => c.status === 'completed').length : 0;

  return (
    <div className="relative -mx-4 -mb-32 -mt-5 min-h-dvh bg-brand px-4 pb-36 pt-[max(env(safe-area-inset-top),16px)] sm:-mx-6 sm:-mt-6 sm:px-6 md:mx-0 md:mb-0 md:mt-0 md:min-h-0 md:rounded-[32px] md:px-8 md:pb-10">
      <svg className="pointer-events-none absolute inset-x-0 top-0 h-56 w-full md:rounded-t-[32px]" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d="M-20 60C50 10 120 90 210 40S360 -20 430 30V-20H-20Z" fill="#5DC47B" />
        <circle cx="360" cy="120" r="70" fill="#278348" opacity=".25" />
        {[[30, 30], [130, 24], [300, 26], [380, 190], [210, 120], [70, 160]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 2.5 : 3.5} fill="#fff" opacity=".35" />)}
      </svg>

      <div className="relative mx-auto max-w-2xl">
        <header className="flex items-center justify-between gap-3 pt-2 text-white">
          <h1 className="text-[30px] font-bold tracking-tight">Challenges</h1>
          <span className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[15px] font-bold text-ink shadow-card" aria-label={`${data?.points ?? 0} points`}>
            <Star className="h-[18px] w-[18px] fill-gold text-gold" />{(data?.points ?? 0).toLocaleString()}
          </span>
        </header>

        {error && <div className="mt-4"><ErrorBox message={error} onRetry={() => reload(true)} /></div>}
        {!data && !error && <div className="mt-10 rounded-[24px] bg-surface"><Loading /></div>}

        {data && (
          <>
            <div className="mt-5 rounded-[24px] bg-white/15 p-4 text-white ring-1 ring-white/25 backdrop-blur">
              <p className="text-[16px] font-semibold">Small habits, real points</p>
              <p className="mt-1 text-[14px] leading-snug text-white/85">Daily challenges reset every morning. Start weekly or monthly ones when you’re ready. Everything updates from what you log — finish one, then tap Collect.</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <Mini label="Today" value={`${doneToday}/${data.daily.length}`} />
                <Mini label="Running" value={String(data.activeCount)} />
                <Mini label="To collect" value={String(toCollect)} />
              </div>
            </div>

            <div className="mt-5 flex gap-1 rounded-full bg-black/10 p-1" role="tablist" aria-label="Challenge type">
              {(['daily', 'weekly', 'monthly', 'rewards'] as Tab[]).map((t) => (
                <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                  className={cx('h-10 flex-1 rounded-full text-[14px] font-semibold capitalize transition', tab === t ? 'bg-white text-ink shadow-card' : 'text-white/85 hover:text-white')}>
                  {t}
                </button>
              ))}
            </div>

            {tab !== 'rewards' && (
              <div className="mt-4 space-y-3">
                {data[tab].map((c) => <ChallengeCard key={c.id} c={c} busy={busy === c.id} onOpen={() => setOpen(c)} onStart={() => start(c)} onCollect={() => collect(c)} />)}
                <p className="px-1 pt-1 text-[12px] leading-snug text-white/80">FuelWell never runs challenges based on weight loss, cutting calories, fasting or extreme exercise.</p>
              </div>
            )}

            {tab === 'rewards' && <Rewards data={data} />}
          </>
        )}
      </div>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.name}>
        {open && <Detail c={open} busy={busy === open.id} onStart={() => start(open)} onCollect={() => collect(open)} onLeave={() => leave(open)} />}
      </Modal>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/15 py-2">
      <p className="text-[20px] font-bold leading-tight tabular-nums">{value}</p>
      <p className="text-[12px] font-medium text-white/80">{label}</p>
    </div>
  );
}

function ChallengeIcon({ icon, size = 48 }: { icon: string; size?: number }) {
  const I = ICONS[icon] ?? Award;
  return <span className={cx('flex shrink-0 items-center justify-center rounded-full', tone(icon))} style={{ width: size, height: size }}><I style={{ width: size * 0.46, height: size * 0.46 }} /></span>;
}

function statusLine(c: Item) {
  if (c.status === 'collected') return 'Points collected';
  if (c.status === 'completed') return 'Done — collect your points';
  if (c.status === 'active') return c.endDate ? `Ends ${fmtDate(c.endDate)}` : 'Running';
  if (c.status === 'available') return c.period === 'weekly' ? '7 days once started' : '30 days once started';
  return 'Resets tomorrow';
}

function ChallengeCard({ c, busy, onOpen, onStart, onCollect }: { c: Item; busy: boolean; onOpen: () => void; onStart: () => void; onCollect: () => void }) {
  const showBar = c.status !== 'available';
  return (
    <div className="pop-in rounded-[24px] bg-surface p-4 shadow-card">
      <button type="button" onClick={onOpen} className="flex w-full items-start gap-3 text-left" aria-label={`${c.name}: details`}>
        <ChallengeIcon icon={c.icon} />
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span className="text-[16px] font-semibold leading-snug">{c.name}</span>
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-[12px] font-bold text-[#8a6500]"><Star className="h-3 w-3 fill-gold text-gold" />+{c.points}</span>
          </span>
          <span className="mt-0.5 block text-[14px] leading-snug text-muted">{c.description}</span>
        </span>
      </button>
      {showBar && (
        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between text-[13px]">
            <span className="font-semibold tabular-nums">{Math.min(c.progress, c.target)} / {c.target}</span>
            <span className="text-muted">{statusLine(c)}</span>
          </div>
          <Progress value={c.progress} max={c.target} tone={c.status === 'completed' || c.status === 'collected' ? 'bg-brand' : 'bg-brand/70'} label={`${c.name} progress`} />
        </div>
      )}
      <div className="mt-3 flex items-center gap-2">
        {c.status === 'completed' && <ActionButton onClick={onCollect} busy={busy} primary>Collect +{c.points}</ActionButton>}
        {c.status === 'available' && <ActionButton onClick={onStart} busy={busy} primary>Start challenge</ActionButton>}
        {c.status === 'collected' && <span className="flex h-10 items-center gap-1.5 rounded-full bg-brand-soft px-4 text-[14px] font-semibold text-brand-ink"><Check className="h-4 w-4" />Collected</span>}
        <button type="button" onClick={onOpen} className="ml-auto h-10 rounded-full px-3 text-[14px] font-semibold text-muted hover:bg-subtle hover:text-ink">How it works</button>
      </div>
    </div>
  );
}

function ActionButton({ children, onClick, busy, primary }: { children: React.ReactNode; onClick: () => void; busy?: boolean; primary?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={busy}
      className={cx('h-10 rounded-full px-5 text-[14px] font-semibold transition active:scale-[0.98] disabled:opacity-60', primary ? 'bg-button text-white' : 'bg-subtle text-ink')}>
      {busy ? '…' : children}
    </button>
  );
}

function Detail({ c, busy, onStart, onCollect, onLeave }: { c: Item; busy: boolean; onStart: () => void; onCollect: () => void; onLeave: () => void }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <ChallengeIcon icon={c.icon} size={56} />
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-wide text-muted">{c.period} challenge · +{c.points} points</p>
          <p className="mt-0.5 text-[15px]">{c.description}</p>
        </div>
      </div>
      <div className="mt-4 rounded-2xl bg-subtle p-4">
        <p className="text-[14px] font-semibold">How to complete it</p>
        <p className="mt-1 text-[14px] leading-relaxed text-muted">{c.how}</p>
      </div>
      {c.status !== 'available' && (
        <div className="mt-4">
          <div className="mb-1.5 flex justify-between text-[14px]"><span className="font-semibold tabular-nums">{Math.min(c.progress, c.target)} / {c.target}</span><span className="text-muted">{statusLine(c)}</span></div>
          <Progress value={c.progress} max={c.target} />
        </div>
      )}
      <ul className="mt-4 space-y-1.5 text-[14px] text-muted">
        {c.reward && <li className="flex items-center gap-2"><Award className="h-4 w-4 text-gold" />Unlocks the “{c.reward}” badge</li>}
        {!!c.timesDone && <li className="flex items-center gap-2"><Check className="h-4 w-4 text-brand" />Completed {c.timesDone}× before</li>}
        {c.period === 'daily' && <li>Daily challenges are always on and count automatically.</li>}
      </ul>
      <div className="mt-5 flex flex-wrap gap-2">
        {c.status === 'completed' && <ActionButton onClick={onCollect} busy={busy} primary>Collect +{c.points} points</ActionButton>}
        {c.status === 'available' && <ActionButton onClick={onStart} busy={busy} primary>Start challenge</ActionButton>}
        {c.status === 'active' && <ActionButton onClick={onLeave} busy={busy}>Leave challenge</ActionButton>}
      </div>
    </div>
  );
}

function Rewards({ data }: { data: Resp }) {
  const unlocked = data.achievements.filter((a) => a.unlockedAt).length;
  return (
    <div className="mt-4 space-y-4">
      <section className="rounded-[24px] bg-surface p-4 shadow-card">
        <div className="flex items-baseline justify-between"><h2 className="text-[17px] font-semibold">Badges</h2><span className="text-[14px] text-muted">{unlocked} of {data.achievements.length}</span></div>
        <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {data.achievements.map((a) => {
            const I = ICONS[a.icon] ?? Award;
            return (
              <div key={a.id} className={cx('flex flex-col items-center text-center', !a.unlockedAt && 'opacity-55')} title={a.description}>
                <span className={cx('flex h-14 w-14 items-center justify-center rounded-full', a.unlockedAt ? 'bg-gold-soft text-[#a77a00]' : 'bg-subtle text-faint')}>
                  {a.unlockedAt ? <I className="h-6 w-6" /> : <Lock className="h-5 w-5" />}
                </span>
                <span className="mt-1.5 text-[12px] font-semibold leading-tight">{a.name}</span>
              </div>
            );
          })}
        </div>
      </section>
      <section className="rounded-[24px] bg-surface p-4 shadow-card">
        <h2 className="text-[17px] font-semibold">History</h2>
        {data.history.length ? (
          <ul className="mt-2 divide-y divide-line">
            {data.history.map((h) => (
              <li key={h.id} className="flex items-center gap-3 py-2.5 text-[14px]">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{h.name}</span><span className="text-[12px] capitalize text-muted">{h.period} · {fmtDate(h.endDate)}</span></span>
                <span className="tabular-nums text-muted">{Math.min(h.progress, h.target)}/{h.target}</span>
                <span className={cx('w-16 text-right text-[13px] font-semibold', h.points ? 'text-brand-ink' : 'text-faint')}>
                  {h.status === 'collected' ? `+${h.points}` : h.status === 'completed' ? 'Collect' : 'Ended'}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-[14px] text-muted">Finished challenges show up here. An unfinished one just ends — there’s no penalty.</p>}
      </section>
    </div>
  );
}
