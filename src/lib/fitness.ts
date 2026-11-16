import 'server-only';
import { db, parseJson } from './db';
import type { UserCtx } from './context';
import { addDays, weekStartOf } from './shared/dates';
import { MARTIAL_ARTS, TEAM_SPORTS } from './shared/options';

type Equip = 'none' | 'dumbbells' | 'barbell' | 'bands' | 'machines' | 'full_gym' | 'treadmill' | 'bike' | 'pullup_bar';
type Pattern = 'squat' | 'hinge' | 'push' | 'pull' | 'lunge' | 'vpush' | 'core' | 'carry' | 'cardio' | 'mobility';

type Ex = { id: string; name: string; pattern: Pattern; equip: Equip[]; muscles: string[]; level: 1 | 2 | 3; how: string; safety: string; avoid: string[] };

const E: Ex[] = [
  { id: 'goblet-squat', name: 'Goblet squat', pattern: 'squat', equip: ['dumbbells', 'full_gym'], muscles: ['Quads', 'Glutes', 'Core'], level: 1, how: 'Hold a dumbbell at your chest, sit hips back and down between your heels, then drive up.', safety: 'Keep knees tracking over toes and chest tall; stop above any painful depth.', avoid: ['knee'] },
  { id: 'bw-squat', name: 'Bodyweight squat', pattern: 'squat', equip: ['none'], muscles: ['Quads', 'Glutes'], level: 1, how: 'Feet shoulder-width, sit back and down, then stand tall.', safety: 'Use a box or chair behind you to control depth.', avoid: ['knee'] },
  { id: 'back-squat', name: 'Barbell back squat', pattern: 'squat', equip: ['barbell', 'full_gym'], muscles: ['Quads', 'Glutes', 'Back'], level: 3, how: 'Bar on upper back, brace, squat to a controlled depth and drive up.', safety: 'Use safety pins/spotter; leave 1–2 reps in reserve.', avoid: ['knee', 'back'] },
  { id: 'leg-press', name: 'Leg press', pattern: 'squat', equip: ['machines', 'full_gym'], muscles: ['Quads', 'Glutes'], level: 1, how: 'Feet mid-platform, lower until knees reach ~90°, press back up.', safety: 'Don’t lock knees out hard at the top.', avoid: ['knee'] },
  { id: 'glute-bridge', name: 'Glute bridge', pattern: 'hinge', equip: ['none', 'bands'], muscles: ['Glutes', 'Hamstrings'], level: 1, how: 'Lie on your back, feet flat, squeeze glutes and lift hips; pause and lower.', safety: 'Drive through heels; avoid arching the lower back.', avoid: [] },
  { id: 'db-rdl', name: 'Dumbbell Romanian deadlift', pattern: 'hinge', equip: ['dumbbells', 'full_gym'], muscles: ['Hamstrings', 'Glutes', 'Back'], level: 2, how: 'Soft knees, push hips back sliding dumbbells down your thighs, then stand.', safety: 'Keep a neutral spine; only go as low as you can without rounding.', avoid: ['back'] },
  { id: 'trap-deadlift', name: 'Barbell deadlift', pattern: 'hinge', equip: ['barbell', 'full_gym'], muscles: ['Glutes', 'Hamstrings', 'Back'], level: 3, how: 'Brace, grip the bar, push the floor away and stand tall.', safety: 'Technique first — use moderate loads and reset each rep.', avoid: ['back'] },
  { id: 'band-pull-through', name: 'Band hip hinge', pattern: 'hinge', equip: ['bands'], muscles: ['Glutes', 'Hamstrings'], level: 1, how: 'Band anchored low behind you, hinge at hips and snap hips forward.', safety: 'Move slowly and keep your back flat.', avoid: [] },
  { id: 'pushup', name: 'Push-up (incline if needed)', pattern: 'push', equip: ['none'], muscles: ['Chest', 'Triceps', 'Shoulders'], level: 1, how: 'Hands under shoulders, body in a straight line, lower chest and press up. Use a bench to make it easier.', safety: 'Keep elbows ~45° from the body.', avoid: ['shoulder', 'wrist'] },
  { id: 'db-bench', name: 'Dumbbell bench press', pattern: 'push', equip: ['dumbbells', 'full_gym'], muscles: ['Chest', 'Triceps'], level: 2, how: 'Lie on a bench, press dumbbells up over your chest, lower with control.', safety: 'Use a spotter or lighter weights near failure.', avoid: ['shoulder'] },
  { id: 'chest-press', name: 'Machine chest press', pattern: 'push', equip: ['machines', 'full_gym'], muscles: ['Chest', 'Triceps'], level: 1, how: 'Adjust the seat so handles are mid-chest; press and return slowly.', safety: 'Keep shoulder blades back against the pad.', avoid: ['shoulder'] },
  { id: 'band-press', name: 'Band chest press', pattern: 'push', equip: ['bands'], muscles: ['Chest', 'Triceps'], level: 1, how: 'Anchor band behind you at chest height, press forward and return.', safety: 'Check the band for tears before use.', avoid: ['shoulder'] },
  { id: 'db-row', name: 'One-arm dumbbell row', pattern: 'pull', equip: ['dumbbells', 'full_gym'], muscles: ['Upper back', 'Lats', 'Biceps'], level: 1, how: 'Hand and knee on a bench, pull the dumbbell to your hip, lower slowly.', safety: 'Keep your back flat and avoid twisting.', avoid: [] },
  { id: 'band-row', name: 'Band row', pattern: 'pull', equip: ['bands'], muscles: ['Upper back', 'Biceps'], level: 1, how: 'Anchor band at chest height, pull elbows back, squeeze shoulder blades.', safety: 'Control the return.', avoid: [] },
  { id: 'lat-pulldown', name: 'Lat pulldown', pattern: 'pull', equip: ['machines', 'full_gym'], muscles: ['Lats', 'Biceps'], level: 1, how: 'Pull the bar to your upper chest, then let it rise with control.', safety: 'Don’t pull behind the neck.', avoid: ['shoulder'] },
  { id: 'pullup', name: 'Pull-up / assisted pull-up', pattern: 'pull', equip: ['pullup_bar', 'full_gym'], muscles: ['Lats', 'Biceps'], level: 2, how: 'Hang, pull your chest toward the bar, lower fully. Use a band for assistance.', safety: 'Avoid kipping; build up gradually.', avoid: ['shoulder'] },
  { id: 'towel-row', name: 'Table / doorway row', pattern: 'pull', equip: ['none'], muscles: ['Upper back', 'Biceps'], level: 1, how: 'Lie under a sturdy table, grip the edge and pull your chest up.', safety: 'Only use furniture that cannot tip.', avoid: [] },
  { id: 'split-squat', name: 'Split squat', pattern: 'lunge', equip: ['none', 'dumbbells', 'full_gym'], muscles: ['Quads', 'Glutes'], level: 1, how: 'Staggered stance, lower the back knee toward the floor, press up through the front foot.', safety: 'Hold a wall for balance if needed.', avoid: ['knee'] },
  { id: 'step-up', name: 'Step-up', pattern: 'lunge', equip: ['none', 'dumbbells', 'full_gym'], muscles: ['Quads', 'Glutes'], level: 1, how: 'Step onto a sturdy box or stair, stand tall, step down with control.', safety: 'Use a low step to start.', avoid: ['knee', 'ankle'] },
  { id: 'db-shoulder-press', name: 'Dumbbell shoulder press', pattern: 'vpush', equip: ['dumbbells', 'full_gym'], muscles: ['Shoulders', 'Triceps'], level: 1, how: 'Seated or standing, press dumbbells overhead and lower to shoulder height.', safety: 'Brace your core; don’t arch your back.', avoid: ['shoulder'] },
  { id: 'pike-pushup', name: 'Pike push-up', pattern: 'vpush', equip: ['none'], muscles: ['Shoulders', 'Triceps'], level: 2, how: 'Hips high in an inverted V, bend elbows to lower your head toward the floor, press up.', safety: 'Start with a small range of motion.', avoid: ['shoulder', 'wrist'] },
  { id: 'band-press-overhead', name: 'Band overhead press', pattern: 'vpush', equip: ['bands'], muscles: ['Shoulders'], level: 1, how: 'Stand on the band, press handles overhead.', safety: 'Keep ribs down.', avoid: ['shoulder'] },
  { id: 'plank', name: 'Front plank', pattern: 'core', equip: ['none'], muscles: ['Core'], level: 1, how: 'Forearms under shoulders, body straight, breathe steadily. Hold 20–45 s.', safety: 'Drop to knees if your lower back sags.', avoid: [] },
  { id: 'dead-bug', name: 'Dead bug', pattern: 'core', equip: ['none'], muscles: ['Core'], level: 1, how: 'On your back, arms up, knees at 90°, slowly extend opposite arm and leg.', safety: 'Keep lower back pressed into the floor.', avoid: [] },
  { id: 'side-plank', name: 'Side plank', pattern: 'core', equip: ['none'], muscles: ['Obliques', 'Core'], level: 1, how: 'On one forearm, lift hips into a straight line. Hold 15–30 s each side.', safety: 'Bend the bottom knee to make it easier.', avoid: ['shoulder'] },
  { id: 'farmer-carry', name: 'Farmer’s carry', pattern: 'carry', equip: ['dumbbells', 'full_gym'], muscles: ['Grip', 'Core', 'Traps'], level: 1, how: 'Hold heavy dumbbells at your sides and walk tall for 30–40 m.', safety: 'Set weights down with a flat back.', avoid: ['back'] },
  { id: 'bear-crawl', name: 'Bear crawl', pattern: 'carry', equip: ['none'], muscles: ['Core', 'Shoulders'], level: 2, how: 'Hands and toes, knees hovering, crawl forward and back for 20–30 s.', safety: 'Move slowly and keep hips low.', avoid: ['wrist', 'shoulder'] },
];

