import 'server-only';
import { db, parseJson } from './db';
import type { UserCtx } from './context';
import { addDays, dateRange, monthStartOf, weekStartOf } from './shared/dates';
import type { Group } from './shared/foods';
import { habitDays, loadRange, streaks, waterByDate } from './tracking';
import { hydrationBase } from './nutrition/targets';

// ───────────────────────── Notifications ─────────────────────────

export async function notify(userId: string, type: string, title: string, body: string, link?: string) {
  return db.notification.create({ data: { userId, type, title, body, link } });
}

// ───────────────────────── Catalogs ─────────────────────────

export const CHALLENGES = [
  { id: 'fruit-variety', name: 'Fruit rainbow', description: 'Eat 5 different fruits in a week.', period: 'weekly', target: 5, metric: 'distinct_fruits', reward: 'fruit_explorer' },
  { id: 'veggie-meals', name: 'Veg at every turn', description: 'Include vegetables in 10 meals this week.', period: 'weekly', target: 10, metric: 'veg_meals', reward: 'veggie_champion' },
  { id: 'hydration-week', name: 'Hydration habit', description: 'Reach your water goal on 5 days this week.', period: 'weekly', target: 5, metric: 'water_days', reward: 'hydration_champion' },
  { id: 'new-recipe', name: 'Try something new', description: 'Cook and log a recipe from your plan you haven’t had before.', period: 'weekly', target: 1, metric: 'new_recipes', reward: 'recipe_explorer' },
  { id: 'planned-workouts', name: 'Show up for yourself', description: 'Complete 3 workouts or sport sessions this week.', period: 'weekly', target: 3, metric: 'workouts', reward: 'workout_consistency' },
  { id: 'sleep-routine', name: 'Sleep routine', description: 'Log enough sleep on 5 nights this week.', period: 'weekly', target: 5, metric: 'sleep_days', reward: 'sleep_champion' },
  { id: 'home-cooking', name: 'Home kitchen', description: 'Prepare 5 meals at home this week.', period: 'weekly', target: 5, metric: 'home_meals', reward: 'home_chef' },
  { id: 'new-activity', name: 'Something different', description: 'Try a sport or activity you haven’t logged in the last 60 days.', period: 'monthly', target: 1, metric: 'new_activity', reward: 'adventurer' },
  { id: 'breakfast-today', name: 'Morning fuel', description: 'Log a breakfast today.', period: 'daily', target: 1, metric: 'breakfast', reward: '' },
  { id: 'water-today', name: 'Hydrate today', description: 'Reach your water goal today.', period: 'daily', target: 1, metric: 'water_days', reward: '' },
  { id: 'veg-today', name: 'Two veggie meals', description: 'Include vegetables in 2 meals today.', period: 'daily', target: 2, metric: 'veg_meals', reward: '' },
  { id: 'fiber-month', name: 'Fiber focus', description: 'Eat a fiber-rich food on 20 days this month.', period: 'monthly', target: 20, metric: 'fiber_days', reward: 'fiber_fan' },
  { id: 'logging-month', name: 'Mindful month', description: 'Log your meals on 20 days this month.', period: 'monthly', target: 20, metric: 'log_days', reward: 'meal_journal_pro' },
] as const;

