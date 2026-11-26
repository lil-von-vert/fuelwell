import type { UserCtx } from '../context';
import { weeklyRate } from '../shared/weight';

// Energy & macro estimates follow widely used professional references:
//  • Resting energy: Mifflin–St Jeor equation
//  • Activity factors: standard physical-activity multipliers
//  • Protein: 0.8 g/kg (RDA) up to 1.4–2.0 g/kg for training adults (ISSN / ACSM position stands)
//  • Fat: 25–35% of energy (Dietary Guidelines AMDR 20–35%)
//  • Fiber: 14 g per 1,000 kcal (Dietary Guidelines for Americans)
//  • Hydration: National Academies adequate intakes (beverage portion ≈ 80% of total water)
//  • Teens (13–17): estimated energy requirement for healthy growth (Dietary Reference Intakes, 2005)
// Minors never receive deficits, weight-loss goals or fasting. They see what they eat next to an amount
// for healthy growth (see recommendedIntake), which is never below their estimated needs.

export type Targets = {
  showNumbers: boolean;
  energy: null | { bmr: number; tdee: number; target: number; adjustment: number; note: string };
  macros: null | { proteinG: number; carbsG: number; fatG: number; fiberG: number; proteinPerKg: number };
  hydrationMl: number;
  hydrationNote: string;
  weightManagement: { status: 'none' | 'active' | 'blocked'; reason?: string };
  goalWeight: null | { kg: number; weeks: number; reached: boolean };
  guidance: string[];
  needsWeightForEstimates: boolean;
};

const PAL: Record<string, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 };

export function weightScreening(ctx: UserCtx): { ok: boolean; reason?: string } {
  if (ctx.isMinor) return { ok: false, reason: 'Weight-loss targets are not provided for people under 18.' };
  const c = ctx.health.conditions;
  if (c.includes('eating_disorder'))
    return { ok: false, reason: 'Because you mentioned an eating disorder history, we focus on balanced, regular eating instead of weight targets. A registered dietitian or your care team can guide any weight goals safely.' };
  if (c.includes('pregnant'))
    return { ok: false, reason: 'Weight-loss targets are not appropriate during pregnancy or breastfeeding. Please follow your healthcare provider’s guidance.' };
  if (ctx.screening.underMedicalCare === false && (c.includes('diabetes') || c.includes('kidney') || c.includes('heart')))
    return { ok: false, reason: 'With the condition you listed, weight changes should be planned with your healthcare provider. We’ll keep your plan balanced and non-restrictive.' };
  if (ctx.weightKg && ctx.heightCm) {
    const bmi = ctx.weightKg / (ctx.heightCm / 100) ** 2;
    if (bmi < 18.5) return { ok: false, reason: 'Your entered height and weight suggest weight loss would not be appropriate. We’ll focus on nourishing, balanced meals.' };
  }
  if (ctx.screening.restrictiveHistory) return { ok: false, reason: 'You indicated a history of very restrictive dieting, so we won’t set a deficit. Focus on regular, balanced meals; a dietitian can help personalise further.' };
  return { ok: true };
}

export function hydrationBase(ctx: UserCtx): { ml: number; note: string } {
  if (ctx.hydrationGoalOverride) return { ml: ctx.hydrationGoalOverride, note: 'Custom goal you set in Settings.' };
  const g = ctx.gender;
  const pick = (m: number, f: number) => (g === 'male' ? m : g === 'female' ? f : Math.round((m + f) / 2));
  let ml: number;
  let note: string;
  if (ctx.age < 14) {
    ml = pick(1800, 1600);
    note = 'Based on National Academies guidance for ages 9–13 (drinks portion of total daily water).';
  } else if (ctx.age < 18) {
    ml = pick(2600, 1800);
    note = 'Based on National Academies guidance for ages 14–18 (drinks portion of total daily water).';
  } else if (ctx.weightKg) {
    ml = Math.min(3700, Math.max(1800, Math.round((ctx.weightKg * 33) / 50) * 50));
    note = 'About 33 ml per kg of body weight, within adult guidance ranges.';
  } else {
    ml = pick(3000, 2200);
    note = 'Based on National Academies adult guidance (drinks portion of total daily water).';
  }
  // Average training load adds fluid needs.
  const weeklyMin = (ctx.exerciseDays ?? 0) * (ctx.workoutMinutes ?? 0);
  const extra = Math.round(((weeklyMin / 7 / 60) * 500) / 50) * 50;
  if (extra > 0) {
    ml += extra;
    note += ` Includes ~${extra} ml/day for your average training.`;
  }
  if (ctx.health.conditions.includes('kidney') || ctx.health.conditions.includes('heart'))
    note += ' Because you listed a kidney or heart condition, follow any fluid guidance from your clinician — you can set a custom goal in Settings.';
  return { ml, note };
}

