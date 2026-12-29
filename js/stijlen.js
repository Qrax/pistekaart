// Hoe de pistes op de kaart staan: een paar ontwerpen om uit te kiezen. Alles wordt op de telefoon zelf getekend; er zijn geen plaatjes om te laden.
// De gewone lagen in kaart.js blijven bestaan. Een ontwerp verbergt of verft ze en zet er eigen lagen (s-...) bij.
import { KLEUR, bewaar, haal } from './hulp.js';
import { GB, haalData } from './gebied.js';
import { kleed, NACHT, bleek, NIET, ZWAK } from './thema.js';

const Z = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s], ZL = (...s) => ['interpolate', ['linear'], ['zoom'], ...s];
const per = (o, geen = o.geen) => ['match', ['get', 'k'], ...Object.entries(o).filter(([k]) => k !== 'geen').flat(), geen];
const rond = { 'line-cap': 'round', 'line-join': 'round' }, volg = { 'line-sort-key': ['match', ['get', 'k'], 'zwart', 4, 'rood', 3, 'blauw', 2, 'groen', 1, 0] };
// s: 'd' dicht, 'n' het station meldt hem niet. Die laatste tekent de gewone kaart (piste-niet); een ontwerp geeft hem alleen eigen verf
const dicht = ['==', ['get', 's'], 'd'], niet = ['==', ['get', 's'], 'n'], open = ['match', ['get', 's'], ['d', 'n'], false, true], weg = { '@visibility': 'none' };
const KL = ['groen', 'blauw', 'rood', 'zwart', 'vrij', 'geen'];
// iets lichter groen en dieper rood dan de knoppen in de app: zo blijven ze ook uit elkaar als je rood en groen slecht ziet
const DAG = { ...KLEUR, groen: '#22ad57', rood: '#cc1029' }, MAAN = { ...NACHT, groen: '#5fe394', rood: '#ff4a4f', zwart: '#0a0d14' };

// ---------- breedte in meters naar pixels, op elke zoom even waar als het terrein; uitgezoomd nooit dunner dan `min`
const BREED = { groen: 26, blauw: 32, rood: 34, zwart: 30, vrij: 16, geen: 9 }; // waar de breedte niet bekend is
export const breedteVan = (b, k, soort) => Math.min(b, 62) || (soort === 'verbinding' ? 9 : BREED[k] || 9);
const ppm = z => 512 * 2 ** z / (40075016.7 * Math.cos(GB.midden[1] * Math.PI / 180));
const baan = (plus = 0, f = 1, min = [1.1, 1.7, 2.8, 4.4]) => ['interpolate', ['exponential', 2], ['zoom'], 9.5, min[0] + plus * .35, 11, min[1] + plus * .5, 12.5, ['+', ['max', min[2], ['*', ['get', 'b'], ppm(12.5) * f]], plus * .75], 14, ['+', ['max', min[3], ['*', ['get', 'b'], ppm(14) * f]], plus], 17.4, ['+', ['*', ['get', 'b'], ppm(17.4) * f], plus * 1.8]];

// ---------- de lijn zelf
// scherpe hoeken in de getekende lijn worden een bocht, hoogstens een paar meter naast de lijn zelf
const KX = 111320 * Math.cos(GB.midden[1] * Math.PI / 180), KY = 111180, lang = (a, b) => Math.hypot((b[0] - a[0]) * KX, (b[1] - a[1]) * KY), op = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export function vloeiend(c) {
  if (c.length < 3) return c; const uit = [c[0]];
  for (let i = 1; i < c.length - 1; i++) {
    const a = c[i - 1], b = c[i], d = c[i + 1], l = lang(a, b), m = lang(b, d); if (!l || !m) { uit.push(b); continue; }
    const cos = ((b[0] - a[0]) * (d[0] - b[0]) * KX * KX + (b[1] - a[1]) * (d[1] - b[1]) * KY * KY) / (l * m); if (cos > .985) { uit.push(b); continue; } // bijna rechtdoor
    const p = op(b, a, Math.min(.46, 20 / l)), q = op(b, d, Math.min(.46, 20 / m)); for (const t of cos > .85 ? [0, .5, 1] : [0, .25, .5, .75, 1]) uit.push(op(op(p, b, t), op(b, q, t), t));
  }
  uit.push(c.at(-1)); return uit;
}
// pijlen langs de lijn, hoe steiler hoe dichter op elkaar: h heeft een cijfer voor de helling per even lang stuk.
// Uit komt [plek, draaiing van het beeld, rang, helling]; per stap uitzoomen valt de helft weg en blijven de hoge rangen over
const METER = [220, 95, 52, 36, 23];
export function pijlen(c, h) {
  if (!h || c.length < 2) return []; const s = [0]; for (let i = 1; i < c.length; i++) s.push(s[i - 1] + lang(c[i - 1], c[i])); const L = s.at(-1), stuk = L / h.length, uit = []; let rest = .5, k = 1, n = 0; // rest: welk deel van de afstand tot de volgende pijl er nog over is
  for (let i = 0; i < h.length; i++) {
    const g = +h[i], m = METER[g], tot = (i + 1) * stuk; let x = i * stuk + rest * m;
    for (; x < tot; x += m) {
      if (x < 2 || x > L - 3) continue; n++; while (k < s.length - 1 && s[k] < x) k++; const a = c[k - 1], b = c[k];
      uit.push([op(a, b, s[k] > s[k - 1] ? (x - s[k - 1]) / (s[k] - s[k - 1]) : 0), Math.round(-Math.atan2((b[1] - a[1]) * KY, (b[0] - a[0]) * KX) * 57.3), n % 8 === 4 ? 3 : n % 4 === 2 ? 2 : n % 2 ? 0 : 1, g]);
    }
    rest = (x - tot) / m;
  }
  return uit;
}

