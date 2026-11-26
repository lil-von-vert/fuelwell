import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { addDays } from '@/lib/shared/dates';
import { ACHIEVEMENTS, CHALLENGES, DONE, POINTS, ensureCatalog, metricValue, pointsFor, refreshChallenges } from '@/lib/engagement';

// Challenges: daily ones are always on; weekly and monthly ones run from the day you start them.
// All progress is computed from the user's own logs.
export const GET = withCtx(async (_req, ctx) => {
  await ensureCatalog();
  await refreshChallenges(ctx);
  const mine = await db.userChallenge.findMany({ where: { userId: ctx.userId }, include: { challenge: true }, orderBy: { createdAt: 'desc' } });
  const unlocked = await db.userAchievement.findMany({ where: { userId: ctx.userId } });
  const reward = (key: string) => ACHIEVEMENTS.find((a) => a.id === key)?.name ?? null;

  const daily = await Promise.all(CHALLENGES.filter((c) => c.period === 'daily').map(async (c) => {
    const rec = mine.find((m) => m.challengeId === c.id && m.startDate === ctx.today);
    const done = rec && DONE.includes(rec.status);
    const progress = done ? c.target : Math.min(c.target, await metricValue(ctx, c.metric, ctx.today, ctx.today));
    return { id: c.id, ucId: rec?.id ?? null, name: c.name, description: c.description, how: c.how, icon: c.icon, period: c.period, target: c.target, progress, points: POINTS.daily, status: done ? rec!.status : 'in_progress', reward: null, endDate: ctx.today };
  }));

  const longer = CHALLENGES.filter((c) => c.period !== 'daily').map((c) => {
    const active = mine.find((m) => m.challengeId === c.id && m.status === 'active');
    const toCollect = mine.find((m) => m.challengeId === c.id && m.status === 'completed');
    const rec = toCollect ?? active;
    return {
      id: c.id, ucId: rec?.id ?? null, name: c.name, description: c.description, how: c.how, icon: c.icon, period: c.period, target: c.target,
      progress: rec ? Math.min(c.target, toCollect ? c.target : rec.progress) : 0, points: POINTS[c.period],
      status: toCollect ? 'completed' : active ? 'active' : 'available', reward: reward(c.reward), endDate: rec?.endDate ?? null,
      timesDone: mine.filter((m) => m.challengeId === c.id && DONE.includes(m.status)).length,
    };
  });

  return json({
    today: ctx.today,
    points: await pointsFor(ctx.userId),
    daily,
    weekly: longer.filter((c) => c.period === 'weekly'),
    monthly: longer.filter((c) => c.period === 'monthly'),
    activeCount: mine.filter((m) => m.status === 'active').length,
    history: mine.filter((m) => m.status !== 'active' && !(m.status === 'left')).slice(0, 40).map((m) => ({
      id: m.id, name: m.challenge.name, period: m.challenge.period, status: m.status, progress: m.progress, target: m.challenge.target,
      startDate: m.startDate, endDate: m.endDate, completedAt: m.completedAt, points: DONE.includes(m.status) ? POINTS[m.challenge.period] : 0,
    })),
    achievements: ACHIEVEMENTS.map((a) => ({ ...a, unlockedAt: unlocked.find((u) => u.achievementId === a.id)?.unlockedAt ?? null })),
  });
});

// POST { challengeId } starts a weekly/monthly challenge. POST { collect: ucId } collects a completed one's points.
export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ challengeId: z.string().optional(), collect: z.string().optional() }));
  await ensureCatalog();
  if (d.collect) {
    const uc = await db.userChallenge.findFirst({ where: { id: d.collect, userId: ctx.userId }, include: { challenge: true } });
    if (!uc) throw new HttpError(404, 'Challenge not found');
    if (uc.status !== 'completed') throw new HttpError(400, uc.status === 'collected' ? 'You already collected these points.' : 'Finish the challenge first.');
    await db.userChallenge.update({ where: { id: uc.id }, data: { status: 'collected' } });
    return json({ ok: true, added: POINTS[uc.challenge.period] ?? 0, points: await pointsFor(ctx.userId) });
  }
  const c = CHALLENGES.find((x) => x.id === d.challengeId);
  if (!c) throw new HttpError(404, 'Challenge not found');
  if (c.period === 'daily') throw new HttpError(400, 'Daily challenges are always on — just log your day.');
  const exists = await db.userChallenge.findFirst({ where: { userId: ctx.userId, challengeId: c.id, status: { in: ['active', 'completed'] } } });
  if (exists) throw new HttpError(409, exists.status === 'completed' ? 'Collect your points for this one first.' : 'You’re already doing this challenge.');
  const activeCount = await db.userChallenge.count({ where: { userId: ctx.userId, status: 'active' } });
  if (activeCount >= 5) throw new HttpError(400, 'You have 5 challenges running — finish or leave one first. Fewer goals at once are easier to keep.');
  const start = ctx.today;
  const end = addDays(ctx.today, c.period === 'weekly' ? 6 : 29);
  const progress = await metricValue(ctx, c.metric, start, ctx.today);
  await db.userChallenge.create({ data: { userId: ctx.userId, challengeId: c.id, startDate: start, endDate: end, progress: Math.min(progress, c.target) } });
  await refreshChallenges(ctx);
  return json({ ok: true });
});

export const DELETE = withCtx(async (req, ctx) => {
  const id = new URL(req.url).searchParams.get('id');
  const uc = id ? await db.userChallenge.findFirst({ where: { id, userId: ctx.userId, status: 'active' } }) : null;
  if (!uc) throw new HttpError(404, 'Challenge not found');
  await db.userChallenge.update({ where: { id: uc.id }, data: { status: 'left' } });
  return json({ ok: true });
});
