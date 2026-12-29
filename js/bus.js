// Bussen en lopen in het dorp: welke bus, vanaf welke halte, hoe laat, en hoe laat de volgende gaat.
// Zonder scherm en zonder kaart, dus ook te gebruiken in node. De gegevens komen uit bouw/05g_bus.py (data/bus.json en data/lopen.json).
// Tijden zijn seconden op de dag, dagen zijn '2026-12-30'. Een dienst staat als rij nullen en enen, een per dag vanaf 'van'.
import { GB } from './gebied.js';
const KX = 111320 * Math.cos(GB.midden[1] * Math.PI / 180), KY = 111180, CEL = .002;
const afst = (a, b) => Math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY);
const LOOP = 1, KLIM = 6; // op skischoenen met de ski's mee: een meter per seconde, en zes seconden extra per meter omhoog
export const vandaag = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());

// ---------- straten uit OpenStreetMap, om over de weg naar de halte te lopen in plaats van hemelsbreed
export class Wegen {
  constructor(j) {
    this.k = []; this.h = []; let x = j.o[0], y = j.o[1]; for (let i = 0; i < j.k.length; i += 3) { x += j.k[i]; y += j.k[i + 1]; this.k.push([x / 1e5, y / 1e5]); this.h.push(j.k[i + 2]); }
    this.r = j.r; this.uit = this.k.map(() => []); this.cel = new Map(); this.r.forEach((e, i) => { this.uit[e[0]].push(i); this.uit[e[1]].push(i); });
    // zonder per straat een lijst met punten te maken: dit zijn er elfduizend, en een trage telefoon staat er anders te lang op stil
    this.r.forEach((e, i) => {
      const A = this.k[e[0]], Z = this.k[e[1]], N = e.length; let px = A[0], py = A[1], x = Math.round(px * 1e5), y = Math.round(py * 1e5); const w = [];
      for (let q = 3; ; q += 2) {
        const eind = q >= N, qx = eind ? Z[0] : (x += e[q]) / 1e5, qy = eind ? Z[1] : (y += e[q + 1]) / 1e5, n = Math.ceil(Math.max(Math.abs(qx - px), Math.abs(qy - py)) / CEL * 2) || 1;
        for (let s = 0; s <= n; s++) { const v = this.vak(px + (qx - px) * s / n, py + (qy - py) * s / n); if (!w.includes(v)) { w.push(v); const l = this.cel.get(v); if (l) l.push(i); else this.cel.set(v, [i]); } }
        if (eind) break; px = qx; py = qy;
      }
    });
  }
  vak(x, y) { return Math.floor(x / CEL) * 1e6 + Math.floor(y / CEL); }
  lijn(i) { const e = this.r[i], c = [this.k[e[0]]]; let x = Math.round(c[0][0] * 1e5), y = Math.round(c[0][1] * 1e5); for (let q = 3; q < e.length; q += 2) { x += e[q]; y += e[q + 1]; c.push([x / 1e5, y / 1e5]); } c.push(this.k[e[1]]); return c; }
  // dichtstbijzijnde plek op een straat: { r: straat, t: deel van de straat, d: meters ernaast, ll }
  prik(ll, max = 150) {
    let b = null; const X = Math.floor(ll[0] / CEL), Y = Math.floor(ll[1] / CEL), W = Math.ceil(max / 150), gezien = new Set();
    for (let i = -W; i <= W; i++) for (let q = -W; q <= W; q++) for (const ri of this.cel.get((X + i) * 1e6 + Y + q) || []) {
      if (gezien.has(ri)) continue; gezien.add(ri); const e = this.r[ri], A = this.k[e[0]], Z = this.k[e[1]], N = e.length; let lang = 0, beste = null, px = A[0], py = A[1], x = Math.round(px * 1e5), y = Math.round(py * 1e5);
      for (let s = 1, n = 3; ; s++, n += 2) { // dezelfde punten als lijn(ri), een voor een
        const eind = n >= N, qx = eind ? Z[0] : (x += e[n]) / 1e5, qy = eind ? Z[1] : (y += e[n + 1]) / 1e5;
        const ax = (px - ll[0]) * KX, ay = (py - ll[1]) * KY, dx = (qx - px) * KX, dy = (qy - py) * KY, l = Math.hypot(dx, dy), t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l / l)) : 0, d = Math.hypot(ax + t * dx, ay + t * dy);
        if (d < max && (!b || d < b.d) && (!beste || d < beste.d)) beste = { r: ri, d, voor: lang + t * l, s, ll: [px + t * (qx - px), py + t * (qy - py)] }; lang += l;
        if (eind) break; px = qx; py = qy;
      }
      if (beste) { b = beste; b.t = lang ? b.voor / lang : 0; }
    }
    return b;
  }
  tijd(m, dh) { return m / LOOP + Math.max(0, dh) * KLIM; }
  // lopen vanaf een plek naar alles binnen max meter; terug = juist van alles naar deze plek toe
  vanaf(p, max = 2500, terug = false) {
    const na = new Map(), hs = [], hk = []; // de wachtrij: seconden en knopen, in twee rijen getallen
    const push = (s, k) => { let i = hs.length; hs.push(s); hk.push(k); while (i) { const q = (i - 1) >> 1; if (hs[q] <= s) break; hs[i] = hs[q]; hk[i] = hk[q]; i = q; } hs[i] = s; hk[i] = k; };
    const zak = () => { const s = hs.pop(), k = hk.pop(), n = hs.length; if (!n) return; let i = 0; for (;;) { let a = 2 * i + 1; if (a >= n) break; if (a + 1 < n && hs[a + 1] < hs[a]) a++; if (s <= hs[a]) break; hs[i] = hs[a]; hk[i] = hk[a]; i = a; } hs[i] = s; hk[i] = k; };
    const zet = (k, sec, m, rand, van) => { if (m > max) return; const o = na.get(k); if (!o) na.set(k, { sec, m, rand, van }); else if (sec < o.sec) { o.sec = sec; o.m = m; o.rand = rand; o.van = van; } else return; push(sec, k); };
    const e = this.r[p.r], dh = this.h[e[1]] - this.h[e[0]], om = terug ? -1 : 1, los = p.d / .75; zet(e[0], los + this.tijd(e[2] * p.t, -dh * p.t * om), p.d + e[2] * p.t, p.r, -1); zet(e[1], los + this.tijd(e[2] * (1 - p.t), dh * (1 - p.t) * om), p.d + e[2] * (1 - p.t), p.r, -1);
    while (hs.length) { const s = hs[0], k = hk[0], o = na.get(k); zak(); if (s > o.sec) continue; for (const ri of this.uit[k]) { const r = this.r[ri], n = r[0] === k ? r[1] : r[0]; zet(n, s + this.tijd(r[2], (this.h[n] - this.h[k]) * om), o.m + r[2], ri, k); } }
    return { p, na, terug };
  }
  // hoe ver is een andere plek in zo'n boom: { sec, m, via }
  tot(boom, q) {
    const e = this.r[q.r], om = boom.terug ? -1 : 1, dh = this.h[e[1]] - this.h[e[0]], los = q.d / .75; let b = null; const kan = (sec, m, via) => { if (!b || sec < b.sec) b = { sec, m, via }; };
    if (boom.p.r === q.r) { const m = Math.abs(q.t - boom.p.t) * e[2]; kan(boom.p.d / .75 + this.tijd(m, (q.t - boom.p.t) * dh * om) + los, boom.p.d + m + q.d, -1); }
    const a = boom.na.get(e[0]), z = boom.na.get(e[1]); if (a) kan(a.sec + this.tijd(e[2] * q.t, dh * q.t * om) + los, a.m + e[2] * q.t + q.d, 0); if (z) kan(z.sec + this.tijd(e[2] * (1 - q.t), -dh * (1 - q.t) * om) + los, z.m + e[2] * (1 - q.t) + q.d, 1);
    return b;
  }
  // de lijn over straat van de wortel van de boom naar q (of omgekeerd als het een boom terug is)
  pad(boom, q, via) {
    const p = boom.p, deel = (x, kant) => { const c = this.lijn(x.r); return kant ? [x.ll, ...c.slice(x.s)] : [x.ll, ...c.slice(0, x.s).reverse()]; }; let c; // van x naar het eind (1) of begin (0) van zijn straat
    if (via === -1) { const l = this.lijn(p.r); c = q.t >= p.t ? [p.ll, ...l.slice(p.s, q.s), q.ll] : [p.ll, ...l.slice(q.s, p.s).reverse(), q.ll]; }
    else {
      let k = this.r[q.r][via]; const st = [deel(q, via).reverse()];
      for (;;) { const o = boom.na.get(k), r = this.r[o.rand]; if (o.van === -1) { st.push(deel(p, k === r[1] ? 1 : 0)); break; } const l = this.lijn(o.rand); st.push(r[1] === k ? l : l.reverse()); k = o.van; }
      c = st.reverse().flat();
    }
    return boom.terug ? c.reverse() : c;
  }
}

