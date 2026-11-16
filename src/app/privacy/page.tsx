import Link from 'next/link';
import { Logo } from '@/components/logo';

export const metadata = { title: 'Privacy policy' };

const S = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-8">
    <h2 className="text-lg font-semibold">{title}</h2>
    <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-muted">{children}</div>
  </section>
);

export default function Privacy() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/"><Logo /></Link>
      <h1 className="mt-8 text-3xl font-semibold tracking-tight">Privacy policy</h1>
      <p className="mt-2 text-sm text-muted">How FuelWell collects, uses and protects your information — including health data.</p>
      <S title="What we collect">
        <p><b className="text-ink">Account:</b> name, username, email, date of birth and a securely hashed password (bcrypt). We never store your password in readable form.</p>
        <p><b className="text-ink">Questionnaire:</b> body measurements (optional), activity, goals, food preferences, schedule, and health information you choose to share (allergies, intolerances, conditions, medications, injuries).</p>
        <p><b className="text-ink">Activity you log:</b> meals, food photos you scan, water, workouts, habits, measurements, events, grocery lists and assistant conversations.</p>
      </S>
      <S title="Why we ask for health information">
        <p>Allergies, intolerances and restrictions keep unsafe foods out of your meal plans and grocery lists. Conditions, medications and injuries let us add cautions and avoid unsuitable exercises. Every health question is optional except where a safety filter depends on it, and you can change or remove answers at any time in Settings.</p>
        <p>FuelWell does <b className="text-ink">not</b> diagnose conditions and is not a substitute for a doctor or registered dietitian.</p>
      </S>
      <S title="Age-appropriate guidance">
        <p>For users under 18, FuelWell does not show calorie targets, calorie deficits, weight-loss goals or fasting timers, and keeps measurements private and optional.</p>
      </S>
      <S title="How your data is used and shared">
        <p>Your data is used only to provide the app to you. We do not sell it or use it for advertising.</p>
        <p><b className="text-ink">AI processing:</b> when you use the food scanner, assistant or AI-generated plans, the relevant photo/text and a summary of your preferences and restrictions are sent to Anthropic’s Claude API to produce a response. Under Anthropic’s commercial terms, API data is not used to train their models.</p>
        <p><b className="text-ink">Barcode lookups</b> send only the barcode number to Open Food Facts.</p>
        <p><b className="text-ink">Fitness platforms:</b> if you connect Fitbit, we request only activity, sleep and heart-rate scopes, store access tokens encrypted (AES-256-GCM), and you can disconnect at any time, which revokes access.</p>
      </S>
      <S title="Security">
        <p>Sessions use random tokens stored as SHA-256 hashes on the server and httpOnly cookies in your browser. Every request is checked so you can only access your own records. API keys live only on the server.</p>
      </S>
      <S title="Your controls">
        <p><b className="text-ink">Export:</b> download all your data as JSON from Settings → Data & privacy.</p>
        <p><b className="text-ink">Delete:</b> deleting your account permanently removes your profile, health information, logs, photos, conversations, plans and connected-app tokens from our database immediately. Server backups (if your host keeps them) roll off according to the host’s retention schedule.</p>
      </S>
      <p className="mt-10 text-sm text-muted"><Link href="/" className="text-brand hover:underline">← Back</Link></p>
    </div>
  );
}
