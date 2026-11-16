'use client';
import { useState } from 'react';
import { Check, ChevronDown, Clock, Heart, PartyPopper, Pencil, RefreshCw, Trash2, Info, Coffee, Sandwich, Soup, Apple, Minus, Plus } from 'lucide-react';
import { Badge, Button, EstimateTag, cx } from './ui';

export type Ingredient = { name: string; qty: number; unit: string; cat?: string };
export type Meal = {
  name: string; recipeId?: string | null; ingredients: Ingredient[]; steps: string[]; prep: number;
  nutrition?: { kcal: number; protein: number; carbs: number; fat: number; fiber: number } | null; nutritionSource?: string;
  portion: string; benefits: string; alternatives: string[]; reasons: string[]; tags: string[]; groups?: string[]; allergens?: string[];
  event?: { id: string; name: string; type: string; guidance?: string[] };
};

export const SLOT_ICON: Record<string, typeof Coffee> = { breakfast: Coffee, lunch: Sandwich, dinner: Soup, snack: Apple };
const SLOT_TINT: Record<string, string> = { breakfast: 'bg-warn-soft text-warn', lunch: 'bg-brand-soft text-brand', dinner: 'bg-score-soft text-score', snack: 'bg-move-soft text-move' };

export function fmtQty(q: number, s = 1) {
  const v = Math.round(q * s * 100) / 100;
  const frac: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾', '0.33': '⅓' };
  const whole = Math.floor(v);
  const rest = Math.round((v - whole) * 100) / 100;
  if (frac[String(rest)]) return `${whole ? whole : ''}${frac[String(rest)]}`;
  return String(v);
}

export function MealTile({ slot, className }: { slot: string; className?: string }) {
  const I = SLOT_ICON[slot] ?? Apple;
  return <div className={cx('flex shrink-0 items-center justify-center rounded-xl', SLOT_TINT[slot] ?? 'bg-subtle text-muted', className ?? 'h-11 w-11')}><I className="h-5 w-5" /></div>;
}

export function NutritionRow({ n, servings = 1, source }: { n: NonNullable<Meal['nutrition']>; servings?: number; source?: string }) {
  const v = (x: number) => Math.round(x * servings);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      <span><b className="font-semibold text-ink tabular">{v(n.kcal)}</b> kcal</span>
      <span><b className="font-semibold text-ink tabular">{v(n.protein)}</b> g protein</span>
      <span><b className="font-semibold text-ink tabular">{v(n.carbs)}</b> g carbs</span>
      <span><b className="font-semibold text-ink tabular">{v(n.fat)}</b> g fat</span>
      <span><b className="font-semibold text-ink tabular">{v(n.fiber)}</b> g fiber</span>
      <EstimateTag source={source ?? 'library_estimate'} />
    </div>
  );
}

