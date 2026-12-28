/* sw.js — 循证肌研所轻量 PWA 离线缓存 */
const CACHE_NAME = 'de-lab-v37';
const PRECACHE = [
  './',
  './index.html',
  './shelf.html',
  './skin_ai.html',
  './tools.html',
  './dupes.html',
  './brands.html',
  './brand_avene.html',
  './brand_yuesai.html',
  './brand_cpb.html',
  './ingredients.html',
  './evidence.html',
  './manifest.json',
  './data/catalog.js',
  './assets/de_v21_shared.css',
  './assets/de_v21_shared.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // 实时数据（refs.json / live_feed.json / prices.json）优先走网络
  if (/\/data\/(refs|live_feed|prices)\.json/.test(url.pathname)) {
    event.respondWith(
      fetch(req).then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // 页面与共享资源：Stale-While-Revalidate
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
