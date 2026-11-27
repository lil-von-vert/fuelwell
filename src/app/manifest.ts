import type { MetadataRoute } from 'next';

// Lets FuelWell be installed to a phone's home screen and open full-screen like an app.
// The PNG and maskable icons are what the Play Store / App Store packages (PWABuilder) need.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'FuelWell — Nutrition & fitness',
    short_name: 'FuelWell',
    description: 'Personal meal plans, food scanning, water, workouts and progress in one place.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    lang: 'en',
    dir: 'ltr',
    categories: ['health', 'fitness', 'food'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
}
