// Vallen herkennen uit de bewegingssensor en de gps-snelheid. Zonder scherm, dus te testen in node. Dezelfde regel staat in android/.../Val.java;
// test/vallen.test.mjs laat beide dezelfde reeksen lezen en vergelijkt de uitkomst. Verander je hier iets, doe het daar ook.
//
// Een klap alleen zegt niets: gewoon skien geeft aan de onderrug al 9 tot 11 m/s2 (Sporri 2017, 10.3389/fphys.2017.00522) en joggen met een telefoon
// in je zak meer piek dan een val op een matras (UMAFall). Wat een val wel anders maakt: de telefoon ligt daarna anders dan tijdens het rijden, en je
// staat stil. Daarom moeten vier dingen samen kloppen:
//  1. een klap van minstens 2 g (de grens uit Harari 2021, 10.1186/s12984-021-00918-z: alle proefvallen zaten daarboven);
//  2. binnen een paar seconden is de stand van de telefoon minstens 50 graden anders dan in de seconden ervoor;
//  3. je reed vlak voor de klap minstens 9 km/u. Omvallen terwijl je stilstaat, gaan zitten en de telefoon laten vallen tellen dus niet;
//  4. binnen 12 seconden ben je bijna stil.
export const REGEL = { klap: 2, hoek: 50, rijdt: 2.5, stil: 1.5, deel: .35, na: 12, alarmKlap: 3.5, lig: 40, ligRuw: .06, ligHoek: 45, ligTot: 120, glij: 30 };
const HOEVEEL = 60; // zoveel seconden houden we vast

export class Val {
  constructor() { this.b = []; this.g = []; this.bak = null; this.k = null; this.w = null; this.rust = 0; this.ruwN = 0; this.ruwS = 0; }

  // een meting van de versnelling: t in ms, x y z in g met de zwaartekracht erbij
  meting(t, x, y, z) {
    const s = Math.floor(t / 1000); let uit = null;
    if (!this.bak || s !== this.bak.s) { if (this.bak && s < this.bak.s) { if (this.bak.s - s < 10) return null; Object.assign(this, new Val()); this.bak = { s, n: 0, x: 0, y: 0, z: 0, m: 0, m2: 0, piek: 0, t }; } if (this.bak) uit = this.dicht(); if (this.b.length && s - this.b.at(-1).s > 5) this.b = []; this.bak = { s, n: 0, x: 0, y: 0, z: 0, m: 0, m2: 0, piek: 0, t }; }
    const q = this.bak, m = Math.sqrt(x * x + y * y + z * z); q.n++; q.x += x; q.y += y; q.z += z; q.m += m; q.m2 += m * m; if (m > q.piek) { q.piek = m; q.t = t; } return uit;
  }
  gps(t, v) { if (v >= 0) { this.g.push([t, v]); if (this.g.length > 60) this.g.shift(); } }

  // hoe onrustig het was sinds de vorige keer dat je dit vroeg, in g: later te gebruiken om hobbels per piste te meten
  ruw() { const r = this.ruwN ? Math.sqrt(this.ruwS / this.ruwN) : null; this.ruwN = this.ruwS = 0; return r; }

