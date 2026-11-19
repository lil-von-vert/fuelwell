'use client';
import { useEffect, useRef, useState } from 'react';
import { cx } from './ui';

type Status = 'idle' | 'checking' | 'error' | 'success';

/**
 * 6-digit code entry: calm tiles (3 · 3), one real input underneath so typing, pasting and
 * the phone's "From Messages / Mail" autofill all just work. Submits by itself when full.
 */
export function CodeInput({ onComplete, status, error, label = 'Verification code' }: {
  onComplete: (code: string) => void; status: Status; error?: string | null; label?: string;
}) {
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => { ref.current?.focus(); }, []);
  // After a wrong code, clear the tiles so the next attempt starts fresh.
  useEffect(() => { if (status === 'error') { setValue(''); ref.current?.focus(); } }, [status]);

  function change(raw: string) {
    const v = raw.replace(/\D/g, '').slice(0, 6);
    setValue(v);
    if (v.length === 6) onComplete(v);
  }

  if (status === 'success') {
    return (
      <div className="flex flex-col items-center py-2" role="status">
        <svg viewBox="0 0 52 52" className="h-14 w-14" aria-hidden>
          <path d="M14 27 l8 8 l16 -18" fill="none" stroke="rgb(var(--ink))" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="code-check" />
        </svg>
        <p className="mt-2 text-sm text-muted">Verified</p>
      </div>
    );
  }

  const checking = status === 'checking';
  return (
    <div>
      <div className={cx('relative mx-auto w-fit', status === 'error' && 'code-shake')} onClick={() => ref.current?.focus()}>
        <div className="flex items-center gap-1.5 sm:gap-2" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => {
            const active = focused && !checking && (i === value.length || (value.length === 6 && i === 5));
            return (
              <div key={i} className={cx('flex items-center', i === 3 && 'ml-2.5 sm:ml-3')}>
                <span className={cx('flex h-14 w-10 items-center justify-center rounded-xl border bg-surface text-2xl font-semibold tabular transition-colors sm:h-16 sm:w-12',
                  active ? 'border-ink ring-1 ring-ink' : value[i] ? 'border-line-strong' : 'border-line',
                  checking && 'text-faint')}>
                  {value[i] ?? (active ? <span className="h-6 w-px animate-pulse bg-ink" /> : '')}
                </span>
              </div>
            );
          })}
        </div>
        <input
          ref={ref} value={value} onChange={(e) => change(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} disabled={checking} aria-label={label}
          aria-invalid={status === 'error'} aria-describedby="code-msg"
          className="absolute inset-0 h-full w-full cursor-text opacity-0" />
      </div>
      <p id="code-msg" className={cx('mt-3 min-h-5 text-center text-sm', status === 'error' ? 'text-danger' : 'text-muted')} aria-live="polite">
        {checking ? 'Checking…' : status === 'error' ? error : ''}
      </p>
    </div>
  );
}
