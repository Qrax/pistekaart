// Hoe lang een lift duurt: het wachten en het rijden apart. Zonder scherm of kaart, dus te testen in node.
// Het rijden komt uit liften.json. Het wachten is een schatting, of komt uit je eigen dagen: hoe lang je bij het instappunt was voor je vertrok.
import { WACHT, afstand } from './route.js';
import { duur, minNaarTijd } from './hulp.js';

const BIJ = 120, KLEIN = 70, LANG = 5400; // binnen zoveel meter van het instappunt (bij een liftje van niks dichterbij), en hoogstens zoveel seconden terug
const STIL = 5, ZEKER = 15, VERDER = 8; // in een rij schuif je op, in de kerstweek soms maar een meter per minuut. Blijf je een kwartier lang binnen acht meter, of vanaf je aankomst en minstens vijf minuten, dan sta je te eten, te kletsen of te wachten tot hij opengaat
const SLAAP = 1800, OPGESCHOVEN = 5; // langer dan een half uur geen meting: dan was het eerder lunch. En zoveel meter dichterbij is geen gps-ruis
const INSTAP = 45, MEEST = 3600;   // het laatste stukje naar de stoel; en meer dan een uur rekenen we nooit
const DAGEN = 3, VOORAF = 3;       // de laatste skidagen tellen, en de gewone schatting telt mee als drie keer instappen (bij een lift zelf als een keer)
export const STAPPEN = [0, 5, 10, 15, 20, 30, 45, 60]; // minuten in de rij die je zelf kunt zetten

// wachttijd voor een rit: a is het laatste punt voor vertrek, q het instappunt. null: niet te zeggen
// van: daarvoor zat je nog in de vorige lift; len: hoe lang deze lift is
export function wachtrij(p, a, q, { van = 0, len = 1e4 } = {}) {
  const bij = len < 300 ? KLEIN : BIJ, d = i => afstand([p[i][1], p[i][2]], q), uit = i => d(i) >= bij;
  for (const t1 = p[a][0]; a > 0 && t1 - p[a - 1][0] < 120 && d(a) > 20 && d(a - 1) < d(a) + 6; a--); // loopt de piste onder de lift door, dan is de rit pas een stukje na het vertrek herkend: terug naar het instappunt
  // een andere app neemt de hele dag op en meet niet als je stilstaat (q[6] zegt dat een punt daarvandaan komt). Kwam je in zo'n gat dichter bij de lift, dan stond je in de rij
  const slaapt = i => p[i][6] && p[i - 1][6] && p[i][0] - p[i - 1][0] <= SLAAP && d(i - 1) < KLEIN && d(i - 1) - d(i) >= OPGESCHOVEN;
  const t = p[a][0]; let i = a, gat = false;
  while (i > van && t - p[i - 1][0] < LANG && !uit(i - 1)) { if (p[i][0] - p[i - 1][0] > 120 && !slaapt(i)) { gat = true; break; } i--; }
  if (gat || i === a && !(a && t - p[a - 1][0] < 60)) return null; // de telefoon mat even niet: dan kun je overal geweest zijn
  // de gemiddelde plek per minuut, terug vanaf het vertrek: zo telt gps-ruis niet als opschuiven
  const m = []; for (let j = a; j >= i; j--) { const k = Math.floor((t - p[j][0]) / 60), b = m[k] ||= [0, 0, 0]; b[0] += p[j][1]; b[1] += p[j][2]; b[2]++; }
  const plek = b => [b[0] / b[2], b[1] / b[2]];
  const eind = m.length - (m.length > STIL + 1 && (m.at(-1)?.[2] || 0) < 5 ? 2 : 1); // in de minuut dat je aankwam reed je nog
  const stil = k => { if (!m[k] || k + STIL > eind) return false; const w = plek(m[k]); let n = 0; for (let j = Math.min(k + ZEKER, eind); j >= k + STIL; j--) if (m[j]) { if (afstand(w, plek(m[j])) >= VERDER) return false; n++; } return n > 0; };
  for (let k = 0; k + STIL <= eind; k++) if (stil(k)) return k ? k * 60 : null; // hiervoor stond je stil: alleen wat erna komt is de rij
  return t - p[i][0];
}

