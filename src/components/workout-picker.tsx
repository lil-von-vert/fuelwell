'use client';
// Workout picker: search, recent workouts and a library, then a duration sheet and a "burned" pop-up.
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Flame, Pencil, Plus, X } from 'lucide-react';
import { api, changed } from '@/lib/client';
import { NumberInput, cx } from './ui';
import { useToast } from './toast';
import { kcalPerMin, workoutKcal } from '@/lib/shared/burn';
import { WORKOUT_GROUPS, WORKOUTS, searchWorkouts, workoutIcon, workoutTone } from '@/lib/shared/workouts';
import { addDays } from '@/lib/shared/dates';

type Recent = { type: string; durationMin: number };
type Pick = { type: string; min: number | null; custom: boolean };
type Banner = { type: string; kcal: number; min: number; showCal: boolean };

const PRESETS = [15, 30, 60];
const pickFor = (type: string, min: number) => ({ type, min, custom: !PRESETS.includes(min) });

function Icon({ type, size = 48 }: { type: string; size?: number }) {
  return (
    <span className={cx('flex shrink-0 items-center justify-center rounded-full', workoutTone(type))} style={{ width: size, height: size, fontSize: size * 0.5 }} aria-hidden>
      {workoutIcon(type)}
    </span>
  );
}

function Row({ type, sub, onPick }: { type: string; sub: React.ReactNode; onPick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onPick} className="flex w-full items-center gap-3 py-2.5 text-left transition active:opacity-70">
        <Icon type={type} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold">{type}</span>
          <span className="flex items-center gap-1 text-[13px] text-muted tabular">{sub}</span>
        </span>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-subtle" aria-hidden><Plus className="h-5 w-5" /></span>
      </button>
    </li>
  );
}

