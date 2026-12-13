'use client';
import clsx from 'clsx';
import { createContext, forwardRef, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronRight, Copy, LoaderCircle, X, Eye, EyeOff } from 'lucide-react';

export const cx = clsx;

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ───────── Buttons ─────────

/** A check mark that draws itself in (used when a button has finished its job). */
export function CheckDraw({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cx('btn-check h-4 w-4 shrink-0', className)}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/**
 * Spinner → check: call `flash(then)` after a save succeeds. The button shows a check for a moment,
 * then `then` runs (for example closing the sheet). Pass the returned `done` to <Button done>.
 */
export function useDoneFlash(ms = 750) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = useCallback((then?: () => void) => {
    clearTimeout(timer.current);
    setDone(true);
    timer.current = setTimeout(() => { setDone(false); then?.(); }, reducedMotion() ? 300 : ms);
  }, [ms]);
  /** Drop a pending flash (e.g. the sheet was closed by hand) so its `then` never runs. */
  const cancel = useCallback(() => { clearTimeout(timer.current); setDone(false); }, []);
  return [done, flash, cancel] as const;
}

/**
 * "Says why it's grey": a button that can't be used yet stays focusable (aria-disabled instead of
 * disabled), screen readers hear the reason as its description, and a tap shows the reason in a bubble.
 */
export function useDisabledReason(active: boolean, reason?: string | null) {
  const on = active && !!reason;
  const id = useId();
  const [tip, setTip] = useState<{ x: number; y: number; below: boolean } | null>(null);
  useEffect(() => { if (!tip) return; const t = setTimeout(() => setTip(null), 2400); return () => clearTimeout(t); }, [tip]);
  useEffect(() => { if (!on) setTip(null); }, [on]);
  const props = on ? {
    'aria-disabled': true as const,
    'aria-describedby': id,
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      e.preventDefault(); // also stops a type="submit" button from sending its form
      const r = e.currentTarget.getBoundingClientRect();
      const below = r.top < 64;
      const half = Math.min(130, window.innerWidth / 2);
      setTip({ x: Math.min(Math.max(r.left + r.width / 2, half), window.innerWidth - half), y: below ? r.bottom + 8 : r.top - 8, below });
    },
  } : null;
  // `hidden` keeps the reason out of the button's name; aria-describedby still reads it.
  const node = on ? (
    <>
      <span id={id} hidden>{reason}</span>
      {tip && createPortal(
        <span aria-hidden className="pointer-events-none fixed z-[70]" style={{ left: tip.x, top: tip.y, transform: `translate(-50%, ${tip.below ? '0' : '-100%'})` }}>
          <span className="tip-in block w-max max-w-[240px] rounded-xl bg-ink px-3 py-1.5 text-center text-[13px] font-medium leading-snug text-white shadow-pop">{reason}</span>
        </span>, document.body)}
    </>
  ) : null;
  return { on, props, node };
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg' | 'icon'; loading?: boolean;
  /** Show a drawn check instead of the spinner (see useDoneFlash). Clicks are ignored meanwhile. */
  done?: boolean;
  /** With `disabled`: why the button can't be used yet, shown when it is tapped. */
  disabledReason?: string | null;
};
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ variant = 'secondary', size = 'md', loading, done, disabledReason, className, children, disabled, onClick, ...p }, ref) {
  const why = useDisabledReason(!!disabled && !loading && !done, disabledReason);
  return (
    <button ref={ref} {...p}
      className={cx('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', size === 'lg' && 'btn-lg', size === 'icon' && 'btn-icon', why.on && 'cursor-not-allowed opacity-40', done && 'pointer-events-none', className)}
      disabled={why.on ? undefined : disabled || loading}
      aria-disabled={why.on || done ? true : p['aria-disabled']}
      aria-describedby={why.on ? why.props!['aria-describedby'] : p['aria-describedby']}
      onClick={why.on ? why.props!.onClick : done ? (e) => e.preventDefault() : onClick}>
      {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : done ? <CheckDraw /> : null}
      {children}
      {why.node}
    </button>
  );
});

