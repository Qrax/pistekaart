// Hoe lang een lift duurt: het wachten en het rijden apart. Zonder scherm of kaart, dus te testen in node.
// Het rijden komt uit liften.json. Het wachten is een schatting, of komt uit je eigen dagen: hoe lang je bij het instappunt was voor je vertrok.
import { WACHT, afstand } from './route.js';
import { duur, minNaarTijd } from './hulp.js';

const BIJ = 70, LANG = 2400;       // binnen zoveel meter van het instappunt, en hoogstens zoveel seconden terug
const STIL = 5, VERDER = 8;        // in een rij schuif je op. Kom je in vijf minuten geen acht meter verder, dan sta je te eten, te kletsen of te wachten tot hij opengaat
const INSTAP = 45, MEEST = 1200;   // het laatste stukje naar de stoel; en meer dan twintig minuten rekenen we nooit
const DAGEN = 3, VOORAF = 3;       // de laatste skidagen tellen, en de gewone schatting telt mee als drie keer instappen

// wachttijd voor een rit: a is het laatste punt voor vertrek, q het instappunt. null: niet te zeggen
export function wachtrij(p, a, q) {
  const d = i => afstand([p[i][1], p[i][2]], q), uit = i => d(i) >= BIJ;
  for (const t1 = p[a][0]; a > 0 && t1 - p[a - 1][0] < 120 && d(a) > 20 && d(a - 1) < d(a) + 6; a--); // loopt de piste onder de lift door, dan is de rit pas een stukje na het vertrek herkend: terug naar het instappunt
  const t = p[a][0]; let i = a, gat = false;
  while (i > 0 && t - p[i - 1][0] < LANG && !uit(i - 1)) { if (p[i][0] - p[i - 1][0] > 120) { gat = true; break; } i--; }
  if (gat || i === a && !(a && t - p[a - 1][0] < 60)) return null; // de telefoon mat even niet: dan kun je overal geweest zijn
  // de gemiddelde plek per minuut, terug vanaf het vertrek: zo telt gps-ruis niet als opschuiven
  const m = []; for (let j = a; j >= i; j--) { const k = Math.floor((t - p[j][0]) / 60), b = m[k] ||= [0, 0, 0]; b[0] += p[j][1]; b[1] += p[j][2]; b[2]++; }
  const plek = b => [b[0] / b[2], b[1] / b[2]];
  for (let k = 0; k + STIL < m.length; k++) if (m[k] && m[k + STIL] && afstand(plek(m[k]), plek(m[k + STIL])) < VERDER) return k ? k * 60 : null; // hiervoor stond je stil: alleen wat erna komt is de rij
  return t - p[i][0];
}

// rijen: per dag een lijst [lift, seconden], de laatste dag achteraan. Geeft { wacht, n, dagen, lift: { nummer: seconden } }, of null als er te weinig is.
export function wachtUit(rijen) {
  const l = rijen.map(r => (r || []).filter(x => Number.isFinite(x?.[1]) && x[1] >= 0)).filter(r => r.length).slice(-DAGEN), al = l.flat(), n = al.length; if (n < 3) return null;
  const op = al.map(x => Math.min(MEEST, x[1] + INSTAP)).sort((a, b) => a - b), mid = (op[(n - 1) >> 1] + op[n >> 1]) / 2, wacht = Math.round((VOORAF * WACHT + n * mid) / (VOORAF + n)); // het midden: een keer lang staan trekt het niet scheef
  const per = new Map(); for (const [id, s] of al) if (id != null) { const q = per.get(id) || [0, 0]; q[0] += Math.min(MEEST, s + INSTAP); q[1]++; per.set(id, q); }
  return { wacht, n, dagen: l.length, lift: Object.fromEntries([...per].filter(x => x[1][1] > 1).map(([id, [s, k]]) => [id, Math.round((VOORAF * wacht + s) / (VOORAF + k))])) }; // een lift die je vaker nam krijgt zijn eigen tijd
}

// een stap met de lift in hele minuten, zo dat wachten en rijden samen precies het getal ernaast zijn
export function liftMin(s) { const tot = Math.max(1, Math.round(s.sec / 60)), rit = s.wacht > 0 ? Math.min(tot, Math.max(1, Math.round((s.sec - s.wacht) / 60))) : tot; return { tot, wacht: tot - rit, rit }; } // het rijden is altijd hetzelfde, dus het afronden zit in het wachten
export function liftZin(s, krap = false) { // krap: voor de smalle balk onderweg
  const { wacht, rit } = liftMin(s); return !wacht ? '' : `${duur(wacht * 60)} wachten${s.open != null ? ` tot hij om ${minNaarTijd(s.open)} opengaat` : ''}, ${duur(rit * 60)} ${krap ? 'lift' : 'in de lift'}`;
}
// waar de wachttijd vandaan komt; t komt uit tempoVoor() in samen.js
export function wachtTekst(t) {
  const w = duur(t.wacht ?? WACHT); return t.wachtVan === 'jij' ? `Voor wachten en instappen rekent de kaart ${w} per lift. Dat is gemeten bij je laatste ${t.wachtN} liften; een lift die je vaker nam heeft zijn eigen tijd, en pauzes tellen niet mee.` : t.wachtVan === 'groep' ? `Voor wachten en instappen rekent de kaart ${w} per lift, gemeten op de dagen van wie meegaat.` : `Voor wachten en instappen rekent de kaart ${w} per lift, een schatting.`;
}
