'use client';
import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Activity, Bell, CalendarClock, Download, HeartPulse, KeyRound, Lock, Plug, Salad, ShieldCheck, Target, Trash2, User, UtensilsCrossed, Droplet } from 'lucide-react';
import { api, changed } from '@/lib/client';
import { Button, Card, ErrorBox, Field, Input, Loading, Modal, Notice, NumberInput, PageHeader, PasswordInput, Select, cx } from '@/components/ui';
import { AthleticSection, BasicSection, FoodSection, GoalsSection, HealthSection, MealsSection, ScheduleSection, validateSection, type ProfileData } from '@/components/profile-sections';
import { RemindersPanel } from '@/components/reminders-panel';
import { PasswordRules, passwordOk } from '@/components/password-rules';
import { ageOn } from '@/lib/shared/dates';
import { mlTo, toMl, WATER_UNIT_LABEL } from '@/lib/shared/units';
import { useToast } from '@/components/toast';

const SECTIONS = [
  { key: 'basic', label: 'Profile & units', icon: User },
  { key: 'account', label: 'Account & security', icon: KeyRound },
  { key: 'health', label: 'Health & allergies', icon: HeartPulse },
  { key: 'food', label: 'Food preferences', icon: Salad },
  { key: 'meals', label: 'Meal habits', icon: UtensilsCrossed },
  { key: 'schedule', label: 'Daily schedule', icon: CalendarClock },
  { key: 'athletic', label: 'Activity & equipment', icon: Activity },
  { key: 'goals', label: 'Goals & hydration', icon: Target },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'integrations', label: 'Connected apps', icon: Plug },
  { key: 'privacy', label: 'Data & privacy', icon: ShieldCheck },
] as const;
type Key = (typeof SECTIONS)[number]['key'];

function SettingsInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const section = (sp.get('section') as Key) ?? 'basic';
  const [data, setData] = useState<ProfileData | null>(null);
  const [saved, setSaved] = useState<ProfileData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  useEffect(() => { api<ProfileData>('/api/profile').then((p) => { setData(p); setSaved(p); }).catch((e) => setError(e.message)); }, []);
  const isMinor = useMemo(() => (data ? ageOn(data.basic.dateOfBirth, new Date().toISOString().slice(0, 10)) < 18 : false), [data]);
  const go = (k: Key) => (k === 'integrations' ? router.push('/integrations') : router.push(`/settings?section=${k}`));
  if (error) return <ErrorBox message={error} />;
  if (!data || !saved) return <Loading />;
  const editable = ['basic', 'health', 'food', 'meals', 'schedule', 'athletic', 'goals'].includes(section);
  const dirty = editable && JSON.stringify(data[section as keyof ProfileData]) !== JSON.stringify(saved[section as keyof ProfileData]);
  const upd = <K extends keyof ProfileData>(k: K) => (v: ProfileData[K]) => setData({ ...data, [k]: v });

  async function save() {
    const err = validateSection(section, data!);
    if (err) return toast.error(err);
    setSaving(true);
    try {
      const r = await api<{ profile: ProfileData }>('/api/profile', { method: 'PUT', body: { sections: { [section]: data![section as keyof ProfileData] } } });
      setData(r.profile); setSaved(r.profile);
      toast.success(section === 'basic' ? 'Profile saved' : 'Saved — your meal plan, workouts, grocery list and reminders were updated to match.');
      changed();
    } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
  }

  return (
    <div>
      <PageHeader title="Settings" subtitle="Changes here flow through your whole plan automatically." />
      <div className="mb-4 lg:hidden"><Select value={section} onChange={(e) => go(e.target.value as Key)} options={SECTIONS.map((s) => ({ value: s.key, label: s.label }))} /></div>
      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        <nav className="hidden lg:block">
          <div className="sticky top-20 space-y-0.5">
            {SECTIONS.map((s) => (
              <button key={s.key} onClick={() => go(s.key)} className={cx('flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition', section === s.key ? 'bg-brand-soft text-brand-ink' : 'text-muted hover:bg-subtle hover:text-ink')}>
                <s.icon className="h-4 w-4" />{s.label}
              </button>
            ))}
          </div>
        </nav>
        <div className="min-w-0">
          {editable && (
            <Card className="card-pad sm:p-6">
              {section === 'basic' && <BasicSection value={data.basic} onChange={upd('basic')} />}
              {section === 'health' && <HealthSection value={data.health} onChange={upd('health')} />}
              {section === 'food' && <FoodSection value={data.food} onChange={upd('food')} />}
              {section === 'meals' && <MealsSection value={data.meals} onChange={upd('meals')} />}
              {section === 'schedule' && <ScheduleSection value={data.schedule} onChange={upd('schedule')} />}
              {section === 'athletic' && <AthleticSection value={data.athletic} onChange={upd('athletic')} />}
              {section === 'goals' && <>
                <GoalsSection value={data.goals} onChange={upd('goals')} isMinor={isMinor} basic={data.basic} conditions={data.health.conditions} />
                <div className="mt-6 rounded-xl border border-line p-4">
                  <p className="flex items-center gap-2 text-sm font-medium"><Droplet className="h-4 w-4 text-water" />Daily water goal</p>
                  <p className="mt-1 text-xs text-muted">Leave empty to use the personalised goal (based on age, size and training). Set your own if your clinician advised a specific amount.</p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="w-36"><NumberInput placeholder="Automatic" value={data.goals.hydrationGoalMl ? Math.round(mlTo(data.goals.hydrationGoalMl, data.basic.waterUnit) * 10) / 10 : null} onChange={(n) => upd('goals')({ ...data.goals, hydrationGoalMl: n ? toMl(n, data.basic.waterUnit) : null })} /></div>
                    <span className="text-sm text-muted">{WATER_UNIT_LABEL[data.basic.waterUnit]}</span>
                  </div>
                </div>
              </>}
              <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] mt-6 flex items-center justify-end gap-2 border-t border-line bg-surface pt-4 md:bottom-0">
                {dirty && <span className="mr-auto text-xs text-warn">Unsaved changes</span>}
                <Button onClick={() => setData(saved)} disabled={!dirty}>Discard</Button>
                <Button variant="primary" loading={saving} disabled={!dirty} onClick={save}>Save changes</Button>
              </div>
            </Card>
          )}
          {section === 'account' && <AccountSection profile={data} onChanged={(p) => { setData(p); setSaved(p); }} />}
          {section === 'notifications' && <RemindersPanel />}
          {section === 'privacy' && <PrivacySection />}
        </div>
      </div>
    </div>
  );
}
export default function SettingsPage() { return <Suspense fallback={<Loading />}><SettingsInner /></Suspense>; }

