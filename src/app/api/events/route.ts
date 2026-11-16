import { z } from 'zod';
import { db, parseJson } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { ruleGuidance } from '@/lib/events';
import { generateDay } from '@/lib/nutrition/planner';
import { unlock } from '@/lib/engagement';
import { syncWeekList } from '@/lib/grocery';

const eventSchema = z.object({
  name: z.string().trim().min(1).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.string().max(30),
  location: z.string().max(120).nullable().optional(),
  mealSlot: z.enum(['breakfast', 'lunch', 'dinner', 'snack', 'all_day']),
  expectedFoods: z.string().max(500).nullable().optional(),
  atRestaurant: z.boolean(),
  restrictions: z.string().max(500).nullable().optional(),
});

export const GET = withCtx(async (_req, ctx) => {
  const rows = await db.specialEvent.findMany({ where: { userId: ctx.userId }, orderBy: { date: 'asc' } });
  return json({ today: ctx.today, events: rows.map((e) => ({ ...e, guidance: parseJson(e.guidance, null) })) });
});

export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, eventSchema);
  const guidance = ruleGuidance(ctx, { type: d.type, atRestaurant: d.atRestaurant, expectedFoods: d.expectedFoods ?? null, restrictions: d.restrictions ?? null });
  const ev = await db.specialEvent.create({ data: { ...d, userId: ctx.userId, guidance: JSON.stringify(guidance) } });
  // Update that day's meal plan so the event appears in the planner (other meals stay normal).
  if (d.date >= ctx.today) {
    await generateDay(ctx, d.date);
    await syncWeekList(ctx, d.date);
  }
  await unlock(ctx.userId, 'event_planner');
  return json({ ok: true, id: ev.id });
});
