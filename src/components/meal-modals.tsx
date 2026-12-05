'use client';
import { useCallback, useEffect, useState } from 'react';
import { Check, Clock, Heart, RefreshCw, Sparkles, Plus, Trash2, Search } from 'lucide-react';
import { api, changed } from '@/lib/client';
import { Button, Empty, ErrorBox, Field, Input, Modal, Notice, Segmented, Select, Spinner, Switch, Textarea, cx } from './ui';
import { MealTile, NutritionRow, RecipeDetails, mealExcerpt, type Meal, type PlanItem } from './meal-card';
import { ReportButton } from './report-button';
import { useToast } from './toast';
import { SLOT_LABEL } from './widgets';
import { fmtDate } from '@/lib/shared/dates';

type Alt = Meal & { servings: number };

// ───────────────────────── Replace (3 alternatives) ─────────────────────────
export function ReplaceModal({ item, date, isMinor, aiConfigured, onClose, onDone }: { item: PlanItem | null; date: string; isMinor: boolean; aiConfigured: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [alts, setAlts] = useState<(Alt | null)[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState<'dislike' | 'not_now'>('not_now');
  const [never, setNever] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [aiReq, setAiReq] = useState('');
  const [aiMeals, setAiMeals] = useState<Meal[]>([]);
  const [aiLoading, setAiLoading] = useState(false);

  const fetchAlts = useCallback(async (exclude: string[], count: number) => {
    const r = await api<{ alternatives: Alt[] }>(`/api/meals/alternatives?date=${date}&slot=${item!.slot}&count=${count}&exclude=${exclude.join(',')}`);
    return r.alternatives;
  }, [date, item]);

  useEffect(() => {
    if (!item) return;
    setAlts([]); setAiMeals([]); setError(null); setOpen(null); setReason('not_now'); setNever(false);
    const ex = [item.meal.recipeId].filter(Boolean) as string[];
    setLoading(true);
    fetchAlts(ex, 3).then((a) => { setAlts(a); setSeen([...ex, ...a.map((x) => x.recipeId!)]); }).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [item, fetchAlts]);

  if (!item) return null;

  async function another(i: number) {
    setBusy(`next${i}`);
    try {
      const [n] = await fetchAlts(seen, 1);
      if (!n) { toast.info('No more matching library meals — try “Create with AI” below or add your own.'); return; }
      setAlts((a) => a.map((x, j) => (j === i ? n : x)));
      setSeen((s) => [...s, n.recipeId!]);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  async function select(meal: Alt | Meal, ai = false) {
    setBusy('select');
    try {
      await api(`/api/meals/items/${item!.id}`, { method: 'PUT', body: ai ? { replaceWithMeal: { ...meal, aiGenerated: true }, rejectReason: reason, neverAgain: never } : { replaceWith: (meal as Alt).recipeId, rejectReason: reason, neverAgain: never } });
      toast.success('Meal replaced — your grocery list was updated too.');
      changed();
      onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  async function favorite(meal: Meal) {
    try {
      await api('/api/favorites', { body: { meal, category: item!.slot } });
      toast.success('Saved to favourites');
    } catch (e) { toast.error((e as Error).message); }
  }
  async function createAI() {
    setAiLoading(true);
    try {
      const r = await api<{ meals: Meal[]; removed: number }>('/api/meals/ai', { body: { date, slot: item!.slot, request: aiReq || undefined, avoidNames: [item!.meal.name, ...alts.filter(Boolean).map((a) => a!.name)] } });
      setAiMeals(r.meals);
      if (r.removed) toast.info(`${r.removed} AI idea${r.removed > 1 ? 's were' : ' was'} removed because it conflicted with your restrictions.`);
    } catch (e) { toast.error((e as Error).message); } finally { setAiLoading(false); }
  }

  const Card = ({ m, i, ai }: { m: Meal; i: number; ai?: boolean }) => (
    <div className="flex flex-col rounded-2xl border border-line p-4">
      <div className="flex items-start gap-3">
        <MealTile slot={item.slot} />
        <div className="min-w-0">
          <p className="font-medium leading-snug">{m.name}</p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted"><Clock className="h-3 w-3" />{m.prep} min{ai && <span className="ml-1 rounded-full bg-score-soft px-1.5 text-[10px] font-semibold text-score">AI</span>}</p>
        </div>
      </div>
      {m.nutrition && !isMinor && <div className="mt-3"><NutritionRow n={m.nutrition} servings={(m as Alt).servings ?? 1} source={ai ? 'ai_estimate' : 'library_estimate'} /></div>}
      <p className="mt-3 text-[13px] text-muted"><span className="font-medium text-ink">Why: </span>{m.reasons?.[0]}</p>
      <p className="mt-2 line-clamp-2 text-xs text-muted">{m.ingredients.map((x) => x.name).join(', ')}</p>
      {open === i + (ai ? 100 : 0) && <div className="mt-3 border-t border-line pt-3"><RecipeDetails meal={m} servings={(m as Alt).servings ?? 1} isMinor={isMinor} /></div>}
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        <Button size="sm" variant="primary" loading={busy === 'select'} onClick={() => select(m as Alt, ai)}><Check className="h-3.5 w-3.5" />Select this meal</Button>
        {!ai && <Button size="sm" variant="secondary" loading={busy === `next${i}`} onClick={() => another(i)}><RefreshCw className="h-3.5 w-3.5" />Another option</Button>}
        <Button size="sm" variant="ghost" onClick={() => favorite(m)}><Heart className="h-3.5 w-3.5" />Save</Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(open === i + (ai ? 100 : 0) ? null : i + (ai ? 100 : 0))}>{open === i + (ai ? 100 : 0) ? 'Hide recipe' : 'View recipe'}</Button>
        {ai && <ReportButton kind="meal" excerpt={mealExcerpt(m)} className="self-center" />}
      </div>
    </div>
  );

  return (
    <Modal open onClose={onClose} size="xl" title={<span>Replace {SLOT_LABEL[item.slot].toLowerCase()}: <span className="text-muted">{item.meal.name}</span></span>}>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-subtle/70 p-3">
        <span className="text-sm">Why are you replacing it?</span>
        <Segmented size="sm" value={reason} onChange={setReason} options={[{ value: 'not_now', label: 'Just not today' }, { value: 'dislike', label: 'I don’t like it' }]} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--brand))]" />Never suggest this again</label>
      </div>
      {error && <ErrorBox message={error} />}
      {loading ? <div className="flex justify-center py-10"><Spinner /></div> : (
        alts.length ? <div className="grid gap-3 lg:grid-cols-3">{alts.map((a, i) => a && <Card key={a.recipeId ?? i} m={a} i={i} />)}</div>
          : !error && <Empty title="No other library meals match all your preferences for this slot" text="Try creating one with AI, or add your own meal from the planner." />
      )}
      <div className="mt-6 rounded-2xl border border-dashed border-line p-4">
        <p className="flex items-center gap-2 font-medium"><Sparkles className="h-4 w-4 text-score" />Create new ideas with AI</p>
        {aiConfigured ? (
          <>
            <p className="mt-1 text-sm text-muted">Claude writes 3 new recipes that respect your allergies, preferences, budget and schedule.</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Input placeholder="Optional: e.g. “something warm with rice”, “no cooking”" value={aiReq} onChange={(e) => setAiReq(e.target.value)} />
              <Button variant="soft" onClick={createAI} loading={aiLoading}><Sparkles className="h-4 w-4" />Create</Button>
            </div>
            {aiMeals.length > 0 && <div className="mt-4 grid gap-3 lg:grid-cols-3">{aiMeals.map((m, i) => <Card key={i} m={m} i={i} ai />)}</div>}
          </>
        ) : <p className="mt-1 text-sm text-muted">AI suggestions aren’t available right now. The alternatives above still work.</p>}
      </div>
    </Modal>
  );
}

// ───────────────────────── Add a meal ─────────────────────────
type Fav = { id: string; name: string; category: string; recipe: Meal | null };
export function AddMealModal({ open, date, slot, onClose, onDone }: { open: boolean; date: string; slot: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [tab, setTab] = useState<'own' | 'favorites' | 'library'>('own');
  const [s, setS] = useState(slot);
  const [name, setName] = useState('');
  const [ings, setIngs] = useState<{ name: string; qty: number | null; unit: string }[]>([{ name: '', qty: null, unit: '' }]);
  const [steps, setSteps] = useState('');
  const [prep, setPrep] = useState(15);
  const [favs, setFavs] = useState<Fav[] | null>(null);
  const [q, setQ] = useState('');
  const [lib, setLib] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (open) { setS(slot); setName(''); setIngs([{ name: '', qty: null, unit: '' }]); setSteps(''); } }, [open, slot]);
  useEffect(() => { if (open && tab === 'favorites' && !favs) api<{ favorites: Fav[] }>('/api/favorites').then((r) => setFavs(r.favorites)).catch(() => setFavs([])); }, [open, tab, favs]);
  useEffect(() => {
    if (tab !== 'library') return;
    const t = setTimeout(() => api<{ library: { id: string; name: string }[] }>(`/api/foods?q=${encodeURIComponent(q || 'a')}`).then((r) => setLib(r.library)).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [q, tab]);

  async function add(body: Record<string, unknown>) {
    setBusy(true);
    try {
      await api('/api/meals/items', { body: { date, slot: s, ...body } });
      toast.success('Meal added to your plan');
      changed();
      onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add a meal" size="lg"
      footer={tab === 'own' ? <><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!name.trim()} onClick={() => add({ meal: { name, prep, ingredients: ings.filter((i) => i.name.trim()).map((i) => ({ name: i.name, qty: i.qty, unit: i.unit })), steps: steps.split('\n').map((x) => x.trim()).filter(Boolean) } })}>Add meal</Button></> : undefined}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'own', label: 'My own meal' }, { value: 'favorites', label: 'Favourites' }, { value: 'library', label: 'Recipe library' }]} />
        <Select className="h-9 w-auto" value={s} onChange={(e) => setS(e.target.value)} options={['breakfast', 'lunch', 'dinner', 'snack'].map((x) => ({ value: x, label: SLOT_LABEL[x] }))} />
      </div>
      {tab === 'own' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
            <Field label="Meal name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Grandma’s lentil stew" /></Field>
            <Field label="Prep time (min)"><Input type="number" min={0} value={prep} onChange={(e) => setPrep(Number(e.target.value))} /></Field>
          </div>
          <IngredientEditor value={ings} onChange={setIngs} />
          <Field label="Preparation steps" optional hint="One step per line"><Textarea rows={3} value={steps} onChange={(e) => setSteps(e.target.value)} /></Field>
          <Notice>Ingredients are checked against your allergies and added to your grocery list automatically.</Notice>
        </div>
      )}
      {tab === 'favorites' && (favs === null ? <div className="flex justify-center py-8"><Spinner /></div> : favs.filter((f) => f.recipe).length ? (
        <div className="space-y-2">{favs.filter((f) => f.recipe).map((f) => (
          <div key={f.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
            <MealTile slot={f.category} className="h-9 w-9" />
            <span className="flex-1 text-sm font-medium">{f.name}</span>
            <Button size="sm" variant="soft" loading={busy} onClick={() => add(f.recipe!.recipeId ? { recipeId: f.recipe!.recipeId } : { meal: { ...f.recipe!, aiGenerated: false } })}><Plus className="h-3.5 w-3.5" />Add</Button>
          </div>
        ))}</div>
      ) : <Empty icon={<Heart className="h-5 w-5" />} title="No favourites yet" text="Tap the heart on any meal to save it here." />)}
      {tab === 'library' && (
        <div>
          <div className="relative mb-3"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" /><Input className="pl-9" placeholder="Search recipes" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="space-y-2">{lib.map((r) => (
            <div key={r.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
              <span className="flex-1 text-sm font-medium">{r.name}</span>
              <Button size="sm" variant="soft" loading={busy} onClick={() => add({ recipeId: r.id })}><Plus className="h-3.5 w-3.5" />Add</Button>
            </div>
          ))}{!lib.length && <p className="py-6 text-center text-sm text-muted">No recipes match.</p>}</div>
          <p className="mt-3 text-xs text-muted">Recipes added manually are still checked — if one conflicts with your restrictions you’ll see it in its ingredients.</p>
        </div>
      )}
    </Modal>
  );
}

