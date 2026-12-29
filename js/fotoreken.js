// Rekent uit wanneer en waar een foto gemaakt is: de klok van de camera gelijkzetten, de plek uit het spoor van Mijn dag halen, en foto's bundelen voor de kaart. Zonder scherm; test: node test/foto.test.mjs
// Een foto: { id, soort, l (wat de klok van de camera zei, zonder zone), u (zeker moment), gps (moment volgens de satellieten), ll (plek uit het bestand), hand (door jou aangewezen), reeks }. Tijden in seconden.
import { afstand } from './route.js';
import { dag } from './hulp.js';
const NF = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }), zones = new Map();
export function zoneSec(u) { const k = Math.floor(u / 3600); let z = zones.get(k); if (z == null) { const q = Object.fromEntries(NF.formatToParts(new Date(k * 36e5)).map(p => [p.type, +p.value])); z = Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute, q.second) / 1000 - k * 3600; zones.set(k, z); } return z; }
export const naarUtc = l => { const u = l - zoneSec(l - 3600); return l - zoneSec(u); }; // een klok die op Franse tijd staat
export const naarLokaal = u => u + zoneSec(u);
const midden = l => { const s = [...l].sort((a, b) => a - b), n = s.length; return n ? n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2 : null; };
const kaal = f => f.u ?? (f.l != null ? naarUtc(f.l) : f.gps ?? null); // het moment zonder correctie
export const moment = (f, klok) => { const t = kaal(f); return t == null ? null : f.u == null && f.l == null ? t : t + (klok?.[f.reeks]?.s || 0); };
// een reeks is een camera; zonder naam horen foto's uit hetzelfde soort bestand bij elkaar
export const reeksVan = f => (f.cam || (f.soort === 'film' ? 'Onbekende camera, video' : 'Onbekende camera')).slice(0, 60);

// ---------- het spoor: [[t, lon, lat, nauwkeurig, snelheid, hoogte]], op volgorde
const rond = (p, t) => { let a = 0, b = p.length; while (a < b) { const m = a + b >> 1; if (p[m][0] < t) a = m + 1; else b = m; } return a; };
export function opSpoor(p, t) { // { ll, d: seconden tot de naaste meting, ruw } of null. ruw = ongeveer
  if (!p.length || t == null) return null; const i = rond(p, t), a = p[i - 1], b = p[i];
  if (b && b[0] === t) return { ll: [b[1], b[2]], d: 0, ruw: false };
  if (a && b) { const gat = b[0] - a[0], ver = afstand([a[1], a[2]], [b[1], b[2]]), w = (t - a[0]) / gat; if (gat <= 120 || gat <= 5400 && ver < 120) return { ll: [a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w], d: Math.min(t - a[0], b[0] - t), ruw: gat > 120 && ver > 60 }; if (gat <= 900) return { ll: [a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w], d: Math.min(t - a[0], b[0] - t), ruw: true }; }
  const n = !a ? b : !b ? a : t - a[0] < b[0] - t ? a : b, d = Math.abs(n[0] - t); return d <= 600 ? { ll: [n[1], n[2]], d, ruw: d > 60 } : null;
}
// wanneer kwam je langs deze plek? Per keer het moment dat je er het dichtst bij was
export function langs(p, ll, ver = 45) {
  const uit = []; let q = null; const kx = Math.cos(ll[1] * Math.PI / 180) * 111320, ky = 111320, mx = ver * 1.5;
  for (let i = 0; i < p.length; i++) {
    let x = (p[i][1] - ll[0]) * kx, y = (p[i][2] - ll[1]) * ky, t = p[i][0], d = Math.hypot(x, y);
    if (i && p[i][0] - p[i - 1][0] < 120) { const X = (p[i - 1][1] - ll[0]) * kx, Y = (p[i - 1][2] - ll[1]) * ky, dx = x - X, dy = y - Y, L = dx * dx + dy * dy, w = L ? Math.max(0, Math.min(1, -(X * dx + Y * dy) / L)) : 1, e = Math.hypot(X + w * dx, Y + w * dy); if (e < d) { d = e; t = p[i - 1][0] + w * (p[i][0] - p[i - 1][0]); } }
    if (d > ver) { if (q && (d > mx || p[i][0] - q.eind > 180)) { uit.push(q); q = null; } continue; }
    if (!q) q = { t, d, begin: t, eind: t }; else { if (d < q.d) { q.t = t; q.d = d; } q.eind = t; }
  }
  if (q) uit.push(q); return uit;
}

