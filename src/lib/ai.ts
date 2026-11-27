import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import type { UserCtx } from './context';
import { HttpError } from './auth';
import { fmtTime, DAY_SHORT } from './shared/dates';
import { labelOf, ALLERGENS, INTOLERANCES, RESTRICTIONS, CONDITIONS, GOALS } from './shared/options';

export const AI_MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

/** Error code the client uses to show the AI permission sheet and retry. */
export const AI_CONSENT_CODE = 'ai_consent_required';

/**
 * Nothing is sent to the AI provider until the user has explicitly allowed it (Apple 5.1.2(i)).
 * Enforced here on the server, not only by hiding buttons.
 */
export function requireAiConsent(ctx: Pick<UserCtx, 'aiConsent'>) {
  if (!ctx.aiConsent) throw new HttpError(403, 'Please allow AI features first. You can change this anytime in Settings → Data & privacy.', AI_CONSENT_CODE);
}

export function aiConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client: Anthropic | null = null;
function anthropic() {
  if (!aiConfigured()) throw new HttpError(503, 'AI is not configured on this server. Add ANTHROPIC_API_KEY to your .env file (see README).');
  client ??= new Anthropic();
  return client;
}

const SAFETY = `Safety rules you must always follow:
- You are a nutrition and fitness education assistant, not a doctor or registered dietitian. Never diagnose, treat or claim to cure conditions. Encourage professional care for medical questions, symptoms, medications, or eating-disorder concerns.
- Never recommend skipping meals, fasting to compensate for food, "earning" food with exercise, extreme calorie restriction, or rapid weight loss.
- Never suggest foods that conflict with the user's allergies, intolerances or restrictions listed below. If something could contain an allergen (e.g. sauces, baked goods, restaurant food), say to check labels/ask staff.
- Be warm, practical and concise. Prefer whole foods; supplements only as general education, never prescriptions.`;

/** Plain-language profile summary injected into every AI request. */
export function profileSummary(ctx: UserCtx) {
  const lines: string[] = [];
  lines.push(`Name: ${ctx.firstName}. Age: ${ctx.age}${ctx.isMinor ? ' (MINOR — never give calorie targets, macro targets, calorie deficits, weight-loss advice or fasting advice, and never call a food good or bad because of its calories; estimating the calories and nutrients in a food or recipe is fine and expected, because the app shows those numbers to everyone; focus on balanced eating, growth, sport performance and positive habits; suggest involving a parent/guardian and healthcare professional where appropriate)' : ''}.`);
  if (ctx.country) lines.push(`Country: ${ctx.country}.`);
  const avoid = [
    ...ctx.allergies.map((a) => `${labelOf(ALLERGENS, a)} (ALLERGY)`),
    ...ctx.intolerances.map((a) => `${labelOf(INTOLERANCES, a)} (intolerance)`),
    ...ctx.restrictions.map((a) => labelOf(RESTRICTIONS, a)),
  ];
  lines.push(`Allergies/intolerances/restrictions: ${avoid.length ? avoid.join(', ') : 'none reported'}.`);
  const diet: string[] = [];
  if (ctx.food.vegan) diet.push('vegan');
  else if (ctx.food.vegetarian) diet.push('vegetarian');
  else diet.push(`eats: ${ctx.food.meats.join(', ') || 'no meat/fish'}`);
  if (!ctx.food.eggs) diet.push('no eggs');
  if (!ctx.food.dairy) diet.push('no dairy');
  else {
    if (!ctx.food.milk) diet.push('no milk');
    if (!ctx.food.yogurt) diet.push('no yogurt');
    if (!ctx.food.cheese) diet.push('no cheese');
  }
  lines.push(`Diet: ${diet.join('; ')}.`);
  const likes = Object.entries(ctx.food.ratings).filter(([, v]) => v === 'like').map(([k]) => k);
  const dislikes = Object.entries(ctx.food.ratings).filter(([, v]) => v === 'dislike' || v === 'cannot').map(([k]) => k);
  if (likes.length || ctx.food.extraLikes.length) lines.push(`Enjoys: ${[...likes, ...ctx.food.extraLikes].join(', ')}.`);
  if (dislikes.length || ctx.food.extraDislikes.length) lines.push(`Dislikes/avoids (do not suggest): ${[...dislikes, ...ctx.food.extraDislikes].join(', ')}.`);
  lines.push(`Cooking: cooks at home ${ctx.food.cooksAtHome}; up to ${ctx.food.prepTimeMin} min to prepare food; prefers quick meals: ${ctx.food.prefersQuick ? 'yes' : 'no'}; budget: ${ctx.food.budget}; fridge: ${ctx.food.hasFridge ? 'yes' : 'no'}, microwave: ${ctx.food.hasMicrowave ? 'yes' : 'no'}; brings lunch: ${ctx.food.bringsLunch ? 'yes' : 'no'}.`);
  const s = ctx.schedule;
  lines.push(`Schedule: wakes ${fmtTime(s.wakeTime)}, sleeps ${fmtTime(s.sleepTime)}; ${s.occupation}${s.startTime ? ` ${fmtTime(s.startTime)}–${fmtTime(s.endTime)}` : ''} on ${s.workDays.map((d) => DAY_SHORT[d]).join(', ') || 'no fixed days'}; meals around ${fmtTime(s.breakfastTime)}, ${fmtTime(s.lunchTime)}, ${fmtTime(s.dinnerTime)}; exercises ${s.exerciseTime ? `around ${fmtTime(s.exerciseTime)}` : 'at varying times'}.`);
  if (s.commitments.length) lines.push(`Commitments: ${s.commitments.map((c) => `${c.label} (${c.days.map((d) => DAY_SHORT[d]).join('/')} ${fmtTime(c.start)}–${fmtTime(c.end)})`).join('; ')}.`);
  lines.push(`Activity: ${ctx.activityLevel}, ${ctx.exerciseDays} days/week, ~${ctx.workoutMinutes} min; level ${ctx.athleteLevel}; sports: ${ctx.sports.join(', ') || 'none listed'}.`);
  lines.push(`Goals: ${ctx.goals.map((g) => labelOf(GOALS, g)).join(', ') || 'general health'}.`);
  if (!ctx.isMinor && ctx.goalWeightKg && ctx.weightKg && (ctx.weightGoal === 'lose' || ctx.weightGoal === 'gain'))
    lines.push(`Weight goal: ${ctx.weightGoal} weight gradually from ${ctx.weightKg} kg to a goal of ${ctx.goalWeightKg} kg (shows weights in ${ctx.units.weight}). Support this with sustainable, filling meals — never crash dieting.`);
  if (ctx.health.conditions.length) lines.push(`Health considerations (do not diagnose; be cautious): ${ctx.health.conditions.map((c) => labelOf(CONDITIONS, c)).join(', ')}.`);
  if (ctx.health.injuries) lines.push(`Injuries/limitations: ${ctx.health.injuries}.`);
  if (ctx.health.professionalDiet) lines.push(`Follows a clinician-advised diet: ${ctx.health.professionalDietNote ?? 'yes'} — this takes priority.`);
  return lines.join('\n');
}

