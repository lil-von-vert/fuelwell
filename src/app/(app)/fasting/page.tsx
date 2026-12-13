'use client';
import { useEffect, useState } from 'react';
import { Info, ShieldAlert, Square, Timer, Trash2 } from 'lucide-react';
import { api, useApi } from '@/lib/client';
import { Badge, Button, Card, ErrorBox, Loading, Notice, PageHeader, Ring, SectionTitle, Segmented, SlideToConfirm } from '@/components/ui';
import { useToast } from '@/components/toast';

type S = { id: string; startAt: string; endAt: string | null; targetHours: number | null; notes: string | null };
type Resp = { allowed: boolean; reason?: string; isMinor: boolean; active: S | null; history: S[] };

const fmtDur = (ms: number) => { const m = Math.floor(ms / 60000); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`; };

const INFO = [
  ['What it is', 'Time-restricted eating means having your meals within a set window (for example 12 hours) and not eating overnight outside it.'],
  ['What the evidence says', 'Studies show it can help some adults with routine, but results are generally similar to other balanced eating approaches. It isn’t necessary for health or fitness.'],
  ['Who should avoid it', 'People under 18, pregnant or breastfeeding people, anyone with a history of disordered eating, and people with diabetes or on certain medications unless supervised by a clinician.'],
  ['Training & recovery', 'Fasting can make it harder to fuel and recover from training. Athletes often perform better with regular meals and snacks around sessions.'],
  ['How FuelWell handles it', 'This tracker only records windows you choose (max 16 h target). There are no fasting challenges, streaks or “compensation” suggestions — fasting is never recommended to make up for food or events.'],
];

export default function FastingPage() {
  const { data, error, reload } = useApi<Resp>('/api/fasting');
  const toast = useToast();
  const [target, setTarget] = useState('12');
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  async function act(action: 'start' | 'end') {
    setBusy(true);
    try { await api('/api/fasting', { body: { action, targetHours: Number(target) } }); await reload(true); toast.success(action === 'start' ? 'Fasting window started' : 'Window ended — enjoy a balanced meal'); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  const active = data.active;
  const elapsed = active ? now - new Date(active.startAt).getTime() : 0;
  const targetMs = (active?.targetHours ?? 12) * 3600_000;
  return (
    <div>
      <PageHeader title="Fasting" subtitle="Information and an optional window tracker with safety controls." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card className="card-pad">
          {!data.allowed ? (
            <div className="py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-warn-soft text-warn"><ShieldAlert className="h-6 w-6" /></div>
              <p className="mt-3 font-medium">The fasting tracker is turned off for your account</p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{data.reason}</p>
            </div>
          ) : active ? (
            <div className="flex flex-col items-center text-center">
              <Ring value={elapsed} max={targetMs} size={200} stroke={14} color="rgb(var(--score))" track="rgb(var(--score-soft))">
                <span className="text-2xl font-semibold tabular">{fmtDur(elapsed)}</span>
                <span className="text-xs text-muted">of {active.targetHours} h window</span>
              </Ring>
              <p className="mt-3 text-sm text-muted">Started {new Date(active.startAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</p>
              {elapsed > 20 * 3600_000 && <Notice tone="warn" className="mt-3 text-left">You’ve been fasting for over 20 hours. Please end your window and have a balanced meal. Extended fasting isn’t supported or recommended here.</Notice>}
              {elapsed >= targetMs && elapsed <= 20 * 3600_000 && <p className="mt-2 text-sm text-brand">You’ve reached your chosen window.</p>}
              <Button className="mt-4" variant="primary" loading={busy} onClick={() => act('end')}><Square className="h-4 w-4" />End window</Button>
            </div>
          ) : (
            <div className="flex flex-col items-center py-4 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-score-soft text-score"><Timer className="h-7 w-7" /></div>
              <p className="mt-3 font-medium">Track an eating window</p>
              <p className="mt-1 text-sm text-muted">Choose a window length. Overnight 12 hours is the most common.</p>
              <Segmented className="mt-4" value={target} onChange={setTarget} options={[{ value: '12', label: '12 h' }, { value: '14', label: '14 h' }, { value: '16', label: '16 h' }]} />
              {/* Starting takes a deliberate slide; ending stays one tap so stopping is always easy. */}
              <SlideToConfirm className="mt-4" label={`Slide to start ${target} h window`} loading={busy} onConfirm={() => act('start')} />
              {data.reason && <Notice tone="warn" className="mt-4 text-left">{data.reason}</Notice>}
            </div>
          )}
        </Card>
        <Card className="card-pad">
          <SectionTitle><span className="flex items-center gap-2"><Info className="h-4 w-4 text-water" />About fasting</span></SectionTitle>
          <dl className="space-y-3 text-sm">{INFO.map(([t, d]) => <div key={t}><dt className="font-medium">{t}</dt><dd className="mt-0.5 text-muted">{d}</dd></div>)}</dl>
          {data.isMinor && <Notice tone="brand" className="mt-4">Fasting isn’t recommended for teenagers without specific medical supervision — your body needs regular fuel to grow, learn and play sport.</Notice>}
        </Card>
      </div>
      {data.history.length > 0 && (
        <Card className="card-pad mt-5">
          <SectionTitle>History</SectionTitle>
          <div className="divide-y divide-line">
            {data.history.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
                <span className="w-40">{new Date(s.startAt).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                <span className="tabular">{fmtDur(new Date(s.endAt!).getTime() - new Date(s.startAt).getTime())}</span>
                {s.targetHours && <Badge>{s.targetHours} h window</Badge>}
                <button className="btn btn-ghost btn-icon ml-auto h-8 w-8" aria-label="Delete" onClick={async () => { await api(`/api/fasting?id=${s.id}`, { method: 'DELETE' }); reload(true); }}><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
