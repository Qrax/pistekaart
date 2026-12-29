// Kijken met je telefoon: waar staat een piste, lift of top in het beeld van je camera. Alleen rekenwerk, zonder scherm: test/kijk.test.mjs draait dit in node.
// Alles in meters vanaf je oog: oost, noord, omhoog. Hoeken in radialen, een richting telt vanaf het noorden met de klok mee.
import { hoogteOp, punt } from './zon.js';

const RAD = Math.PI / 180, klem = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = 2 * Math.PI;
export const OOG = 1.7, BOL = 14.6e6; // je oog boven de sneeuw, en de aarde die wegzakt terwijl de lucht het licht iets terugbuigt: d² / 14,6 miljoen
export const rond = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI; // het verschil tussen twee richtingen, de korte kant om
// Een kompas wijst naar het magnetische noorden. In de Alpen ligt dat ruim 3 graden rechts van het echte (WMM2025 voor eind 2026: 3,23 bij Châtel, 4,32 bij Sella Ronda; er komt een tiende graad per jaar bij)
export const wijking = lon => (3.23 + (lon - 6.77) * .216) * RAD;

// ---------- een plek op aarde vanaf je oog
export function maakOog([lon, lat], h) {
  const mlat = 111132.92 - 559.82 * Math.cos(2 * lat * RAD) + 1.175 * Math.cos(4 * lat * RAD), mlon = b => 111412.84 * Math.cos(b * RAD) - 93.5 * Math.cos(3 * b * RAD), bol = Math.tan(lat * RAD) / 12.76e6; // bol: een breedtecirkel buigt weg naar het noorden, op 10 km een paar meter
  return { ll: [lon, lat], h, mlat, mlon: mlon(lat), van: ([x, y], z) => { const e = (x - lon) * mlon((lat + y) / 2), n = (y - lat) * mlat + e * e * bol; return [e, n, z - h - (e * e + n * n) / BOL]; }, naar: (e, n) => { const y = lat + (n - e * e * bol) / mlat; return [lon + e / mlon((lat + y) / 2), y]; } };
}
export const richting = v => Math.atan2(v[0], v[1]), ver = v => Math.hypot(v[0], v[1]), hoek = v => Math.atan2(v[2], ver(v));

// ---------- hoe je de telefoon vasthoudt
// De hoeken van de browser (graden, volgorde Z X Y) worden: waar de camera heen kijkt (richting, omhoog) en hoe scheef het beeld hangt. scherm = hoe het scherm gedraaid is
export function stand(al, be, ga, scherm = 0) {
  const [a, b, c, s] = [al, be, ga, scherm].map(x => (x || 0) * RAD), [cA, sA, cB, sB, cC, sC, cS, sS] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c), Math.cos(s), Math.sin(s)];
  const R = [[cA * cC - sA * sB * sC, -sA * cB, cA * sC + sA * sB * cC], [sA * cC + cA * sB * sC, cA * cB, sA * sC - cA * sB * cC], [-cB * sC, sB, cB * cC]]; // telefoon naar oost, noord, omhoog
  const r = R.map(q => q[0] * cS - q[1] * sS), f = R.map(q => -q[2]), y = Math.atan2(f[0], f[1]), p = Math.asin(klem(f[2], -1, 1)); // r: rechts op het scherm, f: de kant die de camera op kijkt
  const sy = Math.sin(y), cy = Math.cos(y), sp = Math.sin(p), cp = Math.cos(p); return { y, p, r: Math.atan2(r[0] * -sp * sy + r[1] * -sp * cy + r[2] * cp, r[0] * cy - r[1] * sy) };
}
// een camera die zo kijkt. brand: hoeveel beeldpunten een breedte van 1 op afstand 1 is
export function maakBlik({ y, p, r }, brand, b, h) {
  const sy = Math.sin(y), cy = Math.cos(y), sp = Math.sin(p), cp = Math.cos(p), sr = Math.sin(r), cr = Math.cos(r), f = [cp * sy, cp * cy, sp], x = [cy, -sy, 0], o = [-sp * sy, -sp * cy, cp], R = x.map((v, i) => v * cr + o[i] * sr), U = x.map((v, i) => o[i] * cr - v * sr);
  return { f, R, U, y, p, r, brand, b, h, zie: v => { const d = v[0] * f[0] + v[1] * f[1] + v[2] * f[2]; return [b / 2 + brand * (v[0] * R[0] + v[1] * R[1] + v[2] * R[2]) / d, h / 2 - brand * (v[0] * U[0] + v[1] * U[1] + v[2] * U[2]) / d, d]; } }; // d <= 0: achter je
}
// Hoeveel van de wereld past er in beeld. Een browser vertelt de beeldhoek van de camera niet; de gewone lens van bijna elke telefoon ziet 65 graden over de lange kant van het beeld. Knijpen stelt het bij (hoek)
export const LANG = 65; export function brandVan(vb, vh, b, h, hoek = LANG) { const s = Math.max(b / vb, h / vh); return Math.max(vb, vh) * s / 2 / Math.tan(hoek * RAD / 2); }

