'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Award, CircleCheck, Lightbulb, RefreshCw, Sparkles, Target, TrendingUp, ClipboardList } from 'lucide-react';
import { api, useApi } from '@/lib/client';
import { Badge, Bar, Button, Card, Empty, ErrorBox, Loading, Notice, PageHeader, SectionTitle, Select } from '@/components/ui';
import { BarSeries, C, LineSeries } from '@/components/charts';
import { addDays, fmtDate, DAY_SHORT } from '@/lib/shared/dates';
import { fmtWater, mlTo, type WaterUnit } from '@/lib/shared/units';
import { useToast } from '@/components/toast';
import { ReportButton } from '@/components/report-button';

type RD = {
  weekStart: string; weekEnd: string; daysCovered: number; isMinor: boolean;
  nutrition: { mealsLogged: number; daysLogged: number; byCategory: Record<string, number>; breakfastDays: number; lunchDays: number; dinnerDays: number; distinctFoods: number; fruitServings: number; vegServings: number; scoreAvg: number | null; scoreBest: { date: string; score: number } | null; scoreByDay: { date: string; score: number | null }[] };
  hydration: { goalMl: number; daysLogged: number; avgMl: number | null; daysGoalMet: number; byDay: { date: string; ml: number }[] };
  fitness: { workouts: number; minutes: number; types: Record<string, number>; activeDays: number; restDays: number; byDay: { date: string; minutes: number }[]; avgSteps: number | null };
  habits: { current: number; longest: number; avgPct: number; byHabit: Record<string, number>; mostConsistent: string | null; daysWithData: number };
  achievements: { id: string; name: string }[]; challenges: string[];
};
type Resp = { today: string; thisWeek: string; list: { weekStart: string; final: boolean; aiGenerated: boolean }[]; aiConfigured: boolean; units: { water: WaterUnit }; report: null | { weekStart: string; final: boolean; aiGenerated: boolean; generatedAt: string; data: RD; ai: { positives: string[]; improvements: string[]; suggestions: string[]; motivation: string } }; previous: RD | null };

const NA = <span className="text-muted">Not logged</span>;

function Compare({ now, prev, unit = '' }: { now: number | null; prev: number | null | undefined; unit?: string }) {
  if (now == null || prev == null) return null;
  const d = Math.round((now - prev) * 10) / 10;
  if (!d) return <span className="text-xs text-muted">same as last week</span>;
  return <span className={`text-xs ${d > 0 ? 'text-brand' : 'text-warn'}`}>{d > 0 ? '▲' : '▼'} {Math.abs(d)}{unit} vs last week</span>;
}

function ReportsInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const week = sp.get('week');
  const { data, error, reload } = useApi<Resp>(`/api/reports${week ? `?week=${week}` : ''}`);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  async function generate(ws?: string) {
    setBusy(true);
    try {
      const r = await api<{ weekStart: string }>('/api/reports', { body: { weekStart: ws ?? data!.thisWeek } });
      router.push(`/reports?week=${r.weekStart}`);
      reload(true);
      toast.success('Review updated');
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  const r = data.report;
  const u = data.units.water;
  return (
    <div>
      <PageHeader title="Your Weekly Review" subtitle="Generated every Sunday from what you actually logged."
        actions={<>
          {data.list.length > 0 && <Select className="h-9 w-auto" value={r?.weekStart ?? ''} onChange={(e) => router.push(`/reports?week=${e.target.value}`)} options={data.list.map((l) => ({ value: l.weekStart, label: `Week of ${fmtDate(l.weekStart)}${l.final ? '' : ' (in progress)'}` }))} />}
          <Button size="sm" variant="secondary" loading={busy} onClick={() => generate()}><RefreshCw className="h-4 w-4" />Preview this week</Button>
        </>} />
      {!r ? (
        <Card><Empty icon={<ClipboardList className="h-5 w-5" />} title="Your first Weekly Review arrives on Sunday" text="It summarises your meals, hydration, workouts and habits for the week, with suggestions for the next one. You can preview this week’s review now." action={<Button variant="primary" size="sm" loading={busy} onClick={() => generate()}>Preview this week</Button>} /></Card>
      ) : (() => {
        const d = r.data;
        const p = data.previous;
        return (
          <div className="space-y-5">
            <Card className="card-pad">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand">Week of {fmtDate(d.weekStart)} – {fmtDate(d.weekEnd)}</p>
                  <p className="mt-2 max-w-2xl text-lg font-medium leading-relaxed">{r.ai.motivation}</p>
                </div>
                <div className="flex gap-2">{!r.final && <Badge tone="warn">In progress · {d.daysCovered}/7 days</Badge>}<Badge tone={r.aiGenerated ? 'score' : 'neutral'}>{r.aiGenerated ? <><Sparkles className="h-3 w-3" />AI review</> : 'Summary'}</Badge>
                  {r.aiGenerated && <ReportButton kind="weekly_review" refId={r.weekStart} excerpt={[r.ai.motivation, ...r.ai.positives, ...r.ai.improvements, ...r.ai.suggestions].join('\n').slice(0, 2000)} />}</div>
              </div>
            </Card>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Card className="card-pad"><p className="text-xs text-muted">Meals logged</p><p className="text-2xl font-semibold tabular">{d.nutrition.mealsLogged}</p><Compare now={d.nutrition.mealsLogged} prev={p?.nutrition.mealsLogged} /></Card>
              <Card className="card-pad"><p className="text-xs text-muted">Avg nutrition score</p><p className="text-2xl font-semibold tabular">{d.nutrition.scoreAvg ?? '—'}</p><Compare now={d.nutrition.scoreAvg} prev={p?.nutrition.scoreAvg} /></Card>
              <Card className="card-pad"><p className="text-xs text-muted">Workouts</p><p className="text-2xl font-semibold tabular">{d.fitness.workouts}</p><Compare now={d.fitness.workouts} prev={p?.fitness.workouts} /></Card>
              <Card className="card-pad"><p className="text-xs text-muted">Water goal days</p><p className="text-2xl font-semibold tabular">{d.hydration.daysGoalMet}/{d.daysCovered}</p><Compare now={d.hydration.daysGoalMet} prev={p?.hydration.daysGoalMet} /></Card>
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <Card className="card-pad"><SectionTitle><span className="flex items-center gap-2"><CircleCheck className="h-4 w-4 text-brand" />What went well</span></SectionTitle><ul className="space-y-2 text-sm">{r.ai.positives.map((x) => <li key={x} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{x}</li>)}</ul></Card>
              <Card className="card-pad"><SectionTitle><span className="flex items-center gap-2"><Target className="h-4 w-4 text-warn" />Room to grow</span></SectionTitle><ul className="space-y-2 text-sm">{r.ai.improvements.map((x) => <li key={x} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />{x}</li>)}</ul></Card>
              <Card className="card-pad"><SectionTitle><span className="flex items-center gap-2"><Lightbulb className="h-4 w-4 text-score" />Ideas for next week</span></SectionTitle><ol className="space-y-2 text-sm">{r.ai.suggestions.map((x, i) => <li key={x} className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-score-soft text-[11px] font-semibold text-score">{i + 1}</span>{x}</li>)}</ol></Card>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <Card className="card-pad">
                <SectionTitle>1. Nutrition</SectionTitle>
                {d.nutrition.mealsLogged === 0 ? <Notice>No meals were logged this week, so nutrition insights are unavailable.</Notice> : (
                  <>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      {[['Breakfast', d.nutrition.breakfastDays], ['Lunch', d.nutrition.lunchDays], ['Dinner', d.nutrition.dinnerDays]].map(([k, v]) => (
                        <div key={k as string}><p className="text-xs text-muted">{k} days</p><p className="font-semibold tabular">{v}/{d.daysCovered}</p><Bar value={v as number} max={d.daysCovered} className="mt-1" /></div>
                      ))}
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                      <span className="text-muted">Snacks / desserts</span><span className="text-right tabular">{d.nutrition.byCategory.snack} / {d.nutrition.byCategory.dessert}</span>
                      <span className="text-muted">Different foods</span><span className="text-right tabular">{d.nutrition.distinctFoods}</span>
                      <span className="text-muted">Fruit servings</span><span className="text-right tabular">{d.nutrition.fruitServings}</span>
                      <span className="text-muted">Vegetable servings</span><span className="text-right tabular">{d.nutrition.vegServings}</span>
                      <span className="text-muted">Best score</span><span className="text-right tabular">{d.nutrition.scoreBest ? `${d.nutrition.scoreBest.score} (${DAY_SHORT[new Date(d.nutrition.scoreBest.date + 'T00:00:00Z').getUTCDay()]})` : '—'}</span>
                    </div>
                    {d.nutrition.scoreByDay.some((s) => s.score != null) && <div className="mt-4"><LineSeries height={160} data={d.nutrition.scoreByDay.map((s) => ({ ...s, label: DAY_SHORT[new Date(s.date + 'T00:00:00Z').getUTCDay()] }))} x="label" lines={[{ key: 'score', color: C.score, name: 'Score' }]} domain={[0, 100]} /></div>}
                  </>
                )}
              </Card>
              <Card className="card-pad">
                <SectionTitle>2. Hydration</SectionTitle>
                {d.hydration.daysLogged === 0 ? <Notice>No water was logged this week, so hydration data is unavailable.</Notice> : (
                  <>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <div><p className="text-xs text-muted">Daily average</p><p className="font-semibold">{d.hydration.avgMl ? fmtWater(d.hydration.avgMl, u) : NA}</p></div>
                      <div><p className="text-xs text-muted">Goal days</p><p className="font-semibold">{d.hydration.daysGoalMet}</p></div>
                      <div><p className="text-xs text-muted">Days logged</p><p className="font-semibold">{d.hydration.daysLogged}</p></div>
                    </div>
                    <div className="mt-4"><BarSeries height={160} data={d.hydration.byDay.map((x) => ({ label: DAY_SHORT[new Date(x.date + 'T00:00:00Z').getUTCDay()], v: Math.round(mlTo(x.ml, u) * 10) / 10 }))} x="label" y="v" color={C.water} goal={Math.round(mlTo(d.hydration.goalMl, u) * 10) / 10} /></div>
                  </>
                )}
              </Card>
              <Card className="card-pad">
                <SectionTitle>3. Fitness</SectionTitle>
                {d.fitness.workouts === 0 ? <Notice>No workouts were logged this week. If you trained, logging it keeps this review accurate.</Notice> : (
                  <>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <div><p className="text-xs text-muted">Workouts</p><p className="font-semibold">{d.fitness.workouts}</p></div>
                      <div><p className="text-xs text-muted">Minutes</p><p className="font-semibold">{d.fitness.minutes}</p></div>
                      <div><p className="text-xs text-muted">Rest days</p><p className="font-semibold">{d.fitness.restDays}</p></div>
                    </div>
                    <p className="mt-3 text-sm text-muted">Activities: {Object.entries(d.fitness.types).map(([k, v]) => `${k} (${v})`).join(', ')}</p>
                    {d.fitness.avgSteps && <p className="text-sm text-muted">Average steps: {d.fitness.avgSteps.toLocaleString()}</p>}
                    <div className="mt-4"><BarSeries height={150} data={d.fitness.byDay.map((x) => ({ label: DAY_SHORT[new Date(x.date + 'T00:00:00Z').getUTCDay()], v: x.minutes }))} x="label" y="v" color={C.move} /></div>
                  </>
                )}
              </Card>
              <Card className="card-pad">
                <SectionTitle>4. Habits & 5. Achievements</SectionTitle>
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div><p className="text-xs text-muted">Current streak</p><p className="font-semibold">{d.habits.current} days</p></div>
                  <div><p className="text-xs text-muted">Longest</p><p className="font-semibold">{d.habits.longest} days</p></div>
                  <div><p className="text-xs text-muted">Completion</p><p className="font-semibold">{d.habits.avgPct}%</p></div>
                </div>
                <p className="mt-3 text-sm text-muted">Most consistent habit: {d.habits.mostConsistent ?? 'not enough data'}{d.habits.daysWithData < d.daysCovered ? ` · ${d.daysCovered - d.habits.daysWithData} day(s) without any check-in` : ''}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {d.achievements.map((a) => <Badge key={a.id} tone="warn"><Award className="h-3 w-3" />{a.name}</Badge>)}
                  {d.challenges.map((c) => <Badge key={c} tone="brand"><TrendingUp className="h-3 w-3" />{c}</Badge>)}
                  {!d.achievements.length && !d.challenges.length && <p className="text-sm text-muted">No new badges this week.</p>}
                </div>
              </Card>
            </div>
            {d.isMinor && <p className="text-xs text-muted">Your review focuses on habits, nutrition quality and activity — never weight.</p>}
            <p className="text-xs text-muted">Generated {new Date(r.generatedAt).toLocaleString()}. {r.final ? 'This week is complete.' : 'This review updates until the week ends.'} {!data.aiConfigured && 'This summary uses FuelWell’s built-in insights.'}</p>
            <div className="flex gap-2">{r.weekStart > addDays(data.thisWeek, -70) && <Button size="sm" variant="ghost" onClick={() => generate(r.weekStart)} loading={busy}><RefreshCw className="h-4 w-4" />Regenerate</Button>}</div>
          </div>
        );
      })()}
    </div>
  );
}

export default function ReportsPage() { return <Suspense fallback={<Loading />}><ReportsInner /></Suspense>; }
