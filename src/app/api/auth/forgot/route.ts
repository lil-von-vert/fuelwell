import { z } from 'zod';
import { emailProvider, sendEmail } from '@/lib/email';
import { db } from '@/lib/db';
import { body, json, route } from '@/lib/api';
import { rateLimit } from '@/lib/auth';
import { randomToken, sha256 } from '@/lib/crypto';

const schema = z.object({ email: z.string().trim().email().max(254) });

export const POST = route(async (req) => {
  const d = await body(req, schema);
  const email = d.email.toLowerCase();
  rateLimit(`forgot:${email}`, 3, 15 * 60_000);
  const user = await db.user.findUnique({ where: { email } });
  const generic = { ok: true, message: 'If an account exists for that email, we’ve sent a link to reset your password. It expires in 1 hour.' };
  if (!user) return json(generic);

  const token = randomToken(32);
  await db.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });
  await db.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600_000) } });
  const base = process.env.APP_URL || new URL(req.url).origin;
  const link = `${base}/reset-password?token=${token}`;

  if (emailProvider()) {
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    const sent = await sendEmail({
      to: user.email,
      subject: 'Reset your FuelWell password',
      text: `Hi ${user.firstName},\n\nUse this link to reset your password (valid for 1 hour):\n${link}\n\nIf you didn’t request this, you can ignore this email.`,
      html: `<p>Hi ${esc(user.firstName)},</p><p>Use the button below to reset your FuelWell password. The link is valid for 1 hour.</p><p><a href="${link}" style="display:inline-block;background:#0c9270;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600">Reset password</a></p><p style="color:#667">If you didn’t request this, you can ignore this email.</p>`,
    }).catch((e) => { console.error('[email] send failed', e); return false; });
    if (!sent) console.error(`[password reset] email to user ${user.id} was not delivered`);
    return json(generic);
  }
  // No email service configured: log the link for the developer. Only expose it in the response in development.
  console.info(`[password reset] ${user.email}: ${link}`);
  return json({ ...generic, ...(process.env.NODE_ENV !== 'production' ? { devLink: link, devNote: 'Email delivery is not configured (no RESEND_API_KEY or SMTP_HOST), so in development the reset link is shown here and printed in the server console.' } : {}) });
});
