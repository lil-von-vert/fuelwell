'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Apple, BookOpen, Camera, ChartColumn, ChefHat, Check, ChevronsUpDown, CalendarDays, Compass, Droplet, Droplets, Dumbbell, Flame, Footprints, Leaf, Lock,
  Medal, Moon, MoreHorizontal, PartyPopper, Plus, Star, Trophy, UtensilsCrossed, Wheat,
} from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Button, ErrorBox, Modal, NumberInput, Ring, Skeleton, cx } from '@/components/ui';
import { MealTile } from '@/components/meal-card';
import { fmtWater, kgToLb, lbToKg, ML_PER, WATER_UNIT_LABEL, type WaterUnit } from '@/lib/shared/units';
import { useToast } from '@/components/toast';

type Macros = { kcal: number; protein: number; carbs: number; fat: number };
type Dash = {
  today: string; isMinor: boolean; units: { water: WaterUnit };
  meals: { items: { id: string; slot: string; servings: number; logged: boolean; meal: { name: string; prep: number; event?: unknown; nutrition?: { kcal: number } | null } }[] };
  hydration: { totalMl: number; goalMl: number };
  intake: null | { eaten: Macros; goal: Macros | null };
  mealsLoggedToday: number; foodGroupsToday: number;
  workout: null | { title: string; kind: string; duration: number; completed: boolean };
  score: { score: number } | null;
  activity: { burned: number | null; activeMin: number; steps: number | null };
  weight: null | { kg: number; changeKg: number | null; unit: 'kg' | 'lb'; logged: boolean };
  fasting: null | { activeSince: string | null; targetHours: number; startInMin: number };
  fiber: null | { eaten: number; goal: number | null };
  awards: { unlocked: { id: string; name: string; icon: string }[]; total: number };
};

const AWARD_ICON: Record<string, typeof Star> = {
  utensils: UtensilsCrossed, camera: Camera, dumbbell: Dumbbell, flame: Flame, droplet: Droplet, droplets: Droplets, chef: ChefHat, trophy: Trophy, calendar: CalendarDays,
  star: Star, apple: Apple, leaf: Leaf, moon: Moon, compass: Compass, wheat: Wheat, book: BookOpen, medal: Medal, chart: ChartColumn, party: PartyPopper,
};

const fmtDur = (min: number) => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m`;

/* ───────────── building blocks ───────────── */

function BigCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cx('rounded-[32px] bg-surface p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)]', className)}>{children}</section>;
}

function Label({ children, onToggle }: { children: React.ReactNode; onToggle?: () => void }) {
  if (!onToggle) return <p className="text-[17px] font-medium text-muted">{children}</p>;
  return (
    <button onClick={onToggle} className="flex items-center gap-1 text-[17px] font-medium text-muted">
      {children}<ChevronsUpDown className="h-4 w-4" />
    </button>
  );
}

function Big({ children, unit, faded }: { children: React.ReactNode; unit?: string; faded?: boolean }) {
  return (
    <p className={cx('mt-3 font-bold leading-none tracking-tight tabular', faded ? 'text-[40px] text-faint' : 'text-[52px]')}>
      {children}{unit && <span className="ml-1.5 text-[28px] font-semibold text-faint">{unit}</span>}
    </p>
  );
}

function Circle({ href, onClick, children, ring, label, busy }: { href?: string; onClick?: () => void; children: React.ReactNode; ring?: { value: number; max: number }; label: string; busy?: boolean }) {
  const inner = ring
    ? <Ring value={ring.value} max={ring.max} size={92} stroke={8} color="rgb(var(--ink))" track="rgb(var(--subtle))">{children}</Ring>
    : <span className="flex h-[92px] w-[92px] items-center justify-center rounded-full bg-subtle">{children}</span>;
  const cls = cx('shrink-0 transition active:scale-95', busy && 'opacity-50');
  return href ? <Link href={href} aria-label={label} className={cls}>{inner}</Link> : <button onClick={onClick} disabled={busy} aria-label={label} className={cls}>{inner}</button>;
}

function Footer({ children, href }: { children: React.ReactNode; href: string }) {
  return (
    <div className="mt-6 flex items-center justify-between gap-3 text-[15px] text-muted">
      <span className="min-w-0 truncate">{children}</span>
      <Link href={href} aria-label="More" className="-mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-subtle"><MoreHorizontal className="h-5 w-5" /></Link>
    </div>
  );
}

function CenterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="mt-5 flex items-center justify-center gap-2 border-t border-line pt-5 text-[16px] font-semibold">{children}</Link>;
}

/* ───────────── cards ───────────── */

function CaloriesCard({ intake }: { intake: NonNullable<Dash['intake']> }) {
  const [showLeft, setShowLeft] = useState(false);
  const { eaten, goal } = intake;
  const left = goal ? goal.kcal - eaten.kcal : null;
  const macros: { key: keyof Macros; label: string }[] = [{ key: 'carbs', label: 'Carbs' }, { key: 'fat', label: 'Fats' }, { key: 'protein', label: 'Proteins' }];
  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Label onToggle={goal ? () => setShowLeft((v) => !v) : undefined}>{showLeft && left != null ? (left < 0 ? 'Calories over' : 'Calories left') : 'Calories eaten'}</Label>
          <Big>{(showLeft && left != null ? Math.abs(left) : eaten.kcal).toLocaleString()}</Big>
        </div>
        <Circle href="/journal?add=1" label="Log food" ring={{ value: eaten.kcal, max: goal?.kcal ?? 1 }}><Plus className="h-8 w-8" strokeWidth={2.25} /></Circle>
      </div>
      <div className="mt-7 grid grid-cols-3 gap-5">
        {macros.map((m) => (
          <div key={m.key} className="min-w-0">
            <p className="text-[16px] font-medium text-muted">{m.label}</p>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-subtle">
              <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${goal ? Math.min(100, (eaten[m.key] / Math.max(1, goal[m.key])) * 100) : 0}%` }} />
            </div>
            <p className="mt-2.5 text-[15px] font-semibold tabular">{eaten[m.key]}<span className="font-normal text-muted">{goal ? ` / ${goal[m.key]}g` : 'g'}</span></p>
          </div>
        ))}
      </div>
      <Footer href={goal ? '/meals?tab=plan' : '/settings?section=basic'}>{goal ? `Goal: ${goal.kcal.toLocaleString()} kcal` : 'Add height & weight for a goal'}</Footer>
    </BigCard>
  );
}

