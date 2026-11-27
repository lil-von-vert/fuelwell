import { z } from 'zod';
import { body, json, withCtx } from '@/lib/api';
import { aiConfigured, aiErrorMessage, requireAiConsent, structured, systemPrompt } from '@/lib/ai';
import { HttpError } from '@/lib/auth';
import { ingredientConflict } from '@/lib/nutrition/planner';
import { dayInfo } from '@/lib/nutrition/planner';
import { fmtTime } from '@/lib/shared/dates';

type AIMeal = {
  name: string; prep: number; portion: string; benefits: string; why: string;
  ingredients: { name: string; qty: number; unit: string }[]; steps: string[];
  nutrition: { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
};

// POST /api/meals/ai { date, slot, request } — Claude creates new meal ideas that respect the profile.
export const POST = withCtx(async (req, ctx) => {
  requireAiConsent(ctx);
  if (!aiConfigured()) throw new HttpError(503, 'AI meal creation needs ANTHROPIC_API_KEY. The library-based “Replace meal” options still work without it.');
  const d = await body(req, z.object({ date: z.string(), slot: z.enum(['breakfast', 'lunch', 'dinner', 'snack']), request: z.string().max(300).optional(), avoidNames: z.array(z.string().max(100)).max(20).optional() }));
  const day = await dayInfo(ctx, d.date);
  try {
    const out = await structured<{ meals: AIMeal[] }>({
      system: systemPrompt(ctx, 'You are FuelWell’s recipe developer. Create realistic, tasty home recipes.'),
      content: `Create 3 different ${d.slot} ideas for ${d.date} (${day.dayType}${day.training ? `, training day${day.trainingTime ? ` at ${fmtTime(day.trainingTime)}` : ''}` : ', rest day'}).
${d.request ? `User request: "${d.request}".` : ''}${d.avoidNames?.length ? ` Do not repeat: ${d.avoidNames.join(', ')}.` : ''}
Respect all allergies, restrictions, dislikes, budget, cooking time and equipment. Use common grocery ingredients with quantities (g, ml, tbsp, tsp, cups, or whole items). Give honest per-serving nutrition ESTIMATES. "why" should explain in 1–2 sentences why it suits this user.`,
      tool: {
        name: 'meal_ideas', description: 'Three meal ideas',
        input_schema: {
          type: 'object', required: ['meals'],
          properties: {
            meals: {
              type: 'array', items: {
                type: 'object', required: ['name', 'prep', 'portion', 'benefits', 'why', 'ingredients', 'steps', 'nutrition'],
                properties: {
                  name: { type: 'string' }, prep: { type: 'integer' }, portion: { type: 'string' }, benefits: { type: 'string' }, why: { type: 'string' },
                  ingredients: { type: 'array', items: { type: 'object', required: ['name', 'qty', 'unit'], properties: { name: { type: 'string' }, qty: { type: 'number' }, unit: { type: 'string' } } } },
                  steps: { type: 'array', items: { type: 'string' } },
                  nutrition: { type: 'object', required: ['kcal', 'protein', 'carbs', 'fat', 'fiber'], properties: { kcal: { type: 'number' }, protein: { type: 'number' }, carbs: { type: 'number' }, fat: { type: 'number' }, fiber: { type: 'number' } } },
                },
              },
            },
          },
        },
      },
      maxTokens: 3000,
    });
    // Defence in depth: drop any AI meal that conflicts with the user's restrictions.
    const meals = (out.meals ?? []).map((m) => ({ ...m, conflicts: m.ingredients.map((i) => ingredientConflict(ctx, i.name)).filter(Boolean) as string[] }));
    const safe = meals.filter((m) => !m.conflicts.length);
    return json({
      meals: safe.map((m) => ({
        name: m.name, prep: m.prep, portion: m.portion, benefits: m.benefits, reasons: [m.why], steps: m.steps,
        ingredients: m.ingredients.map((i) => ({ name: i.name, qty: i.qty, unit: i.unit })),
        nutrition: m.nutrition, aiGenerated: true,
      })),
      removed: meals.length - safe.length,
    });
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(502, aiErrorMessage(e));
  }
});
