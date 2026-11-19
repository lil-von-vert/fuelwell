import type { MetadataRoute } from 'next';

// Lets FuelWell be installed to a phone's home screen and open full-screen like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'FuelWell — Nutrition & fitness',
    short_name: 'FuelWell',
    description: 'Personal meal plans, food scanning, water, workouts and progress in one place.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    categories: ['health', 'fitness', 'food'],
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  };
}