// ---------- het kompas en de draaisensor samen
/* De draaisensor is glad maar weet niet waar het noorden is; het kompas weet dat wel maar trilt en wijkt af. We volgen de draaisensor en schuiven
   die langzaam naar het kompas. Springt het verschil tussen die twee heen en weer, dan is het kompas niet te vertrouwen (metaal, een magneet, niet geijkt). */
export class Koers {
  constructor() { this.wis(); }
  wis() { this.af = null; this.goed = false; this.t = 0; this.t0 = 0; this.on = 0; this.y = null; this.n = 0; }
  // rel: richting volgens de draaisensor, of null als die er niet is. kompas: richting volgens het kompas. zeker: de telefoon staat zo dat het kompas klopt (zie op een iPhone hieronder)
  meet(rel, kompas, t, zeker = true) {
    const k = rel == null ? 0 : rel, v = rond(kompas - k), dt = this.t ? Math.min(1, (t - this.t) / 1000) : 0; if (this.af != null && dt < 0) return; this.t = t;
    if (this.af == null) { this.af = v; this.goed = zeker; this.t0 = t; this.n = 1; return; }
    const d = rond(v - this.af), g = Math.abs(d); if (!zeker && this.goed && g > Math.PI / 2) return; // een halve slag om terwijl je hem rechtop houdt: het kompas klapt om, jij niet
    if (zeker && !this.goed) { this.goed = true; if (g > .5) { this.af = v; this.t0 = t; this.on = 0; return; } }
    this.n++; if (rel != null) this.on += (g - this.on) * (1 - Math.exp(-dt / 2)); const traag = rel == null ? .12 : t - this.t0 < 1500 ? .25 : 3; this.af = rond(this.af + d * (1 - Math.exp(-dt / traag)));
  }
  nu(rel) { return this.af == null ? null : rond((rel ?? 0) + this.af); }
  get twijfel() { return this.on > 7 * RAD; } // gemiddeld meer dan 7 graden heen en weer
}
// een hoek die trilt glad maken, zonder dat hij achterloopt als je echt draait
export const glad = (oud, nieuw, dt) => { if (oud == null) return nieuw; const d = rond(nieuw - oud), g = Math.abs(d) / RAD; return rond(oud + d * (1 - Math.exp(-dt / (g > 3 ? 25 : g > .6 ? 90 : 220)))); };

// ---------- wat ligt er achter een berg
export const hoogteUit = velden => ll => { for (const V of velden) { const [X, Y] = punt(V, ll), h = hoogteOp(V, X, Y); if (h > -900) return h; } return null; }; // het fijnste veld eerst
// Hoe hoog je oog is. Op een top zit gps er vaak een paar stappen naast, en dan kijkt de kaart tegen die top aan: ligt er vlak bij je een top (geen helling die doorloopt), dan sta je erop
export function oogHoogte(ll, hoogte) {
  const h = hoogte(ll); if (h == null) return null; const o = maakOog(ll, 0); let m = h, r = 0; for (let d = 8; d <= 48; d += 8) for (let i = 0; i < 16; i++) { const q = hoogte(o.naar(Math.sin(i * TAU / 16) * d, Math.cos(i * TAU / 16) * d)); if (q > m) { m = q; r = d; } } return (r && r <= 32 && m - h < 20 ? m : h) + OOG;
}
// Rondom je loopt per richting een straal het land in, tot 32 km. Onderweg onthoudt hij hoe hoog je moet kijken om over alles heen te zien wat hij al tegenkwam
export const STRALEN = 1440; const VAN = 30;
export function stappen(fijn = 9) { const s = []; for (let d = VAN; d < 32e3; d += Math.max(fijn, d * .012)) s.push(d); return Float32Array.from(s); }
/* Honderdduizenden hoogtes achter elkaar: dan rekenen we niet elke keer lengte en breedte uit maar tellen we in beeldpunten van het hoogteveld, met een kleine correctie omdat die naar het noorden toe kleiner worden.
   Geeft een functie (oost, noord) naar hoogte, of NaN buiten de kaart. l.V, l.X en l.Y zeggen daarna waar hij las */
