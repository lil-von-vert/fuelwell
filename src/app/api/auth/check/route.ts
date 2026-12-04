import { db } from '@/lib/db';
import { json, q, route } from '@/lib/api';
import { rateLimit } from '@/lib/auth';

// Username availability check for the sign-up form (emails are not checked here to avoid enumeration).
export const GET = route(async (req) => {
  await rateLimit(`check:${req.headers.get('x-forwarded-for') ?? 'local'}`, 60, 60_000);
  const username = (q(req, 'username') ?? '').trim().toLowerCase();
  if (username.length < 3) return json({ available: null });
  const u = await db.user.findUnique({ where: { username }, select: { id: true } });
  return json({ available: !u });
});
