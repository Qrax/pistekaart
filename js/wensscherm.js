// Het scherm bij js/wens.js: tik aan of typ wat je zoekt, zie welke pistes passen, en laat je erheen brengen. Ook de link #naar=p12.
import { esc, meters, duur, dag, nuSec, bewaar, stilTekst } from './hulp.js';
import { icoon } from './iconen.js';
import { mistNog } from './jacht.js';
import { leesWens, isWens, zoekWens, wensZin, zinOver, leesNaar, merkVan, KLEUREN, KLEURNAAM } from './wens.js';

const MAX = ['groen', 'blauw', 'rood', 'zwart'], WEER_OUD = 24 * 3600e3;
// [naam, staat hij aan, zet hem aan of uit]
export const KNOP = {
  lang: ['Lang', w => w.lengte === 'lang', (w, a) => { w.lengte = a ? 'lang' : null; }], breed: ['Breed', w => w.breedte === 'breed', (w, a) => { w.breedte = a ? 'breed' : null; }],
  hobbels: ['Geen hobbels', w => w.hobbels === 'geen', (w, a) => { w.hobbels = a ? 'geen' : null; }], rustig: ['Niet steil', w => w.helling === 'rustig', (w, a) => { w.helling = a ? 'rustig' : null; }],
  stoel: ['Stoeltjeslift', w => w.liftWel.includes('stoeltjeslift'), (w, a) => { w.liftWel = a ? ['stoeltjeslift'] : []; }], sleep: ['Geen sleeplift', w => w.liftNiet.includes('sleeplift'), (w, a) => { w.liftNiet = a ? ['sleeplift', 'touwlift'] : []; if (a) w.liftWel = w.liftWel.filter(l => !['sleeplift', 'touwlift'].includes(l)); }],
  dichtbij: ['Dichtbij', w => w.dichtbij, (w, a) => { w.dichtbij = a; }], zon: ['In de zon', w => w.zon, (w, a) => { w.zon = a; }], eten: ['Eten onderweg', w => w.eten, (w, a) => { w.eten = a; }],
  nieuw: ['Die ik nog niet had', w => !!w.nieuw, (w, a) => { if (a) w.nieuw = true; else delete w.nieuw; }],
};

