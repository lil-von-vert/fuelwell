'use client';
import { useEffect, useRef, useState } from 'react';
import { Bot, MessageSquarePlus, Send, Trash2, TriangleAlert, User, History } from 'lucide-react';
import { AI_CONSENT_CODE, api, apiUrl, askAiConsent, useApi } from '@/lib/client';
import { Button, Card, CopyButton, Loading, Notice, PageHeader, cx } from '@/components/ui';
import { useToast } from '@/components/toast';
import { ReportButton } from '@/components/report-button';

type Msg = { id?: string; role: 'user' | 'assistant'; content: string };
const SUGGESTIONS = ['What should I eat for breakfast?', 'Give me a quick lunch idea.', 'What can I eat before my workout?', 'What should I eat after training?', 'Give me a healthy recipe using chicken and rice.', 'What can I order at a restaurant?', 'What are some high-fiber foods?', 'Help me plan my grocery shopping.', 'What meals can I prepare in 15 minutes?', 'What are alternatives to Greek yogurt?'];

/** Minimal, safe markdown renderer (bold, bullets, numbered lists, headings) — no HTML injection. */
function Markdown({ text }: { text: string }) {
  const lines = text.split('\n');
  const out: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const inline = (s: string, k: number) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={`${k}-${i}`}>{p.slice(2, -2)}</strong> : <span key={`${k}-${i}`}>{p}</span>));
  const flush = () => {
    if (!list) return;
    const L = list.ordered ? 'ol' : 'ul';
    out.push(<L key={out.length} className={cx('my-1.5 space-y-1 pl-5', list.ordered ? 'list-decimal' : 'list-disc')}>{list.items.map((it, i) => <li key={i}>{inline(it, i)}</li>)}</L>);
    list = null;
  };
  lines.forEach((ln, i) => {
    const b = ln.match(/^\s*[-*•]\s+(.*)/);
    const n = ln.match(/^\s*\d+[.)]\s+(.*)/);
    if (b || n) {
      const ordered = !!n;
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; }
      list.items.push((b ?? n)![1]);
      return;
    }
    flush();
    const h = ln.match(/^#{1,4}\s+(.*)/);
    if (h) out.push(<p key={i} className="mt-2 font-semibold">{inline(h[1], i)}</p>);
    else if (ln.trim()) out.push(<p key={i} className="my-1">{inline(ln, i)}</p>);
  });
  flush();
  return <div className="text-[15px] leading-relaxed">{out}</div>;
}

