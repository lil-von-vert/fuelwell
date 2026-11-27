import 'server-only';
import { db, parseJson } from './db';
import { ageOn, todayIn, nowHM } from './shared/dates';
import type { WaterUnit } from './shared/units';

export type Commitment = { label: string; days: number[]; start: string; end: string; kind?: string };

/** Everything the engines need to know about a user, normalized. */
export type UserCtx = Awaited<ReturnType<typeof loadContext>>;

export async function loadContext(userId: string) {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    include: { profile: true, health: true, restrictions: true, foodPrefs: true, schedule: true, settings: true },
  });
  const p = user.profile;
  const tz = p?.timezone || 'UTC';
  const today = todayIn(tz);
  const age = ageOn(user.dateOfBirth, today);
  const isMinor = age < 18;
  const fp = user.foodPrefs;
  const sc = user.schedule;
  const allergies = user.restrictions.filter((r) => r.kind === 'allergy').map((r) => r.value);
  const intolerances = user.restrictions.filter((r) => r.kind === 'intolerance').map((r) => r.value);
  const restrictions = user.restrictions.filter((r) => r.kind === 'restriction').map((r) => r.value);
  const conditions = parseJson<string[]>(user.health?.conditions, []);

  return {
    userId,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    email: user.email,
    dateOfBirth: user.dateOfBirth,
    onboardingComplete: user.onboardingComplete,
    /** The user explicitly allowed AI features (Apple 5.1.2(i): third-party AI needs explicit permission). */
    aiConsent: Boolean(user.aiConsentAt),
    tz,
    today,
    nowHM: nowHM(tz),
    age,
    isMinor,
    gender: p?.gender ?? null,
    heightCm: p?.heightCm ?? null,
    weightKg: p?.weightKg ?? null,
    units: {
      system: (p?.measurementSystem ?? 'metric') as 'metric' | 'imperial',
      weight: (p?.weightUnit ?? 'kg') as 'kg' | 'lb',
      water: (p?.waterUnit ?? 'ml') as WaterUnit,
    },
    country: p?.country ?? null,
    activityLevel: p?.activityLevel ?? 'moderate',
    exerciseDays: p?.exerciseDays ?? 3,
    workoutMinutes: p?.workoutMinutes ?? 45,
    exerciseTypes: parseJson<string[]>(p?.exerciseTypes, []),
    sports: parseJson<string[]>(p?.sports, []),
    competitive: p?.competitive ?? false,
    martialArts: p?.martialArts ?? false,
    liftsWeights: p?.liftsWeights ?? false,
    doesCardio: p?.doesCardio ?? false,
    runs: p?.runs ?? false,
    teamSports: p?.teamSports ?? false,
    walksRegularly: p?.walksRegularly ?? false,
    athleteLevel: (p?.athleteLevel ?? 'beginner') as 'beginner' | 'intermediate' | 'advanced',
    dailyDemand: p?.dailyDemand ?? 'low',
    sleepHours: p?.sleepHours ?? null,
    exerciseTimeAvail: p?.exerciseTimeAvail ?? p?.workoutMinutes ?? 45,
    equipment: parseJson<string[]>(p?.equipment, ['none']),
    goals: parseJson<string[]>(p?.goals, []),
    weightGoal: isMinor ? 'none' : (p?.weightGoal ?? 'none'),
    goalWeightKg: isMinor ? null : (p?.goalWeightKg ?? null),
    screening: parseJson<Record<string, boolean>>(p?.screening, {}),
    householdSize: p?.householdSize ?? 1,
    goalPace: (p?.goalPace ?? 'optimal') as 'slow' | 'optimal' | 'fast',
    // Restrictive patterns are never applied to under-18s, even if stored.
    dietStyle: (isMinor && (fp?.dietStyle === 'keto' || fp?.dietStyle === 'low_carb') ? 'balanced' : fp?.dietStyle ?? 'balanced') as 'balanced' | 'vegetarian' | 'vegan' | 'paleo' | 'keto' | 'high_protein' | 'low_carb',
    hydrationGoalOverride: p?.hydrationGoalMl ?? null,
    health: {
      conditions,
      medications: user.health?.medications ?? null,
      injuries: user.health?.injuries ?? null,
      professionalDiet: user.health?.professionalDiet ?? false,
      professionalDietNote: user.health?.professionalDietNote ?? null,
      other: user.health?.otherConsiderations ?? null,
    },
    allergies,
    intolerances,
    restrictions,
    food: {
      meats: parseJson<string[]>(fp?.meats, ['chicken', 'turkey', 'beef', 'fish', 'salmon', 'tuna']),
      vegetarian: fp?.vegetarian ?? false,
      vegan: fp?.vegan ?? false,
      eggs: fp?.eggs ?? true,
      dairy: fp?.dairy ?? true,
      yogurt: fp?.yogurt ?? true,
      milk: fp?.milk ?? true,
      cheese: fp?.cheese ?? true,
      plantProtein: fp?.plantProtein ?? true,
      ratings: parseJson<Record<string, string>>(fp?.foodRatings, {}),
      extraLikes: splitList(fp?.extraLikes),
      extraDislikes: splitList(fp?.extraDislikes),
      mealsPerDay: fp?.mealsPerDay ?? 3,
      mealStyle: fp?.mealStyle ?? 'three',
      eatsBreakfast: fp?.eatsBreakfast ?? true,
      bringsLunch: fp?.bringsLunch ?? false,
      cooksAtHome: fp?.cooksAtHome ?? 'sometimes',
      restaurantFreq: fp?.restaurantFreq ?? 'sometimes',
      takeoutFreq: fp?.takeoutFreq ?? 'sometimes',
      prefersQuick: fp?.prefersQuick ?? false,
      prepTimeMin: fp?.prepTimeMin ?? 30,
      budget: fp?.budget ?? 'moderate',
      hasFridge: fp?.hasFridge ?? true,
      hasMicrowave: fp?.hasMicrowave ?? true,
    },
    schedule: {
      occupation: sc?.occupation ?? 'work',
      wakeTime: sc?.wakeTime ?? '07:00',
      sleepTime: sc?.sleepTime ?? '23:00',
      startTime: sc?.startTime ?? null,
      endTime: sc?.endTime ?? null,
      workDays: parseJson<number[]>(sc?.workDays, [1, 2, 3, 4, 5]),
      breakfastTime: sc?.breakfastTime ?? '07:30',
      lunchTime: sc?.lunchTime ?? '12:30',
      dinnerTime: sc?.dinnerTime ?? '18:30',
      exerciseTime: sc?.exerciseTime ?? null,
      exerciseDays: parseJson<number[]>(sc?.exerciseDays, []),
      commitments: parseJson<Commitment[]>(sc?.commitments, []),
      freeTime: sc?.freeTime ?? null,
    },
    settings: {
      inApp: user.settings?.inAppNotifications ?? true,
      browser: user.settings?.browserNotifications ?? false,
      quietStart: user.settings?.quietStart ?? '22:00',
      quietEnd: user.settings?.quietEnd ?? '07:00',
      hydrationIntervalMin: user.settings?.hydrationIntervalMin ?? 120,
      maxPerDay: user.settings?.maxPerDay ?? 8,
    },
  };
}

function splitList(s?: string | null) {
  return (s ?? '')
    .split(/[,\n;]/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
}

/** Whether calorie/macro numbers may be shown (adults only). */
export function showNumbers(ctx: Pick<UserCtx, 'isMinor'>) {
  return !ctx.isMinor;
}