function AccountSection({ profile, onChanged }: { profile: ProfileData; onChanged: (p: ProfileData) => void }) {
  const toast = useToast();
  const [username, setUsername] = useState(profile.account.username);
  const [email, setEmail] = useState(profile.account.email);
  const [pw1, setPw1] = useState('');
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
  void pw1; void setPw1;
  return (
    <div className="space-y-5">
      <Card className="card-pad sm:p-6">
        <h3 className="h-section">Username & email</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Username"><Input value={username} onChange={(e) => setUsername(e.target.value)} /></Field>
          <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        </div>
        <Field label="Current password" hint="Required to confirm changes" className="mt-3 max-w-sm"><PasswordInput value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></Field>
        <Button className="mt-4" variant="primary" loading={busy === 'id'} disabled={!cur || (username === profile.account.username && email === profile.account.email)} onClick={saveIdentity}>Save</Button>
      </Card>
      <Card className="card-pad sm:p-6">
        <h3 className="flex items-center gap-2 h-section"><Lock className="h-4 w-4" />Change password</h3>
        <div className="mt-4 grid max-w-md gap-3">
          <Field label="Current password"><PasswordInput value={p.currentPassword} onChange={(e) => setP({ ...p, currentPassword: e.target.value })} autoComplete="current-password" /></Field>
          <Field label="New password"><PasswordInput value={p.newPassword} onChange={(e) => setP({ ...p, newPassword: e.target.value })} autoComplete="new-password" /><PasswordRules value={p.newPassword} /></Field>
          <Field label="Confirm new password"><PasswordInput value={p.confirmPassword} onChange={(e) => setP({ ...p, confirmPassword: e.target.value })} autoComplete="new-password" /></Field>
        </div>
        <Button className="mt-4" variant="primary" loading={busy === 'pw'} disabled={!p.currentPassword || !p.newPassword} onClick={savePassword}>Update password</Button>
      </Card>
    </div>
  );
}

function PrivacySection() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  async function del() {
    setBusy(true);
    try { await api('/api/account', { method: 'DELETE', body: { password: pw, confirm } }); window.location.href = '/?deleted=1'; } catch (e) { toast.error((e as Error).message); setBusy(false); }
  }
  return (
    <div className="space-y-5">
      <Card className="card-pad sm:p-6">
        <h3 className="h-section">How your health data is handled</h3>
        <ul className="mt-3 space-y-2 text-sm text-muted">
          <li>• Your information is only visible to you and is used solely to personalise your plan.</li>
          <li>• AI features send the minimum needed (your photo or question plus a summary of your preferences and restrictions) to Anthropic’s API; it is not used to train models.</li>
          <li>• Third-party fitness tokens are encrypted at rest and can be revoked anytime.</li>
          <li>• We never sell data or show ads.</li>
        </ul>
        <Link href="/privacy" target="_blank" className="btn btn-ghost btn-sm mt-3 -ml-2">Read the full privacy policy</Link>
      </Card>
      <Card className="card-pad sm:p-6">
        <h3 className="flex items-center gap-2 h-section"><Download className="h-4 w-4" />Export your data</h3>
        <p className="mt-1 text-sm text-muted">Download everything — profile, health answers, meal plans, journal, workouts, water, habits, conversations — as a JSON file.</p>
        <a href="/api/account/export" className="btn btn-secondary btn-sm mt-3"><Download className="h-4 w-4" />Download my data</a>
      </Card>
      <Card className="card-pad border-danger/30 sm:p-6">
        <h3 className="flex items-center gap-2 h-section text-danger"><Trash2 className="h-4 w-4" />Delete account</h3>
        <p className="mt-1 text-sm text-muted">Permanently deletes your account and all associated data from FuelWell’s database. This cannot be undone. Consider exporting your data first.</p>
        <Button className="mt-3" variant="danger" size="sm" onClick={() => setOpen(true)}>Delete my account</Button>
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Delete your account permanently?" size="sm" footer={<><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="danger" loading={busy} disabled={!pw || confirm !== 'DELETE'} onClick={del}>Delete forever</Button></>}>
        <Notice tone="danger">All your data — profile, health information, plans, logs, photos and conversations — will be erased immediately. Connected app tokens are deleted.</Notice>
        <div className="mt-4 space-y-3">
          <Field label="Password"><PasswordInput value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></Field>
          <Field label='Type "DELETE" to confirm'><Input value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
        </div>
      </Modal>
    </div>
  );
}
