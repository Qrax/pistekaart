// Je tijd per piste, en per stuk van een piste. Zonder scherm of kaart, dus te testen in node.
// Een piste telt pas als je hem van boven tot onder reed: van het poortje iets onder het begin tot dat iets voor het eind, want bijna iedereen komt er een stukje lager op of gaat er eerder af. Stilstaan telt mee, net als bij een echte tijd.
import { afstand } from './route.js';
import { hoofdlijn } from './hulp.js';

export const REGEL = 1; // hoger als de telling verandert: dan rekent de kaart alle dagen opnieuw
const KX = 77200, KY = 111200, NAAST = 45, GAT = 25, KORT = 200, STUK = 650, MINSTUK = 250;

// de hoofdlijn van een piste als een lijn, met per punt hoe ver het van boven is. null als er een echt gat in zit
export function lijnVan(pd, id) {
  const p = pd.pistes[id], c = [], s = []; if (!p?.naam || p.weg) return null;
  for (const deel of hoofdlijn(pd, p)) for (const [i, q] of deel.entries()) { const v = c.at(-1); if (!v) { c.push(q); s.push(0); continue; } const d = afstand(v, q); if (d < .5) continue; if (!i && d > 60) return null; c.push(q); s.push(s.at(-1) + d); }
  return c.length > 1 && s.at(-1) >= KORT ? { c, s, len: s.at(-1) } : null;
}
// het dichtste punt op de lijn, alleen tussen van en tot: een piste die langs zichzelf loopt springt zo niet
function opLijn(L, x, y, van, tot) {
  let b = null; const { c, s } = L; for (let i = 1; i < c.length; i++) {
    if (s[i] < van || s[i - 1] > tot) continue; const ax = c[i - 1][0] * KX, ay = c[i - 1][1] * KY, dx = c[i][0] * KX - ax, dy = c[i][1] * KY - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0, d = Math.hypot(ax + t * dx - x, ay + t * dy - y);
    if (!b || d < b.d) b = { d, s: s[i - 1] + t * (s[i] - s[i - 1]) };
  } return b;
}
/* Waar de stukken beginnen en eindigen: liefst waar een andere piste of een lift erbij komt, want dat herken je onderweg. poort: meters vanaf boven, n: wat daar is.
   Een korte piste heeft geen stukken, alleen een begin en een eind */
export function poorten(pd, liften, id, L = lijnVan(pd, id)) {
  if (!L) return null; const a = Math.max(25, Math.min(150, L.len * .18)), z = L.len - Math.max(25, Math.min(120, L.len * .12)), n = z - a < 2 * MINSTUK ? 1 : Math.min(6, Math.max(2, Math.round((z - a) / STUK))), uit = [{ s: a, n: null }], kan = [];
  if (n > 1) {
    const doos = [Math.min(...L.c.map(q => q[0])) - .001, Math.min(...L.c.map(q => q[1])) - .001, Math.max(...L.c.map(q => q[0])) + .001, Math.max(...L.c.map(q => q[1])) + .001], bij = (q, naam, w, max) => { if (q[0] < doos[0] || q[0] > doos[2] || q[1] < doos[1] || q[1] > doos[3]) return; const r = opLijn(L, q[0] * KX, q[1] * KY, 0, L.len); if (r.d < max && r.s > a + MINSTUK * .8 && r.s < z - MINSTUK * .8) kan.push({ s: r.s, n: naam, w }); };
    for (const l of liften || []) if (l.naam) for (const q of [l.c[0], l.c.at(-1)]) bij(q, l.naam, 0, 60);
    pd.pistes.forEach((p, i) => { if (i === id || !p.naam || p.weg || p.naam === pd.pistes[id].naam) return; const h = hoofdlijn(pd, p); bij(h[0][0], p.naam, 60, 30); bij(h.at(-1).at(-1), p.naam, 60, 30); });
    const stap = (z - a) / n; for (let k = 1; k < n; k++) { const doel = a + stap * k, vorig = uit.at(-1).s; const q = kan.filter(q => Math.abs(q.s - doel) < stap * .36 && q.s - vorig >= MINSTUK * .8).sort((u, v) => Math.abs(u.s - doel) + u.w - Math.abs(v.s - doel) - v.w || u.s - v.s)[0]; uit.push(q ? { s: q.s, n: q.n } : { s: Math.max(doel, vorig + MINSTUK * .8), n: null }); }
  }
  uit.push({ s: z, n: null }); return uit.map(q => ({ s: Math.round(q.s), n: q.n }));
}
/* Hoe laat je langs elk poortje kwam. p: schone punten [s, lengte, breedte, ...], van a tot b. Geeft per keer een rij tijden (null waar je er niet langs kwam), meestal een keer.
   Tussen twee metingen rekenen we recht door. Reed je in een gat in de meting langs een poortje, dan weten we het daar niet */
