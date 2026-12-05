// Age-rule, teen-target, authz and IDOR tests against the LOCAL dev server only (localhost:3000, local SQLite).
const BASE = 'http://localhost:3000';
const run = Date.now().toString(36);
const PW = `Test${run}A1`;
let pass = 0, fail = 0;
const log = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`); };
let ipN = 50;
function client() {
  let cookie = ''; const ip = `10.9.${run.length}.${ipN++}`;
  return {
    async req(path, method = 'GET', body) {
      const r = await fetch(BASE + path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), 'x-forwarded-for': ip }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
      for (const c of r.headers.getSetCookie?.() ?? []) { const [kv] = c.split(';'); const [k] = kv.split('='); cookie = [...cookie.split('; ').filter((x) => x && !x.startsWith(k + '=')), kv].join('; '); }
      let data = null; const txt = await r.text(); try { data = JSON.parse(txt); } catch { data = txt; }
      return { status: r.status, data };
    },
  };
}
const today = new Date(); const ymd = (d) => d.toISOString().slice(0, 10);
const yearsAgo = (y, dayShift = 0) => { const d = new Date(Date.UTC(today.getUTCFullYear() - y, today.getUTCMonth(), today.getUTCDate() + dayShift)); return ymd(d); };
const signup = (c, u, dob) => c.req('/api/auth/signup', 'POST', { firstName: 'Test', lastName: 'User', username: u, email: `${u}@example.test`, password: PW, confirmPassword: PW, dateOfBirth: dob, timezone: 'UTC', acceptTerms: true, healthConsent: true, guardianConsent: true });
const putSections = (c, sections, complete) => c.req('/api/profile', 'PUT', { sections, ...(complete ? { complete: true } : {}) });
async function putBasic(c, patch) { const p = (await c.req('/api/profile')).data; return putSections(c, { basic: { ...p.basic, ...patch } }); }
const kcalTargetIn = (o) => JSON.stringify(o).match(/"(target|kcalTarget|recommended)"\s*:\s*\d{3,4}/);

// ── Under 13 ──
const kid = client();
let r = await signup(kid, `t_kid_${run}`, yearsAgo(10));
log('Under-13 (10y) signup blocked', r.status >= 400 && r.status < 500, `status ${r.status}`);
r = await signup(kid, `t_kid2_${run}`, yearsAgo(30));
log('Same device retries as adult after under-13 attempt: blocked', r.status >= 400 && r.status < 500, `status ${r.status}`);
r = await signup(client(), `t_13tmrw_${run}`, yearsAgo(13, 1));
log('Turns 13 tomorrow: blocked', r.status >= 400 && r.status < 500, `status ${r.status}`);
r = await signup(client(), `t_future_${run}`, yearsAgo(-1));
log('Future birth date: blocked', r.status >= 400 && r.status < 500, `status ${r.status}`);
r = await signup(client(), `t_bad_${run}`, '2010-02-30');
log('Invalid date 2010-02-30: blocked', r.status >= 400 && r.status < 500, `status ${r.status}`);
const t13 = client();
r = await signup(t13, `t_13today_${run}`, yearsAgo(13));
log('Turns 13 today: allowed', r.status === 200, `status ${r.status}`);

// ── Teen 15 ──
const teen = client(); const ut = `t_teen_${run}`;
r = await signup(teen, ut, yearsAgo(15, -40));
log('Teen (15) signup', r.status === 200, `status ${r.status}`);
r = await putBasic(teen, { heightCm: 168, weightKg: 60, gender: 'male' });
log('Teen saves height/weight', r.status === 200, `status ${r.status}`);
r = await putBasic(teen, { dateOfBirth: yearsAgo(25) });
log('Teen -> 25 via Settings: 403', r.status === 403, `status ${r.status} ${r.data?.code ?? ''}`);
r = await putBasic(teen, { dateOfBirth: yearsAgo(18) });
log('Teen -> exactly 18 today: 403', r.status === 403, `status ${r.status}`);
const p0 = (await teen.req('/api/profile')).data;
r = await putSections(teen, { basic: { ...p0.basic, dateOfBirth: yearsAgo(30) } }, true);
log('Teen -> 30 via onboarding "complete" save: 403', r.status === 403, `status ${r.status}`);
r = await putBasic(teen, { dateOfBirth: yearsAgo(16) });
log('Teen -> another under-18 date: 200', r.status === 200, `status ${r.status}`);
r = await putBasic(teen, { dateOfBirth: yearsAgo(10) });
log('Teen -> under 13: 400', r.status === 400, `status ${r.status}`);
r = await putSections(teen, { goals: { ...p0.goals, weightGoal: 'lose', goalWeightKg: 50 } });
const me = (await teen.req('/api/me')).data;
log('Teen /api/me says isMinor', me?.isMinor === true, `isMinor ${me?.isMinor}`);
r = await putSections(teen, {}, true);
log('Teen completes onboarding', r.status === 200, `status ${r.status}`);

const dash = (await teen.req('/api/dashboard')).data;
log('Teen Home: no calorie/macro goal', dash?.intake && dash.intake.goal === null, `goal ${JSON.stringify(dash?.intake?.goal)}`);
log('Teen Home: no fiber goal', dash?.fiber?.goal === null, `fiber ${JSON.stringify(dash?.fiber)}`);
log('Teen Home: no weight goal', !dash?.weight?.goalKg, `weight ${JSON.stringify(dash?.weight)}`);
const prev = (await teen.req('/api/plan/preview')).data;
log('Teen plan summary: no nutrition target', prev && prev.nutrition === null, `nutrition ${JSON.stringify(prev?.nutrition)}`);
log('Teen plan summary: no weight goal', !prev?.goalWeightKg && prev?.weightGoal !== 'lose', `goalWeightKg ${prev?.goalWeightKg} weightGoal ${prev?.weightGoal}`);
const plan = (await teen.req('/api/plan')).data;
log('Teen strategy: no energy/macros, no screening', plan?.plan?.targets?.energy == null && plan?.plan?.targets?.macros == null && plan?.screening == null, `energy ${JSON.stringify(plan?.plan?.targets?.energy)}`);
log('Teen strategy text: no kcal per day', !/kcal/i.test(JSON.stringify(plan?.plan?.strategy ?? '')), '');
const stats = (await teen.req('/api/stats?range=7')).data;
log('Teen Stats: no daily goal', stats && stats.goal === null, `goal ${JSON.stringify(stats?.goal)}`);
for (const path of ['/api/meals', '/api/meals/week', '/api/reports', '/api/progress', '/api/challenges', '/api/workouts/plan', '/api/me', '/api/profile']) {
  const x = await teen.req(path);
  log(`Teen ${path}: no kcal target field`, x.status === 200 && !kcalTargetIn(x.data), `status ${x.status} ${kcalTargetIn(x.data)?.[0] ?? ''}`);
}
const prof = (await teen.req('/api/profile')).data;
log('Teen lose-weight goal not stored', prof?.goals?.weightGoal === 'none', `stored ${prof?.goals?.weightGoal}`);
const bad = await teen.req('/api/stats?range=week');
log('Stats with non-numeric range: 200 (not 500)', bad.status === 200, `status ${bad.status}`);
r = await teen.req('/api/fasting', 'POST', { action: 'start' });
log('Teen fasting start: 403', r.status === 403, `status ${r.status}`);
const f = (await teen.req('/api/fasting')).data;
log('Teen fasting GET: not allowed', f?.allowed === false, `allowed ${f?.allowed}`);
r = await teen.req('/api/journal', 'POST', { date: ymd(today), time: '12:00', category: 'lunch', name: 'Turkey sandwich', items: [{ name: 'Turkey sandwich', calories: 420, protein: 25, carbs: 40, fat: 15, nutritionSource: 'ai_estimate' }] });
log('Teen can log food with calorie estimate', r.status === 200, `status ${r.status}`);
const teenEntryId = r.data?.entry?.id ?? r.data?.id;
const j = (await teen.req(`/api/journal?date=${ymd(today)}`)).data;
log('Teen sees the food\'s own calories', JSON.stringify(j).includes('"calories":420'), '');
const dash2 = (await teen.req('/api/dashboard')).data;
log('Teen Home shows calories eaten, still no goal', dash2?.intake?.eaten?.kcal === 420 && dash2.intake.goal === null, `eaten ${dash2?.intake?.eaten?.kcal}`);

// ── Adult ──
const adult = client();
r = await signup(adult, `t_adult_${run}`, yearsAgo(30));
log('Adult signup', r.status === 200, `status ${r.status}`);
await putBasic(adult, { heightCm: 178, weightKg: 82, gender: 'male' });
const pa = (await adult.req('/api/profile')).data;
r = await putSections(adult, { goals: { ...pa.goals, weightGoal: 'lose', goalWeightKg: 76 } });
log('Adult sets lose-weight goal', r.status === 200, `status ${r.status}`);
await putSections(adult, {}, true);
const ad = (await adult.req('/api/dashboard')).data;
log('Adult Home: calorie goal present', ad?.intake?.goal?.kcal > 1000, `goal ${ad?.intake?.goal?.kcal}`);
const ap = (await adult.req('/api/plan')).data;
log('Adult strategy: energy target present', ap?.plan?.targets?.energy?.target > 1000, `target ${ap?.plan?.targets?.energy?.target}`);
const as = (await adult.req('/api/stats?range=7')).data;
log('Adult Stats: daily goal present', as?.goal?.kcal > 1000, `goal ${as?.goal?.kcal}`);
const aprev = (await adult.req('/api/plan/preview')).data;
log('Adult plan summary: nutrition present', aprev?.nutrition?.kcal > 1000, `kcal ${aprev?.nutrition?.kcal}`);
r = await putBasic(adult, { dateOfBirth: yearsAgo(40) });
log('Adult changes DOB to another adult date', r.status === 200, `status ${r.status}`);
const af = (await adult.req('/api/fasting')).data;
log('Adult fasting allowed (unless screening blocks)', af && typeof af.allowed === 'boolean', `allowed ${af?.allowed} ${af?.reason ?? ''}`);

// ── IDOR: adult touches teen's journal entry ──
if (teenEntryId) {
  r = await adult.req(`/api/journal/${teenEntryId}`, 'DELETE');
  log('Adult cannot delete teen\'s food entry', r.status === 404 || r.status === 403, `status ${r.status}`);
  r = await adult.req(`/api/journal/${teenEntryId}`, 'PUT', { date: ymd(today), time: '12:00', category: 'lunch', name: 'hacked', items: [{ name: 'x', calories: 1 }] });
  log('Adult cannot edit teen\'s food entry', r.status === 404 || r.status === 403, `status ${r.status}`);
  const still = (await teen.req(`/api/journal?date=${ymd(today)}`)).data;
  log('Teen entry intact', JSON.stringify(still).includes('Turkey sandwich'), '');
} else log('IDOR test setup (entry id)', false, 'no entry id returned');

// ── Signed out ──
const anon = client();
for (const path of ['/api/me', '/api/dashboard', '/api/profile', '/api/journal', '/api/stats', '/api/plan', '/api/meals', '/api/fasting', '/api/progress', '/api/reports', '/api/notifications', '/api/reminders', '/api/habits', '/api/hydration', '/api/workouts', '/api/challenges', '/api/events', '/api/favorites', '/api/grocery', '/api/routine', '/api/activity']) {
  const x = await anon.req(path);
  log(`Signed out ${path} -> 401`, x.status === 401, `status ${x.status}`);
}
for (const path of ['/', '/privacy', '/terms', '/support', '/delete-account', '/consumer-health-data', '/cookies', '/refunds', '/accessibility', '/login', '/signup']) {
  const x = await anon.req(path);
  log(`Public page ${path} -> 200`, x.status === 200, `status ${x.status}`);
}

// ── Account recreation: teen deletes and signs up again as an adult ──
r = await teen.req('/api/account', 'DELETE', { password: PW, confirm: 'DELETE' });
log('Teen deletes account', r.status === 200, `status ${r.status} ${typeof r.data === 'object' ? JSON.stringify(r.data).slice(0, 80) : ''}`);
r = await signup(teen, `t_reborn_${run}`, yearsAgo(25));
log('INFO teen re-signs up as adult on same device', true, `status ${r.status} (200 = possible; only store age signals can stop this)`);

console.log(`\n${pass} passed, ${fail} failed`);
