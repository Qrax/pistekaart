// Bustijden per lijn en per halte: welke kanten een lijn op gaat, wat er op een dag vertrekt en welke lijn iemand zoekt.
// Zonder scherm en zonder kaart, dus ook te gebruiken in node (test: node test/buslijn.test.mjs). Rekent op de Bus uit bus.js; het scherm is buslijnscherm.js.
// Tijden zijn seconden op de dag. Een halte heet zoals op het bord; beide kanten van de weg hebben dezelfde naam en tellen als een halte.
import { norm } from './hulp.js';
import { afstand } from './route.js';

// van deze folders is maar bij een paar haltes een tijd bekend en zegt bus.json dat niet zelf (daar staat `schat` alleen als het voor de hele lijn geldt)
const DEELS = new Set(['Morzine']);
const naam = (bus, h) => bus.haltes[h][0], plek = (bus, h) => bus.haltes[h].slice(1, 3);
export const ongeveer = (bus, pi, i) => i > 0 && (!!bus.p[pi].schat || DEELS.has(bus.lijnen[bus.p[pi].l].net));
const uniek = l => [...new Set(l)], bewaard = new WeakMap(), geheugen = bus => { let g = bewaard.get(bus); if (!g) bewaard.set(bus, g = { r: [], b: new Map() }); return g; };

// ---------- de kanten van een lijn: ritten die dezelfde haltes in dezelfde volgorde aandoen horen bij elkaar, ook als de een verder rijdt
export function kanten(bus, l) {
  const g = geheugen(bus); if (g.r[l]) return g.r[l]; const uit = [];
  const P = bus.p.map((p, pi) => ({ pi, p, n: p.h.map(h => naam(bus, h)), ritten: (p.r || []).reduce((a, [s, m]) => a + m.length * bus.diensten[s].split('1').length, 0) + (p.i || []).reduce((a, [s, van, tot, e]) => a + (tot - van) / e * bus.diensten[s].split('1').length, 0) })).filter(x => x.p.l === l).sort((a, b) => b.n.length - a.n.length || b.ritten - a.ritten);
  const eens = (a, b) => { const pos = new Map(); b.n.forEach((n, i) => { if (!pos.has(n)) pos.set(n, i); }); const s = uniek(a.n).map(n => pos.get(n)).filter(i => i != null); let v = 0; for (let i = 1; i < s.length; i++) v += s[i] > s[i - 1] ? 1 : -1; return v; };
  for (const x of P) { let b = null; for (const k of uit) { const v = Math.max(...k.x.map(y => eens(x, y))); if (v > 0 && (!b || v > b.v)) b = { k, v }; } b ? b.k.x.push(x) : uit.push({ x: [x] }); }
  return g.r[l] = uit.map(({ x }) => { const m = new Map(); for (const q of x) m.set(q.p.naar, (m.get(q.p.naar) || 0) + q.ritten); return { p: x.map(q => q.pi), naar: [...m].sort((a, b) => b[1] - a[1]).map(q => q[0]), ritten: x.reduce((a, q) => a + q.ritten, 0), n: uniek(x.flatMap(q => q.n)) }; }).sort((a, b) => b.ritten - a.ritten);
}
// 'Linga', 'Linga of Centre Sportif'. Zijn het er meer, dan de gewoonste; bij een rit die ergens anders heen gaat zegt het scherm dat erbij
export const kantNaam = k => k.naar.length === 2 && k.naar.join('').length < 34 && !k.naar[1].startsWith(k.naar[0]) && !k.naar[0].startsWith(k.naar[1]) ? k.naar.join(' of ') : k.naar[0];
export const opent = (bus, pi, i) => i < bus.p[pi].h.length - 1 && !bus.p[pi].geenIn?.includes(i); // kun je hier instappen

// ---------- wat vertrekt er bij een halte van een kant, op een dag
// { vast: [{ t, pi, i, naar, ca, let }], blok: [{ a, z, e, pi, i, naar, ca, let, eind }], kan: stapt hier ooit iemand in, uit: stopt hij hier }
export function vertrek(bus, k, halte, dag) {
  const d = bus.dienst(dag), vast = [], blok = []; let kan = false, uit = false;
  for (const pi of k.p) {
    const p = bus.p[pi]; p.h.forEach((h, i) => {
      if (naam(bus, h) !== halte) return; uit = true; if (!opent(bus, pi, i)) return; kan = true; const o = p.t[i] * 60, x = { pi, i, naar: p.naar, ca: ongeveer(bus, pi, i), let: p.let || null };
      for (const r of d[pi].r) if (!vast.some(q => q.t === r + o && q.naar === p.naar)) vast.push({ t: r + o, ...x }); for (const [a, z, e] of d[pi].i) blok.push({ a: a + o, z: z + o, e, eind: p.eind || null, ...x });
    });
  }
  return { vast: vast.sort((a, b) => a.t - b.t), blok: samenBlok(blok), kan, uit };
}
// twee blokken die op elkaar aansluiten of over dezelfde rit gaan worden er een
function samenBlok(l) { const uit = []; for (const b of l.sort((x, y) => x.a - y.a || y.z - x.z)) { const v = uit.find(q => q.e === b.e && q.naar === b.naar && b.a <= q.z + q.e); if (v) { if (b.z > v.z) v.z = b.z; } else uit.push({ ...b }); } return uit; }
// de eerstvolgende: hoogstens n vaste tijden, plus de blokken die nog lopen of komen
export function straks(v, nu, n = 3) { const vast = v.vast.filter(x => x.t >= nu - 30).slice(0, n), blok = v.blok.filter(b => b.z >= nu); return { vast, blok, eerst: Math.min(vast[0]?.t ?? Infinity, ...blok.map(b => Math.max(b.a, nu + b.e / 2))) }; }
export const grens = v => { const a = [...v.vast.map(x => x.t), ...v.blok.map(b => b.a)], z = [...v.vast.map(x => x.t), ...v.blok.map(b => b.z)]; return a.length ? { eerste: Math.min(...a), laatste: Math.max(...z) } : null; };

