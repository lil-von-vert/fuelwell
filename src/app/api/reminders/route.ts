import { z } from 'zod';
import { db, parseJson } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { syncReminders } from '@/lib/reminders';

export const GET = withCtx(async (_req, ctx) => {
  await syncReminders(ctx);
  const rs = await db.reminder.findMany({ where: { userId: ctx.userId } });
  const order = ['breakfast', 'lunch', 'dinner', 'snack', 'water', 'workout', 'recovery', 'bedtime', 'grocery', 'weekly_report', 'event', 'challenge'];
  return json({
    reminders: rs.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)).map((r) => ({ ...r, days: parseJson<number[]>(r.days, []) })),
    settings: ctx.settings, tz: ctx.tz,
  });
});

// PUT { reminder: {...} } or { settings: {...} }
export const PUT = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({
    reminder: z.object({ id: z.string(), enabled: z.boolean().optional(), time: z.string().regex(/^\d{2}:\d{2}$/).optional(), days: z.array(z.number().int().min(0).max(6)).optional(), resetToSchedule: z.boolean().optional() }).optional(),
    settings: z.object({
      inAppNotifications: z.boolean().optional(), browserNotifications: z.boolean().optional(), quietStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      quietEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(), hydrationIntervalMin: z.number().int().min(60).max(360).optional(), maxPerDay: z.number().int().min(1).max(20).optional(),
    }).optional(),
  }));
  if (d.reminder) {
    const r = await db.reminder.findFirst({ where: { id: d.reminder.id, userId: ctx.userId } });
    if (!r) throw new HttpError(404, 'Reminder not found');
    const { id, resetToSchedule, days, ...rest } = d.reminder;
    const customised = rest.time !== undefined || days !== undefined;
    await db.reminder.update({ where: { id }, data: { ...rest, ...(days ? { days: JSON.stringify(days) } : {}), ...(customised ? { auto: false } : {}), ...(resetToSchedule ? { auto: true } : {}) } });
    if (resetToSchedule) await syncReminders(ctx);
  }
  if (d.settings) await db.userSettings.upsert({ where: { userId: ctx.userId }, create: { userId: ctx.userId, ...d.settings }, update: d.settings });
  return json({ ok: true });
});
