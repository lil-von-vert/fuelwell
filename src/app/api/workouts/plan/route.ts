import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, q, withCtx } from '@/lib/api';
import { getWeekPlan } from '@/lib/fitness';
import { addDays } from '@/lib/shared/dates';
import { HttpError } from '@/lib/auth';
import { afterChange } from '@/lib/engagement';

export const GET = withCtx(async (req, ctx) => {
  const { weekStart, days } = await getWeekPlan(ctx, q(req, 'date') ?? ctx.today);
  const logs = await db.workoutLog.findMany({ where: { userId: ctx.userId, date: { gte: weekStart, lte: addDays(weekStart, 6) } } });
  return json({
    weekStart, today: ctx.today, isMinor: ctx.isMinor,
    days: days.map((d) => ({ ...d, completed: logs.some((l) => l.date === d.date && (l.source === 'plan' ? l.title === d.title : true)), logs: logs.filter((l) => l.date === d.date).map((l) => ({ id: l.id, type: l.type, durationMin: l.durationMin })) })),
  });
});

// POST { date, regenerate } regenerates the week; { date, complete: true } marks that day's planned workout done.
export const POST = withCtx(async (req, ctx) => {
  const d = await body(req, z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), regenerate: z.boolean().optional(), complete: z.boolean().optional(), durationMin: z.number().int().min(1).max(600).optional(), effort: z.number().int().min(1).max(10).optional(), notes: z.string().max(1000).optional() }));
  if (d.regenerate) {
    await getWeekPlan(ctx, d.date, true);
    return json({ ok: true });
  }
  if (d.complete) {
    if (d.date > ctx.today) throw new HttpError(400, 'You can only complete workouts for today or earlier.');
    const { days } = await getWeekPlan(ctx, d.date);
    const w = days.find((x) => x.date === d.date);
    if (!w || w.kind === 'rest') throw new HttpError(400, 'No planned workout on that day.');
    const typeMap: Record<string, string> = { strength: 'Strength training', cardio: 'Running', conditioning: 'HIIT / conditioning', sport: 'Team sport', mobility: 'Mobility / stretching' };
    let type = typeMap[w.kind] ?? 'Other';
    if (w.kind === 'cardio' || w.kind === 'conditioning') type = /bike|ride/i.test(w.title) ? 'Cycling' : /walk/i.test(w.title) ? 'Walking' : /swim/i.test(w.title) ? 'Swimming' : w.kind === 'conditioning' ? 'HIIT / conditioning' : 'Running';
    if (w.kind === 'sport') type = /jiu|bjj|mma|box|wrestl|taekwondo|karate|judo|muay/i.test(w.title) ? 'Martial arts' : /tennis/i.test(w.title) ? 'Tennis / racquet' : /yoga/i.test(w.title) ? 'Yoga' : /pilates/i.test(w.title) ? 'Pilates' : 'Team sport';
    await db.workoutLog.create({
      data: {
        userId: ctx.userId, date: d.date, type, title: w.title, durationMin: d.durationMin ?? w.duration, effort: d.effort ?? null, notes: d.notes ?? null, source: 'plan',
        exercises: JSON.stringify(w.exercises.filter((e) => e.sets).map((e) => ({ name: e.name, sets: e.sets, reps: e.reps }))),
      },
    });
    await afterChange(ctx);
    return json({ ok: true });
  }
  throw new HttpError(400, 'Nothing to do');
});