export function IngredientEditor({ value, onChange }: { value: { name: string; qty: number | null; unit: string }[]; onChange: (v: { name: string; qty: number | null; unit: string }[]) => void }) {
  const upd = (i: number, p: Partial<{ name: string; qty: number | null; unit: string }>) => onChange(value.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div>
      <p className="label">Ingredients</p>
      <div className="space-y-2">
        {value.map((ing, i) => (
          <div key={i} className="flex gap-2">
            <Input className="flex-1" placeholder="Ingredient" value={ing.name} onChange={(e) => upd(i, { name: e.target.value })} />
            <Input className="w-20" inputMode="decimal" placeholder="Qty" value={ing.qty ?? ''} onChange={(e) => upd(i, { qty: e.target.value === '' ? null : Number(e.target.value) || 0 })} />
            <Input className="w-20" placeholder="Unit" value={ing.unit} onChange={(e) => upd(i, { unit: e.target.value })} />
            <button type="button" className="btn btn-ghost btn-icon" aria-label="Remove ingredient" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => onChange([...value, { name: '', qty: null, unit: '' }])}><Plus className="h-4 w-4" />Add ingredient</button>
    </div>
  );
}

// ───────────────────────── Edit ingredients ─────────────────────────
export function EditMealModal({ item, onClose, onDone }: { item: PlanItem | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [ings, setIngs] = useState<{ name: string; qty: number | null; unit: string }[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (item) { setName(item.meal.name); setIngs(item.meal.ingredients.map((i) => ({ name: i.name, qty: i.qty, unit: i.unit }))); } }, [item]);
  if (!item) return null;
  async function save() {
    setBusy(true);
    try {
      await api(`/api/meals/items/${item!.id}`, { method: 'PUT', body: { name, ingredients: ings.filter((i) => i.name.trim()) } });
      toast.success('Meal updated');
      changed();
      onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title="Edit meal" size="lg" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save changes</Button></>}>
      <div className="space-y-4">
        <Field label="Meal name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <IngredientEditor value={ings} onChange={setIngs} />
        <Notice tone="warn">If you change ingredients, the original nutrition estimate no longer applies, so it will be hidden for this meal.</Notice>
      </div>
    </Modal>
  );
}

// ───────────────────────── Copy from a previous day ─────────────────────────
export function CopyModal({ open, toDate, today, onClose, onDone }: { open: boolean; toDate: string; today: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [from, setFrom] = useState('');
  const [slots, setSlots] = useState<string[]>(['breakfast', 'lunch', 'dinner', 'snack']);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { const d = new Date(toDate + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); setFrom(d.toISOString().slice(0, 10)); } }, [open, toDate]);
  async function copy() {
    setBusy(true);
    try {
      const r = await api<{ copied: number }>('/api/meals/copy', { body: { fromDate: from, toDate, slots } });
      toast.success(`Copied ${r.copied} meal${r.copied === 1 ? '' : 's'}`);
      changed();
      onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title={`Copy meals to ${fmtDate(toDate, 'weekday')}`} size="sm" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!from || !slots.length} onClick={copy}>Copy</Button></>}>
      <div className="space-y-4">
        <Field label="Copy from"><Input type="date" value={from} max={today > toDate ? today : toDate} onChange={(e) => setFrom(e.target.value)} /></Field>
        <div>
          <p className="label">Which meals?</p>
          {['breakfast', 'lunch', 'dinner', 'snack'].map((x) => <Switch key={x} label={SLOT_LABEL[x]} checked={slots.includes(x)} onChange={(b) => setSlots(b ? [...slots, x] : slots.filter((y) => y !== x))} />)}
        </div>
        <p className="text-xs text-muted">Copied meals replace the same meals on {fmtDate(toDate, 'weekday')}.</p>
      </div>
    </Modal>
  );
}

export { cx };
