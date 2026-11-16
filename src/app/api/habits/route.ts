import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { addDays } from '@/lib/shared/dates';
import { encouragement, habitDays, HABITS, loadRange, streaks } from '@/lib/tracking';
import { afterChange } from '@/lib/engagement';
import { HttpError } from '@/lib/auth';

export const GET = withCtx(async (_req, ctx) => {
  const start = addDays(ctx.today, -119);
  const data = await loadRange(ctx.userId, start, ctx.today);
  const days = habitDays(ctx, data, start, ctx.today);
  const st = streaks(days, ctx.today);
  const last7 = days.slice(-7);
  const last30 = days.slice(-30);
  const avg = (xs: typeof days) => Math.round(xs.reduce((s, d) => s + d.pct, 0) / Math.max(1, xs.length));
  const week = avg(last7);
  return json({
    today: days[days.length - 1],
    habits: HABITS,
    current: st.current, longest: st.longest,
    weekPct: week, monthPct: avg(last30),
    activeDays30: last30.filter((d) => d.qualifies).length,
    message: encouragement(st.current, week),
    grid: last30.map((d) => ({ date: d.date, pct: d.pct, qualifies: d.qualifies, restDay: d.restDay })),
  });
});

// POST { date?, habit, completed } — manual check-off (completed=null resets to automatic)
export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), habit: z.enum(['meals', 'water', 'produce', 'workout', 'sleep', 'routine', 'rest_day']), completed: z.boolean().nullable() }));
  const date = d.date ?? ctx.today;
  if (date > ctx.today) throw new HttpError(400, 'Can’t check off future days.');
  if (d.completed === null) await db.habitLog.deleteMany({ where: { userId: ctx.userId, date, habit: d.habit } });
  else await db.habitLog.upsert({ where: { userId_date_habit: { userId: ctx.userId, date, habit: d.habit } }, create: { userId: ctx.userId, date, habit: d.habit, completed: d.completed }, update: { completed: d.completed } });
  await afterChange(ctx);
  return json({ ok: true });
});
