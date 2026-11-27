import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Camera, CalendarDays, Droplet, Dumbbell, ChartColumn, ShoppingBasket, Sparkles, ShieldCheck, Flame, PartyPopper } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { Logo } from '@/components/logo';
import { LegalLinks } from '@/components/legal';
import { CookieNotice } from '@/components/cookie-notice';
import { LEGAL } from '@/lib/legal';
import { NativeStart } from '@/components/native-gates';

const FEATURES = [
  { icon: CalendarDays, title: 'A meal plan that fits your life', text: 'Built from your schedule, training days, allergies, budget and the foods you actually like — with a reason for every meal.' },
  { icon: Camera, title: 'AI food scanner', text: 'Snap a photo, review what the AI found, adjust portions and save. Estimates are always labeled as estimates.' },
  { icon: Dumbbell, title: 'Workouts around your week', text: 'Strength, cardio, mobility and your sports, scheduled around school, work and recovery.' },
  { icon: Droplet, title: 'Hydration & habits', text: 'Personal water goals, supportive streaks with rest days, and a transparent daily nutrition score.' },
  { icon: ShoppingBasket, title: 'Smart grocery lists', text: 'Generated from your weekly plan, combined and categorised — and updated when you swap a meal.' },
  { icon: ChartColumn, title: 'Your Weekly Review', text: 'Every Sunday: what went well, what to try next, based only on what you actually logged.' },
];

export default async function Landing() {
  if (process.env.NEXT_PUBLIC_NATIVE === '1') return <NativeStart><LandingContent /></NativeStart>;
  const user = await getCurrentUser();
  if (user) redirect(user.onboardingComplete ? '/dashboard' : '/onboarding');
  return <LandingContent />;
}

function LandingContent() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 pb-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link href="/login" className="btn btn-ghost">Sign in</Link>
          <Link href="/signup" className="btn btn-primary">Get started</Link>
        </nav>
      </header>
      <main id="main">
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
          <div className="max-w-3xl">
            <span className="badge bg-brand-soft text-brand-ink"><Sparkles className="h-3 w-3" /> Personal nutrition & fitness, powered by AI</span>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">Eat well, train smart, and build habits that last.</h1>
            <p className="mt-5 max-w-2xl text-lg text-muted">FuelWell uses your routine, preferences and goals to plan your meals, workouts and hydration — and helps you track them quickly. Free, for ages 13 and up.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="btn btn-primary btn-lg">Create your free account</Link>
              <Link href="/login" className="btn btn-secondary btn-lg">I already have an account</Link>
            </div>
          </div>
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="card card-pad">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand"><f.icon className="h-5 w-5" /></div>
                <h3 className="mt-4 font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="card card-pad flex gap-3"><ShieldCheck className="h-5 w-5 shrink-0 text-brand" /><p className="text-sm text-muted"><b className="text-ink">Private by design.</b> Health details are used only to personalise your plan, never sold, and you can export or delete everything anytime.</p></div>
            <div className="card card-pad flex gap-3"><Flame className="h-5 w-5 shrink-0 text-move" /><p className="text-sm text-muted"><b className="text-ink">Supportive, never punishing.</b> No crash diets, no “earning” food with exercise. Rest days count.</p></div>
            <div className="card card-pad flex gap-3"><PartyPopper className="h-5 w-5 shrink-0 text-score" /><p className="text-sm text-muted"><b className="text-ink">Real life included.</b> Birthdays, holidays and restaurant dinners are part of the plan.</p></div>
          </div>
        </section>
      </main>
      <footer className="border-t border-line px-4 py-8 text-center text-sm text-muted">
        <LegalLinks />
        <p className="mx-auto mt-3 max-w-xl text-xs">FuelWell gives general nutrition and fitness information for people aged 13+. It is not medical advice — talk to a doctor or registered dietitian about your health. © {new Date().getFullYear()} {LEGAL.operator}.</p>
      </footer>
      <CookieNotice />
    </div>
  );
}
