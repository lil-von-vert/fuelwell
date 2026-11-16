'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, Plug, RefreshCw, ShieldCheck, Smartphone, Unplug, Watch, PencilLine } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Badge, Button, Card, Confirm, Loading, Modal, Notice, PageHeader, SectionTitle } from '@/components/ui';
import { useToast } from '@/components/toast';

type P = { id: string; name: string; kind: string; status: 'connected' | 'available' | 'not_configured' | 'unavailable'; detail: string; lastSyncAt?: string | null; lastError?: string | null; scopes?: string[]; data?: string[] };
const STATUS: Record<P['status'], [string, 'brand' | 'water' | 'warn' | 'neutral']> = { connected: ['Connected', 'brand'], available: ['Available', 'water'], not_configured: ['Server setup needed', 'warn'], unavailable: ['Not available on web', 'neutral'] };

function Inner() {
  const sp = useSearchParams();
  const { data, reload } = useApi<{ providers: P[] }>('/api/integrations');
  const toast = useToast();
  const [consent, setConsent] = useState<P | null>(null);
  const [agree, setAgree] = useState(false);
  const [disc, setDisc] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const f = sp.get('fitbit');
    if (f === 'connected') toast.success('Fitbit connected and synced');
    else if (f === 'denied') toast.info('Fitbit connection was cancelled.');
    else if (f) toast.error('Fitbit connection failed. Please try again.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!data) return <Loading />;
  async function sync() {
    setBusy(true);
    try { const r = await api<{ imported: number }>('/api/integrations/fitbit', { method: 'POST' }); toast.success(`Synced. ${r.imported} new workout(s) imported.`); reload(true); changed(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  async function disconnect(deleteData: boolean) {
    await api(`/api/integrations/fitbit${deleteData ? '?deleteData=1' : ''}`, { method: 'DELETE' });
    setDisc(false);
    toast.success('Fitbit disconnected and access revoked');
    reload(true);
  }
  return (
    <div>
      <PageHeader title="Connected Apps" subtitle="Sync activity from fitness platforms — only with your permission." />
      <div className="grid gap-4 md:grid-cols-2">
        {data.providers.map((p) => {
          const [label, tone] = STATUS[p.status];
          return (
            <Card key={p.id} className="card-pad flex flex-col">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-subtle text-muted">{p.kind === 'web_api' ? <Watch className="h-5 w-5" /> : <Smartphone className="h-5 w-5" />}</div>
                <div className="min-w-0 flex-1"><p className="font-medium">{p.name}</p><Badge tone={tone}>{label}</Badge></div>
              </div>
              <p className="mt-3 flex-1 text-sm text-muted">{p.detail}</p>
              {p.data && <p className="mt-2 text-xs text-muted">Data: {p.data.join(' · ')}</p>}
              {p.status === 'connected' && <p className="mt-2 text-xs text-muted">Last sync: {p.lastSyncAt ? new Date(p.lastSyncAt).toLocaleString() : 'never'}{p.lastError ? ` · ${p.lastError}` : ''}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {p.status === 'available' && <Button variant="primary" size="sm" onClick={() => { setAgree(false); setConsent(p); }}><Plug className="h-4 w-4" />Connect</Button>}
                {p.status === 'connected' && <><Button variant="secondary" size="sm" loading={busy} onClick={sync}><RefreshCw className="h-4 w-4" />Sync now</Button><Button variant="ghost" size="sm" onClick={() => setDisc(true)}><Unplug className="h-4 w-4" />Disconnect</Button></>}
                {p.status === 'unavailable' && <Link href="/activity?tab=daily" className="btn btn-secondary btn-sm"><PencilLine className="h-4 w-4" />Log manually instead</Link>}
              </div>
            </Card>
          );
        })}
        <Card className="card-pad">
          <SectionTitle>Manual logging (always available)</SectionTitle>
          <p className="text-sm text-muted">Enter steps, sleep, active minutes and heart rate from any device, and log workouts manually. Everything feeds your habits, statistics and Weekly Review.</p>
          <div className="mt-4 flex flex-wrap gap-2"><Link href="/activity?log=1" className="btn btn-secondary btn-sm">Log a workout</Link><Link href="/activity" className="btn btn-ghost btn-sm">Steps & sleep</Link></div>
        </Card>
      </div>
      <Notice className="mt-5" icon={<ShieldCheck className="h-4 w-4 text-water" />}>FuelWell only reads the data types listed, stores access tokens encrypted, and never writes to your fitness accounts. Disconnecting revokes access immediately.</Notice>
      <Modal open={!!consent} onClose={() => setConsent(null)} title={`Connect ${consent?.name}`} size="sm" footer={<><Button onClick={() => setConsent(null)}>Cancel</Button><Button variant="primary" disabled={!agree} onClick={() => { window.location.href = '/api/integrations/fitbit/connect'; }}>Continue to {consent?.name}</Button></>}>
        <p className="text-sm text-muted">FuelWell will request read-only access to:</p>
        <ul className="mt-2 space-y-1 text-sm">{consent?.data?.map((d) => <li key={d} className="flex items-center gap-2"><Check className="h-4 w-4 text-brand" />{d}</li>)}</ul>
        <p className="mt-3 text-sm text-muted">You’ll sign in on {consent?.name}’s own website and can untick anything there. We sync the last 7 days now and whenever you tap “Sync now”.</p>
        <label className="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[rgb(var(--brand))]" />I agree to share this health data with FuelWell for my personal tracking.</label>
      </Modal>
      <Confirm open={disc} onClose={() => setDisc(false)} title="Disconnect Fitbit?" text={<>Access will be revoked. Keep the steps, sleep and workouts already imported? <button className="ml-1 text-danger underline" onClick={() => disconnect(true)}>Disconnect and delete imported data</button></>} confirmLabel="Disconnect, keep data" onConfirm={() => disconnect(false)} />
    </div>
  );
}
export default function IntegrationsPage() { return <Suspense fallback={<Loading />}><Inner /></Suspense>; }
