// Routeplanner over pistes en liften, en met metBus() ook over straat en met de bus. Geen DOM en geen kaart, zodat hij los te testen is.
import { GB } from './gebied.js';
import { vandaag } from './bus.js';
const KX = 111320 * Math.cos(GB.midden[1] * Math.PI / 180), KY = 111180;
export const afstand = (a, b) => Math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY);
const RANG = { groen: 0, blauw: 1, rood: 2, zwart: 3, vrij: 4 }, KORT = 60;
export const TEMPO = { groen: 4, blauw: 5.5, rood: 5.5, zwart: 4, vrij: 3 };       // meter per seconde, met stops erin
export const WACHT = 180;                                                          // rij en instappen
export const SOORT = { PISTE: 0, LIFT: 1, LOPEN: 2, VLAK: 3, BUS: 4 };

export class Net {
  constructor(net, pd, liften) {
    this.k = net.k; this.h = net.h; this.r = net.r; this.pistes = pd.pistes; this.wegen = pd.wegen; this.vlakken = pd.vlakken; this.liften = liften;
    this.uit = Array.from({ length: net.k.length }, () => []);
    net.r.forEach((e, i) => this.uit[e[0]].push(i));
    // per wegdeel de randen erop, om een gps-punt midden op een piste te kunnen plaatsen
    this.opWeg = new Map();
    net.r.forEach((e, i) => { if (e[2] === 0 && e[8] < e[9]) { if (!this.opWeg.has(e[3])) this.opWeg.set(e[3], []); this.opWeg.get(e[3]).push(i); } });
  }

  // Bussen erbij. Alleen wie in het dorp begint of eindigt, of zonder bus niet verder komt, krijgt ze in zijn route;
  // van piste naar piste blijft alles zoals het was.
  metBus(bus) {
    this.bus = bus; this.anker = this.k.map((q, k) => { const p = bus.weg.prik(q, 130); if (!p || !this.h) return p; const e = bus.weg.r[p.r]; return Math.abs(bus.weg.h[e[0]] + (bus.weg.h[e[1]] - bus.weg.h[e[0]]) * p.t - this.h[k]) <= 25 ? p : null; });
    this.ankers = []; this.anker.forEach((p, k) => { if (p) this.ankers.push(k); }); this.bijK = new Map(); this.bijH = new Map(); this.nep = new Map(); return this;
  }
  // haltes bij een knoop en knopen bij een halte, binnen 900 m over straat
  haltesBij(k) { let l = this.bijK.get(k); if (!l) { const B = this.bus, b = B.weg.vanaf(this.anker[k], 900), [X, Y] = this.k[k]; this.bijK.set(k, l = B.haltes.map((x, h) => { const q = Math.abs(x[1] - X) * KX < 1300 && Math.abs(x[2] - Y) * KY < 1300 && B.prikken[h] && B.weg.tot(b, B.prikken[h]); return q && q.m <= 900 ? { h, ...q, b } : null; }).filter(Boolean)); } return l; }
  knopenBij(h) { let l = this.bijH.get(h); if (!l) { const B = this.bus, p = B.prikken[h], b = p && B.weg.vanaf(p, 900), [, X, Y] = B.haltes[h]; this.bijH.set(h, l = b ? this.ankers.map(k => { const q = Math.abs(this.k[k][1] - Y) * KY < 1100 && Math.hypot((this.k[k][0] - X) * KX, (this.k[k][1] - Y) * KY) < 1100 && B.weg.tot(b, this.anker[k]); return q && q.m <= 900 ? { k, ...q, b } : null; }).filter(Boolean) : []); } return l; }
  // in het dorp: niet op of vlak bij een piste of lift, wel bij een straat
  // thuis: daar vertrek je altijd over straat, ook als je huis naast een piste staat
  inDorp(pt, thuis = false) { return !!this.bus && !!this.bus.weg.prik(pt, 150) && (thuis || !this.k.some(q => afstand(q, pt) < 45) && !this.bijPiste(pt, 70)); }
  // een vaste busrit uit gebied.json is alleen nog goed als er die dag geen dienstregeling voor is
  nepRit(ri, dag) {
    const s = ri + dag; let v = this.nep.get(s); if (v !== undefined) return v; const B = this.bus, e = this.r[ri], bij = k => B.haltes.map((h, i) => [i, afstand(h.slice(1, 3), this.k[k])]).filter(x => x[1] < 600).map(x => x[0]), van = bij(e[0]), naar = bij(e[1]), d = B.dienst(dag);
    v = !van.some(a => naar.some(z => B.tussen(a, z).some(({ pi }) => d[pi].r.length || d[pi].i.length))); this.nep.set(s, v); return v;
  }

