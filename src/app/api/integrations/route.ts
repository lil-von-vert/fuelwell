import { db } from '@/lib/db';
import { json, withCtx } from '@/lib/api';
import { fitbitConfigured, FITBIT_SCOPES } from '@/lib/fitbit';

export const GET = withCtx(async (_req, ctx) => {
  const fitbit = await db.integration.findUnique({ where: { userId_provider: { userId: ctx.userId, provider: 'fitbit' } } });
  return json({
    providers: [
      {
        id: 'fitbit', name: 'Fitbit', kind: 'web_api',
        status: fitbit ? 'connected' : fitbitConfigured() ? 'available' : 'not_configured',
        lastSyncAt: fitbit?.lastSyncAt ?? null, lastError: fitbit?.lastError ?? null, scopes: FITBIT_SCOPES,
        data: ['Steps', 'Active minutes', 'Resting heart rate', 'Sleep duration', 'Logged exercise sessions'],
        detail: fitbitConfigured() ? 'Connects securely through Fitbit’s official OAuth sign-in. You choose what to share on Fitbit’s consent screen and can disconnect at any time.' : 'The server administrator needs to add FITBIT_CLIENT_ID and FITBIT_CLIENT_SECRET (see README) before Fitbit can be connected.',
      },
      {
        id: 'apple_health', name: 'Apple Health', kind: 'native_only', status: 'unavailable',
        detail: 'Apple Health (HealthKit) data can only be read by a native iOS/watchOS app on the device — Apple does not offer a web API. FuelWell is a web app, so it cannot connect directly. Use manual logging below, or connect Fitbit if you use one.',
      },
      {
        id: 'health_connect', name: 'Google Health Connect', kind: 'native_only', status: 'unavailable',
        detail: 'Health Connect stores data on your Android phone and is only available to native Android apps through its on-device API. A web app cannot read it. (The older Google Fit REST API has been shut down for new apps.)',
      },
      {
        id: 'samsung_health', name: 'Samsung Health', kind: 'native_only', status: 'unavailable',
        detail: 'Samsung Health has no public web API. On Android it can share data into Health Connect, which is also native-only.',
      },
    ],
  });
});
