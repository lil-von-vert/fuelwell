'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, ApiError, go, IS_NATIVE } from '@/lib/client';
import { Button, ErrorBox, Field, Input, PasswordInput } from '@/components/ui';
import { PasswordRules, passwordOk } from '@/components/password-rules';
import { ageGateUntil, ageOn } from '@/lib/shared/dates';

// Neutral age screen (COPPA): the minimum age isn't shown before the birth date is entered, and after an under-13
// attempt sign-up stays blocked on this device until that date turns 13 (the server also keeps a cookie).
const AGE_GATE_KEY = 'fw_age_gate';
function readAgeGate(today: string) {
  try { const v = localStorage.getItem(AGE_GATE_KEY); return !!v && today < v; } catch { return false; }
}

export default function SignupPage() {
  const [f, setF] = useState({ firstName: '', lastName: '', username: '', email: '', password: '', confirmPassword: '', dateOfBirth: '' });
  const [remember, setRemember] = useState(true);
  const [tries, setTries] = useState(0); // re-keys the error box so it shakes on every failed try
  const [agree, setAgree] = useState(false);
  const [healthConsent, setHealthConsent] = useState(false);
  const [guardian, setGuardian] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [userAvail, setUserAvail] = useState<boolean | null>(null);
  const [blocked, setBlocked] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  useEffect(() => { setBlocked(readAgeGate(new Date().toISOString().slice(0, 10))); }, []);

  useEffect(() => {
    setUserAvail(null);
    if (f.username.length < 3) return;
    const t = setTimeout(() => api<{ available: boolean | null }>(`/api/auth/check?username=${encodeURIComponent(f.username)}`).then((r) => setUserAvail(r.available)).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [f.username]);

  const usernameErr = f.username && !/^[a-zA-Z0-9_.]*$/.test(f.username) ? 'Use letters, numbers, dots and underscores only' : userAvail === false ? 'That username is taken' : null;
  const mismatch = f.confirmPassword && f.password !== f.confirmPassword ? 'Passwords do not match' : null;
  const today = new Date().toISOString().slice(0, 10);
  const age = /^\d{4}-\d{2}-\d{2}$/.test(f.dateOfBirth) ? ageOn(f.dateOfBirth, today) : null;
  const teen = age !== null && age >= 13 && age < 18;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setTries((n) => n + 1);
    if (!passwordOk(f.password)) return setError('Please choose a stronger password.');
    if (mismatch) return setError(mismatch);
    if (age !== null && age < 13 && f.dateOfBirth <= today) {
      try { localStorage.setItem(AGE_GATE_KEY, ageGateUntil(f.dateOfBirth)); } catch { /* storage unavailable: the server cookie still applies */ }
      return setBlocked(true);
    }
    if (!agree) return setError('Please agree to the Terms of Service and Privacy Policy to continue.');
    if (!healthConsent) return setError('Please give consent for your health details to be used for your plan.');
    if (teen && !guardian) return setError('Please confirm a parent or guardian has agreed.');
    setLoading(true);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      await api('/api/auth/signup', { body: { ...f, timezone, remember, acceptTerms: agree, healthConsent, guardianConsent: teen ? guardian : undefined } });
      go('/onboarding', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'age_gate') setBlocked(true);
      else setError((err as Error).message);
      setLoading(false);
    }
  }

  if (blocked) {
    return (
      <div className="card card-pad sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Sorry, we can’t create an account for you</h1>
        <p className="mt-2 text-sm text-muted">Based on the information you gave, you can’t use FuelWell right now.</p>
        <Link href="/" className="btn btn-secondary mt-6 w-full">Back to home</Link>
      </div>
    );
  }

  return (
    <div className="card card-pad sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-1 text-sm text-muted">Takes a minute. Your data stays private to you.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {error && <ErrorBox key={tries} shake message={error} />}
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name"><Input autoComplete="given-name" value={f.firstName} onChange={set('firstName')} required maxLength={50} /></Field>
          <Field label="Last name" optional><Input autoComplete="family-name" value={f.lastName} onChange={set('lastName')} maxLength={50} /></Field>
        </div>
        <Field label="Username" error={usernameErr} hint={userAvail ? '✓ Available' : 'Letters, numbers, dots and underscores'}>
          <Input autoComplete="username" value={f.username} onChange={set('username')} required minLength={3} maxLength={30} />
        </Field>
        <Field label="Email"><Input type="email" autoComplete="email" value={f.email} onChange={set('email')} required /></Field>
        <Field label="Date of birth" hint="Used to keep guidance right for your age.">
          <Input type="date" value={f.dateOfBirth} onChange={set('dateOfBirth')} required max={today} min="1900-01-01" />
        </Field>
        <Field label="Password">
          <PasswordInput autoComplete="new-password" value={f.password} onChange={set('password')} required />
          <PasswordRules value={f.password} />
        </Field>
        <Field label="Confirm password" error={mismatch}>
          <PasswordInput autoComplete="new-password" value={f.confirmPassword} onChange={set('confirmPassword')} required />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--brand))]" />
          Keep me signed in on this device
        </label>
        <fieldset className="space-y-3 rounded-xl border border-line p-3.5">
          <legend className="px-1 text-[13px] font-medium">Your consent (required)</legend>
          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required className="mt-0.5 h-4 w-4 shrink-0 accent-[rgb(var(--brand))]" />
            <span>I agree to the <Link href="/terms" target={IS_NATIVE ? undefined : '_blank'} className="font-medium underline">Terms of Service</Link> and have read the <Link href="/privacy" target={IS_NATIVE ? undefined : '_blank'} className="font-medium underline">Privacy Policy</Link>.</span>
          </label>
          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" checked={healthConsent} onChange={(e) => setHealthConsent(e.target.checked)} required className="mt-0.5 h-4 w-4 shrink-0 accent-[rgb(var(--brand))]" />
            <span>I consent to FuelWell using the health details I choose to share (like allergies, conditions and weight) to personalise my plan. I can withdraw this by deleting my account.</span>
          </label>
          {teen && (
            <label className="flex items-start gap-2.5 text-sm">
              <input type="checkbox" checked={guardian} onChange={(e) => setGuardian(e.target.checked)} required className="mt-0.5 h-4 w-4 shrink-0 accent-[rgb(var(--brand))]" />
              <span>I’m under 18 and a parent or guardian has agreed to me using FuelWell.</span>
            </label>
          )}
          <p className="text-xs text-muted">FuelWell gives general nutrition education, not medical advice.</p>
        </fieldset>
        <Button variant="primary" size="lg" className="w-full" loading={loading} type="submit">Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">Already have an account? <Link href="/login" className="font-medium text-brand hover:underline">Sign in</Link></p>
    </div>
  );
}
