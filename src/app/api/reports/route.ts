import { z } from 'zod';
import { db, parseJson } from '@/lib/db';
import { body, json, q, withCtx } from '@/lib/api';
import { autoGenerate, getReport, type ReportAI, type ReportData } from '@/lib/report';
import { weekStartOf, addDays } from '@/lib/shared/dates';
import { aiConfigured } from '@/lib/ai';

export const GET = withCtx(async (req, ctx) => {
  try { await autoGenerate(ctx); } catch (e) { console.error(e); }
  const week = q(req, 'week');
  const list = await db.weeklyReport.findMany({ where: { userId: ctx.userId }, orderBy: { weekStart: 'desc' }, select: { weekStart: true, final: true, aiGenerated: true, generatedAt: true } });
  const target = week ?? list[0]?.weekStart;
  const r = target ? await db.weeklyReport.findUnique({ where: { userId_weekStart: { userId: ctx.userId, weekStart: target } } }) : null;
  let previous: ReportData | null = null;
  if (r) {
    const p = await db.weeklyReport.findUnique({ where: { userId_weekStart: { userId: ctx.userId, weekStart: addDays(r.weekStart, -7) } } });
    previous = p ? parseJson<ReportData | null>(p.data, null) : null;
  }
  return json({
    today: ctx.today, thisWeek: weekStartOf(ctx.today), list, aiConfigured: aiConfigured(), units: ctx.units,
    report: r ? { weekStart: r.weekStart, final: r.final, aiGenerated: r.aiGenerated, generatedAt: r.generatedAt, data: parseJson<ReportData | null>(r.data, null), ai: parseJson<ReportAI | null>(r.ai, null) } : null,
    previous,
  });
});

// POST { weekStart } — generate a preview of the current week (or regenerate a past week)
export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }));
  const ws = weekStartOf(d.weekStart ?? ctx.today);
  const r = await getReport(ctx, ws, { force: true });
  return json({ ok: true, weekStart: r?.weekStart ?? ws });
});
