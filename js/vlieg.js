// Vliegen over een piste, een route of je dag. Bovenin het rekenwerk (de camerabaan, zonder scherm of kaart, dus te testen in node), daaronder het scherm.
import { KLEUR, KLEURNAAM, esc, getal, meters, hoofdlijn } from './hulp.js';
import { SOORT } from './route.js';

const R = Math.PI / 180, KY = 111180, AARDE = 40075016.7;
export const OVERDRIJF = 1.2, HOEK = 54;                   // zoveel hoger tekent de 3D-kaart de bergen, en hoe wijd de camera kijkt
const STAP = .1, VRIJ = 42, DRAAI = 18, NEER = 9;        // seconden per rekenstap, meters boven de grond, graden per seconde in een bocht, en hoeveel graden de stip onder het midden staat
const AANLOOP = 4.2, UITLOOP = 3.6, OVERLAP = 1.4;         // seconden van en naar het overzicht
const VAART = { piste: 56, lift: 150, sprong: 190 };       // meter per seconde bij een korte vlucht

const klem = (v, a, b) => Math.max(a, Math.min(b, v)), zacht = f => { f = klem(f, 0, 1); return f * f * f * (f * (f * 6 - 15) + 10); };
const kort = d => ((d + 540) % 360 + 360) % 360 - 180;     // het kortste stuk draaien
// drie keer een lopend gemiddelde over samen r stappen naar elke kant: bijna een klok, en nooit lager dan het laagste binnen r
function glad(a, r) {
  const n = a.length; let uit = Float64Array.from(a); const k = Math.max(0, Math.round(r / 3)); if (!k) return uit;
  for (let keer = 0; keer < 3; keer++) { const b = uit; uit = new Float64Array(n); let s = 0; for (let j = -k; j <= k; j++) s += b[klem(j, 0, n - 1)]; for (let i = 0; i < n; i++) { uit[i] = s / (2 * k + 1); s += b[Math.min(n - 1, i + k + 1)] - b[Math.max(0, i - k)]; } }
  return uit;
}
const hoogste = (a, r) => { r = Math.round(r); const uit = new Float64Array(a.length); for (let i = 0; i < a.length; i++) { let m = -Infinity; for (let j = Math.max(0, i - r); j <= Math.min(a.length - 1, i + r); j++) if (a[j] > m) m = a[j]; uit[i] = m; } return uit; };
// altijd boven a, en toch vloeiend
const erboven = (a, r) => glad(hoogste(a, r), r);
const zoekIn = (a, v) => { let l = 0, h = a.length - 1; while (h - l > 1) { const m = (l + h) >> 1; a[m] <= v ? l = m : h = m; } return l + klem((v - a[l]) / (a[h] - a[l] || 1), 0, 1); };
const lees = (a, x) => { const i = Math.floor(x), f = x - i; return f ? a[i] + (a[i + 1] - a[i]) * f : a[i]; };
const rond = (a, x) => { // vloeiend door de punten heen, zonder knikjes
  const n = a.length - 1, i = Math.min(n - 1, Math.floor(x)), f = x - i, p = a[Math.max(0, i - 1)], q = a[i], r = a[i + 1], s = a[Math.min(n, i + 2)];
  return q + .5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p)));
};