/** Hold to confirm: the fill grows while pressed; letting go early cancels. Space / Enter can be held too. */
export function HoldButton({ onConfirm, children, holdingLabel = 'Keep holding…', ms = 1500, variant = 'danger', disabled, loading, className }: {
  onConfirm: () => void; children: React.ReactNode; holdingLabel?: string; ms?: number; variant?: 'primary' | 'danger'; disabled?: boolean; loading?: boolean; className?: string;
}) {
  const [p, setP] = useState(0);
  const [holding, setHolding] = useState(false);
  const raf = useRef(0), t0 = useRef(0), fired = useRef(false), viaKey = useRef(false);
  const hintId = useId();
  const off = !!disabled || !!loading;

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    setHolding(false);
    if (!fired.current) setP(0);
  }, []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  useEffect(() => { if (off) stop(); }, [off, stop]);
  // A confirm that failed (loading went back to false) empties the button again.
  useEffect(() => { if (!loading && fired.current) { fired.current = false; setP(0); } }, [loading]);

  function confirm() {
    if (fired.current || off) return;
    fired.current = true;
    setP(1);
    onConfirm();
  }
  function begin() {
    if (off || holding || fired.current) return;
    setHolding(true);
    t0.current = performance.now();
    const tick = (now: number) => {
      const v = Math.min(1, (now - t0.current) / ms);
      setP(v);
      if (v >= 1) { setHolding(false); confirm(); return; }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }
  const isKey = (k: string) => k === ' ' || k === 'Enter';

  return (
    <button type="button" disabled={off} aria-describedby={hintId}
      className={cx('btn', `btn-${variant}`, 'no-touch-callout relative overflow-hidden', className)}
      onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture?.(e.pointerId); begin(); }}
      onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (!isKey(e.key)) return; e.preventDefault(); viaKey.current = true; if (!e.repeat) begin(); }}
      onKeyUp={(e) => { if (!isKey(e.key)) return; e.preventDefault(); stop(); setTimeout(() => { viaKey.current = false; }, 0); }}
      onBlur={stop}
      // Screen readers activate with a plain click (no pointer, no key): the other checks in the dialog still apply.
      onClick={(e) => { if (e.detail === 0 && !viaKey.current) confirm(); }}>
      <span aria-hidden className="absolute inset-0 origin-left bg-black/25" style={{ transform: `scaleX(${p})`, transition: holding || p === 1 ? 'none' : 'transform .25s ease-out' }} />
      <span className="relative inline-flex items-center gap-2">
        {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
        {holding ? holdingLabel : children}
      </span>
      <span id={hintId} hidden>Press and hold to confirm. Let go to cancel.</span>
    </button>
  );
}

/** Slide to confirm: drag the handle to the end. Keyboard and screen-reader users press it instead. */
export function SlideToConfirm({ label, onConfirm, loading, disabled, className }: {
  label: string; onConfirm: () => void; loading?: boolean; disabled?: boolean; className?: string;
}) {
  const THUMB = 52, PAD = 4;
  const track = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const [drag, setDrag] = useState(false);
  const xr = useRef(0), startX = useRef(0), maxX = useRef(1), dragging = useRef(false), fired = useRef(false);
  const hintId = useId();
  const off = !!disabled || !!loading;
  const setPos = (v: number) => { xr.current = v; setX(v); };
  useEffect(() => { if (!loading && fired.current) { fired.current = false; setPos(0); } }, [loading]);

  function confirm() {
    if (fired.current || off) return;
    fired.current = true;
    if (track.current) setPos(Math.max(0, track.current.clientWidth - THUMB - PAD * 2));
    onConfirm();
  }
  function end() {
    if (!dragging.current) return;
    dragging.current = false;
    setDrag(false);
    if (xr.current >= maxX.current * 0.88) confirm(); else setPos(0);
  }
  const progress = Math.min(1, x / maxX.current);

  return (
    <div ref={track} className={cx('no-touch-callout relative h-[60px] w-full max-w-xs rounded-full bg-score-soft', off && !loading && 'opacity-40', className)} style={{ padding: PAD }}>
      <div aria-hidden className="absolute rounded-full bg-score/20" style={{ left: PAD, top: PAD, bottom: PAD, width: x + THUMB, transition: drag ? 'none' : 'width .35s cubic-bezier(.2,.8,.2,1)' }} />
      <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center pl-12 text-[15px] font-semibold text-score" style={{ opacity: 1 - progress * 1.4 }}>{label}</span>
      <button type="button" aria-label={label} aria-describedby={hintId} disabled={off}
        className="relative z-10 flex items-center justify-center rounded-full bg-score text-white shadow-card"
        style={{ width: THUMB, height: THUMB, transform: `translateX(${x}px)`, transition: drag ? 'none' : 'transform .35s cubic-bezier(.2,.8,.2,1)' }}
        onPointerDown={(e) => {
          if (off || e.button !== 0 || !track.current) return;
          maxX.current = Math.max(1, track.current.clientWidth - THUMB - PAD * 2);
          startX.current = e.clientX - xr.current;
          dragging.current = true;
          setDrag(true);
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => { if (dragging.current) setPos(Math.min(Math.max(e.clientX - startX.current, 0), maxX.current)); }}
        onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) confirm(); } }}
        // A click with no pointer behind it comes from a screen reader.
        onClick={(e) => { if (e.detail === 0) confirm(); }}>
        {loading ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <ChevronRight className="h-6 w-6" />}
      </button>
      <span id={hintId} hidden>Drag the handle to the end, or press Enter.</span>
    </div>
  );
}

