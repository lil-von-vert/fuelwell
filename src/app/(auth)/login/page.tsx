'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api, go } from '@/lib/client';
import { Button, ErrorBox, Field, Input, PasswordInput } from '@/components/ui';

export default function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const r = await api<{ next: string }>('/api/auth/login', { body: { identifier, password, remember } });
      const next = new URLSearchParams(window.location.search).get('next');
      go(r.next === '/onboarding' ? '/onboarding' : next && next.startsWith('/') && !next.startsWith('//') ? next : r.next, { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="card card-pad sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
      <p className="mt-1 text-sm text-muted">Sign in to continue to your plan.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {error && <ErrorBox shake message={error} />}
        <Field label="Email or username">
          <Input autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoFocus />
        </Field>
        <Field label="Password">
          <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <p className="mt-1.5 text-right"><Link href="/forgot-password" className="text-[13px] font-medium text-ink underline-offset-2 hover:underline">Forgot password?</Link></p>
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--brand))]" />
          Remember me for 30 days
        </label>
        <Button variant="primary" size="lg" className="w-full" loading={loading} type="submit">Sign in</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">New to FuelWell? <Link href="/signup" className="font-medium text-brand hover:underline">Create an account</Link></p>
    </div>
  );
}
