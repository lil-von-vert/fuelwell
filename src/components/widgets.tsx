'use client';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { api, changed } from '@/lib/client';
import { fmtWater, waterQuickAdds, type WaterUnit } from '@/lib/shared/units';
import { Ring, cx } from './ui';
import { useToast } from './toast';

export function scoreColor(s: number | null | undefined) {
  if (s == null) return 'rgb(var(--faint))';
  return s >= 80 ? 'rgb(var(--brand))' : s >= 60 ? 'rgb(var(--score))' : 'rgb(var(--warn))';
}

export function ScoreRing({ score, size = 112 }: { score: number | null; size?: number }) {
  return (
    <Ring value={score ?? 0} max={100} size={size} stroke={size > 100 ? 10 : 8} color={scoreColor(score)}>
      <span className="text-2xl font-semibold tabular tracking-tight">{score ?? '—'}</span>
      <span className="text-[11px] text-muted">/ 100</span>
    </Ring>
  );
}

export function WaterRing({ totalMl, goalMl, unit, size = 112 }: { totalMl: number; goalMl: number; unit: WaterUnit; size?: number }) {
  return (
    <Ring value={totalMl} max={goalMl} size={size} stroke={size > 140 ? 14 : 10} color="rgb(var(--water))" track="rgb(var(--water-soft))">
      <span className={cx('font-semibold tabular tracking-tight', size > 140 ? 'text-3xl' : 'text-lg')}>{fmtWater(totalMl, unit, false)}</span>
      <span className="text-[11px] text-muted">of {fmtWater(goalMl, unit)}</span>
    </Ring>
  );
}

export function WaterQuickAdd({ unit, onAdded, compact }: { unit: WaterUnit; onAdded?: () => void; compact?: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  async function add(ml: number) {
    setBusy(ml);
    try {
      await api('/api/hydration', { body: { amountMl: ml } });
      onAdded?.();
      changed();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  const opts = waterQuickAdds(unit).slice(0, compact ? 2 : 4);
  return (
    <div className={cx('grid gap-2', compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4')}>
      {opts.map((o) => (
        <button key={o.label} disabled={busy !== null} onClick={() => add(o.ml)} className="btn btn-sm border border-water/25 bg-water-soft text-water hover:brightness-95">
          <Plus className="h-3.5 w-3.5" />{o.label}
        </button>
      ))}
    </div>
  );
}

export const SLOT_LABEL: Record<string, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack', dessert: 'Dessert', beverage: 'Beverage', other: 'Other' };