const MOBILITY = [
  { name: 'Cat–cow', how: 'On hands and knees, alternate rounding and arching your spine slowly.', dose: '8 slow reps' },
  { name: 'World’s greatest stretch', how: 'Lunge, place the same-side hand inside your front foot, rotate the other arm to the sky.', dose: '5 per side' },
  { name: 'Hip flexor stretch', how: 'Half-kneeling, tuck your pelvis and shift forward gently.', dose: '30–45 s per side' },
  { name: 'Hamstring stretch', how: 'Lying down, loop a towel around your foot and raise the straight leg.', dose: '30–45 s per side' },
  { name: 'Thoracic rotations', how: 'Side-lying with knees bent, open the top arm across your body.', dose: '8 per side' },
  { name: 'Child’s pose breathing', how: 'Knees wide, sit back toward heels, breathe slowly into your back.', dose: '60 s' },
  { name: 'Ankle rocks', how: 'Half-kneeling, drive the front knee over the toes keeping the heel down.', dose: '10 per side' },
];

export type PlannedExercise = { name: string; sets?: number; reps?: string; rest?: string; how: string; safety?: string; muscles: string[]; equipment: string };
export type PlannedWorkout = {
  date: string; weekday: number; kind: 'strength' | 'cardio' | 'conditioning' | 'sport' | 'mobility' | 'rest';
  title: string; duration: number; difficulty: 'Easy' | 'Moderate' | 'Challenging'; time: string | null; focus: string[];
  equipment: string[]; exercises: PlannedExercise[]; notes: string[];
};

