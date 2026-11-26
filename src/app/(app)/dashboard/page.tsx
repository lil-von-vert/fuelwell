'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Apple, BookOpen, Camera, ChartColumn, ChefHat, CalendarDays, Compass, Droplet, Droplets, Dumbbell, Flame, Leaf,
  Medal, Minus, Moon, MoreHorizontal, PartyPopper, Pencil, Plus, Star, Trophy, UtensilsCrossed, Wheat, X,
} from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Button, Confirm, ErrorBox, Modal, NumberInput, Ring, Skeleton, cx } from '@/components/ui';
import { fmtWater, kgToLb, lbToKg, mlTo, toMl, ML_PER, WATER_UNIT_LABEL, type WaterUnit } from '@/lib/shared/units';
import { QUICK_WORKOUTS, workoutKcal } from '@/lib/shared/burn';
import { MACROS } from '@/components/meal-result';
import { useToast } from '@/components/toast';

type Macros = { kcal: number; protein: number; carbs: number; fat: number };
type Workout = { id: string; type: string; title: string | null; durationMin: number; kcal: number };
type Dash = {
  today: string; isMinor: boolean; units: { water: WaterUnit };
  hydration: { totalMl: number; goalMl: number };
  intake: { eaten: Macros; goal: Macros | null; growth: boolean };
  score: { score: number } | null;
  activity: { burned: number; steps: number | null; kg: number; workouts: Workout[] };
  weight: { kg: number | null; changeKg: number | null; unit: 'kg' | 'lb'; logged: boolean; goalKg: number | null };
  fasting: null | { activeSince: string | null; targetHours: number; startInMin: number };
  fiber: { eaten: number; goal: number | null };
  awards: { unlocked: { id: string; name: string; icon: string }[]; total: number };
};

const AWARD_ICON: Record<string, typeof Star> = {
  utensils: UtensilsCrossed, camera: Camera, dumbbell: Dumbbell, flame: Flame, droplet: Droplet, droplets: Droplets, chef: ChefHat, trophy: Trophy, calendar: CalendarDays,
  star: Star, apple: Apple, leaf: Leaf, moon: Moon, compass: Compass, wheat: Wheat, book: BookOpen, medal: Medal, chart: ChartColumn, party: PartyPopper,
};

