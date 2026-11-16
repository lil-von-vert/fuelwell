import { z } from 'zod';
import { db, parseJson } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { saveEntry } from '@/lib/journal';
import type { MealSnapshot } from '@/lib/nutrition/planner';

async function own(userId: string, id: string) {
  const m = await db.savedMeal.findFirst({ where: { id, userId } });
  if (!m) throw new HttpError(404, 'Saved meal not found');
  return m;
}

// PUT { isFavorite } toggles favourite
export const PUT = withCtx(async (req, ctx, { id }) => {
  await own(ctx.userId, id);
  const d = await body(req, z.object({ isFavorite: z.boolean().optional(), name: z.string().trim().min(1).max(100).optional() }));
  await db.savedMeal.update({ where: { id }, data: d });
  return json({ ok: true });
});

export const DELETE = withCtx(async (_req, ctx, { id }) => {
  await own(ctx.userId, id);
  await db.savedMeal.delete({ where: { id } });
  return json({ ok: true });
});

type ItemLike = { name: string; quantity?: number | null; unit?: string | null; portion?: string | null; groups?: string[]; calories?: number | null; protein?: number | null; carbs?: number | null; fat?: number | null; fiber?: number | null; nutritionSource?: string };

// POST — one-tap re-log of a saved/frequent meal
export const POST = withCtx(async (req, ctx, { id }) => {
  const m = await own(ctx.userId, id);
  const d = await body(req, z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), time: z.string().regex(/^\d{2}:\d{2}$/).optional(), category: z.enum(['breakfast', 'lunch', 'dinner', 'snack', 'dessert', 'beverage', 'other']).optional() }));
  const data = parseJson<{ items?: ItemLike[]; recipe?: MealSnapshot; recipeId?: string | null }>(m.meal, {});
  let items: ItemLike[] = data.items ?? [];
  if (!items.length && data.recipe) {
    const r = data.recipe;
    items = [{ name: r.name, quantity: 1, unit: 'serving', portion: r.portion, groups: r.groups, calories: r.nutrition?.kcal ?? null, protein: r.nutrition?.protein ?? null, carbs: r.nutrition?.carbs ?? null, fat: r.nutrition?.fat ?? null, fiber: r.nutrition?.fiber ?? null, nutritionSource: r.nutrition ? 'library_estimate' : 'none' }];
  }
  if (!items.length) throw new HttpError(400, 'This saved meal has no food items.');
  const category = d.category ?? (['breakfast', 'lunch', 'dinner', 'snack', 'dessert', 'beverage', 'other'].includes(m.category) ? m.category : 'other');
  const entry = await saveEntry(ctx, {
    date: d.date ?? ctx.today, time: d.time ?? ctx.nowHM, category: category as 'other', name: m.name, source: 'quick', recipeId: data.recipeId ?? data.recipe?.recipeId ?? null,
    items: items.map((i) => ({ name: i.name, quantity: i.quantity ?? null, unit: i.unit ?? null, portion: i.portion ?? null, groups: i.groups, calories: i.calories ?? null, protein: i.protein ?? null, carbs: i.carbs ?? null, fat: i.fat ?? null, fiber: i.fiber ?? null, nutritionSource: (i.nutritionSource as 'none') ?? 'none' })),
  });
  return json({ ok: true, entryId: entry?.id });
});
