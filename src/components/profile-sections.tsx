'use client';
import { Plus, Trash2, ShieldCheck } from 'lucide-react';
import { Chips, Field, Input, NumberInput, Notice, OptionCards, Segmented, Select, Switch, Textarea, cx } from './ui';
import {
  ACTIVITY_LEVELS, ALLERGENS, ATHLETE_LEVELS, BUDGETS, CONDITIONS, DAILY_DEMAND, EQUIPMENT, FOOD_KEYS, FREQ, GENDERS, GOALS, INTOLERANCES,
  MARTIAL_ARTS, MEATS, RESTRICTIONS, SPORTS, TEAM_SPORTS, WEIGHT_GOALS,
} from '@/lib/shared/options';
import { cmToIn, inToCm, kgToLb, lbToKg } from '@/lib/shared/units';
import { DAY_SHORT, ageOn } from '@/lib/shared/dates';
import { checkGoalWeight } from '@/lib/shared/weight';

export type Commitment = { label: string; days: number[]; start: string; end: string; kind?: string };
export type DietStyle = 'balanced' | 'vegetarian' | 'vegan' | 'paleo' | 'keto' | 'high_protein' | 'low_carb';
export type ProfileData = {
  onboardingComplete: boolean;
  account: { username: string; email: string };
  basic: { firstName: string; lastName: string; dateOfBirth: string; gender: string | null; heightCm: number | null; weightKg: number | null; measurementSystem: 'metric' | 'imperial'; weightUnit: 'kg' | 'lb'; waterUnit: 'ml' | 'l' | 'oz' | 'cup'; country: string; timezone: string };
  health: { allergies: string[]; allergyOther: string; intolerances: string[]; restrictions: string[]; conditions: string[]; medications: string; injuries: string; professionalDiet: boolean; professionalDietNote: string; otherConsiderations: string };
  athletic: { activityLevel: string; exerciseDays: number; workoutMinutes: number; exerciseTypes: string[]; sports: string[]; competitive: boolean; martialArts: boolean; liftsWeights: boolean; doesCardio: boolean; runs: boolean; teamSports: boolean; walksRegularly: boolean; fitnessExperience: string; athleteLevel: string; dailyDemand: string; sleepHours: number | null; exerciseTimeAvail: number; equipment: string[] };
  goals: { goals: string[]; weightGoal: string; screening: Record<string, boolean>; householdSize: number; hydrationGoalMl?: number | null; goalWeightKg?: number | null; goalPace?: 'slow' | 'optimal' | 'fast' };
  food: { meats: string[]; vegetarian: boolean; vegan: boolean; eggs: boolean; dairy: boolean; yogurt: boolean; milk: boolean; cheese: boolean; plantProtein: boolean; foodRatings: Record<string, string>; extraLikes: string; extraDislikes: string; dietStyle?: DietStyle };
  meals: { mealsPerDay: number; mealStyle: string; eatsBreakfast: boolean; bringsLunch: boolean; cooksAtHome: string; restaurantFreq: string; takeoutFreq: string; prefersQuick: boolean; prepTimeMin: number; budget: string; hasFridge: boolean; hasMicrowave: boolean };
  schedule: { occupation: string; wakeTime: string; sleepTime: string; startTime: string | null; endTime: string | null; workDays: number[]; breakfastTime: string; lunchTime: string; dinnerTime: string; exerciseTime: string | null; exerciseDays: number[]; commitments: Commitment[]; freeTime: string };
};

