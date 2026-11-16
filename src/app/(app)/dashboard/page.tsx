'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Bell, Camera, Check, ChevronRight, ClipboardList, Dumbbell, Flame, PartyPopper, Plus, Sparkles, UtensilsCrossed, Clock, Droplet, Moon, ShoppingBasket, Trophy } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Badge, Bar, Button, Card, ErrorBox, Notice, Ring, SectionTitle, Skeleton, cx } from '@/components/ui';
import { ScoreRing, SLOT_LABEL, WaterQuickAdd, WaterRing } from '@/components/widgets';
import { fmtDate, fmtTime, hmToMin, relativeDay } from '@/lib/shared/dates';
import type { WaterUnit } from '@/lib/shared/units';
import { useToast } from '@/components/toast';

type Dash = {
  firstName: string; today: string; nowHM: string; isMinor: boolean; units: { water: WaterUnit }; aiConfigured: boolean;
  meals: { items: { id: string; slot: string; servings: number; logged: boolean; meal: { name: string; prep: number; event?: unknown; nutrition?: { kcal: number } | null } }[]; note: string | null };
  hydration: { totalMl: number; goalMl: number };
  intake: null | { eaten: Macros; goal: Macros | null; estimated: boolean };
  mealsLoggedToday: number; foodGroupsToday: number;
  workout: null | { title: string; kind: string; duration: number; difficulty: string; time: string | null; completed: boolean; date: string };
  score: { score: number; explanation: string } | null; yesterdayScore: number | null;
  habits: { list: { key: string; label: string }[]; today: { habits: Record<string, { done: boolean; auto: boolean; note?: string }>; done: number; total: number; pct: number }; current: number; longest: number; weekPct: number; message: string };
  upcoming: { key: string; label: string; time: string; category: string }[];
  unread: number; activeChallenges: number; latestReport: { weekStart: string } | null; nextEvent: { id: string; name: string; date: string } | null;
};

type Macros = { kcal: number; protein: number; carbs: number; fat: number };

