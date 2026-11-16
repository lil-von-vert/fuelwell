import { z } from 'zod';
import { body, json, q, withCtx } from '@/lib/api';
import { ensureDay, generateDay } from '@/lib/nutrition/planner';
import { dayView } from '@/lib/meals-view';
import { syncWeekList } from '@/lib/grocery';
import { HttpError } from '@/lib/auth';

const dateRx = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/meals?date=YYYY-MM-DD — the day's plan (generated on first view for today/future days)
export const GET = withCtx(async (req, ctx) => {
  const date = q(req, 'date') ?? ctx.today;
  if (!dateRx.test(date)) throw new HttpError(400, 'Invalid date');
  await ensureDay(ctx, date);
  return json({ ...(await dayView(ctx, date)), today: ctx.today, isMinor: ctx.isMinor });
});

// POST /api/meals { date } — regenerate the day (keeps meals you customised)
export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ date: z.string().regex(dateRx), keepCustomized: z.boolean().optional() }));
  if (d.date < ctx.today) throw new HttpError(400, 'Past days can’t be regenerated — they’re kept as your history.');
  await generateDay(ctx, d.date, { keepCustomized: d.keepCustomized ?? true });
  await syncWeekList(ctx, d.date);
  return json(await dayView(ctx, d.date));
});
