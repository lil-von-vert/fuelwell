import 'server-only';
import { db, parseJson } from './db';
import type { UserCtx } from './context';
import { addDays, dateRange, fmtDate, weekStartOf } from './shared/dates';
import type { Group } from './shared/foods';
import { habitDays, HABITS, loadRange, streaks, waterByDate } from './tracking';
import { hydrationBase } from './nutrition/targets';
import { aiConfigured, structured, systemPrompt } from './ai';
import { notify, unlock } from './engagement';

export type ReportData = Awaited<ReturnType<typeof computeWeek>>;
export type ReportAI = { positives: string[]; improvements: string[]; suggestions: string[]; motivation: string };

async function computeWeek(ctx: UserCtx, weekStart: string) {
  const end = addDays(weekStart, 6);
  const last = end < ctx.today ? end : ctx.today;
  // Days before the account existed aren't "missing" data — they're excluded.
  const u = await db.user.findUnique({ where: { id: ctx.userId }, select: { createdAt: true } });
  const joined = u ? u.createdAt.toISOString().slice(0, 10) : weekStart;
  const days = dateRange(joined > weekStart ? joined : weekStart, last);
  const data = await loadRange(ctx.userId, weekStart, last);
  const g = (i: { groups: string }) => parseJson<Group[]>(i.groups, []);
  const cat = (c: string) => data.entries.filter((e) => e.category === c);
  const daysWith = (c: string) => new Set(cat(c).map((e) => e.date)).size;
  const items = data.entries.flatMap((e) => e.items);
  const scoreByDay = days.map((d) => ({ date: d, score: data.scores.find((s) => s.date === d)?.score ?? null }));
  const scored = scoreByDay.filter((s) => s.score !== null) as { date: string; score: number }[];
  const water = waterByDate(data.water);
  const goal = hydrationBase(ctx).ml;
  const waterDays = days.filter((d) => (water.get(d) ?? 0) > 0);
  const types: Record<string, number> = {};
  for (const w of data.workouts) types[w.type] = (types[w.type] ?? 0) + 1;
  const hd = habitDays(ctx, await loadRange(ctx.userId, addDays(weekStart, -60), last), addDays(weekStart, -60), last);
  const week = hd.filter((d) => d.date >= weekStart);
  const st = streaks(hd, last);
  const byHabit: Record<string, number> = {};
  for (const h of HABITS) byHabit[h.key] = week.filter((d) => d.hasData && d.habits[h.key]?.done).length;
  const most = Object.entries(byHabit).sort((a, b) => b[1] - a[1])[0];
  const newAch = await db.userAchievement.findMany({ where: { userId: ctx.userId, unlockedAt: { gte: new Date(weekStart + 'T00:00:00Z'), lte: new Date(addDays(end, 1) + 'T00:00:00Z') } }, include: { achievement: true } });
  const doneCh = await db.userChallenge.findMany({ where: { userId: ctx.userId, status: { in: ['completed', 'collected'] }, completedAt: { gte: new Date(weekStart + 'T00:00:00Z'), lte: new Date(addDays(end, 1) + 'T00:00:00Z') } }, include: { challenge: true } });

  return {
    weekStart, weekEnd: end, daysCovered: days.length, isMinor: ctx.isMinor,
    nutrition: {
      mealsLogged: data.entries.length,
      daysLogged: new Set(data.entries.map((e) => e.date)).size,
      byCategory: Object.fromEntries(['breakfast', 'lunch', 'dinner', 'snack', 'dessert', 'beverage', 'other'].map((c) => [c, cat(c).length])),
      breakfastDays: daysWith('breakfast'), lunchDays: daysWith('lunch'), dinnerDays: daysWith('dinner'),
      distinctFoods: new Set(items.map((i) => i.name.toLowerCase())).size,
      fruitServings: items.filter((i) => g(i).includes('fruit')).length,
      vegServings: items.filter((i) => g(i).includes('vegetable')).length,
      scoreAvg: scored.length ? Math.round(scored.reduce((s, x) => s + x.score, 0) / scored.length) : null,
      scoreBest: scored.length ? scored.reduce((a, b) => (b.score > a.score ? b : a)) : null,
      scoreByDay,
    },
    hydration: {
      goalMl: goal, daysLogged: waterDays.length,
      avgMl: waterDays.length ? Math.round(waterDays.reduce((s, d) => s + (water.get(d) ?? 0), 0) / waterDays.length) : null,
      daysGoalMet: days.filter((d) => (water.get(d) ?? 0) >= goal).length,
      byDay: days.map((d) => ({ date: d, ml: water.get(d) ?? 0 })),
    },
    fitness: {
      workouts: data.workouts.length,
      minutes: data.workouts.reduce((s, w) => s + w.durationMin, 0),
      types,
      activeDays: new Set(data.workouts.map((w) => w.date)).size,
      restDays: days.length - new Set(data.workouts.map((w) => w.date)).size,
      byDay: days.map((d) => ({ date: d, minutes: data.workouts.filter((w) => w.date === d).reduce((s, w) => s + w.durationMin, 0) })),
      avgSteps: (() => { const s = data.activity.filter((a) => a.steps); return s.length ? Math.round(s.reduce((x, a) => x + (a.steps ?? 0), 0) / s.length) : null; })(),
    },
    habits: {
      current: st.current, longest: st.longest,
      avgPct: week.length ? Math.round(week.reduce((s, d) => s + d.pct, 0) / week.length) : 0,
      byHabit, mostConsistent: most && most[1] > 0 ? HABITS.find((h) => h.key === most[0])?.label ?? null : null,
      daysWithData: week.filter((d) => d.hasData).length,
    },
    achievements: newAch.map((a) => ({ id: a.achievementId, name: a.achievement.name, icon: a.achievement.icon })),
    challenges: doneCh.map((c) => c.challenge.name),
  };
}

