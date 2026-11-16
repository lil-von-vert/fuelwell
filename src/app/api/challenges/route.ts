import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { addDays } from '@/lib/shared/dates';
import { ACHIEVEMENTS, CHALLENGES, ensureCatalog, metricValue, periodFor, refreshChallenges } from '@/lib/engagement';

export const GET = withCtx(async (_req, ctx) => {
  await ensureCatalog();
  await refreshChallenges(ctx);
  const mine = await db.userChallenge.findMany({ where: { userId: ctx.userId }, include: { challenge: true }, orderBy: { createdAt: 'desc' } });
  const unlocked = await db.userAchievement.findMany({ where: { userId: ctx.userId } });
  const active = mine.filter((m) => m.status === 'active');
  return json({
    today: ctx.today,
    catalog: CHALLENGES.map((c) => ({ ...c, active: active.some((a) => a.challengeId === c.id), completedCount: mine.filter((m) => m.challengeId === c.id && m.status === 'completed').length })),
    active: active.map((m) => ({ id: m.id, challengeId: m.challengeId, name: m.challenge.name, description: m.challenge.description, period: m.challenge.period, target: m.challenge.target, progress: m.progress, startDate: m.startDate, endDate: m.endDate, reward: ACHIEVEMENTS.find((a) => a.id === m.challenge.reward)?.name ?? null })),
    history: mine.filter((m) => m.status !== 'active').slice(0, 30).map((m) => ({ id: m.id, name: m.challenge.name, status: m.status, progress: m.progress, target: m.challenge.target, startDate: m.startDate, endDate: m.endDate, completedAt: m.completedAt })),
    achievements: ACHIEVEMENTS.map((a) => ({ ...a, unlockedAt: unlocked.find((u) => u.achievementId === a.id)?.unlockedAt ?? null })),
  });
});

export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ challengeId: z.string() }));
  await ensureCatalog();
  const c = CHALLENGES.find((x) => x.id === d.challengeId);
  if (!c) throw new HttpError(404, 'Challenge not found');
  const exists = await db.userChallenge.findFirst({ where: { userId: ctx.userId, challengeId: c.id, status: 'active' } });
  if (exists) throw new HttpError(409, 'You’re already doing this challenge.');
  const activeCount = await db.userChallenge.count({ where: { userId: ctx.userId, status: 'active' } });
  if (activeCount >= 5) throw new HttpError(400, 'You have 5 active challenges — finish or leave one first. Fewer goals at once makes them easier to keep.');
  // Challenges run for a full period starting the day you join (7 days for weekly, 30 for monthly).
  const start = ctx.today;
  const end = c.period === 'daily' ? ctx.today : addDays(ctx.today, c.period === 'weekly' ? 6 : 29);
  void periodFor;
  const progress = await metricValue(ctx, c.metric, start, ctx.today);
  await db.userChallenge.create({ data: { userId: ctx.userId, challengeId: c.id, startDate: start, endDate: end, progress: Math.min(progress, c.target) } });
  await refreshChallenges(ctx);
  return json({ ok: true });
});

export const DELETE = withCtx(async (req, ctx) => {
  const id = new URL(req.url).searchParams.get('id');
  const uc = id ? await db.userChallenge.findFirst({ where: { id, userId: ctx.userId } }) : null;
  if (!uc) throw new HttpError(404, 'Challenge not found');
  await db.userChallenge.update({ where: { id: uc.id }, data: { status: 'left' } });
  return json({ ok: true });
});
