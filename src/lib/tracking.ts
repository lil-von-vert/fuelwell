import 'server-only';
import { db, parseJson } from './db';
import type { UserCtx } from './context';
import { addDays, dateRange, weekdayOf } from './shared/dates';
import { FIBER_GROUPS, type Group } from './shared/foods';
import { hydrationBase } from './nutrition/targets';
import { trainingFor } from './nutrition/planner';

// ───────────────────────── Range loader ─────────────────────────

export async function loadRange(userId: string, start: string, end: string) {
  const [entries, water, workouts, activity, habits, scores] = await Promise.all([
    db.foodEntry.findMany({ where: { userId, date: { gte: start, lte: end } }, include: { items: true }, orderBy: [{ date: 'asc' }, { time: 'asc' }] }),
    db.hydrationLog.findMany({ where: { userId, date: { gte: start, lte: end } } }),
    db.workoutLog.findMany({ where: { userId, date: { gte: start, lte: end } } }),
    db.activityDay.findMany({ where: { userId, date: { gte: start, lte: end } } }),
    db.habitLog.findMany({ where: { userId, date: { gte: start, lte: end } } }),
    db.dailyScore.findMany({ where: { userId, date: { gte: start, lte: end } } }),
  ]);
  return { entries, water, workouts, activity, habits, scores };
}
type RangeData = Awaited<ReturnType<typeof loadRange>>;

export function waterByDate(water: RangeData['water']) {
  const m = new Map<string, number>();
  for (const w of water) m.set(w.date, (m.get(w.date) ?? 0) + w.amountMl);
  return m;
}

// ───────────────────────── Nutrition score ─────────────────────────

export type ScoreBreakdown = { key: string; label: string; points: number; max: number; detail: string }[];

const SCORED_GROUPS: Group[] = ['fruit', 'vegetable', 'whole_grain', 'protein', 'dairy', 'legume', 'nuts_seeds', 'healthy_fat'];

