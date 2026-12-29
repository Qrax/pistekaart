// Waar zit je in de wolken: de kans op weinig zicht per deelgebied, per uur en per honderd meter hoogte. Alleen rekenwerk, geen scherm, zodat test/mist.test.mjs erbij kan.
/* Geen enkel weermodel geeft via Open-Meteo een zicht dat klopt voor een skipiste. Wel de vochtigheid van de lucht op vier hoogtes, de lage bewolking en de neerslag, uit twee
   fijne modellen (AROME van Meteo-France, 2,5 km, en ICON-D2 van de Duitse weerdienst, 2 km). Daaruit komt de kans. De getallen in W zijn geleerd van waarnemers bij skistations in de
   Franse Alpen; bouw/mist_toets.py haalt alles op, leert ze opnieuw en telt hoe vaak het klopte. "Weinig zicht" is daar: mist, geen hemel te zien, of flinke sneeuw. */
export const MODEL = ['meteofrance_arome_france', 'icon_d2'], VLAK = [850, 800, 750, 700]; // hPa, in de winter ongeveer 1.450, 1.950, 2.450 en 3.000 m
export const W = [-4.69, 1.45, 2.85, .79];  // vast, vochtigheid op die hoogte, lage bewolking, wortel van de neerslag
export const SOMS = .2, DICHT = .4;          // vanaf deze kans noemen we het
export const VAN = 8, TOT = 17, STAP = 100;  // van 8:00 tot en met 17:00, per honderd meter
export const VERS = 60 * 60e3, OUD = 6 * 3600e3; // ouder dan een uur: opnieuw ophalen. Ouder dan zes uur: erbij zeggen
const BEWAAR = [6, 19], klem = (v, a, b) => Math.max(a, Math.min(b, v)), getal = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

// ---------- ophalen: alleen de vaste punten van het skigebied, nooit waar jij bent. Een punt is [naam, lengte, breedte, laagste lift, hoogste lift, webcams]
export function adres(punten) {
  const uur = [...VLAK.map(p => `relative_humidity_${p}hPa`), ...VLAK.map(p => `geopotential_height_${p}hPa`), 'cloud_cover_low', 'precipitation'], w = f => punten.map(f).join(',');
  return `https://api.open-meteo.com/v1/forecast?latitude=${w(p => p[2])}&longitude=${w(p => p[1])}&elevation=${w(p => Math.round((p[3] + p[4]) / 2))}&hourly=${uur}&models=${MODEL}&timezone=Europe%2FParis&forecast_days=2`;
}
export const RUN = 'https://api.open-meteo.com/data/meteofrance_arome_france0025/static/meta.json'; // wanneer het weermodel zelf begon te rekenen

// ---------- van weermodel naar kans
export function vochtOp(h, m, i, z) { // de vochtigheid op z meter, tussen de vier hoogtes in
  let l = null; for (const p of VLAK) { const r = h[`relative_humidity_${p}hPa_${m}`]?.[i], g = h[`geopotential_height_${p}hPa_${m}`]?.[i]; if (r == null || g == null) continue; if (z <= g) return l ? l[1] + (r - l[1]) * (z - l[0]) / (g - l[0]) : r; l = [g, r]; } return l ? l[1] : null;
}
export function kans(vocht, laag, nat) { return 1 / (1 + Math.exp(-(W[0] + W[1] * klem((vocht - 60) / 40, 0, 1) + W[2] * klem(laag, 0, 100) / 100 + W[3] * Math.sqrt(klem(nat, 0, 3))))); }
const gem = l => { l = l.filter(v => v != null); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; };
/* Maakt van het antwoord wat we bewaren: hele procenten, zodat het klein blijft. { v, t, run, uren: ['2026-12-29T06:00'], laag, k: [per punt, per uur, per 100 m], n: [per punt, per uur: valt er iets] }.
   Is het antwoord niet wat we verwachten, dan null en blijft de vorige verwachting staan. */
