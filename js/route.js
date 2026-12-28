// Routeplanner over pistes en liften. Geen DOM en geen kaart, zodat hij los te testen is.
const KX = 111320 * Math.cos(46.235 * Math.PI / 180), KY = 111180;
export const afstand = (a, b) => Math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY);
const RANG = { groen: 0, blauw: 1, rood: 2, zwart: 3, vrij: 4 };
export const TEMPO = { groen: 4, blauw: 5.5, rood: 5.5, zwart: 4, vrij: 3 };       // meter per seconde, met stops erin
const WACHT = 180;                                                          // rij en instappen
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

  // dichtste punt op een piste: {weg, i, d, p}
  bijPiste(pt, max = 80) {
    let b = null;
    this.wegen.forEach((w, wi) => {
      const c = w.c;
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
  rond(pt, straal, alsStart) {
    const hp = pt[2], dh = k => hp == null || !this.h ? 0 : (alsStart ? 1 : -1) * (this.h[k] - hp);
    const kan = q => q.m < 40 || Math.abs(dh(q.k)) <= Math.max(12, q.m * .25), alles = this.k.map((q, k) => ({ k, m: afstand(q, pt) })).filter(kan);
    let l = alles.filter(q => q.m <= straal);
    if (l.length < 3) l = alles.filter(q => q.m < 1200).sort((a, b) => a.m - b.m).slice(0, 12);
    l = l.map(q => ({ k: q.k, m: q.m, sec: (q.m < 25 ? q.m : q.m / .75 + 40) + Math.max(0, dh(q.k)) * 6 }));
    if (alsStart) {
      const p = this.bijPiste(pt, 70);
      if (p) for (const ri of this.opWeg.get(p.weg) || []) {
        const e = this.r[ri];
        if (p.i >= e[8] && p.i <= e[9]) {
          const deel = (e[9] - p.i) / Math.max(1, e[9] - e[8]);
          l.push({ k: e[1], m: e[4] * deel, sec: e[4] * deel / 5 + p.d, via: { rand: ri, vanaf: p.i, ll: p.ll } });
        }
      }
    }
    return l;
  }

  // kosten van een rand op tijdstip t (seconden op de dag); null = mag of kan niet
  kosten(e, t, o) {
    if (e[2] === SOORT.LIFT) {
      const l = this.liften[e[3]], st = o.lift ? o.lift(l.id) : null;
      const sleep = l.soort === 'sleeplift' || l.soort === 'touwlift';
      if (st && (st.s === 'd' || st.s === 'w') && o.alleenOpen) return null;
      let wacht = o.wacht ?? WACHT; // eigen wachttijd als die bekend is
      if (t != null) {
        const tot = st && st.tot != null ? st.tot : o.eindOnbekend, van = st && st.van != null ? st.van : null;
        if (tot != null && t + (o.marge || 60) > tot * 60) return null;
        if (van != null && t < van * 60) wacht += Math.min(van * 60 - t, 7200);
      }
      return { sec: l.min * 60 + wacht, boete: (sleep && o.geenSleep ? 2400 : 0) + (st && st.s === 'd' ? 5400 : 0) };
    }
    if (e[2] === SOORT.LOPEN) return { sec: e[4] / .9 + e[7] * 8 + (e[4] > 60 ? 45 : 0), boete: e[4] > 80 ? e[4] : 0 };
    if (e[2] === SOORT.BUS) return o.geenBus ? null : { sec: 900 + e[4] / 7, boete: 1200 };
    const p = e[2] === SOORT.VLAK ? this.vlakken[e[3]] : this.pistes[this.wegen[e[3]].p];
    const kl = e[2] === SOORT.VLAK ? p.k : p.kleur, pid = e[2] === SOORT.VLAK ? p.p : p.id;
    const s = pid != null && o.piste ? o.piste(pid) : null;
    if ((s === 'd' || s === 'm') && o.alleenOpen) return null; // deels open: we weten niet welk stuk, dus niet over sturen
    const rang = RANG[kl] ?? 0;
    let boete = 0;
    if (rang > o.max) { if (o.streng) return null; boete += 3600 + e[4] * 4; }
    if (s === 'd') boete += 5400; else if (s === 'm') boete += 2700;
    const v = TEMPO[kl] || 3.5, vlak = Math.min(e[6], e[4]);
    const sec = (e[4] - vlak) / v + vlak / (o.bord ? 1.3 : 2.4) + e[7] * (o.bord ? 9 : 6);
    const eigen = sec * (o.tempo || 1); // hoe snel jullie zelf rijden
    if (o.bord) boete += vlak * .9 + e[7] * 15;
    return { sec: eigen, boete };
  }

  zoek(van, naar, o, t0 = null) {
    const n = this.k.length, best = new Float64Array(n + 1).fill(Infinity), tijd = new Float64Array(n + 1), terug = new Int32Array(n + 1).fill(-1), via = new Array(n + 1);
    const S = this.rond(van, 350, true), D = new Map(this.rond(naar, 260, false).map(q => [q.k, q]));
    const h = [];
    const push = (c, k) => { let i = h.push([c, k]) - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
    const pop = () => { const r = h[0], l = h.pop(); if (h.length) { h[0] = l; let i = 0; for (;;) { let a = 2 * i + 1; if (a >= h.length) break; if (a + 1 < h.length && h[a + 1][0] < h[a][0]) a++; if (h[i][0] <= h[a][0]) break; [h[a], h[i]] = [h[i], h[a]]; i = a; } } return r; };
    const start = new Map();
    // te voet direct naar het doel als dat dichtbij is
    const direct = afstand(van, naar);
    if (direct < 250 && (van[2] == null || naar[2] == null || Math.abs(van[2] - naar[2]) <= Math.max(12, direct * .25))) { best[n] = direct / .9; tijd[n] = direct / .9; terug[n] = -2; }
    for (const s of S) { const c = s.sec * (s.via ? 1 : 1.3); if (c < best[s.k]) { best[s.k] = c; tijd[s.k] = s.sec; start.set(s.k, s); terug[s.k] = -1; push(c, s.k); } }
    while (h.length) {
      const [c, k] = pop();
      if (c > best[k]) continue;
      if (k === n) break;
      if (D.has(k)) { const d = D.get(k), cc = c + d.sec * 1.3; if (cc < best[n]) { best[n] = cc; tijd[n] = tijd[k] + d.sec; terug[n] = k; via[n] = null; push(cc, n); } }
      for (const ri of this.uit[k]) {
        const e = this.r[ri], q = this.kosten(e, t0 == null ? null : t0 + tijd[k], o);
        if (!q) continue;
        const cc = c + q.sec + q.boete;
        if (cc < best[e[1]] - 1e-6) { best[e[1]] = cc; tijd[e[1]] = tijd[k] + q.sec; terug[e[1]] = k; via[e[1]] = ri; start.delete(e[1]); push(cc, e[1]); }
      }
    }
    if (!isFinite(best[n])) return null;
    const pad = []; let k = terug[n];
    if (k === -2) return { sec: tijd[n], stappen: [{ s: SOORT.LOPEN, m: direct, sec: tijd[n], c: [van, naar], klim: 0, daal: 0 }], lijn: [van, naar], m: direct, pistes: 0, liften: 0 };
    const eind = k;
    while (terug[k] !== -1) { pad.push(via[k]); k = terug[k]; }
    pad.reverse();
    return this.bouw(van, naar, start.get(k), pad, eind, tijd, t0, o);
  }

  stuk(e) {
    if (e[2] === SOORT.PISTE) { const c = this.wegen[e[3]].c; return e[8] < e[9] ? c.slice(e[8], e[9] + 1) : c.slice(e[9], e[8] + 1).reverse(); }
    if (e[2] === SOORT.LIFT) { const c = this.liften[e[3]].c; return e[8] < e[9] ? c : c.slice().reverse(); }
    return [this.k[e[0]], this.k[e[1]]];
  }

  bouw(van, naar, s, pad, eind, tijd, t0, o) {
    const st = []; let t = 0;
    const erbij = (x) => {
      const v = st[st.length - 1];
      const zelfde = v && v.s === x.s && v.ref === x.ref && (x.s !== SOORT.LIFT);
      if (zelfde) { v.m += x.m; v.sec += x.sec; v.daal += x.daal; v.klim += x.klim; v.vlak += x.vlak || 0; v.c = v.c.concat(x.c.slice(1)); }
      else st.push(x);
    };
    if (s.via) {
      const e = this.r[s.via.rand], c = this.wegen[e[3]].c, deel = s.m / Math.max(1, e[4]);
      erbij({ s: SOORT.PISTE, ref: this.wegen[e[3]].p, m: s.m, sec: s.sec, daal: e[5] * deel, klim: 0, vlak: e[6] * deel, c: [s.via.ll, ...c.slice(Math.floor(s.via.i ?? s.via.vanaf) + 1, e[9] + 1)] });
    } else if (s.m > 25) erbij({ s: SOORT.LOPEN, ref: null, m: s.m, sec: s.sec, daal: 0, klim: 0, vlak: 0, c: [van, this.k[s.k]] });
    t = s.sec;
    for (const ri of pad) {
      const e = this.r[ri], q = this.kosten(e, t0 == null ? null : t0 + t, o) || { sec: 0 };
      const ref = e[2] === SOORT.PISTE ? this.wegen[e[3]].p : e[2] === SOORT.VLAK ? (this.vlakken[e[3]].p ?? 'v' + e[3]) : e[2] === SOORT.LIFT ? e[3] : null;
      const soort = e[2] === SOORT.VLAK ? SOORT.PISTE : e[2];
      erbij({ s: soort, ref, m: e[4], sec: q.sec, start: t, daal: e[5], klim: e[7], vlak: e[6], c: this.stuk(e), omlaag: e[2] === SOORT.LIFT && e[8] > e[9] });
      t += q.sec;
    }
    const d = afstand(this.k[eind], naar);
    if (d > 25) erbij({ s: SOORT.LOPEN, ref: null, m: d, sec: d / .75 + 40, daal: 0, klim: 0, vlak: 0, c: [this.k[eind], naar] });
    // korte loopstukjes tussen lift en piste horen bij het aansluiten, niet als eigen stap
    const stappen = st.filter(x => !(x.s === SOORT.LOPEN && x.m < 70));
    // kleine naamloze tussenstukjes plakken aan de vorige piste
    const uit = [];
    for (const x of stappen) {
      const v = uit[uit.length - 1];
      if (v && x.s === SOORT.PISTE && v.s === SOORT.PISTE && (x.ref === v.ref || x.m < 100 || (!this.naam(x.ref) && x.m < 450))) {
        v.m += x.m; v.sec += x.sec; v.daal += x.daal; v.klim += x.klim; v.vlak += x.vlak; v.c = v.c.concat(x.c);
      } else if (v && x.s === SOORT.PISTE && v.s === SOORT.PISTE && v.m < 100) {
        uit[uit.length - 1] = { ...x, m: x.m + v.m, sec: x.sec + v.sec, daal: x.daal + v.daal, klim: x.klim + v.klim, vlak: x.vlak + v.vlak, c: v.c.concat(x.c) };
      } else uit.push({ ...x });
    }
    let tt = 0;
    const lijn = []; for (const x of st) lijn.push(...x.c);
    for (const x of uit) { x.start = tt; tt += x.sec; }
    return { sec: tijd[tijd.length - 1], stappen: uit, lijn, m: st.reduce((a, x) => a + (x.s === SOORT.PISTE ? x.m : 0), 0),
      daal: st.reduce((a, x) => a + (x.s === SOORT.PISTE ? Math.max(0, x.daal) : 0), 0),
      pistes: uit.filter(x => x.s === SOORT.PISTE).length, liften: uit.filter(x => x.s === SOORT.LIFT).length };
  }

  naam(ref) { return typeof ref === 'number' ? this.pistes[ref]?.naam : typeof ref === 'string' ? this.vlakken[+ref.slice(1)]?.n : null; }

  // uiterste vertrektijd (seconden op de dag) om er nog met de liften te komen
  // Laatste vertrek waarmee je er nog redelijk komt: 10 minuten speling bij elke lift, binnen om 17:00
  // (daarna gaan de pistes dicht) en geen omweg die veel langer duurt dan de gewone route.
  uiterlijk(van, naar, o, t0) {
    const p = { ...o, eindOnbekend: o.eindOnbekend || 960, marge: 600 }, r = this.zoek(van, naar, { ...p, marge: 60 }, t0);
    if (!r || !r.liften) return null;
    const lukt = m => { const q = this.zoek(van, naar, p, m); return !!q && m + q.sec <= 17 * 3600 && q.sec <= r.sec * 1.5 + 600; };
    if (!lukt(t0)) return t0;
    let a = t0, b = 17 * 3600;
    while (b - a > 120) { const m = (a + b) / 2; lukt(m) ? a = m : b = m; }
    return Math.floor(a / 300) * 300;
  }
}
