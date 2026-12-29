// Mijn dag: maakt van losse gps-punten afdalingen en liften. Zonder scherm of kaart, dus te testen in node.
import { afstand, TEMPO } from './route.js';
import { topVan, snelheden, VAAG } from './topsnel.js';
import { wachtrij } from './lifttijd.js';

const MAXFOUT = 40, DREMPEL = 30, CEL = .003;
const WEG = 800, VLAK = .07; // zoveel meter zonder piste en vlakker dan zoveel: dat is de weg, niet de berg
export { VAAG };

// regel uit het logboek van de app: seconden,lengte,breedte,nauwkeurigheid,snelheid,hoogte
export const leesPunten = t => (t || '').split('\n').map(r => r.split(',').map(Number)).filter(r => r.length >= 6 && r.every(Number.isFinite));

export function schoon(p) {
  let uit = [], los = []; const kan = (v, q) => afstand([v[1], v[2]], [q[1], q[2]]) <= 45 * (q[0] - v[0]);
  for (const q of [...p].sort((a, b) => a[0] - b[0])) {
    if (q[3] > MAXFOUT) continue; const v = uit.at(-1);
    if (v && q[0] - v[0] < 1) continue;
    if (!v || kan(v, q)) { uit.push(q); los = []; continue; }
    // te ver weg. Kloppen er vijf achter elkaar wel met elkaar, dan zat de meting ervoor fout, zoals een eerste plek heel ergens anders
    const w = los.at(-1); if (!w || !kan(w, q)) los = [q]; else if (q[0] - w[0] >= 1) los.push(q); if (los.length < 5) continue;
    for (let k = 1; k < 5; k++) if (uit.length === k || uit.length > k && kan(uit.at(-1 - k), los[0])) { uit = [...uit.slice(0, -k), ...los]; los = []; break; }
  }
  return uit;
}

// lijnstukken van pistes en liften in een raster, zodat zoeken bij duizenden punten snel blijft
export class Zoeker {
  constructor(lijnen) { // [{id, c}]
    this.r = new Map();
    for (const { id, c } of lijnen) for (let i = 1, s = 0; i < c.length; i++) {
      const a = c[i - 1], b = c[i], l = afstand(a, b), st = { id, a, b, s, l }; s += l;
      for (let x = Math.floor(Math.min(a[0], b[0]) / CEL); x <= Math.floor(Math.max(a[0], b[0]) / CEL); x++) for (let y = Math.floor(Math.min(a[1], b[1]) / CEL); y <= Math.floor(Math.max(a[1], b[1]) / CEL); y++) { const k = x + ':' + y; if (!this.r.has(k)) this.r.set(k, []); this.r.get(k).push(st); }
    }
  }
  bij(p, max) { // per id de kleinste afstand: Map id -> {d, s}
    const uit = new Map(), x = Math.floor(p[0] / CEL), y = Math.floor(p[1] / CEL), gehad = new Set();
    for (let i = x - 1; i <= x + 1; i++) for (let j = y - 1; j <= y + 1; j++) for (const q of this.r.get(i + ':' + j) || []) {
      if (gehad.has(q)) continue; gehad.add(q);
      const kx = 77200, ky = 111200, dx = (q.b[0] - q.a[0]) * kx, dy = (q.b[1] - q.a[1]) * ky, ex = (p[0] - q.a[0]) * kx, ey = (p[1] - q.a[1]) * ky, l = dx * dx + dy * dy;
      const t = l ? Math.max(0, Math.min(1, (ex * dx + ey * dy) / l)) : 0, d = Math.hypot(ex - t * dx, ey - t * dy);
      if (d <= max && (!uit.has(q.id) || d < uit.get(q.id).d)) uit.set(q.id, { d, s: q.s + t * q.l });
    }
    return uit;
  }
}

// heen- en weerpunten in de hoogte: elk stuk omhoog of omlaag van minstens DREMPEL meter
function stukken(h) {
  const k = [0]; let richting = 0, uiterst = 0;
  for (let i = 1; i < h.length; i++) {
    if (richting >= 0 && h[i] > h[uiterst]) { uiterst = i; if (!richting && h[i] - h[k[0]] > DREMPEL) richting = 1; } else if (richting <= 0 && h[i] < h[uiterst]) { uiterst = i; if (!richting && h[k[0]] - h[i] > DREMPEL) richting = -1; }
    if (!richting) { if (h[i] - Math.min(...h.slice(k[0], i + 1)) > DREMPEL) richting = 1; else if (Math.max(...h.slice(k[0], i + 1)) - h[i] > DREMPEL) richting = -1; if (richting) uiterst = i; continue; }
    if (richting > 0 ? h[uiterst] - h[i] > DREMPEL : h[i] - h[uiterst] > DREMPEL) { k.push(uiterst); richting = -richting; uiterst = i; }
  }
  k.push(h.length - 1);
  return k.slice(1).map((b, i) => [k[i], b]).filter(([a, b]) => b > a && Math.abs(h[b] - h[a]) >= DREMPEL * .8);
}