export function verwerk(j, punten, laag, hoog, t, run = null) {
  if (!Array.isArray(j)) j = [j]; if (j.length !== punten.length) return null; laag = Math.floor(laag / STAP) * STAP; const n = Math.ceil((hoog - laag) / STAP) + 1, tijd = j[0]?.hourly?.time; if (!Array.isArray(tijd)) return null;
  const ix = tijd.map((u, i) => [u, i]).filter(([u]) => +u.slice(11, 13) >= BEWAAR[0] && +u.slice(11, 13) <= BEWAAR[1]), k = [], nat = [];
  for (const { hourly: h } of j) {
    const rond = (naam, i) => gem(MODEL.map(m => gem([i - 1, i, i + 1].map(q => h[`${naam}_${m}`]?.[q])))), kp = [], np = []; // drie uur samen: een bui komt nooit op het uur af
    for (const [, i] of ix) { const lw = rond('cloud_cover_low', i), nt = rond('precipitation', i), rij = []; for (let b = 0; b < n; b++) { const v = gem(MODEL.map(m => vochtOp(h, m, i, laag + b * STAP))); rij.push(v == null || lw == null || nt == null ? null : Math.round(100 * kans(v, lw, nt))); } kp.push(rij); np.push(nt >= .25 ? 1 : 0); }
    k.push(kp); nat.push(np);
  }
  const uren = ix.map(q => q[0]), heel = uren.filter((_, i) => k.every(p => p[i].every(v => v != null))); if (heel.length < 6) return null;
  return { v: 1, t, run, laag, uren, k, n: nat };
}
export const goed = M => !!(M && M.v === 1 && Number.isFinite(M.t) && Array.isArray(M.uren) && Array.isArray(M.k) && M.k.length && M.k.every(p => Array.isArray(p) && p.length === M.uren.length) && Number.isFinite(M.laag)); // ook wat uit een kopie komt gaat hierlangs

// ---------- opzoeken
// hoe zwaar elk vast punt telt op een plek: dichtbij veel, ver weg bijna niets
export function gewicht(punten, [lon, lat]) { const c = Math.cos(lat * Math.PI / 180) * 111.3, w = punten.map(p => 1 / (2 + ((p[1] - lon) * c) ** 2 + ((p[2] - lat) * 111.2) ** 2) ** 1.5), s = w.reduce((a, b) => a + b, 0); return w.map(v => v / s); }
export const alleen = (punten, i) => punten.map((_, j) => j === i ? 1 : 0);
export function uurVan(M, dag, uur) { let m = M.ix; if (!m) Object.defineProperty(M, 'ix', { value: m = new Map(M.uren.map((u, i) => [u, i])), enumerable: false }); return m.get(`${dag}T${String(uur).padStart(2, '0')}:00`); }
export function kansOp(M, g, i, z) { // 0 tot 1, of null
  const n = M.k[0][0].length, b = klem((z - M.laag) / STAP, 0, n - 1), b0 = Math.floor(b), f = b - b0; let s = 0; for (let p = 0; p < g.length; p++) { if (!g[p]) continue; const r = M.k[p]?.[i], a = r?.[b0], c = r?.[Math.min(n - 1, b0 + 1)]; if (a == null || c == null) return null; s += g[p] * (a + (c - a) * f); } return s / 100;
}
export function kansTijd(M, g, dag, min, z) { // ook tussen twee uren in
  const u = Math.floor(min / 60), a = uurVan(M, dag, u), b = uurVan(M, dag, u + 1); if (a == null) return null; const x = kansOp(M, g, a, z), y = b == null ? x : kansOp(M, g, b, z); return x == null || y == null ? null : x + (y - x) * (min / 60 - u);
}
export const klas = p => p == null ? null : p >= DICHT ? 2 : p >= SOMS ? 1 : 0;
export const heeft = (M, dag) => goed(M) && uurVan(M, dag, VAN) != null && uurVan(M, dag, TOT) != null;

// ---------- in woorden
/* Zoekt het grootste blok van uren bij hoogtes waar het dicht zit (of waar het kan), en zegt dat in een zin.
   nu = minuten sinds middernacht als het over vandaag gaat, anders null. dal en top = waar je bent: het gebied of een piste.
   Geeft null als er niets te zeggen is, anders { k: 0 vrij, 1 soms, 2 dicht, zin, na, kort, van, tot, laag, hoog }. */
