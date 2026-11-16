'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, RefreshCw, Sparkles, Trash2, Plus, TriangleAlert, CircleHelp, Video, X, Check, Info } from 'lucide-react';
import { api, changed, useApi } from '@/lib/client';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, NumberInput, PageHeader, Select, Textarea, cx } from '@/components/ui';
import { MEAL_CATEGORIES } from '@/lib/shared/options';
import { useToast } from '@/components/toast';

type ScanItem = {
  name: string; ingredients: string[]; portion: string; grams: number | null; confidence: 'high' | 'medium' | 'low'; groups: string[];
  protein_source: boolean; carb_source: boolean; fat_source: boolean; fiber_rich: boolean; allergyWarning: string | null;
  estimate: { calories: number; protein: number; carbs: number; fat: number; fiber: number } | null; edited?: boolean;
};
type ScanResult = { is_food: boolean; meal_name: string; items: ScanItem[]; questions: string[]; notes: string; balance_feedback: string; isMinor: boolean };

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

const CONF: Record<string, 'brand' | 'warn' | 'danger'> = { high: 'brand', medium: 'warn', low: 'danger' };

export default function ScannerPage() {
  const me = useApi<{ aiConfigured: boolean; today: string; isMinor: boolean }>('/api/me');
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [img, setImg] = useState<{ data: string; thumb: string; preview: string } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('lunch');
  const [time, setTime] = useState(new Date().toTimeString().slice(0, 5));
  const [saving, setSaving] = useState(false);
  const [answers, setAnswers] = useState('');

  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);
  useEffect(() => {
    const h = new Date().getHours();
    setCategory(h < 10 ? 'breakfast' : h < 14 ? 'lunch' : h < 17 ? 'snack' : h < 21 ? 'dinner' : 'snack');
  }, []);

  async function onFile(f?: File | null) {
    if (!f) return;
    if (!f.type.startsWith('image/')) return toast.error('Please choose an image file.');
    try { setImg(await prepareImage(f)); setResult(null); setError(null); } catch { toast.error('Could not read that image.'); }
  }
  async function openCamera() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) return cameraInput.current?.click();
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } } });
      setStream(s);
      setTimeout(() => { if (video.current) { video.current.srcObject = s; video.current.play(); } }, 50);
    } catch {
      toast.info('Camera permission was denied or unavailable — using your device’s photo picker instead.');
      cameraInput.current?.click();
    }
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

  async function analyze(extra?: string) {
    if (!img) return;
    setBusy(true); setError(null);
    try {
      const r = await api<ScanResult>('/api/scan', { body: { image: img.data, mediaType: 'image/jpeg', note: [note, extra].filter(Boolean).join(' ') || undefined } });
      setResult(r);
      setName(r.meal_name);
      setAnswers('');
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  const updItem = (i: number, p: Partial<ScanItem>) => setResult((r) => r && { ...r, items: r.items.map((x, j) => (j === i ? { ...x, ...p, edited: true } : x)) });

  async function save() {
    if (!result) return;
    const items = result.items.filter((i) => i.name.trim());
    if (!items.length) return toast.error('Add at least one food item.');
    setSaving(true);
    try {
      await api('/api/journal', {
        body: {
          date: me.data!.today, time, category, name: name || items.map((i) => i.name).join(', '), source: 'scan', notes: note || null,
          aiAnalysis: JSON.stringify(result).slice(0, 19000), photoThumb: img?.thumb ?? null,
          items: items.map((i) => ({
            name: i.name, quantity: i.grams, unit: i.grams ? 'g' : null, portion: i.portion, ingredients: i.ingredients.join(', '), groups: i.groups,
            calories: i.estimate?.calories ?? null, protein: i.estimate?.protein ?? null, carbs: i.estimate?.carbs ?? null, fat: i.estimate?.fat ?? null, fiber: i.estimate?.fiber ?? null,
            nutritionSource: i.estimate ? (i.edited ? 'user' : 'ai_estimate') : 'none',
          })),
        },
      });
      toast.success('Saved to your food journal');
      changed();
      setImg(null); setResult(null); setNote('');
    } catch (e) { toast.error((e as Error).message); } finally { setSaving(false); }
  }

  if (!me.data) return <Loading />;
  const minor = me.data.isMinor;

  return (
    <div>
      <PageHeader title="Food Scanner" subtitle="Snap or upload a photo of your meal. AI identifies the foods — you review and correct before saving." />
      {!me.data.aiConfigured && (
        <Notice tone="warn" icon={<TriangleAlert className="h-4 w-4 text-warn" />} className="mb-4">
          <b>AI scanning isn’t configured on this server.</b> It needs an Anthropic API key (<code>ANTHROPIC_API_KEY</code> in <code>.env</code> — see the README). Until then you can still <Link href="/journal?add=1" className="font-medium underline">log meals manually</Link>.
        </Notice>
      )}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Card className="card-pad">
          {stream ? (
            <div className="relative overflow-hidden rounded-2xl bg-black">
              <video ref={video} playsInline muted className="aspect-[4/3] w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-4 bg-gradient-to-t from-black/60 p-4">
                <button onClick={closeCamera} className="btn btn-secondary btn-icon rounded-full" aria-label="Close camera"><X className="h-5 w-5" /></button>
                <button onClick={capture} className="h-16 w-16 rounded-full border-4 border-white bg-white/30 transition active:scale-95" aria-label="Take photo" />
                <span className="w-9" />
              </div>
            </div>
          ) : img ? (
            <div className="relative">
              <img src={img.preview} alt="Meal to analyse" className="aspect-[4/3] w-full rounded-2xl object-cover" />
              <button onClick={() => { setImg(null); setResult(null); }} className="btn btn-secondary btn-sm absolute right-2 top-2"><RefreshCw className="h-3.5 w-3.5" />Retake</button>
            </div>
          ) : (
            <div className="flex aspect-[4/3] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-subtle/40 p-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand"><Camera className="h-7 w-7" /></div>
              <p className="mt-3 font-medium">Photograph your meal</p>
              <p className="mt-1 max-w-xs text-sm text-muted">Good light, top-down or 45°, whole plate in frame. Include a fork or hand for scale.</p>
            </div>
          )}
          <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
          <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
          {!stream && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="primary" onClick={openCamera} className="sm:hidden"><Camera className="h-4 w-4" />Take photo</Button>
              <Button variant="primary" onClick={openCamera} className="hidden sm:inline-flex"><Video className="h-4 w-4" />Use camera</Button>
              <Button variant="secondary" onClick={() => fileInput.current?.click()}><ImagePlus className="h-4 w-4" />Upload photo</Button>
            </div>
          )}
          {img && !result && (
            <div className="mt-4 space-y-3">
              <Field label="Anything the photo doesn’t show?" optional><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. cooked in olive oil, whole milk latte, half portion" /></Field>
              <Button variant="primary" size="lg" className="w-full" loading={busy} disabled={!me.data.aiConfigured} onClick={() => analyze()}><Sparkles className="h-4 w-4" />{busy ? 'Analysing your meal…' : 'Analyse with AI'}</Button>
            </div>
          )}
          {error && <div className="mt-4"><ErrorBox message={error} /></div>}
          <p className="mt-4 flex gap-2 text-xs text-muted"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />Photos are resized on your device and sent securely to the AI service for analysis. Only a small thumbnail is stored with your journal entry.</p>
        </Card>

        <div>
          {!result ? (
            <Card className="card-pad">
              <h2 className="h-section">How it works</h2>
              <ol className="mt-3 space-y-3 text-sm">
                {['Take or upload a photo of your meal.', 'AI identifies each food, its likely ingredients and an approximate portion.', 'Review everything — rename foods, fix portions, remove or add items.', 'Save to your food journal. Your score and stats update instantly.'].map((t, i) => (
                  <li key={t} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink">{i + 1}</span><span className="text-muted">{t}</span></li>
                ))}
              </ol>
              <Notice className="mt-4">Photo analysis is never perfectly accurate — portions and hidden ingredients (oils, sauces, dressings) are estimates. {minor ? 'Your results focus on food groups and balance.' : 'Calories and macros are clearly labelled as AI estimates.'}</Notice>
            </Card>
          ) : !result.is_food ? (
            <Card className="card-pad"><Notice tone="warn">The AI couldn’t find food in this photo. Try another angle or better lighting.</Notice></Card>
          ) : (
            <Card className="card-pad">
              <div className="flex items-center justify-between gap-2"><h2 className="h-section">Review & edit</h2><Badge tone="warn"><Sparkles className="h-3 w-3" />AI estimates</Badge></div>
              {result.balance_feedback && <p className="mt-2 text-sm text-muted">{result.balance_feedback}</p>}
              {result.notes && <p className="mt-2 rounded-lg bg-subtle px-3 py-2 text-xs text-muted">{result.notes}</p>}
              {result.questions.length > 0 && (
                <div className="mt-3 rounded-xl border border-water/30 bg-water-soft p-3">
                  <p className="flex items-center gap-1.5 text-sm font-medium"><CircleHelp className="h-4 w-4 text-water" />A few questions could improve accuracy</p>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm text-muted">{result.questions.map((q) => <li key={q}>{q}</li>)}</ul>
                  <div className="mt-2 flex gap-2"><Input placeholder="Your answers" value={answers} onChange={(e) => setAnswers(e.target.value)} /><Button variant="secondary" loading={busy} disabled={!answers.trim()} onClick={() => analyze(`Answers to your questions: ${answers}`)}>Re-analyse</Button></div>
                </div>
              )}
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-[1fr_140px_110px]">
                <Field label="Meal name" className="col-span-2 sm:col-span-1"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
                <Field label="Category"><Select value={category} onChange={(e) => setCategory(e.target.value)} options={MEAL_CATEGORIES} /></Field>
                <Field label="Time"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
              </div>
              <div className="mt-4 space-y-3">
                {result.items.map((it, i) => (
                  <div key={i} className={cx('rounded-xl border p-3', it.allergyWarning ? 'border-danger/40 bg-danger-soft/40' : 'border-line')}>
                    <div className="flex items-center gap-2">
                      <Input value={it.name} onChange={(e) => updItem(i, { name: e.target.value })} className="h-9 font-medium" />
                      <Badge tone={CONF[it.confidence]}>{it.confidence}</Badge>
                      <button className="btn btn-ghost btn-icon h-9 w-9" onClick={() => setResult({ ...result, items: result.items.filter((_, j) => j !== i) })} aria-label="Remove item"><Trash2 className="h-4 w-4" /></button>
                    </div>
                    {it.allergyWarning && <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-danger"><TriangleAlert className="h-3.5 w-3.5" />{it.allergyWarning}. Double-check before eating.</p>}
                    <div className="mt-2 grid grid-cols-[1fr_100px] gap-2">
                      <Input value={it.portion} onChange={(e) => updItem(i, { portion: e.target.value })} className="h-9 text-sm" placeholder="Portion" />
                      <div className="relative"><NumberInput value={it.grams} onChange={(n) => {
                        const ratio = it.grams && n ? n / it.grams : 1;
                        updItem(i, { grams: n, estimate: it.estimate && ratio !== 1 ? { calories: Math.round(it.estimate.calories * ratio), protein: Math.round(it.estimate.protein * ratio), carbs: Math.round(it.estimate.carbs * ratio), fat: Math.round(it.estimate.fat * ratio), fiber: Math.round(it.estimate.fiber * ratio) } : it.estimate });
                      }} className="h-9 pr-7 text-sm" /><span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted">g</span></div>
                    </div>
                    {it.ingredients.length > 0 && <p className="mt-2 text-xs text-muted">Likely ingredients: {it.ingredients.join(', ')}</p>}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {it.protein_source && <Badge tone="brand">Protein</Badge>}{it.carb_source && <Badge tone="water">Carbs</Badge>}{it.fat_source && <Badge tone="move">Fats</Badge>}{it.fiber_rich && <Badge tone="score">Fiber-rich</Badge>}
                      {it.groups.map((g) => <Badge key={g}>{g.replace('_', ' ')}</Badge>)}
                    </div>
                    {it.estimate && !minor && (
                      <div className="mt-2 grid grid-cols-5 gap-1.5">
                        {(['calories', 'protein', 'carbs', 'fat', 'fiber'] as const).map((k) => (
                          <div key={k}><p className="text-[10px] uppercase tracking-wide text-faint">{k === 'calories' ? 'kcal' : `${k} g`}</p>
                            <NumberInput className="h-8 px-2 text-xs" value={it.estimate![k]} onChange={(n) => updItem(i, { estimate: { ...it.estimate!, [k]: n ?? 0 } })} /></div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                <button className="btn btn-ghost btn-sm" onClick={() => setResult({ ...result, items: [...result.items, { name: '', ingredients: [], portion: '', grams: null, confidence: 'high', groups: [], protein_source: false, carb_source: false, fat_source: false, fiber_rich: false, allergyWarning: null, estimate: minor ? null : { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }, edited: true }] })}><Plus className="h-4 w-4" />Add a food the AI missed</button>
              </div>
              {!minor && result.items.some((i) => i.estimate) && (
                <p className="mt-3 text-xs text-muted">Estimated total: {Math.round(result.items.reduce((s, i) => s + (i.estimate?.calories ?? 0), 0))} kcal · {Math.round(result.items.reduce((s, i) => s + (i.estimate?.protein ?? 0), 0))} g protein — approximate values from a photo, not verified nutrition facts.</p>
              )}
              <div className="mt-5 flex flex-wrap gap-2">
                <Button variant="primary" loading={saving} onClick={save}><Check className="h-4 w-4" />Save to journal</Button>
                <Button variant="secondary" onClick={() => { setResult(null); }}>Discard</Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
