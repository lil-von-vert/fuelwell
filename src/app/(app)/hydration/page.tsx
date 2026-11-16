'use client';
import { useState } from 'react';
import { Droplet, Plus, Trash2, Info } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Button, Card, ErrorBox, Loading, NumberInput, PageHeader, SectionTitle, Segmented, Stat } from '@/components/ui';
import { WaterQuickAdd, WaterRing } from '@/components/widgets';
import { BarSeries, C } from '@/components/charts';
import { fmtWater, mlTo, toMl, WATER_UNIT_LABEL, type WaterUnit } from '@/lib/shared/units';
import { fmtDate, DAY_SHORT } from '@/lib/shared/dates';
import { useToast } from '@/components/toast';

type H = { date: string; today: string; unit: WaterUnit; goalMl: number; baseGoalMl: number; goalNote: string; totalMl: number; entries: { id: string; amountMl: number; loggedAt: string }[]; week: { date: string; ml: number }[]; history: { date: string; ml: number }[]; stats: { avg7: number; avg30: number; goalDays7: number; goalDays30: number; daysLogged30: number } };

export default function HydrationPage() {
  const { data, error, reload } = useApi<H>('/api/hydration');
  const toast = useToast();
  const [custom, setCustom] = useState<number | null>(null);
  const [unit, setUnit] = useState<WaterUnit | null>(null);
  const [range, setRange] = useState<'week' | 'month'>('week');
  if (error) return <ErrorBox message={error} onRetry={() => reload()} />;
  if (!data) return <Loading />;
  const u = unit ?? data.unit;
  const pct = Math.round((data.totalMl / data.goalMl) * 100);
  const remaining = Math.max(0, data.goalMl - data.totalMl);

  async function addCustom() {
    if (!custom || custom <= 0) return;
    try {
      await api('/api/hydration', { body: { amountMl: toMl(custom, u) } });
      setCustom(null);
      changed();
    } catch (e) { toast.error((e as Error).message); }
  }
  async function remove(id: string) {
    try { await api(`/api/hydration/${id}`, { method: 'DELETE' }); changed(); } catch (e) { toast.error((e as Error).message); }
  }
  const chart = (range === 'week' ? data.week : data.history).map((d) => ({ label: range === 'week' ? DAY_SHORT[new Date(d.date + 'T00:00:00Z').getUTCDay()] : fmtDate(d.date), value: Math.round(mlTo(d.ml, u) * 10) / 10 }));

  return (
    <div>
      <PageHeader title="Hydration" subtitle="Track your water through the day." actions={<Segmented size="sm" value={u} onChange={setUnit} options={(['ml', 'l', 'oz', 'cup'] as WaterUnit[]).map((x) => ({ value: x, label: WATER_UNIT_LABEL[x] }))} />} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card className="card-pad flex flex-col items-center text-center">
          <WaterRing totalMl={data.totalMl} goalMl={data.goalMl} unit={u} size={210} />
          <p className="mt-4 text-lg font-semibold">{pct >= 100 ? 'Goal reached — well done!' : `${pct}% of today’s goal`}</p>
          <p className="text-sm text-muted">{remaining > 0 ? `${fmtWater(remaining, u)} to go` : 'Keep sipping as you feel thirsty.'}</p>
          <div className="mt-5 w-full"><WaterQuickAdd unit={u} /></div>
          <div className="mt-3 flex w-full gap-2">
            <div className="relative flex-1"><NumberInput placeholder="Custom amount" value={custom} onChange={setCustom} /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">{WATER_UNIT_LABEL[u]}</span></div>
            <Button variant="secondary" onClick={addCustom} disabled={!custom}><Plus className="h-4 w-4" />Add</Button>
          </div>
          <p className="mt-4 flex gap-2 text-left text-xs text-muted"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{data.goalNote} General guidance only — needs vary with heat, illness and activity. You can set a custom goal in Settings.</p>
        </Card>
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="7-day average" value={data.stats.avg7 ? fmtWater(data.stats.avg7, u) : '—'} tone="water" />
            <Stat label="30-day average" value={data.stats.daysLogged30 ? fmtWater(data.stats.avg30, u) : '—'} />
            <Stat label="Goal days (7)" value={`${data.stats.goalDays7}/7`} />
            <Stat label="Goal days (30)" value={`${data.stats.goalDays30}/30`} />
          </div>
          <Card className="card-pad">
            <SectionTitle action={<Segmented size="sm" value={range} onChange={setRange} options={[{ value: 'week', label: 'This week' }, { value: 'month', label: '30 days' }]} />}>History</SectionTitle>
            <BarSeries data={chart} x="label" y="value" color={C.water} goal={Math.round(mlTo(data.baseGoalMl, u) * 10) / 10} />
          </Card>
          <Card className="card-pad">
            <SectionTitle>Today’s log</SectionTitle>
            {data.entries.length ? (
              <div className="divide-y divide-line">
                {data.entries.slice().reverse().map((e) => (
                  <div key={e.id} className="flex items-center gap-3 py-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-water-soft text-water"><Droplet className="h-4 w-4" /></span>
                    <span className="flex-1 text-sm font-medium">{fmtWater(e.amountMl, u)}</span>
                    <span className="text-xs text-muted">{new Date(e.loggedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                    <button className="btn btn-ghost btn-icon h-8 w-8" onClick={() => remove(e.id)} aria-label="Delete entry"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-muted">No water logged yet today.</p>}
          </Card>
        </div>
      </div>
    </div>
  );
}