type P<K extends keyof ProfileData> = { value: ProfileData[K]; onChange: (v: ProfileData[K]) => void };
const DAYS = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: String(d), label: DAY_SHORT[d] }));
const YesNo = ({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) => (
  <Segmented size="sm" options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} value={value ? 'yes' : 'no'} onChange={(v) => onChange(v === 'yes')} />
);
const Row = ({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) => (
  <div className="flex items-center justify-between gap-4 border-b border-line py-3 last:border-0">
    <div className="min-w-0"><div className="text-sm font-medium">{label}</div>{hint && <div className="text-xs text-muted">{hint}</div>}</div>
    <div className="shrink-0">{children}</div>
  </div>
);

export const TIMEZONES: string[] = (() => {
  try {
    return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone');
  } catch {
    return ['UTC', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'Europe/London', 'Europe/Paris', 'Asia/Kolkata', 'Asia/Tokyo', 'Australia/Sydney'];
  }
})();

// ───────────────────────── A. Basic ─────────────────────────
export function BasicSection({ value: v, onChange }: P<'basic'>) {
  const set = (p: Partial<ProfileData['basic']>) => onChange({ ...v, ...p });
  const totalIn = v.heightCm ? Math.round(cmToIn(v.heightCm)) : null;
  const age = v.dateOfBirth ? ageOn(v.dateOfBirth, new Date().toISOString().slice(0, 10)) : null;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <Field label="First name"><Input value={v.firstName} onChange={(e) => set({ firstName: e.target.value })} /></Field>
        <Field label="Last name"><Input value={v.lastName} onChange={(e) => set({ lastName: e.target.value })} /></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date of birth" hint={age !== null ? `Age ${age}` : undefined}><Input type="date" value={v.dateOfBirth} max={new Date().toISOString().slice(0, 10)} onChange={(e) => set({ dateOfBirth: e.target.value })} /></Field>
        <Field label="Gender" optional hint="Used only to choose the right estimation formula.">
          <Select value={v.gender ?? ''} onChange={(e) => set({ gender: e.target.value || null })} options={GENDERS} placeholder="Select…" />
        </Field>
      </div>
      <Field label="Measurement system">
        <Segmented options={[{ value: 'metric', label: 'Centimeters' }, { value: 'imperial', label: 'Feet & inches' }]} value={v.measurementSystem} onChange={(m) => set({ measurementSystem: m })} />
      </Field>
      <Field label="Height" optional>
        {v.measurementSystem === 'metric' ? (
          <div className="relative max-w-[200px]"><NumberInput value={v.heightCm ? Math.round(v.heightCm) : null} onChange={(n) => set({ heightCm: n })} placeholder="170" /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">cm</span></div>
        ) : (
          <div className="flex max-w-[260px] gap-2">
            <div className="relative flex-1"><NumberInput aria-label="Height, feet" value={totalIn !== null ? Math.floor(totalIn / 12) : null} onChange={(ft) => set({ heightCm: ft === null ? null : inToCm(ft * 12 + (totalIn ?? 0) % 12) })} placeholder="5" /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">ft</span></div>
            <div className="relative flex-1"><NumberInput id="height-inches" aria-label="Height, inches" value={totalIn !== null ? totalIn % 12 : null} onChange={(i) => set({ heightCm: inToCm(Math.floor((totalIn ?? 0) / 12) * 12 + Math.min(11, i ?? 0)) })} placeholder="8" /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">in</span></div>
          </div>
        )}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Current weight" optional hint="Optional. Only used for hydration and (adults) energy estimates. Never shared.">
          <div className="flex gap-2">
            <div className="flex-1"><NumberInput value={v.weightKg ? Math.round((v.weightUnit === 'lb' ? kgToLb(v.weightKg) : v.weightKg) * 10) / 10 : null} onChange={(n) => set({ weightKg: n === null ? null : v.weightUnit === 'lb' ? lbToKg(n) : n })} placeholder={v.weightUnit === 'lb' ? '150' : '68'} /></div>
            <Segmented options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lbs' }]} value={v.weightUnit} onChange={(u) => set({ weightUnit: u })} />
          </div>
        </Field>
        <Field label="Water units">
          <Segmented options={[{ value: 'ml', label: 'ml' }, { value: 'l', label: 'L' }, { value: 'oz', label: 'oz' }, { value: 'cup', label: 'cups' }]} value={v.waterUnit} onChange={(u) => set({ waterUnit: u })} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Country"><Input value={v.country ?? ''} onChange={(e) => set({ country: e.target.value })} placeholder="e.g. United States" /></Field>
        <Field label="Time zone" hint="Reminders and “today” follow this time zone.">
          <Select value={v.timezone} onChange={(e) => set({ timezone: e.target.value })} options={TIMEZONES.map((t) => ({ value: t, label: t.replace(/_/g, ' ') }))} />
        </Field>
      </div>
    </div>
  );
}

