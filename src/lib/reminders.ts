import 'server-only';
import { db, parseJson } from './db';
import type { UserCtx } from './context';
import { addDays, fmtTime, hmToMin, minToHm, weekdayOf } from './shared/dates';
import { trainingFor } from './nutrition/planner';
import { notify } from './engagement';
import { fmtWater } from './shared/units';

type Def = { key: string; category: string; label: string; time: string; days: number[]; enabled: boolean };

const ALL = [0, 1, 2, 3, 4, 5, 6];

/** Reminder defaults derived from the user's schedule. */
export function scheduleDefaults(ctx: UserCtx): Def[] {
  const s = ctx.schedule;
  const exDays = ALL.filter((d) => trainingFor(ctx, d).training);
  const wake = hmToMin(s.wakeTime) ?? 420;
  const sleep = hmToMin(s.sleepTime) ?? 1380;
  const lunch = hmToMin(s.lunchTime) ?? 750;
  const dinner = hmToMin(s.dinnerTime) ?? 1110;
  const ex = hmToMin(s.exerciseTime);
  const snack = ex !== null && ex > lunch && ex < dinner + 60 ? Math.max(lunch + 60, ex - 90) : Math.round((lunch + dinner) / 2);
  return [
    { key: 'breakfast', category: 'meals', label: 'Breakfast time', time: s.breakfastTime, days: ALL, enabled: true },
    { key: 'lunch', category: 'meals', label: 'Lunch time', time: s.lunchTime, days: ALL, enabled: true },
    { key: 'dinner', category: 'meals', label: 'Dinner time', time: s.dinnerTime, days: ALL, enabled: true },
    { key: 'snack', category: 'meals', label: 'Planned snack', time: minToHm(snack), days: ALL, enabled: true },
    { key: 'water', category: 'hydration', label: 'Hydration check-in', time: minToHm(wake + 90), days: ALL, enabled: true },
    { key: 'workout', category: 'fitness', label: 'Upcoming workout', time: minToHm((ex ?? 1050) - 30), days: exDays, enabled: exDays.length > 0 },
    { key: 'recovery', category: 'fitness', label: 'Rest-day recovery', time: minToHm(wake + 180), days: ALL.filter((d) => !exDays.includes(d)), enabled: false },
    { key: 'bedtime', category: 'sleep', label: 'Wind down for bed', time: minToHm(sleep - 30), days: ALL, enabled: true },
    { key: 'grocery', category: 'other', label: 'Grocery shopping', time: '10:00', days: [6], enabled: false },
    { key: 'weekly_report', category: 'other', label: 'Your Weekly Review is ready', time: '18:00', days: [0], enabled: true },
    { key: 'event', category: 'other', label: 'Upcoming special event', time: '18:00', days: ALL, enabled: true },
    { key: 'challenge', category: 'other', label: 'Challenge check-in', time: '19:00', days: ALL, enabled: false },
  ];
}

/** Creates missing reminders and updates schedule-driven ones the user hasn't customised. */
export async function syncReminders(ctx: UserCtx) {
  const defs = scheduleDefaults(ctx);
  const existing = await db.reminder.findMany({ where: { userId: ctx.userId } });
  for (const d of defs) {
    const cur = existing.find((r) => r.key === d.key);
    // upsert with an empty update: safe if two requests create the same reminder at once.
    if (!cur) await db.reminder.upsert({ where: { userId_key: { userId: ctx.userId, key: d.key } }, update: {}, create: { userId: ctx.userId, key: d.key, category: d.category, label: d.label, time: d.time, days: JSON.stringify(d.days), enabled: d.enabled, auto: true } });
    else if (cur.auto) await db.reminder.update({ where: { id: cur.id }, data: { time: d.time, days: JSON.stringify(d.days), label: d.label } });
  }
}

function inQuiet(nowMin: number, qs: string, qe: string) {
  const s = hmToMin(qs);
  const e = hmToMin(qe);
  if (s === null || e === null || s === e) return false;
  return s < e ? nowMin >= s && nowMin < e : nowMin >= s || nowMin < e;
}

/**
 * Fires reminders that are due for "now" in the user's time zone. Called by the
 * in-app notification runner (every minute while the app is open). Each reminder
 * fires at most once per scheduled slot, respects quiet hours and a daily cap.
 */
