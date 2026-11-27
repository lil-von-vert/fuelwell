'use client';
import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Activity, ArrowLeft, Bell, BookOpen, CalendarClock, Download, Droplet, FileText, Globe, HeartPulse, Info, KeyRound, LayoutGrid, LogOut, MessageSquare,
  Palette, Plug, Ruler, Salad, Shield, ShieldCheck, Sparkles, Star, Target, Trash2, User, UtensilsCrossed, Flame,
} from 'lucide-react';
import { api, changed, go as navigate, IS_NATIVE, useApi } from '@/lib/client';
import { Button, ErrorBox, Field, Input, Loading, Modal, Notice, NumberInput, PasswordInput, Switch, Textarea, cx } from '@/components/ui';
import { SelectCard, SettingsGroup, SettingsRow, UnitSwitch } from '@/components/kit';
import { AthleticSection, BasicSection, FoodSection, GoalsSection, HealthSection, MealsSection, ScheduleSection, validateSection, type DietStyle, type ProfileData } from '@/components/profile-sections';
import { RemindersPanel } from '@/components/reminders-panel';
import { AiConsentText } from '@/components/ai-consent';
import { ExportDataLink } from '@/components/export-data';
import { PasswordRules, passwordOk } from '@/components/password-rules';
import { ageOn } from '@/lib/shared/dates';
import { fmtWater, mlTo, toMl, WATER_UNIT_LABEL } from '@/lib/shared/units';
import { useToast } from '@/components/toast';

const VERSION = '1.0.0';
const EDITORS = { basic: 'Profile', health: 'Health & allergies', food: 'Food preferences', meals: 'Meal habits', schedule: 'Daily schedule', athletic: 'Activity & equipment', goals: 'Goals & water' } as const;
type EditorKey = keyof typeof EDITORS;
type PageKey = EditorKey | 'account' | 'notifications' | 'privacy';
const TITLES: Record<PageKey, string> = { ...EDITORS, account: 'Username, email & password', notifications: 'Notifications', privacy: 'Data & privacy' };

const DIETS: { value: DietStyle; icon: string; title: string; adultOnly?: boolean }[] = [
  { value: 'balanced', icon: '🥗', title: 'Balanced' }, { value: 'vegetarian', icon: '🥦', title: 'Vegetarian' }, { value: 'vegan', icon: '🌱', title: 'Vegan' },
  { value: 'paleo', icon: '🍖', title: 'Paleo' }, { value: 'keto', icon: '🥑', title: 'Ketogenic', adultOnly: true },
  { value: 'high_protein', icon: '🍗', title: 'High Protein' }, { value: 'low_carb', icon: '🥩', title: 'Low Carb', adultOnly: true },
];
const DEFAULT_MEATS = ['chicken', 'turkey', 'beef', 'fish', 'salmon', 'tuna'];
const CARDS: { key: string; label: string }[] = [
  { key: 'water', label: 'Hydration' }, { key: 'activity', label: 'Activity' }, { key: 'fasting', label: 'Fasting' }, { key: 'score', label: 'Nutrition score' },
  { key: 'fiber', label: 'Fiber' }, { key: 'workout', label: 'Workout recommendation' }, { key: 'week', label: 'Weekly overview' }, { key: 'recovery', label: 'Recovery & mobility' },
  { key: 'achievements', label: 'Recent achievements' }, { key: 'progress', label: 'Personal progress' },
];
type Prefs = { hiddenCards: string[]; showCalories: boolean };
type Sheet = 'units' | 'diet' | 'dashboard' | 'language' | 'theme' | 'rate' | 'sources' | 'delete' | null;

function SettingsInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const page = sp.get('section') as PageKey | null;
  const [data, setData] = useState<ProfileData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const prefs = useApi<Prefs>('/api/prefs');
  // Only show "Connected apps" when there is something the user can actually connect.
  const integrations = useApi<{ providers: unknown[] }>('/api/integrations');
  const [sheet, setSheet] = useState<Sheet>(null);
  const toast = useToast();

  useEffect(() => { api<ProfileData>('/api/profile').then(setData).catch((e) => setError(e.message)); }, []);
  useEffect(() => { if (typeof window !== 'undefined' && window.location.hash === '#dashboard') setSheet('dashboard'); }, []);
  const isMinor = useMemo(() => (data ? ageOn(data.basic.dateOfBirth, new Date().toISOString().slice(0, 10)) < 18 : false), [data]);

  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  if (page && page in TITLES) return <SubPage page={page} data={data} isMinor={isMinor} onSaved={setData} />;

  async function saveSection<K extends keyof ProfileData>(k: K, v: ProfileData[K], ok: string) {
    try {
      const r = await api<{ profile: ProfileData }>('/api/profile', { method: 'PUT', body: { sections: { [k]: v } } });
      setData(r.profile); toast.success(ok); changed(); setSheet(null);
    } catch (e) { toast.error((e as Error).message); }
  }
  async function savePrefs(p: Partial<Prefs>) {
    try { const r = await api<Prefs>('/api/prefs', { method: 'PUT', body: p }); prefs.setData(r); changed(); } catch (e) { toast.error((e as Error).message); }
  }
  async function logout() {
    try { await api('/api/auth/logout', { method: 'POST' }); } finally { navigate('/login', { replace: true }); }
  }

  const b = data.basic;
  const go = (k: PageKey) => router.push(`/settings?section=${k}`);
  const diet = DIETS.find((x) => x.value === (data.food.dietStyle ?? 'balanced'))?.title ?? 'Balanced';
  const goal = isMinor ? 'Healthy habits' : ({ lose: 'Lose', maintain: 'Maintain', gain: 'Gain' } as Record<string, string>)[data.goals.weightGoal] ?? 'Eat well';
  const pace = data.goals.goalPace ? ` · ${data.goals.goalPace[0].toUpperCase()}${data.goals.goalPace.slice(1)}` : '';
  const hidden = prefs.data?.hiddenCards.length ?? 0;

  return (
    <div className="mx-auto max-w-2xl pb-6">
      <header className="flex items-center gap-3">
        <Link href="/dashboard" aria-label="Back to Home" className="flex h-11 w-11 items-center justify-center rounded-full bg-surface shadow-card md:hidden"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="text-[30px] font-bold tracking-tight">Settings</h1>
      </header>

      <Link href="/settings?section=basic" className="mt-5 flex items-center gap-3 rounded-[24px] bg-surface p-4 shadow-card transition hover:bg-white">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand text-[19px] font-bold text-white">{(b.firstName[0] ?? '').toUpperCase()}{(b.lastName[0] ?? '').toUpperCase()}</span>
        <span className="min-w-0 flex-1"><span className="block truncate text-[18px] font-semibold">{b.firstName} {b.lastName}</span><span className="block truncate text-[14px] text-muted">@{data.account.username}</span></span>
        <span className="text-[14px] font-semibold text-brand-ink">Edit</span>
      </Link>

      <SettingsGroup title="App">
        <SettingsRow icon={<User />} tone="bg-brand-soft text-brand-ink" title="Name & profile" value={`${b.firstName} ${b.lastName}`} onClick={() => go('basic')} />
        <SettingsRow icon={<Ruler />} tone="bg-water-soft text-water" title="Units" value={`${b.weightUnit} · ${b.measurementSystem === 'imperial' ? 'ft/in' : 'cm'} · ${WATER_UNIT_LABEL[b.waterUnit]}`} onClick={() => setSheet('units')} />
        <SettingsRow icon={<Bell />} tone="bg-gold-soft text-[#a77a00]" title="Notifications" onClick={() => go('notifications')} />
        <SettingsRow icon={<Globe />} tone="bg-subtle text-ink" title="Language" value="English" onClick={() => setSheet('language')} />
        <SettingsRow icon={<Palette />} tone="bg-score-soft text-score" title="Theme" value="Light" onClick={() => setSheet('theme')} />
        <div id="dashboard" className="scroll-mt-6"><SettingsRow icon={<LayoutGrid />} tone="bg-move-soft text-move" title="Home screen cards" value={prefs.data ? (hidden ? `${CARDS.length - hidden} of ${CARDS.length} shown` : 'All shown') : '…'} onClick={() => setSheet('dashboard')} /></div>
      </SettingsGroup>

      <SettingsGroup title="Nutrition">
        <SettingsRow icon={<Salad />} tone="bg-brand-soft text-brand-ink" title="Diet style" value={diet} onClick={() => setSheet('diet')} />
        <SettingsRow icon={<Target />} tone="bg-brand-soft text-brand-ink" title="Goal & pace" value={`${goal}${isMinor ? '' : pace}`} onClick={() => go('goals')} />
        <SettingsRow icon={<Droplet />} tone="bg-water-soft text-water" title="Water goal" value={data.goals.hydrationGoalMl ? fmtWater(data.goals.hydrationGoalMl, b.waterUnit) : 'Automatic'} onClick={() => go('goals')} />
        <SettingsRow icon={<HeartPulse />} tone="bg-danger-soft text-danger" title="Allergies & health" value={data.health.allergies.length ? `${data.health.allergies.length} allerg${data.health.allergies.length === 1 ? 'y' : 'ies'}` : 'None'} onClick={() => go('health')} />
        <SettingsRow icon={<UtensilsCrossed />} tone="bg-gold-soft text-[#a77a00]" title="Foods you like" onClick={() => go('food')} />
        <SettingsRow icon={<BookOpen />} tone="bg-subtle text-ink" title="Meal habits" value={`${data.meals.mealsPerDay} meals a day`} onClick={() => go('meals')} />
        <div className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-carbs/15 text-carbs"><Flame className="h-[18px] w-[18px]" /></span>
          <div className="min-w-0 flex-1"><Switch label={<span className="text-[16px]">Show calories on Home</span>} checked={prefs.data?.showCalories ?? true} disabled={!prefs.data} onChange={(v) => savePrefs({ showCalories: v })} /></div>
        </div>
      </SettingsGroup>

      <SettingsGroup title="Activity">
        <SettingsRow icon={<Activity />} tone="bg-move-soft text-move" title="Activity & equipment" value={({ sedentary: 'Not active', light: 'Lightly active', moderate: 'Moderately active', active: 'Highly active', very_active: 'Very active' } as Record<string, string>)[data.athletic.activityLevel] ?? data.athletic.activityLevel} onClick={() => go('athletic')} />
        <SettingsRow icon={<CalendarClock />} tone="bg-score-soft text-score" title="Daily schedule" value={`Wake ${data.schedule.wakeTime}`} onClick={() => go('schedule')} />
        {/* Fitbit sign-in is a website flow; the phone apps will use Apple Health / Health Connect instead. */}
        {!IS_NATIVE && !!integrations.data?.providers.length && <SettingsRow icon={<Plug />} tone="bg-subtle text-ink" title="Connected apps" href="/integrations" />}
      </SettingsGroup>

      <SettingsGroup title="Account">
        <SettingsRow icon={<KeyRound />} tone="bg-subtle text-ink" title="Username, email & password" value={`@${data.account.username}`} onClick={() => go('account')} />
        <SettingsRow icon={<ShieldCheck />} tone="bg-brand-soft text-brand-ink" title="Data & privacy" onClick={() => go('privacy')} />
        <ExportDataLink className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 transition hover:bg-subtle/60">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-water-soft text-water"><Download className="h-[18px] w-[18px]" /></span>
          <span className="flex-1 text-[16px] font-medium">Download my data</span><span className="text-[15px] text-muted">JSON</span>
        </ExportDataLink>
      </SettingsGroup>

      <SettingsGroup title="Support">
        <SettingsRow icon={<MessageSquare />} tone="bg-brand-soft text-brand-ink" title="Send feedback" href="/support" />
        <SettingsRow icon={<Star />} tone="bg-gold-soft text-[#a77a00]" title="Rate FuelWell" onClick={() => setSheet('rate')} />
        <SettingsRow icon={<Shield />} tone="bg-subtle text-ink" title="Privacy policy" href="/privacy" />
        <SettingsRow icon={<FileText />} tone="bg-subtle text-ink" title="Terms of use" href="/terms" />
        <SettingsRow icon={<Info />} tone="bg-subtle text-ink" title="Nutrition sources" onClick={() => setSheet('sources')} />
        <SettingsRow icon={<Info />} tone="bg-subtle text-ink" title="Version" value={VERSION} />
      </SettingsGroup>

      <div className="mt-6 space-y-3">
        <button onClick={logout} className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-surface text-[16px] font-semibold shadow-card hover:bg-white"><LogOut className="h-5 w-5" />Log out</button>
        <button onClick={() => setSheet('delete')} className="flex h-14 w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold text-danger hover:bg-danger-soft"><Trash2 className="h-5 w-5" />Delete account</button>
      </div>

      <UnitsSheet open={sheet === 'units'} onClose={() => setSheet(null)} basic={b} onSave={(v) => saveSection('basic', v, 'Units updated')} />
      <DietSheet open={sheet === 'diet'} onClose={() => setSheet(null)} food={data.food} isMinor={isMinor} onSave={(v) => saveSection('food', v, 'Diet style saved — your targets and meal plan were updated.')} />
      <DashboardSheet open={sheet === 'dashboard'} onClose={() => setSheet(null)} prefs={prefs.data} onSave={savePrefs} />
      <Modal open={sheet === 'language'} onClose={() => setSheet(null)} title="Language" size="sm">
        <p className="text-[15px] text-muted">FuelWell is in English for now. More languages are planned — the app follows your device’s date and number format already.</p>
      </Modal>
      <Modal open={sheet === 'theme'} onClose={() => setSheet(null)} title="Theme" size="sm">
        <p className="text-[15px] text-muted">FuelWell uses a light theme. A dark theme isn’t available yet.</p>
      </Modal>
      <RateSheet open={sheet === 'rate'} onClose={() => setSheet(null)} name={`${b.firstName} ${b.lastName}`.trim()} email={data.account.email} />
      <Modal open={sheet === 'sources'} onClose={() => setSheet(null)} title="Where the numbers come from">
        <ul className="space-y-3 text-[14px] leading-relaxed text-muted">
          <li><b className="text-ink">Meal plan recipes:</b> calculated from typical USDA FoodData Central values for the listed amounts.</li>
          <li><b className="text-ink">Barcodes:</b> label data from Open Food Facts, a free crowd-sourced database. Only the barcode number is sent.</li>
          <li><b className="text-ink">Describe or scan a meal:</b> AI estimates. They’re marked “AI estimate” and you can edit every number.</li>
          <li><b className="text-ink">Numbers you type:</b> marked “Entered by you”.</li>
          <li><b className="text-ink">Targets:</b> energy from the Mifflin-St Jeor equation and your activity level; under 18 a healthy-growth amount is shown instead of a deficit.</li>
          <li><b className="text-ink">Calories burned:</b> estimated from MET values for each activity, your weight and minutes.</li>
        </ul>
        <p className="mt-4 rounded-2xl bg-subtle p-3 text-[13px] text-muted">All values are estimates for general wellness, not medical advice. Check with a doctor or registered dietitian for medical nutrition needs.</p>
      </Modal>
      <DeleteSheet open={sheet === 'delete'} onClose={() => setSheet(null)} />
    </div>
  );
}
export default function SettingsPage() { return <Suspense fallback={<Loading />}><SettingsInner /></Suspense>; }

