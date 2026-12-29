/* sw.js — 循证肌研所轻量 PWA 离线缓存 */
const CACHE_NAME = 'de-lab-v80';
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
  './evidence_excluded.html',
  './privacy.html',
  './manifest.json',
  './data/catalog.js',
  './assets/de_v21_shared.css',
  './assets/de_interaction_engine.js',
  './assets/de_v21_shared.js',
  './assets/de_refs_filter.js',
  './assets/de_ai_copilot.js',
  './assets/de_brand_dossier.css',
  './assets/de_brand_dossier.js'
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

  // HTML 页面与实时数据优先走网络（确保发布新版后刷新即可看到最新修复，离线时回退缓存）
  if (req.mode === 'navigate' || /\.(html|css|js)$/i.test(url.pathname) || url.pathname.endsWith('/') || /\/data\/(refs|live_feed|prices)\.json/.test(url.pathname)) {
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
