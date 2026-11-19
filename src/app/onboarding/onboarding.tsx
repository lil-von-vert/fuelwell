'use client';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, LoaderCircle, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '@/lib/client';
import { LogoMark } from '@/components/logo';
import { ErrorBox, NumberInput, cx } from '@/components/ui';
import { TIMEZONES, type Commitment, type ProfileData } from '@/components/profile-sections';
import {
  ACTIVITY_LEVELS, ALLERGENS, ATHLETE_LEVELS, BUDGETS, CONDITIONS, DAILY_DEMAND, EQUIPMENT, FOOD_KEYS, GENDERS, GOALS, INTOLERANCES,
  MARTIAL_ARTS, MEATS, RESTRICTIONS, SPORTS, TEAM_SPORTS, WEIGHT_GOALS, type Opt,
} from '@/lib/shared/options';
import { ageOn, DAY_SHORT } from '@/lib/shared/dates';
import { cmToIn, inToCm, kgToLb, lbToKg } from '@/lib/shared/units';
import { checkGoalWeight } from '@/lib/shared/weight';

/** Goal-weight screen only when it's safe to set one. */
function goalWeightAllowed(d: ProfileData) {
  const g = d.goals.weightGoal;
  if (g !== 'lose' && g !== 'gain') return false;
  if (!d.basic.weightKg) return false;
  if (d.health.conditions.some((c) => c === 'eating_disorder' || c === 'pregnant')) return false;
  if (g === 'lose' && d.goals.screening.restrictiveHistory) return false;
  return true;
}

type D = ProfileData;
type Sec = 'basic' | 'health' | 'athletic' | 'goals' | 'food' | 'meals' | 'schedule';
type Step = {
  id: string;
  sec: Sec | null;
  theme: string;
  title: string;
  subtitle?: string;
  optional?: boolean;
  show?: (d: D, minor: boolean) => boolean;
  valid?: (d: D) => boolean;
  render: (d: D, set: Setter, minor: boolean) => React.ReactNode;
};
type Setter = <K extends Sec>(sec: K, patch: Partial<D[K]>) => void;

// ───────────────────────── Building blocks ─────────────────────────

function Choice({ label, hint, on, onClick, multi }: { label: string; hint?: string; on: boolean; onClick: () => void; multi?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={cx('flex w-full items-center gap-4 rounded-2xl px-5 py-[18px] text-left transition duration-150 active:scale-[0.99]', on ? 'bg-ink text-white' : 'bg-subtle text-ink hover:bg-line')}>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold leading-snug">{label}</span>
        {hint && <span className={cx('mt-0.5 block text-[13px] leading-snug', on ? 'text-white/65' : 'text-muted')}>{hint}</span>}
      </span>
      {multi && <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-white bg-white text-ink' : 'border-faint')}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>}
    </button>
  );
}

function Single<T extends string>({ options, value, onChange }: { options: { value: T; label: string; hint?: string }[]; value: T | null | undefined; onChange: (v: T) => void }) {
  return <div className="space-y-3">{options.map((o) => <Choice key={o.value} label={o.label} hint={o.hint} on={value === o.value} onClick={() => onChange(o.value)} />)}</div>;
}

function Multi({ options, value, onChange, exclusive, grid }: { options: Opt[]; value: string[]; onChange: (v: string[]) => void; exclusive?: string; grid?: boolean }) {
  const toggle = (v: string) => {
    if (exclusive && v === exclusive) return onChange(value.includes(v) ? [] : [v]);
    const base = exclusive ? value.filter((x) => x !== exclusive) : value;
    onChange(base.includes(v) ? base.filter((x) => x !== v) : [...base, v]);
  };
  if (grid) {
    return (
      <div className="flex flex-wrap gap-2.5">
        {options.map((o) => {
          const on = value.includes(o.value);
          return <button type="button" key={o.value} onClick={() => toggle(o.value)} aria-pressed={on} className={cx('rounded-full px-5 py-3 text-[15px] font-semibold transition active:scale-[0.98]', on ? 'bg-ink text-white' : 'bg-subtle text-ink hover:bg-line')}>{o.label}</button>;
        })}
      </div>
    );
  }
  return <div className="space-y-3">{options.map((o) => <Choice key={o.value} label={o.label} hint={o.hint} multi on={value.includes(o.value)} onClick={() => toggle(o.value)} />)}</div>;
}

function YesNo({ value, onChange }: { value: boolean | null; onChange: (v: boolean) => void }) {
  return <Single options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} value={value === null ? null : value ? 'yes' : 'no'} onChange={(v) => onChange(v === 'yes')} />;
}

function Pills<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex w-full rounded-full bg-subtle p-1">
      {options.map((o) => <button type="button" key={o.value} onClick={() => onChange(o.value)} className={cx('flex-1 rounded-full px-4 py-2.5 text-[14px] font-semibold transition', value === o.value ? 'bg-ink text-white' : 'text-muted')}>{o.label}</button>)}
    </div>
  );
}

function BigTime({ label, value, onChange }: { label: string; value: string | null; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-2xl bg-subtle px-5 py-4">
      <span className="text-[16px] font-semibold">{label}</span>
      <input type="time" value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="rounded-xl bg-white px-3 py-2 text-[16px] font-semibold tabular outline-none ring-1 ring-line focus:ring-ink" />
    </label>
  );
}

function BigInput({ value, onChange, unit, placeholder, label }: { value: number | null; onChange: (v: number | null) => void; unit: string; placeholder: string; label?: string }) {
  return (
    <div className="relative flex-1">
      <NumberInput aria-label={label ?? `Value in ${unit}`} value={value} onChange={onChange} placeholder={placeholder} className="h-16 rounded-2xl border-0 bg-subtle pr-14 text-center text-[26px] font-bold focus:ring-2 focus:ring-ink" />
      <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-muted">{unit}</span>
    </div>
  );
}

