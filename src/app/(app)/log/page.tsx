'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Camera, Check, Minus, Pencil, Plus, RefreshCw, Search, Sparkles, X } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Button, ErrorBox, Field, Input, Loading, Modal, NumberInput, Spinner, Textarea, cx } from '@/components/ui';
import { FoodAvatar } from '@/components/kit';
import { searchCommonFoods } from '@/lib/shared/common-foods';
import { MealResult, categoryNow, toEntryItems, toResultItems, type ResultItem } from '@/components/meal-result';
import { useToast } from '@/components/toast';
import { groupsOf } from '@/lib/shared/foods';

type ScanItem = Parameters<typeof toResultItems>[0][number] & { allergyWarning: string | null };
type ScanResult = { is_food: boolean; meal_name: string; items: ScanItem[]; notes: string; balance_feedback: string };
type QuickMeal = { id: string; name: string };
type Quick = { recent: QuickMeal[]; favorites: QuickMeal[] };
type EntryItemIn = {
  name: string; quantity: number | null; unit: string | null; portion: string | null; ingredients: string | null; groups: string[];
  calories: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null; nutritionSource: string; personalFoodId?: string | null;
};
type Hit = {
  key: string; kind: 'common' | 'mine' | 'recipe'; name: string; serving: string; source: string;
  kcal: number | null; carbs: number | null; fat: number | null; protein: number | null; fiber: number | null; personalFoodId?: string; recipeId?: string;
};
type FoodsResp = {
  foods: { id: string; name: string; brand: string; servingSize: number | null; servingUnit: string | null; calories: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null; nutritionSource: string }[];
  meals: { id: string; name: string; category: string; timesLogged: number }[];
  library: { id: string; name: string; portion: string; kcal: number; carbs: number; fat: number; protein: number; fiber: number }[];
};
const CATS = [{ v: 'breakfast', l: 'Breakfast' }, { v: 'lunch', l: 'Lunch' }, { v: 'dinner', l: 'Dinner' }, { v: 'snack', l: 'Snack' }];
const SOURCE_LABEL: Record<string, string> = { library_estimate: 'Typical values · estimate', label: 'From the label', verified: 'Verified', user: 'Entered by you', ai_estimate: 'AI estimate', none: 'No numbers saved' };