// ---------- patronen, getekend op de telefoon zelf
let zaad = 7; const kans = () => (zaad = zaad * 16807 % 2147483647) / 2147483647;
const golf = (n, hoog) => { const g = Array.from({ length: n }, () => [1 + Math.floor(kans() * hoog), kans() * 6.283, kans()]), s = g.reduce((a, q) => a + q[2], 0); return t => g.reduce((a, [f, p, m]) => a + m * Math.sin(6.283 * f * t + p), 0) / s; }; // sluit aan op zichzelf
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), meng = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
function punten(w, h, f) { const d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b, a] = f(x, y); const i = (y * w + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a * 255; } return { width: w, height: h, data: d }; }
function doek(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g); return g.getImageData(0, 0, w, h); }

// vers gewalst: banen naast elkaar, elk met fijne ribbels in de rijrichting; doorzichtig, zodat de kleur van de piste erdoor komt
function gewalst(n, donker) {
  const b = 20, w = 64, h = n * b, sch = hex(donker ? '#6f8abb' : '#9db9e2'), toon = Array.from({ length: n }, () => kans() * .12), g = golf(4, 3), ruis = Array.from({ length: w }, (_, x) => g(x / w) * .05);
  const dwars = Array.from({ length: b }, (_, q) => [q < 2 ? .72 : q > b - 3 ? .2 : 0, Math.max(0, Math.sin(q / b * 6.283 * 5)) * .27]);
  const px = [...sch, 0]; return punten(w, h, (x, y) => { const d = dwars[y % b]; px[3] = Math.min(1, Math.max(d[0], d[1] + toon[y / b | 0] + ruis[x])); return px; });
}
// verfstreek met een rafelige rand en haren van de kwast. De streek zelf wordt een keer bedacht, elke kleur gebruikt hem
let kwastStreek = null;
function bedenk() {
  const w = 512, h = 40, rij = (f, n) => Array.from({ length: n }, (_, x) => f(x / n)), boven = rij(golf(9, 22), w), onder = rij(golf(9, 22), w), haren = Array.from({ length: h + 2 }, () => { const g = golf(4, 5), m = (kans() - .5) * .9; return rij(t => g(t) * .8 + m, w); });
  const v = new Float32Array(w * h), a = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = y / (h - 1), i = y * w + x; v[i] = (haren[y][x] + 2 * haren[y + 1][x] + haren[y + 2][x]) / 3; // buren lopen in elkaar over
    a[i] = Math.max(0, Math.min(1, (u - .09 - .08 * boven[x]) / .05, (.91 + .08 * onder[x] - u) / .05));
  }
  return { w, h, v, a };
}
function streek(k, sterk = 1) {
  const { w, h, v, a } = kwastStreek ||= bedenk(), basis = hex(k), licht = meng(basis, [255, 255, 255], .5), diep = meng(basis, [8, 10, 40], .42);
  const tint = Array.from({ length: 81 }, (_, i) => { const q = (i - 40) / 40; return [...(q > 0 ? meng(basis, licht, Math.min(.85, q * 1.05)) : meng(basis, diep, Math.min(.9, -q * 1.2))), 0]; });
  return punten(w, h, (x, y) => { const u = y / (h - 1), i = y * w + x, q = v[i] * sterk + (.5 - u) * .34, px = tint[Math.max(0, Math.min(80, Math.round(q * 40) + 40))]; px[3] = a[i] * (q > .5 && (u < .26 || u > .74) ? .25 : 1); return px; });
}
// korrel van aquarelpapier, heel licht over de kaart
const papier = d => { const n = 128, r = Array.from({ length: n * n }, kans), c = (x, y) => r[((y + n) % n) * n + (x + n) % n]; return punten(n, n, (x, y) => { const v = (c(x, y) + c(x + 1, y) + c(x, y + 1) + c(x + 1, y + 1)) / 4 - (c(x - 2, y - 2) + c(x - 1, y - 2) + c(x - 2, y - 1) + c(x - 1, y - 1)) / 4; return v > 0 ? [255, 246, 226, v * (d ? .1 : .5)] : [70, 60, 96, -v * (d ? .5 : .32)]; }); };
// stroomt naar beneden: hoe steiler, hoe dichter de pijlen op elkaar
const punt = (k, n = 1) => doek(16 + n * 18, 40, g => { g.lineWidth = 8; g.strokeStyle = k; g.lineCap = g.lineJoin = 'round'; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(10 + i * 18, 8); g.lineTo(22 + i * 18, 20); g.lineTo(10 + i * 18, 32); g.stroke(); } });
const pijl = k => doek(42, 42, g => { g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = k; g.beginPath(); g.moveTo(14, 8.5); g.lineTo(29, 21); g.lineTo(14, 33.5); g.stroke(); });
const lamp = () => doek(96, 96, g => { const v = g.createRadialGradient(48, 48, 0, 48, 48, 48); v.addColorStop(0, 'rgba(255,250,228,1)'); v.addColorStop(.1, 'rgba(255,238,190,.95)'); v.addColorStop(.17, 'rgba(255,222,150,.42)'); v.addColorStop(.5, 'rgba(255,205,120,.13)'); v.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = v; g.fillRect(0, 0, 96, 96); });

