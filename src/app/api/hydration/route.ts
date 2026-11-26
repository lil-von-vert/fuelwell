import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, q, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { addDays, dateRange, weekStartOf } from '@/lib/shared/dates';
import { hydrationBase, hydrationGoalForDay } from '@/lib/nutrition/targets';
import { plannedMinutes } from '@/lib/fitness';
import { refreshScore } from '@/lib/tracking';
import { afterChange } from '@/lib/engagement';

export const GET = withCtx(async (req, ctx) => {
  const date = q(req, 'date') ?? ctx.today;
  const start = addDays(date, -29);
  const logs = await db.hydrationLog.findMany({ where: { userId: ctx.userId, date: { gte: start, lte: date } }, orderBy: { loggedAt: 'asc' } });
  const base = hydrationBase(ctx);
  const goal = hydrationGoalForDay(ctx, await plannedMinutes(ctx, date));
  const byDay = new Map<string, number>();
  for (const l of logs) byDay.set(l.date, (byDay.get(l.date) ?? 0) + l.amountMl);
  const history = dateRange(start, date).map((d) => ({ date: d, ml: byDay.get(d) ?? 0 }));
  const ws = weekStartOf(date);
  const week = dateRange(ws, addDays(ws, 6)).map((d) => ({ date: d, ml: byDay.get(d) ?? 0 }));
  const logged = history.filter((h) => h.ml > 0);
  return json({
    date, today: ctx.today, unit: ctx.units.water, goalMl: goal, baseGoalMl: base.ml, goalNote: base.note + (goal > base.ml ? ' Today’s goal is higher because of your planned training.' : goal < base.ml ? ' Today is a rest or light day, so the goal is a little lower than on training days.' : ''),
    totalMl: byDay.get(date) ?? 0,
    entries: logs.filter((l) => l.date === date).map((l) => ({ id: l.id, amountMl: l.amountMl, loggedAt: l.loggedAt })),
    week, history,
    stats: {
      avg7: Math.round(history.slice(-7).filter((h) => h.ml > 0).reduce((s, h, _, a) => s + h.ml / a.length, 0)),
      avg30: Math.round(logged.reduce((s, h) => s + h.ml, 0) / Math.max(1, logged.length)),
      goalDays7: history.slice(-7).filter((h) => h.ml >= base.ml).length,
      goalDays30: history.filter((h) => h.ml >= base.ml).length,
      daysLogged30: logged.length,
    },
  });
});

export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ amountMl: z.number().int().min(10).max(3000), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }));
  const date = d.date ?? ctx.today;
  if (date > ctx.today) throw new HttpError(400, 'You can’t log water for a future day.');
  const l = await db.hydrationLog.create({ data: { userId: ctx.userId, date, amountMl: d.amountMl } });
  await refreshScore(ctx, date);
  await afterChange(ctx);
  return json({ ok: true, id: l.id });
});

// PUT /api/hydration { totalMl } — set the day's total (used for "remove a glass" and typing your own amount).
// Adds the difference as a new log, or takes it off the most recent logs, so the history stays intact.
export const PUT = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ totalMl: z.number().min(0).max(20000), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }));
  const date = d.date ?? ctx.today;
  if (date > ctx.today) throw new HttpError(400, 'You can’t log water for a future day.');
  const target = Math.round(d.totalMl);
  const logs = await db.hydrationLog.findMany({ where: { userId: ctx.userId, date }, orderBy: { loggedAt: 'desc' } });
  const current = logs.reduce((s, l) => s + l.amountMl, 0);
  if (target > current) {
    await db.hydrationLog.create({ data: { userId: ctx.userId, date, amountMl: target - current } });
  } else if (target < current) {
    let remove = current - target;
    const ops = [];
    for (const l of logs) {
      if (remove <= 0) break;
      if (l.amountMl <= remove) { ops.push(db.hydrationLog.delete({ where: { id: l.id } })); remove -= l.amountMl; }
      else { ops.push(db.hydrationLog.update({ where: { id: l.id }, data: { amountMl: l.amountMl - remove } })); remove = 0; }
    }
    await db.$transaction(ops);
  }
  await refreshScore(ctx, date);
  await afterChange(ctx);
  return json({ ok: true, totalMl: target });
});
