// Een route of dagplan dat loopt, als bericht in beeld en als melding op je telefoon: wat je nu doet, wat hierna komt en hoe laat je er bent.
// - In beeld: bij elke nieuwe stap kort een bericht bovenin. Werkt overal.
// - Android-app vanaf 1.4: een blijvende melding die zelf doorloopt met het scherm uit (Onderweg.java rekent mee, met dezelfde regels als hier).
// - Browser: die stopt met gps zodra de kaart uit beeld is. De melding laat dan zien waar je was, met de tijd erbij, en gaat weg als je de kaart opent.
// Nooit een adres in de tekst, want dit staat op het vergrendelscherm: thuis heet Thuis.
import { APP } from './config.js';
import { SOORT, afstand } from './route.js';
import { uur } from './bus.js';
import { bewaar, haal, klok, minNaarTijd, nuSec } from './hulp.js';
import { liftZin } from './lifttijd.js';

const LAAT = 120, VERTREK = .03; // zoveel seconden te laat telt echt als te laat; en zo ver langs de kabel zit je in de lift
const PISTE = { groen: 'groene piste', blauw: 'blauwe piste', rood: 'rode piste', zwart: 'zwarte piste', vrij: 'freeride', geen: 'verbindingsstuk' };
export const hoofd = t => t && t[0].toUpperCase() + t.slice(1);

// ---------- een stap in woorden
// s kan ook een pauze zijn uit planStukken; n is de stap erna, naar is waar je heen gaat
export function maakNoem({ D, SOORTNAAM }) {
  const lift = s => { const l = D.liften[s.ref]; return `${SOORTNAAM[l.soort].toLowerCase()}${l.naam ? ' ' + l.naam : ''}`; };
  return function noem(s, n, naar) {
    if (s.pauze) return `pauze bij ${s.naam}`; if (s.s === SOORT.LIFT) return lift(s);
    if (s.s === SOORT.PISTE) { const p = s.piste || (typeof s.ref === 'number' ? D.pd.pistes[s.ref] : null), v = typeof s.ref === 'string' ? D.pd.vlakken[+s.ref.slice(1)] : null, m = p?.naam || v?.n; return (p ? PISTE[p.kleur || 'geen'] : 'pisteveld') + (m ? ' ' + m : ''); }
    if (s.s === SOORT.BUS) return !s.bus ? 'skibus' : `${/^lijn /i.test(s.bus.lijn) ? 'bus ' + s.bus.lijn.toLowerCase() : /^trein/i.test(s.bus.lijn) ? s.bus.lijn.toLowerCase() : 'bus ' + s.bus.lijn} naar ${s.bus.uit}`;
    return n?.s === SOORT.LIFT ? 'lopen naar ' + lift(n) : n?.bus ? 'lopen naar halte ' + n.bus.van : n?.s === SOORT.PISTE ? 'lopen naar de piste' : naar === 'Thuis' ? 'lopen naar huis' : naar ? 'lopen naar ' + naar : 'lopen';
  };
}

// een kort stukje piste of lopen is geen eigen stap: dat hoort bij wat erna komt
export const telt = s => !!s.pauze || s.s === SOORT.LIFT || s.s === SOORT.BUS || s.m >= (s.s === SOORT.PISTE ? 200 : 150);
// de stappen van de route samengevat: l met { t, i (de stap die telt), c, sec, been }, en van[j] zegt bij welke regel stap j hoort
export function samenvat(stappen, noem, doel = () => '') {
  const l = [], van = []; let bij = [];
  stappen.forEach((s, j) => {
    if (!telt(s)) { bij.push(j); return; } const t = noem(s, stappen[j + 1], doel(s)), v = l.at(-1), deel = [...bij, j]; bij = [];
    if (v && v.t === t && v.been === s.been) { v.j.push(...deel); v.i = j; } else l.push({ t, i: j, been: s.been, j: deel });
  });
  if (bij.length) { if (l.length && stappen[bij[0]].been === l.at(-1).been) l.at(-1).j.push(...bij); else { const s = bij.reduce((a, j) => stappen[j].sec > stappen[a].sec ? j : a, bij[0]); l.push({ t: noem(stappen[s], stappen[bij.at(-1) + 1], doel(stappen[s])), i: s, been: stappen[s].been, j: bij }); } }
  l.forEach((r, k) => { r.sec = 0; r.c = []; for (const j of r.j) { van[j] = k; r.sec += stappen[j].sec; r.c.push(...stappen[j].c); } }); return { l, van };
}

