import 'server-only';
import { z } from 'zod';
import { db, parseJson } from './db';
import { loadContext } from './context';
import { HttpError } from './auth';
import { ALLERGENS } from './shared/options';
import { refreshPlansAfterPreferenceChange, generateWeek } from './nutrition/planner';
import { generateNutritionPlan } from './nutrition/strategy';
import { syncReminders } from './reminders';
import { getWeekPlan } from './fitness';
import { syncWeekList } from './grocery';
import { addDays, ageOn, isRealDate, todayIn } from './shared/dates';
import { ensureCatalog, startChallenges } from './engagement';
import { checkGoalWeight } from './shared/weight';

const hm = z.string().regex(/^\d{2}:\d{2}$/);
const hmOpt = hm.nullable().optional().or(z.literal('').transform(() => null));
const str = (max = 200) => z.string().trim().max(max);

export const AGE_LOCKED_MESSAGE = 'Your birth date can’t be changed to an age of 18 or over in the app. If it’s wrong, please contact us through Support.';

export const sectionSchemas = {
  basic: z.object({
    firstName: str(50).min(1), lastName: str(50).optional().default(''), dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isRealDate, 'is not a valid date'),
    gender: z.enum(['female', 'male', 'nonbinary', 'prefer_not']).nullable().optional(),
    heightCm: z.number().min(80).max(250).nullable().optional(), weightKg: z.number().min(25).max(350).nullable().optional(),
    measurementSystem: z.enum(['metric', 'imperial']), weightUnit: z.enum(['kg', 'lb']), waterUnit: z.enum(['ml', 'l', 'oz', 'cup']),
    country: str(80).nullable().optional(), timezone: str(64).min(1),
  }),
  health: z.object({
    allergies: z.array(z.string().max(40)).max(20), allergyOther: str(300).optional().default(''), intolerances: z.array(z.string().max(40)).max(20),
    restrictions: z.array(z.string().max(40)).max(20), conditions: z.array(z.string().max(40)).max(20), medications: str(500).nullable().optional(),
    injuries: str(500).nullable().optional(), professionalDiet: z.boolean(), professionalDietNote: str(500).nullable().optional(), otherConsiderations: str(1000).nullable().optional(),
  }),
  athletic: z.object({
    activityLevel: z.enum(['sedentary', 'light', 'moderate', 'active', 'very_active']), exerciseDays: z.number().int().min(0).max(7), workoutMinutes: z.number().int().min(0).max(300),
    exerciseTypes: z.array(z.string().max(40)).max(30), sports: z.array(z.string().max(40)).max(30), competitive: z.boolean(), martialArts: z.boolean(), liftsWeights: z.boolean(),
    doesCardio: z.boolean(), runs: z.boolean(), teamSports: z.boolean(), walksRegularly: z.boolean(), fitnessExperience: str(500).nullable().optional(),
    athleteLevel: z.enum(['beginner', 'intermediate', 'advanced']), dailyDemand: z.enum(['low', 'moderate', 'high']), sleepHours: z.number().min(0).max(16).nullable().optional(),
    exerciseTimeAvail: z.number().int().min(0).max(300), equipment: z.array(z.string().max(30)).max(20),
  }),
  goals: z.object({
    goals: z.array(z.string().max(30)).max(20), weightGoal: z.enum(['none', 'maintain', 'lose', 'gain']),
    screening: z.record(z.boolean()).optional().default({}), householdSize: z.number().int().min(1).max(12),
    hydrationGoalMl: z.number().int().min(500).max(6000).nullable().optional(),
    goalWeightKg: z.number().min(25).max(350).nullable().optional(),
    goalPace: z.enum(['slow', 'optimal', 'fast']).optional(),
  }),
  food: z.object({
    meats: z.array(z.string().max(20)).max(20), vegetarian: z.boolean(), vegan: z.boolean(), eggs: z.boolean(), dairy: z.boolean(), yogurt: z.boolean(),
    milk: z.boolean(), cheese: z.boolean(), plantProtein: z.boolean(), foodRatings: z.record(z.enum(['like', 'neutral', 'dislike', 'cannot'])),
    extraLikes: str(500).nullable().optional(), extraDislikes: str(500).nullable().optional(),
    dietStyle: z.enum(['balanced', 'vegetarian', 'vegan', 'paleo', 'keto', 'high_protein', 'low_carb']).optional(),
  }),
  meals: z.object({
    mealsPerDay: z.number().int().min(1).max(8), mealStyle: z.enum(['three', 'smaller']), eatsBreakfast: z.boolean(), bringsLunch: z.boolean(),
    cooksAtHome: z.enum(['often', 'sometimes', 'rarely', 'never']), restaurantFreq: z.enum(['often', 'sometimes', 'rarely', 'never']), takeoutFreq: z.enum(['often', 'sometimes', 'rarely', 'never']),
    prefersQuick: z.boolean(), prepTimeMin: z.number().int().min(5).max(180), budget: z.enum(['tight', 'moderate', 'flexible']), hasFridge: z.boolean(), hasMicrowave: z.boolean(),
  }),
  schedule: z.object({
    occupation: z.enum(['school', 'work', 'both', 'neither']), wakeTime: hm, sleepTime: hm, startTime: hmOpt, endTime: hmOpt, workDays: z.array(z.number().int().min(0).max(6)),
    breakfastTime: hm, lunchTime: hm, dinnerTime: hm, exerciseTime: hmOpt, exerciseDays: z.array(z.number().int().min(0).max(6)),
    commitments: z.array(z.object({ label: str(60).min(1), days: z.array(z.number().int().min(0).max(6)), start: hm, end: hm, kind: z.enum(['sport', 'training', 'class', 'work', 'family', 'other']).optional() })).max(30),
    freeTime: str(500).nullable().optional(),
  }),
};
export type Section = keyof typeof sectionSchemas;

