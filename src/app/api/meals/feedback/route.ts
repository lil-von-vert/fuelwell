import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { RECIPE_BY_ID } from '@/lib/nutrition/recipes';

// The planner's memory of meals you replaced or hid.
export const GET = withCtx(async (_req, ctx) => {
  const fb = await db.mealFeedback.findMany({ where: { userId: ctx.userId }, orderBy: { lastRejectedAt: 'desc' } });
  return json({ feedback: fb.map((f) => ({ recipeId: f.recipeKey, name: RECIPE_BY_ID.get(f.recipeKey)?.name ?? f.recipeKey, rejectCount: f.rejectCount, blocked: f.blocked })) });
});

export const PUT = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ recipeId: z.string(), blocked: z.boolean().optional(), reset: z.boolean().optional() }));
  if (d.reset) await db.mealFeedback.deleteMany({ where: { userId: ctx.userId, recipeKey: d.recipeId } });
  else await db.mealFeedback.upsert({
    where: { userId_recipeKey: { userId: ctx.userId, recipeKey: d.recipeId } },
    create: { userId: ctx.userId, recipeKey: d.recipeId, blocked: d.blocked ?? true },
    update: { blocked: d.blocked ?? true },
  });
  return json({ ok: true });
});
