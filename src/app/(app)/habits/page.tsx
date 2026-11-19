'use client';
import { Check, Flame, Moon, RotateCcw, Trophy } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Card, ErrorBox, Loading, PageHeader, SectionTitle, Stat, Switch, cx } from '@/components/ui';
import { fmtDate, DAY_SHORT } from '@/lib/shared/dates';
import { useToast } from '@/components/toast';

type HabitsResp = {
  today: { date: string; habits: Record<string, { done: boolean; auto: boolean; note?: string }>; done: number; total: number; pct: number; restDay: boolean };
  habits: { key: string; label: string; hint: string }[];
  current: number; longest: number; weekPct: number; monthPct: number; activeDays30: number; message: string;
  grid: { date: string; pct: number; qualifies: boolean; restDay: boolean }[];
};

export default function HabitsPage() {
  const { data, error, reload } = useApi<HabitsResp>('/api/habits');
  const toast = useToast();
  if (error) return <ErrorBox message={error} onRetry={() => reload()} />;
  if (!data) return <Loading />;
  async function set(habit: string, completed: boolean | null) {
    try { await api('/api/habits', { body: { habit, completed } }); changed(); } catch (e) { toast.error((e as Error).message); }
  }
  return (
    <div>
      <PageHeader title="Habits & Streaks" subtitle="Small daily wins. Rest days count, and a missed day never erases your progress." />
      <Card className="card-pad mb-5 flex flex-col items-center gap-5 sm:flex-row">
        <div className="flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-full bg-move-soft">
          <Flame className="h-7 w-7 text-move" />
          <span className="text-3xl font-semibold tabular">{data.current}</span>
          <span className="text-xs text-muted">day streak</span>
        </div>
        <div className="flex-1 text-center sm:text-left">
          <p className="text-lg font-semibold">{data.message}</p>
          <p className="mt-1 text-sm text-muted">A day counts toward your streak when you complete at least 3 habits. One missed day per week is forgiven automatically.</p>
        </div>
      </Card>
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Current streak" value={`${data.current} days`} tone="move" />
        <Stat label="Longest streak" value={`${data.longest} days`} />
        <Stat label="Weekly consistency" value={`${data.weekPct}%`} tone="brand" />
        <Stat label="Monthly consistency" value={`${data.monthPct}%`} sub={`${data.activeDays30} active days`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="card-pad">
          <SectionTitle action={<span className="text-sm tabular text-muted">{data.today.done}/{data.today.total} · {data.today.pct}%</span>}>Today</SectionTitle>
          <div className="space-y-1">
            {data.habits.map((h) => {
              const s = data.today.habits[h.key];
              return (
                <div key={h.key} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-subtle">
                  <button onClick={() => set(h.key, !s.done)} className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition', s.done ? 'border-brand bg-brand text-white' : 'border-line hover:border-brand')} aria-label={`${s.done ? 'Uncheck' : 'Check'} ${h.label}`}>{s.done && <Check className="h-4 w-4" />}</button>
                  <div className="min-w-0 flex-1"><p className="text-sm font-medium">{h.label}</p><p className="text-xs text-muted">{s.note ?? h.hint}{s.auto ? ' · automatic' : ' · checked by you'}</p></div>
                  {!s.auto && <button className="btn btn-ghost btn-icon h-8 w-8" title="Reset to automatic" aria-label="Reset to automatic" onClick={() => set(h.key, null)}><RotateCcw className="h-3.5 w-3.5" /></button>}
                </div>
              );
            })}
          </div>
          <div className="mt-3 rounded-xl border border-line px-3 py-1">
            <Switch label={<span className="flex items-center gap-2"><Moon className="h-4 w-4 text-score" />Today is a rest day</span>} description="Rest days count as planned movement." checked={data.today.restDay} onChange={(b) => set('rest_day', b ? true : null)} />
          </div>
        </Card>
        <Card className="card-pad">
          <SectionTitle>Last 30 days</SectionTitle>
          <div className="grid grid-cols-7 gap-1.5">
            {data.grid.map((d) => (
              <div key={d.date} title={`${fmtDate(d.date)}: ${d.pct}%`} className={cx('flex aspect-square flex-col items-center justify-center rounded-lg text-[10px]', d.qualifies ? 'bg-brand text-white' : d.pct > 0 ? 'bg-brand-soft text-brand-ink' : 'bg-subtle text-faint')}>
                <span>{DAY_SHORT[new Date(d.date + 'T00:00:00Z').getUTCDay()][0]}</span>
                <span className="font-semibold tabular">{Number(d.date.slice(8))}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-brand" />Streak day (3+ habits)</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-brand-soft" />Some habits</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-subtle" />No check-in</span>
          </div>
          <p className="mt-4 flex items-center gap-2 text-sm text-muted"><Trophy className="h-4 w-4 text-warn" />Reach 7 days for the Seven-Day Consistency badge.</p>
        </Card>
      </div>
    </div>
  );
}
