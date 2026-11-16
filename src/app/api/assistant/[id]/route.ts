import { db } from '@/lib/db';
import { json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';

export const GET = withCtx(async (_req, ctx, { id }) => {
  const c = await db.aIConversation.findFirst({ where: { id, userId: ctx.userId }, include: { messages: { orderBy: { createdAt: 'asc' } } } });
  if (!c) throw new HttpError(404, 'Conversation not found');
  return json({ id: c.id, title: c.title, messages: c.messages.map((m) => ({ id: m.id, role: m.role, content: m.content, createdAt: m.createdAt })) });
});

export const DELETE = withCtx(async (_req, ctx, { id }) => {
  const c = await db.aIConversation.findFirst({ where: { id, userId: ctx.userId } });
  if (!c) throw new HttpError(404, 'Conversation not found');
  await db.aIConversation.delete({ where: { id } });
  return json({ ok: true });
});