// ---------- haltes, lijnen en tijden
export class Bus {
  constructor(j, lopen) {
    Object.assign(this, { haltes: j.haltes, lijnen: j.lijnen, bronnen: j.bronnen, p: j.patronen, van: j.van, tot: j.tot, diensten: j.diensten }); this.weg = lopen instanceof Wegen ? lopen : new Wegen(lopen);
    this.bijHalte = this.haltes.map(() => []); this.p.forEach((p, pi) => p.h.forEach((h, i) => { if (i < p.h.length - 1 && !p.geenIn?.includes(i)) this.bijHalte[h].push([pi, i]); }));
    this.prikken = this.haltes.map(h => this.weg.prik([h[1], h[2]], 150)); this.dagen = new Map(); this.lijntjes = new Map(); this.bomen = new Map(); this.buren = []; this.groepen = [];
  }
  naam(l) { const x = typeof l === 'number' ? this.lijnen[l] : l; return x.trein ? `Trein ${x.n}` : /^(M bis|[A-Z]?\d+|[A-Z])$/.test(x.n) ? `Lijn ${x.n}` : x.n.replace(/^AS/, 'Lijn AS'); }
  // wat rijdt er op een dag: per patroon de vertrektijden en de blokken met een interval, in seconden
  dienst(dag) {
    let d = this.dagen.get(dag); if (d) return d; const i = Math.round((Date.parse(dag + 'T12:00Z') - Date.parse(this.van + 'T12:00Z')) / 864e5), rijdt = s => this.diensten[s][i] === '1';
    d = this.p.map(p => ({ r: (p.r || []).filter(x => rijdt(x[0])).flatMap(x => x[1]).sort((a, b) => a - b).map(m => m * 60), i: (p.i || []).filter(x => rijdt(x[0])).map(([, a, z, e]) => [a * 60, z * 60, e * 60]) })); if (this.dagen.size > 8) this.dagen.clear(); this.dagen.set(dag, d); return d;
  }
  // eerstvolgende bus van patroon p vanaf zijn i-de halte. t null: je weet niet hoe laat, dan telt de gewone wachttijd
  // ruim: reken bij een interval op de hele wachttijd in plaats van de helft
  volgende(pi, i, t, dag, speling = 60, ruim = false) {
    const d = this.dienst(dag)[pi], o = this.p[pi].t[i] * 60; if (!d.r.length && !d.i.length) return null;
    if (t == null) { const e = d.i.length ? d.i.reduce((a, x) => x[1] - x[0] > a[1] - a[0] ? x : a)[2] : d.r.length > 1 ? (d.r.at(-1) - d.r[0]) / (d.r.length - 1) : 14400; return e > 7200 ? null : { wacht: e / 2, elke: d.i.length ? e : null }; }
    let b = null; const r = d.r.find(x => x + o >= t + speling); if (r != null) b = { dep: r + o, elke: null };
    for (const [a, z, e] of d.i) { if (t > z + o) continue; const eerst = t + speling <= a + o, dep = eerst ? a + o : ruim ? t + e : Math.min(t + e / 2, z + o); if (ruim && dep > z + o) continue; if (!b || dep < b.dep) b = { dep, elke: e, eerst }; }
    return b && { ...b, wacht: b.dep - t };
  }
  // haltes vlak bij elkaar: beide kanten van de weg, of twee netten met elk hun eigen paal
  groep(h) { return this.groepen[h] ||= this.haltes.map((q, i) => i).filter(i => afst(this.haltes[i].slice(1, 3), this.haltes[h].slice(1, 3)) < 130); }
  // alle ritten van halte a naar halte z op een dag: [{ pi, i, j }]
  tussen(a, z) { return this.bijHalte[a].map(([pi, i]) => { const j = this.p[pi].h.findIndex((h, q) => q > i && h === z && !this.p[pi].geenUit?.includes(q)); return j < 0 ? null : { pi, i, j }; }).filter(Boolean); }
  // eerste en laatste vertrek van een lijn van a naar z, en of dat een vaste tijd is; eind 'pistes' = rijdt tot de pistes dicht gaan
  grenzen(a, z, dag, lijn) {
    let v = null, l = null; const d = this.dienst(dag);
    for (const { pi, i } of this.tussen(a, z)) { if (lijn != null && this.p[pi].l !== lijn) continue; const o = this.p[pi].t[i] * 60, zet = (x, vast) => { if (!v || x < v.t) v = { t: x, vast }; if (!l || x > l.t) l = { t: x, vast, eind: this.p[pi].eind || null, lijn: this.p[pi].l }; }; for (const x of d[pi].r) zet(x + o, !this.p[pi].schat || !i); for (const [x, y] of d[pi].i) { zet(x + o, false); zet(y + o, false); } }
    return v && { eerste: v, laatste: l };
  }
  // de eerste bus na tijdstip t van a (of de paal ernaast) naar z, met welke lijn ook
  daarna(a, z, t, dag) { let b = null; for (const h of this.groep(a)) for (const y of this.groep(z)) for (const { pi, i, j } of this.tussen(h, y)) { const v = this.volgende(pi, i, t, dag, 60); if (v && (!b || v.dep < b.dep)) b = { ...v, lijn: this.p[pi].l, halte: this.haltes[h][0], aan: v.dep + (this.p[pi].t[j] - this.p[pi].t[i]) * 60 }; } return b; }
  rijdt(dag) { return dag >= this.van && dag <= this.tot; }

