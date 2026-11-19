import { z } from 'zod';
import { db } from '@/lib/db';
import { authed, body, json } from '@/lib/api';
import { destroySession, HttpError, verifyPassword } from '@/lib/auth';

// PUT — change username and/or email (requires current password)
export const PUT = authed(async (req, user) => {
  const d = await body(req, z.object({
    username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_.]+$/, 'may only contain letters, numbers, dots and underscores').optional(),
    email: z.string().trim().email().max(254).optional(),
    currentPassword: z.string().min(1),
  }));
  if (!(await verifyPassword(d.currentPassword, user.passwordHash))) throw new HttpError(401, 'Your current password is incorrect.');
  const data: { username?: string; email?: string } = {};
  if (d.username && d.username.toLowerCase() !== user.username) {
    const u = d.username.toLowerCase();
    if (await db.user.findUnique({ where: { username: u } })) throw new HttpError(409, 'That username is already taken.');
    data.username = u;
  }
  if (d.email && d.email.toLowerCase() !== user.email) {
    const e = d.email.toLowerCase();
    if (await db.user.findUnique({ where: { email: e } })) throw new HttpError(409, 'That email is already in use.');
    data.email = e;
  }
  if (Object.keys(data).length) await db.user.update({ where: { id: user.id }, data });
  return json({ ok: true });
});

// DELETE — permanently delete the account and all associated data (cascade).
export const DELETE = authed(async (req, user) => {
  const d = await body(req, z.object({ password: z.string().min(1), confirm: z.literal('DELETE') }));
  if (!(await verifyPassword(d.password, user.passwordHash))) throw new HttpError(401, 'Your password is incorrect.');
  await destroySession();
  await db.supportMessage.deleteMany({ where: { userId: user.id } });
  await db.user.delete({ where: { id: user.id } }); // every user-owned table cascades
  return json({ ok: true });
});