export function langs(L, gates, p, a, b) {
  const uit = []; let v = null, r = gates.map(() => null), mis = 0, ver = 0; const klaar = () => { if (r.some(t => t != null)) uit.push(r); r = gates.map(() => null); };
  for (let i = a; i <= b; i++) {
    const t = p[i][0], x = p[i][1] * KX, y = p[i][2] * KY; let q = v ? opLijn(L, x, y, v.s - 120, v.s + 60 + 45 * Math.min(60, t - v.t)) : opLijn(L, x, y, 0, L.len);
    if (!q || q.d > NAAST) { if (v && ++mis > 6) { mis = 0; v = null; } continue; } // even naast de piste is niet erg, langer wel: dan zoeken we opnieuw
    mis = 0; if (q.s < ver - 100) { klaar(); v = null; ver = q.s; } // weer hoger op de piste: een nieuwe keer
    if (v && q.s > v.s) { const dt = t - v.t; gates.forEach((g, k) => { if (r[k] == null && v.s < g.s && q.s >= g.s) { if (dt <= GAT) r[k] = v.t + dt * (g.s - v.s) / (q.s - v.s); else if (q.s - v.s < 60) r[k] = t; } }); } // Slopes meet niet als je stilstaat: dan hoort de pauze bij het stuk ervoor
    if (!v || q.s >= v.s) v = { t, s: q.s }; else v.t = t, v.s = Math.max(q.s, v.s - 8); ver = Math.max(ver, v.s); // een beetje terug is gps-ruis
  }
  klaar(); return uit;
}
// alle tijden van een afdaling: [{ id, t0, t (hele piste, of null), d: [seconden per stuk of null] }]
export function tijdenVan(p, deel, lijnen) {
  const uit = []; for (const id of deel.pistes || []) {
    const q = lijnen(id); if (!q) continue; for (const r of langs(q.L, q.g, p, Math.max(0, deel.a - 3), Math.min(p.length - 1, deel.b + 3))) {
      const d = r.slice(1).map((t, k) => t != null && r[k] != null && t > r[k] ? Math.round((t - r[k]) * 10) / 10 : null), heel = r[0] != null && r.at(-1) != null && d.every(x => x != null) ? Math.round((r.at(-1) - r[0]) * 10) / 10 : null;
      if (d.some(x => x != null) && d.every((x, k) => x == null || (q.g[k + 1].s - q.g[k].s) / x < 28)) uit.push({ id, t0: Math.round(r.find(t => t != null)), t: heel, d });
    }
  } return uit.sort((x, y) => x.t0 - y.t0);
}
// lijnen en poortjes per piste, een keer gerekend
export const maakLijnen = (pd, liften) => { const m = new Map(); return id => { if (!m.has(id)) { const L = lijnVan(pd, id); m.set(id, L ? { L, g: poorten(pd, liften, id, L) } : null); } return m.get(id); }; };

/* Records. alles: elke keer als { id, t0, t, d, dag }. Per piste de keren op volgorde, je beste, en per stuk je beste. Een record is pas een record als er al een tijd stond, en je er een hele seconde onder bleef */
export function records(alles) {
  const per = new Map(); for (const x of [...alles].sort((a, b) => a.t0 - b.t0)) {
    let q = per.get(x.id); if (!q) per.set(x.id, q = { id: x.id, keer: [], best: null, stuk: [] });
    const pr = {}, sneller = (oud, t) => oud != null && Math.floor(oud) - Math.floor(t) >= 1;
    if (x.t != null) { if (sneller(q.best?.t, x.t)) pr.t = Math.floor(q.best.t) - Math.floor(x.t); if (!q.best || x.t < q.best.t) q.best = x; }
    x.d.forEach((t, k) => { if (t == null) return; const o = q.stuk[k]; if (sneller(o?.t, t)) (pr.d ||= {})[k] = Math.floor(o.t) - Math.floor(t); if (!o || t < o.t) q.stuk[k] = { t, x }; });
    q.keer.push({ ...x, pr });
  } return per;
}
export const tijd = s => { s = Math.floor(s); return s < 3600 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
