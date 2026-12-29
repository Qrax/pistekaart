// Dagplan: een rij stops wordt een dag met tijden. Zonder scherm of kaart, dus te testen in node.
// stop: { ll, uit?, sec?, m?, pauze } - uit: waar je na de stop verder gaat (onderaan een piste), sec: hoe lang de stop zelf rijdt
import { GB } from './gebied.js';
import { SOORT, TEMPO } from './route.js';
import { hoofdlijn } from './hulp.js';
import { wachtUit } from './lifttijd.js';
const SLUIT = 17 * 3600; // dan gaan de pistes dicht

// het rekenwerk hieronder pauzeert na elk been. ineens: aan een stuk door. inStukjes: met adem ertussen, zodat het scherm blijft bewegen; stop() zegt dat het antwoord niet meer nodig is
export const ineens = g => { let r; do r = g.next(); while (!r.done); return r.value; };
export async function inStukjes(g, stop = () => false) { for (;;) { const t = performance.now(); do { const r = g.next(); if (r.done) return r.value; } while (performance.now() - t < 20); await new Promise(ok => setTimeout(ok)); if (stop()) return; } }
// een piste als stop: je rijdt hem helemaal, en gaat onderaan verder
export const rit = (pd, p) => { const lijn = hoofdlijn(pd, p), e = lijn.at(-1).at(-1); return { uit: [e[0], e[1], p.dal], sec: p.len / (TEMPO[p.kleur] || 3.5), m: p.len, daal: p.top - p.dal, lijn, piste: p }; };

// een been van stop naar stop; lukt het niet, dan zeggen we waarom en rekenen we door met de route die er wel zou zijn
function been(net, van, naar, o, t) {
  let r = net.zoek(van.ll, naar.ll, { ...o, thuisVan: van.thuis, thuisNaar: naar.thuis }, t); if (r) return { r, fout: null };
  r = net.zoek(van.ll, naar.ll, { ...o, thuisVan: van.thuis, thuisNaar: naar.thuis }, null); if (r) return { r, fout: 'laat' };
  r = net.zoekDicht(van.ll, naar.ll, o); return r ? { r, fout: 'dicht' } : { r: null, fout: 'geen' };
}
export const reken = (...a) => ineens(rekenen(...a));
export function* rekenen(net, stops, o, t0) {
  const tijden = [{ aan: t0, weg: t0 + (stops[0]?.sec || 0) * (o.tempo || 1) }], benen = []; let t = tijden[0].weg, fout = null, m = stops[0]?.m || 0, daal = 0, liften = 0, bussen = 0, ski = t; // ski: tot wanneer je op de berg bent, de bus en het lopen daarna mogen later
  for (let i = 1; i < stops.length; i++) {
    const v = stops[i - 1], b = been(net, { ll: v.uit || v.ll, thuis: v.thuis }, stops[i], o, t); b.start = t; benen.push(b);
    if (b.fout && !fout) fout = { i, soort: b.fout }; if (b.r) { ski = b.r.dorp ? b.r.skiEind ? t + b.r.skiEind : ski : t + b.r.sec; t += b.r.sec; m += b.r.m; daal += b.r.daal || 0; liften += b.r.liften; bussen += b.r.bussen || 0; } if (stops[i].sec) ski = t + stops[i].sec * (o.tempo || 1);
    const aan = t; t += (stops[i].sec || 0) * (o.tempo || 1) + (i < stops.length - 1 ? (stops[i].pauze || 0) * 60 : 0); m += stops[i].m || 0; daal += stops[i].daal || 0; tijden.push({ aan, weg: t }); yield;
  }
  if (!fout && liften && ski > SLUIT) fout = { i: stops.length - 1, soort: 'laat' };
  return { benen, tijden, eind: t, m, daal, liften, bussen, fout };
}
// past het nog als je d seconden later vertrekt, met tien minuten over bij elke lift? basis: de benen van het plan zelf; valt daar een bus uit en moet je lopen, dan past het niet
export function* lukken(net, stops, o, t0, basis) {
  let t = t0 + (stops[0].sec || 0) * (o.tempo || 1), liften = 0, ski = t; const benen = [];
  for (let i = 1; i < stops.length; i++) {
    const v = stops[i - 1], r = net.zoek(v.uit || v.ll, stops[i].ll, { ...o, marge: 600, ruim: true, thuisVan: v.thuis, thuisNaar: stops[i].thuis }, t); if (!r) return false; benen.push(r); liften += r.liften; const b = basis?.[i - 1]; if (b?.bussen && !r.bussen && r.loop > b.loop + 400) return false;
    ski = r.dorp ? r.skiEind ? t + r.skiEind : ski : t + r.sec; if (stops[i].sec) ski = t + r.sec + stops[i].sec * (o.tempo || 1);
    t += r.sec + (stops[i].sec || 0) * (o.tempo || 1) + (i < stops.length - 1 ? (stops[i].pauze || 0) * 60 : 0); yield;
  }
  return (!liften || ski <= SLUIT) && benen;
}
const lukt = (...a) => ineens(lukken(...a));
export const speling = (...a) => ineens(spelen(...a));
export function* spelen(net, stops, o, t0) { // minuten die je kunt verliezen, hoogstens vier uur
  const basis = stops.length > 1 && (yield* lukken(net, stops, o, t0)); if (!basis) return 0; let a = 0, b = 240; if (yield* lukken(net, stops, o, t0 + b * 60, basis)) return b;
  while (b - a > 5) { const c = (a + b) / 2; (yield* lukken(net, stops, o, t0 + c * 60, basis)) ? a = c : b = c; } return Math.floor(a / 5) * 5;
}
// welke tussenstop kun je het best overslaan als het niet past
export function overslaan(net, stops, o, t0) {
  let best = null; for (let i = 1; i < stops.length - 1; i++) { const l = stops.filter((_, j) => j !== i); if (!lukt(net, l, o, t0)) continue; const e = reken(net, l, o, t0).eind; if (!best || e > best.e) best = { i, e }; }
  return best?.i ?? null;
}
export const lijnen = u => u.benen.flatMap(b => b.r ? b.r.stappen : []);
export const heeftVlak = u => lijnen(u).filter(x => x.s === SOORT.PISTE).reduce((a, x) => a + (x.vlak || 0), 0);