export function maakLoper(oog, velden) {
  const cos = Math.cos(oog.ll[1] * RAD), t = Math.tan(oog.ll[1] * RAD) / 6.378e6 / 2, F = velden.map(V => { const [X, Y] = punt(V, oog.ll), m = V.N / 360; return { V, X, Y, x: m / oog.mlon, y: m / cos / oog.mlat }; });
  const l = (e, n) => { const c = 1 + n * t, u = n - e * e * t; for (const f of F) { const X = f.X + e * f.x * c - .5, Y = f.Y - u * f.y * c - .5, x = Math.floor(X), y = Math.floor(Y), V = f.V; if (x < 0 || y < 0 || x > V.w - 2 || y > V.h - 2) continue; const a = X - x, b = Y - y, i = y * V.w + x, H = V.H, h = (H[i] * (1 - a) + H[i + 1] * a) * (1 - b) + (H[i + V.w] * (1 - a) + H[i + V.w + 1] * a) * b; if (h < -900) continue; l.V = V; l.i = i; l.a = a; l.b = b; return h; } return NaN; };
  return l;
}
export function* rondom(oog, velden, n = STRALEN) { // geeft { m: per richting en stap de hoogste helling tot daar, rand: per richting [helling, afstand] van de bergrand }
  const st = stappen(), K = st.length, m = new Float32Array(n * K), rand = new Float32Array(n * 2), land = maakLoper(oog, velden);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, sx = Math.sin(a), sy = Math.cos(a); let top = -9, bij = 0;
    for (let k = 0; k < K; k++) { const d = st[k], h = land(sx * d, sy * d); if (h !== h) { m.fill(top, i * K + k, (i + 1) * K); break; } const t = (h - oog.h - d * d / BOL) / d; if (t > top) { top = t; bij = d; } m[i * K + k] = top; }
    rand[i * 2] = top; rand[i * 2 + 1] = bij; if (!(i & 31)) yield i / n;
  }
  return { st, K, n, m, rand };
}
export const helling = (Z, a) => { const x = ((a / TAU * Z.n) % Z.n + Z.n) % Z.n, i = Math.floor(x), f = x - i; return Z.rand[i * 2] * (1 - f) + Z.rand[(i + 1) % Z.n * 2] * f; }; // de bergrand in deze richting
// Is dit punt te zien. We kijken tot vlak voor het punt zelf, en kiezen bij twijfel tussen twee stralen voor zien. speling: hoeveel meter het punt lager mag liggen dan de rand ervoor
export function zichtbaar(Z, v, speling = 3) {
  const d = ver(v); if (d < 70) return true; const x = ((richting(v) / TAU * Z.n) % Z.n + Z.n) % Z.n, i = Math.floor(x), tot = d - Math.max(25, d * .025); let k = 0, b = Z.K - 1; if (tot < Z.st[0]) return true;
  while (k < b) { const c = (k + b + 1) >> 1; if (Z.st[c] <= tot) k = c; else b = c - 1; } return v[2] + speling + d * .0015 >= Math.min(Z.m[i * Z.K + k], Z.m[(i + 1) % Z.n * Z.K + k]) * d;
}

// ---------- lijnen
const stuk = (a, b) => Math.hypot((b[0] - a[0]) * 77100, (b[1] - a[1]) * 111150);
export function verdeel(c, max = 14) { // tussenpunten, zodat de lijn over de bulten van de helling loopt
  const uit = [c[0]]; for (let i = 1; i < c.length; i++) { const a = c[i - 1], b = c[i], n = Math.max(1, Math.ceil(stuk(a, b) / max)); for (let j = 1; j <= n; j++) uit.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } return uit;
}
export function opLijn(c, ll) { let m = { d: 1e9, i: 0 }; c.forEach((q, i) => { const d = stuk(q, ll); if (d < m.d) m = { d, i }; }); return m; }
export const lengte = (c, a = 0, b = c.length - 1) => { let s = 0; for (let i = a + 1; i <= b; i++) s += stuk(c[i - 1], c[i]); return s; };
export function verder(c, i, m) { while (i < c.length - 1 && m > 0) { m -= stuk(c[i], c[i + 1]); i++; } return i; } // het punt m meter verderop
// grond of kabel: een kabel hangt van station naar station boven het land
export const opGrond = (c, hoogte, op = 1.2) => c.map(q => { const h = hoogte(q); return h == null ? null : h + op; });
export function opKabel(c, hoogte) { const n = c.length - 1, a = hoogte(c[0]), b = hoogte(c[n]), L = lengte(c) || 1; if (a == null || b == null) return c.map(() => null); let s = 0; return c.map((q, i) => { if (i) s += stuk(c[i - 1], q); const g = hoogte(q); return Math.max(a + (b - a) * s / L, g ?? -1e4) + (i && i < n ? 9 : 5); }); }

