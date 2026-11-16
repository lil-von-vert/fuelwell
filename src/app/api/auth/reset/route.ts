import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, route } from '@/lib/api';
import { hashPassword, HttpError, passwordProblems } from '@/lib/auth';
import { sha256 } from '@/lib/crypto';

const schema = z.object({ token: z.string().min(10).max(200), password: z.string().max(128), confirmPassword: z.string() });

export const POST = route(async (req) => {
  const d = await body(req, schema);
  if (d.password !== d.confirmPassword) throw new HttpError(400, 'Passwords do not match.');
  const problems = passwordProblems(d.password);
  if (problems.length) throw new HttpError(400, `Password needs ${problems.join(', ')}.`);
  const t = await db.passwordResetToken.findUnique({ where: { tokenHash: sha256(d.token) } });
  if (!t || t.usedAt || t.expiresAt < new Date()) throw new HttpError(400, 'This reset link is invalid or has expired. Please request a new one.');
  await db.$transaction([
    db.user.update({ where: { id: t.userId }, data: { passwordHash: await hashPassword(d.password) } }),
    db.passwordResetToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    db.session.deleteMany({ where: { userId: t.userId } }), // sign out everywhere
  ]);
  return json({ ok: true });
});
