'use client';
import Link from 'next/link';
import { ChevronRight, LogOut } from 'lucide-react';
import { api, useApi } from '@/lib/client';
import { Card, Loading } from '@/components/ui';
import { NAV_GROUPS } from '@/components/nav';

// Mobile hub: everything that doesn't fit in the bottom navigation.
export default function MePage() {
  const me = useApi<{ firstName: string; lastName: string; username: string }>('/api/me');
  if (!me.data) return <Loading />;
  return (
    <div className="space-y-5">
      <Card className="card-pad flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-lg font-semibold text-brand-ink">{me.data.firstName[0]}{me.data.lastName[0]}</span>
        <div className="min-w-0 flex-1"><p className="font-semibold">{me.data.firstName} {me.data.lastName}</p><p className="text-sm text-muted">@{me.data.username}</p></div>
        <Link href="/settings" className="btn btn-secondary btn-sm">Edit profile</Link>
      </Card>
      {NAV_GROUPS.filter((g) => g.title).map((g) => (
        <section key={g.title}>
          <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-faint">{g.title}</p>
          <Card className="divide-y divide-line">
            {g.items.map((it) => (
              <Link key={it.href} href={it.href} className="flex items-center gap-3 px-4 py-3 hover:bg-subtle">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-subtle text-muted"><it.icon className="h-[18px] w-[18px]" /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{it.label}</span>{it.desc && <span className="block text-xs text-muted">{it.desc}</span>}</span>
                <ChevronRight className="h-4 w-4 text-faint" />
              </Link>
            ))}
          </Card>
        </section>
      ))}
      <button className="btn btn-secondary w-full" onClick={async () => { await api('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }}><LogOut className="h-4 w-4" />Sign out</button>
    </div>
  );
}
