import 'server-only';
import crypto from 'node:crypto';

export const RESET_CODE_MINUTES = 10;
export const RESET_CODE_MAX_TRIES = 5;

/** Codes are stored only as a keyed hash tied to the user. */
export function resetCodeHash(userId: string, code: string) {
  const secret = process.env.APP_SECRET || 'dev-only-secret';
  return crypto.createHmac('sha256', secret).update(`${userId}:${code}`).digest('hex');
}

export function sameHash(a: string, b: string) {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
