import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { dayInfo, snapshotFromCustom, snapshotFromRecipe, servingsFor, scoreRecipe, type MealSnapshot } from '@/lib/nutrition/planner';
import { RECIPE_BY_ID } from '@/lib/nutrition/recipes';
import { syncWeekList } from '@/lib/grocery';

import { customMealSchema } from '@/lib/schemas';

// POST /api/meals/items — add a meal (library recipe, your own meal, an AI meal or a favourite) to a day
export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    slot: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
    recipeId: z.string().optional(),
    meal: customMealSchema.optional(),
    servings: z.number().min(0.25).max(6).optional(),
  }));
  const plan = await db.mealPlan.upsert({ where: { userId_date: { userId: ctx.userId, date: d.date } }, create: { userId: ctx.userId, date: d.date }, update: {} });
  let snap: MealSnapshot;
  let servings = d.servings ?? 1;
  let source = 'custom';
  if (d.recipeId) {
    const r = RECIPE_BY_ID.get(d.recipeId);
    if (!r) throw new HttpError(404, 'Recipe not found');
    const day = await dayInfo(ctx, d.date);
    const scored = scoreRecipe(r, d.slot, ctx, day, new Map(), new Map());
    snap = snapshotFromRecipe(r, scored.reasons, []);
    servings = d.servings ?? servingsFor(ctx, r, d.slot);
    source = 'library';
  } else if (d.meal) {
    snap = snapshotFromCustom({ ...d.meal, source: d.meal.aiGenerated ? 'ai_estimate' : 'user' });
    if (!d.meal.reasons?.length) snap.reasons = ['Added by you.'];
    source = d.meal.aiGenerated ? 'ai' : 'custom';
  } else throw new HttpError(400, 'Provide a recipeId or a meal');
  const count = await db.mealPlanItem.count({ where: { planId: plan.id } });
  const item = await db.mealPlanItem.create({ data: { planId: plan.id, slot: d.slot, recipeId: snap.recipeId ?? null, source, meal: JSON.stringify(snap), servings, customized: true, position: count + 10 } });
  await syncWeekList(ctx, d.date);
  return json({ ok: true, id: item.id });
});