const equipLabel = (e: Equip[]) => (e.includes('none') ? 'Bodyweight' : e.map((x) => x.replace('_', ' ')).join(' / '));

function available(ctx: UserCtx): Set<Equip> {
  const s = new Set<Equip>(['none']);
  for (const e of ctx.equipment) s.add(e as Equip);
  if (s.has('full_gym')) ['dumbbells', 'barbell', 'machines', 'treadmill', 'bike', 'pullup_bar', 'bands'].forEach((x) => s.add(x as Equip));
  return s;
}

function injuryTags(ctx: UserCtx): string[] {
  const t = (ctx.health.injuries ?? '').toLowerCase();
  return ['knee', 'back', 'shoulder', 'wrist', 'ankle', 'hip', 'neck'].filter((k) => t.includes(k) || (k === 'back' && /spine|lumbar|disc/.test(t)));
}

function pick(ctx: UserCtx, pattern: Pattern, avoidIds: Set<string>, variant: number): Ex | null {
  const eq = available(ctx);
  const inj = injuryTags(ctx);
  const maxLevel = ctx.isMinor ? (ctx.athleteLevel === 'advanced' ? 2 : 1) : ctx.athleteLevel === 'beginner' ? 2 : 3;
  const options = E.filter((x) => x.pattern === pattern && x.level <= maxLevel && x.equip.some((q) => eq.has(q)) && !x.avoid.some((a) => inj.includes(a)) && !avoidIds.has(x.id));
  if (!options.length) return null;
  // Prefer equipment-loaded options over bodyweight when equipment exists.
  options.sort((a, b) => (b.equip.includes('none') ? 0 : 1) - (a.equip.includes('none') ? 0 : 1) || b.level - a.level);
  return options[variant % options.length];
}