export function AddWorkoutModal({ open, onClose, kg, today, initialType, initialMin }: { open: boolean; onClose: () => void; kg: number; today: string; initialType?: string; initialMin?: number }) {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [recents, setRecents] = useState<Recent[] | null>(null);
  const [showCal, setShowCal] = useState(true);
  const [pick, setPick] = useState<Pick | null>(null);
  const [direct, setDirect] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<Banner | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setDirect(!!initialType);
    setPick(initialType ? pickFor(initialType, initialMin ?? 30) : null);
    api<{ logs: Recent[] }>(`/api/workouts?start=${addDays(today, -90)}&end=${today}`).then((r) => {
      const seen = new Set<string>();
      setRecents(r.logs.filter((l) => !seen.has(l.type.toLowerCase()) && seen.add(l.type.toLowerCase())).slice(0, 6).map((l) => ({ type: l.type, durationMin: l.durationMin })));
    }).catch(() => setRecents([]));
    api<{ showCalories: boolean }>('/api/prefs').then((p) => setShowCal(p.showCalories)).catch(() => {});
  }, [open, today, initialType, initialMin]);

  // Back from the duration sheet goes to the list, unless the sheet was opened straight from a plan card.
  const back = useCallback(() => { if (pick && !direct) setPick(null); else onClose(); }, [pick, direct, onClose]);

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && back();
    window.addEventListener('keydown', h);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = prev; };
  }, [open, back]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 3500);
    return () => clearTimeout(t);
  }, [banner]);

  async function save() {
    if (!pick) return;
    const min = pick.min;
    if (!min || min < 1 || min > 900) return toast.error('Add how many minutes (1–900).');
    setBusy(true);
    try {
      const r = await api<{ notice: string | null }>('/api/workouts', { body: { date: today, type: pick.type, durationMin: Math.round(min) } });
      setBanner({ type: pick.type, kcal: workoutKcal(pick.type, Math.round(min), kg), min: Math.round(min), showCal });
      if (r.notice) toast.info(r.notice);
      changed();
      onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }

  const bannerEl = banner && typeof document !== 'undefined' && createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),12px)] z-[70] flex justify-center px-4">
      <div role="status" className="pointer-events-auto flex w-full max-w-sm animate-fade-up items-center gap-3 rounded-full bg-[#202020] py-2 pl-2 pr-5 text-white shadow-pop">
        <Icon type={banner.type} size={44} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-bold tabular">{banner.showCal ? `≈ ${banner.kcal.toLocaleString()} kcal burned` : `${banner.min} min of ${banner.type}`}</span>
          <span className="block text-[13px] text-white/60">Workout logged</span>
        </span>
        <Flame className="h-6 w-6 shrink-0 text-gold" aria-hidden />
      </div>
    </div>,
    document.body,
  );

  if (!open || typeof document === 'undefined') return bannerEl || null;

  const q = query.trim();
  const results = q ? searchWorkouts(q) : WORKOUTS;
  const custom = q.slice(0, 60);
  const perMin = (type: string) => (showCal ? `≈ ${kcalPerMin(type, kg)} kcal / min` : WORKOUT_GROUPS.find((g) => WORKOUTS.find((w) => w.name === type)?.group === g.key)?.label ?? '');

  return (
    <>
      {bannerEl}
      {createPortal(
        <div className={cx('fixed inset-0 z-[55] flex justify-center sm:items-center sm:p-4', !direct && 'bg-black/40')} role="dialog" aria-modal="true" aria-label="Log a workout">
          {!direct && (
            <div className="relative flex h-full w-full animate-fade-up flex-col overflow-hidden bg-surface pt-[env(safe-area-inset-top)] sm:h-[85dvh] sm:max-w-lg sm:rounded-[28px]">
              <div className="px-5 pt-4">
                <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full bg-subtle"><X className="h-6 w-6" /></button>
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search workout" aria-label="Search workouts" enterKeyHint="search"
                  className="mt-5 w-full bg-transparent text-[26px] font-bold tracking-tight outline-none placeholder:text-faint" />
              </div>
              <div className="flex-1 overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                {!q && !!recents?.length && (
                  <section className="mt-4">
                    <h3 className="text-[14px] font-semibold text-muted">Recents</h3>
                    <ul className="mt-1">
                      {recents.map((r) => <Row key={r.type} type={r.type} sub={<><Pencil className="h-3.5 w-3.5" aria-hidden />{r.durationMin} min</>} onPick={() => setPick(pickFor(r.type, r.durationMin))} />)}
                    </ul>
                  </section>
                )}
                {q ? (
                  <section className="mt-4">
                    {results.length > 0 && <ul>{results.map((w) => <Row key={w.name} type={w.name} sub={perMin(w.name)} onPick={() => setPick(pickFor(w.name, 30))} />)}</ul>}
                    <button type="button" onClick={() => setPick(pickFor(custom, 30))} className="mt-3 w-full rounded-2xl border-2 border-dashed border-line px-4 py-4 text-left text-[15px]">
                      {results.length ? 'Can’t find it? ' : 'No match. '}Log <b>“{custom}”</b> as your own workout
                    </button>
                  </section>
                ) : WORKOUT_GROUPS.map((g) => (
                  <section key={g.key} className="mt-5">
                    <h3 className="text-[14px] font-semibold text-muted">{g.label}</h3>
                    <ul className="mt-1">{WORKOUTS.filter((w) => w.group === g.key).map((w) => <Row key={w.name} type={w.name} sub={perMin(w.name)} onPick={() => setPick(pickFor(w.name, 30))} />)}</ul>
                  </section>
                ))}
                <Link href="/activity?log=1" onClick={onClose} className="mt-6 block text-center text-[14px] font-semibold text-brand-ink">Log sets, reps and weights instead</Link>
                {showCal && <p className="mt-3 text-center text-[12px] text-faint">Calories are estimates based on your weight and the activity.</p>}
              </div>
            </div>
          )}
          {pick && (
            <div className="fixed inset-0 z-[56] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={back}>
              <div role="dialog" aria-modal="true" aria-label={`Log ${pick.type}`} onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-md animate-fade-up rounded-t-[28px] bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 shadow-pop sm:rounded-[28px]">
                <button type="button" onClick={back} aria-label={direct ? 'Close' : 'Back to workouts'} className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-subtle"><X className="h-6 w-6" /></button>
                <div className="flex flex-col items-center text-center">
                  <Icon type={pick.type} size={84} />
                  <p className="mt-3 text-[22px] font-bold leading-tight">{pick.type}</p>
                  {showCal && <p className="mt-1 text-[14px] text-muted tabular">≈ {kcalPerMin(pick.type, kg)} kcal / min</p>}
                </div>
                <div className="mt-5 grid grid-cols-4 gap-2" role="group" aria-label="How long">
                  {PRESETS.map((n) => {
                    const on = !pick.custom && pick.min === n;
                    return <button key={n} type="button" aria-pressed={on} onClick={() => setPick({ ...pick, min: n, custom: false })} className={cx('h-11 rounded-full text-[15px] font-semibold ring-1 transition', on ? 'bg-button text-white ring-button' : 'bg-surface ring-line hover:bg-subtle')}>{n} min</button>;
                  })}
                  <button type="button" aria-pressed={pick.custom} onClick={() => setPick({ ...pick, custom: true })} className={cx('h-11 rounded-full text-[15px] font-semibold ring-1 transition', pick.custom ? 'bg-button text-white ring-button' : 'bg-surface ring-line hover:bg-subtle')}>Custom</button>
                </div>
                {pick.custom && (
                  <div className="relative mt-3">
                    <NumberInput aria-label="Minutes" value={pick.min} onChange={(n) => setPick({ ...pick, min: n })} min={1} max={900} autoFocus
                      className="h-12 pr-14 text-lg font-semibold" onKeyDown={(e) => { if (e.key === 'Enter') save(); }} />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted">min</span>
                  </div>
                )}
                {showCal && pick.min != null && pick.min > 0 && <p className="mt-3 text-center text-[14px] text-muted tabular">About <b className="text-ink">{workoutKcal(pick.type, Math.round(pick.min), kg).toLocaleString()} kcal</b> for {Math.round(pick.min)} min</p>}
                <button type="button" onClick={save} disabled={busy || !pick.min || pick.min < 1}
                  className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-button text-[16px] font-semibold text-white transition active:scale-[0.99] disabled:opacity-40">
                  <Check className="h-5 w-5" aria-hidden />{busy ? 'Saving…' : 'Log workout'}
                </button>
              </div>
            </div>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
