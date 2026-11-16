import { z } from 'zod';
import { body, json, withCtx } from '@/lib/api';
import { aiConfigured, aiErrorMessage, structured, systemPrompt } from '@/lib/ai';
import { HttpError, rateLimit } from '@/lib/auth';
import { ingredientConflict } from '@/lib/nutrition/planner';
import { groupsOf } from '@/lib/shared/foods';

export const maxDuration = 60;

type ScanItem = {
  name: string; ingredients: string[]; portion: string; grams: number | null; confidence: 'high' | 'medium' | 'low';
  groups: string[]; protein_source: boolean; carb_source: boolean; fat_source: boolean; fiber_rich: boolean;
  estimate: { calories: number; protein: number; carbs: number; fat: number; fiber: number };
};
type ScanResult = { is_food: boolean; meal_name: string; items: ScanItem[]; questions: string[]; notes: string; balance_feedback: string };

const schema = z.object({
  image: z.string().min(100).max(7_000_000), // base64 (client resizes to ≤1568px JPEG)
  mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  note: z.string().max(500).optional(),
});

// POST /api/scan — real vision analysis with Claude. Returns ESTIMATES the user reviews and edits before saving.
export const POST = withCtx(async (req, ctx) => {
  if (!aiConfigured()) throw new HttpError(503, 'The AI food scanner needs an Anthropic API key (ANTHROPIC_API_KEY). You can still log this meal manually in the journal.');
  rateLimit(`scan:${ctx.userId}`, 20, 10 * 60_000);
  const d = await body(req, schema);
  try {
    const r = await structured<ScanResult>({
      system: systemPrompt(ctx, 'You are FuelWell’s food recognition assistant. You analyse photos of meals.'),
      content: [
        { type: 'image', source: { type: 'base64', media_type: d.mediaType, data: d.image } },
        {
          type: 'text',
          text: `Identify the foods in this photo. ${d.note ? `The user adds: "${d.note}". ` : ''}
For each distinct food: name, likely ingredients, an approximate portion description (e.g. "about 1 cup", "1 medium fillet (~150 g)"), estimated grams if possible, confidence, food groups (from: fruit, vegetable, whole_grain, grain, protein, dairy, legume, nuts_seeds, healthy_fat, treat, beverage), whether it is a protein/carbohydrate/fat source and fiber-rich, and an ESTIMATED calories/protein/carbs/fat/fiber for the portion shown.
Be honest about uncertainty: portions from a photo are approximate. Hidden ingredients (oil, butter, sauces, dressings) are often invisible — mention them in notes. If something is ambiguous (e.g. type of milk, sauce, portion), add a short clarifying question. If the image is not food, set is_food=false.
balance_feedback: one or two encouraging sentences about the meal's balance (food groups, fiber, protein) — no calorie judgement${ctx.isMinor ? ', and do not mention calories at all' : ''}.`,
        },
      ],
      tool: {
        name: 'food_analysis', description: 'Structured analysis of the foods in the photo',
        input_schema: {
          type: 'object', required: ['is_food', 'meal_name', 'items', 'questions', 'notes', 'balance_feedback'],
          properties: {
            is_food: { type: 'boolean' }, meal_name: { type: 'string' }, notes: { type: 'string' }, balance_feedback: { type: 'string' },
            questions: { type: 'array', items: { type: 'string' } },
            items: {
              type: 'array', items: {
                type: 'object', required: ['name', 'ingredients', 'portion', 'grams', 'confidence', 'groups', 'protein_source', 'carb_source', 'fat_source', 'fiber_rich', 'estimate'],
                properties: {
                  name: { type: 'string' }, ingredients: { type: 'array', items: { type: 'string' } }, portion: { type: 'string' }, grams: { type: ['number', 'null'] },
                  confidence: { type: 'string', enum: ['high', 'medium', 'low'] }, groups: { type: 'array', items: { type: 'string' } },
                  protein_source: { type: 'boolean' }, carb_source: { type: 'boolean' }, fat_source: { type: 'boolean' }, fiber_rich: { type: 'boolean' },
                  estimate: { type: 'object', required: ['calories', 'protein', 'carbs', 'fat', 'fiber'], properties: { calories: { type: 'number' }, protein: { type: 'number' }, carbs: { type: 'number' }, fat: { type: 'number' }, fiber: { type: 'number' } } },
                },
              },
            },
          },
        },
      },
      maxTokens: 2500,
    });
    const items = (r.items ?? []).map((i) => ({
      ...i,
      groups: i.groups?.length ? i.groups : groupsOf(`${i.name} ${i.ingredients.join(' ')}`),
      allergyWarning: [i.name, ...i.ingredients].map((n) => ingredientConflict(ctx, n)).find(Boolean) ?? null,
      estimate: ctx.isMinor ? null : i.estimate,
    }));
    return json({ ...r, items, isMinor: ctx.isMinor, raw: ctx.isMinor ? undefined : r });
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(502, aiErrorMessage(e));
  }
});