// ───────────────────────── sub-pages ─────────────────────────

function SubPage({ page, data: initial, isMinor, onSaved }: { page: PageKey; data: ProfileData; isMinor: boolean; onSaved: (p: ProfileData) => void }) {
  const [data, setData] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const editable = page in EDITORS;
  const section = page as EditorKey;
  const dirty = editable && JSON.stringify(data[section]) !== JSON.stringify(saved[section]);
  const upd = <K extends keyof ProfileData>(k: K) => (v: ProfileData[K]) => setData({ ...data, [k]: v });

  async function save() {
    const err = validateSection(section, data);
    if (err) return toast.error(err);
    setSaving(true);
    try {
      const r = await api<{ profile: ProfileData }>('/api/profile', { method: 'PUT', body: { sections: { [section]: data[section] } } });
      setData(r.profile); setSaved(r.profile); onSaved(r.profile);
      toast.success(section === 'basic' ? 'Profile saved' : 'Saved — your meal plan, workouts and reminders were updated to match.');
      changed();
    } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <header className="flex items-center gap-3">
        <Link href="/settings" aria-label="Back to Settings" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface shadow-card"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="text-[24px] font-bold leading-tight tracking-tight">{TITLES[page]}</h1>
      </header>
      <div className="mt-5">
        {editable && (
          <div className="rounded-[24px] bg-surface p-4 shadow-card sm:p-6">
            {page === 'basic' && <BasicSection value={data.basic} onChange={upd('basic')} />}
            {page === 'health' && <HealthSection value={data.health} onChange={upd('health')} />}
            {page === 'food' && <FoodSection value={data.food} onChange={upd('food')} />}
            {page === 'meals' && <MealsSection value={data.meals} onChange={upd('meals')} />}
            {page === 'schedule' && <ScheduleSection value={data.schedule} onChange={upd('schedule')} />}
            {page === 'athletic' && <AthleticSection value={data.athletic} onChange={upd('athletic')} />}
            {page === 'goals' && <>
              <GoalsSection value={data.goals} onChange={upd('goals')} isMinor={isMinor} basic={data.basic} conditions={data.health.conditions} />
              <div className="mt-6 rounded-2xl bg-subtle p-4">
                <p className="flex items-center gap-2 text-[15px] font-semibold"><Droplet className="h-4 w-4 text-water" />Daily water goal</p>
                <p className="mt-1 text-[13px] text-muted">Leave empty for the personal goal worked out from your age, size and training. Set your own if a clinician gave you a number.</p>
                <div className="mt-2 flex items-center gap-2">
                  <div className="w-36"><NumberInput placeholder="Automatic" value={data.goals.hydrationGoalMl ? Math.round(mlTo(data.goals.hydrationGoalMl, data.basic.waterUnit) * 10) / 10 : null} onChange={(n) => upd('goals')({ ...data.goals, hydrationGoalMl: n ? toMl(n, data.basic.waterUnit) : null })} /></div>
                  <span className="text-[14px] text-muted">{WATER_UNIT_LABEL[data.basic.waterUnit]}</span>
                </div>
              </div>
            </>}
            <div className="sticky bottom-[calc(100px+env(safe-area-inset-bottom))] z-10 -mx-1 mt-6 flex items-center justify-end gap-2 rounded-full bg-surface/95 p-2 pl-4 shadow-pop ring-1 ring-line backdrop-blur md:bottom-4">
              {dirty && <span className="mr-auto text-[13px] text-warn">Unsaved changes</span>}
              <Button onClick={() => setData(saved)} disabled={!dirty}>Discard</Button>
              <Button variant="primary" loading={saving} disabled={!dirty} onClick={save}>Save changes</Button>
            </div>
          </div>
        )}
        {page === 'account' && <AccountSection profile={data} onChanged={(p) => { setData(p); setSaved(p); onSaved(p); }} />}
        {page === 'notifications' && <RemindersPanel />}
        {page === 'privacy' && <PrivacySection />}
      </div>
    </div>
  );
}

