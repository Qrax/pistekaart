// Hoe een route of dagplan op de kaart staat: bus, lift, piste en lopen hebben elk een eigen lijn, een stop heeft zijn nummer in de stip,
// en een kleine legenda zegt wat wat is. De lagen zelf staan in kaart.js (route-...), de kleur van de bus in hulp.js.
import { SOORT } from './route.js';
import { BUSKLEUR, KLEUR, hoofdlijn } from './hulp.js';
import { tekens } from './iconen.js';

const fc = f => ({ type: 'FeatureCollection', features: f }), punt = (c, p) => ({ type: 'Feature', properties: p, geometry: { type: 'Point', coordinates: c } });
export const LIFTKLEUR = '#33425c', THUISKLEUR = '#5e5ce6', PUNTKLEUR = '#55555c';
// vlak pisteveld telt als piste: je rijdt er gewoon
const soort = s => s.s === SOORT.VLAK ? SOORT.PISTE : s.s;

// ---------- de lijnen
// Over een breed pisteveld rekent route.js in rechte lijnen van rand tot rand. Zo getekend lijkt het of je door het bos gaat: volg daar de lijn van de piste zelf
const KX = 77000, KY = 111180, ver = (a, b) => Math.hypot((b[0] - a[0]) * KX, (b[1] - a[1]) * KY), lengte = c => c.reduce((m, q, i) => i ? m + ver(c[i - 1], q) : 0, 0);
const lijnen = new WeakMap(), lijnenVan = pd => { let l = lijnen.get(pd); if (!l) lijnen.set(pd, l = pd.pistes.map(p => { if (p.weg) return null; const st = hoofdlijn(pd, p), c = st.flat(); if (c.length < 2) return null; const x = c.map(q => q[0]), y = c.map(q => q[1]); return { l: [c, ...(st.length > 1 ? st : [])], v: [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] }; })); return l; };
function langs(p, a, b, max, recht, om = 1.7) { // het stuk van deze piste van a naar b, naar beneden
  const mx = max / KX, my = max / KY; if (!p || [a, b].some(q => q[0] < p.v[0] - mx || q[0] > p.v[2] + mx || q[1] < p.v[1] - my || q[1] > p.v[3] + my)) return null; let beste = null;
  for (const l of p.l) {
    const bij = q => l.reduce((m, c, k) => { const d = ver(q, c); return d < m.d ? { d, k } : m; }, { d: max, k: -1 }), u = bij(a), v = bij(b); if (u.k < 0 || v.k <= u.k) continue;
    const c = l.slice(u.k, v.k + 1), m = u.d + lengte(c) + v.d; if (m <= recht * om + 120 && (!beste || m < beste.m) && !c.some((q, k) => k && ver(c[k - 1], q) > 250)) beste = { m, c };
  }
  return beste;
}
const klaar = new WeakMap(); // per lijn een keer: een plan wordt vaak opnieuw getekend
export function overPiste(pd, s) {
  let c = klaar.get(s.c); if (!c) klaar.set(s.c, c = volg(pd, s)); return c;
}
function volg(pd, s) {
  if (soort(s) !== SOORT.PISTE || !s.c.some((q, i) => i && ver(s.c[i - 1], q) > 70)) return s.c; const L = lijnenVan(pd), uit = [s.c[0]];
  for (let i = 1; i < s.c.length; i++) {
    const a = s.c[i - 1], b = s.c[i], recht = ver(a, b); let q = null;
    if (recht > 70) q = langs(L[s.ref], a, b, 160, recht, 2.6) || L.reduce((m, p) => { const n = langs(p, a, b, 90, recht); return n && (!m || n.m < m.m) ? n : m; }, null);
    if (q) uit.push(...q.c); uit.push(b);
  }
  return uit;
}
// Wat van de route te zien is. Bij Mijn dag gaat hij weg, want daar gaat het om je eigen spoor. Kies je iets anders op de kaart, dan gaat de waas even weg
const LAGEN = ['route-rand', 'route', 'route-kleur', 'route-loop-rand', 'route-loop', 'route-bus-rand', 'route-bus', 'route-bus-streep', 'route-lift-rand', 'route-lift', 'route-lift-blok', 'route-pijl', 'route-naam', 'route-lift-t'];
const Z = { route: false, anders: new Set(), dag: false, stap: 0 }, zet = (map, l, aan) => { if (map.getLayer(l)) map.setLayoutProperty(l, 'visibility', aan ? 'visible' : 'none'); };
function zicht(map) { zet(map, 'route-waas', Z.route && !Z.anders.size && !Z.dag); for (const l of LAGEN) zet(map, l, Z.route && !Z.dag); }
// wie: wat je buiten de route om bekijkt, zoals een piste of een buslijn
export function waasWeg(map, wie, aan) { if (Z.anders.has(wie) === aan) return; if (aan) Z.anders.add(wie); else Z.anders.delete(wie); zicht(map); }
export function zetKeuze(map, f) { map.getSource('keuze').setData(fc(f)); waasWeg(map, 'keuze', !!f.length); }
export function routeBijDag(map, dag) { if (Z.dag !== dag) { Z.dag = dag; zicht(map); } }
// onderweg: wat je gehad hebt wordt dun en licht, zodat je ziet waar je nog heen moet
export function routeStap(map, n) {
  if (Z.stap === n) return; Z.stap = n;
  for (const l of LAGEN) { const s = map.getLayer(l)?.type === 'symbol', oud = l === 'route-rand' ? .55 : l === 'route-loop-rand' ? .92 : 1; for (const q of s ? ['icon-opacity', 'text-opacity'] : ['line-opacity']) map.setPaintProperty(l, q, n ? ['case', ['<', ['get', 'i'], n], s ? 0 : oud * .28, oud] : oud); }
}
// zet de stappen van een route of plan op de kaart en werkt de legenda bij; de enige plek die de bron 'route' vult.
// Een stuk met de bus heeft `bus` (nummer in lijnen van bus.json) en `halte` en `uit` (nummers in haltes), om er op te kunnen tikken: laag route-bus
const naamEnKleur = (D, s) => {
  if (s.s === SOORT.LIFT) { const n = D.liften[s.ref]?.naam; return n ? { n } : {}; } if (soort(s) !== SOORT.PISTE) return {};
  const p = typeof s.ref === 'number' ? D.pd.pistes[s.ref] : null, v = p ? null : D.pd.vlakken?.[+String(s.ref ?? '').slice(1)]; return { k: p?.kleur || v?.k || 'geen', ...(p?.naam ? { n: p.naam } : {}) };
};
export function tekenStappen(map, D, stappen) {
  routeStap(map, 0); Z.route = !!stappen.length; zicht(map);
  map.getSource('route').setData(fc(stappen.map((s, i) => ({ type: 'Feature', properties: { s: soort(s), i, ...naamEnKleur(D, s), ...(s.s === SOORT.LIFT ? { t: D.liften[s.ref]?.soort || 'gondel' } : {}), ...(s.bus ? { bus: s.bus.l, halte: s.bus.vanH, uit: s.bus.uitH } : {}) }, geometry: { type: 'LineString', coordinates: overPiste(D.pd, s) } }))));
  legenda(stappen);
}

