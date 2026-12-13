'use client';
// Shared building blocks for the FuelWell look: selection cards, number wheels, pill buttons,
// thin progress bars, settings rows and food icons. Visual only — no data fetching here.
import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronRight, LoaderCircle } from 'lucide-react';
import { cx, useDisabledReason } from './ui';

// ───────────────────────── Buttons & progress ─────────────────────────

/** Large black pill with a small white arrow — the main "next" action. */
export function PillButton({ children, onClick, disabled, disabledReason, loading, type = 'button', className, arrow = true }: {
  children: React.ReactNode; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void; disabled?: boolean;
  /** With `disabled`: why it can't be pressed yet; a tap shows it instead of doing nothing. */
  disabledReason?: string | null;
  loading?: boolean; type?: 'button' | 'submit'; className?: string; arrow?: boolean;
}) {
  const why = useDisabledReason(!!disabled && !loading, disabledReason);
  return (
    <button type={type} onClick={why.on ? why.props!.onClick : onClick} disabled={why.on ? undefined : disabled || loading}
      aria-disabled={why.on || undefined} aria-describedby={why.on ? why.props!['aria-describedby'] : undefined}
      className={cx('relative flex h-[60px] w-full items-center justify-center rounded-full bg-button text-[17px] font-semibold text-white transition duration-150 active:scale-[0.985] disabled:bg-[#d9d9dc] disabled:text-white aria-disabled:bg-[#d9d9dc] aria-disabled:active:scale-100', className)}>
      {loading ? <LoaderCircle className="h-5 w-5 animate-spin" /> : children}
      {arrow && !loading && (
        <span className="absolute right-2 flex h-11 w-11 items-center justify-center rounded-full bg-white/15"><ArrowRight className="h-5 w-5" /></span>
      )}
      {why.node}
    </button>
  );
}

/** Thin rounded progress bar. `tone` is a Tailwind background class. */
export function Progress({ value, max, tone = 'bg-brand', className, track = 'bg-subtle', label }: { value: number; max: number; tone?: string; className?: string; track?: string; label?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={cx('h-2 overflow-hidden rounded-full', track, className)} role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(value)} aria-label={label}>
      <div className={cx('h-full rounded-full transition-[width] duration-500 ease-out', tone)} style={{ width: `${pct}%` }} />
    </div>
  );
}

// ───────────────────────── Onboarding pieces ─────────────────────────

/** The small original brand symbol: a leaf inside a green circle. */
export function BrandSymbol({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cx('h-10 w-10', className)} aria-hidden="true">
      <circle cx="20" cy="20" r="20" fill="rgb(var(--brand))" />
      <path d="M12 26c0-8 6-14 16-14-0.5 9-6 15-14 15" fill="#fff" />
      <path d="M13 27c3-4 6-7 10-9" stroke="rgb(var(--brand))" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** Brand symbol and a rounded light-gray bubble holding the question. */
export function QuestionBubble({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="flex items-start gap-3">
      <BrandSymbol className="mt-1 h-9 w-9 shrink-0" />
      <div className="min-w-0 flex-1 rounded-[22px] rounded-tl-md bg-subtle px-5 py-4">
        <h1 className="text-[22px] font-bold leading-snug tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-[14px] leading-snug text-muted">{subtitle}</p>}
      </div>
    </div>
  );
}

