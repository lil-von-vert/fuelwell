import { db } from '@/lib/db';
import { json, withCtx } from '@/lib/api';
import { aiConfigured } from '@/lib/ai';

// Lightweight session info for the app shell.
export const GET = withCtx(async (_req, ctx) => {
  const unread = await db.notification.count({ where: { userId: ctx.userId, readAt: null } });
  return json({ firstName: ctx.firstName, lastName: ctx.lastName, username: ctx.username, isMinor: ctx.isMinor, units: ctx.units, today: ctx.today, unread, aiConfigured: aiConfigured(), browserNotifications: ctx.settings.browser, weightKg: ctx.weightKg });
});
