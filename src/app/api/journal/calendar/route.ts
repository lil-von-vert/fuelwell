import { db } from '@/lib/db';
import { json, q, withCtx } from '@/lib/api';

// GET /api/journal/calendar?month=YYYY-MM — per-day counts & scores for the calendar view
export const GET = withCtx(async (req, ctx) => {
  const month = q(req, 'month') ?? ctx.today.slice(0, 7);
  const start = `${month}-01`;
  const end = `${month}-31`;
  const [entries, scores, water] = await Promise.all([
    db.foodEntry.groupBy({ by: ['date'], where: { userId: ctx.userId, date: { gte: start, lte: end } }, _count: { _all: true } }),
    db.dailyScore.findMany({ where: { userId: ctx.userId, date: { gte: start, lte: end } }, select: { date: true, score: true } }),
    db.hydrationLog.groupBy({ by: ['date'], where: { userId: ctx.userId, date: { gte: start, lte: end } }, _sum: { amountMl: true } }),
  ]);
  const days: Record<string, { meals: number; score: number | null; waterMl: number }> = {};
  for (const e of entries) days[e.date] = { meals: e._count._all, score: null, waterMl: 0 };
  for (const s of scores) (days[s.date] ??= { meals: 0, score: null, waterMl: 0 }).score = s.score;
  for (const w of water) (days[w.date] ??= { meals: 0, score: null, waterMl: 0 }).waterMl = w._sum.amountMl ?? 0;
  return json({ month, today: ctx.today, days });
});
