import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';

async function own(userId: string, itemId: string) {
  const i = await db.groceryItem.findUnique({ where: { id: itemId }, include: { list: true } });
  if (!i || i.list.userId !== userId) throw new HttpError(404, 'Item not found');
  return i;
}

export const PUT = withCtx(async (req, ctx, { itemId }) => {
  const item = await own(ctx.userId, itemId);
  const d = await body(req, z.object({
    checked: z.boolean().optional(), haveAtHome: z.boolean().optional(), quantity: z.number().min(0).max(100000).nullable().optional(),
    unit: z.string().max(20).nullable().optional(), price: z.number().min(0).max(100000).nullable().optional(), name: z.string().trim().min(1).max(80).optional(), category: z.string().max(20).optional(),
  }));
  // Manually edited generated items become "custom" so regeneration won't overwrite your edits.
  const edited = d.quantity !== undefined || d.unit !== undefined || d.name !== undefined;
  await db.groceryItem.update({ where: { id: itemId }, data: { ...d, ...(edited && !item.custom ? { custom: true } : {}) } });
  return json({ ok: true });
});

export const DELETE = withCtx(async (_req, ctx, { itemId }) => {
  await own(ctx.userId, itemId);
  await db.groceryItem.delete({ where: { id: itemId } });
  return json({ ok: true });
});
