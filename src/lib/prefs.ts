import 'server-only';
import { z } from 'zod';
import { db, parseJson } from './db';

// Display preferences saved to the account (so they follow the user across devices).
export const HOME_CARDS = ['water', 'activity', 'fasting', 'score', 'fiber', 'workout', 'week', 'recovery', 'achievements', 'progress'] as const;
export const prefsSchema = z.object({
  hiddenCards: z.array(z.enum(HOME_CARDS)).max(HOME_CARDS.length),
  showCalories: z.boolean(),
});
export type Prefs = z.infer<typeof prefsSchema>;
export const DEFAULT_PREFS: Prefs = { hiddenCards: [], showCalories: true };

export async function readPrefs(userId: string): Promise<Prefs> {
  const s = await db.userSettings.findUnique({ where: { userId }, select: { prefs: true } });
  const parsed = prefsSchema.partial().safeParse(parseJson(s?.prefs, {}));
  return { ...DEFAULT_PREFS, ...(parsed.success ? parsed.data : {}) };
}

export async function savePrefs(userId: string, patch: Partial<Prefs>) {
  const next = prefsSchema.parse({ ...(await readPrefs(userId)), ...patch });
  await db.userSettings.upsert({ where: { userId }, create: { userId, prefs: JSON.stringify(next) }, update: { prefs: JSON.stringify(next) } });
  return next;
}
