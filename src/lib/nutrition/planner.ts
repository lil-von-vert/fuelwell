import 'server-only';
import { db, parseJson } from '../db';
import type { UserCtx } from '../context';
import { addDays, dateRange, fmtTime, hmToMin, weekdayOf, weekStartOf } from '../shared/dates';
import { allergensOf, groupsOf, meatsOf, type Allergen, type Group } from '../shared/foods';
import { RECIPES, RECIPE_BY_ID, type Ingredient, type Nutrition, type RecipeInfo, type Slot } from './recipes';
import { computeTargets } from './targets';

export const SLOTS: Slot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export type MealSnapshot = {
  name: string;
  recipeId?: string | null;
  ingredients: Ingredient[];
  steps: string[];
  prep: number;
  nutrition?: Nutrition | null; // per serving (estimate)
  nutritionSource: 'library_estimate' | 'ai_estimate' | 'user' | 'none';
  portion: string;
  benefits: string;
  alternatives: string[];
  altIds?: string[];
  reasons: string[];
  tags: string[];
  groups: Group[];
  allergens: Allergen[];
  event?: { id: string; name: string; type: string; guidance?: string[] };
};

const SLOT_SHARE: Record<Slot, number> = { breakfast: 0.25, lunch: 0.3, dinner: 0.3, snack: 0.15 };

// ───────────────────────── Restriction filtering ─────────────────────────

const INTOLERANCE_TO_ALLERGEN: Record<string, Allergen> = { lactose: 'dairy', gluten: 'gluten' };

export function blockedAllergens(ctx: UserCtx): Set<Allergen> {
  const s = new Set<Allergen>();
  const known = ['peanuts', 'tree_nuts', 'dairy', 'eggs', 'gluten', 'soy', 'fish', 'shellfish', 'sesame'];
  for (const a of ctx.allergies) if (known.includes(a)) s.add(a as Allergen);
  for (const i of ctx.intolerances) if (INTOLERANCE_TO_ALLERGEN[i]) s.add(INTOLERANCE_TO_ALLERGEN[i]);
  if (ctx.restrictions.includes('celiac')) s.add('gluten');
  if (!ctx.food.eggs || ctx.food.vegan) s.add('eggs');
  if (!ctx.food.dairy || ctx.food.vegan) s.add('dairy');
  return s;
}

/** Free-text allergies / dislikes that are matched against ingredient names. */
function textBlocks(ctx: UserCtx) {
  const known = ['peanuts', 'tree_nuts', 'dairy', 'eggs', 'gluten', 'soy', 'fish', 'shellfish', 'sesame'];
  return [...ctx.allergies.filter((a) => !known.includes(a)), ...ctx.food.extraDislikes].map((s) => s.toLowerCase()).filter((s) => s.length > 2);
}

export function ingredientConflict(ctx: UserCtx, name: string): string | null {
  const blocked = blockedAllergens(ctx);
  const hit = allergensOf(name).find((a) => blocked.has(a));
  if (hit) return `Contains ${hit.replace('_', ' ')}, which is on your avoid list`;
  const n = name.toLowerCase();
  const t = textBlocks(ctx).find((x) => n.includes(x) || x.includes(n));
  if (t) return `Matches “${t}”, which you avoid`;
  const meats = meatsOf(name);
  if (meats.length && (ctx.food.vegetarian || ctx.food.vegan)) return 'Contains meat or fish (you are vegetarian/vegan)';
  const disallowed = meats.find((m) => !allowedMeats(ctx).has(m));
  if (disallowed) return `Contains ${disallowed}, which you don’t eat`;
  return null;
}

function allowedMeats(ctx: UserCtx) {
  const s = new Set(ctx.food.meats);
  const r = ctx.restrictions;
  if (r.includes('halal') || r.includes('kosher') || r.includes('no_pork')) s.delete('pork');
  if (r.includes('kosher')) { s.delete('shrimp'); s.delete('seafood'); }
  if (r.includes('no_beef')) s.delete('beef');
  if (r.includes('no_red_meat')) { s.delete('beef'); s.delete('lamb'); s.delete('pork'); }
  if (r.includes('pescatarian')) ['chicken', 'turkey', 'beef', 'lamb', 'pork'].forEach((m) => s.delete(m));
  return s;
}

