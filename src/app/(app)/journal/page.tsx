'use client';
import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Sparkles, Trash2, Zap, Home, Star, BookOpen } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Badge, Button, Card, Confirm, Empty, ErrorBox, EstimateTag, Loading, PageHeader, SectionTitle, Tabs, cx } from '@/components/ui';
import { LogMealModal, type Entry } from '@/components/log-meal-modal';
import { MyFoods } from '@/components/food-db';
import { ScoreRing, SLOT_LABEL, scoreColor } from '@/components/widgets';
import { addDays, fmtDate, fmtTime, relativeDay, DAY_SHORT } from '@/lib/shared/dates';
import { useToast } from '@/components/toast';

type JEntry = Omit<Entry, 'items'> & { id: string; hasAI: boolean; source: string; items: (Entry['items'][number] & { id: string })[] };
type JournalResp = { entries: JEntry[]; today: string; isMinor: boolean; score: { score: number; explanation: string; breakdown: { key: string; label: string; points: number; max: number; detail: string }[] } | null };
type QuickMeal = { id: string; name: string; category: string; timesLogged: number; isFavorite?: boolean; itemCount?: number };
type Quick = { recent: QuickMeal[]; favorites: QuickMeal[]; recipes: QuickMeal[]; breakfasts: QuickMeal[]; lunches: QuickMeal[]; dinners: QuickMeal[]; snacks: QuickMeal[]; beverages: QuickMeal[]; frequentFoods: { id: string; name: string; timesLogged: number }[]; customFoods: { id: string; name: string }[] };

function JournalInner() {
  const sp = useSearchParams();
  const me = useApi<{ today: string; isMinor: boolean }>('/api/me');
  const [date, setDate] = useState<string | null>(sp.get('date'));
  const [tab, setTab] = useState<'day' | 'calendar' | 'foods'>('day');
  const router = useRouter();
  const [logOpen, setLogOpen] = useState(false);
  // Adding food happens on the simple Log food screen; the journal keeps the full editor for changes.
  useEffect(() => { if (sp.get('add') === '1') router.replace('/log'); }, [sp, router]);
  const [editing, setEditing] = useState<Entry | null>(null);
  const toast = useToast();
  useEffect(() => { if (!date && me.data) setDate(me.data.today); }, [date, me.data]);
  // /journal?edit=<id> (from the Home food diary) opens that meal straight in the editor.
  const editId = sp.get('edit');
  useEffect(() => {
    if (!editId) return;
    api<{ entry: Entry & { aiAnalysis?: unknown } }>(`/api/journal/${editId}`)
      .then(({ entry }) => { const { aiAnalysis: _ai, ...rest } = entry; void _ai; setDate(entry.date); setTab('day'); setEditing(rest); setLogOpen(true); })
      .catch((e) => toast.error((e as Error).message));
    router.replace(`/journal${sp.get('date') ? `?date=${sp.get('date')}` : ''}`);
  }, [editId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!me.data || !date) return <Loading />;
  return (
    <div>
      <PageHeader title="Food Journal" subtitle="Everything you’ve eaten, by day. Edit anything, anytime." actions={<Link href="/log" className="btn btn-primary btn-sm"><Plus className="h-4 w-4" />Log food</Link>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'day', label: 'Day' }, { value: 'calendar', label: 'Calendar' }, { value: 'foods', label: 'My foods' }]} />
      {tab === 'day' && <DayJournal date={date} setDate={setDate} today={me.data.today} isMinor={me.data.isMinor} onEdit={(e) => { setEditing(e); setLogOpen(true); }} onAdd={() => router.push('/log')} />}
      {tab === 'calendar' && <CalendarView today={me.data.today} onPick={(d) => { setDate(d); setTab('day'); }} />}
      {tab === 'foods' && <MyFoods isMinor={me.data.isMinor} />}
      <LogMealModal open={logOpen} initial={editing} defaultDate={date} isMinor={me.data.isMinor} onClose={() => setLogOpen(false)} />
    </div>
  );
}

export default function JournalPage() {
  return <Suspense fallback={<Loading />}><JournalInner /></Suspense>;
}

