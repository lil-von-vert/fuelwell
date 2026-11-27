'use client';
import Link from 'next/link';
import { ChevronRight, LifeBuoy, LogOut, Trash2 } from 'lucide-react';
import { LegalLinks } from '@/components/legal';
import { api, go, useApi } from '@/lib/client';
import { Card, Loading } from '@/components/ui';
import { BOTTOM_NAV, NAV_GROUPS } from '@/components/nav';

// Everything that doesn't fit in the main navigation, as one simple list.
const SHOWN = new Set(BOTTOM_NAV.map((i) => i.href));
const ITEMS = NAV_GROUPS.flatMap((g) => g.items).filter((i) => !SHOWN.has(i.href));

export default function MePage() {
  const me = useApi<{ firstName: string; lastName: string; username: string }>('/api/me');
  if (!me.data) return <Loading />;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <Link href="/settings" className="card flex items-center gap-3 p-4 hover:bg-subtle">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-lg font-semibold text-white">{me.data.firstName[0]}{me.data.lastName[0]}</span>
        <span className="min-w-0 flex-1"><span className="block font-semibold">{me.data.firstName} {me.data.lastName}</span><span className="block text-sm text-muted">@{me.data.username}</span></span>
        <ChevronRight className="h-4 w-4 text-faint" />
      </Link>
      <Card className="divide-y divide-line">
        {ITEMS.map((it) => (
          <Link key={it.href} href={it.href} className="flex items-center gap-3 px-4 py-3.5 hover:bg-subtle">
            <it.icon className="h-5 w-5 text-muted" />
            <span className="flex-1 text-[15px] font-medium">{it.label}</span>
            <ChevronRight className="h-4 w-4 text-faint" />
          </Link>
        ))}
      </Card>
      <Card className="divide-y divide-line">
        <Link href="/support" className="flex items-center gap-3 px-4 py-3.5 hover:bg-subtle"><LifeBuoy className="h-5 w-5 text-muted" aria-hidden /><span className="flex-1 text-[15px] font-medium">Help & contact</span><ChevronRight className="h-4 w-4 text-faint" aria-hidden /></Link>
        <Link href="/settings?section=privacy" className="flex items-center gap-3 px-4 py-3.5 hover:bg-subtle"><Trash2 className="h-5 w-5 text-muted" aria-hidden /><span className="flex-1 text-[15px] font-medium">Export or delete my data</span><ChevronRight className="h-4 w-4 text-faint" aria-hidden /></Link>
      </Card>
      <LegalLinks className="text-sm text-muted" />
      <button className="btn btn-secondary w-full" onClick={async () => { await api('/api/auth/logout', { method: 'POST' }); go('/login', { replace: true }); }}><LogOut className="h-4 w-4" />Sign out</button>
    </div>
  );
}
