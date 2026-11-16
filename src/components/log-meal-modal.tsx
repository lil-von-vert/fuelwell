'use client';
import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Search, Star } from 'lucide-react';
import { api, changed } from '@/lib/client';
import { Button, EstimateTag, Field, Input, Modal, NumberInput, Select, Switch, Textarea, cx } from './ui';
import { MEAL_CATEGORIES } from '@/lib/shared/options';
import { useToast } from './toast';

export type EntryItem = {
  name: string; quantity: number | null; unit: string | null; portion: string | null; ingredients?: string | null; groups?: string[];
  calories: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null; nutritionSource: string; personalFoodId?: string | null;
};
export type Entry = { id?: string; date: string; time: string; category: string; name: string; notes: string | null; homeCooked: boolean; source?: string; recipeId?: string | null; items: EntryItem[]; aiAnalysis?: string | null; photoThumb?: string | null };

type FoodHit = { id: string; name: string; brand: string; servingSize: number | null; servingUnit: string | null; calories: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null; nutritionSource: string; timesLogged: number; groups: string[] };

const blankItem = (): EntryItem => ({ name: '', quantity: null, unit: '', portion: null, calories: null, protein: null, carbs: null, fat: null, fiber: null, nutritionSource: 'none' });

function guessCategory(hm: string) {
  const h = Number(hm.slice(0, 2));
  return h < 10 ? 'breakfast' : h < 14 ? 'lunch' : h < 17 ? 'snack' : h < 21 ? 'dinner' : 'snack';
}

