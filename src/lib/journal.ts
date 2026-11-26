import 'server-only';
import { z } from 'zod';
import { db } from './db';
import type { UserCtx } from './context';
import { groupsOf, normalizeName } from './shared/foods';
import { refreshScore } from './tracking';
import { afterChange } from './engagement';

export const itemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  quantity: z.number().min(0).max(100000).nullable().optional(),
  unit: z.string().max(30).nullable().optional(),
  portion: z.string().max(120).nullable().optional(),
  ingredients: z.string().max(1000).nullable().optional(),
  groups: z.array(z.string()).optional(),
  calories: z.number().min(0).max(10000).nullable().optional(),
  protein: z.number().min(0).max(1000).nullable().optional(),
  carbs: z.number().min(0).max(2000).nullable().optional(),
  fat: z.number().min(0).max(1000).nullable().optional(),
  fiber: z.number().min(0).max(500).nullable().optional(),
  nutritionSource: z.enum(['verified', 'label', 'library_estimate', 'ai_estimate', 'user', 'none']).optional(),
  personalFoodId: z.string().nullable().optional(),
});

export const entrySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  category: z.enum(['breakfast', 'lunch', 'dinner', 'snack', 'dessert', 'beverage', 'other']),
  name: z.string().trim().min(1).max(120),
  notes: z.string().max(2000).nullable().optional(),
  source: z.enum(['manual', 'plan', 'scan', 'quick']).optional(),
  homeCooked: z.boolean().optional(),
  recipeId: z.string().nullable().optional(),
  aiAnalysis: z.string().max(20000).nullable().optional(),
  photoThumb: z.string().max(120000).nullable().optional(),
  items: z.array(itemSchema).min(1).max(40),
  saveAsMeal: z.boolean().optional(),
});
export type EntryInput = z.infer<typeof entrySchema>;

function clean(ctx: UserCtx, v?: number | null) {
  // Nutrition numbers are stored and shown for everyone (teens never get deficits or weight-loss goals).
  void ctx;
  return v ?? null;
}

/** Creates or replaces a journal entry, then updates the personal food DB, score and achievements. */
export async function saveEntry(ctx: UserCtx, input: EntryInput, entryId?: string) {
  const items = input.items.map((i) => ({
    name: i.name, quantity: i.quantity ?? null, unit: i.unit ?? null, portion: i.portion ?? null, ingredients: i.ingredients ?? null,
    groups: JSON.stringify(i.groups?.length ? i.groups : groupsOf(`${i.name} ${i.ingredients ?? ''}`)),
    calories: clean(ctx, i.calories), protein: clean(ctx, i.protein), carbs: clean(ctx, i.carbs), fat: clean(ctx, i.fat), fiber: clean(ctx, i.fiber),
    nutritionSource: i.nutritionSource ?? (i.calories != null ? 'user' : 'none'), personalFoodId: i.personalFoodId ?? null,
  }));
  const data = {
    date: input.date, time: input.time, category: input.category, name: input.name, notes: input.notes ?? null, source: input.source ?? 'manual',
    homeCooked: input.homeCooked ?? false, recipeId: input.recipeId ?? null, aiAnalysis: input.aiAnalysis ?? null, photoThumb: input.photoThumb ?? null,
  };
  let entry;
  if (entryId) {
    const own = await db.foodEntry.findFirst({ where: { id: entryId, userId: ctx.userId } });
    if (!own) return null;
    await db.foodItem.deleteMany({ where: { entryId } });
    entry = await db.foodEntry.update({ where: { id: entryId }, data: { ...data, items: { create: items } }, include: { items: true } });
    if (own.date !== input.date) await refreshScore(ctx, own.date);
  } else {
    entry = await db.foodEntry.create({ data: { ...data, userId: ctx.userId, items: { create: items } }, include: { items: true } });
    await rememberFoods(ctx, entry.items, entry.category);
    await rememberMeal(ctx, entry.name, entry.category, entry.items, input.saveAsMeal === true, entry.recipeId);
  }
  await refreshScore(ctx, input.date);
  await afterChange(ctx);
  return entry;
}