export function computeScore(entries: RangeData['entries'], waterMl: number, goalMl: number) {
  if (!entries.length) return null;
  const itemGroups = entries.flatMap((e) => e.items.map((i) => ({ cat: e.category, groups: parseJson<Group[]>(i.groups, []), fiber: i.fiber })));
  const all = new Set(itemGroups.flatMap((i) => i.groups).filter((g) => SCORED_GROUPS.includes(g)));
  const produce = itemGroups.filter((i) => i.groups.includes('fruit')).length + itemGroups.filter((i) => i.groups.includes('vegetable')).length;
  const fiberRich = itemGroups.filter((i) => i.groups.some((g) => g === 'whole_grain' || g === 'legume' || g === 'nuts_seeds') || (i.fiber ?? 0) >= 5).length;
  const mains = entries.filter((e) => ['breakfast', 'lunch', 'dinner'].includes(e.category));
  const balanced = mains.filter((e) => {
    const g = new Set(e.items.flatMap((i) => parseJson<Group[]>(i.groups, [])));
    const hasProtein = g.has('protein') || g.has('legume') || g.has('dairy');
    const hasCarb = g.has('whole_grain') || g.has('grain') || g.has('fruit') || g.has('legume');
    const hasPlant = g.has('vegetable') || g.has('fruit');
    return hasProtein && hasCarb && hasPlant;
  }).length;
  const proteinEntries = entries.filter((e) => e.items.some((i) => { const g = parseJson<Group[]>(i.groups, []); return g.includes('protein') || g.includes('legume'); })).length;
  const occasions = new Set(entries.filter((e) => e.category !== 'beverage').map((e) => e.category)).size;
  const mainSlots = new Set(mains.map((e) => e.category)).size;

  const pts = (v: number, max: number) => Math.max(0, Math.min(max, Math.round(v)));
  const b: ScoreBreakdown = [
    { key: 'variety', label: 'Food-group variety', max: 20, points: pts(all.size * 3.5, 20), detail: `${all.size} of 8 food groups` },
    { key: 'produce', label: 'Fruits & vegetables', max: 20, points: pts(produce * 4, 20), detail: `${produce} serving${produce === 1 ? '' : 's'} of produce logged` },
    { key: 'fiber', label: 'Fiber-rich choices', max: 15, points: pts(fiberRich * 5, 15), detail: `${fiberRich} fiber-rich food${fiberRich === 1 ? '' : 's'}` },
    { key: 'balanced', label: 'Balanced meals', max: 15, points: pts(balanced * 5, 15), detail: `${balanced} meal${balanced === 1 ? '' : 's'} with protein, carbs & produce` },
    { key: 'protein', label: 'Protein sources', max: 10, points: proteinEntries >= 3 ? 10 : proteinEntries === 2 ? 7 : proteinEntries === 1 ? 4 : 0, detail: `Protein in ${proteinEntries} meal${proteinEntries === 1 ? '' : 's'}/snacks` },
    { key: 'hydration', label: 'Hydration', max: 10, points: pts(goalMl ? (waterMl / goalMl) * 10 : 0, 10), detail: `${Math.round(goalMl ? (waterMl / goalMl) * 100 : 0)}% of your water goal` },
    { key: 'consistency', label: 'Regular meals', max: 10, points: mainSlots >= 3 ? 10 : occasions >= 3 ? 8 : occasions === 2 ? 6 : 3, detail: `${occasions} eating occasion${occasions === 1 ? '' : 's'} logged` },
  ];
  const score = b.reduce((s, x) => s + x.points, 0);

  const strengths = b.filter((x) => x.points / x.max >= 0.75).map((x) => x.key);
  const msg: Record<string, string> = {
    variety: 'you included a wide variety of food groups',
    produce: 'you ate plenty of fruits and vegetables',
    fiber: 'you chose several fiber-rich foods',
    balanced: 'your meals were well balanced',
    protein: 'you spread protein across the day',
    hydration: 'you stayed well hydrated',
    consistency: 'you kept a regular meal rhythm',
  };
  const tips: Record<string, string> = {
    variety: 'Try adding a food group you missed today — for example beans, nuts or dairy.',
    produce: 'Adding a piece of fruit at breakfast or vegetables at lunch would boost your score tomorrow.',
    fiber: 'Swap in a whole grain, beans or lentils to add fiber.',
    balanced: 'Try pairing each main meal with a protein, a carbohydrate and some produce.',
    protein: 'Including a protein source at each meal can help with energy and recovery.',
    hydration: 'Keep a water bottle nearby — small sips add up.',
    consistency: 'Logging each meal gives a fuller picture of your day.',
  };
  const weakest = [...b].sort((x, y) => x.points / x.max - y.points / y.max)[0];
  let explanation = `Your nutrition score today is ${score}/100. `;
  if (strengths.length) explanation += `${capital(listJoin(strengths.slice(0, 3).map((k) => msg[k])))}. `;
  else explanation += 'Every meal you log helps build a clearer picture. ';
  if (weakest && weakest.points / weakest.max < 0.75) explanation += tips[weakest.key];
  else explanation += 'Great balance — keep it up!';
  return { score, breakdown: b, explanation };
}

