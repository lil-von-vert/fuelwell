'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Bell, Briefcase, ChevronLeft, ChevronRight, Droplet, Dumbbell, EyeOff, Moon, PartyPopper, Pencil, Plus, RotateCcw, Sun, Trash2, UtensilsCrossed, Clock } from 'lucide-react';
import { api, useApi } from '@/lib/client';
import { Button, Card, Chips, ErrorBox, Field, Input, Loading, Modal, PageHeader, cx } from '@/components/ui';
import { addDays, fmtDate, fmtTime, hmToMin, relativeDay, DAY_SHORT } from '@/lib/shared/dates';
import { useToast } from '@/components/toast';

type Item = { id: string; time: string; label: string; kind: string; detail?: string; link?: string; editable: boolean; custom?: boolean; edited?: boolean };
const ICON: Record<string, typeof Sun> = { sleep: Moon, meal: UtensilsCrossed, water: Droplet, workout: Dumbbell, commitment: Briefcase, event: PartyPopper, custom: Clock };
const TINT: Record<string, string> = { sleep: 'bg-score-soft text-score', meal: 'bg-brand-soft text-brand', water: 'bg-water-soft text-water', workout: 'bg-move-soft text-move', commitment: 'bg-subtle text-muted', event: 'bg-score-soft text-score', custom: 'bg-warn-soft text-warn' };