  // snelheid op moment t, tussen twee gps-metingen in geschat; null = niet bekend
  snel(t) {
    let a = null; for (const q of this.g) { if (q[0] <= t) a = q; else return a && q[0] - a[0] <= 12000 ? a[1] + (q[1] - a[1]) * (t - a[0]) / (q[0] - a[0]) : null; }
    return a && t - a[0] <= 5000 ? a[1] : null;
  }
  // gemiddelde stand van de telefoon over de seconden van..tot
  stand(van, tot) { let x = 0, y = 0, z = 0, n = 0; for (const q of this.b) if (q.s >= van && q.s <= tot) { x += q.x; y += q.y; z += q.z; n++; } return n ? [x / n, y / n, z / n] : null; }
  static hoek(a, b) { const l = Math.hypot(...a) * Math.hypot(...b); return l < .3 ? 0 : Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / l))) * 180 / Math.PI; }

  // een seconde is vol: kijk of er iets gebeurd is
  dicht() {
    const q = this.bak, n = q.n, ge = q.m / n, va = Math.max(0, q.m2 / n - ge * ge), s = q.s; this.b.push({ s, x: q.x / n, y: q.y / n, z: q.z / n, piek: q.piek, t: q.t, ruw: Math.sqrt(va) }); if (this.b.length > HOEVEEL) this.b.shift(); this.ruwN++; this.ruwS += va;
    const R = REGEL, voor = this.stand(s - 10, s - 5), na = this.stand(s - 1, s); let uit = null;
    if (voor && na && s >= this.rust) {
      const h = Val.hoek(voor, na); if (h >= R.hoek) {
        let p = null; for (const c of this.b) if (c.s >= s - 4 && c.s < s && (!p || c.piek > p.piek)) p = c;
        if (p && p.piek >= R.klap && (!this.k || p.piek > this.k.piek)) { const o = this.k; this.k = { t: p.t, piek: p.piek, hoek: h, voor: o ? o.voor : voor, eerst: o ? o.eerst : s }; } else if (this.k && h > this.k.hoek) this.k.hoek = h;
      }
    }
    if (this.k) {
      const k = this.k, nu = (s + 1) * 1000, later = this.g.length && this.g.at(-1)[0] > k.t; if (k.v0 == null || k.vt !== k.t) { if (later || nu - k.t > 6000) { k.v0 = Math.max(this.snel(k.t - 1000) ?? -1, this.snel(k.t - 2000) ?? -1); k.vt = k.t; } }
      if (k.vt === k.t) {
        if (k.v0 < R.rijdt) this.k = null; else {
          let v1 = null; for (const [t, v] of this.g) if (t > k.t + 1000 && t <= k.t + R.na * 1000) v1 = v1 == null ? v : Math.min(v1, v);
          if (v1 != null && v1 <= Math.max(R.stil, R.deel * k.v0)) { uit = { soort: 'val', t: k.t, piek: k.piek, hoek: k.hoek, v0: k.v0, v1 }; this.w = k; this.k = null; this.rust = s + 6; } else if (nu - k.t > (R.na + 3) * 1000 || s - k.eerst > 30) this.k = null;
        }
      }
    }
    return this.lig(s) || uit;
  }
  // na een harde val: lig je lang stil, en niet in de stand waarin je reed?
  lig(s) {
    const w = this.w, R = REGEL; if (!w) return null; const van = Math.floor(w.t / 1000) + 2; let stil = false, weer = 0;
    // de hardste klap komt soms een paar seconden na de eerste, als je verder rolt
    for (const q of this.b) if (q.s >= van - 2 && q.s <= van + 4 && q.piek > w.piek) w.piek = q.piek;
    // na een snelle val glijd je nog seconden door: pas als je stil hebt gelegen en daarna twee metingen lang rijdt, is er niets aan de hand. Een halve minuut doorrijden is ook geen glijden meer.
    for (const [t, v] of this.g) if (t > w.t + 1000) { if (v < R.stil) { stil = true; weer = 0; } else if (v < R.rijdt) weer = 0; else if (stil || t > w.t + R.glij * 1000) weer++; }
    if (weer > 1 || s - van > R.ligTot) { this.w = null; return null; }
    if (w.piek < R.alarmKlap) return null; const l = this.b.filter(q => q.s > s - R.lig && q.s >= van); if (l.length < R.lig || l.filter(q => q.ruw < R.ligRuw).length < R.lig * .9 || Val.hoek(w.voor, this.stand(s - R.lig + 1, s)) < R.ligHoek) return null;
    this.w = null; return { soort: 'alarm', t: w.t, piek: w.piek };
  }
}

// Hard uitstappen uit een snelle stoeltjeslift lijkt op een val. Achteraf weten we waar je in de lift zat (delen uit dag.js, tijden in seconden).
export const inLift = (t, delen) => delen.some(d => d.soort === 'lift' && t >= d.t0 - 5 && t <= d.t1 + 10);
