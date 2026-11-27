import 'server-only';
import { db, parseJson } from '../db';
import type { UserCtx } from '../context';
import { aiConfigured, structured, systemPrompt } from '../ai';
import { computeTargets, type Targets } from './targets';
import { blockedAllergens } from './planner';
import { fmtTime } from '../shared/dates';

export type Strategy = {
  summary: string;
  sections: { title: string; points: string[] }[];
  source: 'ai' | 'rules';
};

function proteinSources(ctx: UserCtx) {
  const blocked = blockedAllergens(ctx);
  const src: string[] = [];
  if (!ctx.food.vegetarian && !ctx.food.vegan) {
    const m = ctx.food.meats;
    if (m.includes('chicken')) src.push('chicken');
    if (m.includes('turkey')) src.push('turkey');
    if (m.includes('fish') || m.includes('salmon') || m.includes('tuna')) if (!blocked.has('fish')) src.push(m.includes('salmon') ? 'salmon and other fish' : 'fish');
    if (m.includes('beef')) src.push('lean beef');
  }
  if (ctx.food.eggs && !blocked.has('eggs')) src.push('eggs');
  if (ctx.food.dairy && ctx.food.yogurt && !blocked.has('dairy')) src.push('Greek yogurt');
  if (ctx.food.plantProtein && !blocked.has('soy')) src.push('tofu and edamame');
  if (ctx.food.ratings['beans'] !== 'cannot' && ctx.food.ratings['beans'] !== 'dislike') src.push('beans');
  if (ctx.food.ratings['lentils'] !== 'cannot' && ctx.food.ratings['lentils'] !== 'dislike') src.push('lentils');
  return src.slice(0, 6);
}

export function ruleStrategy(ctx: UserCtx, t: Targets): Strategy {
  const sections: Strategy['sections'] = [];
  const protein = proteinSources(ctx);
  const s = ctx.schedule;
  const training = ctx.exerciseDays > 0;
  const fiber = ['oats', 'beans', 'lentils', 'whole-grain bread', 'berries', 'vegetables'].filter((f) => ctx.food.ratings[f.split(' ')[0]] !== 'dislike' && ctx.food.ratings[f.split(' ')[0]] !== 'cannot');

  sections.push({
    title: 'Your daily structure',
    points: [
      `Breakfast around ${fmtTime(s.breakfastTime)}, lunch around ${fmtTime(s.lunchTime)} and dinner around ${fmtTime(s.dinnerTime)}${ctx.food.mealStyle === 'smaller' ? ', with two snacks since you prefer smaller, more frequent meals' : ', plus a planned snack'}.`,
      ctx.food.bringsLunch ? 'Lunches are chosen to pack well and travel to school or work.' : 'Lunches balance convenience with nutrition.',
      ctx.food.prefersQuick || ctx.food.prepTimeMin <= 20 ? `Weekday recipes stay within about ${ctx.food.prepTimeMin} minutes; longer recipes are saved for weekends.` : `Recipes fit your ${ctx.food.prepTimeMin}-minute cooking window, with more involved options on weekends.`,
    ],
  });
  sections.push({
    title: 'Protein & building blocks',
    points: [
      protein.length ? `Your main protein sources: ${protein.join(', ')}.` : 'Include a protein source at each meal.',
      t.macros ? `Estimated protein: about ${t.macros.proteinG} g per day (${t.macros.proteinPerKg} g/kg), spread across meals.` : 'Aim for a protein food at every meal and most snacks.',
      'Healthy fats from olive oil, avocado, nuts and seeds (where safe for you) support heart health and absorption of vitamins A, D, E and K.',
    ],
  });
  sections.push({
    title: 'Fiber, fruits & vegetables',
    points: [
      `Fiber-rich staples in your plan: ${fiber.join(', ')}.`,
      t.macros ? `Fiber target: about ${t.macros.fiberG} g per day.` : 'Try to include fruit or vegetables at every meal.',
      'Aim for a variety of colours across the week — each colour brings different nutrients.',
    ],
  });
  if (training) {
    sections.push({
      title: 'Training nutrition',
      points: [
        `Pre-workout (1–3 hours before): carbohydrate-rich and easy to digest — e.g. a banana with toast, oats, or rice cakes.`,
        `Post-workout (within ~2 hours): protein + carbohydrate — e.g. ${protein[0] ?? 'yogurt'} with rice or potatoes, or a smoothie.`,
        ctx.martialArts || ctx.competitive ? 'On hard sparring or competition days, don’t train on empty — have a planned snack and fluids ready.' : 'On rest days, keep meals regular — recovery still needs fuel.',
      ],
    });
  }
  sections.push({
    title: 'Hydration',
    points: [`Daily goal: about ${(t.hydrationMl / 1000).toFixed(1)} L of fluids. ${t.hydrationNote}`, training ? 'Drink 400–600 ml in the 2 hours before training and sip during longer sessions.' : 'Spread drinks evenly through the day.'],
  });
  if (t.goalWeight && t.energy) {
    const unit = ctx.units.weight;
    const show = (kg: number) => (unit === 'lb' ? `${Math.round(kg * 2.20462)} lb` : `${Math.round(kg * 10) / 10} kg`);
    const lose = ctx.weightGoal === 'lose';
    sections.unshift({
      title: 'Your goal weight',
      points: t.goalWeight.reached
        ? [`You’ve reached your goal of ${show(t.goalWeight.kg)}. Your daily calories are now set to help you maintain it.`, 'Keep the same balanced meals and regular activity — no need to keep cutting back.']
        : [
          `Goal: ${show(t.goalWeight.kg)} (now ${show(ctx.weightKg!)}). At a healthy pace of about ${lose ? '0.5 kg / 1 lb' : '0.25 kg / 0.5 lb'} per week, that’s roughly ${t.goalWeight.weeks} weeks.`,
          lose ? `Your daily target of about ${t.energy.target.toLocaleString()} kcal is a moderate ${Math.abs(t.energy.adjustment)} kcal below what you burn — never below your resting needs.` : `Your daily target of about ${t.energy.target.toLocaleString()} kcal adds a modest ${t.energy.adjustment} kcal above what you burn.`,
          lose ? 'Keep protein high and meals filling (vegetables, beans, whole grains) so you stay full and keep your muscle.' : 'Add an extra snack and pair it with strength training so most of the gain is muscle.',
          'Progress is rarely a straight line — weigh yourself at the same time of day and look at the weekly trend.',
        ],
    });
  }
  if (t.guidance.length) sections.push({ title: ctx.isMinor ? 'Growing & performing' : 'Things to know', points: t.guidance });

  const goalsText = ctx.goals.length ? ctx.goals.slice(0, 3).join(', ').replace(/_/g, ' ') : 'overall health';
  const summary = ctx.isMinor
    ? `${ctx.firstName}, your plan focuses on regular, balanced meals that fuel growth, energy and ${training ? 'your training' : 'everyday activity'} — built around foods you enjoy and safe for your allergies and preferences.`
    : `${ctx.firstName}, your plan is built around your goals (${goalsText})${t.energy ? `, an estimated ${t.energy.target.toLocaleString()} kcal per day` : ''}, your schedule and the foods you enjoy — while avoiding everything on your restriction list.`;
  return { summary, sections, source: 'rules' };
}

