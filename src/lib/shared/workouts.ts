// Workout library for the picker. MET values come from the 2011 Compendium of Physical Activities
// (Ainsworth et al.), the standard research table for estimating calories burned. Estimates only.

export type WorkoutGroup = 'gym' | 'cardio' | 'combat' | 'sports' | 'mind' | 'everyday';
export type WorkoutDef = { name: string; met: number; icon: string; group: WorkoutGroup; keywords?: string };

export const WORKOUT_GROUPS: { key: WorkoutGroup; label: string; tone: string }[] = [
  { key: 'gym', label: 'Gym & strength', tone: 'bg-move-soft' },
  { key: 'cardio', label: 'Cardio', tone: 'bg-water-soft' },
  { key: 'combat', label: 'Martial arts & combat', tone: 'bg-danger-soft' },
  { key: 'sports', label: 'Sports', tone: 'bg-gold-soft' },
  { key: 'mind', label: 'Mind & body', tone: 'bg-score-soft' },
  { key: 'everyday', label: 'Everyday activity', tone: 'bg-brand-soft' },
];

const w = (group: WorkoutGroup, name: string, met: number, icon: string, keywords?: string): WorkoutDef => ({ name, met, icon, group, keywords });

export const WORKOUTS: WorkoutDef[] = [
  w('gym', 'Weightlifting — moderate', 3.5, '🏋️', 'gym weights lifting strength training resistance'),
  w('gym', 'Weightlifting — heavy', 6.0, '🏋️', 'gym weights powerlifting bodybuilding strength training'),
  w('gym', 'Calisthenics — moderate', 3.8, '🤸', 'push-ups sit-ups pull-ups bodyweight home workout'),
  w('gym', 'Calisthenics — vigorous', 8.0, '🤸', 'push-ups pull-ups jumping jacks bodyweight home workout'),
  w('gym', 'Circuit training', 8.0, '🔁', 'kettlebell crossfit conditioning'),
  w('gym', 'HIIT', 8.0, '🔥', 'interval tabata conditioning'),
  w('gym', 'Rowing machine', 6.0, '🚣', 'erg rower'),
  w('gym', 'Stationary bike', 6.8, '🚲', 'spin cycling indoor exercise bike'),
  w('gym', 'Elliptical', 5.0, '🏃', 'cross trainer'),
  w('gym', 'Stair climber', 9.0, '🪜', 'stairmaster step machine'),
  w('gym', 'Jump rope', 11.8, '🪢', 'skipping'),

  w('cardio', 'Walking — easy', 3.0, '🚶', 'walk stroll'),
  w('cardio', 'Walking — brisk', 4.3, '🚶', 'walk power walking'),
  w('cardio', 'Hiking', 6.0, '🥾', 'trail'),
  w('cardio', 'Running — easy pace', 8.3, '🏃', 'run jog jogging 12 min mile'),
  w('cardio', 'Running — moderate pace', 9.8, '🏃', 'run 10 min mile'),
  w('cardio', 'Running — fast pace', 11.0, '🏃', 'run sprint 8.5 min mile'),
  w('cardio', 'Cycling — easy', 4.0, '🚴', 'bike biking bicycle leisure'),
  w('cardio', 'Cycling — moderate', 8.0, '🚴', 'bike biking bicycle road'),
  w('cardio', 'Mountain biking', 8.5, '🚵', 'bike trail mtb'),
  w('cardio', 'Swimming — easy', 6.0, '🏊', 'swim pool leisure'),
  w('cardio', 'Swimming laps — hard', 9.8, '🏊', 'swim pool freestyle'),
  w('cardio', 'Dance / Zumba', 7.3, '💃', 'dancing aerobics'),
  w('cardio', 'Ice skating', 7.0, '⛸️', 'skate'),
  w('cardio', 'Inline skating', 7.5, '🛼', 'rollerblading roller skating'),
  w('cardio', 'Skiing — downhill', 5.3, '⛷️', 'ski snow'),

  w('combat', 'Taekwondo', 5.3, '🥋', 'tkd martial arts class practice kicks'),
  w('combat', 'Martial arts sparring', 10.3, '🥋', 'taekwondo karate judo sparring fight'),
  w('combat', 'Karate', 5.3, '🥋', 'martial arts class practice'),
  w('combat', 'Judo / jiu-jitsu', 5.3, '🥋', 'bjj grappling martial arts'),
  w('combat', 'Kickboxing', 10.3, '🥊', 'muay thai martial arts'),
  w('combat', 'MMA training', 10.3, '🥊', 'mixed martial arts fight'),
  w('combat', 'Wrestling', 6.0, '🤼', 'grappling'),
  w('combat', 'Boxing — sparring', 7.8, '🥊', 'fight'),
  w('combat', 'Boxing — punching bag', 5.5, '🥊', 'heavy bag'),

  w('sports', 'Basketball', 6.5, '🏀', 'shooting hoops practice'),
  w('sports', 'Basketball — game', 8.0, '🏀', 'match'),
  w('sports', 'Soccer', 7.0, '⚽', 'football practice casual'),
  w('sports', 'Soccer — game', 10.0, '⚽', 'football match competitive'),
  w('sports', 'Football', 8.0, '🏈', 'american football flag touch'),
  w('sports', 'Baseball / softball', 5.0, '⚾', ''),
  w('sports', 'Volleyball — casual', 3.0, '🏐', ''),
  w('sports', 'Volleyball — game', 6.0, '🏐', 'competitive practice'),
  w('sports', 'Tennis', 7.3, '🎾', 'racquet'),
  w('sports', 'Badminton', 5.5, '🏸', 'racquet'),
  w('sports', 'Table tennis', 4.0, '🏓', 'ping pong'),
  w('sports', 'Golf (walking)', 4.3, '⛳', ''),
  w('sports', 'Ice hockey', 8.0, '🏒', 'hockey'),
  w('sports', 'Lacrosse', 8.0, '🥍', ''),
  w('sports', 'Rugby', 8.3, '🏉', ''),
  w('sports', 'Track — sprints & hurdles', 10.0, '🏃', 'track and field athletics'),
  w('sports', 'Ultimate frisbee', 8.0, '🥏', 'disc'),
  w('sports', 'Gymnastics', 3.8, '🤸', ''),
  w('sports', 'Cheerleading', 6.0, '📣', 'cheer'),
  w('sports', 'Rock climbing', 5.8, '🧗', 'bouldering climbing wall'),
  w('sports', 'Skateboarding', 5.0, '🛹', 'skate'),
  w('sports', 'Surfing', 3.0, '🏄', ''),
  w('sports', 'Kayaking', 5.0, '🛶', 'canoe paddling'),
  w('sports', 'Horseback riding', 5.5, '🏇', 'horse'),

  w('mind', 'Yoga', 2.5, '🧘', 'hatha'),
  w('mind', 'Power yoga', 4.0, '🧘', 'vinyasa'),
  w('mind', 'Pilates', 3.0, '🧘', ''),
  w('mind', 'Stretching', 2.3, '🙆', 'mobility flexibility'),
  w('mind', 'Tai chi', 3.0, '☯️', ''),

  w('everyday', 'Yard work', 3.8, '🌱', 'gardening mowing raking'),
  w('everyday', 'Shoveling snow', 5.3, '❄️', 'shovel'),
  w('everyday', 'House cleaning', 3.3, '🧹', 'chores'),
  w('everyday', 'Walking the dog', 3.0, '🐕', 'dog walk'),
  w('everyday', 'Climbing stairs', 4.0, '🪜', 'steps'),
];

