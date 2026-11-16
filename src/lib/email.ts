import 'server-only';
import nodemailer from 'nodemailer';

type Mail = { to: string; subject: string; text: string; html?: string };

/** Which email provider is configured (Resend API preferred, SMTP as fallback). */
export function emailProvider(): 'resend' | 'smtp' | null {
  if (process.env.RESEND_API_KEY) return 'resend';
  if (process.env.SMTP_HOST) return 'smtp';
  return null;
}

/**
 * Sends an email. Returns true when the provider accepted it.
 * Note: until a domain is verified in Resend, Resend only delivers mail sent from
 * onboarding@resend.dev to the Resend account owner's own address.
 */
export async function sendEmail(m: Mail): Promise<boolean> {
  const provider = emailProvider();
  if (provider === 'resend') {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || 'FuelWell <onboarding@resend.dev>', to: [m.to], subject: m.subject, text: m.text, html: m.html }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) {
      console.error('[email] Resend rejected the message', r.status, await r.text().catch(() => ''));
      return false;
    }
    return true;
  }
  if (provider === 'smtp') {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    await transport.sendMail({ from: process.env.EMAIL_FROM || process.env.SMTP_FROM || 'FuelWell <no-reply@example.com>', ...m });
    return true;
  }
  return false;
}