// stukken: [{ c: [[lengte, breedte], ...], lift }] in de volgorde waarin je vliegt; hoogte: ([lengte, breedte]) => meters
export function maakBaan(stukken, hoogte, { max = 60 } = {}) {
  const o = stukken[0].c[0], KX = 111320 * Math.cos(o[1] * R), terug = (x, y) => [o[0] + x / KX, o[1] + y / KY];
  // 1. alles in meters achter elkaar, met de vaart per stukje
  const X = [], Y = [], S = [], V = [], begin = [];
  stukken.forEach((st, n) => {
    const v = st.lift ? VAART.lift : VAART.piste; begin.push(S.at(-1) ?? 0);
    for (const c of st.c) {
      const x = (c[0] - o[0]) * KX, y = (c[1] - o[1]) * KY; if (!S.length) { X.push(x); Y.push(y); S.push(0); V.push(v); continue; }
      const d = Math.hypot(x - X.at(-1), y - Y.at(-1)); if (d < .5) continue; X.push(x); Y.push(y); S.push(S.at(-1) + d); V.push(d > 600 && !st.lift ? VAART.sprong : v);
    }
  });
  const L = S.at(-1); if (!(L > 20)) return null;
  // 2. hoogte en steilte langs de lijn, voor het scherm en het profiel
  const ds = klem(L / 2400, 5, 25), m = Math.ceil(L / ds) + 1, sx = new Float64Array(m), sy = new Float64Array(m), sh = new Float64Array(m), sv = new Float64Array(m);
  for (let i = 0; i < m; i++) { const q = zoekIn(S, Math.min(L, i * ds)); sx[i] = lees(X, q); sy[i] = lees(Y, q); sv[i] = V[Math.ceil(q)]; sh[i] = hoogte(terug(sx[i], sy[i])) ?? NaN; }
  if (sh.every(Number.isNaN)) return null; // geen enkele hoogte: dan is er niets om over te vliegen
  for (let i = 0; i < m; i++) if (Number.isNaN(sh[i])) sh[i] = i ? sh[i - 1] : sh.find(q => !Number.isNaN(q)) ?? 0;
  const H = glad(sh, 40 / ds);
  // 3. van afstand naar tijd: rustig weg en rustig aankomen, en al gas terug voordat een lift boven is. Een lange tocht gaat sneller, en dan ook hoger
  let snel = 1, ruim = 1, gv; const T = new Float64Array(m), tijden = () => {
    ruim = Math.max(1, snel) ** .7; gv = erboven(sv.map(v => -v), 260 * ruim / ds).map(v => -v);
    for (let i = 1; i < m; i++) { const s = (i - .5) * ds, v = lees(gv, i - .5) * snel; T[i] = T[i - 1] + ds / (v * (.22 + .78 * zacht(Math.min(s, L - s) / (v * 2.2)))); } return T[m - 1];
  };
  const eerst = tijden(); snel = Math.max(eerst / max, .55 + .45 * Math.min(1, eerst / 28)); if (tijden() > max) { snel *= T[m - 1] / max; tijden(); }
  const n = Math.max(40, Math.round(T[m - 1] / STAP)), sec = q => q / STAP, rij = f => Float64Array.from({ length: n + 1 }, (_, i) => f(i));
  const w = rij(i => zoekIn(T, T[m - 1] * i / n)), px = rij(i => rond(sx, w[i])), py = rij(i => rond(sy, w[i])), grond = rij(i => lees(H, w[i])), lift = glad(rij(i => (lees(gv, w[i]) - VAART.piste) / (VAART.lift - VAART.piste)), sec(1));
  // 4. waar hij heen kijkt: de grote lijn van de piste, niet elk bochtje
  const lijn = sec(2.6 * Math.min(1, ruim / snel)), fx = glad(px, lijn), fy = glad(py, lijn), k0 = new Float64Array(n + 1), heen = i => { const a = Math.max(0, i - sec(1)), b = Math.min(n, i + sec(2.2)); return [fx[b] - fx[a], fy[b] - fy[a]]; }, ver_ = ([x, y]) => Math.hypot(x, y) > 25 * ruim;
  let e = 0; while (e < n && !ver_(heen(e))) e++; let vorig = (e < n ? Math.atan2(...heen(e)) : Math.atan2(X.at(-1) - X[0], Y.at(-1) - Y[0])) / R;
  for (let i = 0; i <= n; i++) { const q = heen(i); if (ver_(q)) vorig += kort(Math.atan2(...q) / R - vorig); k0[i] = vorig; }
  const koers = glad(k0, sec(4.5));
  // 5. waar hij hangt: achter de stip, hoog genoeg voor de grond en met vrij zicht op de stip
  const ver = rij(i => (235 + 150 * klem(lift[i], 0, 1)) * ruim), opzij = rij(i => (px[i] - fx[i]) * Math.cos(koers[i] * R) - (py[i] - fy[i]) * Math.sin(koers[i] * R)), over = k => erboven(opzij.map((v, i) => Math.max(0, v * k - ver[i] * .12)), sec(2)), re = over(1), li = over(-1); // de stip mag nooit het beeld uit
  const cx = glad(rij(i => fx[i] + Math.cos(koers[i] * R) * (re[i] - li[i]) - Math.sin(koers[i] * R) * ver[i]), sec(.9)), cy = glad(rij(i => fy[i] - Math.sin(koers[i] * R) * (re[i] - li[i]) - Math.cos(koers[i] * R) * ver[i]), sec(.9));
  const g = (x, y) => (hoogte(terug(x, y)) ?? -1e4) * OVERDRIJF, dx = glad(px, sec(.7)), dy = glad(py, sec(.7)), dz = glad(grond.map(h => h * OVERDRIJF), sec(.7));
  const nodig = rij(i => {
    const hier = Math.max(...[[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]].map(([a, b]) => g(cx[i] + a, cy[i] + b))) + VRIJ * ruim ** .5 * (1 + klem(lift[i], 0, 1));
    let z = Math.max(hier, dz[i] + ver[i] * Math.tan((21 + 6 * klem(lift[i], 0, 1)) * R));
    for (let u = .1; u < .85; u += .075) z = Math.max(z, (g(cx[i] + (dx[i] - cx[i]) * u, cy[i] + (dy[i] - cy[i]) * u) + 9 - (dz[i] + 4) * u) / (1 - u));
    return z;
  });
  const cz = erboven(nodig, sec(2.2)), naar = (x, y, z, i) => klem(90 - Math.atan2(cz[i] - z, Math.hypot(x - cx[i], y - cy[i])) / R + NEER, 20, 79), k1 = glad(rij(i => naar(dx[i], dy[i], dz[i], i)), sec(.9));
  const laag = erboven(rij(i => Math.max(0, k1[i] - naar(px[i], py[i], grond[i] * OVERDRIJF, i) - 2.5)), sec(1.2)), kantel = k1.map((k, i) => k - laag[i]);
  // 6. in een scherpe bocht neemt hij gas terug, zodat het beeld nooit tolt
  const rem = erboven(rij(i => i < n ? Math.max(1, Math.abs(koers[i + 1] - koers[i]) / STAP / DRAAI, Math.abs(kantel[i + 1] - kantel[i]) / STAP / 10) : 1), sec(1.2)), t = new Float64Array(n + 1); for (let i = 1; i <= n; i++) t[i] = t[i - 1] + STAP * (rem[i] + rem[i - 1]) / 2;
  const steil = s => { const a = Math.max(0, s - 30), b = Math.min(L, s + 30); return (lees(H, Math.min(m - 1, a / ds)) - lees(H, Math.min(m - 1, b / ds))) / Math.max(1, b - a) * 100; };
  return {
    duur: t[n], lengte: L, begin, terug,
    // alles op tijdstip q: de camera, de stip en waar je bent
    op(q) {
      const i = zoekIn(t, klem(q, 0, t[n])), s = Math.min(L, lees(w, i) * ds), cam = [rond(cx, i), rond(cy, i), rond(cz, i)], sp = [rond(px, i), rond(py, i), lees(grond, i)];
      let k = begin.length - 1; while (k > 0 && begin[k] > s) k--;
      return { cam: [...terug(cam[0], cam[1]), cam[2]], koers: rond(koers, i), kantel: rond(kantel, i), ver: Math.hypot(cam[0] - sp[0], cam[1] - sp[1], cam[2] - sp[2] * OVERDRIJF), stip: [...terug(sp[0], sp[1]), sp[2]], s, stuk: k, hoogte: lees(H, Math.min(m - 1, s / ds)), steil: steil(s) };
    },
    tijd: s => lees(t, zoekIn(w, klem(s, 0, L) / ds)),
    profiel: k => Array.from({ length: k + 1 }, (_, i) => lees(H, (m - 1) * i / k)),
  };
}