function ruleBasedAI(d: ReportData): ReportAI {
  const pos: string[] = [];
  const imp: string[] = [];
  const sug: string[] = [];
  const n = d.nutrition;
  if (n.mealsLogged >= 10) pos.push(`You logged ${n.mealsLogged} meals and snacks — that’s a clear picture of your week.`);
  if (n.fruitServings + n.vegServings >= 14) pos.push(`You logged ${n.fruitServings + n.vegServings} servings of fruits and vegetables.`);
  if (n.scoreAvg !== null && n.scoreAvg >= 70) pos.push(`Your average nutrition score was ${n.scoreAvg}/100.`);
  if (d.hydration.daysGoalMet >= 3) pos.push(`You reached your water goal on ${d.hydration.daysGoalMet} days.`);
  if (d.fitness.workouts >= 2) pos.push(`You completed ${d.fitness.workouts} workouts (${d.fitness.minutes} minutes in total).`);
  if (d.habits.current >= 3) pos.push(`You’re on a ${d.habits.current}-day habit streak.`);
  if (d.achievements.length) pos.push(`You earned ${d.achievements.length} new badge${d.achievements.length > 1 ? 's' : ''}.`);
  if (!pos.length) pos.push('You opened your Weekly Review — reflecting is the first step to building habits.');
  if (n.mealsLogged === 0) imp.push('No meals were logged this week, so food insights are unavailable. Logging even one meal a day helps.');
  else if (n.breakfastDays < Math.min(4, d.daysCovered)) imp.push(`Breakfast was logged on ${n.breakfastDays} day${n.breakfastDays === 1 ? '' : 's'} — a quick morning option could help your energy.`);
  if (n.mealsLogged > 0 && n.vegServings < 7) imp.push('Vegetables showed up less often — aim to add them to one more meal each day.');
  if (d.hydration.daysLogged === 0) imp.push('No water was logged this week, so hydration data is unavailable.');
  else if (d.hydration.daysGoalMet < 3) imp.push('Hydration fell short of your goal on most days.');
  if (d.fitness.workouts === 0) imp.push('No workouts were logged this week (if you trained, logging it keeps your stats accurate).');
  sug.push('Prep one make-ahead lunch on Sunday to make busy days easier.');
  sug.push('Keep a water bottle where you can see it and refill it at each meal.');
  sug.push(d.fitness.workouts < 2 ? 'Schedule two short sessions in your calendar like any other appointment.' : 'Add a 10-minute mobility routine after one workout to support recovery.');
  if (n.fruitServings < 7) sug.splice(1, 0, 'Add a piece of fruit to your breakfast or afternoon snack.');
  return { positives: pos.slice(0, 3), improvements: imp.slice(0, 2).length ? imp.slice(0, 2) : ['Keep building on this week — consistency matters more than perfection.'], suggestions: sug.slice(0, 3), motivation: d.habits.current >= 7 ? 'Your consistency is paying off — keep showing up for yourself.' : 'Small steps add up. Next week is a fresh opportunity.' };
}