function BalanceCard({ meals, groups }: { meals: number; groups: number }) {
  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div><Label>Meals logged</Label><Big>{meals}</Big></div>
        <Circle href="/journal?add=1" label="Log food" ring={{ value: groups, max: 8 }}><Plus className="h-8 w-8" strokeWidth={2.25} /></Circle>
      </div>
      <Footer href="/journal">Food groups today: {groups} of 8</Footer>
    </BigCard>
  );
}

function ActivityCard({ d }: { d: Dash }) {
  const minor = d.isMinor;
  const [showMin, setShowMin] = useState(minor);
  const a = d.activity;
  const w = d.workout;
  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Label onToggle={minor ? undefined : () => setShowMin((v) => !v)}>{showMin ? 'Active minutes' : 'Calories burned'}</Label>
          {showMin || a.burned == null ? <Big unit="min">{a.activeMin}</Big> : <Big unit="est.">{a.burned.toLocaleString()}</Big>}
        </div>
        <Circle href="/activity?log=1" label="Log workout"><Plus className="h-8 w-8" strokeWidth={2.25} /></Circle>
      </div>
      <div className="mt-6 flex items-center justify-between gap-4">
        <div>
          <p className="text-[16px] font-medium text-muted">Steps</p>
          <p className="mt-1 text-[22px] font-bold tabular">{a.steps != null ? a.steps.toLocaleString() : '—'}</p>
        </div>
        <Link href="/integrations" aria-label="Add steps" className="shrink-0">
          <Ring value={a.steps ?? 0} max={10000} size={64} stroke={6} color="rgb(var(--ink))" track="rgb(var(--subtle))"><Footprints className="h-6 w-6" /></Ring>
        </Link>
      </div>
      <Footer href="/activity">{w ? (w.kind === 'rest' ? 'Today: rest day' : `${w.completed ? 'Done' : 'Today'}: ${w.title} · ${w.duration} min`) : 'No workout planned'}</Footer>
    </BigCard>
  );
}

function MealPlanCard({ d }: { d: Dash }) {
  const items = d.meals.items.filter((m) => !m.meal.event);
  if (!items.length) return null;
  return (
    <BigCard>
      <Label>Meal plan</Label>
      <div className="mt-2 divide-y divide-line">
        {items.map((m) => (
          <Link key={m.id} href="/meals" className="flex items-center gap-4 py-4 last:pb-0">
            <span className="relative shrink-0">
              <MealTile slot={m.slot} className="h-[68px] w-[68px] rounded-full" />
              {m.logged && <span className="absolute -right-0.5 -top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white ring-2 ring-surface"><Check className="h-3.5 w-3.5" /></span>}
            </span>
            <span className="min-w-0">
              <span className="block text-[18px] font-semibold leading-snug">{m.meal.name}</span>
              <span className="mt-0.5 block text-[15px] text-muted">{m.meal.nutrition && !d.isMinor ? `${Math.round(m.meal.nutrition.kcal * m.servings)} kcal • ` : ''}{m.meal.prep} min</span>
            </span>
          </Link>
        ))}
      </div>
    </BigCard>
  );
}