function dose(ctx: UserCtx, minutes: number) {
  const lvl = ctx.athleteLevel;
  const sets = minutes <= 30 ? 2 : lvl === 'advanced' && !ctx.isMinor ? 4 : 3;
  const reps = ctx.isMinor ? '10–15' : lvl === 'beginner' ? '10–12' : lvl === 'intermediate' ? '8–12' : '6–10';
  const rest = lvl === 'advanced' && !ctx.isMinor ? '90–120 s' : '60–90 s';
  return { sets, reps, rest };
}

function strengthSession(ctx: UserCtx, variant: number, minutes: number): Omit<PlannedWorkout, 'date' | 'weekday' | 'time'> {
  const patterns: Pattern[] = variant % 2 === 0 ? ['squat', 'push', 'hinge', 'pull', 'core', 'carry'] : ['lunge', 'vpush', 'hinge', 'pull', 'core', 'core'];
  const count = minutes <= 30 ? 4 : minutes <= 45 ? 5 : 6;
  const used = new Set<string>();
  const d = dose(ctx, minutes);
  const ex: PlannedExercise[] = [];
  for (const p of patterns) {
    if (ex.length >= count) break;
    const x = pick(ctx, p, used, variant);
    if (!x) continue;
    used.add(x.id);
    const isCore = p === 'core' || p === 'carry';
    ex.push({ name: x.name, sets: isCore ? Math.max(2, d.sets - 1) : d.sets, reps: isCore ? (x.id.includes('plank') ? '20–45 s' : x.id === 'farmer-carry' ? '30–40 m' : '8–10 per side') : d.reps, rest: isCore ? '45–60 s' : d.rest, how: x.how, safety: x.safety, muscles: x.muscles, equipment: equipLabel(x.equip) });
  }
  const notes = ['Warm up for 5–8 minutes (easy cardio + dynamic stretches) before your first set.', 'Choose a weight that leaves 2–3 good reps “in the tank”. Increase gradually when all sets feel controlled.'];
  if (ctx.isMinor) notes.push('Focus on technique with light-to-moderate loads. Train with a qualified coach or supervising adult when using barbells.');
  const inj = injuryTags(ctx);
  if (inj.length) notes.push(`Exercises that commonly stress your ${inj.join(', ')} were swapped out. Stop any movement that causes pain and check with a physiotherapist or doctor.`);
  return {
    kind: 'strength', title: variant % 2 === 0 ? 'Full-body strength A' : 'Full-body strength B', duration: minutes, difficulty: ctx.athleteLevel === 'advanced' ? 'Challenging' : 'Moderate',
    focus: [...new Set(ex.flatMap((e) => e.muscles))].slice(0, 5), equipment: [...new Set(ex.map((e) => e.equipment))], exercises: ex, notes,
  };
}

