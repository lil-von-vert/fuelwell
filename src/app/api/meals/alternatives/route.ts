import { json, q, withCtx } from '@/lib/api';
import { alternativesFor } from '@/lib/nutrition/planner';
import { sanitizeMeal } from '@/lib/meals-view';
import { HttpError } from '@/lib/auth';
import type { Slot } from '@/lib/nutrition/recipes';

// GET /api/meals/alternatives?date&slot&exclude=id1,id2&count=3
export const GET = withCtx(async (req, ctx) => {
  const date = q(req, 'date') ?? ctx.today;
  const slot = q(req, 'slot') as Slot;
  if (!['breakfast', 'lunch', 'dinner', 'snack'].includes(slot)) throw new HttpError(400, 'Invalid slot');
  const exclude = (q(req, 'exclude') ?? '').split(',').filter(Boolean);
  const count = Math.min(6, Number(q(req, 'count') ?? 3));
  const alts = await alternativesFor(ctx, date, slot, exclude, count);
  return json({ alternatives: alts.map((a) => ({ ...sanitizeMeal(ctx, a), servings: a.servings })) });
});
