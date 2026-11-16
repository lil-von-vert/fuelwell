import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { syncWeekList } from '@/lib/grocery';
import { dateStr } from '@/lib/schemas';

// POST /api/meals/copy { fromDate, toDate, slots? } — copy meals from a previous day
export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ fromDate: dateStr, toDate: dateStr, slots: z.array(z.enum(['breakfast', 'lunch', 'dinner', 'snack'])).optional(), replace: z.boolean().optional() }));
  const src = await db.mealPlan.findUnique({ where: { userId_date: { userId: ctx.userId, date: d.fromDate } }, include: { items: true } });
  if (!src || !src.items.length) throw new HttpError(404, 'There are no meals on that day to copy.');
  const items = src.items.filter((i) => !d.slots || d.slots.includes(i.slot as never)).filter((i) => i.source !== 'event');
  const dest = await db.mealPlan.upsert({ where: { userId_date: { userId: ctx.userId, date: d.toDate } }, create: { userId: ctx.userId, date: d.toDate }, update: {} });
  if (d.replace !== false) await db.mealPlanItem.deleteMany({ where: { planId: dest.id, slot: { in: [...new Set(items.map((i) => i.slot))] } } });
  for (const i of items) {
    await db.mealPlanItem.create({ data: { planId: dest.id, slot: i.slot, recipeId: i.recipeId, source: 'copied', meal: i.meal, servings: i.servings, customized: true, position: i.position } });
  }
  await syncWeekList(ctx, d.toDate);
  return json({ ok: true, copied: items.length });
});
