// FuelWell service worker: lets the installed app show a friendly page when there's no internet.
// It never caches API responses or signed-in pages, so health data and logins stay off the device cache.
const CACHE = 'fuelwell-offline-v1';
const OFFLINE = '/offline.html';
const ASSETS = [OFFLINE, '/icons/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Only page loads get the offline fallback; everything else goes straight to the network.
  if (req.mode !== 'navigate') return;
  event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
});
