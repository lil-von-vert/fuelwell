import { db } from '@/lib/db';
import { json, withCtx } from '@/lib/api';
import { addDays, dateRange, hmToMin, weekStartOf } from '@/lib/shared/dates';
import { pointsFor } from '@/lib/engagement';
import { readPrefs } from '@/lib/prefs';
import { fastingEligibility } from '@/lib/fasting';
import { ensureDay } from '@/lib/nutrition/planner';
import { dayView } from '@/lib/meals-view';
import { getWeekPlan } from '@/lib/fitness';
import { hydrationGoalForDay, recommendedIntake } from '@/lib/nutrition/targets';
import { workoutKcal } from '@/lib/shared/burn';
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

  // Today's intake next to the recommended daily amount worked out from the sign-up answers.
  // Adults: their personal targets. Teens: an amount for healthy growth (never a deficit).
  const todayItems = data.entries.filter((e) => e.date === ctx.today).flatMap((e) => e.items);
  const sum = (k: 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber') => Math.round(todayItems.reduce((s, i) => s + (i[k] ?? 0), 0));
  const rec = recommendedIntake(ctx);
  const intake = {
    eaten: { kcal: sum('calories'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') },
    goal: rec ? { kcal: rec.kcal, protein: rec.protein, carbs: rec.carbs, fat: rec.fat } : null,
    growth: rec?.growth ?? ctx.isMinor,
  };
  const fiber = { eaten: sum('fiber'), goal: rec?.fiber ?? null };

  // Exercise: an estimated burn from today's logged workouts (plus steps from a connected app).
  const stepsToday = Math.max(0, ...data.activity.filter((a) => a.date === ctx.today).map((a) => a.steps ?? 0)) || null;
  const kg = ctx.weightKg ?? 60;
  const workouts = todayLogs.map((w) => ({ id: w.id, type: w.type, title: w.title, durationMin: w.durationMin, kcal: workoutKcal(w.type, w.durationMin, kg, w.effort) }));
  const burned = workouts.reduce((s, w) => s + w.kcal, 0) + Math.round((stepsToday ?? 0) * 0.04 * (kg / 70));

  // Weight: latest logged measurement, else the profile weight.
  const fastingOk = fastingEligibility(ctx).allowed;
  const [weights, fastingSessions, achievements, achievementTotal] = await Promise.all([
    db.progressEntry.findMany({ where: { userId: ctx.userId, weightKg: { not: null } }, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], take: 60, select: { date: true, weightKg: true } }),
    fastingOk ? db.fastingSession.findMany({ where: { userId: ctx.userId }, orderBy: { startAt: 'desc' }, take: 1 }) : Promise.resolve([]),
    db.userAchievement.findMany({ where: { userId: ctx.userId }, orderBy: { unlockedAt: 'desc' }, take: 4, include: { achievement: true } }),
    db.achievement.count(),
  ]);
  const currentKg = weights[0]?.weightKg ?? ctx.weightKg;
  const firstKg = weights.length > 1 ? weights[weights.length - 1].weightKg : null;

  // Optional fasting card: adults the fasting tool is safe for (never under-18s or flagged health conditions).
  let fasting: null | { activeSince: string | null; targetHours: number; startInMin: number } = null;
  if (fastingOk) {
    const last = fastingSessions[0];
    const nowMin = hmToMin(ctx.nowHM) ?? 0;
    const lastMeal = data.entries.filter((e) => e.date === ctx.today).map((e) => hmToMin(e.time) ?? 0).reduce((a, b) => Math.max(a, b), 0);
    const start = Math.max((hmToMin(ctx.schedule.dinnerTime) ?? 1110) + 60, lastMeal + 30);
    fasting = { activeSince: last && !last.endAt ? last.startAt.toISOString() : null, targetHours: last?.targetHours ?? 12, startInMin: Math.max(0, start - nowMin) };
  }

  const foodGroupsToday =new Set(data.entries.filter((e) => e.date === ctx.today).flatMap((e) => e.items.flatMap((i) => JSON.parse(i.groups || '[]') as string[]))).size;

  // Today's food diary (scanned meals keep their photo).
  const entries = data.entries.filter((e) => e.date === ctx.today).sort((a, b) => a.time.localeCompare(b.time)).map((e) => {
    const withKcal = e.items.filter((i) => i.calories != null);
    const one = e.items.length === 1 ? e.items[0] : null;
    return {
      id: e.id, name: e.name, category: e.category, time: e.time, photo: e.photoThumb ?? null,
      kcal: withKcal.length ? Math.round(withKcal.reduce((s, i) => s + (i.calories ?? 0), 0)) : null,
      serving: one ? one.portion || (one.quantity ? `${one.quantity} ${one.unit ?? ''}`.trim() : null) : `${e.items.length} items`,
    };
  });

  // This week (Mon–Sun): active minutes from workouts or a connected/manual activity log.
  const ws = weekStartOf(ctx.today);
  const week = dateRange(ws, addDays(ws, 6)).map((date) => {
    const wMin = data.workouts.filter((w) => w.date === date).reduce((s, w) => s + w.durationMin, 0);
    const act = data.activity.filter((a) => a.date === date);
    const minutes = Math.max(wMin, 0, ...act.map((a) => a.activeMinutes ?? 0));
    const steps = Math.max(0, ...act.map((a) => a.steps ?? 0));
    return { date, minutes, steps, workouts: data.workouts.filter((w) => w.date === date).length, active: wMin > 0 || minutes >= 30 || steps >= 7500 };
  });
  const sleepToday = Math.max(0, ...data.activity.filter((a) => a.date === ctx.today).map((a) => a.sleepMinutes ?? 0)) || null;
  const yesterdayMin = data.workouts.filter((w) => w.date === addDays(ctx.today, -1)).reduce((s, w) => s + w.durationMin, 0);
  const [points, prefs] = await Promise.all([pointsFor(ctx.userId), readPrefs(ctx.userId)]);

  return json({
    firstName: ctx.firstName, lastName: ctx.lastName, today: ctx.today, nowHM: ctx.nowHM, isMinor: ctx.isMinor, units: ctx.units, aiConfigured: aiConfigured(),
    entries, week, points, prefs,
    activeMinutes: week.find((w) => w.date === ctx.today)?.minutes ?? 0,
    recovery: { sleepMin: sleepToday, sleepTarget: ctx.isMinor ? 480 : 420, yesterdayMin },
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
    activity: { burned, steps: stepsToday, kg, workouts },
    weight: { kg: currentKg, changeKg: currentKg != null && firstKg != null ? currentKg - firstKg : null, unit: ctx.units.weight, logged: weights.length > 0, goalKg: ctx.weightGoal === 'lose' || ctx.weightGoal === 'gain' ? ctx.goalWeightKg : null },
    fasting,
    fiber,
    awards: { unlocked: achievements.map((a) => ({ id: a.achievementId, name: a.achievement.name, icon: a.achievement.icon })), total: achievementTotal },
  });
});