  // ---------- lopen, met de bomen even bewaard
  metHoogte(ll) { if (ll[2] != null) return ll; const p = this.weg.prik(ll); if (!p) return ll; const e = this.weg.r[p.r], h = this.weg.h; return [ll[0], ll[1], h[e[0]] + (h[e[1]] - h[e[0]]) * p.t]; }
  boom(ll, max, terug) { const k = `${ll[0]},${ll[1]},${max},${terug}`; let b = this.bomen.get(k); if (b === undefined) { const p = this.weg.prik(ll); b = p && this.weg.vanaf(p, max, terug); if (this.bomen.size > 12) this.bomen.delete(this.bomen.keys().next().value); this.bomen.set(k, b); } return b; }
  // haltes op loopafstand van een plek, dichtste eerst: voor 'welke bus gaat hier'
  bij(ll, max = 700) { const b = this.boom(ll, max, false); return this.haltes.map((h, i) => { const q = b && this.prikken[i] && this.weg.tot(b, this.prikken[i]), d = afst(ll, [h[1], h[2]]); return q && q.m <= max ? { h: i, m: q.m, sec: q.sec, weg: true } : !b && d * 1.4 <= max ? { h: i, m: d, sec: d * 1.4 / .75, weg: false } : null; }).filter(Boolean).sort((a, b) => a.sec - b.sec); }
  // van halte naar andere haltes in de buurt om over te stappen
  over(h) { return this.buren[h] ||= (() => { const p = this.prikken[h]; if (!p) return []; const b = this.weg.vanaf(p, 450), [, X, Y] = this.haltes[h]; return this.haltes.map((x, i) => { const q = i !== h && Math.abs(x[1] - X) * KX < 800 && Math.abs(x[2] - Y) * KY < 800 && this.prikken[i] && this.bijHalte[i].length && this.weg.tot(b, this.prikken[i]); return q && q.m <= 450 ? { h: i, ...q, b } : null; }).filter(Boolean); })(); }
  // lopen tussen twee haltes, als er een weg bekend is: om te zeggen hoe ver het zonder bus is
  zonder(a, z) { const p = this.prikken[a], q = this.prikken[z]; return p && q ? this.weg.tot(this.weg.vanaf(p, 9000), q) : null; }
  // de lijn op de kaart: over de weg van halte naar halte, en waar we de weg niet kennen recht
  baan(pi, i, j) {
    const uit = []; for (let q = i; q < j; q++) {
      const a = this.p[pi].h[q], z = this.p[pi].h[q + 1], k = a * 1000 + z; let c = this.lijntjes.get(k);
      if (!c) { const A = this.haltes[a].slice(1, 3), Z = this.haltes[z].slice(1, 3), r = afst(A, Z), p = this.prikken[a], n = this.prikken[z]; c = [A, Z]; if (p && n && r < 3000) { const b = this.weg.vanaf(p, r * 2.2 + 250), t = this.weg.tot(b, n); if (t && t.m < r * 2.2 + 250) c = [A, ...this.weg.pad(b, n, t.via), Z]; } this.lijntjes.set(k, c); }
      uit.push(...(uit.length ? c.slice(1) : c));
    }
    return uit;
  }
}

