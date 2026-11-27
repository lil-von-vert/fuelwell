import { db } from '@/lib/db';
import { json, withCtx } from '@/lib/api';
import { fitbitConfigured, FITBIT_SCOPES } from '@/lib/fitbit';

// Lists only integrations the user can actually use. Nothing unfinished or unconfigured is shown
// (App Store 2.1 / 2.3.1: no placeholder or unavailable features). Apple Health, Health Connect
// and Samsung Health will be added here once the native apps support them.
export const GET = withCtx(async (_req, ctx) => {
  const fitbit = await db.integration.findUnique({ where: { userId_provider: { userId: ctx.userId, provider: 'fitbit' } } });
  const providers = [];
  if (fitbit || fitbitConfigured()) {
    providers.push({
      id: 'fitbit', name: 'Fitbit', kind: 'web_api',
      status: fitbit ? 'connected' : 'available',
      lastSyncAt: fitbit?.lastSyncAt ?? null, lastError: fitbit?.lastError ?? null, scopes: FITBIT_SCOPES,
      data: ['Steps', 'Active minutes', 'Resting heart rate', 'Sleep duration', 'Logged exercise sessions'],
      detail: 'Connects securely through Fitbit’s official sign-in. You choose what to share on Fitbit’s consent screen and can disconnect at any time.',
    });
  }
  return json({ providers });
});