export function recipeAllowed(r: RecipeInfo, ctx: UserCtx, blocked = new Set<string>()): { ok: boolean; why?: string } {
  if (blocked.has(r.id)) return { ok: false, why: 'You asked not to see this meal again' };
  const ba = blockedAllergens(ctx);
  const a = r.allergens.find((x) => ba.has(x));
  if (a) return { ok: false, why: `Contains ${a}` };
  if ((ctx.food.vegetarian || ctx.food.vegan) && !r.vegetarian) return { ok: false, why: 'Contains meat or fish' };
  if (ctx.food.vegan && !r.vegan) return { ok: false, why: 'Not vegan' };
  const am = allowedMeats(ctx);
  if (r.meats.some((m) => !am.has(m))) return { ok: false, why: 'Contains a meat you don’t eat' };
  if (ctx.restrictions.includes('kosher') && r.meats.length && r.allergens.includes('dairy')) return { ok: false, why: 'Mixes meat and dairy (kosher)' };
  if (!ctx.food.yogurt && r.dairyKinds.includes('yogurt')) return { ok: false, why: 'Contains yogurt' };
  if (!ctx.food.milk && r.dairyKinds.includes('milk')) return { ok: false, why: 'Contains milk' };
  if (!ctx.food.cheese && r.dairyKinds.includes('cheese')) return { ok: false, why: 'Contains cheese' };
  if (!ctx.food.plantProtein && r.foodKeys.includes('tofu')) return { ok: false, why: 'Contains tofu' };
  for (const k of r.foodKeys) {
    const rating = ctx.food.ratings[k];
    if (rating === 'cannot' || rating === 'dislike') return { ok: false, why: `Contains ${k.replace('_', ' ')}, which you ${rating === 'cannot' ? 'can’t eat' : 'dislike'}` };
  }
  const tb = textBlocks(ctx);
  for (const ing of r.ingredients) {
    const n = ing.name.toLowerCase();
    const hit = tb.find((x) => n.includes(x));
    if (hit) return { ok: false, why: `Contains ${hit}` };
  }
  if (!ctx.food.hasFridge && r.needs.includes('fridge') && r.tags.includes('make-ahead')) return { ok: false, why: 'Needs a refrigerator' };
  if (!ctx.food.hasMicrowave && r.needs.includes('microwave')) return { ok: false, why: 'Needs a microwave' };
  return { ok: true };
}

// ───────────────────────── Day context ─────────────────────────

export type DayInfo = {
  date: string;
  weekday: number;
  dayType: 'workday' | 'schoolday' | 'weekend' | 'weekday';
  training: boolean;
  trainingTime: string | null;
  trainingLabel: string | null;
  events: { id: string; name: string; type: string; mealSlot: string; guidance?: string[] }[];
};

export function trainingFor(ctx: UserCtx, weekday: number): { training: boolean; time: string | null; label: string | null } {
  const sport = ctx.schedule.commitments.find((c) => (c.kind === 'sport' || c.kind === 'training') && c.days.includes(weekday));
  if (sport) return { training: true, time: sport.start, label: sport.label };
  if (ctx.schedule.exerciseDays.includes(weekday)) return { training: true, time: ctx.schedule.exerciseTime, label: 'Workout' };
  return { training: false, time: null, label: null };
}

