'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Droplet, Footprints, LoaderCircle, ShieldCheck, Target, UtensilsCrossed } from 'lucide-react';
import { api, go } from '@/lib/client';
import { ErrorBox, cx, growFrom } from '@/components/ui';
import { BrandSymbol, FoodAvatar, PillButton, Progress, QuestionBubble, SelectCard, UnitSwitch, WheelPicker } from '@/components/kit';
import type { DietStyle, ProfileData } from '@/components/profile-sections';
import { ALLERGENS } from '@/lib/shared/options';
import { ageOn, fmtDate } from '@/lib/shared/dates';
import { cmToIn, fmtWater, inToCm, kgToLb, lbToKg, type WaterUnit } from '@/lib/shared/units';
import { checkGoalWeight, healthyRange, weeklyRate, type Pace } from '@/lib/shared/weight';

type D = ProfileData;
type Sec = 'basic' | 'health' | 'athletic' | 'goals' | 'food';
type StepId = 'goal' | 'diet' | 'allergies' | 'gender' | 'age' | 'activity' | 'height' | 'weight' | 'screening' | 'target' | 'pace';

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const AGES = range(13, 100);
const TEEN_AGES = range(13, 17);
const CM = range(120, 230);
const INCHES = range(48, 90);
const KG = range(30, 250);
const LB = range(66, 550);
const fmtIn = (n: number) => `${Math.floor(n / 12)}′${n % 12}″`;
const todayStr = () => new Date().toISOString().slice(0, 10);

const ADULT_GOALS = [
  { value: 'lose', icon: '🔥', title: 'Lose weight' },
  { value: 'maintain', icon: '⚖️', title: 'Maintain weight' },
  { value: 'gain', icon: '💪', title: 'Gain weight' },
];
// Under 18: the same question, framed around growth and habits (no weight-loss targets for minors).
const TEEN_GOALS = [
  { value: 'habits', icon: '🌱', title: 'Build healthy habits', desc: 'Regular meals, water and sleep' },
  { value: 'energy', icon: '⚡', title: 'Eat well & feel energized', desc: 'Balanced food for school and sport' },
  { value: 'strength', icon: '💪', title: 'Get stronger & fitter', desc: 'Fuel training and recovery' },
];
const DIETS: { value: DietStyle; icon: string; title: string; adultOnly?: boolean }[] = [
  { value: 'balanced', icon: '🥗', title: 'Balanced' }, { value: 'vegetarian', icon: '🥦', title: 'Vegetarian' }, { value: 'vegan', icon: '🌱', title: 'Vegan' },
  { value: 'paleo', icon: '🍖', title: 'Paleo' }, { value: 'keto', icon: '🥑', title: 'Ketogenic', adultOnly: true },
  { value: 'high_protein', icon: '🍗', title: 'High Protein' }, { value: 'low_carb', icon: '🥩', title: 'Low Carb', adultOnly: true },
];
const GENDER_OPTS = [{ value: 'female', icon: '👩', title: 'Female' }, { value: 'male', icon: '👨', title: 'Male' }, { value: 'nonbinary', icon: '🧑', title: 'Non-binary' }];
const ACTIVITY = [
  { value: 'sedentary', icon: '🛋️', title: 'Not active', desc: 'Mostly sitting, little planned exercise', days: 0 },
  { value: 'light', icon: '🚶', title: 'Lightly active', desc: 'Light exercise 1–3 days a week', days: 2 },
  { value: 'moderate', icon: '🏃', title: 'Moderately active', desc: 'Exercise 3–5 days a week', days: 4 },
  { value: 'active', icon: '🏋️', title: 'Highly active', desc: 'Hard training 6–7 days a week', days: 6 },
];
const DEFAULT_MEATS = ['chicken', 'turkey', 'beef', 'fish', 'salmon', 'tuna'];
const PACES: Pace[] = ['slow', 'optimal', 'fast'];
const HABITS_BY_PACE: Record<Pace, number> = { slow: 1, optimal: 2, fast: 3 };

