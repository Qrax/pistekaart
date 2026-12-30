// Hoe druk is het op een webcam, en zit hij in de mist. Alleen rekenwerk, geen scherm, zodat test/drukte.test.mjs erbij kan.
// De getallen komen uit drukte.json: bouw/webcams/tel.py telt elk half uur de mensen op een paar openbare webcams. Nooit een getal zonder de tijd van de foto.
import { afstand } from './route.js';
import { dag, nuSec } from './hulp.js';

export const OUD = 75 * 60e3; // elk half uur een foto; mist er een, dan is hij nog net vers
const heel = x => Number.isInteger(x) && x >= 0, DAG = /^\d{4}-\d\d-\d\d$/;
// { id: { dag: [[minuut, mensen of null, zicht 0 1 2 of null], ...] } }, alleen wat klopt
export function leesDrukte(d) {
  if (d?.v !== 1 || !d.c || typeof d.c !== 'object') return null; const uit = {};
  for (const [id, dagen] of Object.entries(d.c)) for (const [k, l] of Object.entries(dagen || {})) if (DAG.test(k) && Array.isArray(l)) {
    const g = l.filter(x => Array.isArray(x) && heel(x[0]) && x[0] < 1440 && (x[1] == null || heel(x[1]) && x[1] < 2000) && (x[2] == null || [0, 1, 2].includes(x[2]))).sort((a, b) => a[0] - b[0]); if (g.length) (uit[id] ||= {})[k] = g;
  }
  return Object.keys(uit).length ? uit : null;
}
export const rond = n => n < 20 ? n : Math.round(n / 5) * 5; // de telling zit er een paar mensen naast, dus geen schijnprecisie
const deel = (l, q) => { const s = [...l].sort((a, b) => a - b), i = (s.length - 1) * q, j = Math.floor(i); return s[j] + (s[Math.min(j + 1, s.length - 1)] - s[j]) * (i - j); };

/* De laatste foto van een camera. d = de dagen van die camera, vandaag 'JJJJ-MM-DD', min = nu in minuten.
   null zonder foto van vandaag, anders { m, n, z, vers, niveau: 0 rustig, 1 gewoon, 2 druk of null, gewoon: aantal op andere dagen rond deze tijd of null }.
   Het niveau is voor deze plek: vergeleken met alle tellingen die er van deze camera zijn, dus pas vanaf tien stuks. */
export function stand(d, vandaag, min) {
  const l = (d?.[vandaag] || []).filter(x => x[0] <= min + 5); if (!l.length) return null; const [m, n, z] = l.at(-1), alle = Object.values(d).flat().map(x => x[1]).filter(x => x != null);
  const ander = Object.entries(d).filter(([k]) => k !== vandaag).flatMap(([, v]) => v.filter(x => x[1] != null && Math.abs(x[0] - m) <= 40).map(x => x[1]));
  const niveau = n == null || alle.length < 10 ? null : n < 5 || n <= deel(alle, .33) ? 0 : n >= deel(alle, .75) ? 2 : 1;
  return { m, n, z, vers: (min - m) * 60e3 <= OUD, niveau, gewoon: ander.length >= 2 ? Math.round(deel(ander, .5)) : null };
}
export const NIVEAU = ['Rustig', 'Gewoon', 'Druk'];
export const uur = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
// kort voor een rij: "Druk, rond 125 mensen om 11:17"
export function kort(s) {
  if (!s) return ''; if (s.z === 0) return `Mist of weinig zicht om ${uur(s.m)}`; if (s.n == null) return s.z == null ? '' : `${s.z === 1 ? 'Matig zicht' : 'Goed zicht'} om ${uur(s.m)}`;
  const n = `${s.n < 20 ? s.n || 'geen' : 'rond ' + rond(s.n)} ${s.n === 1 ? 'mens' : 'mensen'} om ${uur(s.m)}`; return s.vers && s.niveau != null ? `${NIVEAU[s.niveau]}, ${n}` : n[0].toUpperCase() + n.slice(1);
}

// ---------- hoe vol het rijvak voor een lift staat, op twee camera's die beneden bij de lift hangen (bouw/webcams/rij.py). Geen mensen en geen minuten: 0 is leeg, 100 zo vol als we het zagen, null is niet te zien
export const RIJVERS = 40 * 60e3, RIJKLAS = ['Geen rij', 'Korte rij', 'Lange rij', 'Rijvak vol'];
export const rijKlas = v => v < 10 ? 0 : v < 40 ? 1 : v < 70 ? 2 : 3;
// drukte.json, veld r: { lift: { dag: [[minuut, 0 tot en met 100 of null], ...] } }, met de sleutel uit rijen.js
export function leesRijcam(d) {
  if (d?.v !== 1 || !d.r || typeof d.r !== 'object' || Array.isArray(d.r)) return null; const uit = {};
  for (const [s, dagen] of Object.entries(d.r)) for (const [k, l] of Object.entries(dagen || {})) if (DAG.test(k) && Array.isArray(l)) {
    const g = l.filter(x => Array.isArray(x) && heel(x[0]) && x[0] < 1440 && (x[1] === null || heel(x[1]) && x[1] <= 100)).sort((a, b) => a[0] - b[0]); if (g.length) (uit[s] ||= {})[k] = g;
  }
  return Object.keys(uit).length ? uit : null;
}
// de laatste foto waar iets op te zien was, hoogstens 40 minuten oud: { v, k: klasse 0 tot en met 3, m: minuut, t: tijd van de foto in ms } of null
export function rijStand(dagen, nu = Date.now()) {
  const d = new Date(nu), min = Math.floor(nuSec(d) / 60), q = (dagen?.[dag(d)] || []).findLast(x => x[0] <= min + 5 && x[1] != null); if (!q) return null;
  const t = Math.floor(nu / 60e3) * 60e3 - (min - q[0]) * 60e3; return nu - t < RIJVERS ? { v: q[1], k: rijKlas(q[1]), m: q[0], t: Math.min(nu, t) } : null;
}

// ---------- welke camera's staan hier in de buurt
// lijnen: [[[lon, lat], ...], ...]. Geeft [{ c, d }], dichtstbij eerst
export function bij(cams, lijnen, max) {
  const uit = []; for (const c of cams) { if (!c.ll) continue; let d = 1e9; for (const l of lijnen) for (let i = 0; i < l.length; i++) d = Math.min(d, i ? totStuk(c.ll, l[i - 1], l[i]) : afstand(c.ll, l[i])); if (d <= max) uit.push({ c, d }); } return uit.sort((a, b) => a.d - b.d);
}
function totStuk(p, a, b) { const k = Math.cos(p[1] * Math.PI / 180), X = q => [(q[0] - p[0]) * k * 111320, (q[1] - p[1]) * 110574], [ax, ay] = X(a), [bx, by] = X(b), dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(ax + t * dx, ay + t * dy); }
