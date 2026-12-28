// Gemaakt door bouw/07_inpakken.py: bewaart de schil van de kaart zodat hij zonder internet opent.
const V = "pistekaart-schil-97d5af71";
const SCHIL = ["./", "index.html", "google.html", "privacy.html", "stijl.css", "manifest.webmanifest", "js/app.js", "js/bijwerken.js", "js/config.js", "js/dag.js", "js/google.js", "js/groep.js", "js/groepen.js", "js/hulp.js", "js/iconen.js", "js/kaart.js", "js/nieuw.js", "js/plaatje.js", "js/plan.js", "js/qr.js", "js/route.js", "js/samen.js", "js/stand.js", "js/thema.js", "lib/maplibre-gl-worker.mjs", "lib/maplibre-gl.css", "lib/maplibre-gl.mjs", "lib/pmtiles.js", "fonts/inter.woff2", "fonts/kaart-500.woff2", "fonts/kaart-750.woff2", "iconen/google.png", "iconen/icoon-180.png", "iconen/icoon-192.png", "iconen/icoon-512.png", "iconen/icoon-masker-512.png", "data/koppeling.json", "data/liften.json", "data/net.json", "data/pistes.json", "data/plekken.json", "js/pakket.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SCHIL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('pistekaart-schil-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.pmtiles') || u.pathname.endsWith('/stand.json')) return;
  e.respondWith(caches.open(V).then(async c => (await c.match(e.request.mode === 'navigate' && !/\/(google|privacy)\.html$/.test(u.pathname) ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
