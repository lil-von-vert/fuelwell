import { json, withCtx } from '@/lib/api';
import { plannedReminders, syncReminders } from '@/lib/reminders';

// Next week's reminders for the phone app to schedule as local notifications.
// `enabled` mirrors the "Phone notifications" switch (stored as browserNotifications).
export const GET = withCtx(async (_req, ctx) => {
  await syncReminders(ctx);
  if (!ctx.settings.browser) return json({ enabled: false, items: [] });
  return json({ enabled: true, items: await plannedReminders(ctx) });
});
