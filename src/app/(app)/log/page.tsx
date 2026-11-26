'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Camera, Check, Pencil, Plus, RefreshCw, Sparkles } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Button, ErrorBox, Field, Input, Loading, NumberInput, Textarea, cx } from '@/components/ui';
import { MealResult, categoryNow, toEntryItems, toResultItems, type ResultItem } from '@/components/meal-result';
import { useToast } from '@/components/toast';
import { groupsOf } from '@/lib/shared/foods';

type ScanItem = Parameters<typeof toResultItems>[0][number] & { allergyWarning: string | null };
type ScanResult = { is_food: boolean; meal_name: string; items: ScanItem[]; notes: string; balance_feedback: string };
type QuickMeal = { id: string; name: string };
type Quick = { recent: QuickMeal[]; favorites: QuickMeal[] };
type EntryItemIn = {
  name: string; quantity: number | null; unit: string | null; portion: string | null; ingredients: string | null; groups: string[];
  calories: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null; nutritionSource: string;
};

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

  async function save(name: string, items: EntryItemIn[], aiAnalysis: string | null) {
    if (!items.length) return toast.error('There’s nothing to add.');
    setSaving(true);
    try {
      await api('/api/journal', {
        body: { date: me.data!.today, time: new Date().toTimeString().slice(0, 5), category: categoryNow(), name: name.slice(0, 120), source: 'manual', notes: null, aiAnalysis, items },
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

  if (!me.data) return <Loading />;
  const ai = me.data.aiConfigured;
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

      {ai && (
        <form className="mt-4 rounded-[28px] bg-surface p-5 ring-1 ring-line" onSubmit={(e) => { e.preventDefault(); estimate(); }}>
          <label htmlFor="what" className="text-[17px] font-semibold">What did you eat?</label>
          <Textarea id="what" rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} className="mt-2 text-[16px]"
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
