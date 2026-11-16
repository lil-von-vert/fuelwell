'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Copy, Plus, RefreshCw, ShoppingBasket, Sparkles, CalendarDays, Heart, Target, Trash2 } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Badge, Button, Card, Confirm, Empty, ErrorBox, Loading, Notice, PageHeader, SectionTitle, Tabs, cx } from '@/components/ui';
import { MealCard, MealTile, type PlanItem, type Meal } from '@/components/meal-card';
import { AddMealModal, CopyModal, EditMealModal, ReplaceModal } from '@/components/meal-modals';
import { SLOT_LABEL } from '@/components/widgets';
import { addDays, fmtDate, relativeDay, weekStartOf, DAY_SHORT } from '@/lib/shared/dates';
import { useToast } from '@/components/toast';

type DayData = { date: string; today: string; isMinor: boolean; note: string | null; exists: boolean; info: { dayType: string; training: boolean; trainingLabel: string | null; events: { name: string }[] }; items: PlanItem[] };

function MealsInner() {
  const sp = useSearchParams();
  const [tab, setTab] = useState<'day' | 'week' | 'plan' | 'favorites'>((sp.get('tab') as 'day') ?? 'day');
  const [date, setDate] = useState<string | null>(sp.get('date'));
  const me = useApi<{ today: string; aiConfigured: boolean; isMinor: boolean }>('/api/me');
  useEffect(() => { if (!date && me.data) setDate(me.data.today); }, [date, me.data]);
  if (!me.data || !date) return <Loading />;
  return (
    <div>
      <PageHeader title="My Meals" subtitle="Your personalised plan — replace anything you don’t feel like eating." actions={<Link href="/grocery" className="btn btn-secondary btn-sm"><ShoppingBasket className="h-4 w-4" />Grocery list</Link>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'plan', label: 'My nutrition plan' }, { value: 'favorites', label: 'Favourites' }]} />
      {tab === 'day' && <DayView date={date} setDate={setDate} today={me.data.today} aiConfigured={me.data.aiConfigured} />}
      {tab === 'week' && <WeekView date={date} today={me.data.today} isMinor={me.data.isMinor} onPick={(d) => { setDate(d); setTab('day'); }} />}
      {tab === 'plan' && <PlanView />}
      {tab === 'favorites' && <FavoritesView today={me.data.today} />}
    </div>
  );
}

export default function MealsPage() {
  return <Suspense fallback={<Loading />}><MealsInner /></Suspense>;
}

