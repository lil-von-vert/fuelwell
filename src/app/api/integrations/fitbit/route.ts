import { db } from '@/lib/db';
import { json, withCtx } from '@/lib/api';
import { disconnectFitbit, syncFitbit } from '@/lib/fitbit';
import { HttpError } from '@/lib/auth';
import { afterChange } from '@/lib/engagement';

// POST — sync now
export const POST = withCtx(async (_req, ctx) => {
  try {
    const r = await syncFitbit(ctx, 7);
    await afterChange(ctx);
    return json({ ok: true, ...r });
  } catch (e) {
    const msg = e instanceof HttpError ? e.message : 'Fitbit sync failed.';
    await db.integration.updateMany({ where: { userId: ctx.userId, provider: 'fitbit' }, data: { lastError: msg } });
    throw e instanceof HttpError ? e : new HttpError(502, msg);
  }
});

// DELETE — disconnect, revoke tokens. Imported data is kept unless deleteData=1.
export const DELETE = withCtx(async (req, ctx) => {
  await disconnectFitbit(ctx.userId);
  if (new URL(req.url).searchParams.get('deleteData') === '1') {
    await db.activityDay.deleteMany({ where: { userId: ctx.userId, source: 'fitbit' } });
    await db.workoutLog.deleteMany({ where: { userId: ctx.userId, source: 'fitbit' } });
  }
  return json({ ok: true });
});
