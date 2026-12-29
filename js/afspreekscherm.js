// Het scherm bij js/afspreken.js: kies een plek waar iedereen snel is, stuur hem naar de groep, en zie op de kaart hoe laat je weg moet.
// Een afspraak is een gewoon gedeeld plan (zie maakAfspraak), dus groep.js bewaart en verstuurt hem. Plekken van mensen gaan nergens heen: het rekenen gebeurt op deze telefoon.
import { esc, dag, duur, nuSec, minNaarTijd, bewaar, haal } from './hulp.js';
import { icoon } from './iconen.js';
import { afstand } from './route.js';
import { inStukjes } from './plan.js';
import { zoeken, opTijd, nogThuis, maakAfspraak, isAfspraak, geldig, OUD } from './afspreken.js';
import { fc, lijn } from './kaart.js';
import { tekenStappen, busMerken } from './routebeeld.js';
import { inKader } from './gebied.js';
import * as groep from './groep.js';

const { G } = groep, THUISVRIJ = 200, WEG = 3 * 3600e3, en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1), groot = t => t.replace(/^./, c => c.toUpperCase());
const MIS = { ver: 'Te ver van een piste of lift', laat: 'Haalt het niet meer, de liften gaan dicht', weg: 'Geen open weg hierheen' };

// y: de bouwstenen uit samen.js
export function maakAfspreken(x, y) {
  const { $, D, S, R, map, net, stand, toon, melding, vraag, tabAan, seg, schakel, tip, merk, pas } = x, vandaag = () => dag(new Date()), morgen = () => dag(new Date(Date.now() + 864e5)), uur = s => minNaarTijd(s / 60);
  let k = { soort: 'eten', om: undefined, uit: new Set(), op: new Map() }; // om: [dag, minuut of null voor nu], uit: wie je weglaat, op: wie je zelf op een plaats zet. Alleen in het geheugen
  let u = null, gemeld = false, blind = false, beurt = 0, bezig = false, gek = null, sein = ''; // u: de drie voorstellen, gek: de plek die je bekijkt

  // ---------- wie telt mee, en vanaf waar
  const ikBen = l => l.id === G.ik?.id, mijn = () => S.gps && S.binnen ? { ll: S.gps.h ? [...S.gps.ll, S.gps.h] : S.gps.ll, t: S.gps.t } : null;
  const mensen = () => (G.stand?.leden || (G.ik ? [G.ik] : [])).map(l => { const zelf = k.op.get(l.id), p = zelf || ikBen(l) && mijn() || (l.plek && Date.now() - l.plek.t < WEG ? l.plek : null), hier = !!p && inKader(p.ll); return { l, ik: ikBen(l), p: hier ? p : null, ver: !!p && !hier, zelf: !!zelf, mee: hier && !k.uit.has(l.id) }; }).sort((a, b) => b.ik - a.ik || !!b.p - !!a.p || a.l.naam.localeCompare(b.l.naam));
  const heeftPlek = id => id === G.ik?.id && mijn() || (t => t && Date.now() - t < WEG)(G.stand?.leden.find(l => l.id === id)?.plek?.t); // dan is een plaats die je zelf koos niet meer nodig
  const naam = m => m.ik ? 'Jij' : m.l.naam, wie = l => en(l.map(naam));
  const reist = m => { const t = m.ik ? y.tempoVoor() : m.l; return { id: m.l.id, naam: naam(m), ll: m.p.ll, bord: m.ik ? R.bord : !!m.l.bord, max: m.ik ? R.max : null, geenSleep: m.ik && R.geenSleep, oud: m.zelf ? 0 : (Date.now() - m.p.t) / 6e4, tempo: t.tempo, wacht: t.wacht }; };

  // ---------- wanneer: nu, om het halve uur, en vanaf de middag ook morgen
  function tijden() {
    const n = nuSec() / 60, l = n >= 510 && n < 975 ? [[vandaag(), null]] : []; for (let t = Math.max(600, Math.ceil((n + 15) / 30) * 30); t <= 960; t += 30) l.push([vandaag(), t]);
    if (n >= 840 && y.dagen().includes(morgen())) for (const t of [600, 690, 720, 750, 780, 840, 900]) l.push([morgen(), t]); return l;
  }
  const wanneer = (l = tijden()) => { return l.find(q => k.om && q[0] === k.om[0] && q[1] === k.om[1]) || l[0]; };
  const modusVan = d => d === vandaag() && x.routeModus() === 'nu' ? 'nu' : stand.draaidag ? 'dag' : 'niets', opties = d => ({ ...x.opties(modusVan(d)), dag: d });
  // hoe laat je op zijn vroegst weg kunt: nu, of als je op een tijd afspreekt niet voor de liften opengaan
  const nuOp = ([d, om]) => om == null ? nuSec() : Math.max(9 * 3600, d === vandaag() ? nuSec() : 0);
  const vraagOm = (vast, w = wanneer()) => ({ mensen: mensen().filter(m => m.mee).map(reist), soort: k.soort, vast, net, liften: D.liften, plekken: D.plekken, o: opties(w[0]), dag: w[0], nu: nuOp(w), om: w[1] == null ? null : w[1] * 60 });
  async function reken() {
    const n = ++beurt, w = wanneer(); sein = seinNu(); if (!w || !mensen().some(m => m.mee)) { u = null; bezig = false; return blad(); }
    bezig = true; blad(); const r = await inStukjes(zoeken(vraagOm(null, w)), () => n !== beurt); if (n !== beurt || !r) return; bezig = false; u = { ...r, w }; if (x.bladOp() === 'afspreken') blad();
  }
  const seinNu = () => JSON.stringify(mensen().map(m => m.mee && [...m.p.ll.map(v => +v.toFixed(3)), Date.now() - m.p.t > OUD * 6e4]));

  function open(soort) {
    if (!G.sleutel) return y.toonGroep(); if (soort) k.soort = soort; x.routeKlein(); S.rt = 'plan'; tabAan('route'); S.res = null; x.tekenRoute(null); merk([]); gek = null; k.om = undefined; for (const id of k.op.keys()) if (heeftPlek(id)) k.op.delete(id); if (!S.gps && !document.body.classList.contains('tourt')) x.startGps(true); reken(); groep.ververs();
  }
  function blad() {
    S.rt = 'plan'; tabAan('route'); const l = tijden(), w = wanneer(l), m = mensen(), mee = m.filter(q => q.mee), zonder = m.filter(q => !q.p);
    const regel = zonder.length ? `${wie(zonder)} ${zonder.length > 1 ? 'tellen' : 'telt'} niet mee: de kaart weet niet waar ${zonder.length > 1 ? zonder[0].ik ? 'jullie zijn' : 'ze zijn' : zonder[0].ik ? 'je bent' : naam(zonder[0]) + ' is'}.` : '';
    toon(`<h2>Afspreken</h2>${seg([['afsoort:eten', 'Eten', k.soort === 'eten'], ['afsoort:lift', 'Bij een lift', k.soort === 'lift']])}
      ${w ? `<div class="dagen">${l.map(q => `<button class="opt" data-do="afom:${q[0]}:${q[1] ?? ''}" aria-pressed="${q === w}">${q[1] == null ? 'Nu' : (q[0] === vandaag() ? '' : 'Morgen ') + minNaarTijd(q[1])}</button>`).join('')}</div>` : ''}
      <div aria-live="polite">${!w ? tip('Dit was de laatste skidag.', 'kalm', 'info') : !mee.length ? tip('De kaart weet nog van niemand waar die is. Zet je locatie aan, of zet hieronder iemand op een plaats.', 'kalm', 'gps') : !u ? `<div class="groep pad afwacht"><span class="draai"></span>Even rekenen</div>` : uitkomst(w, mee, regel)}</div>
      <div class="kn"><button class="k" data-do="kies:afplek">${icoon('punt')}Kies zelf een plek</button></div>
      <h3 class="kopje">Wie telt mee</h3><div class="groep">${m.map(rij).join('')}</div>
      <p class="bij na">Een plaats die je zelf kiest blijft op deze telefoon. ${k.soort === 'eten' ? 'Of een restaurant open is of plek heeft weet de kaart niet.' : ''}</p>`, { id: 'afspreken', vol: true });
  }
  function uitkomst(w, mee, regel) {
    const zeg = [u.l.length && mee.length > 1 ? 'Bij iedereen staat de reistijd in minuten, rechts de langste.' : '', regel, ...u.zegt, mee.length < 2 ? `Nu telt alleen ${mee[0].ik ? 'jij' : naam(mee[0])} mee.` : '', w[0] !== vandaag() ? 'Gerekend vanaf waar iedereen nu is, en morgen begint iedereen ergens anders.' : '', modusVan(w[0]) === 'dag' ? `Met de liften die ${stand.draaidag === vandaag() ? 'vandaag' : x.dagNaam(stand.draaidag).toLowerCase()} open waren.` : ''].filter(Boolean);
    return `${u.l.length ? `<div class="groep${bezig ? ' vaag' : ''}">${u.l.map(kaartje).join('')}</div>` : ''}${zeg.length ? tip(zeg.map(esc).join('<br>'), u.l.length ? 'kalm' : '', u.l.length ? 'info' : 'let') : ''}`;
  }
  const min = m => m.mis ? 'niet' : Math.max(1, Math.round(m.sec / 60)), av = m => y.avatar((G.stand?.leden || [G.ik]).find(l => l.id === m.id) || G.ik);
  function kaartje(q, i) {
    const kan = q.mensen.filter(m => !m.mis), laat = kan.filter(m => m.laat);
    return `<button class="afv" data-do="afkies:${i}"><span class="afk"><b>${esc(q.plek.naam)}</b><b class="cijfer">${duur(q.langste)}</b></span><small>${kan.length < q.mensen.length ? `${kan.length} van de ${q.mensen.length} kunnen hier komen, om ` : q.mensen.length > 1 ? 'Iedereen er om ' : 'Je bent er om '}${uur(q.klaar)}${laat.length && u.w[1] != null ? `, later dan ${minNaarTijd(u.w[1])}` : ''}</small><span class="afw">${q.mensen.map(m => `<span class="${m.mis ? 'nee' : ''}" aria-label="${esc(m.naam)} ${m.mis ? 'kan niet' : min(m) + ' minuten'}">${av(m)}<i class="cijfer">${min(m)}</i></span>`).join('')}</span></button>`;
  }
  // iedereen met een plek: aan of uit. Zonder plek tel je niet mee, tot je hem ergens neerzet
  function rij(m) {
    const n = esc(m.l.naam) + (m.ik ? ' (jij)' : ''), t = m.p && !m.zelf && (Date.now() - m.p.t) / 6e4; if (m.p) return schakel('afmee:' + m.l.id, m.mee, n, { teken: y.avatar(m.l), uitleg: esc(m.zelf ? `${groot(m.p.naam)}, door jou gezet` : groot(y.waar(m.p.ll)) + (t > OUD ? `, ${y.geleden(m.p.t)}` : '')) });
    return `<button class="rij pijl" data-do="afzet:${m.l.id}">${y.avatar(m.l)}<span class="m"><b>${n}</b><small>${m.ver ? 'Buiten dit skigebied' : m.ik ? 'Nog geen gps' : 'Deelt geen plek'}. Zet op een plaats</small></span></button>`;
  }

  // ---------- een plek bekijken, met ieders weg op de kaart
  function kies(q, w) { gek = { q, w, nu: nuOp(w), min: w[1] ?? Math.min(1435, Math.ceil(q.klaar / 300) * 5), lijn: null }; plek(true); thuisCheck(gek); chip(); }
  function thuisCheck(g) { // alleen voor jezelf en alleen op je eigen telefoon
    const ik = g.q.mensen.find(m => m.id === G.ik?.id); if (!S.thuis || !ik || ik.mis) return; setTimeout(() => { if (gek !== g) return; const t = nogThuis(net, g.q.plek, S.thuis.ll, opties(g.w[0]), opTijd(g.q, g.min * 60, g.nu).eind); if (t === (g.thuis ?? true)) return; g.thuis = t; if (x.bladOp() === 'afplek') plek(); }, 60);
  }
  function plek(teken) {
    const g = gek; if (!g) return blad(); S.rt = 'plan'; tabAan('route'); const nu = g.w[0] === vandaag() ? Math.max(g.nu, nuSec()) : g.nu, q = opTijd(g.q, g.min * 60, nu), kan = q.mensen.filter(m => !m.mis), laatst = kan.length ? kan.reduce((a, b) => b.sec > a.sec ? b : a) : null, laat = kan.filter(m => m.laat), mrg = g.w[0] !== vandaag(), wil = kan.length ? Math.ceil(Math.max(...kan.map(m => m.aan)) / 300) * 5 : 0;
    const pers = m => `<div class="rij stil">${av(m)}<span class="m"><b>${esc(m.naam)}</b><small>${esc(m.mis ? MIS[m.mis] : [!mrg && m.weg - nuSec() < 90 ? 'Nu weg' : 'Weg om ' + uur(m.weg), m.liften ? `${m.liften} ${m.liften === 1 ? 'lift' : 'liften'}` : '', m.bus ? 'met de bus' : '', m.oud ? `plek van ${duur(m.oud * 60)} geleden` : ''].filter(Boolean).join(', '))}</small></span><span class="r">${m.mis ? '' : `<b class="cijfer">${duur(m.sec)}</b><span class="tijd cijfer${m.laat ? ' laat' : ''}">${uur(m.aan)}</span>`}</span></div>`;
    toon(`<h2>${esc(q.plek.naam)}</h2><p class="bij na0">${!kan.length ? 'Hier kan nu niemand komen' : `${mrg ? 'Morgen. ' : ''}${laat.length ? `${esc(groot(en(laat.map(m => m.naam))))} ${laat.length > 1 ? 'zijn' : laat[0].naam === 'Jij' ? 'bent' : 'is'} er pas om ${uur(Math.max(...laat.map(m => m.aan)))}` : kan.length < q.mensen.length ? `${kan.length} van de ${q.mensen.length} kunnen er dan zijn` : kan.length > 1 ? 'Iedereen kan er dan zijn' : 'Je kunt er dan zijn'}`}</p>
      <div class="totaal"><div><b class="cijfer">${laatst ? duur(q.langste) : '-'}</b><span>${kan.length > 1 ? `Langste reis, ${esc(laatst.naam === 'Jij' ? 'jij' : laatst.naam)}` : 'Reistijd'}</span></div>${y.stapper('afmin', minNaarTijd(g.min), g.min * 60 <= nu, g.min >= 1020)}</div>
      <div class="kn"><button class="k hoofd" data-do="afstuur">${icoon('deel')}Stuur naar de groep</button>${laat.length && wil <= 1020 ? `<button class="k" data-do="aftijd:${wil}">Maak er ${minNaarTijd(wil)} van</button>` : ''}</div>
      ${[...q.zegt.filter(t => !/pas later/.test(t)), g.thuis === false ? `Jij komt ${q.plek.t === 'q' ? 'na het eten' : 'daarna'} niet meer met de lift thuis.` : ''].filter(Boolean).map(t => tip(esc(t), '', 'let')).join('')}
      <div class="groep">${q.mensen.map(pers).join('')}</div>
      <p class="bij na">${esc([...(g.zegt || u?.zegt || []).filter(t => /kleur|weet nu niet/.test(t)), 'De tijden zijn een schatting.'].join(' '))}</p>
      <div class="kn"><button class="k" data-do="afterug">Andere plek</button></div>`, { id: 'afplek' }); if (teken) wegen(g);
  }
  // ieders weg als eigen lijn, naast elkaar waar ze samen gaan
  let getekend = false; const zetLijnen = l => { if (!map.getSource('af')) { map.addSource('af', { type: 'geojson', data: fc([]) }); for (const [id, kleur, dikte] of [['af-rand', '#fff', 2.6], ['af', ['get', 'k'], 0]]) map.addLayer({ id, type: 'line', source: 'af', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': kleur, 'line-width': ['+', ['get', 'b'], dikte], 'line-offset': ['get', 'o'] } }, map.getLayer('route-pijl') ? 'route-pijl' : undefined); } map.getSource('af').setData(fc(l)); getekend = l.length > 0; };
  async function wegen(g) {
    const kan = g.q.mensen.filter(m => !m.mis), stap = kan.length > 4 ? 4 : 5.5, f = [], p = [{ ll: g.q.plek.ll.slice(0, 2), n: g.q.plek.naam, k: '#ff3b30' }], leden = mensen(); S.res = { stappen: [] };
    for (const m of kan) { const z = leden.find(q => q.l.id === m.id); if (z?.zelf) p.push({ ll: m.ll.slice(0, 2), n: m.naam, k: y.lidKleur(z.l) }); } merk(p); pas([...p.map(q => q.ll), ...kan.map(m => m.ll.slice(0, 2))], 14.5);
    for (const [i, m] of kan.entries()) { await new Promise(ok => setTimeout(ok)); if (gek !== g || x.bladOp() !== 'afplek') return; const r = m.route(), l = (G.stand?.leden || [G.ik]).find(q => q.id === m.id); if (r?.lijn?.length > 1) f.push(lijn(r.lijn, { k: y.lidKleur(l || G.ik), b: kan.length > 4 ? 3 : 4, o: (i - (kan.length - 1) / 2) * stap })); }
    zetLijnen(f); pas([...p.map(q => q.ll), ...f.flatMap(q => q.geometry.coordinates.map(c => c.slice(0, 2)))], 14.5);
  }
  const uit = () => { if (getekend) zetLijnen([]); setTimeout(chip, 60); }; // de route-tab gaat dicht of tekent iets anders

  // een plek uit zoeken of van de kaart, voor de afspraak of voor iemand die geen plek deelt
  async function gekozen(wat, p) {
    if (!p.ll) return blad(); const n = p.t === 'x' && (!p.naam || p.naam === 'Punt op de kaart') ? (w => w === 'buiten de pistes' ? 'Plek op de kaart' : groot(w))(y.waar(p.ll)) : p.naam, q = { ...p, naam: n };
    if (wat === 'aflid') { if (!inKader(p.ll)) { melding('Die plek ligt buiten dit skigebied.'); return blad(); } k.op.set(S.afLid, q); k.uit.delete(S.afLid); u = null; return reken(); }
    if (p.t === 'p') Object.assign(q, { t: 'x', id: null, naam: 'Boven bij ' + p.naam }); // een piste is geen plek om te staan, wel het begin ervan
    if (S.thuis && afstand(p.ll, S.thuis.ll) < THUISVRIJ) { melding('Dat is vlak bij Thuis, en de hele groep ziet de afspraak. Kies een plek verderop.', null, null, 9000); return blad(); }
    const w = wanneer(); if (!w || !mensen().some(m => m.mee)) { melding(w ? 'De kaart weet nog van niemand waar die is.' : 'Dit was de laatste skidag.'); return blad(); }
    const r = await inStukjes(zoeken(vraagOm(q, w))); if (!r.l.length) { melding(`Bij ${q.naam.replace(/^(?:Boven bij|Op|Bij) /, '')} kan ${mensen().filter(m => m.mee).length > 1 ? 'niemand' : 'je niet'} komen. ${r.zegt[0] || ''}`, null, null, 8000); return blad(); } kies(r.l[0], w); gek.zegt = r.zegt;
  }

  // ---------- naar de groep
  async function stuur() {
    const g = gek; if (g.w[0] === vandaag() && g.min * 60 < nuSec() + 60) { melding('Die tijd is al voorbij. Hier zijn nieuwe voorstellen.'); gek = null; uit(); merk([]); S.res = null; return reken(); }
    const van = lopend().find(p => p.mijn && p.dag === g.w[0] && Math.abs(p.start - g.min) < 90); if (van && !await vraag('Vervang je vorige afspraak?', `${minNaarTijd(van.start)} ${van.stops[0].n} verdwijnt dan bij de groep.`, { ok: 'Vervang' })) return; if (van) groep.planWeg(van.id);
    const p = { ...maakAfspraak({ id: y.nieuwId(), plek: g.q.plek, dag: g.w[0], om: g.min }), groep: true, mijn: true, mee: [G.ik.id] }; gek = null; groep.planOp(p); y.meld.vraagBij(p.id); afspraak(p.id); verstuur();
  }
  const verstuur = async () => { await groep.stuurPlannen(); await groep.ververs(); vers(); };

  // ---------- afspraken die nog tellen, en wat jij daarop zei: eerst wat nog onderweg is, dan wat de groep weet
  const lopend = () => groep.alle().filter(p => isAfspraak(p) && (!p.was || p.was === G.ik?.id) && p.dag <= morgen() && geldig(p, vandaag(), nuSec() / 60)).sort((a, b) => a.dag.localeCompare(b.dag) || a.start - b.start);
  // per persoon, want op een telefoon kan een ander inloggen of een andere groep openstaan. Ook in het geheugen, voor als de opslag vol is
  const M = {}, per = (naam, leeg) => { const a = M[naam] ??= (v => Array.isArray(v) ? {} : v)(haal(naam, {})); return a[G.ik?.id] ?? leeg; }, zetPer = (naam, v) => { per(naam); M[naam] = { ...M[naam], [G.ik?.id]: v }; bewaar(naam, M[naam]); };
  const nee = () => per('afnee', []), wacht = () => per('afwacht', {}), antwoord = p => { const w = wacht()[p.id], ik = G.ik?.id; return p.mijn || (w ?? p.mee.includes(ik)) ? 'ja' : w === false || p.nee?.includes(ik) || nee().includes(p.id) ? 'nee' : null; };
  function zeg(id, ja) { zetPer('afnee', [...nee().filter(i => i !== id), ...(ja ? [] : [id])].slice(-40)); zetPer('afwacht', { ...wacht(), [id]: ja }); if (ja) y.meld.vraagBij(id); afspraak(id, false); chip(); antwoorden(); }
  let stuurt = false; async function antwoorden() { // zonder internet blijft je antwoord staan, en gaat het mee zodra het kan
    if (stuurt || !G.sleutel || !G.stand || !navigator.onLine) return; stuurt = true; const klaar = id => { const { [id]: _, ...w } = wacht(); zetPer('afwacht', w); };
    const wie = G.ik.id; try { for (const [id, ja] of Object.entries(wacht())) { if (G.ik?.id !== wie) break; const p = G.stand.plannen.find(q => q.id === id); if (p && !(ja ? p.mee : p.nee || []).includes(G.ik.id)) try { await (ja ? groep.mee(id, true) : groep.nee(id)); } catch (e) { if (![400, 403, 404].includes(e.code)) break; } if (wacht()[id] === ja) klaar(id); } } finally { stuurt = false; } if (x.bladOp() === 'afspraak' && S.afspraak) afspraak(S.afspraak, false);
  }

  // hoe kom je er: { sec, r }, { er: true } of { geen: true }; null als we niet weten waar je bent. Bewaard zolang je op dezelfde plek staat
  let weg_ = {}; function weg(p) {
    const m = mijn(), ll = p.stops[0].ll; if (!m || p.dag !== vandaag()) return null; if (afstand(m.ll, ll) < 120) return { er: true, sec: 0 }; if (weg_.id === p.id && weg_.ll === ll.join() && afstand(weg_.van, m.ll) < 80 && Date.now() - weg_.t < 180000) return weg_.uit;
    const o = opties(p.dag), nu = x.routeModus() === 'nu', r = net.zoek(m.ll, ll, o, nu ? nuSec() : null), later = !r && nu && net.zoek(m.ll, ll, o, null); weg_ = { id: p.id, ll: ll.join(), van: m.ll, t: Date.now(), uit: r ? { sec: r.sec, r } : { geen: true, laat: !!later } }; return weg_.uit;
  }
  const over = (p, w) => p.start * 60 - nuSec() - w.sec; // seconden tot je weg moet
  function chip() {
    let c = $('#afspraakchip'); const p = !['afspraak', 'afplek'].includes(x.bladOp()) && lopend().find(q => antwoord(q) !== 'nee'); if (!p) { // op het blad zelf staat alles al
      if (c) c.hidden = true; return; }
    if (!c) { c = document.createElement('button'); c.id = 'afspraakchip'; c.innerHTML = '<i class="stip"></i><span></span><em></em>'; $('#boven').append(c); }
    const w = weg(p), s = w && !w.er && !w.geen ? over(p, w) : 0; c.dataset.do = 'afspraak:' + p.id; c.className = 'chip glas ' + (antwoord(p) == null ? 'vraagt' : !w ? '' : w.geen || s < -300 ? 'weg' : !w.er && s < 300 ? 'oud' : 'vers');
    $('span', c).textContent = `${p.dag === vandaag() ? '' : 'Morgen '}${minNaarTijd(p.start)} ${p.stops[0].n}`; $('em', c).textContent = !w ? '' : w.er ? ', je bent er' : w.geen ? ', geen weg' : `, ${duur(w.sec)}`; c.hidden = false;
  }

  function afspraak(id, teken = true) {
    const p = (id ? groep.alle() : lopend()).find(q => !id || q.id === id); if (!p || !isAfspraak(p)) { S.afspraak = null; melding('Deze afspraak is gewist.'); return y.toonPlannen(); }
    if (teken) { x.routeKlein(); x.tekenRoute(null); S.res = null; if (gemeld) { gemeld = false; $('#melding').hidden = true; } } S.afspraak = p.id; S.rt = 'plan'; tabAan('route'); const s = p.stops[0], w = weg(p), a = antwoord(p), v = w?.r ? over(p, w) : 0, loopt = geldig(p, vandaag(), nuSec() / 60), l = G.stand?.leden || [], van = l.find(q => q.id === p.van), ja = l.filter(q => q.id === G.ik?.id ? a === 'ja' : p.mee.includes(q.id)), kanNiet = l.filter(q => q.id === G.ik?.id ? a === 'nee' : !ja.includes(q) && p.nee?.includes(q.id)), stil = l.filter(q => q.id !== G.ik?.id && !ja.includes(q) && !kanNiet.includes(q)), open_ = p.id in wacht();
    toon(`<h2>${esc(s.n)}</h2><p class="bij na0">${p.mijn ? 'Jouw afspraak' : `${esc(van?.naam || 'Iemand')} wil hier afspreken`}, ${x.dagNaam(p.dag).toLowerCase()}</p>
      <div class="totaal"><div><b class="cijfer">${minNaarTijd(p.start)}</b><span>${!loopt ? 'Al geweest' : p.dag !== vandaag() ? 'Morgen zie je hier hoe laat je weg moet' : !w ? S.gps && !S.binnen ? 'Je bent buiten het skigebied, dus zonder reistijd' : 'Zet je locatie aan voor je reistijd' : w.er ? 'Je bent er' : w.geen ? w.laat ? 'Je haalt dit niet meer, er sluit een lift' : 'Er is nu geen open weg hierheen' : `${duur(w.sec)}, ${v < -60 ? `dan ben je er om ${uur(nuSec() + w.sec)}` : v < 120 ? 'ga nu weg' : `ga om ${uur(p.start * 60 - w.sec)} weg`}`}</span></div><button class="k hoofd" data-do="afroute">${icoon('route')}Route</button></div>
      ${p.mijn || !loopt ? '' : `<div class="kn twee"><button class="k ja" data-do="afja" aria-pressed="${a === 'ja'}">${icoon('vink')}Ik kom</button><button class="k" data-do="afnee" aria-pressed="${a === 'nee'}">Lukt niet</button></div>`}
      ${p.mijn && G.sleutel && loopt ? !p.groep ? p.was && p.was !== G.ik.id ? tip('Deze afspraak hoort bij je andere groep.', 'kalm', 'groep') : tip('De groep ziet deze afspraak niet. De server nam hem niet aan, misschien omdat je er al veertig plannen hebt staan.', 'rood') + '<div class="kn"><button class="k" data-do="afnog">Probeer opnieuw</button></div>' : p.vuil ? tip(navigator.onLine && !G.fout ? 'Wordt verstuurd.' : '<b>Nog niet verstuurd</b>, er is geen verbinding. De afspraak staat op je telefoon en gaat mee zodra er weer internet is en de kaart openstaat.', navigator.onLine && !G.fout ? 'kalm' : '', 'let') : tip(y.meld.verstuurd(), 'goed', 'vink') : ''}
      ${open_ && (!navigator.onLine || G.fout) ? tip('<b>Nog niet verstuurd</b>, er is geen verbinding. Je antwoord gaat mee zodra er weer internet is.', '', 'let') : ''}${loopt ? y.meld.voorstel(p.id) : ''}
      ${l.length ? `<h3 class="kopje">Wie er komt</h3>${ja.length ? `<div class="groep">${ja.map(q => `<div class="rij stil">${y.avatar(q)}<span class="m"><b>${esc(q.naam)}${q.id === G.ik?.id ? ' (jij)' : ''}</b></span><span class="r st o kaalst">${icoon('vink')}</span></div>`).join('')}</div>` : ''}${kanNiet.length ? `<h3 class="kopje">Lukt niet</h3><div class="groep">${kanNiet.map(q => `<div class="rij stil">${y.avatar(q)}<span class="m"><b>${esc(q.naam)}${q.id === G.ik?.id ? ' (jij)' : ''}</b></span></div>`).join('')}</div>` : ''}<p class="bij na">${!loopt ? '' : stil.length ? `Nog geen antwoord van ${esc(en(stil.map(q => q.naam)))}.` : kanNiet.length ? '' : 'Iedereen komt.'}</p>` : ''}
      ${p.mijn ? '<div class="kn"><button class="k stop" data-do="afweg">Wis afspraak</button></div>' : ''}`, { id: 'afspraak' });
    blind = !w && p.dag === vandaag() && loopt; if (!teken) return; if (blind && !S.gps) x.startGps(true); const st = w?.r?.stappen || []; S.res = st.length ? w.r : { stappen: [] }; tekenStappen(map, D, st); document.body.classList.toggle('heeft-route', !!st.length); merk([{ ll: s.ll.slice(0, 2), n: s.n, k: '#ff3b30' }, ...busMerken(st)]); setTimeout(() => pas([s.ll.slice(0, 2), ...st.flatMap(q => q.c.map(c => c.slice(0, 2)))], 14.5), 30);
  }
  // de rij in de lijst met plannen
  const planRij = p => { const n = p.mee.length, van = G.stand?.leden.find(q => q.id === p.van)?.naam, a = antwoord(p); return `<button class="rij pijl" data-do="afspraak:${esc(p.id)}"><span class="bord vk" style="--k:#c2410c">${icoon('punt')}</span><span class="m"><b>${esc(p.naam)}</b><small>${[p.mijn ? '' : 'van ' + esc(van || 'iemand'), a === 'nee' ? 'jou lukt het niet' : a === 'ja' && n > 1 ? `${n} komen` : p.mijn ? 'nog niemand anders' : a === 'ja' ? 'jij komt' : 'nog geen antwoord', p.mijn && p.nee?.length ? `${p.nee.length} ${p.nee.length > 1 ? 'kunnen' : 'kan'} niet` : ''].filter(Boolean).join(', ')}</small></span><span class="r cijfer">${minNaarTijd(p.start)}</span></button>`; };

  // na elke verversing: nieuwe afspraken melden, wat nog weg moet versturen, en het open blad bijwerken
  function vers() {
    chip(); antwoorden(); const g = new Set(per('afgezien', [])), nu = lopend(), l = nu.filter(p => !p.mijn && !g.has(p.id)), b = x.bladOp();
    if (!document.hidden && G.stand && !G.fout && !document.body.classList.contains('tourt')) { // na de rondleiding pas; een melding tegelijk; wat nog niet gezegd is komt bij de volgende verversing
      const heet = id => G.stand.leden.find(q => q.id === id)?.naam || 'Iemand', tijd = p => (p.dag === vandaag() ? '' : 'morgen ') + minNaarTijd(p.start), om = p => (p.dag === vandaag() ? '' : 'morgen ') + 'om ' + minNaarTijd(p.start), zegt = (t, knop, doe) => { navigator.vibrate?.(60); gemeld = true; melding(t, knop, doe, 15000); };
      // waar je ja op zei onthouden we, want is die afspraak ineens weg dan sta je daar anders voor niets
      const ja = per('afja', {}), weg = Object.keys(ja).find(id => geldig(ja[id], vandaag(), nuSec() / 60) && !groep.alle().some(p => p.id === id)); zetPer('afja', Object.fromEntries([...Object.entries(ja).filter(([id, q]) => id !== weg && geldig(q, vandaag(), nuSec() / 60) && !nu.some(p => p.id === id)), ...nu.filter(p => !p.mijn && antwoord(p) === 'ja').map(p => [p.id, { van: heet(p.van), dag: p.dag, start: p.start, n: p.stops[0].n }])]));
      const wie_ = per('afwie', {}), op = p => [p.mee.filter(id => id !== G.ik.id), p.nee || []], nieuws = nu.find(p => p.mijn && op(p).some((r, i) => r.some(id => !wie_[p.id]?.[i]?.includes(id)))), zet = p => zetPer('afwie', Object.fromEntries(nu.filter(q => q.mijn && (q === p || wie_[q.id])).map(q => [q.id, q === p ? op(q) : wie_[q.id]])));
      if (weg) { const q = ja[weg]; zegt(`${q.van} heeft de afspraak van ${tijd(q)} gewist (${q.n}).`, 'Plannen', () => y.toonPlannen()); }
      else if (l.length) { zetPer('afgezien', [...g, ...l.map(p => p.id)].slice(-60)); const p = l[0]; if (l.length > 1) zegt(`${en([...new Set(l.map(q => heet(q.van)))])} ${new Set(l.map(q => q.van)).size > 1 ? 'willen' : 'wil'} afspreken. Er zijn ${l.length} nieuwe afspraken.`, 'Bekijk', () => y.toonPlannen()); else if (b !== 'afspraak' || S.afspraak !== p.id) zegt(`${heet(p.van)} wil afspreken: ${tijd(p)} ${p.stops[0].n}.`, 'Bekijk', () => afspraak(p.id)); }
      else if (nieuws) { const p = nieuws, [m, n] = op(p).map((r, i) => r.filter(id => !wie_[p.id]?.[i]?.includes(id)).map(heet)); zet(p); if (b !== 'afspraak' || S.afspraak !== p.id) zegt([m.length ? `${en(m)} ${m.length > 1 ? 'komen' : 'komt'} ${om(p)}.` : '', n.length ? `${en(n)} ${n.length > 1 ? 'kunnen' : 'kan'} ${om(p)} niet.` : ''].filter(Boolean).join(' '), 'Bekijk', () => afspraak(p.id)); }
    }
    if (b === 'afspraak' && S.afspraak) afspraak(S.afspraak, false); else if (b === 'afspreken' && !bezig) seinNu() === sein ? blad() : reken();
  }
  let tikT = 0; const tik = altijd => { if (blind && S.gps && S.binnen && x.bladOp() === 'afspraak') return afspraak(S.afspraak); if (document.hidden || !altijd && Date.now() - tikT < 20000) return; tikT = Date.now(); chip(); if (x.bladOp() === 'afspreken' && !u && !bezig && S.gps) reken(); };
  G.naar.push(vers); setInterval(() => tik(true), 60000); document.addEventListener('visibilitychange', () => document.hidden || setTimeout(() => tik(true), 300)); for (const e of ['online', 'offline']) addEventListener(e, () => { if (x.bladOp() === 'afspraak' && S.afspraak) afspraak(S.afspraak, false); }); setTimeout(chip, 1200);

  return {
    uit, tik, gekozen, planRij, is: isAfspraak, terug: () => blad(),
    DOE: {
      spreekaf: open, afsoort: s => { k.soort = s; reken(); }, afom: (d, t) => { k.om = [d, t === '' ? null : +t]; reken(); }, afkies: i => { if (u?.l[+i]) kies(u.l[+i], u.w); }, afterug: () => { gek = null; uit(); merk([]); S.res = null; u && !bezig ? blad() : reken(); },
      afmee: id => { id = +id; k.uit.has(id) ? k.uit.delete(id) : k.op.has(id) ? k.op.delete(id) : k.uit.add(id); reken(); }, afzet: id => { S.afLid = +id; x.openZoek('aflid'); },
      afmin: v => { const nu = nuOp(gek.w) / 60; gek.min = Math.max(Math.ceil(nu / 5) * 5, Math.min(1020, gek.min + 5 * v)); plek(); thuisCheck(gek); }, aftijd: t => { gek.min = +t; plek(); thuisCheck(gek); }, afstuur: stuur,
      afspraak: id => { y.meld.klaar(); afspraak(id); }, ...Object.fromEntries(Object.entries(y.meld.hier).map(([k, f]) => [k, () => f(() => { if (x.bladOp() === 'afspraak') afspraak(S.afspraak, false); })])), afja: () => zeg(S.afspraak, true), afnee: () => zeg(S.afspraak, false), afnog: () => { const p = groep.alle().find(q => q.id === S.afspraak); if (!p) return; groep.planOp({ ...p, groep: true }); afspraak(p.id, false); verstuur(); },
      afroute: () => { const p = groep.alle().find(q => q.id === S.afspraak); if (!p) return; const s = p.stops[0]; R.van = { t: 'gps', naam: 'Mijn plek' }; if (!S.gps) x.startGps(true); x.zetRoute('naar', { t: s.t, id: s.id, ll: s.ll, naam: s.n }); },
      afweg: async () => { const id = S.afspraak; const p = groep.alle().find(q => q.id === id), bij = p && groep.bijGroep(p); if (!await vraag('Afspraak wissen?', bij === 'uit' ? 'Bij de groep blijft hij staan, want daar ben je nu uitgelogd.' : bij === 'nee' ? 'Hij staat alleen op deze telefoon.' : 'Hij verdwijnt ook bij de groep.', { ok: 'Wis', gevaar: true })) return; groep.planWeg(id); S.afspraak = null; chip(); y.toonPlannen(); },
    },
  };
}
