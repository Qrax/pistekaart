// Rekenwerk voor de pagina Vandaag, na sluitingstijd Morgen: wat staat er in het weerbericht, welke verbinding is dicht, welke lift is je eerste.
// Zonder scherm, dus te testen. Wat er niet is, is null; het scherm laat dat dan weg of zegt het.
import { WC, norm } from './hulp.js';
import { dagErbij } from './sneeuw.js';
import { zonDag, wolkSoort } from './zon.js';
import { afstand, SOORT } from './route.js';
import { ineens } from './plan.js';

export const AVOND = 17 * 3600, VAN = 6 * 3600, TOT = 10.5 * 3600; // vanaf wanneer het over morgen gaat, en tussen welke tijden hij vanzelf opent
export const welkeDag = (vandaag, sec, wil) => { const morgen = wil === 'morgen' || sec >= AVOND; return { morgen, dag: morgen ? dagErbij(vandaag, 1) : vandaag }; };

// Mag de pagina nu vanzelf open? wacht = nu even niet, maar straks misschien wel (er staat iets in beeld); nee = deze keer niet
export function magOpen({ aan, sec, dag, laatst, eerste, link, tour, loopt, bezet, bezig }) {
  if (!aan || laatst === dag || sec < VAN || sec >= TOT || eerste || link || loopt || bezig) return 'nee'; return tour || bezet ? 'wacht' : 'ja';
}

// ---------- weer
const VERS = 6 * 3600e3, KORT = { zon: 'zon', zonwolk: 'half bewolkt', wolk: 'bewolkt', mist: 'mist', regen: 'regen', vlok: 'sneeuw' }, DAGUUR = [9, 16]; // van de eerste tot de laatste lift
const woord = c => { const [ic, n] = WC(c); return n === 'Onweer' ? 'onweer' : KORT[ic]; }, groot = t => t[0].toUpperCase() + t.slice(1);
const vaakst = l => { const n = {}; for (const x of l) n[x] = (n[x] || 0) + 1; return Object.keys(n).sort((a, b) => n[b] - n[a])[0]; };
/* de dag in een paar woorden, uit de woorden per uur. Een los uurtje ertussen telt niet; wisselt het vaker, dan alleen ochtend en middag */
export function verloop(uren) { // [[uur, woord], ...]
  if (!uren.length) return null; const w = uren.map(u => u[1]); for (let i = 1; i < w.length - 1; i++) if (w[i - 1] === w[i + 1]) w[i] = w[i - 1];
  const stuk = []; w.forEach((x, i) => { if (stuk.at(-1)?.x !== x) stuk.push({ x, u: uren[i][0] }); }); const s = stuk[0].x;
  if (stuk.length === 1) return { zin: uren.length > 5 ? `De hele dag ${s}` : `${groot(s)} tot het eind van de dag`, soort: s };
  if (stuk.length === 2) return { zin: `${groot(s)}, vanaf ${stuk[1].u} uur ${stuk[1].x}`, soort: vaakst(w) };
  const v = w.filter((_, i) => uren[i][0] < 13), n = w.filter((_, i) => uren[i][0] >= 13), a = v.length && vaakst(v), b = vaakst(n.length ? n : w); return { zin: a && a !== b ? `’s Ochtends vooral ${a}, ’s middags ${b}` : `Vooral ${b}, met wisselingen`, soort: vaakst(w) };
}
/* het weer van een hele dag in een teken. Het bericht zelf geeft het slechtste uur, dus een uurtje mist 's nachts maakte van een zonnige dag een dag mist. Droog: wat er tijdens het skien het vaakst is */
export function dagCode(h, dag, code) {
  if (code >= 51) return code; const l = h.weather_code.filter((c, i) => c != null && h.time[i].startsWith(dag) && +h.time[i].slice(11, 13) >= DAGUUR[0] && +h.time[i].slice(11, 13) <= DAGUUR[1]), k = vaakst(l.map(c => WC(c)[0]));
  return l.find(c => WC(c)[0] === k) ?? code;
}
/* weer = zoals app.js het bewaart: { t, d: [dal, boven] }, elk { h: per uur, d: per dag }. uur = waar de temperatuur over gaat, vanaf = vanaf welk uur de rest van de dag telt (0 voor morgen). [lon, lat] voor de zon.
   Geeft null als dat uur niet in het bericht staat. Sneeuw bij een uur is wat er in het uur ervoor viel, dus de nacht loopt van 18 tot en met 8 */
