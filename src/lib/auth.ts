import 'server-only';
import bcrypt from 'bcryptjs';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import { db } from './db';
import { randomToken, sha256 } from './crypto';

export const SESSION_COOKIE = 'fw_session';
const REMEMBER_DAYS = 30;
const SESSION_HOURS = 12; // non-remembered sessions expire server-side after 12h (and when the browser closes)

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export function passwordProblems(pw: string): string[] {
  const p: string[] = [];
  if (pw.length < 8) p.push('at least 8 characters');
  if (!/[a-z]/.test(pw)) p.push('a lowercase letter');
  if (!/[A-Z]/.test(pw)) p.push('an uppercase letter');
  if (!/[0-9]/.test(pw)) p.push('a number');
  if (pw.length > 128) p.push('at most 128 characters');
  return p;
}

export async function createSession(userId: string, remember: boolean) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + (remember ? REMEMBER_DAYS * 864e5 : SESSION_HOURS * 36e5));
  const h = await headers();
  await db.session.create({
    data: { id: sha256(token), userId, expiresAt, remember, userAgent: h.get('user-agent')?.slice(0, 200) ?? null },
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    ...(remember ? { maxAge: REMEMBER_DAYS * 86400 } : {}),
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: sha256(token) } });
  jar.delete(SESSION_COOKIE);
}

/** Returns the signed-in user (or null). Cached per request. */
export const getCurrentUser = cache(async () => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { id: sha256(token) }, include: { user: true } });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  // Sliding renewal for remembered sessions.
  if (session.remember && session.expiresAt.getTime() - Date.now() < (REMEMBER_DAYS - 1) * 864e5) {
    await db.session
      .update({ where: { id: session.id }, data: { expiresAt: new Date(Date.now() + REMEMBER_DAYS * 864e5) } })
      .catch(() => {});
  }
  return session.user;
});

export class HttpError extends Error {
  /** `code` is a stable machine-readable reason the client can act on (e.g. 'ai_consent_required'). */
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) throw new HttpError(401, 'Please sign in to continue.');
  return u;
}

const TOO_MANY = 'Too many attempts. Please wait a few minutes and try again.';

// In-memory fallback, used only if the database is unreachable.
const buckets = new Map<string, { count: number; reset: number }>();
function memoryLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return;
  }
  b.count++;
  if (b.count > limit) throw new HttpError(429, TOO_MANY);
}

/**
 * Counts attempts per key in the database, so limits hold across serverless instances.
 * Allows `limit` attempts per `windowMs`; the next one gets a 429. Keys are hashed before storing.
 */
export async function rateLimit(key: string, limit: number, windowMs: number) {
  const id = sha256(`rl:${key}`);
  const now = new Date();
  let count: number;
  try {
    const row = await db.rateLimit.findUnique({ where: { key: id } });
    if (!row || row.resetAt < now) {
      const resetAt = new Date(now.getTime() + windowMs);
      await db.rateLimit.upsert({ where: { key: id }, create: { key: id, count: 1, resetAt }, update: { count: 1, resetAt } });
      // Now and then, clear out expired counters.
      if (Math.random() < 0.02) await db.rateLimit.deleteMany({ where: { resetAt: { lt: now } } }).catch(() => {});
      return;
    }
    count = (await db.rateLimit.update({ where: { key: id }, data: { count: { increment: 1 } } })).count;
  } catch {
    return memoryLimit(key, limit, windowMs);
  }
  if (count > limit) throw new HttpError(429, TOO_MANY);
}
