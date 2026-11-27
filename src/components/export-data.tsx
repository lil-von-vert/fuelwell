'use client';
import { useState } from 'react';
import { IS_NATIVE } from '@/lib/client';
import { shareDataExport } from '@/lib/native';
import { useToast } from './toast';
import { cx } from './ui';

/** "Download my data": a file download on the website, the share sheet in the phone app. */
export function ExportDataLink({ className, children }: { className: string; children: React.ReactNode }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!IS_NATIVE) return <a href="/api/account/export" className={className}>{children}</a>;
  async function run() {
    setBusy(true);
    try { await shareDataExport(); } catch (e) { toast.error((e as Error).message || 'Couldn’t export your data. Please try again.'); } finally { setBusy(false); }
  }
  return <button type="button" className={cx(className, 'text-left')} disabled={busy} aria-busy={busy} onClick={run}>{children}</button>;
}