// ---------- haltes
export const haltesVan = (bus, l) => uniek(bus.p.filter(p => p.l === l).flatMap(p => p.h));
// de halte van een lijn (of van een kant ervan) waar je kunt instappen en die het dichtst bij een plek ligt: { h, d }
export function dichtst(bus, l, ll, k) { let b = null; bus.p.forEach((p, pi) => { if (p.l !== l || k && !k.p.includes(pi)) return; p.h.forEach((h, i) => { if (!opent(bus, pi, i)) return; const d = afstand(plek(bus, h), ll); if (!b || d < b.d) b = { h, d }; }); }); return b; }
// alles wat bij een halte stopt, de paal ernaast en die van een ander net erbij: [{ l, k, kant, halte, h, ...straks }], de eerste bus voorop
export function bijHalte(bus, hs, dag, nu) {
  const uit = []; for (const h of hs) for (const l of uniek(bus.p.filter(p => p.h.includes(h)).map(p => p.l))) kanten(bus, l).forEach((k, kant) => {
    const halte = naam(bus, h); if (uit.some(x => x.l === l && x.kant === kant) || !k.p.some(pi => bus.p[pi].h.some((q, i) => q === h && opent(bus, pi, i)))) return;
    const v = vertrek(bus, k, halte, dag); uit.push({ l, k, kant, halte, h, v, ...straks(v, nu) });
  });
  return uit.sort((a, b) => a.eerst - b.eerst || a.l - b.l);
}
// haltes bij een plek op de kaart: eerst op naam, anders wat er vlakbij staat
export function haltesBij(bus, ll, max = 90) { const l = bus.haltes.map((q, h) => ({ h, d: afstand(plek(bus, h), ll) })).filter(x => x.d < max && bus.p.some(p => p.h.includes(x.h))).sort((a, b) => a.d - b.d); return l.length ? uniek([...l.map(x => x.h), ...bus.groep(l[0].h).filter(h => bus.p.some(p => p.h.includes(h)))]) : []; }

// ---------- de bus naar huis: welke lijnen stoppen bij je huis, en waar stap je in: [{ l, k, kant, h, halte, uit, d, loop, v, ...straks }], de eerste bus voorop
// hier: waar je bent, of niets: dan telt de lijn vanaf zijn begin. Per lijn een instaphalte: samen het minst lopen, bij jou en bij huis
export function naarHuis(bus, huis, hier, dag, nu, { bij = 800, ver = 1500, n = 4 } = {}) {
  const thuis = bus.haltes.map((q, h) => afstand(plek(bus, h), huis)), van = hier && bus.haltes.map((q, h) => afstand(plek(bus, h), hier)), m = new Map();
  const eruit = (p, i) => { let z = -1; for (let j = i + 1; j < p.h.length; j++) if (thuis[p.h[j]] <= bij && !p.geenUit?.includes(j) && (z < 0 || thuis[p.h[j]] < thuis[p.h[z]])) z = j; return z; };
  bus.p.forEach((p, pi) => p.h.forEach((h, i) => {
    if (!opent(bus, pi, i) || !van && i || van && van[h] > thuis[h]) return; const z = eruit(p, i); if (z < 0) return; // ligt je huis dichterbij dan de halte, dan loop je
    const kost = thuis[p.h[z]] + (van ? van[h] : 0), b = m.get(p.l); if (!b || kost < b.kost) m.set(p.l, { l: p.l, pi, h, halte: naam(bus, h), uit: naam(bus, p.h[z]), d: van ? van[h] : null, loop: thuis[p.h[z]], kost });
  }));
  let l = [...m.values()]; if (van) { const dicht = l.filter(x => x.d <= ver); l = dicht.length ? dicht : l.filter(x => x.d <= 4000).sort((a, b) => a.d - b.d).slice(0, 2); }
  return l.map(({ pi, kost, ...x }) => {
    const K = kanten(bus, x.l), kant = K.findIndex(k => k.p.includes(pi)), k = K[kant], v = vertrek(bus, k, x.halte, dag), komt = q => { const z = eruit(bus.p[q.pi], q.i); return z >= 0 && naam(bus, bus.p[q.pi].h[z]) === x.uit; }; v.vast = v.vast.filter(komt); v.blok = v.blok.filter(komt); return { ...x, k, kant, v, ...straks(v, nu) };
  }).sort((a, b) => a.eerst - b.eerst || a.kost - b.kost || a.l - b.l).slice(0, n);
}

