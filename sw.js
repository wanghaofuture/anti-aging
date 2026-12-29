/* sw.js — Network-First Service Worker (DERMA ATELIER v5.0) */
const CACHE = 'derma-atelier-v5-0';
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './favicon.svg',
  './styles/atelier.css?v=5.0',
  './data/catalog.js?v=5.0',
  './assets/de_interaction_engine.js?v=5.0',
  './assets/de_refs_filter.js?v=5.0',
  './media/hero_obsidian.jpg',
  './media/lab_prisms.jpg',
  './engine/kernel.js',
  './engine/knowledge.js',
  './engine/chemistry.js',
  './engine/intelligence.js',
  './engine/optics.js',
  './ui/canvas-cards.js',
  './ui/views.js',
  './ui/app.js?v=5.0'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r && r.ok) {
          const cp = r.clone();
          caches.open(CACHE).then((c) => c.put(e.request, cp)).catch(() => {});
        }
        return r;
      })
      .catch(() => caches.match(e.request).then((m) => m || caches.match('./index.html')))
  );
});
