import type { CapacitorConfig } from '@capacitor/cli';

// iOS and Android apps. Every screen is bundled in the app (`out/`, built by
// scripts/build-native.mjs); only API calls go to the FuelWell server over HTTPS.
const config: CapacitorConfig = {
  // Store identifier: can't be changed after the first release. Confirm before submitting.
  appId: 'com.fuelwellapp.app',
  appName: 'FuelWell',
  webDir: 'out',
  android: { allowMixedContent: false },
  ios: { contentInset: 'never' },
  plugins: {
    // Native networking: API requests (and their sign-in cookie) go straight to the server,
    // so the website's cookie and CORS rules stay strict.
    CapacitorHttp: { enabled: true },
    CapacitorCookies: { enabled: true },
    // Android edge-to-edge: env(safe-area-inset-*) works; dark icons on FuelWell's white screens.
    SystemBars: { insetsHandling: 'css', style: 'LIGHT', initialViewportFitValueHint: 'cover' },
    SplashScreen: { backgroundColor: '#ffffff', showSpinner: false },
    // presentationOptions []: while the app is open, reminders show inside FuelWell instead.
    LocalNotifications: { smallIcon: 'ic_stat_fuelwell', iconColor: '#49B467', presentationOptions: [] },
  },
};

export default config;