/* Waar moet de pijl heen. Op de lijn en al onderweg: naar het eind van dit stuk als je dat ziet, anders naar het verste punt dat je onafgebroken ziet, en anders een klein stuk verderop.
   Nog niet op de lijn: naar het begin. zicht[i] zegt of punt i te zien is. Geeft { i, begin: je moet er nog heen } */
export function mikpunt(c, zicht, ll, { op = 60, richtBegin = true } = {}) {
  const n = c.length - 1, b = opLijn(c, ll); if (richtBegin && (b.d > op || b.i === 0 && b.d > 25)) return { i: 0, begin: true, d: b.d };
  if (zicht[n] && lengte(c, b.i) < 1500) return { i: n, begin: false, d: b.d }; let i = verder(c, b.i, 60); if (!zicht[i]) return { i: verder(c, b.i, 120), begin: false, d: b.d }; while (i < n && zicht[i + 1]) i++; return { i, begin: false, d: b.d };
}
// wat je moet doen om het in beeld te krijgen. dy en dp: hoeveel het doel rechts en hoger ligt dan het midden, bh en bv: het halve beeld, alles in radialen
export function aanwijzing(dy, dp, bh, bv) {
  const a = Math.abs(dy), k = dy < 0 ? 'links' : 'rechts'; if (a > 150 * RAD) return { t: 'Draai om', kant: k }; if (a > bh) return { t: `Draai ${a < bh * 1.7 ? 'iets ' : ''}naar ${k}`, kant: k };
  if (dp > bv) return { t: 'Kijk omhoog', kant: 'op' }; if (dp < -bv) return { t: 'Kijk omlaag', kant: 'neer' }; return { t: a < bh * .3 ? 'Recht vooruit' : `Iets naar ${k}`, kant: null };
}
// Naambordjes op een rij die elkaar niet raken. l: [{ x, y, b, h, w }] op volgorde van belang; geeft wat past, met de plek erbij. Een bordje mag een paar regels omhoog schuiven
export function schik(l, vast, regels = 4, max = 12) {
  const op = [...vast], uit = []; for (const q of l) { if (uit.length >= max) break; for (let r = 0; r < (q.los ?? regels); r++) { const v = { x0: q.x - q.b / 2, x1: q.x + q.b / 2, y0: q.y - q.h - r * (q.h + 4), y1: q.y - r * (q.h + 4) }; if (op.some(o => v.x0 < o.x1 + 6 && v.x1 > o.x0 - 6 && v.y0 < o.y1 + 3 && v.y1 > o.y0 - 3)) continue; op.push(v); uit.push({ ...q, ...v }); break; } } return uit;
}

