import { body, json, withCtx } from '@/lib/api';
import { prefsSchema, readPrefs, savePrefs } from '@/lib/prefs';

export const GET = withCtx(async (_req, ctx) => json(await readPrefs(ctx.userId)));

export const PUT = withCtx(async (req, ctx) => {
  const d = await body(req, prefsSchema.partial());
  return json(await savePrefs(ctx.userId, d));
});