// ---------- de klok van een camera
// { s, hoe: 'gps' (zeker), 'spoor' (de plekken passen), 'uur' (een voorstel), n, van } of null. dagen: { d: p }
export function klokVoorstel(fotos, dagen) {
  const l = fotos.filter(f => f.u == null && f.l != null); if (!l.length) return null;
  // 1. de satellieten: het verschil dat bij de meeste foto's terugkomt. Een plek van minuten oud geeft een te laat antwoord, dus de middelste telt
  const g = l.filter(f => f.gps != null).map(f => f.gps - naarUtc(f.l)); if (g.length) { const m = midden(g), bij = g.filter(x => Math.abs(x - m) < 180); if (bij.length * 2 > g.length || g.length === 1) return { s: Math.round(midden(bij)), hoe: 'gps', n: bij.length, van: l.length }; }
  const p = Object.values(dagen).filter(q => q.length).sort((a, b) => a[0][0] - b[0][0]); if (!p.length) return null;
  // 2. foto's met een plek maar zonder satelliettijd: wanneer was je daar?
  const met = l.filter(f => f.ll).slice(0, 60); if (met.length > 1) {
    const stemmen = []; met.forEach((f, i) => { const t = naarUtc(f.l); for (const q of p) for (const k of langs(q, f.ll, 40)) stemmen.push([k.t - t, i]); }); stemmen.sort((a, b) => a[0] - b[0]);
    let best = null; for (let a = 0, b = 0; a < stemmen.length; a++) { while (b < stemmen.length && stemmen[b][0] - stemmen[a][0] <= 60) b++; const wie = new Set(stemmen.slice(a, b).map(x => x[1])).size, s = midden(stemmen.slice(a, b).map(x => x[0])); if (!best || wie > best.wie || wie === best.wie && Math.abs(s) < Math.abs(best.s)) best = { wie, s }; }
    if (best && best.wie >= Math.max(2, met.length * .6)) return { s: Math.round(best.s), hoe: 'spoor', n: best.wie, van: met.length };
  }
  // 3. alleen tijden: valt er veel buiten je dagen, dan past er misschien een heel aantal uren
  const binnen = s => l.filter(f => { const t = naarUtc(f.l) + s; return p.some(q => t >= q[0][0] - 300 && t <= q.at(-1)[0] + 300); }).length, nul = binnen(0), van = l.length; if (van < 2 || nul >= van * .7) return null;
  let b = null; for (let u = 1; u <= 14; u++) for (const s of [u * 3600, -u * 3600]) { const n = binnen(s); if (!b || n > b.n) b = { s, n }; }
  if (b.n >= van * .8 && b.n >= nul + Math.max(2, van * .3)) return { s: b.s, hoe: 'uur', n: b.n, van }; return null;
}
// de foto hoort op deze plek: welke momenten kunnen het zijn? [{ t, s, d }], het kleinste verschil eerst
export function uitAanwijzen(f, ll, dagen, nu = 0) {
  const t0 = kaal(f); if (t0 == null) return []; let l = []; for (const ver of [35, 70, 140]) { for (const [d, p] of Object.entries(dagen)) for (const q of langs(p, ll, ver)) l.push({ d, t: Math.round(q.t), s: Math.round(q.t - t0) }); if (l.length) break; }
  return l.sort((a, b) => Math.abs(a.s - nu) - Math.abs(b.s - nu));
}
export function verschilTekst(s) { // 'loopt 1 uur en 3 min achter'
  const m = Math.round(Math.abs(s) / 60); if (!m) return Math.abs(s) < 5 ? 'loopt gelijk' : `loopt ${Math.round(Math.abs(s))} seconden ${s > 0 ? 'achter' : 'voor'}`; const d = Math.floor(m / 1440), u = Math.floor(m % 1440 / 60), r = m % 60;
  return `loopt ${[d && `${d} ${d === 1 ? 'dag' : 'dagen'}`, u && `${u} uur`, r && `${r} min`].filter(Boolean).join(' en ')} ${s > 0 ? 'achter' : 'voor'}`;
}