function FoodAutocomplete({ value, onChange, onPick }: { value: string; onChange: (v: string) => void; onPick: (f: FoodHit) => void }) {
  const [hits, setHits] = useState<FoodHit[]>([]);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (value.trim().length < 1) { setHits([]); return; }
    const t = setTimeout(() => api<{ foods: FoodHit[] }>(`/api/foods?q=${encodeURIComponent(value)}`).then((r) => setHits(r.foods.slice(0, 6))).catch(() => {}), 180);
    return () => clearTimeout(t);
  }, [value]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div className="relative flex-1" ref={box}>
      <Input placeholder="Food (start typing — your foods appear first)" value={value} onFocus={() => setOpen(true)} onChange={(e) => { onChange(e.target.value); setOpen(true); }} />
      {open && hits.length > 0 && (
        <div className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
          {hits.map((h) => (
            <button type="button" key={h.id} onClick={() => { onPick(h); setOpen(false); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-subtle">
              <Search className="h-3.5 w-3.5 text-faint" />
              <span className="flex-1 truncate">{h.name}{h.brand && <span className="text-muted"> · {h.brand}</span>}</span>
              {h.timesLogged > 1 && <span className="text-[11px] text-faint">{h.timesLogged}×</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function LogMealModal({ open, initial, defaultDate, isMinor, onClose, onSaved }: { open: boolean; initial?: Entry | null; defaultDate: string; isMinor: boolean; onClose: () => void; onSaved?: () => void }) {
  const toast = useToast();
  const now = () => new Date().toTimeString().slice(0, 5);
  const [e, setE] = useState<Entry>({ date: defaultDate, time: now(), category: guessCategory(now()), name: '', notes: '', homeCooked: false, items: [blankItem()] });
  const [fav, setFav] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showNums, setShowNums] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initial) { setE({ ...initial, items: initial.items.length ? initial.items : [blankItem()] }); setShowNums(initial.items.some((i) => i.calories != null)); }
    else { const t = now(); setE({ date: defaultDate, time: t, category: guessCategory(t), name: '', notes: '', homeCooked: false, items: [blankItem()] }); setShowNums(false); }
    setFav(false);
  }, [open, initial, defaultDate]);

  const upd = (i: number, p: Partial<EntryItem>) => setE((x) => ({ ...x, items: x.items.map((it, j) => (j === i ? { ...it, ...p } : it)) }));

  async function save() {
    const items = e.items.filter((i) => i.name.trim());
    if (!items.length) return toast.error('Add at least one food.');
    const name = e.name.trim() || items.map((i) => i.name).slice(0, 3).join(', ');
    setBusy(true);
    try {
      const body = { ...e, name, notes: e.notes || null, items, saveAsMeal: fav, source: e.source ?? 'manual' };
      if (e.id) await api(`/api/journal/${e.id}`, { method: 'PUT', body });
      else await api('/api/journal', { body });
      toast.success(e.id ? 'Entry updated' : 'Meal logged');
      changed();
      onSaved?.();
      onClose();
    } catch (err) { toast.error((err as Error).message); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} size="lg" title={e.id ? 'Edit entry' : 'Log a meal'}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>{e.id ? 'Save changes' : 'Log meal'}</Button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="Category"><Select value={e.category} onChange={(x) => setE({ ...e, category: x.target.value })} options={MEAL_CATEGORIES} /></Field>
          <Field label="Date"><Input type="date" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} /></Field>
          <Field label="Time"><Input type="time" value={e.time} onChange={(x) => setE({ ...e, time: x.target.value })} /></Field>
        </div>
        <Field label="Meal name" optional hint="Leave empty to name it after the foods."><Input value={e.name} onChange={(x) => setE({ ...e, name: x.target.value })} placeholder="e.g. Post-practice lunch" /></Field>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="label mb-0">Foods</p>
            {!isMinor && <button type="button" className="text-xs text-brand" onClick={() => setShowNums(!showNums)}>{showNums ? 'Hide nutrition' : 'Add nutrition info'}</button>}
          </div>
          <div className="space-y-3">
            {e.items.map((it, i) => (
              <div key={i} className="rounded-xl border border-line p-3">
                <div className="flex gap-2">
                  <FoodAutocomplete value={it.name} onChange={(v) => upd(i, { name: v, personalFoodId: null })}
                    onPick={(f) => upd(i, { name: f.name, personalFoodId: f.id, quantity: f.servingSize, unit: f.servingUnit, calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat, fiber: f.fiber, nutritionSource: f.nutritionSource, groups: f.groups })} />
                  <button type="button" className="btn btn-ghost btn-icon" aria-label="Remove food" onClick={() => setE({ ...e, items: e.items.length > 1 ? e.items.filter((_, j) => j !== i) : [blankItem()] })}><Trash2 className="h-4 w-4" /></button>
                </div>
                <div className="mt-2 grid grid-cols-[90px_100px_1fr] gap-2">
                  <NumberInput placeholder="Qty" value={it.quantity} onChange={(n) => upd(i, { quantity: n })} />
                  <Input placeholder="Unit" value={it.unit ?? ''} onChange={(x) => upd(i, { unit: x.target.value })} />
                  <Input placeholder="Portion note (e.g. 1 bowl)" value={it.portion ?? ''} onChange={(x) => upd(i, { portion: x.target.value })} />
                </div>
                {showNums && !isMinor && (
                  <div className="mt-2 grid grid-cols-5 gap-2">
                    {(['calories', 'protein', 'carbs', 'fat', 'fiber'] as const).map((k) => (
                      <div key={k}><p className="mb-0.5 text-[10px] uppercase tracking-wide text-faint">{k === 'calories' ? 'kcal' : `${k} g`}</p>
                        <NumberInput className="h-9 px-2 text-sm" value={it[k]} onChange={(n) => upd(i, { [k]: n, nutritionSource: it.nutritionSource === 'none' ? 'user' : it.nutritionSource } as Partial<EntryItem>)} /></div>
                    ))}
                  </div>
                )}
                {it.nutritionSource !== 'none' && !isMinor && it.calories != null && <div className="mt-2"><EstimateTag source={it.nutritionSource} /></div>}
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setE({ ...e, items: [...e.items, blankItem()] })}><Plus className="h-4 w-4" />Add another food</button>
        </div>
        <Field label="Notes" optional><Textarea rows={2} value={e.notes ?? ''} onChange={(x) => setE({ ...e, notes: x.target.value })} placeholder="How did you feel? Where did you eat?" /></Field>
        <div className="rounded-xl border border-line px-3.5 py-2">
          <Switch label="Prepared at home" checked={e.homeCooked} onChange={(b) => setE({ ...e, homeCooked: b })} />
          {!e.id && <Switch label={<span className="flex items-center gap-1.5"><Star className="h-3.5 w-3.5 text-warn" />Save to favourites for one-tap logging</span>} checked={fav} onChange={setFav} />}
        </div>
      </div>
    </Modal>
  );
}

export { cx };
