// Meal score (1–10): rewards balance — produce, protein, whole grains/legumes, fiber and variety.
// It never rewards eating less, and a treat on its own is simply "add some balance", not a penalty.

export type ScoreItem = { groups?: string[] | null; protein?: number | null; fiber?: number | null };

export function mealScore(items: ScoreItem[]): { score: number; label: string } | null {
  if (!items.length) return null;
  const groups = new Set(items.flatMap((i) => i.groups ?? []));
  const protein = items.reduce((s, i) => s + (i.protein ?? 0), 0);
  const fiber = items.reduce((s, i) => s + (i.fiber ?? 0), 0);

  let s = 3;
  if (groups.has('vegetable')) s += 2;
  if (groups.has('fruit')) s += groups.has('vegetable') ? 1 : 2;
  if (protein >= 20 || groups.has('protein') || groups.has('legume')) s += 2;
  else if (protein >= 10 || groups.has('dairy')) s += 1;
  if (groups.has('whole_grain') || groups.has('legume') || groups.has('nuts_seeds')) s += 1;
  if (fiber >= 6) s += 1;
  else if (fiber >= 3) s += 0.5;
  if (groups.has('healthy_fat') || groups.has('nuts_seeds')) s += 0.5;
  const realFood = [...groups].some((g) => g !== 'treat' && g !== 'beverage');
  if (!realFood) s = Math.min(s, 3);

  const score = Math.max(1, Math.min(10, Math.round(s)));
  const label = score >= 8 ? 'Great balance' : score >= 6 ? 'Good' : score >= 4 ? 'Okay' : 'Add some balance';
  return { score, label };
}
