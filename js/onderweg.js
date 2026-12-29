// Onderweg: is het routeblad dicht, dan blijft de route op de kaart staan met een smalle balk: wat nu, wat daarna en hoe lang nog.
import { SOORT, afstand } from './route.js';
import { icoon } from './iconen.js';
import { uur } from './bus.js';
import { bewaar, duur, esc, haal, minNaarTijd, nuSec } from './hulp.js';
import { restBeen } from './routemeld.js';
import { liftZin } from './lifttijd.js';

const KX = 77200, KY = 111200, VER = 130, LANG = 4 * 3600e3;
// het dichtste punt op een lijn: afstand in meters en hoe ver je op die lijn bent, van 0 tot 1
export function opLijn(c, ll) {
  let s = 0, m = 1e9, op = 0; const px = ll[0] * KX, py = ll[1] * KY;
  if (c.length < 2) return { d: afstand(c[0], ll), deel: 1 };
  for (let i = 1; i < c.length; i++) {
    const ax = c[i - 1][0] * KX, ay = c[i - 1][1] * KY, dx = c[i][0] * KX - ax, dy = c[i][1] * KY - ay, l = Math.hypot(dx, dy), t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (l * l))) : 0, d = Math.hypot(ax + t * dx - px, ay + t * dy - py);
    if (d < m) { m = d; op = s + t * l; } s += l;
  }
  return { d: m, deel: s ? op / s : 1 };
}
// Waar ben je op de route. `nu` is de klok, voor een bus die op zijn eigen tijd rijdt. `van` is de stap van zonet: je gaat nooit terug, en een latere stap moet duidelijk dichterbij zijn, anders springt een lift naast de piste heen en weer
export function voortgang(r, ll, van = 0, nu = null) {
  let b = null;
  for (let i = van; i < r.stappen.length; i++) { const q = opLijn(r.stappen[i].c, ll), w = q.d + Math.min(i - van, 6) * 18; if (!b || w < b.w) b = { w, i, d: q.d, deel: q.deel }; }
  return { stap: b.i, deel: b.deel, af: b.d, rest: restBeen(r.stappen, b.i, b.deel, nu), eind: afstand(ll, r.lijn.at(-1)) };
}