function Days({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => {
        const on = value.includes(d);
        return <button type="button" key={d} onClick={() => onChange(on ? value.filter((x) => x !== d) : [...value, d])} className={cx('rounded-xl py-3 text-[13px] font-semibold transition', on ? 'bg-ink text-white' : 'bg-subtle text-ink hover:bg-line')}>{DAY_SHORT[d]}</button>;
      })}
    </div>
  );
}

const TextBox = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} className="w-full rounded-2xl bg-subtle px-5 py-4 text-[16px] outline-none placeholder:text-faint focus:ring-2 focus:ring-ink" />;
const TextLine = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx('w-full rounded-2xl bg-subtle px-5 py-4 text-[16px] outline-none placeholder:text-faint focus:ring-2 focus:ring-ink', p.className)} />;

const MIN = (n: number) => ({ value: String(n), label: n >= 60 ? `${n / 60 === 1 ? '1 hour' : n % 60 === 0 ? `${n / 60} hours` : `${Math.floor(n / 60)} h ${n % 60} min`}` : `${n} minutes` });
const FREQ4 = [{ value: 'often', label: 'Often' }, { value: 'sometimes', label: 'Sometimes' }, { value: 'rarely', label: 'Rarely' }, { value: 'never', label: 'Never' }] as const;
const STYLE_FLAGS = [
  { value: 'competitive', label: 'I play competitive sports' }, { value: 'martialArts', label: 'I train in martial arts' },
  { value: 'liftsWeights', label: 'I lift weights' }, { value: 'doesCardio', label: 'I do cardio' }, { value: 'runs', label: 'I run' },
  { value: 'teamSports', label: 'I play team sports' }, { value: 'walksRegularly', label: 'I walk regularly' },
] as const;
const ratingKeys = (d: D, r: string) => Object.entries(d.food.foodRatings).filter(([, v]) => v === r).map(([k]) => k);
const setRatings = (d: D, set: Setter, r: string, keys: string[]) => {
  const next = { ...d.food.foodRatings };
  for (const [k, v] of Object.entries(next)) if (v === r && !keys.includes(k)) next[k] = 'neutral';
  for (const k of keys) next[k] = r;
  set('food', { foodRatings: next });
};

// ───────────────────────── The questions ─────────────────────────