const pijlLaag = (beeld, o = {}) => ({ id: 's-pijl', type: 'symbol', source: 'pistes', minzoom: 13, filter: ['all', ['!=', ['get', 'k'], 'geen'], ...(o.filter || [])], layout: { 'symbol-placement': 'line', 'symbol-spacing': o.ruim || 96, 'icon-image': beeld, 'icon-size': Z(13, ['case', niet, .28, .42], 15, ['case', niet, .46, .72], 17, ['case', niet, .72, 1.15]), 'icon-rotation-alignment': 'map', 'icon-padding': 0 } }); // wijkt voor de namen
// de keuze als gouden lijn bovenop een brede baan; de band eronder zou onder de sneeuw verdwijnen. De route ligt altijd boven alles (kaart.js)
const goud = (vanaf, breed) => ['keuze'].flatMap(b => [{ id: `s-${b}-rand`, type: 'line', source: b, minzoom: vanaf, layout: rond, paint: { 'line-color': '#5c4a00', 'line-width': ['interpolate', ['linear'], ['zoom'], vanaf, breed * .5 + 1.6, 17, breed + 3], 'line-opacity': ZL(vanaf, 0, vanaf + .3, .9) } }, { id: `s-${b}`, type: 'line', source: b, minzoom: vanaf, layout: rond, paint: { 'line-color': '#ffcc00', 'line-width': ['interpolate', ['linear'], ['zoom'], vanaf, breed * .5, 17, breed], 'line-opacity': ZL(vanaf, 0, vanaf + .3, 1) } }]);
const SPOOR = d => d ? { ...MAAN, zwart: '#f3f6fb' } : DAG; // zwart is 's nachts een donkere baan met een lichte rand
const VERF = d => d ? { ...MAAN, zwart: '#0b0e15' } : { ...DAG, blauw: '#1467cf', zwart: '#24242c' }, css = c => `rgb(${c.map(Math.round)})`;
const kwast = (p, f = 1) => Z(9.5, 1.5 * f + p * .3, 11, 2.4 * f + p * .5, 12.5, 4.6 * f + p * .8, 14, 9.5 * f + p, 17, 27 * f + p * 2), strak = (p = 0) => Z(9.5, 1.2 + p * .3, 11, 2 + p * .4, 12.5, 3.8 + p * .8, 14, 8 + p, 17, 19 + p * 1.6);
// de gele band van de keuze, breder dan de piste zelf
const band = br => Object.fromEntries(['keuze'].flatMap(b => [[b, { 'line-width': br(9) }], [b + '-rand', { 'line-width': br(12), 'line-opacity': .8 }]]));
// niet gemeld, zo breed als bij het ontwerp past
const stil = (d, f, K = DAG) => ({ 'piste-niet-rand': { 'line-width': NIET(1.6, f) }, 'piste-niet': { 'line-color': d ? ZWAK : bleek(K), 'line-width': NIET(0, f) } });
const oud = { 'piste-rand': weg, piste: weg, 'piste-dicht-rand': weg, 'piste-dicht': weg, 'piste-pijl': weg };

