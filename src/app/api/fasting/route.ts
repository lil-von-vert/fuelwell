import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import type { UserCtx } from '@/lib/context';

// Fasting tracker: adults only, no challenges, no extended fasts, with medical screening.
function eligibility(ctx: UserCtx): { allowed: boolean; reason?: string } {
  if (ctx.isMinor) return { allowed: false, reason: 'Fasting timers are turned off for people under 18. Growing bodies need regular meals and snacks, and fasting isn’t recommended for teenagers without specific medical supervision.' };
  const c = ctx.health.conditions;
  if (c.includes('eating_disorder')) return { allowed: false, reason: 'Because you shared a history of disordered eating, the fasting tracker is turned off to support regular, relaxed eating. Your care team can advise you personally.' };
  if (c.includes('pregnant')) return { allowed: false, reason: 'Fasting isn’t recommended during pregnancy or breastfeeding. Please speak with your healthcare provider.' };
  if (c.includes('diabetes')) return { allowed: true, reason: 'You listed diabetes. Fasting can affect blood sugar and medication needs — please only track fasting windows agreed with your healthcare provider.' };
  return { allowed: true };
}

export const GET = withCtx(async (_req, ctx) => {
  const e = eligibility(ctx);
  const sessions = e.allowed || !ctx.isMinor ? await db.fastingSession.findMany({ where: { userId: ctx.userId }, orderBy: { startAt: 'desc' }, take: 60 }) : [];
  return json({ ...e, isMinor: ctx.isMinor, active: sessions.find((s) => !s.endAt) ?? null, history: sessions.filter((s) => s.endAt) });
});

export const POST = withCtx(async (req, ctx) => {
  const e = eligibility(ctx);
  if (!e.allowed) throw new HttpError(403, e.reason!);
  const d = await body(req, z.object({ action: z.enum(['start', 'end']), targetHours: z.number().int().min(10).max(16).optional(), notes: z.string().max(500).optional(), at: z.string().datetime().optional() }));
  const active = await db.fastingSession.findFirst({ where: { userId: ctx.userId, endAt: null } });
  const at = d.at ? new Date(d.at) : new Date();
  if (at.getTime() > Date.now() + 60_000) throw new HttpError(400, 'Time can’t be in the future.');
  if (d.action === 'start') {
    if (active) throw new HttpError(409, 'A fasting window is already running.');
    await db.fastingSession.create({ data: { userId: ctx.userId, startAt: at, targetHours: d.targetHours ?? 12, notes: d.notes ?? null } });
  } else {
    if (!active) throw new HttpError(400, 'No active fasting window.');
    if (at < active.startAt) throw new HttpError(400, 'End time is before the start time.');
    await db.fastingSession.update({ where: { id: active.id }, data: { endAt: at, notes: d.notes ?? active.notes } });
  }
  return json({ ok: true });
});

export const DELETE = withCtx(async (req, ctx) => {
  const id = new URL(req.url).searchParams.get('id');
  const s = id ? await db.fastingSession.findFirst({ where: { id, userId: ctx.userId } }) : null;
  if (!s) throw new HttpError(404, 'Not found');
  await db.fastingSession.delete({ where: { id: s.id } });
  return json({ ok: true });
});