function DayJournal({ date, setDate, today, isMinor, onEdit, onAdd }: { date: string; setDate: (d: string) => void; today: string; isMinor: boolean; onEdit: (e: Entry) => void; onAdd: () => void }) {
  const { data, error, reload } = useApi<JournalResp>(`/api/journal?date=${date}`);
  const quick = useApi<Quick>('/api/foods/quick');
  const toast = useToast();
  const [del, setDel] = useState<JEntry | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function quickLog(id: string, category?: string) {
    setBusy(id);
    try {
      await api(`/api/saved-meals/${id}`, { body: { date, ...(date !== today ? { time: '12:00' } : {}), ...(category ? { category } : {}) } });
      toast.success('Logged');
      changed();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }

  const totals = useMemo(() => {
    if (!data) return null;
    const items = data.entries.flatMap((e) => e.items).filter((i) => i.calories != null);
    if (!items.length) return null;
    const s = (k: 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber') => Math.round(items.reduce((a, i) => a + (i[k] ?? 0), 0));
    return { kcal: s('calories'), protein: s('protein'), carbs: s('carbs'), fat: s('fat'), fiber: s('fiber'), partial: items.length < data.entries.flatMap((e) => e.items).length };
  }, [data]);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <div>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button className="btn btn-secondary btn-icon" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day"><ChevronLeft className="h-4 w-4" /></button>
          <div className="min-w-[150px] text-center"><p className="text-sm font-semibold">{relativeDay(date, today)}</p><p className="text-xs text-muted">{fmtDate(date, 'long')}</p></div>
          <button className="btn btn-secondary btn-icon" disabled={date >= today} onClick={() => setDate(addDays(date, 1))} aria-label="Next day"><ChevronRight className="h-4 w-4" /></button>
          <div className="ml-auto flex gap-1">
            <Button size="sm" variant={date === today ? 'soft' : 'ghost'} onClick={() => setDate(today)}>Today</Button>
            <Button size="sm" variant={date === addDays(today, -1) ? 'soft' : 'ghost'} onClick={() => setDate(addDays(today, -1))}>Yesterday</Button>
            <Button size="sm" variant={date === addDays(today, -7) ? 'soft' : 'ghost'} onClick={() => setDate(addDays(today, -7))}>Last week</Button>
          </div>
        </div>
        {error && <ErrorBox message={error} onRetry={() => reload()} />}
        {!data ? <Loading /> : !data.entries.length ? (
          <Card><Empty icon={<BookOpen className="h-5 w-5" />} title={`Nothing logged ${date === today ? 'yet today' : 'on this day'}`} text="Log a meal, scan a photo, or tap a recent meal to add it in one step." action={<Button variant="primary" size="sm" onClick={onAdd}><Plus className="h-4 w-4" />Log food</Button>} /></Card>
        ) : (
          <div className="space-y-3">
            {data.entries.slice().sort((a, b) => a.time.localeCompare(b.time)).map((e) => (
              <Card key={e.id} className="card-pad">
                <div className="flex items-start gap-3">
                  {e.photoThumb ? <img src={e.photoThumb} alt={`Photo of ${e.name}`} className="h-14 w-14 shrink-0 rounded-xl object-cover" /> : <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-subtle text-[11px] font-semibold tabular text-muted">{fmtTime(e.time).replace(' ', '\n')}</div>}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-faint">{SLOT_LABEL[e.category]} · {fmtTime(e.time)}</span>
                      {e.source === 'scan' && <Badge tone="score"><Sparkles className="h-3 w-3" />AI scan</Badge>}
                      {e.source === 'plan' && <Badge tone="brand">From plan</Badge>}
                      {e.homeCooked && <Badge><Home className="h-3 w-3" />Home</Badge>}
                    </div>
                    <p className="mt-0.5 font-medium">{e.name}</p>
                    <ul className="mt-1.5 space-y-0.5 text-sm text-muted">
                      {e.items.map((i) => (
                        <li key={i.id} className="flex flex-wrap items-center gap-x-2">
                          <span>{i.name}{i.quantity ? ` — ${i.quantity} ${i.unit ?? ''}` : ''}{i.portion ? ` (${i.portion})` : ''}</span>
                          {i.calories != null && <span className="text-xs">{Math.round(i.calories)} kcal</span>}
                          {i.calories != null && <EstimateTag source={i.nutritionSource} />}
                        </li>
                      ))}
                    </ul>
                    {e.notes && <p className="mt-2 rounded-lg bg-subtle px-3 py-2 text-sm text-muted">{e.notes}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                    <button className="btn btn-ghost btn-icon" aria-label="Edit entry" onClick={() => onEdit(e)}><Pencil className="h-4 w-4" /></button>
                    <button className="btn btn-ghost btn-icon" aria-label="Delete entry" onClick={() => setDel(e)}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              </Card>
            ))}
            {totals && <p className="px-1 text-xs text-muted">Logged estimates: {totals.kcal.toLocaleString()} kcal · {totals.protein} g protein · {totals.carbs} g carbs · {totals.fat} g fat · {totals.fiber} g fiber{totals.partial ? ' (some foods have no nutrition data)' : ''}. These are estimates, not exact values.</p>}
          </div>
        )}
      </div>

      <div className="space-y-4">
        {data?.score && (
          <Card className="card-pad">
            <SectionTitle>Nutrition score</SectionTitle>
            <div className="flex items-center gap-4"><ScoreRing score={data.score.score} size={96} /><p className="text-sm text-muted">{data.score.explanation.replace(/^Your nutrition score today is \d+\/100\. /, '')}</p></div>
            <div className="mt-4 space-y-2">
              {data.score.breakdown.map((b) => (
                <div key={b.key}>
                  <div className="flex justify-between text-xs"><span>{b.label}</span><span className="tabular text-muted">{b.points}/{b.max}</span></div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-subtle"><div className="h-full rounded-full" style={{ width: `${(b.points / b.max) * 100}%`, background: scoreColor((b.points / b.max) * 100) }} /></div>
                  <p className="mt-0.5 text-[11px] text-faint">{b.detail}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-faint">The score rewards variety, produce, fiber, balance, protein, hydration and regular meals. It never rewards eating less, and treats don’t lower it.</p>
          </Card>
        )}
        <Card className="card-pad">
          <SectionTitle><span className="flex items-center gap-2"><Zap className="h-4 w-4 text-warn" />Quick log</span></SectionTitle>
          {!quick.data ? <Loading /> : (
            <div className="space-y-4">
              {([['Recently eaten', quick.data.recent], ['Favourites', quick.data.favorites], ['Usual breakfasts', quick.data.breakfasts], ['Usual lunches', quick.data.lunches], ['Usual dinners', quick.data.dinners], ['Usual snacks', quick.data.snacks], ['Usual drinks', quick.data.beverages]] as [string, QuickMeal[]][]).filter(([, l]) => l.length).map(([title, list]) => (
                <div key={title}>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-faint">{title}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {list.slice(0, 6).map((m) => (
                      <button key={title + m.id} disabled={busy === m.id} onClick={() => quickLog(m.id)} className={cx('chip h-auto py-1.5', busy === m.id && 'opacity-50')} title={`Log “${m.name}” again`}>
                        {m.isFavorite && <Star className="h-3 w-3 fill-warn text-warn" />}<Plus className="h-3 w-3" />{m.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {!quick.data.recent.length && !quick.data.favorites.length && <p className="text-sm text-muted">Meals you log appear here so you can re-log them with one tap.</p>}
            </div>
          )}
        </Card>
      </div>
      <Confirm open={!!del} onClose={() => setDel(null)} title="Delete this entry?" text={`“${del?.name}” will be removed from your journal. Your score and stats will update.`} danger confirmLabel="Delete"
        onConfirm={async () => { try { await api(`/api/journal/${del!.id}`, { method: 'DELETE' }); setDel(null); toast.success('Entry deleted'); changed(); } catch (e) { toast.error((e as Error).message); } }} />
    </div>
  );
}

function CalendarView({ today, onPick }: { today: string; onPick: (d: string) => void }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const { data } = useApi<{ days: Record<string, { meals: number; score: number | null; waterMl: number }> }>(`/api/journal/calendar?month=${month}`);
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  const shift = (n: number) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); setMonth(d.toISOString().slice(0, 7)); };
  return (
    <Card className="card-pad">
      <div className="mb-4 flex items-center justify-between">
        <button className="btn btn-secondary btn-icon" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button>
        <p className="flex items-center gap-2 font-semibold"><CalendarDays className="h-4 w-4 text-muted" />{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</p>
        <button className="btn btn-secondary btn-icon" onClick={() => shift(1)} disabled={month >= today.slice(0, 7)} aria-label="Next month"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-faint">{[1, 2, 3, 4, 5, 6, 0].map((d) => <div key={d}>{DAY_SHORT[d]}</div>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: offset }).map((_, i) => <div key={'x' + i} />)}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const d = `${month}-${String(i + 1).padStart(2, '0')}`;
          const info = data?.days[d];
          const future = d > today;
          return (
            <button key={d} disabled={future} onClick={() => onPick(d)} className={cx('flex aspect-square flex-col items-center justify-center rounded-xl border text-sm transition sm:aspect-[1.3]', d === today ? 'border-brand' : 'border-transparent', future ? 'opacity-30' : 'hover:bg-subtle', info?.meals ? 'bg-subtle/60' : '')}>
              <span className="tabular">{i + 1}</span>
              {info?.meals ? <span className="mt-0.5 flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: scoreColor(info.score) }} /><span className="hidden text-[10px] text-muted sm:inline">{info.meals} meal{info.meals > 1 ? 's' : ''}</span></span> : null}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-muted">Dots mark days with logged meals, coloured by nutrition score. Tap any day to see what you ate.</p>
    </Card>
  );
}