// ───────────────────────── B. Health ─────────────────────────
export function HealthSection({ value: v, onChange }: P<'health'>) {
  const set = (p: Partial<ProfileData['health']>) => onChange({ ...v, ...p });
  return (
    <div className="space-y-6">
      <Notice tone="brand" icon={<ShieldCheck className="h-4 w-4 text-brand" />}>
        This information is private and used only to keep your plan safe — for example, to keep allergens out of your meals and grocery lists and to avoid unsuitable exercises. Share only what you’re comfortable with. FuelWell never diagnoses conditions.
      </Notice>
      <Field label="Food allergies" hint="Recipes and grocery items containing these are always excluded.">
        <Chips options={ALLERGENS} value={v.allergies} onChange={(a) => set({ allergies: a })} />
        <Input className="mt-2" placeholder="Other allergies (comma separated), e.g. kiwi, mustard" value={v.allergyOther} onChange={(e) => set({ allergyOther: e.target.value })} />
      </Field>
      <Field label="Food intolerances"><Chips options={INTOLERANCES} value={v.intolerances} onChange={(a) => set({ intolerances: a })} /></Field>
      <Field label="Dietary restrictions"><Chips options={RESTRICTIONS} value={v.restrictions} onChange={(a) => set({ restrictions: a })} /></Field>
      <Field label="Health conditions that may affect nutrition or exercise" optional hint="Used to add cautions (e.g. fluid guidance, protein guidance, fasting safety).">
        <Chips options={CONDITIONS} value={v.conditions} onChange={(a) => set({ conditions: a })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Current medications" optional hint="Only used to remind you to check supplement interactions with a pharmacist.">
          <Textarea rows={2} value={v.medications} onChange={(e) => set({ medications: e.target.value })} placeholder="Optional" />
        </Field>
        <Field label="Injuries or physical limitations" optional hint="e.g. “left knee — avoid jumping”. Exercises are adjusted.">
          <Textarea rows={2} value={v.injuries} onChange={(e) => set({ injuries: e.target.value })} placeholder="Optional" />
        </Field>
      </div>
      <div className="rounded-xl border border-line p-4">
        <Switch checked={v.professionalDiet} onChange={(b) => set({ professionalDiet: b })} label="A healthcare professional advised me to follow a specific diet" description="Their guidance always takes priority over FuelWell’s suggestions." />
        {v.professionalDiet && <Input className="mt-3" placeholder="Briefly describe (e.g. low-sodium, low-FODMAP)" value={v.professionalDietNote} onChange={(e) => set({ professionalDietNote: e.target.value })} />}
      </div>
      <Field label="Anything else we should consider?" optional><Textarea rows={2} value={v.otherConsiderations} onChange={(e) => set({ otherConsiderations: e.target.value })} /></Field>
    </div>
  );
}

// ───────────────────────── C. Athletic ─────────────────────────
export function AthleticSection({ value: v, onChange }: P<'athletic'>) {
  const set = (p: Partial<ProfileData['athletic']>) => onChange({ ...v, ...p });
  const setSports = (s: string[]) => set({ sports: s, martialArts: v.martialArts || s.some((x) => MARTIAL_ARTS.includes(x)), teamSports: v.teamSports || s.some((x) => TEAM_SPORTS.includes(x)), runs: v.runs || s.includes('Running'), liftsWeights: v.liftsWeights || s.includes('Weightlifting'), walksRegularly: v.walksRegularly || s.includes('Walking') });
  return (
    <div className="space-y-6">
      <Field label="1. How physically active are you?"><OptionCards options={ACTIVITY_LEVELS} value={v.activityLevel} onChange={(a) => set({ activityLevel: a })} cols={2} /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="2. Exercise days per week">
          <Select value={String(v.exerciseDays)} onChange={(e) => set({ exerciseDays: Number(e.target.value) })} options={[0, 1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: `${n} day${n === 1 ? '' : 's'}` }))} />
        </Field>
        <Field label="3. Average workout length">
          <Select value={String(v.workoutMinutes)} onChange={(e) => set({ workoutMinutes: Number(e.target.value) })} options={[15, 20, 30, 45, 60, 75, 90, 120].map((n) => ({ value: String(n), label: `${n} min` }))} />
        </Field>
        <Field label="16. Time available per session">
          <Select value={String(v.exerciseTimeAvail)} onChange={(e) => set({ exerciseTimeAvail: Number(e.target.value) })} options={[15, 20, 30, 45, 60, 75, 90, 120].map((n) => ({ value: String(n), label: `${n} min` }))} />
        </Field>
      </div>
      <Field label="4. Sports & activities you do" hint="Select all that apply."><Chips options={SPORTS} value={v.sports} onChange={setSports} /></Field>
      <div className="rounded-xl border border-line px-4">
        <Row label="5. Competitive sports?"><YesNo value={v.competitive} onChange={(b) => set({ competitive: b })} /></Row>
        <Row label="6. Martial arts?"><YesNo value={v.martialArts} onChange={(b) => set({ martialArts: b })} /></Row>
        <Row label="7. Lift weights?"><YesNo value={v.liftsWeights} onChange={(b) => set({ liftsWeights: b })} /></Row>
        <Row label="8. Cardio?"><YesNo value={v.doesCardio} onChange={(b) => set({ doesCardio: b })} /></Row>
        <Row label="9. Run?"><YesNo value={v.runs} onChange={(b) => set({ runs: b })} /></Row>
        <Row label="10. Team sports?"><YesNo value={v.teamSports} onChange={(b) => set({ teamSports: b })} /></Row>
        <Row label="11. Walk regularly?"><YesNo value={v.walksRegularly} onChange={(b) => set({ walksRegularly: b })} /></Row>
      </div>
      <Field label="12. Describe your fitness experience" optional><Textarea rows={2} value={v.fitnessExperience} onChange={(e) => set({ fitnessExperience: e.target.value })} placeholder="e.g. Played soccer in high school, started lifting 6 months ago" /></Field>
      <Field label="13. Your level"><OptionCards options={ATHLETE_LEVELS} value={v.athleteLevel} onChange={(a) => set({ athleteLevel: a })} cols={3} /></Field>
      <Field label="14. How physically demanding is your everyday routine?"><OptionCards options={DAILY_DEMAND} value={v.dailyDemand} onChange={(a) => set({ dailyDemand: a })} cols={3} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="15. Hours of sleep per night">
          <Select value={String(v.sleepHours ?? 8)} onChange={(e) => set({ sleepHours: Number(e.target.value) })} options={[4, 5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 10, 11].map((n) => ({ value: String(n), label: `${n} hours` }))} />
        </Field>
      </div>
      <Field label="Equipment you can access"><Chips options={EQUIPMENT} value={v.equipment} onChange={(e) => set({ equipment: e })} /></Field>
    </div>
  );
}

