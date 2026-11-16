import { json, q, withCtx } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { db } from '@/lib/db';

// GET /api/foods/barcode?code=0123456789 — looks up packaged-food label data on Open Food Facts
// (free, open, crowd-sourced database: https://world.openfoodfacts.org). Only the barcode number is sent.
export const GET = withCtx(async (req, ctx) => {
  const code = (q(req, 'code') ?? '').replace(/\D/g, '');
  if (code.length < 6 || code.length > 14) throw new HttpError(400, 'Enter a valid barcode (6–14 digits).');
  const mine = await db.personalFood.findFirst({ where: { userId: ctx.userId, barcode: code } });
  if (mine) return json({ found: true, source: 'personal', food: mine });
  let data: { status?: number; product?: Record<string, unknown> };
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,serving_size,serving_quantity,nutriments,ingredients_text,categories_tags`, {
      headers: { 'User-Agent': 'FuelWell/1.0 (nutrition tracker)' }, signal: AbortSignal.timeout(8000),
    });
    data = await r.json();
  } catch {
    throw new HttpError(502, 'Could not reach the Open Food Facts database. You can still enter the label values manually.');
  }
  if (data.status !== 1 || !data.product) return json({ found: false, message: 'This barcode isn’t in Open Food Facts yet. Enter the values from the nutrition label instead.' });
  const p = data.product as { product_name?: string; brands?: string; serving_size?: string; serving_quantity?: number; ingredients_text?: string; nutriments?: Record<string, number> };
  const n = p.nutriments ?? {};
  const perServing = n['energy-kcal_serving'] != null;
  const pick = (k: string) => {
    const v = perServing ? n[`${k}_serving`] : n[`${k}_100g`];
    return typeof v === 'number' ? Math.round(v * 10) / 10 : null;
  };
  return json({
    found: true, source: 'openfoodfacts',
    food: {
      name: p.product_name || 'Unnamed product', brand: (p.brands ?? '').split(',')[0]?.trim() ?? '', barcode: code,
      servingSize: perServing ? (p.serving_quantity ?? null) : 100, servingUnit: perServing ? 'g' : 'g', servingLabel: perServing ? p.serving_size : '100 g',
      ingredients: p.ingredients_text ?? null,
      calories: pick('energy-kcal'), protein: pick('proteins'), carbs: pick('carbohydrates'), fat: pick('fat'), fiber: pick('fiber'),
      nutritionSource: 'label',
    },
    note: 'Label data from Open Food Facts (crowd-sourced). Please compare with the package before saving.',
  });
});
