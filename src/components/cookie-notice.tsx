'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { IS_NATIVE } from '@/lib/client';

const COOKIE = 'fw_cookie_notice';

/** One-time notice: FuelWell only uses essential cookies (no tracking), so this informs rather than asks. */
export function CookieNotice() {
  const [show, setShow] = useState(false);
  // The phone app keeps its sign-in in the device's own storage; the website banner doesn't apply.
  useEffect(() => { if (IS_NATIVE) return; setShow(!document.cookie.split('; ').some((c) => c.startsWith(`${COOKIE}=`))); }, []);
  if (!show) return null;
  function ok() {
    document.cookie = `${COOKIE}=1; Max-Age=${365 * 86400}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    setShow(false);
  }
  return (
    <div role="region" aria-label="Cookie notice" className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-lg rounded-2xl border border-line bg-surface p-4 shadow-pop sm:bottom-5">
      <p className="text-sm text-muted">
        <b className="text-ink">We only use essential cookies</b> — to keep you signed in. No ads, no tracking. <Link href="/cookies" className="font-medium text-ink underline">Cookie Policy</Link>
      </p>
      <button type="button" onClick={ok} className="btn btn-primary btn-sm mt-3">OK</button>
    </div>
  );
}
