// Wat voor piste is het en hoe ligt hij er waarschijnlijk bij. Alleen rekenwerk, geen scherm, zodat test/sneeuw.test.mjs erbij kan.
// Een schatting komt uit weer, hoogte, zon en helling. Ontbreekt het weer, dan is er geen schatting: nooit iets verzinnen.
import { getal, meters } from './hulp.js';
import { GB } from './gebied.js';
import { zonStand as zonReken } from './zon.js';

export const MELD = [['goed', 'Goed'], ['hobbelig', 'Hobbelig'], ['ijzig', 'IJzig'], ['papperig', 'Papperig'], ['druk', 'Druk'], ['dun', 'Dun']], MELDNAAM = Object.fromEntries(MELD);
export const MELD_OUD = 4 * 3600e3; // een halve skidag
export const TOESTAND = { goed: 'Goed', hard: 'Hard', ijzig: 'Hard, kans op ijs', vers: 'Verse sneeuw', zacht: 'Zacht', papperig: 'Papperig', hobbelig: 'Hobbelig' };

// ---------- zon: waar staat hij, en komt hij boven de bergen uit
const RAD = Math.PI / 180;
const zonOnthoud = new Map();
export function zonStand(ms, lat = GB.midden[1], lon = GB.midden[0]) { // [richting, hoogte] in graden
  let z = zonOnthoud.get(ms); if (!z) { if (zonOnthoud.size > 2000) zonOnthoud.clear(); zonOnthoud.set(ms, z = zonReken(ms, lat, lon)); } return z;
}
// hoe recht de zon op een stuk piste schijnt, 0 tot 1. d = [hoogte, richting omlaag, helling, horizon van 80 tot 280 graden]
export function zonOp(d, [az, h]) {
  if (h <= 0) return 0; const x = (az - 80) / 10, i = Math.floor(x), H = j => d[3].charCodeAt(j) - 48, berg = x < 0 || x >= 20 ? 8 : H(i) + (H(i + 1) - H(i)) * (x - i); if (h < berg) return 0;
  const s = d[2] * RAD, a = h * RAD; return Math.max(0, Math.cos(s) * Math.sin(a) + (d[1] == null ? 0 : Math.sin(s) * Math.cos(a) * Math.cos((az - d[1]) * RAD)));
}
// Franse tijd: 'JJJJ-MM-DD' en uur naar milliseconden
const FR = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }), verschil = new Map();
export function tijdMs(dag, uur) { let v = verschil.get(dag); const m = Date.parse(dag + 'T12:00Z'); if (v == null) verschil.set(dag, v = (+FR.format(m) - 12) * 3600e3); return m + (uur - 12) * 3600e3 - v; }
// van wanneer tot wanneer ligt minstens twee derde van de piste in de zon; null = geen zon. Gaten korter dan 40 minuten tellen niet
export function zonUren(r, dag) {
  const l = []; let v = null; for (let u = 7; u <= 20; u += 1 / 6) { const z = zonStand(tijdMs(dag, u)); if (r.d.filter(d => zonOp(d, z) > .03).length < 2) continue; if (v && u - v[1] < .7) v[1] = u; else l.push(v = [u, u]); }
  const lang = l.filter(x => x[1] - x[0] >= .45); return lang.length ? lang.reduce((a, b) => b[1] - b[0] > a[1] - a[0] ? b : a) : null;
}

