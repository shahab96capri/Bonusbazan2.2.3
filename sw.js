/* Offline-first service worker for the app shell. Bump CACHE when shipping changes. */
const CACHE = 'bonusbazan-v3';
const ASSETS = [
  './', 'index.html', 'css/styles.css', 'js/app.js', 'js/jalali.js',
  'vendor/jalaali.min.js', 'vendor/chart.umd.js', 'vendor/fa-solid-subset.css',
  'vendor/fonts/Vazirmatn-Variable.woff2', 'vendor/fonts/fa-solid-900.woff2',
  'manifest.webmanifest', 'icon.svg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request).then((hit) => {
      const net = fetch(e.request).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net; // cache-first, refreshed in the background
    })
  );
});
