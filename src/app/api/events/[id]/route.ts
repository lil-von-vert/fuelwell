import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { aiGuidance, ruleGuidance } from '@/lib/events';
import { aiConfigured, aiErrorMessage, requireAiConsent } from '@/lib/ai';
import { generateDay } from '@/lib/nutrition/planner';
import { syncWeekList } from '@/lib/grocery';

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.string().max(30),
  location: z.string().max(120).nullable().optional(),
  mealSlot: z.enum(['breakfast', 'lunch', 'dinner', 'snack', 'all_day']),
  expectedFoods: z.string().max(500).nullable().optional(),
  atRestaurant: z.boolean(),
  restrictions: z.string().max(500).nullable().optional(),
});

async function own(userId: string, id: string) {
  const e = await db.specialEvent.findFirst({ where: { id, userId } });
  if (!e) throw new HttpError(404, 'Event not found');
  return e;
}

export const PUT = withCtx(async (req, ctx, { id }) => {
  const prev = await own(ctx.userId, id);
  const d = await body(req, schema);
  await db.specialEvent.update({ where: { id }, data: { ...d, guidance: JSON.stringify(ruleGuidance(ctx, { type: d.type, atRestaurant: d.atRestaurant, expectedFoods: d.expectedFoods ?? null, restrictions: d.restrictions ?? null })) } });
  for (const date of new Set([prev.date, d.date])) if (date >= ctx.today) { await generateDay(ctx, date); await syncWeekList(ctx, date); }
  return json({ ok: true });
});

export const DELETE = withCtx(async (_req, ctx, { id }) => {
  const e = await own(ctx.userId, id);
  await db.specialEvent.delete({ where: { id } });
  if (e.date >= ctx.today) { await generateDay(ctx, e.date); await syncWeekList(ctx, e.date); }
  return json({ ok: true });
});

// POST — ask Claude for personalised event tips
export const POST = withCtx(async (_req, ctx, { id }) => {
  const e = await own(ctx.userId, id);
  // The user asked for AI tips: ask for AI permission first (rule-based tips are used when AI is off).
  if (aiConfigured()) requireAiConsent(ctx);
  try {
    const g = await aiGuidance(ctx, e);
    await db.specialEvent.update({ where: { id }, data: { guidance: JSON.stringify(g) } });
    if (e.date >= ctx.today) await generateDay(ctx, e.date);
    return json({ ok: true, guidance: g });
  } catch (err) {
    throw new HttpError(502, aiErrorMessage(err));
  }
});