/** The simple way to log food: describe it (AI works out the numbers), scan it, or type the numbers. */
export default function LogFoodPage() {
  const me = useApi<{ aiConfigured: boolean; today: string }>('/api/me');
  const quick = useApi<Quick>('/api/foods/quick');
  const router = useRouter();
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ name: string; items: ResultItem[]; tip: string; notes: string; warning: string | null; raw: string } | null>(null);
  const [manual, setManual] = useState(false);
  const [m, setM] = useState<{ name: string; calories: number | null; carbs: number | null; fat: number | null; protein: number | null }>({ name: '', calories: null, carbs: null, fat: null, protein: null });
  const [saving, setSaving] = useState(false);

  async function estimate() {
    if (!text.trim()) return;
    setBusy(true); setError(null);
    try {
      const r = await api<ScanResult>('/api/scan', { body: { text: text.trim() } });
      if (!r.is_food || !r.items.length) { setError('That doesn’t look like food. Try describing what you ate, like “2 eggs and toast”.'); return; }
      setResult({
        name: r.meal_name || r.items.map((i) => i.name).join(', '), items: toResultItems(r.items), tip: r.balance_feedback, notes: r.notes,
        warning: r.items.find((i) => i.allergyWarning)?.allergyWarning ?? null, raw: JSON.stringify(r).slice(0, 19000),
      });
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  async function save(name: string, items: EntryItemIn[], aiAnalysis: string | null, extra?: { category?: string; recipeId?: string | null }) {
    if (!items.length) return toast.error('There’s nothing to add.');
    setSaving(true);
    try {
      await api('/api/journal', {
        body: { date: me.data!.today, time: new Date().toTimeString().slice(0, 5), category: extra?.category ?? categoryNow(), name: name.slice(0, 120), source: 'manual', notes: null, aiAnalysis, items, recipeId: extra?.recipeId ?? null },
      });
      const kcal = Math.round(items.reduce((s, i) => s + (i.calories ?? 0), 0));
      toast.success(`Added · ${kcal.toLocaleString()} kcal`);
      changed();
      router.push('/dashboard');
    } catch (e) { toast.error((e as Error).message); setSaving(false); }
  }

  function saveManual() {
    const name = m.name.trim();
    if (!name) return toast.error('Add what you ate.');
    if (m.calories == null) return toast.error('Add the calories.');
    save(name, [{
      name, quantity: null, unit: null, portion: null, ingredients: null, groups: groupsOf(name),
      calories: m.calories, carbs: m.carbs, fat: m.fat, protein: m.protein, fiber: null, nutritionSource: 'user',
    }], null);
  }

  async function eatAgain(meal: QuickMeal) {
    setSaving(true);
    try {
      await api(`/api/saved-meals/${meal.id}`, { body: { date: me.data!.today } });
      toast.success(`Added ${meal.name}`);
      changed();
      router.push('/dashboard');
    } catch (e) { toast.error((e as Error).message); setSaving(false); }
  }

  function addHit(h: Hit, amount: number, category: string) {
    const r = (v: number | null, d = 0) => (v == null ? null : Math.round(v * amount * 10 ** d) / 10 ** d);
    save(h.name, [{
      name: h.name, quantity: amount, unit: 'serving', portion: `${amount === 1 ? '' : `${amount} × `}${h.serving}`.slice(0, 120), ingredients: null, groups: groupsOf(h.name),
      calories: r(h.kcal), carbs: r(h.carbs, 1), fat: r(h.fat, 1), protein: r(h.protein, 1), fiber: r(h.fiber, 1), nutritionSource: h.source, personalFoodId: h.personalFoodId ?? null,
    }], null, { category, recipeId: h.recipeId ?? null });
  }

  if (!me.data) return <Loading />;
  const ai = me.data.aiConfigured;
  const describe = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('describe');
  const again = [...(quick.data?.favorites ?? []), ...(quick.data?.recent ?? [])].filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i).slice(0, 8);

  if (result) {
    return (
      <div className="mx-auto max-w-md">
        <h1 className="text-2xl font-bold tracking-tight">{result.name}</h1>
        <div className="mt-4">
          <MealResult items={result.items} onChange={(items) => setResult({ ...result, items })} warning={result.warning} tip={result.tip} notes={result.notes}
            report={JSON.stringify({ text, items: result.items.map((i) => ({ name: i.name, kcal: i.calories })) })} />
        </div>
        <div className="mt-5 space-y-2">
          <Button variant="primary" size="lg" className="w-full" loading={saving} onClick={() => save(result.name, toEntryItems(result.items), result.raw)}><Check className="h-5 w-5" />Add to today</Button>
          <Button variant="secondary" size="lg" className="w-full" onClick={() => setResult(null)}><RefreshCw className="h-4 w-4" />Start over</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-bold tracking-tight">Log food</h1>

      <FoodSearch saving={saving} onAdd={addHit} onMeal={eatAgain} />

      {ai && (
        <form className="mt-4 rounded-[28px] bg-surface p-5 ring-1 ring-line" onSubmit={(e) => { e.preventDefault(); estimate(); }}>
          <label htmlFor="what" className="text-[17px] font-semibold">What did you eat?</label>
          <Textarea id="what" rows={3} maxLength={500} value={text} autoFocus={describe} onChange={(e) => setText(e.target.value)} className="mt-2 text-[16px]"
            placeholder="e.g. 2 eggs, toast with butter and a glass of orange juice" />
          {error && <div className="mt-3"><ErrorBox message={error} /></div>}
          <Button type="submit" variant="primary" size="lg" className="mt-3 w-full" loading={busy} disabled={!text.trim()}><Sparkles className="h-5 w-5" />Get calories</Button>
        </form>
      )}

      <div className={cx('grid grid-cols-2 gap-2', ai ? 'mt-3' : 'mt-4')}>
        {ai && <Link href="/scanner" className="btn btn-secondary btn-lg"><Camera className="h-5 w-5" />Scan a photo</Link>}
        <Button variant="secondary" size="lg" className={cx(!ai && 'col-span-2')} onClick={() => setManual((v) => !v)} aria-expanded={manual || !ai}><Pencil className="h-5 w-5" />Type numbers</Button>
      </div>

      {(manual || !ai) && (
        <div className="mt-3 rounded-[28px] bg-surface p-5 ring-1 ring-line">
          <Field label="What did you eat?"><Input value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} placeholder="e.g. Protein bar" maxLength={120} /></Field>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Calories"><NumberInput value={m.calories} onChange={(n) => setM({ ...m, calories: n })} min={0} /></Field>
            <Field label="Carbs (g)"><NumberInput value={m.carbs} onChange={(n) => setM({ ...m, carbs: n })} min={0} /></Field>
            <Field label="Fats (g)"><NumberInput value={m.fat} onChange={(n) => setM({ ...m, fat: n })} min={0} /></Field>
            <Field label="Protein (g)"><NumberInput value={m.protein} onChange={(n) => setM({ ...m, protein: n })} min={0} /></Field>
          </div>
          <Button variant="primary" size="lg" className="mt-4 w-full" loading={saving} onClick={saveManual}><Check className="h-5 w-5" />Add to today</Button>
        </div>
      )}

      {again.length > 0 && (
        <div className="mt-6">
          <p className="text-[15px] font-semibold text-muted">Eat again</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {again.map((q) => (
              <button key={q.id} disabled={saving} onClick={() => eatAgain(q)} className="flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 text-[15px] font-medium ring-1 ring-line transition hover:bg-subtle disabled:opacity-50">
                <Plus className="h-4 w-4" />{q.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Search common foods, your own foods, recipes and meals you've had; pick a serving and add it. */
function FoodSearch({ saving, onAdd, onMeal }: { saving: boolean; onAdd: (h: Hit, amount: number, category: string) => void; onMeal: (m: QuickMeal) => void }) {
  const [q, setQ] = useState('');
  const [remote, setRemote] = useState<FoodsResp | null>(null);
  const [loading, setLoading] = useState(false);
  const [pick, setPick] = useState<Hit | null>(null);
  const [amount, setAmount] = useState(1);
  const [cat, setCat] = useState(categoryNow());

  useEffect(() => {
    const s = q.trim();
    if (s.length < 2) { setRemote(null); setLoading(false); return; }
    setLoading(true);
    const t = setTimeout(() => {
      api<FoodsResp>(`/api/foods?q=${encodeURIComponent(s)}`).then(setRemote).catch(() => setRemote(null)).finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const mine: Hit[] = (remote?.foods ?? []).map((x) => ({
    key: `m_${x.id}`, kind: 'mine', name: x.brand ? `${x.name} (${x.brand})` : x.name, serving: x.servingSize && x.servingUnit ? `${x.servingSize} ${x.servingUnit}` : '1 serving',
    source: x.nutritionSource, kcal: x.calories, carbs: x.carbs, fat: x.fat, protein: x.protein, fiber: x.fiber, personalFoodId: x.id,
  }));
  const recipes: Hit[] = (remote?.library ?? []).map((x) => ({
    key: `r_${x.id}`, kind: 'recipe', name: x.name, serving: x.portion || '1 serving', source: 'library_estimate', kcal: x.kcal, carbs: x.carbs, fat: x.fat, protein: x.protein, fiber: x.fiber, recipeId: x.id,
  }));
  const common: Hit[] = searchCommonFoods(q).map((c) => ({ key: c.id, kind: 'common', name: c.name, serving: c.serving, source: 'library_estimate', kcal: c.kcal, carbs: c.carbs, fat: c.fat, protein: c.protein, fiber: c.fiber }));
  const meals = remote?.meals ?? [];
  const searching = q.trim().length > 0;
  const nothing = q.trim().length >= 2 && !loading && !mine.length && !recipes.length && !common.length && !meals.length;
  const open = (h: Hit) => { setPick(h); setAmount(1); setCat(categoryNow()); };
  const x = (v: number | null, d = 0) => (v == null ? '—' : (Math.round(v * amount * 10 ** d) / 10 ** d).toLocaleString());

  return (
    <div className="mt-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search foods, e.g. banana, rice, eggs" aria-label="Search foods" maxLength={60}
          className="h-14 w-full rounded-full bg-surface pl-12 pr-12 text-[16px] shadow-card outline-none ring-1 ring-line transition focus:ring-2 focus:ring-brand" />
        {searching && (
          <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-subtle">
            {loading ? <Spinner className="h-4 w-4" /> : <X className="h-5 w-5" />}
          </button>
        )}
      </div>

      {searching && (
        <div className="mt-3 overflow-hidden rounded-[24px] bg-surface pb-1 shadow-card ring-1 ring-line">
          <ResultGroup title="Your foods" hits={mine} onPick={open} />
          {meals.length > 0 && (
            <div>
              <p className="px-4 pt-3 text-[12px] font-semibold uppercase tracking-wide text-muted">Meals you’ve had</p>
              {meals.map((m) => (
                <button key={m.id} type="button" disabled={saving} onClick={() => onMeal({ id: m.id, name: m.name })} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-subtle disabled:opacity-50">
                  <FoodAvatar name={m.name} category={m.category} size={40} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{m.name}</span><span className="text-[13px] text-muted">Logged {m.timesLogged}× · adds the whole meal</span></span>
                  <Plus className="h-5 w-5 text-muted" />
                </button>
              ))}
            </div>
          )}
          <ResultGroup title="Common foods" hits={common} onPick={open} />
          <ResultGroup title="Recipes" hits={recipes} onPick={open} />
          {q.trim().length < 2 && !common.length && <p className="px-4 py-4 text-[14px] text-muted">Keep typing…</p>}
          {nothing && <p className="px-4 py-4 text-[14px] text-muted">No matches. Try another word, or type the numbers yourself below.</p>}
        </div>
      )}

      <Modal open={!!pick} onClose={() => setPick(null)} title={pick?.name}
        footer={<Button variant="primary" size="lg" className="w-full" loading={saving} disabled={!pick || amount <= 0} onClick={() => pick && onAdd(pick, amount, cat)}><Check className="h-5 w-5" />Add to today</Button>}>
        {pick && (
          <div>
            <p className="text-[14px] text-muted">Serving: {pick.serving}</p>
            <div className="mt-3 flex items-center justify-between rounded-2xl bg-subtle p-2">
              <button type="button" aria-label="Less" onClick={() => setAmount((a) => Math.max(0.25, Math.round((a - 0.5) * 4) / 4))} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface shadow-card"><Minus className="h-5 w-5" /></button>
              <div className="text-center"><p className="text-[24px] font-bold tabular-nums">{amount}</p><p className="text-[12px] text-muted">{amount === 1 ? 'serving' : 'servings'}</p></div>
              <button type="button" aria-label="More" onClick={() => setAmount((a) => Math.min(20, a + 0.5))} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface shadow-card"><Plus className="h-5 w-5" /></button>
            </div>
            <div className="mt-2 flex gap-2">
              {[0.5, 1, 1.5, 2].map((v) => (
                <button key={v} type="button" onClick={() => setAmount(v)} className={cx('h-9 flex-1 rounded-full text-[14px] font-semibold', amount === v ? 'bg-button text-white' : 'bg-subtle')}>
                  {v === 0.5 ? '½' : v === 1.5 ? '1½' : v}
                </button>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2 text-center">
              <div className="rounded-xl bg-brand-soft py-2"><p className="text-[16px] font-bold tabular-nums">{x(pick.kcal)}</p><p className="text-[11px] text-muted">kcal</p></div>
              <div className="rounded-xl bg-subtle py-2"><p className="text-[16px] font-bold tabular-nums text-carbs">{x(pick.carbs)}g</p><p className="text-[11px] text-muted">Carbs</p></div>
              <div className="rounded-xl bg-subtle py-2"><p className="text-[16px] font-bold tabular-nums text-fat">{x(pick.fat)}g</p><p className="text-[11px] text-muted">Fats</p></div>
              <div className="rounded-xl bg-subtle py-2"><p className="text-[16px] font-bold tabular-nums text-protein">{x(pick.protein)}g</p><p className="text-[11px] text-muted">Protein</p></div>
            </div>
            <p className="mt-2 text-[12px] text-muted">{SOURCE_LABEL[pick.source] ?? 'Estimate'}{pick.kind === 'common' ? ' from USDA FoodData Central' : ''}. You can edit it later in your food journal.</p>
            <p className="mt-4 text-[14px] font-semibold">Meal</p>
            <div className="mt-2 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Meal">
              {CATS.map((c) => (
                <button key={c.v} type="button" role="radio" aria-checked={cat === c.v} onClick={() => setCat(c.v)}
                  className={cx('h-10 rounded-full text-[13px] font-semibold', cat === c.v ? 'bg-brand text-white' : 'bg-subtle')}>{c.l}</button>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function ResultGroup({ title, hits, onPick }: { title: string; hits: Hit[]; onPick: (h: Hit) => void }) {
  if (!hits.length) return null;
  return (
    <div>
      <p className="px-4 pt-3 text-[12px] font-semibold uppercase tracking-wide text-muted">{title}</p>
      {hits.map((h) => (
        <button key={h.key} type="button" onClick={() => onPick(h)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-subtle">
          <FoodAvatar name={h.name} size={40} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-medium">{h.name}</span>
            <span className="block truncate text-[13px] text-muted">{h.serving}{h.kcal != null ? ` · ${Math.round(h.kcal)} kcal` : ''}</span>
          </span>
          <Plus className="h-5 w-5 text-muted" />
        </button>
      ))}
    </div>
  );
}
