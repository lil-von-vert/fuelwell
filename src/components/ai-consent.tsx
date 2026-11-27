'use client';
import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { api, setAiConsentAsker } from '@/lib/client';
import { Button, Modal } from './ui';
import { useToast } from './toast';

/** Exactly what is sent to the AI provider. Keep in sync with profileSummary() in src/lib/ai.ts. */
export function AiConsentText() {
  return (
    <div className="space-y-3 text-[14px] leading-relaxed text-muted">
      <p>
        FuelWell’s AI features (photo scan, describing a meal, meal ideas, the assistant and AI-written plan tips) are run by{' '}
        <b className="text-ink">Anthropic</b>, the company behind Claude.
      </p>
      <div>
        <p className="font-medium text-ink">When you use one, FuelWell sends Anthropic:</p>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>the photo or text you submit</li>
          <li>a short profile summary: first name, age, goals, foods you like and avoid, allergies and diet, schedule, activity, and any health details you added (like conditions or injuries)</li>
        </ul>
      </div>
      <p>Anthropic uses it only to answer you and doesn’t train its models on it. Nothing is sent until you allow it, and you can turn this off anytime in Settings → Data &amp; privacy.</p>
    </div>
  );
}

/**
 * Shows the AI permission sheet whenever an AI request is refused for missing consent.
 * Mounted once in the signed-in app shell.
 */
export function AiConsentHost() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef<{ promise: Promise<boolean>; resolve: (ok: boolean) => void } | null>(null);

  useEffect(() => {
    setAiConsentAsker(() => {
      if (pending.current) return pending.current.promise; // several AI requests at once share one sheet
      let resolve!: (ok: boolean) => void;
      const promise = new Promise<boolean>((r) => { resolve = r; });
      pending.current = { promise, resolve };
      setOpen(true);
      return promise;
    });
    return () => setAiConsentAsker(null);
  }, []);

  function finish(ok: boolean) {
    pending.current?.resolve(ok);
    pending.current = null;
    setOpen(false);
  }
  async function allow() {
    setBusy(true);
    try {
      await api('/api/ai-consent', { method: 'PUT', body: { consent: true } });
      finish(true);
    } catch (e) {
      toast.error((e as Error).message);
      finish(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={() => finish(false)} title="Allow AI features?" size="sm"
      footer={<><Button onClick={() => finish(false)}>Not now</Button><Button variant="primary" loading={busy} onClick={allow}><Sparkles className="h-4 w-4" />Allow</Button></>}>
      <AiConsentText />
    </Modal>
  );
}
