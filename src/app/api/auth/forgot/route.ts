import crypto from 'node:crypto';
import { z } from 'zod';
import { emailProvider, sendEmail } from '@/lib/email';
import { db } from '@/lib/db';
import { body, json, route } from '@/lib/api';
import { rateLimit } from '@/lib/auth';
import { randomToken, sha256 } from '@/lib/crypto';
import { resetCodeHash, RESET_CODE_MINUTES } from '@/lib/reset-code';

const schema = z.object({ email: z.string().trim().email().max(254) });

// Step 1 of a password reset: email a 6-digit code (valid 10 minutes, 5 tries).
export const POST = route(async (req) => {
  const d = await body(req, schema);
  const email = d.email.toLowerCase();
  await rateLimit(`forgot:${email}`, 3, 15 * 60_000);
  const user = await db.user.findUnique({ where: { email } });
  const generic = { ok: true, message: `If an account exists for that email, we’ve sent a 6-digit code. It expires in ${RESET_CODE_MINUTES} minutes.` };
  if (!user) return json(generic);

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await db.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });
  await db.passwordResetToken.create({
    data: { userId: user.id, tokenHash: sha256(randomToken(32)), codeHash: resetCodeHash(user.id, code), expiresAt: new Date(Date.now() + RESET_CODE_MINUTES * 60_000) },
  });

  if (emailProvider()) {
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    const sent = await sendEmail({
      to: user.email,
      subject: `${code} is your FuelWell code`,
      text: `Hi ${user.firstName},\n\nYour FuelWell password reset code is: ${code}\n\nIt expires in ${RESET_CODE_MINUTES} minutes. If you didn’t ask for this, you can ignore this email.`,
      html: `<p>Hi ${esc(user.firstName)},</p><p>Your FuelWell password reset code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0">${code}</p><p style="color:#666">It expires in ${RESET_CODE_MINUTES} minutes. If you didn’t ask for this, you can ignore this email.</p>`,
    }).catch((e) => { console.error('[email] send failed', e); return false; });
    if (!sent) console.error(`[password reset] email to user ${user.id} was not delivered`);
    return json(generic);
  }
  // No email service configured: only development shows the code (never in production).
  if (process.env.NODE_ENV !== 'production') console.info(`[password reset] code for ${user.email}: ${code}`);
  return json({ ...generic, ...(process.env.NODE_ENV !== 'production' ? { devCode: code } : {}) });
});
