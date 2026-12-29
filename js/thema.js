// Licht of donker. Het script in index.html kiest voor het eerste beeld; hier staat de keuze zelf en hoe de donkere kaart eruitziet.
import { bewaar, haal } from './hulp.js';

export const themaKeuze = () => ['licht', 'donker'].includes(haal('thema', null)) ? haal('thema', null) : 'auto';
// de app donker en de kaart toch wit: overdag in de sneeuw leest dat beter
export const isDonker = () => !!document.documentElement?.classList.contains('donker'), witKaart = () => haal('witkaart', false) === true;
export function zetWit(aan) { bewaar('witkaart', !!aan); dispatchEvent(new CustomEvent('thema', { detail: isDonker() })); }
export function kiesThema(k) { bewaar('thema', k); window.zetThema(k); }

// pistekleuren die op de donkere kaart net zo goed te zien zijn; zwart blijft zwart en krijgt daarom een lichte rand
export const NACHT = { groen: '#36c46f', blauw: '#4a9dff', rood: '#ff5f5f', zwart: '#07090d', vrij: '#ff9f2e', geen: '#93a0b4' };
const per = o => ['match', ['get', 'k'], ...Object.entries(o).filter(([k]) => k !== 'geen').flat(), o.geen];
// bleker, voor een piste die het station niet meldt: de kleur zelf half opgelost in de ondergrond. Een dekkende kleur, want doorzichtige lijnen worden donkerder waar ze elkaar raken
const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), naar = (a, b, t) => '#' + hx(a).map((x, i) => Math.round(x + (hx(b)[i] - x) * t).toString(16).padStart(2, '0')).join('');
export const bleek = (K, grond = '#ffffff', t = .38) => per(Object.fromEntries(Object.entries(K).map(([k, c]) => [k, naar(c, grond, t)])));
// en smaller: ruim de helft van een gewone piste; p is hoeveel de rand eromheen erbij doet
export const NIET = (p = 0, f = 1) => ['interpolate', ['exponential', 1.5], ['zoom'], 9.5, .75 * f + p * .35, 11, 1.15 * f + p * .5, 12.5, 1.95 * f + p * .7, 14, 3.1 * f + p, 17, 7.5 * f + p * 1.6];
const NAAM = { ...NACHT, groen: '#6fe39c', blauw: '#8cc3ff', rood: '#ff979c', zwart: '#ffffff', vrij: '#ffbd70', geen: '#c0cad8' };
export const ZWAK = ['case', ['==', ['get', 'k'], 'zwart'], NACHT.zwart, bleek(NACHT, '#1d2a48', .34)];
const rand = ['match', ['get', 'k'], 'zwart', '#f3f6fb', '#0a0f19'], halo = 'rgba(9,14,24,.92)';
const zw = (a, b) => ['case', ['==', ['get', 'k'], 'zwart'], a, b], dun = ['interpolate', ['exponential', 1.5], ['zoom'], 9.5, zw(1.5, 1.8), 11, zw(2.4, 2.8), 12.5, zw(4.1, 4.8), 14, zw(6.8, 8), 17, zw(15.6, 18)]; // smalle lichte rand, anders lijkt zwart op een lift
const tekst = k => ({ 'text-color': k, 'text-halo-color': halo });
const raster = { 'raster-brightness-max': .38, 'raster-opacity': .5, 'raster-saturation': -.1, 'raster-contrast': .15 }; // half doorzichtig over blauw: sneeuw bij nacht
// alleen wat anders is dan op de lichte kaart
const DONKER = {
  grond: { 'background-color': '#18264a' }, rand: { 'line-color': '#18264a' }, buiten: { 'fill-color': '#18264a' }, relief: raster,
  sat15: { 'raster-brightness-max': .62 }, sat16: { 'raster-brightness-max': .62 },
  ...Object.fromEntries(['win14', 'win15', 'win16'].map(l => [l, { 'raster-brightness-max': .84 }])), // wie de winterfoto kiest wil wit, ook in het donker; alleen niet verblindend
  water: { 'fill-color': '#123358' }, beek: { 'line-color': '#2f6496' }, pad: { 'line-color': '#8d99ac' },
  'weg-rand': { 'line-color': '#0d131f' }, weg: { 'line-color': ['case', ['>', ['get', 'k'], 1], '#7d7a69', '#626c7d'] }, spoor: { 'line-color': '#9aa6b8' },
  'n-busnaam': tekst('#b5edf2'), 'busnet-rand': { 'line-color': '#dff6f8' }, busnet: { 'line-color': '#0a93a1' },
  huis: { 'fill-color': '#6a5f55', 'fill-outline-color': '#8b7d70' }, grens: { 'line-color': '#a9b5c7' },
  vlakken: { 'fill-color': per({ ...NACHT, zwart: '#c3ccd9' }) }, nauw: { 'fill-opacity': .24 },
  'keuze-rand': { 'line-color': '#000' }, 'route-rand': { 'line-color': '#000' },
  'piste-rand': { 'line-color': rand, 'line-width': dun }, piste: { 'line-color': per(NACHT) }, 'piste-niet-rand': { 'line-color': ['match', ['get', 'k'], 'zwart', '#a3aec0', '#0a0f19'] }, 'piste-niet': { 'line-color': ZWAK }, 'piste-dicht-rand': { 'line-color': rand }, 'piste-dicht': { 'line-color': per(NACHT), 'line-opacity': .85 },
  'lift-rand': { 'line-color': '#0a0f19' }, lift: { 'line-color': '#d3dce9' }, 'lift-dicht': { 'line-color': '#96a2b5' },
  'dag-waas': { 'background-color': '#0b111c' }, 'route-waas': { 'background-color': '#0b111c' }, 'route-kleur': { 'line-color': per(NACHT) }, 'route-naam': tekst(per(NAAM)), 'route-lift-t': tekst('#ffffff'),
  'n-top': tekst('#d5deeb'), 'n-plaats2': tekst('#b4c0d1'), 'n-lift': tekst('#e4ebf5'), 'n-piste': tekst(per(NAAM)), 'n-plaats': tekst('#ffffff'), 'n-punt-t': tekst('#ffffff'), 'n-punt-b': tekst('#ffffff'),
  'n-plek': tekst(['match', ['get', 'c'], 'eten', '#ffb45c', 'hulp', '#ff8f8a', 'wc', '#b3b1ff', 'bus', '#6fd6e0', '#ccd5e2']),
};
for (const [l, b] of Object.entries({ 'n-top': 'p-top-n', 'n-liftpunt': ['concat', 'l-', ['get', 't'], ['case', ['==', ['get', 's'], 'd'], '-dn', '']] })) (DONKER[l] ||= {})['@icon-image'] = b;

