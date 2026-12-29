// Beste rondjes: welke lift met welke afdaling geeft de meeste tijd op de piste voor je tijd in de lift en de rij.
// Alleen rekenwerk, geen scherm en geen internet, zodat test/rondje.test.mjs het los kan nakijken. Het scherm staat in rondjescherm.js.
import { SOORT } from './route.js';

const SLEEP = ['sleeplift', 'touwlift'], NIET = ['loopband', 'touwlift'];
export const LIFT_MIN = 400, DAAL_MIN = 120, GOED_MIN = 90; // korter is een oefenweide, geen rondje: meter lift, meter omlaag, seconden op de piste
export const SLEEPTELT = 1.5;                               // een minuut sleeplift weegt op een snowboard als anderhalve minuut
const MIJD = 1; /* zie extra() in sterren.js: overslaan zit daarboven, een slechte piste eronder */
const STRAF = 1.5, WISSEL = 25, KLIM = 4, BIJLIFT = 240;    // STRAF: vlak en lopen tellen zwaarder dan ze duren; WISSEL: niet om de honderd meter een andere piste; BIJLIFT: zo ver mag een tweede lift hooguit zijn

// Hoeveel seconden van een stuk echt rijden is, en hoeveel vlak of lopen. Een breed veld telt naar hoeveel je daalt: anders loont heen en weer steken
function weeg(e, sec, o) {
  if (e[2] === SOORT.LOPEN) return { goed: 0, vlak: 0, loop: sec, m: 0, vm: 0 };
  const vm = Math.min(e[6], e[4]), vlak = Math.min(sec, (vm / (o.bord ? 1.3 : 2.4) + e[7] * (o.bord ? 9 : 6)) * (o.tempo || 1)), rijd = sec - vlak;
  return { goed: e[2] === SOORT.VLAK ? rijd * Math.min(1, e[5] * 5 / Math.max(1, e[4])) : rijd, vlak, loop: 0, m: e[4], vm };
}
// de kosten van een lift, uitgesplitst. Hoe lang je wacht zegt route.js: dat rekenen we hier niet nog eens uit
export function liftDeel(net, e, o, t = null) { const q = net.kosten(e, t, o); if (!q) return null; const rit = net.liften[e[3]].min * 60; return { sec: q.sec, rit, wacht: q.wacht ?? Math.max(0, q.sec - rit) }; }

/* De mooiste afdaling naar knoop `doel`: het langst echt rijden, met straf voor vlak, lopen en steeds wisselen van piste. Een zoeker per doel, want alles wat je onderweg
   uitrekent geldt voor elke start. Geeft van(knoop) -> rij randen of null. Alleen omlaag, op een klein stukje lopen of een bultje in de piste na, dus het houdt vanzelf op */
export function afdaler(net, o, doel) {
  const memo = new Map(), laag = net.h[doel] - 6, N = net.pistes.length + 2;
  // toestand: knoop, de piste waar je op zit (0 = geen) en of je net liep. Waarde: [score, rand, volgende toestand]
  const buren = (k, p, liep) => {
    const uit = []; for (const ri of net.uit[k]) {
      const e = net.r[ri], v = e[1], s = e[2]; if (s === SOORT.LIFT || s === SOORT.BUS || net.h[v] < laag) continue; const op = net.h[v] - net.h[k];
      if (s === SOORT.LOPEN && (liep || op > KLIM && v !== doel)) continue; if (s === SOORT.VLAK && op >= 0 && !(v === doel && op <= KLIM)) continue;
      const pid = net.pisteVan(e), q = net.kosten(e, null, o, pid != null && pid + 1 === p); if (!q || s === SOORT.PISTE && net.pistes[pid].soort === 'park') continue; const st = pid != null && o.ster?.(pid) || 0; if (st >= MIJD) continue;
      const w = weeg(e, q.sec, o), np = pid == null ? p : pid + 1; uit.push({ ri, v, w: w.goed - STRAF * (w.loop + (o.bord ? w.vlak : w.vlak * .3)) - (p && np !== p ? WISSEL : 0) - e[4] * st, t: (v * N + np) * 2 + (s === SOORT.LOPEN ? 1 : 0) });
    } return uit;
  };
  const los = (k, p, liep) => { // diepte eerst, zonder recursie: een afdaling kan honderden stukjes lang zijn
    const begin = (k * N + p) * 2 + (liep ? 1 : 0); if (memo.has(begin)) return begin; const st = [{ t: begin, l: buren(k, p, liep), i: 0, b: null }]; memo.set(begin, null);
    while (st.length) {
      const f = st.at(-1); if (f.i >= f.l.length) { memo.set(f.t, f.b); st.pop(); continue; }
      const x = f.l[f.i]; if (x.v === doel) { f.i++; if (!f.b || x.w > f.b[0]) f.b = [x.w, x.ri, -1]; continue; }
      const m = memo.get(x.t); if (m === undefined) { memo.set(x.t, null); const kn = Math.floor(x.t / 2 / N); st.push({ t: x.t, l: buren(kn, Math.floor(x.t / 2) % N, x.t & 1), i: 0, b: null }); continue; }
      f.i++; if (m && (!f.b || x.w + m[0] > f.b[0])) f.b = [x.w + m[0], x.ri, x.t];
    } return begin;
  };
  return k => { if (k === doel) return []; let t = los(k, 0, 0); if (!memo.get(t)) return null; const l = [], gezien = new Set([k]); while (t >= 0) { const m = memo.get(t), v = net.r[m[1]][1]; if (gezien.has(v)) return null; gezien.add(v); l.push(m[1]); t = m[2]; } return l; };
}

