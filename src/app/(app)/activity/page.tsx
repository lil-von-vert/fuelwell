'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Dumbbell, Footprints, Moon, Pencil, Plus, RefreshCw, ShieldAlert, Trash2, Trophy, HeartPulse, Activity as ActivityIcon } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Badge, Button, Card, Confirm, Empty, ErrorBox, Field, Input, Loading, Modal, Notice, NumberInput, PageHeader, Select, Stat, Tabs, Textarea, cx } from '@/components/ui';
import { WORKOUT_TYPES } from '@/lib/shared/options';
import { addDays, fmtDate, fmtTime, relativeDay, DAY_NAMES } from '@/lib/shared/dates';
import { fmtDistance, kmToMi, miToKm } from '@/lib/shared/units';
import { useToast } from '@/components/toast';

type Ex = { name: string; sets?: number; reps?: string; rest?: string; how: string; safety?: string; muscles: string[]; equipment: string };
type Day = { date: string; weekday: number; kind: string; title: string; duration: number; difficulty: string; time: string | null; focus: string[]; equipment: string[]; exercises: Ex[]; notes: string[]; completed: boolean; logs: { id: string; type: string; durationMin: number }[] };
type Log = { id: string; date: string; type: string; title: string | null; durationMin: number; distanceKm: number | null; exercises: { name: string; sets?: number | null; reps?: string | null; weight?: string | null }[]; notes: string | null; effort: number | null; source: string };

const KIND_TONE: Record<string, 'move' | 'water' | 'score' | 'brand' | 'neutral'> = { strength: 'move', cardio: 'water', conditioning: 'water', sport: 'score', mobility: 'brand', rest: 'neutral' };

function ActivityInner() {
  const sp = useSearchParams();
  const [tab, setTab] = useState<'plan' | 'log' | 'history' | 'daily'>(sp.get('log') ? 'log' : ((sp.get('tab') as 'plan' | null) ?? 'plan'));
  const me = useApi<{ today: string; units: { system: 'metric' | 'imperial' } }>('/api/me');
  if (!me.data) return <Loading />;
  return (
    <div>
      <PageHeader title="Workouts & Activity" subtitle="A training week built around your schedule, plus logging and history." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'plan', label: 'This week' }, { value: 'log', label: 'Log a workout' }, { value: 'history', label: 'History' }, { value: 'daily', label: 'Steps & sleep' }]} />
      {tab === 'plan' && <PlanTab today={me.data.today} />}
      {tab === 'log' && <LogForm today={me.data.today} system={me.data.units.system} onSaved={() => setTab('history')} />}
      {tab === 'history' && <HistoryTab today={me.data.today} system={me.data.units.system} />}
      {tab === 'daily' && <DailyTab today={me.data.today} />}
    </div>
  );
}
export default function ActivityPage() { return <Suspense fallback={<Loading />}><ActivityInner /></Suspense>; }

