// Bewaart verkleinde foto's en hun gegevens op de telefoon zelf (IndexedDB). Het origineel blijft waar het was en er gaat niets naar een server.
// De kaart zonder internet gaat voor: foto's krijgen hoogstens een deel van de vrije ruimte, en er blijft altijd plek over voor de kaartpakken.
const NAAM = 'pistekaart-beeld', MB = 1048576, HOOGST = 300 * MB, RESERVE = 250 * MB, KLEIN = 40 * MB;
let db = null; const op = r => new Promise((ok, mis) => { r.onsuccess = () => ok(r.result); r.onerror = () => mis(r.error); });
function open() {
  return db ||= new Promise((ok, mis) => { const r = indexedDB.open(NAAM, 1); r.onupgradeneeded = () => { for (const n of ['foto', 'mini', 'groot', 'klok']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; r.result.onclose = () => { db = null; }; ok(r.result); }; r.onerror = () => { db = null; mis(r.error); }; r.onblocked = () => { db = null; mis(new Error('blocked')); }; });
}
// een schrijfbeurt is pas klaar als de hele beurt klaar is, anders mis je een volle schijf
async function beurt(w, namen, doe) { const d = await open(); return new Promise((ok, mis) => { let uit; const t = d.transaction(namen, w); t.oncomplete = () => ok(uit); t.onerror = t.onabort = () => mis(t.error || new Error('abort')); uit = doe(...namen.map(n => t.objectStore(n))); }); }
export const Beeld = {
  async alles() { const d = await open(), t = d.transaction(['foto', 'klok']), [f, kk, kv] = await Promise.all([op(t.objectStore('foto').getAll()), op(t.objectStore('klok').getAllKeys()), op(t.objectStore('klok').getAll())]); return { fotos: f, klok: Object.fromEntries(kk.map((k, i) => [k, kv[i]])) }; },
  zet: (f, mini, groot) => beurt('readwrite', ['foto', 'mini', 'groot'], (a, b, c) => { a.put(f, f.id); if (mini) b.put(mini, f.id); if (groot) c.put(groot, f.id); }),
  gegevens: l => beurt('readwrite', ['foto'], a => { for (const f of l) a.put(f, f.id); }),
  klok: (k, v) => beurt('readwrite', ['klok'], a => { if (v) a.put(v, k); else a.delete(k); }),
  async mini(ids) { const d = await open(), s = d.transaction('mini').objectStore('mini'); return Promise.all(ids.map(i => op(s.get(i)))); },
  async groot(id) { const d = await open(); return op(d.transaction('groot').objectStore('groot').get(id)); },
  weg: ids => beurt('readwrite', ['foto', 'mini', 'groot'], (a, b, c) => { for (const i of ids) { a.delete(i); b.delete(i); c.delete(i); } }),
  async leeg() { const d = await open(); d.close(); db = null; await new Promise((ok, mis) => { const r = indexedDB.deleteDatabase(NAAM); r.onsuccess = r.onblocked = () => ok(); r.onerror = () => mis(r.error); }); },
};
// wat past er nog? gebruikt = wat de foto's nu innemen. Geeft { groot, klein }: bytes voor grote beelden, en of een kleine er nog bij kan
export function past(gebruikt, { quota = 0, usage = 0 } = {}) { if (!quota) return { groot: Math.max(0, 60 * MB - gebruikt), klein: true }; const vrij = Math.max(0, quota - usage), top = Math.min(HOOGST, (vrij + gebruikt) * .4); return { groot: Math.max(0, Math.min(top - gebruikt, vrij - RESERVE)), klein: vrij > KLEIN }; }
export const ruimte = async gebruikt => past(gebruikt, await navigator.storage?.estimate?.().catch(() => null) || {});

// ---------- verkleinen
const tijdig = (p, ms, wat) => { let t; return Promise.race([p, new Promise((_, mis) => { t = setTimeout(() => mis(new Error(wat)), ms); })]).finally(() => clearTimeout(t)); };
const jpeg = (c, k) => new Promise((ok, mis) => c.toBlob(b => b ? b.arrayBuffer().then(ok, mis) : mis(new Error('leeg')), 'image/jpeg', k));
function teken(bron, w, h, bw, bh, sx = 0, sy = 0, sw = w, sh = h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bw)); c.height = Math.max(1, Math.round(bh)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bron, sx, sy, sw, sh, 0, 0, c.width, c.height); return c; }
// { mini, groot, verh } als ArrayBuffers; groot is er alleen als `max` is meegegeven
async function maakBeelden(bron, w, h, max, bol) {
  const k = max ? Math.min(1, max / Math.max(w, h)) : Math.min(1, 640 / Math.max(w, h)), c = teken(bron, w, h, w * k, h * k), m = bol ? Math.min(c.height, c.width / 2) : Math.min(c.width, c.height), v = teken(c, c.width, c.height, 216, 216, (c.width - m) / 2, (c.height - m) / 2, m, m);
  const uit = { mini: await jpeg(v, .74), verh: +(w / h).toFixed(4) }; if (max) uit.groot = await jpeg(c, bol ? .8 : .82); c.width = v.width = 0; return uit; // meteen vrijgeven: iPhones hebben weinig ruimte voor tekenvlakken
}
export async function verkleinFoto(blob, { bol, groot = true } = {}) {
  const url = URL.createObjectURL(blob), i = new Image(); try { i.decoding = 'async'; i.src = url; await tijdig(i.decode ? i.decode() : new Promise((ok, mis) => { i.onload = ok; i.onerror = mis; }), 30000, 'traag'); if (!i.naturalWidth) throw new Error('leeg'); return await maakBeelden(i, i.naturalWidth, i.naturalHeight, groot && (bol ? 4096 : 1600), bol); } finally { i.src = ''; URL.revokeObjectURL(url); }
}
export async function verkleinFilm(blob, { groot = true, bol } = {}) { // het beeld op een derde, hoogstens op 2 seconden
  const url = URL.createObjectURL(blob), v = document.createElement('video'), als = n => tijdig(new Promise((ok, mis) => { v.addEventListener(n, ok, { once: true }); v.addEventListener('error', () => mis(new Error('film')), { once: true }); }), 9000, 'traag');
  try { v.muted = v.playsInline = true; v.preload = 'auto'; const a = als('loadeddata'); v.src = url; v.load(); await a; if (!v.videoWidth) throw new Error('geen beeld'); const b = als('seeked'); v.currentTime = Math.min(2, (v.duration || 1) / 3); await b; return await maakBeelden(v, v.videoWidth, v.videoHeight, groot && 1280, bol); } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
}
