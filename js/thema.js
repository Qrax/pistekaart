// Licht of donker. Het script in index.html kiest voor het eerste beeld; hier staat de keuze zelf en hoe de donkere kaart eruitziet.
import { bewaar, haal } from './hulp.js';

export const themaKeuze = () => ['licht', 'donker'].includes(haal('thema', null)) ? haal('thema', null) : 'auto';
export function kiesThema(k) { bewaar('thema', k); window.zetThema(k); }

// pistekleuren die op de donkere kaart net zo goed te zien zijn; zwart blijft zwart en krijgt daarom een lichte rand
export const NACHT = { groen: '#36c46f', blauw: '#4a9dff', rood: '#ff5f5f', zwart: '#07090d', vrij: '#ff9f2e', geen: '#93a0b4' };
const NAAM = { ...NACHT, groen: '#6fe39c', blauw: '#8cc3ff', rood: '#ff979c', zwart: '#ffffff', vrij: '#ffbd70', geen: '#c0cad8' };
const per = o => ['match', ['get', 'k'], ...Object.entries(o).filter(([k]) => k !== 'geen').flat(), o.geen];
const rand = ['match', ['get', 'k'], 'zwart', '#f3f6fb', '#0a0f19'], halo = 'rgba(9,14,24,.92)';
const zw = (a, b) => ['case', ['==', ['get', 'k'], 'zwart'], a, b], dun = ['interpolate', ['exponential', 1.5], ['zoom'], 9.5, zw(1.5, 1.8), 11, zw(2.4, 2.8), 12.5, zw(4.1, 4.8), 14, zw(6.8, 8), 17, zw(15.6, 18)]; // smalle lichte rand, anders lijkt zwart op een lift
const tekst = k => ({ 'text-color': k, 'text-halo-color': halo });
const raster = { 'raster-brightness-max': .38, 'raster-opacity': .5, 'raster-saturation': -.1, 'raster-contrast': .15 }; // half doorzichtig over blauw: sneeuw bij nacht
// alleen wat anders is dan op de lichte kaart
const DONKER = {
  grond: { 'background-color': '#18264a' }, relief: raster,
  sat15: { 'raster-brightness-max': .62 }, sat16: { 'raster-brightness-max': .62 },
  water: { 'fill-color': '#123358' }, beek: { 'line-color': '#2f6496' }, pad: { 'line-color': '#8d99ac' },
  'weg-rand': { 'line-color': '#0d131f' }, weg: { 'line-color': ['case', ['>', ['get', 'k'], 1], '#7d7a69', '#626c7d'] }, spoor: { 'line-color': '#9aa6b8' },
  huis: { 'fill-color': '#6a5f55', 'fill-outline-color': '#8b7d70' }, grens: { 'line-color': '#a9b5c7' },
  vlakken: { 'fill-color': per({ ...NACHT, zwart: '#c3ccd9' }) }, nauw: { 'fill-opacity': .24 },
  'keuze-rand': { 'line-color': '#000' }, 'route-rand': { 'line-color': '#000' },
  'piste-rand': { 'line-color': rand, 'line-width': dun }, piste: { 'line-color': per(NACHT) }, 'piste-dicht-rand': { 'line-color': rand }, 'piste-dicht': { 'line-color': per(NACHT), 'line-opacity': .85 },
  'lift-rand': { 'line-color': '#0a0f19' }, lift: { 'line-color': '#d3dce9' }, 'lift-dicht': { 'line-color': '#96a2b5' },
  'dag-waas': { 'background-color': '#0b111c' },
  'n-top': tekst('#d5deeb'), 'n-plaats2': tekst('#b4c0d1'), 'n-lift': tekst('#e4ebf5'), 'n-piste': tekst(per(NAAM)), 'n-plaats': tekst('#ffffff'), 'n-punt-t': tekst('#ffffff'),
  'n-plek': tekst(['match', ['get', 'c'], 'eten', '#ffb45c', 'hulp', '#ff8f8a', 'wc', '#b3b1ff', 'bus', '#85c0ff', '#ccd5e2']),
};
const BEELD = { 'n-top': 'p-top-n', 'n-liftpunt': ['concat', 'l-', ['get', 't'], ['case', ['==', ['get', 's'], 'd'], '-dn', '']] };

// zet de kaart om en onthoudt wat er licht stond, zodat terugzetten precies hetzelfde geeft
function verf(map, aan) {
  const licht = map.licht_ ||= { paint: Object.fromEntries(Object.entries(DONKER).map(([l, o]) => [l, Object.fromEntries(Object.keys(o).map(p => [p, map.getPaintProperty(l, p)]))])), beeld: Object.fromEntries(Object.keys(BEELD).map(l => [l, map.getLayoutProperty(l, 'icon-image')])) };
  for (const [l, o] of Object.entries(aan ? DONKER : licht.paint)) for (const p in o) map.setPaintProperty(l, p, o[p] ?? undefined);
  for (const [l, b] of Object.entries(aan ? BEELD : licht.beeld)) map.setLayoutProperty(l, 'icon-image', b);
}
export function volgThema(map) {
  const nu = () => document.documentElement.classList.contains('donker'); if (nu()) verf(map, true);
  addEventListener('thema', e => { if (!!map.donker_ !== e.detail) { map.donker_ = e.detail; verf(map, e.detail); } }); map.donker_ = nu();
}