// ---------- de getekende bergen, voor als er geen camera is of als je in de mist staat: een plaat rondom, van 48 graden onder tot 34 graden boven de horizon
export const PLAAT = { b: 4096, h: 960, onder: -48 * RAD, boven: 34 * RAD };
export const VERF = { licht: { lucht: [[78, 134, 204], [196, 220, 240]], sneeuw: [[122, 144, 182], [255, 255, 255]], bos: [[48, 70, 72], [128, 148, 142]], rots: [[74, 80, 96], [168, 170, 178]], waas: [198, 217, 236] }, donker: { lucht: [[10, 16, 34], [44, 60, 92]], sneeuw: [[34, 46, 76], [142, 160, 196]], bos: [[14, 24, 34], [48, 64, 78]], rots: [[24, 30, 46], [82, 92, 114]], waas: [44, 60, 92] } };
const trap = (a, b, x) => { const t = klem((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// de kleur van elk punt van een hoogteveld: sneeuw, bos onder de boomgrens en rots waar het steil is, met licht uit het zuidwesten. Komt in V.K, rood groen blauw
export function* verf(V, W, zon = 215) {
  const K = new Uint8Array(V.w * V.h * 3), a = zon * RAD, zx = Math.sin(a) * .82, zy = -Math.cos(a) * .82, zz = .57, H = V.H, m = V.mpp;
  for (let y = 0; y < V.h; y++) {
    for (let x = 0, i = y * V.w; x < V.w; x++, i++) {
      const l = x ? 1 : 0, r = x < V.w - 1 ? 1 : 0, o = y ? 1 : 0, u = y < V.h - 1 ? 1 : 0, dx = (H[i + r] - H[i - l]) / ((r + l) * m), dy = (H[i + u * V.w] - H[i - o * V.w]) / ((o + u) * m), s = Math.sqrt(dx * dx + dy * dy), L = klem((zz - dx * zx - dy * zy) / Math.sqrt(1 + s * s), 0, 1), rots = trap(.85, 1.35, s), bos = trap(1850, 1550, H[i]) * trap(.12, .34, s) * .8;
      for (let c = 0; c < 3; c++) { let k = W.sneeuw[0][c] + (W.sneeuw[1][c] - W.sneeuw[0][c]) * L; if (bos) k += (W.bos[0][c] + (W.bos[1][c] - W.bos[0][c]) * L - k) * bos; if (rots) k += (W.rots[0][c] + (W.rots[1][c] - W.rots[0][c]) * L - k) * rots; K[i * 3 + c] = k; }
    }
    if (!(y & 31)) yield;
  }
  V.K = K;
}
// een strook van de plaat: kolommen van tot tot, voor velden waar verf al overheen is geweest. Geeft de beeldpunten, bovenaan beginnend
export function strook(oog, velden, van, tot, W, P = PLAAT, st = stappen()) {
  const b = tot - van, uit = new Uint8ClampedArray(b * P.h * 4), land = maakLoper(oog, velden), per = P.h / (P.boven - P.onder), waas = st.map(d => 1 - Math.exp(-d / 17e3)), nu = [0, 0, 0], was = [0, 0, 0];
  const lucht = new Uint8Array(P.h * 3); for (let y = 0; y < P.h; y++) { const f = klem((P.boven - (y + .5) / per) / (30 * RAD), 0, 1) ** .7; for (let c = 0; c < 3; c++) lucht[y * 3 + c] = W.lucht[1][c] + (W.lucht[0][c] - W.lucht[1][c]) * f; }
  for (let x = 0; x < b; x++) {
    const a = (van + x + .5) / P.b * TAU, sx = Math.sin(a), sy = Math.cos(a); let vol = P.h, los = true;
    for (let k = -1; k < st.length && vol > 0; k++) {
      const d = k < 0 ? 8 : st[k], h = land(sx * d, sy * d); if (h !== h) break; const y = Math.max(0, Math.ceil((P.boven - Math.atan((h - oog.h - d * d / BOL) / d)) * per)); if (y >= vol) { los = true; continue; }
      const { V, i, a: fa, b: fb } = land, K = V.K, w = V.w, mist = k < 0 ? 0 : waas[k]; for (let c = 0; c < 3; c++) { const j = i * 3 + c, q = (K[j] * (1 - fa) + K[j + 3] * fa) * (1 - fb) + (K[j + w * 3] * (1 - fa) + K[j + w * 3 + 3] * fa) * fb; nu[c] = q + (W.waas[c] - q) * mist; if (los) was[c] = nu[c]; }
      const n = vol - y; for (let q = vol - 1; q >= y; q--) { const f = (vol - q) / n, j = (q * b + x) * 4; uit[j] = was[0] + (nu[0] - was[0]) * f; uit[j + 1] = was[1] + (nu[1] - was[1]) * f; uit[j + 2] = was[2] + (nu[2] - was[2]) * f; uit[j + 3] = 255; } vol = y; los = false; was[0] = nu[0]; was[1] = nu[1]; was[2] = nu[2];
    }
    for (let y = vol - 1; y >= 0; y--) { const j = (y * b + x) * 4; uit[j] = lucht[y * 3]; uit[j + 1] = lucht[y * 3 + 1]; uit[j + 2] = lucht[y * 3 + 2]; uit[j + 3] = 255; }
  }
  return uit;
}