// Kleedt de kaart aan: eerst de nacht, dan het ontwerp van de pistes (js/stijlen.js). '@' voor een naam is een layout-eigenschap, de rest is verf.
// Wat er licht stond wordt onthouden, zodat terugzetten precies hetzelfde geeft.
const lees = (map, l, p) => p[0] === '@' ? map.getLayoutProperty(l, p.slice(1)) : map.getPaintProperty(l, p), schrijf = (map, l, p, v) => p[0] === '@' ? map.setLayoutProperty(l, p.slice(1), v) : map.setPaintProperty(l, p, v);
export function kleed(map, stijl) {
  if (stijl) map.kleed_ = stijl; const k = map.kleed_ || {}, was = map.nacht_, nacht = !!(isDonker() && !witKaart() || k.nacht), eerst = map.licht_ ||= {}, doel = {};
  for (const o of [nacht ? DONKER : {}, k.verf?.(nacht) || {}]) for (const [l, q] of Object.entries(o)) for (const [p, v] of Object.entries(q)) (doel[l] ||= {})[p] = v;
  map.nacht_ = nacht;
  for (const [l, q] of Object.entries(eerst)) for (const p in q) if (!doel[l] || !(p in doel[l])) { if (map.getLayer(l)) schrijf(map, l, p, q[p]); delete q[p]; }
  for (const [l, q] of Object.entries(doel)) if (map.getLayer(l)) for (const [p, v] of Object.entries(q)) { const e = eerst[l] ||= {}; if (!(p in e)) e[p] = lees(map, l, p) ?? undefined; schrijf(map, l, p, v ?? undefined); }
  if (stijl || was !== nacht) k.na?.(map);
}
export function volgThema(map) { kleed(map); addEventListener('thema', () => kleed(map)); }