export function systemPrompt(ctx: UserCtx, role: string) {
  // Every AI request builds its prompt here, so this is the last line of defence for consent.
  requireAiConsent(ctx);
  return `${role}\n\n${SAFETY}\n\nAbout the user:\n${profileSummary(ctx)}`;
}

/** Force a single tool call and return its validated-shape input as structured output. */
export async function structured<T>(opts: {
  system: string;
  content: Anthropic.MessageParam['content'];
  tool: { name: string; description: string; input_schema: Anthropic.Tool['input_schema'] };
  maxTokens?: number;
}): Promise<T> {
  // Uses structured outputs (a JSON schema the response must match). Forced tool calls
  // (tool_choice "tool"/"any") are not supported by current models, so they aren't used.
  const res = await anthropic().messages.create({
    model: AI_MODEL,
    max_tokens: opts.maxTokens ?? 4096,
    system: `${opts.system}\n\nReply only with JSON matching the required schema. ${opts.tool.description}.`,
    output_config: { format: { type: 'json_schema', schema: strictSchema(opts.tool.input_schema) } },
    messages: [{ role: 'user', content: opts.content }],
  });
  if (res.stop_reason === 'max_tokens') throw new HttpError(502, 'The AI response was cut off. Please try again.');
  if (res.stop_reason === 'refusal') throw new HttpError(422, 'The AI couldn’t help with this request.');
  const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
  try {
    return JSON.parse(text) as T;
  } catch {
    console.error('[ai] unparseable structured output', text.slice(0, 500));
    throw new HttpError(502, 'The AI did not return a usable result. Please try again.');
  }
}

/** Structured outputs need closed objects with every property listed as required. */
function strictSchema(s: unknown): Record<string, unknown> {
  if (Array.isArray(s)) return s.map(strictSchema) as unknown as Record<string, unknown>;
  if (!s || typeof s !== 'object') return s as Record<string, unknown>;
  const o: Record<string, unknown> = { ...(s as Record<string, unknown>) };
  if (Array.isArray(o.type)) {
    // e.g. ["number","null"] → anyOf
    const types = o.type as string[];
    delete o.type;
    return { anyOf: types.map((t) => strictSchema({ ...o, type: t })) };
  }
  if (o.type === 'object' && o.properties) {
    const props = o.properties as Record<string, unknown>;
    o.properties = Object.fromEntries(Object.entries(props).map(([k, v]) => [k, strictSchema(v)]));
    o.required = Object.keys(props);
    o.additionalProperties = false;
  }
  if (o.items) o.items = strictSchema(o.items);
  return o;
}

export async function streamChat(system: string, messages: { role: 'user' | 'assistant'; content: string }[], onDone: (text: string) => Promise<void>) {
  const stream = await anthropic().messages.create({ model: AI_MODEL, max_tokens: 1500, system, messages, stream: true });
  const enc = new TextEncoder();
  let full = '';
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const ev of stream) {
          if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
            full += ev.delta.text;
            controller.enqueue(enc.encode(ev.delta.text));
          }
        }
        await onDone(full);
      } catch (e) {
        console.error('AI stream error', e);
        const msg = '\n\n[The AI response was interrupted. Please try again.]';
        full += msg;
        controller.enqueue(enc.encode(msg));
        await onDone(full).catch(() => {});
      } finally {
        controller.close();
      }
    },
  });
}

export function aiErrorMessage(e: unknown) {
  if (e instanceof HttpError) return e.message;
  if (e instanceof Anthropic.APIError) {
    // Full technical detail goes to the server log; users get a plain message.
    console.error('[ai] API error', e.status, e.message);
    if (e.status === 401) return 'The AI service isn’t set up correctly right now. Please try again later.';
    if (e.status === 429 || e.status === 529) return 'The AI service is busy. Please try again in a minute.';
    if (e.status === 400) return 'The AI couldn’t process this request. Try another photo, or log the meal manually.';
    return 'The AI service had a problem. Please try again.';
  }
  console.error('[ai] error', e);
  return 'Could not reach the AI service. Please try again.';
}
