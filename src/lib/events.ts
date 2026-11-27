import 'server-only';
import type { SpecialEvent } from '@prisma/client';
import type { UserCtx } from './context';
import { aiConfigured, structured, systemPrompt } from './ai';
import { labelOf, EVENT_TYPES } from './shared/options';

export type EventGuidance = { tips: string[]; plate: string[]; restrictionNotes: string[]; source: 'ai' | 'rules' };

const BY_TYPE: Record<string, string[]> = {
  birthday: ['Enjoy the cake — savour a slice you really want, without guilt.', 'Fill part of your plate with any fruit, veggies or protein dishes on offer.', 'Keep a glass of water alongside sweet drinks.'],
  holiday: ['Holiday meals are about tradition and togetherness — enjoy your favourite dishes.', 'Eat your usual breakfast and lunch so you don’t arrive overly hungry.', 'Start with a balanced plate, then go back for seconds of what you love most.', 'A family walk after the meal is a lovely tradition — not a requirement.'],
  wedding: ['Have a normal, balanced meal earlier — receptions often run late.', 'Alternate celebratory drinks with water.', 'Enjoy the dinner and dessert; dancing is a fun bonus.'],
  family: ['Offer to bring a dish you enjoy — like a big salad or fruit platter.', 'Serve yourself the dishes you love and add some vegetables.', 'Focus on the company — eat slowly and enjoy.'],
  restaurant: ['Look at the menu ahead of time if you like to plan.', 'Look for dishes with a protein, a vegetable and a starch, or ask for a side swap.', 'Share a dessert or have your own — whatever you’ll enjoy most.'],
  school: ['Pack a snack and water in case food is limited or served late.', 'If it’s potluck-style, build a balanced plate from what’s there.'],
  vacation: ['Try local foods — it’s part of the experience.', 'Keep a reusable water bottle with you, especially in hot climates.', 'Pack portable snacks (fruit, nuts if safe, crackers) for travel days.', 'Stay active in fun ways: walking tours, swimming, hiking.'],
  outing: ['Bring water and a snack for long days out.', 'Choose meals that fuel the activity — carbohydrates for energy, protein for staying full.'],
  sports: ['Eat a familiar, carbohydrate-rich meal 3–4 hours before competing.', 'Pack snacks like bananas, rice cakes or sandwiches for between games.', 'Recover with protein + carbohydrates afterwards and rehydrate.', 'Don’t try new foods on competition day.'],
  other: ['Eat regular meals beforehand so you arrive comfortably hungry, not starving.', 'Enjoy the food — one meal never defines your habits.'],
};

export function ruleGuidance(ctx: UserCtx, ev: Pick<SpecialEvent, 'type' | 'atRestaurant' | 'expectedFoods' | 'restrictions'>): EventGuidance {
  const tips = [...(BY_TYPE[ev.type] ?? BY_TYPE.other)];
  if (ev.atRestaurant && ev.type !== 'restaurant') tips.push('At the restaurant, look for a protein + vegetables + starch combination, and ask about ingredients if you have allergies.');
  const restrictionNotes: string[] = [];
  const avoid = [...ctx.allergies, ...ctx.intolerances];
  if (avoid.length) restrictionNotes.push(`Tell the host or server about your ${avoid.map((a) => a.replace('_', ' ')).join(', ')} ${ctx.allergies.length ? 'allergy' : 'intolerance'} — ask how dishes are prepared and about cross-contact.`);
  if (ctx.allergies.length) restrictionNotes.push('Bring a safe snack in case options are limited, and carry any prescribed allergy medication.');
  if (ctx.food.vegan || ctx.food.vegetarian) restrictionNotes.push(`Let the host know you’re ${ctx.food.vegan ? 'vegan' : 'vegetarian'}, or offer to bring a dish to share.`);
  if (ev.restrictions) restrictionNotes.push(`Your note for this event: ${ev.restrictions}`);
  return {
    tips,
    plate: ['Half the plate: vegetables, salad or fruit (where available)', 'A quarter: a protein dish', 'A quarter: the starch or dish you’re most excited about', 'Dessert: enjoy it if you want it'],
    restrictionNotes,
    source: 'rules',
  };
}

export async function aiGuidance(ctx: UserCtx, ev: SpecialEvent): Promise<EventGuidance> {
  if (!aiConfigured() || !ctx.aiConsent) return ruleGuidance(ctx, ev);
  const r = await structured<{ tips: string[]; plate: string[]; restrictionNotes: string[] }>({
    system: systemPrompt(ctx, 'You help users enjoy social events and holidays while keeping balanced, sustainable eating habits.'),
    content: `Event: ${ev.name} (${labelOf(EVENT_TYPES, ev.type)}) on ${ev.date}${ev.location ? ` at ${ev.location}` : ''}. Restaurant: ${ev.atRestaurant ? 'yes' : 'no'}. Expected food: ${ev.expectedFoods || 'unknown'}. Event-specific restrictions: ${ev.restrictions || 'none'}.
Give 4–6 practical, enjoyable tips, a "balanced plate" suggestion based on the expected foods, and notes about their allergies/restrictions. Never suggest skipping meals before or after, fasting, compensatory exercise, or restricting.`,
    tool: { name: 'event_tips', description: 'Event guidance', input_schema: { type: 'object', properties: { tips: { type: 'array', items: { type: 'string' } }, plate: { type: 'array', items: { type: 'string' } }, restrictionNotes: { type: 'array', items: { type: 'string' } } }, required: ['tips', 'plate', 'restrictionNotes'] } },
    maxTokens: 1000,
  });
  return { ...r, source: 'ai' };
}