// ---------- de legenda: alleen wat in deze route voorkomt
const streep = { [SOORT.BUS]: `<path d="M3 6h28" stroke="#fff" stroke-width="10"/><path d="M3 6h28" stroke="${BUSKLEUR}" stroke-width="7"/><path d="M4 6h26" stroke="#fff" stroke-width="1.8" stroke-dasharray="5 4" stroke-linecap="butt"/>`, [SOORT.LIFT]: '<path d="M3 6h28" stroke="#fff" stroke-width="9"/><path d="M3 6h28" stroke="#10233d" stroke-width="6"/><path d="M4 6h26" stroke="#ffcc00" stroke-width="2.6" stroke-dasharray="2.6 4" stroke-linecap="butt"/>',
  [SOORT.PISTE]: `<path d="M5 6h24" stroke="#5c4a00" stroke-width="10.5"/><path d="M5 6h24" stroke="#ffcc00" stroke-width="9"/><path d="M5 6h24" stroke="${KLEUR.blauw}" stroke-width="3.2"/>`, [SOORT.LOPEN]: '<path d="M4 6h26" stroke="#fff" stroke-width="8"/><path d="M4 6h26.2" stroke="#10233d" stroke-width="4.6" stroke-dasharray="0 6.5"/>' };
const NAAM = [[SOORT.BUS, 'Bus'], [SOORT.LIFT, 'Lift'], [SOORT.PISTE, 'Piste'], [SOORT.LOPEN, 'Lopen']];
// een paar meter piste of lopen bij een lift is geen eigen regel waard
export const inRoute = stappen => NAAM.filter(([n]) => stappen.reduce((m, s) => m + (soort(s) === n ? lengte(s.c) : 0), 0) > 60);
export const legendaHtml = stappen => { const l = inRoute(stappen); return l.length < 2 ? '' : l.map(([s, n]) => `<span><svg viewBox="0 0 34 12" aria-hidden="true">${streep[s]}</svg>${n}</span>`).join(''); };
// #legenda staat achteraan in #boven, dus onder de knoppen bovenin. stijl.css laat hem alleen zien als er een route is en het blad weg is of laag staat (body.blad-laag)
function legenda(stappen) {
  let e = document.querySelector('#legenda'); const h = legendaHtml(stappen);
  if (!e) { if (!h) return; e = document.createElement('div'); e.id = 'legenda'; e.className = 'glas'; e.setAttribute('role', 'note'); e.setAttribute('aria-label', 'Uitleg bij de route'); document.querySelector('#boven').append(e); }
  if (e.innerHTML !== h) e.innerHTML = h; e.hidden = !h;
}

