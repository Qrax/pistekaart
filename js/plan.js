// Dagplan: een rij stops wordt een dag met tijden. Zonder scherm of kaart, dus te testen in node.
// stop: { ll, uit?, sec?, m?, pauze } - uit: waar je na de stop verder gaat (onderaan een piste), sec: hoe lang de stop zelf rijdt
import { SOORT } from './route.js';
const SLUIT = 17 * 3600; // dan gaan de pistes dicht

// een been van stop naar stop; lukt het niet, dan zeggen we waarom en rekenen we door met de route die er wel zou zijn
function been(net, van, naar, o, t) {
  let r = net.zoek(van, naar, o, t); if (r) return { r, fout: null };
  r = net.zoek(van, naar, o, null); if (r) return { r, fout: 'laat' };
  r = net.zoek(van, naar, { ...o, alleenOpen: false }, null); return r ? { r, fout: 'dicht' } : { r: null, fout: 'geen' };
}
export function reken(net, stops, o, t0) {
  const tijden = [{ aan: t0, weg: t0 + (stops[0]?.sec || 0) * (o.tempo || 1) }], benen = []; let t = tijden[0].weg, fout = null, m = stops[0]?.m || 0, daal = 0, liften = 0;
  for (let i = 1; i < stops.length; i++) {
    const v = stops[i - 1], b = been(net, v.uit || v.ll, stops[i].ll, o, t); b.start = t; benen.push(b);
    if (b.fout && !fout) fout = { i, soort: b.fout }; if (b.r) { t += b.r.sec; m += b.r.m; daal += b.r.daal || 0; liften += b.r.liften; }
    const aan = t; t += (stops[i].sec || 0) * (o.tempo || 1) + (i < stops.length - 1 ? (stops[i].pauze || 0) * 60 : 0); m += stops[i].m || 0; daal += stops[i].daal || 0; tijden.push({ aan, weg: t });
  }
  if (!fout && liften && t > SLUIT) fout = { i: stops.length - 1, soort: 'laat' };
  return { benen, tijden, eind: t, m, daal, liften, fout };
}
// past het nog als je d seconden later vertrekt, met tien minuten over bij elke lift?
function lukt(net, stops, o, t0) {
  let t = t0 + (stops[0].sec || 0) * (o.tempo || 1), liften = 0;
  for (let i = 1; i < stops.length; i++) {
    const v = stops[i - 1], r = net.zoek(v.uit || v.ll, stops[i].ll, { ...o, marge: 600 }, t); if (!r) return false; liften += r.liften;
    t += r.sec + (stops[i].sec || 0) * (o.tempo || 1) + (i < stops.length - 1 ? (stops[i].pauze || 0) * 60 : 0);
  }
  return !liften || t <= SLUIT;
}
export function speling(net, stops, o, t0) { // minuten die je kunt verliezen, hoogstens vier uur
  if (stops.length < 2 || !lukt(net, stops, o, t0)) return 0; let a = 0, b = 240; if (lukt(net, stops, o, t0 + b * 60)) return b;
  while (b - a > 5) { const c = (a + b) / 2; lukt(net, stops, o, t0 + c * 60) ? a = c : b = c; } return Math.floor(a / 5) * 5;
}
// welke tussenstop kun je het best overslaan als het niet past
export function overslaan(net, stops, o, t0) {
  let best = null; for (let i = 1; i < stops.length - 1; i++) { const l = stops.filter((_, j) => j !== i); if (!lukt(net, l, o, t0)) continue; const e = reken(net, l, o, t0).eind; if (!best || e > best.e) best = { i, e }; }
  return best?.i ?? null;
}
export const lijnen = u => u.benen.flatMap(b => b.r ? b.r.stappen : []);
export const heeftVlak = u => lijnen(u).filter(x => x.s === SOORT.PISTE).reduce((a, x) => a + (x.vlak || 0), 0);

// eigen tempo uit je bijgehouden dagen: hoeveel langer of korter je over een piste doet dan de standaard, en hoe lang je bij een lift wacht
export function tempoUit(dagen) {
  let echt = 0, model = 0; const w = []; for (const d of dagen) if (d.tp) { echt += d.tp[0]; model += d.tp[1]; w.push(...(d.w || [])); }
  if (model < 900) return null; const k = Math.max(.5, Math.min(3, (echt + 600) / (model + 600))); w.sort((a, b) => a - b);
  return { tempo: +k.toFixed(2), wacht: w.length >= 3 ? Math.round(Math.min(1200, w[Math.floor(w.length / 2)] + 45)) : null };
}
// een plan als stukje tekst in een link; thuis gaat zonder plek mee
const b64 = { uit: s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), in: s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))) };
export const naarLink = p => b64.uit(JSON.stringify([1, p.naam, p.dag, p.start, p.max, p.stops.map(s => s.thuis ? [0, s.pauze || 0] : [s.t, s.id ?? -1, s.n, +s.ll[0].toFixed(5), +s.ll[1].toFixed(5), Math.round(s.ll[2] || 0), s.pauze || 0])]));
export function uitLink(t) {
  try {
    const [v, naam, dag, start, max, st] = JSON.parse(b64.in(t)); if (v !== 1 || !/^\d{4}-\d\d-\d\d$/.test(dag) || !Array.isArray(st) || st.length < 2 || st.length > 16) return null;
    const ok = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi, stops = st.map(s => s[0] === 0 ? { thuis: 1, n: 'Thuis', pauze: ok(s[1], 0, 300) ? s[1] : 0 } : ['p', 'l', 'lb', 'q', 'x'].includes(s[0]) && ok(s[3], 6.4, 7.1) && ok(s[4], 46, 46.5) ? { t: s[0], id: Number.isInteger(s[1]) && s[1] >= 0 ? s[1] : null, n: String(s[2]).slice(0, 60), ll: s[5] > 0 && ok(s[5], 1, 4000) ? [s[3], s[4], s[5]] : [s[3], s[4]], pauze: ok(s[6], 0, 300) ? s[6] : 0 } : null);
    return stops.includes(null) ? null : { naam: String(naam).slice(0, 60), dag, start: ok(start, 0, 1440) ? start : 570, max: ok(max, 1, 3) ? max : 3, stops };
  } catch { return null; }
}
