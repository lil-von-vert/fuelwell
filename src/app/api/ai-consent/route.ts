import { z } from 'zod';
import { authed, body, json } from '@/lib/api';
import { db } from '@/lib/db';
import { aiConfigured } from '@/lib/ai';

// GET — whether the user has allowed AI features.
export const GET = authed(async (_req, user) => json({ consent: Boolean(user.aiConsentAt), at: user.aiConsentAt, aiConfigured: aiConfigured() }));

// PUT { consent } — allow or withdraw AI features. Withdrawing stops all AI requests immediately.
export const PUT = authed(async (req, user) => {
  const d = await body(req, z.object({ consent: z.boolean() }));
  const u = await db.user.update({ where: { id: user.id }, data: { aiConsentAt: d.consent ? new Date() : null }, select: { aiConsentAt: true } });
  return json({ consent: Boolean(u.aiConsentAt), at: u.aiConsentAt });
});
