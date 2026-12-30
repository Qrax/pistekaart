// Alle iconen als lijntekening op 24 x 24; gebruikt in de knoppen en op de kaart.
import { BUSKLEUR } from './hulp.js';
const P = {
  piste: '<path d="M8.5 3.5c5.5 1.4 7.6 3.9 4.6 6.6s-6.3 4-3.6 6.6c1.6 1.5 3.6 2.4 6 3.8"/>', wissel2: '<path d="M4 9h15M15.5 5.5L19 9l-3.5 3.5M20 16H5M8.5 12.5L5 16l3.5 3.5"/>', top2: '<path d="M2.8 20.2L9.6 9.6l3.7 5.6 2.3-3.4 5.6 8.4zM9.6 9.6V3.2l5 2-5 2"/>',
  groep: '<circle cx="9" cy="8.4" r="3.4"/><path d="M2.8 19.4c.5-3.6 2.9-5.6 6.2-5.6s5.7 2 6.2 5.6M15.6 5.3a3.2 3.2 0 0 1 0 6.2M17.6 14.3c2 .7 3.3 2.4 3.6 5.1"/>', plan: '<rect x="4" y="5" width="16" height="15.5" rx="3"/><path d="M4 10h16M8.5 3v3.6M15.5 3v3.6M8.6 15.2l2.3 2.2 4.3-4.6"/>', min: '<path d="M5 12h14"/>', op: '<path d="M6 14.5l6-6 6 6"/>', neer: '<path d="M6 9.5l6 6 6-6"/>', potlood: '<path d="M4.5 19.5l.9-4L16 4.9a2 2 0 0 1 2.8 0l.3.3a2 2 0 0 1 0 2.8L8.5 18.6z"/>',
  ster: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>', speel: '<path d="M7.5 4.8v14.4L19 12z"/>',
  zoek: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  sluit: '<path d="M6 6l12 12M18 6L6 18"/>',
  terug: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  gps: '<path d="M20.5 3.5L3.5 10.6l7.3 2.6 2.6 7.3z"/>',
  berg: '<path d="M2.5 19L9 7.5l4 6.5 2.4-3.6L21.5 19z"/><path d="M7 11l2 1.6 2-1.6"/>',
  lagen: '<path d="M12 3.6l8.6 4.6L12 12.8 3.4 8.2zM4.6 12.2L12 16.2l7.4-4M4.6 16L12 20l7.4-4"/>',
  kaart: '<path d="M3.5 6l5.5-2 6 2 5.5-2v14l-5.5 2-6-2-5.5 2zM9 4v14M15 6v14"/>',
  route: '<circle cx="6" cy="18" r="2.4"/><circle cx="18" cy="6" r="2.4"/><path d="M8.4 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.6"/>',
  open: '<path d="M4 6.5l1.6 1.6L8.6 5M4 12.5l1.6 1.6 3-3.1M4 18.5l1.6 1.6 3-3.1M12 6.5h8.5M12 12.5h8.5M12 18.5h8.5"/>',
  eten: '<path d="M7 3v5.2a2.5 2.5 0 0 0 5 0V3M9.5 3v18M17.5 21V3c-2.2 1-3.2 4.2-3.2 8.2h3.2"/>',
  sneeuw: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M9.5 4l2.5 2.4L14.5 4M9.5 20l2.5-2.4 2.5 2.4M3.6 10.6l3.3-1L6 6.2M20.4 13.4l-3.3 1 .9 3.4M20.4 10.6l-3.3-1 .9-3.4M3.6 13.4l3.3 1-.9 3.4"/>',
  gondel: '<path d="M3 5.2l18-2.6M12 4v4.2"/><rect x="4.5" y="8.2" width="15" height="11.8" rx="3"/><path d="M4.5 14h15M12 8.2V20"/>',
  kabelspoor: '<path d="M2.5 21.5l19-9"/><path d="M5 5.5l12-2.6a1.6 1.6 0 0 1 2 1.6v6.6L5 17.6z"/><path d="M5 11.6l14-4.6M12 4.1v10.4"/>',
  kabelbaan: '<path d="M3 5.2l18-2.6M12 4v4.2"/><rect x="3" y="8.2" width="18" height="11.8" rx="2"/><path d="M3 14h18M9 8.2V20M15 8.2V20"/>',
  stoeltjeslift: '<path d="M3 5.2l18-2.6M12 4v7"/><path d="M5 11v6h14v-6M5 11h14M8 17v4M16 17v4"/>',
  maan: '<path d="M20 14.2A8.3 8.3 0 1 1 9.8 4a6.7 6.7 0 0 0 10.2 10.2z"/>',
  sleeplift: '<path d="M21 2.6l-8 9"/><circle cx="8.2" cy="5.2" r="2" fill="currentColor"/><path d="M8.2 10L7 14.6l4.4 1.2-.6 4M8.4 10.6l4.8 1M3.5 21.8l16-2.8"/>',
  touwlift: '<path d="M3 15l18-7M8 13v7M16 10v7"/>',
  loopband: '<path d="M4.6 16.5L17 8.3a2.6 2.6 0 0 1 2.8 4.3L7.4 20.8a2.6 2.6 0 0 1-2.8-4.3zM6 18.6h.01M18.4 10.4h.01"/>',
  helpdesk: '<circle cx="12" cy="12" r="8.7"/><path d="M9.5 9.6a2.55 2.55 0 1 1 3.8 2.25c-.85.5-1.3.95-1.3 1.95M12 16.7h.01"/>', vraagteken: '<path d="M8.3 8.6a3.8 3.8 0 1 1 5.7 3.3c-1.3.75-2 1.45-2 3M12 19h.01"/>', stuur: '<path d="M12 19V5.5M6.2 11.3L12 5.5l5.8 5.8"/>',
  hulp: '<path d="M9 3.5h6V9h5.5v6H15v5.5H9V15H3.5V9H9z"/>',
  wc: '<circle cx="8" cy="4.6" r="1.8"/><path d="M8 8v7M5.4 9h5.2M6.4 15v6M9.6 15v6M12.8 3v18"/><circle cx="17.4" cy="4.6" r="1.8"/><path d="M17.4 8l-2.6 7.5h5.2zM16.2 15.5V21M18.6 15.5V21"/>',
  bus: '<rect x="4" y="3.5" width="16" height="14.5" rx="2.5"/><path d="M4 12h16M7 18v2.5M17 18v2.5M7.5 15h.01M16.5 15h.01"/>',
  winkel: '<path d="M5 8h14l-1 12.5H6zM8.5 8a3.5 3.5 0 0 1 7 0"/>',
  ski: '<path d="M4 20L16.5 3.5M9 20.5L20.5 6M7.4 12.4l4 3"/>',
  uitzicht: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  dag: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.2M9.5 2.8h5M18.6 6.4l1.4 1.4"/>',
  top: '<path d="M12 5l8 14H4z"/>', col: '<path d="M3 8c4 0 5 7 9 7s5-7 9-7"/>', plaats: '<circle cx="12" cy="12" r="4"/>',
  punt: '<path d="M12 21.5S5 14.6 5 9.6a7 7 0 0 1 14 0c0 5-7 11.9-7 11.9z"/><circle cx="12" cy="9.6" r="2.4"/>',
  deel: '<path d="M12 3v12M7.5 7.5L12 3l4.5 4.5M5 13v6.5h14V13"/>',
  tel: '<path d="M5 4h4l1.6 4.6-2.2 1.6a12 12 0 0 0 5.4 5.4l1.6-2.2L20 15v4a1.6 1.6 0 0 1-1.8 1.6A15.5 15.5 0 0 1 3.4 5.8 1.6 1.6 0 0 1 5 4z"/>',
  web: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17"/>',
  rij: '<circle cx="5" cy="7.6" r="2.1"/><circle cx="12" cy="7.6" r="2.1"/><circle cx="19" cy="7.6" r="2.1"/><path d="M2.6 18.5v-3.4a2.4 2.4 0 0 1 4.8 0v3.4M9.6 18.5v-3.4a2.4 2.4 0 0 1 4.8 0v3.4M16.6 18.5v-3.4a2.4 2.4 0 0 1 4.8 0v3.4"/>',
  klok: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.4l3.4 2"/>',
  vink: '<path d="M5 12.6l4.6 4.6L19.5 7"/>', wissel: '<path d="M8 4v15M4.5 15.5L8 19l3.5-3.5M16 20V5M12.5 8.5L16 5l3.5 3.5"/>',
  lopen: '<circle cx="13" cy="4.3" r="1.8"/><path d="M12.4 8l-1.6 6 3.4 3 .8 4.5M10.8 14l-1.4 3.6-3 3.4M12.4 8l-4 2-1 3.4M12.6 8.6l2 3 3.4 1"/>',
  camera: '<rect x="3" y="6.5" width="18" height="13" rx="2.5"/><circle cx="12" cy="13" r="3.6"/><path d="M8 6.5l1.4-2.5h5.2L16 6.5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6h.01"/>', huis: '<path d="M4 11l8-7 8 7v9.5h-5.5V15h-5v5.5H4z"/>',
  offline: '<path d="M12 4v10M8 10.5l4 4 4-4M5 19.5h14"/>', let: '<path d="M12 4l9 16H3zM12 10v4.6M12 17.4h.01"/>', plus: '<path d="M12 5v14M5 12h14"/>', val: '<circle cx="6.6" cy="7" r="2.1"/><path d="M9.4 10.6l4.6 2 4.6-2.8M14 12.6l-3.8 4.6M14 12.6l5 3.4M3.5 20.5h17"/>', weg: '<path d="M5 7h14M9.5 7V4.5h5V7M7 7l1 13h8l1-13"/>',
  zon: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>',
  wolk: '<path d="M7.5 18.5a4.3 4.3 0 0 1-.4-8.6 5.6 5.6 0 0 1 10.8 1.3 3.7 3.7 0 0 1-.4 7.3z"/>',
  zonwolk: '<path d="M9.5 19.5a3.6 3.6 0 0 1-.3-7.2 4.7 4.7 0 0 1 9 1 3.2 3.2 0 0 1-.3 6.2zM6.2 11.4a3.7 3.7 0 1 1 6.3-3.6M8.8 1.8v1.6M2.6 8h1.6M4.4 3.6l1.1 1.1M14 3.6l-1.1 1.1"/>',
  vlok: '<path d="M7.5 14a4 4 0 0 1-.4-8 5.3 5.3 0 0 1 10.3 1.2 3.4 3.4 0 0 1-.4 6.8zM8 18h.01M12 17.5h.01M16 18h.01M10 21h.01M14 21h.01"/>',
  regen: '<path d="M7.5 14a4 4 0 0 1-.4-8 5.3 5.3 0 0 1 10.3 1.2 3.4 3.4 0 0 1-.4 6.8zM8.5 17l-1 3M12.5 17l-1 3M16.5 17l-1 3"/>',
  mist: '<path d="M4 7h12M7 11h13M4 15h13M8 19h11"/>', wind: '<path d="M3 9h11a2.8 2.8 0 1 0-2.7-3.6M3 13h15a2.8 2.8 0 1 1-2.7 3.6M3 17h7"/>',
};
P.beker = '<path d="M8 4h8v5.5a4 4 0 0 1-8 0zM8 5.6H4.6c0 3 1.3 4.7 3.6 4.9M16 5.6h3.4c0 3-1.3 4.7-3.6 4.9M12 13.5V17M10 17h4M8.5 20h7"/>';
P.mic = '<rect x="9" y="2.8" width="6" height="11.4" rx="3"/><path d="M5.4 11.2a6.6 6.6 0 0 0 13.2 0M12 17.8v3.4M8.6 21.2h6.8"/>';
P.vlieg = '<circle cx="5.7" cy="6.3" r="2.8"/><circle cx="18.3" cy="6.3" r="2.8"/><circle cx="5.7" cy="17.7" r="2.8"/><circle cx="18.3" cy="17.7" r="2.8"/><path d="M7.7 8.3l2.2 2.2M16.3 8.3l-2.2 2.2M7.7 15.7l2.2-2.2M16.3 15.7l-2.2-2.2"/><rect x="9.4" y="9.4" width="5.2" height="5.2" rx="1.6"/>';
P.rondje = P.stoeltjeslift; // beste rondjes: een lift, want ronde pijlen lijken op verversen
P.bewaar = '<path d="M7.6 3.8h8.8a1.6 1.6 0 0 1 1.6 1.6v14.8l-6-4.4-6 4.4V5.4a1.6 1.6 0 0 1 1.6-1.6z"/>'; // een bladwijzer; een ster is altijd een cijfer
P.tandwiel = '<circle cx="12" cy="12" r="2.9"/><path d="M9.7 5.7L10.5 3.0L13.5 3.0L14.3 5.7L14.9 5.9L17.3 4.6L19.4 6.7L18.1 9.1L18.3 9.7L21.0 10.5L21.0 13.5L18.3 14.3L18.1 14.9L19.4 17.3L17.3 19.4L14.9 18.1L14.3 18.3L13.5 21.0L10.5 21.0L9.7 18.3L9.1 18.1L6.7 19.4L4.6 17.3L5.9 14.9L5.7 14.3L3.0 13.5L3.0 10.5L5.7 9.7L5.9 9.1L4.6 6.7L6.7 4.6L9.1 5.9z"/>';
P.meer = '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.6"/>';
P.cadeau = '<path d="M4.8 12v7a1.6 1.6 0 0 0 1.6 1.6h11.2a1.6 1.6 0 0 0 1.6-1.6v-7M3.4 8h17.2v4H3.4zM12 8v12.6M12 8C7.4 8 6.5 3.4 9.2 3.4 11.2 3.4 12 6 12 8zM12 8c4.6 0 5.5-4.6 2.8-4.6C12.8 3.4 12 6 12 8z"/>';
P.wijs = '<path d="M12 2.8v3.4M12 17.8v3.4M2.8 12h3.4M17.8 12h3.4"/><circle cx="12" cy="12" r="6.4"/><path d="M12 12h.01" stroke-width="3.4"/>';
P.beeld = '<rect x="3.4" y="4.6" width="17.2" height="14.8" rx="3"/><path d="M4 16.8l4.7-4.6 3.5 3.4 2.6-2.4 5.4 4.8M15.6 9.2h.01"/>';
P.pijlneer = '<path d="M12 5v14M6.4 13.4L12 19l5.6-5.6"/>';
P.pauze = '<path d="M8.6 5.5v13M15.4 5.5v13"/>';
P.aa = '<path d="M2.6 18.5L7.8 5.5l5.2 13M4.4 14.2h6.8"/><circle cx="17.6" cy="15.2" r="3.4"/><path d="M21 11.6v7"/>';
P.meter = '<path d="M5.2 18.4a8.7 8.7 0 1 1 13.6 0M12 13.4l4-4.4M7 13.2h.01M8.4 9.4h.01M12 7.8h.01"/><circle cx="12" cy="13.6" r="1.2"/>';
P.praatje = '<path d="M5.6 4.5h12.8a2.1 2.1 0 0 1 2.1 2.1v7.6a2.1 2.1 0 0 1-2.1 2.1h-6.2L7.6 20v-3.7h-2a2.1 2.1 0 0 1-2.1-2.1V6.6a2.1 2.1 0 0 1 2.1-2.1zM8 8.8h8M8 12.2h5"/>';
P.bel = '<path d="M6.2 16.6c1-1.2 1.4-2.6 1.4-4.6v-1.6a4.4 4.4 0 0 1 8.8 0V12c0 2 .4 3.4 1.4 4.6zM10.2 19.4a2 2 0 0 0 3.6 0M12 6V4.4"/>';
export const icoon = (n, k = '') => `<svg class="ic ${k}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || P.info}</svg>`;