export function maakWens(x) {
  const { $, D, S, R, net, stand, toon, melding, st, bord, pnaam, tip, sneeuw, routeModus, opties, plek, bladOp } = x; let w = leesWens(''), uit = null, open = null, tm = 0;
  const leeg = () => !w.raak && !wensZin(w);

  // alles wat zoekWens moet weten over nu: waar je bent, wat er open is, het weer. extra gaat voor
  function zoekt(w, extra) {
    const m = routeModus(), o = opties(m), sn = sneeuw(), hier = S.gps && S.binnen ? S.gps.h ? [...S.gps.ll, S.gps.h] : S.gps.ll : null, nu = nuSec(), overdag = nu < 16.5 * 3600, d = new Date(Date.now() + (overdag ? 0 : 864e5));
    return zoekWens(w, { pd: D.pd, liften: D.liften, plekken: D.plekken, so: sn.so(), net, hier, o, t0: m === 'nu' ? nu : null, nu: m === 'nu', dag: dag(d), uur: overdag ? Math.max(9, Math.floor(nu / 3600)) : 10, max: R.max, weer: S.weer?.d && Date.now() - S.weer.t < WEER_OUD ? S.weer : null, druk: sn.druk, melding: sn.melding(), ster: x.ster, dicht: m === 'nu' ? id => stand.piste(id) : m === 'dag' ? id => stand.dagPiste(id) : null, mist: w.nieuw ? mistNog(D.pd, S.gereden) : null, aantal: 6, ...extra });
  }
  const reken = () => zoekt(w);
  function kaartje(k, i) {
    const p = D.pd.pistes[k.id], regel = (ic, l, kl) => l.map(t => `<p class="${kl}">${icoon(ic)}<span>${esc(t[0].toUpperCase() + t.slice(1))}</span></p>`).join(''), goed = k.goed.filter(t => !/ hiervandaan$|^nu open|^was open/.test(t)), weet = k.weet.filter(t => t !== 'of hij open is');
    return `<div class="groep wp"><button class="rij" data-do="open:p:${k.id}">${bord(p.kleur)}<span class="m"><b>${esc(pnaam(p))}</b><small>${esc(p.station)} · ${meters(p.len)}${k.sec != null ? ` · ${duur(k.sec)} hiervandaan` : ''}</small></span></button>
      <div class="ww">${regel('vink', goed, 'ja')}${regel('let', k.mis.filter(t => !/ hiervandaan$/.test(t)), 'nee')}${weet.length ? regel('info', ['niet bekend ' + weet.join(' en ')], 'weet') : ''}</div>
      <button class="k ${i ? '' : 'hoofd'}" data-do="wensga:${k.id}">${icoon('route')}Breng me erheen</button></div>`;
  }
  function uitslag() {
    if (leeg()) return `<p class="bij na">Tik aan wat je belangrijk vindt, of typ het in gewone woorden. De kaart zoekt pistes waar je kunt komen zonder een moeilijkere piste te rijden.</p>`;
    uit = reken(); const m = routeModus(), dagNu = m === 'nu' ? '' : m === 'dag' ? stilTekst() + ' Dit gaat uit van wat er op de laatste skidag open was.' : 'Er is geen stand van vandaag, dus de kaart weet niet wat er open is.';
    let h = uit.zegt.map(t => tip(esc(t), '', 'let')).join(''); if (!S.gps) h += `<button class="tip wgps" data-do="wensgps">${icoon('gps')}<div>Zet je plek aan. Dan zie je hoe lang het rijden is en valt weg waar je niet kunt komen.</div></button>`; else if (!S.binnen) h += tip('Je bent nu buiten het gebied, dus zonder reistijd.', 'kalm', 'info');
    h += uit.l.map(kaartje).join(''); return h + (uit.l.length ? `<p class="bij na">${dagNu ? dagNu + ' ' : ''}Breedte en hobbels zijn schattingen, steilte komt uit een hoogtekaart. De borden en de pistedienst gaan altijd voor.</p>` : '');
  }
  const kn = (k, n, aan) => `<button class="opt" data-do="wens:${k}" aria-pressed="${aan}">${n}</button>`, tekst = () => $('#wensveld')?.value || '';
  function vers(ook = true) { // alleen de knoppen en de uitslag: het veld houdt zijn cursor
    document.querySelectorAll('#inhoud [data-do^="wens:"]').forEach(e => { const k = e.dataset.do.slice(5); e.setAttribute('aria-pressed', KLEUREN.includes(k) ? !!w.kleuren?.includes(k) : KNOP[k][1](w)); }); if (ook && $('#wenslijst')) $('#wenslijst').innerHTML = uitslag();
  }
  function toonWens(t) {
    if (t != null) w = leesWens(t); const v = t ?? (open || ''); open = v;
    toon(`<h2>Zoek een piste</h2><div class="zveld wv"><span class="i">${icoon('zoek')}</span><input id="wensveld" type="search" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Wat voor piste zoek je" placeholder="Lange brede blauwe" value="${esc(v)}"></div>
      <div class="wk vier" role="group" aria-label="Kleur">${KLEUREN.map(k => kn(k, KLEURNAAM[k], !!w.kleuren?.includes(k))).join('')}</div><div class="wk" role="group" aria-label="Wat je belangrijk vindt">${Object.entries(KNOP).map(([k, q]) => kn(k, q[0], q[1](w))).join('')}</div><div id="wenslijst" aria-live="polite">${uitslag()}</div>`, { id: 'wens', vol: true });
    const e = $('#wensveld'); e.addEventListener('input', () => { open = e.value; clearTimeout(tm); tm = setTimeout(() => { w = leesWens(e.value); if (bladOp() === 'wens') vers(); }, 250); }); e.addEventListener('keydown', q => { if (q.key === 'Enter') e.blur(); });
  }
  function tik(k) {
    if (KLEUREN.includes(k)) { const l = new Set(w.kleuren || []); l.has(k) ? l.delete(k) : l.add(k); w.kleuren = l.size && l.size < 4 ? KLEUREN.filter(q => l.has(q)) : null; w.max = w.kleuren ? MAX.indexOf(w.kleuren.at(-1)) : null; } else KNOP[k][2](w, !KNOP[k][1](w));
    w.botst = []; w.rest = []; w.raak = 1; const e = $('#wensveld'); if (e) e.value = open = wensZin(w); if (leeg()) w.raak = 0; vers();
  }

  // ---------- erheen. De route krijgt mee wat je wilde (hooguit blauw, geen sleeplift); je eigen instelling komt terug zodra je ergens anders heen gaat
  function ga(p, eis = {}) {
    terug(); const was = { max: R.max, geenSleep: R.geenSleep }, max = eis.max ?? R.max, gs = R.geenSleep || !!eis.geenSleep; x.merk([]); if (max !== was.max || gs !== was.geenSleep) { Object.assign(R, { max, geenSleep: gs }); R.was = was; }
    R.van = { t: 'gps', naam: 'Mijn plek' }; if (!S.gps) x.startGps(true); x.zetRoute('naar', p, true); if (R.was && !(S.res?.stappen && x.net.teZwaar(S.res, max).length)) melding(`Deze route gaat hooguit over ${MAX[max]}${gs && !was.geenSleep ? ', zonder sleeplift' : ''}.`);
  }
  function terug() { if (!R.was) return; Object.assign(R, R.was); delete R.was; bewaar('route', R); }
  function wensGa(id) { id = +id; ga(plek('p', id), { max: Math.max(uit?.max ?? R.max, MAX.indexOf(D.pd.pistes[id].kleur)), geenSleep: w.liftNiet.includes('sleeplift') }); }
  function openLink(hash) {
    const q = leesNaar(hash); if (!q) return false; const b = { p: D.pd.pistes, l: D.liften, q: D.plekken }[q.t][q.id];
    if (!b || b.weg || (q.merk && q.merk !== merkVan(q.t, b))) { melding('Deze link hoort bij een andere versie van de kaart. Zoek het even op naam.', 'Zoek', () => x.doe('zoek'), 9000); return true; }
    ga(plek(q.t, q.id), q); return true;
  }

  // ---------- hardop: de beste, en wat je er niet van weet
  function zegWens(t) { toonWens(t); const k = uit?.l[0]; if (!k) return uit?.zegt[0] || 'Daar vind ik niets bij.'; return `${uit.zegt[0] ? uit.zegt[0] + ' ' : ''}${zinOver(k, D.pd.pistes[k.id]).replace(/ km\b/g, ' kilometer').replace(/ min\b/g, ' minuten').replace(/ m\b/g, ' meter').replace(/%/g, ' procent')} Tik op Breng me erheen.`; }
  const zoekRij = (t, rij, ruim) => t ? (isWens(leesWens(t)) || ruim && leesWens(t).raak && !leesWens(t).rest.length && wensZin(leesWens(t)) ? rij('wens', 'piste', 'Pistes die hierbij passen', esc(wensZin(leesWens(t)))) : '') : rij('wens', 'piste', 'Zoek een piste die bij je past', 'Bijvoorbeeld lang, breed en blauw');

  return { ga, terug, zoekt, openLink, zegWens, zoekRij, toonWens, DOE: { wensblad: () => toonWens(tekst() || null), wensvoorbeeld: () => toonWens('een lange brede blauwe piste zonder hobbels'), wens: tik, wensga: wensGa, wensgps: () => { x.startGps(true); const n = Date.now(), k = () => { if (bladOp() !== 'wens') return; if (S.gps) return vers(); if (Date.now() - n < 20000) setTimeout(k, 400); }; k(); } } };
}
