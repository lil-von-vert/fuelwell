import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { exchangeCode, syncFitbit } from '@/lib/fitbit';
import { loadContext } from '@/lib/context';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (msg: string) => NextResponse.redirect(new URL(`/integrations?${msg}`, url.origin));
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL('/login', url.origin));
  const jar = await cookies();
  const raw = jar.get('fw_fitbit_oauth')?.value;
  jar.delete('fw_fitbit_oauth');
  if (url.searchParams.get('error')) return back('fitbit=denied');
  const code = url.searchParams.get('code');
  let saved: { verifier: string; state: string } | null = null;
  try { saved = raw ? JSON.parse(raw) : null; } catch { saved = null; }
  if (!code || !saved || saved.state !== url.searchParams.get('state')) return back('fitbit=invalid_state');
  try {
    await exchangeCode(user.id, code, saved.verifier, url.origin);
    await syncFitbit(await loadContext(user.id), 7).catch((e) => console.error('initial Fitbit sync failed', e));
    return back('fitbit=connected');
  } catch (e) {
    console.error(e);
    return back('fitbit=error');
  }
}
