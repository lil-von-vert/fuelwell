import { db } from '@/lib/db';
import { json, withCtx } from '@/lib/api';
import { fireDue } from '@/lib/reminders';

// Polled once a minute by the in-app notification runner while the app is open.
export const POST = withCtx(async (_req, ctx) => {
  const fired = await fireDue(ctx);
  const unread = await db.notification.count({ where: { userId: ctx.userId, readAt: null } });
  return json({ fired, unread, browser: ctx.settings.browser });
});