export function weerVan(weer, dag, uur, nu, ll, vanaf = uur) {
  const d = weer?.d; if (!d || d.length < 2) return null; const [dal, boven] = d.map(q => q.h), op = (g, u) => boven.time.indexOf(`${g}T${String(u).padStart(2, '0')}:00`), i = op(dag, uur); if (i < 0 || boven.temperature_2m[i] == null) return null;
  const tussen = (a, z) => Array.from({ length: Math.max(0, z - a + 1) }, (_, k) => a + k).map(u => [u, op(dag, u)]).filter(([, k]) => k >= 0 && boven.weather_code[k] != null), overdag = tussen(Math.max(vanaf, DAGUUR[0]), DAGUUR[1]);
  const van = op(dagErbij(dag, -1), 18), tot = op(dag, 8), nacht = van >= 0 && tot >= 0 ? boven.snowfall.slice(van, tot + 1) : null, cm = nacht && !nacht.includes(null) ? nacht.reduce((a, b) => a + b, 0) : null;
  return { t: weer.t, oud: nu - weer.t > VERS, code: boven.weather_code[i], naam: WC(boven.weather_code[i])[1], wolk: boven.cloud_cover?.[i] ?? null, sneeuwt: boven.snowfall[i] >= .1, boven: Math.round(boven.temperature_2m[i]) || 0, dal: Math.round(dal.temperature_2m[i]) || 0, vlagen: Math.round(boven.wind_gusts_10m[i]),
    top: overdag.length ? Math.round(Math.max(...overdag.map(([, k]) => boven.wind_gusts_10m[k]))) : null, nacht: cm, verloop: verloop(overdag.map(([u, k]) => [u, woord(boven.weather_code[k])])), zon: zonTot(dag, vanaf, ll, u => { const k = op(dag, u); return k < 0 ? null : boven.cloud_cover?.[k]; }) };
}
/* is het donker op dat uur? En het teken en de naam erbij: 's nachts geen zon maar een maan */
export function isNacht(dag, min, [lon, lat]) { const z = zonDag(dag, lat, lon); return min < z.op || min > z.onder; }
export const weerTeken = (code, nacht) => nacht && code <= 2 ? ['maan', code ? 'Licht bewolkt' : 'Helder'] : WC(code);
/* wat het knopje op de kaart zegt: het teken en de temperatuur boven. Is er geen bericht, of een van meer dan een dag oud, dan null: liever niets dan een oud getal */
export function weerKnop(weer, dag, uur, nu, ll) { const w = nu - (weer?.t || 0) > 24 * 3600e3 ? null : weerVan(weer, dag, uur, nu, ll); if (!w) return null; const [ic, naam] = weerTeken(w.code, isNacht(dag, uur * 60 + 30, ll)); return { ic, naam, graad: w.boven }; }
/* tot hoe laat de zon schijnt: tot de laatste onbewolkte uren van de dag, en nooit langer dan tot zonsondergang. De bergen tellen niet mee, dat zegt het scherm erbij.
   { tot: minuten of null, onder: minuten, soort: 'heel' tot zonsondergang | 'deel' daarna wolken | 'geen' | 'op' de zon is al onder | 'onbekend' geen bewolking in het bericht } */
export function zonTot(dag, uur, [lon, lat], wolk) {
  const z = zonDag(dag, lat, lon), onder = Math.round(z.onder), a = Math.max(uur, Math.ceil(z.op / 60)), e = Math.floor(z.onder / 60); if (uur * 60 >= z.onder) return { tot: null, onder, soort: 'op' };
  let tot = null, dicht = 0; for (let u = a; u <= e; u++) { const s = wolkSoort(wolk(u)); if (s === 'onbekend') return { tot: null, onder, soort: 'onbekend' }; if (s !== 'dicht') { tot = u; dicht = 0; } else dicht++; }
  if (tot == null) return { tot: null, onder, soort: 'geen' }; return dicht ? { tot: Math.min(onder, (tot + 1) * 60), onder, soort: 'deel' } : { tot: onder, onder, soort: 'heel' };
}