export async function generateNutritionPlan(ctx: UserCtx, useAI = true) {
  const targets = computeTargets(ctx);
  let strategy = ruleStrategy(ctx, targets);
  let aiGenerated = false;
  if (useAI && aiConfigured() && ctx.aiConsent) {
    try {
      const ai = await structured<{ summary: string; sections: { title: string; points: string[] }[] }>({
        system: systemPrompt(ctx, 'You are FuelWell’s nutrition planning assistant. Write a personalised nutrition strategy for the user.'),
        content: `Write the user's personalised nutrition strategy. Use these computed targets (do not change the numbers${ctx.isMinor ? '; this user is a minor so DO NOT mention calories or macro gram targets' : ''}): ${JSON.stringify({ energy: targets.energy, macros: targets.macros, hydrationMl: targets.hydrationMl, weightManagement: targets.weightManagement, goalWeight: targets.goalWeight, currentWeightKg: ctx.isMinor ? undefined : ctx.weightKg })}.
${targets.goalWeight ? `The user has a goal weight of ${targets.goalWeight.kg} kg (now ${ctx.weightKg} kg; ${targets.goalWeight.reached ? 'goal reached — focus on maintaining' : `about ${targets.goalWeight.weeks} weeks at a gradual, healthy pace`}). Start with a section titled "Your goal weight" explaining how the plan gets them there safely and sustainably (filling, protein-rich meals; no crash dieting, skipped meals or extreme restriction). Use the user's weight unit (${ctx.units.weight}).\n` : ''}Include sections: daily structure tied to their schedule; protein sources they actually eat; fiber & produce; pre- and post-workout fuel tied to their training times and sports; hydration; recovery; any cautions from their health info (encourage professional guidance, never diagnose). 4–7 sections, 2–4 concise points each, every point specific to this user.`,
        tool: {
          name: 'nutrition_strategy', description: 'Personalised nutrition strategy',
          input_schema: { type: 'object', properties: { summary: { type: 'string' }, sections: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, points: { type: 'array', items: { type: 'string' } } }, required: ['title', 'points'] } } }, required: ['summary', 'sections'] },
        },
        maxTokens: 2000,
      });
      strategy = { ...ai, source: 'ai' };
      aiGenerated = true;
    } catch (e) {
      console.error('AI strategy failed; using rule-based strategy', e);
    }
  }
  return db.nutritionPlan.create({ data: { userId: ctx.userId, targets: JSON.stringify(targets), strategy: JSON.stringify(strategy), aiGenerated } });
}

export async function latestNutritionPlan(ctx: UserCtx) {
  const p = await db.nutritionPlan.findFirst({ where: { userId: ctx.userId }, orderBy: { createdAt: 'desc' } });
  if (!p) return null;
  return { id: p.id, createdAt: p.createdAt, aiGenerated: p.aiGenerated, targets: computeTargets(ctx), strategy: parseJson<Strategy>(p.strategy, { summary: '', sections: [], source: 'rules' }) };
}
