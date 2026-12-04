import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, route } from '@/lib/api';
import { HttpError, rateLimit } from '@/lib/auth';
import { randomToken, sha256 } from '@/lib/crypto';
import { resetCodeHash, RESET_CODE_MAX_TRIES, sameHash } from '@/lib/reset-code';

const schema = z.object({ email: z.string().trim().email().max(254), code: z.string().regex(/^\d{6}$/, 'must be 6 digits') });
const WRONG = 'That code isn’t right. Check the email and try again.';

// Step 2: check the 6-digit code and swap it for a short-lived reset token (used by /api/auth/reset).
export const POST = route(async (req) => {
  const d = await body(req, schema);
  const email = d.email.toLowerCase();
  await rateLimit(`reset-verify:${email}`, 10, 15 * 60_000);
  const user = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) throw new HttpError(400, WRONG);
  const row = await db.passwordResetToken.findFirst({ where: { userId: user.id, usedAt: null, codeHash: { not: null } }, orderBy: { createdAt: 'desc' } });
  if (!row || row.expiresAt < new Date()) throw new HttpError(400, 'This code has expired. Please ask for a new one.');
  if (row.attempts >= RESET_CODE_MAX_TRIES) throw new HttpError(429, 'Too many tries. Please ask for a new code.');
  if (!sameHash(row.codeHash!, resetCodeHash(user.id, d.code))) {
    await db.passwordResetToken.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    throw new HttpError(400, WRONG);
  }
  const token = randomToken(32);
  await db.passwordResetToken.update({ where: { id: row.id }, data: { tokenHash: sha256(token), codeHash: null, expiresAt: new Date(Date.now() + 15 * 60_000) } });
  return json({ ok: true, token });
});