/** Reads the whole questionnaire in the same shape the client edits. */
export async function readProfile(userId: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId }, include: { profile: true, health: true, restrictions: true, foodPrefs: true, schedule: true } });
  const p = u.profile;
  const knownAllergens = ALLERGENS.map((a) => a.value);
  const allergyRows = u.restrictions.filter((r) => r.kind === 'allergy').map((r) => r.value);
  const fp = u.foodPrefs;
  const sc = u.schedule;
  return {
    onboardingComplete: u.onboardingComplete,
    account: { username: u.username, email: u.email },
    basic: {
      firstName: u.firstName, lastName: u.lastName, dateOfBirth: u.dateOfBirth.toISOString().slice(0, 10), gender: p?.gender ?? null, heightCm: p?.heightCm ?? null,
      weightKg: p?.weightKg ?? null, measurementSystem: p?.measurementSystem ?? 'metric', weightUnit: p?.weightUnit ?? 'kg', waterUnit: p?.waterUnit ?? 'ml', country: p?.country ?? '', timezone: p?.timezone ?? 'UTC',
    },
    health: {
      allergies: allergyRows.filter((a) => knownAllergens.includes(a)), allergyOther: allergyRows.filter((a) => !knownAllergens.includes(a)).join(', '),
      intolerances: u.restrictions.filter((r) => r.kind === 'intolerance').map((r) => r.value), restrictions: u.restrictions.filter((r) => r.kind === 'restriction').map((r) => r.value),
      conditions: parseJson<string[]>(u.health?.conditions, []), medications: u.health?.medications ?? '', injuries: u.health?.injuries ?? '',
      professionalDiet: u.health?.professionalDiet ?? false, professionalDietNote: u.health?.professionalDietNote ?? '', otherConsiderations: u.health?.otherConsiderations ?? '',
    },
    athletic: {
      activityLevel: p?.activityLevel ?? 'moderate', exerciseDays: p?.exerciseDays ?? 3, workoutMinutes: p?.workoutMinutes ?? 45, exerciseTypes: parseJson<string[]>(p?.exerciseTypes, []),
      sports: parseJson<string[]>(p?.sports, []), competitive: p?.competitive ?? false, martialArts: p?.martialArts ?? false, liftsWeights: p?.liftsWeights ?? false, doesCardio: p?.doesCardio ?? false,
      runs: p?.runs ?? false, teamSports: p?.teamSports ?? false, walksRegularly: p?.walksRegularly ?? false, fitnessExperience: p?.fitnessExperience ?? '', athleteLevel: p?.athleteLevel ?? 'beginner',
      dailyDemand: p?.dailyDemand ?? 'low', sleepHours: p?.sleepHours ?? 8, exerciseTimeAvail: p?.exerciseTimeAvail ?? 45, equipment: parseJson<string[]>(p?.equipment, []).length ? parseJson<string[]>(p?.equipment, []) : ['none'],
    },
    goals: { goals: parseJson<string[]>(p?.goals, []), weightGoal: p?.weightGoal ?? 'none', screening: parseJson<Record<string, boolean>>(p?.screening, {}), householdSize: p?.householdSize ?? 1, hydrationGoalMl: p?.hydrationGoalMl ?? null, goalWeightKg: p?.goalWeightKg ?? null, goalPace: (p?.goalPace ?? 'optimal') as 'slow' | 'optimal' | 'fast' },
    food: {
      meats: parseJson<string[]>(fp?.meats, ['chicken', 'turkey', 'beef', 'fish', 'salmon', 'tuna']), vegetarian: fp?.vegetarian ?? false, vegan: fp?.vegan ?? false, eggs: fp?.eggs ?? true,
      dairy: fp?.dairy ?? true, yogurt: fp?.yogurt ?? true, milk: fp?.milk ?? true, cheese: fp?.cheese ?? true, plantProtein: fp?.plantProtein ?? true,
      foodRatings: parseJson<Record<string, string>>(fp?.foodRatings, {}), extraLikes: fp?.extraLikes ?? '', extraDislikes: fp?.extraDislikes ?? '',
      dietStyle: (fp?.dietStyle ?? 'balanced') as 'balanced' | 'vegetarian' | 'vegan' | 'paleo' | 'keto' | 'high_protein' | 'low_carb',
    },
    meals: {
      mealsPerDay: fp?.mealsPerDay ?? 3, mealStyle: fp?.mealStyle ?? 'three', eatsBreakfast: fp?.eatsBreakfast ?? true, bringsLunch: fp?.bringsLunch ?? false, cooksAtHome: fp?.cooksAtHome ?? 'sometimes',
      restaurantFreq: fp?.restaurantFreq ?? 'sometimes', takeoutFreq: fp?.takeoutFreq ?? 'sometimes', prefersQuick: fp?.prefersQuick ?? false, prepTimeMin: fp?.prepTimeMin ?? 30, budget: fp?.budget ?? 'moderate',
      hasFridge: fp?.hasFridge ?? true, hasMicrowave: fp?.hasMicrowave ?? true,
    },
    schedule: {
      occupation: sc?.occupation ?? 'work', wakeTime: sc?.wakeTime ?? '07:00', sleepTime: sc?.sleepTime ?? '23:00', startTime: sc?.startTime ?? '09:00', endTime: sc?.endTime ?? '17:00',
      workDays: parseJson<number[]>(sc?.workDays, [1, 2, 3, 4, 5]), breakfastTime: sc?.breakfastTime ?? '07:30', lunchTime: sc?.lunchTime ?? '12:30', dinnerTime: sc?.dinnerTime ?? '18:30',
      exerciseTime: sc?.exerciseTime ?? '17:30', exerciseDays: parseJson<number[]>(sc?.exerciseDays, []), commitments: parseJson<unknown[]>(sc?.commitments, []), freeTime: sc?.freeTime ?? '',
    },
  };
}