// ---------- een busrit in woorden, zonder opmaak: { kop, tijd, uit, let }
export const uur = s => { const m = Math.round(s / 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export function busZin(b, lijnNaam = () => '') {
  const m = s => Math.max(1, Math.round(s / 60)), rond = b.ongeveer ? 'rond ' : 'om ', tot = !b.laatste ? '' : b.laatste.eind === 'pistes' ? ', tot de pistes dichtgaan' : `, tot ${uur(b.laatste.t)}`; let tijd;
  if (b.elke) tijd = b.eerst ? `De eerste gaat rond ${uur(b.vertrek)}, daarna ongeveer elke ${m(b.elke)} minuten` : `Ongeveer elke ${m(b.elke)} minuten${tot}`;
  else if (b.vertrek == null) tijd = b.eerste ? `Rijdt op vaste tijden, van ${uur(b.eerste.t)}${tot}` : 'Tijden niet bekend';
  else { const na = b.volgende && b.volgende.dep - b.vertrek, ander = na && b.volgende.lijn !== b.l && lijnNaam(b.volgende.lijn) ? ` met ${lijnNaam(b.volgende.lijn).replace(/^L/, 'l').replace(/^T/, 't')}${b.volgende.halte !== b.van ? ` vanaf ${b.volgende.halte}` : ''}` : ''; tijd = `Vertrekt ${rond}${uur(b.vertrek)}, ${na ? `de volgende gaat ${m(na) < 90 ? `${m(na)} min later` : `${rond}${uur(b.volgende.dep)}`}${ander}` : 'dit is de laatste vandaag'}`; }
  return { kop: `${b.lijn} naar ${b.naar || b.uit}`, tijd, uit: `Uit bij ${b.uit}, ${b.haltes === 1 ? '1 halte' : b.haltes + ' haltes'}, ${b.rijtijdOngeveer ? 'ongeveer ' : ''}${m(b.rit)} min`, let: [b.let, b.oud && `Dit zijn tijden van winter ${b.seizoen}`, b.plekOngeveer && 'De plek van een halte is niet precies bekend'].filter(Boolean).join('. ') };
}