export async function dayInfo(ctx: UserCtx, date: string): Promise<DayInfo> {
  const wd = weekdayOf(date);
  const isWork = ctx.schedule.workDays.includes(wd) && ctx.schedule.occupation !== 'neither';
  const dayType: DayInfo['dayType'] = wd === 0 || wd === 6 ? (isWork ? (ctx.schedule.occupation === 'school' ? 'schoolday' : 'workday') : 'weekend') : isWork ? (ctx.schedule.occupation === 'school' ? 'schoolday' : 'workday') : 'weekday';
  const t = trainingFor(ctx, wd);
  const events = await db.specialEvent.findMany({ where: { userId: ctx.userId, date } });
  return {
    date, weekday: wd, dayType, training: t.training, trainingTime: t.time, trainingLabel: t.label,
    events: events.map((e) => ({ id: e.id, name: e.name, type: e.type, mealSlot: e.mealSlot, guidance: parseJson<{ tips?: string[] }>(e.guidance, {}).tips })),
  };
}

// ───────────────────────── Scoring ─────────────────────────

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

type Scored = { r: RecipeInfo; score: number; reasons: string[] };

export function scoreRecipe(r: RecipeInfo, slot: Slot, ctx: UserCtx, day: DayInfo, recent: Map<string, number>, rejects: Map<string, number>, seed = ''): Scored {
  let s = 10;
  const reasons: string[] = [];
  const f = ctx.food;
  const weekend = day.dayType === 'weekend';
  const busy = day.dayType === 'workday' || day.dayType === 'schoolday';

  // Slot fit
  if (r.slots[0] === slot) s += 3; else if (!r.slots.includes(slot)) s -= 100;

  // Liked foods
  const liked = r.foodKeys.filter((k) => f.ratings[k] === 'like');
  const likedExtra = f.extraLikes.filter((x) => r.ingredients.some((i) => i.name.toLowerCase().includes(x)));
  if (liked.length || likedExtra.length) {
    s += 2.5 * liked.length + 2 * likedExtra.length;
    const names = [...liked.map((k) => k.replace('_', ' ')), ...likedExtra].slice(0, 3);
    reasons.push(`Includes ${listJoin(names)} — ${names.length > 1 ? 'foods' : 'a food'} you said you enjoy.`);
  }

  // Prep time vs. available time
  let budget = f.prepTimeMin + (weekend ? 20 : 0);
  if (f.prefersQuick && !weekend) budget = Math.min(budget, 20);
  const effPrep = slot === 'lunch' && busy && r.tags.includes('make-ahead') ? Math.ceil(r.prep / 3) : r.prep;
  if (effPrep <= budget) {
    s += r.prep <= 10 ? 2 : 1;
    if (busy && r.prep <= 15) reasons.push(`Ready in about ${r.prep} minutes — fits a busy ${day.dayType === 'schoolday' ? 'school' : 'work'} day.`);
    else if (weekend && r.prep > 25) reasons.push(`A ${r.prep}-minute recipe saved for the weekend, when you have more time to cook.`);
    else reasons.push(`Takes about ${r.prep} minutes, within the ${budget} minutes you have for cooking.`);
  } else s -= Math.min(8, (effPrep - budget) / 4);

  // Lunch to take along
  if (slot === 'lunch' && busy && f.bringsLunch) {
    if (r.tags.includes('portable')) {
      s += 5;
      const reheat = r.tags.includes('no-cook') || r.tags.includes('no-reheat') ? 'no reheating needed' : f.hasMicrowave ? 'reheats in a microwave' : 'good cold';
      reasons.push(`Packs well for ${day.dayType === 'schoolday' ? 'school' : 'work'} (${reheat}).`);
    } else s -= 6;
    if (!f.hasMicrowave && r.tags.includes('microwave')) s -= 4;
  }
  if (slot === 'breakfast' && busy && r.prep <= 7) s += 1.5;
  if (slot === 'breakfast' && !f.eatsBreakfast) {
    if (r.prep <= 5 && (r.tags.includes('portable') || r.tags.includes('no-cook'))) {
      s += 4;
      reasons.push('You usually skip breakfast, so this is a light, grab-and-go option you can also eat mid-morning.');
    } else s -= 3;
  }
  if (weekend && r.tags.includes('weekend')) s += 2;

  // Cooking habits & budget
  if (f.cooksAtHome === 'rarely' || f.cooksAtHome === 'never') {
    if (r.tags.includes('no-cook') || r.prep <= 10) s += 3; else s -= 2;
  }
  if (f.budget === 'tight') {
    if (r.cost === 1) { s += 2.5; reasons.push('Built from low-cost staples to fit your grocery budget.'); } else if (r.cost === 3) s -= 5;
  } else if (f.budget === 'moderate' && r.cost === 3) s -= 1.5;

  // Training timing
  const tMin = hmToMin(day.trainingTime);
  const slotTime = { breakfast: ctx.schedule.breakfastTime, lunch: ctx.schedule.lunchTime, dinner: ctx.schedule.dinnerTime, snack: null as string | null }[slot];
  if (day.training) {
    const lunch = hmToMin(ctx.schedule.lunchTime) ?? 750;
    const dinner = hmToMin(ctx.schedule.dinnerTime) ?? 1110;
    const pre = tMin !== null && ((slot === 'snack' && tMin > lunch && tMin <= dinner + 30) || (slot === 'breakfast' && tMin > (hmToMin(ctx.schedule.breakfastTime) ?? 450) && tMin < lunch) || (slot === 'lunch' && tMin > lunch && tMin - lunch <= 180));
    const post = tMin !== null && ((slot === 'dinner' && tMin < dinner && dinner - tMin <= 240) || (slot === 'lunch' && tMin < lunch && lunch - tMin <= 240) || (slot === 'snack' && tMin >= dinner) || (slot === 'breakfast' && tMin < (hmToMin(ctx.schedule.breakfastTime) ?? 450)));
    const label = day.trainingLabel && day.trainingLabel !== 'Workout' ? day.trainingLabel : 'training';
    if (pre && (r.tags.includes('pre-workout') || r.nutrition.carbs >= 45)) {
      s += 3.5;
      reasons.push(`Carbohydrate-rich fuel before your ${label}${day.trainingTime ? ` at ${fmtTime(day.trainingTime)}` : ''}${r.nutrition.fat <= 14 ? ', and light enough not to sit heavy' : ''}.`);
    }
    if (post && (r.tags.includes('post-workout') || r.tags.includes('recovery') || r.nutrition.protein >= 30)) {
      s += 3;
      reasons.push(`Protein and carbohydrates to help you recover after ${label}.`);
    }
    if (!pre && !post && slot !== 'snack' && r.nutrition.carbs >= 55) s += 1;
  }
  void slotTime;

  // Goals
  const g = ctx.goals;
  if ((g.includes('muscle') || g.includes('strength') || ctx.liftsWeights) && r.nutrition.protein >= 25) {
    s += 2;
    if (!reasons.some((x) => x.includes('recover'))) reasons.push('High in protein to support your strength and muscle goals.');
  }
  if ((g.includes('endurance') || g.includes('cardio') || ctx.runs) && r.nutrition.carbs >= 55) s += 1.5;
  if ((g.includes('nutrition') || g.includes('habits') || g.includes('energy')) && r.nutrition.fiber >= 8) {
    s += 1.5;
    reasons.push(`Rich in fiber (~${r.nutrition.fiber} g) for steady energy and digestion.`);
  }
  if (g.includes('recovery') && (r.tags.includes('recovery') || r.tags.includes('omega-3'))) s += 2;
  if (ctx.isMinor && (r.groups.includes('dairy') || r.foodKeys.includes('beans'))) s += 0.5; // calcium & iron for growth

  // Variety & feedback
  const used = recent.get(r.id) ?? 0;
  if (used) s -= 4 * used;
  const rej = rejects.get(r.id) ?? 0;
  if (rej) s -= 3 * rej;
  s += hash(`${ctx.userId}|${day.date}|${slot}|${r.id}|${seed}`) * 2.5;

  if (!reasons.length) reasons.push('Adds variety to your week while matching your food preferences.');
  return { r, score: s, reasons: reasons.slice(0, 4) };
}

