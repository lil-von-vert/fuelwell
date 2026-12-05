'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Apple, Bell, BookOpen, Camera, ChartColumn, ChefHat, CalendarDays, Check, ChevronRight, Compass, Droplet, Droplets, Dumbbell, Flame, Footprints, Leaf,
  Medal, Minus, Moon, PartyPopper, Pencil, Plus, Settings, Star, Trophy, UtensilsCrossed, Wheat, X,
} from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Button, Confirm, ErrorBox, Modal, NumberInput, Ring, Skeleton, cx } from '@/components/ui';
import { FoodAvatar, Progress } from '@/components/kit';
import { ActivityModal, ProgressModal, servings, waterValue } from '@/components/quick-actions';
import { AddWorkoutModal } from '@/components/workout-picker';
import { workoutIcon, workoutTone } from '@/lib/shared/workouts';
import { fmtWater, kgToLb, ML_PER, toMl, WATER_UNIT_LABEL, type WaterUnit } from '@/lib/shared/units';
import { DAY_SHORT, fmtTime } from '@/lib/shared/dates';
import { QUICK_WORKOUTS } from '@/lib/shared/burn';
import { useToast } from '@/components/toast';

type Macros = { kcal: number; protein: number; carbs: number; fat: number };
type Workout = { id: string; type: string; title: string | null; durationMin: number; kcal: number };
type Dash = {
  firstName: string; lastName: string; today: string; nowHM: string; isMinor: boolean; units: { water: WaterUnit; weight: 'kg' | 'lb'; system: string };
  hydration: { totalMl: number; goalMl: number };
  intake: { eaten: Macros; goal: Macros | null; growth: boolean };
  entries: { id: string; name: string; category: string; time: string; photo: string | null; kcal: number | null; serving: string | null }[];
  score: { score: number; explanation: string } | null;
  activity: { burned: number; steps: number | null; kg: number; workouts: Workout[] };
  activeMinutes: number;
  week: { date: string; minutes: number; steps: number; workouts: number; active: boolean }[];
  workout: null | { title: string; kind: string; duration: number; difficulty: string; focus: string[]; completed: boolean };
  recovery: { sleepMin: number | null; sleepTarget: number; yesterdayMin: number };
  weight: { kg: number | null; changeKg: number | null; unit: 'kg' | 'lb'; logged: boolean; goalKg: number | null };
  fasting: null | { activeSince: string | null; targetHours: number; startInMin: number };
  fiber: { eaten: number; goal: number | null };
  habits: { current: number; longest: number };
  awards: { unlocked: { id: string; name: string; icon: string }[]; total: number };
  points: number;
  unread: number;
  prefs: { hiddenCards: string[]; showCalories: boolean };
};

const AWARD_ICON: Record<string, typeof Star> = {
  utensils: UtensilsCrossed, camera: Camera, dumbbell: Dumbbell, flame: Flame, droplet: Droplet, droplets: Droplets, chef: ChefHat, trophy: Trophy, calendar: CalendarDays,
  star: Star, apple: Apple, leaf: Leaf, moon: Moon, compass: Compass, wheat: Wheat, book: BookOpen, medal: Medal, chart: ChartColumn, party: PartyPopper,
};
const MACRO_COLS = [
  { key: 'carbs', label: 'Carbs', tone: 'bg-carbs' },
  { key: 'fat', label: 'Fats', tone: 'bg-fat' },
  { key: 'protein', label: 'Protein', tone: 'bg-protein' },
] as const;
const KIND_TYPE: Record<string, string> = { strength: 'Strength training', cardio: 'Running', conditioning: 'HIIT / conditioning', sport: 'Team sport', mobility: 'Mobility / stretching', rest: 'Walking' };
const fmtDur = (min: number) => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m`;
const fmtMin = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h ${min % 60}m` : `${min}m`);
const scoreColor = (s: number) => (s >= 70 ? 'rgb(var(--good))' : s >= 40 ? 'rgb(var(--warn))' : 'rgb(var(--danger))');

/* ───────────── building blocks ───────────── */

function Card({ children, className, title, action }: { children: React.ReactNode; className?: string; title?: string; action?: React.ReactNode }) {
  return (
    <section className={cx('card p-5', className)}>
      {title && <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>{action}</div>}
      {children}
    </section>
  );
}

