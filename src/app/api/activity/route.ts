import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, q, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { addDays } from '@/lib/shared/dates';
import { afterChange } from '@/lib/engagement';

// Daily activity (steps, active minutes, sleep, resting HR) — from manual entry or a connected platform.
export const GET = withCtx(async (req, ctx) => {
  const end = q(req, 'end') ?? ctx.today;
  const start = q(req, 'start') ?? addDays(end, -29);
  const rows = await db.activityDay.findMany({ where: { userId: ctx.userId, date: { gte: start, lte: end } }, orderBy: { date: 'desc' } });
  return json({ days: rows, today: ctx.today });
});

export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), steps: z.number().int().min(0).max(150000).nullable().optional(), activeMinutes: z.number().int().min(0).max(1440).nullable().optional(),
    sleepMinutes: z.number().int().min(0).max(1440).nullable().optional(), restingHr: z.number().int().min(25).max(220).nullable().optional(),
  }));
  if (d.date > ctx.today) throw new HttpError(400, 'Can’t log activity for a future date.');
  const data = { steps: d.steps ?? null, activeMinutes: d.activeMinutes ?? null, sleepMinutes: d.sleepMinutes ?? null, restingHr: d.restingHr ?? null };
  await db.activityDay.upsert({ where: { userId_date_source: { userId: ctx.userId, date: d.date, source: 'manual' } }, create: { userId: ctx.userId, date: d.date, source: 'manual', ...data }, update: data });
  await afterChange(ctx);
  return json({ ok: true });
});