function Glass({ full, plus }: { full: boolean; plus?: boolean }) {
  return (
    <svg viewBox="0 0 40 48" className="h-auto w-full" aria-hidden>
      <path d="M4 4h32l-3.5 38a4 4 0 0 1-4 3.6H11.5a4 4 0 0 1-4-3.6L4 4z" fill={full ? 'rgb(var(--water))' : 'rgb(var(--water-soft))'} />
      <path d="M11 11l1.6 22" stroke="white" strokeOpacity={full ? 0.45 : 0.9} strokeWidth="3" strokeLinecap="round" />
      {plus && <path d="M20 19v12M14 25h12" stroke="rgb(var(--ink))" strokeWidth="2.5" strokeLinecap="round" />}
    </svg>
  );
}

function WaterCard({ d }: { d: Dash }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const unit = d.units.water;
  const glassMl = unit === 'oz' || unit === 'cup' ? 8 * ML_PER.oz : 250;
  const count = Math.min(18, Math.max(6, Math.ceil(d.hydration.goalMl / glassMl / 6) * 6));
  const filled = Math.floor(d.hydration.totalMl / glassMl + 0.01);
  async function addGlass() {
    setBusy(true);
    try { await api('/api/hydration', { body: { amountMl: Math.round(glassMl) } }); changed(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0"><Label>Water</Label><Big unit={WATER_UNIT_LABEL[unit]}>{fmtWater(d.hydration.totalMl, unit, false)}</Big></div>
        <Circle onClick={addGlass} busy={busy} label="Add a glass of water" ring={{ value: d.hydration.totalMl, max: d.hydration.goalMl }}><Plus className="h-8 w-8" strokeWidth={2.25} /></Circle>
      </div>
      <div className="mt-6 grid grid-cols-6 gap-x-4 gap-y-4">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} onClick={i >= filled ? addGlass : undefined} disabled={busy} aria-label={i >= filled ? 'Add a glass' : 'Glass drunk'} className={cx('transition', i >= filled && 'active:scale-95')}>
            <Glass full={i < filled} plus={i === filled} />
          </button>
        ))}
      </div>
      <Footer href="/hydration">Goal: {fmtWater(d.hydration.goalMl, unit)}</Footer>
    </BigCard>
  );
}