function PlusCircle({ onClick, href, label, dark = true, busy }: { onClick?: () => void; href?: string; label: string; dark?: boolean; busy?: boolean }) {
  const cls = cx('flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition active:scale-95', dark ? 'bg-button text-white shadow-pop' : 'bg-subtle text-ink', busy && 'opacity-50');
  if (href) return <Link href={href} aria-label={label} className={cls}><Plus className="h-7 w-7" strokeWidth={2.4} /></Link>;
  return <button type="button" onClick={onClick} disabled={busy} aria-label={label} className={cls}><Plus className="h-7 w-7" strokeWidth={2.4} /></button>;
}

function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="flex items-center gap-0.5 text-[14px] font-semibold text-brand-ink">{children}<ChevronRight className="h-4 w-4" /></Link>;
}

/* ───────────── header ───────────── */

function greeting(hm: string) {
  const h = Number(hm.slice(0, 2));
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function Hero({ d }: { d: Dash }) {
  const date = new Date(d.today + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  return (
    <div className="relative -mx-4 -mt-5 overflow-hidden px-5 pb-28 pt-[max(env(safe-area-inset-top),16px)] text-white sm:-mx-6 sm:-mt-6 md:mx-0 md:mt-0 md:rounded-[32px]">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 400 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="400" height="320" fill="#49B467" />
        <path d="M-20 70C50 20 120 100 210 50S360 -10 430 40V-20H-20Z" fill="#5DC47B" />
        <circle cx="350" cy="90" r="80" fill="#278348" opacity=".28" />
        <circle cx="40" cy="150" r="46" fill="#EAF6ED" opacity=".10" />
        <path d="M-30 250C40 190 130 280 210 225S360 190 440 250V340H-30Z" fill="#3E9F59" />
        <path d="M250 170c18-26 52-32 70-20-12 26-44 38-70 20Z" fill="#7DD394" opacity=".55" />
        <path d="M60 230c10-22 40-30 58-22-8 22-36 34-58 22Z" fill="#7DD394" opacity=".4" />
        {[[30, 40], [120, 30], [300, 30], [370, 170], [200, 140], [90, 190], [330, 250], [160, 270]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 2.5 : 3.5} fill="#fff" opacity=".35" />)}
      </svg>
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <Link href="/me" aria-label="Profile and more" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-[15px] font-bold ring-2 ring-white/40 backdrop-blur">
            {(d.firstName[0] ?? '').toUpperCase()}{(d.lastName[0] ?? '').toUpperCase()}
          </Link>
          <span className="rounded-full bg-white/15 px-3.5 py-1.5 text-[14px] font-semibold backdrop-blur">{date}</span>
          <div className="flex items-center gap-2">
            <Link href="/notifications" aria-label={`Notifications${d.unread ? `, ${d.unread} unread` : ''}`} className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/15 backdrop-blur">
              <Bell className="h-5 w-5" />
              {d.unread > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-gold ring-2 ring-[#49B467]" />}
            </Link>
            <Link href="/settings" aria-label="Settings" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 backdrop-blur"><Settings className="h-5 w-5" /></Link>
          </div>
        </div>
        <p className="mt-7 text-[15px] font-medium text-white/85">{greeting(d.nowHM)},</p>
        <div className="mt-0.5 flex items-center gap-3">
          <h1 className="text-[32px] font-bold leading-tight tracking-tight">{d.firstName}</h1>
          <span className="rounded-full bg-white px-3 py-1 text-[13px] font-bold text-brand-ink">Today</span>
        </div>
      </div>
    </div>
  );
}

/* ───────────── nutrition + diary ───────────── */

function NutritionCard({ d }: { d: Dash }) {
  const { eaten, goal, growth } = d.intake;
  const show = d.prefs.showCalories;
  const left = goal ? goal.kcal - eaten.kcal : 0;
  return (
    <section className="card relative -mt-24 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold tracking-tight">Nutrition</h2>
        <MoreLink href="/journal">Food log</MoreLink>
      </div>
      <div className="mt-3 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-muted">Calories eaten</p>
          {show ? (
            <p className="mt-1 text-[44px] font-bold leading-none tracking-tight tabular">{eaten.kcal.toLocaleString()}
              {goal && <span className="ml-1.5 text-[16px] font-semibold text-muted">/ {goal.kcal.toLocaleString()} kcal</span>}</p>
          ) : <p className="mt-1 text-[22px] font-bold text-faint">Numbers hidden</p>}
        </div>
        <PlusCircle href="/log" label="Log food" />
      </div>
      {goal && (
        <div className="mt-4">
          <Progress value={eaten.kcal} max={goal.kcal} tone={growth || eaten.kcal <= goal.kcal ? 'bg-brand' : eaten.kcal <= goal.kcal * 1.1 ? 'bg-warn' : 'bg-danger'} className="h-2.5" label="Calories eaten compared with your recommended amount" />
          {show && <p className="mt-1.5 text-[13px] text-muted tabular">{growth ? 'For healthy growth — a guide, not a limit' : left >= 0 ? `${left.toLocaleString()} kcal left` : `${Math.abs(left).toLocaleString()} kcal over`}</p>}
        </div>
      )}
      <div className="mt-5 grid grid-cols-3 gap-2">
        {MACRO_COLS.map((m) => (
          <div key={m.key} className="min-w-0 rounded-2xl bg-subtle px-3 py-3">
            <p className="text-[13px] font-medium text-muted">{m.label}</p>
            <p className="mt-0.5 text-[20px] font-bold leading-tight tabular">{eaten[m.key]}<span className="ml-0.5 text-[13px] font-semibold text-muted">g</span></p>
            {goal && <p className="text-[12px] text-faint tabular">of {goal[m.key]} g</p>}
            <Progress value={eaten[m.key]} max={goal?.[m.key] ?? Math.max(1, eaten[m.key])} tone={m.tone} track="bg-white" className="mt-2 h-1.5" label={`${m.label} eaten`} />
          </div>
        ))}
      </div>
      {!goal && !d.isMinor && <Link href="/settings" className="mt-3 block text-[13px] text-muted underline-offset-2 hover:underline">Add your height and weight to see your recommended amounts</Link>}

      <div className="mt-5 border-t border-line pt-4">
        <p className="text-[15px] font-semibold">Food diary</p>
        {d.entries.length ? (
          <ul className="mt-1 divide-y divide-line">
            {d.entries.map((e) => (
              <li key={e.id}>
                <Link href={`/journal?date=${d.today}&edit=${e.id}`} className="flex items-center gap-3 py-3 transition active:opacity-70">
                  <FoodAvatar name={e.name} category={e.category} photo={e.photo} size={46} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold">{e.name}</span>
                    <span className="block truncate text-[13px] text-muted">{[e.category[0].toUpperCase() + e.category.slice(1), fmtTime(e.time), e.serving].filter(Boolean).join(' · ')}</span>
                  </span>
                  {show && e.kcal != null && <span className="shrink-0 text-[15px] font-semibold tabular">{e.kcal.toLocaleString()} <span className="text-[12px] font-medium text-muted">kcal</span></span>}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Link href="/log" className="mt-2 flex items-center gap-3 rounded-2xl border-2 border-dashed border-line px-4 py-4 text-[15px] text-muted">
            <span className="text-[22px]" aria-hidden>🍽️</span>Nothing logged yet. Tap + to add your first meal.
          </Link>
        )}
      </div>
    </section>
  );
}

/* ───────────── hydration ───────────── */

function Glass({ full, plus }: { full: boolean; plus?: boolean }) {
  return (
    <svg viewBox="0 0 40 48" className="h-auto w-full" aria-hidden>
      <path d="M4 4h32l-3.5 38a4 4 0 0 1-4 3.6H11.5a4 4 0 0 1-4-3.6L4 4z" fill={full ? 'rgb(var(--water))' : 'rgb(var(--water-soft))'} className="transition-colors duration-300" />
      <path d="M11 11l1.6 22" stroke="white" strokeOpacity={full ? 0.45 : 0.9} strokeWidth="3" strokeLinecap="round" />
      {plus && <path d="M20 19v12M14 25h12" stroke="rgb(var(--water))" strokeWidth="2.5" strokeLinecap="round" />}
    </svg>
  );
}

function HydrationCard({ d }: { d: Dash }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState<number | null>(null);
  const unit = d.units.water;
  const total = d.hydration.totalMl;
  const glassMl = unit === 'oz' || unit === 'cup' ? 8 * ML_PER.oz : 250;
  const count = Math.min(12, Math.max(6, Math.ceil(d.hydration.goalMl / glassMl)));
  const filled = Math.floor(total / glassMl + 0.01);
  async function run(p: Promise<unknown>, msg?: string) {
    setBusy(true);
    try { await p; changed(); if (msg) toast.success(msg); return true; } catch (e) { toast.error((e as Error).message); return false; } finally { setBusy(false); }
  }
  const add = (ml: number) => run(api('/api/hydration', { body: { amountMl: Math.round(ml) } }), `Added ${fmtWater(ml, unit)}`);
  const removeGlass = () => run(api('/api/hydration', { method: 'PUT', body: { totalMl: Math.max(0, Math.round(total - glassMl)) } }));
  async function saveEdit() {
    if (val == null || val < 0) return toast.error('Enter how much you drank today.');
    const ml = toMl(val, unit);
    if (ml > 20000) return toast.error('That’s more than 20 litres — please check the number.');
    if (await run(api('/api/hydration', { method: 'PUT', body: { totalMl: ml } }))) setEdit(false);
  }
  return (
    <Card title="Daily hydration" action={<MoreLink href="/hydration">History</MoreLink>}>
      <div className="flex items-end justify-between gap-4">
        <button type="button" onClick={() => { setVal(waterValue(total, unit)); setEdit(true); }} className="text-left" aria-label={`${fmtWater(total, unit)} today. Tap to type the amount`}>
          <p className="text-[44px] font-bold leading-none tracking-tight tabular">{fmtWater(total, unit, false)}<span className="ml-1.5 text-[16px] font-semibold text-muted">/ {fmtWater(d.hydration.goalMl, unit)}</span></p>
          <span className="mt-1.5 flex items-center gap-1 text-[13px] text-muted"><Pencil className="h-3.5 w-3.5" aria-hidden />Tap the number to type it</span>
        </button>
        <PlusCircle onClick={() => add(glassMl)} busy={busy} label="Add a glass of water" />
      </div>
      <Progress value={total} max={d.hydration.goalMl} tone="bg-water" className="mt-4 h-2.5" label="Water compared with your goal" />
      <div className="mt-4 grid grid-cols-6 gap-x-3 gap-y-3">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" onClick={i >= filled ? () => add(glassMl) : removeGlass} disabled={busy} aria-label={i >= filled ? 'Add a glass' : 'Remove a glass'} className="transition active:scale-90">
            <Glass full={i < filled} plus={i === filled} />
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {servings(unit).map((s) => (
          <button key={s.label} type="button" disabled={busy} onClick={() => add(s.ml)} className="flex items-center gap-1 rounded-full bg-water-soft px-3 py-2 text-[13px] font-semibold text-water transition active:scale-95 disabled:opacity-50">
            <Plus className="h-3.5 w-3.5" />{s.sub}
          </button>
        ))}
        <button type="button" disabled={busy || total <= 0} onClick={removeGlass} className="flex items-center gap-1 rounded-full bg-subtle px-3 py-2 text-[13px] font-semibold transition active:scale-95 disabled:opacity-40">
          <Minus className="h-3.5 w-3.5" />Remove glass
        </button>
      </div>
      <Modal open={edit} onClose={() => setEdit(false)} title="Water today" size="sm" footer={<Button variant="primary" size="lg" className="w-full" loading={busy} onClick={saveEdit}>Save</Button>}>
        <label htmlFor="water-total" className="text-[15px] font-semibold">How much have you drunk today?</label>
        <div className="relative mt-2">
          <NumberInput id="water-total" value={val} onChange={setVal} min={0} step="any" autoFocus className="h-14 pr-16 text-2xl font-semibold" onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(); }} />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted">{WATER_UNIT_LABEL[unit]}</span>
        </div>
      </Modal>
    </Card>
  );
}

/* ───────────── activity ───────────── */

function ActivityCard({ d }: { d: Dash }) {
  const toast = useToast();
  const a = d.activity;
  const [open, setOpen] = useState(false);
  const [rec, setRec] = useState(false);
  const [del, setDel] = useState<Workout | null>(null);
  async function remove() {
    if (!del) return;
    try { await api(`/api/workouts/${del.id}`, { method: 'DELETE' }); setDel(null); toast.success('Workout removed'); changed(); } catch (e) { toast.error((e as Error).message); }
  }
  const nameOf = (w: Workout) => w.title || QUICK_WORKOUTS.find((q) => q.value === w.type)?.label || w.type;
  const show = d.prefs.showCalories;
  const workoutMin = a.workouts.reduce((s, w) => s + w.durationMin, 0);
  const types = [...new Map(a.workouts.map((w) => [w.type.toLowerCase(), w.type])).values()].slice(0, 3);
  return (
    <Card title="Daily activity" action={<MoreLink href="/activity">Workouts</MoreLink>}>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-muted">{show ? 'Calories burned' : 'Active minutes'}</p>
          <p className="mt-1 text-[44px] font-bold leading-none tracking-tight tabular">
            {show ? a.burned.toLocaleString() : d.activeMinutes}
            {show && <span className="ml-1.5 text-[16px] font-semibold text-muted">kcal</span>}
          </p>
        </div>
        <PlusCircle onClick={() => setOpen(true)} label="Log workout" />
      </div>
      <div className="mt-4 divide-y divide-line border-t border-line">
        <div className="flex items-center justify-between gap-3 py-3">
          <div>
            <p className="text-[13px] font-medium text-muted">Steps</p>
            <p className="text-[20px] font-bold leading-tight tabular">{a.steps != null ? a.steps.toLocaleString() : '—'}</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-move-soft text-move"><Footprints className="h-5 w-5" aria-hidden /></span>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <div>
            <p className="text-[13px] font-medium text-muted">Workouts</p>
            <p className="text-[20px] font-bold leading-tight tabular">{workoutMin ? fmtMin(workoutMin) : '—'}</p>
            {show && d.activeMinutes > 0 && <p className="text-[12px] text-muted tabular">{d.activeMinutes} active min today</p>}
          </div>
          {types.length ? (
            <span className="flex -space-x-3" aria-hidden>
              {types.map((t) => <span key={t} className={cx('flex h-11 w-11 items-center justify-center rounded-full text-[20px] ring-2 ring-surface', workoutTone(t))}>{workoutIcon(t)}</span>)}
            </span>
          ) : <span className="flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-muted"><Dumbbell className="h-5 w-5" aria-hidden /></span>}
        </div>
      </div>
      {a.workouts.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {a.workouts.map((w) => (
            <li key={w.id} className="flex items-center gap-3 py-3">
              <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[20px]', workoutTone(w.type))} aria-hidden>{workoutIcon(w.type)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{nameOf(w)}</span>
                <span className="block text-[13px] text-muted tabular">{w.durationMin} min{show ? ` · about ${w.kcal.toLocaleString()} kcal` : ''}</span>
              </span>
              <button type="button" onClick={() => setDel(w)} aria-label={`Remove ${nameOf(w)}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-subtle"><X className="h-5 w-5" /></button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setRec(true)} className="mt-4 w-full rounded-full bg-subtle py-2.5 text-[14px] font-semibold transition active:scale-[0.99]">Record steps, active minutes or sleep</button>
      <AddWorkoutModal open={open} onClose={() => setOpen(false)} kg={a.kg} today={d.today} />
      <ActivityModal open={rec} onClose={() => setRec(false)} today={d.today} />
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={remove} title="Remove this workout?" text={del ? `${nameOf(del)} · ${del.durationMin} min` : ''} confirmLabel="Remove" danger />
    </Card>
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
    <Card title="Fasting · optional" action={<MoreLink href="/fasting">Details</MoreLink>}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-[32px] font-bold leading-none tabular">{f.activeSince ? fmtDur(elapsed) : <span className="text-[22px] text-faint">Ready to start?</span>}</p>
          <p className="mt-2 text-[14px] text-muted">{f.activeSince ? `Time left: ${fmtDur(Math.max(0, f.targetHours * 60 - elapsed))}` : `Suggested start: ${f.startInMin > 0 ? `in ${fmtDur(f.startInMin)}` : 'now'}`} · Goal {f.targetHours}h</p>
        </div>
        <button type="button" onClick={toggle} disabled={busy} className={cx('flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-[14px] font-extrabold tracking-tight transition active:scale-95 disabled:opacity-50', f.activeSince ? 'bg-subtle' : 'bg-button text-white')}>
          {f.activeSince ? 'END' : 'START'}
        </button>
      </div>
    </Card>
  );
}

/* ───────────── insights ───────────── */

function ScoreCard({ d }: { d: Dash }) {
  const s = d.score?.score ?? null;
  const word = s == null ? 'No score yet' : s >= 80 ? 'Excellent' : s >= 60 ? 'Good' : s >= 40 ? 'Getting there' : 'Keep going';
  return (
    <Card title="Nutrition score" action={<MoreLink href="/stats">Trends</MoreLink>}>
      <div className="flex items-center gap-4">
        <Ring value={s ?? 0} max={100} size={84} stroke={8} color={scoreColor(s ?? 0)} track="rgb(var(--subtle))"><span className="text-[24px] font-bold tabular">{s ?? '–'}</span></Ring>
        <div className="min-w-0">
          <p className="text-[20px] font-bold">{word}</p>
          <p className="mt-1 text-[14px] leading-snug text-muted">{d.score?.explanation ?? 'Log a meal to see how balanced your day is — variety, fruit and veg, protein and fiber all count.'}</p>
        </div>
      </div>
    </Card>
  );
}

function FiberCard({ f, growth }: { f: Dash['fiber']; growth: boolean }) {
  return (
    <Card title="Fiber eaten">
      <p className="text-[32px] font-bold leading-none tabular">{f.eaten}<span className="ml-1 text-[16px] font-semibold text-muted">{f.goal ? `/ ${f.goal} g` : 'g'}</span></p>
      {f.goal && <Progress value={f.eaten} max={f.goal} tone="bg-fiber" className="mt-3 h-2.5" label="Fiber eaten compared with your recommended amount" />}
      <p className="mt-2 text-[13px] text-muted">{f.goal ? `${growth ? 'For healthy growth' : 'Recommended for you'}: ${f.goal} g a day. Beans, whole grains, fruit and veg all help.` : 'Whole grains, beans, fruit and vegetables are great sources.'}</p>
    </Card>
  );
}

function WorkoutCard({ d, onLog }: { d: Dash; onLog: (type: string, min: number) => void }) {
  const w = d.workout;
  if (!w) return null;
  const rest = w.kind === 'rest';
  return (
    <Card title="Today’s workout" action={<MoreLink href="/activity">Week plan</MoreLink>}>
      <div className="flex items-center gap-4">
        <span className={cx('flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-[26px]', rest ? 'bg-score-soft' : 'bg-brand-soft')} aria-hidden>
          {rest ? '🧘' : w.kind === 'strength' ? '🏋️' : w.kind === 'sport' ? '⚽' : w.kind === 'mobility' ? '🤸' : '🏃'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-semibold">{w.title}</p>
          <p className="text-[14px] text-muted">{w.duration} min · {w.difficulty}</p>
        </div>
        {w.completed
          ? <span className="flex items-center gap-1 rounded-full bg-brand-soft px-3 py-1.5 text-[13px] font-bold text-brand-ink"><Check className="h-4 w-4" />Done</span>
          : <button type="button" onClick={() => onLog(KIND_TYPE[w.kind] ?? 'Other', w.duration)} className="rounded-full bg-button px-4 py-2 text-[14px] font-semibold text-white active:scale-95">Log it</button>}
      </div>
      {w.focus.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{w.focus.slice(0, 3).map((f) => <span key={f} className="rounded-full bg-subtle px-2.5 py-1 text-[12px] font-medium text-muted">{f}</span>)}</div>}
    </Card>
  );
}

function WeekCard({ d }: { d: Dash }) {
  const [sel, setSel] = useState(d.week.findIndex((w) => w.date === d.today));
  const max = Math.max(30, ...d.week.map((w) => w.minutes));
  const active = d.week.filter((w) => w.active).length;
  const cur = d.week[sel];
  return (
    <Card title="This week" action={<MoreLink href="/stats">Statistics</MoreLink>}>
      <p className="text-[14px] text-muted"><b className="text-[20px] text-ink tabular">{active}</b> active day{active === 1 ? '' : 's'} · {d.week.reduce((s, w) => s + w.minutes, 0)} min</p>
      <div className="mt-4 flex h-28 items-end gap-2" role="list">
        {d.week.map((w, i) => {
          const future = w.date > d.today;
          return (
            <button key={w.date} type="button" role="listitem" onClick={() => setSel(i)} aria-label={`${DAY_SHORT[new Date(w.date + 'T00:00:00Z').getUTCDay()]}: ${w.minutes} active minutes`}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className={cx('w-full rounded-lg transition-all duration-500', w.active ? 'bg-brand' : future ? 'bg-subtle' : 'bg-line', i === sel && 'ring-2 ring-brand-ink ring-offset-2')}
                style={{ height: `${Math.max(8, (w.minutes / max) * 100)}%` }} />
              <span className={cx('text-[12px] font-semibold', w.date === d.today ? 'text-brand-ink' : 'text-muted')}>{DAY_SHORT[new Date(w.date + 'T00:00:00Z').getUTCDay()][0]}</span>
            </button>
          );
        })}
      </div>
      {cur && <p className="mt-3 rounded-xl bg-subtle px-3 py-2 text-[13px] text-muted">{new Date(cur.date + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' })}: <b className="text-ink">{cur.minutes} active min</b>{cur.steps ? ` · ${cur.steps.toLocaleString()} steps` : ''}{cur.workouts ? ` · ${cur.workouts} workout${cur.workouts > 1 ? 's' : ''}` : ''}</p>}
    </Card>
  );
}

const MOVES = ['Cat–cow · 1 min', 'Hip flexor stretch · 1 min each side', 'World’s greatest stretch · 5 each side', 'Child’s pose breathing · 1 min'];

function RecoveryCard({ d, onLog }: { d: Dash; onLog: (type: string, min: number) => void }) {
  const r = d.recovery;
  const hard = r.yesterdayMin >= 60;
  const short = r.sleepMin != null && r.sleepMin < r.sleepTarget;
  const tip = short ? 'You slept a little less than ideal — keep today’s training lighter and get to bed earlier.'
    : hard ? `Yesterday was a big day (${r.yesterdayMin} min). A short mobility session helps you recover.`
    : 'A few minutes of mobility keeps joints happy and helps prevent injury.';
  return (
    <Card title="Recovery & mobility">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-score-soft text-score"><Moon className="h-5 w-5" aria-hidden /></span>
        <p className="text-[14px]">{r.sleepMin != null ? <>Sleep: <b className="tabular">{fmtDur(r.sleepMin)}</b> <span className="text-muted">(aim for {r.sleepTarget / 60}h+)</span></> : <span className="text-muted">Log your sleep under Record activity.</span>}</p>
      </div>
      <p className="mt-3 text-[14px] leading-snug text-muted">{tip}</p>
      <ul className="mt-3 space-y-1.5">{MOVES.map((m) => <li key={m} className="flex items-center gap-2 text-[14px]"><span className="h-1.5 w-1.5 rounded-full bg-brand" />{m}</li>)}</ul>
      <button type="button" onClick={() => onLog('Mobility / stretching', 10)} className="mt-4 w-full rounded-full bg-subtle py-2.5 text-[14px] font-semibold active:scale-[0.99]">I did a 10-minute mobility session</button>
    </Card>
  );
}

function AchievementsCard({ d }: { d: Dash }) {
  const list = d.awards.unlocked.slice(0, 4);
  return (
    <Card title="Recent achievements" action={<MoreLink href="/challenges">Challenges</MoreLink>}>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gold-soft text-gold"><Star className="h-5 w-5" fill="currentColor" aria-hidden /></span>
        <p className="text-[14px]"><b className="text-[20px] tabular">{d.points}</b> points · {d.awards.unlocked.length} of {d.awards.total} badges</p>
      </div>
      {list.length ? (
        <ul className="mt-4 grid grid-cols-4 gap-3">
          {list.map((a) => {
            const I = AWARD_ICON[a.icon] ?? Trophy;
            return (
              <li key={a.id} className="flex flex-col items-center gap-1.5 text-center">
                <span className="flex aspect-square w-full max-w-[56px] items-center justify-center bg-gold text-white" style={{ clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)' }}><I className="h-6 w-6" aria-hidden /></span>
                <span className="line-clamp-2 text-[11px] font-medium leading-tight text-muted">{a.name}</span>
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-3 text-[14px] text-muted">Complete a challenge or log your first meal to earn a badge.</p>}
    </Card>
  );
}

function ProgressCard({ d, onLog }: { d: Dash; onLog: () => void }) {
  const w = d.weight;
  const unitLabel = w.unit === 'lb' ? 'lb' : 'kg';
  const show = (kg: number) => Math.round((w.unit === 'lb' ? kgToLb(kg) : kg) * 10) / 10;
  return (
    <Card title="Personal progress" action={<MoreLink href="/stats#body">History</MoreLink>}>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-subtle p-3">
          <p className="text-[13px] text-muted">Weight</p>
          <p className="mt-0.5 text-[22px] font-bold tabular">{w.kg != null ? <>{show(w.kg).toFixed(1)}<span className="ml-1 text-[13px] text-muted">{unitLabel}</span></> : <span className="text-[16px] text-faint">Not logged</span>}</p>
          {!d.isMinor && w.kg != null && w.goalKg != null && <p className="text-[12px] text-muted tabular">Goal {show(w.goalKg).toFixed(1)} {unitLabel}</p>}
        </div>
        <div className="rounded-2xl bg-subtle p-3">
          <p className="text-[13px] text-muted">Habit streak</p>
          <p className="mt-0.5 text-[22px] font-bold tabular">🔥 {d.habits.current}<span className="ml-1 text-[13px] text-muted">day{d.habits.current === 1 ? '' : 's'}</span></p>
          <p className="text-[12px] text-muted tabular">Best {d.habits.longest}</p>
        </div>
      </div>
      <button type="button" onClick={onLog} className="mt-3 w-full rounded-full bg-subtle py-2.5 text-[14px] font-semibold active:scale-[0.99]">Update weight or measurements</button>
    </Card>
  );
}

/* ───────────── page ───────────── */

export default function Dashboard() {
  const { data: d, error, reload } = useApi<Dash>('/api/dashboard');
  const [log, setLog] = useState<{ type: string; min: number } | null>(null);
  const [progress, setProgress] = useState(false);

  if (error) return <div className="mx-auto max-w-xl pt-4"><ErrorBox message={error} onRetry={() => reload()} /></div>;
  if (!d) return (
    <div className="mx-auto max-w-xl">
      <div className="-mx-4 -mt-5 h-60 bg-brand sm:-mx-6 sm:-mt-6 md:mx-0 md:mt-0 md:rounded-[32px]" />
      <div className="relative -mt-24 space-y-3"><Skeleton className="h-96 rounded-[24px]" /><Skeleton className="h-60 rounded-[24px]" /></div>
    </div>
  );
  const on = (k: string) => !d.prefs.hiddenCards.includes(k);
  return (
    <div className="mx-auto max-w-xl">
      <Hero d={d} />
      <div className="space-y-3">
        <NutritionCard d={d} />
        {on('water') && <HydrationCard d={d} />}
        {on('activity') && <ActivityCard d={d} />}
        {on('fasting') && d.fasting && <FastingCard f={d.fasting} />}
        {on('score') && <ScoreCard d={d} />}
        {on('fiber') && <FiberCard f={d.fiber} growth={d.intake.growth} />}
        {on('workout') && <WorkoutCard d={d} onLog={(type, min) => setLog({ type, min })} />}
        {on('week') && <WeekCard d={d} />}
        {on('recovery') && <RecoveryCard d={d} onLog={(type, min) => setLog({ type, min })} />}
        {on('achievements') && <AchievementsCard d={d} />}
        {on('progress') && <ProgressCard d={d} onLog={() => setProgress(true)} />}
        <Link href="/settings#dashboard" className="block py-2 text-center text-[13px] font-semibold text-muted">Choose which cards to show</Link>
      </div>
      <AddWorkoutModal open={!!log} onClose={() => setLog(null)} kg={d.activity.kg} today={d.today} initialType={log?.type} initialMin={log?.min} />
      <ProgressModal open={progress} onClose={() => setProgress(false)} today={d.today} unit={d.units.weight} currentKg={d.weight.kg} />
    </div>
  );
}