// ---------- hoe laat ben je er
// wat er van deze stap nog over is. Een bus rijdt op zijn eigen tijd en een pauze ook: daar telt de klok, niet waar je staat.
// Ben je bij een lift eenmaal vertrokken, dan is het wachten voorbij
export function restStap(s, deel, nu) {
  const aan = s.pauze ? s.aan : s.bus && !s.bus.elke ? s.bus.aan : null, rit = s.pauze ? 0 : (s.bus?.rit || 0) * (1 - deel); return aan != null && nu != null && Math.abs(aan - nu) < 3 * 3600 ? Math.max(rit, aan - nu) : (s.wacht && deel > VERTREK ? s.sec - s.wacht : s.sec) * (1 - deel);
}
// seconden tot het eind van dit been: bij een route de bestemming, bij een dagplan de volgende stop
export const restBeen = (stappen, i, deel, nu) => stappen.reduce((a, s, j) => j > i && s.been === stappen[i].been ? a + s.sec : a, restStap(stappen[i], deel, nu));
// het eerste wat je zo niet meer haalt: een bus met een vaste tijd, of een lift die dichtgaat. uiterst(s) geeft { sec, t } of null
export function telaat(stappen, i, deel, nu, uiterst) {
  let t = nu + restStap(stappen[i], deel, nu); for (let j = i + 1; j < stappen.length; j++) { const u = uiterst(stappen[j]); if (u && t > u.sec + LAAT) return u.t; t += stappen[j].sec; } return '';
}
export function maakUiterst({ D, SOORTNAAM, tot }) { // tot(id): tot welke minuut een lift draait, of null
  return s => { if (s.bus && !s.bus.elke && s.bus.vertrek != null) return { sec: s.bus.vertrek, t: `Je haalt ${/^lijn /i.test(s.bus.lijn) ? s.bus.lijn.toLowerCase() : s.bus.lijn} van ${uur(s.bus.vertrek)} niet. ${s.bus.volgende ? `De volgende gaat om ${uur(s.bus.volgende.dep)}.` : 'Dat was de laatste.'}` };
    const m = s.s === SOORT.LIFT ? tot(s.ref) : null; return m == null ? null : { sec: m * 60, t: `${D.liften[s.ref].naam || SOORTNAAM[D.liften[s.ref].soort]} gaat om ${minNaarTijd(m)} dicht. Dat haal je zo niet.` }; };
}

// ---------- een dagplan als een rij stappen: de benen, de pistes die zelf een stop zijn, en de pauzes
// rest: de stops waar je nog heen gaat, met vooraan waar je nu bent; namen: hoe ze heten; pauze: hoe lang je hier nog staat (seconden)
export function planStukken(u, rest, namen, vanaf, nu, pauze = 0) {
  const l = [], stop = (s, k, been, sec) => { const w = u.tijden[k], rit = s.lijn ? Math.max(60, w.weg - w.aan - (k ? sec : 0)) : 0; if (s.lijn) l.push({ s: SOORT.PISTE, piste: s.piste, m: s.m, sec: rit, c: s.lijn.flat(), been }); if (sec > 60) l.push({ pauze: true, naam: namen[been - 1], m: 0, sec, aan: k ? null : nu + rit + sec, c: [(s.uit || s.ll).slice(0, 2)], been }); };
  u.benen.forEach((b, k) => { const been = vanaf + k; stop(rest[k], k, been, k ? (rest[k].pauze || 0) * 60 : pauze); for (const s of b.r?.stappen || []) l.push({ ...s, been }); }); return l;
}