function cardioSession(ctx: UserCtx, minutes: number, intervals: boolean): Omit<PlannedWorkout, 'date' | 'weekday' | 'time'> {
  const eq = available(ctx);
  const inj = injuryTags(ctx);
  const lowImpact = inj.includes('knee') || inj.includes('ankle') || inj.includes('hip');
  const mode = ctx.runs && !lowImpact ? 'Run' : eq.has('bike') ? 'Bike' : ctx.sports.includes('Swimming') ? 'Swim' : ctx.sports.includes('Cycling') ? 'Ride' : eq.has('treadmill') && !lowImpact ? 'Treadmill' : 'Brisk walk';
  const main = Math.max(10, minutes - 10);
  const ex: PlannedExercise[] = [{ name: 'Warm-up', how: `Easy ${mode.toLowerCase()} building to a comfortable pace.`, reps: '5 min', muscles: ['Heart & lungs'], equipment: mode }];
  if (intervals && !(ctx.athleteLevel === 'beginner' && ctx.isMinor)) {
    const rounds = Math.max(4, Math.min(8, Math.floor(main / 4)));
    ex.push({ name: `${mode} intervals`, sets: rounds, reps: ctx.athleteLevel === 'beginner' ? '1 min brisk / 2 min easy' : '2 min hard / 2 min easy', how: 'Hard = you can speak only a few words. Easy = fully recover your breathing.', muscles: ['Heart & lungs', 'Legs'], equipment: mode, safety: 'Skip the hard efforts if you feel unwell, dizzy or in pain.' });
  } else {
    ex.push({ name: `Steady ${mode.toLowerCase()}`, reps: `${main} min`, how: 'Conversational pace — you could chat in full sentences (zone 2).', muscles: ['Heart & lungs', 'Legs'], equipment: mode });
  }
  ex.push({ name: 'Cool-down & stretch', reps: '5 min', how: 'Easy movement, then calf, hip flexor and hamstring stretches.', muscles: ['Recovery'], equipment: 'None' });
  return {
    kind: intervals ? 'conditioning' : 'cardio', title: intervals ? `${mode} intervals` : `Easy ${mode.toLowerCase()}`, duration: minutes,
    difficulty: intervals ? 'Challenging' : 'Easy', focus: ['Cardiovascular fitness'], equipment: [mode], exercises: ex,
    notes: ['Bring water; on hot days drink before you feel thirsty.', lowImpact ? 'Low-impact option chosen because of the injury you listed.' : 'Build total weekly time by no more than ~10% per week.'],
  };
}

function mobilitySession(minutes: number, rest = false): Omit<PlannedWorkout, 'date' | 'weekday' | 'time'> {
  const n = minutes <= 15 ? 4 : 6;
  return {
    kind: rest ? 'rest' : 'mobility', title: rest ? 'Rest & light movement' : 'Mobility & recovery', duration: minutes, difficulty: 'Easy',
    focus: ['Flexibility', 'Recovery'], equipment: ['None'],
    exercises: [
      ...(rest ? [{ name: 'Easy walk', reps: '15–30 min (optional)', how: 'Relaxed pace, ideally outdoors.', muscles: ['Recovery'], equipment: 'None' }] : []),
      ...MOBILITY.slice(0, n).map((m) => ({ name: m.name, reps: m.dose, how: m.how, muscles: ['Mobility'], equipment: 'None' })),
    ],
    notes: rest ? ['Rest days are when your body adapts and gets stronger. Prioritise sleep and regular meals.'] : ['Move slowly and breathe — stretching should feel like gentle tension, never pain.'],
  };
}

function sportSession(ctx: UserCtx, label: string, minutes: number): Omit<PlannedWorkout, 'date' | 'weekday' | 'time'> {
  const martial = MARTIAL_ARTS.some((m) => label.toLowerCase().includes(m.toLowerCase())) || /jiu|bjj|mma|box|wrestl|taekwondo|karate|judo|muay/i.test(label);
  const team = TEAM_SPORTS.some((m) => label.toLowerCase().includes(m.toLowerCase()));
  return {
    kind: 'sport', title: label, duration: minutes, difficulty: 'Moderate', focus: [martial ? 'Skill, conditioning & grip' : team ? 'Skill, speed & teamwork' : 'Sport practice'], equipment: ['As required by your sport'],
    exercises: [
      { name: 'Dynamic warm-up', reps: '8–10 min', how: 'Leg swings, hip openers, arm circles, light skipping or shadow drills.', muscles: ['Full body'], equipment: 'None' },
      { name: `${label} session`, reps: `${Math.max(20, minutes - 15)} min`, how: 'Follow your coach or class plan. Stay hydrated between rounds/drills.', muscles: ['Full body'], equipment: 'Sport' },
      { name: 'Cool-down', reps: '5 min', how: 'Easy movement and stretching for hips, shoulders and neck.', muscles: ['Recovery'], equipment: 'None' },
    ],
    notes: [martial ? 'Tap early and often in grappling; wear a mouthguard for striking.' : 'Have water and a snack available for longer sessions.', 'Eat a carbohydrate-rich snack 1–3 hours before practice.'],
  };
}