// eigen tempo uit je bijgehouden dagen: hoeveel langer of korter je over een piste doet dan de standaard, en hoe lang je bij een lift wacht. rij: per lift die dag [lift, seconden wachten]
export function tempoUit(dagen) {
  let echt = 0, model = 0; for (const d of dagen) if (d.tp) { echt += d.tp[0]; model += d.tp[1]; }
  if (model < 900) return null; const k = Math.max(.5, Math.min(3, (echt + 600) / (model + 600))), w = wachtUit(dagen.map(d => d.rij));
  return { tempo: +k.toFixed(2), wacht: w?.wacht ?? null, ...(w ? { wachtLift: w.lift, wachtN: w.n } : {}) };
}
// een plan als stukje tekst in een link; thuis gaat zonder plek mee
const b64 = { uit: s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), in: s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))) };
export const naarLink = p => b64.uit(JSON.stringify([1, p.naam, p.dag, p.start, p.max, p.stops.map(s => s.thuis ? [0, s.pauze || 0] : [s.t, s.id ?? -1, s.n, +s.ll[0].toFixed(5), +s.ll[1].toFixed(5), Math.round(s.ll[2] || 0), s.pauze || 0])]));
const bestaat = d => { const t = new Date(d + 'T12:00Z'); return !isNaN(t) && t.toISOString().startsWith(d); }; // 2026-13-45 en 30 februari niet
export function uitLink(t) {
  try {
    const [v, naam, dag, start, max, st] = JSON.parse(b64.in(t)); if (v !== 1 || !/^\d{4}-\d\d-\d\d$/.test(dag) || !bestaat(dag) || !Array.isArray(st) || st.length < 2 || st.length > 16) return null;
    const ok = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi, stops = st.map(s => s[0] === 0 ? { thuis: 1, n: 'Thuis', pauze: ok(s[1], 0, 300) ? s[1] : 0 } : ['p', 'l', 'lb', 'q', 'x'].includes(s[0]) && ok(s[3], GB.server[0], GB.server[2]) && ok(s[4], GB.server[1], GB.server[3]) ? { t: s[0], id: Number.isInteger(s[1]) && s[1] >= 0 ? s[1] : null, n: String(s[2]).slice(0, 60), ll: s[5] > 0 && ok(s[5], 1, 4000) ? [s[3], s[4], s[5]] : [s[3], s[4]], pauze: ok(s[6], 0, 300) ? s[6] : 0 } : null);
    return stops.includes(null) ? null : { naam: String(naam).slice(0, 60), dag, start: ok(start, 0, 1440) ? start : 570, max: ok(max, 1, 3) ? max : 3, stops };
  } catch { return null; }
}