export function computeTargets(ctx: UserCtx): Targets {
  const hyd = hydrationBase(ctx);
  const guidance: string[] = [];
  const training = (ctx.exerciseDays ?? 0) >= 3;

  if (ctx.isMinor) {
    guidance.push(
      'Build each meal with a protein food, a whole-grain or starchy carbohydrate, and colourful fruit or vegetables.',
      'Eat regular meals and snacks — growing bodies and training both need consistent fuel.',
      training ? 'On training days, add a carbohydrate-rich snack 1–3 hours before practice and a snack or meal with protein afterwards.' : 'Include a snack between meals when you are hungry.',
      'Include calcium (dairy or fortified alternatives) and iron-rich foods daily for bone and blood health.',
      'Listen to hunger and fullness cues rather than counting calories.',
      'For sport-specific nutrition needs, a registered dietitian (with a parent or guardian) can tailor advice.',
    );
    return { showNumbers: false, energy: null, macros: null, hydrationMl: hyd.ml, hydrationNote: hyd.note, weightManagement: { status: 'none' }, goalWeight: null, guidance, needsWeightForEstimates: false };
  }

  const wm: Targets['weightManagement'] = { status: 'none' };
  if (ctx.weightGoal === 'lose' || ctx.weightGoal === 'gain') {
    const s = weightScreening(ctx);
    if (ctx.weightGoal === 'lose' && !s.ok) {
      wm.status = 'blocked';
      wm.reason = s.reason;
    } else wm.status = 'active';
  }

  if (!ctx.weightKg || !ctx.heightCm) {
    guidance.push('Add your height and weight in your profile if you would like personalised energy and macronutrient estimates. They are optional — your meal plan works without them.');
    return { showNumbers: true, energy: null, macros: null, hydrationMl: hyd.ml, hydrationNote: hyd.note, weightManagement: wm, goalWeight: null, guidance, needsWeightForEstimates: true };
  }

  // Goal weight (adults, active weight goal): once reached, switch to maintaining it.
  let goalWeight: Targets['goalWeight'] = null;
  if (wm.status === 'active' && ctx.goalWeightKg) {
    const lose = ctx.weightGoal === 'lose';
    const diff = lose ? ctx.weightKg - ctx.goalWeightKg : ctx.goalWeightKg - ctx.weightKg;
    const reached = diff <= 0;
    goalWeight = { kg: ctx.goalWeightKg, reached, weeks: reached ? 0 : Math.ceil(diff / weeklyRate(ctx.weightGoal, ctx.goalPace)) };
  }

  const w = ctx.weightKg;
  const male = 10 * w + 6.25 * ctx.heightCm - 5 * ctx.age + 5;
  const female = 10 * w + 6.25 * ctx.heightCm - 5 * ctx.age - 161;
  const bmr = ctx.gender === 'male' ? male : ctx.gender === 'female' ? female : (male + female) / 2;
  let pal = PAL[ctx.activityLevel] ?? 1.55;
  if (ctx.dailyDemand === 'high') pal += 0.1;
  const tdee = bmr * pal;

  let adjustment = 0;
  let note = 'Estimated to maintain your current weight with your activity level.';
  if (goalWeight?.reached) {
    note = 'You’ve reached your goal weight — this amount helps you maintain it.';
  } else if (wm.status === 'active' && ctx.weightGoal === 'lose') {
    // ~7,700 kcal per kg, capped as a share of energy needs so the deficit stays moderate.
    const cap = { slow: 0.1, optimal: 0.15, fast: 0.2 }[ctx.goalPace];
    adjustment = -Math.min(Math.round((weeklyRate('lose', ctx.goalPace) * 7700) / 7), Math.round(tdee * cap));
    const floor = Math.max(bmr * 1.1, ctx.gender === 'male' ? 1500 : 1200);
    if (tdee + adjustment < floor) adjustment = Math.round(floor - tdee);
    note = `A gradual adjustment for your ${ctx.goalPace} pace (up to about ${weeklyRate('lose', ctx.goalPace)} kg a week). It never drops below your estimated resting needs — no crash dieting.`;
  } else if (wm.status === 'active' && ctx.weightGoal === 'gain') {
    const cap = { slow: 0.06, optimal: 0.1, fast: 0.15 }[ctx.goalPace];
    adjustment = Math.min(Math.round((weeklyRate('gain', ctx.goalPace) * 7700) / 7), Math.round(tdee * cap));
    note = 'A modest surplus to support gradual weight or muscle gain alongside your training.';
  }
  if (goalWeight && !goalWeight.reached) note += ` At this pace you could reach your goal weight in about ${goalWeight.weeks} week${goalWeight.weeks === 1 ? '' : 's'}.`;
  const target = Math.round((tdee + adjustment) / 10) * 10;

  let ppk = 0.9;
  if (training) ppk = 1.4;
  if (ctx.goals.includes('muscle') || ctx.goals.includes('strength') || ctx.liftsWeights) ppk = 1.6;
  if (wm.status === 'active' && ctx.weightGoal === 'lose') ppk = Math.max(ppk, 1.6);
  if (ctx.activityLevel === 'very_active' || ctx.competitive) ppk = Math.max(ppk, 1.7);
  if (ctx.health.conditions.includes('kidney')) {
    ppk = 0.8;
    guidance.push('Because you listed a kidney condition, protein is kept at the general guideline. Please confirm protein needs with your nephrologist or dietitian.');
  }
  // The diet style chosen at sign-up shapes the split between carbohydrate and fat.
  const style = ctx.dietStyle;
  if (style === 'high_protein' && !ctx.health.conditions.includes('kidney')) ppk = Math.max(ppk, 1.8);
  let proteinG = Math.round(w * ppk);
  let fatG: number;
  let carbsG: number;
  if (style === 'keto') {
    carbsG = Math.min(50, Math.round((target * 0.08) / 4));
    proteinG = Math.min(proteinG, Math.round((target * 0.25) / 4));
    fatG = Math.max(0, Math.round((target - carbsG * 4 - proteinG * 4) / 9));
  } else if (style === 'low_carb') {
    carbsG = Math.round((target * 0.25) / 4);
    fatG = Math.max(0, Math.round((target - carbsG * 4 - proteinG * 4) / 9));
  } else {
    fatG = Math.round((target * (style === 'paleo' ? 0.35 : 0.28)) / 9);
    carbsG = Math.max(0, Math.round((target - proteinG * 4 - fatG * 9) / 4));
  }
  if (style === 'keto') guidance.push('Ketogenic eating keeps carbohydrate very low. If you have diabetes or take medication, check with your doctor first.');
  const fiberG = Math.round((target / 1000) * 14);

  if (ctx.goals.includes('endurance') || ctx.runs) guidance.push('Carbohydrates are your main fuel for endurance work — prioritise them around longer sessions.');
  if (training) guidance.push('Spread protein across 3–4 meals (roughly 20–40 g each) to support recovery.');
  if (ctx.health.conditions.includes('diabetes')) guidance.push('With diabetes, pair carbohydrates with protein and fiber, and follow your care team’s carbohydrate guidance.');
  if (ctx.health.professionalDiet) guidance.push('You follow a diet advised by a healthcare professional — their guidance always takes priority over these estimates.');
  guidance.push('These are estimates, not prescriptions. Adjust based on energy, hunger, performance and how you feel.');

  return {
    showNumbers: true,
    energy: { bmr: Math.round(bmr), tdee: Math.round(tdee), target, adjustment, note },
    macros: { proteinG, carbsG, fatG, fiberG, proteinPerKg: ppk },
    hydrationMl: hyd.ml,
    hydrationNote: hyd.note,
    weightManagement: wm,
    goalWeight,
    guidance,
    needsWeightForEstimates: false,
  };
}

