import { db, parseJson } from '@/lib/db';
import { json, withCtx } from '@/lib/api';

// Quick-log sources: recently eaten, favourites, frequent meals by category, saved recipes, custom foods, frequent ingredients.
export const GET = withCtx(async (_req, ctx) => {
  const [recentEntries, meals, foods, custom] = await Promise.all([
    db.foodEntry.findMany({ where: { userId: ctx.userId }, orderBy: { createdAt: 'desc' }, take: 40, select: { name: true, category: true, date: true } }),
    db.savedMeal.findMany({ where: { userId: ctx.userId }, orderBy: [{ timesLogged: 'desc' }, { lastUsedAt: 'desc' }], take: 60 }),
    db.personalFood.findMany({ where: { userId: ctx.userId }, orderBy: [{ timesLogged: 'desc' }, { lastLoggedAt: 'desc' }], take: 20 }),
    db.personalFood.findMany({ where: { userId: ctx.userId, isCustom: true }, orderBy: { updatedAt: 'desc' }, take: 20 }),
  ]);
  const byName = new Map(meals.map((m) => [m.name.toLowerCase(), m]));
  const seen = new Set<string>();
  const recent = recentEntries
    .filter((e) => { const k = e.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, 8)
    .map((e) => byName.get(e.name.toLowerCase()))
    .filter(Boolean)
    .map((m) => ({ id: m!.id, name: m!.name, category: m!.category, timesLogged: m!.timesLogged }));
  const mealOut = (m: (typeof meals)[number]) => ({ id: m.id, name: m.name, category: m.category, timesLogged: m.timesLogged, isFavorite: m.isFavorite, isRecipe: m.isRecipe, itemCount: parseJson<{ items?: unknown[] }>(m.meal, {}).items?.length ?? 1 });
  const frequentBy = (cat: string) => meals.filter((m) => m.category === cat && m.timesLogged >= 2).slice(0, 5).map(mealOut);
  const strip = (f: (typeof foods)[number]) => ({ ...f, groups: parseJson<string[]>(f.groups, []), ...(ctx.isMinor ? { calories: null, protein: null, carbs: null, fat: null, fiber: null } : {}) });
  return json({
    recent,
    favorites: meals.filter((m) => m.isFavorite).map(mealOut),
    recipes: meals.filter((m) => m.isRecipe).map(mealOut),
    breakfasts: frequentBy('breakfast'), lunches: frequentBy('lunch'), dinners: frequentBy('dinner'), snacks: frequentBy('snack'), beverages: frequentBy('beverage'),
    frequentFoods: foods.filter((f) => f.timesLogged >= 1).slice(0, 15).map(strip),
    customFoods: custom.map(strip),
  });
});
