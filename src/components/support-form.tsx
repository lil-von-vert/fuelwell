'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/client';
import { Button, ErrorBox, Field, Input, Notice, Select, Textarea } from './ui';

const TOPICS = [
  { value: 'help', label: 'Help using FuelWell' },
  { value: 'bug', label: 'Report a bug' },
  { value: 'privacy', label: 'Privacy request' },
  { value: 'accessibility', label: 'Accessibility problem' },
  { value: 'feedback', label: 'Feedback or idea' },
  { value: 'other', label: 'Something else' },
];

export function SupportForm() {
  const [f, setF] = useState({ name: '', email: '', topic: 'help', message: '' });
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!consent) return setError('Please agree to us using your details to reply.');
    setBusy(true);
    try { await api('/api/support', { body: { ...f, consent } }); setSent(true); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  if (sent) return <Notice tone="brand">Thanks — your message has been sent. We’ll reply to {f.email}.</Notice>;
  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line p-5" noValidate>
      {error && <ErrorBox message={error} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name"><Input autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={80} /></Field>
        <Field label="Email for our reply"><Input type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></Field>
      </div>
      <Field label="Topic"><Select value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} options={TOPICS} /></Field>
      <Field label="Message" hint="Please don’t include passwords or detailed medical records."><Textarea rows={5} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} required minLength={10} maxLength={4000} /></Field>
      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required className="mt-0.5 h-4 w-4 shrink-0 accent-[rgb(var(--brand))]" />
        <span>I agree to FuelWell using my name and email to reply to this message, as described in the <Link href="/privacy" className="font-medium underline">Privacy Policy</Link>.</span>
      </label>
      <Button variant="primary" type="submit" loading={busy}>Send message</Button>
    </form>
  );
}