export default function RoutinePage() {
  const me = useApi<{ today: string }>('/api/me');
  const [date, setDate] = useState<string | null>(null);
  const d = date ?? me.data?.today ?? null;
  const { data, error, reload } = useApi<{ date: string; today: string; nowHM: string; items: Item[]; hidden: string[]; dayType: string }>(d ? `/api/routine?date=${d}` : null);
  const toast = useToast();
  const [edit, setEdit] = useState<Item | null>(null);
  const [add, setAdd] = useState(false);
  if (error) return <ErrorBox message={error} />;
  if (!data || !d) return <Loading />;
  const now = hmToMin(data.nowHM) ?? 0;
  const nextIdx = data.date === data.today ? data.items.findIndex((i) => (hmToMin(i.time) ?? 0) >= now) : -1;

  async function put(body: Record<string, unknown>, ok?: string) {
    try { await api('/api/routine', { method: 'PUT', body }); if (ok) toast.success(ok); reload(true); } catch (e) { toast.error((e as Error).message); }
  }
  return (
    <div>
      <PageHeader title="My Daily Routine" subtitle="Your meals, hydration, training and commitments in one timeline — built from your schedule." actions={<>
        <Button size="sm" variant="secondary" onClick={() => setAdd(true)}><Plus className="h-4 w-4" />Add item</Button>
        <Link href="/notifications?tab=reminders" className="btn btn-secondary btn-sm"><Bell className="h-4 w-4" />Reminders</Link>
      </>} />
      <div className="mb-4 flex items-center gap-1">
        <button className="btn btn-secondary btn-icon" onClick={() => setDate(addDays(d, -1))} aria-label="Previous day"><ChevronLeft className="h-4 w-4" /></button>
        <div className="min-w-[150px] text-center"><p className="text-sm font-semibold">{relativeDay(d, data.today)}</p><p className="text-xs text-muted">{fmtDate(d, 'long')}</p></div>
        <button className="btn btn-secondary btn-icon" onClick={() => setDate(addDays(d, 1))} aria-label="Next day"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <Card className="card-pad">
          <ol className="relative">
            {data.items.map((it, i) => {
              const I = ICON[it.kind] ?? Clock;
              const past = data.date < data.today || (data.date === data.today && (hmToMin(it.time) ?? 0) < now);
              return (
                <li key={it.id} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < data.items.length - 1 && <span className="absolute left-[19px] top-10 h-[calc(100%-32px)] w-px bg-line" />}
                  <div className={cx('relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', TINT[it.kind] ?? TINT.custom, past && 'opacity-50', i === nextIdx && 'ring-2 ring-brand ring-offset-2 ring-offset-surface')}><I className="h-[18px] w-[18px]" /></div>
                  <div className={cx('min-w-0 flex-1 pt-0.5', past && 'opacity-60')}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold tabular text-muted">{fmtTime(it.time)}{i === nextIdx && <span className="ml-2 text-brand">Up next</span>}</p>
                        {it.link ? <Link href={it.link} className="font-medium hover:underline">{it.label}</Link> : <p className="font-medium">{it.label}</p>}
                        {it.detail && <p className="text-sm text-muted">{it.detail}</p>}
                      </div>
                      {it.editable && (
                        <div className="flex shrink-0">
                          <button className="btn btn-ghost btn-icon h-8 w-8" aria-label="Edit" onClick={() => setEdit(it)}><Pencil className="h-3.5 w-3.5" /></button>
                          {it.custom ? <button className="btn btn-ghost btn-icon h-8 w-8" aria-label="Remove" onClick={() => put({ remove: it.id }, 'Removed')}><Trash2 className="h-3.5 w-3.5" /></button>
                            : <button className="btn btn-ghost btn-icon h-8 w-8" aria-label="Hide" title="Hide from routine" onClick={() => put({ id: it.id, hidden: true })}><EyeOff className="h-3.5 w-3.5" /></button>}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
        <div className="space-y-4">
          <Card className="card-pad text-sm">
            <p className="font-medium">How this works</p>
            <p className="mt-1 text-muted">Times come from your schedule in Settings (wake, school/work, meals, training, sleep). Edit any item here for a personal tweak, or update your schedule to change every day.</p>
            <Link href="/settings?section=schedule" className="btn btn-soft btn-sm mt-3">Edit my schedule</Link>
          </Card>
          {(data.hidden.length > 0 || data.items.some((i) => i.edited || i.custom)) && (
            <Card className="card-pad text-sm">
              <p className="text-muted">{data.hidden.length} hidden item(s). Your edits apply to every day.</p>
              <Button size="sm" variant="ghost" className="mt-2" onClick={() => put({ reset: true }, 'Routine reset to your schedule')}><RotateCcw className="h-4 w-4" />Reset all edits</Button>
            </Card>
          )}
        </div>
      </div>
      <EditModal item={edit} onClose={() => setEdit(null)} onSave={(time, label) => { put({ id: edit!.id, time, label }, 'Routine updated'); setEdit(null); }} />
      <AddModal open={add} onClose={() => setAdd(false)} onSave={(c) => { put({ custom: c }, 'Added to your routine'); setAdd(false); }} />
    </div>
  );
}

function EditModal({ item, onClose, onSave }: { item: Item | null; onClose: () => void; onSave: (time: string, label: string) => void }) {
  const [time, setTime] = useState('');
  const [label, setLabel] = useState('');
  if (!item) return null;
  return (
    <Modal open onClose={onClose} title="Edit routine item" size="sm" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => onSave(time || item.time, label || item.label)}>Save</Button></>}>
      <div className="space-y-3">
        <Field label="Label"><Input defaultValue={item.label} onChange={(e) => setLabel(e.target.value)} /></Field>
        <Field label="Time"><Input type="time" defaultValue={item.time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

function AddModal({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (c: { label: string; time: string; days?: number[] }) => void }) {
  const [label, setLabel] = useState('');
  const [time, setTime] = useState('15:30');
  const [days, setDays] = useState<string[]>(['0', '1', '2', '3', '4', '5', '6']);
  return (
    <Modal open={open} onClose={onClose} title="Add to your routine" size="sm" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!label.trim()} onClick={() => onSave({ label, time, days: days.map(Number) })}>Add</Button></>}>
      <div className="space-y-3">
        <Field label="What"><Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Stretch break, homework, meditation" /></Field>
        <Field label="Time"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        <Field label="Days"><Chips options={[1, 2, 3, 4, 5, 6, 0].map((x) => ({ value: String(x), label: DAY_SHORT[x] }))} value={days} onChange={setDays} /></Field>
      </div>
    </Modal>
  );
}
