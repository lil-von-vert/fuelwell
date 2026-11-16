import { z } from 'zod';
import { db, parseJson } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { saveEntry } from '@/lib/journal';
import type { MealSnapshot } from '@/lib/nutrition/planner';
import { groupsOf } from '@/lib/shared/foods';

// POST /api/meals/items/:id/log — log a planned meal to the food journal in one tap.
export const POST = withCtx(async (req, ctx, { id }) => {
  const d = await body(req, z.object({ time: z.string().regex(/^\d{2}:\d{2}$/).optional(), homeCooked: z.boolean().optional() }));
  const it = await db.mealPlanItem.findUnique({ where: { id }, include: { plan: true } });
  if (!it || it.plan.userId !== ctx.userId) throw new HttpError(404, 'Meal not found');
  const m = parseJson<MealSnapshot>(it.meal, {} as MealSnapshot);
  if (m.event) throw new HttpError(400, 'Event meals are logged from the journal with what you actually ate.');
  const s = it.servings;
  const n = m.nutrition;
  const entry = await saveEntry(ctx, {
    date: it.plan.date, time: d.time ?? ctx.nowHM, category: it.slot as 'breakfast', name: m.name, source: 'plan', homeCooked: d.homeCooked ?? true,
    recipeId: it.recipeId,
    notes: s !== 1 ? `${s} servings` : null,
    // One journal item for the whole meal with its estimated nutrition, plus groups from all ingredients.
    items: [{
      name: m.name, quantity: s, unit: s === 1 ? 'serving' : 'servings', portion: m.portion,
      ingredients: m.ingredients.map((i) => `${i.qty ? i.qty + ' ' : ''}${i.unit ? i.unit + ' ' : ''}${i.name}`).join(', '),
      groups: [...new Set([...(m.groups ?? []), ...m.ingredients.flatMap((i) => groupsOf(i.name))])],
      calories: n ? Math.round(n.kcal * s) : null, protein: n ? Math.round(n.protein * s) : null, carbs: n ? Math.round(n.carbs * s) : null,
      fat: n ? Math.round(n.fat * s) : null, fiber: n ? Math.round(n.fiber * s) : null,
      nutritionSource: n ? (m.nutritionSource === 'ai_estimate' ? 'ai_estimate' : 'library_estimate') : 'none',
    }],
  });
  return json({ ok: true, entryId: entry?.id });
});