const BY_NAME = new Map(WORKOUTS.map((d) => [d.name.toLowerCase(), d]));

/** The library entry for a saved workout type, if it came from the library. */
export function findWorkout(type: string) {
  return BY_NAME.get(type.trim().toLowerCase()) ?? null;
}

/** An emoji for any workout type, including older free-text types. */
export function workoutIcon(type: string) {
  const hit = findWorkout(type);
  if (hit) return hit.icon;
  const t = type.toLowerCase();
  return /run|jog|sprint/.test(t) ? '🏃' : /cycl|bike/.test(t) ? '🚴' : /swim/.test(t) ? '🏊' : /hiit|interval|circuit|condition/.test(t) ? '🔥'
    : /walk/.test(t) ? '🚶' : /hike/.test(t) ? '🥾' : /yoga|stretch|mobility|pilates/.test(t) ? '🧘' : /box|kick|mma/.test(t) ? '🥊'
    : /wrestl/.test(t) ? '🤼' : /martial|taekwondo|karate|judo/.test(t) ? '🥋' : /sport|soccer|football|basket|tennis/.test(t) ? '⚽'
    : /strength|weight|lift|gym/.test(t) ? '🏋️' : '💪';
}

/** Background tone for a workout's icon circle. */
export function workoutTone(type: string) {
  const hit = findWorkout(type);
  return WORKOUT_GROUPS.find((g) => g.key === hit?.group)?.tone ?? 'bg-subtle';
}

/** Case-insensitive search over names, groups and keywords. */
export function searchWorkouts(query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return WORKOUTS;
  return WORKOUTS.filter((d) => {
    const hay = `${d.name} ${WORKOUT_GROUPS.find((g) => g.key === d.group)?.label ?? ''} ${d.keywords ?? ''}`.toLowerCase();
    return words.every((x) => hay.includes(x));
  });
}