// ───────────────────────── sheets ─────────────────────────

function UnitsSheet({ open, onClose, basic, onSave }: { open: boolean; onClose: () => void; basic: ProfileData['basic']; onSave: (v: ProfileData['basic']) => Promise<void> }) {
  const [v, setV] = useState(basic);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setV(basic); }, [open, basic]);
  return (
    <Modal open={open} onClose={onClose} title="Units" size="sm"
      footer={<Button variant="primary" loading={busy} onClick={async () => { setBusy(true); await onSave(v); setBusy(false); }}>Save</Button>}>
      <div className="space-y-4">
        <div><p className="mb-2 text-[14px] font-semibold">Weight</p><UnitSwitch options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} value={v.weightUnit} onChange={(x) => setV({ ...v, weightUnit: x })} /></div>
        <div><p className="mb-2 text-[14px] font-semibold">Height & distance</p><UnitSwitch options={[{ value: 'metric', label: 'cm · km' }, { value: 'imperial', label: 'ft/in · mi' }]} value={v.measurementSystem} onChange={(x) => setV({ ...v, measurementSystem: x })} /></div>
        <div><p className="mb-2 text-[14px] font-semibold">Water</p><UnitSwitch options={[{ value: 'ml', label: 'ml' }, { value: 'l', label: 'L' }, { value: 'oz', label: 'oz' }, { value: 'cup', label: 'cups' }]} value={v.waterUnit} onChange={(x) => setV({ ...v, waterUnit: x })} /></div>
      </div>
    </Modal>
  );
}

