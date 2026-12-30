// Dagplannen en de groep. Krijgt de bouwstenen van app.js mee als x; het rekenwerk zit in plan.js, de server in groep.js.
import { esc, getal, meters, duur, klok, dag, nuSec, minNaarTijd, bewaar, haal, KLEUR } from './hulp.js';
import { icoon } from './iconen.js';
import { afstand, SOORT } from './route.js';
import { reken, rit, spelen, inStukjes, overslaan, tempoUit, naarLink, uitLink } from './plan.js';
import { maakSkidag } from './skidagscherm.js';
import { maakAfspreken } from './afspreekscherm.js';
import * as groep from './groep.js';
import { maakGroepen } from './groepen.js';
import { busZin } from './bus.js';
import { maakMeldingen } from './meldingen.js';
import { wisFeedback } from './feedbackscherm.js';
import { APP, BASIS } from './config.js';
import { ml, fc, lijn } from './kaart.js';
import { GB, LINK, inKader, gebiedVan } from './gebied.js';
import { zetKeuze, tekenStappen, stopMerken, busMerken, LIFTKLEUR } from './routebeeld.js';
import { voortgang } from './onderweg.js';
import { planStukken } from './routemeld.js';
import { liftZin, wachtTekst, zelfUit } from './lifttijd.js';

const { G } = groep, LAATST = [GB.laatste_dag].find(d => d >= dag(new Date())) || dag(new Date(Date.now() + 7 * 864e5)), KEUZE = { rustig: 1.4, normaal: 1, vlot: .75 };
const LIDKLEUR = ['#eb580b', '#7600da', '#0e5e56', '#b70395', '#2c7efd', '#169b4c', '#a9020d', '#8c8291']; // ver uit elkaar, ook wie rood en groen slecht ziet: dit zijn ook de lijnen op de kaart van de groep
const eerste = n => (n || '?').trim()[0].toUpperCase(), en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1);
const nieuwId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => (b % 36).toString(36)).join('');