export async function fireDue(ctx: UserCtx) {
  if (!ctx.settings.inApp && !ctx.settings.browser) return [];
  const now = hmToMin(ctx.nowHM)!;
  const today = ctx.today;
  const wd = weekdayOf(today);
  if (inQuiet(now, ctx.settings.quietStart, ctx.settings.quietEnd)) return [];
  const firedToday = await db.notification.count({ where: { userId: ctx.userId, type: 'reminder', createdAt: { gte: new Date(Date.now() - (now + 1) * 60000) } } });
  let budget = Math.max(0, ctx.settings.maxPerDay - firedToday);
  if (!budget) return [];
  const reminders = await db.reminder.findMany({ where: { userId: ctx.userId, enabled: true } });
  const out: { title: string; body: string; link?: string }[] = [];

  for (const r of reminders) {
    if (!budget) break;
    const days = parseJson<number[]>(r.days, ALL);
    if (!days.includes(wd)) continue;
    const base = hmToMin(r.time);
    if (base === null) continue;
    // Water: repeat every N minutes from the start time until 60 min before bedtime.
    let slot: number | null = null;
    if (r.key === 'water') {
      const end = (hmToMin(ctx.schedule.sleepTime) ?? 1380) - 60;
      const step = Math.max(60, ctx.settings.hydrationIntervalMin);
      for (let t = base; t <= Math.min(end, now); t += step) if (now - t < 30) slot = t;
    } else if (now >= base && now - base < 30) slot = base;
    if (slot === null) continue;
    const stamp = `${today} ${minToHm(slot)}`;
    if (r.lastFiredAt === stamp) continue;

    const msg = await message(ctx, r.key, r.label, today);
    if (!msg) {
      await db.reminder.update({ where: { id: r.id }, data: { lastFiredAt: stamp } });
      continue;
    }
    await db.reminder.update({ where: { id: r.id }, data: { lastFiredAt: stamp } });
    await notify(ctx.userId, 'reminder', msg.title, msg.body, msg.link);
    out.push(msg);
    budget--;
  }
  return out;
}

async function message(ctx: UserCtx, key: string, label: string, today: string): Promise<{ title: string; body: string; link?: string } | null> {
  const plan = await db.mealPlan.findUnique({ where: { userId_date: { userId: ctx.userId, date: today } }, include: { items: true } });
  const mealName = (slot: string) => {
    const it = plan?.items.find((i) => i.slot === slot);
    return it ? parseJson<{ name: string }>(it.meal, { name: '' }).name : null;
  };
  switch (key) {
    case 'breakfast': case 'lunch': case 'dinner': case 'snack': {
      const logged = await db.foodEntry.count({ where: { userId: ctx.userId, date: today, category: key } });
      if (logged) return null;
      const m = mealName(key);
      return { title: label, body: m ? `On your plan: ${m}. Tap to view or log it.` : 'Time to eat — log your meal when you’re done.', link: '/meals' };
    }
    case 'water': {
      const sum = await db.hydrationLog.aggregate({ where: { userId: ctx.userId, date: today }, _sum: { amountMl: true } });
      return { title: 'Time for some water', body: `You’ve logged ${fmtWater(sum._sum.amountMl ?? 0, ctx.units.water)} today. A glass now keeps you on track.`, link: '/hydration' };
    }
    case 'workout': {
      const t = trainingFor(ctx, weekdayOf(today));
      if (!t.training) return null;
      return { title: 'Workout coming up', body: `${t.label ?? 'Your session'}${t.time ? ` at ${fmtTime(t.time)}` : ''}. Have a snack and some water ready.`, link: '/activity' };
    }
    case 'recovery':
      return { title: 'Rest day', body: 'Recovery is part of training — try an easy walk or a few minutes of stretching.', link: '/activity' };
    case 'bedtime':
      return { title: 'Wind down', body: `Bedtime is ${fmtTime(ctx.schedule.sleepTime)}. Dim the screens and get ready for good sleep.` };
    case 'grocery':
      return { title: 'Grocery day', body: 'Your list is built from this week’s meal plan.', link: '/grocery' };
    case 'weekly_report':
      return { title: 'Your Weekly Review is ready', body: 'See what went well this week and ideas for next week.', link: '/reports' };
    case 'event': {
      const ev = await db.specialEvent.findFirst({ where: { userId: ctx.userId, date: addDays(today, 1) } });
      return ev ? { title: `Tomorrow: ${ev.name}`, body: 'Your event tips are ready — enjoy it, no need to change your other meals.', link: '/events' } : null;
    }
    case 'challenge': {
      const n = await db.userChallenge.count({ where: { userId: ctx.userId, status: 'active' } });
      return n ? { title: 'Challenge check-in', body: `You have ${n} active challenge${n > 1 ? 's' : ''}. Take a look at your progress.`, link: '/challenges' } : null;
    }
    default:
      return { title: label, body: '' };
  }
}

/** Upcoming reminders for today (for the dashboard). */
export async function upcomingToday(ctx: UserCtx) {
  const now = hmToMin(ctx.nowHM)!;
  const wd = weekdayOf(ctx.today);
  const rs = await db.reminder.findMany({ where: { userId: ctx.userId, enabled: true } });
  return rs
    .filter((r) => parseJson<number[]>(r.days, ALL).includes(wd) && (hmToMin(r.time) ?? 0) >= now && r.key !== 'event' && r.key !== 'challenge')
    .sort((a, b) => a.time.localeCompare(b.time))
    .slice(0, 4)
    .map((r) => ({ key: r.key, label: r.label, time: r.time, category: r.category }));
}

