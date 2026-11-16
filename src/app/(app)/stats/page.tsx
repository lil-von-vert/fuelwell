'use client';
import { useState } from 'react';
import { Trash2, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { api, useApi } from '@/lib/client';
import { Button, Card, Empty, ErrorBox, Field, Input, Loading, Notice, NumberInput, PageHeader, SectionTitle, Segmented, Stat, Tabs } from '@/components/ui';
import { BarSeries, C, Donut, LineSeries } from '@/components/charts';
import { fmtDate, DAY_SHORT } from '@/lib/shared/dates';
import { fmtWater, fmtWeight, kgToLb, lbToKg, mlTo, type WaterUnit } from '@/lib/shared/units';
import { useToast } from '@/components/toast';

type Stats = {
  range: number; isMinor: boolean; units: { water: WaterUnit; weight: 'kg' | 'lb'; system: string };
  meals: { total: number; byCategory: Record<string, number>; topFoods: { name: string; count: number }[]; favorites: { name: string; timesLogged: number; isFavorite: boolean }[]; daysLogged: number; perDay: { date: string; count: number }[] };
  nutrition: { avg: number | null; max: number | null; min: number | null; scores: { date: string; score: number }[]; distinctFoods: number; produceByDay: { date: string; fruit: number; veg: number; groups: number }[]; fruitVegDays: number; avgGroups: number | null; estimates: { date: string; kcal: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null; coverage: number | null }[] | null; improvement: number | null };
  fitness: { total: number; minutes: number; perWeek: number; byType: Record<string, number>; byDay: { date: string; minutes: number; steps: number | null; sleep: number | null }[]; activeDays: number };
  hydration: { goalMl: number; avg: number | null; goalDays: number; daysLogged: number; byDay: { date: string; ml: number }[] };
  weekly: { week: string; meals: number; score: number | null; workouts: number; minutes: number; waterAvg: number | null; waterGoalDays: number }[];
  monthly: { month: string; meals: number; workouts: number; minutes: number; score: number | null; waterGoalDays: number }[];
  progress: { id: string; date: string; weightKg: number | null; waistCm: number | null; restingHr: number | null; notes: string | null }[];
};

const CAT_COLORS: Record<string, string> = { breakfast: C.warn, lunch: C.brand, dinner: C.score, snack: C.move, dessert: '#e879a6', beverage: C.water, other: C.faint };
const label = (d: string, range: number) => (range <= 7 ? DAY_SHORT[new Date(d + 'T00:00:00Z').getUTCDay()] : fmtDate(d));

export default function StatsPage() {
  const [range, setRange] = useState('30');
  const [tab, setTab] = useState<'overview' | 'meals' | 'nutrition' | 'fitness' | 'hydration' | 'progress'>('overview');
  const { data, error, reload } = useApi<Stats>(`/api/stats?range=${range}`);
  return (
    <div>
      <PageHeader title="Statistics" subtitle="Every number comes from what you’ve logged — nothing is estimated for days you didn’t log." actions={<Segmented size="sm" value={range} onChange={setRange} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'overview', label: 'Overview' }, { value: 'meals', label: 'Meals' }, { value: 'nutrition', label: 'Nutrition' }, { value: 'fitness', label: 'Fitness' }, { value: 'hydration', label: 'Hydration' }, { value: 'progress', label: 'Progress' }]} />
      {error && <ErrorBox message={error} />}
      {!data ? <Loading /> : (
        <>
          {tab === 'overview' && <Overview d={data} />}
          {tab === 'meals' && <Meals d={data} />}
          {tab === 'nutrition' && <Nutrition d={data} />}
          {tab === 'fitness' && <Fitness d={data} />}
          {tab === 'hydration' && <Hydration d={data} />}
          {tab === 'progress' && <Progress d={data} onChange={() => reload(true)} />}
        </>
      )}
    </div>
  );
}

function Trend({ v }: { v: number | null }) {
  if (v == null) return <span className="text-muted">—</span>;
  const I = v > 0 ? TrendingUp : v < 0 ? TrendingDown : Minus;
  return <span className={`inline-flex items-center gap-1 ${v > 0 ? 'text-brand' : v < 0 ? 'text-warn' : 'text-muted'}`}><I className="h-4 w-4" />{v > 0 ? '+' : ''}{v}</span>;
}

