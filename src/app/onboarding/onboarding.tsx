'use client';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles, ShieldCheck, LogOut } from 'lucide-react';
import { api } from '@/lib/client';
import { Logo } from '@/components/logo';
import { Button, ErrorBox, Loading, cx } from '@/components/ui';
import { AthleticSection, BasicSection, FoodSection, GoalsSection, HealthSection, MealsSection, ScheduleSection, validateSection, type ProfileData } from '@/components/profile-sections';
import { ageOn } from '@/lib/shared/dates';

const STEPS = [
  { key: 'welcome', title: 'Welcome', subtitle: '' },
  { key: 'basic', title: 'About you', subtitle: 'The basics we need to personalise your plan.' },
  { key: 'health', title: 'Health & safety', subtitle: 'So we never suggest something that isn’t right for you.' },
  { key: 'athletic', title: 'Athletic background', subtitle: 'How you move today — so training and fuel match.' },
  { key: 'goals', title: 'Your goals', subtitle: 'What you’d like FuelWell to help with.' },
  { key: 'food', title: 'Food preferences', subtitle: 'What you love, what you avoid.' },
  { key: 'meals', title: 'Meal habits', subtitle: 'How you eat and cook day to day.' },
  { key: 'schedule', title: 'Your daily schedule', subtitle: 'So meals, workouts and reminders fit your real routine.' },
  { key: 'finish', title: 'Ready', subtitle: '' },
] as const;