// ───────────────────────── D. Goals ─────────────────────────
export function GoalsSection({ value: v, onChange, isMinor, basic, conditions = [] }: P<'goals'> & { isMinor: boolean; basic?: ProfileData['basic']; conditions?: string[] }) {
  const set = (p: Partial<ProfileData['goals']>) => onChange({ ...v, ...p });
  const scr = v.screening ?? {};
  const imp = basic?.weightUnit === 'lb';
  const unit = imp ? 'lb' : 'kg';
  const show = (kg: number) => Math.round((imp ? kgToLb(kg) : kg) * 10) / 10;
  const canGoal = !isMinor && !!basic?.weightKg && (v.weightGoal === 'lose' || v.weightGoal === 'gain')
    && !conditions.some((c) => c === 'eating_disorder' || c === 'pregnant') && !(v.weightGoal === 'lose' && scr.restrictiveHistory);
  const gc = checkGoalWeight({ direction: v.weightGoal, currentKg: basic?.weightKg, heightCm: basic?.heightCm, goalKg: v.goalWeightKg });
  return (
    <div className="space-y-6">
      <Field label="What would you like to accomplish?" hint="Choose as many as you like."><Chips options={GOALS} value={v.goals} onChange={(g) => set({ goals: g })} /></Field>
      {isMinor ? (
        <Notice tone="brand">Your plan focuses on healthy growth, energy, sport performance and positive habits. FuelWell doesn’t set weight-loss targets or calorie limits for people under 18 — if you have questions about your weight, a doctor or registered dietitian (with a parent or guardian) is the best person to talk to.</Notice>
      ) : (
        <Field label="Weight management (optional)">
          <OptionCards options={WEIGHT_GOALS} value={v.weightGoal} onChange={(w) => set({ weightGoal: w, goalWeightKg: w === v.weightGoal ? v.goalWeightKg : null })} cols={2} />
        </Field>
      )}
      {canGoal && (
        <Field label={`Goal weight (${unit})`} hint={gc.healthy ? `A healthy range for your height is ${show(gc.healthy[0])}–${show(gc.healthy[1])} ${unit}.` : undefined}
          error={v.goalWeightKg && !gc.ok ? gc.message : undefined}>
          <NumberInput className="max-w-[200px]" step="0.1" value={v.goalWeightKg ? show(v.goalWeightKg) : null} onChange={(n) => set({ goalWeightKg: n === null ? null : imp ? lbToKg(n) : n })} />
          {v.goalWeightKg && gc.ok && <p className="mt-1.5 text-sm text-muted">About {gc.weeks} weeks at a healthy, gradual pace.</p>}
        </Field>
      )}
      {!isMinor && v.weightGoal === 'lose' && (
        <div className="rounded-xl border border-line p-4">
          <p className="text-sm font-medium">A quick health check before we set any targets</p>
          <p className="mb-2 text-xs text-muted">These answers help us keep recommendations safe. If any apply, we’ll focus on balanced eating instead of a calorie deficit.</p>
          <Row label="Have you had very restrictive dieting or an eating disorder in the past?"><YesNo value={!!scr.restrictiveHistory} onChange={(b) => set({ screening: { ...scr, restrictiveHistory: b } })} /></Row>
          <Row label="If you have a medical condition, is a doctor involved in your weight goals?" hint="Answer yes if you have no relevant condition."><YesNo value={scr.underMedicalCare !== false} onChange={(b) => set({ screening: { ...scr, underMedicalCare: b } })} /></Row>
        </div>
      )}
      <Field label="How many people do you usually shop and cook for?" hint="Scales grocery quantities.">
        <Select value={String(v.householdSize)} onChange={(e) => set({ householdSize: Number(e.target.value) })} options={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: String(n), label: n === 1 ? 'Just me' : `${n} people` }))} className="max-w-[200px]" />
      </Field>
    </div>
  );
}

