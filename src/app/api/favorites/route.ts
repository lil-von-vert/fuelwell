import { z } from 'zod';
import { db, parseJson } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { normalizeName } from '@/lib/shared/foods';
import type { MealSnapshot } from '@/lib/nutrition/planner';
import { sanitizeMeal } from '@/lib/meals-view';

// Favourite meals & saved recipes (synced to the account, so available on every device).
export const GET = withCtx(async (_req, ctx) => {
  const rows = await db.savedMeal.findMany({ where: { userId: ctx.userId, isFavorite: true }, orderBy: { createdAt: 'desc' } });
  return json({
    favorites: rows.map((r) => {
      const m = parseJson<{ recipe?: MealSnapshot; items?: unknown[] }>(r.meal, {});
      return { id: r.id, name: r.name, category: r.category, isFavorite: r.isFavorite, isRecipe: r.isRecipe, timesLogged: r.timesLogged, recipe: m.recipe ? sanitizeMeal(ctx, m.recipe) : null, items: m.items ?? null };
    }),
  });
});

// POST { itemId } saves a planned meal (full recipe) as a favourite; or { meal, category }.
export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ itemId: z.string().optional(), meal: z.any().optional(), category: z.string().max(20).optional() }));
  let snap: MealSnapshot;
  let category = d.category ?? 'other';
  if (d.itemId) {
    const it = await db.mealPlanItem.findUnique({ where: { id: d.itemId }, include: { plan: true } });
    if (!it || it.plan.userId !== ctx.userId) throw new HttpError(404, 'Meal not found');
    snap = parseJson<MealSnapshot>(it.meal, {} as MealSnapshot);
    category = it.slot;
  } else if (d.meal?.name) snap = d.meal as MealSnapshot;
  else throw new HttpError(400, 'Nothing to save');
  const signature = normalizeName(snap.name);
  const existing = await db.savedMeal.findUnique({ where: { userId_signature: { userId: ctx.userId, signature } } });
  const prev = parseJson<Record<string, unknown>>(existing?.meal, {});
  await db.savedMeal.upsert({
    where: { userId_signature: { userId: ctx.userId, signature } },
    create: { userId: ctx.userId, signature, name: snap.name, category, meal: JSON.stringify({ recipe: snap }), isFavorite: true, isRecipe: true },
    update: { isFavorite: true, isRecipe: true, meal: JSON.stringify({ ...prev, recipe: snap }) },
  });
  return json({ ok: true });
});