export default function Onboarding() {
  const [data, setData] = useState<ProfileData | null>(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [building, setBuilding] = useState(false);

  useEffect(() => {
    api<ProfileData>('/api/profile').then((p) => {
      if (!p.basic.timezone || p.basic.timezone === 'UTC') p.basic.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      if (!p.basic.country) {
        const region = new Intl.Locale(navigator.language).maximize().region;
        try { p.basic.country = region ? new Intl.DisplayNames(['en'], { type: 'region' }).of(region) ?? '' : ''; } catch { /* ignore */ }
      }
      if (/^en-US/.test(navigator.language) && !p.onboardingComplete) Object.assign(p.basic, { measurementSystem: 'imperial', weightUnit: 'lb', waterUnit: 'oz' });
      setData(p);
    }).catch((e) => setError(e.message));
  }, []);

  const isMinor = useMemo(() => (data?.basic.dateOfBirth ? ageOn(data.basic.dateOfBirth, new Date().toISOString().slice(0, 10)) < 18 : false), [data?.basic.dateOfBirth]);

  if (!data) return <div className="min-h-dvh">{error ? <div className="p-6"><ErrorBox message={error} /></div> : <Loading />}</div>;
  const s = STEPS[step];
  const progress = Math.round((step / (STEPS.length - 1)) * 100);

  async function next() {
    setError(null);
    if (s.key !== 'welcome' && s.key !== 'finish') {
      const err = validateSection(s.key, data!);
      if (err) return setError(err);
      setSaving(true);
      try {
        const payload = s.key === 'goals' && isMinor ? { ...data!.goals, weightGoal: 'none' } : data![s.key as keyof ProfileData];
        await api('/api/profile', { method: 'PUT', body: { sections: { [s.key]: payload } } });
      } catch (e) {
        setSaving(false);
        return setError((e as Error).message);
      }
      setSaving(false);
    }
    setStep((x) => Math.min(STEPS.length - 1, x + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function finish() {
    setBuilding(true);
    setError(null);
    try {
      await api('/api/profile', { method: 'PUT', body: { sections: {}, complete: true } });
      window.location.href = '/dashboard?welcome=1';
    } catch (e) {
      setBuilding(false);
      setError((e as Error).message);
    }
  }

  const upd = <K extends keyof ProfileData>(k: K) => (v: ProfileData[K]) => setData({ ...data, [k]: v });

  return (
    <div className="min-h-dvh pb-28">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Logo />
          <div className="flex items-center gap-3">
            {step > 0 && step < STEPS.length - 1 && <span className="text-xs text-muted">Step {step} of {STEPS.length - 2}</span>}
            <button className="btn btn-ghost btn-sm" onClick={async () => { await api('/api/auth/logout', { method: 'POST' }); window.location.href = '/'; }}><LogOut className="h-4 w-4" /><span className="hidden sm:inline">Save & exit</span></button>
          </div>
        </div>
        <div className="h-1 bg-subtle"><div className="h-full bg-brand transition-all duration-500" style={{ width: `${progress}%` }} /></div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-6 sm:pt-10">
        {step > 0 && step < STEPS.length - 1 && (
          <div className="no-scrollbar mb-6 flex gap-1.5 overflow-x-auto">
            {STEPS.slice(1, -1).map((x, i) => (
              <button key={x.key} onClick={() => i + 1 < step && setStep(i + 1)} className={cx('whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium', i + 1 === step ? 'bg-ink text-bg' : i + 1 < step ? 'bg-brand-soft text-brand-ink' : 'bg-subtle text-muted')}>
                {i + 1 < step && <Check className="-ml-0.5 mr-1 inline h-3 w-3" />}{x.title}
              </button>
            ))}
          </div>
        )}

        {s.key === 'welcome' && (
          <div className="animate-fade-up">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand"><Sparkles className="h-6 w-6" /></div>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight">Hi {data.basic.firstName}, let’s build your plan.</h1>
            <p className="mt-3 text-muted">We’ll ask about you, your health, how you train, what you like to eat and your daily routine. It takes about 5 minutes, and you can change anything later in Settings.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {['Personal meal plan with reasons for every meal', 'Workouts that fit around your week', 'Reminders that follow your real schedule'].map((t) => (
                <div key={t} className="card card-pad text-sm"><Check className="mb-2 h-4 w-4 text-brand" />{t}</div>
              ))}
            </div>
            <div className="mt-6 flex items-start gap-2 text-sm text-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />Your answers are private to your account. Health questions are optional unless they keep you safe (like allergies).</div>
          </div>
        )}

        {s.key !== 'welcome' && s.key !== 'finish' && (
          <div className="animate-fade-up" key={s.key}>
            <h1 className="text-2xl font-semibold tracking-tight">{s.title}</h1>
            <p className="mb-6 mt-1 text-sm text-muted">{s.subtitle}</p>
            {s.key === 'basic' && <BasicSection value={data.basic} onChange={upd('basic')} />}
            {s.key === 'health' && <HealthSection value={data.health} onChange={upd('health')} />}
            {s.key === 'athletic' && <AthleticSection value={data.athletic} onChange={upd('athletic')} />}
            {s.key === 'goals' && <GoalsSection value={data.goals} onChange={upd('goals')} isMinor={isMinor} />}
            {s.key === 'food' && <FoodSection value={data.food} onChange={upd('food')} />}
            {s.key === 'meals' && <MealsSection value={data.meals} onChange={upd('meals')} />}
            {s.key === 'schedule' && <ScheduleSection value={data.schedule} onChange={upd('schedule')} />}
          </div>
        )}

        {s.key === 'finish' && (
          <div className="animate-fade-up text-center sm:text-left">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand sm:mx-0"><Check className="h-6 w-6" /></div>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight">You’re all set, {data.basic.firstName}.</h1>
            <p className="mt-3 text-muted">We’ll now analyse your answers and build your personalised nutrition strategy, this week’s meal plan, a workout schedule, your grocery list and reminders.</p>
            {isMinor && <p className="mt-3 text-sm text-muted">Because you’re under 18, your plan focuses on balanced eating, growth and performance — without calorie targets.</p>}
          </div>
        )}
        {error && <div className="mt-6"><ErrorBox message={error} /></div>}
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 backdrop-blur safe-bottom">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Button variant="ghost" onClick={() => setStep((x) => Math.max(0, x - 1))} disabled={step === 0 || building}><ArrowLeft className="h-4 w-4" /> Back</Button>
          {s.key === 'finish' ? (
            <Button variant="primary" size="lg" onClick={finish} loading={building}>{building ? 'Building your plan…' : 'Create my plan'}</Button>
          ) : (
            <Button variant="primary" size="lg" onClick={next} loading={saving}>{step === 0 ? 'Get started' : 'Continue'} <ArrowRight className="h-4 w-4" /></Button>
          )}
        </div>
      </footer>
    </div>
  );
}
