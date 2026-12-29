// Het plaatje bij je feedback: verkleinen, alles eraf halen wat geen beeld is, en op je telefoon bewaren tot het verstuurd is. Geen scherm; aanwijzen staat in js/aanwijs.js.
// Het staat in een eigen database, los van je foto's: "Foto's wissen" haalt je feedback dus niet leeg, en andersom.
import { ruimte } from './fotoopslag.js';

const NAAM = 'pistekaart-feedback', OUD = 60 * 864e5, STAPPEN = [[1600, .8], [1600, .66], [1400, .62], [1200, .58], [1000, .52], [800, .45]];
export const MEEST = 300000; // bytes; zelfde grens als in server/hulp/feedback.js

// ---------- alleen het beeld zelf
/* Een jpeg zonder de stukken waar iets anders in kan staan: plek, camera, datum, een klein voorbeeldje, opmerkingen. Blijven: APP0 (de maat van de punten) en APP14 (hoe de kleuren zijn opgeslagen).
   Het beeld komt altijd al van een tekenvlak, dus hier hoort niets meer in te zitten; Safari zet er zelf toch een blokje EXIF bij. Geeft null als het geen hele jpeg is. */
export function kaal(u) {
  if (!(u?.length > 100) || u[0] !== 0xff || u[1] !== 0xd8) return null; const uit = [u.subarray(0, 2)]; let i = 2;
  while (i + 4 <= u.length) {
    if (u[i] !== 0xff) return null; const m = u[i + 1]; if (m === 0xff) { i++; continue; } const n = 2 + (u[i + 2] << 8) + u[i + 3]; if (m < 0xc0 || m === 0xd8 || m === 0xd9 || n < 4 || i + n > u.length) return null;
    if (m === 0xda) { let e = u.length - 2; while (e > i && !(u[e] === 0xff && u[e + 1] === 0xd9)) e--; if (e <= i) return null; uit.push(u.subarray(i, e + 2)); const l = new Uint8Array(uit.reduce((a, b) => a + b.length, 0)); let p = 0; for (const s of uit) { l.set(s, p); p += s.length; } return l; }
    if (!(m > 0xe0 && m < 0xf0 && m !== 0xee || m === 0xfe)) uit.push(u.subarray(i, i + n)); i += n;
  }
  return null;
}
export const alsBasis = u => { let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t); };
export const alsBeeld = b => new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: 'image/jpeg' });

// ---------- verkleinen, tot het past
const tijdig = (p, ms) => { let t; return Promise.race([p, new Promise((_, mis) => { t = setTimeout(() => mis(new Error('traag')), ms); })]).finally(() => clearTimeout(t)); };
export async function klein(bron, w, h) { // bron: alles wat op een tekenvlak kan
  for (const [lang, q] of STAPPEN) {
    const k = Math.min(1, lang / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bron, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)), uit = { w: c.width, h: c.height }; c.width = c.height = 0; const u = b?.type === 'image/jpeg' && kaal(new Uint8Array(await b.arrayBuffer())); if (!u) throw new Error('leeg'); if (u.length <= MEEST) return { ...uit, b: u };
  }
  throw new Error('groot');
}
export async function uitBestand(f) { // een foto of schermafdruk van je telefoon. Hij gaat over een tekenvlak, dus wat er in het bestand stond blijft achter
  const url = URL.createObjectURL(f), i = new Image(); try { i.decoding = 'async'; i.src = url; await tijdig(i.decode ? i.decode() : new Promise((ok, mis) => { i.onload = ok; i.onerror = mis; }), 30000); if (!i.naturalWidth) throw new Error('leeg'); return await klein(i, i.naturalWidth, i.naturalHeight); } finally { i.src = ''; URL.revokeObjectURL(url); }
}

// ---------- bewaren. Lukt dat niet (privévenster, volle opslag), dan blijft het bestaan zolang de app openstaat
const los = new Map(); let db = null;
const open = () => db ||= new Promise((ok, mis) => { if (!globalThis.indexedDB) throw new Error('geen opslag'); const r = indexedDB.open(NAAM, 1); r.onupgradeneeded = () => r.result.createObjectStore('beeld'); r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; r.result.onclose = () => { db = null; }; ok(r.result); }; r.onerror = () => mis(r.error); r.onblocked = () => mis(new Error('blocked')); }).catch(e => { db = null; throw e; });
async function beurt(w, doe) { const d = await open(); return new Promise((ok, mis) => { let r; const t = d.transaction('beeld', w); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => mis(t.error || new Error('abort')); r = doe(t.objectStore('beeld')); }); }
export const Plaat = {
  // geeft false als het alleen in het geheugen staat. De kaart zonder internet gaat voor: op een bijna volle telefoon bewaren we niets
  async zet(id, q) { const p = { b: q.b, w: q.w, h: q.h, eigen: !!q.eigen, t: Date.now() }; los.set(id, p); try { if (!(await ruimte(0)).klein) return false; await beurt('readwrite', s => s.put(p, id)); los.delete(id); return true; } catch { return false; } },
  async haal(id) { if (los.has(id)) return los.get(id); try { const q = await beurt('readonly', s => s.get(id)); return q?.b?.length ? q : null; } catch { return null; } },
  async weg(id) { los.delete(id); try { await beurt('readwrite', s => s.delete(id)); } catch { /* er stond niets */ } },
  // opruimen: wat bij geen enkel bericht meer hoort, en wat al twee maanden ligt. Net gemaakt blijft staan, want het bericht erbij kan nog komen
  async ruim(ids) {
    const er = new Set(ids), nu = Date.now(); if (!globalThis.indexedDB) return; try { const k = await beurt('readonly', s => s.getAllKeys()); for (const id of k) { const q = await Plaat.haal(id); if (!q || nu - q.t > OUD || !er.has(id) && nu - q.t > 36e5) await Plaat.weg(id); } } catch { /* de volgende keer */ }
  },
};
