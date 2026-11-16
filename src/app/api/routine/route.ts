import { z } from 'zod';
import { db, parseJson } from '@/lib/db';
import { body, json, q, withCtx } from '@/lib/api';
import { hmToMin, minToHm, weekdayOf } from '@/lib/shared/dates';
import { ensureDay, trainingFor } from '@/lib/nutrition/planner';
import { dayView } from '@/lib/meals-view';
import { getWeekPlan } from '@/lib/fitness';
import { hydrationGoalForDay } from '@/lib/nutrition/targets';
import { fmtWater } from '@/lib/shared/units';

type Item = { id: string; time: string; label: string; kind: string; detail?: string; link?: string; editable: boolean; custom?: boolean; days?: number[] };
type Override = { id: string; time?: string; label?: string; hidden?: boolean; custom?: boolean; kind?: string; days?: number[] };

export const GET = withCtx(async (req, ctx) => {
  const date = q(req, 'date') ?? ctx.today;
  const wd = weekdayOf(date);
  const s = ctx.schedule;
  await ensureDay(ctx, date);
  const meals = await dayView(ctx, date);
  const wplan = await getWeekPlan(ctx, date);
  const workout = wplan.days.find((d) => d.date === date);
  const t = trainingFor(ctx, wd);
  const items: Item[] = [];
  items.push({ id: 'wake', time: s.wakeTime, label: 'Wake up', kind: 'sleep', detail: 'Start with a glass of water.', editable: true });
  const work = s.workDays.includes(wd) && s.occupation !== 'neither' && s.startTime;
  if (work) {
    const what = s.occupation === 'school' ? 'School' : s.occupation === 'both' ? 'School / work' : 'Work';
    items.push({ id: 'work-start', time: s.startTime!, label: `${what} starts`, kind: 'commitment', editable: true });
    if (s.endTime) items.push({ id: 'work-end', time: s.endTime, label: `${what} ends`, kind: 'commitment', editable: true });
  }
  const mealTime: Record<string, string> = { breakfast: s.breakfastTime, lunch: s.lunchTime, dinner: s.dinnerTime };
  const lunch = hmToMin(s.lunchTime) ?? 750;
  const dinner = hmToMin(s.dinnerTime) ?? 1110;
  const ex = hmToMin(t.time ?? s.exerciseTime);
  const snackT = t.training && ex !== null && ex > lunch && ex < dinner + 60 ? Math.max(lunch + 60, ex - 90) : Math.round((lunch + dinner) / 2);
  meals.items.forEach((m, i) => {
    const time = m.slot === 'snack' ? minToHm(snackT + (i > 3 ? -180 : 0)) : mealTime[m.slot];
    items.push({ id: `meal-${m.slot}${i > 3 ? '-2' : ''}`, time, label: m.slot[0].toUpperCase() + m.slot.slice(1), kind: 'meal', detail: m.meal.name, link: '/meals', editable: true });
  });
  for (const [ci, c] of ctx.schedule.commitments.entries()) {
    if (!c.days.includes(wd)) continue;
    items.push({ id: `commit-${ci}`, time: c.start, label: c.label, kind: c.kind === 'sport' || c.kind === 'training' ? 'workout' : 'commitment', detail: `Until ${c.end}`, editable: false });
  }
  if (workout && workout.kind !== 'rest' && workout.kind !== 'sport') {
    const time = workout.time ?? s.exerciseTime ?? '17:30';
    items.push({ id: 'workout', time, label: workout.title, kind: 'workout', detail: `${workout.duration} min · ${workout.difficulty}`, link: '/activity', editable: true });
  } else if (workout?.kind === 'rest') {
    items.push({ id: 'recovery', time: minToHm((hmToMin(s.wakeTime) ?? 420) + 180), label: 'Rest day: light movement', kind: 'workout', detail: 'Optional easy walk or stretching', link: '/activity', editable: true });
  }
  const wake = hmToMin(s.wakeTime) ?? 420;
  const sleep = hmToMin(s.sleepTime) ?? 1380;
  const goal = hydrationGoalForDay(ctx, workout && workout.kind !== 'rest' && workout.kind !== 'mobility' ? workout.duration : 0);
  const checks = Math.max(2, Math.min(5, Math.floor((sleep - 60 - (wake + 90)) / Math.max(120, ctx.settings.hydrationIntervalMin))));
  const step = Math.floor((sleep - 60 - (wake + 90)) / checks);
  for (let i = 0; i <= checks; i++) {
    const at = Math.round((wake + 90 + step * i) / 15) * 15;
    items.push({ id: `water-${i}`, time: minToHm(at), label: 'Hydration check-in', kind: 'water', detail: `Aim for about ${fmtWater(Math.round(goal / (checks + 1) / 50) * 50, ctx.units.water)}`, link: '/hydration', editable: true });
  }
  for (const e of meals.info.events) items.push({ id: `event-${e.id}`, time: e.mealSlot === 'breakfast' ? s.breakfastTime : e.mealSlot === 'lunch' ? s.lunchTime : e.mealSlot === 'all_day' ? s.wakeTime : s.dinnerTime, label: e.name, kind: 'event', link: '/events', editable: false });
  items.push({ id: 'bedprep', time: minToHm(sleep - 30), label: 'Prepare for bed', kind: 'sleep', detail: 'Screens off, lights low', editable: true });
  items.push({ id: 'sleep', time: s.sleepTime, label: 'Sleep', kind: 'sleep', detail: `${ctx.age < 18 ? '8–10' : '7–9'} hours recommended`, editable: true });

  const settings = await db.userSettings.findUnique({ where: { userId: ctx.userId } });
  const overrides = parseJson<Override[]>(settings?.routineOverrides, []);
  const out: (Item & { edited?: boolean })[] = [];
  for (const it of items) {
    const o = overrides.find((x) => x.id === it.id);
    if (o?.hidden) continue;
    out.push(o ? { ...it, time: o.time ?? it.time, label: o.label ?? it.label, edited: true } : it);
  }
  for (const o of overrides.filter((x) => x.custom && x.time && x.label && (!x.days || x.days.includes(wd)))) out.push({ id: o.id, time: o.time!, label: o.label!, kind: o.kind ?? 'custom', editable: true, custom: true, days: o.days });
  out.sort((a, b) => a.time.localeCompare(b.time));
  return json({ date, today: ctx.today, nowHM: ctx.nowHM, items: out, hidden: overrides.filter((o) => o.hidden).map((o) => o.id), dayType: meals.info.dayType });
});