function DayView({ date, setDate, today, aiConfigured }: { date: string; setDate: (d: string) => void; today: string; aiConfigured: boolean }) {
  const { data, error, reload } = useApi<DayData>(`/api/meals?date=${date}`);
  const toast = useToast();
  const [replace, setReplace] = useState<PlanItem | null>(null);
  const [edit, setEdit] = useState<PlanItem | null>(null);
  const [remove, setRemove] = useState<PlanItem | null>(null);
  const [add, setAdd] = useState<string | null>(null);
  const [copy, setCopy] = useState(false);
  const [regen, setRegen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const past = date < today;

  async function act(fn: () => Promise<unknown>, ok?: string, key?: string) {
    setBusy(key ?? 'x');
    try { await fn(); if (ok) toast.success(ok); changed(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }

  const slots = ['breakfast', 'lunch', 'dinner', 'snack'];
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button className="btn btn-secondary btn-icon" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day"><ChevronLeft className="h-4 w-4" /></button>
          <div className="min-w-[150px] px-2 text-center"><p className="text-sm font-semibold">{relativeDay(date, today)}</p><p className="text-xs text-muted">{fmtDate(date, 'long')}</p></div>
          <button className="btn btn-secondary btn-icon" onClick={() => setDate(addDays(date, 1))} aria-label="Next day"><ChevronRight className="h-4 w-4" /></button>
          {date !== today && <Button size="sm" variant="ghost" onClick={() => setDate(today)}>Today</Button>}
        </div>
        {!past && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setCopy(true)}><Copy className="h-4 w-4" />Copy from…</Button>
            <Button size="sm" variant="secondary" loading={busy === 'regen'} onClick={() => setRegen(true)}><RefreshCw className="h-4 w-4" />New suggestions</Button>
          </div>
        )}
      </div>
      {error && <ErrorBox message={error} onRetry={() => reload()} />}
      {!data ? <Loading /> : (
        <>
          {data.note && <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Badge tone={data.info.dayType === 'weekend' ? 'score' : 'neutral'}>{data.info.dayType === 'schoolday' ? 'School day' : data.info.dayType === 'workday' ? 'Workday' : data.info.dayType === 'weekend' ? 'Weekend' : 'Weekday'}</Badge>
            {data.info.training && <Badge tone="move">{data.info.trainingLabel && data.info.trainingLabel !== 'Workout' ? data.info.trainingLabel : 'Training day'}</Badge>}
            {data.info.events.map((e) => <Badge key={e.name} tone="score">{e.name}</Badge>)}
            <span className="w-full sm:w-auto">{data.note}</span>
          </div>}
          {past && !data.exists && <Empty icon={<CalendarDays className="h-5 w-5" />} title="No meal plan was saved for this day" text="Past days are kept as history. Check your food journal for what you logged." action={<Link href={`/journal?date=${date}`} className="btn btn-secondary btn-sm">Open journal</Link>} />}
          {past && data.exists && <Notice className="mb-4">You’re viewing a past plan. It’s kept as history — you can still log meals or copy them to another day.</Notice>}
          <div className="space-y-6">
            {(data.exists || !past) && slots.map((slot) => {
              const items = data.items.filter((i) => i.slot === slot);
              return (
                <section key={slot}>
                  <SectionTitle action={!past && <Button size="sm" variant="ghost" onClick={() => setAdd(slot)}><Plus className="h-4 w-4" />Add</Button>}>{SLOT_LABEL[slot]}</SectionTitle>
                  <div className="space-y-3">
                    {items.map((it) => (
                      <MealCard key={it.id} item={it} isMinor={data.isMinor} readOnly={past} busy={busy === it.id + 'log' ? 'log' : null}
                        onReplace={() => setReplace(it)}
                        onLog={() => act(() => api(`/api/meals/items/${it.id}/log`, { body: {} }), 'Logged to your food journal', it.id + 'log')}
                        onFavorite={() => act(() => api('/api/favorites', { body: { itemId: it.id } }), 'Saved to favourites')}
                        onEdit={() => setEdit(it)}
                        onRemove={() => setRemove(it)}
                        onServings={(s) => act(() => api(`/api/meals/items/${it.id}`, { method: 'PUT', body: { servings: s } }))}
                      />
                    ))}
                    {!items.length && <button onClick={() => !past && setAdd(slot)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-5 text-sm text-muted hover:bg-subtle"><Plus className="h-4 w-4" />Add a {SLOT_LABEL[slot].toLowerCase()}</button>}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
      <ReplaceModal item={replace} date={date} isMinor={data?.isMinor ?? false} aiConfigured={aiConfigured} onClose={() => setReplace(null)} onDone={() => { setReplace(null); reload(true); }} />
      <EditMealModal item={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(true); }} />
      <AddMealModal open={!!add} date={date} slot={add ?? 'snack'} onClose={() => setAdd(null)} onDone={() => { setAdd(null); reload(true); }} />
      <CopyModal open={copy} toDate={date} today={today} onClose={() => setCopy(false)} onDone={() => { setCopy(false); reload(true); }} />
      <Confirm open={!!remove} onClose={() => setRemove(null)} title="Remove this meal?" text={`“${remove?.meal.name}” will be removed from ${relativeDay(date, today).toLowerCase()}’s plan and your grocery list.`} confirmLabel="Remove" danger loading={busy === 'rm'}
        onConfirm={() => act(() => api(`/api/meals/items/${remove!.id}`, { method: 'DELETE' }), 'Meal removed', 'rm').then(() => { setRemove(null); reload(true); })} />
      <Confirm open={regen} onClose={() => setRegen(false)} title="Get new suggestions for this day?" text="Meals you added or edited yourself are kept. Everything else is replaced with fresh suggestions based on your current preferences." confirmLabel="Refresh day" loading={busy === 'regen'}
        onConfirm={() => act(() => api('/api/meals', { body: { date } }), 'New suggestions ready', 'regen').then(() => { setRegen(false); reload(true); })} />
    </div>
  );
}

function WeekView({ date, today, isMinor, onPick }: { date: string; today: string; isMinor: boolean; onPick: (d: string) => void }) {
  const [ws, setWs] = useState(weekStartOf(date));
  const { data, error, reload } = useApi<{ weekStart: string; days: { date: string; exists: boolean; info: { dayType: string; training: boolean; events: { name: string }[] }; items: PlanItem[] }[] }>(`/api/meals/week?date=${ws}`);
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  async function grocery() {
    setBusy('g');
    try {
      const r = await api<{ id: string }>('/api/grocery', { body: { weekDate: ws } });
      window.location.href = `/grocery?list=${r.id}`;
    } catch (e) { toast.error((e as Error).message); setBusy(null); }
  }
  async function regenerate() {
    setBusy('r');
    try { await api('/api/meals/week', { body: { date: ws, overwrite: true } }); toast.success('Week refreshed (past days kept)'); reload(true); changed(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button className="btn btn-secondary btn-icon" onClick={() => setWs(addDays(ws, -7))} aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></button>
          <p className="min-w-[170px] text-center text-sm font-semibold">{fmtDate(ws)} – {fmtDate(addDays(ws, 6))}</p>
          <button className="btn btn-secondary btn-icon" onClick={() => setWs(addDays(ws, 7))} aria-label="Next week"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <div className="flex gap-2">
          {addDays(ws, 6) >= today && <Button size="sm" variant="secondary" loading={busy === 'r'} onClick={regenerate}><RefreshCw className="h-4 w-4" />Refresh week</Button>}
          <Button size="sm" variant="primary" loading={busy === 'g'} onClick={grocery}><ShoppingBasket className="h-4 w-4" />Build grocery list</Button>
        </div>
      </div>
      {error && <ErrorBox message={error} />}
      {!data ? <Loading /> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {data.days.map((d) => {
            const wd = new Date(d.date + 'T00:00:00Z').getUTCDay();
            const kcal = d.items.reduce((s, i) => s + (i.meal.nutrition ? i.meal.nutrition.kcal * i.servings : 0), 0);
            return (
              <Card key={d.date} className={cx('card-pad cursor-pointer transition hover:shadow-pop', d.date === today && 'ring-2 ring-brand')} onClick={() => onPick(d.date)}>
                <div className="mb-3 flex items-center justify-between">
                  <div><p className="text-sm font-semibold">{DAY_SHORT[wd]} <span className="font-normal text-muted">{fmtDate(d.date)}</span></p></div>
                  <div className="flex gap-1">{d.info.dayType === 'weekend' && <Badge tone="score">Weekend</Badge>}{d.info.training && <Badge tone="move">Training</Badge>}</div>
                </div>
                {d.items.length ? (
                  <ul className="space-y-2">
                    {d.items.map((i) => (
                      <li key={i.id} className="flex items-center gap-2">
                        <MealTile slot={i.slot} className="h-7 w-7 [&_svg]:h-3.5 [&_svg]:w-3.5" />
                        <span className="min-w-0 flex-1 truncate text-[13px]">{i.meal.name}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="py-4 text-center text-xs text-muted">{d.date < today ? 'No plan saved' : 'No meals planned'}</p>}
                {!isMinor && kcal > 0 && <p className="mt-3 border-t border-line pt-2 text-xs text-muted">~{Math.round(kcal).toLocaleString()} kcal planned (estimate)</p>}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

type PlanResp = { plan: null | { createdAt: string; aiGenerated: boolean; targets: { showNumbers: boolean; energy: null | { bmr: number; tdee: number; target: number; adjustment: number; note: string }; macros: null | { proteinG: number; carbsG: number; fatG: number; fiberG: number }; hydrationMl: number; weightManagement: { status: string; reason?: string }; needsWeightForEstimates: boolean }; strategy: { summary: string; sections: { title: string; points: string[] }[]; source: string } }; aiConfigured: boolean; isMinor: boolean };
function PlanView() {
  const { data, error, reload } = useApi<PlanResp>('/api/plan');
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  const p = data.plan;
  if (!p) return <Empty title="No plan yet" />;
  const t = p.targets;
  async function regen() {
    setBusy(true);
    try { await api('/api/plan', { method: 'POST' }); toast.success('Your nutrition strategy was refreshed'); reload(true); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-4">
      <Card className="card-pad">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand"><Target className="h-3.5 w-3.5" />Your nutrition strategy</p>
            <p className="mt-2 text-[15px] leading-relaxed">{p.strategy.summary}</p>
            <p className="mt-2 text-xs text-muted">{p.strategy.source === 'ai' ? 'Written by Claude (AI) from your profile' : 'Generated by FuelWell’s planning rules from your profile'} · {new Date(p.createdAt).toLocaleDateString()}</p>
          </div>
          <Button size="sm" variant="soft" loading={busy} onClick={regen} disabled={!data.aiConfigured && p.strategy.source === 'rules'} title={!data.aiConfigured ? 'Requires ANTHROPIC_API_KEY' : ''}><Sparkles className="h-4 w-4" />{data.aiConfigured ? 'Regenerate with AI' : 'AI not configured'}</Button>
        </div>
        {t.showNumbers && t.energy && t.macros && (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[['Energy', `${t.energy.target.toLocaleString()} kcal`], ['Protein', `${t.macros.proteinG} g`], ['Carbohydrates', `${t.macros.carbsG} g`], ['Fat', `${t.macros.fatG} g`], ['Fiber', `${t.macros.fiberG} g`]].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-subtle/70 px-3 py-2.5"><p className="text-xs text-muted">{k}</p><p className="text-lg font-semibold tabular">{v}</p></div>
            ))}
          </div>
        )}
        {t.showNumbers && t.energy && <p className="mt-3 text-xs text-muted">Estimated daily needs: resting {t.energy.bmr.toLocaleString()} kcal, with activity {t.energy.tdee.toLocaleString()} kcal. {t.energy.note} These are estimates — adjust to your hunger, energy and performance.</p>}
        {t.needsWeightForEstimates && <Notice className="mt-4">Energy and macronutrient estimates are optional. Add your height and weight in <Link href="/settings" className="font-medium underline">Settings</Link> if you’d like them.</Notice>}
        {t.weightManagement.status === 'blocked' && <Notice tone="warn" className="mt-4">{t.weightManagement.reason}</Notice>}
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        {p.strategy.sections.map((s) => (
          <Card key={s.title} className="card-pad">
            <h3 className="h-section">{s.title}</h3>
            <ul className="mt-3 space-y-2 text-sm">{s.points.map((x) => <li key={x} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" /><span className="text-muted">{x}</span></li>)}</ul>
          </Card>
        ))}
      </div>
      <MealMemory />
    </div>
  );
}

function MealMemory() {
  const { data, reload } = useApi<{ feedback: { recipeId: string; name: string; rejectCount: number; blocked: boolean }[] }>('/api/meals/feedback');
  if (!data?.feedback.length) return null;
  return (
    <Card className="card-pad">
      <SectionTitle>What the planner has learned</SectionTitle>
      <p className="-mt-2 mb-3 text-sm text-muted">Meals you replaced are suggested less often; hidden meals are never suggested. Undo anything here.</p>
      <div className="divide-y divide-line">
        {data.feedback.map((f) => (
          <div key={f.recipeId} className="flex items-center gap-3 py-2.5">
            <span className="flex-1 text-sm">{f.name}</span>
            {f.blocked ? <Badge tone="danger">Hidden</Badge> : <Badge>Replaced {f.rejectCount}×</Badge>}
            <button className="btn btn-ghost btn-sm" onClick={async () => { await api('/api/meals/feedback', { method: 'PUT', body: { recipeId: f.recipeId, reset: true } }); reload(true); }}>Reset</button>
          </div>
        ))}
      </div>
    </Card>
  );
}

function FavoritesView({ today }: { today: string }) {
  const { data, reload } = useApi<{ favorites: { id: string; name: string; category: string; isFavorite: boolean; recipe: Meal | null; timesLogged: number }[] }>('/api/favorites');
  const toast = useToast();
  if (!data) return <Loading />;
  if (!data.favorites.length) return <Empty icon={<Heart className="h-5 w-5" />} title="No favourites yet" text="Tap the heart on any meal in your plan to save it here. Favourites sync across all your devices." />;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {data.favorites.map((f) => (
        <Card key={f.id} className="card-pad flex items-center gap-3">
          <MealTile slot={f.category} />
          <div className="min-w-0 flex-1"><p className="truncate font-medium">{f.name}</p><p className="text-xs text-muted">{SLOT_LABEL[f.category] ?? 'Meal'}{f.timesLogged ? ` · logged ${f.timesLogged}×` : ''}</p></div>
          {f.recipe && <Button size="sm" variant="soft" onClick={async () => {
            try { await api('/api/meals/items', { body: { date: today, slot: ['breakfast', 'lunch', 'dinner', 'snack'].includes(f.category) ? f.category : 'snack', ...(f.recipe!.recipeId ? { recipeId: f.recipe!.recipeId } : { meal: f.recipe }) } }); toast.success('Added to today’s plan'); changed(); } catch (e) { toast.error((e as Error).message); }
          }}><Plus className="h-3.5 w-3.5" />Today</Button>}
          <button className="btn btn-ghost btn-icon" aria-label="Remove favourite" onClick={async () => { await api(`/api/saved-meals/${f.id}`, { method: 'PUT', body: { isFavorite: false } }); reload(true); }}><Trash2 className="h-4 w-4" /></button>
        </Card>
      ))}
    </div>
  );
}
