'use client';
import { useState } from 'react';
import { Flag } from 'lucide-react';
import { api } from '@/lib/client';
import { Button, Field, Modal, Textarea, cx } from './ui';
import { useToast } from './toast';
import type { ReportKind } from '@/lib/shared/options';

const REASONS = [
  { value: 'wrong', label: 'It’s wrong or inaccurate' },
  { value: 'allergen', label: 'It missed an allergen or restriction' },
  { value: 'unsafe', label: 'It’s unsafe or harmful advice' },
  { value: 'offensive', label: 'It’s offensive or inappropriate' },
  { value: 'other', label: 'Something else' },
];

/** "Report" link for AI-generated content. */
export function ReportButton({ kind, refId, excerpt, className }: { kind: ReportKind; refId?: string; excerpt?: string; className?: string }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('wrong');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function send() {
    setBusy(true);
    try {
      await api('/api/report', { body: { kind, refId, reason, details: details || undefined, excerpt } });
      setDone(true); setOpen(false); toast.success('Thanks — we’ll review it.');
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} disabled={done}
        className={cx('inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-muted hover:bg-subtle hover:text-ink disabled:opacity-60', className)}>
        <Flag className="h-3.5 w-3.5" aria-hidden />{done ? 'Reported' : 'Report'}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Report this AI answer" size="sm"
        footer={<><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" loading={busy} onClick={send}>Send report</Button></>}>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm text-muted">What’s the problem?</legend>
          {REASONS.map((r) => (
            <label key={r.value} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm', reason === r.value ? 'border-ink' : 'border-line')}>
              <input type="radio" name="report-reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="h-4 w-4 accent-[rgb(var(--ink))]" />
              {r.label}
            </label>
          ))}
        </fieldset>
        <Field label="Details" optional className="mt-4"><Textarea rows={3} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} /></Field>
      </Modal>
    </>
  );
}
