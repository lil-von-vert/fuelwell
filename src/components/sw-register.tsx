'use client';

import { useEffect } from 'react';
import { IS_NATIVE } from '@/lib/client';

/** Registers the offline service worker in production only (dev reloads stay uncached). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    // Not in the phone app: its screens are already bundled on the device.
    if (IS_NATIVE || process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}