// ---------- een houding van de camera: waar hij naar kijkt (punt en hoogte z), van hoe ver, en onder welke hoek
const as = h => { const k = h.koers * R, p = h.kantel * R; return [Math.sin(k) * Math.sin(p), Math.cos(k) * Math.sin(p), -Math.cos(p)]; };
const schuif = ([lo, la], x, y) => [lo + x / (111320 * Math.cos(la * R)), la + y / KY];
export const oog = h => { const a = as(h); return [...schuif(h.punt, -a[0] * h.ver, -a[1] * h.ver), h.z - a[2] * h.ver]; };
const inVlucht = q => { const h = { nabij: 1, ver: q.ver, koers: q.koers, kantel: q.kantel, hoek: HOEK }, a = as(h); return { ...h, punt: schuif(q.cam, a[0] * q.ver, a[1] * q.ver), z: q.cam[2] + a[2] * q.ver }; };
// van a naar b: opzij gaat hij even hard als dichterbij, zodat het beeld van dichtbij nooit voorbij schiet
export function meng(a, b, f) {
  const v = zacht(f), l = (x, y, g = v) => x + (y - x) * g, ver = Math.exp(l(Math.log(a.ver), Math.log(b.ver))), p = Math.abs(a.ver - b.ver) > .3 * Math.min(a.ver, b.ver) ? (ver - a.ver) / (b.ver - a.ver) : v;
  const m = 1 - (1 - zacht(Math.min(1, f * 1.3))) * Math.min(1, ver / a.ver); // het begin van de lijn schuift eerst naar het midden, zodat het onder het draaien in beeld blijft
  return { nabij: p, punt: [l(a.punt[0], b.punt[0], m), l(a.punt[1], b.punt[1], m)], z: l(a.z, b.z, m), ver, koers: l(a.koers, b.koers), kantel: l(a.kantel, b.kantel, zacht(f * 1.1 - .1)), hoek: l(a.hoek, b.hoek) };
}
// waar een plek op hoogte z op het scherm staat: x, y en hoe diep in beeld; null als hij achter je ligt
export function opScherm(h, c, [lo, la], z, breed, hoog) {
  const X = (lo - c[0]) * 111320 * Math.cos((la + c[1]) / 2 * R), Y = (la - c[1]) * KY, Z = z - c[2], k = h.koers * R, p = h.kantel * R, sk = Math.sin(k), ck = Math.cos(k), sp = Math.sin(p), cp = Math.cos(p);
  const diep = (sk * X + ck * Y) * sp - Z * cp; if (diep < 1) return null; const s = hoog / 2 / Math.tan(h.hoek / 2 * R) / diep; return [breed / 2 + (ck * X - sk * Y) * s, hoog / 2 - ((sk * X + ck * Y) * cp + Z * sp) * s, diep];
}
// de zoom van de kaart hoort bij een afstand, een kijkhoek en de hoogte van het scherm in punten
export const zoomBij = (ver, lat, hoek, hoog) => Math.log2(hoog / 2 / Math.tan(hoek * R / 2) * AARDE * Math.cos(lat * R) / 512 / ver);
export const verBij = (zoom, lat, hoek, hoog) => hoog / 2 / Math.tan(hoek * R / 2) * AARDE * Math.cos(lat * R) / 512 / 2 ** zoom;
// de hele vlucht: aanloop uit het overzicht, de baan, en terug naar hetzelfde overzicht
export function maakVlucht(baan, thuis, hoogte) {
  const t0 = AANLOOP - OVERLAP, duur = t0 + baan.duur + UITLOOP - OVERLAP, uit = duur - UITLOOP, M = 80, naast = q => ({ ...thuis, koers: q.koers - kort(q.koers - thuis.koers) }), van = naast(baan.op(0)), naar = naast(baan.op(baan.duur));
  const kaal = (q, t) => { const h = inVlucht(q); return t < AANLOOP ? meng(van, h, t / AANLOOP) : t > uit ? meng(naar, h, (duur - t) / UITLOOP) : h; };
  // komt hij onderweg te dicht bij een berg, dan gaat hij er ruim overheen
  const op_ = (begin, lang) => { const l = Float64Array.from({ length: M + 1 }, (_, i) => { const t = begin + lang * i / M, c = oog(kaal(baan.op(t - t0), t)); return Math.max(0, (hoogte(c) ?? 0) * OVERDRIJF + 46 - c[2]); }); return l.some(Boolean) ? erboven(l, 21) : null; };
  const heen = op_(0, AANLOOP), terug = op_(uit, UITLOOP), rand = f => zacht(Math.min(f, 1 - f) * 3);
  return {
    duur, tijd: s => t0 + baan.tijd(s),
    op(t) {
      t = klem(t, 0, duur); const q = baan.op(t - t0), h = kaal(q, t), [l, f] = t < AANLOOP ? [heen, t / AANLOOP] : t > uit ? [terug, (t - uit) / UITLOOP] : [null, 1];
      return { ...q, ...h, z: h.z + (l ? lees(l, Math.min(M - 1e-9, f * M)) * rand(f) : 0), bij: klem(Math.min(t / AANLOOP, (duur - t) / UITLOOP), 0, 1) };
    },
  };
}