export async function saveSection(userId: string, section: Section, raw: unknown) {
  const d = sectionSchemas[section].parse(raw) as Record<string, unknown>;
  switch (section) {
    case 'basic': {
      const b = d as z.infer<typeof sectionSchemas.basic>;
      const today = todayIn(b.timezone);
      const age = ageOn(b.dateOfBirth, today);
      if (age < 13 || age > 120 || b.dateOfBirth > today) throw new HttpError(400, 'Please enter a valid date of birth (users must be 13 or older).');
      // Under-18 protections must not be switched off by editing the birth date (Settings or the onboarding age wheel).
      // A minor can still correct it to another under-18 date; adults can change it freely. Turning 18 naturally works
      // because the stored date then gives 18+.
      const current = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { dateOfBirth: true } });
      if (ageOn(current.dateOfBirth, today) < 18 && age >= 18) throw new HttpError(403, AGE_LOCKED_MESSAGE, 'age_locked');
      await db.user.update({ where: { id: userId }, data: { firstName: b.firstName, lastName: b.lastName, dateOfBirth: new Date(b.dateOfBirth + 'T00:00:00Z') } });
      const data = { gender: b.gender ?? null, heightCm: b.heightCm ?? null, weightKg: b.weightKg ?? null, measurementSystem: b.measurementSystem, weightUnit: b.weightUnit, waterUnit: b.waterUnit, country: b.country ?? null, timezone: b.timezone };
      await db.profile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
      break;
    }
    case 'health': {
      const h = d as z.infer<typeof sectionSchemas.health>;
      const other = (h.allergyOther ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      await db.dietaryRestriction.deleteMany({ where: { userId } });
      const rows = [
        ...[...new Set([...h.allergies, ...other])].map((value) => ({ userId, kind: 'allergy', value })),
        ...[...new Set(h.intolerances)].map((value) => ({ userId, kind: 'intolerance', value })),
        ...[...new Set(h.restrictions)].map((value) => ({ userId, kind: 'restriction', value })),
      ];
      for (const r of rows) await db.dietaryRestriction.create({ data: r });
      const data = { conditions: JSON.stringify(h.conditions), medications: h.medications || null, injuries: h.injuries || null, professionalDiet: h.professionalDiet, professionalDietNote: h.professionalDietNote || null, otherConsiderations: h.otherConsiderations || null };
      await db.healthInfo.upsert({ where: { userId }, create: { userId, ...data }, update: data });
      break;
    }
    case 'athletic': {
      const a = d as z.infer<typeof sectionSchemas.athletic>;
      const data = { ...a, exerciseTypes: JSON.stringify(a.exerciseTypes), sports: JSON.stringify(a.sports), equipment: JSON.stringify(a.equipment.length ? a.equipment : ['none']), fitnessExperience: a.fitnessExperience || null, sleepHours: a.sleepHours ?? null };
      await db.profile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
      break;
    }
    case 'goals': {
      const g = d as z.infer<typeof sectionSchemas.goals>;
      // Goal weight: adults with a lose/gain goal only, and only within a healthy range for their height.
      let goalWeightKg: number | null | undefined = undefined;
      const [u, p] = await Promise.all([db.user.findUniqueOrThrow({ where: { id: userId }, select: { dateOfBirth: true } }), db.profile.findUnique({ where: { userId } })]);
      const adult = ageOn(u.dateOfBirth, todayIn(p?.timezone ?? 'UTC')) >= 18;
      // Under 18: no weight-loss or weight-gain goal is stored at all (it would otherwise switch on at 18).
      if (!adult && (g.weightGoal === 'lose' || g.weightGoal === 'gain')) { g.weightGoal = 'none'; goalWeightKg = null; }
      if (g.goalWeightKg !== undefined && goalWeightKg === undefined) {
        if (!adult || (g.weightGoal !== 'lose' && g.weightGoal !== 'gain') || g.goalWeightKg === null) goalWeightKg = null;
        else {
          const c = checkGoalWeight({ direction: g.weightGoal, currentKg: p?.weightKg, heightCm: p?.heightCm, goalKg: g.goalWeightKg });
          const unchanged = p?.goalWeightKg != null && Math.abs(p.goalWeightKg - g.goalWeightKg) < 0.05;
          // A goal the user just entered must be healthy; an old goal that no longer fits (e.g. weight changed) is cleared.
          if (!c.ok && !unchanged) throw new HttpError(400, c.message);
          goalWeightKg = c.ok ? Math.round(g.goalWeightKg * 10) / 10 : null;
        }
      } else if (g.weightGoal !== 'lose' && g.weightGoal !== 'gain') goalWeightKg = null;
      const data = { goals: JSON.stringify(g.goals), weightGoal: g.weightGoal, screening: JSON.stringify(g.screening ?? {}), householdSize: g.householdSize, ...(g.hydrationGoalMl !== undefined ? { hydrationGoalMl: g.hydrationGoalMl } : {}), ...(goalWeightKg !== undefined ? { goalWeightKg } : {}), ...(g.goalPace ? { goalPace: g.goalPace } : {}) };
      await db.profile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
      break;
    }
    case 'food':
    case 'meals': {
      const f = d as Record<string, unknown>;
      const data: Record<string, unknown> = { ...f };
      if (section === 'food') {
        data.meats = JSON.stringify(f.meats);
        data.foodRatings = JSON.stringify(f.foodRatings);
        if (f.vegan) Object.assign(data, { vegetarian: true, eggs: false, dairy: false, yogurt: false, milk: false, cheese: false, meats: '[]' });
        else if (f.vegetarian) data.meats = '[]';
        if (!f.dairy) Object.assign(data, { yogurt: false, milk: false, cheese: false });
        // Keto and low-carb are restrictive patterns, so they are not offered under 18 (growing bodies need carbohydrate).
        if (f.dietStyle === 'keto' || f.dietStyle === 'low_carb') {
          const u = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { dateOfBirth: true, profile: { select: { timezone: true } } } });
          if (ageOn(u.dateOfBirth, todayIn(u.profile?.timezone ?? 'UTC')) < 18) data.dietStyle = 'balanced';
        }
      }
      await db.foodPreferences.upsert({ where: { userId }, create: { userId, ...data }, update: data });
      break;
    }
    case 'schedule': {
      const s = d as z.infer<typeof sectionSchemas.schedule>;
      const data = { ...s, workDays: JSON.stringify(s.workDays), exerciseDays: JSON.stringify(s.exerciseDays), commitments: JSON.stringify(s.commitments), startTime: s.startTime ?? null, endTime: s.endTime ?? null, exerciseTime: s.exerciseTime ?? null, freeTime: s.freeTime || null };
      await db.schedule.upsert({ where: { userId }, create: { userId, ...data }, update: data });
      break;
    }
  }
}

