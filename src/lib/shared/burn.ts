// Estimated calories burned in a workout (MET × body weight × hours). An estimate only.
import { findWorkout } from './workouts';

/** MET for a workout: the library value when it came from the picker, else a rough value by type. */
export function metFor(type: string, effort?: number | null) {
  const t = type.toLowerCase();
  const lib = findWorkout(type);
  const base = lib ? lib.met : /run|jog/.test(t) ? 9.8 : /cycl|bike/.test(t) ? 7.5 : /swim/.test(t) ? 8 : /hiit|interval|circuit/.test(t) ? 8 : /walk|hike/.test(t) ? 3.8
    : /yoga|stretch|mobility|pilates/.test(t) ? 2.8 : /sport|soccer|football|basket|tennis|martial|box|wrestl|taekwondo|karate|judo/.test(t) ? 7 : /strength|weight|lift|gym/.test(t) ? 5 : 5;
  return effort ? base * (0.7 + effort * 0.06) : base;
}

export function workoutKcal(type: string, minutes: number, kg: number, effort?: number | null) {
  return Math.round(metFor(type, effort) * kg * (minutes / 60));
}

/** Calories per minute for a workout type, to one decimal place. */
export function kcalPerMin(type: string, kg: number) {
  return Math.round(metFor(type) * kg / 6) / 10;
}

/** Simple choices for the quick "Add workout" sheet (values match the full workout log's types). */
export const QUICK_WORKOUTS = [
  { label: 'Walk', value: 'Walking' }, { label: 'Run', value: 'Running' }, { label: 'Bike', value: 'Cycling' },
  { label: 'Strength', value: 'Strength training' }, { label: 'Sports', value: 'Team sport' }, { label: 'Martial arts', value: 'Martial arts' },
  { label: 'Swim', value: 'Swimming' }, { label: 'HIIT', value: 'HIIT / conditioning' }, { label: 'Yoga', value: 'Yoga' }, { label: 'Mobility', value: 'Mobility / stretching' }, { label: 'Other', value: 'Other' },
] as const;
