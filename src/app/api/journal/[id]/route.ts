import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { entrySchema, saveEntry } from '@/lib/journal';
import { HttpError } from '@/lib/auth';
import { refreshScore } from '@/lib/tracking';

export const GET = withCtx(async (_req, ctx, { id }) => {
  const e = await db.foodEntry.findFirst({ where: { id, userId: ctx.userId }, include: { items: true } });
  if (!e) throw new HttpError(404, 'Entry not found');
  return json({ entry: { ...e, aiAnalysis: e.aiAnalysis ? JSON.parse(e.aiAnalysis) : null, items: e.items.map((i) => ({ ...i, groups: JSON.parse(i.groups || '[]') })) } });
});

export const PUT = withCtx(async (req, ctx, { id }) => {
  const d = await body(req, entrySchema);
  const e = await saveEntry(ctx, d, id);
  if (!e) throw new HttpError(404, 'Entry not found');
  return json({ ok: true });
});

export const DELETE = withCtx(async (_req, ctx, { id }) => {
  const e = await db.foodEntry.findFirst({ where: { id, userId: ctx.userId } });
  if (!e) throw new HttpError(404, 'Entry not found');
  await db.foodEntry.delete({ where: { id } });
  await refreshScore(ctx, e.date);
  return json({ ok: true });
});
