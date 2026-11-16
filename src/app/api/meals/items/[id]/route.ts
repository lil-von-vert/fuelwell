import { z } from 'zod';
import { db, parseJson } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { dayInfo, guessCat, scoreRecipe, servingsFor, snapshotFromCustom, snapshotFromRecipe, type MealSnapshot } from '@/lib/nutrition/planner';
import { RECIPE_BY_ID, type Slot } from '@/lib/nutrition/recipes';
import { syncWeekList } from '@/lib/grocery';
import { customMealSchema } from '@/lib/schemas';
import { allergensOf, groupsOf } from '@/lib/shared/foods';

async function own(userId: string, id: string) {
  const it = await db.mealPlanItem.findUnique({ where: { id }, include: { plan: true } });
  if (!it || it.plan.userId !== userId) throw new HttpError(404, 'Meal not found');
  return it;
}

const schema = z.object({
  // Replace with a library recipe (records the rejection so future suggestions learn)
  replaceWith: z.string().optional(),
  replaceWithMeal: customMealSchema.optional(),
  rejectReason: z.enum(['dislike', 'not_now', 'too_long', 'missing_ingredients']).optional(),
  neverAgain: z.boolean().optional(),
  // Edit ingredients / servings
  ingredients: z.array(z.object({ name: z.string().trim().min(1).max(100), qty: z.number().min(0).max(10000).nullable().optional(), unit: z.string().max(20).nullable().optional() })).max(40).optional(),
  servings: z.number().min(0.25).max(6).optional(),
  name: z.string().trim().min(1).max(100).optional(),
});

export const PUT = withCtx(async (req, ctx, { id }) => {
  const it = await own(ctx.userId, id);
  const d = await body(req, schema);
  const prev = parseJson<MealSnapshot>(it.meal, {} as MealSnapshot);

  if (d.replaceWith || d.replaceWithMeal) {
    // Learn from the rejection
    if (it.recipeId && d.rejectReason !== 'not_now') {
      const fb = await db.mealFeedback.upsert({
        where: { userId_recipeKey: { userId: ctx.userId, recipeKey: it.recipeId } },
        create: { userId: ctx.userId, recipeKey: it.recipeId, rejectCount: 1, blocked: d.neverAgain ?? false },
        update: { rejectCount: { increment: 1 }, lastRejectedAt: new Date(), ...(d.neverAgain ? { blocked: true } : {}) },
      });
      if (fb.rejectCount >= 3 && !fb.blocked) await db.mealFeedback.update({ where: { id: fb.id }, data: { blocked: true } });
    }
    let snap: MealSnapshot;
    let servings = it.servings;
    let recipeId: string | null = null;
    let source = 'library';
    if (d.replaceWith) {
      const r = RECIPE_BY_ID.get(d.replaceWith);
      if (!r) throw new HttpError(404, 'Recipe not found');
      const day = await dayInfo(ctx, it.plan.date);
      snap = snapshotFromRecipe(r, scoreRecipe(r, it.slot as Slot, ctx, day, new Map(), new Map()).reasons, []);
      servings = servingsFor(ctx, r, it.slot as Slot);
      recipeId = r.id;
    } else {
      const m = d.replaceWithMeal!;
      snap = snapshotFromCustom({ ...m, source: m.aiGenerated ? 'ai_estimate' : 'user' });
      source = m.aiGenerated ? 'ai' : 'custom';
    }
    await db.mealPlanItem.update({ where: { id }, data: { recipeId, meal: JSON.stringify(snap), servings, source, customized: true } });
  } else {
    const next: MealSnapshot = { ...prev };
    if (d.ingredients) {
      next.ingredients = d.ingredients.map((i) => {
        const old = prev.ingredients?.find((p) => p.name.toLowerCase() === i.name.toLowerCase());
        return { name: i.name, qty: i.qty ?? 1, unit: i.unit ?? '', cat: old?.cat ?? guessCat(i.name) };
      });
      const changed = JSON.stringify(next.ingredients.map((i) => i.name)) !== JSON.stringify((prev.ingredients ?? []).map((i) => i.name));
      next.allergens = [...new Set(next.ingredients.flatMap((i) => allergensOf(i.name)))];
      next.groups = [...new Set(next.ingredients.flatMap((i) => groupsOf(i.name)))];
      if (changed && next.nutrition) {
        next.nutritionSource = 'none';
        next.nutrition = null; // ingredients changed — we no longer have a reliable estimate
      }
      if (changed && !next.reasons.includes('Ingredients edited by you.')) next.reasons = ['Ingredients edited by you.', ...next.reasons].slice(0, 4);
    }
    if (d.name) next.name = d.name;
    await db.mealPlanItem.update({ where: { id }, data: { meal: JSON.stringify(next), servings: d.servings ?? it.servings, customized: true, ...(d.ingredients ? { recipeId: next.nutrition ? it.recipeId : null } : {}) } });
  }
  await syncWeekList(ctx, it.plan.date);
  return json({ ok: true });
});

export const DELETE = withCtx(async (_req, ctx, { id }) => {
  const it = await own(ctx.userId, id);
  await db.mealPlanItem.delete({ where: { id } });
  await syncWeekList(ctx, it.plan.date);
  return json({ ok: true });
});

// unused helper to keep a stable import
void snapshotFromCustom;