/** Personal food database: remember every logged food (deduplicated by normalized name + brand). */
export async function rememberFoods(ctx: UserCtx, items: { name: string; quantity: number | null; unit: string | null; ingredients: string | null; groups: string; calories: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null; nutritionSource: string; personalFoodId: string | null }[], category: string) {
  for (const i of items) {
    if (i.personalFoodId) {
      await db.personalFood.updateMany({ where: { id: i.personalFoodId, userId: ctx.userId }, data: { timesLogged: { increment: 1 }, lastLoggedAt: new Date() } });
      continue;
    }
    const normalizedName = normalizeName(i.name);
    if (!normalizedName) continue;
    const existing = await db.personalFood.findUnique({ where: { userId_normalizedName_brand: { userId: ctx.userId, normalizedName, brand: '' } } });
    if (existing) {
      // Never overwrite verified/label data with weaker estimates.
      const rank = (s: string) => ({ verified: 4, label: 3, user: 2, library_estimate: 1, ai_estimate: 1, none: 0 })[s] ?? 0;
      const better = rank(i.nutritionSource) > rank(existing.nutritionSource);
      await db.personalFood.update({
        where: { id: existing.id },
        data: {
          timesLogged: { increment: 1 }, lastLoggedAt: new Date(),
          ...(better ? { calories: i.calories, protein: i.protein, carbs: i.carbs, fat: i.fat, fiber: i.fiber, nutritionSource: i.nutritionSource, servingSize: i.quantity, servingUnit: i.unit } : {}),
        },
      });
    } else {
      await db.personalFood.create({
        data: {
          userId: ctx.userId, name: i.name, normalizedName, servingSize: i.quantity, servingUnit: i.unit, ingredients: i.ingredients, category: guessFoodCategory(category, i.groups),
          groups: i.groups, calories: i.calories, protein: i.protein, carbs: i.carbs, fat: i.fat, fiber: i.fiber, nutritionSource: i.nutritionSource, timesLogged: 1, lastLoggedAt: new Date(),
        },
      });
    }
  }
}

function guessFoodCategory(cat: string, groups: string) {
  if (cat === 'beverage') return 'beverage';
  if (cat === 'dessert') return 'dessert';
  const g = JSON.parse(groups || '[]') as string[];
  if (g.includes('fruit')) return 'fruit';
  if (g.includes('vegetable')) return 'vegetable';
  if (g.includes('protein')) return 'protein';
  if (g.includes('dairy')) return 'dairy';
  if (g.includes('whole_grain') || g.includes('grain')) return 'grain';
  if (g.includes('nuts_seeds')) return 'snack';
  return 'other';
}

/** Saved meals: multi-item meals are remembered so they can be re-logged with one tap. */
async function rememberMeal(ctx: UserCtx, name: string, category: string, items: { name: string; quantity: number | null; unit: string | null; portion: string | null; groups: string; calories: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null; nutritionSource: string }[], favorite: boolean, recipeId: string | null) {
  const signature = normalizeName(name);
  if (!signature) return;
  const meal = JSON.stringify({ items: items.map(({ name, quantity, unit, portion, groups, calories, protein, carbs, fat, fiber, nutritionSource }) => ({ name, quantity, unit, portion, groups: JSON.parse(groups), calories, protein, carbs, fat, fiber, nutritionSource })), recipeId });
  await db.savedMeal.upsert({
    where: { userId_signature: { userId: ctx.userId, signature } },
    create: { userId: ctx.userId, signature, name, category, meal, isFavorite: favorite, timesLogged: 1, lastUsedAt: new Date() },
    update: { meal, category, timesLogged: { increment: 1 }, lastUsedAt: new Date(), ...(favorite ? { isFavorite: true } : {}) },
  });
}