function PlanTab({ today }: { today: string }) {
  const [date, setDate] = useState(today);
  const { data, error, reload } = useApi<{ weekStart: string; days: Day[]; isMinor: boolean }>(`/api/workouts/plan?date=${date}`);
  const toast = useToast();
  const [open, setOpen] = useState<string | null>(today);
  const [complete, setComplete] = useState<Day | null>(null);
  const [busy, setBusy] = useState(false);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  async function regen() {
    setBusy(true);
    try { await api('/api/workouts/plan', { body: { date, regenerate: true } }); toast.success('Workout week regenerated'); reload(true); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  const trainingDays = data.days.filter((d) => d.kind !== 'rest').length;
  const done = data.days.filter((d) => d.completed && d.kind !== 'rest').length;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button className="btn btn-secondary btn-icon" onClick={() => setDate(addDays(data.weekStart, -7))} aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></button>
          <p className="min-w-[170px] text-center text-sm font-semibold">{fmtDate(data.weekStart)} – {fmtDate(addDays(data.weekStart, 6))}</p>
          <button className="btn btn-secondary btn-icon" onClick={() => setDate(addDays(data.weekStart, 7))} aria-label="Next week"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted">{done}/{trainingDays} sessions done</span>
          <Button size="sm" variant="secondary" loading={busy} onClick={regen}><RefreshCw className="h-4 w-4" />Regenerate</Button>
        </div>
      </div>
      {data.isMinor && <Notice className="mb-4">Workouts focus on technique, controlled loads and fun. Train with a coach or supervising adult when using barbells, and never train through pain.</Notice>}
      <div className="space-y-3">
        {data.days.map((d) => {
          const isOpen = open === d.date;
          return (
            <Card key={d.date} className={cx('overflow-hidden', d.date === today && 'ring-2 ring-brand')}>
              <button className="flex w-full items-center gap-3 p-4 text-left" onClick={() => setOpen(isOpen ? null : d.date)}>
                <div className={cx('flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl text-[11px] font-semibold', d.completed ? 'bg-brand text-white' : 'bg-subtle text-muted')}>
                  {d.completed ? <Check className="h-5 w-5" /> : <><span>{DAY_NAMES[d.weekday].slice(0, 3).toUpperCase()}</span><span className="text-sm tabular text-ink">{d.date.slice(8)}</span></>}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium">{d.title}<Badge tone={KIND_TONE[d.kind]}>{d.kind === 'rest' ? 'Rest' : d.kind}</Badge></p>
                  <p className="text-xs text-muted">{relativeDay(d.date, today)} · {d.kind === 'rest' ? 'Recovery' : `${d.duration} min · ${d.difficulty}`}{d.time ? ` · ${fmtTime(d.time)}` : ''}</p>
                </div>
                <ChevronDown className={cx('h-4 w-4 shrink-0 text-muted transition', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="border-t border-line p-4">
                  {d.focus.length > 0 && <p className="mb-3 text-sm text-muted"><span className="font-medium text-ink">Focus:</span> {d.focus.join(', ')} · <span className="font-medium text-ink">Equipment:</span> {d.equipment.join(', ')}</p>}
                  <div className="space-y-2">
                    {d.exercises.map((e, i) => (
                      <div key={i} className="rounded-xl bg-subtle/60 p-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-medium">{e.name}</p>
                          <p className="text-sm tabular text-muted">{e.sets ? `${e.sets} × ${e.reps}` : e.reps}{e.rest ? ` · rest ${e.rest}` : ''}</p>
                        </div>
                        <p className="mt-1 text-sm text-muted">{e.how}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1">{e.muscles.map((m) => <Badge key={m}>{m}</Badge>)}<Badge tone="water">{e.equipment}</Badge></div>
                        {e.safety && <p className="mt-1.5 flex gap-1.5 text-xs text-warn"><ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />{e.safety}</p>}
                      </div>
                    ))}
                  </div>
                  {d.notes.length > 0 && <ul className="mt-3 space-y-1 text-sm text-muted">{d.notes.map((n) => <li key={n} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-faint" />{n}</li>)}</ul>}
                  {d.kind !== 'rest' && d.date <= today && !d.completed && <Button className="mt-4" variant="primary" size="sm" onClick={() => setComplete(d)}><Check className="h-4 w-4" />Mark complete</Button>}
                  {d.completed && <p className="mt-4 flex items-center gap-1.5 text-sm text-brand"><Check className="h-4 w-4" />Completed{d.logs[0] ? ` · ${d.logs[0].durationMin} min logged` : ''}</p>}
                </div>
              )}
            </Card>
          );
        })}
      </div>
      <CompleteModal day={complete} onClose={() => setComplete(null)} onDone={() => { setComplete(null); reload(true); }} />
    </div>
  );
}

function CompleteModal({ day, onClose, onDone }: { day: Day | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [dur, setDur] = useState<number | null>(null);
  const [effort, setEffort] = useState(6);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (day) { setDur(day.duration); setEffort(6); setNotes(''); } }, [day]);
  if (!day) return null;
  async function save() {
    setBusy(true);
    try { await api('/api/workouts/plan', { body: { date: day!.date, complete: true, durationMin: dur ?? day!.duration, effort, notes: notes || undefined } }); toast.success('Workout logged — great work!'); changed(); onDone(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={`Complete: ${day.title}`} size="sm" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save</Button></>}>
      <div className="space-y-4">
        <Field label="Duration (minutes)"><NumberInput value={dur} onChange={setDur} /></Field>
        <Field label={`Perceived effort: ${effort}/10`} hint="1 = very easy, 10 = maximal"><input type="range" min={1} max={10} value={effort} onChange={(e) => setEffort(Number(e.target.value))} className="w-full accent-[rgb(var(--brand))]" /></Field>
        <Field label="Notes" optional><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

type ExRow = { name: string; sets: number | null; reps: string; weight: string };
function LogForm({ today, system, onSaved, initial, onClose }: { today: string; system: 'metric' | 'imperial'; onSaved: () => void; initial?: Log; onClose?: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ date: initial?.date ?? today, type: initial?.type ?? 'Strength training', title: initial?.title ?? '', durationMin: initial?.durationMin ?? 45 as number | null, distance: initial?.distanceKm != null ? (system === 'imperial' ? Math.round(kmToMi(initial.distanceKm) * 100) / 100 : initial.distanceKm) : null as number | null, notes: initial?.notes ?? '', effort: initial?.effort ?? 6 });
  const [ex, setEx] = useState<ExRow[]>(initial?.exercises.map((e) => ({ name: e.name, sets: e.sets ?? null, reps: e.reps ?? '', weight: e.weight ?? '' })) ?? []);
  const [busy, setBusy] = useState(false);
  const distanceTypes = ['Running', 'Walking', 'Cycling', 'Swimming', 'Hiking'];
  async function save() {
    if (!f.durationMin) return toast.error('Enter a duration.');
    setBusy(true);
    try {
      const body = { date: f.date, type: f.type, title: f.title || null, durationMin: Math.round(f.durationMin), distanceKm: f.distance != null ? (system === 'imperial' ? miToKm(f.distance) : f.distance) : null, notes: f.notes || null, effort: f.effort, exercises: ex.filter((e) => e.name.trim()).map((e) => ({ name: e.name, sets: e.sets, reps: e.reps || null, weight: e.weight || null })) };
      const r = initial ? await api<{ notice?: string }>(`/api/workouts/${initial.id}`, { method: 'PUT', body }) : await api<{ notice?: string }>('/api/workouts', { body });
      toast.success(initial ? 'Workout updated' : 'Workout logged');
      if (r.notice) toast.info(r.notice);
      changed();
      onSaved();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Card className={cx('card-pad', initial && 'border-0 p-0 shadow-none')}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Workout type"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} options={WORKOUT_TYPES.map((t) => ({ value: t, label: t }))} /></Field>
        <Field label="Date"><Input type="date" value={f.date} max={today} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Title" optional><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Leg day" /></Field>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Field label="Duration (min)"><NumberInput value={f.durationMin} onChange={(n) => setF({ ...f, durationMin: n })} /></Field>
        {distanceTypes.includes(f.type) && <Field label={`Distance (${system === 'imperial' ? 'mi' : 'km'})`} optional><NumberInput value={f.distance} onChange={(n) => setF({ ...f, distance: n })} /></Field>}
        <Field label={`Perceived effort: ${f.effort}/10`}><input type="range" min={1} max={10} value={f.effort} onChange={(e) => setF({ ...f, effort: Number(e.target.value) })} className="mt-3 w-full accent-[rgb(var(--brand))]" /></Field>
      </div>
      <div className="mt-4">
        <p className="label">Exercises <span className="font-normal text-faint">(optional)</span></p>
        <div className="space-y-2">
          {ex.map((e, i) => (
            <div key={i} className="grid grid-cols-[1fr_64px_80px_80px_auto] gap-2">
              <Input placeholder="Exercise" value={e.name} onChange={(x) => setEx(ex.map((y, j) => (j === i ? { ...y, name: x.target.value } : y)))} />
              <NumberInput placeholder="Sets" value={e.sets} onChange={(n) => setEx(ex.map((y, j) => (j === i ? { ...y, sets: n } : y)))} />
              <Input placeholder="Reps" value={e.reps} onChange={(x) => setEx(ex.map((y, j) => (j === i ? { ...y, reps: x.target.value } : y)))} />
              <Input placeholder="Weight" value={e.weight} onChange={(x) => setEx(ex.map((y, j) => (j === i ? { ...y, weight: x.target.value } : y)))} />
              <button className="btn btn-ghost btn-icon" aria-label="Remove exercise" onClick={() => setEx(ex.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <button className="btn btn-ghost btn-sm mt-2" onClick={() => setEx([...ex, { name: '', sets: 3, reps: '10', weight: '' }])}><Plus className="h-4 w-4" />Add exercise</button>
      </div>
      <Field label="Notes" optional className="mt-3"><Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="How did it feel?" /></Field>
      <div className="mt-4 flex gap-2">
        <Button variant="primary" loading={busy} onClick={save}>{initial ? 'Save changes' : 'Log workout'}</Button>
        {onClose && <Button onClick={onClose}>Cancel</Button>}
      </div>
    </Card>
  );
}

function HistoryTab({ today, system }: { today: string; system: 'metric' | 'imperial' }) {
  const { data, reload } = useApi<{ logs: Log[] }>(`/api/workouts?end=${today}&start=${addDays(today, -180)}`);
  const toast = useToast();
  const [edit, setEdit] = useState<Log | null>(null);
  const [del, setDel] = useState<Log | null>(null);
  if (!data) return <Loading />;
  if (!data.logs.length) return <Card><Empty icon={<Dumbbell className="h-5 w-5" />} title="No workouts logged yet" text="Complete a planned workout or log one manually." /></Card>;
  const last30 = data.logs.filter((l) => l.date > addDays(today, -30));
  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Workouts (30 days)" value={last30.length} tone="move" />
        <Stat label="Minutes (30 days)" value={last30.reduce((s, l) => s + l.durationMin, 0).toLocaleString()} />
        <Stat label="Avg effort" value={last30.filter((l) => l.effort).length ? (last30.reduce((s, l) => s + (l.effort ?? 0), 0) / last30.filter((l) => l.effort).length).toFixed(1) : '—'} />
        <Stat label="All-time logged" value={data.logs.length} />
      </div>
      <PersonalRecords logs={data.logs} system={system} today={today} />
      <div className="space-y-2">
        {data.logs.map((l) => (
          <Card key={l.id} className="card-pad flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-move-soft text-move"><Dumbbell className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{l.title || l.type} {l.source !== 'manual' && <Badge tone={l.source === 'fitbit' ? 'water' : 'brand'}>{l.source === 'fitbit' ? 'Fitbit' : 'Planned'}</Badge>}</p>
              <p className="text-xs text-muted">{relativeDay(l.date, today)} · {l.type} · <Clock className="inline h-3 w-3" /> {l.durationMin} min{l.distanceKm ? ` · ${fmtDistance(l.distanceKm, system)}` : ''}{l.effort ? ` · effort ${l.effort}/10` : ''}</p>
              {l.exercises.length > 0 && <p className="mt-1 text-sm text-muted">{l.exercises.map((e) => `${e.name}${e.sets ? ` ${e.sets}×${e.reps ?? ''}` : ''}${e.weight ? ` @ ${e.weight}` : ''}`).join(' · ')}</p>}
              {l.notes && <p className="mt-1 text-sm text-muted">“{l.notes}”</p>}
            </div>
            <button className="btn btn-ghost btn-icon" aria-label="Edit" onClick={() => setEdit(l)}><Pencil className="h-4 w-4" /></button>
            <button className="btn btn-ghost btn-icon" aria-label="Delete" onClick={() => setDel(l)}><Trash2 className="h-4 w-4" /></button>
          </Card>
        ))}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Edit workout" size="lg">{edit && <LogForm today={today} system={system} initial={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(true); }} />}</Modal>
      <Confirm open={!!del} onClose={() => setDel(null)} danger confirmLabel="Delete" title="Delete this workout?" text="Your statistics will update." onConfirm={async () => { try { await api(`/api/workouts/${del!.id}`, { method: 'DELETE' }); setDel(null); reload(true); changed(); } catch (e) { toast.error((e as Error).message); } }} />
    </div>
  );
}

/** Best lifts, reps, longest sessions and distances from the logged workouts (no guessing). */
function PersonalRecords({ logs, system, today }: { logs: Log[]; system: 'metric' | 'imperial'; today: string }) {
  const unit = system === 'imperial' ? 'lb' : 'kg';
  const toUnit = (v: number, u: string | undefined) => {
    const from = u ? (/^k/i.test(u) ? 'kg' : 'lb') : unit;
    return from === unit ? v : from === 'kg' ? v * 2.20462 : v / 2.20462;
  };
  type Rec = { label: string; value: string; date: string; detail?: string; n: number };
  const lifts = new Map<string, Rec>();
  const reps = new Map<string, Rec>();
  for (const l of logs) {
    for (const e of l.exercises) {
      const name = e.name.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const w = e.weight?.match(/(\d+(?:\.\d+)?)\s*(kgs?|lbs?|pounds?)?/i);
      if (w && Number(w[1]) > 0) {
        const v = Math.round(toUnit(Number(w[1]), w[2]) * 10) / 10;
        const cur = lifts.get(key);
        if (!cur || v > cur.n) lifts.set(key, { label: name, value: `${v} ${unit}`, date: l.date, detail: e.sets ? `${e.sets}×${e.reps ?? ''}` : e.reps ?? undefined, n: v });
      } else if (e.reps && !/\d\s*(s|secs?|seconds?|mins?|minutes?)\b/i.test(e.reps)) {
        const r = Math.max(...(e.reps.match(/\d+/g) ?? ['0']).map(Number));
        const cur = reps.get(key);
        if (r > 0 && (!cur || r > cur.n)) reps.set(key, { label: name, value: `${r} reps`, date: l.date, detail: e.sets ? `${e.sets} sets` : undefined, n: r });
      }
    }
  }
  const longest = new Map<string, Rec>();
  const farthest = new Map<string, Rec>();
  for (const l of logs) {
    const cur = longest.get(l.type);
    if (!cur || l.durationMin > cur.n) longest.set(l.type, { label: l.type, value: `${l.durationMin} min`, date: l.date, n: l.durationMin });
    if (l.distanceKm) {
      const f = farthest.get(l.type);
      if (!f || l.distanceKm > f.n) farthest.set(l.type, { label: l.type, value: fmtDistance(l.distanceKm, system), date: l.date, n: l.distanceKm });
    }
  }
  const groups: { title: string; recs: Rec[] }[] = [
    { title: 'Heaviest lifts', recs: [...lifts.values()].sort((a, b) => b.n - a.n) },
    { title: 'Most reps', recs: [...reps.values()].sort((a, b) => b.n - a.n) },
    { title: 'Longest distance', recs: [...farthest.values()] },
    { title: 'Longest session', recs: [...longest.values()].sort((a, b) => b.n - a.n) },
  ].filter((g) => g.recs.length);
  return (
    <Card className="card-pad mb-4">
      <h3 className="flex items-center gap-2 text-[17px] font-semibold"><Trophy className="h-5 w-5 text-gold" />Personal records</h3>
      <p className="text-[13px] text-muted">From your workouts in the last 6 months. Add sets, reps and weight when you log to track lifts.</p>
      <div className="mt-3 space-y-4">
        {groups.map((g) => (
          <div key={g.title}>
            <p className="text-[13px] font-semibold uppercase tracking-wide text-muted">{g.title}</p>
            <ul className="mt-1 divide-y divide-line">
              {g.recs.slice(0, 6).map((r) => (
                <li key={r.label} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{r.label}</span><span className="text-[12px] text-muted">{relativeDay(r.date, today)}{r.detail ? ` · ${r.detail}` : ''}</span></span>
                  <span className="text-[15px] font-bold tabular-nums">{r.value}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Card>
  );
}

function DailyTab({ today }: { today: string }) {
  const { data, reload } = useApi<{ days: { id: string; date: string; source: string; steps: number | null; activeMinutes: number | null; sleepMinutes: number | null; restingHr: number | null }[] }>('/api/activity');
  const toast = useToast();
  const [f, setF] = useState<{ date: string; steps: number | null; activeMinutes: number | null; sleepHours: number | null; restingHr: number | null }>({ date: today, steps: null, activeMinutes: null, sleepHours: null, restingHr: null });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      await api('/api/activity', { body: { date: f.date, steps: f.steps, activeMinutes: f.activeMinutes, sleepMinutes: f.sleepHours != null ? Math.round(f.sleepHours * 60) : null, restingHr: f.restingHr } });
      toast.success('Saved');
      changed();
      reload(true);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
      <Card className="card-pad">
        <h3 className="h-section">Log daily activity</h3>
        <p className="mt-1 text-sm text-muted">Enter numbers from your phone or watch. (Fitbit can sync automatically — see Connected Apps.)</p>
        <div className="mt-4 space-y-3">
          <Field label="Date"><Input type="date" value={f.date} max={today} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Steps"><NumberInput value={f.steps} onChange={(n) => setF({ ...f, steps: n })} /></Field>
            <Field label="Active minutes"><NumberInput value={f.activeMinutes} onChange={(n) => setF({ ...f, activeMinutes: n })} /></Field>
            <Field label="Sleep (hours)" hint="Night before this date"><NumberInput value={f.sleepHours} onChange={(n) => setF({ ...f, sleepHours: n })} /></Field>
            <Field label="Resting heart rate" optional><NumberInput value={f.restingHr} onChange={(n) => setF({ ...f, restingHr: n })} /></Field>
          </div>
          <Button variant="primary" loading={busy} onClick={save}>Save</Button>
        </div>
      </Card>
      <Card className="card-pad">
        <h3 className="h-section mb-3">Recent days</h3>
        {!data ? <Loading /> : !data.days.length ? <Empty title="No activity logged yet" /> : (
          <div className="divide-y divide-line">
            {data.days.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2.5 text-sm">
                <span className="w-28 font-medium">{relativeDay(d.date, today)}</span>
                {d.steps != null && <span className="flex items-center gap-1 text-muted"><Footprints className="h-3.5 w-3.5" />{d.steps.toLocaleString()}</span>}
                {d.activeMinutes != null && <span className="flex items-center gap-1 text-muted"><ActivityIcon className="h-3.5 w-3.5" />{d.activeMinutes} min</span>}
                {d.sleepMinutes != null && <span className="flex items-center gap-1 text-muted"><Moon className="h-3.5 w-3.5" />{Math.floor(d.sleepMinutes / 60)}h {d.sleepMinutes % 60}m</span>}
                {d.restingHr != null && <span className="flex items-center gap-1 text-muted"><HeartPulse className="h-3.5 w-3.5" />{d.restingHr} bpm</span>}
                <Badge tone={d.source === 'fitbit' ? 'water' : 'neutral'}>{d.source === 'fitbit' ? 'Fitbit' : 'Manual'}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