// ───────────────────────── E. Food preferences ─────────────────────────
const RATING_OPTS = [{ value: 'like', label: 'Like' }, { value: 'neutral', label: 'OK' }, { value: 'dislike', label: 'Dislike' }, { value: 'cannot', label: 'Can’t eat' }];
export function FoodSection({ value: v, onChange }: P<'food'>) {
  const set = (p: Partial<ProfileData['food']>) => onChange({ ...v, ...p });
  const plantOnly = v.vegan || v.vegetarian;
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-line px-4">
        <Row label="Are you vegetarian?"><YesNo value={v.vegetarian} onChange={(b) => set({ vegetarian: b, vegan: b ? v.vegan : false })} /></Row>
        <Row label="Are you vegan?"><YesNo value={v.vegan} onChange={(b) => set({ vegan: b, vegetarian: b || v.vegetarian })} /></Row>
        {!v.vegan && <>
          <Row label="Do you eat eggs?"><YesNo value={v.eggs} onChange={(b) => set({ eggs: b })} /></Row>
          <Row label="Do you consume dairy?"><YesNo value={v.dairy} onChange={(b) => set({ dairy: b })} /></Row>
          {v.dairy && <>
            <Row label="Do you eat yogurt?"><YesNo value={v.yogurt} onChange={(b) => set({ yogurt: b })} /></Row>
            <Row label="Do you drink milk?"><YesNo value={v.milk} onChange={(b) => set({ milk: b })} /></Row>
            <Row label="Do you eat cheese?"><YesNo value={v.cheese} onChange={(b) => set({ cheese: b })} /></Row>
          </>}
        </>}
        <Row label="Do you eat plant-based protein (tofu, tempeh, edamame)?"><YesNo value={v.plantProtein} onChange={(b) => set({ plantProtein: b })} /></Row>
      </div>
      {!plantOnly && (
        <Field label="Which meats and seafood do you eat?" hint="Meals with anything not selected won’t be suggested."><Chips options={MEATS} value={v.meats} onChange={(m) => set({ meats: m })} /></Field>
      )}
      <Field label="How do you feel about these foods?" hint="“Dislike” and “Can’t eat” are never suggested. “Like” gets prioritised.">
        <div className="mt-1 divide-y divide-line rounded-xl border border-line">
          {FOOD_KEYS.filter((k) => !(plantOnly && (k.value === 'chicken' || k.value === 'fish')) && !(v.vegan && (k.value === 'eggs' || k.value === 'greek_yogurt'))).map((k) => (
            <div key={k.value} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
              <span className="text-sm font-medium">{k.label}</span>
              <Segmented size="sm" options={RATING_OPTS} value={v.foodRatings[k.value] ?? 'neutral'} onChange={(r) => set({ foodRatings: { ...v.foodRatings, [k.value]: r } })} />
            </div>
          ))}
        </div>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Other foods you enjoy" optional hint="Comma separated"><Textarea rows={2} value={v.extraLikes} onChange={(e) => set({ extraLikes: e.target.value })} placeholder="e.g. mango, quinoa, salsa" /></Field>
        <Field label="Other foods you avoid" optional hint="Comma separated — never suggested"><Textarea rows={2} value={v.extraDislikes} onChange={(e) => set({ extraDislikes: e.target.value })} placeholder="e.g. mushrooms, olives" /></Field>
      </div>
    </div>
  );
}

