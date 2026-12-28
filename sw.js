// Gemaakt door bouw/07_inpakken.py: bewaart de schil van de kaart zodat hij zonder internet opent.
const V = "pistekaart-schil-f31786ee";
const SCHIL = ["./", "index.html", "stijl.css", "manifest.webmanifest", "js/app.js", "js/config.js", "js/dag.js", "js/hulp.js", "js/iconen.js", "js/kaart.js", "js/route.js", "js/stand.js", "lib/maplibre-gl-worker.mjs", "lib/maplibre-gl.css", "lib/maplibre-gl.mjs", "lib/pmtiles.js", "fonts/kaart-500.woff2", "fonts/kaart-750.woff2", "fonts/sofia-sans-smal.woff2", "fonts/sofia-sans.woff2", "iconen/icoon-180.png", "iconen/icoon-192.png", "iconen/icoon-512.png", "iconen/icoon-masker-512.png", "data/koppeling.json", "data/liften.json", "data/net.json", "data/pistes.json", "data/plekken.json", "js/pakket.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SCHIL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('pistekaart-schil-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.pmtiles') || u.pathname.endsWith('/stand.json')) return;
  e.respondWith(caches.open(V).then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
