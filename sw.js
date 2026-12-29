/* sw.js — DERMA ATELIER v4.0 */
const CACHE = 'derma-atelier-v4-0';
const CORE = [
  './', './index.html', './404.html', './manifest.json',
  './styles/atelier.css',
  './engine/kernel.js', './engine/knowledge.js', './engine/chemistry.js',
  './engine/intelligence.js', './engine/optics.js',
  './ui/app.js', './ui/canvas-cards.js', './ui/views.js',
  './data/catalog.js', './assets/de_interaction_engine.js', './assets/de_refs_filter.js'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(CORE.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return;
  e.respondWith(
    fetch(req).then((r) => {
      if (r && r.ok) { const cl = r.clone(); caches.open(CACHE).then((c) => c.put(req, cl)); }
      return r;
    }).catch(() => caches.match(req))
  );
});