/** Copies text to the clipboard. Falls back to a hidden textarea where the Clipboard API isn't allowed. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* fall through to the older way */ }
  const back = document.activeElement as HTMLElement | null;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    Object.assign(ta.style, { position: 'fixed', top: '0', left: '0', opacity: '0', pointerEvents: 'none' });
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; } finally { back?.focus?.(); }
}

/** "Copy" that turns into a green "✓ Copied" for a moment, then goes back. */
export function CopyButton({ text, label = 'Copy', copiedLabel = 'Copied', size = 'sm', variant = 'ghost', className, disabled, disabledReason }: {
  text: string | (() => string); label?: string; copiedLabel?: string; size?: 'sm' | 'md'; variant?: 'ghost' | 'secondary' | 'soft'; className?: string; disabled?: boolean; disabledReason?: string | null;
}) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  useEffect(() => { if (state === 'idle') return; const t = setTimeout(() => setState('idle'), 1600); return () => clearTimeout(t); }, [state]);
  async function copy() { setState((await copyText(typeof text === 'function' ? text() : text)) ? 'ok' : 'fail'); }
  return (
    <>
      <Button size={size} variant={variant} onClick={copy} disabled={disabled} disabledReason={disabledReason}
        className={cx('transition-colors', state === 'ok' && 'bg-brand-soft text-brand-ink hover:bg-brand-soft', state === 'fail' && 'text-danger', className)}>
        {state === 'ok' ? <Check className="check-pop h-4 w-4" /> : <Copy className="h-4 w-4" />}
        {state === 'ok' ? copiedLabel : state === 'fail' ? 'Couldn’t copy' : label}
      </Button>
      <span role="status" className="sr-only">{state === 'ok' ? 'Copied to clipboard' : state === 'fail' ? 'Couldn’t copy' : ''}</span>
    </>
  );
}