export function zicht(M, g, dag, { nu = null, dal, top }) {
  if (!heeft(M, dag)) return null; const u0 = nu == null ? VAN : klem(Math.floor(nu / 60), VAN, TOT), U = [], Z = []; for (let u = u0; u <= TOT; u++) U.push(u); for (let z = Math.ceil(dal / STAP) * STAP; z <= top; z += STAP) Z.push(z); if (!Z.length) Z.push(Math.round((dal + top) / 2));
  const V = U.map(u => Z.map(z => klas(kansOp(M, g, uurVan(M, dag, u), z)))); if (V.some(r => r.includes(null))) return null;
  const nz = Z.length, nu_ = U.length, blok = k => { // het grootste blok van minstens twee uur waarvan zes van de zeven vakken kloppen, en de randen elk minstens de helft
    const som = Array.from({ length: nu_ + 1 }, () => new Int32Array(nz + 1)); for (let a = 0; a < nu_; a++) for (let b = 0; b < nz; b++) som[a + 1][b + 1] = som[a][b + 1] + som[a + 1][b] - som[a][b] + (V[a][b] >= k ? 1 : 0);
    const tel = (a, b, c, d) => som[c][d] - som[a][d] - som[c][b] + som[a][b]; let best = null;
    for (let a = 0; a < nu_; a++) for (let c = a + Math.min(2, nu_); c <= nu_; c++) for (let b = 0; b < nz; b++) for (let d = b + 1; d <= nz; d++) {
      const n = tel(a, b, c, d), op = (c - a) * (d - b); if (n < op * .857 || best && n <= best.n) continue; if (2 * tel(a, b, a + 1, d) < d - b || 2 * tel(c - 1, b, c, d) < d - b || 2 * tel(a, b, c, b + 1) < c - a || 2 * tel(a, d - 1, c, d) < c - a) continue; best = { a, b, c, d, n, op };
    } return best;
  };
  const rest = u0 > VAN, heel = rest ? 'de rest van de dag' : 'de hele dag', groot = t => t[0].toUpperCase() + t.slice(1), alles = nu_ * nz;
  let k = 2, q = blok(2); if (!q || q.n < Math.min(3, alles)) { k = 1; q = blok(1); if (!q || q.n < Math.min(3, alles)) return { k: 0, zin: `${groot(heel)} waarschijnlijk vrij zicht.`, na: DALMIST, kort: 'Vrij zicht' }; }
  const onder = q.b === 0, boven = q.d === nz, laag = Z[q.b], hoog = Z[q.d - 1], waar = onder && boven ? '' : boven ? `boven ${getal(laag)} m` : onder ? `onder ${getal(hoog)} m` : laag === hoog ? `rond ${getal(laag)} m` : `tussen ${getal(laag)} en ${getal(hoog)} m`;
  const begin = q.a === 0, eind = q.c === nu_, van = U[q.a], tot = U[q.c - 1] + 1, wanneer = begin && eind ? heel : begin ? `tot ${tot}:00` : eind ? `vanaf ${van}:00` : `van ${van}:00 tot ${tot}:00`;
  let nat = 0; for (let a = q.a; a < q.c; a++) { const i = uurVan(M, dag, U[a]); nat += g.reduce((s, w, p) => s + w * (M.n[p]?.[i] || 0), 0); } nat = nat / (q.c - q.a) >= .5;
  const wat = k === 2 ? `waarschijnlijk in de wolken${nat ? ' of in een bui' : ''}` : 'soms in de wolken', zin = `${groot(waar.replace(/^(boven|onder|tussen) /, '$1 ongeveer ') || wanneer)} zit je ${waar ? wanneer + ' ' : ''}${wat}.`;
  // en wat daarnaast geldt: eronder of erboven vrij, of daarna
  const deel = (a, c, b, d) => { let n = 0, s = 0; for (let i = a; i < c; i++) for (let j = b; j < d; j++) { n++; s += V[i][j] === 0 ? 1 : 0; } return n ? s / n : null; }, vrij = v => v != null && v >= .85; let na = '';
  if (boven && !onder && vrij(deel(q.a, q.c, 0, q.b))) na = 'Daaronder heb je meestal vrij zicht.'; else if (onder && !boven && vrij(deel(q.a, q.c, q.d, nz))) na = 'Daarboven zit je er meestal uit.'; else if (!eind && vrij(deel(q.c, nu_, q.b, q.d))) na = 'Daarna meestal vrij zicht.'; else if (!begin && vrij(deel(0, q.a, q.b, q.d))) na = 'Tot dan meestal vrij zicht.'; else if (onder && boven && !eind) na = 'Ook daarna kan het nog dicht zitten.'; else if (onder && boven && !begin) na = 'Ook daarvoor kan het al dicht zitten.'; else if (k === 2 && !(onder && boven)) na = boven ? 'Daaronder soms ook.' : onder ? 'Daarboven soms ook.' : 'Daarbuiten soms ook.';
  return { k, zin, na, kort: groot(`${waar || 'overal'} ${k === 2 ? 'in de wolken' : 'soms wolken'}`), van, tot, laag, hoog, nat, onder, boven };
}
// het hele gebied: gelden er grote verschillen, dan noemen we de deelgebieden waar het dicht zit
export function gebiedZicht(M, punten, dag, o = {}) {
  if (!heeft(M, dag) || M.k.length !== punten.length) return null; const l = punten.map((p, i) => ({ naam: p[0], i, z: zicht(M, alleen(punten, i), dag, { ...o, dal: p[3], top: p[4] }) })); if (l.some(q => !q.z)) return null;
  const top = Math.max(...l.map(q => q.z.k)), ergst = l.filter(q => q.z.k === top), g = punten.map((_, i) => ergst.some(q => q.i === i) ? 1 / ergst.length : 0), z = zicht(M, g, dag, { ...o, dal: Math.min(...ergst.map(q => punten[q.i][3])), top: Math.max(...ergst.map(q => punten[q.i][4])) }); if (ergst.length === l.length || !top) return { ...z, wie: null, l };
  return { ...(z.k ? z : ergst[0].z), wie: ergst.map(q => q.naam), l };
}
// wat er op een moment geldt, voor bij de schuif: de band waar het dicht zit
// Mist in het dal met zon erboven: op 29 december 2026 lag die er op de webcams van Châtel en zagen AROME en deze som hem niet. Er zijn te weinig metingen om er een eigen verwachting van te maken, dus staat het er gewoon bij.
export const DALMIST = 'Mist in het dal ziet deze verwachting vaak niet.';
export function nuZin(M, g, dag, min, dal, top) {
  const Z = []; for (let z = Math.ceil(dal / STAP) * STAP; z <= top; z += STAP) Z.push(z); const l = Z.map(z => klas(kansTijd(M, g, dag, min, z))); if (!l.length || l.includes(null)) return null; const k = Math.max(...l); if (!k) return { k, t: 'Waarschijnlijk vrij zicht' };
  let best = null, a = -1; for (let i = 0; i <= l.length; i++) if (l[i] >= k) { if (a < 0) a = i; } else if (a >= 0) { if (!best || i - a > best[1] - best[0]) best = [a, i]; a = -1; } const [b, e] = best, laag = Z[b], hoog = Z[e - 1], waar = b === 0 && e === l.length ? 'Overal' : e === l.length ? `Boven ${getal(laag)} m` : b === 0 ? `Onder ${getal(hoog)} m` : laag === hoog ? `Rond ${getal(laag)} m` : `Tussen ${getal(laag)} en ${getal(hoog)} m`;
  return { k, t: `${waar} ${k === 2 ? 'waarschijnlijk in de wolken' : 'soms in de wolken'}` };
}
/* Een waarschuwing bij een plan: welke stops liggen op het moment dat je er bent waarschijnlijk in de wolken. l = [{ naam, ll, h, t: seconden }]. Verandert nooit iets aan het plan. */
export const planZicht = (M, punten, dag, l) => !heeft(M, dag) ? [] : l.filter(q => q.h && q.t >= VAN * 3600 && q.t <= (TOT + 1) * 3600).map(q => ({ ...q, k: klas(kansTijd(M, gewicht(punten, q.ll), dag, Math.min(TOT * 60, q.t / 60), q.h)) })).filter(q => q.k === 2);

