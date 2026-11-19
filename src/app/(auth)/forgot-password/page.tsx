'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/client';
import { Button, ErrorBox, Field, Input, Notice, PasswordInput } from '@/components/ui';
import { CodeInput } from '@/components/code-input';
import { PasswordRules, passwordOk } from '@/components/password-rules';

type Step = 'email' | 'code' | 'password' | 'done';

export default function ForgotPage() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [codeStatus, setCodeStatus] = useState<'idle' | 'checking' | 'error' | 'success'>('idle');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resent, setResent] = useState(false);

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setLoading(true); setError(null);
    try {
      const r = await api<{ devCode?: string }>('/api/auth/forgot', { body: { email } });
      setDevCode(r.devCode ?? null);
      if (step === 'code') setResent(true);
      setCodeStatus('idle');
      setStep('code');
    } catch (err) { setError((err as Error).message); } finally { setLoading(false); }
  }

  async function verify(code: string) {
    setCodeStatus('checking'); setError(null);
    try {
      const r = await api<{ token: string }>('/api/auth/reset/verify', { body: { email, code } });
      setCodeStatus('success');
      setToken(r.token);
      setTimeout(() => setStep('password'), 900);
    } catch (err) { setError((err as Error).message); setCodeStatus('error'); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordOk(password)) return setError('Please choose a stronger password.');
    if (password !== confirmPassword) return setError('Passwords do not match.');
    setLoading(true); setError(null);
    try {
      await api('/api/auth/reset', { body: { token, password, confirmPassword } });
      setStep('done');
    } catch (err) { setError((err as Error).message); } finally { setLoading(false); }
  }

  return (
    <div className="card card-pad sm:p-8">
      {step === 'email' && (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
          <p className="mt-1 text-sm text-muted">Enter your account email and we’ll send you a 6-digit code.</p>
          <form onSubmit={sendCode} className="mt-6 space-y-4">
            {error && <ErrorBox message={error} />}
            <Field label="Email"><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></Field>
            <Button variant="primary" size="lg" className="w-full" loading={loading} type="submit">Send code</Button>
            <p className="text-center text-sm text-muted"><Link href="/login" className="font-medium text-ink hover:underline">Back to sign in</Link></p>
          </form>
        </>
      )}

      {step === 'code' && (
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Enter the code</h1>
          <p className="mt-1 break-words text-sm text-muted">Sent to {email}</p>
          <div className="mt-7"><CodeInput onComplete={verify} status={codeStatus} error={error} /></div>
          {devCode && <p className="mt-2 text-xs text-muted">Development only — email isn’t set up, so your code is <b className="tabular text-ink">{devCode}</b>.</p>}
          {codeStatus !== 'success' && (
            <p className="mt-5 text-sm text-muted">
              {resent ? 'We sent a new code. ' : 'Didn’t get it? '}
              <button type="button" onClick={() => sendCode()} disabled={loading} className="font-medium text-ink underline underline-offset-2">Send a new code</button>
              {' · '}
              <button type="button" onClick={() => { setStep('email'); setError(null); setResent(false); }} className="font-medium text-ink underline underline-offset-2">Change email</button>
            </p>
          )}
        </div>
      )}

      {step === 'password' && (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
          <form onSubmit={save} className="mt-6 space-y-4">
            {error && <ErrorBox message={error} />}
            <Field label="New password"><PasswordInput autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus /><PasswordRules value={password} /></Field>
            <Field label="Confirm new password"><PasswordInput autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirm(e.target.value)} required /></Field>
            <Button variant="primary" size="lg" className="w-full" loading={loading} type="submit">Update password</Button>
          </form>
        </>
      )}

      {step === 'done' && (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold tracking-tight">Password updated</h1>
          <Notice tone="brand">You’ve been signed out of all devices. Sign in with your new password.</Notice>
          <Link href="/login" className="btn btn-primary w-full">Sign in</Link>
        </div>
      )}
    </div>
  );
}
