import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';

export const GET = withCtx(async (_req, ctx) => {
  const items = await db.notification.findMany({ where: { userId: ctx.userId }, orderBy: { createdAt: 'desc' }, take: 100 });
  return json({ notifications: items, unread: items.filter((n) => !n.readAt).length });
});

// PUT { ids?: string[], all?: true } marks as read
export const PUT = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ ids: z.array(z.string()).optional(), all: z.boolean().optional() }));
  await db.notification.updateMany({ where: { userId: ctx.userId, readAt: null, ...(d.all ? {} : { id: { in: d.ids ?? [] } }) }, data: { readAt: new Date() } });
  return json({ ok: true });
});

export const DELETE = withCtx(async (_req, ctx) => {
  await db.notification.deleteMany({ where: { userId: ctx.userId } });
  return json({ ok: true });
});
