import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, route } from '@/lib/api';
import { createSession, HttpError, rateLimit, verifyPassword } from '@/lib/auth';

const schema = z.object({ identifier: z.string().trim().min(1).max(254), password: z.string().min(1).max(128), remember: z.boolean().optional() });

export const POST = route(async (req) => {
  const d = await body(req, schema);
  const id = d.identifier.toLowerCase();
  await rateLimit(`login:${id}`, 8, 10 * 60_000);
  const user = await db.user.findFirst({ where: { OR: [{ email: id }, { username: id }] } });
  // Same error for unknown user and wrong password (no account enumeration).
  if (!user || !(await verifyPassword(d.password, user.passwordHash))) throw new HttpError(401, 'Incorrect username/email or password.');
  await createSession(user.id, d.remember ?? false);
  return json({ ok: true, next: user.onboardingComplete ? '/dashboard' : '/onboarding' });
});
