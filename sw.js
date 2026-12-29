// Gemaakt door bouw/07_inpakken.py: bewaart de schil van de kaart zodat hij zonder internet opent.
const V = "pistekaart-schil-de5716ff";
const SCHIL = {"./": "5a4e5257d8", "index.html": "5a4e5257d8", "google.html": "ea1caa005e", "privacy.html": "89d11777e7", "stijl.css": "2659ee2e3d", "manifest.webmanifest": "536261249c", "js/afspreekscherm.js": "2a4bf6cf52", "js/afspreken.js": "d3dc3a97f4", "js/app.js": "fbcdc246c8", "js/bijwerken.js": "e8f6eda6eb", "js/bolkijker.js": "906ecc87b8", "js/bus.js": "7198126a87", "js/buslijn.js": "6f8712971d", "js/buslijnscherm.js": "ac342f4673", "js/camera.js": "5b57b70e2b", "js/camerascherm.js": "29f1ad1220", "js/config.js": "0de3b97388", "js/dag.js": "5c80fffb4b", "js/deeldag.js": "5f7d0d5ae4", "js/dried.js": "f7facf38ae", "js/fotolees.js": "e61098e71b", "js/fotoopslag.js": "1acc862a16", "js/fotoreken.js": "3a76f1d8b4", "js/fotoscherm.js": "5b3f1284a4", "js/gebied.js": "1b5e4fc00b", "js/gebiedkeuze.js": "42d798844f", "js/google.js": "a3003fbf43", "js/groep.js": "4bd3b14aa1", "js/groepen.js": "2e0effb8a0", "js/groepsdag.js": "a1495438bc", "js/harry.js": "e9ad7930ec", "js/hulp.js": "948388011a", "js/iconen.js": "5a21ebcea9", "js/invoer.js": "fcd527278d", "js/invoerscherm.js": "de2fc493f3", "js/jacht.js": "ce3661344f", "js/jachtscherm.js": "21af23fdc0", "js/kaart.js": "aeea92a211", "js/keur.js": "469b66ef72", "js/letters.js": "7665ca3595", "js/lucht.js": "7fbdeeeca9", "js/meldingen.js": "fad1a07456", "js/mist.js": "e393aa8658", "js/mistscherm.js": "425e2ea9ae", "js/nieuw.js": "8740bb90a4", "js/odh.js": "5d10e2ef74", "js/onderweg.js": "d5f8830256", "js/penningen.js": "d438f1e7be", "js/plan.js": "163622bfa6", "js/qr.js": "bac57c0ede", "js/reis.js": "d3fca6ed40", "js/route.js": "5f88e3fe06", "js/routebeeld.js": "5d901de691", "js/routemeld.js": "6ec070ed4a", "js/samen.js": "7823d85787", "js/skidag.js": "1c8a493866", "js/skidagscherm.js": "f919f435f6", "js/sneeuw.js": "5378f20ac1", "js/sneeuwscherm.js": "6092d4a112", "js/spraak.js": "48ebb1cba2", "js/stand.js": "33b561b66c", "js/stijlen.js": "6b7e35d53f", "js/thema.js": "0814228b12", "js/vallen.js": "124b8dce1d", "js/valscherm.js": "625da40396", "js/vandaag.js": "72371e3f11", "js/vandaagscherm.js": "f08064b95c", "js/vlieg.js": "e0a31286a5", "js/wens.js": "150e49f40d", "js/wensscherm.js": "077550cbb9", "js/zakstand.js": "884c29be66", "js/zon.js": "6791b2f247", "js/zonscherm.js": "13927b087c", "lib/maplibre-gl-worker.mjs": "fd8b754fbc", "lib/maplibre-gl.css": "f93fe18e5d", "lib/maplibre-gl.mjs": "3088055b5d", "lib/pmtiles.js": "ca16879182", "fonts/inter.woff2": "7daf57df20", "fonts/kaart-500.woff2": "d9096d6dba", "fonts/kaart-750.woff2": "958a71397d", "iconen/google.png": "ffdcb14805", "iconen/icoon-180.png": "5e6a844c00", "iconen/icoon-192.png": "f8b228c2dd", "iconen/icoon-512.png": "3a8d71cd40", "iconen/icoon-masker-512.png": "96d07b2cb3", "iconen/melding.png": "9d9a38afe0", "data/baan.json": "beb7549275", "data/bus.json": "0dc7cf964a", "data/koppeling.json": "9558c9bc1b", "data/liften.json": "1dbed3443a", "data/lopen.json": "f9dbadf0ff", "data/net.json": "097db0c426", "data/pistes.json": "5ea5aadd57", "data/plekken.json": "4ecb5e12d5", "data/soort.json": "2dec4b88ee", "js/pakket.js": "79b9e30d42"};
// vlak na een publicatie geeft het netwerk soms nog een oud bestand. Klopt de inhoud niet, dan nog eens langs de tussenopslag, en anders wachten we met de hele nieuwe versie: nooit oud en nieuw door elkaar
// wat al op de telefoon staat en gelijk bleef halen we niet opnieuw op: dat scheelt bij elke nieuwe versie een paar MB
// de eerste poging mag uit de tussenopslag van de browser komen: bij de eerste keer openen haalde de pagina al deze bestanden net op, en de som eronder zegt of het de goede zijn
const somVan = async r => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 10);
async function haal(c, u) {
  for (const k of await caches.keys()) if (k.startsWith('pistekaart-schil-')) { const r = await (await caches.open(k)).match(u); if (r && SCHIL[u] && await somVan(r) === SCHIL[u]) return k === V || c.put(u, r); }
  for (const extra of ['', '?v=' + SCHIL[u]]) {
    const r = await fetch(new Request(u + extra, { cache: extra ? 'reload' : 'default' })); if (!r.ok) throw new Error(u + ' ' + r.status);
    if (await somVan(r) === SCHIL[u] || !SCHIL[u] || extra && /(\/|html)$/.test(u)) return c.put(u, r); // een doorgeefserver mag iets in de html zetten
  }
  throw new Error('nog een oude versie: ' + u);
}
// viel het internet weg tijdens het ophalen, dan raakt Safari bij de volgende poging bestanden kwijt terwijl hij zegt dat het goed ging. Zonder internet opende de kaart dan niet. Dus nakijken, en zo nodig met een lege kast opnieuw
async function vul() { const c = await caches.open(V), l = Object.keys(SCHIL); await Promise.all(l.map(u => haal(c, u))); return (await Promise.all(l.map(u => c.match(u)))).every(Boolean); }
self.addEventListener('install', e => e.waitUntil(vul().then(ok => ok || caches.delete(V).then(vul)).then(ok => { if (!ok) throw new Error('niet alles is bewaard'); return self.skipWaiting(); })));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('pistekaart-schil-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.pmtiles') || u.pathname.endsWith('/stand.json')) return;
  e.respondWith(caches.open(V).then(async c => (await c.match(e.request.mode === 'navigate' && !/\/(google|privacy|demo-ontwerpen)\.html$/.test(u.pathname) ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
// ---------- meldingen. Vanaf deze regel komt alles uit bouw/sw_melding.js; de demo (demo/server.mjs) geeft alleen dit stuk, zonder iets te bewaren
// Wat erin staat maakt server/werker.js: k soort, t titel, b tekst, g merk, u waar een tik heen gaat, w voor wie, n hoe laat
const LINK = /^#(afspraak|nood|tel)=[a-z0-9]{1,24}$/, KAART = /\/(index\.html)?$/, kaarten = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => KAART.test(new URL(c.url).pathname));
// staat de kaart in beeld, dan vragen we hem of hij het zelf laat zien (js/meldingen.js). Alleen op een echt ja houden we ons stil: een pagina die vastzit of is uitgelogd zegt niets
const vraagKaarten = (l, m) => new Promise(ja => { let n = l.length; if (!n) return ja(false); setTimeout(ja, 5000, false); for (const c of l) { const k = new MessageChannel(); k.port1.onmessage = e => { if (e.data === true) ja(true); else if (!--n) ja(false); }; c.postMessage({ melding: m }, [k.port2]); } });
async function meld(m) {
  if (typeof m?.t !== 'string') m = { t: 'Pistekaart', b: 'Er is nieuws in je groep. Tik om te kijken.', g: 'nieuws' }; const merk = String(m.g || 'nieuws'), nood = m.k === 'nood';
  const gezien = await vraagKaarten((await kaarten()).filter(c => c.visibilityState === 'visible'), m);
  const o = { body: String(m.b || ''), tag: merk, lang: 'nl', icon: 'iconen/icoon-192.png', badge: 'iconen/melding.png', timestamp: m.n || Date.now(), data: { u: LINK.test(m.u) ? m.u : '' } };
  if (!gezien) return self.registration.showNotification(m.t, { ...o, renotify: m.k !== 'ant', requireInteraction: nood, vibrate: nood ? [300, 150, 300, 150, 300] : [200, 100, 200] }); // een volgend antwoord vervangt het vorige zonder weer te trillen
  // Safari trekt het abonnement in als er drie keer niets te zien was, ook als de kaart openstaat: daar tonen we hem stil en halen we hem meteen weg
  if (/AppleWebKit/.test(navigator.userAgent) && !/Chrom(e|ium)\//.test(navigator.userAgent)) { await self.registration.showNotification(m.t, { ...o, silent: true }); for (const n of await self.registration.getNotifications({ tag: merk })) n.close(); }
}
self.addEventListener('push', e => { let m = null; try { m = e.data.json(); } catch { /* onleesbaar: dan de algemene tekst, want niets tonen mag niet */ } e.waitUntil(meld(m)); });
// de kaart gaat dicht terwijl er een route liep (js/routemeld.js): die melding klopt dan niet meer. Twee keer, want hij kan er net nog bij komen
self.addEventListener('message', e => { const tag = e.data?.weg; if (tag !== 'route') return; const weg = async () => { for (const n of await self.registration.getNotifications({ tag })) n.close(); }; e.waitUntil(weg().then(() => new Promise(k => setTimeout(k, 1200))).then(weg)); });
self.addEventListener('notificationclick', e => {
  const u = e.notification.data?.u || ''; e.notification.close(); e.waitUntil((async () => {
    const l = await kaarten(), c = l.find(q => q.visibilityState === 'visible') || l[0];
    if (c) try { await c.focus(); if (u) c.postMessage({ open: u }); return; } catch { /* mag niet naar voren: dan een nieuwe */ } return self.clients.openWindow('./' + u);
  })());
});