// ---------- weer op de hoogte van de piste, tussen de lage en de hoge plek waarvoor het weer is opgehaald
const LAAG = GB.weer[0][2], HOOG = GB.weer[1][2], NODIG = ['temperature_2m', 'snowfall', 'rain', 'cloud_cover'];
export function weerBij(weer, dag, uur, h) {
  const [a, b] = weer.d, k = `${dag}T${String(uur).padStart(2, '0')}:00`, i = (a.i_ ||= new Map(a.h.time.map((t, j) => [t, j]))).get(k); if (i == null || NODIG.some(n => a.h[n]?.[i] == null || b.h[n]?.[i] == null)) return null;
  const f = Math.max(-.4, Math.min(1.3, (h - LAAG) / (HOOG - LAAG))), m = n => a.h[n][i] + (b.h[n][i] - a.h[n][i]) * f; const T = m('temperature_2m'), nat = Math.max(0, m('rain')) + Math.max(0, m('snowfall')) / .7, sn = Math.max(0, Math.min(1, 1.5 - T)); // of het als sneeuw of regen valt hangt af van de temperatuur op deze hoogte
  return { T, sneeuw: nat * .7 * sn, regen: nat * (1 - sn), wolk: Math.max(0, Math.min(100, m('cloud_cover'))), i };
}
export const dagErbij = (dag, n) => new Date(Date.parse(dag + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10);

// een derde van de piste op een dag en uur. Dooi = graden boven nul keer uren, met de zon als extra warmte
function stuk(weer, d, dag, uur) {
  const gis = dagErbij(dag, -1), W = (g, u) => weerBij(weer, g, u, d[0]), warm = (g, u, w) => w.T + 9 * zonOp(d, zonStand(tijdMs(g, u + .5))) * (1 - .8 * w.wolk / 100); let dooi = 0, dooiGis = 0, regen = 0, regenNu = 0, nacht = 99, vers = 0;
  for (let u = 9; u < 24; u++) { const w = W(gis, u); if (!w) return null; dooiGis += u < 18 ? Math.max(0, warm(gis, u, w)) : 0; regen += w.regen; if (u >= 16) vers += w.sneeuw; if (u >= 20) nacht = Math.min(nacht, w.T - (w.wolk < 40 ? 2 : 0)); }
  for (let u = 0; u <= uur; u++) { const w = W(dag, u); if (!w) return null; vers += w.sneeuw; if (u < 8) { nacht = Math.min(nacht, w.T - (w.wolk < 40 ? 2 : 0)); regen += w.regen; } else if (u < uur) dooi += Math.max(0, warm(dag, u, w)); if (u >= uur - 1) regenNu += w.regen; }
  const nu = W(dag, uur), nat = dooiGis > 8 || regen > 1, vorst = nacht <= -1; let k;
  if (regenNu > .4 || dooi > 20) k = 'papperig'; else if (dooi > 7) k = 'zacht'; else if (vers >= 5) k = 'vers'; else if (nat && vorst) k = regen > 1 ? 'ijzig' : 'hard'; else if (nat) k = 'zacht'; else k = 'goed';
  return { k, T: nu.T, dooi, dooiGis, regen, regenNu, nacht, vers, nat, vorst, zon: zonOp(d, zonStand(tijdMs(dag, uur + .5))) * (1 - nu.wolk / 100) };
}
/* De schatting voor een piste. p = uit pistes.json, r = uit soort.json, weer = S.weer, druk = skiers per uur op deze piste (of null).
   Geeft null als er geen weer is voor dit tijdstip. Anders { k, tekst, waarom: [..], hobbels: 0 geen, 1 kans, 2 grote kans, delen }. */
export function schat({ p, r, weer, dag, uur, druk = null }) {
  if (!r || !weer?.d || weer.d.length < 2) return null; const s = r.d.map(d => stuk(weer, d, dag, uur)); if (s.includes(null)) return null;
  const [boven, mid, onder] = s, los = p.ongeprep || r.g === 0, k0 = mid.k, som = f => s.reduce((a, x) => a + f(x), 0) / 3, vers = som(x => x.vers), steil = p.steil || 0; let h = 0;
  // hobbels: losse sneeuw wordt in de loop van de dag tot bulten gereden, het meest waar het steil en druk is
  if (uur >= 11) h = (vers >= 12 ? 2 : vers >= 5 ? 1 : 0) + ({ zacht: 1, papperig: 2 }[k0] || 0) + (steil >= 38 ? 1 : steil < 20 ? -1 : 0) + (druk > 900 ? 1 : 0) + (uur >= 14 ? 1 : 0) - (['hard', 'ijzig'].includes(k0) ? 1 : 0); if (los) h = Math.max(h + 2, r.u ? 4 : 3);
  const hobbels = h >= 4 ? 2 : h >= 3 ? 1 : 0, k = los && k0 === 'goed' ? 'hobbelig' : k0, naam = x => TOESTAND[x];
  const graad = x => String(Math.round(x.T) || 0).replace('-', '−') + '°', reden = x => x.regenNu > .4 ? 'regen' : x.k === 'papperig' || x.k === 'zacht' ? x.dooi > 7 ? x.zon > .15 ? 'zon op de helling' : `dooi, ${graad(x)}` : 'geen nachtvorst na de dooi' : x.k === 'ijzig' ? 'regen die in de nacht bevroor' : x.k === 'hard' ? 'overdag dooi, daarna nachtvorst' : x.k === 'vers' ? `${getal(x.vers)} cm nieuwe sneeuw` : Math.round(x.T) > 0 ? `nog nauwelijks dooi, ${graad(x)}` : `koud, ${graad(x)}`;
  const twee = !los && boven.k !== onder.k && p.top - p.dal > 200, tekst = twee ? `${naam(boven.k)} boven, ${naam(onder.k).toLowerCase()} onderin` : naam(k), waarom = twee ? [`boven: ${reden(boven)}`, `onderin: ${reden(onder)}`] : k === 'hobbelig' ? [] : [reden(mid)];
  if (los) waarom.push('wordt niet geprepareerd'); if (vers >= 2 && ![boven.k, mid.k, onder.k].includes('vers')) waarom.push(`${getal(vers)} cm nieuwe sneeuw`); if (hobbels && !los) { const e = [steil >= 38 && 'een steil stuk', druk > 900 && 'veel mensen uit de lift'].filter(Boolean); if (e.length) waarom.push(`${e.join(' en ')}, dus eerder hobbels`); }
  return { k, tekst, waarom, hobbels, delen: s };
}
export const hobbelTekst = h => h === 2 ? 'grote kans op hobbels' : h ? 'kans op hobbels' : '';

// welke tijdstippen laat je zien: overdag nu en vanmiddag, na sluitingstijd morgen
export function momenten(dag, uur) {
  if (uur < 9) return [['Vanochtend', dag, 10], ['Vanmiddag', dag, 14]]; if (uur < 13) return [['Nu', dag, Math.floor(uur)], ['Vanmiddag', dag, 14]]; if (uur < 17) return [['Nu', dag, Math.floor(uur)]];
  const m = dagErbij(dag, 1); return [['Morgenochtend', m, 10], ['Morgenmiddag', m, 14]];
}

// ---------- meldingen van mensen gaan boven een meting, en een meting boven de schatting
// een piste heet in een melding naar zijn begin en zijn middelste punt: nummers en namen veranderen met een nieuwe kaart, de plek niet
export const sleutelVan = (p, wegen) => { const f = q => `${q[0].toFixed(4)},${q[1].toFixed(4)}`, c = (p.w || []).flatMap(i => wegen[i].c); return c.length > 1 ? `${f(c[0])}>${f(c[c.length >> 1])}` : null; };
// soort.json hoort bij een versie van pistes.json; klopt de lengte niet, dan is het van een andere piste en gebruiken we het niet
export const hoort = (p, r) => r && r.m === p.len ? r : null;
export const telt = (m, nu) => m.s?.length && nu - m.t < MELD_OUD && m.t <= nu + 120e3;
/* meting is er nu nog niet: later kan de bewegingssensor in Mijn dag { k: 'hobbelig' | 'goed', t } per piste leveren, dan hoort hij hier. */
export function oordeel({ meldingen = [], meting = null, schatting = null, nu }) {
  const l = meldingen.filter(m => telt(m, nu)).sort((a, b) => b.t - a.t); if (l.length) return { bron: 'melding', k: l[0].s.find(x => x !== 'druk') || 'druk', l };
  if (meting && nu - meting.t < MELD_OUD) return { bron: 'meting', k: meting.k, t: meting.t }; return schatting ? { bron: 'schatting', k: schatting.k, hobbels: schatting.hobbels } : null;
}

// ---------- wat voor piste
const WAAR = f => f < .34 ? 'bovenin' : f < .67 ? 'halverwege' : 'onderin';
export const zinTijd = u => { const m = Math.round(u * 6) * 10; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
export function soort(p, r, dag) { // { zin, rijen: [[naam, waarde]] }
  const z = p.prof, n = z.length, stap = p.len / Math.max(1, n - 1), gem = (p.top - p.dal) / Math.max(1, p.len) * 100, rijen = [], w = Math.max(1, Math.round(50 / stap)); let best = 0, waar = 0, vlak = [0, 0, 0];
  for (let i = 0; i + w < n; i++) { const h = (z[i] - z[i + w]) / w; if (h > best) { best = h; waar = (i + w / 2) / (n - 1); } } for (let i = 0; i < n - 1; i++) if ((z[i] - z[i + 1]) / stap < .045) vlak[Math.min(2, Math.floor((i + .5) / (n - 1) * 3))] += stap;
  const lang = p.len < 500 ? 'korte' : p.len > 2000 ? 'lange' : '', st = gem < 12 && p.steil < 28 ? 'rustige' : gem >= 27 || p.steil >= 55 ? 'steile' : gem >= 19 || p.steil >= 40 ? 'vrij steile' : '', bos = r?.b, bn = r?.w === 'weg' ? 'over een weg' : bos >= 60 ? 'door het bos' : bos < 12 ? 'op open terrein' : '';
  let zin = [lang, st].filter(Boolean).join(', '); zin = `${zin ? zin + ' ' : ''}${p.soort === 'verbinding' ? 'verbinding' : p.soort === 'park' ? 'funpark' : 'piste'}${bn ? ' ' + bn : ''}`; zin = zin[0].toUpperCase() + zin.slice(1) + '.'; if (zin === 'Piste.') zin = '';
  if (p.steil >= 20 && n > 5) rijen.push(['Steilste stuk', WAAR(waar)]); if (p.vlak >= 80) { const i = vlak.indexOf(Math.max(...vlak)); rijen.push(['Vlak voor een snowboard', `${meters(p.vlak)}${vlak[i] > .6 * (vlak[0] + vlak[1] + vlak[2]) ? ', vooral ' + ['bovenin', 'halverwege', 'onderin'][i] : ''}`]); }
  if (r) {
    if (typeof r.w === 'number') rijen.push(['Breedte', r.w >= 50 ? 'heel breed' : r.w >= 25 ? `breed, rond ${r.w} m` : `${r.w < 15 ? 'smal' : 'gewoon'}, rond ${r.w} m`]); else if (r.w === 'weg') rijen.push(['Breedte', 'smal, loopt over een weg']);
    if (p.len >= 400) rijen.push(['Bochten', r.s >= 2 ? `${r.s} haarspeldbochten` : r.k >= 260 ? 'veel' : r.k >= 130 ? 'gewoon' : 'weinig, vrij recht']); if (bos != null) rijen.push(['Omgeving', bos >= 60 ? 'bos' : bos >= 12 ? 'deels bos, deels open' : 'open']);
    const u = zonUren(r, dag); rijen.push(['Zon deze week', u ? `${zinTijd(u[0])} tot ${zinTijd(u[1])}` : 'bijna niet']); if (r.g === 1) rijen.push(['Prepareren', 'normaal wel, volgens OpenStreetMap']);
  }
  if (p.ongeprep || r?.g === 0) rijen.push(['Prepareren', 'nee, volgens OpenStreetMap']);
  return { zin, rijen };
}
// wat het station zelf over de sneeuw meldt: per zone, nooit per piste
const BIJ = { 'Châtel': 'chatel', Avoriaz: 'avoriaz-1800', Montriond: 'montriond', Morzine: 'morzine', 'Champéry': 'champery', 'Les Crosets - Champoussin': 'val-dilliez-les-crosets-champoussin', Morgins: 'morgins', Abondance: 'abondance' }, WOORD = { wet: 'natte sneeuw', humide: 'natte sneeuw', hard: 'harde sneeuw', dure: 'harde sneeuw', fraiche: 'verse sneeuw', fresh: 'verse sneeuw', powder: 'poedersneeuw', poudreuse: 'poedersneeuw', soft: 'zachte sneeuw', douce: 'zachte sneeuw', spring: 'voorjaarssneeuw', 'de printemps': 'voorjaarssneeuw', icy: 'ijzige sneeuw', frozen: 'ijzige sneeuw', 'verglacée': 'ijzige sneeuw', croutee: 'sneeuw met een korst', 'croutée': 'sneeuw met een korst' };
export function stationSneeuw(stand, p) { // alleen een stand van vandaag en een woord dat we kennen
  if (!stand?.vanVandaag) return null; const v = stand.data.s[BIJ[p.station]], m = (p.top + p.dal) / 2, l = (v?.w || []).filter(w => w.hoogte && WOORD[(w.soort || '').toLowerCase()]).sort((a, b) => Math.abs(a.hoogte - m) - Math.abs(b.hoogte - m)); return l.length && Math.abs(l[0].hoogte - m) < 700 ? { woord: WOORD[l[0].soort.toLowerCase()], hoogte: l[0].hoogte } : null;
}
// hoeveel skiers per uur krijgt deze piste ongeveer: wat de open liften bovenaan brengen, verdeeld over de pistes die daar beginnen
const PERUUR = { gondel: 2000, kabelbaan: 900, stoeltjeslift: 1900, sleeplift: 800, touwlift: 400, loopband: 600 };
export function drukte(id, soorten, pistes, liften, open) {
  const r = soorten[id]; if (!r?.l.length) return null; soorten.per_ ||= Object.entries(soorten).reduce((m, [i, x]) => { if (x?.l && pistes[i]?.naam) for (const l of x.l) m.set(l, (m.get(l) || 0) + 1); return m; }, new Map());
  let t = 0; for (const l of r.l) if (open(l)) t += (+liften[l].perUur || PERUUR[liften[l].soort] || 1000) * .5 / Math.max(1, soorten.per_.get(l) || 1); return Math.round(t); // liften draaien zelden vol: de helft
}