// ---------- de punten: wat merk() in app.js krijgt. Een punt met `d` wordt een stip met iets erin: { t: tekst, i: teken, k: kleur }
const lijnnaam = b => b.lijn.replace(/^(Lijn|Trein) /, '');
export const busMerken = stappen => stappen.filter(s => s.s === SOORT.BUS).flatMap(s => {
  const n = s.bus ? lijnnaam(s.bus) : '', kort = n.length <= 10; return [{ ll: s.c[0], n: s.bus ? (kort ? '' : n + ': ') + s.bus.van : 'Skibus', d: { i: 'bus', t: kort ? n : '', k: BUSKLEUR }, r: 1 }, { ll: s.c.at(-1), n: s.bus ? 'Uit bij ' + s.bus.uit : '', d: { hol: true, k: BUSKLEUR }, r: 2 }];
});
// l: [{ ll, n, thuis, nr, soort, k }] in de volgorde van het plan; soort is een lift, eten of een andere plek met een eigen teken
export const stopMerken = l => l.map(s => ({ ll: s.ll, n: s.n, r: 0, d: s.thuis ? { i: 'huis', t: '', k: THUISKLEUR } : { i: s.teken || null, t: String(s.nr), k: s.k || PUNTKLEUR } }));

// stippen die op dit zoomniveau over elkaar zouden vallen, worden samen een pil met elk zijn eigen vakje
const H = 24, breed = d => d.hol ? 14 : d.i && d.t ? 28 + d.t.length * 8.4 : d.t.length > 2 ? 10 + d.t.length * 8.4 : H, pil = l => l.reduce((a, d) => a + breed(d), 0);
const zelfde = (a, b) => a.i === b.i && a.t === b.t && a.k === b.k && !a.hol === !b.hol;
export function samen(l, naarPx, f = 1, vast = []) {
  const g = l.filter(m => !m.d.hol).map(m => ({ xy: naarPx(m.ll), ll: m.ll, d: [m.d], n: [m.n], r: m.r, w: breed(m.d) }));
  for (let klaar = false; !klaar;) {
    klaar = true;
    for (let i = 0; i < g.length && klaar; i++) for (let j = i + 1; j < g.length; j++) {
      const a = g[i], b = g[j]; if (Math.abs(a.xy[0] - b.xy[0]) > ((a.w + b.w) / 2 + 3) * f || Math.abs(a.xy[1] - b.xy[1]) > (H + 3) * f) continue;
      const p = a.d.length, q = b.d.length, m = (u, v) => (u * p + v * q) / (p + q); a.xy = a.xy.map((v, k) => m(v, b.xy[k])); a.ll = [m(a.ll[0], b.ll[0]), m(a.ll[1], b.ll[1])];
      for (const d of b.d) if (!a.d.some(e => zelfde(e, d))) a.d.push(d); for (const n of b.n) if (!a.n.includes(n)) a.n.push(n); a.r = Math.min(a.r, b.r); a.w = Math.min(pil(a.d), 110); g.splice(j, 1); klaar = false; break;
    }
  }
  // waar je uitstapt is een open rondje, en alleen als er plaats voor is, ook naast de gewone punten (vast)
  const p = vast.map(naarPx);
  for (const m of l.filter(m => m.d.hol)) { const xy = naarPx(m.ll); if (!g.some(a => Math.abs(a.xy[0] - xy[0]) < (a.w / 2 + 9) * f && Math.abs(a.xy[1] - xy[1]) < (H / 2 + 9) * f) && !p.some(q => Math.hypot(q[0] - xy[0], q[1] - xy[1]) < 22 * f)) g.push({ xy, ll: m.ll, d: [m.d], n: [m.n], r: m.r, w: 14 }); }
  return g.map(a => ({ ll: a.ll, d: korter(a.d), n: a.n.length === 1 ? a.n[0] : '', r: a.r }));
}
// te veel in een pil: van en tot, met de bus en thuis er nog bij
function korter(d) {
  if (d.length < 5) return d; const nr = d.filter(q => +q.t && q.i !== 'bus').map(q => +q.t).sort((a, b) => a - b), rest = d.filter(q => !(+q.t && q.i !== 'bus')).slice(0, 2); if (nr.length < 3) return d.slice(0, 4);
  return [...rest, { i: null, t: nr.at(-1) - nr[0] === nr.length - 1 ? `${nr[0]}-${nr.at(-1)}` : nr.length + ' stops', k: PUNTKLEUR }];
}

