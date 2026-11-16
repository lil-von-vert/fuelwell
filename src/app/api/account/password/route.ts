import { z } from 'zod';
import { db } from '@/lib/db';
import { authed, body, json } from '@/lib/api';
import { createSession, hashPassword, HttpError, passwordProblems, verifyPassword } from '@/lib/auth';

export const PUT = authed(async (req, user) => {
  const d = await body(req, z.object({ currentPassword: z.string().min(1), newPassword: z.string().max(128), confirmPassword: z.string() }));
  if (!(await verifyPassword(d.currentPassword, user.passwordHash))) throw new HttpError(401, 'Your current password is incorrect.');
  if (d.newPassword !== d.confirmPassword) throw new HttpError(400, 'New passwords do not match.');
  const p = passwordProblems(d.newPassword);
  if (p.length) throw new HttpError(400, `Password needs ${p.join(', ')}.`);
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(d.newPassword) } });
  // Sign out other devices, keep this one signed in.
  await db.session.deleteMany({ where: { userId: user.id } });
  await createSession(user.id, true);
  return json({ ok: true });
});