const fmtDur = (min: number) => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m`;

/** Colour for "eaten vs. recommended": green on track, amber a little over, red well over (adults only). */
function intakeColor(value: number, goal: number | null | undefined) {
  if (!goal) return 'rgb(var(--good))';
  const p = value / goal;
  return p <= 1 ? 'rgb(var(--good))' : p <= 1.1 ? 'rgb(var(--warn))' : 'rgb(var(--danger))';
}
const scoreColor = (s: number) => (s >= 70 ? 'rgb(var(--good))' : s >= 40 ? 'rgb(var(--warn))' : 'rgb(var(--danger))');

function ProgressBar({ value, max, color, label }: { value: number; max: number; color: string; label: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="h-3 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={Math.round(max)} aria-valuenow={Math.round(value)}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

/* ───────────── building blocks ───────────── */

function BigCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cx('rounded-[32px] bg-surface p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)]', className)}>{children}</section>;
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="text-[17px] font-medium text-muted">{children}</p>;
}

function Big({ children, unit, faded }: { children: React.ReactNode; unit?: string; faded?: boolean }) {
  return (
    <p className={cx('mt-3 font-bold leading-none tracking-tight tabular', faded ? 'text-[30px] text-faint' : 'text-[52px]')}>
      {children}{unit && <span className="ml-1.5 text-[26px] font-semibold text-faint">{unit}</span>}
    </p>
  );
}

function Circle({ href, onClick, children, ring, label, busy }: { href?: string; onClick?: () => void; children: React.ReactNode; ring?: { value: number; max: number; color?: string }; label: string; busy?: boolean }) {
  const inner = ring
    ? <Ring value={ring.value} max={ring.max} size={92} stroke={8} color={ring.color ?? 'rgb(var(--ink))'} track="rgb(var(--subtle))">{children}</Ring>
    : <span className="flex h-[92px] w-[92px] items-center justify-center rounded-full bg-subtle">{children}</span>;
  const cls = cx('shrink-0 transition active:scale-95', busy && 'opacity-50');
  return href ? <Link href={href} aria-label={label} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} disabled={busy} aria-label={label} className={cls}>{inner}</button>;
}

function Footer({ children, href }: { children: React.ReactNode; href: string }) {
  return (
    <div className="mt-6 flex items-center justify-between gap-3 text-[15px] text-muted">
      <span className="min-w-0">{children}</span>
      <Link href={href} aria-label="More details" className="-mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-subtle"><MoreHorizontal className="h-5 w-5" /></Link>
    </div>
  );
}

function CenterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="mt-5 flex items-center justify-center gap-2 border-t border-line pt-5 text-[16px] font-semibold">{children}</Link>;
}

function PillButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="flex h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-subtle px-3 text-[14px] font-semibold transition active:scale-[0.98] disabled:opacity-40">
      {children}
    </button>
  );
}

/* ───────────── cards ───────────── */

function CaloriesCard({ intake }: { intake: Dash['intake'] }) {
  const { eaten, goal, growth } = intake;
  const kcalColor = growth ? 'rgb(var(--good))' : intakeColor(eaten.kcal, goal?.kcal);
  const left = goal ? goal.kcal - eaten.kcal : 0;
  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Label>Calories eaten</Label>
          <Big>{eaten.kcal.toLocaleString()}</Big>
          {goal && <p className="mt-2 text-[15px] text-muted tabular">of {goal.kcal.toLocaleString()} kcal</p>}
        </div>
        <Circle href="/log" label="Log food" ring={{ value: eaten.kcal, max: goal?.kcal ?? 1, color: kcalColor }}><Plus className="h-8 w-8" strokeWidth={2.25} /></Circle>
      </div>
      {goal && (
        <div className="mt-5">
          <ProgressBar value={eaten.kcal} max={goal.kcal} color={kcalColor} label="Calories eaten compared with your recommended amount" />
          {!growth && <p className="mt-2 text-right text-[14px] text-muted tabular">{left >= 0 ? `${left.toLocaleString()} left` : `${Math.abs(left).toLocaleString()} over`}</p>}
        </div>
      )}
      <div className="mt-6 space-y-5">
        {MACROS.map((m) => (
          <div key={m.key}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="flex items-center gap-2 text-[16px] font-semibold"><span className="h-3 w-3 rounded-full" style={{ background: m.color }} aria-hidden />{m.label} eaten</p>
              <p className="text-[16px] font-bold tabular">{eaten[m.key]}g{goal && <span className="font-normal text-muted"> / {goal[m.key]}g</span>}</p>
            </div>
            <div className="mt-2"><ProgressBar value={eaten[m.key]} max={goal?.[m.key] ?? 0} color={m.color} label={`${m.label} eaten compared with your recommended amount`} /></div>
          </div>
        ))}
      </div>
      <Footer href={goal ? '/journal' : '/settings?section=basic'}>
        {goal ? <>{growth ? 'For healthy growth' : 'Recommended for you'}: <b className="font-semibold text-ink">{goal.kcal.toLocaleString()} kcal</b> a day</> : 'Add your height and weight to see your recommended amounts'}
      </Footer>
    </BigCard>
  );
}

function AddWorkoutModal({ open, onClose, kg, today }: { open: boolean; onClose: () => void; kg: number; today: string }) {
  const toast = useToast();
  const [type, setType] = useState<string>(QUICK_WORKOUTS[0].value);
  const [min, setMin] = useState<number | null>(30);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setType(QUICK_WORKOUTS[0].value); setMin(30); } }, [open]);
  const est = min && min > 0 ? workoutKcal(type, min, kg) : 0;
  async function save() {
    if (!min || min < 1 || min > 900) return toast.error('Add how many minutes (1–900).');
    setBusy(true);
    try {
      await api('/api/workouts', { body: { date: today, type, durationMin: Math.round(min) } });
      toast.success(`Workout added · about ${est.toLocaleString()} kcal`);
      changed();
      onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Add workout" size="sm"
      footer={<Button variant="primary" size="lg" className="w-full" loading={busy} onClick={save}>Add workout</Button>}>
      <p className="text-[15px] font-semibold">What did you do?</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {QUICK_WORKOUTS.map((w) => (
          <button key={w.value} type="button" onClick={() => setType(w.value)} aria-pressed={type === w.value}
            className={cx('rounded-full px-3.5 py-2 text-[15px] font-medium ring-1 transition', type === w.value ? 'bg-ink text-white ring-ink' : 'bg-surface ring-line hover:bg-subtle')}>
            {w.label}
          </button>
        ))}
      </div>
      <p className="mt-5 text-[15px] font-semibold">How long?</p>
      <div className="mt-2 grid grid-cols-5 gap-2">
        {[15, 30, 45, 60, 90].map((n) => (
          <button key={n} type="button" onClick={() => setMin(n)} aria-pressed={min === n}
            className={cx('h-11 rounded-full text-[15px] font-medium ring-1 transition', min === n ? 'bg-ink text-white ring-ink' : 'bg-surface ring-line hover:bg-subtle')}>
            {n}
          </button>
        ))}
      </div>
      <div className="relative mt-2">
        <NumberInput aria-label="Minutes" value={min} onChange={setMin} min={1} max={900} className="h-12 pr-14 text-lg font-semibold" />
        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted">min</span>
      </div>
      <p className="mt-5 rounded-2xl bg-subtle px-4 py-3 text-center text-[15px]">Calories burned: <b className="text-[20px] tabular">≈ {est.toLocaleString()}</b> kcal</p>
    </Modal>
  );
}

function ExerciseCard({ d }: { d: Dash }) {
  const toast = useToast();
  const a = d.activity;
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState<Workout | null>(null);
  async function remove() {
    if (!del) return;
    try { await api(`/api/workouts/${del.id}`, { method: 'DELETE' }); setDel(null); toast.success('Workout removed'); changed(); } catch (e) { toast.error((e as Error).message); }
  }
  const nameOf = (w: Workout) => w.title || QUICK_WORKOUTS.find((q) => q.value === w.type)?.label || w.type;
  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0"><Label>Calories burned</Label><Big unit="kcal">{a.burned.toLocaleString()}</Big></div>
        <Circle onClick={() => setOpen(true)} label="Add workout"><Plus className="h-8 w-8" strokeWidth={2.25} /></Circle>
      </div>
      <div className="mt-5">
        {a.workouts.length ? (
          <ul className="divide-y divide-line">
            {a.workouts.map((w) => (
              <li key={w.id} className="flex items-center gap-3 py-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-subtle"><Dumbbell className="h-5 w-5" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold">{nameOf(w)}</span>
                  <span className="block text-[14px] text-muted tabular">{w.durationMin} min · about {w.kcal.toLocaleString()} kcal</span>
                </span>
                <button type="button" onClick={() => setDel(w)} aria-label={`Remove ${nameOf(w)}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-subtle"><X className="h-5 w-5" /></button>
              </li>
            ))}
          </ul>
        ) : <p className="text-[15px] text-muted">No workouts yet today. Tap + to add one.</p>}
        {a.steps != null && <p className="mt-3 text-[15px] text-muted">Steps today: <b className="font-semibold text-ink tabular">{a.steps.toLocaleString()}</b></p>}
      </div>
      <Footer href="/activity">Estimated from your workouts</Footer>
      <AddWorkoutModal open={open} onClose={() => setOpen(false)} kg={a.kg} today={d.today} />
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={remove} title="Remove this workout?" text={del ? `${nameOf(del)} · ${del.durationMin} min` : ''} confirmLabel="Remove" danger />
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
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState<number | null>(null);
  const unit = d.units.water;
  const total = d.hydration.totalMl;
  const glassMl = unit === 'oz' || unit === 'cup' ? 8 * ML_PER.oz : 250;
  const glassLabel = unit === 'oz' || unit === 'cup' ? '8 oz' : '250 ml';
  const count = Math.min(18, Math.max(6, Math.ceil(d.hydration.goalMl / glassMl / 6) * 6));
  const filled = Math.floor(total / glassMl + 0.01);

  async function run(p: Promise<unknown>) {
    setBusy(true);
    try { await p; changed(); return true; } catch (e) { toast.error((e as Error).message); return false; } finally { setBusy(false); }
  }
  const addGlass = () => run(api('/api/hydration', { body: { amountMl: Math.round(glassMl) } }));
  const removeGlass = () => run(api('/api/hydration', { method: 'PUT', body: { totalMl: Math.max(0, Math.round(total - glassMl)) } }));
  function openEdit() {
    const v = mlTo(total, unit);
    setVal(unit === 'ml' ? Math.round(v) : unit === 'l' ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10);
    setEdit(true);
  }
  async function saveEdit() {
    if (val == null || val < 0) return toast.error('Enter how much you drank today.');
    const ml = toMl(val, unit);
    if (ml > 20000) return toast.error('That’s more than 20 litres — please check the number.');
    if (await run(api('/api/hydration', { method: 'PUT', body: { totalMl: ml } }))) setEdit(false);
  }

  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Label>Water</Label>
          <button type="button" onClick={openEdit} className="text-left" aria-label={`${fmtWater(total, unit)} drunk today. Tap to change the amount`}>
            <Big unit={WATER_UNIT_LABEL[unit]}>{fmtWater(total, unit, false)}</Big>
            <span className="mt-2 flex items-center gap-1 text-[14px] text-muted"><Pencil className="h-3.5 w-3.5" aria-hidden />Tap to change</span>
          </button>
        </div>
        <Circle onClick={addGlass} busy={busy} label={`Add a glass of water (${glassLabel})`} ring={{ value: total, max: d.hydration.goalMl, color: 'rgb(var(--water))' }}><Plus className="h-8 w-8" strokeWidth={2.25} /></Circle>
      </div>
      <div className="mt-6 grid grid-cols-6 gap-x-4 gap-y-4">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" onClick={i >= filled ? addGlass : removeGlass} disabled={busy} aria-label={i >= filled ? 'Add a glass' : 'Remove a glass'} className="transition active:scale-95">
            <Glass full={i < filled} plus={i === filled} />
          </button>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <PillButton onClick={removeGlass} disabled={busy || total <= 0}><Minus className="h-4 w-4" aria-hidden />Remove glass</PillButton>
        <PillButton onClick={openEdit} disabled={busy}><Pencil className="h-4 w-4" aria-hidden />Type amount</PillButton>
      </div>
      <Footer href="/hydration">Goal: {fmtWater(d.hydration.goalMl, unit)} · 1 glass = {glassLabel}</Footer>
      <Modal open={edit} onClose={() => setEdit(false)} title="Water today" size="sm"
        footer={<Button variant="primary" size="lg" className="w-full" loading={busy} onClick={saveEdit}>Save</Button>}>
        <label htmlFor="water-total" className="text-[15px] font-semibold">How much have you drunk today?</label>
        <div className="relative mt-2">
          <NumberInput id="water-total" value={val} onChange={setVal} min={0} step="any" autoFocus className="h-14 pr-16 text-2xl font-semibold"
            onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(); }} />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted">{WATER_UNIT_LABEL[unit]}</span>
        </div>
      </Modal>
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
        <div className="min-w-0"><Label>Fasting · optional</Label>{f.activeSince ? <Big>{fmtDur(elapsed)}</Big> : <Big faded>Ready to start?</Big>}</div>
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
        <Link href="/stats" className="shrink-0" aria-label={`Nutrition score ${s ?? 0} out of 100 — details`}>
          <Ring value={s ?? 0} max={100} size={92} stroke={8} color={scoreColor(s ?? 0)} track="rgb(var(--subtle))"><span className="text-[26px] font-bold tabular">{s ?? 0}</span></Ring>
        </Link>
      </div>
      <ul className="mt-6 grid grid-cols-4 gap-3" aria-label="Your latest awards">
        {slots.map((a, i) => {
          const I = a ? AWARD_ICON[a.icon] ?? Trophy : Trophy;
          return (
            <li key={i} className={cx('flex aspect-[0.9] items-center justify-center', a ? 'bg-amber-400 text-white' : 'bg-subtle text-line-strong')}
              style={{ clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)' }}>
              <I className="h-6 w-6" aria-hidden />
              <span className="sr-only">{a ? a.name : 'Award not earned yet'}</span>
            </li>
          );
        })}
      </ul>
      <CenterLink href="/challenges"><Trophy className="h-5 w-5" aria-hidden />{d.awards.unlocked.length ? `See your awards (${d.awards.unlocked.length} of ${d.awards.total})` : 'Earn awards'}</CenterLink>
    </BigCard>
  );
}

