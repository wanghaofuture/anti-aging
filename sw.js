/* sw.js — 循证肌研所 v3 离线与即时更新缓存策略 */
const CACHE_NAME = 'de-lab-v3-1';
const PRECACHE = [
  './',
  './index.html',
  './404.html',
  './manifest.json',
  './css/00-tokens.css',
  './css/01-reset.css',
  './css/02-layout.css',
  './css/03-components.css',
  './css/04-views.css',
  './js/app.js',
  './js/core/config.js',
  './js/core/dom.js',
  './js/core/store.js',
  './js/core/router.js',
  './js/core/data.js',
  './js/core/fx.js',
  './js/core/ai.js',
  './js/core/search.js',
  './js/components/icons.js',
  './js/components/shell.js',
  './js/components/drawer.js',
  './js/components/palette.js',
  './js/components/ai-drawer.js',
  './js/components/sku-drawer.js',
  './data/catalog.js',
  './assets/de_interaction_engine.js',
  './assets/de_refs_filter.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Network-First for HTML, CSS, JS, and live JSON (with strict res.ok guard)
  if (
    req.mode === 'navigate' ||
    /\.(html|css|js|mjs)$/i.test(url.pathname) ||
    url.pathname.endsWith('/') ||
    /\/data\/(refs|live_feed|prices|catalog|brands)\.json$/i.test(url.pathname)
  ) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // Stale-While-Revalidate for static icons/images
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetched = fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      }).catch(() => cached);
      return cached || fetched;
    })
  );
});
