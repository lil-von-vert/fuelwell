'use client';
import { useState } from 'react';
import { ChevronDown, Trash2, TriangleAlert } from 'lucide-react';
import { Input, NumberInput, cx } from './ui';
import { ReportButton } from './report-button';
import { mealScore } from '@/lib/shared/meal-score';

export type ResultItem = {
  name: string; portion: string | null; grams: number | null; ingredients: string[]; groups: string[];
  calories: number; carbs: number; fat: number; protein: number; fiber: number; edited?: boolean;
};

export const MACROS = [
  { key: 'carbs', label: 'Carbs', color: 'rgb(var(--carbs))' },
  { key: 'fat', label: 'Fats', color: 'rgb(var(--fat))' },
  { key: 'protein', label: 'Protein', color: 'rgb(var(--protein))' },
] as const;

const scoreTone = (s: number) => (s >= 7 ? 'rgb(var(--good))' : s >= 4 ? 'rgb(var(--warn))' : 'rgb(var(--danger))');

/**
 * What a meal adds up to, main numbers first: calories, carbs, fats, protein and a meal score.
 * Everything else (each food, portions, editing, notes) sits behind "See all details".
 */
export function MealResult({ items, onChange, warning, tip, notes, report }: {
  items: ResultItem[]; onChange: (items: ResultItem[]) => void; warning?: string | null; tip?: string; notes?: string; report?: string;
}) {
  const [open, setOpen] = useState(false);
  const total = (k: 'calories' | 'carbs' | 'fat' | 'protein' | 'fiber') => Math.round(items.reduce((s, i) => s + (i[k] || 0), 0));
  const score = mealScore(items);
  const upd = (i: number, p: Partial<ResultItem>) => onChange(items.map((x, j) => (j === i ? { ...x, ...p, edited: true } : x)));

  return (
    <div>
      <div className="rounded-[28px] bg-surface p-5 shadow-[0_1px_2px_rgb(0_0_0/0.05)] ring-1 ring-line">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[15px] font-medium text-muted">Calories</p>
            <p className="mt-1 text-[52px] font-bold leading-none tracking-tight tabular">{total('calories').toLocaleString()}</p>
          </div>
          {score && (
            <div className="text-right">
              <p className="text-[15px] font-medium text-muted">Meal score</p>
              <p className="mt-1 text-[28px] font-bold leading-none tabular" style={{ color: scoreTone(score.score) }}>{score.score}<span className="text-[17px] font-semibold text-faint">/10</span></p>
            </div>
          )}
        </div>
        {score && (
          <div className="mt-3">
            <div className="h-2 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-label="Meal score" aria-valuemin={0} aria-valuemax={10} aria-valuenow={score.score}>
              <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${score.score * 10}%`, background: scoreTone(score.score) }} />
            </div>
            <p className="mt-1.5 text-[13px] font-medium text-muted">{score.label}</p>
          </div>
        )}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {MACROS.map((m) => (
            <div key={m.key} className="rounded-2xl bg-subtle px-3 py-3">
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-muted"><span className="h-2.5 w-2.5 rounded-full" style={{ background: m.color }} aria-hidden />{m.label}</p>
              <p className="mt-1 text-[24px] font-bold leading-tight tabular">{total(m.key)}<span className="ml-0.5 text-[15px] font-semibold text-faint">g</span></p>
            </div>
          ))}
        </div>
      </div>

      {warning && <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger"><TriangleAlert className="h-4 w-4 shrink-0" />{warning}</p>}

      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className="mt-3 flex w-full items-center justify-between rounded-2xl bg-surface px-4 py-3 text-[15px] font-semibold ring-1 ring-line transition hover:bg-subtle">
        {open ? 'Hide details' : 'See all details'}
        <ChevronDown className={cx('h-5 w-5 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          {items.map((it, i) => (
            <div key={i} className="rounded-2xl bg-surface p-3 ring-1 ring-line">
              <div className="flex items-center gap-2">
                <Input aria-label="Food name" value={it.name} onChange={(e) => upd(i, { name: e.target.value })} className="h-9 font-medium" />
                <button type="button" className="btn btn-ghost btn-icon h-9 w-9 shrink-0" aria-label={`Remove ${it.name || 'food'}`} disabled={items.length < 2}
                  onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
              </div>
              {it.portion && <p className="mt-1 px-1 text-[13px] text-muted">{it.portion}</p>}
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {([['kcal', 'calories'], ['Carbs g', 'carbs'], ['Fats g', 'fat'], ['Protein g', 'protein']] as const).map(([label, k]) => (
                  <label key={k} className="block">
                    <span className="text-[11px] font-medium text-muted">{label}</span>
                    <NumberInput className="h-9 px-2 text-sm" value={it[k]} onChange={(n) => upd(i, { [k]: Math.max(0, n ?? 0) })} />
                  </label>
                ))}
              </div>
            </div>
          ))}
          <div className="rounded-2xl bg-surface p-4 text-sm ring-1 ring-line">
            <p><b>Fiber:</b> {total('fiber')} g</p>
            {tip && <p className="mt-2 text-muted">{tip}</p>}
            {notes && <p className="mt-2 text-muted">{notes}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-muted">Estimates — you can change any number above.{report && <ReportButton kind="scan" excerpt={report} />}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/** Turns the scanner's answer into editable result items. */
export function toResultItems(items: { name: string; portion: string; grams: number | null; ingredients: string[]; groups: string[]; estimate: { calories: number; protein: number; carbs: number; fat: number; fiber: number } | null }[]): ResultItem[] {
  return items.map((i) => ({
    name: i.name, portion: i.portion || null, grams: i.grams, ingredients: i.ingredients ?? [], groups: i.groups ?? [],
    calories: Math.round(i.estimate?.calories ?? 0), carbs: Math.round(i.estimate?.carbs ?? 0), fat: Math.round(i.estimate?.fat ?? 0),
    protein: Math.round(i.estimate?.protein ?? 0), fiber: Math.round(i.estimate?.fiber ?? 0),
  }));
}

/** Journal items for saving a result. */
export function toEntryItems(items: ResultItem[]) {
  return items.filter((i) => i.name.trim()).map((i) => ({
    name: i.name.trim(), quantity: i.grams, unit: i.grams ? 'g' : null, portion: i.portion, ingredients: i.ingredients.join(', ') || null, groups: i.groups,
    calories: i.calories, protein: i.protein, carbs: i.carbs, fat: i.fat, fiber: i.fiber, nutritionSource: i.edited ? 'user' : 'ai_estimate',
  }));
}

export function categoryNow() {
  const h = new Date().getHours();
  return h < 10 ? 'breakfast' : h < 14 ? 'lunch' : h < 17 ? 'snack' : h < 21 ? 'dinner' : 'snack';
}