// alles wat je zonder lift binnen `max` seconden vanaf een knoop haalt: knoop -> { sec, pad }
function vlakbij(net, k0, o, max) {
  const b = new Map([[k0, { sec: 0, pad: [] }]]), rij = [[0, k0]]; while (rij.length) {
    let i = 0; for (let j = 1; j < rij.length; j++) if (rij[j][0] < rij[i][0]) i = j; const [c, k] = rij.splice(i, 1)[0]; if (c > b.get(k).sec) continue;
    for (const ri of net.uit[k]) { const e = net.r[ri]; if (e[2] === SOORT.LIFT || e[2] === SOORT.BUS) continue; const q = net.kosten(e, null, o), p = net.pisteVan(e); if (!q || p != null && (o.ster?.(p) || 0) >= MIJD) continue; const s = c + q.sec; if (s <= max && !(b.get(e[1])?.sec <= s)) { b.set(e[1], { sec: s, pad: [...b.get(k).pad, ri] }); rij.push([s, e[1]]); } }
  } return b;
}

/* Tel een rondje op. pad: rijtje randen, begint met de lift. Geeft { lift: seconden in de lift, wacht, goed: seconden echt rijden, vlak, loop, m, vm: meters vlak, daal, sec, keer }.
   keer = hoeveel seconden rijden je krijgt per seconde lift, rij, lopen en (op een snowboard) vlak */
export function tel(net, pad, o) {
  const u = { lift: 0, wacht: 0, goed: 0, vlak: 0, loop: 0, m: 0, vm: 0, loopM: 0, daal: 0, sec: 0, liften: [], pistes: new Map() }; let zwaar = 0, vorig = null;
  for (const ri of pad) {
    const e = net.r[ri]; if (e[2] === SOORT.LIFT) { const d = liftDeel(net, e, o); if (!d) return null; u.lift += d.rit; u.wacht += d.wacht; u.sec += d.sec; u.liften.push(e[3]); zwaar += d.rit * (o.bord && SLEEP.includes(net.liften[e[3]].soort) ? SLEEPTELT : 1) + d.wacht; vorig = null; continue; }
    const p = net.pisteVan(e), q = net.kosten(e, null, o, p != null && p === vorig); if (!q) return null; vorig = p; const w = weeg(e, q.sec, o);
    u.sec += q.sec; u.goed += w.goed; u.vlak += w.vlak; u.loop += w.loop; u.m += w.m; u.vm += w.vm; u.daal += Math.max(0, e[5]); if (e[2] === SOORT.LOPEN) u.loopM += e[4]; if (p != null) u.pistes.set(p, (u.pistes.get(p) || 0) + e[4]);
  }
  u.keer = u.goed / Math.max(60, zwaar + u.loop + (o.bord ? u.vlak : 0)); return u;
}

/* Het beste rondje per lift, voor alle liften die mogen. x = { o: opties van de routeplanner (max, bord, geenSleep, tempo, wacht, lift(), piste(), alleenOpen), bekend: alleen liften waarvan de stand bekend is }.
   Met pauzes ertussen, voor inStukjes in plan.js. Geeft [{ id: lift, pad, van: knoop, ...tel }], beste eerst */