/** Calories eaten vs. the recommended daily intake, plus carbs / fats / protein. */
function IntakeCard({ intake }: { intake: NonNullable<Dash['intake']> }) {
  const { eaten, goal } = intake;
  const over = goal ? eaten.kcal - goal.kcal : 0;
  const macros: { key: keyof Macros; label: string }[] = [{ key: 'carbs', label: 'Carbs' }, { key: 'fat', label: 'Fats' }, { key: 'protein', label: 'Protein' }];
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[15px] font-medium text-muted">Calories eaten</p>
          <p className="mt-2 text-[44px] font-bold leading-none tracking-tight tabular sm:text-[52px]">{eaten.kcal.toLocaleString()}</p>
          <p className="mt-2 text-[14px] text-muted">
            {goal ? (over > 0 ? `${over.toLocaleString()} kcal over your goal` : `${(goal.kcal - eaten.kcal).toLocaleString()} kcal left`) : 'Add your height and weight for a daily goal'}
          </p>
        </div>
        <Link href="/journal?add=1" aria-label="Log a meal" className="shrink-0 transition active:scale-95">
          <Ring value={eaten.kcal} max={goal?.kcal ?? 1} size={104} stroke={9} color="rgb(var(--ink))" track="rgb(var(--subtle))">
            <Plus className="h-7 w-7" strokeWidth={2.5} />
          </Ring>
        </Link>
      </div>
      <div className="mt-7 grid grid-cols-3 gap-4 sm:gap-6">
        {macros.map((m) => (
          <div key={m.key} className="min-w-0">
            <p className="text-[14px] font-medium text-muted">{m.label}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-subtle">
              <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${goal ? Math.min(100, (eaten[m.key] / Math.max(1, goal[m.key])) * 100) : 0}%` }} />
            </div>
            <p className="mt-2 text-[14px] font-semibold tabular">{eaten[m.key]}<span className="font-normal text-muted">{goal ? ` / ${goal[m.key]} g` : ' g'}</span></p>
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4 text-[13px] text-muted">
        <span>{goal ? `Goal: ${goal.kcal.toLocaleString()} kcal · based on your activity & goals` : 'Goals appear once your profile has height & weight'}</span>
        <Link href={goal ? '/meals?tab=plan' : '/settings?section=basic'} className="shrink-0 font-medium text-ink hover:underline">{goal ? 'Details' : 'Add'}</Link>
      </div>
    </Card>
  );
}

/** Under-18 accounts: no calorie numbers — show balance instead. */
function BalanceCard({ meals, groups }: { meals: number; groups: number }) {
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[15px] font-medium text-muted">Meals logged today</p>
          <p className="mt-2 text-[44px] font-bold leading-none tracking-tight tabular">{meals}</p>
          <p className="mt-2 text-[14px] text-muted">{groups} of 8 food groups so far — aim for variety and regular meals.</p>
        </div>
        <Link href="/journal?add=1" aria-label="Log a meal" className="shrink-0 transition active:scale-95">
          <Ring value={groups} max={8} size={104} stroke={9} color="rgb(var(--ink))" track="rgb(var(--subtle))"><Plus className="h-7 w-7" strokeWidth={2.5} /></Ring>
        </Link>
      </div>
    </Card>
  );
}

function greeting(hm: string) {
  const m = hmToMin(hm) ?? 600;
  return m < 720 ? 'Good morning' : m < 1050 ? 'Good afternoon' : 'Good evening';
}

const REMINDER_ICON: Record<string, typeof Bell> = { meals: UtensilsCrossed, hydration: Droplet, fitness: Dumbbell, sleep: Moon, other: Bell };

export default function Dashboard() {
  const { data: d, error, reload } = useApi<Dash>('/api/dashboard');
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  if (error) return <ErrorBox message={error} onRetry={() => reload()} />;
  if (!d) return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-64" />
      <div className="grid gap-4 md:grid-cols-3"><Skeleton className="h-48" /><Skeleton className="h-48" /><Skeleton className="h-48" /></div>
      <Skeleton className="h-72" />
    </div>
  );

  async function logMeal(id: string) {
    setBusy(id);
    try {
      await api(`/api/meals/items/${id}/log`, { body: {} });
      toast.success('Logged to your food journal');
      changed();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  async function completeWorkout() {
    setBusy('workout');
    try {
      await api('/api/workouts/plan', { body: { date: d!.today, complete: true } });
      toast.success('Workout completed — nice work!');
      changed();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  async function toggleHabit(key: string, done: boolean) {
    try {
      await api('/api/habits', { body: { habit: key, completed: !done } });
      changed();
    } catch (e) { toast.error((e as Error).message); }
  }

  const h = d.habits;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{fmtDate(d.today, 'long')}</p>
          <h1 className="h-page mt-0.5">{greeting(d.nowHM)}, {d.firstName}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/journal?add=1" className="btn btn-primary btn-sm"><Plus className="h-4 w-4" />Log meal</Link>
          <Link href="/scanner" className="btn btn-secondary btn-sm"><Camera className="h-4 w-4" />Scan</Link>
          <Link href="/activity?log=1" className="btn btn-secondary btn-sm"><Dumbbell className="h-4 w-4" />Log workout</Link>
        </div>
      </div>

      {typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('welcome') && (
        <Notice tone="brand" icon={<Sparkles className="h-4 w-4 text-brand" />}>
          Your personalised plan is ready! Explore today’s meals below, check your <Link href="/meals?tab=plan" className="font-medium underline">nutrition strategy</Link>, and see your <Link href="/activity" className="font-medium underline">workout week</Link>.
        </Notice>
      )}

      {d.intake ? <IntakeCard intake={d.intake} /> : <BalanceCard meals={d.mealsLoggedToday} groups={d.foodGroupsToday} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {/* Nutrition score */}
        <Card className="card-pad">
          <SectionTitle action={<Link href="/stats" className="text-xs text-muted hover:text-ink">Trends</Link>}>Nutrition score</SectionTitle>
          <div className="flex items-center gap-4">
            <ScoreRing score={d.score?.score ?? null} />
            <div className="min-w-0 text-sm">
              {d.score ? <p className="line-clamp-5 text-muted">{d.score.explanation.replace(/^Your nutrition score today is \d+\/100\. /, '')}</p> : <p className="text-muted">Log a meal to see today’s score. It rewards variety, produce, fiber and balance — never eating less.</p>}
              {d.yesterdayScore != null && <p className="mt-2 text-xs text-faint">Yesterday: {d.yesterdayScore}</p>}
            </div>
          </div>
        </Card>

        {/* Hydration */}
        <Card className="card-pad">
          <SectionTitle action={<Link href="/hydration" className="text-xs text-muted hover:text-ink">Details</Link>}>Hydration</SectionTitle>
          <div className="flex items-center gap-4">
            <WaterRing totalMl={d.hydration.totalMl} goalMl={d.hydration.goalMl} unit={d.units.water} />
            <div className="flex-1 space-y-2">
              <p className="text-sm text-muted">{d.hydration.totalMl >= d.hydration.goalMl ? 'Goal reached — great job!' : `${Math.round((d.hydration.totalMl / d.hydration.goalMl) * 100)}% of today’s goal`}</p>
              <WaterQuickAdd unit={d.units.water} compact />
            </div>
          </div>
        </Card>

        {/* Streak */}
        <Card className="card-pad sm:col-span-2 xl:col-span-1">
          <SectionTitle action={<Link href="/habits" className="text-xs text-muted hover:text-ink">Habits</Link>}>Streak</SectionTitle>
          <div className="flex items-center gap-4">
            <div className="flex h-[112px] w-[112px] shrink-0 flex-col items-center justify-center rounded-full bg-subtle">
              <Flame className="h-6 w-6" />
              <span className="text-2xl font-semibold tabular">{h.current}</span>
              <span className="text-[11px] text-muted">day{h.current === 1 ? '' : 's'}</span>
            </div>
            <div className="min-w-0 flex-1 text-sm">
              <p className="text-muted">{h.message}</p>
              <div className="mt-3 flex items-center justify-between text-xs text-muted"><span>Today</span><span className="tabular">{h.today.done}/{h.today.total} habits</span></div>
              <Bar value={h.today.done} max={h.today.total} tone="brand" className="mt-1" />
              <p className="mt-2 text-xs text-faint">Longest: {h.longest} · This week: {h.weekPct}%</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {/* Today's meals */}
        <Card className="card-pad xl:col-span-2">
          <SectionTitle action={<Link href="/meals" className="flex items-center text-xs text-muted hover:text-ink">Meal planner <ChevronRight className="h-3.5 w-3.5" /></Link>}>Today’s meal plan</SectionTitle>
          {d.meals.note && <p className="-mt-1 mb-3 text-xs text-muted">{d.meals.note}</p>}
          <div className="divide-y divide-line">
            {d.meals.items.map((m) => (
              <div key={m.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <div className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', m.logged ? 'bg-brand text-white' : 'bg-subtle text-muted')}>
                  {m.logged ? <Check className="h-5 w-5" /> : m.meal.event ? <PartyPopper className="h-5 w-5" /> : <UtensilsCrossed className="h-[18px] w-[18px]" />}
                </div>
                <Link href="/meals" className="min-w-0 flex-1">
                  <p className="text-xs font-medium uppercase tracking-wide text-faint">{SLOT_LABEL[m.slot]}</p>
                  <p className="truncate text-sm font-medium">{m.meal.name}</p>
                  {!m.meal.event && <p className="text-xs text-muted">{m.meal.prep} min{m.meal.nutrition && !d.isMinor ? ` · ~${Math.round(m.meal.nutrition.kcal * m.servings)} kcal (est.)` : ''}</p>}
                </Link>
                {!m.meal.event && (m.logged ? <Badge tone="brand">Logged</Badge> : <Button size="sm" variant="soft" loading={busy === m.id} onClick={() => logMeal(m.id)}>Log</Button>)}
              </div>
            ))}
            {!d.meals.items.length && <p className="py-6 text-center text-sm text-muted">No meals planned. <Link href="/meals" className="text-brand">Open the planner</Link></p>}
          </div>
        </Card>

        {/* Workout */}
        <Card className="card-pad">
          <SectionTitle action={<Link href="/activity" className="text-xs text-muted hover:text-ink">Week</Link>}>Today’s workout</SectionTitle>
          {d.workout ? (
            <div>
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-subtle"><Dumbbell className="h-5 w-5" /></div>
                <div className="min-w-0">
                  <p className="font-medium">{d.workout.title}</p>
                  <p className="text-xs text-muted">{d.workout.kind === 'rest' ? 'Recovery day' : `${d.workout.duration} min · ${d.workout.difficulty}`}{d.workout.time ? ` · ${fmtTime(d.workout.time)}` : ''}</p>
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                {d.workout.kind === 'rest' ? <p className="text-sm text-muted">Rest is part of training. An easy walk or stretching is optional.</p> : d.workout.completed ? <Badge tone="brand"><Check className="h-3 w-3" />Completed</Badge> : <>
                  <Button variant="primary" size="sm" loading={busy === 'workout'} onClick={completeWorkout}>Mark complete</Button>
                  <Link href="/activity" className="btn btn-secondary btn-sm">View workout</Link>
                </>}
              </div>
            </div>
          ) : <p className="text-sm text-muted">No workout planned.</p>}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {/* Habits */}
        <Card className="card-pad">
          <SectionTitle>Daily habits</SectionTitle>
          <div className="space-y-1">
            {h.list.map((x) => {
              const st = h.today.habits[x.key];
              return (
                <button key={x.key} onClick={() => toggleHabit(x.key, st?.done)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-subtle">
                  <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border', st?.done ? 'border-brand bg-brand text-white' : 'border-line')}>{st?.done && <Check className="h-3.5 w-3.5" />}</span>
                  <span className="min-w-0 flex-1"><span className="block text-sm">{x.label}</span>{st?.note && <span className="block text-xs text-muted">{st.note}</span>}</span>
                  {st?.auto && st.done && <span className="text-[10px] text-faint">auto</span>}
                </button>
              );
            })}
          </div>
        </Card>

        {/* Reminders */}
        <Card className="card-pad">
          <SectionTitle action={<Link href="/routine" className="text-xs text-muted hover:text-ink">My routine</Link>}>Coming up today</SectionTitle>
          {d.upcoming.length ? (
            <div className="space-y-2.5">
              {d.upcoming.map((r) => {
                const I = REMINDER_ICON[r.category] ?? Clock;
                return (
                  <div key={r.key} className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-subtle text-muted"><I className="h-4 w-4" /></span>
                    <span className="flex-1 text-sm">{r.label}</span>
                    <span className="text-sm tabular text-muted">{fmtTime(r.time)}</span>
                  </div>
                );
              })}
            </div>
          ) : <p className="text-sm text-muted">Nothing else scheduled today. Enjoy your evening!</p>}
        </Card>

        {/* Shortcuts */}
        <Card className="card-pad">
          <SectionTitle>Keep going</SectionTitle>
          <div className="space-y-2">
            {d.nextEvent && <Link href="/events" className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 hover:bg-subtle"><PartyPopper className="h-4 w-4 text-score" /><span className="flex-1 text-sm">{d.nextEvent.name}</span><span className="text-xs text-muted">{relativeDay(d.nextEvent.date, d.today)}</span></Link>}
            {d.latestReport && <Link href={`/reports?week=${d.latestReport.weekStart}`} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 hover:bg-subtle"><ClipboardList className="h-4 w-4 text-brand" /><span className="flex-1 text-sm">Your Weekly Review</span><ChevronRight className="h-4 w-4 text-faint" /></Link>}
            <Link href="/challenges" className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 hover:bg-subtle"><Trophy className="h-4 w-4 text-warn" /><span className="flex-1 text-sm">{d.activeChallenges ? `${d.activeChallenges} active challenge${d.activeChallenges > 1 ? 's' : ''}` : 'Start a challenge'}</span><ChevronRight className="h-4 w-4 text-faint" /></Link>
            <Link href="/grocery" className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 hover:bg-subtle"><ShoppingBasket className="h-4 w-4 text-water" /><span className="flex-1 text-sm">This week’s grocery list</span><ChevronRight className="h-4 w-4 text-faint" /></Link>
            <Link href="/assistant" className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 hover:bg-subtle"><Sparkles className="h-4 w-4 text-score" /><span className="flex-1 text-sm">Ask the AI assistant</span>{!d.aiConfigured && <Badge>Setup needed</Badge>}<ChevronRight className="h-4 w-4 text-faint" /></Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