const DEFAULT_DAYS: Record<number, number[]> = { 1: [3], 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 6], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6] };

export function buildWeek(ctx: UserCtx, weekStart: string): PlannedWorkout[] {
  const count = Math.max(0, Math.min(7, ctx.exerciseDays ?? 3));
  const trainingDays = new Set(ctx.schedule.exerciseDays.length ? ctx.schedule.exerciseDays : DEFAULT_DAYS[count] ?? []);
  const sportDays = new Map<number, { label: string; start: string; end: string }>();
  for (const c of ctx.schedule.commitments) if (c.kind === 'sport' || c.kind === 'training') for (const d of c.days) sportDays.set(d, c);
  const minutes = Math.max(15, Math.min(ctx.exerciseTimeAvail || 45, 120));
  const g = ctx.goals;
  const wantsStrength = g.includes('strength') || g.includes('muscle') || ctx.liftsWeights || g.includes('performance');
  const wantsCardio = g.includes('endurance') || g.includes('cardio') || ctx.runs || ctx.doesCardio;
  const wantsMobility = g.includes('flexibility') || g.includes('recovery') || ctx.sports.includes('Yoga') || ctx.sports.includes('Pilates');

  const plan: PlannedWorkout[] = [];
  let strengthCount = 0;
  let lastKind = '';
  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStart, i);
    const weekday = (i + 1) % 7; // weekStart is Monday
    const sport = sportDays.get(weekday);
    let w: Omit<PlannedWorkout, 'date' | 'weekday' | 'time'>;
    let time: string | null = ctx.schedule.exerciseTime;
    if (sport) {
      const dur = Math.max(30, minutesBetween(sport.start, sport.end) || minutes);
      w = sportSession(ctx, sport.label, dur);
      time = sport.start;
    } else if (trainingDays.has(weekday)) {
      const maxStrength = wantsStrength ? (wantsCardio ? 2 : 3) : wantsCardio ? 1 : 2;
      if (strengthCount < maxStrength && lastKind !== 'strength') {
        w = strengthSession(ctx, strengthCount, minutes);
        strengthCount++;
      } else if (wantsMobility && lastKind !== 'mobility' && strengthCount >= 1 && !wantsCardio) {
        w = mobilitySession(Math.min(minutes, 30));
      } else {
        w = cardioSession(ctx, minutes, wantsCardio && lastKind !== 'conditioning' && plan.filter((p) => p.kind === 'conditioning').length < (ctx.athleteLevel === 'beginner' ? 0 : 1));
      }
    } else {
      w = wantsMobility && lastKind !== 'mobility' && lastKind !== 'rest' ? mobilitySession(20) : mobilitySession(15, true);
      time = null;
    }
    lastKind = w.kind;
    plan.push({ ...w, date, weekday, time });
  }
  return plan;
}

function minutesBetween(a?: string, b?: string) {
  if (!a || !b) return 0;
  const [ah, am] = a.split(':').map(Number);
  const [bh, bm] = b.split(':').map(Number);
  return bh * 60 + bm - (ah * 60 + am);
}

export async function getWeekPlan(ctx: UserCtx, anyDate: string, regenerate = false) {
  const weekStart = weekStartOf(anyDate);
  const existing = await db.workoutPlan.findUnique({ where: { userId_weekStart: { userId: ctx.userId, weekStart } } });
  if (existing && !regenerate) return { weekStart, days: parseJson<PlannedWorkout[]>(existing.plan, []) };
  const days = buildWeek(ctx, weekStart);
  await db.workoutPlan.upsert({
    where: { userId_weekStart: { userId: ctx.userId, weekStart } },
    create: { userId: ctx.userId, weekStart, plan: JSON.stringify(days) },
    update: { plan: JSON.stringify(days) },
  });
  return { weekStart, days };
}

/** Planned training minutes for a date (for hydration goals). */
export async function plannedMinutes(ctx: UserCtx, date: string) {
  const { days } = await getWeekPlan(ctx, date);
  const d = days.find((x) => x.date === date);
  return d && d.kind !== 'rest' && d.kind !== 'mobility' ? d.duration : 0;
}
