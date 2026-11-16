'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { Button, ErrorBox, Field, Input, PasswordInput } from '@/components/ui';
import { PasswordRules, passwordOk } from '@/components/password-rules';

export default function SignupPage() {
  const [f, setF] = useState({ firstName: '', lastName: '', username: '', email: '', password: '', confirmPassword: '', dateOfBirth: '' });
  const [remember, setRemember] = useState(true);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [userAvail, setUserAvail] = useState<boolean | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    setUserAvail(null);
    if (f.username.length < 3) return;
    const t = setTimeout(() => api<{ available: boolean | null }>(`/api/auth/check?username=${encodeURIComponent(f.username)}`).then((r) => setUserAvail(r.available)).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [f.username]);

  const usernameErr = f.username && !/^[a-zA-Z0-9_.]*$/.test(f.username) ? 'Use letters, numbers, dots and underscores only' : userAvail === false ? 'That username is taken' : null;
  const mismatch = f.confirmPassword && f.password !== f.confirmPassword ? 'Passwords do not match' : null;
  const today = new Date().toISOString().slice(0, 10);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!passwordOk(f.password)) return setError('Please choose a stronger password.');
    if (mismatch) return setError(mismatch);
    if (!agree) return setError('Please accept the privacy policy to continue.');
    setLoading(true);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      await api('/api/auth/signup', { body: { ...f, timezone, remember } });
      window.location.href = '/onboarding';
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="card card-pad sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-1 text-sm text-muted">Takes a minute. Your data stays private to you.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {error && <ErrorBox message={error} />}
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name"><Input autoComplete="given-name" value={f.firstName} onChange={set('firstName')} required maxLength={50} /></Field>
          <Field label="Last name"><Input autoComplete="family-name" value={f.lastName} onChange={set('lastName')} required maxLength={50} /></Field>
        </div>
        <Field label="Username" error={usernameErr} hint={userAvail ? '✓ Available' : 'Letters, numbers, dots and underscores'}>
          <Input autoComplete="username" value={f.username} onChange={set('username')} required minLength={3} maxLength={30} />
        </Field>
        <Field label="Email"><Input type="email" autoComplete="email" value={f.email} onChange={set('email')} required /></Field>
        <Field label="Date of birth" hint="Used to give age-appropriate guidance. You must be 13 or older.">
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
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[rgb(var(--brand))]" />
          <span>I’ve read the <Link href="/privacy" target="_blank" className="text-brand hover:underline">privacy policy</Link>, including how health information is handled.</span>
        </label>
        <Button variant="primary" size="lg" className="w-full" loading={loading} type="submit">Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">Already have an account? <Link href="/login" className="font-medium text-brand hover:underline">Sign in</Link></p>
    </div>
  );
}
