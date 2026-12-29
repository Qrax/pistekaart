// Waar schijnt de zon en waar ligt de schaduw van de bergen. Alleen rekenwerk, zonder scherm: test/zon.test.mjs draait dit in node,
// en in de app draait dit bestand zelf als Worker (onderaan), zodat de kaart blijft bewegen. Daarom haalt het niets anders binnen.
// Tijden zijn minuten na middernacht in Europe/Paris. Bomen en gebouwen tellen niet mee, alleen de hoogte van het land.

const RAD = Math.PI / 180, AARDE = 40075016.7;
export const KROM = 1 / 7.3e6; // de aarde zakt weg en de lucht buigt het licht een beetje terug: samen d²/14,6 miljoen meter
export const WEINIG = 6;      // een straaltje of een schaduw korter dan dit aantal minuten noemen we niet

// ---------- de stand van de zon, met de formules uit de Astronomical Almanac (goed op een honderdste graad)
export function zonStand(ms, lat, lon) { // [richting, hoogte] in graden, zonder de lucht
  const n = ms / 864e5 + 2440587.5 - 2451545, g = (357.528 + .9856003 * n) * RAD, l = (280.46 + .9856474 * n + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD, dec = Math.asin(Math.sin(e) * Math.sin(l)), ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l));
  const u = ((18.697374558 + 24.06570982441908 * n) * 15 + lon) * RAD - ra, b = lat * RAD; return [(Math.atan2(-Math.sin(u), Math.tan(dec) * Math.cos(b) - Math.sin(b) * Math.cos(u)) / RAD + 360) % 360, Math.asin(Math.sin(b) * Math.sin(dec) + Math.cos(b) * Math.cos(dec) * Math.cos(u)) / RAD];
}
// de lucht tilt de zon iets op, laag bij de horizon het meest (Sæmundsson); op 1800 m is de lucht een vijfde dunner
export const schijnbaar = h => h < -2 ? h : h + .82 * 1.02 / 60 / Math.tan((h + 10.3 / (h + 5.11)) * RAD);
const FR = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }), nul = new Map();
export function middernacht(dag) { let v = nul.get(dag); if (v == null) { const m = Date.parse(dag + 'T12:00Z'); nul.set(dag, v = m - FR.format(m) * 3600e3); } return v; } // 'JJJJ-MM-DD' naar milliseconden
export const zonOm = (dag, min, lat, lon) => { const [a, h] = zonStand(middernacht(dag) + min * 60e3, lat, lon); return [a, schijnbaar(h)]; };
// zonsopkomst en -ondergang zonder bergen: het midden van de zon op de horizon
export function zonDag(dag, lat, lon) {
  const h = m => zonOm(dag, m, lat, lon)[1]; let hoog = 720, a = 0; for (let m = 600; m <= 960; m += 5) if (h(m) > h(hoog)) hoog = m;
  const grens = (laag, licht) => { for (let i = 0; i < 22; i++) { const m = (laag + licht) / 2; if (h(m) > 0) licht = m; else laag = m; } return licht; };
  a = grens(hoog - 720, hoog); return { op: a, onder: grens(hoog + 720, hoog), hoog };
}