async function aiRecommendations(ctx: UserCtx, d: ReportData): Promise<ReportAI> {
  return structured<ReportAI>({
    system: systemPrompt(ctx, 'You write the user’s friendly weekly progress review for a nutrition & fitness app.'),
    content: `Here is the user's ACTUAL logged data for the week ${d.weekStart} to ${d.weekEnd} (${d.daysCovered} days covered). Values of null or 0 days logged mean the information was NOT logged — say it is unavailable; never assume what happened.
${JSON.stringify({ nutrition: { ...d.nutrition, scoreByDay: undefined }, hydration: { ...d.hydration, byDay: undefined }, fitness: { ...d.fitness, byDay: undefined }, habits: d.habits, achievements: d.achievements.map((a) => a.name), challenges: d.challenges })}
Write exactly 3 positives, 2 improvement areas (kind, non-judgmental), 3 realistic suggestions for next week tailored to their schedule and preferences, and one short motivational message. Base every statement on the data. No calorie numbers${ctx.isMinor ? ', no weight topics' : ''}. Never suggest restriction, skipping meals or compensatory exercise.`,
    tool: {
      name: 'weekly_review', description: 'Return the weekly review recommendations',
      input_schema: { type: 'object', properties: { positives: { type: 'array', items: { type: 'string' } }, improvements: { type: 'array', items: { type: 'string' } }, suggestions: { type: 'array', items: { type: 'string' } }, motivation: { type: 'string' } }, required: ['positives', 'improvements', 'suggestions', 'motivation'] },
    },
    maxTokens: 1200,
  });
}

/** Weekly Review is generated each Sunday (in the user's time zone) and finalised once the week ends. */
export async function getReport(ctx: UserCtx, weekStart: string, opts: { force?: boolean; useAI?: boolean } = {}) {
  const end = addDays(weekStart, 6);
  const existing = await db.weeklyReport.findUnique({ where: { userId_weekStart: { userId: ctx.userId, weekStart } } });
  const ended = end < ctx.today;
  if (existing && (existing.final || (!opts.force && !ended))) return existing;
  if (!existing && !ended && ctx.today !== end && !opts.force) return null;
  const data = await computeWeek(ctx, weekStart);
  let ai = ruleBasedAI(data);
  let aiGenerated = false;
  if (opts.useAI !== false && aiConfigured() && ctx.aiConsent) {
    try {
      ai = await aiRecommendations(ctx, data);
      aiGenerated = true;
    } catch (e) {
      console.error('weekly review AI failed, using rule-based summary', e);
    }
  }
  const saved = await db.weeklyReport.upsert({
    where: { userId_weekStart: { userId: ctx.userId, weekStart } },
    create: { userId: ctx.userId, weekStart, data: JSON.stringify(data), ai: JSON.stringify(ai), aiGenerated, final: ended },
    update: { data: JSON.stringify(data), ai: JSON.stringify(ai), aiGenerated, final: ended, generatedAt: new Date() },
  });
  if (!existing) {
    await notify(ctx.userId, 'report', 'Your Weekly Review is ready', `Week of ${fmtDate(weekStart)} — see your highlights and next steps.`, `/reports?week=${weekStart}`);
    await unlock(ctx.userId, 'weekly_review');
  }
  return saved;
}

/** Called on dashboard/report loads: generates last week's review (and this week's on Sunday). */
export async function autoGenerate(ctx: UserCtx) {
  const thisWeek = weekStartOf(ctx.today);
  const lastWeek = addDays(thisWeek, -7);
  const user = await db.user.findUnique({ where: { id: ctx.userId }, select: { createdAt: true } });
  const joined = user ? user.createdAt.toISOString().slice(0, 10) : ctx.today;
  if (addDays(lastWeek, 6) >= joined) await getReport(ctx, lastWeek);
  if (ctx.today === addDays(thisWeek, 6)) await getReport(ctx, thisWeek);
}