// ---------- verbindingen tussen de gebieden. Dezelfde staat vaak bij allebei de stations, en soms met een 'via': dicht is hij pas als alles op die weg dicht is
const kaal = s => norm(s).replace(/^(?:le|la|les) /, ''), NIET = /navette|domaine|^portes du soleil$/i;
export function dichteVerbindingen(d, thuis) {
  const m = new Map(); for (const v of Object.values(d?.s || {})) for (const i of v.i) {
    if (i[3] !== 'v' || NIET.test(i[1])) continue; const n = i[1].replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+via\s.*$/i, '').trim(), l = n.split(/\s+[-/]\s+/), [a, b] = (l.length === 2 ? l : n.split(/-(?=\p{L}+(?:[- ]\p{L}+)*$)/u)).map(s => s?.trim()); if (!a || !b) continue;
    const k = kaal(a) + '|' + kaal(b), q = m.get(k) || { a: groot(a), b: groot(b), k, s: [], van: v.n }; q.s.push(i[4]); m.set(k, q);
  }
  const dicht = q => q.s.every(s => s === 'd'), uit = []; for (const q of m.values()) {
    if (!dicht(q)) continue; const om = m.get(q.k.split('|').reverse().join('|')); if (om && dicht(om) && uit.some(x => x.k === om.k)) continue; uit.push({ k: q.k, naam: om && !dicht(om) ? `van ${q.a} naar ${q.b}` : `${q.a} - ${q.b}`, thuis: !!thuis && kaal(q.a + ' ' + q.b).includes(kaal(thuis)) });
  }
  return uit.sort((a, b) => b.thuis - a.thuis).map(q => q.naam);
}

// ---------- van huis naar de eerste lift: de lift waar je het eerst bent zonder onderweg al een andere te nemen. mag(id) = die lift draait
const ECHT = ['gondel', 'kabelbaan', 'kabelspoor', 'stoeltjeslift'];
export const eersteLift = (...a) => ineens(eersteLiften(...a));
export function* eersteLiften(net, liften, ll, o, t0, { mag = () => true, snel = [] } = {}) { // met tussenpozen, voor het scherm
  const voet = l => [...l.c[0].slice(0, 2), l.h0], l = liften.filter(q => q.naam && !q.weg && ECHT.includes(q.soort) && q.len >= 700 && mag(q.id)).map(q => ({ q, d: afstand(ll, q.c[0]) })).sort((a, b) => a.d - b.d), k = new Set([...l.slice(0, 8), ...l.filter(x => snel.includes(x.q.naam))].map(x => x.q));
  let best = null; for (const q of k) { yield; const r = net.zoek(ll, voet(q), { ...o, thuisVan: true }, t0); if (!r || r.liften || r.stappen.some(x => x.s === SOORT.PISTE && x.m > 100) || best && best.r.sec <= r.sec) continue; best = { lift: q, r, t: t0 }; }
  if (!best) return null; yield; const b = net.voorBus(ll, voet(best.lift), { ...o, thuisVan: true }, t0, best.r); return { ...best, ...(b ? { r: b.r, t: b.t, laatste: b.laatste } : {}), bus: (b?.r || best.r).stappen.find(x => x.bus)?.bus || null, ll: voet(best.lift), wacht: !!b };
}
// ---------- hoe laat je uiterlijk weg moet uit een plek om nog thuis te komen. Alleen als er een lift of bus voor nodig is
export function uiterlijkUit(net, plek, thuis, o, t0) {
  const p = { ...o, thuisNaar: true }, r = net.zoek(plek, thuis, p, t0); if (!r || !r.liften && !r.bussen) return null; const u = net.uiterlijk(plek, thuis, p, t0); return u && u > t0 ? { t: u, bus: !!r.bussen, lift: !!r.liften } : null;
}
// wie is er al boven: een plek van het laatste uur, in het gebied, en niet in het dorp of bij jouw huis (daar slapen de anderen ook)
export const opBerg = (leden, ik, nu, thuis, { binnen, dorp }) => leden.filter(m => m.id !== ik && m.plek && nu - m.plek.t < 3600e3 && binnen(m.plek.ll) && !dorp(m.plek.ll) && !(thuis && afstand(thuis, m.plek.ll) < 300)).sort((a, b) => b.plek.t - a.plek.t);