/** Wide rounded card for single-choice questions. Selected: green border on pale green. */
export function SelectCard({ icon, title, desc, selected, onClick }: { icon?: React.ReactNode; title: string; desc?: string; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={cx('flex w-full items-center gap-4 rounded-[22px] border-2 px-4 py-4 text-left transition duration-150 active:scale-[0.99]',
        selected ? 'border-brand bg-brand-soft' : 'border-line bg-surface hover:border-line-strong')}>
      {icon != null && <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[22px] transition', selected ? 'bg-white' : 'bg-subtle')} aria-hidden="true">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold leading-snug">{title}</span>
        {desc && <span className="mt-0.5 block text-[13px] leading-snug text-muted">{desc}</span>}
      </span>
      <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition', selected ? 'border-brand bg-brand text-white' : 'border-line-strong')}>
        {selected && <Check className="check-pop h-3.5 w-3.5" strokeWidth={3} />}
      </span>
    </button>
  );
}

/**
 * Vertical scrolling number picker. The centred value is large and dark; neighbours shrink and fade.
 * Remount it (via `key`) when the list of values changes, e.g. after switching units.
 */
export function WheelPicker<T extends string | number>({ values, value, onChange, format = (v) => String(v), unit, label, itemHeight = 56 }: {
  values: readonly T[]; value: T; onChange: (v: T) => void; format?: (v: T) => string; unit?: string; label: string; itemHeight?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const start = Math.max(0, values.indexOf(value));
  const [active, setActive] = useState(start);
  const activeRef = useRef(start);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef({ value, onChange, values });
  latest.current = { value, onChange, values };

  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = start * itemHeight;
    return () => window.clearTimeout(timer.current);
    // Mount only: the parent remounts the wheel when the value list changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clamp = (i: number) => Math.max(0, Math.min(values.length - 1, i));
  function onScroll() {
    const el = ref.current;
    if (!el) return;
    const i = clamp(Math.round(el.scrollTop / itemHeight));
    if (i !== activeRef.current) { activeRef.current = i; setActive(i); }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const v = latest.current.values[i];
      if (v !== latest.current.value) latest.current.onChange(v);
    }, 90);
  }
  const goTo = (i: number) => ref.current?.scrollTo({ top: clamp(i) * itemHeight, behavior: 'smooth' });

  return (
    <div className="relative mx-auto w-full max-w-xs select-none" style={{ height: itemHeight * 5 }}>
      <div className="pointer-events-none absolute inset-x-0 rounded-2xl bg-subtle" style={{ top: itemHeight * 2, height: itemHeight }} />
      {unit && <span className="pointer-events-none absolute right-5 z-10 flex items-center text-[16px] font-semibold text-muted" style={{ top: itemHeight * 2, height: itemHeight }}>{unit}</span>}
      <div ref={ref} onScroll={onScroll} tabIndex={0} role="spinbutton" aria-label={label} aria-valuenow={typeof value === 'number' ? value : undefined} aria-valuetext={`${format(value)}${unit ? ` ${unit}` : ''}`}
        onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); goTo(activeRef.current - 1); } if (e.key === 'ArrowDown') { e.preventDefault(); goTo(activeRef.current + 1); } }}
        className="wheel no-scrollbar relative h-full overflow-y-auto rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-brand" style={{ paddingTop: itemHeight * 2, paddingBottom: itemHeight * 2 }}>
        {values.map((v, i) => {
          const d = Math.abs(i - active);
          return (
            <button type="button" tabIndex={-1} key={String(v)} onClick={() => goTo(i)} style={{ height: itemHeight }}
              className="flex w-full items-center justify-center">
              <span className={cx('tabular font-bold tracking-tight transition duration-150', d === 0 ? 'text-ink' : d === 1 ? 'text-ink/35' : 'text-ink/15')}
                style={{ fontSize: 38, transform: `scale(${d === 0 ? 1 : d === 1 ? 0.7 : 0.52})` }}>{format(v)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Pill-shaped two- or three-way switch (units). */
export function UnitSwitch<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="mx-auto flex w-fit rounded-full bg-subtle p-1" role="radiogroup">
      {options.map((o) => (
        <button type="button" role="radio" aria-checked={value === o.value} key={o.value} onClick={() => onChange(o.value)}
          className={cx('rounded-full px-5 py-2 text-[14px] font-semibold transition', value === o.value ? 'bg-white text-ink shadow-card' : 'text-muted')}>{o.label}</button>
      ))}
    </div>
  );
}

// ───────────────────────── Settings rows ─────────────────────────

export function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">{title}</h2>
      <div className="divide-y divide-line overflow-hidden rounded-[24px] bg-surface shadow-card">{children}</div>
    </section>
  );
}

export function SettingsRow({ icon, tone = 'bg-subtle text-ink', title, value, href, onClick, danger, external, chevron = true }: {
  icon: React.ReactNode; tone?: string; title: string; value?: React.ReactNode; href?: string; onClick?: () => void; danger?: boolean; external?: boolean; chevron?: boolean;
}) {
  const inner = (
    <>
      <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-full [&>svg]:h-[18px] [&>svg]:w-[18px]', danger ? 'bg-danger-soft text-danger' : tone)}>{icon}</span>
      <span className={cx('min-w-0 flex-1 truncate text-[16px] font-medium', danger && 'text-danger')}>{title}</span>
      {value != null && <span className="max-w-[45%] truncate text-[15px] text-muted">{value}</span>}
      {chevron && (href || onClick) && <ChevronRight className="h-5 w-5 shrink-0 text-faint" />}
    </>
  );
  const cls = 'flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-subtle/60 active:bg-subtle';
  if (href) return <Link href={href} className={cls} target={external ? '_blank' : undefined}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

// ───────────────────────── Food icons ─────────────────────────

const FOOD_EMOJI: [RegExp, string][] = [
  [/egg|omelet/, '🍳'], [/pancake|waffle/, '🥞'], [/toast|bread|bagel|bun|roll/, '🍞'], [/oat|porridge|cereal|granola|muesli/, '🥣'],
  [/banana/, '🍌'], [/apple/, '🍎'], [/orange|clementine|mandarin/, '🍊'], [/berr|strawberr|blueberr/, '🍓'], [/grape/, '🍇'], [/avocado/, '🥑'],
  [/salad|lettuce|spinach|kale|greens/, '🥗'], [/broccoli|veg/, '🥦'], [/carrot/, '🥕'], [/potato|fries/, '🥔'], [/corn/, '🌽'],
  [/chicken|turkey/, '🍗'], [/steak|beef|lamb|pork|meat/, '🥩'], [/salmon|tuna|fish|shrimp|prawn/, '🐟'], [/sushi/, '🍣'],
  [/rice|biryani|risotto/, '🍚'], [/pasta|spaghetti|noodle|ramen|mac/, '🍝'], [/pizza/, '🍕'], [/burger/, '🍔'], [/sandwich|wrap|sub/, '🥪'],
  [/taco|burrito|quesadilla/, '🌮'], [/soup|stew|curry|chili|dal/, '🍲'], [/yog|yogurt|kefir/, '🥛'], [/milk|latte/, '🥛'], [/cheese/, '🧀'],
  [/coffee|espresso|cappuccino/, '☕'], [/tea/, '🍵'], [/juice/, '🧃'], [/smoothie|shake/, '🥤'], [/water/, '💧'],
  [/nut|almond|peanut|cashew/, '🥜'], [/cookie|biscuit/, '🍪'], [/cake|muffin|brownie/, '🧁'], [/chocolate|candy/, '🍫'], [/ice cream/, '🍨'],
  [/bar\b|protein bar/, '🍫'], [/tofu|bean|lentil|chickpea|hummus/, '🫘'],
];
const CAT_EMOJI: Record<string, string> = { breakfast: '🥣', lunch: '🥪', dinner: '🍽️', snack: '🍎', dessert: '🧁', beverage: '🥤' };
const CAT_TONE: Record<string, string> = { breakfast: 'bg-gold-soft', lunch: 'bg-brand-soft', dinner: 'bg-water-soft', snack: 'bg-move-soft', dessert: 'bg-score-soft', beverage: 'bg-water-soft' };

export function foodEmoji(name: string, category?: string) {
  const n = name.toLowerCase();
  return FOOD_EMOJI.find(([re]) => re.test(n))?.[1] ?? CAT_EMOJI[category ?? ''] ?? '🍽️';
}

/** Round food icon used wherever a meal is listed (consistent size, tinted by meal). */
export function FoodAvatar({ name, category, size = 48, photo }: { name: string; category?: string; size?: number; photo?: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (photo) return <img src={photo} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span className={cx('flex shrink-0 items-center justify-center rounded-full', CAT_TONE[category ?? ''] ?? 'bg-subtle')} style={{ width: size, height: size, fontSize: size * 0.5 }} aria-hidden="true">
      {foodEmoji(name, category)}
    </span>
  );
}
