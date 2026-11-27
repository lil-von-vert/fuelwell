'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

/** True in the iOS/Android app build (screens bundled in the app, API on the server). */
export const IS_NATIVE = process.env.NEXT_PUBLIC_NATIVE === '1';
const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? '';

/** Absolute API URL in the native app; same-origin path on the web. */
export function apiUrl(path: string) {
  return path.startsWith('/api/') ? API_BASE + path : path;
}

/**
 * Full navigation. On the web this reloads the page (fresh server checks); in the native app,
 * where pages are bundled files, it asks the in-app router (see NativeBridge) to navigate instead.
 */
export function go(path: string, opts: { replace?: boolean } = {}) {
  if (typeof window === 'undefined') return;
  if (IS_NATIVE) {
    window.dispatchEvent(new CustomEvent('fw:navigate', { detail: { path, replace: opts.replace ?? false } }));
    return;
  }
  if (opts.replace) window.location.replace(path);
  else window.location.href = path;
}

/** Server error code meaning "the user hasn't allowed AI features yet". */
export const AI_CONSENT_CODE = 'ai_consent_required';
let aiConsentAsker: (() => Promise<boolean>) | null = null;
/** Registered by <AiConsentHost/>; resolves true once the user allows AI features. */
export function setAiConsentAsker(fn: (() => Promise<boolean>) | null) {
  aiConsentAsker = fn;
}
export function askAiConsent() {
  return aiConsentAsker ? aiConsentAsker() : Promise.resolve(false);
}

export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; signal?: AbortSignal; retried?: boolean } = {}): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
    headers: opts.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    signal: opts.signal,
    cache: 'no-store',
  });
  if (res.status === 401 && typeof window !== 'undefined' && !path.startsWith('/api/auth')) {
    go('/login?next=' + encodeURIComponent(window.location.pathname));
  }
  const ct = res.headers.get('content-type') ?? '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  const code = (data as { code?: string })?.code;
  // AI features need explicit permission: ask once, then repeat the request if the user allows it.
  if (res.status === 403 && code === AI_CONSENT_CODE && !opts.retried && (await askAiConsent())) {
    return api<T>(path, { ...opts, retried: true });
  }
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string })?.error ?? `Request failed (${res.status})`, code);
  return data as T;
}

/** Fetch-on-mount hook with reload, plus a global "data changed" signal so widgets stay in sync. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pathRef = useRef(path);
  pathRef.current = path;

  const load = useCallback(async (silent = false) => {
    if (!pathRef.current) return;
    if (!silent) setLoading(true);
    try {
      const d = await api<T>(pathRef.current);
      setData(d);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (path) load();
  }, [path, load]);

  useEffect(() => {
    const h = () => load(true);
    window.addEventListener('fw:changed', h);
    return () => window.removeEventListener('fw:changed', h);
  }, [load]);

  return { data, error, loading, reload: load, setData };
}

/** Notify all mounted widgets that data changed (e.g. water added → dashboard ring updates). */
export function changed() {
  window.dispatchEvent(new Event('fw:changed'));
}
