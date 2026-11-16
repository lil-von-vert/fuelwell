'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Check, Dumbbell, Plus } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Button, Card, ErrorBox, Ring, Skeleton } from '@/components/ui';
import { SLOT_LABEL, WaterQuickAdd, WaterRing } from '@/components/widgets';
import { hmToMin } from '@/lib/shared/dates';
import type { WaterUnit } from '@/lib/shared/units';
import { useToast } from '@/components/toast';

type Macros = { kcal: number; protein: number; carbs: number; fat: number };
type Dash = {
  firstName: string; today: string; nowHM: string; isMinor: boolean; units: { water: WaterUnit };
  meals: { items: { id: string; slot: string; servings: number; logged: boolean; meal: { name: string; prep: number; event?: unknown; nutrition?: { kcal: number } | null } }[]; note: string | null };
  hydration: { totalMl: number; goalMl: number };
  intake: null | { eaten: Macros; goal: Macros | null; estimated: boolean };
  mealsLoggedToday: number; foodGroupsToday: number;
  workout: null | { title: string; kind: string; duration: number; difficulty: string; time: string | null; completed: boolean; date: string };
};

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
            {goal ? (over > 0 ? `${over.toLocaleString()} over your ${goal.kcal.toLocaleString()} goal` : `${(goal.kcal - eaten.kcal).toLocaleString()} left of ${goal.kcal.toLocaleString()}`) : <Link href="/settings?section=basic" className="underline">Add height & weight for a goal</Link>}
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
          <p className="mt-2 text-[14px] text-muted">{groups} of 8 food groups so far</p>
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

export default function Dashboard() {
  const { data: d, error, reload } = useApi<Dash>('/api/dashboard');
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  if (error) return <ErrorBox message={error} onRetry={() => reload()} />;
  if (!d) return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-56" />
      <Skeleton className="h-40" />
    </div>
  );

  async function logMeal(id: string) {
    setBusy(id);
    try {
      await api(`/api/meals/items/${id}/log`, { body: {} });
      toast.success('Logged');
      changed();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  async function completeWorkout() {
    setBusy('workout');
    try {
      await api('/api/workouts/plan', { body: { date: d!.today, complete: true } });
      toast.success('Nice work!');
      changed();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }

  const w = d.workout;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{greeting(d.nowHM)}, {d.firstName}</h1>

      {d.intake ? <IntakeCard intake={d.intake} /> : <BalanceCard meals={d.mealsLoggedToday} groups={d.foodGroupsToday} />}

      {/* Water */}
      <Card className="flex items-center gap-4 p-5">
        <Link href="/hydration" className="shrink-0"><WaterRing totalMl={d.hydration.totalMl} goalMl={d.hydration.goalMl} unit={d.units.water} /></Link>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium">Water</p>
          <div className="mt-2"><WaterQuickAdd unit={d.units.water} compact /></div>
        </div>
      </Card>

      {/* Today's meals */}
      {d.meals.items.length > 0 && (
        <Card className="p-5">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[15px] font-medium">Today’s meals</p>
            <Link href="/meals" className="text-sm text-muted hover:text-ink">See all</Link>
          </div>
          <div className="divide-y divide-line">
            {d.meals.items.map((m) => (
              <div key={m.id} className="flex items-center gap-3 py-3 last:pb-0">
                <Link href="/meals" className="min-w-0 flex-1">
                  <p className="text-xs text-muted">{SLOT_LABEL[m.slot]}</p>
                  <p className="truncate font-medium">{m.meal.name}</p>
                </Link>
                {!d.isMinor && m.meal.nutrition && <span className="shrink-0 text-sm tabular text-muted">{Math.round(m.meal.nutrition.kcal * m.servings)} kcal</span>}
                {!m.meal.event && (m.logged
                  ? <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-white" aria-label="Logged"><Check className="h-4 w-4" /></span>
                  : <Button size="sm" variant="secondary" loading={busy === m.id} onClick={() => logMeal(m.id)}>Log</Button>)}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Workout */}
      {w && w.kind !== 'rest' && (
        <Card className="flex items-center gap-3 p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-subtle"><Dumbbell className="h-5 w-5" /></span>
          <Link href="/activity" className="min-w-0 flex-1">
            <p className="truncate font-medium">{w.title}</p>
            <p className="text-sm text-muted">{w.duration} min</p>
          </Link>
          {w.completed
            ? <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-white" aria-label="Done"><Check className="h-4 w-4" /></span>
            : <Button size="sm" variant="secondary" loading={busy === 'workout'} onClick={completeWorkout}>Done</Button>}
        </Card>
      )}
    </div>
  );
}