// aan een stuk door; verwerkStap doet hetzelfde met adempauzes ertussen, voor inStukjes in plan.js
export function verwerk(...a) { const g = verwerkStap(...a); let r; do r = g.next(); while (!r.done); return r.value; }
// p: schone punten, h: hoogte per punt, D: {pd, liften}
export function* verwerkStap(p, h, D, zp = new Zoeker(D.pd.wegen.map(w => ({ id: w.p, c: w.c }))), zl = new Zoeker(D.liften.map(l => ({ id: l.id, c: l.c })))) {
  const n = p.length, leeg = { delen: [], afdalingen: 0, liften: 0, daal: 0, m: 0, top: 0, sec: 0, pistes: [], van: p[0]?.[0], tot: p.at(-1)?.[0] };
  if (n < 5) return leeg;
  // hoogte glad maken over een kwart minuut
  const g = h.map((_, i) => { let s = 0, c = 0; for (let j = i; j >= 0 && p[i][0] - p[j][0] <= 8; j--) if (h[j] != null) { s += h[j]; c++; } for (let j = i + 1; j < n && p[j][0] - p[i][0] <= 8; j++) if (h[j] != null) { s += h[j]; c++; } return c ? s / c : NaN; });
  for (let i = 0; i < n; i++) if (Number.isNaN(g[i])) g[i] = i ? g[i - 1] : g.find(x => !Number.isNaN(x)) ?? 0;
  const d = p.map((q, i) => i ? afstand([p[i - 1][1], p[i - 1][2]], [q[1], q[2]]) : 0);
  const v = snelheden(p, d);
  // zonder ontvangst schat Android je plek en snelheid (op 21 meter, steeds dezelfde snelheid): dat is geen topsnelheid, tenzij de hele dag zo vaag is
  const zacht = p.filter(q => q[3] <= VAAG).length <= n / 3;
  // 1. liftritten: een aaneengesloten stuk vlak langs de kabel, in een richting, over bijna de hele lengte
  const ritten = [], open = new Map(), klaar = (id, x) => {
    open.delete(id); const l = D.liften[id], ver = Math.abs(x.s1 - x.s0) / Math.max(1, l.len), neer = x.s1 < x.s0, dt = p[x.b][0] - p[x.a][0], tempo = dt / Math.max(30, l.min * 60);
    if (ver < .75 || x.d / x.n > 18 || (neer && !l.beide) || tempo < .55) return; // te snel voor de lift: dan was het de piste eronder
    ritten.push({ id, a: x.a, b: x.b, neer, d: x.d / x.n });
  };
  yield;
  for (let i = 0; i < n; i++) {
    if (!(i & 127)) yield; const hier = zl.bij([p[i][1], p[i][2]], 32);
    for (const [id, q] of hier) {
      const x = open.get(id); if (!x) { open.set(id, { a: i, b: i, s0: q.s, s1: q.s, n: 1, d: q.d, r: 0, mis: 0 }); continue; }
      const stap = q.s - x.s1; if (!x.r && Math.abs(q.s - x.s0) > 60) x.r = Math.sign(q.s - x.s0);
      if (x.r && stap * x.r < -60) { klaar(id, x); open.set(id, { a: i, b: i, s0: q.s, s1: q.s, n: 1, d: q.d, r: 0, mis: 0 }); continue; }
      if (!x.r && Math.abs(q.s - x.s0) < 25) x.a = Math.max(x.a, i - 1); // wachtrij hoort er niet bij
      if (!x.r || stap * x.r > 0) { x.s1 = q.s; x.b = i; } x.n++; x.d += q.d; x.mis = 0;
    }
    for (const [id, x] of [...open]) if (!hier.has(id) && (++x.mis > 4 || p[i][0] - p[x.b][0] > 90)) klaar(id, x);
  }
  for (const [id, x] of [...open]) klaar(id, x);
  ritten.sort((q, r) => q.d - r.d); const kabels = [];
  for (const r of ritten) if (!kabels.some(q => Math.min(q.b, r.b) - Math.max(q.a, r.a) > .3 * Math.min(q.b - q.a, r.b - r.a))) kabels.push(r);
  kabels.sort((q, r) => q.a - r.a);
  // 2. alles ertussen: afdalingen en stukken omhoog
  const delen = [], gereden = new Map(), tp = [0, 0];
  const vrij = (van, tot) => { if (tot - van > 3) for (const [a, b] of stukken(g.slice(van, tot + 1))) stuk(van + a, van + b); };
  const op = (a, b, x) => delen.push({ soort: 'op', a, b, t0: p[a][0], t1: p[b][0], h0: Math.round(g[a]), h1: Math.round(g[b]), ...x });
  // de bus of auto door het dal gaat ook omlaag, en vaak harder dan jij. Een lang, vlak stuk waar geen piste bij ligt is dus geen afdaling: { van, tot, m }
  const overDeWeg = (a, b) => {
    const uit = []; let s = null, w = a; const vlak = (i, j, m) => g[i] - g[j] < m * VLAK, sluit = () => {
      if (s && s.m > WEG && vlak(s.van, s.tot, s.m)) { // de halte ligt vaak naast de piste: de rit begint waar je voor het laatst stilstond
        const eerst = uit.at(-1)?.tot ?? a; for (let k = s.van, e = 0; k > eerst && e < 400; e += d[k--]) if (v[k] < 1) { s.van = k; break; } uit.push(s);
      }
      s = null;
    };
    for (let i = a + 1; i <= b; i++) {
      if (s && v[i] < 1 && s.m - s.hm > 100) { if (vlak(s.hier, i, s.m - s.hm)) s.hier = i, s.hm = s.m; else s = null; } // sta je stil na een steil stuk, dan was dat nog de berg
      const e = afstand([p[w][1], p[w][2]], [p[i][1], p[i][2]]); if (e < 25 && i < b) continue;
      if (zp.bij([p[i][1], p[i][2]], 35).size) { if (s && (s.bij += e) > 150) sluit(); } else { s ||= { van: w, tot: w, m: 0, bij: 0, hier: w, hm: 0 }; s.m += e; s.tot = i; s.bij = 0; } w = i; // een piste die even naast de weg ligt telt niet
    }
    sluit(); return uit;
  };
  const stuk = (a, b) => {
    if (g[b] > g[a]) return op(a, b);
    let van = a; for (const x of overDeWeg(a, b)) { if (x.van - van > 3 && g[van] - g[x.van] >= DREMPEL * .8) afdaling(van, x.van); op(x.van, x.tot, { weg: 1, m: Math.round(x.m) }); van = x.tot; }
    if (van === a || b - van > 3 && g[van] - g[b] >= DREMPEL * .8) afdaling(van, b);
  };
  const afdaling = (a, b) => {
    let m = 0, sec = 0, w = a, echt = 0, stil = 0; const per = new Map();
    for (let i = a + 1; i <= b; i++) {
      const dt = p[i][0] - p[i - 1][0]; if (d[i] / dt > .7 && dt < 60) { sec += dt; echt += dt; stil = 0; } else { stil += dt; if (stil <= 180) echt += dt; }
      const e = afstand([p[w][1], p[w][2]], [p[i][1], p[i][2]]); if (e < 25 && i < b) continue; w = i; m += e; // stappen van 25 m, anders telt gps-ruis mee
      let beste = null; for (const [id, q] of zp.bij([p[i][1], p[i][2]], 35)) if (!beste || q.d < beste.d) beste = { id, d: q.d };
      if (beste) per.set(beste.id, (per.get(beste.id) || 0) + e);
    }
    const pistes = [...per].filter(([id, x]) => x >= Math.min(250, D.pd.pistes[id].len * .5)).map(([id]) => id);
    for (const id of pistes) gereden.set(id, true);
    // hoe lang de standaard hierover doet, om je eigen tempo uit te halen; alleen als het echt over pistes ging
    const opP = [...per.values()].reduce((q, x) => q + x, 0); if (opP > 300 && opP > m * .7) { tp[0] += echt; tp[1] += [...per].reduce((q, [id, x]) => q + x / (TEMPO[D.pd.pistes[id].kleur] || 3.5), 0) * m / opP; }
    const t = topVan(p, { v, d, g, van: a + 2, tot: b - 1, zacht }); // waar en hoe hij gemeten is laat topscherm.js zien
    delen.push({ soort: 'af', a, b, t0: p[a][0], t1: p[b][0], h0: Math.round(g[a]), h1: Math.round(g[b]), m: Math.round(m), top: t.v, ti: t.i, hel: t.hel || 0, sec, pistes });
  };
  let vanaf = 0;
  for (const r of kabels) { vrij(vanaf, r.a); yield; delen.push({ soort: 'lift', lift: r.id, neer: r.neer, a: r.a, b: r.b, t0: p[r.a][0], t1: p[r.b][0], h0: Math.round(g[r.a]), h1: Math.round(g[r.b]) }); vanaf = r.b; }
  vrij(vanaf, n - 1);
  const af = delen.filter(x => x.soort === 'af');
  // wachten bij de lift: hoe lang je vlak voor vertrek in de rij stond, null als dat niet te zeggen is
  const rij = kabels.map((r, j) => { const { c, len } = D.liften[r.id], q = r.neer ? c.at(-1) : c[0]; return wachtrij(p, r.a, q, { van: j ? kabels[j - 1].b : 0, len }); });
  return { delen, afdalingen: af.length, liften: delen.filter(x => x.soort === 'lift').length, daal: af.reduce((s, x) => s + x.h0 - x.h1, 0), m: af.reduce((s, x) => s + x.m, 0), top: Math.max(0, ...af.map(x => x.top)), sec: af.reduce((s, x) => s + x.sec, 0), pistes: [...gereden.keys()], van: p[0][0], tot: p.at(-1)[0], tp: tp.map(Math.round), wachten: rij };
}