function listJoin(xs: string[]) {
  if (xs.length <= 1) return xs.join('');
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

async function loadFeedback(userId: string) {
  const fb = await db.mealFeedback.findMany({ where: { userId } });
  return {
    blocked: new Set(fb.filter((x) => x.blocked).map((x) => x.recipeKey)),
    rejects: new Map(fb.map((x) => [x.recipeKey, x.rejectCount])),
  };
}

async function recentUsage(userId: string, date: string, extra: string[] = []) {
  const plans = await db.mealPlan.findMany({
    where: { userId, date: { gte: addDays(date, -6), lte: addDays(date, 6) } },
    include: { items: { select: { recipeId: true } } },
  });
  const m = new Map<string, number>();
  for (const p of plans) for (const it of p.items) if (it.recipeId) m.set(it.recipeId, (m.get(it.recipeId) ?? 0) + 1);
  for (const id of extra) m.set(id, (m.get(id) ?? 0) + 1);
  return m;
}

export function rankCandidates(ctx: UserCtx, slot: Slot, day: DayInfo, recent: Map<string, number>, fb: { blocked: Set<string>; rejects: Map<string, number> }, exclude: Set<string>, seed = '') {
  return RECIPES.filter((r) => r.slots.includes(slot) && !exclude.has(r.id) && recipeAllowed(r, ctx, fb.blocked).ok)
    .map((r) => scoreRecipe(r, slot, ctx, day, recent, fb.rejects, seed))
    .sort((a, b) => b.score - a.score);
}

export function servingsFor(ctx: UserCtx, r: { nutrition?: Nutrition | null }, slot: Slot): number {
  if (ctx.isMinor || !r.nutrition) return 1;
  const t = computeTargets(ctx);
  if (!t.energy) return 1;
  const share = ctx.food.mealStyle === 'smaller' && slot === 'snack' ? 0.2 : SLOT_SHARE[slot];
  const raw = (t.energy.target * share) / r.nutrition.kcal;
  return Math.min(2, Math.max(0.75, Math.round(raw * 4) / 4));
}

export function snapshotFromRecipe(r: RecipeInfo, reasons: string[], altIds: string[]): MealSnapshot {
  return {
    name: r.name, recipeId: r.id, ingredients: r.ingredients, steps: r.steps, prep: r.prep, nutrition: r.nutrition,
    nutritionSource: 'library_estimate', portion: r.portion, benefits: r.benefits, alternatives: r.alternatives, altIds,
    reasons, tags: r.tags, groups: r.groups, allergens: r.allergens,
  };
}

function eventSnapshot(ev: DayInfo['events'][number], slot: Slot): MealSnapshot {
  return {
    name: `${ev.name}`, recipeId: null, ingredients: [], steps: [], prep: 0, nutrition: null, nutritionSource: 'none',
    portion: 'Enjoy what’s served — build a balanced plate where you can',
    benefits: 'Social meals are part of a healthy, sustainable routine.',
    alternatives: [], reasons: [`You have “${ev.name}” planned${slot === 'snack' ? '' : ` at ${slot}`}. Enjoy it — there’s no need to eat less before or after.`],
    tags: ['event'], groups: [], allergens: [], event: { id: ev.id, name: ev.name, type: ev.type, guidance: ev.guidance },
  };
}

// ───────────────────────── Generation ─────────────────────────

export async function generateDay(ctx: UserCtx, date: string, opts: { keepCustomized?: boolean } = {}) {
  const day = await dayInfo(ctx, date);
  const fb = await loadFeedback(ctx.userId);
  const existing = await db.mealPlan.findUnique({ where: { userId_date: { userId: ctx.userId, date } }, include: { items: true } });
  const keep = opts.keepCustomized !== false ? (existing?.items.filter((i) => i.customized) ?? []) : [];
  const recent = await recentUsage(ctx.userId, date);
  if (existing) for (const it of existing.items) if (it.recipeId && !keep.includes(it)) recent.set(it.recipeId, Math.max(0, (recent.get(it.recipeId) ?? 1) - 1));

  const usedToday = new Set(keep.map((k) => k.recipeId).filter(Boolean) as string[]);
  const newItems: { slot: Slot; recipeId: string | null; source: string; meal: MealSnapshot; servings: number; position: number }[] = [];
  const slots: Slot[] = ctx.food.mealStyle === 'smaller' || ctx.food.mealsPerDay >= 5 ? [...SLOTS, 'snack'] : SLOTS;

  slots.forEach((slot, idx) => {
    if (keep.some((k) => k.slot === slot) && slots.indexOf(slot) === idx) return;
    const ev = day.events.find((e) => e.mealSlot === slot || (e.mealSlot === 'all_day' && (slot === 'lunch' || slot === 'dinner')));
    if (ev) {
      newItems.push({ slot, recipeId: null, source: 'event', meal: eventSnapshot(ev, slot), servings: 1, position: idx });
      return;
    }
    const ranked = rankCandidates(ctx, slot, day, recent, fb, usedToday, String(idx));
    const best = ranked[0];
    if (!best) return;
    usedToday.add(best.r.id);
    recent.set(best.r.id, (recent.get(best.r.id) ?? 0) + 1);
    const snap = snapshotFromRecipe(best.r, best.reasons, ranked.slice(1, 4).map((x) => x.r.id));
    newItems.push({ slot, recipeId: best.r.id, source: 'library', meal: snap, servings: servingsFor(ctx, best.r, slot), position: idx });
  });

  const note = [
    day.dayType === 'weekend' ? 'Weekend — a little more time for cooking.' : day.dayType === 'schoolday' ? 'School day — quick breakfast and a packable lunch.' : day.dayType === 'workday' ? 'Workday — quick, practical meals.' : null,
    day.training ? `Training day${day.trainingLabel && day.trainingLabel !== 'Workout' ? ` (${day.trainingLabel})` : ''}${day.trainingTime ? ` at ${fmtTime(day.trainingTime)}` : ''} — meals are timed to fuel and recover.` : 'Rest or light-activity day.',
    ...day.events.map((e) => `Special event: ${e.name}.`),
  ].filter(Boolean).join(' ');

  const plan = await db.mealPlan.upsert({
    where: { userId_date: { userId: ctx.userId, date } },
    create: { userId: ctx.userId, date, dayType: day.dayType, note },
    update: { dayType: day.dayType, note },
  });
  await db.mealPlanItem.deleteMany({ where: { planId: plan.id, id: { notIn: keep.map((k) => k.id) } } });
  for (const it of newItems) {
    await db.mealPlanItem.create({ data: { planId: plan.id, slot: it.slot, recipeId: it.recipeId, source: it.source, meal: JSON.stringify(it.meal), servings: it.servings, position: it.position } });
  }
  return plan;
}

export async function generateWeek(ctx: UserCtx, anyDate: string, overwrite = false) {
  const start = weekStartOf(anyDate);
  for (const d of dateRange(start, addDays(start, 6))) {
    if (d < ctx.today) continue;
    const exists = await db.mealPlan.findUnique({ where: { userId_date: { userId: ctx.userId, date: d } }, select: { id: true } });
    if (!exists || overwrite) await generateDay(ctx, d);
  }
}

/** Ensure a plan exists for a date (never fabricates plans for past days). */
export async function ensureDay(ctx: UserCtx, date: string) {
  const exists = await db.mealPlan.findUnique({ where: { userId_date: { userId: ctx.userId, date } }, select: { id: true } });
  if (!exists && date >= ctx.today && date <= addDays(ctx.today, 60)) await generateDay(ctx, date);
}

export async function alternativesFor(ctx: UserCtx, date: string, slot: Slot, exclude: string[], count = 3) {
  const day = await dayInfo(ctx, date);
  const fb = await loadFeedback(ctx.userId);
  const plan = await db.mealPlan.findUnique({ where: { userId_date: { userId: ctx.userId, date } }, include: { items: true } });
  const today = (plan?.items ?? []).map((i) => i.recipeId).filter(Boolean) as string[];
  const recent = await recentUsage(ctx.userId, date);
  const ranked = rankCandidates(ctx, slot, day, recent, fb, new Set([...exclude, ...today]), 'alt');
  return ranked.slice(0, count).map((x) => ({ ...snapshotFromRecipe(x.r, x.reasons, []), servings: servingsFor(ctx, x.r, slot) }));
}

/** After preferences change: regenerate future, non-customized days and fix today’s conflicts. */
export async function refreshPlansAfterPreferenceChange(ctx: UserCtx) {
  const plans = await db.mealPlan.findMany({ where: { userId: ctx.userId, date: { gte: ctx.today } }, include: { items: true } });
  for (const p of plans) {
    if (p.date > ctx.today) {
      await generateDay(ctx, p.date);
      continue;
    }
    const fb = await loadFeedback(ctx.userId);
    const loggedToday = await db.foodEntry.findMany({ where: { userId: ctx.userId, date: p.date }, select: { recipeId: true, category: true } });
    for (const it of p.items) {
      if (!it.recipeId) continue;
      // Already eaten today — keep it in the plan as a record of what was planned and logged.
      if (loggedToday.some((l) => l.recipeId === it.recipeId && l.category === it.slot)) continue;
      const r = RECIPE_BY_ID.get(it.recipeId);
      if (r && !recipeAllowed(r, ctx, fb.blocked).ok) {
        const alts = await alternativesFor(ctx, p.date, it.slot as Slot, [it.recipeId], 1);
        if (alts[0]) {
          const { servings, ...snap } = alts[0];
          await db.mealPlanItem.update({ where: { id: it.id }, data: { recipeId: snap.recipeId, meal: JSON.stringify(snap), servings, customized: false, source: 'library' } });
        } else await db.mealPlanItem.delete({ where: { id: it.id } });
      }
    }
  }
}

/** Build a snapshot for a user-entered / AI meal, classifying allergens and groups from ingredients. */
export function snapshotFromCustom(input: { name: string; ingredients: { name: string; qty?: number | null; unit?: string | null; cat?: string }[]; steps?: string[]; prep?: number; nutrition?: Nutrition | null; portion?: string; benefits?: string; reasons?: string[]; source: 'user' | 'ai_estimate' }): MealSnapshot {
  const allergens = new Set<Allergen>();
  const groups = new Set<Group>();
  const ings: Ingredient[] = input.ingredients.filter((i) => i.name.trim()).map((i) => {
    allergensOf(i.name).forEach((a) => allergens.add(a));
    groupsOf(i.name).forEach((g) => groups.add(g));
    return { name: i.name.trim(), qty: i.qty ?? 1, unit: i.unit ?? '', cat: (i.cat as Ingredient['cat']) ?? guessCat(i.name) };
  });
  return {
    name: input.name, recipeId: null, ingredients: ings, steps: input.steps ?? [], prep: input.prep ?? 0, nutrition: input.nutrition ?? null,
    nutritionSource: input.nutrition ? input.source : 'none', portion: input.portion ?? '1 serving', benefits: input.benefits ?? '',
    alternatives: [], reasons: input.reasons ?? [], tags: [], groups: [...groups], allergens: [...allergens],
  };
}

export function guessCat(name: string): Ingredient['cat'] {
  const n = name.toLowerCase();
  if (/frozen/.test(n)) return 'frozen';
  if (meatsOf(n).some((m) => ['salmon', 'tuna', 'fish', 'shrimp', 'seafood'].includes(m))) return 'seafood';
  if (meatsOf(n).length) return 'meat';
  const g = groupsOf(n);
  if (g.includes('dairy') || /\beggs?\b/.test(n)) return 'dairy';
  if (g.includes('fruit')) return 'fruit';
  if (g.includes('vegetable')) return 'veg';
  if (g.includes('whole_grain') || g.includes('grain')) return 'grains';
  if (g.includes('nuts_seeds') || /chip|cracker|bar\b|cookie/.test(n)) return 'snacks';
  if (/oil|sauce|spice|salt|sugar|honey|syrup|vinegar|broth|canned|flour|powder|dried/.test(n)) return 'pantry';
  return 'other';
}