/** The daily amounts shown on Home next to what was eaten. */
export type Recommended = { kcal: number; protein: number; carbs: number; fat: number; fiber: number; growth: boolean };

export function recommendedIntake(ctx: UserCtx): Recommended | null {
  if (ctx.isMinor) return teenIntake(ctx);
  const t = computeTargets(ctx);
  return t.energy && t.macros ? { kcal: t.energy.target, protein: t.macros.proteinG, carbs: t.macros.carbsG, fat: t.macros.fatG, fiber: t.macros.fiberG, growth: false } : null;
}

// DRI physical-activity coefficients for ages 9–18: sedentary, low active, active, very active.
const TEEN_PA = { male: [1.0, 1.13, 1.26, 1.42], female: [1.0, 1.16, 1.31, 1.56] };
// The app's activity answers mapped onto those levels (the Dietary Guidelines' "moderately active" ≈ "low active").
const TEEN_LEVEL: Record<string, number> = { sedentary: 0, light: 0.5, moderate: 1, active: 2, very_active: 3 };
// Dietary Guidelines for Americans estimated calorie needs (sedentary, moderately active, active) by age.
const DGA: Record<'male' | 'female', Record<number, [number, number, number]>> = {
  male: { 13: [2000, 2200, 2600], 14: [2000, 2400, 2800], 15: [2200, 2600, 3000], 16: [2400, 2800, 3200], 17: [2400, 2800, 3200] },
  female: { 13: [1600, 2000, 2200], 14: [1800, 2000, 2400], 15: [1800, 2000, 2400], 16: [1800, 2000, 2400], 17: [1800, 2000, 2400] },
};

