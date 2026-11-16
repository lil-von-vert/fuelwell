import { db } from '@/lib/db';
import { json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { refreshScore } from '@/lib/tracking';

export const DELETE = withCtx(async (_req, ctx, { id }) => {
  const l = await db.hydrationLog.findFirst({ where: { id, userId: ctx.userId } });
  if (!l) throw new HttpError(404, 'Entry not found');
  await db.hydrationLog.delete({ where: { id } });
  await refreshScore(ctx, l.date);
  return json({ ok: true });
});