// ---------- de plek van een foto
// dagen: { d: { p, delen } }. Geeft { t, d, ll, hoe: 'hand' | 'bestand' | 'spoor', ruw, piste, lift, deel }. piste en lift zijn nummers
export function plaats(f, klok, dagen, { bijPiste, bijLift } = {}) {
  const t = moment(f, klok), d = t == null ? null : dag(new Date(t * 1000)), D = dagen[d], uit = { t, d }, sp = D ? opSpoor(D.p, t) : null;
  if (f.hand) Object.assign(uit, { ll: f.hand, hoe: 'hand' }); else if (f.ll && !(f.nauw > 400)) Object.assign(uit, { ll: f.ll, hoe: 'bestand', ruw: f.nauw > 100 }); else if (sp) Object.assign(uit, { ll: sp.ll, hoe: 'spoor', ruw: sp.ruw || f.t === 'bestand' /* de datum van het bestand kan van het bewaren zijn */ }); else if (f.ll) Object.assign(uit, { ll: f.ll, hoe: 'bestand', ruw: true });
  if (!uit.ll) return uit;
  const i = D?.delen ? D.delen.findIndex(x => t >= x.t0 && t <= x.t1) : -1, x = D?.delen?.[i]; if (i >= 0) uit.deel = i;
  const past = !sp || uit.hoe === 'spoor' || afstand(sp.ll, uit.ll) < 250; // zegt het spoor iets heel anders, dan geldt de plek
  if (x && past && x.soort === 'lift') { uit.lift = x.lift; return uit; }
  const q = bijPiste?.(uit.ll, 60, x && past && x.soort === 'af' ? x.pistes : null); if (q != null) { uit.piste = q; return uit; } const l = bijLift?.(uit.ll, 40); if (l != null && !(x && past)) uit.lift = l; return uit;
}

// ---------- bundels op de kaart: wat bij deze zoom over elkaar zou vallen, hoort bij elkaar
export function bundel(l, z, px = 54) { // l: [{ id, ll, t }]
  const S = 512 * 2 ** z, xy = ([lon, lat]) => { const s = Math.sin(lat * Math.PI / 180); return [(lon / 360 + .5) * S, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * S]; }, vak = new Map(), uit = [];
  for (const f of [...l].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1))) {
    const [x, y] = xy(f.ll), i = Math.floor(x / px), j = Math.floor(y / px); let b = null, bd = px; for (let a = i - 1; a <= i + 1; a++) for (let c = j - 1; c <= j + 1; c++) for (const q of vak.get(a + ',' + c) || []) { const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; b = q; } }
    if (b) { b.l.push(f); continue; } const n = { x, y, ll: f.ll, l: [f] }; uit.push(n); const k = i + ',' + j; if (vak.has(k)) vak.get(k).push(n); else vak.set(k, [n]);
  }
  return uit.map(({ ll, l: q }) => ({ ll, l: q, n: q.length, id: q[0].id }));
}
// "6 foto's", "1 video", "4 foto's en 2 video's"
export function telling(l) { const v = l.filter(f => f.soort === 'film').length, f = l.length - v, t = [f && `${f} ${f === 1 ? 'foto' : "foto's"}`, v && `${v} ${v === 1 ? 'video' : "video's"}`].filter(Boolean); return t.join(' en ') || "0 foto's"; }

// ---------- uit een kopie: alleen wat klopt komt binnen
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, ll_ = q => Array.isArray(q) && q.length === 2 && num(q[0], -180, 180) && num(q[1], -90, 90);
export function keurFoto(f) {
  if (!f || typeof f !== 'object' || typeof f.id !== 'string' || !/^[\w-]{6,60}$/.test(f.id)) return null; const uit = { id: f.id, soort: f.soort === 'film' ? 'film' : 'foto', naam: String(f.naam ?? '').slice(0, 120), cam: String(f.cam ?? '').slice(0, 60) };
  for (const k of ['l', 'u', 'gps']) if (num(f[k], 6e8, 4e9)) uit[k] = f[k]; if (num(f.h, -500, 9000)) uit.h = f.h; if (num(f.nauw, 0, 1e5)) uit.nauw = f.nauw; if (num(f.koers, 0, 360)) uit.koers = f.koers; if (num(f.duur, 0, 1e6)) uit.duur = f.duur;
  for (const k of ['ll', 'hand']) if (ll_(f[k])) uit[k] = f[k]; if (['equi', 'mis', 'vis', 'eac'].includes(f.bol)) uit.bol = f.bol; if (Array.isArray(f.deel) && f.deel.length === 4 && f.deel.every(x => num(x, 0, 1))) uit.deel = f.deel; if (Array.isArray(f.maat) && f.maat.length === 2 && f.maat.every(x => num(x, 1, 1e5))) uit.maat = f.maat; if (num(f.verh, .1, 10)) uit.verh = f.verh;
  if (['camera', 'zone', 'naam', 'kop', 'bestand'].includes(f.t)) uit.t = f.t; uit.reeks = reeksVan(uit); return uit;
}
