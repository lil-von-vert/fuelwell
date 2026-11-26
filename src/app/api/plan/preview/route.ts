import { db } from '@/lib/db';
import { json, withCtx } from '@/lib/api';
import { computeTargets, hydrationBase, recommendedIntake } from '@/lib/nutrition/targets';
import { getWeekPlan } from '@/lib/fitness';
import { dayView } from '@/lib/meals-view';
import { addDays } from '@/lib/shared/dates';
import { weeklyRate } from '@/lib/shared/weight';
import { ACTIVITY_LEVELS, ALLERGENS } from '@/lib/shared/options';

const DIET_LABEL: Record<string, string> = { balanced: 'Balanced', vegetarian: 'Vegetarian', vegan: 'Vegan', paleo: 'Paleo', keto: 'Ketogenic', high_protein: 'High protein', low_carb: 'Low carb' };

// Everything the personalized summary and plan screens show, computed from the saved answers.
export const GET = withCtx(async (_req, ctx) => {
  const rec = recommendedIntake(ctx);
  const t = computeTargets(ctx);
  const hydrationMl = ctx.hydrationGoalOverride ?? hydrationBase(ctx).ml;
  const [week, meals, challenges] = await Promise.all([
    getWeekPlan(ctx, ctx.today),
    dayView(ctx, ctx.today),
    db.userChallenge.findMany({ where: { userId: ctx.userId, status: 'active' }, include: { challenge: true } }),
  ]);
  const sessions = week.days.filter((d) => d.kind !== 'rest');

  // Projection: adults with a weight goal see the planned weight line; everyone else sees active minutes building
  // towards the recommended amount (60 min a day under 18, 150 min a week for adults).
  const weightGoal = !ctx.isMinor && t.weightManagement.status === 'active' && (ctx.weightGoal === 'lose' || ctx.weightGoal === 'gain') ? ctx.weightGoal : null;
  let projection: { kind: 'weight' | 'activity'; unit: string; points: { date: string; value: number }[]; goal: number; goalDate: string } | null = null;
  if (weightGoal && ctx.weightKg && t.goalWeight && !t.goalWeight.reached) {
    const rate = weeklyRate(weightGoal, ctx.goalPace) * (weightGoal === 'lose' ? -1 : 1);
    const weeks = t.goalWeight.weeks;
    const step = Math.max(1, Math.ceil(weeks / 8));
    const points = [];
    for (let w = 0; w < weeks; w += step) points.push({ date: addDays(ctx.today, w * 7), value: Math.round((ctx.weightKg + rate * w) * 10) / 10 });
    points.push({ date: addDays(ctx.today, weeks * 7), value: t.goalWeight.kg });
    projection = { kind: 'weight', unit: 'kg', points, goal: t.goalWeight.kg, goalDate: addDays(ctx.today, weeks * 7) };
  } else {
    const target = ctx.isMinor ? 420 : 150;
    const current = Math.min(900, (ctx.exerciseDays ?? 0) * (ctx.workoutMinutes ?? 0));
    const weeks = { slow: 6, optimal: 4, fast: 3 }[ctx.goalPace];
    const end = Math.max(current, target);
    const points = Array.from({ length: weeks + 1 }, (_, w) => ({ date: addDays(ctx.today, w * 7), value: Math.round(current + ((end - current) * w) / weeks) }));
    projection = { kind: 'activity', unit: 'min/week', points, goal: end, goalDate: addDays(ctx.today, weeks * 7) };
  }

  const allergyNames = ctx.allergies.map((a) => ALLERGENS.find((x) => x.value === a)?.label ?? a);
  return json({
    firstName: ctx.firstName, isMinor: ctx.isMinor, units: ctx.units, today: ctx.today,
    weightGoal: ctx.weightGoal, minorGoal: ctx.goals[0] ?? null, pace: ctx.goalPace, dietStyle: ctx.dietStyle, dietLabel: DIET_LABEL[ctx.dietStyle] ?? 'Balanced',
    activityLabel: ACTIVITY_LEVELS.find((a) => a.value === ctx.activityLevel)?.label ?? ctx.activityLevel,
    weightKg: ctx.weightKg, heightCm: ctx.heightCm, goalWeightKg: weightGoal ? ctx.goalWeightKg : null,
    weeksToGoal: weightGoal && t.goalWeight && !t.goalWeight.reached ? t.goalWeight.weeks : null,
    kgPerWeek: weightGoal ? weeklyRate(weightGoal, ctx.goalPace) : null,
    nutrition: rec ? { kcal: rec.kcal, protein: rec.protein, carbs: rec.carbs, fat: rec.fat, fiber: rec.fiber, growth: rec.growth } : null,
    energyNote: t.energy?.note ?? null,
    hydrationMl,
    mealsPerDay: ctx.food.mealsPerDay,
    mealNames: meals.items.map((i) => ({ name: i.meal.name, slot: i.slot })).slice(0, 5),
    activity: { steps: ctx.isMinor ? 10000 : 8000, minutesPerWeek: ctx.isMinor ? 420 : 150, sessions: sessions.length, sessionMinutes: sessions.reduce((s, d) => s + d.duration, 0), nextSession: sessions.find((d) => d.date >= ctx.today) ?? null },
    challenges: challenges.map((c) => c.challenge.name),
    allergies: allergyNames,
    considered: [
      'Your main goal', 'Your diet style', allergyNames.length ? 'Your allergies' : 'Food allergies (none)', 'Your age', 'Your activity level',
      ctx.heightCm ? 'Your height' : null, ctx.weightKg ? 'Your weight' : null, 'Your pace',
    ].filter(Boolean),
    projection,
  });
});