function listJoin(xs: string[]) {
  if (xs.length <= 1) return xs.join('');
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export async function refreshScore(ctx: UserCtx, date: string) {
  const r = await loadRange(ctx.userId, date, date);
  const goal = hydrationBase(ctx).ml;
  const s = computeScore(r.entries, waterByDate(r.water).get(date) ?? 0, goal);
  if (!s) {
    await db.dailyScore.deleteMany({ where: { userId: ctx.userId, date } });
    return null;
  }
  await db.dailyScore.upsert({
    where: { userId_date: { userId: ctx.userId, date } },
    create: { userId: ctx.userId, date, score: s.score, breakdown: JSON.stringify(s.breakdown), explanation: s.explanation },
    update: { score: s.score, breakdown: JSON.stringify(s.breakdown), explanation: s.explanation },
  });
  return s;
}

// ───────────────────────── Habits & streaks ─────────────────────────

export const HABITS = [
  { key: 'meals', label: 'Log your meals', hint: 'At least 2 meals or snacks logged' },
  { key: 'water', label: 'Reach your water goal', hint: 'Tracked automatically from hydration' },
  { key: 'produce', label: 'Eat fruits & vegetables', hint: '3+ servings of produce' },
  { key: 'workout', label: 'Planned movement', hint: 'Complete a workout — rest days count too' },
  { key: 'sleep', label: 'Get enough sleep', hint: 'Log your sleep or check it off' },
  { key: 'routine', label: 'Follow your routine', hint: 'Meals and bedtime close to plan' },
] as const;

export type DayHabits = { date: string; habits: Record<string, { done: boolean; auto: boolean; note?: string }>; done: number; total: number; pct: number; qualifies: boolean; restDay: boolean; hasData: boolean };

export function habitDays(ctx: UserCtx, data: RangeData, start: string, end: string): DayHabits[] {
  const goal = hydrationBase(ctx).ml;
  const water = waterByDate(data.water);
  const sleepTarget = ctx.age < 18 ? 8 * 60 : 7 * 60;
  return dateRange(start, end).map((date) => {
    const entries = data.entries.filter((e) => e.date === date);
    const produce = entries.flatMap((e) => e.items).filter((i) => { const g = parseJson<Group[]>(i.groups, []); return g.includes('fruit') || g.includes('vegetable'); }).length;
    const workouts = data.workouts.filter((w) => w.date === date);
    const act = data.activity.filter((a) => a.date === date);
    const sleep = Math.max(0, ...act.map((a) => a.sleepMinutes ?? 0));
    const logs = new Map(data.habits.filter((h) => h.date === date).map((h) => [h.habit, h]));
    const restDay = logs.get('rest_day')?.completed ?? false;
    const planned = trainingFor(ctx, weekdayOf(date)).training;
    const auto: Record<string, [boolean, string?]> = {
      meals: [entries.length >= 2],
      water: [(water.get(date) ?? 0) >= goal],
      produce: [produce >= 3],
      workout: [workouts.length > 0 || restDay || !planned, workouts.length ? undefined : restDay || !planned ? 'Rest / recovery day' : undefined],
      sleep: [sleep >= sleepTarget, sleep ? `${Math.floor(sleep / 60)}h ${sleep % 60}m logged` : undefined],
      routine: [false],
    };
    const habits: DayHabits['habits'] = {};
    for (const h of HABITS) {
      const m = logs.get(h.key);
      habits[h.key] = m ? { done: m.completed, auto: false } : { done: auto[h.key][0], auto: true, note: auto[h.key][1] };
    }
    const done = Object.values(habits).filter((x) => x.done).length;
    const hasData = entries.length > 0 || (water.get(date) ?? 0) > 0 || workouts.length > 0 || logs.size > 0 || sleep > 0;
    // Only count the passive "rest day" workout credit if the user engaged with the app that day.
    const effective = hasData ? done : 0;
    return { date, habits, done: effective, total: HABITS.length, pct: Math.round((effective / HABITS.length) * 100), qualifies: hasData && effective >= 3, restDay, hasData };
  });
}

/** Supportive streak: one missed day per rolling week is forgiven, and today never breaks a streak. */
export function streaks(days: DayHabits[], today: string) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const q = (d: string) => byDate.get(d)?.qualifies ?? false;
  let current = 0;
  let lastGrace = '';
  let d = q(today) ? today : addDays(today, -1);
  const earliest = days[0]?.date ?? today;
  while (d >= earliest) {
    if (q(d)) current++;
    else {
      const prev = addDays(d, -1);
      const graceOk = !lastGrace || dateDiff(d, lastGrace) >= 7;
      if (graceOk && q(prev) && current > 0) lastGrace = d;
      else break;
    }
    d = addDays(d, -1);
  }
  let longest = 0;
  let run = 0;
  let grace = '';
  for (const day of days) {
    if (day.qualifies) { run++; longest = Math.max(longest, run); continue; }
    const next = addDays(day.date, 1);
    if (run > 0 && (!grace || dateDiff(grace, day.date) >= 7) && q(next)) { grace = day.date; continue; }
    run = 0;
  }
  return { current, longest: Math.max(longest, current) };
}

function dateDiff(a: string, b: string) {
  return Math.abs(Math.round((Date.parse(a) - Date.parse(b)) / 864e5));
}

export function encouragement(current: number, weekPct: number) {
  if (current >= 14) return `${current} days strong — your consistency is really paying off.`;
  if (current >= 7) return 'Great job staying consistent this week!';
  if (current >= 3) return `${current} days in a row — nice momentum. Keep going!`;
  if (weekPct >= 50) return 'You’re building solid habits this week.';
  if (current > 0) return 'Every day you check in counts. You’ve started a streak!';
  return 'A fresh start — complete 3 habits today to begin a streak. Missed days never erase your progress.';
}

export { FIBER_GROUPS };