// PUT { id, time?, label?, hidden? } edits/hides an item; { custom: { label, time, days } } adds one; { remove: id } removes a custom item; { reset: true } clears edits
export const PUT = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({
    id: z.string().max(60).optional(), time: z.string().regex(/^\d{2}:\d{2}$/).optional(), label: z.string().trim().min(1).max(80).optional(), hidden: z.boolean().optional(),
    custom: z.object({ label: z.string().trim().min(1).max(80), time: z.string().regex(/^\d{2}:\d{2}$/), days: z.array(z.number().int().min(0).max(6)).optional() }).optional(),
    remove: z.string().optional(), reset: z.boolean().optional(),
  }));
  const settings = await db.userSettings.upsert({ where: { userId: ctx.userId }, create: { userId: ctx.userId }, update: {} });
  let overrides = parseJson<Override[]>(settings.routineOverrides, []);
  if (d.reset) overrides = [];
  if (d.remove) overrides = overrides.filter((o) => o.id !== d.remove);
  if (d.custom) overrides.push({ id: `custom-${Date.now().toString(36)}`, custom: true, kind: 'custom', ...d.custom });
  if (d.id) {
    const o = overrides.find((x) => x.id === d.id);
    if (o) Object.assign(o, { ...(d.time ? { time: d.time } : {}), ...(d.label ? { label: d.label } : {}), ...(d.hidden !== undefined ? { hidden: d.hidden } : {}) });
    else overrides.push({ id: d.id, time: d.time, label: d.label, hidden: d.hidden });
  }
  await db.userSettings.update({ where: { userId: ctx.userId }, data: { routineOverrides: JSON.stringify(overrides.slice(0, 100)) } });
  return json({ ok: true });
});