/** Moves the birth year so the age matches, keeping the month and day. */
function dobForAge(dob: string, age: number, today: string) {
  let md = dob.slice(5);
  const ty = Number(today.slice(0, 4));
  // If this year's birthday hasn't happened yet, they were born a year earlier.
  const y = md > today.slice(5) ? ty - age - 1 : ty - age;
  if (md === '02-29' && !((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0)) md = '02-28';
  return `${y}-${md}`;
}

type Preview = {
  firstName: string; isMinor: boolean; units: { system: 'metric' | 'imperial'; weight: 'kg' | 'lb'; water: WaterUnit }; today: string;
  weightGoal: string; minorGoal: string | null; pace: Pace; dietLabel: string; activityLabel: string;
  weightKg: number | null; goalWeightKg: number | null; weeksToGoal: number | null; kgPerWeek: number | null;
  nutrition: { kcal: number; protein: number; carbs: number; fat: number; fiber: number; growth: boolean } | null; energyNote: string | null;
  hydrationMl: number; mealsPerDay: number; mealNames: { name: string; slot: string }[];
  activity: { steps: number; minutesPerWeek: number; sessions: number; sessionMinutes: number; nextSession: { title: string; date: string } | null };
  challenges: string[]; allergies: string[]; considered: string[];
  projection: { kind: 'weight' | 'activity'; unit: string; points: { date: string; value: number }[]; goal: number; goalDate: string } | null;
};

export default function Onboarding() {
  const [data, setData] = useState<D | null>(null);
  const [goal, setGoal] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'questions' | 'loading' | 'summary' | 'plan'>('questions');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  // Under 18 at sign-up: the age wheel stays under 18 (the server refuses 18+ too, see saveSection).
  const [teenLocked, setTeenLocked] = useState(false);

  useEffect(() => {
    api<D>('/api/profile').then((p) => {
      if (!p.basic.timezone || p.basic.timezone === 'UTC') p.basic.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      if (/^en-US/.test(navigator.language) && !p.basic.heightCm) Object.assign(p.basic, { measurementSystem: 'imperial', weightUnit: 'lb', waterUnit: 'oz' });
      if (!p.food.dietStyle) p.food.dietStyle = p.food.vegan ? 'vegan' : p.food.vegetarian ? 'vegetarian' : 'balanced';
      if (!p.goals.goalPace) p.goals.goalPace = 'optimal';
      const minorNow = ageOn(p.basic.dateOfBirth, todayStr()) < 18;
      setTeenLocked(minorNow);
      setGoal(minorNow ? (TEEN_GOALS.some((g) => g.value === p.goals.goals[0]) ? p.goals.goals[0] : null) : (['lose', 'maintain', 'gain'].includes(p.goals.weightGoal) ? p.goals.weightGoal : null));
      setData(p);
    }).catch((e) => setError(e.message));
  }, []);

  const today = todayStr();
  const age = data ? ageOn(data.basic.dateOfBirth, today) : 18;
  const minor = age < 18;
  const weightGoal = !minor && (goal === 'lose' || goal === 'gain') ? goal : null;

  const steps = useMemo<StepId[]>(() => {
    if (!data) return [];
    const s: StepId[] = ['goal', 'diet', 'allergies', 'gender', 'age', 'activity', 'height', 'weight'];
    if (goal === 'lose' && !minor) s.push('screening');
    if (weightGoal && data.basic.weightKg && !(goal === 'lose' && data.goals.screening.restrictiveHistory)) s.push('target');
    s.push('pace');
    return s;
  }, [data, goal, minor, weightGoal]);
  const step = steps[Math.min(idx, steps.length - 1)];

  const set = <K extends Exclude<keyof D, 'onboardingComplete'>>(sec: K, patch: Partial<D[K]>) => setData((d) => (d ? { ...d, [sec]: { ...d[sec], ...patch } } : d));

  // Height and weight wheels start on a sensible value; Continue keeps what is shown.
  useEffect(() => {
    if (!data) return;
    if (step === 'height' && !data.basic.heightCm) set('basic', { heightCm: data.basic.measurementSystem === 'imperial' ? inToCm(67) : 170 });
    if (step === 'weight' && !data.basic.weightKg) set('basic', { weightKg: data.basic.weightUnit === 'lb' ? lbToKg(155) : 70 });
    if (step === 'target' && !data.goals.goalWeightKg && data.basic.weightKg) {
      const hr = healthyRange(data.basic.heightCm);
      let g = data.basic.weightKg * (goal === 'lose' ? 0.95 : 1.05);
      if (hr && goal === 'lose') g = Math.max(g, hr[0]);
      set('goals', { goalWeightKg: Math.round(g) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  function goalsPayload(d: D): D['goals'] {
    const isTeenKey = TEEN_GOALS.some((g) => g.value === goal);
    if (minor || isTeenKey) {
      const key = isTeenKey ? goal! : 'habits';
      return { ...d.goals, weightGoal: 'none', goals: [key], goalWeightKg: null };
    }
    const keep = d.goals.goals.filter((g) => !TEEN_GOALS.some((t) => t.value === g));
    return { ...d.goals, weightGoal: goal ?? 'none', goals: keep.length ? keep : ['nutrition'], goalWeightKg: weightGoal ? d.goals.goalWeightKg ?? null : null };
  }

  const SAVE: Record<StepId, Sec[]> = {
    goal: ['goals'], diet: ['food'], allergies: ['health'], gender: ['basic'], age: ['basic', 'goals'], activity: ['athletic'],
    height: ['basic'], weight: ['basic'], screening: ['goals'], target: ['goals'], pace: ['goals'],
  };

  function valid(): boolean {
    if (!data) return false;
    switch (step) {
      case 'goal': return !!goal;
      case 'gender': return !!data.basic.gender;
      case 'screening': return data.goals.screening.restrictiveHistory !== undefined;
      case 'target': return checkGoalWeight({ direction: goal!, currentKg: data.basic.weightKg, heightCm: data.basic.heightCm, goalKg: data.goals.goalWeightKg }).ok;
      default: return true;
    }
  }

  // Shown when Continue is tapped before the step is answered.
  function whyNot(): string | undefined {
    if (!data) return undefined;
    switch (step) {
      case 'goal': return goal ? undefined : 'Pick a goal to continue.';
      case 'gender': return data.basic.gender ? undefined : 'Choose an option, or tap Skip.';
      case 'screening': return data.goals.screening.restrictiveHistory !== undefined ? undefined : 'Choose an answer to continue.';
      case 'target': {
        const c = checkGoalWeight({ direction: goal!, currentKg: data.basic.weightKg, heightCm: data.basic.heightCm, goalKg: data.goals.goalWeightKg });
        return c.ok ? undefined : c.message || 'Choose a goal weight, or tap Skip.';
      }
      default: return undefined;
    }
  }

  async function next(skip?: () => void) {
    if (!data || saving) return;
    setError(null);
    if (!skip && !valid()) return;
    skip?.();
    setSaving(true);
    // Let a skip's state change land before saving.
    await new Promise((r) => setTimeout(r, 0));
    try {
      for (const sec of SAVE[step]) await saveLatest(sec);
    } catch (e) { setSaving(false); return setError((e as Error).message); }
    setSaving(false);
    if (idx >= steps.length - 1) setPhase('loading');
    else setIdx((i) => i + 1);
    window.scrollTo({ top: 0 });
  }
  // Reads the freshest state (after a skip updated it) before saving.
  const dataRef = useRef<D | null>(null);
  dataRef.current = data;
  async function saveLatest(sec: Sec) {
    const d = dataRef.current!;
    const payload = sec === 'goals' ? goalsPayload(d) : d[sec];
    await api('/api/profile', { method: 'PUT', body: { sections: { [sec]: payload } } });
  }

  if (!data) return <div className="flex min-h-dvh items-center justify-center bg-white">{error ? <div className="p-6"><ErrorBox message={error} /></div> : <LoaderCircle className="h-6 w-6 animate-spin text-faint" />}</div>;
  if (phase === 'loading') return <Personalizing onDone={(p) => { setPreview(p); setPhase('summary'); window.scrollTo({ top: 0 }); }} />;
  if (phase === 'summary' && preview) return <Summary p={preview} onNext={() => { setPhase('plan'); window.scrollTo({ top: 0 }); }} />;
  if (phase === 'plan' && preview) return <PlanScreen p={preview} onBack={() => setPhase('summary')} />;

  const progress = (idx + 1) / (steps.length + 2);
  const imp = data.basic.measurementSystem === 'imperial';
  const lb = data.basic.weightUnit === 'lb';
  const toUnit = (kg: number) => Math.round(lb ? kgToLb(kg) : kg);
  const fromUnit = (n: number) => Math.round((lb ? lbToKg(n) : n) * 10) / 10;
  const skippable = step === 'gender' || step === 'weight' || step === 'target';
  const pace = (data.goals.goalPace ?? 'optimal') as Pace;

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="sticky top-0 z-10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-xl items-center gap-4 px-5 pb-3 pt-[max(env(safe-area-inset-top),16px)]">
          <button type="button" onClick={() => idx > 0 && setIdx((i) => i - 1)} disabled={idx === 0} aria-label="Back"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white shadow-card transition hover:bg-subtle disabled:opacity-30">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <Progress value={progress} max={1} className="h-1.5 flex-1" label="Setup progress" />
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-xl flex-1 px-5 pb-44 pt-4">
        <div key={step} className="animate-fade-up">
          {step === 'goal' && (
            <>
              <QuestionBubble title="What is your main goal?" subtitle={minor ? 'Under 18, your plan focuses on growth, energy and habits — never calorie cuts.' : undefined} />
              <div className="mt-6 space-y-3">
                {(minor ? TEEN_GOALS : ADULT_GOALS).map((g) => <SelectCard key={g.value} icon={g.icon} title={g.title} desc={(g as { desc?: string }).desc} selected={goal === g.value} onClick={() => setGoal(g.value)} />)}
              </div>
            </>
          )}

          {step === 'diet' && (
            <>
              <QuestionBubble title="What type of diet do you prefer?" />
              <div className="mt-6 space-y-3">
                {DIETS.filter((o) => !(minor && o.adultOnly)).map((o) => (
                  <SelectCard key={o.value} icon={o.icon} title={o.title} selected={data.food.dietStyle === o.value} onClick={() => {
                    const veg = o.value === 'vegan' ? { vegan: true, vegetarian: true, eggs: false, dairy: false, yogurt: false, milk: false, cheese: false }
                      : o.value === 'vegetarian' ? { vegan: false, vegetarian: true }
                      : { vegan: false, vegetarian: false, meats: data.food.meats.length ? data.food.meats : DEFAULT_MEATS };
                    set('food', { dietStyle: o.value, ...veg });
                  }} />
                ))}
              </div>
              {minor && <p className="mt-4 text-[13px] text-muted">Keto and low-carb aren’t offered under 18 — growing bodies need carbohydrates.</p>}
            </>
          )}

          {step === 'allergies' && (
            <>
              <QuestionBubble title="Any food allergies?" subtitle="We keep these out of every meal suggestion." />
              <div className="mt-6 flex flex-wrap gap-2.5">
                {[{ value: 'none', label: 'None' }, ...ALLERGENS].map((a) => {
                  const on = a.value === 'none' ? data.health.allergies.length === 0 : data.health.allergies.includes(a.value);
                  return (
                    <button type="button" key={a.value} aria-pressed={on} onClick={() => set('health', { allergies: a.value === 'none' ? [] : on ? data.health.allergies.filter((x) => x !== a.value) : [...data.health.allergies, a.value] })}
                      className={cx('rounded-full border-2 px-4 py-2.5 text-[15px] font-semibold transition active:scale-[0.98]', on ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line bg-white hover:border-line-strong')}>{a.label}</button>
                  );
                })}
              </div>
              <p className="mt-6 flex gap-2 text-[13px] text-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />Health details stay private to your account.</p>
            </>
          )}

          {step === 'gender' && (
            <>
              <QuestionBubble title="Select your gender." subtitle="Used only to pick the right estimation formula." />
              <div className="mt-6 space-y-3">
                {GENDER_OPTS.map((g) => <SelectCard key={g.value} icon={g.icon} title={g.title} selected={data.basic.gender === g.value} onClick={() => set('basic', { gender: g.value })} />)}
              </div>
            </>
          )}

          {step === 'age' && (
            <>
              <QuestionBubble title="What’s your age?" />
              <div className="mt-10">
                <WheelPicker label="Age" values={teenLocked ? TEEN_AGES : AGES} value={Math.min(teenLocked ? 17 : 100, Math.max(13, age))} unit="years" onChange={(a) => set('basic', { dateOfBirth: dobForAge(data.basic.dateOfBirth, a, today) })} />
              </div>
              {teenLocked && <p className="mt-6 text-center text-[13px] text-muted">If your birth date is wrong, contact us through Support.</p>}
            </>
          )}

          {step === 'activity' && (
            <>
              <QuestionBubble title="What’s your activity level?" />
              <div className="mt-6 space-y-3">
                {ACTIVITY.map((a) => (
                  <SelectCard key={a.value} icon={a.icon} title={a.title} desc={a.desc} selected={data.athletic.activityLevel === a.value || (a.value === 'active' && data.athletic.activityLevel === 'very_active')}
                    onClick={() => set('athletic', { activityLevel: a.value, exerciseDays: a.days, workoutMinutes: data.athletic.workoutMinutes || 45 })} />
                ))}
              </div>
            </>
          )}

          {step === 'height' && (
            <>
              <QuestionBubble title="How tall are you?" />
              <div className="mt-6"><UnitSwitch options={[{ value: 'metric', label: 'cm' }, { value: 'imperial', label: 'ft / in' }]} value={data.basic.measurementSystem}
                onChange={(v) => set('basic', { measurementSystem: v, weightUnit: v === 'imperial' ? 'lb' : 'kg', waterUnit: v === 'imperial' ? 'oz' : 'ml' })} /></div>
              <div className="mt-6">
                {imp
                  ? <WheelPicker key="in" label="Height" values={INCHES} value={Math.min(90, Math.max(48, Math.round(cmToIn(data.basic.heightCm ?? 170))))} format={fmtIn} onChange={(n) => set('basic', { heightCm: Math.round(inToCm(n) * 10) / 10 })} />
                  : <WheelPicker key="cm" label="Height" values={CM} value={Math.min(230, Math.max(120, Math.round(data.basic.heightCm ?? 170)))} unit="cm" onChange={(n) => set('basic', { heightCm: n })} />}
              </div>
            </>
          )}

          {step === 'weight' && (
            <>
              <QuestionBubble title="What’s your current weight?" />
              <div className="mt-6"><UnitSwitch options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} value={data.basic.weightUnit} onChange={(v) => set('basic', { weightUnit: v })} /></div>
              <div className="mt-6">
                <WheelPicker key={data.basic.weightUnit} label="Weight" values={lb ? LB : KG} value={Math.min(lb ? 550 : 250, Math.max(lb ? 66 : 30, toUnit(data.basic.weightKg ?? 70)))} unit={data.basic.weightUnit} onChange={(n) => set('basic', { weightKg: fromUnit(n) })} />
              </div>
              <InfoCard>We use your weight to estimate how much water{minor ? '' : ' and energy'} you need. It’s private and optional — skip it if you prefer.</InfoCard>
            </>
          )}

          {step === 'screening' && (
            <>
              <QuestionBubble title="A quick safety check" subtitle="Have you had very restrictive dieting or an eating disorder in the past?" />
              <div className="mt-6 space-y-3">
                <SelectCard icon="🙂" title="No" selected={data.goals.screening.restrictiveHistory === false} onClick={() => set('goals', { screening: { ...data.goals.screening, restrictiveHistory: false } })} />
                <SelectCard icon="💬" title="Yes" selected={data.goals.screening.restrictiveHistory === true} onClick={() => set('goals', { screening: { ...data.goals.screening, restrictiveHistory: true } })} />
              </div>
              {data.goals.screening.restrictiveHistory && <InfoCard>Thanks for telling us. We’ll focus on regular, balanced meals instead of a calorie deficit. A dietitian or doctor can help you further.</InfoCard>}
            </>
          )}

          {step === 'target' && (() => {
            const c = checkGoalWeight({ direction: goal!, currentKg: data.basic.weightKg, heightCm: data.basic.heightCm, goalKg: data.goals.goalWeightKg, pace });
            const hr = healthyRange(data.basic.heightCm);
            return (
              <>
                <QuestionBubble title="What’s your target weight?" subtitle="Optional — you can skip this and still use everything." />
                <div className="mt-10">
                  <WheelPicker key={data.basic.weightUnit} label="Target weight" values={lb ? LB : KG} value={Math.min(lb ? 550 : 250, Math.max(lb ? 66 : 30, toUnit(data.goals.goalWeightKg ?? data.basic.weightKg ?? 70)))} unit={data.basic.weightUnit} onChange={(n) => set('goals', { goalWeightKg: fromUnit(n) })} />
                </div>
                <InfoCard tone={c.ok ? 'green' : 'neutral'}>
                  {c.ok ? <>About <b>{c.weeks} weeks</b> at an optimal pace — slow, steady and sustainable.</> : c.message}
                  {hr && <span className="mt-1 block text-muted">A typical range for your height is {toUnit(hr[0])}–{toUnit(hr[1])} {data.basic.weightUnit}.</span>}
                </InfoCard>
              </>
            );
          })()}

          {step === 'pace' && (
            <>
              <QuestionBubble title="How fast do you want to achieve your goal?" subtitle={weightGoal ? 'Every option stays within a safe, gradual rate.' : 'You’ll start with healthy-habit challenges at this pace.'} />
              <PaceSlider value={pace} onChange={(v) => set('goals', { goalPace: v })} />
              <InfoCard tone="green">
                {weightGoal ? (() => {
                  const rate = weeklyRate(weightGoal, pace);
                  const c = checkGoalWeight({ direction: weightGoal, currentKg: data.basic.weightKg, heightCm: data.basic.heightCm, goalKg: data.goals.goalWeightKg, pace });
                  return <>About <b>{lb ? `${Math.round(kgToLb(rate) * 10) / 10} lb` : `${rate} kg`} a week</b>{c.ok && c.weeks ? <> — around {c.weeks} weeks to your target.</> : '.'}{pace === 'fast' && ' Fast is the upper end of a healthy rate; you can slow down any time.'}</>;
                })() : <>Start with <b>{HABITS_BY_PACE[pace]} habit challenge{HABITS_BY_PACE[pace] > 1 ? 's' : ''}</b> this week{pace === 'slow' ? ' — small steps that stick.' : pace === 'optimal' ? ' — a steady, balanced start.' : ' — a bigger push, still at a healthy level.'}</>}
              </InfoCard>
            </>
          )}

          {error && <div className="mt-6"><ErrorBox message={error} /></div>}
        </div>
      </main>

      <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-white via-white to-white/0 pt-8">
        <div className="pointer-events-auto mx-auto w-full max-w-xl px-5 pb-[max(env(safe-area-inset-bottom),20px)]">
          <PillButton onClick={() => next()} disabled={!valid()} disabledReason={whyNot()} loading={saving}>Continue</PillButton>
          {skippable && (
            <button type="button" disabled={saving} onClick={() => next(() => {
              if (step === 'gender') set('basic', { gender: 'prefer_not' });
              if (step === 'weight') { set('basic', { weightKg: null }); set('goals', { goalWeightKg: null }); }
              if (step === 'target') set('goals', { goalWeightKg: null });
            })} className="mt-2 w-full py-2 text-[15px] font-semibold text-muted hover:text-ink">Skip</button>
          )}
          {/* Keeps Continue in the same place on every step, so a tap meant for Continue never lands on Skip. */}
          {!skippable && <div aria-hidden className="mt-2 w-full py-2 text-[15px]">&nbsp;</div>}
        </div>
      </footer>
    </div>
  );
}

// ───────────────────────── Small pieces ─────────────────────────

function InfoCard({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'green' }) {
  return <div className={cx('mt-6 rounded-[20px] px-5 py-4 text-[15px] leading-relaxed', tone === 'green' ? 'bg-brand-soft text-ink' : 'bg-subtle text-ink')}>{children}</div>;
}

function PaceSlider({ value, onChange }: { value: Pace; onChange: (v: Pace) => void }) {
  const i = PACES.indexOf(value);
  return (
    <div className="mt-10 px-2">
      <p className="text-center text-[30px] font-bold capitalize tracking-tight">{value}</p>
      <div className="relative mt-6 h-10">
        <div className="absolute inset-x-4 top-1/2 h-2 -translate-y-1/2 rounded-full bg-subtle" />
        <div className="absolute left-4 top-1/2 h-2 -translate-y-1/2 rounded-full bg-brand transition-all duration-200" style={{ width: `calc((100% - 2rem) * ${i / 2})` }} />
        <input type="range" min={0} max={2} step={1} value={i} onChange={(e) => onChange(PACES[Number(e.target.value)])} aria-label="Pace" aria-valuetext={value}
          className="pace-range absolute inset-0 h-full w-full cursor-pointer" />
      </div>
      <div className="mt-2 flex justify-between text-[14px] font-semibold">
        {PACES.map((p) => <button type="button" key={p} onClick={() => onChange(p)} className={cx('capitalize transition', p === value ? 'text-brand-ink' : 'text-muted')}>{p}</button>)}
      </div>
    </div>
  );
}

// ───────────────────────── Personalizing (real work while it animates) ─────────────────────────

const TASKS = ['Analyzing your profile', 'Calculating your preferences', 'Defining your nutrition', 'Building your activity plan'];

function Personalizing({ onDone }: { onDone: (p: Preview) => void }) {
  const [row, setRow] = useState(0);
  const [fill, setFill] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  // One save per attempt: React's dev double-run of effects used to send "complete" twice at once.
  const sent = useRef<{ attempt: number; work: Promise<Preview> } | null>(null);

  useEffect(() => {
    let alive = true;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    setError(null); setRow(0); setFill(0);
    // Saves the plan (meals, nutrition, workouts, reminders) and then reads back the personalised results.
    if (sent.current?.attempt !== attempt) sent.current = { attempt, work: api('/api/profile', { method: 'PUT', body: { sections: {}, complete: true } }).then(() => api<Preview>('/api/plan/preview')) };
    const work = sent.current.work;
    (async () => {
      for (let i = 0; i < TASKS.length; i++) {
        if (!alive) return;
        setRow(i); setFill(0);
        await wait(40);
        setFill(i === TASKS.length - 1 ? 85 : 100);
        await wait(800);
      }
      try {
        const p = await work;
        if (!alive) return;
        setFill(100);
        setRow(TASKS.length);
        await wait(500);
        if (alive) done.current(p);
      } catch (e) { if (alive) setError((e as Error).message); }
    })();
    work.catch(() => {});
    return () => { alive = false; };
  }, [attempt]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-white px-6">
      <div className="w-full max-w-sm">
        <BrandSymbol className="mx-auto h-12 w-12" />
        <h1 className="mt-6 text-center text-[26px] font-bold tracking-tight">Personalizing your plan</h1>
        <ul className="mt-10 space-y-6">
          {TASKS.map((t, i) => {
            const complete = i < row;
            const current = i === row;
            return (
              <li key={t}>
                <div className="flex items-center justify-between gap-3">
                  <span className={cx('text-[16px] font-semibold transition', complete || current ? 'text-ink' : 'text-faint')}>{t}</span>
                  <span className={cx('flex h-6 w-6 items-center justify-center rounded-full transition', complete ? 'bg-brand text-white' : 'bg-subtle')}>
                    {complete && <Check className="check-pop h-3.5 w-3.5" strokeWidth={3} />}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-subtle">
                  <div className="h-full rounded-full bg-brand ease-out" style={{ width: complete ? '100%' : current ? `${fill}%` : '0%', transition: current ? 'width 800ms ease-out' : 'none' }} />
                </div>
              </li>
            );
          })}
        </ul>
        {error && <div className="mt-8"><ErrorBox message={error} onRetry={() => setAttempt((a) => a + 1)} /></div>}
      </div>
    </div>
  );
}

// ───────────────────────── Screen 10: summary ─────────────────────────

function Summary({ p, onNext }: { p: Preview; onNext: () => void }) {
  const n = p.nutrition;
  const kcalSplit = n ? [{ k: 'Carbs', g: n.carbs, kcal: n.carbs * 4, tone: 'bg-carbs' }, { k: 'Fats', g: n.fat, kcal: n.fat * 9, tone: 'bg-fat' }, { k: 'Protein', g: n.protein, kcal: n.protein * 4, tone: 'bg-protein' }] : [];
  const total = kcalSplit.reduce((s, x) => s + x.kcal, 0) || 1;
  const lb = p.units.weight === 'lb';
  const w = (kg: number) => `${Math.round(lb ? kgToLb(kg) : kg)} ${p.units.weight}`;
  const goalLine = p.isMinor
    ? `${TEEN_GOALS.find((g) => g.value === p.minorGoal)?.title ?? 'Build healthy habits'} with ${p.challenges.length || 1} habit challenge${p.challenges.length === 1 ? '' : 's'} to start.`
    : p.goalWeightKg && p.weightKg && p.weeksToGoal
      ? `${p.weightGoal === 'lose' ? 'Lose' : 'Gain'} ${w(Math.abs(p.weightKg - p.goalWeightKg))} in about ${p.weeksToGoal} weeks, at ${p.pace === 'optimal' ? 'an' : 'a'} ${p.pace} pace.`
      : p.weightGoal === 'lose' ? 'Lose weight gradually with balanced meals.' : p.weightGoal === 'gain' ? 'Gain weight gradually alongside your training.' : 'Maintain your weight with balanced eating and regular activity.';

  return (
    <div className="min-h-dvh bg-white">
      <main className="mx-auto w-full max-w-xl px-5 pb-40 pt-[max(env(safe-area-inset-top),24px)] animate-fade-up">
        <Progress value={1} max={1} className="h-1.5" label="Setup complete" />
        <div className="mt-8 flex items-center gap-3"><BrandSymbol className="h-9 w-9" /><p className="text-[15px] font-semibold text-muted">{p.firstName}, here’s your plan</p></div>
        {n ? (
          <>
            <p className="mt-6 text-[15px] font-semibold text-muted">{n.growth ? 'Daily energy for healthy growth' : 'Your daily calories'}</p>
            <p className="mt-1 text-[64px] font-bold leading-none tracking-tight tabular">{n.kcal.toLocaleString()}<span className="ml-2 text-[20px] font-semibold text-muted">kcal</span></p>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">{n.growth ? 'An amount that supports growing, school and sport — a guide, not a limit. There’s no calorie cutting under 18.' : p.energyNote}</p>
            <div className="mt-6 flex h-3 overflow-hidden rounded-full bg-subtle">
              {kcalSplit.map((x) => <div key={x.k} className={cx('h-full', x.tone)} style={{ width: `${(x.kcal / total) * 100}%` }} />)}
            </div>
            <div className="mt-3 flex justify-between text-[14px]">
              {kcalSplit.map((x) => <span key={x.k} className="flex items-center gap-1.5"><span className={cx('h-2.5 w-2.5 rounded-full', x.tone)} />{x.k} <b className="tabular">{x.g} g</b></span>)}
            </div>
          </>
        ) : (
          <>
            <p className="mt-6 text-[15px] font-semibold text-muted">Your daily water</p>
            <p className="mt-1 text-[64px] font-bold leading-none tracking-tight tabular">{fmtWater(p.hydrationMl, p.units.water, false)}<span className="ml-2 text-[20px] font-semibold text-muted">{p.units.water}</span></p>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">Add your height and weight in Settings any time to see personal calorie and nutrient amounts.</p>
          </>
        )}

        <div className="mt-8 rounded-[24px] bg-subtle p-5">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">Your preferences</p>
          <dl className="mt-3 space-y-2.5 text-[15px]">
            {[['Diet', p.dietLabel], ['Activity', p.activityLabel], ['Allergies', p.allergies.length ? p.allergies.join(', ') : 'None'], ['Pace', p.pace[0].toUpperCase() + p.pace.slice(1)]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>
            ))}
          </dl>
        </div>

        <div className="mt-4 flex gap-4 rounded-[24px] bg-brand-soft p-5">
          <Target className="mt-0.5 h-6 w-6 shrink-0 text-brand-ink" />
          <div><p className="text-[16px] font-semibold">Your goal</p><p className="mt-1 text-[15px] leading-relaxed">{goalLine}</p></div>
        </div>
      </main>
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 bg-gradient-to-t from-white via-white to-white/0 pt-8">
        <div className="pointer-events-auto mx-auto w-full max-w-xl px-5 pb-[max(env(safe-area-inset-bottom),20px)]"><PillButton onClick={onNext}>Continue</PillButton></div>
      </footer>
    </div>
  );
}

// ───────────────────────── Screen 11: the plan ─────────────────────────

function PlanScreen({ p, onBack }: { p: Preview; onBack: () => void }) {
  const [going, setGoing] = useState(false);
  const lb = p.units.weight === 'lb';
  const proj = p.projection;
  const shown = (v: number) => (proj?.kind === 'weight' ? Math.round(lb ? kgToLb(v) : v) : v);
  const unit = proj?.kind === 'weight' ? p.units.weight : 'min/week';
  const heading = proj?.kind === 'weight' && p.goalWeightKg
    ? `Reach ${shown(p.goalWeightKg)} ${p.units.weight} by ${fmtDate(proj.goalDate, 'long')}`
    : p.isMinor ? `Build ${p.challenges.length || 1} healthy habit${p.challenges.length === 1 ? '' : 's'} by ${fmtDate(proj?.goalDate ?? p.today, 'long')}`
    : p.weightGoal === 'lose' || p.weightGoal === 'gain' ? `${p.weightGoal === 'lose' ? 'Lose' : 'Gain'} weight at ${p.pace === 'optimal' ? 'an' : 'a'} ${p.pace} pace, starting today`
    : `Stay balanced and active by ${fmtDate(proj?.goalDate ?? p.today, 'long')}`;
  const meals = p.mealNames.length ? p.mealNames : [{ name: 'oatmeal', slot: 'breakfast' }, { name: 'chicken salad', slot: 'lunch' }, { name: 'salmon rice', slot: 'dinner' }];

  return (
    <div className="min-h-dvh bg-bg">
      <header className="mx-auto flex w-full max-w-xl items-center gap-4 px-5 pt-[max(env(safe-area-inset-top),16px)]">
        <button type="button" onClick={onBack} aria-label="Back" className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white shadow-card"><ArrowLeft className="h-5 w-5" /></button>
      </header>
      <main className="mx-auto w-full max-w-xl px-5 pb-40 pt-4 animate-fade-up">
        <p className="text-[15px] font-semibold text-brand-ink">Your personalized plan</p>
        <h1 className="mt-1 text-[30px] font-bold leading-tight tracking-tight">{heading}</h1>

        {proj && (
          <section className="card mt-6 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold">{proj.kind === 'weight' ? 'Projected progress' : 'Building your activity'}</h2>
              <span className="text-[13px] text-muted">{unit}</span>
            </div>
            <ProjectionChart points={proj.points.map((x) => ({ date: x.date, value: shown(x.value) }))} goal={shown(proj.goal)} />
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-5 rounded bg-brand" />{proj.kind === 'weight' ? 'Planned weight' : 'Active minutes a week'}</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-brand bg-white" />Goal</span>
            </div>
            <p className="mt-2 text-[12px] text-faint">A projection from your answers — real progress varies week to week.</p>
          </section>
        )}

        {p.nutrition && (
          <section className="card mt-4 p-5">
            <div className="flex items-center gap-2"><UtensilsCrossed className="h-5 w-5 text-brand" /><h2 className="text-[16px] font-semibold">Nutrition</h2></div>
            <p className="mt-3 text-[34px] font-bold leading-none tabular">{p.nutrition.kcal.toLocaleString()} <span className="text-[16px] font-semibold text-muted">kcal a day</span></p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[['Carbs', p.nutrition.carbs, 'bg-carbs'], ['Fats', p.nutrition.fat, 'bg-fat'], ['Protein', p.nutrition.protein, 'bg-protein']].map(([k, v, tone]) => (
                <div key={k as string} className="rounded-2xl bg-subtle p-3">
                  <span className={cx('block h-1.5 w-6 rounded-full', tone as string)} />
                  <p className="mt-2 text-[13px] text-muted">{k}</p><p className="text-[18px] font-bold tabular">{v} g</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[14px] text-muted">Build meals around a protein, a whole-grain or starchy carb, and colourful fruit or veg.</p>
          </section>
        )}

        <section className="card mt-4 p-5">
          <h2 className="text-[16px] font-semibold">Meal plan</h2>
          <div className="mt-3 flex items-center justify-between gap-4">
            <p className="text-[44px] font-bold leading-none tabular">{p.mealsPerDay}<span className="ml-2 text-[16px] font-semibold text-muted">meals a day</span></p>
            <div className="flex -space-x-3">{meals.slice(0, 4).map((m, i) => <span key={i} className="rounded-full ring-4 ring-white"><FoodAvatar name={m.name} category={m.slot} size={44} /></span>)}</div>
          </div>
          <p className="mt-3 text-[14px] text-muted">Your first week of meals is ready, matched to your diet{p.allergies.length ? ' and allergies' : ''}. Swap any meal you don’t fancy.</p>
        </section>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <section className="card p-5">
            <Droplet className="h-5 w-5 text-water" />
            <h2 className="mt-2 text-[15px] font-semibold">Daily hydration</h2>
            <p className="mt-1 text-[28px] font-bold leading-none tabular">{fmtWater(p.hydrationMl, p.units.water)}</p>
            <p className="mt-2 text-[13px] text-muted">From your age, size and training.</p>
          </section>
          <section className="card p-5">
            <Footprints className="h-5 w-5 text-move" />
            <h2 className="mt-2 text-[15px] font-semibold">Daily activity</h2>
            <p className="mt-1 text-[28px] font-bold leading-none tabular">{p.activity.steps.toLocaleString()}</p>
            <p className="mt-2 text-[13px] text-muted">steps · {p.isMinor ? '60 active min a day' : '150 active min a week'}{p.activity.sessions ? ` · ${p.activity.sessions} sessions planned` : ''}</p>
          </section>
        </div>

        <section className="card mt-4 p-5">
          <h2 className="text-[16px] font-semibold">Personalized for you</h2>
          <ul className="mt-3 space-y-2.5">
            {p.considered.map((c) => <li key={c} className="flex items-center gap-3 text-[15px]"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-white"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>{c}</li>)}
          </ul>
        </section>
      </main>
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 bg-gradient-to-t from-bg via-bg to-bg/0 pt-8">
        <div className="pointer-events-auto mx-auto w-full max-w-xl px-5 pb-[max(env(safe-area-inset-bottom),20px)]">
          <PillButton loading={going} onClick={(e) => { setGoing(true); growFrom(e.currentTarget, () => go('/dashboard?welcome=1', { replace: true })); }}>Commit to my goal</PillButton>
        </div>
      </footer>
    </div>
  );
}

/** Thin green projection line with a timeline and a highlighted goal marker. */
function ProjectionChart({ points, goal }: { points: { date: string; value: number }[]; goal: number }) {
  const W = 320, H = 150, PX = 8, PT = 16, PB = 26;
  const vals = points.map((p) => p.value);
  let lo = Math.min(...vals, goal), hi = Math.max(...vals, goal);
  if (hi - lo < 4) { hi += 2; lo -= 2; }
  const pad = (hi - lo) * 0.15;
  lo -= pad; hi += pad;
  const x = (i: number) => PX + (i / Math.max(1, points.length - 1)) * (W - PX * 2);
  const y = (v: number) => PT + (1 - (v - lo) / (hi - lo)) * (H - PT - PB);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const last = points.length - 1;
  const mid = Math.floor(last / 2);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 h-auto w-full" role="img" aria-label={`From ${points[0].value} to ${goal} by ${fmtDate(points[last].date, 'long')}`}>
      {[0.25, 0.5, 0.75].map((f) => <line key={f} x1={PX} x2={W - PX} y1={PT + f * (H - PT - PB)} y2={PT + f * (H - PT - PB)} stroke="rgb(var(--line))" strokeDasharray="3 4" />)}
      <defs><linearGradient id="proj" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="rgb(var(--brand))" stopOpacity="0.18" /><stop offset="1" stopColor="rgb(var(--brand))" stopOpacity="0" /></linearGradient></defs>
      <path d={`${path} L${x(last)},${H - PB} L${x(0)},${H - PB} Z`} fill="url(#proj)" />
      <path d={path} fill="none" stroke="rgb(var(--brand))" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(0)} cy={y(points[0].value)} r="4" fill="rgb(var(--brand))" />
      <circle cx={x(last)} cy={y(goal)} r="7" fill="#fff" stroke="rgb(var(--brand))" strokeWidth="3" />
      <g transform={`translate(${Math.min(W - 52, x(last) - 26)},${Math.max(2, y(goal) - 30)})`}>
        <rect width="52" height="20" rx="10" fill="rgb(var(--brand))" />
        <text x="26" y="14" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">{goal}</text>
      </g>
      <text x={x(0)} y={H - 6} fontSize="11" fill="rgb(var(--muted))">Today</text>
      {last > 1 && <text x={x(mid)} y={H - 6} fontSize="11" fill="rgb(var(--muted))" textAnchor="middle">{fmtDate(points[mid].date, 'short')}</text>}
      <text x={x(last)} y={H - 6} fontSize="11" fill="rgb(var(--muted))" textAnchor="end">{fmtDate(points[last].date, 'short')}</text>
    </svg>
  );
}
