'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Activity, ChevronLeft, ChevronRight, Droplet, Dumbbell, Flame, Plus, Scale, Trash2, Utensils } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { ErrorBox, Loading, cx } from '@/components/ui';
import { Progress } from '@/components/kit';
import { ProgressModal } from '@/components/quick-actions';
import { addDays, dateRange, DAY_SHORT, fmtDate, weekStartOf } from '@/lib/shared/dates';
import { fmtWater, fmtWeight, kgToLb, mlTo, WATER_UNIT_LABEL, type WaterUnit } from '@/lib/shared/units';
import { useToast } from '@/components/toast';

type Est = { date: string; kcal: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null; coverage: number | null };
type Day = { date: string; minutes: number; workouts: number; active: number; steps: number | null; sleep: number | null; kcal: number };
type Stats = {
  start: string; end: string; today: string; isMinor: boolean; units: { water: WaterUnit; weight: 'kg' | 'lb'; system: string };
  goal: { kcal: number; protein: number; carbs: number; fat: number; fiber: number; growth: boolean } | null;
  meals: { total: number; daysLogged: number };
  nutrition: { estimates: Est[] };
  fitness: { total: number; minutes: number; byType: Record<string, number>; byDay: Day[]; list: { id: string; date: string; type: string; title: string | null; minutes: number; kcal: number }[] };
  hydration: { goalMl: number; goalDays: number; daysLogged: number; byDay: { date: string; ml: number }[] };
  progress: { id: string; date: string; weightKg: number | null; waistCm: number | null; restingHr: number | null; notes: string | null }[];
};

type Unit = 'week' | 'month' | 'year';
type Bucket = { key: string; label: string; short: string; days: string[]; future: boolean };

const pad = (n: number) => String(n).padStart(2, '0');
const n0 = (v: number) => Math.round(v).toLocaleString();
const plural = (n: number, one: string, many = one + 's') => `${n.toLocaleString()} ${n === 1 ? one : many}`;
function localToday() {
  const t = new Date();
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}
function lastDay(y: number, m: number) { return new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); } // m is 0-based

function periodOf(unit: Unit, offset: number, today: string) {
  if (unit === 'week') {
    const start = addDays(weekStartOf(today), offset * 7);
    const end = addDays(start, 6);
    return { start, end, label: `${fmtDate(start)} – ${fmtDate(end)}` };
  }
  const [y, m] = today.split('-').map(Number);
  if (unit === 'month') {
    const d = new Date(Date.UTC(y, m - 1 + offset, 1));
    const yy = d.getUTCFullYear(), mm = d.getUTCMonth();
    return { start: `${yy}-${pad(mm + 1)}-01`, end: `${yy}-${pad(mm + 1)}-${pad(lastDay(yy, mm))}`, label: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }) };
  }
  const yy = y + offset;
  return { start: `${yy}-01-01`, end: `${yy}-12-31`, label: String(yy) };
}

function bucketsFor(unit: Unit, start: string, end: string, today: string): Bucket[] {
  if (unit !== 'year') {
    return dateRange(start, end).map((d) => {
      const dom = Number(d.slice(8));
      return {
        key: d, label: fmtDate(d, 'weekday'), days: [d], future: d > today,
        short: unit === 'week' ? DAY_SHORT[new Date(d + 'T00:00:00Z').getUTCDay()] : [1, 8, 15, 22, 29].includes(dom) ? String(dom) : '',
      };
    });
  }
  const y = Number(start.slice(0, 4));
  return Array.from({ length: 12 }, (_, i) => {
    const ms = `${y}-${pad(i + 1)}-01`;
    return {
      key: ms, short: 'JFMAMJJASOND'[i], future: ms > today,
      label: new Date(Date.UTC(y, i, 1)).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
      days: dateRange(ms, `${y}-${pad(i + 1)}-${pad(lastDay(y, i))}`),
    };
  });
}

/** Average (or sum) of a metric over a bucket's days; days with no data are skipped. */
function agg(b: Bucket, get: (day: string) => number | null | undefined, how: 'avg' | 'sum' = 'avg'): number | null {
  const vals = b.days.map(get).filter((v): v is number => v != null);
  if (!vals.length) return null;
  const s = vals.reduce((a, c) => a + c, 0);
  return how === 'sum' ? s : s / vals.length;
}