// rijen: per dag een lijst [lift, seconden], de laatste dag achteraan. Geeft { wacht, n, dagen, lift: { nummer: seconden } }, of null als er te weinig is.
export function wachtUit(rijen) {
  const l = rijen.map(r => (r || []).filter(x => Number.isFinite(x?.[1]) && x[1] >= 0)).filter(r => r.length).slice(-DAGEN), al = l.flat(), n = al.length; if (n < 3) return null;
  const op = al.map(x => Math.min(MEEST, x[1] + INSTAP)).sort((a, b) => a - b), mid = (op[(n - 1) >> 1] + op[n >> 1]) / 2, wacht = Math.round((VOORAF * WACHT + n * mid) / (VOORAF + n)); // het midden: een keer lang staan trekt het niet scheef
  const per = new Map(); for (const [id, s] of al) if (id != null) { const q = per.get(id) || [0, 0]; q[0] += Math.min(MEEST, s + INSTAP); q[1]++; per.set(id, q); }
  return { wacht, n, dagen: l.length, lift: Object.fromEntries([...per].map(([id, [s, k]]) => [id, Math.round((wacht + s) / (1 + k))])) }; // een lift die je nam krijgt zijn eigen tijd: de ene rij is de andere niet
}

// ---------- zelf gezet op het blad van een lift: { nummer: { m: minuten, d: dag, n: naam, g: gebied } }. Telt drie dagen, vandaag meegerekend
export const zelfGoed = (q, nu) => !!q && STAPPEN.includes(q.m) && typeof q.d === 'string' && q.d <= nu && Date.parse(nu) - Date.parse(q.d) < DAGEN * 864e5;
export const zelfUit = (l, nu, gebied, naam = () => null) => Object.fromEntries(Object.entries(l || {}).filter(([id, q]) => zelfGoed(q, nu) && q.g === gebied && naam(id) === (q.n ?? null)).map(([id, q]) => [id, Math.max(INSTAP, q.m * 60)]));
// een tik op plus of min, vanaf wat de kaart nu rekent (seconden)
export const volgende = (sec, plus) => { const m = Math.round(sec / 60); return plus ? STAPPEN.find(x => x > m) ?? STAPPEN.at(-1) : STAPPEN.findLast(x => x < m) ?? 0; };

// een stap met de lift in hele minuten, zo dat wachten en rijden samen precies het getal ernaast zijn
export function liftMin(s) { const tot = Math.max(1, Math.round(s.sec / 60)), rit = s.wacht > 0 ? Math.min(tot, Math.max(1, Math.round((s.sec - s.wacht) / 60))) : tot; return { tot, wacht: tot - rit, rit }; } // het rijden is altijd hetzelfde, dus het afronden zit in het wachten
export function liftZin(s, krap = false) { // krap: voor de smalle balk onderweg
  const { wacht, rit } = liftMin(s); return !wacht ? '' : `${duur(wacht * 60)} wachten${s.open != null ? ` tot hij om ${minNaarTijd(s.open)} opengaat` : ''}, ${duur(rit * 60)} ${krap ? 'lift' : 'in de lift'}`;
}
// waar de wachttijd vandaan komt; t komt uit tempoVoor() in samen.js
export function wachtTekst(t) {
  const w = duur(t.wacht ?? WACHT), z = t.zelfN ? ` Bij ${t.zelfN === 1 ? 'een lift geldt' : `${t.zelfN} liften geldt`} de tijd die je zelf zette.` : ' Was de rij langer? Tik op de lift en zet het erbij.'; return (t.rij ? 'Per lift telt de rij mee die de kaart voor dat uur verwacht, en die kan er tien minuten naast zitten.' : t.wachtVan === 'jij' ? `Voor wachten en instappen rekent de kaart ${w} per lift. Dat is gemeten bij je laatste ${t.wachtN} liften; elke lift die je nam heeft zijn eigen tijd, en pauzes tellen niet mee.` : t.wachtVan === 'groep' ? `Voor wachten en instappen rekent de kaart ${w} per lift, gemeten op de dagen van wie meegaat.` : `Voor wachten en instappen rekent de kaart ${w} per lift, een schatting.`) + z;
}