// ---------- het hoogteveld: de tegels van een zoom aan elkaar. Rijen gaan van noord naar zuid
export const wx = lon => (lon + 180) / 360, wy = lat => (1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2, lonVan = x => x * 360 - 180, latVan = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / RAD;
export function tegelsVoor([w, z, o, n], zoom) { const N = 2 ** zoom, l = []; for (let y = Math.floor(wy(n) * N); y <= wy(z) * N; y++) for (let x = Math.floor(wx(w) * N); x <= wx(o) * N; x++) l.push([zoom, x, y]); return l; }
export function maakVeld(kader, zoom) {
  const N = 2 ** zoom * 256, x0 = Math.round(wx(kader[0]) * N), y0 = Math.round(wy(kader[3]) * N), w = Math.round(wx(kader[2]) * N) - x0, h = Math.round(wy(kader[1]) * N) - y0, lat = latVan((y0 + h / 2) / N), lon = lonVan((x0 + w / 2) / N);
  return { zoom, N, x0, y0, w, h, lat, lon, mpp: AARDE * Math.cos(lat * RAD) / N, H: new Float32Array(w * h).fill(-1e3) };
}
export function zetTegel(V, [, tx, ty], d) { // d = de vier kanalen van een tegel van 256 bij 256
  const ox = tx * 256 - V.x0, oy = ty * 256 - V.y0;
  for (let y = Math.max(0, -oy); y < 256 && y + oy < V.h; y++) for (let x = Math.max(0, -ox), i = (y * 256 + x) * 4, j = (y + oy) * V.w + x + ox; x < 256 && x + ox < V.w; x++, i += 4, j++) V.H[j] = d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768;
}
export function hoogteOp(V, X, Y) { // X en Y tellen in beeldpunten; het midden van een beeldpunt ligt op ,5
  X -= .5; Y -= .5; const x = Math.floor(X), y = Math.floor(Y); if (x < 0 || y < 0 || x > V.w - 2 || y > V.h - 2) return NaN;
  const a = X - x, b = Y - y, i = y * V.w + x, H = V.H; return (H[i] * (1 - a) + H[i + 1] * a) * (1 - b) + (H[i + V.w] * (1 - a) + H[i + V.w + 1] * a) * b;
}
export const punt = (V, [lon, lat]) => [wx(lon) * V.N - V.x0, wy(lat) * V.N - V.y0];

// ---------- de hele kaart: van elk beeldpunt wanneer de zon er komt en gaat
/* Per tijdstip loopt een veeg over het veld, van de kant van de zon af. Elke straal draagt de hoogte van de schaduw mee: die zakt met de
   zon mee en springt omhoog bij elke hogere berg. Ligt de grond daarboven, dan is er zon. Zo telt elke berg mee, hoe ver ook, en
   kost een tijdstip maar een keer langs alle beeldpunten. H, C en U liggen in rijen dwars op de zon; anders zijn ze gekanteld.
   C = hoeveel meter de grond boven de schaduw uitsteekt, U = vier tijden per beeldpunt in tienden van minuten: [op, onder, op, onder]. */
function veeg({ H, C, U, w, h, S }, mpp, sk, sr, tan, hel, t, dt, eerst) {
  const naar = sr > 0 ? -1 : 1, s = sk / sr, weg = Math.ceil(Math.max(0, s * (h - 1))) + 1, stap = mpp * Math.hypot(1, s); S.fill(-1e6);
  for (let n = 0, r = sr > 0 ? h - 1 : 0; n < h; n++, r += naar) {
    const rij = r * w, eind = rij + w; let p = weg - s * r, b = Math.floor(p);
    bijPixels(H, C, U, S, rij, eind, b, p - b, t, dt, eerst); p = s * r - weg; b = Math.ceil(-p); const q = b + p, x = Math.floor(q); // dezelfde straal ligt in de volgende rij een stukje opzij
    verder(H, S, rij + x, eind - 1, b, q - x, stap * (tan + hel * (r - h / 2)));
  }
}
function bijPixels(H, C, U, S, i, eind, j, g, t, dt, eerst) {
  const f = 1 - g; let a = S[j]; for (; i < eind; i++) { const b = S[++j], c = H[i] - (a * f + b * g); a = b; const v = C[i]; C[i] = c; if (c * v <= 0) { if (eerst) { if (c > 0) U[i * 4] = Math.round(t * 10); } else if (c > 0 !== v > 0) wissel(U, i * 4, t - dt * c / (c - v), c > 0); } }
}
function verder(H, S, i, eind, j, g, zak) { const f = 1 - g; let a = H[i]; for (; i < eind; j++) { const b = H[++i], z = a * f + b * g, s = S[j]; a = b; S[j] = Math.max(z, s) - zak; } }
function wissel(U, o, t, op) {
  t = Math.max(1, Math.round(t * 10));
  if (!op) { if (U[o + 2]) U[o + 3] = t; else U[o + 1] = t; }
  else if (!U[o]) U[o] = t; else if (!U[o + 2]) U[o + 2] = t; else if (t - U[o + 3] <= U[o + 2] - U[o + 1]) U[o + 3] = 0; else { U[o + 1] = U[o + 3]; U[o + 2] = t; U[o + 3] = 0; } // een derde keer: het kortste gat vervalt
}
function kantel(A, w, h, n, B) { // rijen worden kolommen; in blokjes, want dat scheelt veel wachten op het geheugen
  for (let r = 0; r < h; r += 32) for (let k = 0; k < w; k += 32) for (let y = r, ye = Math.min(h, r + 32); y < ye; y++) for (let x = k, xe = Math.min(w, k + 32); x < xe; x++) for (let q = 0; q < n; q++) B[(x * h + y) * n + q] = A[(y * w + x) * n + q];
  return B;
}
export function* lichtVeld(V, dag, stap = 6) { // geeft tussendoor hoe ver hij is, en aan het eind { U, op, onder }
  const { w, h, mpp } = V, { op, onder } = zonDag(dag, V.lat, V.lon), n = Math.max(2, Math.ceil((onder - op) / stap)), dt = (onder - op) / n, m = w * h, dLat = (latVan(V.y0 / V.N) - latVan((V.y0 + h) / V.N)) / h;
  const buf = Math.max(w, h) * 2 + 8, S = new Float32Array(buf); let R = { H: V.H, C: new Float32Array(m), U: new Uint16Array(m * 4), w, h, S }, dwars = false, Ht = null;
  for (let k = 0; k <= n; k++) {
    const t = op + k * dt, [az, el] = zonOm(dag, t, V.lat, V.lon), sx = Math.sin(az * RAD), sy = -Math.cos(az * RAD), ligt = Math.abs(sx) > Math.abs(sy), hoog = Math.max(.02, el), tan = Math.tan(hoog * RAD);
    if (ligt !== dwars) { Ht ||= kantel(V.H, w, h, 1, new Float32Array(m)); const { C, U, w: a, h: b } = R; R = { H: ligt ? Ht : V.H, C: kantel(C, a, b, 1, new Float32Array(m)), U: new Uint16Array(kantel(new Uint32Array(U.buffer), a, b, 2, new Uint32Array(m * 2)).buffer), w: b, h: a, S }; dwars = ligt; }
    if (ligt) veeg(R, mpp, sy, sx, tan, 0, t, dt, !k); else veeg(R, mpp, sx, sy, tan, sy * dLat * RAD / Math.cos(hoog * RAD) ** 2, t, dt, !k); // naar het noorden staat de zon lager
    yield k / n;
  }
  const U = dwars ? new Uint16Array(kantel(new Uint32Array(R.U.buffer), R.w, R.h, 2, new Uint32Array(m * 2)).buffer) : R.U, C = dwars ? kantel(R.C, R.w, R.h, 1, new Float32Array(m)) : R.C, eind = Math.round(onder * 10), schuif = Float32Array.from({ length: w }, (_, x) => (V.lon - lonVan((V.x0 + x + .5) / V.N)) * 40);
  for (let i = 0, o = 0; i < m; i++, o += 4) { if (C[i] > 0) { if (U[o + 2]) U[o + 3] = eind; else U[o + 1] = eind; } const s = schuif[i % w]; if (U[o]) { U[o] += s; U[o + 1] += s; if (U[o + 2]) { U[o + 2] += s; U[o + 3] += s; } } } // in het oosten van de kaart komt en gaat de zon een minuut eerder
  return { U, op, onder };
}

// ---------- een plek: de horizon rondom en wanneer de zon daar bovenuit komt
export function horizon(V, X, Y, z, az, ver = 4e4) { // hoogste hoek in graden in deze richting; dichtbij kleine stappen, verder weg grotere
  const sx = Math.sin(az * RAD) / V.mpp, sy = -Math.cos(az * RAD) / V.mpp; let best = -90;
  for (let d = 45; d < ver; d += Math.max(16, d * .012)) { const q = hoogteOp(V, X + sx * d, Y + sy * d); if (Number.isNaN(q)) break; const t = (q - z) / d - d * KROM / 2; if (t > best) best = t; }
  return best <= -90 ? -90 : Math.atan(best) / RAD;
}
export function zonPlek(V, ll, dag, { stap = 4, boven = 1.7 } = {}) { // [[van, tot], ...] in minuten
  const [X, Y] = punt(V, ll), g = hoogteOp(V, X, Y); if (Number.isNaN(g)) return null; const { op, onder } = zonDag(dag, ll[1], ll[0]), n = Math.ceil((onder - op) / stap), dt = (onder - op) / n, l = []; let v = 0, q = null;
  for (let k = 0; k <= n; k++) { const t = op + k * dt, [az, h] = zonOm(dag, t, ll[1], ll[0]), c = h - horizon(V, X, Y, g + boven, az); if (c > 0 && !q) l.push(q = [k ? t - dt * c / (c - v) : t, onder]); else if (c <= 0 && q) { q[1] = t - dt * c / (c - v); q = null; } v = c; }
  return netjes(l);
}
export function netjes(l) { // korte gaten dicht, korte straaltjes weg
  const uit = []; for (const [a, b] of l) if (uit.length && a - uit.at(-1)[1] < WEINIG) uit.at(-1)[1] = b; else uit.push([a, b]); return uit.filter(([a, b]) => b - a >= WEINIG);
}

// ---------- in woorden. l = [[van, tot], ...] van zonPlek
export const tijd = m => { m = Math.round(m / 10) * 10; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }; // op tien minuten: preciezer is de schatting niet
export const inZon = (l, m) => l?.find(([a, b]) => m >= a && m < b) || null;
export function zonZin(l, nu = null) { // nu = null: over de hele dag, voor morgen
  if (!l?.length) return 'Geen zon door de berg'; const stuk = ([a, b]) => `van ${tijd(a)} tot ${tijd(b)}`, rest = q => q.slice(0, 2).map(stuk).join(' en '); if (nu == null) return 'Zon ' + rest(l);
  const i = l.indexOf(inZon(l, nu)); if (i >= 0) return `Zon tot ${tijd(l[i][1])}${l[i + 1] ? ' en ' + stuk(l[i + 1]) : ''}`; const straks = l.filter(q => q[0] > nu); return straks.length ? 'Zon ' + rest(straks) : `Zon was hier tot ${tijd(l.at(-1)[1])}`;
}
export const WOLK = 75, HALF = 40; // procent bewolking: vanaf hier noemen we het bewolkt, en half bewolkt
export const wolkSoort = w => w == null ? 'onbekend' : w >= WOLK ? 'dicht' : w >= HALF ? 'half' : 'helder';

// ---------- als Worker. Erin: { doe: 'veld' | 'plekken' | 'kaart' }, eruit: { n, ... } met hetzelfde nummer
export async function pixels(b) {
  const p = await createImageBitmap(new Blob([b], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: 256, height: 256 }) : new OffscreenCanvas(256, 256), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(p, 0, 0); p.close?.(); return g.getImageData(0, 0, 256, 256).data;
}
// het licht op de helling: twee bytes per beeldpunt, hoe scheef de grond naar het oosten en het zuiden afloopt
export function helling(V) {
  const { w, h, H, mpp } = V, n = new Uint8Array(w * h * 2), k = 1 / (2 * mpp), f = v => Math.max(0, Math.min(255, Math.round(127.5 + v * 85)));
  for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) { const l = x ? i - 1 : i, r = x < w - 1 ? i + 1 : i, b = y ? i - w : i, o = y < h - 1 ? i + w : i; n[i * 2] = f((H[r] - H[l]) * k); n[i * 2 + 1] = f((H[o] - H[b]) * k); }
  return n;
}
if (typeof DedicatedWorkerGlobalScope !== 'undefined' && globalThis instanceof DedicatedWorkerGlobalScope) {
  const velden = new Map(); let beurt = 0;
  globalThis.onmessage = async ({ data: m }) => {
    try {
      if (m.doe === 'veld') { const V = maakVeld(m.kader, m.zoom), t = await Promise.all(m.tegels.map(async ([k, b]) => [k, b.length === 262144 ? b : await pixels(b)])); for (const [k, d] of t) zetTegel(V, k, d); velden.set(m.zoom, V); return postMessage({ n: m.n }); }
      const V = velden.get(m.zoom);
      if (m.doe === 'plekken') return postMessage({ n: m.n, l: m.l.map(ll => zonPlek(V, ll, m.dag)) });
      if (m.doe === 'kaart') {
        const ik = ++beurt, g = lichtVeld(V, m.dag, m.stap); let r, t0 = performance.now(); while (!(r = g.next()).done) if (performance.now() - t0 > 120) { postMessage({ n: m.n, deel: r.value }); await new Promise(ok => setTimeout(ok)); if (ik !== beurt) return postMessage({ n: m.n, weg: true }); t0 = performance.now(); } // er is intussen een andere dag gevraagd
        const { U, op, onder } = r.value, L = helling(V), { zoom, N, x0, y0, w, h, lat, lon, mpp } = V; postMessage({ n: m.n, U, L, op, onder, V: { zoom, N, x0, y0, w, h, lat, lon, mpp } }, [U.buffer, L.buffer]);
      }
    } catch (e) { postMessage({ n: m.n, fout: String(e?.message || e) }); }
  };
}