export const TOTUITLEG = 'Snelheid, hoogtemeters, afstand, afdalingen, welke pistes je reed en hoe vaak je viel. Je gps-lijn blijft op je telefoon';
export function maakSamen(x) {
  const { $, D, S, R, map, net, stand, toon, sluit, tabAan, melding, vraag, openZoek, merk, pas, seg, schakel, knopA, tip, leegte, bord, vak, kop, plek, kleurVan, pnaam, SOORTNAAM } = x;
  const vandaag = () => dag(new Date()), dagNaam = x.dagNaam;
  let P = null, los_ = null, open = -1, sp = null, L = haal('loop', null), live = null; if (L?.dag !== vandaag()) L = null;

  // ---------- tempo: vast gekozen, of uit je bijgehouden dagen
  const eigen = () => { const lw = haal('liftrij', {}); return tempoUit(Object.entries(haal('dagsom', {})).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d, q]) => ({ ...q, rij: !q.g || q.g === GB.id ? lw[d] : null }))); };
  // wat je zelf bij een lift zette gaat voor alles, ook voor wat Mijn dag mat
  const zelfRij = () => zelfUit(haal('rijzelf', {}), vandaag(), GB.id, id => D.liften[id]?.naam || null);
  function tempoVoor(leden) { const t = tempoReken(leden), z = zelfRij(), n = Object.keys(z).length; return n ? { ...t, wachtLift: { ...t.wachtLift, ...z }, zelfN: n } : t; }
  function tempoReken(leden = []) {
    if (KEUZE[R.tempo]) { const e = eigen(); return { tempo: KEUZE[R.tempo], bron: 'keuze', ...(e?.wacht ? { wacht: e.wacht, wachtVan: 'jij', wachtLift: e.wachtLift, wachtN: e.wachtN } : {}) }; } // het tempo gaat over rijden: in de rij sta je even lang
    const l = leden.map(m => ({ n: m.id === G.ik?.id ? 'je eigen' : m.naam, tempo: m.id === G.ik?.id ? eigen()?.tempo ?? m.tempo : m.tempo, wacht: m.id === G.ik?.id ? eigen()?.wacht ?? m.wacht : m.wacht })).filter(m => m.tempo); const e = eigen(); if (e && !l.some(m => m.n === 'je eigen') && !leden.length) l.push({ n: 'je eigen', ...e });
    if (!l.length) return { tempo: 1, bron: 'geen' }; const traag = l.reduce((a, b) => b.tempo > a.tempo ? b : a), w = l.map(m => m.wacht).filter(Boolean).sort((a, b) => a - b); /* samen sta je in dezelfde rij: het midden, niet de langste */ return { tempo: traag.tempo, ...(w.length ? { wacht: w[(w.length - 1) >> 1], wachtVan: leden.length ? 'groep' : 'jij' } : {}), ...(e?.wachtLift ? { wachtLift: e.wachtLift, wachtN: e.wachtN } : {}), bron: traag.n, aantal: l.length };
  }
  const tempoSeg = () => seg([['tempo:eigen', 'Eigen', !KEUZE[R.tempo]], ['tempo:rustig', 'Rustig', R.tempo === 'rustig'], ['tempo:normaal', 'Normaal', R.tempo === 'normaal'], ['tempo:vlot', 'Vlot', R.tempo === 'vlot']]);
  const tempoTekst = (t = tempoVoor()) => (t.bron === 'keuze' ? 'Tijden zijn een schatting met het tempo dat je koos.' : t.bron === 'geen' ? 'Tijden zijn een schatting. Hou een dag bij met Mijn dag, dan rekent de kaart met je eigen tempo.' : `Tijden komen uit ${t.bron === 'je eigen' ? 'je eigen tempo' : `het tempo van ${esc(t.bron)}, de langzaamste die meegaat`}.`) + ' ' + wachtTekst({ ...t, rij: x.rijVerwacht?.() });

  // ---------- plan: van opgeslagen stops naar iets waar je mee kunt rekenen
  function los(s) {
    if (s.thuis) return S.thuis ? { ll: S.thuis.ll, thuis: true, pauze: s.pauze || 0 } : null; const r = { ll: s.ll, pauze: s.pauze || 0 }; if (s.t !== 'p') return r;
    const q = D.pd.pistes[s.id], p = q && (pnaam(q) === s.n || q.oud?.includes(s.n)) ? q : D.pd.pistes.find(q => pnaam(q) === s.n && afstand(D.pd.wegen[q.w[0]].c[0], s.ll) < 300); if (!p) return r;
    return { ...r, ...rit(D.pd, p) };
  }
  const leden = p => (p.mee || []).map(i => G.stand?.leden.find(l => l.id === i)).filter(Boolean);
  function opties(p) {
    const modus = p.dag === vandaag() && x.routeModus() === 'nu' ? 'nu' : stand.draaidag ? 'dag' : 'niets', o = x.opties(modus), mee = leden(p), t = tempoVoor(p.groep ? mee : []);
    return { ...o, dag: p.dag, max: p.max, geenSleep: o.geenSleep || !!p.geenSleep, alleenOpen: modus !== 'niets', bord: R.bord || mee.some(l => l.bord), tempo: t.tempo, wacht: t.wacht, wachtLift: t.wachtLift, modus, t };
  }
  const autoNaam = p => { const l = [...new Set(p.stops.slice(1).filter(s => !s.thuis && s.n !== p.stops[0]?.n).map(s => s.n))]; return l.length ? l.length > 2 ? `${l[0]}, ${l[1]} en meer` : en(l) : 'Dagplan'; };
  const dagen = () => { const l = []; for (let d = new Date(vandaag() + 'T12:00'); dag(d) <= LAATST || !l.length; d = new Date(+d + 864e5)) l.push(dag(d)); return l; };
  const kort = d => d === vandaag() ? 'Vandaag' : d === dag(new Date(Date.now() + 864e5)) ? 'Morgen' : dagNaam(d, { weekday: 'short', day: 'numeric' });
  const planVan = id => { const p = groep.alle().find(q => q.id === id); return p ? structuredClone(p) : null; };
  const pauzeT = m => m % 60 ? duur(m * 60) : m / 60 + ' uur';
  const uur = s => minNaarTijd(Math.round(s / 60)), NB = '\u00a0';
  const vast = n => n.length < 21 && !n.includes(' - ') ? n.replace(/ /g, NB) : n, heel = p => esc(p.stops.reduce((t, s) => s.n ? t.replaceAll(s.n, vast(s.n)) : t, p.naam)); // een korte naam breekt niet middenin af
  // waar de uitkomst van afhangt: zolang dit gelijk blijft hoeft er niets opnieuw gerekend. Nu op de berg telt de tijd ook mee
  const sleutelVan = (p, o) => JSON.stringify([p.stops, p.dag, p.start, p.max, S.thuis?.ll, o.tempo, o.wacht, o.wachtLift, o.rijMerk, o.bord, o.geenSleep, o.geenBus, o.ster?.merk, stand.data?.t, o.modus, o.modus === 'nu' && Math.floor(Date.now() / 6e5)]);
  function wijzig(f) { if (!P || (!P.mijn && !P.los)) return; f(P); if (!P.eigenNaam) P.naam = autoNaam(P); sp = null; if (!P.los) groep.planOp(P); toonPlan(); }

  // een plan of afspraak als regel in een lijst: hier, en op Vandaag
  const rij = p => { if (afspreken.is(p)) return afspreken.planRij(p); const m = leden(p).map(q => q.id === G.ik?.id ? 'jij' : q.naam), wie = p.mijn ? p.groep && m.length > 1 ? 'met ' + en(m.filter(n => n !== 'jij')) : '' : 'van ' + (G.stand.leden.find(q => q.id === p.van)?.naam || 'iemand'); return `<button class="rij pijl" data-do="plan:${esc(p.id)}"><span class="bord vk" style="--k:${p.mijn ? '#0071e3' : '#5e5ce6'}">${icoon(p.mijn ? 'plan' : 'groep')}</span><span class="m"><b>${esc(p.naam)}</b><small>${[p.stops.length === 1 ? '1 stop' : p.stops.length + ' stops', esc(wie), L?.id === p.id ? 'bezig' : ''].filter(Boolean).join(', ')}</small></span><span class="r cijfer">${minNaarTijd(p.start)}</span></button>`; };
  function toonPlannen() {
    S.rt = 'plan'; tabAan('route'); S.res = null; x.tekenRoute(null); merk([]); P = null; los_ = null; const l = groep.alle(), nu = l.filter(p => p.dag >= vandaag()).sort((a, b) => a.dag.localeCompare(b.dag) || a.start - b.start), oud = l.filter(p => p.dag < vandaag()).sort((a, b) => b.dag.localeCompare(a.dag));
    const perDag = [...new Set(nu.map(p => p.dag))].map(d => `<h3 class="kopje">${['Vandaag', 'Morgen'].includes(kort(d)) ? kort(d) : dagNaam(d)}</h3><div class="groep">${nu.filter(p => p.dag === d).map(rij).join('')}</div>`).join('');
    toon(`<h2>Route</h2>${kiesSeg('plan')}
      ${nu.length ? perDag : leegte('plan', 'Plan je dag', 'Zeg wat je leuk vindt en krijg een hele dag, of kies zelf waar jullie heen willen. Je ziet hoe laat je waar bent en of je de laatste lift haalt.').replace('class="leegte"', 'class="leegte smal"')}
      <div class="kn"><button class="k hoofd" data-do="skidag">${icoon('piste')}Plan mijn dag</button><button class="k" data-do="plannieuw">${icoon('plus')}Nieuw plan</button></div>
      ${G.sleutel ? '' : `<div class="groep"><button class="rij pijl" data-do="groep">${vakG()}<span class="m"><b>Samen plannen</b><small>Log in bij de groep, dan ziet iedereen het plan</small></span></button></div>`}
      ${oud.length ? `<div class="groep"><details><summary class="rij"><span class="m"><b>Eerdere plannen</b></span></summary>${oud.map(rij).join('')}</details></div>` : ''}`, { id: 'plannen' });
  }
  const vakG = () => `<span class="bord vk" style="--k:#5e5ce6">${icoon('groep')}</span>`;
  const kiesSeg = k => seg([['rt:route', 'Route', k === 'route'], ['rt:plan', 'Plannen', k === 'plan']]);
  const beginTijd = d => { const n = nuSec() / 60; return d === vandaag() && n > 570 ? Math.min(960, Math.ceil(n / 15) * 15) : 570; };
  function nieuw() {
    const n = nuSec() / 60, d = n > 14.5 * 60 && vandaag() < LAATST ? dag(new Date(Date.now() + 864e5)) : vandaag();
    P = { id: nieuwId(), naam: 'Dagplan', dag: d, start: beginTijd(d), max: R.max, stops: S.thuis ? [{ thuis: 1, n: 'Thuis', pauze: 0 }] : [], groep: !!G.sleutel, mijn: true, mee: G.ik ? [G.ik.id] : [] }; open = -1; sp = null; if (S.thuis) groep.planOp(P); toonPlan(); openZoek('stop');
  }
  function stopErbij(p) {
    if (!P) return; if (p.t === 'gps' && !p.ll) return melding('Nog geen gps. Kies de plek op de kaart.');
    const eten = p.t === 'q' && D.plekken[p.id]?.c === 'eten', s = p.thuis ? { thuis: 1, n: 'Thuis', pauze: 0 } : { t: ['p', 'l', 'lb', 'q'].includes(p.t) ? p.t : 'x', id: p.t === 'gps' || p.id == null ? null : p.id, n: (p.t === 'gps' ? 'Waar ik was' : p.naam).slice(0, 60), ll: p.ll.filter(v => v != null).map((v, i) => i < 2 ? +v.toFixed(6) : Math.round(v)), pauze: eten ? 60 : 0 };
    if (P.stops.length >= 16) return melding('Een plan kan zestien stops hebben.'); open = -1; wijzig(q => q.stops.length > 1 && q.stops.at(-1).thuis && !s.thuis ? q.stops.splice(-1, 0, s) : q.stops.push(s)); // thuis blijft het eind
  }

  // ---------- wat er tussen twee stops gebeurt: een korte regel per lift, bus of piste. Een bus krijgt zijn tijd en haltes, want die mis je
  const PISTESOORT = { groen: 'Groene piste', blauw: 'Blauwe piste', rood: 'Rode piste', zwart: 'Zwarte piste', vrij: 'Freeride', geen: 'Verbindingsstuk' };
  const VELDSOORT = { groen: 'Groen pisteveld', blauw: 'Blauw pisteveld', rood: 'Rood pisteveld', zwart: 'Zwart pisteveld', vrij: 'Freeride', geen: 'Pisteveld' };
  const PLEKSOORT = { eten: 'Eten', wc: 'Toilet', hulp: 'Hulp', winkel: 'Winkel', ski: 'Skiwinkel', bus: 'Bushalte', uitzicht: 'Uitzicht', top: 'Top', col: 'Pas', plaats: 'Dorp' };
  const wat = (s, l) => s.t === 'p' ? l?.piste ? `${PISTESOORT[kleurVan(l.piste)]}, ${meters(l.m)}` : 'Piste' : s.t === 'l' || s.t === 'lb' ? SOORTNAAM[D.liften[s.id]?.soort] || 'Lift' : s.t === 'q' ? PLEKSOORT[D.plekken[s.id]?.c] || '' : '';
  const halte = ll => { let b = null; for (const q of D.plekken) if (q.c === 'bus' && q.n) { const d = afstand(q.ll, ll); if (d < 350 && (!b || d < b.d)) b = { d, n: q.n }; } return b && esc(b.n); };
  function busRij(s, n) {
    const b = s.bus, regel = (naam, t, l, bij) => `<div class="busvak"><button class="rij busrij" data-do="stap:${n}">${vak('bus')}<span class="m"><span class="busk"><b>${naam}</b><b class="cijfer">${t}</b></span><span class="halte">${l.filter(q => q[1]).map(([k, v]) => `<small>${k}</small><small>${v}</small>`).join('')}</span>${bij.filter(Boolean).map(q => `<small>${q}</small>`).join('')}</span></button>${b && x.kan?.('buslijn') ? `<button class="tijden" data-do="buslijn:${b.l}:${b.vanH}" aria-label="Alle tijden van ${esc(b.lijn)}">${icoon('klok')}Tijden</button>` : ''}</div>`;
    if (!b) { const a = halte(s.c[0]), z = halte(s.c.at(-1)); return regel('Skibus', '', [['Instappen', a], ['Uitstappen', z !== a && z]], ['Rijdt niet altijd: kijk op het bord bij de halte']); }
    const m = q => Math.max(1, Math.round(q / 60)), om = b.vertrek != null && (!b.elke || b.eerst), na = om && !b.elke && b.volgende ? m(b.volgende.dep - b.vertrek) : 0, eind = b.elke && b.laatste?.eind !== 'pistes' && b.laatste?.t, let_ = busZin(b).let;
    return regel(/^Trein/.test(b.lijn) ? esc(b.lijn) : 'Bus ' + esc(b.lijn.replace(/^L/, 'l')), om ? (b.ongeveer || b.elke ? 'rond ' : '') + uur(b.vertrek) : b.elke ? `elke ${m(b.elke)} min` : '', [
      ['Instappen', esc(b.van)], ['Uitstappen', `${esc(b.uit)}, ${b.haltes === 1 ? '1 halte' : b.haltes + ' haltes'}`], ['Richting', b.naar !== b.uit && esc(b.naar || '')]], [
      b.vertrek == null && !b.elke && 'Tijden niet bekend: kijk op het bord bij de halte', om && !b.elke && !b.volgende ? '<span class="let">Dit is de laatste</span>' : na >= 20 && `De volgende gaat pas ${na < 90 ? `${na} min later` : 'om ' + uur(b.volgende.dep)}`,
      eind && b.vertrek != null && eind - b.vertrek < 5400 && `<span class="let">De laatste gaat om ${uur(eind)}</span>`, let_ && esc(let_)]);
  }
  function legregel(b, vanaf, modus, van, naar) {
    if (!b.r) return '<li class="been fout"><p>Hier is geen route gevonden</p></li>';
    // rijd je nog even door op de piste van de stop zelf, dan staat die er al
    const st = b.r.stappen, dag_ = modus === 'dag', zelf = new Set(), op = (l, p) => { for (const s of l) if (p && s.s === SOORT.PISTE && s.ref === p.id) zelf.add(s); else break; }; op(st, van?.piste); op([...st].reverse(), naar?.piste);
    const telt = s => s.s === SOORT.LIFT || s.s === SOORT.BUS || s.m >= (s.s === SOORT.PISTE ? 300 : 150) /* een kort stukje naar de lift hoort bij die lift */, lang = st.some(telt) || zelf.size ? null : st.reduce((a, s) => !a || s.sec > a.sec ? s : a, null);
    const regel = (s, j) => {
      if (zelf.has(s) || !telt(s) && s !== lang) return ''; if (s.s === SOORT.BUS) return busRij(s, vanaf + j); let t, soort, naam = '', q = null;
      if (s.s === SOORT.LIFT) { const l = D.liften[s.ref]; t = vak(l.soort); soort = SOORTNAAM[l.soort]; naam = l.naam; q = dag_ ? stand.dagLift(s.ref)?.s : stand.lift(s.ref)?.s; }
      else if (s.s === SOORT.PISTE) { const p = typeof s.ref === 'number' ? D.pd.pistes[s.ref] : null, v = typeof s.ref === 'string' ? D.pd.vlakken[+s.ref.slice(1)] : null, k = p ? kleurVan(p) : v?.k || 'geen'; t = bord(k); soort = p ? PISTESOORT[k] : VELDSOORT[k]; naam = p ? p.naam : v?.n; q = p && (dag_ ? stand.dagPiste(p.id) : stand.piste(p.id)); }
      else { t = vak('lopen'); soort = `Lopen, ${meters(s.m)}`; }
      return `<button class="rij" data-do="stap:${vanaf + j}">${t}<span class="m">${soort}${naam ? ` <b>${esc(vast(naam))}</b>` : ''}${s.s === SOORT.LIFT && liftZin(s) ? `<small>${liftZin(s)}</small>` : ''}</span><span class="r">${q === 'd' && modus !== 'niets' ? '<b class="weg">Dicht</b>' : duur(s.sec)}</span></button>`;
    };
    return `<li class="been ${b.fout ? 'fout' : ''}">${b.fout ? `<p>${b.fout === 'laat' ? 'Te laat voor een lift' : 'Er is onderweg iets dicht'}</p>` : ''}${st.map(regel).join('')}</li>`;
  }
  const stapper = (doe, t, min, max) => `<span class="stapper"><button data-do="${doe}:-1" aria-label="Minder"${min ? ' disabled' : ''}>${icoon('min')}</button><b class="cijfer">${t}</b><button data-do="${doe}:1" aria-label="Meer"${max ? ' disabled' : ''}>${icoon('plus')}</button></span>`;
  const teken = (s, l) => s.thuis ? `<span class="bord vk" style="--k:#5e5ce6">${icoon('huis')}</span>` : s.t === 'p' ? bord(l?.piste ? kleurVan(l.piste) : 'geen') : vak(s.t === 'l' || s.t === 'lb' ? D.liften[s.id]?.soort || 'gondel' : s.t === 'q' ? (q => q && ['top', 'col'].includes(q.c) ? 'berg' : q && TEGELS.includes(q.c) ? q.c : 'punt')(D.plekken[s.id]) : 'punt');
  // dezelfde kleur en hetzelfde teken als teken() hieronder, voor de stip op de kaart
  const stopTeken = (s, l) => { if (s.t === 'p') return { k: KLEUR[l?.piste ? kleurVan(l.piste) : 'geen'] }; if (s.t === 'l' || s.t === 'lb') return { teken: D.liften[s.id]?.soort || 'gondel', k: LIFTKLEUR }; const c = s.t === 'q' && D.plekken[s.id]?.c; return ['top', 'col'].includes(c) ? { teken: 'berg', k: x.TEGEL.berg } : TEGELS.includes(c) ? { teken: c, k: x.TEGEL[c] } : {}; };
  const TEGELS = ['eten', 'wc', 'hulp', 'winkel', 'ski', 'bus', 'uitzicht'];

  function toonPlan(vlieg = true) {
    if (skidag.thuisKlaar()) return; if (!P) return toonPlannen(); if (S.onder) x.tekenRoute(null); else x.routemeld.weg('route'); S.rt = 'plan'; tabAan('route'); const p = P, mag = p.mijn || p.los, st = p.stops.map(los), thuis = p.stops.some(s => s.thuis) && !S.thuis, bezig = L?.id === p.id && p.dag === vandaag();
    let h = `<h2>${heel(p)}</h2><p class="bij na0">${p.los ? 'Plan uit een link' : p.mijn ? dagNaam(p.dag) : `Van ${esc(G.stand?.leden.find(q => q.id === p.van)?.naam || 'iemand')}, ${dagNaam(p.dag).toLowerCase()}`}</p>`;
    if (mag && !bezig) h += `<div class="dagen">${[...new Set([...dagen(), p.dag])].sort().map(d => `<button class="opt" data-do="plandag:${esc(d)}" aria-pressed="${d === p.dag}">${kort(d)}</button>`).join('')}</div>`;
    if (thuis) h += tip('Dit plan gaat langs thuis. Zeg eerst waar dat voor jou is; dat blijft op je telefoon.', '', 'huis') + `<div class="kn"><button class="k hoofd" data-do="planthuis">Thuis instellen</button></div>`;
    let u = null, o = null, stappen = []; if (!thuis && p.stops.length > 1) {
      o = opties(p); const sl = sleutelVan(p, o); if (sp?.sl !== sl) sp = { sl, u: reken(net, st, o, p.start * 60) }; u = sp.u;
      if (bezig) h += volgBlok(); else {
        h += `<div class="totaal onder"><b class="cijfer">${u.fout ? 'Past niet' : 'Klaar om ' + uur(u.eind)}</b><span>${[u.liften && `${u.liften} ${u.liften === 1 ? 'lift' : 'liften'}`, u.bussen && `${u.bussen} ${u.bussen === 1 ? 'bus' : 'bussen'}`, u.m > 50 && meters(u.m) + ' piste', u.daal > 5 && getal(u.daal) + ' m omlaag'].filter(Boolean).map(q => q.replace(/ /g, NB)).join(' · ')}</span></div>`;
        if (!sp.loopt) { const q = sp; q.loopt = true; setTimeout(async () => { if (sp !== q) return; if (u.fout) q.weg = overslaan(net, st, o, p.start * 60) ?? -1; else q.min = await inStukjes(spelen(net, st, o, p.start * 60), () => sp !== q); if (sp !== q) return; if (S.tab === 'route' && x.bladOp() === 'plan') toonPlan(false); }, 80); }
        h += u.fout ? foutTip(p, u, o) : speelTip(p, u, o); h += skidag.kop(p); h += x.mist?.()?.planTip(p.dag, p.stops.map((s, i) => ({ naam: s.n, ll: st[i]?.ll, h: s.thuis ? 0 : s.ll?.[2], t: i ? u.tijden[i]?.aan : p.start * 60 })).filter(s => s.ll && s.t != null)) || '';
        if (p.dag !== vandaag() && stand.draaidag) h += tip(`Gerekend met de liften en pistes van ${stand.draaidag === vandaag() ? 'vandaag' : dagNaam(stand.draaidag).toLowerCase()}. ${p.dag > vandaag() ? 'Kijk ’s ochtends nog een keer: dan weet de kaart wat er echt open is.' : ''}`, 'kalm', 'info'); else if (o.modus === 'niets') h += tip(GB.stand ? 'Er is nog geen stand van de liften. De kaart weet dus niet wat er open is.' : 'Voor dit gebied is er geen live stand. De kaart weet dus niet wat er open is.', '', 'let');
      }
    }
    if (p.stops.length) {
      const rijen = p.stops.map((s, i) => {
        const t = u?.tijden[i], gehad = bezig && i < L.i, hier = bezig && i === L.i && L.bij, l = t && !gehad ? bezig ? live?.aan[i] : i ? t.aan : p.start * 60 : null, laatste = i === p.stops.length - 1, w = wat(s, st[i]), pz = s.pauze && !laatste ? pauzeT(s.pauze) + ' pauze' : '', eet = s.t === 'q' && !!w, red = skidag.reden(p, s), let_ = /(Let op|Niet bekend): .*$/.exec(red)?.[0];
        const extra = gehad ? [] : [hier ? 'Je bent hier' : i ? '' : 'Vertrek', eet && pz ? `${w}, ${pz}` : !i && s.t !== 'p' ? '' : w, !eet && pz && `Daarna ${pz}`, let_ && esc(let_)].filter(Boolean);
        const kopj = `${teken(s, st[i])}<span class="m"><b>${i + 1}. ${esc(s.n)}</b>${extra.map(q => `<small>${q}</small>`).join('')}</span>${gehad ? `<span class="r st o kaalst" role="img" aria-label="Geweest">${icoon('vink')}</span>` : l != null ? `<span class="r"><b class="cijfer">${uur(l)}</b></span>` : ''}`;
        const li = mag && !bezig ? `<li class="stop"><details data-stop="${i}" ${open === i ? 'open' : ''}><summary class="rij">${kopj}</summary>${red ? `<p class="waarom">${esc(red.replace(let_, '').trim() || red)}</p>` : ''}<div class="regel">${i && !laatste ? `<span>Pauze</span>${stapper('planpauze:' + i, s.pauze ? pauzeT(s.pauze) : 'Geen', !s.pauze, s.pauze >= 240)}` : i ? '<span>Hier eindigt je dag</span>' : `<span>Vertrek</span>${stapper('planstart', minNaarTijd(p.start), p.start <= 420, p.start >= 960)}`}</div><div class="regel knopjes">${i ? `<button data-do="planschuif:${i}:-1">${icoon('op')}Omhoog</button>` : ''}${laatste ? '' : `<button data-do="planschuif:${i}:1">${icoon('neer')}Omlaag</button>`}<button class="rood" data-do="planstopweg:${i}">${icoon('weg')}Weg</button></div></details></li>` : `<li class="stop"><button class="rij ${gehad ? 'gehad' : ''}" data-do="planzie:${i}">${kopj}</button></li>`;
        // loopt het plan, dan de weg vanaf waar je nu bent; de nummers van de regels zijn die van S.res.stappen
        const b = bezig && live?.u ? live.u.benen[i + 1 - live.vanaf] : bezig && i + 1 < L.i + (L.bij ? 1 : 0) ? null : u?.benen[i]; if (!b) return li; const been_ = legregel(b, stappen.length, o.modus, bezig && live?.u && i + 1 === live.vanaf && !L.bij ? null : st[i], st[i + 1]); if (b.r) stappen.push(...b.r.stappen); return li + been_; });
      h += `<ol class="groep plan${mag && !bezig ? ' kan' : ''}">${rijen.join('')}</ol>`;
    } else h += leegte('punt', 'Waar beginnen jullie?', 'Kies een lift, een dorp of je plek op de kaart.').replace('class="leegte"', 'class="leegte smal"');
    if (mag && !bezig) { const e = p.stops[0], z = p.stops.at(-1), terug = p.stops.length > 1 && !(e.thuis && z.thuis) && e.n !== z.n; h += `<div class="kn ${terug ? 'twee' : ''}"><button class="k ${p.stops.length < 2 && !thuis ? 'hoofd' : ''}" data-do="kies:stop">${icoon('plus')}${p.stops.length ? 'Stop erbij' : 'Kies vertrek'}</button>${terug ? `<button class="k" data-do="planterug">${icoon('huis')}${e.thuis ? 'Naar huis' : 'Naar begin'}</button>` : ''}</div>`; }
    if (bezig) h += `<div class="kn twee"><button class="k" data-do="volgverder">Volgende stop</button><button class="k stop" data-do="volgstop">Stop plan</button></div>`;
    else if (u && p.dag === vandaag() && !p.los) h += `<div class="kn"><button class="k start" data-do="volgstart">${icoon('speel')}Start dit plan</button></div>`;
    if (p.los) h += `<div class="kn"><button class="k hoofd" data-do="planbewaar">Bewaar in mijn plannen</button></div>`;
    if (p.stops.length > 1 && !p.los && G.sleutel && (p.mijn || G.stand)) {
      const m = leden(p), ik = m.some(l => l.id === G.ik.id); h += `<h3 class="kopje">Wie gaat mee</h3><div class="groep">${p.mijn ? schakel('plangroep', p.groep, 'Deel met de groep', { uitleg: p.groep ? 'Iedereen ziet dit plan en kan zich aanmelden' : 'Alleen jij ziet dit plan' }) : schakel('planmee', ik, 'Ik ga mee')}${p.groep || !p.mijn ? m.map(l => `<div class="rij stil">${avatar(l)}<span class="m"><b>${esc(l.naam)}${l.id === G.ik.id ? ' (jij)' : ''}</b><small>${l.bord ? 'Snowboard' : 'Ski'}</small></span></div>`).join('') : ''}</div>`;
    }
    if (mag && p.stops.length > 1 && !bezig) h += `<h3 class="kopje">Opties</h3><div class="groep pad"><p class="bij" style="margin:0">Moeilijkste piste</p>${seg([[1, 'blauw'], [2, 'rood'], [3, 'zwart']].map(([n, k]) => ['planmax:' + n, `<span class="st-k" style="--k:${KLEUR[k]}"></span>${k[0].toUpperCase() + k.slice(1)}`, p.max === n]))}<p class="bij" style="margin-top:10px">Tempo</p>${tempoSeg()}</div>${p.dag === vandaag() && !p.los ? `<div class="groep">${x.routemeld.opties()}</div>` : ''}`;
    if (bezig) h += `<h3 class="kopje">Onderweg</h3><div class="groep">${x.routemeld.opties()}</div>`;
    if (u) h += `<p class="bij na">${tempoTekst(o.t)}${skidag.voet(p)}</p>`;
    if (p.stops.length > 1 && !bezig) h += `<div class="acties">${knopA('plandeel', 'deel', 'Deel link')}${p.mijn ? knopA('plannaam', 'potlood', 'Naam') : p.los ? '' : knopA('plankopie', 'plan', 'Kopieer', { lang: 'Kopieer naar mijn plannen' })}${p.mijn ? knopA('planweg', 'weg', 'Wis') : ''}</div>`; else if (p.mijn && !bezig && p.stops.length) h += `<div class="kn"><button class="k stop" data-do="planweg">Wis plan</button></div>`;
    toon(h, { id: 'plan' }); document.querySelectorAll('[data-stop]').forEach(d => d.addEventListener('toggle', () => { if (d.open) { open = +d.dataset.stop; document.querySelectorAll('[data-stop][open]').forEach(e => { if (e !== d) e.open = false; }); } else if (open === +d.dataset.stop) open = -1; }));
    // op de kaart: alle benen plus de pistes die je helemaal rijdt, en de stops met hun nummer
    if (bezig && live?.u) { stappen = live.u.benen.flatMap(b => b.r ? b.r.stappen : []); } const ritten = st.filter((s, i) => s?.lijn && !(bezig && i < L.i)).flatMap(s => s.lijn.map(c => ({ s: 0, c, ref: s.piste?.id }))); S.res = stappen.length ? { stappen } : null;
    zetKeuze(map, []); tekenStappen(map, D, [...stappen, ...ritten]); document.body.classList.toggle('heeft-route', !!stappen.length);
    const zien = p.stops.map((s, i) => ({ s, i, ll: st[i]?.ll?.slice(0, 2), thuis: !!s.thuis, n: s.n, nr: i + 1 /* zoals in de lijst */, ...stopTeken(s, st[i]) })).filter(m => m.ll && !(bezig && m.i < L.i)); merk([...stopMerken(zien), ...busMerken(stappen)]);
    const vk = p.id + p.stops.map(s => s.n).join(); if (vlieg && los_ !== vk && zien.length) { los_ = vk; const c = [...stappen.flatMap(s => s.c), ...zien.map(m => m.ll)]; setTimeout(() => pas(c, 14.5), 30); }
  }
  function foutTip(p, u, o) {
    const s = p.stops[u.fout.i], w = sp?.weg; const wat = { laat: `Je haalt <b>${esc(s.n)}</b> niet voordat de liften sluiten.`, dicht: `Naar <b>${esc(s.n)}</b> is nu geen route met alleen open liften en pistes.`, geen: `Er is geen route naar <b>${esc(s.n)}</b>.` }[u.fout.soort];
    return tip(`${wat} ${w == null ? '' : w > 0 ? `Sla je <b>${esc(p.stops[w].n)}</b> over, dan past het wel.` : u.fout.soort === 'laat' ? 'Vertrek eerder, of kies minder stops.' : ''}`, 'rood') + (w > 0 && (p.mijn || p.los) ? `<div class="kn"><button class="k" data-do="planstopweg:${w}">Sla ${esc(p.stops[w].n)} over</button></div>` : '');
  }
  function speelTip(p, u) {
    if (sp?.min == null) return tip('Even uitrekenen hoeveel tijd je over hebt.', 'kalm', 'klok'); const m = sp.min, t = m >= 60 ? duur(m * 60) : m + ' min', wat = u.liften && u.bussen ? 'lift of bus' : u.bussen ? 'bus' : 'lift'; if (!u.liften && !u.bussen) return '';
    return m >= 240 ? tip('Ruim op tijd: je hebt <b>meer dan vier uur</b> over tot de laatste ' + wat + '.', 'goed', 'vink') : m >= 45 ? tip(`Je hebt <b>${t}</b> over tot de laatste ${wat}.`, 'goed', 'vink') : m >= 5 ? tip(`Krap: je hebt maar <b>${t}</b> over tot de laatste ${wat}.`) : tip(`Heel krap: mist er iets, dan haal je de laatste ${wat} niet.`, 'rood');
  }

  // ---------- een plan volgen op de dag zelf
  function rekenLive() {
    live = null; if (!L) return; const p = planVan(L.id); if (!p || L.dag !== vandaag()) { L = null; bewaar('loop', null); chip(); return; } const st = p.stops.map(los); if (st.includes(null) || !S.gps || !S.binnen) return chip(p);
    const o = opties(p), nu = nuSec(), hier = S.gps.h ? [...S.gps.ll, S.gps.h] : S.gps.ll; let rest, t0 = nu, vanaf = L.i;
    if (L.bij) { const h = st[L.i]; t0 = nu + Math.max(0, h.pauze * 60 - (Date.now() - L.bij) / 1000); rest = [{ ...h, pauze: 0 }, ...st.slice(L.i + 1)]; vanaf = L.i + 1; } else rest = [{ ll: hier, pauze: 0 }, ...st.slice(L.i)];
    if (rest.length < 2) return chip(p); const u = reken(net, rest, o, t0), was = reken(net, st, o, p.start * 60), aan = []; u.tijden.slice(1).forEach((t, i) => { aan[vanaf + i] = t.aan; });
    live = { rest, u, aan, weg: u.fout ? overslaan(net, rest, o, t0) : null, achter: Math.round((u.eind - was.eind) / 60), vanaf, p, t: Date.now() }; chip(p);
  }
  function chip(p) {
    const c = $('#volgchip'); if (!L || !p) { c.hidden = true; return; } const n = p.stops[L.bij ? L.i + 1 : L.i], t = live?.aan[live.vanaf]; c.hidden = false;
    c.className = 'chip glas ' + (live?.u.fout ? 'weg' : live ? live.achter > 20 ? 'oud' : 'vers' : 'rust'); $('span', c).textContent = !n ? 'Laatste stop' : live?.u.fout?.soort === 'laat' ? 'Laatste lift lukt zo niet' : `${n.n}${t != null ? ' rond ' + uur(t) : ''}`;
  }
  function volgBlok() {
    const p = P, n = p.stops[L.bij ? L.i + 1 : L.i], t = live?.aan[live.vanaf]; if (!S.gps) return tip('Wacht op gps. Zodra je plek bekend is zie je hoe laat je waar bent.', 'kalm', 'gps'); if (!S.binnen) return tip('Je bent buiten het gebied van de kaart. Het plan loopt verder zodra je er bent.', 'kalm', 'gps'); if (!live || !n) return tip(n ? 'Even rekenen.' : 'Je bent bij de laatste stop.', 'kalm', 'klok');
    const a = live.achter, s = live.weg != null ? p.stops[live.vanaf + live.weg - 1] : null;
    return `<div class="totaal onder"><b class="cijfer">${esc(n.n)}${t != null ? ' ' + uur(t) : ''}</b><span>${L.bij ? `Je bent bij ${esc(p.stops[L.i].n)}. ` : ''}${a > 5 ? `${duur(a * 60)} later dan gepland` : a < -5 ? `${duur(-a * 60)} eerder dan gepland` : 'Op schema'}, klaar om ${uur(live.u.eind)}</span></div>${live.u.fout ? tip(`${live.u.fout.soort === 'laat' ? 'Zo haal je de laatste lift niet.' : 'Onderweg is iets dicht.'}${s ? ` Sla je <b>${esc(s.n)}</b> over, dan lukt het wel.` : live.u.fout.soort === 'laat' ? ' Ga nu richting huis.' : ''}`, 'rood') + (live.u.fout.soort === 'laat' && S.thuis ? `<div class="kn"><button class="k hoofd" data-do="huis">${icoon('huis')}Naar huis</button></div>` : '') : ''}`;
  }
  // het plan in stappen, voor de berichten en de melding (js/routemeld.js). Een nieuwe rij als je bij een stop aankomt of vertrekt, en als je een paar metingen lang ergens anders rijdt
  let rij_ = null;
  function meldPlan(stil) { // stil: er staat net al een bericht dat je er bent
    const p = L && planVan(L.id); if (!p) { rij_ = null; return x.routemeld.weg('plan'); } if (!S.gps || !S.binnen || S.gps.acc > 300 || !live?.u.benen.some(b => b.r)) return;
    const k = JSON.stringify([p.id, L.i, !!L.bij, p.stops.map(s => s.n)]), naam = i => p.stops[i]?.thuis ? 'Thuis' : p.stops[i]?.n || ''; if (rij_?.k !== k || rij_.af >= 4 && live.t > rij_.t) { const h = L.bij && los(p.stops[L.i]); rij_ = { k, t: live.t, stap: 0, af: 0, stappen: planStukken(live.u, live.rest, p.stops.map((_, i) => naam(i)), live.vanaf, nuSec(), h ? Math.max(0, h.pauze * 60 - (Date.now() - L.bij) / 1000) : 0) }; }
    if (!rij_.stappen.length) return; const st = rij_.stappen, v = voortgang({ stappen: st, lijn: st.at(-1).c }, S.gps.ll, rij_.stap, nuSec()); if (v.af > 130 + Math.min(S.gps.acc || 0, 100) && st[rij_.stap].s !== SOORT.BUS && st[v.stap].s !== SOORT.BUS) rij_.af++; else { rij_.af = 0; rij_.stap = v.stap; }
    const f = live.u.fout, sla = live.weg != null ? p.stops[live.vanaf + live.weg - 1] : null, tijd = x.routeModus() === 'nu' || !live.u.liften;
    x.routemeld.zet('plan', { id: 'p' + p.id, stappen: st, stap: rij_.stap, deel: v.deel, doel: s => naam(s.been), stil, volgt: true, tijd, mis: f ? `${f.soort === 'laat' ? 'Zo haal je de laatste lift niet.' : 'Onderweg is iets dicht.'}${sla ? ` Sla ${sla.n} over, dan lukt het wel.` : f.soort === 'laat' ? ' Ga nu richting huis.' : ''}` : '' });
  }
  function volgTik(altijd) { const bij = L?.bij; volgTik_(altijd); if (L || rij_) meldPlan(!!L?.bij && !bij); }
  function volgTik_(altijd) {
    if (!L) return; const p = planVan(L.id); if (!p) { L = null; bewaar('loop', null); return chip(); } let nieuw_ = false;
    if (S.gps) { const s = los(p.stops[L.i] || {}), d = s?.ll ? afstand(S.gps.ll, s.ll) : 1e9, laatste = L.i >= p.stops.length - 1;
      if (!L.bij && d < 150) { nieuw_ = true; if (laatste) { L = null; bewaar('loop', null); live = null; chip(); melding('Je bent er. Dit plan is klaar.'); if (x.bladOp() === 'plan') toonPlan(false); return; } L.bij = Date.now(); melding(`Je bent bij ${p.stops[L.i].n}.${p.stops[L.i].pauze ? ` ${pauzeT(p.stops[L.i].pauze)} pauze.` : ''}`); navigator.vibrate?.(60); } else if (L.bij && d > 250) { L.i++; L.bij = null; nieuw_ = true; } }
    if (nieuw_) bewaar('loop', L); if (nieuw_ || altijd || !live || Date.now() - live.t > 45000) { rekenLive(); if (x.bladOp() === 'plan' && P?.id === L?.id) toonPlan(false); }
  }

  // ---------- groep
  const avatar = l => `<span class="av" style="--k:${LIDKLEUR[((l.nr || l.id) - 1) % 8]}">${esc(eerste(l.naam))}</span>`;
  const geleden = t => { const m = Math.floor((Date.now() - t) / 60000); return m < 2 ? 'net' : m < 60 ? m + ' min geleden' : `${Math.floor(m / 60)} u ${String(m % 60).padStart(2, '0')} geleden`; };
  function waar(ll) {
    if (!inKader(ll)) return gebiedVan(ll) ? 'in ' + gebiedVan(ll).naam : 'buiten dit skigebied';
    const seg_ = (c, max) => { let b = max; for (let i = 1; i < c.length; i++) { const kx = 77200, ky = 111200, ax = (c[i - 1][0] - ll[0]) * kx, ay = (c[i - 1][1] - ll[1]) * ky, dx = (c[i][0] - c[i - 1][0]) * kx, dy = (c[i][1] - c[i - 1][1]) * ky, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0; b = Math.min(b, Math.hypot(ax + t * dx, ay + t * dy)); } return b; };
    const p = net.bijPiste(ll, 60); if (p && p.d < 35 && D.pd.pistes[p.p].naam) return 'op ' + D.pd.pistes[p.p].naam; let b = null; for (const l of D.liften) { if (!l.naam) continue; const d = seg_(l.c, 45); if (d < 45 && (!b || d < b.d)) b = { d, n: 'bij lift ' + l.naam }; } if (b) return b.n; if (p && D.pd.pistes[p.p].naam) return 'bij ' + D.pd.pistes[p.p].naam;
    for (const q of D.plekken) if (q.n && ['plaats', 'eten', 'top'].includes(q.c)) { const d = afstand(q.ll, ll) / (q.c === 'plaats' ? 8 : 1); if (d < 200 && (!b || d < b.d)) b = { d, n: 'bij ' + q.n }; } return b?.n || 'buiten de pistes';
  }
  const stippen = new Map();
  function tekenLeden() {
    const l = G.sleutel ? (G.stand?.leden || []).filter(m => m.plek && m.id !== G.ik.id && Date.now() - m.plek.t < 3 * 3600e3) : []; for (const [id, m] of stippen) if (!l.some(q => q.id === id)) { m.remove(); stippen.delete(id); }
    for (const m of l) { let s = stippen.get(m.id); if (!s) { const e = document.createElement('button'); e.className = 'lid'; e.dataset.do = 'lidzie:' + m.id; e.dataset.naam = m.naam; e.innerHTML = `${avatar(m)}<b>${esc(m.naam)}</b>`; s = new ml.Marker({ element: e }).setLngLat(m.plek.ll).addTo(map); stippen.set(m.id, s); } s.setLngLat(m.plek.ll); s.getElement().classList.toggle('oud', Date.now() - m.plek.t > 600e3); s.getElement().setAttribute('aria-label', `${m.naam}, ${geleden(m.plek.t)}`); } schikLeden();
  }
  // wie bij elkaar staat komt als rijtje naast elkaar, anders zie je bij de lunch maar een stip
  function schikLeden() {
    const l = [...stippen.values()].map(m => ({ m, p: map.project(m.getLngLat()) })), over = new Set(l);
    for (const a of l) if (over.has(a)) {
      const g = l.filter(b => over.has(b) && Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) < 30), n = g.length, cx = g.reduce((s, b) => s + b.p.x, 0) / n, cy = g.reduce((s, b) => s + b.p.y, 0) / n;
      g.forEach((b, i) => { over.delete(b); const e = b.m.getElement(), t = e.querySelector('b'), tekst = n === 1 ? e.dataset.naam : i ? '' : n < 4 ? en(g.map(q => q.m.getElement().dataset.naam)) : n + ' samen'; b.m.setOffset(n === 1 ? [0, 0] : [cx - b.p.x + (i - (n - 1) / 2) * 24, cy - b.p.y]); if (t.textContent !== tekst) t.textContent = tekst; t.style.translate = n > 1 && !i ? (n - 1) * 12 + 'px' : ''; });
    }
  }
  // onderin bij Groep staat je eigen rondje zodra je bent ingelogd
  function knop() { const b = $('#tabgroep'), m = G.sleutel && G.ik; $('.i', b).innerHTML = m ? avatar(m) : icoon('groep'); if (m) b.setAttribute('aria-label', `Groep, je bent ${m.naam}`); else b.removeAttribute('aria-label'); }
  // waarom je stip er wel of niet staat
  const deelNu = () => !groep.deelTijd() ? '<b>Je plek gaat nu niet mee</b>, dat gebeurt alleen tussen 8:00 en 19:00.' : !S.gps ? '<b>Nog geen gps</b>, dus je plek gaat nog niet mee. Duurt het lang, zet dan locatie aan.' : !S.binnen ? '<b>Je bent buiten het skigebied</b>, dus je plek gaat nu niet mee.' : !navigator.onLine || G.fout ? '<b>Geen verbinding</b>, je plek gaat mee zodra er weer internet is.' : groep.bijThuis(S.gps.ll) ? '<b>Je bent bij Thuis</b>, dus je plek gaat nu niet mee.' : '<b>De groep ziet nu waar je bent.</b>';
  // wie de code heeft kan jouw naam aantikken. Heb je al een telefoon, dan vragen we het hier aan jou
  const tijdVan = t => { const d = dag(new Date(t)); return (d === vandaag() ? '' : dagNaam(d).toLowerCase() + ' ') + 'om ' + klok(new Date(t)); };
  const nieuweTel = () => (G.stand?.telefoons || []).map(t => `${tip(`<b>Ben jij dit?</b> ${tijdVan(t.t + (G.stand.scheef || 0)).replace(/^./, c => c.toUpperCase())} logde een andere telefoon of browser in als ${esc(G.ik.naam)}. Zeg je ja, dan krijgt die ook je oude dagen, favorieten en plannen.`, '', 'groep')}<div class="kn twee"><button class="k hoofd" data-do="telja:${esc(t.id)}">Ja, dat ben ik</button><button class="k stop" data-do="telnee:${esc(t.id)}">Nee, haal weg</button></div>`).join('')
    + (G.wacht ? tip(`Je was al ingelogd op een andere telefoon of in je browser. Open de kaart daar en zeg bij Groep dat jij dit bent, dan komen je oude dagen en plannen ook hier. Kan dat niet meer? Dan gebeurt het na een dag vanzelf.`, 'kalm', 'klok') : '');
  const telGezien = new Set(), telMeld = () => { const t = G.stand?.telefoons?.find(q => !telGezien.has(q.id)); if (!t) return; telGezien.add(t.id); if (x.bladOp() !== 'groep') melding(`Er is een andere telefoon ingelogd als ${G.ik.naam}. Ben jij dat?`, 'Bekijk', () => toonGroep(), 15000); };
  async function telefoon(id, goed) {
    if (!goed && !await vraag('Telefoon weghalen?', 'Die telefoon wordt uitgelogd en ziet jullie groep niet meer.', { ok: 'Haal weg', gevaar: true })) return;
    try { await groep.telefoon(id, goed); } catch { return melding('Geen verbinding. Probeer het zo nog eens.'); } melding(goed ? 'Goed. Je andere telefoon haalt je gegevens nu op.' : `Weg. Het was iemand met jullie link${G.groep?.vast ? '' : G.groep?.baas ? '; bij Beheer kan je iemand uit de groep halen' : ''}.`, null, null, 8000); toonGroep(true);
  }
  function toonGroep(meer) {
    if (G.sleutel && haal('kopienog', null)) return nogKiezen();
    x.routeKlein(); tabAan('groep');
    if (!G.sleutel) return kring.buiten();
    const s = G.stand, ik = G.ik, l = (s?.leden || []).filter(m => m.id !== ik.id).sort((a, b) => (b.plek?.t || 0) - (a.plek?.t || 0) || a.naam.localeCompare(b.naam)), met = l.filter(m => m.plek), zonder = l.filter(m => !m.plek), week = S.klas === 'week', per = new Map();
    for (const d of s?.dagen || []) if (week ? d.dag > dag(new Date(Date.now() - 7 * 864e5)) : d.dag === vandaag()) { const q = per.get(d.lid) || { lid: d.lid, af: 0, daal: 0, m: 0, top: 0 }; q.af += d.af; q.daal += d.daal; q.m += d.m; q.top = Math.max(q.top, d.top); per.set(d.lid, q); }
    const klas = [...per.values()].sort((a, b) => b.daal - a.daal), wie = id => s.leden.find(m => m.id === id) || { id: 1, naam: '?' };
    toon(`<h2>${esc(G.groep && !G.groep.vast ? G.groep.naam : 'Groep')}</h2><p class="bij na0">${s ? `Bijgewerkt om ${klok(new Date(s.t))}${G.fout || !navigator.onLine ? ', nu geen verbinding' : ''}` : G.fout ? 'Geen verbinding. Zodra er internet is zie je de groep.' : 'Laden'}</p>${nieuweTel()}
      <div class="kn"><button class="k hoofd" data-do="spreekaf">${icoon('punt')}Spreek af</button></div>
      ${met.length ? `<div class="groep">${met.map(m => `<button class="rij pijl" data-do="lidzie:${esc(m.id)}">${avatar(m)}<span class="m"><b>${esc(m.naam)}</b><small>${esc(waar(m.plek.ll).replace(/^./, c => c.toUpperCase()))}</small></span><span class="r">${geleden(m.plek.t)}</span></button>`).join('')}</div>` : ''}${s && zonder.length ? `<p class="bij na">${met.length ? '' : 'Nog niemand anders deelt een plek. '}${met.length ? `Nu geen plek van ${esc(en(zonder.map(m => m.naam)))}.` : 'Stuur de link rond, dan zie je hier waar iedereen is.'}</p>` : ''}
      <div class="groep"><button class="rij pijl" data-do="gdag"><span class="bord vk" style="--k:#e0a100">${icoon('beker')}</span><span class="m"><b>Dag van de groep</b><small>Ieders snelheid en hoogtemeters, wie wat won, en een groepsplaatje</small></span></button><button class="rij pijl" data-do="gdkaart"><span class="bord vk" style="--k:#0071e3">${icoon('kaart')}</span><span class="m"><b>Waar reed iedereen</b><small>Op de kaart, elk een eigen kleur</small></span></button><button class="rij pijl" data-do="jacht:groep"><span class="bord vk" style="--k:#1f9d4d">${icoon('vink')}</span><span class="m"><b>Pistes van de groep</b><small>Wie de meeste heeft, en welke alleen jij reed</small></span></button></div>
      <h3 class="kopje">Wat jij deelt</h3><div class="groep">${schakel('groepdeel:deel', G.deel, 'Mijn plek', { uitleg: 'Elke dag van 8:00 tot 19:00, alleen in het skigebied' })}${schakel('groepdeel:totalen', G.totalen, 'Mijn dagtotalen', { uitleg: TOTUITLEG })}</div>
      ${G.deel ? `<p class="bij na">${deelNu()} ${APP ? 'Met Mijn dag aan loopt dit door als je scherm uit is. Anders alleen met de kaart open.' : 'Dit werkt zolang de kaart in beeld is. De Android-app gaat door met het scherm uit als Mijn dag aanstaat.'}</p>` : ''}
      ${meld.blok()}
      <h3 class="kopje">Meeste hoogtemeters</h3>${seg([['klas:dag', 'Vandaag', !week], ['klas:week', 'Hele week', week]])}
      ${klas.length ? `<div class="groep">${klas.map((q, i) => `<div class="rij stil"><span class="plaats cijfer">${i + 1}</span>${avatar(wie(q.lid))}<span class="m"><b>${esc(wie(q.lid).naam)}</b><small>${q.af} ${q.af === 1 ? 'afdaling' : 'afdalingen'}, ${meters(q.m)}, top ${x.kmu(q.top)}</small></span><span class="r cijfer"><b>${getal(q.daal)} m</b></span></div>`).join('')}</div>` : `<p class="bij na">${week ? 'Nog niemand deelt dagtotalen.' : 'Vandaag nog niets. Zet Mijn dag aan bij je eerste lift.'}</p>`}
      <h3 class="kopje">Ik ben ${esc(ik.naam)}</h3><div class="groep pad">${seg([['groepbord:0', 'Ski', !ik.bord], ['groepbord:1', 'Snowboard', !!ik.bord]])}<p class="bij" style="margin:8px 0 0">${ik.bord ? 'Routes gaan zoveel mogelijk om vlakke stukken heen.' : 'Vlakke stukken mogen gewoon in je route.'}</p></div>
      <div class="kn">${`<button class="k" data-do="nodiguit">${icoon('deel')}Nodig iemand uit</button>`}</div>${kring.onder()}<div class="kn twee"><button class="k" data-do="uitlog">Log uit</button><button class="k stop" data-do="wisik">Wis mijn gegevens</button></div>
      <p class="bij na">In je account staan je afgevinkte pistes, favorieten, sterren, dagtotalen en plannen. Je thuis en je gps-lijnen blijven op je telefoon. Een gedeelde plek is na drie uur weg. <a href="privacy.html" target="_blank" rel="noopener">Wat we bewaren</a></p>`, { id: 'groep' });
    if (!meer) { const dichtbij = met.filter(m => inKader(m.plek.ll)); if (dichtbij.length) pas([...dichtbij.map(m => m.plek.ll), ...(S.gps && S.binnen ? [S.gps.ll] : [])], 14.5); groep.ververs(); }
  }
  async function toonNamen(code) {
    let l, g; try { ({ leden: l, groep: g } = await groep.namen(code)); } catch (e) { return melding(e.code === 403 ? 'Die code klopt niet. Kijk nog eens in de groepsapp.' : e.code === 429 ? 'Te vaak geprobeerd. Wacht een uur.' : 'Geen verbinding. Probeer het zo nog eens.', 'Opnieuw', () => vraagCode(code)); }
    S.inlog = code; tabAan('groep'); const zelf = g && !g.vast; toon(`<h2>Wie ben je?</h2><p class="bij na0">${zelf ? `Je komt in ${esc(g.naam)}. ` : ''}Tik op je naam. Dat is alles, een wachtwoord is er niet.</p>${zelf ? '<div class="kn"><button class="k hoofd" data-do="groepikniet">Ik sta er nog niet bij</button></div>' : ''}<div class="groep">${l.map(m => `<button class="rij pijl" data-do="${m.google && kring.kan ? 'google:in' : 'groepik:' + m.id}">${avatar(m)}<span class="m"><b>${esc(m.naam)}</b><small>${m.bord ? 'Snowboard' : 'Ski'}${m.google ? ', logt in met Google' : ''}</small></span></button>`).join('')}</div>`, { id: 'groepnamen', vol: true });
  }
  async function vraagCode(was = '') { const c = await vraag('Groepscode', 'Die staat in jullie groepsapp.', { invoer: was, ok: 'Verder' }); if (c) toonNamen(c); }
  async function inloggen(id) {
    let k; try { k = await groep.login(S.inlog, +id); } catch (e) { return melding(e.code === 409 ? 'Deze naam hoort bij een Google-account.' : 'Inloggen lukt nu niet. Probeer het zo nog eens.'); } welkom(k);
  }
  // nieuweNaam: net zelf toegevoegd; zeker: we weten al wie het is, via Google
  function welkom(k, nieuweNaam, zeker) {
    S.nieuweNaam = !!nieuweNaam; bewaar('kopienog', { k, nieuw: S.nieuweNaam, zeker: !!zeker, net: !!S.netGemaakt }); R.bord = !!G.ik.bord; bewaar('route', R); knop(); tekenLeden(); afspreken.tik(true); /* van een vorige groep blijft er niets op de kaart staan */ tabAan('groep');
    toon(`<div class="over"><span class="av groot" style="--k:${LIDKLEUR[((G.ik.nr || G.ik.id) - 1) % 8]}">${esc(eerste(G.ik.naam))}</span><h2>Hoi ${esc(G.ik.naam)}</h2></div><div class="groep rust">Wil je dat de groep ziet waar je bent? Je plek gaat elke dag van 8:00 tot 19:00 mee, alleen in het skigebied. Ook je dagtotalen gaan mee: je snelheid, hoogtemeters, welke pistes je reed en hoe vaak je viel, niet je gps-lijn. Je zet het altijd weer uit bij Groep.</div>${G.wacht ? tip(`Er is al een telefoon of browser ingelogd als ${esc(G.ik.naam)}. Ben jij dat ook? Zeg daar bij Groep even ja, dan komen je oude dagen mee.`, 'kalm', 'groep') : ''}<div class="kn"><button class="k hoofd" data-do="deelalles:1">Deel alles met de groep</button><button class="k" data-do="deelalles:0">Nu niet</button>${zeker || S.netGemaakt ? '' : '<button class="k los" data-do="nietik">Ik ben iemand anders</button>'}</div>`, { id: 'groepwelkom', vol: true });
  }
  // het welkomblad ging dicht zonder keuze: vraag het nog eens, want tot dan doet deze telefoon niets met de groep
  function nogKiezen() { const w = haal('kopienog', null); S.netGemaakt = !!w.net; welkom(w.k, w.nieuw, w.zeker); }
  // pas na je keuze gaan je gegevens en die uit je account bij elkaar; tikte je op de verkeerde naam, dan is er niets gemengd
  function binnen() {
    const w = haal('kopienog', null); if (!w || !G.sleutel) return; bewaar('kopienog', null); groep.voegIn(w.k); dispatchEvent(new Event('pkvers')); groep.herdeel(); stuurTempo(); groep.stuurKopie(); groep.ververs();
  }
  function toonLid(id) {
    const m = G.stand?.leden.find(q => q.id === +id); if (!m?.plek) return; x.volgUit(); x.routeKlein(); tabAan('kaart'); S.punt = m.plek.ll; S.puntNaam = 'Bij ' + m.naam; merk([]); map.easeTo({ center: m.plek.ll, zoom: Math.max(14.5, map.getZoom()), duration: 700, offset: x.midden() }); const oud = Date.now() - m.plek.t > 600e3;
    toon(`${kop(avatar(m), esc(m.naam), esc(waar(m.plek.ll).replace(/^./, c => c.toUpperCase())))}<div class="acties">${knopA('naar:x', 'route', 'Route', { hoofd: true, lang: 'Route hierheen' })}${knopA('groep', 'groep', 'Iedereen')}</div><div class="maten">${x.maat('Gezien', geleden(m.plek.t))}${x.maat('Snelheid', m.plek.v > 1 && !oud ? x.kmu(m.plek.v) : 'Staat stil')}${x.maat('Nauwkeurig', m.plek.acc ? meters(m.plek.acc) : 'Onbekend')}</div>${oud ? tip('Deze plek is al even oud. Misschien is de kaart daar dicht of is er geen bereik.', 'kalm', 'klok') : ''}`, { id: 'lid' + m.id }); S.laatste = () => toonLid(id);
  }
  const stuurTempo = () => { const e = eigen(); if (e && G.sleutel) groep.zetIk({ tempo: e.tempo, ...(e.wacht ? { wacht: e.wacht } : {}) }); };
  let stuurT = 0; const opDag = d => { groep.totaal(d); if (Date.now() - stuurT > 60000) { stuurT = Date.now(); stuurTempo(); } };

  const meld = maakMeldingen({ ...x, toonGroep });
  const kring = maakGroepen(x, { avatar, toonGroep, welkom, binnen, knop });
  // Plan mijn dag: de uitkomst wordt een gewoon plan, met de tijden al uitgerekend
  const skidag = maakSkidag(x, { dagen, kort, opties, stapper, nieuwId, plan: () => P, zet: (p, u) => { P = p; if (!P.eigenNaam) P.naam = autoNaam(P); open = -1; los_ = null; sp = u ? { sl: sleutelVan(P, opties(P)), u } : null; if (!P.los) groep.planOp(P); toonPlan(); } });
  const lidKleur = l => LIDKLEUR[((l.nr || l.id) - 1) % 8], afspreken = maakAfspreken(x, { meld, avatar, lidKleur, stapper, nieuwId, dagen, tempoVoor, waar, geleden, toonGroep, toonPlannen });
  map.on('moveend', e => { if (stippen.size > 1 && !e.vlieg) schikLeden(); }); knop(); G.naar.push(() => { tekenLeden(); knop(); telMeld(); const b = x.bladOp(); if (b === 'groep') toonGroep(true); else if (b === 'plannen') toonPlannen(); else if (b === 'plan' && P && !P.los) { const n = planVan(P.id); if (!n) { melding('Dit plan is gewist.'); toonPlannen(); } else if (!P.mijn || JSON.stringify(n.mee) !== JSON.stringify(P.mee)) { P = n; toonPlan(false); } } });
  // alleen in beeld: elke 45 seconden zolang er gedeeld wordt, je naar de groep kijkt of je de kaart gebruikt (dan spreek je 's avonds af voor morgen), anders elke 5 minuten
  let vers = 0, tikT = Date.now(); addEventListener('pointerdown', () => { tikT = Date.now(); }, { capture: true, passive: true }); const ververs = () => { if (document.hidden) return; tekenLeden(); if (Date.now() - vers < (groep.deelTijd() || Date.now() - tikT < 180000 || /^(groep|plan|afspr)/.test(x.bladOp() || '') ? 40000 : 295000)) return; vers = Date.now(); groep.ververs(); };
  setInterval(ververs, 45000); setInterval(() => document.hidden || volgTik(false), 60000); addEventListener('online', () => { vers = 0; ververs(); }); document.addEventListener('visibilitychange', () => { if (Date.now() - vers > 15000) vers = 0; ververs(); if (!document.hidden) volgTik(false); });
  tekenLeden(); ververs(); if (L) setTimeout(() => volgTik(true), 1500);
  if (G.sleutel && haal('kopienog', null)) setTimeout(() => { if (haal('kopienog', null) && x.bladOp() !== 'groepwelkom') melding('Je bent nog niet klaar bij de groep.', 'Verder', () => toonGroep(), 12000); }, 2500);

  const DOE = {
    rt: k => { S.rt = k; k === 'plan' ? toonPlannen() : x.toonRoute(); }, tempo: k => { R.tempo = k; bewaar('route', R); sp = null; x.bladOp() === 'plan' ? toonPlan(false) : x.toonRoute(); },
    plannieuw: nieuw, plan: id => { P = planVan(id); if (afspreken.is(P)) return DOE.afspraak(id); open = -1; sp = null; los_ = null; if (L?.id === id) rekenLive(); toonPlan(); }, plandag: d => wijzig(p => { p.dag = d; if (!p.startZelf) p.start = beginTijd(d); }), planstart: v => wijzig(p => { p.start = Math.max(420, Math.min(960, p.start + 15 * v)); p.startZelf = true; open = 0; }), planmax: n => wijzig(p => { p.max = +n; }),
    planpauze: (i, v) => wijzig(p => { const s = p.stops[+i]; s.pauze = Math.max(0, Math.min(240, (s.pauze || 0) + 15 * v)); }), planschuif: (i, v) => wijzig(p => { const a = +i, b = a + +v; if (b < 0 || b >= p.stops.length) return; [p.stops[a], p.stops[b]] = [p.stops[b], p.stops[a]]; open = b; }),
    planstopweg: i => { const s = P.stops[+i], id = P.id; wijzig(p => { p.stops.splice(+i, 1); open = -1; }); melding(`${s.n} is eruit.`, 'Zet terug', () => { if (P?.id === id) wijzig(p => { p.stops.splice(+i, 0, s); }); }); }, planterug: () => wijzig(p => { p.stops.push({ ...p.stops[0], pauze: 0 }); }), planthuis: () => { S.planNa = true; openZoek('thuis'); }, planzie: i => { const l = los(P.stops[+i])?.ll; if (l) { x.zetHalf(); pas([l.slice(0, 2)], 14.8); } },
    plangroep: () => { const was = P.groep; if (!was && P.was && P.was !== G.ik.id) { const { was: w, ...p } = P; P = { ...p, id: nieuwId() }; } wijzig(p => { p.groep = !p.groep; }); if (was) groep.uitGroep(P.id); else P.mee = [G.ik.id]; toonPlan(false); }, planmee: async () => { if (S.meeBezig) return; S.meeBezig = true; const id = P.id, ik = P.mee.includes(G.ik.id); try { await groep.mee(id, !ik); if (P?.id === id && x.bladOp() === 'plan') { P = planVan(id) || P; sp = null; toonPlan(false); } } catch (e) { melding(e.code === 404 ? 'Dit plan is net gewist.' : 'Geen verbinding. Probeer het zo nog eens.'); groep.ververs(); } finally { S.meeBezig = false; } },
    plannaam: async () => { const n = await vraag('Hoe heet dit plan?', '', { invoer: P.naam, ok: 'Bewaar' }); if (n) wijzig(p => { p.naam = n; p.eigenNaam = true; }); }, planweg: async () => { const p = P; if (!await vraag('Dit plan wissen?', p.groep ? 'Het verdwijnt ook bij de groep.' : '', { ok: 'Wis', gevaar: true })) return; if (L?.id === p.id) DOE.volgstop(); groep.planWeg(p.id); toonPlannen(); },
    plandeel: () => x.deel(`${P.naam}, ${dagNaam(P.dag).toLowerCase()} vanaf ${minNaarTijd(P.start)}\n${LINK}plan=${naarLink(P)}`), planbewaar: () => { const { los, ...p } = P; P = { ...p, id: nieuwId(), mijn: true, eigenNaam: true, groep: false, mee: G.ik ? [G.ik.id] : [] }; groep.planOp(P); melding('Bewaard bij je plannen.'); toonPlan(false); }, plankopie: () => DOE.planbewaar(),
    volg: () => { if (L) { P = planVan(L.id); los_ = null; rekenLive(); toonPlan(); } }, volgstart: () => { const p = P; L = { id: p.id, dag: vandaag(), i: 1, bij: null }; bewaar('loop', L); if (!S.gps) x.startGps(true); los_ = null; rekenLive(); toonPlan(); meldPlan(); x.routemeld.voorstel(); }, volgstop: () => { L = null; live = null; bewaar('loop', null); chip(); meldPlan(); if (x.bladOp() === 'plan') toonPlan(false); }, volgverder: () => { const p = planVan(L.id); if (L.i >= p.stops.length - 1) return DOE.volgstop(); L.i++; L.bij = null; bewaar('loop', L); los_ = null; rekenLive(); toonPlan(); },
    groep: () => toonGroep(), groepcode: () => vraagCode(), groepik: inloggen, telja: id => telefoon(id, true), telnee: id => telefoon(id, false), nietik: async () => { const c = S.inlog || G.code; try { await groep.loguit(!!S.nieuweNaam && !G.groep?.vast); } catch { return melding('Geen verbinding. Probeer het zo nog eens.'); } S.nieuweNaam = false; toonNamen(c); }, deelalles: async v => { binnen(); S.nieuweNaam = false; if (v === '1') { await groep.zetDeel('deel', true); await groep.zetDeel('totalen', true); if (!S.gps) x.startGps(true); else groep.plek(S.gps, S.binnen, true); const som = haal('dagsom', {}); for (const d of Object.keys(som)) if (Date.parse(vandaag()) - Date.parse(d) < 10 * 864e5) groep.totaal(d, som[d]); setTimeout(() => groep.ververs(), 1200); } if (S.netGemaakt) { S.netGemaakt = false; return kring.nodig(); } toonGroep(); },
    groepdeel: k => { const aan = !G[k]; groep.zetDeel(k, aan); if (aan && k === 'deel') { if (!S.gps) x.startGps(true); else groep.plek(S.gps, S.binnen, true); } if (aan && k === 'totalen') { const som = haal('dagsom', {}); for (const d of Object.keys(som)) if (Date.parse(vandaag()) - Date.parse(d) < 10 * 864e5) groep.totaal(d, som[d]); } setTimeout(() => groep.ververs(), 900); }, groepbord: v => { groep.zetIk({ bord: v === '1' }); G.ik.bord = +v; R.bord = v === '1'; bewaar('route', R); toonGroep(true); }, klas: k => { S.klas = k; toonGroep(true); }, lidzie: toonLid,
    ...skidag.DOE, ...meld.DOE, ...afspreken.DOE, spreekaf: s => { if (G.sleutel && haal('kopienog', null)) return nogKiezen(); afspreken.DOE.spreekaf(s); }, ...kring.DOE, demogroep: () => openLink('#groep=' + window.DEMO_CODE), uitlog: async () => { if (await vraag('Uitloggen?', `Je plannen, favorieten en afgevinkte pistes blijven op deze telefoon staan.${G.groep?.baas && !G.groep.google ? ' De groep beheren kan daarna niet meer.' : ''}`, { ok: 'Log uit' })) { const deelde = G.deel; await groep.loguit(false); toonGroep(); if (deelde && groep.nogWeg()) melding('Je bent uitgelogd, maar er is geen verbinding. Je laatste plek gaat bij de groep weg zodra je de kaart weer opent met internet, en anders na drie uur.', undefined, undefined, 12000); } }, wisik: async () => { if (!await vraag('Alles van jou wissen?', `Je plek, dagtotalen, plannen, kopie en feedback verdwijnen van de server.${G.groep && !G.groep.vast ? ' Je naam gaat ook uit de groep.' : ''} Wat op deze telefoon staat blijft.`, { ok: 'Wis', gevaar: true })) return; try { await wisFeedback(); await groep.loguit(true); toonGroep(); } catch (e) { melding(e.code === 403 ? 'Zeg eerst op je andere telefoon dat jij dit bent, of wacht een dag. Er is nog niets gewist.' : 'Geen verbinding. Er is nog niets gewist.', null, null, 9000); } },
  };
  async function naarAfspraak(id) {
    if (!G.sleutel || haal('kopienog', null)) return toonGroep(); const er = () => groep.alle().some(p => p.id === id), wist = er(), ok = groep.ververs(); if (!wist && !await ok && !er()) { toonPlannen(); return melding('Er is geen verbinding. Zodra die er is, staat de afspraak hier.', 'Opnieuw', () => naarAfspraak(id), 15000); } afspreken.DOE.afspraak(id);
  }
  // een link met een plan of een groepscode
  function openLink(h) {
    const a = kring.antwoord(h); if (a) { kring.terug(a); return true; }
    let m = /^#groep=([A-Za-z0-9-]{4,20})$/.exec(h); if (m) { const c = m[1].toUpperCase().replace(/[^A-Z0-9]/g, ''), er = groep.anders().find(q => q.code === c); if (G.sleutel && (!G.code || G.code === c)) toonGroep(); else if (er) kring.DOE.groepwissel(er.ik.id); else toonNamen(c); return true; }
    m = /^#afspraak=([a-z0-9]{1,24})$/.exec(h); if (m) { naarAfspraak(m[1]); return true; } if (h === '#tel=1') { toonGroep(); return true; } // een tik op een melding
    m = /^#plan=([\w-]+)$/.exec(h); if (!m) return false; const p = uitLink(m[1]); if (!p) { melding('Deze link met een plan klopt niet.'); return true; } P = { ...p, id: nieuwId(), los: true, mee: [] }; open = -1; sp = null; los_ = null; toonPlan(); return true;
  }
  return { avatar, stapper, planRij: rij, TOTUITLEG, lidKleur, afspreken, binnen, DOE, waar, tempoVoor, tempoSeg, tempoTekst, kiesSeg, stopErbij, toonPlan, planDag: () => P?.dag, toonPlannen, openLink, opDag, dagWeg: groep.dagWeg, inGroep: () => !!G.sleutel, deeltTotalen: () => !!G.sleutel && G.totalen, opGps: () => { if (!(APP && window.PistekaartApp.spoorAan())) groep.plek(S.gps, S.binnen); volgTik(false); afspreken.tik(); } };
}