/** Shakes an element left-right once (a wrong value). Skipped with reduced motion. */
export function shakeEl(el: HTMLElement | null) {
  if (!el || reducedMotion() || !el.animate) return;
  el.animate([{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 350, easing: 'ease-in-out' });
}

/**
 * Grows a copy of `el` until it fills the screen, then runs `then` (usually a navigation).
 * With reduced motion it just runs `then`.
 */
export function growFrom(el: HTMLElement | null, then: () => void) {
  if (!el || reducedMotion()) return then();
  const r = el.getBoundingClientRect();
  const o = document.createElement('div');
  o.setAttribute('aria-hidden', 'true');
  Object.assign(o.style, {
    position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
    borderRadius: getComputedStyle(el).borderRadius, background: getComputedStyle(el).backgroundColor, zIndex: '100', pointerEvents: 'none',
    transition: 'left .5s cubic-bezier(.7,0,.2,1), top .5s cubic-bezier(.7,0,.2,1), width .5s cubic-bezier(.7,0,.2,1), height .5s cubic-bezier(.7,0,.2,1), border-radius .5s cubic-bezier(.7,0,.2,1), background-color .5s ease',
  });
  document.body.appendChild(o);
  void o.offsetWidth; // start the transition from the button's spot
  Object.assign(o.style, { left: '0px', top: '0px', width: `${window.innerWidth}px`, height: `${window.innerHeight}px`, borderRadius: '0px', background: 'rgb(var(--bg))' });
  let ran = false;
  const finish = () => {
    if (ran) return;
    ran = true;
    then();
    // In the app the next screen renders under it, so fade the cover away.
    setTimeout(() => { o.style.transition = 'opacity .3s ease'; o.style.opacity = '0'; setTimeout(() => o.remove(), 350); }, 400);
  };
  o.addEventListener('transitionend', finish);
  setTimeout(finish, 650);
}

// ───────── Layout ─────────
export function Card({ className, children, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('card', className)} {...p}>{children}</div>;
}

/** Page title. `subtitle` is accepted but not shown, to keep pages uncluttered. */
export function PageHeader({ title, actions, back }: { title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; back?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {back}
        <h1 className="h-page">{title}</h1>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ children, action, className }: { children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cx('mb-3 flex items-center justify-between gap-2', className)}>
      <h2 className="h-section">{children}</h2>
      {action}
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon?: React.ReactNode; title: string; text?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      {icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-subtle text-muted">{icon}</div>}
      <p className="font-medium">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle className={cx('h-5 w-5 animate-spin text-muted', className)} />;
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
      <Spinner /> {label}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-xl bg-subtle', className)} />;
}

/** `shake`: nudge left-right when it appears (for a failed submit). Re-key it to shake again. */
export function ErrorBox({ message, onRetry, shake }: { message: string; onRetry?: () => void; shake?: boolean }) {
  return (
    <div role={shake ? 'alert' : undefined} className={cx('rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger', shake && 'code-shake')}>
      {message} {onRetry && <button className="ml-2 font-medium underline" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Notice({ tone = 'info', icon, children, className }: { tone?: 'info' | 'warn' | 'brand' | 'danger'; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  const map = { info: 'bg-water-soft text-ink border-water/20', warn: 'bg-warn-soft text-ink border-warn/30', brand: 'bg-brand-soft text-ink border-brand/20', danger: 'bg-danger-soft text-ink border-danger/30' };
  return (
    <div className={cx('flex gap-2.5 rounded-xl border px-3.5 py-3 text-[13px] leading-relaxed', map[tone], className)}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Badge({ tone = 'neutral', children, className }: { tone?: 'neutral' | 'brand' | 'water' | 'move' | 'score' | 'warn' | 'danger'; children: React.ReactNode; className?: string }) {
  const map = { neutral: 'bg-subtle text-muted', brand: 'bg-brand-soft text-brand-ink', water: 'bg-water-soft text-water', move: 'bg-move-soft text-move', score: 'bg-score-soft text-score', warn: 'bg-warn-soft text-warn', danger: 'bg-danger-soft text-danger' };
  return <span className={cx('badge', map[tone], className)}>{children}</span>;
}

// ───────── Form ─────────
/** Links a Field's label, hint and error to the control inside it (for screen readers). */
const FieldCtx = createContext<{ id: string; describedBy?: string; invalid: boolean } | null>(null);
function useFieldProps(p: { id?: string; 'aria-describedby'?: string; 'aria-invalid'?: React.AriaAttributes['aria-invalid'] }) {
  const f = useContext(FieldCtx);
  return { id: p.id ?? f?.id, 'aria-describedby': p['aria-describedby'] ?? f?.describedBy, 'aria-invalid': p['aria-invalid'] ?? (f?.invalid || undefined) };
}

export function Field({ label, hint, error, children, className, optional }: { label?: React.ReactNode; hint?: React.ReactNode; error?: string | null; children: React.ReactNode; className?: string; optional?: boolean }) {
  const id = useId();
  const msgId = `${id}-msg`;
  const hasMsg = Boolean(error || hint);
  return (
    <FieldCtx.Provider value={{ id, describedBy: hasMsg ? msgId : undefined, invalid: Boolean(error) }}>
      <div className={className}>
        {label && <label htmlFor={id} className="label">{label}{optional && <span className="ml-1 font-normal text-muted">(optional)</span>}</label>}
        {children}
        {error ? <p id={msgId} className="mt-1 text-xs text-danger" role="alert">{error}</p> : hint ? <p id={msgId} className="hint">{hint}</p> : null}
      </div>
    </FieldCtx.Provider>
  );
}

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cx('input', className)} {...p} {...useFieldProps(p)} />;
});

export function PasswordInput(p: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  const fp = useFieldProps(p);
  return (
    <div className="relative">
      <input {...p} {...fp} type={show ? 'text' : 'password'} className={cx('input pr-11', p.className)} />
      <button type="button" onClick={() => setShow(!show)} className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function Select({ options, className, placeholder, ...p }: React.SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[]; placeholder?: string }) {
  return (
    <select className={cx('input', className)} {...p} {...useFieldProps(p)}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function Textarea({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx('input', className)} {...p} {...useFieldProps(p)} />;
}

export function NumberInput({ value, onChange, className, ...p }: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { value: number | null | undefined; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value == null ? '' : String(value));
  useEffect(() => {
    if ((text === '' && value == null) || Number(text) === value) return;
    setText(value == null ? '' : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input inputMode="decimal" className={cx('input tabular', className)} value={text} {...p} {...useFieldProps(p)}
      onChange={(e) => {
        const t = e.target.value.replace(',', '.');
        if (!/^\d*\.?\d*$/.test(t)) return;
        setText(t);
        onChange(t === '' || t === '.' ? null : Number(t));
      }} />
  );
}

export function Switch({ checked, onChange, label, description, disabled, ariaLabel }: { checked: boolean; onChange: (v: boolean) => void; label?: React.ReactNode; description?: React.ReactNode; disabled?: boolean; ariaLabel?: string }) {
  const id = useId();
  // Explicit names so VoiceOver/TalkBack always read what the switch controls.
  const labelId = `${id}-label`, descId = `${id}-desc`;
  return (
    <label htmlFor={id} className={cx('flex cursor-pointer items-start justify-between gap-4 py-1', disabled && 'cursor-not-allowed opacity-60')}>
      {(label || description) && (
        <span className="min-w-0">
          {label && <span id={labelId} className="block text-sm font-medium">{label}</span>}
          {description && <span id={descId} className="mt-0.5 block text-xs text-muted">{description}</span>}
        </span>
      )}
      <button id={id} type="button" role="switch" aria-checked={checked} disabled={disabled} aria-label={ariaLabel} aria-labelledby={!ariaLabel && label ? labelId : undefined} aria-describedby={description ? descId : undefined} onClick={() => onChange(!checked)}
        className={cx('switch relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-300', checked ? 'bg-brand' : 'bg-line')}>
        <span aria-hidden className="switch-knob" />
      </button>
    </label>
  );
}

export function Chips<T extends string>({ options, value, onChange, multi = true, className }: { options: { value: T; label: string; hint?: string }[]; value: T[]; onChange: (v: T[]) => void; multi?: boolean; className?: string }) {
  return (
    <div className={cx('flex flex-wrap gap-2', className)}>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button type="button" key={o.value} title={o.hint} aria-pressed={on} className={cx('chip', on && 'chip-on')}
            onClick={() => onChange(multi ? (on ? value.filter((v) => v !== o.value) : [...value, o.value]) : [o.value])}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Segmented<T extends string>({ options, value, onChange, className, size = 'md' }: { options: { value: T; label: React.ReactNode }[]; value: T; onChange: (v: T) => void; className?: string; size?: 'sm' | 'md' }) {
  return (
    <div className={cx('inline-flex rounded-xl bg-subtle p-1', className)} role="tablist">
      {options.map((o) => (
        <button type="button" role="tab" aria-selected={value === o.value} key={o.value} onClick={() => onChange(o.value)}
          className={cx('flex-1 whitespace-nowrap rounded-lg font-medium transition', size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-[13px]', value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function OptionCards<T extends string>({ options, value, onChange, cols = 1 }: { options: { value: T; label: string; hint?: string }[]; value: T | null | undefined; onChange: (v: T) => void; cols?: 1 | 2 | 3 }) {
  return (
    <div className={cx('grid gap-2', cols === 2 && 'sm:grid-cols-2', cols === 3 && 'sm:grid-cols-3')}>
      {options.map((o) => (
        <button type="button" key={o.value} onClick={() => onChange(o.value)} aria-pressed={value === o.value}
          className={cx('rounded-xl border px-4 py-3 text-left transition', value === o.value ? 'border-ink bg-ink text-white' : 'border-line bg-surface hover:border-faint')}>
          <span className="block text-sm font-medium">{o.label}</span>
          {o.hint && <span className={cx('mt-0.5 block text-xs', value === o.value ? 'text-white/70' : 'text-muted')}>{o.hint}</span>}
        </button>
      ))}
    </div>
  );
}

// ───────── Overlays ─────────
export function Modal({ open, onClose, title, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', h);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open || typeof document === 'undefined') return null;
  const w = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' }[size];
  // Rendered into <body> so it always sits above the floating phone navigation.
  return createPortal(
    <div className="fixed inset-0 z-[55] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cx('relative flex max-h-[92dvh] w-full animate-fade-up flex-col rounded-t-3xl bg-surface shadow-pop sm:rounded-2xl', w)}>
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0 text-base font-semibold">{title}</div>
          <button onClick={onClose} className="btn btn-ghost btn-icon -mr-2" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className={cx('flex-1 overflow-y-auto px-5 py-4', !footer && 'pb-[max(1rem,env(safe-area-inset-bottom))]')}>{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3 safe-bottom">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Confirm({ open, onClose, onConfirm, title, text, confirmLabel = 'Confirm', danger, loading }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; text: React.ReactNode; confirmLabel?: string; danger?: boolean; loading?: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" footer={<><Button onClick={onClose}>Cancel</Button><Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel}</Button></>}>
      <div className="text-sm text-muted">{text}</div>
    </Modal>
  );
}

// ───────── Progress ─────────
export function Ring({ value, max, size = 120, stroke = 10, color = 'rgb(var(--brand))', track = 'rgb(var(--subtle))', children }: { value: number; max: number; size?: number; stroke?: number; color?: string; track?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function Bar({ value, max, tone = 'brand', className }: { value: number; max: number; tone?: 'brand' | 'water' | 'move' | 'score' | 'warn'; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const bg = { brand: 'bg-brand', water: 'bg-water', move: 'bg-move', score: 'bg-score', warn: 'bg-warn' }[tone];
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-subtle', className)}>
      <div className={cx('h-full rounded-full transition-[width] duration-500', bg)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Stat({ label, value, sub, tone }: { label: React.ReactNode; value: React.ReactNode; sub?: React.ReactNode; tone?: 'brand' | 'water' | 'move' | 'score' }) {
  const color = tone ? { brand: 'text-brand', water: 'text-water', move: 'text-move', score: 'text-score' }[tone] : '';
  return (
    <div className="rounded-xl bg-subtle/70 px-3.5 py-3">
      <div className="text-xs text-muted">{label}</div>
      <div className={cx('mt-0.5 text-xl font-semibold tabular tracking-tight', color)}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: React.ReactNode }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="no-scrollbar -mx-4 mb-4 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
      {tabs.map((t) => (
        <button key={t.value} onClick={() => onChange(t.value)} className={cx('relative whitespace-nowrap px-3 pb-2.5 pt-1 text-sm font-medium transition', value === t.value ? 'text-ink' : 'text-muted hover:text-ink')}>
          {t.label}
          {value === t.value && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand" />}
        </button>
      ))}
    </div>
  );
}

export function EstimateTag({ source }: { source?: string | null }) {
  if (!source || source === 'none') return null;
  const map: Record<string, [string, 'warn' | 'brand' | 'neutral' | 'water']> = {
    ai_estimate: ['AI estimate', 'warn'], library_estimate: ['Estimate', 'neutral'], label: ['From label', 'water'], verified: ['Verified', 'brand'], user: ['Entered by you', 'neutral'],
  };
  const [t, tone] = map[source] ?? ['Estimate', 'neutral'];
  return <Badge tone={tone}>{t}</Badge>;
}