function FiberCard({ f, growth }: { f: Dash['fiber']; growth: boolean }) {
  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Label>Fiber eaten</Label>
          <Big unit="g">{f.eaten}</Big>
          {f.goal && <p className="mt-2 text-[15px] text-muted tabular">of {f.goal} g</p>}
        </div>
        <Ring value={f.eaten} max={f.goal ?? 30} size={92} stroke={8} color="rgb(var(--fiber))" track="rgb(var(--subtle))"><Wheat className="h-7 w-7" aria-hidden /></Ring>
      </div>
      {f.goal && <div className="mt-5"><ProgressBar value={f.eaten} max={f.goal} color="rgb(var(--fiber))" label="Fiber eaten compared with your recommended amount" /></div>}
      <CenterLink href="/stats">{f.goal ? `${growth ? 'For healthy growth' : 'Recommended for you'}: ${f.goal} g a day` : 'View your fiber intake'}</CenterLink>
    </BigCard>
  );
}

function WeightCard({ w, today, teen }: { w: Dash['weight']; today: string; teen: boolean }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const show = (kg: number) => Math.round((w.unit === 'lb' ? kgToLb(kg) : kg) * 10) / 10;
  const unitLabel = w.unit === 'lb' ? 'lbs' : 'kg';
  async function save() {
    if (!val || val <= 0) return toast.error('Enter your weight.');
    setBusy(true);
    try {
      await api('/api/progress', { body: { date: today, weightKg: Math.round((w.unit === 'lb' ? lbToKg(val) : val) * 10) / 10 } });
      setOpen(false); changed();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  const ch = w.changeKg != null ? show(Math.abs(w.changeKg)) : null;
  const footer = teen || ch == null || ch === 0
    ? (w.logged ? 'Tap + to update your weight' : 'Tap + to log your weight')
    : `${w.changeKg! < 0 ? 'Down' : 'Up'} ${ch} ${unitLabel} since you started logging`;
  return (
    <BigCard>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0"><Label>Weight</Label>{w.kg != null ? <Big unit={unitLabel}>{show(w.kg).toFixed(1)}</Big> : <Big faded>Not logged</Big>}</div>
        <Circle onClick={() => { setVal(w.kg != null ? show(w.kg) : null); setOpen(true); }} label="Log weight"><Plus className="h-8 w-8" strokeWidth={2.25} /></Circle>
      </div>
      {w.kg != null && w.goalKg != null && (() => {
        const toGo = Math.round(Math.abs(show(w.kg) - show(w.goalKg)) * 10) / 10;
        const start = w.changeKg != null ? w.kg - w.changeKg : w.kg;
        const totalKg = Math.abs(start - w.goalKg);
        const done = Math.min(totalKg, Math.max(0, totalKg - Math.abs(w.kg - w.goalKg)));
        return (
          <div className="mt-6">
            <ProgressBar value={totalKg ? done : 0} max={totalKg || 1} color="rgb(var(--good))" label="Progress towards your goal weight" />
            <p className="mt-2 text-[14px] text-muted tabular">{toGo < 0.1 ? 'Goal weight reached — nice work!' : <><b className="font-semibold text-ink">{toGo} {unitLabel}</b> to your goal of {show(w.goalKg).toFixed(1)} {unitLabel}</>}</p>
          </div>
        );
      })()}
      <Footer href="/stats">{footer}</Footer>
      <Modal open={open} onClose={() => setOpen(false)} title="Log weight" size="sm"
        footer={<Button variant="primary" size="lg" className="w-full" loading={busy} onClick={save}>Save</Button>}>
        <div className="relative"><NumberInput aria-label={`Weight in ${unitLabel}`} value={val} onChange={setVal} step="0.1" className="h-14 pr-12 text-2xl font-semibold" autoFocus /><span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted">{unitLabel}</span></div>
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
        <div className="space-y-3"><Skeleton className="h-96 rounded-[32px]" /><Skeleton className="h-60 rounded-[32px]" /><Skeleton className="h-60 rounded-[32px]" /></div>
      ) : (
        <div className="space-y-3">
          <CaloriesCard intake={d.intake} />
          <ExerciseCard d={d} />
          <WaterCard d={d} />
          {d.fasting && <FastingCard f={d.fasting} />}
          <ScoreCard d={d} />
          <FiberCard f={d.fiber} growth={d.intake.growth} />
          <WeightCard w={d.weight} today={d.today} teen={d.isMinor} />
        </div>
      )}
    </div>
  );
}
