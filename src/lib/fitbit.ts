import 'server-only';
import crypto from 'node:crypto';
import { db } from './db';
import { decrypt, encrypt } from './crypto';
import { HttpError } from './auth';
import { addDays, dateRange } from './shared/dates';
import type { UserCtx } from './context';

// Fitbit Web API (OAuth 2.0 Authorization Code + PKCE). Docs: https://dev.fitbit.com/build/reference/web-api/
export const FITBIT_SCOPES = ['activity', 'sleep', 'heartrate'];

export function fitbitConfigured() {
  return Boolean(process.env.FITBIT_CLIENT_ID && process.env.FITBIT_CLIENT_SECRET && process.env.APP_SECRET);
}

export function redirectUri(origin: string) {
  return `${process.env.APP_URL || origin}/api/integrations/fitbit/callback`;
}

export function pkce() {
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge, state: crypto.randomBytes(16).toString('base64url') };
}

function basic() {
  return 'Basic ' + Buffer.from(`${process.env.FITBIT_CLIENT_ID}:${process.env.FITBIT_CLIENT_SECRET}`).toString('base64');
}

async function tokenRequest(params: Record<string, string>) {
  const r = await fetch('https://api.fitbit.com/oauth2/token', {
    method: 'POST', headers: { Authorization: basic(), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params),
  });
  const data = await r.json();
  if (!r.ok) throw new HttpError(502, `Fitbit token error: ${data?.errors?.[0]?.message ?? r.status}`);
  return data as { access_token: string; refresh_token: string; expires_in: number; scope: string; user_id: string };
}

export async function exchangeCode(userId: string, code: string, verifier: string, origin: string) {
  const t = await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(origin), code_verifier: verifier, client_id: process.env.FITBIT_CLIENT_ID! });
  const data = { status: 'connected', accessToken: encrypt(t.access_token), refreshToken: encrypt(t.refresh_token), expiresAt: new Date(Date.now() + t.expires_in * 1000), scopes: t.scope, externalUserId: t.user_id, lastError: null };
  await db.integration.upsert({ where: { userId_provider: { userId, provider: 'fitbit' } }, create: { userId, provider: 'fitbit', ...data }, update: data });
}

async function accessToken(userId: string) {
  const i = await db.integration.findUnique({ where: { userId_provider: { userId, provider: 'fitbit' } } });
  if (!i || !i.accessToken || !i.refreshToken) throw new HttpError(400, 'Fitbit is not connected.');
  if (i.expiresAt && i.expiresAt.getTime() > Date.now() + 60_000) return decrypt(i.accessToken);
  const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: decrypt(i.refreshToken) });
  await db.integration.update({ where: { id: i.id }, data: { accessToken: encrypt(t.access_token), refreshToken: encrypt(t.refresh_token), expiresAt: new Date(Date.now() + t.expires_in * 1000) } });
  return t.access_token;
}

async function api<T>(token: string, path: string): Promise<T> {
  const r = await fetch(`https://api.fitbit.com${path}`, { headers: { Authorization: `Bearer ${token}`, 'Accept-Language': 'en_US' } });
  if (r.status === 429) throw new HttpError(429, 'Fitbit rate limit reached — try syncing again in an hour.');
  if (!r.ok) throw new HttpError(502, `Fitbit API error (${r.status}).`);
  return r.json() as Promise<T>;
}

/** Pulls steps, active minutes, resting HR, sleep and logged exercise for the last `days` days. */
export async function syncFitbit(ctx: UserCtx, days = 7) {
  const token = await accessToken(ctx.userId);
  const start = addDays(ctx.today, -(days - 1));
  let imported = 0;
  for (const date of dateRange(start, ctx.today)) {
    const a = await api<{ summary?: { steps?: number; fairlyActiveMinutes?: number; veryActiveMinutes?: number; restingHeartRate?: number } }>(token, `/1/user/-/activities/date/${date}.json`);
    const s = await api<{ summary?: { totalMinutesAsleep?: number } }>(token, `/1.2/user/-/sleep/date/${date}.json`).catch(() => ({ summary: undefined }));
    const data = {
      steps: a.summary?.steps ?? null,
      activeMinutes: (a.summary?.fairlyActiveMinutes ?? 0) + (a.summary?.veryActiveMinutes ?? 0) || null,
      restingHr: a.summary?.restingHeartRate ?? null,
      sleepMinutes: s.summary?.totalMinutesAsleep || null,
    };
    await db.activityDay.upsert({ where: { userId_date_source: { userId: ctx.userId, date, source: 'fitbit' } }, create: { userId: ctx.userId, date, source: 'fitbit', ...data }, update: data });
  }
  const list = await api<{ activities?: { logId: number; activityName: string; duration: number; startTime: string; distance?: number; distanceUnit?: string }[] }>(token, `/1/user/-/activities/list.json?afterDate=${start}&sort=asc&offset=0&limit=50`);
  for (const act of list.activities ?? []) {
    const ext = String(act.logId);
    const exists = await db.workoutLog.findFirst({ where: { userId: ctx.userId, externalId: ext, source: 'fitbit' } });
    if (exists) continue;
    const km = act.distance ? (act.distanceUnit === 'Mile' ? act.distance * 1.60934 : act.distance) : null;
    await db.workoutLog.create({ data: { userId: ctx.userId, date: act.startTime.slice(0, 10), type: mapType(act.activityName), title: act.activityName, durationMin: Math.max(1, Math.round(act.duration / 60000)), distanceKm: km, source: 'fitbit', externalId: ext } });
    imported++;
  }
  await db.integration.update({ where: { userId_provider: { userId: ctx.userId, provider: 'fitbit' } }, data: { lastSyncAt: new Date(), lastError: null } });
  return { days, imported };
}

function mapType(n: string) {
  const s = n.toLowerCase();
  if (/run/.test(s)) return 'Running';
  if (/walk/.test(s)) return 'Walking';
  if (/bike|cycl/.test(s)) return 'Cycling';
  if (/swim/.test(s)) return 'Swimming';
  if (/weight|strength/.test(s)) return 'Strength training';
  if (/yoga/.test(s)) return 'Yoga';
  if (/hike/.test(s)) return 'Hiking';
  if (/interval|hiit|bootcamp/.test(s)) return 'HIIT / conditioning';
  return 'Other';
}

export async function disconnectFitbit(userId: string) {
  const i = await db.integration.findUnique({ where: { userId_provider: { userId, provider: 'fitbit' } } });
  if (!i) return;
  try {
    if (i.accessToken && fitbitConfigured()) {
      await fetch('https://api.fitbit.com/oauth2/revoke', { method: 'POST', headers: { Authorization: basic(), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: decrypt(i.accessToken) }) });
    }
  } catch (e) {
    console.error('Fitbit revoke failed', e);
  }
  await db.integration.delete({ where: { id: i.id } });
}
