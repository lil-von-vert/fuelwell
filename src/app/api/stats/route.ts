import { db, parseJson } from '@/lib/db';
import { json, q, withCtx } from '@/lib/api';
import { addDays, dateRange, daysBetween, weekStartOf } from '@/lib/shared/dates';
import type { Group } from '@/lib/shared/foods';
import { loadRange, waterByDate } from '@/lib/tracking';
import { hydrationBase, recommendedIntake } from '@/lib/nutrition/targets';
import { workoutKcal } from '@/lib/shared/burn';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/stats?start=YYYY-MM-DD&end=YYYY-MM-DD (or ?range=7|30|90|365 ending today).
// Every number here is computed from the user's own logs; days in the future are left out.
export const GET = withCtx(async (req, ctx) => {
  let start: string, end: string;
  const qs = q(req, 'start'), qe = q(req, 'end');
  if (qs && qe && DAY.test(qs) && DAY.test(qe) && qs <= qe) {
    start = qs;
    end = qe > ctx.today ? ctx.today : qe;
    if (start > end) start = end;
    if (daysBetween(start, end) > 366) start = addDays(end, -366);
  } else {
    const n = Math.round(Number(q(req, 'range') ?? 30));
    const r = Math.min(365, Math.max(7, Number.isFinite(n) ? n : 30));
    end = ctx.today;
    start = addDays(end, -(r - 1));
  }
  const days = dateRange(start, end);
  const range = days.length;
  const d = await loadRange(ctx.userId, start, end);
  const g = (i: { groups: string }) => parseJson<Group[]>(i.groups, []);

  // Meals
  const byCategory: Record<string, number> = { breakfast: 0, lunch: 0, dinner: 0, snack: 0, dessert: 0, beverage: 0, other: 0 };
  for (const e of d.entries) byCategory[e.category] = (byCategory[e.category] ?? 0) + 1;
  const foodCounts = new Map<string, number>();
  for (const e of d.entries) for (const i of e.items) foodCounts.set(i.name, (foodCounts.get(i.name) ?? 0) + 1);
  const topFoods = [...foodCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, count]) => ({ name, count }));
  const favorites = await db.savedMeal.findMany({ where: { userId: ctx.userId }, orderBy: { timesLogged: 'desc' }, take: 5, select: { name: true, timesLogged: true, isFavorite: true } });

  // Nutrition
  const scores = d.scores.map((s) => ({ date: s.date, score: s.score }));
  const sVals = scores.map((s) => s.score);
  const produceByDay = days.map((day) => {
    const items = d.entries.filter((e) => e.date === day).flatMap((e) => e.items);
    return { date: day, fruit: items.filter((i) => g(i).includes('fruit')).length, veg: items.filter((i) => g(i).includes('vegetable')).length, groups: new Set(items.flatMap(g)).size };
  });
  const loggedDays = new Set(d.entries.map((e) => e.date));
  const estimates = days.map((day) => {
    const items = d.entries.filter((e) => e.date === day).flatMap((e) => e.items);
    const withNums = items.filter((i) => i.calories != null);
    if (!withNums.length) return { date: day, kcal: null, protein: null, carbs: null, fat: null, fiber: null, coverage: items.length ? 0 : null };
    const sum = (k: 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber') => Math.round(withNums.reduce((s, i) => s + (i[k] ?? 0), 0));
    return { date: day, kcal: sum('calories'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), fiber: sum('fiber'), coverage: Math.round((withNums.length / items.length) * 100) };
  });

  // Weekly buckets
  const weeks = [...new Set(days.map((x) => weekStartOf(x)))];
  const water = waterByDate(d.water);
  const goal = hydrationBase(ctx).ml;
  const weekly = weeks.map((w) => {
    const wd = days.filter((x) => weekStartOf(x) === w);
    const ws = scores.filter((s) => wd.includes(s.date));
    const wWater = wd.filter((x) => (water.get(x) ?? 0) > 0);
    return {
      week: w,
      meals: d.entries.filter((e) => wd.includes(e.date)).length,
      score: ws.length ? Math.round(ws.reduce((s, x) => s + x.score, 0) / ws.length) : null,
      workouts: d.workouts.filter((x) => wd.includes(x.date)).length,
      minutes: d.workouts.filter((x) => wd.includes(x.date)).reduce((s, x) => s + x.durationMin, 0),
      waterAvg: wWater.length ? Math.round(wWater.reduce((s, x) => s + (water.get(x) ?? 0), 0) / wWater.length) : null,
      waterGoalDays: wd.filter((x) => (water.get(x) ?? 0) >= goal).length,
    };
  });
  const monthly = [...new Set(days.map((x) => x.slice(0, 7)))].map((m) => {
    const md = days.filter((x) => x.startsWith(m));
    const ms = scores.filter((s) => s.date.startsWith(m));
    return { month: m, meals: d.entries.filter((e) => e.date.startsWith(m)).length, workouts: d.workouts.filter((w) => w.date.startsWith(m)).length, minutes: d.workouts.filter((w) => w.date.startsWith(m)).reduce((s, w) => s + w.durationMin, 0), score: ms.length ? Math.round(ms.reduce((s, x) => s + x.score, 0) / ms.length) : null, waterGoalDays: md.filter((x) => (water.get(x) ?? 0) >= goal).length };
  });

  // Fitness
  const byType: Record<string, number> = {};
  for (const w of d.workouts) byType[w.type] = (byType[w.type] ?? 0) + 1;
  const kg = ctx.weightKg ?? 60;
  const minutesByDay = days.map((day) => {
    const ws = d.workouts.filter((w) => w.date === day);
    const act = d.activity.filter((a) => a.date === day);
    const steps = act.reduce((m, a) => Math.max(m, a.steps ?? 0), 0) || null;
    const workoutMin = ws.reduce((s, w) => s + w.durationMin, 0);
    return {
      date: day, minutes: workoutMin, workouts: ws.length,
      active: Math.max(workoutMin, act.reduce((m, a) => Math.max(m, a.activeMinutes ?? 0), 0)),
      steps, sleep: act.reduce((m, a) => Math.max(m, a.sleepMinutes ?? 0), 0) || null,
      kcal: ws.reduce((s, w) => s + workoutKcal(w.type, w.durationMin, kg, w.effort), 0) + Math.round((steps ?? 0) * 0.04 * (kg / 70)),
    };
  });
  const rec = recommendedIntake(ctx);
  const workoutList = [...d.workouts].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30)
    .map((w) => ({ id: w.id, date: w.date, type: w.type, title: w.title, minutes: w.durationMin, kcal: workoutKcal(w.type, w.durationMin, kg, w.effort) }));
  const totalMin = d.workouts.reduce((s, w) => s + w.durationMin, 0);

  // Hydration
  const waterDays = days.map((day) => ({ date: day, ml: water.get(day) ?? 0 }));
  const wLogged = waterDays.filter((x) => x.ml > 0);

  // Progress (optional measurements)
  const progress = await db.progressEntry.findMany({ where: { userId: ctx.userId }, orderBy: { date: 'asc' } });

  return json({
    range, start, end, today: ctx.today, isMinor: ctx.isMinor, units: ctx.units,
    goal: rec ? { kcal: rec.kcal, protein: rec.protein, carbs: rec.carbs, fat: rec.fat, fiber: rec.fiber, growth: rec.growth } : null,
    meals: { total: d.entries.length, byCategory, topFoods, favorites, daysLogged: loggedDays.size, perDay: days.map((x) => ({ date: x, count: d.entries.filter((e) => e.date === x).length })) },
    nutrition: {
      avg: sVals.length ? Math.round(sVals.reduce((a, b) => a + b, 0) / sVals.length) : null,
      max: sVals.length ? Math.max(...sVals) : null, min: sVals.length ? Math.min(...sVals) : null,
      scores, distinctFoods: foodCounts.size,
      produceByDay, fruitVegDays: produceByDay.filter((p) => p.fruit + p.veg > 0).length,
      avgGroups: loggedDays.size ? Math.round((produceByDay.filter((p) => loggedDays.has(p.date)).reduce((s, p) => s + p.groups, 0) / loggedDays.size) * 10) / 10 : null,
      estimates,
      improvement: sVals.length >= 4 ? Math.round(avgOf(scores.slice(Math.floor(scores.length / 2)).map((s) => s.score)) - avgOf(scores.slice(0, Math.floor(scores.length / 2)).map((s) => s.score))) : null,
    },
    fitness: { total: d.workouts.length, minutes: totalMin, perWeek: Math.round((d.workouts.length / (range / 7)) * 10) / 10, byType, byDay: minutesByDay, activeDays: new Set(d.workouts.map((w) => w.date)).size, list: workoutList },
    hydration: { goalMl: goal, avg: wLogged.length ? Math.round(wLogged.reduce((s, x) => s + x.ml, 0) / wLogged.length) : null, goalDays: waterDays.filter((x) => x.ml >= goal).length, daysLogged: wLogged.length, byDay: waterDays },
    weekly, monthly,
    progress: progress.map((p) => ({ id: p.id, date: p.date, weightKg: p.weightKg, waistCm: p.waistCm, restingHr: p.restingHr, notes: p.notes })),
  });
});

function avgOf(xs: number[]) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}
