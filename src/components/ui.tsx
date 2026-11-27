'use client';
import clsx from 'clsx';
import { createContext, forwardRef, useContext, useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { LoaderCircle, X, Eye, EyeOff } from 'lucide-react';

export const cx = clsx;

// ───────── Buttons ─────────
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg' | 'icon'; loading?: boolean };
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ variant = 'secondary', size = 'md', loading, className, children, disabled, ...p }, ref) {
  return (
    <button ref={ref} className={cx('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', size === 'lg' && 'btn-lg', size === 'icon' && 'btn-icon', className)} disabled={disabled || loading} {...p}>
      {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});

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

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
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
        className={cx('relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors', checked ? 'bg-brand' : 'bg-line')}>
        <span className={cx('inline-block h-5 w-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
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
