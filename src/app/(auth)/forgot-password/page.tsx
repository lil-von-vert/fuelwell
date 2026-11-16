'use client';
import Link from 'next/link';
import { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { api } from '@/lib/client';
import { Button, ErrorBox, Field, Input, Notice } from '@/components/ui';

export default function ForgotPage() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState<{ message: string; devLink?: string; devNote?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      setDone(await api('/api/auth/forgot', { body: { email } }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card card-pad sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="mt-1 text-sm text-muted">Enter your account email and we’ll send you a reset link.</p>
      {done ? (
        <div className="mt-6 space-y-4">
          <Notice tone="brand" icon={<MailCheck className="h-4 w-4 text-brand" />}>{done.message}</Notice>
          {done.devLink && (
            <Notice tone="warn">
              <p className="font-medium">Development mode</p>
              <p className="mt-1">{done.devNote}</p>
              <a href={done.devLink} className="mt-2 inline-block break-all font-medium text-brand underline">Open reset link</a>
            </Notice>
          )}
          <Link href="/login" className="btn btn-secondary w-full">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          {error && <ErrorBox message={error} />}
          <Field label="Email"><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></Field>
          <Button variant="primary" size="lg" className="w-full" loading={loading} type="submit">Send reset link</Button>
          <p className="text-center text-sm text-muted"><Link href="/login" className="text-brand hover:underline">Back to sign in</Link></p>
        </form>
      )}
    </div>
  );
}
