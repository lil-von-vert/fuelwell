'use client';
import { useEffect, useRef, useState } from 'react';
import { Barcode, Camera, Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import { api, changed, useApi, IS_NATIVE } from '@/lib/client';
import { Badge, Button, Confirm, Empty, EstimateTag, Field, Input, Loading, Modal, Notice, NumberInput, Select, Spinner } from './ui';
import { useToast } from './toast';

export type Food = {
  id?: string; name: string; brand: string; servingSize: number | null; servingUnit: string | null; ingredients: string | null; category: string;
  calories: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null; nutritionSource: string; barcode?: string | null;
  isFavorite?: boolean; isCustom?: boolean; timesLogged?: number;
};
const CATS = ['fruit', 'vegetable', 'protein', 'dairy', 'grain', 'snack', 'beverage', 'dessert', 'other'].map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) }));
const blank: Food = { name: '', brand: '', servingSize: null, servingUnit: 'g', ingredients: null, category: 'other', calories: null, protein: null, carbs: null, fat: null, fiber: null, nutritionSource: 'label' };

type BarcodeDetectorT = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

function BarcodeScanner({ onCode, onClose }: { onCode: (c: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = false;
    (async () => {
      const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => BarcodeDetectorT }).BarcodeDetector;
      if (!BD) { setErr(IS_NATIVE ? 'Camera barcode scanning isn’t available on this phone yet. Type the barcode number instead.' : 'Barcode scanning isn’t supported in this browser (it works in Chrome on Android and some desktop browsers). Type the barcode number instead.'); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const det = new BD({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
        const loop = async () => {
          if (stop || !video.current) return;
          try {
            const codes = await det.detect(video.current);
            if (codes[0]?.rawValue) { onCode(codes[0].rawValue); return; }
          } catch { /* keep trying */ }
          setTimeout(loop, 300);
        };
        loop();
      } catch {
        setErr('Camera access was blocked or isn’t available. You can type the barcode number instead.');
      }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [onCode]);
  return (
    <div className="relative overflow-hidden rounded-xl bg-black">
      {err ? <div className="bg-surface p-4"><Notice tone="warn">{err}</Notice></div> : <video ref={video} className="aspect-video w-full object-cover" playsInline muted />}
      {!err && <div className="pointer-events-none absolute inset-x-10 top-1/2 h-0.5 -translate-y-1/2 bg-danger/80" />}
      <button className="btn btn-secondary btn-icon absolute right-2 top-2" onClick={onClose} aria-label="Close scanner"><X className="h-4 w-4" /></button>
    </div>
  );
}

export function FoodModal({ open, initial, onClose, onSaved }: { open: boolean; initial?: Food | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState<Food>(blank);
  const [code, setCode] = useState('');
  const [scan, setScan] = useState(false);
  const [lookup, setLookup] = useState<{ busy: boolean; note?: string | null }>({ busy: false });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setF(initial ?? blank); setCode(initial?.barcode ?? ''); setScan(false); setLookup({ busy: false }); } }, [open, initial]);

  async function find(c: string) {
    setScan(false);
    setCode(c);
    setLookup({ busy: true });
    try {
      const r = await api<{ found: boolean; food?: Food & { servingLabel?: string }; note?: string; message?: string; source?: string }>(`/api/foods/barcode?code=${encodeURIComponent(c)}`);
      if (r.found && r.food) {
        if (r.source === 'personal') { setLookup({ busy: false, note: 'This barcode is already in your foods.' }); setF({ ...blank, ...r.food }); return; }
        setF({ ...f, ...r.food, brand: r.food.brand ?? '', category: f.category });
        setLookup({ busy: false, note: r.note });
      } else setLookup({ busy: false, note: r.message });
    } catch (e) { setLookup({ busy: false, note: (e as Error).message }); }
  }

  async function save() {
    if (!f.name.trim()) return toast.error('Give the food a name.');
    setBusy(true);
    try {
      const body = { ...f, barcode: code || null, brand: f.brand ?? '' };
      delete (body as Partial<Food>).id; delete (body as Partial<Food>).timesLogged; delete (body as Partial<Food>).isCustom;
      if (f.id) await api(`/api/foods/${f.id}`, { method: 'PUT', body: { ...body, barcode: undefined } });
      else await api('/api/foods', { body });
      toast.success(f.id ? 'Food updated' : 'Food added to your database');
      changed();
      onSaved();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }

  const num = (k: 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber', label: string) => (
    <Field label={label}><NumberInput value={f[k]} onChange={(n) => setF({ ...f, [k]: n })} /></Field>
  );

  return (
    <Modal open={open} onClose={onClose} size="lg" title={f.id ? 'Edit food' : 'Create a custom food'} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save food</Button></>}>
      <div className="space-y-4">
        {!f.id && (
          <div className="rounded-xl border border-line p-3">
            <p className="mb-2 flex items-center gap-2 text-sm font-medium"><Barcode className="h-4 w-4" />Packaged food? Look it up by barcode</p>
            {scan ? <BarcodeScanner onCode={find} onClose={() => setScan(false)} /> : (
              <div className="flex gap-2">
                <Input inputMode="numeric" placeholder="Barcode number" value={code} onChange={(e) => setCode(e.target.value)} />
                <Button variant="secondary" onClick={() => setScan(true)} aria-label="Scan with camera"><Camera className="h-4 w-4" /></Button>
                <Button variant="soft" disabled={code.replace(/\D/g, '').length < 6} loading={lookup.busy} onClick={() => find(code)}>Look up</Button>
              </div>
            )}
            {lookup.note && <p className="mt-2 text-xs text-muted">{lookup.note}</p>}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Food name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Brand" optional><Input value={f.brand} onChange={(e) => setF({ ...f, brand: e.target.value })} /></Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Serving size"><NumberInput value={f.servingSize} onChange={(n) => setF({ ...f, servingSize: n })} /></Field>
          <Field label="Unit"><Input value={f.servingUnit ?? ''} onChange={(e) => setF({ ...f, servingUnit: e.target.value })} /></Field>
          <Field label="Category"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} options={CATS} /></Field>
        </div>
        <Field label="Ingredients" optional><Input value={f.ingredients ?? ''} onChange={(e) => setF({ ...f, ingredients: e.target.value })} /></Field>
        <div>
          <p className="label">Nutrition per serving <span className="font-normal text-faint">(from the label, where available)</span></p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">{num('calories', 'kcal')}{num('protein', 'Protein g')}{num('carbs', 'Carbs g')}{num('fat', 'Fat g')}{num('fiber', 'Fiber g')}</div>
          <div className="mt-2 flex items-center gap-2 text-xs text-muted">Source:
            <Select className="h-8 w-auto text-xs" value={f.nutritionSource} onChange={(e) => setF({ ...f, nutritionSource: e.target.value })} options={[{ value: 'label', label: 'Product label' }, { value: 'user', label: 'My own estimate' }, { value: 'verified', label: 'Verified database' }, { value: 'none', label: 'No nutrition info' }]} />
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function MyFoods({ isMinor }: { isMinor: boolean }) {
  const { data, reload } = useApi<{ foods: Food[] }>('/api/foods');
  const toast = useToast();
  const [edit, setEdit] = useState<Food | null | undefined>(undefined);
  const [del, setDel] = useState<Food | null>(null);
  const [q, setQ] = useState('');
  if (!data) return <Loading />;
  const foods = data.foods.filter((f) => f.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input className="max-w-xs" placeholder="Search your foods" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button variant="primary" size="sm" onClick={() => setEdit(null)}><Plus className="h-4 w-4" />Custom food</Button>
      </div>
      <p className="mb-3 text-sm text-muted">Every food you log is remembered here (no duplicates), so logging gets faster over time. Favourites and frequent foods are suggested first when you type.</p>
      {!data.foods.length ? <Empty title="Your personal food database is empty" text="Log a meal or create a custom food to get started." /> : (
        <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {foods.map((f) => (
            <div key={f.id} className="flex items-center gap-3 px-4 py-3">
              <button aria-label="Toggle favourite" onClick={async () => { await api(`/api/foods/${f.id}`, { method: 'PUT', body: { isFavorite: !f.isFavorite } }); reload(true); }}><Star className={`h-4 w-4 ${f.isFavorite ? 'fill-warn text-warn' : 'text-faint'}`} /></button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{f.name}{f.brand && <span className="font-normal text-muted"> · {f.brand}</span>}</p>
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  {f.servingSize ? `${f.servingSize} ${f.servingUnit ?? ''}` : 'No serving size'}
                  {f.calories != null && <span>· {Math.round(f.calories)} kcal</span>}
                  {f.timesLogged ? <span>· logged {f.timesLogged}×</span> : null}
                  {f.isCustom && <Badge>Custom</Badge>}
                  <EstimateTag source={f.nutritionSource} />
                </p>
              </div>
              <button className="btn btn-ghost btn-icon" aria-label="Edit" onClick={() => setEdit(f)}><Pencil className="h-4 w-4" /></button>
              <button className="btn btn-ghost btn-icon" aria-label="Delete" onClick={() => setDel(f)}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          {!foods.length && <p className="p-6 text-center text-sm text-muted">No matches.</p>}
        </div>
      )}
      <FoodModal open={edit !== undefined} initial={edit} onClose={() => setEdit(undefined)} onSaved={() => { setEdit(undefined); reload(true); }} />
      <Confirm open={!!del} onClose={() => setDel(null)} danger confirmLabel="Delete" title="Delete this food?" text={`“${del?.name}” will be removed from your personal database. Past journal entries are not affected.`}
        onConfirm={async () => { try { await api(`/api/foods/${del!.id}`, { method: 'DELETE' }); setDel(null); reload(true); } catch (e) { toast.error((e as Error).message); } }} />
    </div>
  );
}

export { Spinner };