export const ACHIEVEMENTS = [
  { id: 'first_meal', name: 'First Meal Logged', description: 'Logged your first meal.', icon: 'utensils' },
  { id: 'first_scan', name: 'Snap & Learn', description: 'Analysed a meal with the AI scanner.', icon: 'camera' },
  { id: 'first_workout', name: 'First Workout', description: 'Logged your first workout.', icon: 'dumbbell' },
  { id: 'seven_day', name: 'Seven-Day Consistency', description: 'Reached a 7-day habit streak.', icon: 'flame' },
  { id: 'hydration_first', name: 'Well Watered', description: 'Hit your water goal for the first time.', icon: 'droplet' },
  { id: 'hydration_champion', name: 'Hydration Champion', description: 'Hit your water goal on 5 days in one week.', icon: 'droplets' },
  { id: 'recipe_explorer', name: 'Recipe Explorer', description: 'Logged 10 different recipes.', icon: 'chef' },
  { id: 'workout_consistency', name: 'Workout Consistency', description: 'Logged 10 workouts.', icon: 'trophy' },
  { id: 'meal_planning_master', name: 'Meal Planning Master', description: 'Planned a full week and generated a grocery list.', icon: 'calendar' },
  { id: 'score_80', name: 'Well Balanced', description: 'Earned a nutrition score of 80 or more.', icon: 'star' },
  { id: 'fruit_explorer', name: 'Fruit Explorer', description: 'Completed the fruit rainbow challenge.', icon: 'apple' },
  { id: 'veggie_champion', name: 'Veggie Champion', description: 'Completed the vegetables challenge.', icon: 'leaf' },
  { id: 'sleep_champion', name: 'Sleep Champion', description: 'Completed the sleep routine challenge.', icon: 'moon' },
  { id: 'home_chef', name: 'Home Chef', description: 'Completed the home kitchen challenge.', icon: 'chef' },
  { id: 'adventurer', name: 'Adventurer', description: 'Tried a new activity.', icon: 'compass' },
  { id: 'fiber_fan', name: 'Fiber Fan', description: 'Completed the monthly fiber challenge.', icon: 'wheat' },
  { id: 'meal_journal_pro', name: 'Mindful Logger', description: 'Logged meals on 20 days in a month.', icon: 'book' },
  { id: 'challenger', name: 'Challenger', description: 'Completed 5 challenges.', icon: 'medal' },
  { id: 'weekly_review', name: 'Reflective', description: 'Received your first Weekly Review.', icon: 'chart' },
  { id: 'event_planner', name: 'Social Planner', description: 'Planned for a special event.', icon: 'party' },
] as const;

export async function ensureCatalog() {
  const n = await db.challenge.count();
  if (n < CHALLENGES.length) for (const c of CHALLENGES) await db.challenge.upsert({ where: { id: c.id }, create: { ...c }, update: { ...c } });
  const m = await db.achievement.count();
  if (m < ACHIEVEMENTS.length) for (const a of ACHIEVEMENTS) await db.achievement.upsert({ where: { id: a.id }, create: { ...a }, update: { ...a } });
}

export async function unlock(userId: string, id: string) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) return false;
  await ensureCatalog();
  const exists = await db.userAchievement.findUnique({ where: { userId_achievementId: { userId, achievementId: id } } });
  if (exists) return false;
  await db.userAchievement.create({ data: { userId, achievementId: id } });
  await notify(userId, 'achievement', `Badge unlocked: ${a.name}`, a.description, '/challenges');
  return true;
}

// ───────────────────────── Challenge progress ─────────────────────────

export function periodFor(period: string, today: string) {
  if (period === 'daily') return { start: today, end: today };
  if (period === 'weekly') { const s = weekStartOf(today); return { start: s, end: addDays(s, 6) }; }
  const s = monthStartOf(today);
  const [y, m] = s.split('-').map(Number);
  const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { start: s, end };
}

export async function metricValue(ctx: UserCtx, metric: string, start: string, end: string): Promise<number> {
  const data = await loadRange(ctx.userId, start, end);
  const gs = (i: { groups: string }) => parseJson<Group[]>(i.groups, []);
  switch (metric) {
    case 'distinct_fruits': {
      const names = new Set<string>();
      for (const e of data.entries) for (const i of e.items) if (gs(i).includes('fruit')) names.add(i.name.toLowerCase().replace(/s$/, ''));
      return names.size;
    }
    case 'veg_meals':
      return data.entries.filter((e) => e.items.some((i) => gs(i).includes('vegetable'))).length;
    case 'water_days': {
      const goal = hydrationBase(ctx).ml;
      return [...waterByDate(data.water).values()].filter((v) => v >= goal).length;
    }
    case 'new_recipes': {
      const before = await db.foodEntry.findMany({ where: { userId: ctx.userId, date: { lt: start }, recipeId: { not: null } }, select: { recipeId: true } });
      const old = new Set(before.map((b) => b.recipeId));
      return new Set(data.entries.filter((e) => e.recipeId && !old.has(e.recipeId)).map((e) => e.recipeId)).size;
    }
    case 'workouts':
      return data.workouts.length;
    case 'sleep_days': {
      const target = ctx.age < 18 ? 480 : 420;
      const days = habitDays(ctx, data, start, end);
      return days.filter((d) => d.habits.sleep?.done || (data.activity.find((a) => a.date === d.date)?.sleepMinutes ?? 0) >= target).length;
    }
    case 'home_meals':
      return data.entries.filter((e) => e.homeCooked).length;
    case 'new_activity': {
      const prior = await db.workoutLog.findMany({ where: { userId: ctx.userId, date: { gte: addDays(start, -60), lt: start } }, select: { type: true } });
      const seen = new Set(prior.map((p) => p.type.toLowerCase()));
      return new Set(data.workouts.filter((w) => !seen.has(w.type.toLowerCase())).map((w) => w.type)).size;
    }
    case 'breakfast':
      return data.entries.some((e) => e.category === 'breakfast') ? 1 : 0;
    case 'fiber_days':
      return new Set(data.entries.filter((e) => e.items.some((i) => gs(i).some((g) => ['whole_grain', 'legume', 'nuts_seeds'].includes(g)) || (i.fiber ?? 0) >= 5)).map((e) => e.date)).size;
    case 'log_days':
      return new Set(data.entries.map((e) => e.date)).size;
    default:
      return 0;
  }
}