export default function AssistantPage() {
  const convs = useApi<{ conversations: { id: string; title: string; updatedAt: string }[]; aiConfigured: boolean; firstName: string }>('/api/assistant');
  const toast = useToast();
  const [convId, setConvId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs]);

  async function open(id: string) {
    setShowHistory(false);
    const c = await api<{ messages: Msg[] }>(`/api/assistant/${id}`);
    setConvId(id);
    setMsgs(c.messages);
  }
  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || streaming) return;
    setInput('');
    setMsgs((m) => [...m, { role: 'user', content }, { role: 'assistant', content: '' }]);
    setStreaming(true);
    try {
      const post = () => fetch(apiUrl('/api/assistant'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId: convId ?? undefined, message: content }) });
      let res = await post();
      // AI features need explicit permission: ask, then send again if the user allows it.
      if (res.status === 403) {
        const j = await res.clone().json().catch(() => null);
        if (j?.code === AI_CONSENT_CODE && (await askAiConsent())) res = await post();
      }
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: 'The assistant is unavailable right now.' }));
        throw new Error(err.error);
      }
      const id = res.headers.get('X-Conversation-Id');
      if (id) setConvId(id);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = dec.decode(value, { stream: true });
        setMsgs((m) => { const c = [...m]; c[c.length - 1] = { role: 'assistant', content: c[c.length - 1].content + chunk }; return c; });
      }
      convs.reload(true);
    } catch (e) {
      toast.error((e as Error).message);
      setMsgs((m) => m.slice(0, -1));
    } finally { setStreaming(false); }
  }
  async function del(id: string) {
    await api(`/api/assistant/${id}`, { method: 'DELETE' });
    if (id === convId) { setConvId(null); setMsgs([]); }
    convs.reload(true);
  }

  if (!convs.data) return <Loading />;
  const history = (
    <div className="space-y-1">
      <Button variant="soft" size="sm" className="mb-2 w-full" onClick={() => { setConvId(null); setMsgs([]); setShowHistory(false); }}><MessageSquarePlus className="h-4 w-4" />New conversation</Button>
      {convs.data.conversations.map((c) => (
        <div key={c.id} className={cx('group flex items-center gap-1 rounded-lg', c.id === convId ? 'bg-subtle' : 'hover:bg-subtle')}>
          <button className="min-w-0 flex-1 truncate px-2.5 py-2 text-left text-sm" onClick={() => open(c.id)}>{c.title}</button>
          <button className="btn btn-ghost btn-icon h-7 w-7 opacity-60 group-hover:opacity-100" onClick={() => del(c.id)} aria-label="Delete conversation"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      ))}
      {!convs.data.conversations.length && <p className="px-2 text-xs text-muted">No conversations yet.</p>}
    </div>
  );

  return (
    <div>
      <PageHeader title="AI Nutrition Assistant" subtitle="Knows your preferences, allergies and schedule. Not a substitute for a doctor or registered dietitian." actions={<Button size="sm" variant="secondary" className="lg:hidden" onClick={() => setShowHistory(!showHistory)}><History className="h-4 w-4" />History</Button>} />
      {!convs.data.aiConfigured && <Notice tone="warn" icon={<TriangleAlert className="h-4 w-4 text-warn" />} className="mb-4"><b>The assistant isn’t available right now.</b> Please try again later. Everything else in FuelWell still works.</Notice>}
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <Card className={cx('card-pad h-fit', showHistory ? 'block' : 'hidden lg:block')}>{history}</Card>
        <Card className="flex h-[calc(100dvh-260px)] min-h-[420px] flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {!msgs.length && (
              <div className="flex flex-col items-center py-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-score-soft text-score"><Bot className="h-6 w-6" /></div>
                <p className="mt-3 font-medium">Hi {convs.data.firstName}, what can I help with?</p>
                <div className="mt-5 flex max-w-2xl flex-wrap justify-center gap-2">{SUGGESTIONS.map((s) => <button key={s} className="chip" disabled={!convs.data!.aiConfigured} onClick={() => send(s)}>{s}</button>)}</div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={cx('flex gap-3', m.role === 'user' && 'flex-row-reverse')}>
                <div className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', m.role === 'user' ? 'bg-brand-soft text-brand' : 'bg-score-soft text-score')}>{m.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}</div>
                <div className={cx('max-w-[85%] rounded-2xl px-4 py-2.5', m.role === 'user' ? 'bg-brand text-white' : 'bg-subtle')}>
                  {m.role === 'assistant' ? (m.content ? <><Markdown text={m.content} />{!(streaming && i === msgs.length - 1) && <div className="-mb-1 -ml-2 mt-1 flex flex-wrap items-center gap-1"><CopyButton text={() => m.content.replace(/\*\*/g, '').replace(/^#+\s*/gm, '')} /><ReportButton kind="assistant" excerpt={m.content} /></div>}</> : <span className="inline-flex gap-1 py-2"><span className="h-2 w-2 animate-bounce rounded-full bg-faint" /><span className="h-2 w-2 animate-bounce rounded-full bg-faint [animation-delay:.15s]" /><span className="h-2 w-2 animate-bounce rounded-full bg-faint [animation-delay:.3s]" /></span>) : <p className="whitespace-pre-wrap text-[15px]">{m.content}</p>}
                </div>
              </div>
            ))}
            <div ref={bottom} />
          </div>
          <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <textarea rows={1} className="input min-h-[44px] flex-1 resize-none py-2.5" placeholder={convs.data.aiConfigured ? 'Ask about meals, recipes, groceries, training fuel…' : 'The assistant isn’t available right now'} value={input} disabled={!convs.data.aiConfigured}
              onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
            <Button variant="primary" type="submit" loading={streaming} disabled={!input.trim() || !convs.data.aiConfigured} disabledReason={!convs.data.aiConfigured ? 'The assistant isn’t available right now.' : 'Type a message first.'} aria-label="Send"><Send className="h-4 w-4" /></Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