export const STIJLEN = [
  { id: 'lijnen', naam: 'Lijnen', uitleg: 'Zoals je gewend bent.' },
  {
    id: 'sneeuwbaan', naam: 'Sneeuwbaan', uitleg: 'Vers gewalste banen op schaal. Onbekende breedtes zijn geschat.',
    beelden: d => [...[1, 2, 3, 4, 5, 6, 8].map(n => ['s-wals-' + n, () => gewalst(n, d)]), ...KL.map(k => ['s-pijl-' + k, () => pijl(SPOOR(d)[k])])],
    lagen: d => {
      const K = SPOOR(d), sn = d ? '#d3dff2' : '#ffffff', tint = Object.fromEntries(Object.entries(K).map(([k, c]) => [k, d && k === 'zwart' ? '#121826' : css(meng(hex(sn), hex(c), k === 'zwart' ? .11 : d ? .28 : .16))]));
      return [
        { id: 's-schaduw', type: 'line', source: 'zacht', filter: open, layout: rond, paint: { 'line-color': d ? '#050a16' : '#3f5f93', 'line-width': baan(9), 'line-blur': Z(10, 2, 14, 6, 17, 14), 'line-opacity': d ? .7 : .42, 'line-translate': [1, 2] } },
        { id: 's-wit', type: 'line', source: 'pistes', filter: open, maxzoom: 13.6, layout: rond, paint: { 'line-color': d ? ['match', ['get', 'k'], 'zwart', '#f3f6fb', '#0a0f19'] : '#fff', 'line-width': baan(5.4), 'line-opacity': ZL(13, 1, 13.6, 0) } },
        { id: 's-dicht', type: 'line', source: 'pistes', filter: dicht, layout: rond, paint: { 'line-color': d ? '#8292ad' : '#eef2f7', 'line-width': baan(1.6, .7), 'line-opacity': d ? .5 : .8 } },
        { id: 's-dicht-lijn', type: 'line', source: 'pistes', filter: dicht, paint: { 'line-color': per(K), 'line-width': Z(9.5, .8, 12.5, 1.9, 14, 2.6, 17, 5), 'line-dasharray': [1.4, 1.8], 'line-opacity': d ? .9 : .75 } },
        { id: 's-rand', type: 'line', source: 'pistes', filter: open, layout: { ...rond, ...volg }, paint: { 'line-color': d ? ['step', ['zoom'], per(MAAN), 13, per(K)] : per(K), 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 9.5, 1.3, 11, 2, 12.5, ['max', 3.2, ['*', ['get', 'b'], ppm(12.5)]], 13, ['+', ['max', 3.3, ['*', ['get', 'b'], ppm(13)]], 3.4], 14, ['+', ['max', 4.4, ['*', ['get', 'b'], ppm(14)]], 5.2], 17.4, ['+', ['*', ['get', 'b'], ppm(17.4)], 11]] } },
        { id: 's-sneeuw', type: 'line', source: 'pistes', filter: open, minzoom: 13, layout: rond, paint: { 'line-color': per(tint), 'line-width': baan(), 'line-opacity': d ? ZL(13, ['match', ['get', 'k'], 'zwart', 1, 0], 13.12, 1) : ZL(13, 0, 13.12, 1) } },
        { id: 's-hart', type: 'line', source: 'pistes', filter: open, minzoom: 13, layout: rond, paint: { 'line-color': d ? ['match', ['get', 'k'], 'zwart', '#1b2333', sn] : sn, 'line-width': baan(-1.6, .82), 'line-blur': ['interpolate', ['exponential', 2], ['zoom'], 13, 1.4, 14, 3, 17.4, 24], 'line-opacity': ZL(13, 0, 13.12, 1) } },
        { id: 's-wals', type: 'line', source: 'pistes', filter: open, minzoom: 14.2, layout: { 'line-cap': 'butt', 'line-join': 'round' }, paint: { 'line-pattern': ['concat', 's-wals-', ['step', ['get', 'b'], '1', 10, '2', 17, '3', 23, '4', 29, '5', 36, '6', 46, '8']], 'line-width': baan(), 'line-opacity': ZL(14.2, 0, 15, 1) } },
        ['lift-rand', pijlLaag(['concat', 's-pijl-', ['get', 'k']], { ruim: 110, filter: [['!', dicht]] })],
        ...goud(13, 9),
      ];
    },
    verf: d => ({ ...oud, ...stil(d, 1.15), 'piste-deels': { 'line-color': ['step', ['zoom'], d ? ['match', ['get', 'k'], 'zwart', '#07090d', '#fff'] : '#fff', 13.4, per(SPOOR(d))], 'line-width': Z(12, 1.1, 14, 3, 17, 6) }, vlakken: { 'fill-color': d ? '#cfdcf0' : '#ffffff', 'fill-opacity': d ? .5 : .72, 'fill-outline-color': per(SPOOR(d)) }, sneeuw: { 'line-width': baan(26), 'line-blur': Z(10, 1.2, 14, 4, 17, 9) }, 'n-piste': { '@text-offset': ['step', ['zoom'], ['literal', [0, 1.15]], 15, ['literal', [0, 0]]] } }),
  },
  {
    id: 'panorama', naam: 'Panorama', uitleg: 'Met de kwast geschilderd, zoals een kaart aan de muur.',
    beelden: d => [['s-papier', () => papier(d)], ...KL.map(k => ['s-verf-' + k, () => streek(VERF(d)[k], k === 'zwart' && !d ? .7 : 1)])],
    lagen: d => {
      const K = VERF(d), br = kwast;
      return [
        ['vlakken', { id: 's-papier', type: 'background', paint: { 'background-pattern': 's-papier', 'background-opacity': d ? .5 : .42 } }],
        ['onder', { id: 's-schaduw', type: 'line', source: 'zacht', layout: rond, paint: { 'line-color': d ? '#050a16' : '#4a4f96', 'line-width': br(8), 'line-blur': Z(10, 2, 14, 6, 17, 16), 'line-opacity': d ? .6 : ['case', dicht, .16, niet, .16, .5], 'line-translate': [1.6, 3] } }],
        ['onder', { id: 's-sneeuw', type: 'line', source: 'pistes', layout: rond, paint: { 'line-color': d ? ['match', ['get', 'k'], 'zwart', '#eef3fb', '#8ea6cc'] : '#fffdf6', 'line-width': br(6.5), 'line-blur': Z(10, .6, 14, 2.6, 17, 6), 'line-opacity': d ? ['match', ['get', 'k'], 'zwart', ['case', dicht, .3, niet, .3, .9], .32] : .97 } }],
        { id: 's-dicht-lijn', type: 'line', source: 'pistes', filter: dicht, layout: { 'line-cap': 'round' }, paint: { 'line-color': per(K), 'line-width': br(0, .46), 'line-dasharray': [.2, 1.9], 'line-opacity': .8 } },
        { id: 's-onder', type: 'line', source: 'pistes', filter: open, maxzoom: 12.2, layout: { ...rond, ...volg }, paint: { 'line-color': per(K), 'line-width': br(0) } },
        { id: 's-verf', type: 'line', source: 'pistes', filter: open, minzoom: 12.2, layout: { ...rond, ...volg }, paint: { 'line-pattern': ['concat', 's-verf-', ['get', 'k']], 'line-width': br(1.6) } },
      ];
    },
    verf: d => ({ ...oud, ...stil(d, 1.5, VERF(d)), ...band(kwast), 'piste-pijl': {}, 'piste-deels': { 'line-width': Z(12, 1.2, 14, 3, 17, 8) }, relief: d ? {} : { 'raster-saturation': .34, 'raster-contrast': .12, 'raster-hue-rotate': -9 }, 'lift-rand': { 'line-opacity': .55 } }),
  },
  {
    id: 'stroom', naam: 'Stroom', uitleg: 'Pijlen wijzen omlaag. Dicht op elkaar en dubbel is steil.', helling: true,
    beelden: d => ['licht', 'donker'].slice(0, d ? 2 : 1).flatMap((n, i) => [1, 2].map(q => [`s-punt-${n}-${q}`, () => punt(i ? '#07101f' : '#ffffff', q)])),
    lagen: d => {
      const K = d ? MAAN : DAG, br = strak;
      return [
        { id: 's-rand', type: 'line', source: 'pistes', filter: open, layout: rond, paint: { 'line-color': d ? ['match', ['get', 'k'], 'zwart', '#f3f6fb', '#0a0f19'] : '#fff', 'line-width': br(3) } },
        { id: 's-dicht', type: 'line', source: 'pistes', filter: dicht, layout: rond, paint: { 'line-color': d ? '#0a0f19' : '#fff', 'line-width': br(1), 'line-opacity': .8 } },
        { id: 's-dicht-lijn', type: 'line', source: 'pistes', filter: dicht, paint: { 'line-color': per(d ? { ...MAAN, zwart: '#dfe7f5' } : DAG), 'line-width': Z(9.5, .8, 12.5, 1.8, 14, 3, 17, 7), 'line-dasharray': [.8, 1.3], 'line-opacity': d ? .9 : .75 } },
        { id: 's-lijn', type: 'line', source: 'pistes', filter: open, layout: { ...rond, ...volg }, paint: { 'line-color': per(K), 'line-width': br() } },
{ id: 's-punt', type: 'symbol', source: 'baan', filter: ['>=', ['get', 'r'], ['step', ['zoom'], 3, 14, 2, 15, 1, 16, 0]], minzoom: 13, layout: { 'icon-image': ['concat', 's-punt-', d ? ['match', ['get', 'k'], 'zwart', 'licht', 'donker'] : 'licht', ['case', ['>=', ['get', 'g'], 3], '-2', '-1']], 'icon-size': Z(13, ['case', ['has', 'n'], .2, .3], 14, ['case', ['has', 'n'], .28, .45], 17, ['case', ['has', 'n'], .5, .92]), 'icon-rotate': ['get', 'a'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-padding': 0 } },
      ];
    },
    verf: d => ({ ...oud, ...stil(d, 1.45), ...band(strak), 'piste-deels': { 'line-color': d ? ['match', ['get', 'k'], 'zwart', '#fff', '#07101f'] : '#fff', 'line-width': Z(12, 1.2, 14, 2.6, 17, 6.5) } }),
  },
  {
    id: 'avond', naam: 'Avond', uitleg: 'Verlichte pistes in de nacht. De kaart wordt donker.', nacht: true,
    beelden: () => [['s-lamp', lamp]],
    lagen: () => {
      const br = (p = 0, f = 1) => Z(9.5, 1.3 * f + p * .3, 11, 2 * f + p * .4, 12.5, 3.4 * f + p * .8, 14, 5.6 * f + p, 17, 13 * f + p * 1.8), G = { groen: '#17e07a', blauw: '#2b8cff', rood: '#ff3b46', zwart: '#cfdcff', vrij: '#ff9420', geen: '#8ea0bd' };
      return [
        ['onder', { id: 's-gloed', type: 'line', source: 'zacht', filter: open, layout: rond, paint: { 'line-color': per(G), 'line-width': br(20), 'line-blur': Z(9.5, 5, 12.5, 12, 14, 17, 17, 34), 'line-opacity': ['match', ['get', 'k'], 'zwart', .34, 'geen', .2, .62] } }],
        { id: 's-dicht-lijn', type: 'line', source: 'pistes', filter: dicht, paint: { 'line-color': per({ ...MAAN, zwart: '#dfe7f5' }), 'line-width': Z(9.5, .7, 12.5, 1.5, 14, 2.3, 17, 5), 'line-dasharray': [1.2, 2], 'line-opacity': .62 } },
        { id: 's-rand', type: 'line', source: 'pistes', filter: open, layout: rond, paint: { 'line-color': ['match', ['get', 'k'], 'zwart', '#ffffff', 'groen', '#0c9c53', 'blauw', '#1768e0', 'rood', '#e0212e', 'vrij', '#d97400', '#5d6d88'], 'line-width': br(1.4) } },
        { id: 's-lijn', type: 'line', source: 'pistes', filter: open, layout: { ...rond, ...volg }, paint: { 'line-color': ['match', ['get', 'k'], 'zwart', '#05070c', 'groen', '#7dffb5', 'blauw', '#8fc6ff', 'rood', '#ff8f93', 'vrij', '#ffc27a', '#b8c5da'], 'line-width': br(0, .62) } },
        { id: 's-lamp', type: 'symbol', source: 'pistes', filter: ['all', open, ['!=', ['get', 'k'], 'geen']], minzoom: 13.2, layout: { 'symbol-placement': 'line', 'symbol-spacing': 64, 'icon-image': 's-lamp', 'icon-size': Z(13.2, .34, 15, .8, 17, 1.5), 'icon-offset': [0, -10], 'icon-allow-overlap': true, 'icon-ignore-placement': true }, paint: { 'icon-opacity': ZL(13.2, 0, 13.8, 1) } },
      ];
    },
    verf: () => ({ ...oud, 'piste-niet-rand': { 'line-color': '#0e1a3c', 'line-width': NIET(1.4, 1.05) }, 'piste-niet': { 'line-color': bleek({ groen: '#17e07a', blauw: '#2b8cff', rood: '#ff3b46', zwart: '#cfdcff', vrij: '#ff9420', geen: '#8ea0bd' }, '#14224a', .34), 'line-width': NIET(0, 1.05) }, 'piste-deels': { 'line-color': ['match', ['get', 'k'], 'zwart', '#fff', '#050a18'], 'line-width': Z(12, 1.6, 14, 3, 17, 7) }, grond: { 'background-color': '#0e1a3c' }, rand: { 'line-color': '#0e1a3c' }, buiten: { 'fill-color': '#0e1a3c' }, relief: { 'raster-brightness-max': .34, 'raster-opacity': .42, 'raster-saturation': .1, 'raster-contrast': .2 } }),
  },
];

export const stijlKeuze = () => { const k = haal('stijl', null); return STIJLEN.some(s => s.id === k) ? k : 'lijnen'; };
const vind = id => STIJLEN.find(s => s.id === id) || STIJLEN[0];
export const stijlBeelden = (m, map = m) => { const s = map.stijl_; for (const [id, f] of s?.beelden?.(map.nacht_) || []) if (!m.hasImage(id)) { const b = f(); m.addImage(id, b, { pixelRatio: 2 }); } };

// zet het ontwerp op de kaart; ook aangeroepen als licht en donker wisselen
function teken(map) {
  const s = map.stijl_, d = map.nacht_; for (const l of map.lagen_ || []) if (map.getLayer(l)) map.removeLayer(l); map.lagen_ = [];
  for (const b of map.beelden_ || []) if (map.hasImage(b)) map.removeImage(b); map.beelden_ = (s.beelden?.(d) || []).map(x => x[0]); stijlBeelden(map);
  for (const x of s.lagen?.(d) || []) { const [voor, l] = Array.isArray(x) ? x : ['piste-deels', x]; map.addLayer(l, /^s-keuze/.test(l.id) ? 'piste-pijl' : voor === 'onder' ? (map.getLayer('sneeuw') ? 'sneeuw' : 'keuze-rand') : voor); map.lagen_.push(l.id); }
}
export async function kiesStijl(map, D, id, onthoud = true) {
  const s = vind(id); if (onthoud) bewaar('stijl', s.id);
  if (s.id !== 'lijnen' && !D.baan) { const b = await haalData('baan').catch(() => null); D.baan = b?.b?.length === D.pd.wegen.length ? b : {}; } // hoort niet bij deze pistes: dan gewone breedtes
  map.stijl_ = s; kleed(map, { nacht: !!s.nacht, verf: s.verf, na: teken });
}

// ---------- het rijtje met kleine voorbeelden in Kaartlagen: een getekend hellinkje, met dezelfde lijnen in elk ontwerp
const W = 112, H = 86, bez = p => Array.from({ length: 13 }, (_, i) => { const t = i / 12, u = 1 - t; return [0, 1].map(k => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]); });
const LIJN = [['groen', [[-6, 24], [18, 34], [22, 8], [50, -6]]], ['blauw', [[-6, 74], [30, 74], [26, 42], [118, 50]]], ['zwart', [[118, 6], [84, 10], [86, 34], [58, 92]]], ['rood', [[60, -6], [40, 26], [74, 44], [26, 92]]]].map(([k, p]) => [k, bez(p)]);
const pad = p => 'M' + p.map(q => q.map(x => x.toFixed(1)).join(' ')).join('L'), BOOM = [[8, 50], [15, 46], [21, 52], [12, 57], [84, 66], [91, 71], [98, 65], [90, 61], [105, 72], [72, 14], [79, 20], [30, 60], [36, 66]];
const lijn = (d, k, w, extra = '') => `<path d="${d}" stroke="${k}" stroke-width="${w}" ${extra}/>`;
function voorbeeld(id) {
  const n = id === 'avond', K = { lijnen: KLEUR, avond: { groen: '#7dffb5', blauw: '#8fc6ff', rood: '#ff8f93', zwart: '#05070c' } }[id] || (id === 'panorama' ? VERF(false) : DAG), G = { groen: '#17e07a', blauw: '#2b8cff', rood: '#ff3b46', zwart: '#cfdcff' };
  const boom = BOOM.map(([x, y]) => `M${x} ${y}l4 8h-8z`).join(''), l = LIJN.map(([k, p]) => {
    const d = pad(p), c = K[k];
    if (id === 'sneeuwbaan') return lijn(d, '#7f97bd', 16, 'opacity=".35"') + lijn(d, c, 14) + lijn(d, css(meng([255, 255, 255], hex(c), k === 'zwart' ? .1 : .15)), 10.6) + lijn(d, '#fff', 6.4, 'opacity=".9"') + lijn(d, '#b6cbea', 5) + lijn(d, '#fff', 4) + lijn(d, '#c9d9f0', .8);
    if (id === 'panorama') return lijn(d, '#4a4f96', 12.5, 'opacity=".22" transform="translate(1 2)"') + lijn(d, '#fffdf6', 11.5) + lijn(d, c, 7.6) + lijn(d, css(meng(hex(c), [255, 255, 255], .42)), 1.3, 'stroke-dasharray="17 9 26 6" transform="translate(-1 -1.5)"') + lijn(d, css(meng(hex(c), [8, 10, 40], .45)), 1.1, 'stroke-dasharray="22 12 9 7" transform="translate(1 1.8)"');
    if (id === 'stroom') return lijn(d, '#fff', 11.4) + lijn(d, c, 8.4) + (k === 'groen' ? [6] : k === 'blauw' ? [2, 6, 10] : [2, 3.6, 5.2, 6.8, 8.4, 10]).map(i => { const a = p[Math.floor(i)], b = p[Math.floor(i) + 1], f = i % 1, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; return `<path d="M-1.6 -2.5L1.4 0L-1.6 2.5" stroke="#fff" stroke-width="1.7" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.3).toFixed(0)})"/>`; }).join('');
    if (n) return lijn(d, G[k], 17, 'opacity=".12"') + lijn(d, G[k], 11.5, 'opacity=".2"') + lijn(d, k === 'zwart' ? '#fff' : G[k], 5.4) + lijn(d, c, 2.8);
    return lijn(d, '#fff', 7) + lijn(d, c, 4.2);
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="${W}" height="${H}" fill="${n ? '#17233f' : '#f1f5fb'}"/><path d="M0 40L30 22 52 34 80 8 112 30V86H0z" fill="${n ? '#1c2b4d' : id === 'panorama' ? '#dbe6fa' : '#e3ebf6'}"/><path d="${boom}" fill="${n ? '#0f1a30' : id === 'panorama' ? '#3f8f68' : '#6d9385'}"/>${l}</svg>`;
}
// wat een lijn over open en dicht zegt, met dezelfde vier lijnen als op de kaart
export const lijnUitleg = d => { const k = d ? NACHT.blauw : KLEUR.blauw, r = d ? '#0a0f19' : '#fff', L = (w, c, x = '') => `<path d="M4 7h30" stroke="${c}" stroke-width="${w}" ${x}/>`, s = [
  ['Open', L(8, r) + L(5, k)], ['Deels open', L(8, r) + L(5, k) + L(1.5, '#fff', 'stroke-dasharray="4.5 4.5" stroke-linecap="butt"')], ['Dicht', L(6, r, 'stroke-linecap="butt"') + L(3.4, k, 'stroke-dasharray="3 4" stroke-linecap="butt"')], ['Niet gemeld', L(5, r) + L(3, bleek({ blauw: k, geen: k }, d ? '#1d2a48' : '#ffffff', d ? .34 : .38)[3])]];
  return `<div class="lijnen" role="group" aria-label="Wat de lijnen betekenen">${s.map(([n, p]) => `<span><svg viewBox="0 0 38 14" fill="none" stroke-linecap="round" aria-hidden="true">${p}</svg>${n}</span>`).join('')}</div><p class="bij na">Niet gemeld: het station zegt niet of die piste open is. Kijk dan op het bord.</p>`; };
export const stijlRij = () => { const k = stijlKeuze(); return `<div class="stijlen">${STIJLEN.map(s => `<button data-do="stijl:${s.id}" aria-pressed="${s.id === k}">${voorbeeld(s.id)}<b>${s.naam}</b></button>`).join('')}</div><p class="bij na">${vind(k).uitleg}</p>`; };