/** Recompute progress for active challenges; complete, expire and award as needed. */
export async function refreshChallenges(ctx: UserCtx) {
  await ensureCatalog();
  const active = await db.userChallenge.findMany({ where: { userId: ctx.userId, status: 'active' }, include: { challenge: true } });
  for (const uc of active) {
    const end = uc.endDate < ctx.today ? uc.endDate : ctx.today;
    const value = await metricValue(ctx, uc.challenge.metric, uc.startDate, end);
    if (value >= uc.challenge.target) {
      await db.userChallenge.update({ where: { id: uc.id }, data: { progress: uc.challenge.target, status: 'completed', completedAt: new Date() } });
      await notify(ctx.userId, 'challenge', `Challenge complete: ${uc.challenge.name}`, 'Nice work — that’s a real habit in the making.', '/challenges');
      if (uc.challenge.reward) await unlock(ctx.userId, uc.challenge.reward);
    } else if (uc.endDate < ctx.today) {
      await db.userChallenge.update({ where: { id: uc.id }, data: { progress: value, status: 'expired' } });
    } else if (value !== uc.progress) {
      await db.userChallenge.update({ where: { id: uc.id }, data: { progress: value } });
    }
  }
  const done = await db.userChallenge.count({ where: { userId: ctx.userId, status: 'completed' } });
  if (done >= 5) await unlock(ctx.userId, 'challenger');
}

/** Checks achievement rules that depend on accumulated data. Cheap enough to run after writes. */
export async function checkAchievements(ctx: UserCtx) {
  const uid = ctx.userId;
  const [entries, scans, workouts, recipes, score80] = await Promise.all([
    db.foodEntry.count({ where: { userId: uid } }),
    db.foodEntry.count({ where: { userId: uid, source: 'scan' } }),
    db.workoutLog.count({ where: { userId: uid } }),
    db.foodEntry.findMany({ where: { userId: uid, recipeId: { not: null } }, distinct: ['recipeId'], select: { recipeId: true } }),
    db.dailyScore.count({ where: { userId: uid, score: { gte: 80 } } }),
  ]);
  if (entries >= 1) await unlock(uid, 'first_meal');
  if (scans >= 1) await unlock(uid, 'first_scan');
  if (workouts >= 1) await unlock(uid, 'first_workout');
  if (workouts >= 10) await unlock(uid, 'workout_consistency');
  if (recipes.length >= 10) await unlock(uid, 'recipe_explorer');
  if (score80 >= 1) await unlock(uid, 'score_80');

  const start = addDays(ctx.today, -59);
  const data = await loadRange(uid, start, ctx.today);
  const goal = hydrationBase(ctx).ml;
  const water = waterByDate(data.water);
  if ([...water.values()].some((v) => v >= goal)) await unlock(uid, 'hydration_first');
  const wk = weekStartOf(ctx.today);
  const weekDays = dateRange(wk, addDays(wk, 6)).filter((d) => (water.get(d) ?? 0) >= goal).length;
  if (weekDays >= 5) await unlock(uid, 'hydration_champion');
  const days = habitDays(ctx, data, start, ctx.today);
  const s = streaks(days, ctx.today);
  if (s.current >= 7 || s.longest >= 7) await unlock(uid, 'seven_day');
  await refreshChallenges(ctx);
}

export async function afterChange(ctx: UserCtx) {
  try {
    await checkAchievements(ctx);
  } catch (e) {
    console.error('achievement check failed', e);
  }
}