// ---------- wat is er nieuw ten opzichte van wat er stond
export function nieuws(was, nu) { return !was || was.id !== nu.id ? 'begin' : nu.mis && nu.mis !== was.mis ? 'mis' : nu.t !== was.t ? 'stap' : ''; }
// de regel onder wat je nu doet
export const onder = z => z.mis || [z.na && `Daarna ${z.na}.`, z.om && `${z.doel || 'Klaar'} rond ${z.om}.`].filter(Boolean).join(' ');

const TAG = 'route', IOS = /iPhone|iPad|iPod/.test(globalThis.navigator?.userAgent || '') || /Macintosh/.test(globalThis.navigator?.userAgent || '') && globalThis.navigator?.maxTouchPoints > 1;
export function maakRoutemeld({ D, S, SOORTNAAM, stand, routeModus, schakel, melding, stapteken, vers, zak }) {
  const A = APP ? window.PistekaartApp : null, app = !!A?.routeZet, sw = APP ? null : navigator.serviceWorker, web = !!sw && 'Notification' in window, noem = maakNoem({ D, SOORTNAAM });
  const uiterst = maakUiterst({ D, SOORTNAAM, tot: id => stand.lift(id)?.tot ?? null }), bron = { route: null, plan: null }, vat = new WeakMap(), gezegd = new Map(); let z = null, naarApp = null;

  // ---------- mag het en wil je het. In de app staat de melding aan zodra de telefoon het toestaat, in de browser pas als je er zelf om vraagt
  const inBeeld = () => haal('stapbericht', true) !== false, mag = () => app ? !!A.routeMag() : web && Notification.permission === 'granted', wil = () => haal('routemeld', null) ?? app, tel = () => (app || web) && wil() && mag();

  // ---------- van een route of plan naar tekst
  const dicht = (stappen, i) => { if (routeModus() !== 'nu') return ''; const s = stappen.slice(i + 1).find(s => s.s === SOORT.LIFT && stand.lift(s.ref)?.s === 'd'); return s ? `${hoofd(noem(s))} is nu dicht. Open je route voor een andere weg.` : ''; };
  // d: { id, stappen, stap, deel, mis (tekst), doel: s => naam, volgt: loop je hem nu, tijd: rekent hij met de klok van nu, stil: nu even geen bericht }
  function staat(d) {
    let g = vat.get(d.stappen); if (!g) vat.set(d.stappen, g = samenvat(d.stappen, noem, d.doel)); const k = g.van[d.stap], r = g.l[k], n = g.l[k + 1], nu = nuSec(), s = d.stappen[d.stap];
    return { op: new Date(), id: d.id, g, k, d, s: d.stappen[r.i], t: r.t, na: n?.t || '', vast: d.mis || (d.tijd ? dicht(d.stappen, d.stap) : ''), doel: d.doel(s), om: d.tijd ? uur(nu + restBeen(d.stappen, d.stap, d.deel, nu)) : '', get mis() { return this.vast || this.laat; }, laat: d.tijd ? telaat(d.stappen, d.stap, d.deel, nu, uiterst) : '' };
  }
  function toon(d, stil) {
    const nu = staat(d), wat = stil ? '' : nieuws(z, nu); z = nu; const zeg = wat === 'mis' ? z.mis : wat === 'stap' ? z.t : '', luid = !!zeg && !(Date.now() - (gezegd.get(zeg) || 0) < (wat === 'mis' ? 600e3 : 90e3)) /* springt hij heen en weer, dan niet elke keer */; if (wat === 'begin') { gezegd.clear(); gezegd.set(z.t, Date.now()); if (z.mis) gezegd.set(z.mis, Date.now()); } if (luid) gezegd.set(zeg, Date.now());
    if (luid && !d.stil && !document.hidden && inBeeld()) { if (wat === 'mis') melding(z.mis, null, null, 9000); else if (!zak()) melding(`Nu ${z.t}\n${[liftZin(z.s), z.na ? 'Hierna: ' + z.na : 'Daarna ben je er'].filter(Boolean).join('. ')}`, null, null, 7000, stapteken(z.s)); navigator.vibrate?.(wat === 'mis' ? [80, 80, 80] : 60); }
    if (app) naarTelefoon(d); else if (document.hidden) toonWeb();
  }

  // welk deel van de lijn van een regel voor de lift ligt: het stukje piste of lopen ernaartoe hoort bij dezelfde regel
  const lang = c => { let m = 0; for (let i = 1; i < c.length; i++) m += afstand(c[i - 1], c[i]); return m; }, voor = (r, stappen) => { const a = r.j.filter(j => j < r.i).reduce((m, j) => m + lang(stappen[j].c), 0); return a / (a + lang(stappen[r.i].c) || 1); };
  // ---------- Android-app: de hele route gaat een keer mee, daarna alleen waar je bent. Met de kaart uit beeld loopt Onderweg.java zelf verder
  function naarTelefoon(d) {
    if (!tel() || !d.volgt || !S.gps) return telefoonWeg(); const nu = nuSec(), ms = s => Math.round(Date.now() + (s - nu) * 1000);
    if (naarApp !== d.stappen) {
      naarApp = d.stappen; const l = z.g.l.map(r => { const s = d.stappen[r.i], u = d.tijd && uiterst(s), vo = s.wacht ? voor(r, d.stappen) : 0, bus = s.bus && !s.bus.elke && s.bus.aan != null; return { t: r.t, d: d.doel(s), n: r.been || 0, s: Math.round(r.sec), c: r.c.flatMap(p => [+p[0].toFixed(5), +p[1].toFixed(5)]), ...(s.s === SOORT.BUS ? { b: 1 } : {}), ...(bus ? { a: ms(s.bus.aan), r: Math.round(s.bus.rit) } : {}), ...(s.wacht ? { r: Math.round((s.sec - s.wacht) / (1 - vo)), v: +(vo + VERTREK * (1 - vo)).toFixed(4) } : {}) /* r: het rijden, v: vanaf hier ben je vertrokken */, ...(s.pauze ? { p: 1, ...(s.aan != null ? { a: ms(s.aan) } : {}) } : {}), ...(u ? { u: ms(u.sec), w: u.t } : {}) }; });
      A.routeZet(JSON.stringify({ id: d.id, e: d.tijd ? 1 : 0, l, tot: Date.now() + (d.stappen.reduce((a, s, j) => j > d.stap ? a + s.sec : a, restStap(d.stappen[d.stap], d.deel, nu)) + 7200) * 1000 }));
    }
    // hoe ver je bent in deze regel: de korte stukjes ervoor tellen mee. Of je te laat bent rekent de app zelf uit, met de klok van dat moment
    const r = z.g.l[z.k], v = r.j.reduce((a, j) => a + (j < d.stap ? d.stappen[j].sec : j === d.stap ? d.stappen[j].sec * d.deel : 0), 0), s = d.stappen[r.i], vo = s.wacht ? voor(r, d.stappen) : 0, deel = r.sec ? Math.min(1, v / r.sec) : 0;
    A.routeStap(z.k, !s.wacht ? deel : d.stap === r.i ? vo + d.deel * (1 - vo) : Math.min(deel, vo), z.vast); // bij een lift hoe ver je op de lijn bent, want daar loopt de tijd niet gelijk mee op
  }
  function telefoonWeg() { if (naarApp) { naarApp = null; A.routeWeg(); } }

  // ---------- browser: een melding zolang de kaart uit beeld is. Alles om de beurt, anders komt weghalen soms voor neerzetten
  let rij = Promise.resolve(), actief = null; const beurt = f => { rij = rij.then(f).catch(e => console.warn('routemelding', e)); }, regs = async () => { const r = await sw.getRegistration(); actief = r?.active || null; return actief && r; };
  const webWeg = () => { if (web && Notification.permission === 'granted') beurt(async () => { for (const n of await (await regs())?.getNotifications({ tag: TAG }) || []) n.close(); }); };
  function toonWeb() {
    if (!tel() || !z?.d.volgt) return; const m = z, titel = `Om ${klok(m.op)}: ${m.t}`, body = `${onder(m)} Tik voor waar je nu bent.`;
    beurt(async () => { if (!document.hidden || !z) return; const r = await regs(); if (!r) return; await r.showNotification(titel, { body, tag: TAG, lang: 'nl', icon: 'iconen/icoon-192.png', badge: 'iconen/melding.png', silent: true, timestamp: +m.op, data: { u: '' } }); if (!document.hidden || !z) for (const n of await r.getNotifications({ tag: TAG })) n.close(); });
  }
  if (web) {
    document.addEventListener('visibilitychange', () => document.hidden ? toonWeb() : webWeg()); webWeg(); // van een vorige keer
    addEventListener('pagehide', () => { if (z) (sw.controller || actief)?.postMessage({ weg: TAG }); }); // het tabblad gaat dicht: de service worker haalt hem weg (bouw/sw_melding.js)
  }

  // ---------- aan en uit
  if (app && !haal('loop', null) && !(Date.now() - haal('onder', 0) < 4 * 3600e3)) A.routeWeg(); // een nieuwe start zonder route: dan hoort er ook geen melding te staan
  function zet(wie, d) { bron[wie] = d; if (wie === 'route' || !bron.route) toon(d); }
  function weg(wie) { if (!bron[wie]) return; bron[wie] = null; const d = bron.route || bron.plan; if (d) return toon(d, true); z = null; if (app) telefoonWeg(); else webWeg(); }
  let klaar = null; if (APP) window.routeMag = ja => { const k = klaar; klaar = null; k?.(ja); };
  // altijd na een tik: de telefoon vraagt het maar een paar keer, en een vraag uit het niets krijgt nee
  async function vraag() { if (mag()) return true; if (app) return new Promise(k => { klaar = k; A.routeVraag(); }); try { return await Notification.requestPermission() === 'granted'; } catch { return false; } }
  async function zetTel(aan) {
    if (!aan) { bewaar('routemeld', false); if (app) telefoonWeg(); else webWeg(); return vers(); }
    const ja = await vraag(); if (ja) bewaar('routemeld', true); vers(); if (!ja) return melding(app ? 'Je telefoon houdt meldingen van Pistekaart tegen.' : 'Je browser houdt meldingen van deze kaart tegen. Zet ze aan bij de rechten van deze site.', app ? 'Instellingen' : null, app ? () => A.routeInstel() : null, 9000);
    if (app && z) naarTelefoon(z.d); melding(app ? 'Je route staat nu ook in je meldingen.' : 'Aan. Zet je scherm uit en je laatste stap staat bij je meldingen.');
  }
  // in de opties van een route en van een plan
  const UITLEG = app ? 'Wat je nu doet en wat hierna komt, ook op slot. Je gps blijft daarvoor aan' : `Wat je deed en wat hierna komt, met de tijd erbij. Hij loopt pas verder als je de kaart weer opent${IOS ? '' : '. In de Android-app vanaf 1.4 loopt hij wel door'}`;
  const opties = () => schakel('stapbericht', inBeeld(), 'Bericht bij elke stap', { uitleg: 'Bovenin de kaart, zolang je route loopt' }) + (app || web ? schakel('routemeld', tel(), 'Melding op je telefoon', { uitleg: UITLEG }) : '');
  // een keer, vlak na je eerste Start: hier is hij, wil je hem
  function voorstel() { if (!(app || web) || tel() || haal('routemeld', null) === false || haal('routemeldvraag', false) || web && Notification.permission === 'denied') return; let n = 8; const kijk = () => { if (!z || tel()) return; if (!$melding().hidden) return n-- && setTimeout(kijk, 2000); /* er staat nog iets anders */ bewaar('routemeldvraag', true); melding('Wil je je volgende stap ook als melding zien?', 'Zet aan', () => zetTel(true), 12000); }; setTimeout(kijk, 1200); }
  const $melding = () => document.querySelector('#melding');
  return { zet, weg, opties, voorstel, DOE: { stapbericht: () => { bewaar('stapbericht', !inBeeld()); vers(); }, routemeld: () => zetTel(!tel()) }, nu: () => z && { t: z.t, na: z.na, om: z.om, mis: z.mis, doel: z.doel, onder: onder(z) } };
}
