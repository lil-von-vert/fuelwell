// Date helpers shared by client and server. Calendar dates are plain
// "YYYY-MM-DD" strings interpreted in the user's own time zone.

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parts(date: Date, tz: string) {
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
  } catch {
    fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
  }
  const p: Record<string, string> = {};
  for (const x of fmt.formatToParts(date)) p[x.type] = x.value;
  return p;
}

/** Today's calendar date in a time zone. */
export function todayIn(tz: string, at: Date = new Date()): string {
  const p = parts(at, tz);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Current wall-clock time "HH:MM" in a time zone. */
export function nowHM(tz: string, at: Date = new Date()): string {
  const p = parts(at, tz);
  return `${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
}

export function toDate(d: string): Date {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

export function fromDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: string, n: number): string {
  const x = toDate(d);
  x.setUTCDate(x.getUTCDate() + n);
  return fromDate(x);
}

export function weekdayOf(d: string): number {
  return toDate(d).getUTCDay();
}

/** Monday of the week containing d. */
export function weekStartOf(d: string): string {
  const wd = weekdayOf(d);
  return addDays(d, wd === 0 ? -6 : 1 - wd);
}

export function monthStartOf(d: string): string {
  return d.slice(0, 8) + '01';
}

export function dateRange(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86400000);
}

/** The date someone born on `dob` turns 13 ("YYYY-MM-DD"); sign-up stays blocked on a device until then. */
export function ageGateUntil(dob: string): string {
  return `${Number(dob.slice(0, 4)) + 13}${dob.slice(4, 10)}`;
}

export function ageOn(dob: Date | string, on: string): number {
  const b = typeof dob === 'string' ? dob.slice(0, 10) : fromDate(dob);
  const [by, bm, bd] = b.split('-').map(Number);
  const [y, m, d] = on.split('-').map(Number);
  let age = y - by;
  if (m < bm || (m === bm && d < bd)) age--;
  return age;
}

export function hmToMin(hm?: string | null): number | null {
  if (!hm || !/^\d{1,2}:\d{2}$/.test(hm)) return null;
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

export function minToHm(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function fmtTime(hm?: string | null): string {
  const m = hmToMin(hm);
  if (m === null) return '';
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const ap = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${ap}`;
}

export function fmtDate(d: string, style: 'short' | 'long' | 'weekday' | 'day' = 'short'): string {
  const x = toDate(d);
  const opts: Intl.DateTimeFormatOptions =
    style === 'long'
      ? { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }
      : style === 'weekday'
        ? { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' }
        : style === 'day'
          ? { weekday: 'short', day: 'numeric', timeZone: 'UTC' }
          : { month: 'short', day: 'numeric', timeZone: 'UTC' };
  return x.toLocaleDateString('en-US', opts);
}

export function relativeDay(d: string, today: string): string {
  const diff = daysBetween(today, d);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  return fmtDate(d, 'weekday');
}

/** True for a real calendar date in YYYY-MM-DD form (rejects e.g. 2010-02-30). */
export function isRealDate(d: string): boolean {
  const t = Date.parse(d + 'T00:00:00Z');
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === d;
}
