import { db } from '@/lib/db';
import { json, withCtx } from '@/lib/api';
import { addDays, hmToMin } from '@/lib/shared/dates';
import { fastingEligibility } from '@/lib/fasting';
import { ensureDay } from '@/lib/nutrition/planner';
import { dayView } from '@/lib/meals-view';
import { getWeekPlan } from '@/lib/fitness';
import { computeTargets, hydrationGoalForDay } from '@/lib/nutrition/targets';
import { encouragement, habitDays, HABITS, loadRange, refreshScore, streaks } from '@/lib/tracking';
import { upcomingToday } from '@/lib/reminders';
import { autoGenerate } from '@/lib/report';
import { aiConfigured } from '@/lib/ai';

export const GET = withCtx(async (_req, ctx) => {
  await ensureDay(ctx, ctx.today);
  try { await autoGenerate(ctx); } catch (e) { console.error('weekly review generation failed', e); }
  const [meals, plan] = await Promise.all([dayView(ctx, ctx.today), getWeekPlan(ctx, ctx.today)]);
  const workout = plan.days.find((d) => d.date === ctx.today) ?? null;
  const planned = workout && workout.kind !== 'rest' && workout.kind !== 'mobility' ? workout.duration : 0;
  const goal = hydrationGoalForDay(ctx, planned);
  const start = addDays(ctx.today, -59);
  const data = await loadRange(ctx.userId, start, ctx.today);
  const days = habitDays(ctx, data, start, ctx.today);
  const st = streaks(days, ctx.today);
  const todayH = days[days.length - 1];
  const weekPct = Math.round(days.slice(-7).reduce((s, d) => s + d.pct, 0) / 7);
  const waterMl = data.water.filter((w) => w.date === ctx.today).reduce((s, w) => s + w.amountMl, 0);
  const score = data.scores.find((s) => s.date === ctx.today) ?? (data.entries.some((e) => e.date === ctx.today) ? await refreshScore(ctx, ctx.today).then((r) => (r ? { score: r.score, explanation: r.explanation } : null)) : null);
  const yScore = data.scores.find((s) => s.date === addDays(ctx.today, -1));
  const todayLogs = data.workouts.filter((w) => w.date === ctx.today);
  const [unread, latestReport, activeChallenges, upcoming] = await Promise.all([
    db.notification.count({ where: { userId: ctx.userId, readAt: null } }),
    db.weeklyReport.findFirst({ where: { userId: ctx.userId }, orderBy: { weekStart: 'desc' }, select: { weekStart: true, generatedAt: true } }),
    db.userChallenge.count({ where: { userId: ctx.userId, status: 'active' } }),
    upcomingToday(ctx),
  ]);
  const nextEvent = await db.specialEvent.findFirst({ where: { userId: ctx.userId, date: { gte: ctx.today } }, orderBy: { date: 'asc' } });

  // Today's intake vs. recommended daily intake (adults only — minors never get calorie or macro targets).
  let intake: null | { eaten: { kcal: number; protein: number; carbs: number; fat: number }; goal: null | { kcal: number; protein: number; carbs: number; fat: number }; estimated: boolean } = null;
  if (!ctx.isMinor) {
    const items = data.entries.filter((e) => e.date === ctx.today).flatMap((e) => e.items);
    const sum = (k: 'calories' | 'protein' | 'carbs' | 'fat') => Math.round(items.reduce((s, i) => s + (i[k] ?? 0), 0));
    const t = computeTargets(ctx);
    intake = {
      eaten: { kcal: sum('calories'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') },
      goal: t.energy && t.macros ? { kcal: t.energy.target, protein: t.macros.proteinG, carbs: t.macros.carbsG, fat: t.macros.fatG } : null,
      estimated: items.some((i) => i.calories != null),
    };
  }
  // Activity: steps (from manual entry or a connected app) and an estimated burn from logged workouts.
  const stepsToday = Math.max(0, ...data.activity.filter((a) => a.date === ctx.today).map((a) => a.steps ?? 0)) || null;
  const activeMin = todayLogs.reduce((s, w) => s + w.durationMin, 0);
  const kg = ctx.weightKg ?? 70;
  const burned = Math.round(todayLogs.reduce((s, w) => s + metFor(w.type, w.effort) * kg * (w.durationMin / 60), 0) + (stepsToday ?? 0) * 0.04 * (kg / 70));

  // Weight: latest logged measurement, else the profile weight.
  const [weights, fastingSessions, achievements, achievementTotal] = await Promise.all([
    ctx.isMinor ? Promise.resolve([]) : db.progressEntry.findMany({ where: { userId: ctx.userId, weightKg: { not: null } }, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], take: 60, select: { date: true, weightKg: true } }),
    fastingEligibility(ctx).allowed ? db.fastingSession.findMany({ where: { userId: ctx.userId }, orderBy: { startAt: 'desc' }, take: 1 }) : Promise.resolve([]),
    db.userAchievement.findMany({ where: { userId: ctx.userId }, orderBy: { unlockedAt: 'desc' }, take: 4, include: { achievement: true } }),
    db.achievement.count(),
  ]);
  const currentKg = weights[0]?.weightKg ?? ctx.weightKg;
  const firstKg = weights.length > 1 ? weights[weights.length - 1].weightKg : null;

  // Fasting card only for eligible adults who have used the tracker before (never promoted to others).
  let fasting: null | { activeSince: string | null; targetHours: number; startInMin: number } = null;
  if (fastingSessions.length) {
    const last = fastingSessions[0];
    const nowMin = hmToMin(ctx.nowHM) ?? 0;
    const lastMeal = data.entries.filter((e) => e.date === ctx.today).map((e) => hmToMin(e.time) ?? 0).reduce((a, b) => Math.max(a, b), 0);
    const start = Math.max((hmToMin(ctx.schedule.dinnerTime) ?? 1110) + 60, lastMeal + 30);
    fasting = { activeSince: last.endAt ? null : last.startAt.toISOString(), targetHours: last.targetHours ?? 12, startInMin: Math.max(0, start - nowMin) };
  }

  const fiber = ctx.isMinor ? null : { eaten: Math.round(data.entries.filter((e) => e.date === ctx.today).flatMap((e) => e.items).reduce((s, i) => s + (i.fiber ?? 0), 0)), goal: computeTargets(ctx).macros?.fiberG ?? null };

  const foodGroupsToday =new Set(data.entries.filter((e) => e.date === ctx.today).flatMap((e) => e.items.flatMap((i) => JSON.parse(i.groups || '[]') as string[]))).size;

  return json({
    firstName: ctx.firstName, today: ctx.today, nowHM: ctx.nowHM, isMinor: ctx.isMinor, units: ctx.units, aiConfigured: aiConfigured(),
    meals,
    intake,
    mealsLoggedToday: data.entries.filter((e) => e.date === ctx.today).length,
    foodGroupsToday,
    hydration: { totalMl: waterMl, goalMl: goal },
    workout: workout ? { ...workout, completed: todayLogs.length > 0 } : null,
    workoutLogsToday: todayLogs.map((w) => ({ id: w.id, type: w.type, durationMin: w.durationMin })),
    score: score ? { score: score.score, explanation: score.explanation } : null,
    yesterdayScore: yScore?.score ?? null,
    habits: { list: HABITS, today: todayH, current: st.current, longest: st.longest, weekPct, message: encouragement(st.current, weekPct) },
    upcoming, unread, activeChallenges,
    latestReport: latestReport ? { weekStart: latestReport.weekStart } : null,
    nextEvent: nextEvent ? { id: nextEvent.id, name: nextEvent.name, date: nextEvent.date } : null,
    activity: { burned: ctx.isMinor ? null : burned, activeMin, steps: stepsToday },
    weight: ctx.isMinor || currentKg == null ? null : { kg: currentKg, changeKg: firstKg != null ? currentKg - firstKg : null, unit: ctx.units.weight, logged: weights.length > 0, goalKg: ctx.weightGoal === 'lose' || ctx.weightGoal === 'gain' ? ctx.goalWeightKg : null },
    fasting,
    fiber,
    awards: { unlocked: achievements.map((a) => ({ id: a.achievementId, name: a.achievement.name, icon: a.achievement.icon })), total: achievementTotal },
  });
});

/** Rough MET values by workout type (estimate only; shown as "estimated" in the app). */
function metFor(type: string, effort: number | null) {
  const t = type.toLowerCase();
  const base = /run|jog/.test(t) ? 9.8 : /cycl|bike/.test(t) ? 7.5 : /swim/.test(t) ? 8 : /hiit|interval|circuit/.test(t) ? 8 : /walk|hike/.test(t) ? 3.8
    : /yoga|stretch|mobility|pilates/.test(t) ? 2.8 : /sport|soccer|football|basket|tennis|martial|box/.test(t) ? 7 : /strength|weight|lift|gym/.test(t) ? 5 : 5;
  return effort ? base * (0.7 + effort * 0.06) : base;
}
