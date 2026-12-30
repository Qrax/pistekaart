import * as ml from '../lib/maplibre-gl.mjs';
import { KLEUR, BUSKLEUR } from './hulp.js';
import { GB } from './gebied.js';
import { kaartBeelden } from './iconen.js';
import { volgThema, kleed, bleek, NIET } from './thema.js';
import { breedteVan, pijlen, vloeiend } from './stijlen.js';

const { PMTiles, FetchSource, EtagMismatch } = window.pmtiles;

// Een pmtiles-bestand: uit de opslag als het er helemaal staat, anders stukje voor stukje van het net.
class Bron {
  constructor(url, blob) { this.url = url; this.blob = blob; this.net = blob ? null : new FetchSource(url); }
  getKey() { return this.url; }
  // GitHub Pages geeft hetzelfde bestand vanaf twee servers, met elk een eigen etag (tijd-grootte), soms om en om. Alleen de grootte telt dus, anders vallen er tegels weg
  async getBytes(o, l, sig, etag) {
    if (this.blob) return { data: await this.blob.slice(o, o + l).arrayBuffer() };
    const r = await this.net.getBytes(o, l, sig), e = r.etag?.replace(/"/g, '').split('-').at(-1); if (etag && e && e !== etag) { this.net.mustReload = true; throw new EtagMismatch('ander bestand'); }
    return { ...r, etag: e };
  }
}
const pakken = {};
export function zetPak(naam, url, blob) { pakken[naam] = new PMTiles(new Bron(new URL(url, location.href).href, blob)); }
// pmtiles onthoudt ook een mislukte kop van het bestand. Na een fout dus een schone lezer, anders blijven kaart en hoogtes weg tot je de app herlaadt
const stuk = new Set(); async function tegelUit(n, z, x, y, sein) {
  const p = pakken[n]; try { return await p.getZxy(z, x, y, sein); } catch (e) { if (!sein?.aborted) { if (pakken[n] === p) pakken[n] = new PMTiles(p.source); stuk.add(n); } throw e; }
}
// is dit pak nu te lezen? navigator.onLine zegt ook ja bij bereik zonder echt internet
export const leesbaar = n => pakken[n].getHeader().then(() => true, () => { pakken[n] = new PMTiles(pakken[n].source); stuk.add(n); return false; });
// er is weer internet: haal op wat mislukte
export function herstel(map) {
  if (!stuk.size) return; const l = [...stuk]; stuk.clear(); for (const [id, s] of Object.entries(map.getStyle().sources)) if (l.some(n => s.tiles?.[0]?.startsWith(`pak://${n}/`))) map.refreshTiles(id);
}
const LEEG = {};
export const terreinTegel = (z, x, y) => tegelUit('terrein', z, x, y); // voor js/zonscherm.js
ml.addProtocol('pak', async (p, ac) => {
  const m = p.url.match(/^pak:\/\/(\w+)\/(\d+)\/(\d+)\/(\d+)/), t = await tegelUit(m[1], +m[2], +m[3], +m[4], ac.signal);
  if (t) return { data: new Uint8Array(t.data) };
  if (m[1] === 'basis') return { data: new Uint8Array() };
  const e = new Error('geen tegel'); e.status = 404; throw e;
});

// hoogte op een plek, uit de terreintegels
const hc = new Map();
export async function hoogte([lon, lat]) {
  const n = 2 ** 13, fx = (lon + 180) / 360 * n, r = lat * Math.PI / 180, fy = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n;
  const x = Math.floor(fx), y = Math.floor(fy), k = x + '/' + y;
  if (!hc.has(k)) hc.set(k, (async () => {
    const t = await tegelUit('terrein', 13, x, y); if (!t) return null;
    const b = await createImageBitmap(new Blob([t.data], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0);
    return g.getImageData(0, 0, 256, 256).data;
  })().catch(() => { hc.delete(k); return null; }));
  const d = await hc.get(k); if (!d) return null;
  const px = Math.min(255, Math.floor((fx - x) * 256)), py = Math.min(255, Math.floor((fy - y) * 256)), i = (py * 256 + px) * 4;
  return d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768;
}

// de hoogtes rond een lijn in een keer: geeft een functie die niet hoeft te wachten en vloeiend tussen de metingen door gaat (voor vlieg.js)
export async function hoogteVeld(ps, rand = .02) {
  const n = 2 ** 13, vx = lon => (lon + 180) / 360 * n, vy = lat => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n; }, nodig = new Map(), t = new Map();
  for (const [lon, lat] of ps) for (const a of [-rand, 0, rand]) for (const b of [-rand, 0, rand]) nodig.set(Math.floor(vx(lon + a)) + '/' + Math.floor(vy(lat + b)), [lon + a, lat + b]);
  await Promise.all([...nodig.values()].map(hoogte)); for (const k of nodig.keys()) { const [x, y] = k.split('/'); t.set(x * 1e5 + +y, await hc.get(k) || null); }
  const px = (x, y) => { const d = t.get((x >> 8) * 1e5 + (y >> 8)), i = ((y & 255) * 256 + (x & 255)) * 4; return d ? d[i] * 256 + d[i + 1] + d[i + 2] / 256 - 32768 : NaN; };
  return ([lon, lat]) => { const fx = vx(lon) * 256, fy = vy(lat) * 256, x = Math.floor(fx), y = Math.floor(fy), a = fx - x, b = fy - y, h = (px(x, y) * (1 - a) + px(x + 1, y) * a) * (1 - b) + (px(x, y + 1) * (1 - a) + px(x + 1, y + 1) * a) * b; return Number.isNaN(h) ? null : h; };
}

const fc = f => ({ type: 'FeatureCollection', features: f });
const lijn = (c, p, id) => ({ type: 'Feature', id, properties: p, geometry: { type: 'LineString', coordinates: c } });
const punt = (c, p, id) => ({ type: 'Feature', id, properties: p, geometry: { type: 'Point', coordinates: c } });
const Z = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s];
const kleurExpr = ['match', ['get', 'k'], ...Object.entries(KLEUR).filter(([k]) => k !== 'geen').flat(), KLEUR.geen];