function DietSheet({ open, onClose, food, isMinor, onSave }: { open: boolean; onClose: () => void; food: ProfileData['food']; isMinor: boolean; onSave: (v: ProfileData['food']) => Promise<void> }) {
  const [v, setV] = useState(food);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setV(food); }, [open, food]);
  const pick = (d: DietStyle) => {
    const veg = d === 'vegan' ? { vegan: true, vegetarian: true, eggs: false, dairy: false, yogurt: false, milk: false, cheese: false }
      : d === 'vegetarian' ? { vegan: false, vegetarian: true }
      : { vegan: false, vegetarian: false, meats: v.meats.length ? v.meats : DEFAULT_MEATS };
    setV({ ...v, dietStyle: d, ...veg });
  };
  return (
    <Modal open={open} onClose={onClose} title="Diet style"
      footer={<Button variant="primary" loading={busy} onClick={async () => { setBusy(true); await onSave(v); setBusy(false); }}>Save</Button>}>
      <div className="space-y-2.5">
        {DIETS.filter((d) => !(isMinor && d.adultOnly)).map((d) => <SelectCard key={d.value} icon={d.icon} title={d.title} selected={(v.dietStyle ?? 'balanced') === d.value} onClick={() => pick(d.value)} />)}
      </div>
      {isMinor && <p className="mt-3 text-[13px] text-muted">Keto and low-carb aren’t offered under 18 — growing bodies need carbohydrates.</p>}
    </Modal>
  );
}

