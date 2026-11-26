'use client';
// Quick logging sheets shared by Home and the + panel: workout, water, daily activity and progress.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, changed } from '@/lib/client';
import { Button, Field, Modal, NumberInput, cx } from './ui';
import { useToast } from './toast';
import { QUICK_WORKOUTS, workoutKcal } from '@/lib/shared/burn';
import { fmtWater, lbToKg, kgToLb, ML_PER, mlTo, toMl, WATER_UNIT_LABEL, type WaterUnit } from '@/lib/shared/units';

const chip = (on: boolean) => cx('rounded-full px-3.5 py-2 text-[15px] font-medium ring-1 transition', on ? 'bg-brand-soft text-brand-ink ring-brand' : 'bg-surface ring-line hover:bg-subtle');

export function AddWorkoutModal({ open, onClose, kg, today, initialType, initialMin }: { open: boolean; onClose: () => void; kg: number; today: string; initialType?: string; initialMin?: number }) {
  const toast = useToast();
  const [type, setType] = useState<string>(QUICK_WORKOUTS[0].value);
  const [min, setMin] = useState<number | null>(30);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setType(initialType ?? QUICK_WORKOUTS[0].value); setMin(initialMin ?? 30); } }, [open, initialType, initialMin]);
  const est = min && min > 0 ? workoutKcal(type, min, kg) : 0;
  async function save() {
    if (!min || min < 1 || min > 900) return toast.error('Add how many minutes (1–900).');
    setBusy(true);
    try {
      const r = await api<{ notice: string | null }>('/api/workouts', { body: { date: today, type, durationMin: Math.round(min) } });
      toast.success(`Workout added · about ${est.toLocaleString()} kcal`);
      if (r.notice) toast.info(r.notice);
      changed();
      onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Log workout" size="sm"
      footer={<Button variant="primary" size="lg" className="w-full" loading={busy} onClick={save}>Add workout</Button>}>
      <p className="text-[15px] font-semibold">What did you do?</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {QUICK_WORKOUTS.map((w) => <button key={w.value} type="button" onClick={() => setType(w.value)} aria-pressed={type === w.value} className={chip(type === w.value)}>{w.label}</button>)}
      </div>
      <p className="mt-5 text-[15px] font-semibold">How long?</p>
      <div className="mt-2 grid grid-cols-5 gap-2">
        {[10, 30, 45, 60, 90].map((n) => <button key={n} type="button" onClick={() => setMin(n)} aria-pressed={min === n} className={cx('h-11', chip(min === n))}>{n}</button>)}
      </div>
      <div className="relative mt-2">
        <NumberInput aria-label="Minutes" value={min} onChange={setMin} min={1} max={900} className="h-12 pr-14 text-lg font-semibold" />
        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted">min</span>
      </div>
      <p className="mt-5 rounded-2xl bg-subtle px-4 py-3 text-center text-[15px]">Calories burned: <b className="text-[20px] tabular">≈ {est.toLocaleString()}</b> kcal</p>
      <Link href="/activity?log=1" onClick={onClose} className="mt-3 block text-center text-[14px] font-semibold text-brand-ink">Log sets, reps and weights instead</Link>
    </Modal>
  );
}

/** Water serving sizes in the user's unit. */
export function servings(unit: WaterUnit) {
  const us = unit === 'oz' || unit === 'cup';
  return us
    ? [{ label: 'Glass', sub: '8 oz', ml: Math.round(8 * ML_PER.oz) }, { label: 'Bottle', sub: '16.9 oz', ml: 500 }, { label: 'Large', sub: '24 oz', ml: Math.round(24 * ML_PER.oz) }]
    : [{ label: 'Glass', sub: '250 ml', ml: 250 }, { label: 'Bottle', sub: '500 ml', ml: 500 }, { label: 'Large', sub: '750 ml', ml: 750 }];
}

