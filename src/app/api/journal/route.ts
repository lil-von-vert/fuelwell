import { db } from '@/lib/db';
import { body, json, q, withCtx } from '@/lib/api';
import { entrySchema, saveEntry } from '@/lib/journal';
import { HttpError } from '@/lib/auth';
import { addDays } from '@/lib/shared/dates';

function shape(ctx: { isMinor: boolean }, e: Awaited<ReturnType<typeof db.foodEntry.findMany>>[number] & { items: Awaited<ReturnType<typeof db.foodItem.findMany>> }) {
  return {
    ...e,
    aiAnalysis: undefined,
    hasAI: !!e.aiAnalysis,
    items: e.items.map((i) => ({ ...i, groups: JSON.parse(i.groups || '[]'), ...(ctx.isMinor ? { calories: null, protein: null, carbs: null, fat: null, fiber: null } : {}) })),
  };
}

// GET /api/journal?date=YYYY-MM-DD  or  ?start=&end=
export const GET = withCtx(async (req, ctx) => {
  const date = q(req, 'date');
  const start = q(req, 'start') ?? date ?? ctx.today;
  const end = q(req, 'end') ?? date ?? ctx.today;
  if (end < start || Date.parse(end) - Date.parse(start) > 400 * 864e5) throw new HttpError(400, 'Invalid range');
  const entries = await db.foodEntry.findMany({ where: { userId: ctx.userId, date: { gte: start, lte: end } }, include: { items: true }, orderBy: [{ date: 'desc' }, { time: 'asc' }] });
  const score = date ? await db.dailyScore.findUnique({ where: { userId_date: { userId: ctx.userId, date } } }) : null;
  return json({
    entries: entries.map((e) => shape(ctx, e)), today: ctx.today, isMinor: ctx.isMinor,
    score: score ? { score: score.score, explanation: score.explanation, breakdown: JSON.parse(score.breakdown) } : null,
    yesterday: addDays(ctx.today, -1),
  });
});

export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, entrySchema);
  if (d.date > addDays(ctx.today, 1)) throw new HttpError(400, 'You can’t log meals for future days.');
  const e = await saveEntry(ctx, d);
  return json({ ok: true, id: e?.id });
});
