'use client';
import { useEffect, useState } from 'react';
import { CalendarDays, Check, MapPin, Pencil, PartyPopper, Plus, Sparkles, Trash2, Utensils, ShieldAlert } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Badge, Button, Card, Confirm, Empty, ErrorBox, Field, Input, Loading, Modal, Notice, PageHeader, Select, Switch, Textarea } from '@/components/ui';
import { EVENT_TYPES, labelOf } from '@/lib/shared/options';
import { relativeDay, fmtDate } from '@/lib/shared/dates';
import { useToast } from '@/components/toast';
import { ReportButton } from '@/components/report-button';

type Guidance = { tips: string[]; plate: string[]; restrictionNotes: string[]; source: 'ai' | 'rules' };
type Ev = { id: string; name: string; date: string; type: string; location: string | null; mealSlot: string; expectedFoods: string | null; atRestaurant: boolean; restrictions: string | null; guidance: Guidance | null };
const SLOTS = [{ value: 'breakfast', label: 'Breakfast' }, { value: 'lunch', label: 'Lunch' }, { value: 'dinner', label: 'Dinner' }, { value: 'snack', label: 'Snack time' }, { value: 'all_day', label: 'All day' }];

export default function EventsPage() {
  const { data, error, reload } = useApi<{ today: string; events: Ev[] }>('/api/events');
  const me = useApi<{ aiConfigured: boolean }>('/api/me');
  const toast = useToast();
  const [edit, setEdit] = useState<Ev | null | undefined>(undefined);
  const [del, setDel] = useState<Ev | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  const upcoming = data.events.filter((e) => e.date >= data.today);
  const past = data.events.filter((e) => e.date < data.today).reverse();
  async function ai(id: string) {
    setBusy(id);
    try { await api(`/api/events/${id}`, { method: 'POST' }); toast.success('Personalised tips ready'); reload(true); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  const EventCard = ({ e }: { e: Ev }) => (
    <Card className="card-pad">
      <div className="flex items-start gap-3">
        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-score-soft text-score"><span className="text-[10px] font-semibold uppercase">{fmtDate(e.date).split(' ')[0]}</span><span className="text-lg font-semibold leading-none tabular">{e.date.slice(8)}</span></div>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{e.name}</p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span>{relativeDay(e.date, data!.today)}</span><span>{labelOf(EVENT_TYPES, e.type)}</span><span>{labelOf(SLOTS, e.mealSlot)}</span>
            {e.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{e.location}</span>}
            {e.atRestaurant && <span className="inline-flex items-center gap-1"><Utensils className="h-3 w-3" />Restaurant</span>}
          </p>
        </div>
        <button className="btn btn-ghost btn-icon" aria-label="Edit" onClick={() => setEdit(e)}><Pencil className="h-4 w-4" /></button>
        <button className="btn btn-ghost btn-icon" aria-label="Delete" onClick={() => setDel(e)}><Trash2 className="h-4 w-4" /></button>
      </div>
      {e.guidance && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-faint">Tips {e.guidance.source === 'ai' && <><Badge tone="score"><Sparkles className="h-3 w-3" />AI</Badge><ReportButton kind="event_tips" refId={e.id} excerpt={[...e.guidance.tips, ...e.guidance.plate, ...e.guidance.restrictionNotes].join('\n').slice(0, 2000)} className="normal-case tracking-normal" /></>}</p>
            <ul className="space-y-1.5 text-sm">{e.guidance.tips.map((t) => <li key={t} className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />{t}</li>)}</ul>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-faint">A balanced plate</p>
            <ul className="space-y-1.5 text-sm text-muted">{e.guidance.plate.map((t) => <li key={t}>• {t}</li>)}</ul>
            {e.guidance.restrictionNotes.length > 0 && <div className="mt-3 rounded-xl bg-warn-soft p-3 text-sm"><p className="mb-1 flex items-center gap-1.5 font-medium"><ShieldAlert className="h-4 w-4 text-warn" />Your restrictions</p><ul className="space-y-1 text-muted">{e.guidance.restrictionNotes.map((t) => <li key={t}>{t}</li>)}</ul></div>}
          </div>
        </div>
      )}
      {e.date >= data!.today && <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" variant="soft" loading={busy === e.id} disabled={!me.data?.aiConfigured} title={me.data?.aiConfigured ? '' : 'AI tips aren’t available right now'} onClick={() => ai(e.id)}><Sparkles className="h-3.5 w-3.5" />{me.data?.aiConfigured ? 'Get AI tips for this event' : 'AI tips unavailable'}</Button></div>}
    </Card>
  );
  return (
    <div>
      <PageHeader title="Special Events" subtitle="Parties, holidays, restaurants and trips are part of real life. Plan for them — then enjoy them." actions={<Button variant="primary" size="sm" onClick={() => setEdit(null)}><Plus className="h-4 w-4" />Add event</Button>} />
      <Notice tone="brand" icon={<PartyPopper className="h-4 w-4 text-brand" />} className="mb-5">Events appear in your meal planner on the day. Your other meals stay normal — FuelWell never suggests skipping meals, fasting or “making up for it” with exercise.</Notice>
      {!data.events.length ? <Card><Empty icon={<CalendarDays className="h-5 w-5" />} title="No events yet" text="Add a birthday, holiday dinner, wedding or trip to get practical, non-restrictive tips." action={<Button variant="primary" size="sm" onClick={() => setEdit(null)}><Plus className="h-4 w-4" />Add event</Button>} /></Card> : (
        <div className="space-y-6">
          {upcoming.length > 0 && <section className="space-y-3"><h2 className="h-section">Upcoming</h2>{upcoming.map((e) => <EventCard key={e.id} e={e} />)}</section>}
          {past.length > 0 && <section className="space-y-3"><h2 className="h-section text-muted">Past</h2>{past.map((e) => <EventCard key={e.id} e={e} />)}</section>}
        </div>
      )}
      <EventModal ev={edit} today={data.today} onClose={() => setEdit(undefined)} onSaved={() => { setEdit(undefined); reload(true); changed(); }} />
      <Confirm open={!!del} onClose={() => setDel(null)} danger confirmLabel="Delete" title="Delete this event?" text={`“${del?.name}” will be removed and that day’s meal plan will go back to normal.`}
        onConfirm={async () => { try { await api(`/api/events/${del!.id}`, { method: 'DELETE' }); setDel(null); reload(true); changed(); } catch (e) { toast.error((e as Error).message); } }} />
    </div>
  );
}

function EventModal({ ev, today, onClose, onSaved }: { ev: Ev | null | undefined; today: string; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const blank = { name: '', date: today, type: 'birthday', location: '', mealSlot: 'dinner', expectedFoods: '', atRestaurant: false, restrictions: '' };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (ev !== undefined) setF(ev ? { name: ev.name, date: ev.date, type: ev.type, location: ev.location ?? '', mealSlot: ev.mealSlot, expectedFoods: ev.expectedFoods ?? '', atRestaurant: ev.atRestaurant, restrictions: ev.restrictions ?? '' } : blank); }, [ev]); // eslint-disable-line react-hooks/exhaustive-deps
  if (ev === undefined) return null;
  async function save() {
    if (!f.name.trim()) return toast.error('Give the event a name.');
    setBusy(true);
    try {
      const body = { ...f, location: f.location || null, expectedFoods: f.expectedFoods || null, restrictions: f.restrictions || null };
      if (ev) await api(`/api/events/${ev.id}`, { method: 'PUT', body });
      else await api('/api/events', { body });
      toast.success(ev ? 'Event updated' : 'Event added to your plan');
      onSaved();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={ev ? 'Edit event' : 'Add a special event'} size="lg" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save event</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Event name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Maya’s birthday" /></Field>
          <Field label="Type"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} options={EVENT_TYPES} /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Date"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Which meal?"><Select value={f.mealSlot} onChange={(e) => setF({ ...f, mealSlot: e.target.value })} options={SLOTS} /></Field>
          <Field label="Location" optional><Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></Field>
        </div>
        <Field label="Expected food options" optional><Textarea rows={2} value={f.expectedFoods} onChange={(e) => setF({ ...f, expectedFoods: e.target.value })} placeholder="e.g. pizza, salad, birthday cake" /></Field>
        <Switch label="Eating at a restaurant" checked={f.atRestaurant} onChange={(b) => setF({ ...f, atRestaurant: b })} />
        <Field label="Dietary notes for this event" optional><Input value={f.restrictions} onChange={(e) => setF({ ...f, restrictions: e.target.value })} placeholder="e.g. host is making a peanut sauce" /></Field>
      </div>
    </Modal>
  );
}
