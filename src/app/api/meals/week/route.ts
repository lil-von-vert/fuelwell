import { z } from 'zod';
import { body, json, q, withCtx } from '@/lib/api';
import { generateWeek } from '@/lib/nutrition/planner';
import { dayView } from '@/lib/meals-view';
import { syncWeekList } from '@/lib/grocery';
import { addDays, dateRange, weekStartOf } from '@/lib/shared/dates';

export const GET = withCtx(async (req, ctx) => {
  const start = weekStartOf(q(req, 'date') ?? ctx.today);
  if (addDays(start, 6) >= ctx.today) await generateWeek(ctx, start, false);
  const days = [];
  for (const d of dateRange(start, addDays(start, 6))) days.push(await dayView(ctx, d));
  return json({ weekStart: start, today: ctx.today, days, isMinor: ctx.isMinor });
});

export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ date: z.string(), overwrite: z.boolean().optional() }));
  await generateWeek(ctx, d.date, d.overwrite ?? false);
  await syncWeekList(ctx, d.date);
  return json({ ok: true });
});
