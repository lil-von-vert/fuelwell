import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, q, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { groupsOf, normalizeName } from '@/lib/shared/foods';
import { RECIPES } from '@/lib/nutrition/recipes';

function shape(f: Record<string, unknown>) {
  return { ...f, groups: JSON.parse((f.groups as string) || '[]') };
}

// GET /api/foods?q=egg — personal food database search, ranked by how often you eat it.
// GET /api/foods (no q) — the full personal database.
export const GET = withCtx(async (req, ctx) => {
  const query = normalizeName(q(req, 'q') ?? '');
  const foods = await db.personalFood.findMany({
    where: { userId: ctx.userId, ...(query ? { normalizedName: { contains: query } } : {}) },
    orderBy: [{ isFavorite: 'desc' }, { timesLogged: 'desc' }, { lastLoggedAt: 'desc' }],
    take: query ? 12 : 300,
  });
  // Starts-with matches first, then by frequency.
  const ranked = query ? foods.sort((a, b) => Number(b.normalizedName.startsWith(query)) - Number(a.normalizedName.startsWith(query))) : foods;
  const meals = query ? await db.savedMeal.findMany({ where: { userId: ctx.userId, signature: { contains: query } }, orderBy: { timesLogged: 'desc' }, take: 5 }) : [];
  const library = query ? RECIPES.filter((r) => normalizeName(r.name).includes(query)).slice(0, 4).map((r) => ({ id: r.id, name: r.name, portion: r.portion, kcal: r.nutrition.kcal, carbs: r.nutrition.carbs, fat: r.nutrition.fat, protein: r.nutrition.protein, fiber: r.nutrition.fiber })) : [];
  return json({ foods: ranked.map(shape), meals: meals.map((m) => ({ id: m.id, name: m.name, category: m.category, timesLogged: m.timesLogged })), library });
});

const foodSchema = z.object({
  name: z.string().trim().min(1).max(120),
  brand: z.string().trim().max(80).optional().default(''),
  servingSize: z.number().min(0).max(100000).nullable().optional(),
  servingUnit: z.string().max(30).nullable().optional(),
  ingredients: z.string().max(2000).nullable().optional(),
  category: z.string().max(30).optional().default('other'),
  calories: z.number().min(0).max(10000).nullable().optional(),
  protein: z.number().min(0).max(1000).nullable().optional(),
  carbs: z.number().min(0).max(2000).nullable().optional(),
  fat: z.number().min(0).max(1000).nullable().optional(),
  fiber: z.number().min(0).max(500).nullable().optional(),
  nutritionSource: z.enum(['label', 'verified', 'user', 'none']).optional(),
  barcode: z.string().max(32).nullable().optional(),
  isFavorite: z.boolean().optional(),
});

// POST /api/foods — create a custom food (e.g. from a nutrition label or barcode lookup)
export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, foodSchema);
  const normalizedName = normalizeName(d.name);
  const dup = await db.personalFood.findUnique({ where: { userId_normalizedName_brand: { userId: ctx.userId, normalizedName, brand: d.brand ?? '' } } });
  if (dup) throw new HttpError(409, `“${dup.name}”${dup.brand ? ` (${dup.brand})` : ''} is already in your foods. Edit it instead.`);
  const hasNums = d.calories != null || d.protein != null;
  const f = await db.personalFood.create({
    data: {
      ...d, userId: ctx.userId, normalizedName, brand: d.brand ?? '', isCustom: true, groups: JSON.stringify(groupsOf(`${d.name} ${d.ingredients ?? ''}`)),
      nutritionSource: d.nutritionSource ?? (hasNums ? 'user' : 'none'),
    },
  });
  return json({ ok: true, food: f });
});