/** Keeps every connected feature in sync after profile changes (plans, reminders, grocery lists). */
export async function propagate(userId: string, sections: Section[], opts: { useAI?: boolean } = {}) {
  const ctx = await loadContext(userId);
  if (!ctx.onboardingComplete) return;
  const s = new Set(sections);
  const affectsMeals = ['health', 'food', 'meals', 'schedule', 'goals', 'athletic', 'basic'].some((x) => s.has(x as Section));
  if (s.has('schedule')) await syncReminders(ctx);
  if (s.has('schedule') || s.has('athletic') || s.has('goals') || s.has('health')) {
    await getWeekPlan(ctx, ctx.today, true);
    await getWeekPlan(ctx, addDays(ctx.today, 7), true).catch(() => {});
  }
  if (affectsMeals && !(s.size === 1 && s.has('basic'))) {
    await refreshPlansAfterPreferenceChange(ctx);
    await syncWeekList(ctx, ctx.today);
    await syncWeekList(ctx, addDays(ctx.today, 7));
  }
  if (affectsMeals) await generateNutritionPlan(ctx, opts.useAI ?? false);
}

export async function completeOnboarding(userId: string) {
  await db.user.update({ where: { id: userId }, data: { onboardingComplete: true } });
  const ctx = await loadContext(userId);
  await ensureCatalog();
  await syncReminders(ctx);
  await getWeekPlan(ctx, ctx.today, true);
  await generateWeek(ctx, ctx.today);
  await syncWeekList(ctx, ctx.today, { create: true });
  // Near the end of the week (Fri–Sun), also plan next week so shopping lists are useful right away.
  const wd = new Date(ctx.today + 'T00:00:00Z').getUTCDay();
  if (wd === 0 || wd === 5 || wd === 6) {
    await generateWeek(ctx, addDays(ctx.today, 7));
    await getWeekPlan(ctx, addDays(ctx.today, 7), true);
    await syncWeekList(ctx, addDays(ctx.today, 7), { create: true });
  }
  await generateNutritionPlan(ctx, true);
  // Habit pace (under-18s and anyone without a weight goal): start that many weekly habit challenges.
  if (ctx.isMinor || (ctx.weightGoal !== 'lose' && ctx.weightGoal !== 'gain')) {
    const start = { slow: ['hydration-week'], optimal: ['hydration-week', 'active-week'], fast: ['hydration-week', 'active-week', 'veggie-meals'] }[ctx.goalPace];
    await startChallenges(ctx, start);
  }
}
