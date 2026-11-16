import { z } from 'zod';
import { authed, body, json } from '@/lib/api';
import { completeOnboarding, propagate, readProfile, saveSection, sectionSchemas, type Section } from '@/lib/profile';

export const GET = authed(async (_req, user) => json(await readProfile(user.id)));

const schema = z.object({
  sections: z.record(z.unknown()),
  complete: z.boolean().optional(),
});

export const PUT = authed(async (req, user) => {
  const d = await body(req, schema);
  const names = Object.keys(d.sections).filter((k): k is Section => k in sectionSchemas);
  for (const s of names) await saveSection(user.id, s, d.sections[s]);
  if (d.complete) await completeOnboarding(user.id);
  else await propagate(user.id, names);
  return json({ ok: true, profile: await readProfile(user.id) });
});