// ---------- het scherm
const HEMEL = {
  licht: { 'sky-color': '#3f8fe6', 'horizon-color': '#dcebf9', 'fog-color': '#dfeaf5', 'fog-ground-blend': .62, 'horizon-fog-blend': .55, 'sky-horizon-blend': .85, 'atmosphere-blend': 0 },
  donker: { 'sky-color': '#050a18', 'horizon-color': '#26396a', 'fog-color': '#1b2a50', 'fog-ground-blend': .6, 'horizon-fog-blend': .6, 'sky-horizon-blend': .9, 'atmosphere-blend': 0 },
};
const MAANLICHT = { 'raster-opacity': .65, 'raster-brightness-max': .64, 'raster-contrast': .38, 'raster-saturation': .15 }; // op de donkere kaart is het reliëf erg vlak; in de vlucht mag de sneeuw oplichten
const EIGEN = { vlieg: true }; // staat op elke beweging van de vlucht, zodat de rest van de app die met rust laat
let licht = 0; // hoe zuinig er getekend wordt; blijft staan voor de volgende vlucht

export function maakVlieg(x) {
  const { $, D, S, Spoor, map, icoon, bord, vak, pnaam, kleurVan, SOORTNAAM, hoogteVeld, bladOp, volgUit } = x, rustig = matchMedia('(prefers-reduced-motion: reduce)');
  let v = null;
  const vak_ = document.body.appendChild(Object.assign(document.createElement('section'), { id: 'vlieg', className: 'glas', hidden: true })), veld = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'vliegveld', hidden: true })), stip = map.getContainer().appendChild(Object.assign(document.createElement('div'), { id: 'vliegstip', hidden: true, innerHTML: '<i></i>' }));
  vak_.setAttribute('aria-label', 'Vlucht');

  // ---------- waar je overheen vliegt
  const piste = p => ({ naam: pnaam(p).replace(' zonder naam', ''), k: kleurVan(p), teken: bord(kleurVan(p)), onder: KLEURNAAM[kleurVan(p)] });
  const lift = l => ({ lift: true, naam: l.naam || SOORTNAAM[l.soort], k: 'lift', teken: vak(l.soort), onder: SOORTNAAM[l.soort] });
  const soorten = {
    p: id => { const p = D.pd.pistes[id]; return { max: 60, st: hoofdlijn(D.pd, p).map(c => ({ ...piste(p), c })) }; },
    r: () => ({ max: 110, st: (S.res?.stappen || []).filter(s => s.c?.length > 1).map(s => {
      if (s.s === SOORT.LIFT) return { ...lift(D.liften[s.ref]), c: s.c };
      if (s.s === SOORT.PISTE) { const u = typeof s.ref === 'number' ? piste(D.pd.pistes[s.ref]) : null, w = u ? null : D.pd.vlakken[+String(s.ref).slice(1)]; return { ...(u || { naam: w?.n || 'Over het pisteveld', k: w?.k || 'geen', teken: bord(w?.k || 'geen'), onder: KLEURNAAM[w?.k || 'geen'] }), c: s.c }; }
      return s.s === SOORT.BUS ? { lift: true, naam: 'Skibus', k: 'lift', teken: vak('bus'), onder: 'Onderweg naar de halte', c: s.c } : { naam: 'Lopen', k: 'geen', teken: vak('lopen'), onder: 'Te voet', c: s.c };
    }) }),
    d: () => {
      const { p: ruw, u } = Spoor.klaar, p = ruw.map(q => [...q]), st = []; let af = 0;
      for (const d of u.delen) {
        if (d.a == null) continue; const c = []; // de ruis van de gps eruit: in de lift langs de kabel, anders het gemiddelde van een paar metingen, en zonder stilstand
        const kabel = d.soort === 'lift' && langs(d.neer ? [...D.liften[d.lift].c].reverse() : D.liften[d.lift].c);
        for (let i = d.a; i <= d.b; i++) { let X = 0, Y = 0, n = 0; if (kabel) [X, Y] = kabel((i - d.a) / (d.b - d.a)), n = 1; else for (let j = Math.max(d.a, i - 3); j <= Math.min(d.b, i + 3); j++) { X += ruw[j][1]; Y += ruw[j][2]; n++; } const q = [X / n, Y / n]; p[i][1] = q[0]; p[i][2] = q[1]; if (!c.length || i === d.b || Math.hypot((q[0] - c.at(-1)[0]) * 77e3, (q[1] - c.at(-1)[1]) * KY) > 14) c.push(q); }
        if (c.length < 2) continue;
        if (d.soort === 'lift') { const l = D.liften[d.lift]; st.push({ ...lift(l), c: d.neer ? [...l.c].reverse() : l.c }); continue; }
        if (d.soort !== 'af') { st.push({ lift: true, naam: d.weg ? 'Bus of auto' : 'Omhoog', k: 'lift', teken: vak(d.weg ? 'bus' : 'lopen'), onder: d.weg ? 'Over de weg' : 'Geen bekende lift', c }); continue; }
        const onder = `Afdaling ${++af} van ${u.afdalingen}`; let nu = null, dan = null, keer = 0, deel = null;
        c.forEach((q, i) => { // een andere piste telt pas als je er een paar metingen op zit
          let b = null; for (const [id, r] of Spoor.zoekers[0].bij(q, 35)) if (!b || r.d < b.d) b = { id, d: r.d }; const id = b?.id ?? null;
          if (id !== nu || !deel) { keer = id === dan ? keer + 1 : 1; dan = id; if (keer > 5 || !deel) { nu = id; const los = nu == null || !D.pd.pistes[nu].naam && !D.pd.pistes[nu].kleur; if (!(deel && los)) { st.push(deel = { ...(los ? { naam: 'Afdaling', k: 'geen', teken: bord('geen') } : piste(D.pd.pistes[nu])), c: i ? [c[i - 1]] : [], onder }); if (!los) deel.onder = `${KLEURNAAM[deel.k]}, ${onder.toLowerCase()}`; } } } else keer = 0;
          deel.c.push(q);
        });
      }
      return { max: 150, st: st.filter(s => s.c.length > 1), dag: { p, u } };
    },
  };
  const langs = c => { const a = [0]; for (let i = 1; i < c.length; i++) a.push(a[i - 1] + Math.hypot((c[i][0] - c[i - 1][0]) * 77e3, (c[i][1] - c[i - 1][1]) * KY)); return f => { const x = zoekIn(a, f * a.at(-1)), i = Math.min(c.length - 2, Math.floor(x)); return [0, 1].map(k => c[i][k] + (c[i + 1][k] - c[i][k]) * (x - i)); }; };
  const NAAM = { p: 'deze piste', r: 'deze route', d: 'je dag' };
  const knop = (wat, id = '') => {
    if (wat === 'p' && D.pd.pistes[id].len < 150 || wat === 'r' && !(S.res?.stappen?.reduce((a, s) => a + s.m, 0) > 300) || wat === 'd' && !S.speelMag?.()) return '';
    return `<div class="kn"><button class="k vliegop" data-do="vlieg:${wat}:${id}" aria-label="Vlieg in 3D over ${NAAM[wat]}">${icoon('vlieg')}Vlieg eroverheen</button></div>`;
  };

  // ---------- beginnen: de kaart onthoudt hoe hij stond, en de bergen komen omhoog terwijl de camera daalt
  async function begin(wat, id) {
    stop(); const { st, max, dag } = soorten[wat](+id) || {}; if (!st?.length) return;
    const ik = v = { st, dag, toppen: D.plekken.filter(q => q.c === 'top' && q.n && q.h && !q.weg).map(q => ({ n: q.n, h: q.h, ll: q.ll })), t: 0, tempo: 1, vaart: 0, kijk: [0, 0, 0, 0], blad: bladOp(), van: document.activeElement, anders: [], beelden: [] }; S.speelStop = stop; volgUit(); map.stop();
    document.body.classList.add('speelt', 'vliegt'); $('#melding').hidden = true; bouw(); vak_.hidden = veld.hidden = false; slaapNiet();
    let h, baan; try { h = await hoogteVeld(st.flatMap(s => s.c)); if (v !== ik) return; baan = maakBaan(st, h, { max }); } catch (e) { console.warn('vliegen', e); }
    if (v !== ik) return; if (!baan) { stop(); return x.melding('Over dit stuk kan de kaart niet vliegen.'); }
    const c = map.getCenter(), had = map.getTerrain(), hoek = map.getVerticalFieldOfView(), hoog = map.getContainer().clientHeight;
    Object.assign(ik, { baan, had, hoog, breed: map.getContainer().clientWidth, was: { center: c, zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() }, limiet: [map.getMaxPitch(), map.getMaxZoom(), hoek] });
    ik.vlucht = maakVlucht(baan, { punt: [c.lng, c.lat], z: had ? map.getCameraTargetElevation() : (h([c.lng, c.lat]) ?? 1500) * OVERDRIJF, ver: verBij(ik.was.zoom, c.lat, hoek, hoog), koers: ik.was.bearing, kantel: ik.was.pitch, hoek }, h);
    map.setCenterClampedToGround(false); map.setMaxPitch(84); map.setMaxZoom(21); const nacht = document.documentElement.classList.contains('donker'); map.setSky(HEMEL[nacht ? 'donker' : 'licht']); ik.nacht = nacht;
    if (nacht) for (const [w, n] of Object.entries(MAANLICHT)) anders('relief', w, n);
    if (!had) { map.setTerrain({ source: 'terrein', exaggeration: OVERDRIJF }); relief(0); spring({ elevation: 0 }); }
    if (dag) { x.tekenDag(dag); anders('dag-waas', 'background-opacity', .3); }
    for (const l of ['n-top', 'n-piste', 'n-plek', 'n-cam', 'n-rij', 'n-plaats2', 'n-lift', 'huis', 'pad', 'raak', 'raak-lift']) anders(l, 'visibility', 'none');
    const stijl = map.getStyle(); for (const l of stijl.layers) if (stijl.sources[l.source]?.data?.features?.length === 0) anders(l.id, 'visibility', 'none'); // lege bronnen kosten elk beeld rekenwerk
    lichter(licht); profiel(); wijk(true);
    await new Promise(ok => { map.once('idle', ok); setTimeout(ok, 700); }); if (v !== ik) return; // de hoogtetegels van het overzicht
    stip.hidden = false; map.on('render', zetStip); ik.wacht = new MutationObserver(() => { if (v === ik && bladOp() !== ik.blad) stop(); }); ik.wacht.observe($('#inhoud'), { childList: true });
    ik.bergklok = setInterval(bergen, 450); if (rustig.matches) return stilstaand(ik); ik.beeld = requestAnimationFrame(beeld);
  }
  function anders(l, wat, naar) { if (!map.getLayer(l)) return; const lay = wat === 'visibility', was = lay ? map.getLayoutProperty(l, wat) : map.getPaintProperty(l, wat); if (was === naar) return; v.anders.push([l, wat, was]); lay ? map.setLayoutProperty(l, wat, naar) : map.setPaintProperty(l, wat, naar); }
  async function slaapNiet() { const ik = v; try { const s = await navigator.wakeLock?.request('screen'); if (v === ik) ik.slot = s; else s?.release(); } catch { /* mag niet, dan zonder */ } }
  // zonder een nieuwe laag te maken: zo groeien de bergen vloeiend
  function relief(e) { const t = map.terrain; if (!t || t.exaggeration === e) return; t.exaggeration = e; if (t.coverage) t.coverage.exaggeration = e; t.resetElevationCache?.(); }

  // ---------- stoppen: alles terug zoals het was, ook halverwege
  function stop() {
    if (!v) return; const o = v; v = null; S.speelStop = null; wijk(false); cancelAnimationFrame(o.beeld); clearTimeout(o.klok); clearInterval(o.bergklok); for (const t of o.toppen) t.e?.remove(); o.wacht?.disconnect(); o.slot?.release?.(); map.off('render', zetStip);
    vak_.hidden = veld.hidden = stip.hidden = true; document.body.classList.remove('speelt', 'vliegt');
    if (o.was) {
      if (o.dag && Spoor.klaar && document.body.classList.contains('dagop')) x.tekenDag(Spoor.klaar);
      const nacht = document.documentElement.classList.contains('donker'); for (const [l, wat, was] of o.anders.reverse()) if (l === 'relief' && nacht !== o.nacht) continue; /* intussen van licht naar donker of terug: thema.js heeft het al goed gezet */ else wat === 'visibility' ? map.setLayoutProperty(l, wat, was ?? 'visible') : map.setPaintProperty(l, wat, was);
      if (o.had) relief(o.had.exaggeration ?? OVERDRIJF); else map.setTerrain(null);
      map.setPixelRatio(null); map.setSky(undefined); map.setVerticalFieldOfView(o.limiet[2], EIGEN); spring({ ...o.was, elevation: 0 }); map.setMaxPitch(o.limiet[0]); map.setMaxZoom(o.limiet[1]); map.setCenterClampedToGround(true); map.jumpTo(o.was);
    }
    if (o.van?.isConnected) o.van.focus({ preventScroll: true });
  }

  // wil iets anders de kaart bewegen, dan eindigt de vlucht eerst en gaat dat door vanaf hoe de kaart stond
  const ANDER = ['easeTo', 'flyTo', 'fitBounds', 'jumpTo'], spring = w => map.constructor.prototype.jumpTo.call(map, w, EIGEN);
  const wijk = aan => ANDER.forEach(f => { if (!aan) return delete map[f];
    map[f] = (...a) => { // vroeg de ander om de zoom of de hoek te houden, dan is dat die van voor de vlucht
      const stand = () => ({ zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() }), toen = stand(); stop(); const nu = stand();
      return map[f](...a.map(o => o && typeof o === 'object' && Object.keys(toen).some(k => o[k] === toen[k]) ? { ...o, ...Object.fromEntries(Object.keys(toen).filter(k => o[k] === toen[k]).map(k => [k, nu[k]])) } : o));
    }; });

  // ---------- elk beeld
  function zet(h) {
    const [dk, dp] = v.kijk, ex = v.had ? OVERDRIJF : OVERDRIJF * h.nabij;
    if (dk || dp) { const c = oog(h), n = { ...h, koers: h.koers + dk, kantel: klem(h.kantel + dp, 5, 83) }, a = as(n); h = { ...n, punt: schuif(c, a[0] * h.ver, a[1] * h.ver), z: c[2] + a[2] * h.ver }; } // om je heen kijken: de camera blijft hangen waar hij hangt
    if (!v.had) relief(ex); if (Math.abs(map.getVerticalFieldOfView() - h.hoek) > .01) map.setVerticalFieldOfView(h.hoek, EIGEN);
    spring({ center: h.punt, elevation: h.z * ex / OVERDRIJF, zoom: zoomBij(h.ver, h.punt[1], h.hoek, v.hoog), bearing: h.koers, pitch: h.kantel }); const c = map.getCenter(); v.gezet = [c.lng, c.lat]; const z = h.z * ex / OVERDRIJF; v.houding = { h, ex, c: oog({ ...h, z }) };
  }
  // de stip en de namen van de bergen gaan mee met wat de kaart net tekende
  const naar = (e, p) => { e.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; };
  function zetStip() {
    if (!v?.houding) return; const { h, c, ex } = v.houding, p = map.project(v.nu.stip.slice(0, 2)); naar(stip, [p.x, p.y]);
    for (const t of v.toppen) if (t.e) { const q = opScherm(h, c, t.ll, t.h * ex, v.breed, v.hoog); if (q) naar(t.e, q); }
  }
  // de hoogste bergen die je echt ziet, met een naam erboven: hoogstens drie, en ze blijven staan zolang het kan
  function bergen() {
    if (!v?.houding) return; const { h, c, ex } = v.houding, kan = [];
    if (licht < 3 && h.kantel > 45 && v.nu.bij > .9) for (const t of v.toppen) { const p = opScherm(h, c, t.ll, t.h * ex, v.breed, v.hoog); if (p && p[2] > 900 && p[2] < 24e3 && t.h * ex > c[2] - 600 && Math.abs(p[0] - v.breed / 2) < v.breed / 2 - 6 - Math.max(26, t.n.length * 3.9) && p[1] > 64 && p[1] < v.hoog * .5) kan.push({ t, p, s: t.h + (t.e ? 250 : 0) }); }
    const nu = []; for (const q of kan.sort((a, b) => b.s - a.s).slice(0, 14)) { if (nu.length > 2) break; if (nu.every(o => Math.abs(o.p[0] - q.p[0]) > 104 || Math.abs(o.p[1] - q.p[1]) > 46) && vrij(c, q.t, ex)) nu.push(q); }
    for (const t of v.toppen) { const aan = nu.some(q => q.t === t); if (aan && !t.e) { t.e = stip.parentNode.appendChild(Object.assign(document.createElement('div'), { className: 'vliegtop', innerHTML: `<span><b>${esc(t.n)}</b>${getal(t.h)} m</span>` })); zetStip(); t.e.offsetWidth; t.e.classList.add('aan'); } else if (!aan && t.e) { const e = t.e; t.e = null; e.classList.remove('aan'); setTimeout(() => e.remove(), 400); } }
  }
  const vrij = (c, t, ex) => { for (let u = .06; u < .95; u += .055) { const g = map.queryTerrainElevation([c[0] + (t.ll[0] - c[0]) * u, c[1] + (t.ll[1] - c[1]) * u]); if (g > c[2] + (t.h * ex - c[2]) * u + 12) return false; } return true; };
  function beeld(nu) {
    if (!v) return; v.beeld = requestAnimationFrame(beeld); const ruw = nu - (v.klokje || nu); if (licht > 2 && ruw < 30 && v.klokje) return; v.klokje = nu; const d = Math.min(90, ruw) / 1000, k = v.kijk;
    if (v.gezet) { const c = map.getCenter(); if (Math.abs(c.lng - v.gezet[0]) + Math.abs(c.lat - v.gezet[1]) > 1e-7) return stop(); } // iets anders bewoog de kaart: dan is de vlucht voorbij
    v.vaart += ((v.pauze || v.sleep ? 0 : v.tempo) - v.vaart) * (1 - Math.exp(-d / .2)); if (v.vaart < .004) v.vaart = 0;
    if (v.doel != null) { const w = v.doel - v.t; v.t += w * (1 - Math.exp(-d / .14)); if (!v.sleep && Math.abs(w) < .04) v.doel = null; } else v.t += d * v.vaart;
    if (!v.kijkt) { const f = Math.exp(-d / .35); k[0] *= f; k[1] *= f; if (Math.abs(k[0]) + Math.abs(k[1]) < .05) k[0] = k[1] = 0; }
    if (v.t >= v.vlucht.duur - .02 && v.doel == null) return stop();
    const sleutel = v.t + ':' + k; if (sleutel === v.sleutel) return; v.sleutel = sleutel; v.nu = v.vlucht.op(v.t); zet(v.nu); toonNu(nu); meet(ruw);
  }
  // minder beweging: een reeks stilstaande beelden langs de lijn
  function stilstaand(ik) {
    const L = ik.baan.lengte, n = klem(Math.round(L / 450), 4, 12); ik.beelden = Array.from({ length: n }, (_, i) => ik.vlucht.tijd(L * (i + .35) / n)); if (!ik.had) relief(OVERDRIJF);
    ik.stil = i => { if (v !== ik) return; if (i >= n) return stop(); ik.i = i; ik.nu = { ...ik.vlucht.op(ik.beelden[i]), nabij: 1 }; zet(ik.nu); toonNu(0); map.once('idle', bergen); clearTimeout(ik.klok); if (!ik.pauze) ik.klok = setTimeout(() => ik.stil(i + 1), 5000 / ik.tempo); }; ik.stil(0);
  }

  // ---------- vloeiend blijven: duurt een beeld te lang, dan tekent hij lichter
  function lichter(n) {
    licht = n; map.setPixelRatio(Math.min(devicePixelRatio, [2, 1.5, 1.15, 1][n]));
    if (n > 0) for (const l of ['piste-pijl', 'route-pijl', 'n-liftpunt', 'weg-rand', 'beek', 'grens']) anders(l, 'visibility', 'none');
    if (n > 1) for (const l of ['n-plaats', 'vlakken', 'weg', 'spoor', 'lift-rand']) anders(l, 'visibility', 'none');
  }
  function meet(ruw) {
    const m = v.meet ||= { n: 0, som: 0, wacht: 25 }; if (m.wacht-- > 0) return; m.som += Math.min(ruw, 250); if (++m.n < 45 && !(m.n > 11 && m.som > 1500)) return; const gem = m.som / m.n; m.n = m.som = 0; (v.log ||= []).push(+gem.toFixed(1));
    if (gem > 27 && licht < 3) { lichter(licht + 1); m.wacht = 20; }
  }

  // ---------- het bedieningsvak
  function bouw() {
    vak_.innerHTML = `<div class="vkop"><span class="vt"></span><div class="vn"><b></b><small></small></div><button data-do="vlieg:dicht" aria-label="Stop met vliegen"><span>${icoon('sluit')}</span></button></div>
      <div class="vc"><div><span>Hoogte</span><b></b></div><div><span>Steilte</span><b></b></div><div><span>Nog</span><b></b></div></div>
      <div class="vb"><button class="vp" data-do="vlieg:pauze"></button><div class="vl" role="slider" tabindex="0" aria-label="Plek op de lijn" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="vg"></div><i></i></div><button class="vs" data-do="vlieg:tempo"></button></div>`;
    kop(v.st[0]); v.e = { h: vak_.querySelectorAll('.vc b'), s: vak_.querySelectorAll('.vc span'), l: $('.vl', vak_), g: $('.vg', vak_) }; knoppen(); schuiver(v.e.l);
  }
  function kop(s) { if (v.kop === s) return; const eerst = !v.kop, anders_ = v.kop?.naam !== s.naam || v.kop?.onder !== s.onder; v.kop = s; if (!anders_) return; $('.vt', vak_).innerHTML = s.teken; $('.vn b', vak_).textContent = s.naam; $('.vn small', vak_).textContent = s.onder; stip.style.setProperty('--k', KLEUR[s.k] || '#4b5a75'); if (!eerst) { const e = $('.vkop', vak_); e.classList.remove('vers'); e.offsetWidth; e.classList.add('vers'); } }
  function knoppen() { const p = $('.vp', vak_), s = $('.vs', vak_); p.innerHTML = icoon(v.pauze ? 'speel' : 'pauze'); p.setAttribute('aria-label', v.pauze ? 'Vlieg verder' : 'Pauze'); s.textContent = v.tempo + 'x'; s.setAttribute('aria-label', v.tempo > 1 ? 'Snelheid 2 keer, tik voor gewoon' : 'Gewone snelheid, tik voor 2 keer'); s.setAttribute('aria-pressed', v.tempo > 1); }
  // het profiel in de kleuren van de pistes: wat je gehad hebt vol, de rest licht
  function profiel() {
    const n = 220, z = v.baan.profiel(n), lo = Math.min(...z), hi = Math.max(...z, lo + 60), y = q => (92 - (q - lo) / (hi - lo) * 78).toFixed(1), stuk = i => { let k = v.baan.begin.length - 1; while (k && v.baan.begin[k] > (i + .5) / n * v.baan.lengte) k--; return v.st[k].k; };
    let vl = '', ln = ''; for (let i = 0; i < n;) { const k = stuk(i); let e = i + 1; while (e < n && stuk(e) === k) e++; const p = []; for (let q = i; q <= e; q++) p.push(`${(q / n * 1000).toFixed(1)},${y(z[q])}`); vl += `<path class="k-${k}" d="M${(i / n * 1000).toFixed(1)},100L${p.join('L')}L${(e / n * 1000).toFixed(1)},100Z"/>`; ln += `<path class="k-${k}" d="M${p.join('L')}"/>`; i = e; }
    const svg = `<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><g class="vv">${vl}</g><g class="vr">${ln}</g></svg>`; v.e.g.innerHTML = `<div>${svg}</div><div class="nu">${svg}</div>`; v.profiel = z; v.hoogteY = y; v.e.nu = $('.nu', v.e.g); v.e.i = $('.vl > i', vak_);
  }
  function toonNu(nu) {
    const q = v.nu, f = q.s / v.baan.lengte, d = (f * 100).toFixed(1);
    if (d !== v.deel) { v.deel = d; v.e.nu.style.clipPath = `inset(-6px ${(100 - d).toFixed(1)}% 0 0)`; v.e.i.style.left = d + '%'; v.e.i.style.setProperty('--y', v.hoogteY(lees(v.profiel, f * 220)) + '%'); } // op de elementen zelf: een eigenschap die erft laat het hele profiel opnieuw opmaken
    if (nu && nu - (v.tekst || 0) < 160) return; v.tekst = nu; kop(v.st[q.stuk]); const [h, s, n] = v.e.h, zet_ = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    zet_(h, getal(q.hoogte) + ' m'); zet_(v.e.s[1], q.steil < -4 ? 'Omhoog' : 'Steilte'); zet_(s, Math.round(Math.abs(q.steil)) + '%'); zet_(n, meters(Math.max(0, v.baan.lengte - q.s))); v.e.l.setAttribute('aria-valuenow', Math.round(f * 100)); v.e.l.setAttribute('aria-valuetext', `${v.st[q.stuk].naam}, ${getal(q.hoogte)} meter`);
  }
  function schuiver(l) {
    const naar = f => { f = klem(f, 0, 1); if (!v?.vlucht) return; if (v.stil) return v.stil(Math.min(v.beelden.length - 1, Math.floor(f * v.beelden.length))); v.doel = v.vlucht.tijd(f * v.baan.lengte); }, plek = e => { const r = l.getBoundingClientRect(); naar((e.clientX - r.left) / r.width); };
    l.onpointerdown = e => { if (!v?.vlucht) return; l.setPointerCapture(e.pointerId); v.sleep = true; l.classList.add('vast'); plek(e); }; l.onpointermove = e => { if (v?.sleep) plek(e); }; l.onpointerup = l.onpointercancel = () => { if (v) v.sleep = false; l.classList.remove('vast'); };
    l.onkeydown = e => { const r = { ArrowRight: .04, ArrowUp: .04, ArrowLeft: -.04, ArrowDown: -.04 }[e.key]; if (!r || !v?.nu) return; e.preventDefault(); e.stopPropagation(); v.stil ? v.stil(klem(v.i + Math.sign(r), 0, v.beelden.length - 1)) : naar(v.nu.s / v.baan.lengte + r); };
  }
  function pauze() { if (!v) return; v.pauze = !v.pauze; knoppen(); if (v.stil) { clearTimeout(v.klok); if (!v.pauze) v.stil(v.i + 1); } }
  // op de kaart: tikken is pauze, slepen is om je heen kijken
  { let s = null;
    veld.onpointerdown = e => { if (!v || s) return; s = { x: e.clientX, y: e.clientY, k: [...v.kijk] }; veld.setPointerCapture(e.pointerId); };
    veld.onpointermove = e => { if (!s || !v?.nu || v.stil) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (!v.kijkt && Math.hypot(dx, dy) < 8) return; v.kijkt = true; v.kijk[0] = klem(s.k[0] - dx * .22, -110, 110); v.kijk[1] = klem(s.k[1] + dy * .1, -30, 12); };
    veld.onpointerup = veld.onpointercancel = e => { if (!s) return; s = null; if (!v) return; if (v.kijkt) v.kijkt = false; else if (e.type === 'pointerup') pauze(); };
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }); addEventListener('pagehide', stop); addEventListener('resize', () => { if (v) { v.hoog = map.getContainer().clientHeight; v.breed = map.getContainer().clientWidth; v.sleutel = null; if (v.stil && v.nu) v.stil(v.i); } });
  addEventListener('keydown', e => { if (!v) return; if (e.key === 'Escape') { e.preventDefault(); stop(); } else if (e.key === ' ' && !e.target.closest?.('button')) { e.preventDefault(); pauze(); } });
  document.addEventListener('click', e => { const b = v && e.target.closest?.('[data-do]'); if (b && !b.dataset.do.startsWith('vlieg:')) stop(); }, true); // elke andere knop gaat voor

  return { knop, stop, DOE: { vlieg: (a, id) => a === 'dicht' ? stop() : a === 'pauze' ? pauze() : a === 'tempo' ? v && (v.tempo = 3 - v.tempo, knoppen()) : begin(a, id) }, staat: () => v && { lichter, t: v.t, duur: v.vlucht?.duur, licht, log: v.log, nu: v.nu, naar: t => { v.doel = null; v.t = t; }, v } };
}