function Overview({ d }: { d: Stats }) {
  const weekly = d.weekly.map((w) => ({ ...w, label: fmtDate(w.week) }));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Meals logged" value={d.meals.total} sub={`${d.meals.daysLogged} day${d.meals.daysLogged === 1 ? '' : 's'} with logs`} tone="brand" />
        <Stat label="Avg nutrition score" value={d.nutrition.avg ?? '—'} sub={<>Change: <Trend v={d.nutrition.improvement} /></>} tone="score" />
        <Stat label="Workouts" value={d.fitness.total} sub={`${d.fitness.minutes.toLocaleString()} minutes`} tone="move" />
        <Stat label="Water goal reached" value={`${d.hydration.goalDays} days`} sub={d.hydration.avg ? `avg ${fmtWater(d.hydration.avg, d.units.water)}` : 'No water logged'} tone="water" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="card-pad"><SectionTitle>Weekly nutrition score</SectionTitle>{weekly.some((w) => w.score != null) ? <LineSeries data={weekly} x="label" lines={[{ key: 'score', color: C.score, name: 'Avg score' }]} domain={[0, 100]} /> : <Empty title="No scores yet" text="Scores appear once you log meals." />}</Card>
        <Card className="card-pad"><SectionTitle>Weekly activity (minutes)</SectionTitle><BarSeries data={weekly} x="label" y="minutes" color={C.move} /></Card>
      </div>
      <Card className="card-pad">
        <SectionTitle>Monthly summary</SectionTitle>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead><tr className="text-left text-xs text-muted"><th className="py-2 font-medium">Month</th><th className="font-medium">Meals</th><th className="font-medium">Avg score</th><th className="font-medium">Workouts</th><th className="font-medium">Minutes</th><th className="font-medium">Water goal days</th></tr></thead>
            <tbody className="divide-y divide-line">{d.monthly.map((m) => <tr key={m.month}><td className="py-2">{new Date(m.month + '-01T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</td><td className="tabular">{m.meals}</td><td className="tabular">{m.score ?? '—'}</td><td className="tabular">{m.workouts}</td><td className="tabular">{m.minutes}</td><td className="tabular">{m.waterGoalDays}</td></tr>)}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Meals({ d }: { d: Stats }) {
  const cats = Object.entries(d.meals.byCategory).map(([k, v]) => ({ name: k[0].toUpperCase() + k.slice(1), value: v, color: CAT_COLORS[k] }));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-7">
        {Object.entries(d.meals.byCategory).map(([k, v]) => <Stat key={k} label={k[0].toUpperCase() + k.slice(1)} value={v} />)}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="card-pad"><SectionTitle>Meal categories</SectionTitle>{d.meals.total ? <Donut data={cats} /> : <Empty title="No meals logged in this period" />}</Card>
        <Card className="card-pad"><SectionTitle>Meals logged per day</SectionTitle><BarSeries data={d.meals.perDay.map((p) => ({ ...p, label: label(p.date, d.range) }))} x="label" y="count" /></Card>
        <Card className="card-pad">
          <SectionTitle>Most frequently logged foods</SectionTitle>
          {d.meals.topFoods.length ? <ol className="space-y-2">{d.meals.topFoods.map((f, i) => <li key={f.name} className="flex items-center gap-3 text-sm"><span className="w-5 text-right text-xs text-faint">{i + 1}</span><span className="flex-1 truncate">{f.name}</span><span className="tabular text-muted">{f.count}×</span></li>)}</ol> : <p className="text-sm text-muted">Nothing logged yet.</p>}
        </Card>
        <Card className="card-pad">
          <SectionTitle>Favourite meals</SectionTitle>
          {d.meals.favorites.length ? <ol className="space-y-2">{d.meals.favorites.map((f) => <li key={f.name} className="flex items-center gap-3 text-sm"><span className="flex-1 truncate">{f.isFavorite ? '★ ' : ''}{f.name}</span><span className="tabular text-muted">{f.timesLogged}×</span></li>)}</ol> : <p className="text-sm text-muted">Your most-logged meals will appear here.</p>}
        </Card>
      </div>
    </div>
  );
}

function Nutrition({ d }: { d: Stats }) {
  const n = d.nutrition;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Average score" value={n.avg ?? '—'} tone="score" />
        <Stat label="Highest" value={n.max ?? '—'} />
        <Stat label="Lowest" value={n.min ?? '—'} />
        <Stat label="Different foods" value={n.distinctFoods} sub="Food variety" />
        <Stat label="Days with fruit/veg" value={n.fruitVegDays} sub={n.avgGroups != null ? `${n.avgGroups} food groups / day` : undefined} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="card-pad"><SectionTitle>Nutrition score trend</SectionTitle>{n.scores.length ? <LineSeries data={n.scores.map((s) => ({ ...s, label: label(s.date, d.range) }))} x="label" lines={[{ key: 'score', color: C.score, name: 'Score' }]} domain={[0, 100]} /> : <Empty title="No scores yet" />}</Card>
        <Card className="card-pad"><SectionTitle>Fruit & vegetable servings</SectionTitle><LineSeries data={n.produceByDay.map((p) => ({ ...p, label: label(p.date, d.range) }))} x="label" lines={[{ key: 'fruit', color: C.move, name: 'Fruit' }, { key: 'veg', color: C.brand, name: 'Vegetables' }]} /></Card>
      </div>
      {n.estimates && (
        <Card className="card-pad">
          <SectionTitle>Estimated energy & protein over time</SectionTitle>
          <p className="-mt-2 mb-3 text-xs text-muted">Totals from foods with nutrition data (library estimates, AI estimates, labels or your entries). Days without logs are left empty — they are not counted as zero.</p>
          <LineSeries data={n.estimates.map((e) => ({ ...e, label: label(e.date, d.range) }))} x="label" lines={[{ key: 'kcal', color: C.brand, name: 'kcal' }]} />
          <LineSeries height={160} data={n.estimates.map((e) => ({ ...e, label: label(e.date, d.range) }))} x="label" lines={[{ key: 'protein', color: C.score, name: 'Protein g' }, { key: 'fiber', color: C.move, name: 'Fiber g' }]} />
        </Card>
      )}
    </div>
  );
}

function Fitness({ d }: { d: Stats }) {
  const f = d.fitness;
  const types = Object.entries(f.byType).sort((a, b) => b[1] - a[1]);
  const colors = [C.move, C.brand, C.score, C.water, C.warn, C.faint];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total workouts" value={f.total} tone="move" />
        <Stat label="Exercise minutes" value={f.minutes.toLocaleString()} />
        <Stat label="Workouts per week" value={f.perWeek} />
        <Stat label="Active days" value={f.activeDays} sub={`of ${d.range}`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="card-pad"><SectionTitle>Daily exercise minutes</SectionTitle><BarSeries data={f.byDay.map((x) => ({ ...x, label: label(x.date, d.range) }))} x="label" y="minutes" color={C.move} /></Card>
        <Card className="card-pad"><SectionTitle>Workout types</SectionTitle>{types.length ? <Donut data={types.map(([k, v], i) => ({ name: k, value: v, color: colors[i % colors.length] }))} /> : <Empty title="No workouts logged" />}</Card>
        <Card className="card-pad"><SectionTitle>Weekly workouts</SectionTitle><BarSeries data={d.weekly.map((w) => ({ ...w, label: fmtDate(w.week) }))} x="label" y="workouts" color={C.score} /></Card>
        {f.byDay.some((x) => x.steps) && <Card className="card-pad"><SectionTitle>Steps</SectionTitle><BarSeries data={f.byDay.map((x) => ({ ...x, label: label(x.date, d.range) }))} x="label" y="steps" color={C.brand} yWidth={44} /></Card>}
      </div>
    </div>
  );
}

function Hydration({ d }: { d: Stats }) {
  const h = d.hydration;
  const u = d.units.water;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Average daily intake" value={h.avg ? fmtWater(h.avg, u) : '—'} sub="on days you logged" tone="water" />
        <Stat label="Goal reached" value={`${h.goalDays} days`} />
        <Stat label="Days logged" value={h.daysLogged} />
        <Stat label="Daily goal" value={fmtWater(h.goalMl, u)} />
      </div>
      <Card className="card-pad"><SectionTitle>Daily intake</SectionTitle><BarSeries data={h.byDay.map((x) => ({ label: label(x.date, d.range), value: Math.round(mlTo(x.ml, u) * 10) / 10 }))} x="label" y="value" color={C.water} goal={Math.round(mlTo(h.goalMl, u) * 10) / 10} /></Card>
      <Card className="card-pad"><SectionTitle>Weekly goal days</SectionTitle><BarSeries data={d.weekly.map((w) => ({ label: fmtDate(w.week), value: w.waterGoalDays }))} x="label" y="value" color={C.water} /></Card>
    </div>
  );
}

function Progress({ d, onChange }: { d: Stats; onChange: () => void }) {
  const toast = useToast();
  const [f, setF] = useState<{ date: string; weight: number | null; waist: number | null; hr: number | null; notes: string }>({ date: new Date().toISOString().slice(0, 10), weight: null, waist: null, hr: null, notes: '' });
  const lb = d.units.weight === 'lb';
  async function add() {
    try {
      await api('/api/progress', { body: { date: f.date, weightKg: f.weight != null ? (lb ? lbToKg(f.weight) : f.weight) : null, waistCm: f.waist != null ? (d.units.system === 'imperial' ? f.waist * 2.54 : f.waist) : null, restingHr: f.hr, notes: f.notes || null } });
      toast.success('Measurement saved');
      setF({ ...f, weight: null, waist: null, hr: null, notes: '' });
      onChange();
    } catch (e) { toast.error((e as Error).message); }
  }
  const chart = d.progress.filter((p) => p.weightKg).map((p) => ({ label: fmtDate(p.date), weight: Math.round((lb ? kgToLb(p.weightKg!) : p.weightKg!) * 10) / 10 }));
  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <Card className="card-pad">
        <h3 className="h-section">Add a measurement</h3>
        <p className="mt-1 text-sm text-muted">Optional and private — only you can see these.</p>
        {d.isMinor && <Notice className="mt-3">For people under 18 there are no weight targets or weight-loss tracking. Measurements are just for your own records.</Notice>}
        <div className="mt-4 space-y-3">
          <Field label="Date"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`Weight (${lb ? 'lb' : 'kg'})`} optional><NumberInput value={f.weight} onChange={(n) => setF({ ...f, weight: n })} /></Field>
            <Field label={`Waist (${d.units.system === 'imperial' ? 'in' : 'cm'})`} optional><NumberInput value={f.waist} onChange={(n) => setF({ ...f, waist: n })} /></Field>
            <Field label="Resting HR" optional><NumberInput value={f.hr} onChange={(n) => setF({ ...f, hr: n })} /></Field>
          </div>
          <Field label="Notes" optional><Input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
          <Button variant="primary" onClick={add}>Save</Button>
        </div>
      </Card>
      <div className="space-y-5">
        {!d.isMinor && chart.length > 1 && <Card className="card-pad"><SectionTitle>Weight history</SectionTitle><LineSeries data={chart} x="label" lines={[{ key: 'weight', color: C.brand, name: lb ? 'lb' : 'kg' }]} /></Card>}
        <Card className="card-pad">
          <SectionTitle>History</SectionTitle>
          {d.progress.length ? (
            <div className="divide-y divide-line">
              {d.progress.slice().reverse().map((p) => (
                <div key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
                  <span className="w-24 font-medium">{fmtDate(p.date)}</span>
                  {p.weightKg != null && <span className="text-muted">{fmtWeight(p.weightKg, d.units.weight)}</span>}
                  {p.waistCm != null && <span className="text-muted">Waist {d.units.system === 'imperial' ? `${(p.waistCm / 2.54).toFixed(1)} in` : `${p.waistCm.toFixed(1)} cm`}</span>}
                  {p.restingHr != null && <span className="text-muted">{p.restingHr} bpm</span>}
                  {p.notes && <span className="text-muted">“{p.notes}”</span>}
                  <button className="btn btn-ghost btn-icon ml-auto h-8 w-8" aria-label="Delete" onClick={async () => { await api(`/api/progress?id=${p.id}`, { method: 'DELETE' }); onChange(); }}><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-muted">No measurements yet.</p>}
        </Card>
      </div>
    </div>
  );
}