export function maakOnderweg(x) {
  const { $, D, S, R, map, melding, merk, bord, vak, pnaam, kleurVan, SOORTNAAM, routeModus, rekenRoute, tekenRoute, toonRoute, sluit } = x;
  const el = document.createElement('div'); el.id = 'onderweg'; el.className = 'glas'; el.hidden = true; document.body.insertBefore(el, $('#blad'));
  let stap = 0, mis = 0, wacht = false, v = null, gezet = null;
  const naam = s => s.s === SOORT.LIFT ? D.liften[s.ref].naam || SOORTNAAM[D.liften[s.ref].soort] : s.s === SOORT.PISTE ? (typeof s.ref === 'number' ? pnaam(D.pd.pistes[s.ref]) : 'Over het pisteveld') : s.bus ? s.bus.lijn + (s.bus.vertrek != null && !s.bus.elke ? ' van ' + uur(s.bus.vertrek) : '') : s.s === SOORT.BUS ? 'Skibus' : 'Lopen', kop = (s, n) => s.s === SOORT.LOPEN && n?.s === SOORT.LIFT ? 'Loop naar ' + naam(n) : s.s === SOORT.LOPEN && n?.bus ? 'Loop naar halte ' + n.bus.van : s.bus ? `${s.bus.lijn} tot ${s.bus.uit}` : naam(s);
  const teken = s => s.s === SOORT.LIFT ? vak(D.liften[s.ref].soort) : s.s === SOORT.PISTE ? bord(typeof s.ref === 'number' ? kleurVan(D.pd.pistes[s.ref]) : 'geen') : vak(s.s === SOORT.BUS ? 'bus' : 'lopen');
  // is er iets mis met de route (te laat, of iets dicht), dan staat dat in de balk in plaats van wat daarna komt
  const mis_ = () => S.res?.let_?.find(q => q[0] === 'rood')?.[1].replace(/<[^>]*>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  // hoe je bestemming heet in een bericht of melding. Thuis heet altijd Thuis, nooit waar het is
  const id = () => 'r' + JSON.stringify([R.naar?.naam, R.naar?.ll]), doel = () => { const n = R.naar?.naam || ''; return S.thuis && R.naar?.ll && afstand(R.naar.ll, S.thuis.ll) < 60 ? 'Thuis' : /^(Punt op de kaart|Mijn plek|Waar ik was)$/.test(n) ? '' : n; };
  function balk() {
    x.routeStap(map, stap);
    const ramp = mis_(), r = S.res, s = r.stappen[stap], l = r.stappen.slice(stap + 1), a = l.find(q => q.s !== SOORT.LOPEN || q.m > 150), naast = s.s === SOORT.LOPEN && l[0]?.s === SOORT.LIFT, n = naast ? l.slice(1).find(q => q.s !== SOORT.LOPEN || q.m > 150) : a, rest = v ? v.rest : r.sec, staat = s.s === SOORT.LIFT && !(v?.deel > .03) ? liftZin(s, true) : ''; // sta je nog beneden, dan eerst hoe lang het wachten is
    el.innerHTML = `<button data-do="routeop" aria-label="Route openen">${teken(s)}<span class="m"><b>${esc(kop(s, l[0]))}</b><small${ramp ? ' class="ramp"' : ''}>${ramp ? esc(ramp) : staat ? esc(staat) : n ? 'Daarna ' + esc(naam(n)) : 'Naar ' + esc(R.naar?.naam || 'je bestemming')}</small></span><span class="r"><b class="cijfer">${duur(rest)}</b>${routeModus() === 'nu' && r.t0 != null ? `<small class="cijfer">${minNaarTijd((nuSec() + rest) / 60)}</small>` : ''}</span></button><button class="kijk" data-do="kijk:r" aria-label="Kijk met je telefoon waar je heen moet">${icoon('uitzicht')}Kijk</button><button class="stop" data-do="routestop">Stop</button>`;
    el.hidden = false; gezet = id(); const nu = S.dorp !== 'morgen'; x.routemeld.zet('route', { id: gezet, stappen: r.stappen, stap, deel: v?.deel || 0, mis: ramp || '', doel, volgt: nu && (R.van?.t === 'gps' || !!v), tijd: nu && r.t0 != null && (routeModus() === 'nu' || !!r.dorp) });
  }
  function aan() { if (!S.res || S.res.geen) return; S.onder = true; stap = 0; mis = 0; v = null; bewaar('onder', Date.now()); document.body.classList.add('onderweg'); merk([]); opGps(); if (S.onder) balk(); }
  // echt: de route is weg. Anders ligt alleen het routeblad erover; kies je daar een andere bestemming, dan is de oude ook weg
  function uit(echt) { wacht = false; if (gezet && (echt || gezet !== id())) { gezet = null; x.routemeld.weg('route'); } if (!S.onder) return; S.onder = false; bewaar('onder', 0); document.body.classList.remove('onderweg'); el.hidden = true; }
  function opGps() {
    if (wacht && S.gps) { wacht = false; if (S.tab === 'route' || S.onder) return; rekenRoute(); if (S.res && !S.res.geen) { tekenRoute(S.res); aan(); } return; }
    if (!S.onder || !S.gps || !S.binnen || !S.res || S.gps.acc > 300) return; const r = S.res; v = voortgang(r, S.gps.ll, stap, nuSec());
    if (R.van?.t !== 'gps' && v.af > 400) { v = null; return balk(); } // een route vanaf een andere plek: nog niet begonnen
    if (v.stap === r.stappen.length - 1 && v.eind < 45) { const n = R.naar?.naam; klaar(); return melding(n === 'Thuis' ? 'Je bent thuis.' : `Je bent er${n ? ': ' + n : ''}.`); }
    // een paar metingen achter elkaar naast de route: reken opnieuw vanaf hier
    // een bus rijdt over een weg die we niet altijd precies kennen: daar telt ernaast rijden niet
    if (r.stappen[stap].s !== SOORT.BUS && r.stappen[v.stap].s !== SOORT.BUS && v.af > VER + Math.min(S.gps.acc || 0, 100)) { if (++mis >= 4 && R.van?.t === 'gps') { mis = 0; const oud = S.res; rekenRoute(); if (S.res && !S.res.geen) { stap = 0; v = null; S.onder = false; tekenRoute(S.res); aan(); melding(mis_() ? 'Je reed anders. ' + mis_() : 'Je reed anders. De route is opnieuw berekend.', null, null, mis_() ? 12000 : 5000); } else { S.res = oud; } return; } } else { mis = 0; stap = v.stap; }
    balk();
  }
  function klaar() { uit(true); tekenRoute(null); S.res = null; merk([]); }
  // het routeblad gaat weg: de route blijft staan, tenzij er geen is of je een dagplan bekeek
  function klein() { if (S.tab !== 'route') return; if (x.bladOp() === 'route' && S.res && !S.res.geen && !x.tour?.()) return aan(); tekenRoute(null); S.res = null; }
  // na een herstart van de app binnen een paar uur gaat hij verder zodra er een plek is
  function verder() { if (Date.now() - haal('onder', 0) > LANG || !R.naar) return; if (R.van?.t === 'gps' || !R.van) { R.van = { t: 'gps', naam: 'Mijn plek' }; wacht = true; } else { rekenRoute(); if (S.res && !S.res.geen) { tekenRoute(S.res); aan(); } } }
  return { klein, uit, opGps, verder, loopt: () => !!S.onder || wacht /* na een herstart: hij gaat zo verder */, DOE: { routeop: () => { uit(); if (S.gps && R.van?.t === 'gps') toonRoute(true, false); else toonRoute(false, false); }, routestop: klaar, routestart: () => { klein(); sluit(); if (R.van?.t === 'gps' || S.binnen) x.startGps(); if (R.van?.t === 'gps' && S.dorp !== 'morgen') x.routemeld.voorstel(); } } };
}