// ───────────────────────── F. Meal habits ─────────────────────────
export function MealsSection({ value: v, onChange }: P<'meals'>) {
  const set = (p: Partial<ProfileData['meals']>) => onChange({ ...v, ...p });
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="How many meals do you normally eat?"><Select value={String(v.mealsPerDay)} onChange={(e) => set({ mealsPerDay: Number(e.target.value) })} options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: `${n}` }))} /></Field>
        <Field label="Meal style"><Segmented options={[{ value: 'three', label: '3 larger meals' }, { value: 'smaller', label: 'Several smaller' }]} value={v.mealStyle} onChange={(s) => set({ mealStyle: s })} /></Field>
      </div>
      <div className="rounded-xl border border-line px-4">
        <Row label="Do you normally eat breakfast?"><YesNo value={v.eatsBreakfast} onChange={(b) => set({ eatsBreakfast: b })} /></Row>
        <Row label="Do you bring lunch to school or work?"><YesNo value={v.bringsLunch} onChange={(b) => set({ bringsLunch: b })} /></Row>
        <Row label="Do you prefer quick meals?"><YesNo value={v.prefersQuick} onChange={(b) => set({ prefersQuick: b })} /></Row>
        <Row label="Access to a refrigerator?"><YesNo value={v.hasFridge} onChange={(b) => set({ hasFridge: b })} /></Row>
        <Row label="Access to a microwave?"><YesNo value={v.hasMicrowave} onChange={(b) => set({ hasMicrowave: b })} /></Row>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Do you cook at home?"><Select value={v.cooksAtHome} onChange={(e) => set({ cooksAtHome: e.target.value })} options={FREQ} /></Field>
        <Field label="Restaurant meals"><Select value={v.restaurantFreq} onChange={(e) => set({ restaurantFreq: e.target.value })} options={FREQ} /></Field>
        <Field label="Takeout / delivery"><Select value={v.takeoutFreq} onChange={(e) => set({ takeoutFreq: e.target.value })} options={FREQ} /></Field>
      </div>
      <Field label="Time you can usually spend preparing a meal">
        <Select value={String(v.prepTimeMin)} onChange={(e) => set({ prepTimeMin: Number(e.target.value) })} options={[10, 15, 20, 30, 45, 60, 90].map((n) => ({ value: String(n), label: `Up to ${n} minutes` }))} className="max-w-[240px]" />
      </Field>
      <Field label="Approximate grocery budget"><OptionCards options={BUDGETS} value={v.budget} onChange={(b) => set({ budget: b })} cols={3} /></Field>
    </div>
  );
}