const STEPS: Step[] = [
  { id: 'welcome', sec: null, theme: '', title: '', render: () => null },

  // About you
  { id: 'gender', sec: 'basic', theme: 'About you', title: 'What’s your gender?', subtitle: 'Used only to pick the right estimation formula.', render: (d, set) => <Single options={GENDERS} value={d.basic.gender} onChange={(v) => set('basic', { gender: v })} />, valid: (d) => !!d.basic.gender },
  {
    id: 'dob', sec: 'basic', theme: 'About you', title: 'When were you born?', subtitle: 'So your guidance is right for your age.',
    valid: (d) => { if (!d.basic.dateOfBirth) return false; const a = ageOn(d.basic.dateOfBirth, new Date().toISOString().slice(0, 10)); return a >= 13 && a <= 120; },
    render: (d, set) => <TextLine type="date" value={d.basic.dateOfBirth} max={new Date().toISOString().slice(0, 10)} onChange={(e) => set('basic', { dateOfBirth: e.target.value })} className="h-16 text-center text-[20px] font-semibold" />,
  },
  {
    id: 'body', sec: 'basic', theme: 'About you', title: 'Height & weight', subtitle: 'Weight is optional. It’s only used for hydration and, for adults, energy estimates.',
    valid: (d) => (d.basic.heightCm == null || (d.basic.heightCm >= 80 && d.basic.heightCm <= 250)) && (d.basic.weightKg == null || (d.basic.weightKg >= 25 && d.basic.weightKg <= 350)),
    render: (d, set) => {
      const imp = d.basic.measurementSystem === 'imperial';
      const totalIn = d.basic.heightCm ? Math.round(cmToIn(d.basic.heightCm)) : null;
      return (
        <div className="space-y-6">
          <Pills options={[{ value: 'imperial', label: 'Imperial' }, { value: 'metric', label: 'Metric' }]} value={d.basic.measurementSystem}
            onChange={(v) => set('basic', { measurementSystem: v, weightUnit: v === 'imperial' ? 'lb' : 'kg', waterUnit: v === 'imperial' ? 'oz' : 'ml' })} />
          <div>
            <p className="mb-2 text-[14px] font-semibold text-muted">Height</p>
            {imp ? (
              <div className="flex gap-3">
                <BigInput value={totalIn !== null ? Math.floor(totalIn / 12) : null} onChange={(ft) => set('basic', { heightCm: ft === null ? null : inToCm(ft * 12 + ((totalIn ?? 0) % 12)) })} unit="ft" placeholder="5" />
                <BigInput value={totalIn !== null ? totalIn % 12 : null} onChange={(i) => set('basic', { heightCm: inToCm(Math.floor((totalIn ?? 0) / 12) * 12 + Math.min(11, i ?? 0)) })} unit="in" placeholder="8" />
              </div>
            ) : <BigInput value={d.basic.heightCm ? Math.round(d.basic.heightCm) : null} onChange={(n) => set('basic', { heightCm: n })} unit="cm" placeholder="170" />}
          </div>
          <div>
            <p className="mb-2 text-[14px] font-semibold text-muted">Weight <span className="font-normal">(optional)</span></p>
            <BigInput value={d.basic.weightKg ? Math.round((imp ? kgToLb(d.basic.weightKg) : d.basic.weightKg) * 10) / 10 : null}
              onChange={(n) => set('basic', { weightKg: n === null ? null : imp ? lbToKg(n) : n })} unit={imp ? 'lb' : 'kg'} placeholder={imp ? '150' : '68'} />
          </div>
        </div>
      );
    },
  },
  {
    id: 'place', sec: 'basic', theme: 'About you', title: 'Where are you based?', subtitle: 'Reminders and your day follow your time zone.',
    valid: (d) => !!d.basic.timezone,
    render: (d, set) => (
      <div className="space-y-3">
        <TextLine value={d.basic.country ?? ''} placeholder="Country" onChange={(e) => set('basic', { country: e.target.value })} />
        <select value={d.basic.timezone} onChange={(e) => set('basic', { timezone: e.target.value })} className="w-full appearance-none rounded-2xl bg-subtle px-5 py-4 text-[16px] outline-none focus:ring-2 focus:ring-ink">
          {TIMEZONES.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
        </select>
      </div>
    ),
  },

  // Health
  {
    id: 'allergies', sec: 'health', theme: 'Health', title: 'Any food allergies?', subtitle: 'We’ll keep these out of every meal and grocery list.',
    render: (d, set) => (
      <div className="space-y-5">
        <Multi grid options={[{ value: 'none', label: 'None' }, ...ALLERGENS]} value={d.health.allergies.length ? d.health.allergies : d.health.allergyOther ? [] : ['none']} exclusive="none" onChange={(v) => set('health', { allergies: v.filter((x) => x !== 'none') })} />
        <TextLine value={d.health.allergyOther} placeholder="Other allergies, e.g. kiwi, mustard" onChange={(e) => set('health', { allergyOther: e.target.value })} />
        <p className="flex gap-2 text-[13px] text-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />Health details stay private to your account and are only used to keep your plan safe.</p>
      </div>
    ),
  },
  { id: 'intolerances', sec: 'health', theme: 'Health', title: 'Any food intolerances?', render: (d, set) => <Multi grid options={[{ value: 'none', label: 'None' }, ...INTOLERANCES]} value={d.health.intolerances.length ? d.health.intolerances : ['none']} exclusive="none" onChange={(v) => set('health', { intolerances: v.filter((x) => x !== 'none') })} /> },
  { id: 'restrictions', sec: 'health', theme: 'Health', title: 'Do you follow any dietary rules?', subtitle: 'Religious, ethical or medical.', render: (d, set) => <Multi grid options={[{ value: 'none', label: 'None' }, ...RESTRICTIONS]} value={d.health.restrictions.length ? d.health.restrictions : ['none']} exclusive="none" onChange={(v) => set('health', { restrictions: v.filter((x) => x !== 'none') })} /> },
  { id: 'conditions', sec: 'health', theme: 'Health', title: 'Any health conditions we should know about?', subtitle: 'Optional. Used only to add cautions — we never diagnose.', optional: true, render: (d, set) => <Multi grid options={[{ value: 'none', label: 'None' }, ...CONDITIONS]} value={d.health.conditions.length ? d.health.conditions : ['none']} exclusive="none" onChange={(v) => set('health', { conditions: v.filter((x) => x !== 'none') })} /> },
  {
    id: 'injuries', sec: 'health', theme: 'Health', title: 'Any injuries or medications?', subtitle: 'Optional. Injuries let us swap out exercises that could aggravate them.', optional: true,
    render: (d, set) => (
      <div className="space-y-3">
        <TextBox value={d.health.injuries} placeholder="Injuries or physical limitations, e.g. left knee — no jumping" onChange={(e) => set('health', { injuries: e.target.value })} />
        <TextBox value={d.health.medications} placeholder="Current medications (optional)" onChange={(e) => set('health', { medications: e.target.value })} />
      </div>
    ),
  },
  {
    id: 'prodiet', sec: 'health', theme: 'Health', title: 'Has a doctor or dietitian given you a diet to follow?',
    render: (d, set) => (
      <div className="space-y-4">
        <YesNo value={d.health.professionalDiet} onChange={(v) => set('health', { professionalDiet: v })} />
        {d.health.professionalDiet && <TextLine value={d.health.professionalDietNote} placeholder="Briefly describe it, e.g. low-sodium" onChange={(e) => set('health', { professionalDietNote: e.target.value })} />}
      </div>
    ),
  },

  // Training
  { id: 'activity', sec: 'athletic', theme: 'Training', title: 'How active are you?', render: (d, set) => <Single options={ACTIVITY_LEVELS} value={d.athletic.activityLevel} onChange={(v) => set('athletic', { activityLevel: v })} /> },
  {
    id: 'days', sec: 'athletic', theme: 'Training', title: 'How many days a week do you exercise?',
    render: (d, set) => (
      <div className="grid grid-cols-4 gap-3">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => <button type="button" key={n} onClick={() => set('athletic', { exerciseDays: n })} className={cx('rounded-2xl py-6 text-[24px] font-bold transition active:scale-[0.97]', d.athletic.exerciseDays === n ? 'bg-ink text-white' : 'bg-subtle hover:bg-line')}>{n}</button>)}
      </div>
    ),
  },
  { id: 'length', sec: 'athletic', theme: 'Training', title: 'How long is a typical workout?', render: (d, set) => <Single options={[15, 30, 45, 60, 90, 120].map(MIN)} value={String(d.athletic.workoutMinutes)} onChange={(v) => set('athletic', { workoutMinutes: Number(v) })} /> },
  {
    id: 'sports', sec: 'athletic', theme: 'Training', title: 'Which sports & activities do you do?', subtitle: 'Pick all that apply.', optional: true,
    render: (d, set) => <Multi grid options={SPORTS} value={d.athletic.sports} onChange={(s) => set('athletic', {
      sports: s, martialArts: d.athletic.martialArts || s.some((x) => MARTIAL_ARTS.includes(x)), teamSports: d.athletic.teamSports || s.some((x) => TEAM_SPORTS.includes(x)),
      runs: d.athletic.runs || s.includes('Running'), liftsWeights: d.athletic.liftsWeights || s.includes('Weightlifting'), walksRegularly: d.athletic.walksRegularly || s.includes('Walking'),
    })} />,
  },
  {
    id: 'style', sec: 'athletic', theme: 'Training', title: 'Which of these describe you?', subtitle: 'Pick all that apply.', optional: true,
    render: (d, set) => <Multi options={STYLE_FLAGS.map((f) => ({ value: f.value, label: f.label }))} value={STYLE_FLAGS.filter((f) => d.athletic[f.value]).map((f) => f.value)}
      onChange={(v) => set('athletic', Object.fromEntries(STYLE_FLAGS.map((f) => [f.value, v.includes(f.value)])) as Partial<D['athletic']>)} />,
  },
  {
    id: 'level', sec: 'athletic', theme: 'Training', title: 'What’s your experience level?',
    render: (d, set) => (
      <div className="space-y-4">
        <Single options={ATHLETE_LEVELS} value={d.athletic.athleteLevel} onChange={(v) => set('athletic', { athleteLevel: v })} />
        <TextBox rows={2} value={d.athletic.fitnessExperience} placeholder="Anything about your fitness history? (optional)" onChange={(e) => set('athletic', { fitnessExperience: e.target.value })} />
      </div>
    ),
  },
  { id: 'demand', sec: 'athletic', theme: 'Training', title: 'How physical is your everyday routine?', render: (d, set) => <Single options={DAILY_DEMAND} value={d.athletic.dailyDemand} onChange={(v) => set('athletic', { dailyDemand: v })} /> },
  {
    id: 'sleep', sec: 'athletic', theme: 'Training', title: 'How many hours do you usually sleep?',
    render: (d, set) => (
      <div className="grid grid-cols-4 gap-3">
        {[5, 6, 7, 8, 9, 10, 11, 12].map((n) => <button type="button" key={n} onClick={() => set('athletic', { sleepHours: n })} className={cx('rounded-2xl py-5 text-[20px] font-bold transition', d.athletic.sleepHours === n ? 'bg-ink text-white' : 'bg-subtle hover:bg-line')}>{n === 5 ? '≤5' : n === 12 ? '12+' : n}</button>)}
      </div>
    ),
  },
  { id: 'avail', sec: 'athletic', theme: 'Training', title: 'How much time can you give each workout?', render: (d, set) => <Single options={[15, 20, 30, 45, 60, 90].map(MIN)} value={String(d.athletic.exerciseTimeAvail)} onChange={(v) => set('athletic', { exerciseTimeAvail: Number(v) })} /> },
  { id: 'equipment', sec: 'athletic', theme: 'Training', title: 'What equipment can you use?', subtitle: 'Pick all that apply.', valid: (d) => d.athletic.equipment.length > 0, render: (d, set) => <Multi grid options={EQUIPMENT} value={d.athletic.equipment} exclusive="none" onChange={(v) => set('athletic', { equipment: v })} /> },

  // Goals
  { id: 'goals', sec: 'goals', theme: 'Goals', title: 'What do you want to achieve?', subtitle: 'Pick as many as you like.', valid: (d) => d.goals.goals.length > 0, render: (d, set) => <Multi options={GOALS} value={d.goals.goals} onChange={(v) => set('goals', { goals: v })} /> },
  { id: 'weight', sec: 'goals', theme: 'Goals', title: 'Do you have a weight goal?', subtitle: 'Optional — many people don’t.', show: (_d, minor) => !minor, render: (d, set) => <Single options={WEIGHT_GOALS} value={d.goals.weightGoal} onChange={(v) => set('goals', { weightGoal: v, goalWeightKg: v === d.goals.weightGoal ? d.goals.goalWeightKg : null })} /> },
  {
    id: 'screening', sec: 'goals', theme: 'Goals', title: 'A quick safety check', subtitle: 'If either applies, we’ll focus on balanced eating instead of a calorie deficit.',
    show: (d, minor) => !minor && d.goals.weightGoal === 'lose',
    render: (d, set) => (
      <div className="space-y-6">
        <div><p className="mb-3 text-[16px] font-semibold">Have you had very restrictive dieting or an eating disorder in the past?</p><YesNo value={d.goals.screening.restrictiveHistory ?? null} onChange={(v) => set('goals', { screening: { ...d.goals.screening, restrictiveHistory: v } })} /></div>
        <div><p className="mb-3 text-[16px] font-semibold">If you have a medical condition, is a doctor involved in your weight goals?</p><YesNo value={d.goals.screening.underMedicalCare ?? null} onChange={(v) => set('goals', { screening: { ...d.goals.screening, underMedicalCare: v } })} /><p className="mt-2 text-[13px] text-muted">Choose “Yes” if you don’t have a relevant condition.</p></div>
      </div>
    ),
  },
  {
    id: 'goalweight', sec: 'goals', theme: 'Goals', title: 'What’s your goal weight?', subtitle: 'Your AI diet plan will be built to get you there at a healthy pace.',
    show: (d, minor) => !minor && goalWeightAllowed(d),
    valid: (d) => checkGoalWeight({ direction: d.goals.weightGoal, currentKg: d.basic.weightKg, heightCm: d.basic.heightCm, goalKg: d.goals.goalWeightKg }).ok,
    render: (d, set) => {
      const imp = d.basic.measurementSystem === 'imperial';
      const unit = imp ? 'lb' : 'kg';
      const show = (kg: number) => Math.round((imp ? kgToLb(kg) : kg) * 10) / 10;
      const c = checkGoalWeight({ direction: d.goals.weightGoal, currentKg: d.basic.weightKg, heightCm: d.basic.heightCm, goalKg: d.goals.goalWeightKg });
      return (
        <div className="space-y-5">
          <p className="text-[16px] text-muted">Current weight: <b className="text-ink">{show(d.basic.weightKg!)} {unit}</b></p>
          <BigInput value={d.goals.goalWeightKg ? show(d.goals.goalWeightKg) : null} onChange={(n) => set('goals', { goalWeightKg: n === null ? null : imp ? lbToKg(n) : n })} unit={unit} placeholder={String(show(d.basic.weightKg! * (d.goals.weightGoal === 'lose' ? 0.92 : 1.05)))} />
          {d.goals.goalWeightKg ? (
            c.ok ? (
              <div className="rounded-2xl bg-emerald-50 p-4 text-[15px] text-emerald-900">
                <p className="font-semibold">About {c.weeks} weeks at a healthy pace</p>
                <p className="mt-1">That’s around {d.goals.weightGoal === 'lose' ? (imp ? '1 lb' : '0.5 kg') : (imp ? '0.5 lb' : '0.25 kg')} a week — slow and steady, with no crash dieting.</p>
              </div>
            ) : <p className="rounded-2xl bg-amber-50 p-4 text-[15px] font-medium text-amber-900">{c.message}</p>
          ) : null}
          {c.healthy && <p className="text-[14px] text-muted">A healthy weight range for your height is {show(c.healthy[0])}–{show(c.healthy[1])} {unit}.</p>}
        </div>
      );
    },
  },
  { id: 'household', sec: 'goals', theme: 'Goals', title: 'How many people do you cook for?', subtitle: 'Grocery quantities are scaled to match.', render: (d, set) => <Single options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: n === 1 ? 'Just me' : n === 6 ? '6 or more' : `${n} people` }))} value={String(d.goals.householdSize)} onChange={(v) => set('goals', { householdSize: Number(v) })} /> },

  // Food
  {
    id: 'diet', sec: 'food', theme: 'Food', title: 'How do you eat?',
    render: (d, set) => <Single options={[{ value: 'all', label: 'I eat everything', hint: 'Meat, fish, eggs and dairy' }, { value: 'vegetarian', label: 'Vegetarian', hint: 'No meat or fish' }, { value: 'vegan', label: 'Vegan', hint: 'No animal products' }]}
      value={d.food.vegan ? 'vegan' : d.food.vegetarian ? 'vegetarian' : 'all'}
      onChange={(v) => set('food', v === 'vegan' ? { vegan: true, vegetarian: true, eggs: false, dairy: false, yogurt: false, milk: false, cheese: false } : v === 'vegetarian' ? { vegan: false, vegetarian: true } : { vegan: false, vegetarian: false })} />,
  },
  {
    id: 'animal', sec: 'food', theme: 'Food', title: 'Which of these do you eat?', subtitle: 'Pick all that apply.', show: (d) => !d.food.vegan,
    render: (d, set) => {
      const items = [{ value: 'eggs', label: 'Eggs' }, { value: 'milk', label: 'Milk' }, { value: 'yogurt', label: 'Yogurt' }, { value: 'cheese', label: 'Cheese' }, { value: 'plantProtein', label: 'Tofu, tempeh & edamame' }] as const;
      const val = items.filter((i) => d.food[i.value]).map((i) => i.value as string);
      return <Multi options={items.map((i) => ({ value: i.value, label: i.label }))} value={val} onChange={(v) => {
        const p = Object.fromEntries(items.map((i) => [i.value, v.includes(i.value)])) as Record<string, boolean>;
        set('food', { ...p, dairy: p.milk || p.yogurt || p.cheese });
      }} />;
    },
  },
  { id: 'plant', sec: 'food', theme: 'Food', title: 'Do you eat tofu, tempeh or edamame?', show: (d) => d.food.vegan, render: (d, set) => <YesNo value={d.food.plantProtein} onChange={(v) => set('food', { plantProtein: v })} /> },
  { id: 'meats', sec: 'food', theme: 'Food', title: 'Which meats & seafood do you eat?', subtitle: 'We’ll never suggest anything you don’t pick.', show: (d) => !d.food.vegetarian && !d.food.vegan, render: (d, set) => <Multi grid options={MEATS} value={d.food.meats} onChange={(v) => set('food', { meats: v })} /> },
  { id: 'love', sec: 'food', theme: 'Food', title: 'Which foods do you love?', subtitle: 'We’ll use these more often.', optional: true, render: (d, set) => <Multi grid options={FOOD_KEYS} value={ratingKeys(d, 'like')} onChange={(v) => setRatings(d, set, 'like', v)} /> },
  { id: 'dislike', sec: 'food', theme: 'Food', title: 'Anything you don’t like?', subtitle: 'We won’t suggest these.', optional: true, render: (d, set) => <Multi grid options={FOOD_KEYS} value={ratingKeys(d, 'dislike')} onChange={(v) => setRatings(d, set, 'dislike', v)} /> },
  { id: 'cannot', sec: 'food', theme: 'Food', title: 'Anything you can’t eat?', subtitle: 'For reasons other than the allergies you already told us.', optional: true, render: (d, set) => <Multi grid options={FOOD_KEYS} value={ratingKeys(d, 'cannot')} onChange={(v) => setRatings(d, set, 'cannot', v)} /> },
  {
    id: 'extras', sec: 'food', theme: 'Food', title: 'Anything else on your plate?', subtitle: 'Optional. Separate items with commas.', optional: true,
    render: (d, set) => (
      <div className="space-y-3">
        <TextBox rows={2} value={d.food.extraLikes} placeholder="Other foods you enjoy, e.g. mango, salsa" onChange={(e) => set('food', { extraLikes: e.target.value })} />
        <TextBox rows={2} value={d.food.extraDislikes} placeholder="Other foods you avoid, e.g. mushrooms, olives" onChange={(e) => set('food', { extraDislikes: e.target.value })} />
      </div>
    ),
  },

  // Meals
  {
    id: 'mealcount', sec: 'meals', theme: 'Meals', title: 'How do you like to eat?',
    render: (d, set) => <Single options={[{ value: '2', label: '2 meals a day' }, { value: '3', label: '3 meals a day', hint: 'Breakfast, lunch, dinner + a snack' }, { value: '5', label: 'Several smaller meals', hint: '4–6 times a day' }]}
      value={d.meals.mealsPerDay >= 4 ? '5' : String(d.meals.mealsPerDay)} onChange={(v) => set('meals', { mealsPerDay: Number(v), mealStyle: v === '5' ? 'smaller' : 'three' })} />,
  },
  { id: 'breakfast', sec: 'meals', theme: 'Meals', title: 'Do you usually eat breakfast?', render: (d, set) => <YesNo value={d.meals.eatsBreakfast} onChange={(v) => set('meals', { eatsBreakfast: v })} /> },
  { id: 'lunch', sec: 'meals', theme: 'Meals', title: 'Do you bring lunch to school or work?', subtitle: 'If yes, we’ll pick lunches that pack well.', render: (d, set) => <YesNo value={d.meals.bringsLunch} onChange={(v) => set('meals', { bringsLunch: v })} /> },
  { id: 'cook', sec: 'meals', theme: 'Meals', title: 'How often do you cook at home?', render: (d, set) => <Single options={[...FREQ4]} value={d.meals.cooksAtHome} onChange={(v) => set('meals', { cooksAtHome: v })} /> },
  {
    id: 'eatout', sec: 'meals', theme: 'Meals', title: 'How often do you eat out?',
    render: (d, set) => (
      <div className="space-y-6">
        <div><p className="mb-3 text-[16px] font-semibold">Restaurants</p><Pills options={[...FREQ4]} value={d.meals.restaurantFreq as 'often'} onChange={(v) => set('meals', { restaurantFreq: v })} /></div>
        <div><p className="mb-3 text-[16px] font-semibold">Takeout & delivery</p><Pills options={[...FREQ4]} value={d.meals.takeoutFreq as 'often'} onChange={(v) => set('meals', { takeoutFreq: v })} /></div>
      </div>
    ),
  },
  {
    id: 'prep', sec: 'meals', theme: 'Meals', title: 'How much time can you spend making a meal?',
    render: (d, set) => <Single options={[10, 20, 30, 45, 60].map((n) => ({ value: String(n), label: n === 60 ? '1 hour or more' : `Up to ${n} minutes`, hint: n <= 10 ? 'Quick & simple only' : undefined }))}
      value={String(d.meals.prepTimeMin)} onChange={(v) => set('meals', { prepTimeMin: Number(v), prefersQuick: Number(v) <= 20 })} />,
  },
  { id: 'budget', sec: 'meals', theme: 'Meals', title: 'What’s your grocery budget like?', render: (d, set) => <Single options={BUDGETS} value={d.meals.budget} onChange={(v) => set('meals', { budget: v })} /> },
  {
    id: 'kitchen', sec: 'meals', theme: 'Meals', title: 'What do you have access to?', subtitle: 'At home, school or work.', optional: true,
    render: (d, set) => <Multi options={[{ value: 'fridge', label: 'A refrigerator' }, { value: 'microwave', label: 'A microwave' }]} value={[d.meals.hasFridge && 'fridge', d.meals.hasMicrowave && 'microwave'].filter(Boolean) as string[]}
      onChange={(v) => set('meals', { hasFridge: v.includes('fridge'), hasMicrowave: v.includes('microwave') })} />,
  },

  // Your day
  {
    id: 'wake', sec: 'schedule', theme: 'Your day', title: 'When do you wake up and go to sleep?',
    render: (d, set) => <div className="space-y-3"><BigTime label="Wake up" value={d.schedule.wakeTime} onChange={(v) => set('schedule', { wakeTime: v })} /><BigTime label="Go to sleep" value={d.schedule.sleepTime} onChange={(v) => set('schedule', { sleepTime: v })} /></div>,
  },
  { id: 'occupation', sec: 'schedule', theme: 'Your day', title: 'Do you go to school or work?', render: (d, set) => <Single options={[{ value: 'school', label: 'School' }, { value: 'work', label: 'Work' }, { value: 'both', label: 'Both' }, { value: 'neither', label: 'Neither' }]} value={d.schedule.occupation} onChange={(v) => set('schedule', { occupation: v })} /> },
  {
    id: 'workhours', sec: 'schedule', theme: 'Your day', title: 'When are you at school or work?', show: (d) => d.schedule.occupation !== 'neither', valid: (d) => d.schedule.workDays.length > 0,
    render: (d, set) => (
      <div className="space-y-5">
        <div className="space-y-3"><BigTime label="Starts" value={d.schedule.startTime} onChange={(v) => set('schedule', { startTime: v })} /><BigTime label="Ends" value={d.schedule.endTime} onChange={(v) => set('schedule', { endTime: v })} /></div>
        <div><p className="mb-3 text-[14px] font-semibold text-muted">Which days?</p><Days value={d.schedule.workDays} onChange={(v) => set('schedule', { workDays: v })} /></div>
      </div>
    ),
  },
  {
    id: 'mealtimes', sec: 'schedule', theme: 'Your day', title: 'When do you usually eat?',
    render: (d, set) => <div className="space-y-3"><BigTime label="Breakfast" value={d.schedule.breakfastTime} onChange={(v) => set('schedule', { breakfastTime: v })} /><BigTime label="Lunch" value={d.schedule.lunchTime} onChange={(v) => set('schedule', { lunchTime: v })} /><BigTime label="Dinner" value={d.schedule.dinnerTime} onChange={(v) => set('schedule', { dinnerTime: v })} /></div>,
  },
  {
    id: 'extime', sec: 'schedule', theme: 'Your day', title: 'When do you usually exercise?', subtitle: 'Leave days empty and we’ll spread workouts across your week.',
    render: (d, set) => (
      <div className="space-y-5">
        <BigTime label="Usual time" value={d.schedule.exerciseTime} onChange={(v) => set('schedule', { exerciseTime: v })} />
        <div><p className="mb-3 text-[14px] font-semibold text-muted">Which days?</p><Days value={d.schedule.exerciseDays} onChange={(v) => set('schedule', { exerciseDays: v })} /></div>
      </div>
    ),
  },
  {
    id: 'commitments', sec: 'schedule', theme: 'Your day', title: 'Any regular commitments?', subtitle: 'Practices, classes, shifts — anything that makes you unavailable.', optional: true,
    valid: (d) => d.schedule.commitments.every((c) => c.label.trim() && c.days.length),
    render: (d, set) => {
      const list = d.schedule.commitments;
      const upd = (i: number, p: Partial<Commitment>) => set('schedule', { commitments: list.map((c, j) => (j === i ? { ...c, ...p } : c)) });
      return (
        <div className="space-y-4">
          {list.map((c, i) => (
            <div key={i} className="space-y-3 rounded-2xl bg-subtle p-4">
              <div className="flex gap-2">
                <input value={c.label} placeholder="e.g. Soccer practice" onChange={(e) => upd(i, { label: e.target.value })} className="min-w-0 flex-1 rounded-xl bg-white px-4 py-3 text-[15px] outline-none ring-1 ring-line focus:ring-ink" />
                <button type="button" aria-label="Remove" onClick={() => set('schedule', { commitments: list.filter((_, j) => j !== i) })} className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-muted ring-1 ring-line"><Trash2 className="h-4 w-4" /></button>
              </div>
              <select value={c.kind ?? 'sport'} onChange={(e) => upd(i, { kind: e.target.value })} className="w-full rounded-xl bg-white px-4 py-3 text-[15px] outline-none ring-1 ring-line">
                {[['sport', 'Sport / practice'], ['training', 'Gym / training'], ['class', 'Class / lesson'], ['work', 'Work shift'], ['family', 'Family'], ['other', 'Other']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <Days value={c.days} onChange={(v) => upd(i, { days: v })} />
              <div className="flex items-center gap-2">
                <input type="time" value={c.start} onChange={(e) => upd(i, { start: e.target.value })} className="flex-1 rounded-xl bg-white px-3 py-3 text-[15px] font-semibold outline-none ring-1 ring-line" />
                <span className="text-muted">to</span>
                <input type="time" value={c.end} onChange={(e) => upd(i, { end: e.target.value })} className="flex-1 rounded-xl bg-white px-3 py-3 text-[15px] font-semibold outline-none ring-1 ring-line" />
              </div>
            </div>
          ))}
          <button type="button" onClick={() => set('schedule', { commitments: [...list, { label: '', days: [], start: '17:00', end: '18:30', kind: 'sport' }] })} className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line py-4 text-[15px] font-semibold text-muted hover:border-faint hover:text-ink">
            <Plus className="h-4 w-4" />Add a commitment
          </button>
        </div>
      );
    },
  },
  { id: 'free', sec: 'schedule', theme: 'Your day', title: 'When do you have free time?', subtitle: 'Optional.', optional: true, render: (d, set) => <TextBox value={d.schedule.freeTime} placeholder="e.g. Weekday evenings after 8pm, Sunday mornings" onChange={(e) => set('schedule', { freeTime: e.target.value })} /> },

  { id: 'finish', sec: null, theme: '', title: '', render: () => null },
];

// ───────────────────────── Flow ─────────────────────────

export default function Onboarding() {
  const [data, setData] = useState<D | null>(null);
  const [idx, setIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [building, setBuilding] = useState(false);

  useEffect(() => {
    api<D>('/api/profile').then((p) => {
      if (!p.basic.timezone || p.basic.timezone === 'UTC') p.basic.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      if (!p.basic.country) {
        try { const region = new Intl.Locale(navigator.language).maximize().region; p.basic.country = region ? new Intl.DisplayNames(['en'], { type: 'region' }).of(region) ?? '' : ''; } catch { /* ignore */ }
      }
      if (/^en-US/.test(navigator.language) && !p.basic.heightCm) Object.assign(p.basic, { measurementSystem: 'imperial', weightUnit: 'lb', waterUnit: 'oz' });
      setData(p);
    }).catch((e) => setError(e.message));
  }, []);

  const minor = useMemo(() => (data?.basic.dateOfBirth ? ageOn(data.basic.dateOfBirth, new Date().toISOString().slice(0, 10)) < 18 : false), [data?.basic.dateOfBirth]);
  const visible = useMemo(() => (data ? STEPS.filter((s) => !s.show || s.show(data, minor)) : STEPS), [data, minor]);
  const step = visible[Math.min(idx, visible.length - 1)];

  const set: Setter = (sec, patch) => setData((d) => (d ? { ...d, [sec]: { ...d[sec], ...patch } } : d));

  async function save(sec: Sec) {
    const payload = sec === 'goals' && minor ? { ...data!.goals, weightGoal: 'none' } : data![sec];
    await api('/api/profile', { method: 'PUT', body: { sections: { [sec]: payload } } });
  }

  async function next() {
    if (!data || saving) return;
    setError(null);
    if (step.valid && !step.valid(data)) return;
    if (step.sec) {
      setSaving(true);
      try { await save(step.sec); } catch (e) { setSaving(false); return setError((e as Error).message); }
      setSaving(false);
    }
    setIdx((i) => Math.min(visible.length - 1, i + 1));
    window.scrollTo({ top: 0 });
  }

  async function finish() {
    setBuilding(true);
    setError(null);
    try {
      await api('/api/profile', { method: 'PUT', body: { sections: {}, complete: true } });
      window.location.href = '/dashboard?welcome=1';
    } catch (e) {
      setBuilding(false);
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Enter' && !(e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); if (step?.id === 'finish') finish(); else next(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  if (!data) return <div className="flex min-h-dvh items-center justify-center">{error ? <div className="p-6"><ErrorBox message={error} /></div> : <LoaderCircle className="h-6 w-6 animate-spin text-faint" />}</div>;

  const progress = Math.max(0, Math.min(1, idx / (visible.length - 1)));
  const isQuestion = step.id !== 'welcome' && step.id !== 'finish';
  const canContinue = !step.valid || step.valid(data);

  if (building) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <LoaderCircle className="h-8 w-8 animate-spin" />
        <h1 className="mt-6 text-[26px] font-bold tracking-tight">Building your plan…</h1>
        <p className="mt-2 max-w-xs text-[15px] text-muted">Creating your nutrition strategy, meals, workouts, grocery list and reminders.</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="sticky top-0 z-10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-xl items-center gap-4 px-5 py-4">
          {idx > 0 ? (
            <button type="button" onClick={() => setIdx((i) => Math.max(0, i - 1))} aria-label="Back" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-subtle transition hover:bg-line"><ArrowLeft className="h-5 w-5" /></button>
          ) : <LogoMark className="h-10 w-10" />}
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-subtle"><div className="h-full rounded-full bg-ink transition-all duration-500" style={{ width: `${progress * 100}%` }} /></div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-xl flex-1 px-5 pb-40 pt-4 sm:pt-10">
        <div key={step.id} className="animate-fade-up">
          {step.id === 'welcome' && (
            <div className="pt-6">
              <h1 className="text-[34px] font-bold leading-[1.1] tracking-tight sm:text-[40px]">Hi {data.basic.firstName}.<br />Let’s build your plan.</h1>
              <p className="mt-4 text-[17px] leading-relaxed text-muted">A few quick questions about you, your training, the food you love and your daily routine. One at a time — about 4 minutes.</p>
              <ul className="mt-10 space-y-4">
                {['Meals picked for your taste, budget and schedule', 'Workouts that fit around your week', 'Reminders that follow your real routine'].map((t) => (
                  <li key={t} className="flex items-center gap-3 text-[16px] font-medium"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white"><Check className="h-4 w-4" strokeWidth={3} /></span>{t}</li>
                ))}
              </ul>
              <p className="mt-10 flex gap-2 text-[13px] text-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />Your answers stay private. You can change any of them later in Settings.</p>
            </div>
          )}

          {isQuestion && (
            <>
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">{step.theme}</p>
              <h1 className="mt-2 text-[28px] font-bold leading-[1.15] tracking-tight sm:text-[32px]">{step.title}</h1>
              {step.subtitle && <p className="mt-2 text-[15px] leading-relaxed text-muted">{step.subtitle}</p>}
              <div className="mt-8">{step.render(data, set, minor)}</div>
            </>
          )}

          {step.id === 'finish' && (
            <div className="pt-6">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-white"><Check className="h-7 w-7" strokeWidth={3} /></span>
              <h1 className="mt-8 text-[34px] font-bold leading-[1.1] tracking-tight">You’re all set, {data.basic.firstName}.</h1>
              <p className="mt-4 text-[17px] leading-relaxed text-muted">We’ll now build your nutrition strategy, this week’s meals, your training plan, a grocery list and reminders — all from your answers.</p>
              {minor && <p className="mt-4 text-[15px] text-muted">Because you’re under 18, your plan focuses on balanced eating, growth and performance — no calorie targets.</p>}
            </div>
          )}
          {error && <div className="mt-6"><ErrorBox message={error} /></div>}
        </div>
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-white via-white to-white/0 pt-8 safe-bottom">
        <div className="mx-auto w-full max-w-xl px-5 pb-5">
          {step.id === 'finish' ? (
            <button type="button" onClick={finish} className="h-14 w-full rounded-full bg-ink text-[16px] font-semibold text-white transition active:scale-[0.99]">Create my plan</button>
          ) : (
            <button type="button" onClick={next} disabled={!canContinue || saving} className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink text-[16px] font-semibold text-white transition active:scale-[0.99] disabled:bg-subtle disabled:text-faint">
              {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}{idx === 0 ? 'Get started' : 'Continue'}
            </button>
          )}
          {step.optional && <button type="button" onClick={next} className="mt-2 w-full py-2 text-[14px] font-semibold text-muted hover:text-ink">Skip</button>}
        </div>
      </footer>
    </div>
  );
}