export function WaterModal({ open, onClose, unit, today }: { open: boolean; onClose: () => void; unit: WaterUnit; today?: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  const [custom, setCustom] = useState<number | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => {
    if (!open) return;
    setCustom(null);
    api<{ totalMl: number }>(`/api/hydration${today ? `?date=${today}` : ''}`).then((r) => setTotal(r.totalMl)).catch(() => setTotal(null));
  }, [open, today]);
  async function add(ml: number) {
    if (!ml || ml < 10 || ml > 3000) return toast.error(`Enter between ${fmtWater(10, unit)} and ${fmtWater(3000, unit)}.`);
    setBusy(ml);
    try {
      await api('/api/hydration', { body: { amountMl: Math.round(ml) } });
      toast.success(`Added ${fmtWater(ml, unit)}`);
      changed();
      onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Log water" size="sm">
      {total != null && <p className="text-[15px] text-muted">Today so far: <b className="text-ink tabular">{fmtWater(total, unit)}</b></p>}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {servings(unit).map((s) => (
          <button key={s.label} type="button" disabled={busy !== null} onClick={() => add(s.ml)}
            className="flex flex-col items-center gap-1 rounded-2xl bg-water-soft px-2 py-4 text-water transition active:scale-[0.97] disabled:opacity-50">
            <span className="text-[24px]" aria-hidden>{s.label === 'Glass' ? '🥛' : s.label === 'Bottle' ? '🧴' : '🫙'}</span>
            <span className="text-[15px] font-semibold text-ink">{s.label}</span>
            <span className="text-[13px] text-muted">{s.sub}</span>
          </button>
        ))}
      </div>
      <p className="mt-5 text-[15px] font-semibold">Other amount</p>
      <div className="mt-2 flex gap-2">
        <div className="relative flex-1"><NumberInput aria-label={`Amount in ${WATER_UNIT_LABEL[unit]}`} value={custom} onChange={setCustom} min={0} step="any" className="h-12 pr-14 text-lg font-semibold" /><span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted">{WATER_UNIT_LABEL[unit]}</span></div>
        <Button variant="primary" size="lg" loading={busy === -1} onClick={() => custom && add(toMl(custom, unit))}>Add</Button>
      </div>
      <Link href="/hydration" onClick={onClose} className="mt-4 block text-center text-[14px] font-semibold text-brand-ink">History, goal and undo</Link>
    </Modal>
  );
}

type ActivityRow = { source: string; steps: number | null; activeMinutes: number | null; sleepMinutes: number | null; restingHr: number | null };

export function ActivityModal({ open, onClose, today }: { open: boolean; onClose: () => void; today: string }) {
  const toast = useToast();
  const [f, setF] = useState<{ steps: number | null; active: number | null; sleep: number | null; hr: number | null }>({ steps: null, active: null, sleep: null, hr: null });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    api<{ days: (ActivityRow & { date: string })[] }>(`/api/activity?start=${today}&end=${today}`).then((r) => {
      const m = r.days.find((d) => d.source === 'manual');
      setF({ steps: m?.steps ?? null, active: m?.activeMinutes ?? null, sleep: m?.sleepMinutes != null ? Math.round((m.sleepMinutes / 60) * 10) / 10 : null, hr: m?.restingHr ?? null });
    }).catch(() => {});
  }, [open, today]);
  async function save() {
    if (f.steps == null && f.active == null && f.sleep == null) return toast.error('Add steps, active minutes or sleep.');
    if (f.sleep != null && (f.sleep < 0 || f.sleep > 24)) return toast.error('Sleep should be between 0 and 24 hours.');
    setBusy(true);
    try {
      await api('/api/activity', { body: { date: today, steps: f.steps != null ? Math.round(f.steps) : null, activeMinutes: f.active != null ? Math.round(f.active) : null, sleepMinutes: f.sleep != null ? Math.round(f.sleep * 60) : null, restingHr: f.hr } });
      toast.success('Activity saved');
      changed();
      onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Record activity" size="sm"
      footer={<Button variant="primary" size="lg" className="w-full" loading={busy} onClick={save}>Save</Button>}>
      <p className="text-[14px] text-muted">Today’s totals. Connect Fitbit under Connected apps to fill these in automatically.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Field label="Steps"><NumberInput value={f.steps} onChange={(n) => setF({ ...f, steps: n })} min={0} max={150000} placeholder="e.g. 8000" /></Field>
        <Field label="Active minutes"><NumberInput value={f.active} onChange={(n) => setF({ ...f, active: n })} min={0} max={1440} placeholder="e.g. 45" /></Field>
        <Field label="Sleep last night (hours)"><NumberInput value={f.sleep} onChange={(n) => setF({ ...f, sleep: n })} min={0} max={24} step="0.5" placeholder="e.g. 8" /></Field>
      </div>
    </Modal>
  );
}

export function ProgressModal({ open, onClose, today, unit, currentKg }: { open: boolean; onClose: () => void; today: string; unit: 'kg' | 'lb'; currentKg?: number | null }) {
  const toast = useToast();
  const [w, setW] = useState<number | null>(null);
  const [waist, setWaist] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const imp = unit === 'lb';
  useEffect(() => { if (open) { setW(currentKg ? Math.round((imp ? kgToLb(currentKg) : currentKg) * 10) / 10 : null); setWaist(null); } }, [open, currentKg, imp]);
  async function save() {
    if (w == null && waist == null) return toast.error('Enter your weight or a measurement.');
    setBusy(true);
    try {
      await api('/api/progress', { body: { date: today, weightKg: w != null ? Math.round((imp ? lbToKg(w) : w) * 10) / 10 : null, waistCm: waist != null ? Math.round((imp ? waist * 2.54 : waist) * 10) / 10 : null } });
      toast.success('Progress saved');
      changed();
      onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Track progress" size="sm"
      footer={<Button variant="primary" size="lg" className="w-full" loading={busy} onClick={save}>Save</Button>}>
      <p className="text-[14px] text-muted">Optional and private. Progress is about how you feel and perform too — not just numbers.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Field label={`Weight (${imp ? 'lb' : 'kg'})`}><NumberInput value={w} onChange={setW} min={0} step="0.1" /></Field>
        <Field label={`Waist (${imp ? 'in' : 'cm'})`} optional><NumberInput value={waist} onChange={setWaist} min={0} step="0.1" /></Field>
      </div>
      <Link href="/stats#body" onClick={onClose} className="mt-4 block text-center text-[14px] font-semibold text-brand-ink">See your history</Link>
    </Modal>
  );
}

/** Converts ml to the user's unit with sensible rounding (for editable totals). */
export function waterValue(ml: number, unit: WaterUnit) {
  const v = mlTo(ml, unit);
  return unit === 'ml' ? Math.round(v) : unit === 'l' ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10;
}