/** Energy for healthy growth (maintenance plus growth — never a deficit) with balanced macros. */
function teenIntake(ctx: UserCtx): Recommended {
  const age = Math.min(17, Math.max(13, ctx.age));
  const level = TEEN_LEVEL[ctx.activityLevel] ?? 1.5;
  const sexes: ('male' | 'female')[] = ctx.gender === 'male' ? ['male'] : ctx.gender === 'female' ? ['female'] : ['male', 'female'];
  const avg = (f: (s: 'male' | 'female') => number) => sexes.reduce((s, x) => s + f(x), 0) / sexes.length;

  let kcal: number;
  if (ctx.weightKg && ctx.heightCm) {
    const h = ctx.heightCm / 100;
    // The equations are for healthy-weight teens, so body weight is capped at a BMI of 23 (keeps the amount realistic).
    const w = Math.min(ctx.weightKg, 23 * h * h);
    const pa = (s: 'male' | 'female') => {
      const c = TEEN_PA[s];
      const lo = Math.floor(level);
      const hi = Math.ceil(level);
      return c[lo] + (c[hi] - c[lo]) * (level - lo);
    };
    kcal = avg((s) => (s === 'male' ? 88.5 - 61.9 * age + pa(s) * (26.7 * w + 903 * h) + 25 : 135.3 - 30.8 * age + pa(s) * (10 * w + 934 * h) + 25));
  } else {
    const col = level <= 0 ? 0 : level <= 1 ? 1 : 2;
    kcal = avg((s) => DGA[s][age][col]);
  }
  kcal = Math.round(Math.min(4000, Math.max(1600, kcal)) / 10) * 10;

  const training = (ctx.exerciseDays ?? 0) >= 3;
  let protein = ctx.weightKg ? Math.round(ctx.weightKg * (training ? 1.3 : 1.0)) : Math.round((kcal * 0.15) / 4);
  protein = Math.min(protein, Math.round((kcal * 0.25) / 4));
  const fat = Math.round((kcal * 0.3) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const fiber = Math.round((kcal / 1000) * 14);
  return { kcal, protein, carbs, fat, fiber, growth: true };
}

/** Hydration goal for a specific day, adding fluid for planned training. */
export function hydrationGoalForDay(ctx: UserCtx, plannedTrainingMin: number) {
  const base = hydrationBase(ctx);
  if (ctx.hydrationGoalOverride) return base.ml;
  // hydrationBase already includes the weekly average; add the difference on training days.
  const avg = Math.round((((ctx.exerciseDays ?? 0) * (ctx.workoutMinutes ?? 0)) / 7 / 60) * 500 / 50) * 50;
  const today = Math.round(((plannedTrainingMin / 60) * 500) / 50) * 50;
  return Math.max(1200, base.ml - avg + today);
}