  // dichtste punt op een piste: {weg, i, d, p}
  bijPiste(pt, max = 80) {
    let b = null; const mx = max / KX, my = max / KY; // eerst op het vak om de weg: dat scheelt het meeste rekenwerk
    this.vakken ||= this.wegen.map(({ c }) => { const x = c.map(q => q[0]), y = c.map(q => q[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; });
    this.wegen.forEach((w, wi) => {
      const c = w.c, v = this.vakken[wi]; if (pt[0] < v[0] - mx || pt[0] > v[2] + mx || pt[1] < v[1] - my || pt[1] > v[3] + my) return;
      for (let i = 1; i < c.length; i++) {
        const ax = (c[i - 1][0] - pt[0]) * KX, ay = (c[i - 1][1] - pt[1]) * KY, bx = (c[i][0] - pt[0]) * KX, by = (c[i][1] - pt[1]) * KY;
        const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
        const d = Math.hypot(ax + t * dx, ay + t * dy);
        if (d < max && (!b || d < b.d)) b = { weg: wi, i: i - 1 + t, d, p: w.p, ll: [c[i - 1][0] + t * (c[i][0] - c[i - 1][0]), c[i - 1][1] + t * (c[i][1] - c[i - 1][1])] };
      }
    });
    return b;
  }

  // instappunten rond een plek: [{k, sec, m, via}]
  // pt[2] is de hoogte van de plek, als die bekend is: lopen over een helling steiler dan 25% telt niet mee
  rond(pt, straal, alsStart, o = null) {
    const hp = pt[2], dh = k => hp == null || !this.h ? 0 : (alsStart ? 1 : -1) * (this.h[k] - hp);
    const alles = max => { const l = [], y = max / KY; this.k.forEach((q, k) => { if (Math.abs(q[1] - pt[1]) > y) return; const m = afstand(q, pt); if (m <= max && (m < 40 || Math.abs(dh(k)) <= Math.max(12, m * .25))) l.push({ k, m }); }); return l; };
    let l = alles(straal); if (l.length < 3) l = alles(1200).sort((a, b) => a.m - b.m).slice(0, 12);
    l = l.map(q => ({ k: q.k, m: q.m, sec: (q.m < 25 ? q.m : q.m / .75 + 40) + Math.max(0, dh(q.k)) * 6 }));
    if (alsStart) {
      const p = this.bijPiste(pt, 70), keus = o && l.some(q => q.m < 40);
      if (p) for (const ri of this.opWeg.get(p.weg) || []) {
        const e = this.r[ri]; if (keus && !this.kosten(e, null, { ...o, streng: true })) continue; // op een splitsing niet aan de verkeerde beginnen
        if (p.i >= e[8] && p.i <= e[9]) {
          const deel = (e[9] - p.i) / Math.max(1, e[9] - e[8]);
          l.push({ k: e[1], m: e[4] * deel, sec: e[4] * deel / 5 + p.d, via: { rand: ri, vanaf: p.i, ll: p.ll } });
        }
      }
    }
    return l;
  }

  // Van en naar huis in een gebied zonder stratenkaart: dan telt ook een lift tot 1200 m verderop, zolang het lopen niet te steil is.
  // De hoogte van je huis is dan die van het dichtstbijzijnde punt van het net
  thuisRond(pt, heen, o = null) {
    const straal = heen ? 350 : 260; if (this.bus || !this.h) return this.rond(pt, straal, heen, o);
    let b = 0, d = Infinity; this.k.forEach((q, k) => { const m = afstand(q, pt); if (m < d) { d = m; b = k; } }); const h = pt[2] ?? this.h[b], l = this.rond([pt[0], pt[1], h], straal, heen, o), er = new Set(l.map(q => q.k));
    this.onderaan ||= [...new Set(this.r.filter(e => e[2] === SOORT.LIFT).map(e => e[0]))];
    for (const k of this.onderaan) { const m = afstand(this.k[k], pt), dh = this.h[k] - h; if (m > straal && m <= 1200 && !er.has(k) && Math.abs(dh) <= Math.max(12, m * .15)) l.push({ k, m, sec: m / .75 + 40 + Math.max(0, heen ? dh : -dh) * 6 }); }
    return l;
  }

  // de piste waar een rand op ligt, of null
  pisteVan(e) { return e[2] === SOORT.PISTE ? this.wegen[e[3]].p : e[2] === SOORT.VLAK ? this.vlakken[e[3]].p ?? null : null; }

  // kosten van een rand op tijdstip t (seconden op de dag); null = mag of kan niet
  // verder: je rijdt al op deze piste, dan telt de straf voor dicht niet nog een keer
  kosten(e, t, o, verder = false) {
    if (e[2] === SOORT.LIFT) {
      const l = this.liften[e[3]], st = o.lift ? o.lift(l.id) : null;
      const sleep = l.soort === 'sleeplift' || l.soort === 'touwlift';
      if (st && (st.s === 'd' || st.s === 'w') && o.alleenOpen) return null;
      let wacht = o.rij?.(l.id, t, o.dag, o) ?? o.wachtLift?.[l.id] ?? o.wacht ?? WACHT, open = null; // hoe lang de rij daar is op dat uur (rijscherm.js), anders je eigen wachttijd van deze lift of in het algemeen
      if (t != null) {
        const tot = st && st.tot != null ? st.tot : o.eindOnbekend, van = st && st.van != null ? st.van : null;
        if (tot != null && t + (o.marge || 60) > tot * 60) return null;
        if (van != null && t < van * 60) { wacht += Math.min(van * 60 - t, 7200); open = van; }
      }
      return { sec: l.min * 60 + wacht, wacht, open, boete: (sleep && o.geenSleep ? 2400 : 0) + (st && st.s === 'd' ? 5400 : 0) };
    }
    if (e[2] === SOORT.LOPEN) return { sec: e[4] / .9 + e[7] * 8 + (e[4] > 60 ? 45 : 0), boete: e[4] > 80 ? e[4] : 0 };
    if (e[2] === SOORT.BUS) return o.geenBus ? null : { sec: 900 + e[4] / 7, boete: 1200 };
    const p = e[2] === SOORT.VLAK ? this.vlakken[e[3]] : this.pistes[this.wegen[e[3]].p];
    const kl = e[2] === SOORT.VLAK ? p.k : p.kleur, pid = e[2] === SOORT.VLAK ? p.p : p.id;
    const s = pid != null && o.piste ? o.piste(pid) : null;
    if ((s === 'd' || s === 'm') && o.alleenOpen) return null; // deels open: we weten niet welk stuk, dus niet over sturen
    const rang = RANG[kl] ?? 0;
    let boete = 0;
    if (rang > o.max) { if (o.streng && (e[4] > KORT || verder || e[2] === SOORT.VLAK)) return null; boete += 3600 + e[4] * 4; } // een oversteek van een paar meter mag altijd
    if (o.nacht && e[4] > KORT) return null;
    if (!verder) boete += s === 'd' ? 5400 : s === 'm' ? 2700 : 0;
    if (o.ster && pid != null) boete += e[4] * o.ster(pid); // slechte sterren of overslaan, zie extra() in sterren.js
    const v = TEMPO[kl] || 3.5, vlak = Math.min(e[6], e[4]);
    const sec = (e[4] - vlak) / v + vlak / (o.bord ? 1.3 : 2.4) + e[7] * (o.bord ? 9 : 6);
    const eigen = sec * (o.tempo || 1); // hoe snel jullie zelf rijden
    if (o.bord) boete += vlak * .9 + e[7] * 15;
    return { sec: eigen, boete };
  }

  // hoe zwaar een stap over de piste is, ook over een pisteveld; en welke stappen zwaarder zijn dan je wilt
  zwaar(ref) { return RANG[typeof ref === 'number' ? this.pistes[ref]?.kleur : this.vlakken[+String(ref).slice(1)]?.k] ?? 0; }
  teZwaar(r, max) { return r.stappen.filter(x => x.s === SOORT.PISTE && x.m > KORT && this.zwaar(x.ref) > max); }
  // zijn de pistes al dicht (of nog niet open) als je erover gaat
  naSluiten(r, t0) { if (t0 == null || !(r.m > 100)) return false; const l = r.stappen.filter(x => x.s === SOORT.PISTE && x.m > KORT); return !!l.length && (t0 + l.at(-1).start + l.at(-1).sec > 17.25 * 3600 || t0 + l[0].start < 8 * 3600); }

  // De snelste route. Zit daar iets moeilijkers in dan je wilt, dan kijken we of het ook zonder kan: hoogstens een uur langer, en niet als het daardoor te laat wordt.
  // Lukt dat, dan zegt korter hoeveel seconden je anders wint, en met welke kleur
  zoek(van, naar, o, t0 = null) {
    const r = this.zoekVrij(van, naar, o, t0), te = r && !o.streng ? this.teZwaar(r, o.max) : []; if (!te.length) return r;
    const q = this.zoekVrij(van, naar, { ...o, streng: true }, t0), op = x => t0 + (x.dorp ? x.skiEind : x.sec);
    if (!q || this.teZwaar(q, o.max).length || q.sec > r.sec + 3600 || (t0 != null && op(q) > 17 * 3600 && op(r) <= 17 * 3600)) return r;
    return { ...q, streng: true, korter: { sec: r.sec, kleur: Object.keys(RANG).find(k => RANG[k] === Math.max(...te.map(x => this.zwaar(x.ref)))) } };
  }
  zoekVrij(van, naar, o, t0) {
    if (!this.bus) return this.reken(van, naar, o, t0);
    const A = this.inDorp(van, o.thuisVan), Z = this.inDorp(naar, o.thuisNaar), r = A || Z ? null : this.reken(van, naar, o, t0);
    if (r && !r.stappen.some(x => x.s === SOORT.BUS)) return r;
    return this.reken(van, naar, o, t0, { A, Z, dag: o.dag || vandaag(), max: o.loopMax || 2500 }) || (o.loopMax ? null : this.reken(van, naar, o, t0, { A, Z, dag: o.dag || vandaag(), max: 9000 }));
  }

  // x: met de bus en over straat { A, Z: begin of eind in het dorp, dag, max: hoogstens zoveel meter lopen aan het begin of eind }.
  // Dan komen er knopen bij: n is het doel, n + 1 + h is halte h.
  reken(van, naar, o, t0 = null, x = null) {
    const n = this.k.length, B = x && this.bus, N = n + 1 + (B ? B.haltes.length : 0), best = new Float64Array(N).fill(Infinity), tijd = new Float64Array(N), terug = new Int32Array(N).fill(-1), via = new Array(N);
    if (x) { van = B.metHoogte(van); naar = B.metHoogte(naar); }
    const w = o.bewaar || {}; // bij het zoeken naar de laatste lift of bus is dit elke keer hetzelfde
    let S = w.S ||= o.thuisVan ? this.thuisRond(van, true, o) : this.rond(van, 350, true, o), E = w.E ||= o.thuisNaar ? this.thuisRond(naar, false) : this.rond(naar, 260, false); const opStraat = x && this.straat(van, naar, x, S, E); if (x) { S = opStraat.S; E = opStraat.E; }
    const D = new Map(E.map(q => [q.k, q]));
    const hc = [], hk = []; // de wachtrij: kosten en knopen, in twee rijen getallen
    const push = (c, k) => { let i = hc.length; hc.push(c); hk.push(k); while (i) { const p = (i - 1) >> 1; if (hc[p] <= c) break; hc[i] = hc[p]; hk[i] = hk[p]; i = p; } hc[i] = c; hk[i] = k; };
    const zak = () => { const c = hc.pop(), k = hk.pop(), n = hc.length; if (!n) return; let i = 0; for (;;) { let a = 2 * i + 1; if (a >= n) break; if (a + 1 < n && hc[a + 1] < hc[a]) a++; if (c <= hc[a]) break; hc[i] = hc[a]; hk[i] = hk[a]; i = a; } hc[i] = c; hk[i] = k; };
    const start = new Map();
    // te voet direct naar het doel als dat dichtbij is
    const direct = afstand(van, naar);
    if (direct < 250 && (van[2] == null || naar[2] == null || Math.abs(van[2] - naar[2]) <= Math.max(12, direct * .25))) { best[n] = direct / .9; tijd[n] = direct / .9; terug[n] = -2; }
    for (const s of S) { const c = s.sec * (s.via ? 1 : 1.3); if (c < best[s.k]) { best[s.k] = c; tijd[s.k] = s.sec; start.set(s.k, s); terug[s.k] = -1; push(c, s.k); } }
    const erbij = (k, van_, c, sec, stap) => { if (c < best[k] - 1e-6) { best[k] = c; tijd[k] = tijd[van_] + sec; terug[k] = van_; via[k] = stap; start.delete(k); push(c, k); } };
    if (opStraat?.direct && opStraat.direct.sec * 1.3 < best[n]) { best[n] = opStraat.direct.sec * 1.3; tijd[n] = opStraat.direct.sec; terug[n] = -3; push(best[n], n); }
    const beter = (k, c) => c < best[k] - 1e-6; // eerst kijken, dan pas de stap maken: bijna alles valt af
    const loop = (q, terugweg) => ({ s: SOORT.LOPEN, ref: null, m: q.m, sec: q.sec, daal: 0, klim: 0, vlak: 0, weg: true, get c() { return B.weg.pad(q.b, terugweg, q.via); } });
    while (hc.length) {
      const c = hc[0], k = hk[0]; zak();
      if (c > best[k]) continue;
      if (k === n) break;
      if (k > n) { // op een halte: lopen naar het doel, instappen, overstappen of naar een lift of piste lopen
        const a = k - n - 1, z = opStraat.uit.get(a), t = t0 == null ? null : t0 + tijd[k], vers = !start.has(k) && via[k]?.s === SOORT.BUS;
        if (z) erbij(n, k, c + z.sec * 1.3, z.sec, z);
        if (vers) for (const q of B.over(a)) if (beter(n + 1 + q.h, c + q.sec * 1.3)) erbij(n + 1 + q.h, k, c + q.sec * 1.3, q.sec, loop(q, B.prikken[q.h]));
        if (vers) for (const q of this.knopenBij(a)) if (beter(q.k, c + q.sec * 1.3)) erbij(q.k, k, c + q.sec * 1.3, q.sec, loop(q, this.anker[q.k]));
        let ski = false; if (!o.geenBus) for (let q = k; terug[q] >= 0;) { q = terug[q]; if (q < n) { ski = true; break; } }
        if (!o.geenBus) for (const [pi, i] of B.bijHalte[a]) {
          const p = B.p[pi], v = B.volgende(pi, i, t, x.dag, o.ruim ? 300 : vers && via[k].v.elke ? 240 : 60, o.ruim); if (!v) continue; // na een bus zonder vaste tijd wat meer speling
          // de eerste bus van huis en de laatste naar huis tellen gewoon mee, een bus halverwege je skidag alleen als het echt moet
          const boete = (!ski ? 120 : x.Z ? 300 : 800) + (p.let ? 300 : 0);
          for (let j = i + 1; j < p.h.length; j++) if (!p.geenUit?.includes(j)) { const sec = v.wacht + (p.t[j] - p.t[i]) * 60; if (beter(n + 1 + p.h[j], c + sec + boete)) erbij(n + 1 + p.h[j], k, c + sec + boete, sec, { s: SOORT.BUS, pi, i, j, v, sec }); }
        }
        continue;
      }
      if (D.has(k)) { const d = D.get(k), cc = c + d.sec * 1.3; if (cc < best[n]) { best[n] = cc; tijd[n] = tijd[k] + d.sec; terug[n] = k; via[n] = null; push(cc, n); } }
      const nu = typeof via[k] !== 'number' ? null : this.pisteVan(this.r[via[k]]);
      for (const ri of this.uit[k]) {
        const e = this.r[ri]; if (x && e[2] === SOORT.BUS && !this.nepRit(ri, x.dag)) continue;
        const p = this.pisteVan(e), q = this.kosten(e, t0 == null ? null : t0 + tijd[k], o, p != null && nu === p);
        if (!q) continue;
        const cc = c + q.sec + q.boete;
        if (cc < best[e[1]] - 1e-6) { best[e[1]] = cc; tijd[e[1]] = tijd[k] + q.sec; terug[e[1]] = k; via[e[1]] = ri; start.delete(e[1]); push(cc, e[1]); }
      }
      if (x && this.anker[k] && !(via[k]?.s === SOORT.LOPEN) && !start.get(k)?.weg) for (const q of this.haltesBij(k)) if (beter(n + 1 + q.h, c + q.sec * 1.3)) erbij(n + 1 + q.h, k, c + q.sec * 1.3, q.sec, loop(q, B.prikken[q.h]));
    }
    if (!isFinite(best[n])) return null;
    const pad = []; let k = terug[n];
    if (k === -3) { const c = opStraat.direct.c(); return { sec: tijd[n], stappen: [{ s: SOORT.LOPEN, ref: null, m: opStraat.direct.m, sec: tijd[n], start: 0, c, klim: 0, daal: 0, vlak: 0, weg: true }], lijn: c, m: 0, daal: 0, pistes: 0, liften: 0, bussen: 0, loop: opStraat.direct.m, skiEind: 0, dorp: true }; }
    if (k === -2) return { sec: tijd[n], stappen: [{ s: SOORT.LOPEN, m: direct, sec: tijd[n], start: 0, c: [van, naar], klim: 0, daal: 0 }], lijn: [van, naar], m: direct, pistes: 0, liften: 0 };
    const eind = k;
    while (terug[k] !== -1) { pad.push(via[k]); k = terug[k]; }
    pad.reverse();
    return this.bouw(van, naar, start.get(k), pad, eind, tijd, t0, o, x && { ...x, uit: eind > n ? via[n] : D.get(eind) });
  }

  // over straat van het begin naar haltes en liften, en van haltes en pistes naar het doel
  straat(van, naar, x, S, E) {
    const sl = JSON.stringify([van, naar, x.max, x.A, x.Z]); if (this.straatK === sl) return this.straatW; // bij het zoeken naar de laatste bus is dit steeds hetzelfde
    const B = this.bus, W = B.weg, n = this.k.length, heen = B.boom(van, x.max, false), weer = B.boom(naar, x.max, true), beste = (l, extra) => { const m = new Set(extra.map(q => q.k)); return [...extra, ...l.filter(q => q.via || !m.has(q.k))]; }; // over straat gaat voor hemelsbreed
    const stap = (b, p, q, los) => ({ s: SOORT.LOPEN, ref: null, m: q.m, sec: q.sec, daal: 0, klim: 0, vlak: 0, weg: true, c: null, maak: () => b.terug ? [...W.pad(b, p, q.via), los] : [los, ...W.pad(b, p, q.via)] });
    const alle = (b, los) => b ? this.ankers.map(k => { const q = W.tot(b, this.anker[k]); return q && q.m <= x.max ? { k, ...stap(b, this.anker[k], q, los) } : null; }).filter(Boolean) : [], halte = (b, los) => b ? B.haltes.map((_, h) => { const q = B.prikken[h] && W.tot(b, B.prikken[h]); return q && q.m <= x.max ? { h, ...stap(b, B.prikken[h], q, los) } : null; }).filter(Boolean) : [];
    const recht = (ll, l, f) => l.length ? l : B.haltes.map((q, h) => ({ h, d: afstand(q.slice(1, 3), ll) })).filter(q => q.d < 500).map(({ h, d }) => ({ h, s: SOORT.LOPEN, ref: null, m: d, sec: d * 1.4 / .75, daal: 0, klim: 0, vlak: 0, c: f(B.haltes[h].slice(1, 3)) })); // geen straat bekend: hemelsbreed met een toeslag
    const a = x.A ? alle(heen, van) : [], z = x.Z ? alle(weer, naar) : [], p1 = van.slice(0, 2), p2 = naar.slice(0, 2);
    const q = heen && (W.prik(naar) || W.prik(naar, 450)), d = q && W.tot(heen, q), uit = new Map(recht(naar, halte(weer, p2), h => [h, p2]).map(y => [y.h, y]));
    this.straatK = sl; return this.straatW = { S: [...beste(a.length ? S.filter(y => y.m <= 350 || y.via) : S, a), ...recht(van, halte(heen, p1), h => [p1, h]).map(y => ({ ...y, k: n + 1 + y.h }))], E: beste(z.length ? E.filter(y => y.m <= 260) : E, z), uit,
      direct: d && d.m <= x.max && (x.A || x.Z || d.m < 900) ? { ...d, c: () => [p1, ...W.pad(heen, q, d.via), p2] } : null };
  }

  // als er met alleen open pistes geen route is: over dichte, maar liever geen te moeilijke
  zoekDicht(van, naar, o) { const q = { ...o, alleenOpen: false }; return this.zoek(van, naar, { ...q, streng: true }, null) || this.zoek(van, naar, q, null); }

  stuk(e) {
    if (e[2] === SOORT.PISTE) { const c = this.wegen[e[3]].c; return e[8] < e[9] ? c.slice(e[8], e[9] + 1) : c.slice(e[9], e[8] + 1).reverse(); }
    if (e[2] === SOORT.LIFT) { const c = this.liften[e[3]].c; return e[8] < e[9] ? c : c.slice().reverse(); }
    return [this.k[e[0]], this.k[e[1]]];
  }

  bouw(van, naar, s, pad, eind, tijd, t0, o, dorp = null) {
    const st = [], n = this.k.length, B = dorp && this.bus, plek = k => k > n ? B.haltes[k - n - 1].slice(1, 3) : this.k[k]; let t = 0;
    const erbij = (x) => {
      const v = st[st.length - 1];
      const zelfde = v && v.s === x.s && v.ref === x.ref && (x.s !== SOORT.LIFT);
      if (zelfde) { v.m += x.m; v.sec += x.sec; v.daal += x.daal; v.klim += x.klim; v.vlak += x.vlak || 0; v.c = v.c.concat(x.c.slice(1)); if (!x.weg) delete v.weg; }
      else st.push(x);
    };
    if (s.weg || s.s === SOORT.LOPEN) erbij({ ...s, c: s.maak ? s.maak() : s.c, start: 0 });
    else if (s.via) {
      const e = this.r[s.via.rand], c = this.wegen[e[3]].c, deel = s.m / Math.max(1, e[4]);
      erbij({ s: SOORT.PISTE, ref: this.wegen[e[3]].p, m: s.m, sec: s.sec, start: 0, daal: e[5] * deel, klim: 0, vlak: e[6] * deel, c: [s.via.ll, ...c.slice(Math.floor(s.via.i ?? s.via.vanaf) + 1, e[9] + 1)] });
    } else if (s.m > 25) erbij({ s: SOORT.LOPEN, ref: null, m: s.m, sec: s.sec, start: 0, daal: 0, klim: 0, vlak: 0, c: [van, this.k[s.k]] });
    t = s.sec;
    for (const ri of pad) {
      if (typeof ri === 'object') { // een stuk over straat of met de bus
        if (ri.s === SOORT.BUS) erbij(this.busStap(ri, t, t0, dorp.dag)); else erbij({ s: ri.s, ref: null, m: ri.m, sec: ri.sec, start: t, daal: 0, klim: 0, vlak: 0, weg: true, c: ri.c });
        t += ri.sec; continue;
      }
      const e = this.r[ri], q = this.kosten(e, t0 == null ? null : t0 + t, o) || { sec: 0 };
      const ref = e[2] === SOORT.PISTE ? this.wegen[e[3]].p : e[2] === SOORT.VLAK ? (this.vlakken[e[3]].p ?? 'v' + e[3]) : e[2] === SOORT.LIFT ? e[3] : null;
      const soort = e[2] === SOORT.VLAK ? SOORT.PISTE : e[2];
      erbij({ s: soort, ref, m: e[4], sec: q.sec, start: t, daal: e[5], klim: e[7], vlak: e[6], c: this.stuk(e), omlaag: e[2] === SOORT.LIFT && e[8] > e[9], ...(e[2] === SOORT.LIFT && q.wacht ? { wacht: q.wacht, ...(q.open != null ? { open: q.open } : {}) } : {}) }); // wacht zit in sec
      t += q.sec;
    }
    const d = afstand(plek(eind), naar), laatst = dorp?.uit;
    if (laatst?.s === SOORT.LOPEN) erbij({ ...laatst, c: laatst.maak ? laatst.maak() : laatst.c, start: t });
    else if (d > 25) erbij({ s: SOORT.LOPEN, ref: null, m: d, sec: d / .75 + 40, start: t, daal: 0, klim: 0, vlak: 0, c: [plek(eind), naar] });
    // korte loopstukjes tussen lift en piste horen bij het aansluiten, niet als eigen stap
    const kort = x => x.s === SOORT.LOPEN && x.m < 70 || dorp && x.s === SOORT.PISTE && x.m < 60 && !this.naam(x.ref), stappen = [];
    // hun tijd telt wel: die gaat naar de piste of het lopen ernaast, en anders naar het wachten bij de lift. Zo zijn de stappen samen de hele route
    let los = null; const mag = x => x && (x.s === SOORT.PISTE || x.s === SOORT.LOPEN);
    for (const x of st) {
      if (kort(x)) { const v = stappen.at(-1); if (mag(v)) v.sec += x.sec; else los = { start: los?.start ?? x.start, sec: (los?.sec || 0) + x.sec }; continue; }
      stappen.push(los && x.s !== SOORT.BUS ? { ...x, start: los.start, sec: x.sec + los.sec, ...(x.wacht ? { wacht: x.wacht + los.sec } : {}) } : { ...x }); los = null;
    }
    // kleine naamloze tussenstukjes plakken aan de vorige piste
    const uit = [];
    for (const x of stappen) {
      const v = uit[uit.length - 1];
      if (v && x.s === SOORT.PISTE && v.s === SOORT.PISTE && (x.ref === v.ref || x.m < 100 || (!this.naam(x.ref) && x.m < 450 && this.zwaar(x.ref) <= this.zwaar(v.ref)))) {
        v.m += x.m; v.sec += x.sec; v.daal += x.daal; v.klim += x.klim; v.vlak += x.vlak; v.c = v.c.concat(x.c);
      } else if (v && x.s === SOORT.PISTE && v.s === SOORT.PISTE && v.m < 100) {
        uit[uit.length - 1] = { ...x, start: v.start, m: x.m + v.m, sec: x.sec + v.sec, daal: x.daal + v.daal, klim: x.klim + v.klim, vlak: x.vlak + v.vlak, c: v.c.concat(x.c) };
      } else uit.push({ ...x });
    }
    let tt = 0;
    const lijn = []; for (const x of st) lijn.push(...x.c);
    if (!dorp) for (const x of uit) { x.start = tt; tt += x.sec; }
    const ski = dorp && uit.filter(x => x.s === SOORT.PISTE || x.s === SOORT.LIFT).at(-1); // tot wanneer je op de berg bent; daarna mag het na sluitingstijd
    return { ...(dorp ? { bussen: uit.filter(x => x.bus).length, loop: st.reduce((a, x) => a + (x.s === SOORT.LOPEN ? x.m : 0), 0), skiEind: ski ? ski.start + ski.sec : 0, dorp: true } : {}), sec: tijd[n], stappen: uit, lijn, m: st.reduce((a, x) => a + (x.s === SOORT.PISTE ? x.m : 0), 0),
      daal: st.reduce((a, x) => a + (x.s === SOORT.PISTE ? Math.max(0, x.daal) : 0), 0),
      pistes: uit.filter(x => x.s === SOORT.PISTE).length, liften: uit.filter(x => x.s === SOORT.LIFT).length };
  }

  // een busrit als stap: welke lijn, waar in en uit, hoe laat, en wanneer de volgende gaat
  busStap({ pi, i, j, v, sec }, t, t0, dag) {
    const B = this.bus, p = B.p[pi], l = B.lijnen[p.l], a = p.h[i], z = p.h[j], c = B.baan(pi, i, j), rit = (p.t[j] - p.t[i]) * 60, g = B.grenzen(a, z, dag, p.l), dep = v.dep ?? null, na = dep == null ? null : B.daarna(a, z, dep + (v.elke ? v.elke : 0), dag), zonder = B.zonder(a, z); let m = 0; for (let q = 1; q < c.length; q++) m += afstand(c[q - 1], c[q]);
    return { s: SOORT.BUS, ref: `b${pi}:${i}:${j}`, m, sec, start: t, daal: 0, klim: 0, vlak: 0, c, bus: { lijn: B.naam(l), l: p.l, net: l.net, naar: p.naar, van: B.haltes[a][0], uit: B.haltes[z][0], vanH: a, uitH: z, haltes: j - i, wacht: v.wacht, rit, eerst: !!v.eerst, elke: v.elke, vertrek: dep, ongeveer: !!v.elke && !v.eerst || (!!p.schat && i > 0), aan: dep == null ? null : dep + rit, rijtijdOngeveer: !!p.schat, volgende: na, eerste: g?.eerste || null, laatste: g?.laatste || null, gratis: !!l.gratis, let: p.let || null, seizoen: B.bronnen[l.bron].seizoen, oud: !!B.bronnen[l.bron].oud, bron: l.bron, plekOngeveer: !!(B.haltes[a][4] || B.haltes[z][4]), zonder: zonder && { m: zonder.m, sec: zonder.sec } } };
  }

  naam(ref) { return typeof ref === 'number' ? this.pistes[ref]?.naam : typeof ref === 'string' ? this.vlakken[+ref.slice(1)]?.n : null; }

  // uiterste vertrektijd (seconden op de dag) om er nog met de liften te komen
  // Laatste vertrek waarmee je er nog redelijk komt: 10 minuten speling bij elke lift, binnen om 17:00
  // (daarna gaan de pistes dicht) en geen omweg die veel langer duurt dan de gewone route.
  uiterlijk(van, naar, o, t0) {
    const met = this.zoek(van, naar, o, t0); if (met?.streng) o = { ...o, streng: true }; if (met?.dorp) return this.uiterlijkBus(van, naar, o, t0, met);
    const p = { ...o, eindOnbekend: o.eindOnbekend || 960, marge: 600, bewaar: {} }, r = this.reken(van, naar, { ...p, marge: 60 }, t0);
    if (!r || !r.liften) return null;
    const lukt = m => { const q = this.reken(van, naar, p, m); return !!q && m + q.sec <= 17 * 3600 && q.sec <= r.sec * 1.5 + 600; };
    if (!lukt(t0)) return t0;
    let a = t0, b = 17 * 3600;
    while (b - a > 120) { const m = (a + b) / 2; lukt(m) ? a = m : b = m; }
    return Math.floor(a / 300) * 300;
  }
  // een vaste vertrektijd: dan niet te vroeg bij de halte gaan staan. Geeft hoe laat je weg moet (t), de route die daarbij hoort (r) en de bus (b), of null als wachten niets scheelt
  voorBus(van, naar, o, t0, r) {
    const i = r.stappen.findIndex(x => x.bus), b = r.stappen[i]?.bus, over = b && r.stappen.slice(0, i).every(x => x.s === SOORT.LOPEN) && b.vertrek != null && (!b.elke || b.eerst) ? b.vertrek - t0 - r.stappen[i].start - 180 : 0; if (!(over > 420)) return null;
    const t = Math.floor((t0 + over) / 60) * 60, q = this.zoek(van, naar, o, t); return q?.stappen.find(x => x.bus)?.bus.vertrek === b.vertrek ? { r: q, t, b, laatste: !b.volgende } : null;
  }
  // uiterlijk, met de bus erbij: de laatste bus telt mee, reken bij een interval op de hele wachttijd, en lopen in plaats van de bus telt niet
  uiterlijkBus(van, naar, o, t0, r) {
    if (!r.liften && !r.bussen || r.stappen.some(x => x.s === SOORT.BUS && !x.bus)) return null; const p = { ...o, eindOnbekend: o.eindOnbekend || 960, marge: 600, ruim: true, bewaar: {}, loopMax: Math.max(400, Math.max(...r.stappen.map(x => x.s === SOORT.LOPEN ? x.m : 0)) + 150) };
    const A = this.inDorp(van, o.thuisVan), Z = this.inDorp(naar, o.thuisNaar), lukt = m => { const q = this.reken(van, naar, p, m, { A, Z, dag: o.dag || vandaag(), max: p.loopMax }); return !!q && (!q.liften && !q.pistes || m + q.skiEind <= 17 * 3600) && q.sec <= r.sec * 2 + 5400; };
    if (!lukt(t0)) return t0; let a = t0, b = r.liften ? 17 * 3600 : 24 * 3600; if (b <= a) return a;
    while (b - a > 120) { const m = (a + b) / 2; lukt(m) ? a = m : b = m; } return Math.floor(a / 300) * 300;
  }
}