// ---------- de lijn op de kaart. Kennen we de weg tussen twee haltes, dan die; anders een rechte lijn die als schets getekend wordt
const OM = 1.9; // verder om dan dit is niet de weg van de bus: het stratenplan kent dan een stuk niet
export function stukken(bus, pi) {
  const g = geheugen(bus), p = bus.p[pi], uit = []; for (let i = 1; i < p.h.length; i++) {
    const a = p.h[i - 1], z = p.h[i], k = a < z ? `${a}-${z}` : `${z}-${a}`; let s = g.b.get(k);
    if (!s) { const A = plek(bus, Math.min(a, z)), Z = plek(bus, Math.max(a, z)), recht = afstand(A, Z); const q = p.h[i - 1] < p.h[i] ? [pi, i - 1, i] : null; let c = q ? bus.baan(...q) : bus.baan(pi, i - 1, i).slice().reverse(); const m = c.reduce((s, x, j) => j ? s + afstand(c[j - 1], x) : 0, 0), trein = bus.lijnen[p.l].trein, schets = trein || c.length < 3 && recht > 120 || m > recht * OM + 250; if (schets) c = [A, Z]; s = { k, a: Math.min(a, z), z: Math.max(a, z), c, schets: !!schets }; g.b.set(k, s); }
    uit.push(a < z ? s : { ...s, c: s.c.slice().reverse() });
  }
  return uit;
}
// alle stukken van alle lijnen een keer, met de lijnen die er rijden; f(n) mag tussendoor pauze nemen
export async function alleStukken(bus, pauze = async () => {}) {
  const m = new Map(); for (let pi = 0; pi < bus.p.length; pi++) { for (const s of stukken(bus, pi)) { const o = m.get(s.k); if (o) o.l.add(bus.p[pi].l); else m.set(s.k, { c: s.c, schets: s.schets, l: new Set([bus.p[pi].l]) }); } await pauze(); } return [...m.values()];
}

// ---------- zoeken: 'bus', 'lijn 1', 'bus naar linga', 'y91', 'navette morgins'. null: het gaat niet over bussen
const BUSWOORD = /^(?:bus|bussen|skibus|skibussen|pendelbus|navette|navettes|lijn|lijnen|buslijn|buslijnen|bustijden|dienstregeling|trein|treinen|shuttle)$/, LOOS = new Set('naar de het een in van op te is welke hoe laat gaat wanneer mijn tijden tijd en met'.split(' '));
export function zoekLijn(bus, tekst, hier) {
  const w = norm(tekst).split(' ').filter(Boolean), heeft = w.some(x => BUSWOORD.test(x)), rest = w.filter(x => !BUSWOORD.test(x) && !LOOS.has(x)); if (!rest.length && !heeft) return null;
  if (!heeft) { const l = bus.lijnen.map((x, i) => i).filter(i => { const n = norm(bus.lijnen[i].n).replace(/ /g, ''); return n.length > 1 && !/^\d+$/.test(n) && (n === rest.join('') || rest.join('').length > 3 && n.startsWith(rest.join(''))); }); return l.length ? { alle: false, l } : null; }
  const ver = l => hier ? dichtst(bus, l, hier)?.d ?? 1e9 : 0; if (!rest.length) { const t = w.some(x => /^trein/.test(x)) ? bus.lijnen.map((x, i) => i).filter(i => bus.lijnen[i].trein) : []; return t.length ? { alle: false, l: t } : { alle: true, l: [] }; }
  const l = bus.lijnen.map((x, i) => { const n = norm(x.n).split(' '), net = norm(x.net).split(' '), H = heeft ? haltesVan(bus, i).map(h => norm(naam(bus, h)).split(' ')) : []; let s = 0; for (const a of rest) { const p = n.includes(a) || n.join('') === rest.join('') ? 9 : n.some(q => a.length > 2 && q.startsWith(a)) ? 6 : net.some(q => a.length > 2 && q.startsWith(a)) ? 4 : a.length > 2 && H.some(h => h.some(q => q.startsWith(a))) ? 2 : 0; if (!p) return null; s += p; } return { i, s, d: ver(i) }; }).filter(Boolean);
  const top = Math.max(0, ...l.map(x => x.s)); return { alle: false, l: l.filter(x => top < 9 || x.s >= 9).sort((a, b) => b.s - a.s || a.d - b.d).slice(0, 6).map(x => x.i) };
}