export function RecipeDetails({ meal, servings = 1, isMinor }: { meal: Meal; servings?: number; isMinor?: boolean }) {
  return (
    <div className="space-y-4 text-sm">
      {meal.reasons?.length > 0 && (
        <div className="rounded-xl bg-brand-soft/60 p-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-ink"><Info className="h-3.5 w-3.5" />Why this meal</p>
          <ul className="space-y-1">{meal.reasons.map((r) => <li key={r} className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />{r}</li>)}</ul>
        </div>
      )}
      {meal.benefits && <p><span className="font-medium">Benefits: </span><span className="text-muted">{meal.benefits}</span></p>}
      <p><span className="font-medium">Portion: </span><span className="text-muted">{meal.portion}{servings !== 1 ? ` × ${fmtQty(servings)} servings` : ''}</span></p>
      {meal.nutrition && !isMinor && <NutritionRow n={meal.nutrition} servings={servings} source={meal.nutritionSource} />}
      {isMinor && meal.groups?.length ? <p className="text-xs text-muted">Food groups: {meal.groups.map((g) => g.replace('_', ' ')).join(', ')}</p> : null}
      {meal.ingredients.length > 0 && (
        <div>
          <p className="mb-1.5 font-medium">Ingredients{servings !== 1 ? ` (for ${fmtQty(servings)} servings)` : ''}</p>
          <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {meal.ingredients.map((i, k) => (
              <li key={k} className="flex justify-between gap-3 border-b border-dashed border-line py-1"><span>{i.name}</span><span className="shrink-0 tabular text-muted">{i.qty ? `${fmtQty(i.qty, servings)} ${i.unit}` : i.unit}</span></li>
            ))}
          </ul>
        </div>
      )}
      {meal.steps.length > 0 && (
        <div>
          <p className="mb-1.5 font-medium">Preparation</p>
          <ol className="space-y-1.5">{meal.steps.map((s, k) => <li key={k} className="flex gap-2.5"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-subtle text-[11px] font-semibold">{k + 1}</span><span className="text-muted">{s}</span></li>)}</ol>
        </div>
      )}
      {meal.alternatives?.length > 0 && <p><span className="font-medium">Easy swaps: </span><span className="text-muted">{meal.alternatives.join(' · ')}</span></p>}
      {meal.allergens && meal.allergens.length > 0 && <p className="text-xs text-muted">Contains: {meal.allergens.map((a) => a.replace('_', ' ')).join(', ')}</p>}
    </div>
  );
}

export type PlanItem = { id: string; slot: string; servings: number; logged: boolean; favorite: boolean; source: string; customized: boolean; meal: Meal; alternativeNames?: string[] };

export function MealCard({ item, isMinor, readOnly, onReplace, onLog, onFavorite, onEdit, onRemove, onServings, busy }: {
  item: PlanItem; isMinor: boolean; readOnly?: boolean; busy?: string | null;
  onReplace: () => void; onLog: () => void; onFavorite: () => void; onEdit: () => void; onRemove: () => void; onServings: (s: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const m = item.meal;
  if (m.event) {
    return (
      <div className="rounded-2xl border border-score/30 bg-score-soft/50 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-score-soft text-score"><PartyPopper className="h-5 w-5" /></div>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{m.event.name}</p>
            <p className="text-sm text-muted">{m.reasons[0]}</p>
            {m.event.guidance && <ul className="mt-2 space-y-1 text-sm">{m.event.guidance.slice(0, 3).map((g) => <li key={g} className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-score" />{g}</li>)}</ul>}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-line bg-surface transition hover:shadow-card">
      <div className="flex items-start gap-3 p-4">
        <MealTile slot={item.slot} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <button onClick={() => setOpen(!open)} className="min-w-0 text-left">
              <p className="font-medium leading-snug">{m.name}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{m.prep} min</span>
                {m.nutrition && !isMinor && <span>~{Math.round(m.nutrition.kcal * item.servings)} kcal · {Math.round(m.nutrition.protein * item.servings)} g protein</span>}
                {item.source === 'ai' && <Badge tone="score">AI recipe</Badge>}
                {item.source === 'custom' && <Badge>Your meal</Badge>}
                {item.logged && <Badge tone="brand"><Check className="h-3 w-3" />Logged</Badge>}
              </p>
            </button>
            <button onClick={onFavorite} className={cx('btn btn-ghost btn-icon -mr-1 -mt-1 shrink-0', item.favorite && 'text-danger')} aria-label={item.favorite ? 'Saved to favourites' : 'Save as favourite'}><Heart className={cx('h-[18px] w-[18px]', item.favorite && 'fill-current')} /></button>
          </div>
          {m.reasons?.[0] && <p className="mt-1.5 line-clamp-2 text-[13px] text-muted">{m.reasons[0]}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!readOnly && <Button size="sm" variant="soft" onClick={onReplace}><RefreshCw className="h-3.5 w-3.5" />Replace</Button>}
            {!item.logged && <Button size="sm" variant="secondary" onClick={onLog} loading={busy === 'log'}><Check className="h-3.5 w-3.5" />Log</Button>}
            <Button size="sm" variant="ghost" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Recipe'}<ChevronDown className={cx('h-3.5 w-3.5 transition', open && 'rotate-180')} /></Button>
            <div className="ml-auto flex items-center gap-1">
              {!readOnly && (
                <div className="flex items-center rounded-lg border border-line">
                  <button className="flex h-7 w-7 items-center justify-center text-muted hover:text-ink" onClick={() => onServings(Math.max(0.25, item.servings - 0.25))} aria-label="Fewer servings"><Minus className="h-3 w-3" /></button>
                  <span className="min-w-[44px] text-center text-xs tabular" title="Servings">{fmtQty(item.servings)}×</span>
                  <button className="flex h-7 w-7 items-center justify-center text-muted hover:text-ink" onClick={() => onServings(Math.min(6, item.servings + 0.25))} aria-label="More servings"><Plus className="h-3 w-3" /></button>
                </div>
              )}
              {!readOnly && <button className="btn btn-ghost btn-icon h-8 w-8" onClick={onEdit} aria-label="Edit ingredients"><Pencil className="h-3.5 w-3.5" /></button>}
              {!readOnly && <button className="btn btn-ghost btn-icon h-8 w-8" onClick={onRemove} aria-label="Remove meal"><Trash2 className="h-3.5 w-3.5" /></button>}
            </div>
          </div>
        </div>
      </div>
      {open && <div className="border-t border-line p-4"><RecipeDetails meal={m} servings={item.servings} isMinor={isMinor} />{item.alternativeNames && item.alternativeNames.length > 0 && <p className="mt-3 text-xs text-muted">Other good matches today: {item.alternativeNames.join(', ')}</p>}</div>}
    </div>
  );
}