// tekent zo'n stip of pil en geeft de naam van het beeld
function beeldVan(map, d, f) {
  const id = 'stop-' + f + d.map(q => [q.i, q.t, q.k, q.hol ? 1 : 0].join('.')).join('|'); if (map.hasImage(id)) return id;
  const R = 3, S = 3 * f, rand = 2.5, w = pil(d), h = d[0].hol ? 14 : H, c = document.createElement('canvas'), m = rand + 2.5; c.width = Math.ceil((w + 2 * m) * S); c.height = Math.ceil((h + 2 * m) * S); const g = c.getContext('2d'); g.scale(S, S); g.translate(m, m);
  const vorm = o => { const r = h / 2 + o; g.beginPath(); g.arc(h / 2, h / 2, r, Math.PI / 2, Math.PI * 1.5); g.arc(w - h / 2, h / 2, r, -Math.PI / 2, Math.PI / 2); g.closePath(); }; // geen roundRect: dat kent een oudere iPhone niet
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 2.4 * S; g.shadowOffsetY = .6 * S; g.fillStyle = '#fff'; vorm(rand); g.fill(); g.shadowColor = 'transparent';
  if (d[0].hol) { g.lineWidth = 4.4; g.strokeStyle = d[0].k; g.beginPath(); g.arc(7, 7, 4.8, 0, 7); g.stroke(); } else {
    g.save(); vorm(0); g.clip(); let x = 0; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '700 14.5px -apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif';
    for (const q of d) {
      const b = breed(q), n = q.i && tekens.get(q.i); g.fillStyle = q.k; g.fillRect(x, 0, b, h); if (x) { g.fillStyle = '#fff'; g.fillRect(x - .8, 0, 1.6, h); }
      if (n) g.drawImage(n, x + (q.t ? 5 : (b - 17) / 2), 3.5, 17, 17); if (q.t) { g.fillStyle = '#fff'; g.fillText(q.t, n ? x + 21.5 + (b - 21.5 - 5) / 2 : x + b / 2, 17.2); } x += b;
    }
    g.restore();
  }
  map.addImage(id, g.getImageData(0, 0, c.width, c.height), { pixelRatio: R }); return id;
}

// ---------- samen op de kaart: gewone punten zoals ze waren, stops en haltes als stip met iets erin
export function maakPunten(map) {
  let gewoon = [], stops = [], was = '';
  const maat = () => Math.min(1.3, Math.max(1, +document.documentElement.style.getPropertyValue('--g') || 1)), stand = () => [Math.round(map.getZoom() * 5), Math.round(map.getBearing() / 8), Math.round(map.getPitch() / 8), maat()].join();
  const teken = () => {
    was = stand(); const f = maat(), s = 512 * 2 ** map.getZoom(), b = -map.getBearing() * Math.PI / 180, plat = Math.cos(map.getPitch() * Math.PI / 180);
    const px = ([lo, la]) => { const x = (lo + 180) / 360 * s, r = la * Math.PI / 180, y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * s; return [x * Math.cos(b) - y * Math.sin(b), (x * Math.sin(b) + y * Math.cos(b)) * plat]; };
    map.getSource('punten').setData(fc([...gewoon, ...samen(stops, px, f, gewoon.map(q => q.geometry.coordinates)).map(q => punt(q.ll, { n: q.n, b: beeldVan(map, q.d, f), r: q.r, w: Math.min(4, Math.round(pil(q.d) / 24)) }))]));
  };
  const bij = () => { if (stops.length && stand() !== was) teken(); }; map.on('zoom', bij); map.on('moveend', bij); addEventListener('letters', () => stops.length && teken());
  return l => { gewoon = l.filter(m => !m.d).map(m => punt(m.ll, { n: m.n, k: m.k })); stops = l.filter(m => m.d); teken(); };
}
