import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { groupsOf, normalizeName } from '@/lib/shared/foods';

const schema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  brand: z.string().trim().max(80).optional(),
  servingSize: z.number().min(0).max(100000).nullable().optional(),
  servingUnit: z.string().max(30).nullable().optional(),
  ingredients: z.string().max(2000).nullable().optional(),
  category: z.string().max(30).optional(),
  calories: z.number().min(0).max(10000).nullable().optional(),
  protein: z.number().min(0).max(1000).nullable().optional(),
  carbs: z.number().min(0).max(2000).nullable().optional(),
  fat: z.number().min(0).max(1000).nullable().optional(),
  fiber: z.number().min(0).max(500).nullable().optional(),
  nutritionSource: z.enum(['label', 'verified', 'user', 'none', 'ai_estimate', 'library_estimate']).optional(),
  isFavorite: z.boolean().optional(),
});

export const PUT = withCtx(async (req, ctx, { id }) => {
  const f = await db.personalFood.findFirst({ where: { id, userId: ctx.userId } });
  if (!f) throw new HttpError(404, 'Food not found');
  const d = await body(req, schema);
  const name = d.name ?? f.name;
  const brand = d.brand ?? f.brand;
  const normalizedName = normalizeName(name);
  if (normalizedName !== f.normalizedName || brand !== f.brand) {
    const dup = await db.personalFood.findUnique({ where: { userId_normalizedName_brand: { userId: ctx.userId, normalizedName, brand } } });
    if (dup && dup.id !== id) throw new HttpError(409, 'You already have a food with that name and brand.');
  }
  const numsChanged = ['calories', 'protein', 'carbs', 'fat', 'fiber'].some((k) => k in d);
  await db.personalFood.update({
    where: { id },
    data: { ...d, normalizedName, groups: JSON.stringify(groupsOf(`${name} ${d.ingredients ?? f.ingredients ?? ''}`)), ...(numsChanged && !d.nutritionSource ? { nutritionSource: 'user' } : {}) },
  });
  return json({ ok: true });
});

export const DELETE = withCtx(async (_req, ctx, { id }) => {
  const f = await db.personalFood.findFirst({ where: { id, userId: ctx.userId } });
  if (!f) throw new HttpError(404, 'Food not found');
  await db.personalFood.delete({ where: { id } });
  return json({ ok: true });
});
