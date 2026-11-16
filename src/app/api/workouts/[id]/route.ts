import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { workoutSchema } from '@/lib/schemas';

export const PUT = withCtx(async (req, ctx, { id }) => {
  const l = await db.workoutLog.findFirst({ where: { id, userId: ctx.userId } });
  if (!l) throw new HttpError(404, 'Workout not found');
  const d = await body(req, workoutSchema);
  await db.workoutLog.update({ where: { id }, data: { ...d, exercises: JSON.stringify(d.exercises ?? []) } });
  return json({ ok: true });
});

export const DELETE = withCtx(async (_req, ctx, { id }) => {
  const l = await db.workoutLog.findFirst({ where: { id, userId: ctx.userId } });
  if (!l) throw new HttpError(404, 'Workout not found');
  await db.workoutLog.delete({ where: { id } });
  return json({ ok: true });
});
