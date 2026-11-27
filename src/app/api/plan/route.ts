import { json, withCtx } from '@/lib/api';
import { generateNutritionPlan, latestNutritionPlan } from '@/lib/nutrition/strategy';
import { aiConfigured, requireAiConsent } from '@/lib/ai';
import { weightScreening } from '@/lib/nutrition/targets';

export const GET = withCtx(async (_req, ctx) => {
  let plan = await latestNutritionPlan(ctx);
  if (!plan && ctx.onboardingComplete) {
    await generateNutritionPlan(ctx, false);
    plan = await latestNutritionPlan(ctx);
  }
  return json({ plan, aiConfigured: aiConfigured(), isMinor: ctx.isMinor, units: ctx.units, screening: ctx.weightGoal === 'lose' ? weightScreening(ctx) : null });
});

// POST — regenerate the personalised strategy (uses Claude when configured)
export const POST = withCtx(async (_req, ctx) => {
  if (aiConfigured()) requireAiConsent(ctx);
  await generateNutritionPlan(ctx, true);
  return json({ plan: await latestNutritionPlan(ctx) });
});