// ───────────────────────── G. Schedule ─────────────────────────
const KINDS = [{ value: 'sport', label: 'Sport / practice' }, { value: 'training', label: 'Gym / training' }, { value: 'class', label: 'Class / lesson' }, { value: 'work', label: 'Work shift' }, { value: 'family', label: 'Family' }, { value: 'other', label: 'Other' }];
export function ScheduleSection({ value: v, onChange }: P<'schedule'>) {
  const set = (p: Partial<ProfileData['schedule']>) => onChange({ ...v, ...p });
  const T = ({ k, label }: { k: 'wakeTime' | 'sleepTime' | 'startTime' | 'endTime' | 'breakfastTime' | 'lunchTime' | 'dinnerTime' | 'exerciseTime'; label: string }) => (
    <Field label={label}><Input type="time" value={(v[k] as string) ?? ''} onChange={(e) => set({ [k]: e.target.value || null } as Partial<ProfileData['schedule']>)} /></Field>
  );
  const upd = (i: number, p: Partial<Commitment>) => set({ commitments: v.commitments.map((c, j) => (j === i ? { ...c, ...p } : c)) });
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3">{T({ k: 'wakeTime', label: 'What time do you wake up?' })}{T({ k: 'sleepTime', label: 'What time do you go to sleep?' })}</div>
      <Field label="Do you go to school or work?">
        <Segmented options={[{ value: 'school', label: 'School' }, { value: 'work', label: 'Work' }, { value: 'both', label: 'Both' }, { value: 'neither', label: 'Neither' }]} value={v.occupation} onChange={(o) => set({ occupation: o })} />
      </Field>
      {v.occupation !== 'neither' && (
        <>
          <div className="grid grid-cols-2 gap-3">{T({ k: 'startTime', label: 'School/work begins' })}{T({ k: 'endTime', label: 'School/work ends' })}</div>
          <Field label="Which days?"><Chips options={DAYS} value={v.workDays.map(String)} onChange={(d) => set({ workDays: d.map(Number) })} /></Field>
        </>
      )}
      <div className="grid grid-cols-3 gap-3">{T({ k: 'breakfastTime', label: 'Breakfast' })}{T({ k: 'lunchTime', label: 'Lunch' })}{T({ k: 'dinnerTime', label: 'Dinner' })}</div>
      <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
        {T({ k: 'exerciseTime', label: 'When do you usually exercise?' })}
        <Field label="On which days?" hint="Leave empty and we’ll spread sessions across the week."><Chips options={DAYS} value={v.exerciseDays.map(String)} onChange={(d) => set({ exerciseDays: d.map(Number) })} /></Field>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <div><p className="label mb-0">Regular activities & commitments</p><p className="text-xs text-muted">Practices, classes, shifts — anything that makes you unavailable.</p></div>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => set({ commitments: [...v.commitments, { label: '', days: [], start: '17:00', end: '18:30', kind: 'sport' }] })}><Plus className="h-4 w-4" /> Add</button>
        </div>
        <div className="space-y-3">
          {v.commitments.map((c, i) => (
            <div key={i} className="rounded-xl border border-line p-3">
              <div className="grid gap-2 sm:grid-cols-[1fr_170px_auto]">
                <Input placeholder="e.g. Soccer practice, BJJ class" value={c.label} onChange={(e) => upd(i, { label: e.target.value })} />
                <Select value={c.kind ?? 'other'} onChange={(e) => upd(i, { kind: e.target.value })} options={KINDS} />
                <button type="button" className="btn btn-ghost btn-icon" aria-label="Remove" onClick={() => set({ commitments: v.commitments.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Chips options={DAYS} value={c.days.map(String)} onChange={(d) => upd(i, { days: d.map(Number) })} />
                <div className="flex items-center gap-2">
                  <Input type="time" className="h-9 w-[120px]" value={c.start} onChange={(e) => upd(i, { start: e.target.value })} />
                  <span className="text-muted">–</span>
                  <Input type="time" className="h-9 w-[120px]" value={c.end} onChange={(e) => upd(i, { end: e.target.value })} />
                </div>
              </div>
            </div>
          ))}
          {!v.commitments.length && <p className={cx('rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-muted')}>No commitments added.</p>}
        </div>
      </div>
      <Field label="When do you have free time?" optional><Textarea rows={2} value={v.freeTime} onChange={(e) => set({ freeTime: e.target.value })} placeholder="e.g. Weekday evenings after 8pm, Sunday mornings" /></Field>
    </div>
  );
}

/** Per-section validation (returns an error message or null). */
export function validateSection(section: string, d: ProfileData): string | null {
  if (section === 'basic') {
    if (!d.basic.firstName.trim() || !d.basic.lastName.trim()) return 'Please enter your first and last name.';
    if (!d.basic.dateOfBirth) return 'Please enter your date of birth.';
    const age = ageOn(d.basic.dateOfBirth, new Date().toISOString().slice(0, 10));
    if (age < 13 || age > 120) return 'Please enter a valid date of birth (13 or older).';
    if (d.basic.heightCm != null && (d.basic.heightCm < 80 || d.basic.heightCm > 250)) return 'Height looks out of range — please check it.';
    if (d.basic.weightKg != null && (d.basic.weightKg < 25 || d.basic.weightKg > 350)) return 'Weight looks out of range — please check it.';
  }
  if (section === 'food' && !d.food.vegetarian && !d.food.vegan && d.food.meats.length === 0 && !d.food.eggs && !d.food.dairy && !d.food.plantProtein) return 'Please choose at least one protein source you eat.';
  if (section === 'schedule') {
    if (d.schedule.commitments.some((c) => !c.label.trim() || !c.days.length)) return 'Each commitment needs a name and at least one day.';
  }
  if (section === 'athletic' && !d.athletic.equipment.length) return 'Select your equipment (or “No equipment”).';
  if (section === 'goals' && d.goals.goalWeightKg && (d.goals.weightGoal === 'lose' || d.goals.weightGoal === 'gain')) {
    const c = checkGoalWeight({ direction: d.goals.weightGoal, currentKg: d.basic.weightKg, heightCm: d.basic.heightCm, goalKg: d.goals.goalWeightKg });
    if (!c.ok && d.basic.weightKg) return `Goal weight: ${c.message}`;
  }
  return null;
}
