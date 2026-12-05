import { z } from 'zod';
import { db } from '@/lib/db';
import { authed, body, json } from '@/lib/api';
import { rateLimit } from '@/lib/auth';
import { REPORT_KINDS } from '@/lib/shared/options';

const schema = z.object({
  kind: z.enum(REPORT_KINDS),
  refId: z.string().max(100).optional(),
  reason: z.enum(['wrong', 'unsafe', 'allergen', 'offensive', 'other']),
  details: z.string().trim().max(1000).optional(),
  excerpt: z.string().max(2000).optional(),
});

// Lets people flag AI answers or scan results that are wrong, unsafe or offensive.
export const POST = authed(async (req, user) => {
  await rateLimit(`report:${user.id}`, 20, 60 * 60_000);
  const d = await body(req, schema);
  await db.contentReport.create({ data: { userId: user.id, kind: d.kind, refId: d.refId ?? null, reason: d.reason, details: d.details || null, excerpt: d.excerpt?.slice(0, 2000) ?? null } });
  return json({ ok: true });
});