const beeld = (svg, w, h) => new Promise((ok, mis) => { const i = new Image(w, h); i.onload = () => ok(i); i.onerror = mis; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
const ink = '#33425c';
function speld(naam, bg, fg, rand, vorm, kruis) {
  const s = 26, r = vorm === 'rond' ? 11.5 : 7;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s * 3}" height="${s * 3}" viewBox="0 0 ${s} ${s}"><rect x="1.5" y="1.5" width="${s - 3}" height="${s - 3}" rx="${r}" fill="${bg}" stroke="${rand}" stroke-width="1.6"/><g transform="translate(5.2 5.2) scale(.65)" fill="none" color="${fg}" stroke="${fg}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${P[naam]}</g>${kruis ? `<path d="M4 22L22 4" stroke="#fff" stroke-width="4.4"/><path d="M4 22L22 4" stroke="#c3352b" stroke-width="2.4" stroke-linecap="round"/>` : ''}</svg>`;
}
// witte tekens om zelf in een stip op de kaart te tekenen (js/routebeeld.js)
export const tekens = new Map();
const TEKENS = ['huis', 'bus', 'eten', 'wc', 'hulp', 'winkel', 'ski', 'uitzicht', 'berg', 'gondel', 'kabelbaan', 'kabelspoor', 'stoeltjeslift', 'sleeplift', 'touwlift', 'loopband'];
export async function kaartBeelden(map) {
  const zet = async (id, svg, w, h, o = { pixelRatio: 3 }) => { const i = await beeld(svg, w * 3, h * 3); if (!map.hasImage(id)) map.addImage(id, i, o); };
  const l = [];
  for (const n of ['gondel', 'kabelbaan', 'kabelspoor', 'stoeltjeslift', 'sleeplift', 'touwlift', 'loopband']) {
    l.push(zet('l-' + n + '-dn', speld(n, '#39424f', '#a9b4c4', '#8492a6', 'vak', true), 26, 26)); // dicht, op de donkere kaart
    l.push(zet('l-' + n, speld(n, ink, '#fff', '#fff', 'vak'), 26, 26), zet('l-' + n + '-d', speld(n, '#a3abb8', '#fff', '#fff', 'vak', true), 26, 26));
  }
  const stip = { eten: '#ef7d00', wc: '#5e5ce6', hulp: '#ff3b30', winkel: '#d6409f', ski: '#1f9fd1', bus: BUSKLEUR, uitzicht: '#2a9d4a', camera: '#33425c' };
  for (const [n, k] of Object.entries(stip)) l.push(zet('p-' + n, speld(n, k, '#fff', '#fff', 'rond'), 26, 26));
  l.push(zet('p-top', `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 12 12"><path d="M6 2l4.6 8H1.4z" fill="#33415a" stroke="#fff" stroke-width="1.2"/></svg>`, 12, 12));
  l.push(zet('p-top-n', `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 12 12"><path d="M6 2l4.6 8H1.4z" fill="#d5deeb" stroke="#0b111c" stroke-width="1.2"/></svg>`, 12, 12));
  l.push(zet('pijl', `<svg xmlns="http://www.w3.org/2000/svg" width="42" height="42" viewBox="0 0 14 14"><path d="M4.4 2.8L9.4 7l-5 4.2" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`, 14, 14));
  l.push(zet('rpijl', `<svg xmlns="http://www.w3.org/2000/svg" width="66" height="66" viewBox="0 0 22 22"><path d="M5 3.4L18.4 11 5 18.6 8 11z" fill="#1d1d1f" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`, 22, 22));
  // een vorm per kleur, voor wie rood en groen slecht uit elkaar houdt
  const vorm = { groen: ['#1f9d4d', '<circle cx="9" cy="9" r="6"/>'], blauw: ['#0a6ae0', '<rect x="3.6" y="3.6" width="10.8" height="10.8" rx="1.6"/>'], rood: ['#d3142a', '<path d="M9 2.6l7 12.2H2z"/>'], zwart: ['#1c1c1e', '<path d="M9 1.6L16.4 9 9 16.4 1.6 9z"/>'] };
  for (const [n, [k, p]] of Object.entries(vorm)) l.push(zet('t-' + n, `<svg xmlns="http://www.w3.org/2000/svg" width="54" height="54" viewBox="0 0 18 18"><g fill="${k}" stroke="#fff" stroke-width="1.9" stroke-linejoin="round">${p}</g></svg>`, 18, 18));
  for (const n of TEKENS) if (!tekens.has(n)) l.push(beeld(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 24 24" fill="none" color="#fff" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`, 72, 72).then(i => tekens.set(n, i)));
  await Promise.all(l);
}
