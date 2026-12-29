// Topsnelheid: hoe hard ging je echt, zonder een uitschieter van de gps te geloven. Zonder scherm, dus te testen in node.
// Een punt is overal [seconden, lengte, breedte, nauwkeurigheid, snelheid of -1, hoogte]
import { afstand } from './route.js';

export const VAAG = 20; // meter
// hoe de dag gerekend is. Hoger: alle dagen worden een keer opnieuw uitgerekend.
// 2: topsnelheid hoeft niet meer drie metingen lang gehaald te zijn, en de helling telt mee
// 3: de bus of auto door het dal telt niet meer als afdaling, en de rij bij de lift komt ook uit een dag van Slopes
export const REKEN = 3;
/* Tot 29 december 2026 telde de laagste van drie metingen op rij. Bij een meting per 3 seconden moest je je top dus 6 seconden vasthouden. Op tien openbare Slopes-dagen van iemand anders (108 afdalingen) kwam dat
   middenin 7 km/u onder Slopes uit, en op een dag tot 40. Met deze regels is dat 1,5. Slopes zelf telt de helling mee en laat een top gelden die je een seconde of twee vasthoudt (zo staat het in hun uitleg). */
const STEUN = 1.9, GAT = 10, ERBIJ = .5, REM = 4, HELLING = .5;

// l: punten, v: snelheid per punt, d: meters vanaf het vorige punt, g: gladde hoogte per punt of null, van en tot: alleen toppen hiertussen, zacht: ook vage metingen tellen (de hele dag was vaag)
// Geeft { v: snelheid schuin omlaag, i: welk punt, a en b: de metingen die hem steunen, hel: hoe steil }
export function topVan(l, { v, d, g = null, van = 1, tot = l.length - 2, zacht = false }) {
  let uit = { v: 0, i: -1 }; const heeft = l.some(q => q[4] > 0), tempo = (a, b) => afstand([l[a][1], l[a][2]], [l[b][1], l[b][2]]) / (l[b][0] - l[a][0]), p0 = Math.max(0, van - 1), p1 = Math.min(l.length - 1, tot + 1);
  for (let i = Math.max(van, p0 + 1); i <= tot && i < p1; i++) {
    const eigen = heeft && l[i][4] >= 0, steun = eigen ? STEUN : 2.9; if (v[i] <= uit.v * .85 || !zacht && l[i][3] > VAAG) continue; // steiler dan HELLING telt niet, dus meer dan 12 procent komt er nooit bij
    let a = i - 1, b = i + 1; const t = l[i][0]; while (a > p0 && t - l[a][0] < steun) a--; while (b < p1 && l[b][0] - t < steun) b++;
    const d1 = t - l[a][0], d2 = l[b][0] - t; if (d1 > GAT || d2 > GAT || d1 < 1 || d2 < 1) continue;
    let m = 0, mis = false, va = v[i], vb = v[i];
    for (let k = a; k <= b; k++) { if (!zacht && l[k][3] > VAAG) mis = true; if (k < i) va = Math.min(va, v[k]); else if (k > i) vb = Math.min(vb, v[k]); if (k > a) { m += d[k]; if (eigen && d[k] / Math.max(1, l[k][0] - l[k - 1][0]) > v[i] * 1.6 + 5) mis = true; } } // je plek sprong verder dan je kan rijden: dan klopt de snelheid vaak ook niet
    if (mis) continue; const plek = m / (d1 + d2);
    // een kant moet hem bijna halen, de andere kant mag niet harder afremmen dan een mens kan, en de afstand tussen de plekken moet kloppen
    const w = eigen ? Math.min(v[i], va > vb ? va + ERBIJ * Math.min(d1, 3) : vb + ERBIJ * Math.min(d2, 3), va > vb ? vb + REM * d2 : va + REM * d1, plek * 1.2 + 1) : Math.min(tempo(a, i), tempo(i, b), tempo(a, b)); // zonder gemeten snelheid: over een paar seconden, en een sprong van je plek telt aan een kant niet
    const hel = g ? Math.min(HELLING, Math.abs(g[b] - g[a]) / Math.max(5, m)) : 0, s = w * Math.sqrt(1 + hel * hel); if (s > uit.v) uit = { v: s, i, a, b, hel };
  }
  return uit;
}
export const stappen = l => l.map((q, i) => i ? afstand([l[i - 1][1], l[i - 1][2]], [q[1], q[2]]) : 0);
// staat er 0 terwijl de telefoon verder wel snelheden geeft, dan stond je stil, ook als je plek versprong
export const snelheden = (l, d) => { const heeft = l.some(q => q[4] > 0); return l.map((q, i) => heeft && q[4] >= 0 ? q[4] : i ? d[i] / Math.max(1, q[0] - l[i - 1][0]) : 0); };

// Een dag uit een andere app dunnen we uit. Van elke vijf minuten blijven alle metingen rond de top staan, anders is hij weg
export function metToppen(uit, p) {
  const per = l => { const m = new Map(), d = stappen(l), v = snelheden(l, d); for (let i = 0, j; i < l.length; i = j) { const k = Math.floor(l[i][0] / 300); j = i; while (j < l.length && Math.floor(l[j][0] / 300) === k) j++; const t = topVan(l, { v, d, van: Math.max(1, i), tot: Math.min(l.length - 2, j - 1) }); if (t.i > 0 && l[t.i][4] > 5) m.set(k, { v: t.v, l: l.slice(t.a, t.b + 1) }); } return m; };
  const er = per(uit), erbij = []; for (const [k, x] of per(p)) if (x.v > (er.get(k)?.v || 0) + .1) erbij.push(x.l.filter((q, i, l) => !i || Math.round(q[0]) > Math.round(l[i - 1][0]))); if (!erbij.length) return uit;
  const los = new Set(erbij.flat()), rond = new Set([...los].map(q => Math.round(q[0]))), tussen = q => erbij.some(l => q[0] > l[0][0] && q[0] < l.at(-1)[0]); return [...uit.filter(q => !los.has(q) && !rond.has(Math.round(q[0])) && !tussen(q)), ...los].sort((a, b) => a[0] - b[0]);
}

// De browser geeft elke seconde een plek en we bewaren er een per 3 seconden. Rij je bijna je hardst van de laatste vijf minuten, dan bewaren we ze allemaal
export class Toppen {
  constructor() { this.t = null; this.v = 0; this.vt = -1e9; }
  mag(t, v) {
    const dt = this.t == null ? 1e9 : Math.abs(t - this.t), hard = v > 8 && (v >= this.v - 1.5 || t - this.vt > 300); if (hard && (v > this.v || t - this.vt > 300)) { this.v = v; this.vt = t; }
    if (dt < 1 || dt < 3 && !hard) return false; this.t = t; return true;
  }
}