type Planned = { date: string; time: string; title: string; body: string; link?: string };

/**
 * Reminders for the next `days` days, for the phone app to schedule as local notifications.
 * Same rules as fireDue (chosen days, water interval until an hour before bed, quiet hours,
 * daily cap); the text doesn't depend on what gets logged later, because it is decided now.
 */
export async function plannedReminders(ctx: UserCtx, days = 7): Promise<Planned[]> {
  const reminders = await db.reminder.findMany({ where: { userId: ctx.userId, enabled: true } });
  const last = addDays(ctx.today, days - 1);
  const [plans, events, activeChallenges] = await Promise.all([
    db.mealPlan.findMany({ where: { userId: ctx.userId, date: { gte: ctx.today, lte: last } }, include: { items: true } }),
    db.specialEvent.findMany({ where: { userId: ctx.userId, date: { gt: ctx.today, lte: addDays(last, 1) } } }),
    db.userChallenge.count({ where: { userId: ctx.userId, status: 'active' } }),
  ]);
  const nowMin = hmToMin(ctx.nowHM) ?? 0;
  const out: Planned[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(ctx.today, i);
    const wd = weekdayOf(date);
    const plan = plans.find((p) => p.date === date);
    const day: (Planned & { water: boolean })[] = [];
    for (const r of reminders) {
      if (!parseJson<number[]>(r.days, ALL).includes(wd)) continue;
      const base = hmToMin(r.time);
      if (base === null) continue;
      let slots = [base];
      if (r.key === 'water') {
        const end = (hmToMin(ctx.schedule.sleepTime) ?? 1380) - 60;
        const step = Math.max(60, ctx.settings.hydrationIntervalMin);
        slots = [];
        for (let t = base; t <= end; t += step) slots.push(t);
      }
      let msg: Omit<Planned, 'date' | 'time'> | null = null;
      switch (r.key) {
        case 'breakfast': case 'lunch': case 'dinner': case 'snack': {
          const it = plan?.items.find((x) => x.slot === r.key);
          const name = it ? parseJson<{ name: string }>(it.meal, { name: '' }).name : '';
          msg = { title: r.label, body: name ? `On your plan: ${name}. Tap to view or log it.` : 'Time to eat — log your meal when you’re done.', link: '/meals' };
          break;
        }
        case 'water': msg = { title: 'Time for some water', body: 'A glass now keeps you on track.', link: '/hydration' }; break;
        case 'workout': {
          const t = trainingFor(ctx, wd);
          if (t.training) msg = { title: 'Workout coming up', body: `${t.label ?? 'Your session'}${t.time ? ` at ${fmtTime(t.time)}` : ''}. Have a snack and some water ready.`, link: '/activity' };
          break;
        }
        case 'recovery': msg = { title: 'Rest day', body: 'Recovery is part of training — try an easy walk or a few minutes of stretching.', link: '/activity' }; break;
        case 'bedtime': msg = { title: 'Wind down', body: `Bedtime is ${fmtTime(ctx.schedule.sleepTime)}. Dim the screens and get ready for good sleep.` }; break;
        case 'grocery': msg = { title: 'Grocery day', body: 'Your list is built from this week’s meal plan.', link: '/grocery' }; break;
        case 'weekly_report': msg = { title: 'Your Weekly Review is ready', body: 'See what went well this week and ideas for next week.', link: '/reports' }; break;
        case 'event': {
          const ev = events.find((e) => e.date === addDays(date, 1));
          if (ev) msg = { title: `Tomorrow: ${ev.name}`, body: 'Your event tips are ready — enjoy it, no need to change your other meals.', link: '/events' };
          break;
        }
        case 'challenge':
          if (activeChallenges) msg = { title: 'Challenge check-in', body: `You have ${activeChallenges} active challenge${activeChallenges > 1 ? 's' : ''}. Take a look at your progress.`, link: '/challenges' };
          break;
        default: msg = { title: r.label, body: '' };
      }
      if (!msg) continue;
      for (const t of slots) {
        if (i === 0 && t <= nowMin) continue;
        if (inQuiet(t, ctx.settings.quietStart, ctx.settings.quietEnd)) continue;
        day.push({ date, time: minToHm(t), ...msg, water: r.key === 'water' });
      }
    }
    // Daily limit: keep meals, workouts, bedtime and the rest first; water check-ins fill what's left.
    const kept = [...day.filter((d) => !d.water), ...day.filter((d) => d.water)].slice(0, ctx.settings.maxPerDay);
    kept.sort((a, b) => a.time.localeCompare(b.time));
    out.push(...kept.map(({ water: _w, ...p }) => p));
  }
  return out;
}
