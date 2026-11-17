import type { UserCtx } from './context';

/** Fasting tracker: adults only, no challenges, no extended fasts, with medical screening. */
export function fastingEligibility(ctx: UserCtx): { allowed: boolean; reason?: string } {
  if (ctx.isMinor) return { allowed: false, reason: 'Fasting timers are turned off for people under 18. Growing bodies need regular meals and snacks, and fasting isn’t recommended for teenagers without specific medical supervision.' };
  const c = ctx.health.conditions;
  if (c.includes('eating_disorder')) return { allowed: false, reason: 'Because you shared a history of disordered eating, the fasting tracker is turned off to support regular, relaxed eating. Your care team can advise you personally.' };
  if (c.includes('pregnant')) return { allowed: false, reason: 'Fasting isn’t recommended during pregnancy or breastfeeding. Please speak with your healthcare provider.' };
  if (c.includes('diabetes')) return { allowed: true, reason: 'You listed diabetes. Fasting can affect blood sugar and medication needs — please only track fasting windows agreed with your healthcare provider.' };
  return { allowed: true };
}
