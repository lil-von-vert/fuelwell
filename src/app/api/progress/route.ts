import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';

// Optional, private progress measurements.
export const GET = withCtx(async (_req, ctx) => {
  const rows = await db.progressEntry.findMany({ where: { userId: ctx.userId }, orderBy: { date: 'desc' } });
  return json({ entries: rows, units: ctx.units, isMinor: ctx.isMinor });
});

export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), weightKg: z.number().min(20).max(350).nullable().optional(), waistCm: z.number().min(30).max(250).nullable().optional(),
    restingHr: z.number().int().min(25).max(220).nullable().optional(), notes: z.string().max(500).nullable().optional(),
  }));
  if (d.date > ctx.today) throw new HttpError(400, 'Can’t add a future measurement.');
  if (d.weightKg == null && d.waistCm == null && d.restingHr == null && !d.notes) throw new HttpError(400, 'Enter at least one measurement.');
  await db.progressEntry.create({ data: { userId: ctx.userId, date: d.date, weightKg: d.weightKg ?? null, waistCm: d.waistCm ?? null, restingHr: d.restingHr ?? null, notes: d.notes ?? null } });
  return json({ ok: true });
});

export const DELETE = withCtx(async (req, ctx) => {
  const id = new URL(req.url).searchParams.get('id');
  const r = id ? await db.progressEntry.findFirst({ where: { id, userId: ctx.userId } }) : null;
  if (!r) throw new HttpError(404, 'Entry not found');
  await db.progressEntry.delete({ where: { id: r.id } });
  return json({ ok: true });
});
