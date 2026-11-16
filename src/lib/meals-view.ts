import 'server-only';
import { db, parseJson } from './db';
import type { UserCtx } from './context';
import { dayInfo, type MealSnapshot } from './nutrition/planner';
import { RECIPE_BY_ID } from './nutrition/recipes';

/** Removes calorie/macro numbers for minors (server-side enforcement, not just hidden in UI). */
export function sanitizeMeal(ctx: UserCtx, m: MealSnapshot): MealSnapshot {
  if (!ctx.isMinor) return m;
  return { ...m, nutrition: null, reasons: m.reasons.map((r) => r.replace(/\s*\(~?\d+\s*g\)/g, '').replace(/~?\d+\s*g /g, '')) };
}

export async function dayView(ctx: UserCtx, date: string) {
  const plan = await db.mealPlan.findUnique({ where: { userId_date: { userId: ctx.userId, date } }, include: { items: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] } } });
  const info = await dayInfo(ctx, date);
  const logged = await db.foodEntry.findMany({ where: { userId: ctx.userId, date }, select: { id: true, category: true, recipeId: true, name: true } });
  const favs = await db.savedMeal.findMany({ where: { userId: ctx.userId, isFavorite: true }, select: { signature: true } });
  const favSet = new Set(favs.map((f) => f.signature));
  return {
    date,
    info,
    note: plan?.note ?? null,
    exists: !!plan,
    items: (plan?.items ?? []).map((it) => {
      const meal = sanitizeMeal(ctx, parseJson<MealSnapshot>(it.meal, { name: 'Meal' } as MealSnapshot));
      return {
        id: it.id, slot: it.slot, recipeId: it.recipeId, source: it.source, servings: it.servings, customized: it.customized, meal,
        logged: logged.some((l) => l.category === it.slot && (l.recipeId ? l.recipeId === it.recipeId : l.name === meal.name)),
        favorite: favSet.has(meal.name.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()),
        alternativeNames: (meal.altIds ?? []).map((id) => RECIPE_BY_ID.get(id)?.name).filter(Boolean),
      };
    }),
  };
}
