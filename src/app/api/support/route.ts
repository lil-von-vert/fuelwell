import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, route } from '@/lib/api';
import { getCurrentUser, rateLimit } from '@/lib/auth';

const schema = z.object({
  name: z.string().trim().min(1, 'is required').max(80),
  email: z.string().trim().email('must be a valid email').max(254),
  topic: z.enum(['help', 'bug', 'privacy', 'accessibility', 'feedback', 'other']),
  message: z.string().trim().min(10, 'should be at least 10 characters').max(4000),
  consent: z.literal(true, { errorMap: () => ({ message: 'Please agree to us using your details to reply.' }) }),
});

// Public contact form (works signed in or out).
export const POST = route(async (req) => {
  await rateLimit(`support:${req.headers.get('x-forwarded-for') ?? 'local'}`, 5, 60 * 60_000);
  const d = await body(req, schema);
  const user = await getCurrentUser().catch(() => null);
  await db.supportMessage.create({ data: { userId: user?.id ?? null, name: d.name, email: d.email.toLowerCase(), topic: d.topic, message: d.message } });
  return json({ ok: true });
});
