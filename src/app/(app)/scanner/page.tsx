'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus, Loader2, RefreshCw, X } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Button, ErrorBox, Loading } from '@/components/ui';
import { useToast } from '@/components/toast';
import { MealResult, categoryNow, toEntryItems, toResultItems, type ResultItem } from '@/components/meal-result';

type ScanItem = Parameters<typeof toResultItems>[0][number] & { allergyWarning: string | null };
type ScanResult = { is_food: boolean; meal_name: string; items: ScanItem[]; questions: string[]; notes: string; balance_feedback: string };

async function prepareImage(file: Blob): Promise<{ data: string; thumb: string; preview: string }> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const draw = (max: number, q: number) => {
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  };
  const full = draw(1568, 0.85);
  const thumb = draw(240, 0.7);
  URL.revokeObjectURL(url);
  return { data: full.split(',')[1], thumb, preview: full };
}

export default function ScannerPage() {
  const me = useApi<{ aiConfigured: boolean; today: string }>('/api/me');
  const router = useRouter();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [img, setImg] = useState<{ data: string; thumb: string; preview: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [items, setItems] = useState<ResultItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);

  function reset() { setImg(null); setResult(null); setItems([]); setError(null); }

  async function analyze(data: string) {
    setBusy(true); setError(null); setResult(null);
    try {
      const r = await api<ScanResult>('/api/scan', { body: { image: data, mediaType: 'image/jpeg' } });
      setResult(r);
      setItems(toResultItems(r.items ?? []));
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  async function onFile(f?: File | null) {
    if (!f) return;
    if (!f.type.startsWith('image/')) return toast.error('Please choose a photo.');
    try {
      const p = await prepareImage(f);
      setImg(p);
      analyze(p.data);
    } catch { toast.error('Could not read that photo.'); }
  }

  async function openCamera() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) return cameraInput.current?.click();
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } } });
      setStream(s);
      setTimeout(() => { if (video.current) { video.current.srcObject = s; video.current.play(); } }, 50);
    } catch { cameraInput.current?.click(); }
  }
  function closeCamera() { stream?.getTracks().forEach((t) => t.stop()); setStream(null); }
  async function capture() {
    const v = video.current;
    if (!v) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.92));
    closeCamera();
    if (blob) await onFile(new File([blob], 'capture.jpg', { type: 'image/jpeg' }));
  }

  async function save() {
    if (!result) return;
    const entryItems = toEntryItems(items);
    if (!entryItems.length) return toast.error('There’s nothing to save.');
    setSaving(true);
    try {
      await api('/api/journal', {
        body: {
          date: me.data!.today, time: new Date().toTimeString().slice(0, 5), category: categoryNow(),
          name: (result.meal_name || entryItems.map((i) => i.name).join(', ')).slice(0, 120), source: 'scan', notes: null,
          aiAnalysis: JSON.stringify(result).slice(0, 19000), photoThumb: img?.thumb ?? null, items: entryItems,
        },
      });
      const kcal = entryItems.reduce((s, i) => s + i.calories, 0);
      toast.success(`Added · ${Math.round(kcal).toLocaleString()} kcal`);
      changed();
      router.push('/dashboard');
    } catch (e) { toast.error((e as Error).message); setSaving(false); }
  }

  if (!me.data) return <Loading />;
  const warning = result?.items.find((i) => i.allergyWarning)?.allergyWarning ?? null;

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-bold tracking-tight">Scan food</h1>

      {!me.data.aiConfigured && (
        <p className="mt-3 text-sm text-muted">Scanning isn’t available right now. <Link href="/log" className="font-medium text-ink underline">Log it by hand</Link>.</p>
      )}

      <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />

      {/* Photo area */}
      <div className="mt-4">
        {stream ? (
          <div className="relative overflow-hidden rounded-3xl bg-black">
            <video ref={video} playsInline muted className="aspect-square w-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-6 p-5">
              <button onClick={closeCamera} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-ink" aria-label="Close camera"><X className="h-5 w-5" /></button>
              <button onClick={capture} className="h-[72px] w-[72px] rounded-full border-4 border-white bg-white/30 transition active:scale-95" aria-label="Take photo" />
              <span className="w-11" />
            </div>
          </div>
        ) : img ? (
          <div className="relative overflow-hidden rounded-3xl">
            <img src={img.preview} alt="Your meal" className={result?.is_food ? 'aspect-[16/9] w-full object-cover' : 'aspect-square w-full object-cover'} />
            {busy && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 text-white">
                <Loader2 className="h-8 w-8 animate-spin" />
                <p className="mt-2 text-sm font-medium">Working out the calories…</p>
              </div>
            )}
          </div>
        ) : (
          <button onClick={openCamera} disabled={!me.data.aiConfigured}
            className="flex aspect-square w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed border-line bg-subtle/50 text-center transition hover:bg-subtle disabled:opacity-50">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-ink text-white"><Camera className="h-7 w-7" /></span>
            <span className="mt-3 text-lg font-semibold">Take a photo of your food</span>
          </button>
        )}
      </div>

      {/* Start buttons */}
      {!img && !stream && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="primary" size="lg" onClick={openCamera} disabled={!me.data.aiConfigured}><Camera className="h-4 w-4" />Camera</Button>
          <Button variant="secondary" size="lg" onClick={() => fileInput.current?.click()} disabled={!me.data.aiConfigured}><ImagePlus className="h-4 w-4" />Upload</Button>
        </div>
      )}

      {error && (
        <div className="mt-4 space-y-3">
          <ErrorBox message={error} />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="primary" onClick={() => img && analyze(img.data)}>Try again</Button>
            <Button variant="secondary" onClick={reset}>New photo</Button>
          </div>
        </div>
      )}

      {/* Result */}
      {result && !result.is_food && (
        <div className="mt-4 space-y-3">
          <p className="text-center text-muted">No food found in this photo.</p>
          <Button variant="primary" size="lg" className="w-full" onClick={reset}><RefreshCw className="h-4 w-4" />Try another photo</Button>
        </div>
      )}

      {result && result.is_food && (
        <div className="mt-5">
          <h2 className="text-xl font-bold">{result.meal_name || items.map((i) => i.name).join(', ')}</h2>
          <div className="mt-3">
            <MealResult items={items} onChange={setItems} warning={warning} tip={result.balance_feedback} notes={result.notes}
              report={JSON.stringify({ meal: result.meal_name, items: items.map((i) => ({ name: i.name, kcal: i.calories })) })} />
          </div>
          <div className="mt-5 space-y-2">
            <Button variant="primary" size="lg" className="w-full" loading={saving} onClick={save}><Check className="h-5 w-5" />Add to today</Button>
            <Button variant="secondary" size="lg" className="w-full" onClick={reset}><RefreshCw className="h-4 w-4" />Retake</Button>
          </div>
        </div>
      )}
    </div>
  );
}