export default function StatsPage() {
  const [today] = useState(localToday);
  const [unit, setUnit] = useState<Unit>('week');
  const [offset, setOffset] = useState(0);
  const p = periodOf(unit, offset, today);
  const { data, error, loading, reload } = useApi<Stats>(`/api/stats?start=${p.start}&end=${p.end}`);
  const buckets = useMemo(() => bucketsFor(unit, p.start, p.end, today), [unit, p.start, p.end, today]);
  const fresh = data?.start === p.start;
  const pick = (u: Unit, o: number) => { setUnit(u); setOffset(o); };
  const chips: { label: string; on: boolean; go: () => void }[] = [
    { label: 'This week', on: unit === 'week' && offset === 0, go: () => pick('week', 0) },
    { label: 'Last week', on: unit === 'week' && offset === -1, go: () => pick('week', -1) },
    { label: 'Month', on: unit === 'month', go: () => pick('month', 0) },
    { label: 'Year', on: unit === 'year', go: () => pick('year', 0) },
  ];
  const canNext = p.end < today;

  return (
    <div className="mx-auto max-w-2xl pt-[max(env(safe-area-inset-top),0px)]">
      <h1 className="text-[30px] font-bold tracking-tight">Statistics</h1>
      <p className="mt-0.5 text-[14px] text-muted">Only what you logged. Days you didn’t log stay empty.</p>

      <div className="mt-4 flex gap-1 rounded-full bg-surface p-1 shadow-card" role="tablist" aria-label="Period">
        {chips.map((c) => (
          <button key={c.label} role="tab" aria-selected={c.on} onClick={c.go}
            className={cx('h-10 min-w-0 flex-1 whitespace-nowrap rounded-full px-1 text-[14px] font-semibold transition', c.on ? 'bg-button text-white' : 'text-ink hover:bg-subtle')}>
            {c.label}
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between rounded-full bg-surface p-1.5 shadow-card">
        <button onClick={() => setOffset((o) => o - 1)} aria-label="Previous period" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-subtle"><ChevronLeft className="h-5 w-5" /></button>
        <span className="text-[15px] font-semibold" aria-live="polite">{p.label}</span>
        <button onClick={() => setOffset((o) => o + 1)} disabled={!canNext} aria-label="Next period" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-subtle disabled:opacity-30"><ChevronRight className="h-5 w-5" /></button>
      </div>

      {error && <div className="mt-4"><ErrorBox message={error} onRetry={() => reload()} /></div>}
      {!data && !error && <div className="mt-4 rounded-[24px] bg-surface"><Loading /></div>}
      {data && (
        <div className={cx('mt-4 space-y-4 transition-opacity', (loading || !fresh) && 'opacity-60')}>
          {p.start > today ? (
            <Card><p className="py-6 text-center text-[15px] text-muted">This period hasn’t started yet.</p></Card>
          ) : (
            <>
              <Summary d={data} />
              <Nutrition d={data} buckets={buckets} unit={unit} />
              <ActivityCard d={data} buckets={buckets} unit={unit} />
              <Workouts d={data} />
              <Hydration d={data} buckets={buckets} unit={unit} />
              <Body d={data} p={p} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ───────────────────────── shared pieces ─────────────────────────

function Card({ children, id, className }: { children: React.ReactNode; id?: string; className?: string }) {
  return <section id={id} className={cx('scroll-mt-6 rounded-[24px] bg-surface p-4 shadow-card sm:p-5', className)}>{children}</section>;
}
function CardHead({ icon, tone, title, sub, action }: { icon: React.ReactNode; tone: string; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-full [&>svg]:h-5 [&>svg]:w-5', tone)}>{icon}</span>
      <div className="min-w-0 flex-1"><h2 className="text-[17px] font-semibold leading-tight">{title}</h2>{sub && <p className="text-[13px] text-muted">{sub}</p>}</div>
      {action}
    </div>
  );
}
function EmptyNote({ text, href, cta }: { text: string; href?: string; cta?: string }) {
  return (
    <div className="rounded-2xl bg-subtle px-4 py-5 text-center">
      <p className="text-[14px] text-muted">{text}</p>
      {href && cta && <Link href={href} className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-full bg-button px-4 text-[14px] font-semibold text-white"><Plus className="h-4 w-4" />{cta}</Link>}
    </div>
  );
}
function Fact({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-subtle px-3 py-2.5">
      <p className="truncate text-[12px] font-medium text-muted">{label}</p>
      <p className="text-[18px] font-bold leading-tight tabular-nums">{value}</p>
      {sub && <p className="truncate text-[12px] text-muted">{sub}</p>}
    </div>
  );
}

/** Tappable bar chart: one bar per day (or month in the year view). */
function Bars({ items, color, goal, fmt, selected, onSelect, goalLabel }: {
  items: (Bucket & { value: number | null })[]; color: string; goal?: number | null; fmt: (v: number) => string;
  selected: string | null; onSelect: (k: string) => void; goalLabel?: string;
}) {
  const H = 150;
  const max = Math.max(goal ?? 0, ...items.map((i) => i.value ?? 0)) * 1.08 || 1;
  return (
    <div>
      <div className="relative flex items-end gap-[3px]" style={{ height: H }}>
        {goal ? <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-ink/20" style={{ bottom: (goal / max) * H }} /> : null}
        {items.map((i) => {
          const h = i.value ? Math.max(5, (i.value / max) * H) : 0;
          const on = selected === i.key;
          return (
            <button key={i.key} type="button" disabled={i.future} onClick={() => onSelect(i.key)} aria-pressed={on}
              aria-label={`${i.label}: ${i.future ? 'not yet' : i.value == null || i.value === 0 ? 'nothing logged' : fmt(i.value)}`}
              className="relative flex h-full min-w-0 flex-1 items-end justify-center disabled:cursor-default">
              {h > 0
                ? <span className={cx('w-full max-w-[30px] rounded-t-[7px] rounded-b-[3px] transition-all duration-300', selected && !on && 'opacity-40')} style={{ height: h, background: color }} />
                : <span className={cx('h-[4px] w-full max-w-[30px] rounded-full', i.future ? 'bg-line/50' : 'bg-line')} />}
              {on && <span className="absolute -bottom-[7px] h-1.5 w-1.5 rounded-full bg-ink" />}
            </button>
          );
        })}
      </div>
      <div className="mt-2.5 flex gap-[3px]">
        {items.map((i) => <span key={i.key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center text-[11px] font-medium text-muted">{i.short}</span>)}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12px] text-muted">
        {goal ? <span className="flex items-center gap-2"><span className="inline-block w-5 border-t-2 border-dashed border-ink/30" />{goalLabel ?? 'Goal'} {fmt(goal)}</span> : <span />}
        {!selected && <span>Tap a bar for details</span>}
      </div>
    </div>
  );
}

function useSelection(buckets: Bucket[], today: string) {
  const def = buckets.find((b) => b.days.includes(today))?.key ?? null;
  const [sel, setSel] = useState<string | null>(null);
  const key = sel && buckets.some((b) => b.key === sel) ? sel : def;
  const b = buckets.find((x) => x.key === key) ?? null;
  return { key, bucket: b, select: (k: string) => setSel(k) };
}

function DetailBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4 rounded-2xl bg-subtle p-3.5">
      <p className="text-[13px] font-semibold text-muted">{title}</p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

// ───────────────────────── sections ─────────────────────────

function Summary({ d }: { d: Stats }) {
  const logged = d.nutrition.estimates.filter((e) => e.kcal != null);
  const avgKcal = logged.length ? logged.reduce((s, e) => s + (e.kcal ?? 0), 0) / logged.length : null;
  const active = d.fitness.byDay.reduce((s, x) => s + x.active, 0);
  return (
    <div className="grid grid-cols-2 gap-3">
      <Tile icon={<Utensils />} tone="bg-brand-soft text-brand-ink" label="Avg eaten / day" value={avgKcal != null ? `${n0(avgKcal)}` : '—'} unit={avgKcal != null ? 'kcal' : undefined} sub={`${plural(logged.length, 'day')} logged`} />
      <Tile icon={<Activity />} tone="bg-move-soft text-move" label="Active time" value={n0(active)} unit="min" sub={plural(d.fitness.byDay.filter((x) => x.active > 0 || (x.steps ?? 0) >= 7500).length, 'active day')} />
      <Tile icon={<Dumbbell />} tone="bg-score-soft text-score" label="Workouts" value={String(d.fitness.total)} sub={`${n0(d.fitness.minutes)} min in total`} />
      <Tile icon={<Droplet />} tone="bg-water-soft text-water" label="Water goal reached" value={String(d.hydration.goalDays)} unit={d.hydration.goalDays === 1 ? 'day' : 'days'} sub={`${plural(d.hydration.daysLogged, 'day')} logged`} />
    </div>
  );
}
function Tile({ icon, tone, label, value, unit, sub }: { icon: React.ReactNode; tone: string; label: string; value: string; unit?: string; sub: string }) {
  return (
    <div className="rounded-[22px] bg-surface p-3.5 shadow-card">
      <span className={cx('flex h-9 w-9 items-center justify-center rounded-full [&>svg]:h-[18px] [&>svg]:w-[18px]', tone)}>{icon}</span>
      <p className="mt-2 text-[13px] font-medium text-muted">{label}</p>
      <p className="text-[22px] font-bold leading-tight tabular-nums">{value}{unit && <span className="ml-1 text-[14px] font-semibold text-muted">{unit}</span>}</p>
      <p className="text-[12px] text-muted">{sub}</p>
    </div>
  );
}

function Nutrition({ d, buckets, unit }: { d: Stats; buckets: Bucket[]; unit: Unit }) {
  const est = useMemo(() => new Map(d.nutrition.estimates.map((e) => [e.date, e])), [d.nutrition.estimates]);
  const s = useSelection(buckets, d.today);
  const kcalOf = (day: string) => est.get(day)?.kcal ?? null;
  const items = buckets.map((b) => ({ ...b, value: agg(b, kcalOf) }));
  const logged = d.nutrition.estimates.filter((e) => e.kcal != null);
  const avg = (k: 'carbs' | 'fat' | 'protein' | 'fiber') => (logged.length ? logged.reduce((t, e) => t + (e[k] ?? 0), 0) / logged.length : 0);
  const sel = s.bucket;
  const selDays = sel ? sel.days.map((x) => est.get(x)).filter((e): e is Est => !!e && e.kcal != null) : [];
  const m = (k: 'kcal' | 'carbs' | 'fat' | 'protein' | 'fiber') => (selDays.length ? selDays.reduce((t, e) => t + (e[k] ?? 0), 0) / selDays.length : 0);
  const goalLabel = d.goal?.growth ? 'Healthy-growth amount' : 'Daily goal';
  return (
    <Card>
      <CardHead icon={<Utensils />} tone="bg-brand-soft text-brand-ink" title="Nutrition" sub={unit === 'year' ? 'Average per logged day, by month · estimates' : 'Calories per day · estimates from logged food'} />
      {!logged.length ? <EmptyNote text="No meals logged in this period." href="/log" cta="Log food" /> : (
        <>
          <Bars items={items} color="rgb(var(--brand))" goal={d.goal?.kcal} goalLabel={goalLabel} fmt={(v) => `${n0(v)} kcal`} selected={s.key} onSelect={s.select} />
          {sel && (
            <DetailBox title={`${sel.label}${unit === 'year' && selDays.length ? ` · avg of ${plural(selDays.length, 'logged day')}` : ''}`}>
              {selDays.length ? (
                <>
                  <p className="text-[22px] font-bold tabular-nums">{n0(m('kcal'))} <span className="text-[14px] font-semibold text-muted">kcal{d.goal ? ` of ${n0(d.goal.kcal)}` : ''}</span></p>
                  <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                    <Macro label="Carbs" v={m('carbs')} color="text-carbs" />
                    <Macro label="Fats" v={m('fat')} color="text-fat" />
                    <Macro label="Protein" v={m('protein')} color="text-protein" />
                    <Macro label="Fiber" v={m('fiber')} color="text-fiber" />
                  </div>
                  {unit !== 'year' && <Link href={`/journal?date=${sel.key}`} className="mt-3 inline-block text-[14px] font-semibold text-brand-ink">Open this day’s meals →</Link>}
                  {selDays.some((e) => (e.coverage ?? 100) < 100) && <p className="mt-2 text-[12px] text-muted">Some foods that day have no calorie numbers, so the total may be low.</p>}
                </>
              ) : <p className="text-[14px] text-muted">{sel.future ? 'Not yet.' : 'Nothing logged.'}</p>}
            </DetailBox>
          )}
          <div className="mt-4 space-y-2.5">
            <p className="text-[13px] font-semibold text-muted">Average per logged day</p>
            <MacroBar label="Carbs" v={avg('carbs')} goal={d.goal?.carbs} tone="bg-carbs" />
            <MacroBar label="Fats" v={avg('fat')} goal={d.goal?.fat} tone="bg-fat" />
            <MacroBar label="Protein" v={avg('protein')} goal={d.goal?.protein} tone="bg-protein" />
            <MacroBar label="Fiber" v={avg('fiber')} goal={d.goal?.fiber} tone="bg-fiber" />
          </div>
        </>
      )}
    </Card>
  );
}
function Macro({ label, v, color }: { label: string; v: number; color: string }) {
  return <div className="rounded-xl bg-surface py-1.5"><p className={cx('text-[15px] font-bold tabular-nums', color)}>{n0(v)}g</p><p className="text-[11px] text-muted">{label}</p></div>;
}
function MacroBar({ label, v, goal, tone }: { label: string; v: number; goal?: number; tone: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-[13px]"><span className="font-medium">{label}</span><span className="tabular-nums text-muted">{n0(v)}{goal ? ` / ${n0(goal)}` : ''} g</span></div>
      <Progress value={v} max={goal || v || 1} tone={tone} label={`${label} average`} />
    </div>
  );
}

function ActivityCard({ d, buckets, unit }: { d: Stats; buckets: Bucket[]; unit: Unit }) {
  const by = useMemo(() => new Map(d.fitness.byDay.map((x) => [x.date, x])), [d.fitness.byDay]);
  const s = useSelection(buckets, d.today);
  const items = buckets.map((b) => ({ ...b, value: agg(b, (day) => by.get(day)?.active) }));
  const any = d.fitness.byDay.some((x) => x.active > 0 || x.steps || x.sleep);
  const sel = s.bucket;
  const sd = sel ? sel.days.map((x) => by.get(x)).filter((x): x is Day => !!x) : [];
  const avg = (f: (x: Day) => number | null) => { const v = sd.map(f).filter((x): x is number => x != null && x > 0); return v.length ? v.reduce((a, c) => a + c, 0) / v.length : null; };
  const sum = (f: (x: Day) => number) => sd.reduce((a, x) => a + f(x), 0);
  const stepDays = d.fitness.byDay.filter((x) => x.steps);
  return (
    <Card>
      <CardHead icon={<Activity />} tone="bg-move-soft text-move" title="Activity" sub={unit === 'year' ? 'Average active minutes per day, by month' : 'Active minutes per day'} />
      {!any ? <EmptyNote text="No workouts, steps or sleep recorded in this period." href="/activity?log=1" cta="Log a workout" /> : (
        <>
          <Bars items={items} color="rgb(var(--move))" fmt={(v) => `${n0(v)} min`} selected={s.key} onSelect={s.select} />
          {sel && (
            <DetailBox title={sel.label}>
              {sd.length ? (
                <div className="grid grid-cols-2 gap-2">
                  <Fact label={unit === 'year' ? 'Active min / day' : 'Active minutes'} value={unit === 'year' ? n0(sum((x) => x.active) / sd.length) : n0(sum((x) => x.active))} />
                  <Fact label={unit === 'year' ? 'Avg steps (days recorded)' : 'Steps'} value={avg((x) => x.steps) != null ? n0(avg((x) => x.steps)!) : '—'} />
                  <Fact label="Burned (estimate)" value={`${n0(sum((x) => x.kcal))} kcal`} sub="workouts + steps" />
                  <Fact label={unit === 'year' ? 'Avg sleep' : 'Sleep'} value={avg((x) => x.sleep) != null ? `${(avg((x) => x.sleep)! / 60).toFixed(1)} h` : '—'} />
                </div>
              ) : <p className="text-[14px] text-muted">{sel.future ? 'Not yet.' : 'Nothing recorded.'}</p>}
            </DetailBox>
          )}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Fact label="Avg steps" value={stepDays.length ? n0(stepDays.reduce((a, x) => a + (x.steps ?? 0), 0) / stepDays.length) : '—'} sub={`${plural(stepDays.length, 'day')} recorded`} />
            <Fact label="Burned" value={n0(d.fitness.byDay.reduce((a, x) => a + x.kcal, 0))} sub="kcal · estimate" />
            <Fact label="Avg sleep" value={(() => { const v = d.fitness.byDay.filter((x) => x.sleep); return v.length ? `${(v.reduce((a, x) => a + (x.sleep ?? 0), 0) / v.length / 60).toFixed(1)} h` : '—'; })()} sub="nights recorded" />
          </div>
        </>
      )}
    </Card>
  );
}

function Workouts({ d }: { d: Stats }) {
  const types = Object.entries(d.fitness.byType).sort((a, b) => b[1] - a[1]);
  const max = types[0]?.[1] ?? 1;
  return (
    <Card>
      <CardHead icon={<Dumbbell />} tone="bg-score-soft text-score" title="Workouts" sub={`${plural(d.fitness.total, 'session')} · ${n0(d.fitness.minutes)} min`}
        action={<Link href="/activity" className="rounded-full bg-subtle px-3 py-1.5 text-[13px] font-semibold">All workouts</Link>} />
      {!d.fitness.total ? <EmptyNote text="No workouts logged in this period." href="/activity?log=1" cta="Log a workout" /> : (
        <>
          <div className="space-y-2">
            {types.map(([t, c]) => (
              <div key={t}>
                <div className="mb-1 flex justify-between text-[13px]"><span className="font-medium">{t}</span><span className="tabular-nums text-muted">{c}×</span></div>
                <Progress value={c} max={max} tone="bg-score" label={`${t} sessions`} />
              </div>
            ))}
          </div>
          <ul className="mt-4 divide-y divide-line">
            {d.fitness.list.slice(0, 8).map((w) => (
              <li key={w.id} className="flex items-center gap-3 py-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-score-soft text-score"><Flame className="h-4 w-4" /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{w.title || w.type}</span><span className="text-[12px] text-muted">{fmtDate(w.date)} · {w.minutes} min</span></span>
                <span className="text-[13px] tabular-nums text-muted">~{n0(w.kcal)} kcal</span>
              </li>
            ))}
          </ul>
          {d.fitness.list.length > 8 && <p className="text-[12px] text-muted">Showing the latest 8. See every workout under All workouts.</p>}
        </>
      )}
    </Card>
  );
}

function Hydration({ d, buckets, unit }: { d: Stats; buckets: Bucket[]; unit: Unit }) {
  const u = d.units.water;
  const by = useMemo(() => new Map(d.hydration.byDay.map((x) => [x.date, x.ml])), [d.hydration.byDay]);
  const s = useSelection(buckets, d.today);
  const items = buckets.map((b) => ({ ...b, value: agg(b, (day) => { const v = by.get(day); return v ? mlTo(v, u) : null; }) }));
  const goal = mlTo(d.hydration.goalMl, u);
  const fmt = (v: number) => `${u === 'ml' ? n0(v) : (Math.round(v * 10) / 10).toString()} ${WATER_UNIT_LABEL[u]}`;
  const sel = s.bucket;
  const sv = sel ? agg(sel, (day) => by.get(day) || null) : null;
  const goalDays = sel ? sel.days.filter((x) => (by.get(x) ?? 0) >= d.hydration.goalMl).length : 0;
  return (
    <Card>
      <CardHead icon={<Droplet />} tone="bg-water-soft text-water" title="Hydration" sub={unit === 'year' ? 'Average per logged day, by month' : 'Water per day'}
        action={<Link href="/hydration" className="rounded-full bg-subtle px-3 py-1.5 text-[13px] font-semibold">History</Link>} />
      {!d.hydration.daysLogged ? <EmptyNote text="No water logged in this period." href="/hydration" cta="Log water" /> : (
        <>
          <Bars items={items} color="rgb(var(--water))" goal={goal} goalLabel="Typical daily goal" fmt={fmt} selected={s.key} onSelect={s.select} />
          {sel && (
            <DetailBox title={sel.label}>
              {sv != null ? (
                <p className="text-[15px]"><span className="text-[22px] font-bold tabular-nums">{fmtWater(sv, u)}</span>
                  <span className="ml-2 text-muted">{unit === 'year' ? `avg · goal reached on ${plural(goalDays, 'day')}` : sv >= d.hydration.goalMl ? 'Goal reached' : `${Math.round((sv / d.hydration.goalMl) * 100)}% of goal`}</span></p>
              ) : <p className="text-[14px] text-muted">{sel.future ? 'Not yet.' : 'No water logged.'}</p>}
            </DetailBox>
          )}
        </>
      )}
    </Card>
  );
}

function Body({ d, p }: { d: Stats; p: { start: string; end: string } }) {
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const toast = useToast();
  const lb = d.units.weight === 'lb';
  const inPeriod = d.progress.filter((x) => x.weightKg != null && x.date >= p.start && x.date <= p.end);
  const pts = inPeriod.map((x) => ({ id: x.id, date: x.date, v: lb ? kgToLb(x.weightKg!) : x.weightKg! }));
  const latest = [...d.progress].reverse().find((x) => x.weightKg != null);
  async function del(id: string) {
    try { await api(`/api/progress?id=${id}`, { method: 'DELETE' }); toast.success('Measurement deleted'); changed(); } catch (e) { toast.error((e as Error).message); }
  }
  return (
    <Card id="body">
      <CardHead icon={<Scale />} tone="bg-gold-soft text-[#a77a00]" title={d.isMinor ? 'Body measurements' : 'Weight & body'} sub="Private · only you can see this"
        action={<button onClick={() => setOpen(true)} className="flex h-9 items-center gap-1 rounded-full bg-button px-3 text-[13px] font-semibold text-white"><Plus className="h-4 w-4" />Add</button>} />
      {d.isMinor && <p className="mb-3 rounded-2xl bg-subtle p-3 text-[13px] text-muted">Under 18 there are no weight targets or weight-loss tracking. Your body is still growing — measurements here are just your own records.</p>}
      {!d.isMinor && (pts.length >= 2 ? <WeightLine pts={pts} unit={lb ? 'lb' : 'kg'} sel={sel} onSel={setSel} /> : (
        <EmptyNote text={pts.length === 1 ? 'One weight logged in this period. Add another to see a trend.' : 'No weight logged in this period.'} />
      ))}
      {d.progress.length > 0 ? (
        <ul className="mt-3 divide-y divide-line">
          {[...d.progress].reverse().slice(0, 6).map((x) => (
            <li key={x.id} className="flex items-center gap-3 py-2.5 text-[14px]">
              <span className="w-16 shrink-0 font-medium">{fmtDate(x.date)}</span>
              <span className="min-w-0 flex-1 truncate text-muted">
                {[x.weightKg != null ? fmtWeight(x.weightKg, d.units.weight) : null, x.waistCm != null ? `Waist ${d.units.system === 'imperial' ? `${(x.waistCm / 2.54).toFixed(1)} in` : `${x.waistCm.toFixed(1)} cm`}` : null, x.restingHr != null ? `${x.restingHr} bpm` : null].filter(Boolean).join(' · ')}
              </span>
              <button onClick={() => del(x.id)} aria-label={`Delete measurement from ${fmtDate(x.date)}`} className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-danger"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      ) : d.isMinor && <EmptyNote text="No measurements yet." />}
      <ProgressModal open={open} onClose={() => setOpen(false)} today={d.today} unit={d.units.weight} currentKg={latest?.weightKg ?? null} />
    </Card>
  );
}

function WeightLine({ pts, unit, sel, onSel }: { pts: { id: string; date: string; v: number }[]; unit: string; sel: string | null; onSel: (id: string) => void }) {
  const W = 320, H = 130, P = 12;
  const lo = Math.min(...pts.map((x) => x.v)), hi = Math.max(...pts.map((x) => x.v));
  const span = Math.max(1, hi - lo);
  const xy = pts.map((x, i) => ({ ...x, x: P + (i * (W - 2 * P)) / (pts.length - 1), y: P + ((hi - x.v) / span) * (H - 2 * P) }));
  const cur = xy.find((x) => x.id === sel) ?? xy[xy.length - 1];
  const change = xy[xy.length - 1].v - xy[0].v;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Weight from ${fmtDate(xy[0].date)} to ${fmtDate(xy[xy.length - 1].date)}`}>
        <polyline points={xy.map((x) => `${x.x},${x.y}`).join(' ')} fill="none" stroke="rgb(var(--brand))" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {xy.map((x) => (
          <circle key={x.id} cx={x.x} cy={x.y} r={x.id === cur.id ? 7 : 5} fill={x.id === cur.id ? 'rgb(var(--brand))' : '#fff'} stroke="rgb(var(--brand))" strokeWidth="2.5"
            className="cursor-pointer" tabIndex={0} role="button" aria-label={`${fmtDate(x.date)}: ${x.v.toFixed(1)} ${unit}`}
            onClick={() => onSel(x.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSel(x.id)} />
        ))}
      </svg>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Fact label={fmtDate(cur.date, 'weekday')} value={`${cur.v.toFixed(1)} ${unit}`} />
        <Fact label="Change in this period" value={`${change > 0 ? '+' : ''}${change.toFixed(1)} ${unit}`} sub={plural(pts.length, 'entry', 'entries')} />
      </div>
    </div>
  );
}