function DashboardSheet({ open, onClose, prefs, onSave }: { open: boolean; onClose: () => void; prefs: Prefs | null; onSave: (p: Partial<Prefs>) => Promise<void> }) {
  const hidden = prefs?.hiddenCards ?? [];
  const toggle = (k: string, on: boolean) => onSave({ hiddenCards: on ? hidden.filter((x) => x !== k) : [...hidden, k] });
  return (
    <Modal open={open} onClose={onClose} title="Home screen cards">
      <p className="text-[14px] text-muted">Calories, carbs, fats and protein always stay at the top. Choose the other cards you want to see.</p>
      {!prefs ? <Loading /> : (
        <div className="mt-3 divide-y divide-line">
          {CARDS.map((c) => <div key={c.key} className="py-2"><Switch label={<span className="text-[15px]">{c.label}</span>} checked={!hidden.includes(c.key)} onChange={(on) => toggle(c.key, on)} /></div>)}
        </div>
      )}
    </Modal>
  );
}

function RateSheet({ open, onClose, name, email }: { open: boolean; onClose: () => void; name: string; email: string }) {
  const [stars, setStars] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => { if (open) { setStars(0); setNote(''); } }, [open]);
  async function send() {
    setBusy(true);
    try {
      await api('/api/support', { body: { name: name || 'FuelWell user', email, topic: 'feedback', message: `App rating: ${stars}/5${note.trim() ? ` — ${note.trim()}` : ''}`, consent: true } });
      toast.success('Thanks for rating FuelWell!');
      onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Rate FuelWell" size="sm"
      footer={<Button variant="primary" loading={busy} disabled={!stars} onClick={send}>Send rating</Button>}>
      <div className="flex justify-center gap-2" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setStars(n)} className="p-1 transition active:scale-90">
            <Star className={cx('h-10 w-10', n <= stars ? 'fill-gold text-gold' : 'text-line-strong')} />
          </button>
        ))}
      </div>
      <Field label="Anything to add?" optional className="mt-4"><Textarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What do you like, or what should be better?" /></Field>
      <p className="mt-2 text-[12px] text-muted">Sent to the FuelWell team with your name and account email so we can reply.</p>
    </Modal>
  );
}

function DeleteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setPw(''); setConfirm(''); } }, [open]);
  async function del() {
    setBusy(true);
    try { await api('/api/account', { method: 'DELETE', body: { password: pw, confirm } }); navigate('/?deleted=1', { replace: true }); } catch (e) { toast.error((e as Error).message); setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Delete your account permanently?" size="sm"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="danger" loading={busy} disabled={!pw || confirm !== 'DELETE'} onClick={del}>Delete forever</Button></>}>
      <Notice tone="danger">Everything — profile, health answers, plans, logs, photos and conversations — is erased right away. This can’t be undone. You can download your data first under Account.</Notice>
      <p className="mt-2 text-[13px] text-muted">Copies in our hosting provider’s automatic backups expire on their own within the provider’s normal backup period. Nothing else is kept.</p>
      <div className="mt-4 space-y-3">
        <Field label="Password"><PasswordInput value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></Field>
        <Field label='Type "DELETE" to confirm'><Input value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

function AccountSection({ profile, onChanged }: { profile: ProfileData; onChanged: (p: ProfileData) => void }) {
  const toast = useToast();
  const [username, setUsername] = useState(profile.account.username);
  const [email, setEmail] = useState(profile.account.email);
  const [cur, setCur] = useState('');
  const [p, setP] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [busy, setBusy] = useState<string | null>(null);
  async function saveIdentity() {
    setBusy('id');
    try {
      await api('/api/account', { method: 'PUT', body: { username, email, currentPassword: cur } });
      onChanged({ ...profile, account: { username: username.toLowerCase(), email: email.toLowerCase() } });
      setCur('');
      toast.success('Account details updated');
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  async function savePassword() {
    if (!passwordOk(p.newPassword)) return toast.error('Choose a stronger password.');
    if (p.newPassword !== p.confirmPassword) return toast.error('New passwords do not match.');
    setBusy('pw');
    try { await api('/api/account/password', { method: 'PUT', body: p }); setP({ currentPassword: '', newPassword: '', confirmPassword: '' }); toast.success('Password changed. Other devices were signed out.'); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  }
  return (
    <div className="space-y-4">
      <section className="rounded-[24px] bg-surface p-4 shadow-card sm:p-6">
        <h2 className="text-[17px] font-semibold">Username & email</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Username"><Input value={username} onChange={(e) => setUsername(e.target.value)} /></Field>
          <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        </div>
        <Field label="Current password" hint="Needed to confirm the change" className="mt-3 max-w-sm"><PasswordInput value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></Field>
        <Button className="mt-4" variant="primary" loading={busy === 'id'} disabled={!cur || (username === profile.account.username && email === profile.account.email)} onClick={saveIdentity}>Save</Button>
      </section>
      <section className="rounded-[24px] bg-surface p-4 shadow-card sm:p-6">
        <h2 className="text-[17px] font-semibold">Change password</h2>
        <div className="mt-4 grid max-w-md gap-3">
          <Field label="Current password"><PasswordInput value={p.currentPassword} onChange={(e) => setP({ ...p, currentPassword: e.target.value })} autoComplete="current-password" /></Field>
          <Field label="New password"><PasswordInput value={p.newPassword} onChange={(e) => setP({ ...p, newPassword: e.target.value })} autoComplete="new-password" /><PasswordRules value={p.newPassword} /></Field>
          <Field label="Confirm new password"><PasswordInput value={p.confirmPassword} onChange={(e) => setP({ ...p, confirmPassword: e.target.value })} autoComplete="new-password" /></Field>
        </div>
        <Button className="mt-4" variant="primary" loading={busy === 'pw'} disabled={!p.currentPassword || !p.newPassword} onClick={savePassword}>Update password</Button>
      </section>
    </div>
  );
}

/** Allow or withdraw AI features. Withdrawing stops every AI request on the server right away. */
function AiPermissionSection() {
  const toast = useToast();
  const s = useApi<{ consent: boolean; aiConfigured: boolean }>('/api/ai-consent');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState(false);
  async function set(consent: boolean) {
    setBusy(true);
    try {
      const r = await api<{ consent: boolean }>('/api/ai-consent', { method: 'PUT', body: { consent } });
      s.setData((d) => (d ? { ...d, consent: r.consent } : d));
      toast.success(r.consent ? 'AI features allowed.' : 'AI features turned off. Nothing more is sent to the AI.');
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="rounded-[24px] bg-surface p-4 shadow-card sm:p-6">
      <h2 className="flex items-center gap-2 text-[17px] font-semibold"><Sparkles className="h-4 w-4" />AI features</h2>
      <div className="mt-3"><Switch label={<span className="text-[16px]">Allow AI features (Anthropic)</span>} checked={s.data?.consent ?? false} disabled={!s.data || busy} onChange={set} /></div>
      <p className="mt-2 text-[13px] text-muted">When this is off, nothing is sent to the AI. Scanning, describing a meal, meal ideas and the assistant will ask first; plans and reports use FuelWell’s built-in rules instead.</p>
      <button type="button" className="mt-2 text-[14px] font-semibold text-brand-ink" aria-expanded={info} onClick={() => setInfo((v) => !v)}>{info ? 'Hide details' : 'What gets sent?'}</button>
      {info && <div className="mt-3"><AiConsentText /></div>}
    </section>
  );
}

function PrivacySection() {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-4">
      <section className="rounded-[24px] bg-surface p-4 shadow-card sm:p-6">
        <h2 className="text-[17px] font-semibold">How your health data is handled</h2>
        <ul className="mt-3 space-y-2 text-[14px] text-muted">
          <li>• Only you can see your information. It’s used only to personalise your plan.</li>
          <li>• AI features only send anything after you allow them (see below), and then only your photo or question plus a short profile summary, to Anthropic’s API. It isn’t used to train models.</li>
          <li>• Fitness app tokens are encrypted and can be disconnected any time.</li>
          <li>• No ads, and your data is never sold.</li>
        </ul>
        <Link href="/privacy" className="mt-3 inline-block text-[14px] font-semibold text-brand-ink">Read the full privacy policy →</Link>
      </section>
      <AiPermissionSection />
      <section className="rounded-[24px] bg-surface p-4 shadow-card sm:p-6">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold"><Download className="h-4 w-4" />Download your data</h2>
        <p className="mt-1 text-[14px] text-muted">Everything — profile, health answers, meal plans, journal, workouts, water, habits and conversations — as a JSON file.</p>
        <ExportDataLink className="btn btn-secondary btn-sm mt-3"><Download className="h-4 w-4" />Download my data</ExportDataLink>
      </section>
      <section className="rounded-[24px] bg-surface p-4 shadow-card sm:p-6">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold text-danger"><Trash2 className="h-4 w-4" />Delete account</h2>
        <p className="mt-1 text-[14px] text-muted">Permanently deletes your account and all its data. This can’t be undone.</p>
        <Button className="mt-3" variant="danger" size="sm" onClick={() => setOpen(true)}>Delete my account</Button>
      </section>
      <DeleteSheet open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
