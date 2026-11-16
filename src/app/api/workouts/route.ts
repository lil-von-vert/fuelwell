import { z } from 'zod';
import { db, parseJson } from '@/lib/db';
import { body, json, q, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { addDays } from '@/lib/shared/dates';
import { afterChange } from '@/lib/engagement';

import { workoutSchema } from '@/lib/schemas';
void z;

export const GET = withCtx(async (req, ctx) => {
  const end = q(req, 'end') ?? ctx.today;
  const start = q(req, 'start') ?? addDays(end, -89);
  const logs = await db.workoutLog.findMany({ where: { userId: ctx.userId, date: { gte: start, lte: end } }, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] });
  return json({ logs: logs.map((l) => ({ ...l, exercises: parseJson(l.exercises, []) })), units: ctx.units, today: ctx.today });
});

export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, workoutSchema);
  if (d.date > ctx.today) throw new HttpError(400, 'You can’t log a workout in the future.');
  // Gentle guardrail against unsafe logging patterns (not a block for real long events like hikes).
  const sameDay = await db.workoutLog.aggregate({ where: { userId: ctx.userId, date: d.date }, _sum: { durationMin: true } });
  const total = (sameDay._sum.durationMin ?? 0) + d.durationMin;
  const l = await db.workoutLog.create({ data: { ...d, userId: ctx.userId, exercises: JSON.stringify(d.exercises ?? []), source: 'manual' } });
  await afterChange(ctx);
  return json({ ok: true, id: l.id, notice: total > 240 ? 'That’s a big training day. Make sure to refuel, hydrate and prioritise rest — more isn’t always better.' : null });
});
