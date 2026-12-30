// Verwachte rij bij een lift, uit plek, capaciteit, uur en dag. Een schatting, geen meting: zeg op het scherm altijd "Verwacht". De aannames staan in RIJEN.md, kop Schatting.
// Het zware werk is al gedaan in bouw/05j_rijschat.mjs. Geef data/rijschat.json een keer aan zetSchat(), daarna is verwacht() een som van niets.
import { liftSleutel, niveau } from './rijen.js';
import { dag, nuSec } from './hulp.js';

export const OPEN = [9 * 60, 16.5 * 60];  // zonder openingstijden van het station
export const MEEST = 30, STAP = 5;        // hoger zeggen we nooit, en nooit preciezer dan vijf minuten
export const HELLING = 12, VRIJ = .75;    // minuten rij per keer dat een lift vol zit, en zo vol mag hij zijn voor er een rij staat. Geijkt op drie gemeten rijen
// per half uur vanaf 9:00. BERG: het gemiddelde van vijf webcams, mensen in beeld van 28 tot en met 30 december 2026, het drukste moment is 1 (node bouw/05j_rijschat.mjs vorm). DAL: iedereen wil in het eerste uur omhoog (een aanname)
export const BERG = [.23, .4, .66, .87, .98, 1, .96, .8, .66, .57, .58, .66, .74, .75, .64, .55], DAL = [.7, 1, 1, .7, .45, .3, .25, .2, .2, .2, .15, .1, .1, .05, 0, 0];
const tussen = (l, m) => { const x = Math.max(0, Math.min(l.length - 1, (m - 540) / 30)), i = Math.floor(x); return l[i] + ((l[i + 1] ?? l[i]) - l[i]) * (x - i); }, glijd = (m, van, tot) => Math.max(0, Math.min(1, (m - van) / (tot - van)));

// hoe druk de dag is: 1 is een gewone dag in de kerstweek, want daar komen de metingen vandaan. De rest is een aanname
export function dagDruk(d) { // d: 'JJJJ-MM-DD'
  const w = new Date(d + 'T12:00Z').getUTCDay(), md = d.slice(5);
  if (md === '01-01') return .7;                                        // uitslapen
  if (md >= '12-19' || md <= '01-03') return w === 6 ? .6 : w === 0 ? .85 : md === '12-25' ? .7 : 1; // zaterdag wisseldag, zondag de eerste skidag
  if (md >= '02-06' && md <= '03-07') return w === 6 ? .6 : 1;          // Franse wintervakantie, ongeveer
  return w === 6 || w === 0 ? .65 : .45;
}
let S = null; const OEFEN = ['loopband', 'touwlift']; // de loopband bij Pré la Joux heet net als de stoeltjeslift ernaast
export const zetSchat = d => { S = d?.v === 1 && d.l && typeof d.l === 'object' ? d : null; };
// hoeveel keer vol de lift zit als het op de berg op zijn drukst is: de weg heen tot na de lunch, dan steeds meer de weg terug
const mix = ([heen, terug, rond], m) => heen / 100 * (1 - .7 * glijd(m, 810, 900)) + rond / 100 + terug / 100 * glijd(m, 780, 900);
/* minuten rij om minuut m, nog niet afgerond. r = [heen, terug, rond, uit het dal, camera]. De rij gaat met het uur mee zoals de webcams, dus met de lunch niet verder omlaag dan daar te zien was.
   Staat er op de lift zelf een camera, dan telt de vorm van die ene */
export function ruw(r, m, druk = 1) {
  const rij = v => Math.max(0, HELLING * (druk * v - VRIJ)), eigen = S?.u?.[r[4] - 1];
  const gewoon = q => r[3] ? rij(r[0] / 100 * tussen(DAL, q) + tussen(BERG, q) * (mix(r, q) - mix([r[0], 0, 0], q))) : tussen(BERG, q) * rij(mix(r, q));
  if (!eigen) return gewoon(m); let top = 0; for (let q = 540; q <= 990; q += 30) top = Math.max(top, gewoon(q)); return top * tussen(eigen, m) / 100;
}

// staat er een camera beneden bij de rij (k: minuten per half uur, uit hoe vol het rijvak stond in de kerstweek), dan telt die in plaats van het model. Op een rustiger dag krimpt de rij harder dan het aantal mensen, net als in ruw()
const eigenRij = (s, m, druk) => Math.max(0, druk * tussen(S.k[s], m) - HELLING * VRIJ * (1 - druk));
// { min, niveau }, of null: de lift staat nu stil, of we hebben er geen idee van (oefenliftjes, een ander gebied). uren: { van, tot } in minuten, als het station ze geeft
export function verwacht(l, nu, uren = null) {
  const s = l?.c?.length && !OEFEN.includes(l.soort) ? liftSleutel(l) : null, r = s && S?.l[s]; if (!Array.isArray(r)) return null; const d = new Date(nu); if (isNaN(d)) return null; const m = nuSec(d) / 60; if (!(m >= (uren?.van ?? OPEN[0]) && m < (uren?.tot ?? OPEN[1]))) return null;
  const min = Math.min(MEEST, Math.round((S.k?.[s] ? eigenRij(s, m, dagDruk(dag(d))) : ruw(r, m, dagDruk(dag(d)))) / STAP) * STAP); if (min < STAP && S.o?.includes(s)) return null; return { min, niveau: niveau(min) };
}