// ---------- het grijs op de kaart: 0 tot 1, begint zacht en wordt nooit helemaal dicht
export const grijs = p => { const f = klem((p - .12) / .5, 0, 1); return f * f * (3 - 2 * f); };
/* V = het hoogteveld van js/zon.js. Geeft een functie die voor een tijdstip per beeldpunt een byte geeft. De gewichten veranderen niet, dus die rekenen we een keer uit, op een grof raster. */
export function maakVeldTekenaar(V, punten, lonVan, latVan) {
  const R = 16, bw = Math.ceil(V.w / R) + 1, bh = Math.ceil(V.h / R) + 1, G = new Float32Array(bw * bh * punten.length), uit = new Uint8Array(V.w * V.h), n = punten.length;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) G.set(gewicht(punten, [lonVan((V.x0 + x * R) / V.N), latVan((V.y0 + y * R) / V.N)]), (y * bw + x) * n);
  const HOK = 20, T = new Float32Array(200 * n), g0 = new Float32Array(n), dg = new Float32Array(n);
  return (M, dag, min) => {
    for (let p = 0; p < n; p++) { const g = alleen(punten, p); for (let z = 0; z < 200; z++) T[p * 200 + z] = kansTijd(M, g, dag, min, z * HOK) ?? 0; }
    for (let y = 0, i = 0; y < V.h; y++) { const by = Math.floor(y / R), fy = y / R - by; for (let bx = 0; bx < bw - 1; bx++) {
      const a = (by * bw + bx) * n, b = a + bw * n; for (let p = 0; p < n; p++) { const l = G[a + p] + (G[b + p] - G[a + p]) * fy, r = G[a + n + p] + (G[b + n + p] - G[a + n + p]) * fy; g0[p] = l; dg[p] = (r - l) / R; }
      for (let x = bx * R, e = Math.min(V.w, x + R), k = 0; x < e; x++, i++, k++) { const h = V.H[i]; if (h < -500) { uit[i] = 0; continue; } const z = klem(h / HOK, 0, 198), z0 = z | 0, f = z - z0; let s = 0; for (let p = 0; p < n; p++) { const q = p * 200 + z0; s += (g0[p] + dg[p] * k) * (T[q] + (T[q + 1] - T[q]) * f); } uit[i] = Math.round(255 * grijs(s)); }
    } }
    return uit;
  };
}
