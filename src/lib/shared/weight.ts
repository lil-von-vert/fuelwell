// Goal-weight safety rules, shared by onboarding, settings and the server.
// Healthy BMI range per WHO: 18.5–24.9. Gradual pace: ~0.5 kg/week to lose, ~0.25 kg/week to gain.

export const LOSE_KG_PER_WEEK = 0.5;
export const GAIN_KG_PER_WEEK = 0.25;

export type Pace = 'slow' | 'optimal' | 'fast';
/** Weekly rates per pace. "Fast" stays within commonly advised adult limits (≤ ~1% of body weight a week). */
export const PACE_KG_PER_WEEK: Record<'lose' | 'gain', Record<Pace, number>> = {
  lose: { slow: 0.25, optimal: 0.5, fast: 0.75 },
  gain: { slow: 0.15, optimal: 0.25, fast: 0.4 },
};
export function weeklyRate(direction: string, pace: Pace = 'optimal') {
  return direction === 'gain' ? PACE_KG_PER_WEEK.gain[pace] : PACE_KG_PER_WEEK.lose[pace];
}
const MAX_GAIN_BMI = 27.5; // allows for muscle gain in athletes

export type GoalCheck = { ok: boolean; message: string; minKg: number | null; maxKg: number | null; weeks: number | null; healthy: [number, number] | null };

export function healthyRange(heightCm: number | null | undefined): [number, number] | null {
  if (!heightCm) return null;
  const m2 = (heightCm / 100) ** 2;
  return [Math.ceil(18.5 * m2 * 10) / 10, Math.floor(24.9 * m2 * 10) / 10];
}

export function checkGoalWeight(o: { direction: string; currentKg: number | null | undefined; heightCm: number | null | undefined; goalKg: number | null | undefined; pace?: Pace }): GoalCheck {
  const LOSE_KG_PER_WEEK = weeklyRate('lose', o.pace);
  const GAIN_KG_PER_WEEK = weeklyRate('gain', o.pace);
  const healthy = healthyRange(o.heightCm);
  const m2 = o.heightCm ? (o.heightCm / 100) ** 2 : null;
  const base = { minKg: null as number | null, maxKg: null as number | null, weeks: null as number | null, healthy };
  if (!o.currentKg) return { ok: false, message: 'Add your current weight first.', ...base };
  if (!o.goalKg) return { ok: false, message: 'Enter your goal weight.', ...base };
  const cur = o.currentKg;
  const goal = o.goalKg;
  if (o.direction === 'lose') {
    const minKg = m2 ? Math.ceil(18.5 * m2 * 10) / 10 : Math.round(cur * 0.75 * 10) / 10;
    if (goal >= cur) return { ok: false, message: 'Your goal should be lower than your current weight.', ...base, minKg };
    if (goal < minKg) return { ok: false, message: 'That goal is below a healthy weight for your height. Please choose a higher goal.', ...base, minKg };
    return { ok: true, message: '', ...base, minKg, weeks: Math.ceil((cur - goal) / LOSE_KG_PER_WEEK) };
  }
  if (o.direction === 'gain') {
    const maxKg = m2 ? Math.floor(MAX_GAIN_BMI * m2 * 10) / 10 : Math.round(cur * 1.25 * 10) / 10;
    if (goal <= cur) return { ok: false, message: 'Your goal should be higher than your current weight.', ...base, maxKg };
    if (goal > maxKg) return { ok: false, message: 'That goal is higher than we can safely plan for. Please choose a lower goal.', ...base, maxKg };
    return { ok: true, message: '', ...base, maxKg, weeks: Math.ceil((goal - cur) / GAIN_KG_PER_WEEK) };
  }
  return { ok: false, message: 'Choose to lose or gain weight first.', ...base };
}