function FastingCard({ f }: { f: NonNullable<Dash['fasting']> }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const elapsed = f.activeSince ? (now - new Date(f.activeSince).getTime()) / 60000 : 0;
  async function toggle() {
    setBusy(true);
    try { await api('/api/fasting', { body: f.activeSince ? { action: 'end' } : { action: 'start', targetHours: f.targetHours } }); changed(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0"><Label>Fasting</Label>{f.activeSince ? <Big>{fmtDur(elapsed)}</Big> : <Big faded>Ready to start?</Big>}</div>
        <Circle onClick={toggle} busy={busy} label={f.activeSince ? 'End fast' : 'Start fast'}><span className="text-[17px] font-extrabold tracking-tight">{f.activeSince ? 'END' : 'START'}</span></Circle>
      </div>
      <div className="mt-6">
        <p className="text-[16px] font-medium text-muted">{f.activeSince ? 'Time left' : 'Should start in'}</p>
        <p className="mt-1 text-[22px] font-bold tabular">{f.activeSince ? fmtDur(Math.max(0, f.targetHours * 60 - elapsed)) : f.startInMin > 0 ? fmtDur(f.startInMin) : 'Now'}</p>
      </div>
      <Footer href="/fasting">Goal: {f.targetHours}h</Footer>
    </BigCard>
  );
}

function ScoreCard({ d }: { d: Dash }) {
  const s = d.score?.score ?? null;
  const word = s == null ? 'No score yet' : s >= 80 ? 'Excellent' : s >= 60 ? 'Good' : s >= 40 ? 'Getting there' : 'Keep going';
  const slots = Array.from({ length: 4 }, (_, i) => d.awards.unlocked[i] ?? null);
  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0"><Label>Nutrition score</Label><Big faded={s == null}>{word}</Big></div>
        <Link href="/stats" className="shrink-0" aria-label="Nutrition score details">
          <Ring value={s ?? 0} max={100} size={92} stroke={8} color="rgb(var(--ink))" track="rgb(var(--subtle))"><span className="text-[26px] font-bold tabular">{s ?? 0}</span></Ring>
        </Link>
      </div>
      <div className="mt-6 grid grid-cols-4 gap-3">
        {slots.map((a, i) => {
          const I = a ? AWARD_ICON[a.icon] ?? Trophy : Lock;
          return (
            <div key={i} title={a?.name} className={cx('flex aspect-[0.9] items-center justify-center', a ? 'bg-ink text-white' : 'bg-subtle text-faint')}
              style={{ clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)' }}>
              <I className="h-6 w-6" />
            </div>
          );
        })}
      </div>
      <CenterLink href="/challenges">{d.awards.unlocked.length ? <><Trophy className="h-5 w-5" />See awards</> : <><Lock className="h-5 w-5" />Unlock awards</>}</CenterLink>
    </BigCard>
  );
}

function FiberCard({ f }: { f: NonNullable<Dash['fiber']> }) {
  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0"><Label>Fiber</Label>{f.eaten > 0 ? <Big unit="g">{f.eaten}</Big> : <Big faded>Daily level</Big>}</div>
        <Ring value={f.eaten} max={f.goal ?? 30} size={92} stroke={8} color="rgb(var(--ink))" track="rgb(var(--subtle))"><Wheat className="h-7 w-7" /></Ring>
      </div>
      <CenterLink href="/stats">{f.goal ? `Goal: ${f.goal} g · View your fiber intake` : 'View your fiber intake'}</CenterLink>
    </BigCard>
  );
}

function WeightCard({ w, today }: { w: NonNullable<Dash['weight']>; today: string }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const show = (kg: number) => Math.round((w.unit === 'lb' ? kgToLb(kg) : kg) * 10) / 10;
  const unitLabel = w.unit === 'lb' ? 'lbs' : 'kg';
  async function save() {
    if (!val) return;
    setBusy(true);
    try {
      await api('/api/progress', { body: { date: today, weightKg: Math.round((w.unit === 'lb' ? lbToKg(val) : val) * 10) / 10 } });
      setOpen(false); changed();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  const ch = w.changeKg != null ? show(Math.abs(w.changeKg)) : null;
  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0"><Label>Weight</Label><Big unit={unitLabel}>{show(w.kg).toFixed(1)}</Big></div>
        <Circle onClick={() => { setVal(show(w.kg)); setOpen(true); }} label="Log weight"><Plus className="h-8 w-8" strokeWidth={2.25} /></Circle>
      </div>
      <Footer href="/stats">{ch != null && ch > 0 ? `${w.changeKg! < 0 ? 'Down' : 'Up'} ${ch} ${unitLabel} since you started logging` : w.logged ? 'Keep logging to see your trend' : 'Tap + to log today’s weight'}</Footer>
      <Modal open={open} onClose={() => setOpen(false)} title="Log weight" size="sm"
        footer={<Button variant="primary" className="w-full" loading={busy} onClick={save}>Save</Button>}>
        <div className="relative"><NumberInput value={val} onChange={setVal} step="0.1" className="h-14 pr-12 text-2xl font-semibold" autoFocus /><span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted">{unitLabel}</span></div>
      </Modal>
    </BigCard>
  );
}

/* ───────────── page ───────────── */

export default function Dashboard() {
  const { data: d, error, reload } = useApi<Dash>('/api/dashboard');

  return (
    <div className="mx-auto max-w-xl">
      {/* soft backdrop so the white cards stand out */}
      <div className="fixed inset-0 -z-10 bg-[rgb(238_238_238)]" aria-hidden />
      {error ? <ErrorBox message={error} onRetry={() => reload()} /> : !d ? (
        <div className="space-y-3"><Skeleton className="h-72 rounded-[32px]" /><Skeleton className="h-60 rounded-[32px]" /><Skeleton className="h-60 rounded-[32px]" /></div>
      ) : (
        <div className="space-y-3">
          {d.intake ? <CaloriesCard intake={d.intake} /> : <BalanceCard meals={d.mealsLoggedToday} groups={d.foodGroupsToday} />}
          <ActivityCard d={d} />
          <MealPlanCard d={d} />
          <WaterCard d={d} />
          {d.fasting && <FastingCard f={d.fasting} />}
          <ScoreCard d={d} />
          {d.fiber && <FiberCard f={d.fiber} />}
          {d.weight && <WeightCard w={d.weight} today={d.today} />}
        </div>
      )}
    </div>
  );
}
