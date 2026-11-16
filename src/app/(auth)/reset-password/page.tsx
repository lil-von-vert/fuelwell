'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/client';
import { Button, ErrorBox, Field, Notice, PasswordInput } from '@/components/ui';
import { PasswordRules, passwordOk } from '@/components/password-rules';

function ResetForm() {
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordOk(password)) return setError('Please choose a stronger password.');
    if (password !== confirmPassword) return setError('Passwords do not match.');
    setLoading(true);
    setError(null);
    try {
      await api('/api/auth/reset', { body: { token, password, confirmPassword } });
      setOk(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  if (!token) return <ErrorBox message="This reset link is missing its token. Please request a new link." />;
  if (ok) return (
    <div className="space-y-4">
      <Notice tone="brand">Your password has been updated and you’ve been signed out of all devices.</Notice>
      <Link href="/login" className="btn btn-primary w-full">Sign in</Link>
    </div>
  );
  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <ErrorBox message={error} />}
      <Field label="New password"><PasswordInput autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required /><PasswordRules value={password} /></Field>
      <Field label="Confirm new password"><PasswordInput autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirm(e.target.value)} required /></Field>
      <Button variant="primary" size="lg" className="w-full" loading={loading} type="submit">Update password</Button>
    </form>
  );
}

export default function ResetPage() {
  return (
    <div className="card card-pad sm:p-8">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <Suspense><ResetForm /></Suspense>
    </div>
  );
}