export function* zoekRondjes(net, { o: opt, bekend = false }) {
  const o = { ...opt, streng: true, geenBus: true, geenSleep: false }, mag = e => { const l = net.liften[e[3]], st = o.lift?.(l.id); return e[8] < e[9] && l.len >= LIFT_MIN && !NIET.includes(l.soort) && !(opt.geenSleep && SLEEP.includes(l.soort)) && !(o.alleenOpen && bekend && st?.s !== 'o') && !!net.kosten(e, null, o); };
  const liften = []; net.r.forEach((e, i) => { if (e[2] === SOORT.LIFT && mag(e)) liften.push(i); }); const bijK = new Map(); for (const i of liften) { const k = net.r[i][0]; bijK.set(k, [...(bijK.get(k) || []), i]); }
  const uit = []; for (const i of liften) {
    yield; const e = net.r[i], af = afdaler(net, o, e[0]); let best = null;
    const keur = pad => { const u = pad && tel(net, pad, o); if (!u || u.daal < DAAL_MIN || u.goed < GOED_MIN || u.liften.length > 1 && best && u.keer < best.keer * 1.05) return; if (!best || u.keer > best.keer) best = { ...u, pad }; };
    { const a = af(e[1]); if (a) keur([i, ...a]); }
    // een tweede lift die boven zo ongeveer begint waar de eerste eindigt, en dan in een keer helemaal naar beneden
    for (const [k, q] of vlakbij(net, e[1], o, BIJLIFT)) for (const j of bijK.get(k) || []) if (j !== i && net.r[j][1] !== e[0]) { const a = af(net.r[j][1]); if (a) keur([i, ...q.pad, j, ...a]); }
    if (best) uit.push({ ...best, id: e[3], van: e[0] });
  }
  return dubbelWeg(uit.sort((a, b) => b.keer - a.keer));
}
// twee liften naast elkaar met dezelfde afdaling: alleen de beste blijft staan
function dubbelWeg(l) {
  const uit = []; for (const r of l) { const mijn = r.pad.length, zelfde = uit.some(q => { const s = new Set(q.pistes.keys()); let g = 0; for (const [p, m] of r.pistes) if (s.has(p)) g += Math.min(m, q.pistes.get(p)); return g > .85 * r.m && g > .85 * q.m; }); if (mijn && !zelfde) uit.push(r); } return uit;
}

// het rondje als stappen, zoals een route: voor de kaart en de lijst
export function stappen(net, r, o) { const n = net.k.length, plek = net.k[r.van], t = []; t[n] = r.sec; return net.bouw(plek, plek, { k: r.van, m: 0, sec: 0 }, r.pad, r.van, t, null, { ...o, streng: true }); }
// hoe vaak je nog kunt instappen voor de lift sluit, met de rij erbij
export const nogKeer = (r, aan, tot) => tot == null ? null : Math.max(0, Math.floor((tot - aan - r.wacht) / r.sec) + 1);
export const minuten = s => Math.max(1, Math.round(s / 60));
// "8 min boarden op 5 min lift en wachten": de rit met de rij erbij, en dat staat er dan ook
export const zin = (goed, lift, wacht, doe) => `${minuten(goed)} min ${doe} op ${minuten(lift + wacht)} min lift${wacht >= 30 ? ' en wachten' : ''}`;
export const keer = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');

/* Jouw dag: per liftrit de afdaling die erna kwam. u komt uit verwerk() in dag.js: delen en wachten (per liftrit, zelfde volgorde).
   Geeft { af, lift, wacht, keer, per: [{ lift, n, af, rit, wacht, keer }], beste: { i, lift, af, rit, wacht, keer, pistes, t0 } } of null */
export function dagRatio(u) {
  const ritten = []; let nu = null, k = 0; (u?.delen || []).forEach((x, i) => { if (x.soort === 'lift') { nu = { i, lift: x.lift, rit: x.t1 - x.t0, wacht: (Array.isArray(u.wachten) && +u.wachten[k++]) || 0, af: 0, m: 0, pistes: [], t0: x.t0 }; ritten.push(nu); } else if (x.soort === 'af' && nu) { nu.af += x.sec; nu.m += x.m; nu.pistes.push(...(x.pistes || []).filter(p => !nu.pistes.includes(p))); } });
  if (!ritten.length) return null; const som = f => ritten.reduce((a, r) => a + f(r), 0), k_ = (af, l) => af / Math.max(60, l), per = new Map();
  for (const r of ritten) { r.keer = k_(r.af, r.rit + r.wacht); const p = per.get(r.lift) || { lift: r.lift, n: 0, af: 0, rit: 0, wacht: 0 }; p.n++; p.af += r.af; p.rit += r.rit; p.wacht += r.wacht; per.set(r.lift, p); }
  const af = u.sec ?? som(r => r.af), lift = som(r => r.rit), wacht = som(r => r.wacht), goed = ritten.filter(r => r.af >= GOED_MIN && r.rit >= 90);
  return { af, lift, wacht, keer: k_(af, lift + wacht), per: [...per.values()].map(p => ({ ...p, keer: k_(p.af, p.rit + p.wacht) })).sort((a, b) => b.keer - a.keer), beste: goed.length ? goed.reduce((a, b) => b.keer > a.keer ? b : a) : null };
}