export async function maakKaart(el, start) {
  const f = u => new URL(u, location.href).href;
  const map = new ml.Map({
    container: el, center: start.c, zoom: start.z, bearing: start.b || 0, pitch: start.p || 0, minZoom: 9.4, maxZoom: 17.4, maxPitch: 74,
    maxBounds: [GB.schuif.slice(0, 2), GB.schuif.slice(2)], attributionControl: false, dragRotate: true, fadeDuration: 120, refreshExpiredTiles: false,
    style: {
      version: 8,
      'font-faces': { 'Kaart 500': [{ url: f('fonts/kaart-500.woff2'), 'unicode-range': ['U+0000-024F', 'U+2000-206F'] }], 'Kaart 750': [{ url: f('fonts/kaart-750.woff2'), 'unicode-range': ['U+0000-024F', 'U+2000-206F'] }] },
      sources: {
        relief: { type: 'raster', tiles: ['pak://relief/{z}/{x}/{y}'], tileSize: 512, minzoom: 9, maxzoom: 14, bounds: GB.kader },
        // luchtfoto's: z15 overal, z16 alleen rond pistes; halve tegels zijn scherp op een telefoon
        sat15: { type: 'raster', tiles: ['pak://satelliet/{z}/{x}/{y}'], tileSize: 128, minzoom: 10, maxzoom: 15, bounds: GB.satelliet?.kader || GB.kader },
        sat16: { type: 'raster', tiles: ['pak://satelliet/{z}/{x}/{y}'], tileSize: 128, minzoom: 16, maxzoom: 16, bounds: GB.satelliet?.kader || GB.kader },
        rand: { type: 'geojson', data: { type: 'Polygon', coordinates: (([w, z, o, n]) => [[[w - 4, z - 3], [o + 4, z - 3], [o + 4, n + 3], [w - 4, n + 3], [w - 4, z - 3]], [[w, z], [w, n], [o, n], [o, z], [w, z]]])(GB.kader) } },
        basis: { type: 'vector', tiles: ['pak://basis/{z}/{x}/{y}'], minzoom: 9, maxzoom: 14, bounds: GB.kader },
        terrein: { type: 'raster-dem', tiles: ['pak://terrein/{z}/{x}/{y}'], tileSize: 256, minzoom: 8, maxzoom: 13, encoding: 'terrarium', bounds: GB.kader },
      },
      layers: [
        { id: 'grond', type: 'background', paint: { 'background-color': '#e9eff6' } },
        { id: 'relief', type: 'raster', source: 'relief', paint: { 'raster-fade-duration': 120, 'raster-resampling': 'linear' } },
        { id: 'sat15', type: 'raster', source: 'sat15', layout: { visibility: 'none' }, paint: { 'raster-fade-duration': 120 } },
        { id: 'sat16', type: 'raster', source: 'sat16', minzoom: 14.6, layout: { visibility: 'none' }, paint: { 'raster-fade-duration': 120 } },
        { id: 'water', type: 'fill', source: 'basis', 'source-layer': 'water', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#b9d6ea' } },
        { id: 'beek', type: 'line', source: 'basis', 'source-layer': 'water', minzoom: 12.5, filter: ['==', ['get', 'k'], 'r'], paint: { 'line-color': '#9cc3de', 'line-width': Z(12, .6, 16, 2.4), 'line-opacity': .8 } },
        { id: 'pad', type: 'line', source: 'basis', 'source-layer': 'wegen', minzoom: 14, filter: ['==', ['get', 'k'], 0], paint: { 'line-color': '#93a1b4', 'line-width': Z(14, .7, 17, 1.8), 'line-dasharray': [3, 2], 'line-opacity': .75 } },
        { id: 'weg-rand', type: 'line', source: 'basis', 'source-layer': 'wegen', minzoom: 11, filter: ['all', ['in', ['get', 'k'], ['literal', [1, 2, 3]]], ['!', ['has', 't']]], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#8794a7', 'line-width': Z(11, ['case', ['>', ['get', 'k'], 1], 1.6, .4], 14, ['case', ['>', ['get', 'k'], 1], 4.6, 2.6], 17, ['case', ['>', ['get', 'k'], 1], 15, 10]) } },
        { id: 'weg', type: 'line', source: 'basis', 'source-layer': 'wegen', minzoom: 11, filter: ['all', ['in', ['get', 'k'], ['literal', [1, 2, 3]]], ['!', ['has', 't']]], layout: { 'line-cap': 'round' }, paint: { 'line-color': ['case', ['>', ['get', 'k'], 1], '#fdf6de', '#ffffff'], 'line-width': Z(11, ['case', ['>', ['get', 'k'], 1], .8, .1], 14, ['case', ['>', ['get', 'k'], 1], 3.2, 1.5], 17, ['case', ['>', ['get', 'k'], 1], 12.5, 8]) } },
        { id: 'spoor', type: 'line', source: 'basis', 'source-layer': 'wegen', minzoom: 12, filter: ['==', ['get', 'k'], 5], paint: { 'line-color': '#6b7688', 'line-width': 1.4 } },
        { id: 'huis', type: 'fill', source: 'basis', 'source-layer': 'huis', minzoom: 13, paint: { 'fill-color': '#a98f7c', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, .55, 15, .9], 'fill-outline-color': '#836c5b' } },
        { id: 'grens', type: 'line', source: 'basis', 'source-layer': 'grens', paint: { 'line-color': '#5d6878', 'line-width': Z(9, 1.4, 15, 3.4), 'line-dasharray': [4, 2, 1, 2], 'line-opacity': .6 } },
        // de kaart loopt aan de rand zacht over in de achtergrond; de tegels zelf lopen verder door dan het gebied, ook de wegen en de luchtfoto. Daarom ligt dit eroverheen: buiten het gebied is er geen hoogte, dus in 3D hingen de wegen daar in de lucht
        { id: 'buiten', type: 'fill', source: 'rand', paint: { 'fill-color': '#e9eff6', 'fill-antialias': false } },
        { id: 'rand', type: 'line', source: 'rand', layout: { 'line-join': 'round' }, paint: { 'line-color': '#e9eff6', 'line-width': 150, 'line-blur': 75 } },
      ],
    },
  });
  map.touchZoomRotate.enableRotation(); map.touchPitch.enable();
  map.once('error', e => console.warn('kaart', e.error?.message)); map.sinds_ = performance.now(); map.begin_ = [];
  // niet op de tegels wachten: de pistes gaan er meteen bij, dan tekent de kaart alles in een keer. Wanneer het te zien is zegt eersteBeeld
  await new Promise(ok => { if (map.isStyleLoaded()) return ok(); map.once('style.load', ok); setTimeout(ok, 9000); });
  await kaartBeelden(map);

  const src = (id, d, o = {}) => map.addSource(id, { type: 'geojson', data: d, ...o });
  // zacht: grof getekend, voor gloed en schaduw; anders prikt een brede wazige lijn in scherpe bochten naar buiten
  src('vlakken', fc([])); src('pistes', fc([]), { tolerance: .2 }); src('baan', fc([]), { tolerance: .2 }); src('zacht', fc([]), { tolerance: 3.5 }); src('vlak', fc([])); src('liften', fc([]), { tolerance: .1 }); src('liftpunt', fc([]));
  src('plekken', fc([])); src('spoor', fc([])); src('nauw', fc([])); src('route', fc([])); src('keuze', fc([])); src('punten', fc([])); src('namen', fc([]));

  const L = (l, voor) => map.addLayer(l, voor), rond = { 'line-cap': 'round', 'line-join': 'round' };
  // s: 'd' dicht, 'm' deels open, 'n' het station meldt hem niet, en leeg is open of er is geen stand
  const dicht = ['==', ['get', 's'], 'd'], niet = ['==', ['get', 's'], 'n'], open = ['match', ['get', 's'], ['d', 'n'], false, true];
  L({ id: 'vlakken', type: 'fill', source: 'vlakken', paint: { 'fill-color': kleurExpr, 'fill-opacity': ['case', dicht, .06, niet, .1, .17] } });
  // de keuze ligt als brede gele band onder de piste, zodat de pistekleur zichtbaar blijft. s is SOORT uit route.js: 0 piste, 1 lift, 2 lopen, 4 bus
  const bij = s => ['==', ['get', 's'], s];
  L({ id: 'keuze-rand', type: 'line', source: 'keuze', layout: rond, paint: { 'line-color': '#5c4a00', 'line-width': Z(10, 7.4, 13, 13, 17, 29), 'line-opacity': .55 } });
  L({ id: 'keuze', type: 'line', source: 'keuze', layout: rond, paint: { 'line-color': '#ffcc00', 'line-width': Z(10, 6, 13, 11, 17, 25) } });
  L({ id: 'nauw', type: 'fill', source: 'nauw', paint: { 'fill-color': '#007aff', 'fill-opacity': .13 } });
  const breed = Z(9.5, .9, 11, 1.5, 12.5, 2.8, 14, 5, 17, 13);
  // niet gemeld: doorgetrokken, want dicht zegt niemand, maar bleker en dunner dan wat open is. Elk ontwerp gebruikt deze twee lagen, met zijn eigen verf
  L({ id: 'piste-niet-rand', type: 'line', source: 'pistes', filter: niet, layout: rond, paint: { 'line-color': '#fff', 'line-width': NIET(1.6), 'line-opacity': .85 } });
  L({ id: 'piste-niet', type: 'line', source: 'pistes', filter: niet, layout: rond, paint: { 'line-color': bleek(KLEUR), 'line-width': NIET() } });
  L({ id: 'piste-rand', type: 'line', source: 'pistes', filter: open, layout: rond, paint: { 'line-color': '#fff', 'line-width': Z(9.5, 1.8, 11, 2.8, 12.5, 4.8, 14, 8, 17, 18), 'line-opacity': .92 } });
  L({ id: 'piste', type: 'line', source: 'pistes', filter: open, layout: { ...rond, 'line-sort-key': ['match', ['get', 'k'], 'zwart', 4, 'rood', 3, 'blauw', 2, 'groen', 1, 0] }, paint: { 'line-color': kleurExpr, 'line-width': breed, 'line-opacity': ['case', ['==', ['get', 'k'], 'geen'], .75, 1] } });
  L({ id: 'piste-dicht-rand', type: 'line', source: 'pistes', filter: dicht, paint: { 'line-color': '#fff', 'line-width': Z(9.5, 1.4, 12.5, 4, 14, 7, 17, 16), 'line-opacity': .8 } });
  L({ id: 'piste-dicht', type: 'line', source: 'pistes', filter: dicht, paint: { 'line-color': kleurExpr, 'line-width': Z(9.5, .7, 12.5, 2, 14, 3.6, 17, 9), 'line-dasharray': [.9, 1.5], 'line-opacity': .62 } });
  L({ id: 'piste-deels', type: 'line', source: 'pistes', filter: ['==', ['get', 's'], 'm'], minzoom: 12, paint: { 'line-color': '#fff', 'line-width': Z(12, .8, 14, 1.5, 17, 3), 'line-dasharray': [3, 3] } });
  L({ id: 'vlak', type: 'line', source: 'vlak', minzoom: 11.5, layout: { 'line-cap': 'butt' }, paint: { 'line-color': '#ff9d00', 'line-width': Z(11.5, 3, 14, 6, 17, 14), 'line-dasharray': [.35, .35] } });
  L({ id: 'piste-pijl', type: 'symbol', source: 'pistes', minzoom: 13, filter: ['!=', ['get', 'k'], 'geen'], layout: { 'symbol-placement': 'line', 'symbol-spacing': 74, 'icon-image': 'pijl', 'icon-size': Z(13, ['case', niet, .28, .42], 15, ['case', niet, .46, .7], 17, ['case', niet, .72, 1.1]), 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true } });
  L({ id: 'lift-rand', type: 'line', source: 'liften', paint: { 'line-color': '#fff', 'line-width': Z(10, 2, 13, 4.4, 17, 8), 'line-opacity': .85 } });
  L({ id: 'lift', type: 'line', source: 'liften', filter: ['!', dicht], paint: { 'line-color': '#33425c', 'line-width': Z(10, .9, 13, 2, 17, 3.6) } });
  L({ id: 'lift-dicht', type: 'line', source: 'liften', filter: dicht, paint: { 'line-color': '#8b97a8', 'line-width': Z(10, .8, 13, 1.8, 17, 3.2), 'line-dasharray': [2.4, 1.8] } });
  L({ id: 'n-teken', type: 'symbol', source: 'pistes', minzoom: 11.6, filter: ['in', ['get', 'k'], ['literal', ['groen', 'blauw', 'rood', 'zwart']]], layout: { visibility: 'none', 'symbol-placement': 'line', 'symbol-spacing': 170, 'icon-image': ['concat', 't-', ['get', 'k']], 'icon-size': Z(11.6, .72, 14, .95, 17, 1.3), 'icon-rotation-alignment': 'viewport', 'icon-padding': 10 } });
  L({ id: 'raak', type: 'line', source: 'pistes', paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 26 } });
  L({ id: 'raak-lift', type: 'line', source: 'liften', paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 22 } });

  // Mijn dag: een waas over pistes en liften, met de lijn van de dag erbovenop
  // b en naast: smaller en opzij, als er meer mensen over dezelfde piste gingen (groepsdag.js)
  const uit = { visibility: 'none' }, eig = (k, z) => ['coalesce', ['get', k], z], lijnB = (a, b, c) => Z(10, ['+', ['*', eig('b', 1), 2.4], a], 14, ['+', ['*', eig('b', 1), 5], b], 17, ['+', ['*', eig('b', 1), 8], c]), lijnN = Z(10, ['*', eig('naast', 0), .48], 14, eig('naast', 0), 17, ['*', eig('naast', 0), 1.6]);
  L({ id: 'dag-waas', type: 'background', layout: uit, paint: { 'background-color': '#eef3f9', 'background-opacity': .62 } });
  L({ id: 'dagspoor-rand', type: 'line', source: 'spoor', layout: { ...rond, ...uit }, paint: { 'line-color': '#ffffff', 'line-width': lijnB(1.6, 3, 4), 'line-offset': lijnN } });
  L({ id: 'dagspoor', type: 'line', source: 'spoor', layout: { ...rond, ...uit }, paint: { 'line-color': ['get', 'k'], 'line-width': lijnB(0, 0, 0), 'line-offset': lijnN } });

  const tekst = (veld, maat, k, o = {}) => ({ 'text-field': veld, 'text-font': [k], 'text-size': maat, 'text-letter-spacing': .01, ...o });
  // de letter van wie daar reed, op een stuk dat je goed ziet: dan hangt het niet alleen aan de kleur
  L({ id: 'dagspoor-wie', type: 'circle', source: 'spoor', filter: ['has', 'wie'], layout: { ...uit }, paint: { 'circle-radius': 11, 'circle-color': ['get', 'k'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
  L({ id: 'dagspoor-letter', type: 'symbol', source: 'spoor', filter: ['has', 'wie'], layout: { ...tekst(['get', 'wie'], 13, 'Kaart 750'), 'text-allow-overlap': true, 'text-ignore-placement': true, ...uit }, paint: { 'text-color': '#fff' } });
  const naast = x => ['literal', ['top', [0, 1.1], 'bottom', [0, -1.1], 'left', [x, 0], 'right', [-x, 0]]];
  const halo = (k, b = 1.7) => ({ 'text-color': k, 'text-halo-color': 'rgba(255,255,255,.94)', 'text-halo-width': b, 'text-halo-blur': .2 });
  L({ id: 'n-top', type: 'symbol', source: 'plekken', minzoom: 11, filter: ['all', ['==', ['get', 'c'], 'top'], ['>=', ['get', 'h'], ['step', ['zoom'], 2200, 11.8, 1900, 13, 0]]], layout: { ...tekst(['format', ['get', 'n'], {}, '\n', {}, ['concat', ['to-string', ['get', 'h']], ' m'], { 'font-scale': .88 }], Z(11, 10.5, 15, 13), 'Kaart 500', { 'text-anchor': 'top', 'text-offset': [0, .45], 'text-max-width': 8, 'text-optional': true }), 'icon-image': 'p-top', 'icon-size': .9 }, paint: halo('#33415a') });
  L({ id: 'n-plaats2', type: 'symbol', source: 'plekken', minzoom: 13, filter: ['all', ['==', ['get', 'c'], 'plaats'], ['in', ['get', 's'], ['literal', ['hamlet', 'locality', 'neighbourhood']]]], layout: tekst(['get', 'n'], Z(13, 10.5, 16, 13), 'Kaart 500', { 'text-max-width': 7 }), paint: halo('#51617a', 1.5) });
  L({ id: 'n-plek', type: 'symbol', source: 'plekken', minzoom: 12.6, filter: ['!', ['in', ['get', 'c'], ['literal', ['top', 'col', 'plaats']]]], layout: { ...tekst(['step', ['zoom'], '', 14.6, ['coalesce', ['get', 'n'], '']], 11.5, 'Kaart 500', { 'text-anchor': 'top', 'text-offset': [0, 1.05], 'text-optional': true, 'text-max-width': 8 }), 'icon-image': ['concat', 'p-', ['get', 'c']], 'icon-size': Z(12.6, .62, 15, .92), 'icon-padding': 1, 'symbol-sort-key': ['match', ['get', 'c'], 'hulp', 0, 'eten', ['case', ['==', ['get', 'piste'], 1], 1, 4], 'wc', 3, 6] }, paint: halo(['match', ['get', 'c'], 'eten', '#a85800', 'hulp', '#c4001a', 'wc', '#4a48c4', 'bus', '#00606b', '#3c4454']) });
  L({ id: 'n-lift', type: 'symbol', source: 'liften', minzoom: 13, layout: { ...tekst(['get', 'n'], Z(13, 11, 16, 14), 'Kaart 750', { 'symbol-placement': 'line-center', 'text-offset': [0, -.95], 'text-max-angle': 30 }) }, paint: { ...halo('#33425c'), 'text-opacity': ['case', dicht, .6, 1] } });
  L({ id: 'n-piste', type: 'symbol', source: 'namen', minzoom: 12.9, layout: { ...tekst(['get', 'n'], Z(12.9, 11.5, 16, 16), 'Kaart 750', { 'symbol-placement': 'line', 'symbol-spacing': 380, 'text-offset': [0, 1], 'text-max-angle': 38, 'text-padding': 3 }) }, paint: { ...halo(kleurExpr, 2), 'text-opacity': ['case', dicht, .62, 1] } });
  L({ id: 'n-liftpunt', type: 'symbol', source: 'liftpunt', minzoom: 11.4, layout: { 'icon-image': ['concat', 'l-', ['get', 't'], ['case', dicht, '-d', '']], 'icon-size': Z(11.4, .5, 13, .74, 16, 1.05), 'icon-padding': 0, 'symbol-sort-key': ['match', ['get', 't'], 'gondel', 0, 'kabelbaan', 0, 'stoeltjeslift', 1, 3] } });
  L({ id: 'n-plaats', type: 'symbol', source: 'plekken', filter: ['all', ['==', ['get', 'c'], 'plaats'], ['in', ['get', 's'], ['literal', ['town', 'village']]]], layout: tekst(['get', 'n'], Z(9.4, 12, 12, 15, 15, 19), 'Kaart 750', { 'text-max-width': 7, 'text-padding': 4 }), paint: halo('#1d1d1f', 2) });
  // Een route of dagplan is het enige dat vol in kleur staat: een waas haalt al het andere terug, namen ook. Daarboven de route: de piste in haar eigen kleur met een gele rand,
  // de lift een donkere kabel met gele blokjes, de bus een weg met een witte streep, lopen een rij stippen. Zichtbaar maken doet js/routebeeld.js
  L({ id: 'route-waas', type: 'background', layout: uit, paint: { 'background-color': '#eef3f9', 'background-opacity': .58 } });
  L({ id: 'route-rand', type: 'line', source: 'route', filter: bij(0), layout: rond, paint: { 'line-color': '#5c4a00', 'line-width': Z(10, 8, 13, 13, 17, 29), 'line-opacity': .55 } });
  L({ id: 'route', type: 'line', source: 'route', filter: bij(0), layout: rond, paint: { 'line-color': '#ffcc00', 'line-width': Z(10, 6.5, 13, 11, 17, 25) } });
  L({ id: 'route-kleur', type: 'line', source: 'route', filter: bij(0), layout: rond, paint: { 'line-color': kleurExpr, 'line-width': Z(10, 2.6, 13, 5.4, 17, 14) } });
  L({ id: 'route-loop-rand', type: 'line', source: 'route', filter: bij(2), layout: rond, paint: { 'line-color': '#fff', 'line-width': Z(10, 4.4, 13, 7, 17, 13), 'line-opacity': .92 } });
  L({ id: 'route-loop', type: 'line', source: 'route', filter: bij(2), layout: rond, paint: { 'line-color': '#10233d', 'line-width': Z(10, 2.4, 13, 4, 17, 7.6), 'line-dasharray': [0, 1.9] } });
  L({ id: 'route-bus-rand', type: 'line', source: 'route', filter: bij(4), layout: rond, paint: { 'line-color': '#fff', 'line-width': Z(10, 5.6, 13, 10, 17, 21) } });
  L({ id: 'route-bus', type: 'line', source: 'route', filter: bij(4), layout: rond, paint: { 'line-color': BUSKLEUR, 'line-width': Z(10, 3.6, 13, 7, 17, 16) } });
  L({ id: 'route-bus-streep', type: 'line', source: 'route', filter: bij(4), minzoom: 11, paint: { 'line-color': '#fff', 'line-width': Z(11, 1, 13, 1.6, 17, 3), 'line-dasharray': [4, 3.4] } });
  L({ id: 'route-lift-rand', type: 'line', source: 'route', filter: bij(1), layout: rond, paint: { 'line-color': '#fff', 'line-width': Z(10, 5.2, 13, 9, 17, 17) } });
  L({ id: 'route-lift', type: 'line', source: 'route', filter: bij(1), layout: rond, paint: { 'line-color': '#10233d', 'line-width': Z(10, 3.4, 13, 6, 17, 12) } });
  L({ id: 'route-lift-blok', type: 'line', source: 'route', filter: bij(1), paint: { 'line-color': '#ffcc00', 'line-width': Z(10, 1.5, 13, 2.6, 17, 5.4), 'line-dasharray': [1, 1.7] } });
  L({ id: 'route-pijl', type: 'symbol', source: 'route', minzoom: 11, filter: ['!=', ['get', 's'], 2], layout: { 'symbol-placement': 'line', 'symbol-spacing': 120, 'icon-image': 'rpijl', 'icon-size': Z(11, .6, 15, .95), 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true } });
  L({ id: 'route-naam', type: 'symbol', source: 'route', minzoom: 12.4, filter: ['all', ['has', 'n'], ['!=', ['get', 's'], 1]], layout: tekst(['get', 'n'], Z(12.4, 12, 16, 16), 'Kaart 750', { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-offset': [0, 1.25], 'text-max-angle': 38, 'text-padding': 3 }), paint: halo(kleurExpr, 2) });
  L({ id: 'route-lift-t', type: 'symbol', source: 'route', filter: bij(1), minzoom: 11.6, layout: { 'symbol-placement': 'line-center', 'icon-image': ['concat', 'l-', ['get', 't']], 'icon-size': Z(11.6, .8, 14, 1, 17, 1.25), 'icon-rotation-alignment': 'viewport', 'icon-padding': 1, ...tekst(['step', ['zoom'], '', 12.4, ['coalesce', ['get', 'n'], '']], Z(12.4, 12, 16, 15), 'Kaart 750', { 'text-offset': [0, -1.7], 'text-max-angle': 30, 'text-optional': true }) }, paint: halo('#10233d', 2) });
  L({ id: 'n-punt', type: 'circle', source: 'punten', filter: ['!', ['has', 'b']], paint: { 'circle-radius': 9, 'circle-color': ['get', 'k'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
  // stops en haltes: het beeld komt uit js/routebeeld.js. De naam zoekt zelf een vrije kant en valt weg als er geen plaats is; de stip nooit
  L({ id: 'n-punt-b', type: 'symbol', source: 'punten', filter: ['has', 'b'], layout: { ...tekst(['get', 'n'], 13, 'Kaart 750', { 'text-optional': true, 'text-justify': 'auto', 'text-max-width': 9, 'text-variable-anchor-offset': ['match', ['get', 'w'], 0, naast(.8), 1, naast(1.25), 2, naast(2.2), 3, naast(3.2), naast(4.2)] }), 'icon-image': ['get', 'b'], 'icon-allow-overlap': true, 'icon-padding': 1, 'symbol-sort-key': ['get', 'r'] }, paint: halo('#1d1d1f', 2) });
  L({ id: 'n-punt-t', type: 'symbol', source: 'punten', filter: ['!', ['has', 'b']], layout: tekst(['get', 'n'], 13, 'Kaart 750', { 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-optional': true }), paint: halo('#1d1d1f', 2) });

  volgThema(map);
  return map;
}

// het reliëf, de pistes en de liften staan in beeld; wegen, namen en symbolen komen er vlak daarna bij. Duurt het langer dan 9 seconden, dan gaat de kaart toch open
export const eersteBeeld = map => new Promise(ok => {
  const bij = ['render', 'sourcedata', 'idle'], klaar = () => { clearTimeout(t); for (const e of bij) map.off(e, kijk); ok(); }, kijk = () => { if (['relief', 'pistes', 'liften'].every(b => map.isSourceLoaded(b))) klaar(); }, t = setTimeout(klaar, Math.max(0, 9000 - (performance.now() - map.sinds_)));
  for (const e of bij) map.on(e, kijk); map.triggerRepaint();
});

// de winterfoto: tot z14 overal, z15 en z16 alleen rond pistes en liften (bouw/08b_winterfoto.py). Pas op de kaart als iemand hem kiest
const WINTER = [['win14', 10, 14, 0], ['win15', 15, 15, 13.6], ['win16', 16, 16, 14.6]];
function winterLagen(map) {
  if (map.getSource('win14')) return; for (const [id, van, tot, z] of WINTER) { map.addSource(id, { type: 'raster', tiles: ['pak://winterfoto/{z}/{x}/{y}'], tileSize: 128, minzoom: van, maxzoom: tot, bounds: GB.winterfoto.kader }); map.addLayer({ id, type: 'raster', source: id, minzoom: z, layout: { visibility: 'none' }, paint: { 'raster-fade-duration': 120 } }, 'water'); }
  kleed(map);
}
// de winterkaart of een foto: true is de luchtfoto uit de zomer, 'winter' de winterfoto. Op de foto staan huizen, bossen en water al
export function zetSatelliet(map, aan) {
  const winter = aan === 'winter' && !!GB.winterfoto; if (winter) winterLagen(map); map.foto_ = winter ? 'winter' : aan ? 'zomer' : '';
  for (const l of ['sat15', 'sat16']) map.setLayoutProperty(l, 'visibility', aan && !winter ? 'visible' : 'none'); for (const [l] of WINTER) if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', winter ? 'visible' : 'none');
  for (const l of ['water', 'beek', 'huis', 'weg-rand']) map.setLayoutProperty(l, 'visibility', aan ? 'none' : 'visible');
  map.setPaintProperty('weg', 'line-opacity', aan ? .55 : 1);
}
export function vul(map, D, stand, F) {
  const kl = p => p.kleur || 'geen';
  // zegt de stand van vandaag of van de laatste skidag iets over pistes, dan is een piste die er niet in staat niet gemeld
  const kent = stand.vanVandaag && D.pd.pistes.some(p => !p.weg && stand.piste(p.id)), st = p => stand.piste(p.id) || (kent ? 'n' : '');
  const toon = p => !p.weg && (F.kleur[kl(p)] !== false) && !(F.alleenOpen && st(p) === 'd');
  const fw = [], fn = [], fv = [], fh = [], mooi = map.stijl_ && map.stijl_.id !== 'lijnen', helling = map.stijl_?.helling && D.baan?.h;
  D.pd.wegen.forEach((w, i) => {
    const p = D.pd.pistes[w.p]; if (!toon(p)) return; const c = mooi ? (w.g ||= vloeiend(w.c)) : w.c, k = kl(p), s = st(p);
    fw.push(lijn(c, { p: p.id, k, s, b: breedteVan(D.baan?.b?.[i], k, p.soort) }, i));
    if (helling && !s.match(/[dm]/)) for (const [ll, a, r, g] of w.pijl ||= pijlen(c, helling[i])) fh.push(punt(ll, s === 'n' ? { k, a, r, g, n: 1 } : { k, a, r, g }));
    if (p.naam) fn.push(lijn(c, { n: p.naam, k, s }));
    if (F.vlak) for (const v of w.v) fv.push(lijn(v, { p: p.id }));
  });
  // bij het openen eerst de pistes en de liften; de rest gaat naar de kaart zodra die in beeld staan (naHetBegin). Daarna gaat alles meteen
  const straks = f => map.begin_ ? map.begin_.push(f) : f();
  map.getSource('pistes').setData(fc(fw)); straks(() => { map.getSource('baan').setData(fc(fh)); if (mooi || map.zacht_) map.getSource('zacht').setData(fc(mooi ? fw : [])); map.zacht_ = mooi; map.getSource('namen').setData(fc(fn)); map.getSource('vlak').setData(fc(fv)); });
  map.getSource('vlakken').setData(fc(D.pd.vlakken.filter(v => !v.weg && F.kleur[v.k || 'geen'] !== false).map(v => ({ type: 'Feature', properties: { k: v.k || 'geen', s: v.p != null ? st(D.pd.pistes[v.p]) : '' }, geometry: { type: 'Polygon', coordinates: [v.c, ...(v.g || [])] } }))));
  map.setLayoutProperty('n-teken', 'visibility', F.vorm ? 'visible' : 'none');
  const li = D.liften.filter(l => !l.weg && !(F.alleenOpen && stand.lift(l.id)?.s === 'd') && !(F.geenSleep && (l.soort === 'sleeplift' || l.soort === 'touwlift')));
  const ls = l => stand.lift(l.id)?.s === 'd' ? 'd' : '';
  map.getSource('liften').setData(fc(li.map(l => lijn(l.c, { l: l.id, n: l.naam || '', s: ls(l) }, l.id))));
  map.getSource('liftpunt').setData(fc(li.flatMap(l => { const p = { l: l.id, t: l.soort, s: ls(l) }; return l.beide || l.len > 1500 ? [punt(l.c[0], p), punt(l.c.at(-1), p)] : [punt(l.c[0], p)]; })));
  const pl = D.plekken.map((q, i) => ({ q, i })).filter(({ q }) => !q.weg && (['top', 'plaats', 'col'].includes(q.c) || F.plek[q.c])).map(({ q, i }) => punt(q.ll, { i, c: q.c, n: q.n || '', h: q.h, s: q.s || '', piste: q.piste || 0 })); straks(() => map.getSource('plekken').setData(fc(pl)));
}
export async function naHetBegin(map) { for (const f of map.begin_ || []) { f(); await new Promise(ok => setTimeout(ok)); } map.begin_ = null; } // komt er intussen een nieuwe stand, dan sluit die achteraan aan
export { ml, fc, lijn, punt };
