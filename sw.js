const CACHE = 'gymlog-shell-v4';
const SHELL = [
  './',
  './index.html',
  './app.js',
  './boot.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// Only handle same-origin app-shell requests. Google auth/API calls must always
// go straight to the network and are never intercepted here.
//
// Network-first: when you're online, you always get the current version of
// the app (no stuck-on-old-code confusion after an update). Only when the
// network request actually fails (you're offline) do we fall back to
// whatever was last cached, so the app still opens and logging still works
// with no connection.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;

  e.respondWith(
    // cache:'no-cache' revalidates with the server instead of trusting
    // GitHub Pages' 10-minute HTTP cache — otherwise index.html and app.js
    // can be served from different releases and the app crashes on start.
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
