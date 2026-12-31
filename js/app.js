import { $, esc, norm, getal, meters, duur, klok, dag, datum, nuSec, minNaarTijd, bewaar, haal, hoofdlijn, KLEUR, BUSKLEUR, KLEURNAAM, stilTekst } from './hulp.js';
import { icoon } from './iconen.js';
import { Net, afstand, SOORT, WACHT } from './route.js';
import { Bus, Wegen, busZin, uur } from './bus.js';
import { Stand } from './stand.js';
import { Zoeker, leesPunten, schoon, verwerk, verwerkStap } from './dag.js';
import { inStukjes } from './plan.js';
import { haalSet, sleutel, GB, PAKKEN, SATELLIET, WINTERFOTO, VAST, LINK, OPSLAG, haalData, ouder, overbodig, terugWeg, dagHier, dagMerk, dagElders, dagErbij, dagGebieden, dagInGebied, inKader, kopieVan, kopieTerug, GEBIEDEN } from './gebied.js';
import { maakGebieden } from './gebiedkeuze.js';
import { APP, APK } from './config.js';
import { maakBijwerken } from './bijwerken.js';
import { maakSamen } from './samen.js';
import { samenvoegen, ververs as groepVers, markeer, favMerk, gewistOp, tochNiet } from './groep.js';
import { maakNieuw } from './nieuw.js';
import { kiesThema, isDonker, witKaart, zetWit } from './thema.js';
import { kiesLetters, volgLetters } from './letters.js';
import { BIJNAAM, maakSpraak, zonVraag, vandaagVraag } from './spraak.js';
import { maakDeelDag } from './deeldag.js';
import { maakSneeuw } from './sneeuwscherm.js';
import { maakSterren } from './sterrenscherm.js';
import { maakFeedback, blad as fbBlad } from './feedbackscherm.js';
import { maakGroepsdag } from './groepsdag.js';
import { maakReis } from './reis.js';
import { maakVallen } from './valscherm.js';
import { Toppen, REKEN } from './topsnel.js';
import { maakTopscherm } from './topscherm.js';
import { maakTijden } from './tijdscherm.js';
import { tijd } from './tijden.js';
import { maakInvoer } from './invoerscherm.js';
import { maakCamera } from './camerascherm.js';
import { leesFoto, gpsUitGpmf } from './fotolees.js';
import { maakGpx, vulAan } from './invoer.js';
import { maakWens } from './wensscherm.js';
import { maakRondjes } from './rondjescherm.js';
import { maakMeer } from './meerscherm.js';
import { maakOnderweg } from './onderweg.js';
import { maakRoutemeld } from './routemeld.js';
import { liftZin } from './lifttijd.js';
import { maakRijen } from './rijscherm.js';
import { zetStations } from './wens.js';
import { kiesStijl, stijlKeuze, stijlRij, lijnUitleg, STIJLEN } from './stijlen.js';
import { maakDrieD } from './dried.js';
import { maakVlieg } from './vlieg.js';
import { maakZon } from './zonscherm.js';
import { maakMist } from './mistscherm.js';
import { maakJacht } from './jachtscherm.js';
import { maakFotos } from './fotoscherm.js';
import { maakVandaag } from './vandaagscherm.js';
import { maakWeer } from './weerscherm.js';
import { maakBuslijnen } from './buslijnscherm.js';
import { maakCams } from './camkaart.js';
import { maakFuncties } from './functies.js';
import { aiKiesbaar, aiStand, vraagHarry, zetAi, zetVraag } from './vraagai.js';
import { maakWaak } from './waak.js';
import { Gaten, maakWakker, maakZak, gemistTekst, minuten, schermTekst, uitleg } from './zakstand.js';
import { welkeDag } from './vandaag.js';
import { tekenStappen, busMerken, maakPunten, routeBijDag, routeStap, zetKeuze } from './routebeeld.js';
import { maakKaart, eersteBeeld, naHetBegin, zetSatelliet, vul, leesbaar, zetPak, hoogte, hoogteVeld, herstel, ml, fc, lijn, punt } from './kaart.js';

document.querySelectorAll('[data-i]').forEach(e => { e.innerHTML = icoon(e.dataset.i); });

const D = {}; let map, net, stand, samen, nieuw, gebieden;
let deelDag, invoer, buslijnen, camera, cams, functies, rijen;
let sneeuw;
let groepsDag, reis;
let vallen, topscherm, tijden;
let wens, onderweg, rondjes, meer;
let vlucht;
let drieD;
let zon, mist, vandaag, weer;
let fotos;
let jacht;
let zak, routemeld;
let sterren;
const F0 = { kleur: { groen: true, blauw: true, rood: true, zwart: true, vrij: true, geen: true }, alleenOpen: false, vlak: false, geenSleep: false, vorm: false, jacht: false, bus: false, fotos: true, plek: { eten: true, wc: true, hulp: true, uitzicht: false, ski: false, winkel: false, bus: false } };
const F = { ...F0, ...haal('filter', {}) }; F.kleur = { ...F0.kleur, ...F.kleur }; F.plek = { ...F0.plek, ...F.plek };
const R = { van: null, naar: null, bord: true, max: 2, geenSleep: false, geenBus: false, alleenOpen: true, tempo: 'eigen', ...haal('route', {}) }; if (R.was && Date.now() - haal('onder', 0) > 4 * 3600e3) { Object.assign(R, R.was); delete R.was; } if (R.naar?.t === 'gps') R.naar = R.naar.ll ? { ...R.naar, t: 'x', naam: 'Waar ik was' } : null; // R.was = je eigen instelling, zolang een gezochte piste strenger is
const S = { tab: 'kaart', gps: null, volg: false, koers: null, gereden: new Set(haal('gereden', [])), punten: haal('punten', []), openKeuze: 'l', etenPiste: true, kies: null, weer: haal('weer', null), res: null, fav: haal('favoriet', []), recent: haal('recent', []), thuis: haal('thuis', null) };
const SOORTNAAM = { gondel: 'Gondel', kabelbaan: 'Kabelbaan', kabelspoor: 'Kabelspoor', stoeltjeslift: 'Stoeltjeslift', sleeplift: 'Sleeplift', touwlift: 'Touwlift', loopband: 'Loopband' };
const PLEKNAAM = { eten: 'Eten en drinken', wc: 'Toilet', hulp: 'Hulp', winkel: 'Winkel', ski: 'Skiwinkel', bus: 'Bushalte', uitzicht: 'Uitzicht', top: 'Top', col: 'Pas', plaats: 'Plaats' };
const VOLG = GB.volg;

// ---------- kleine bouwstenen
const kleurVan = p => p.kleur || 'geen';
const pnaam = p => p.naam || (p.soort === 'verbinding' || !p.kleur ? 'Verbindingsstuk' : `${KLEURNAAM[p.kleur]}e piste zonder naam`.replace('Groene', 'Groene').replace('Roode', 'Rode').replace('Freeridee', 'Freeride'));
const TEGEL = { eten: '#ef7d00', wc: '#5e5ce6', hulp: '#ff3b30', winkel: '#d6409f', ski: '#1f9fd1', bus: BUSKLEUR, uitzicht: '#2a9d4a', berg: '#7d6b5d', punt: '#ff3b30', gps: '#007aff', lopen: '#8e8e93', wissel: '#8e8e93', camera: '#0071e3' };
const bord = k => `<span class="bord" style="--k:${KLEUR[k]}">${icoon(k === 'geen' ? 'wissel2' : 'piste')}</span>`;
const vak = i => `<span class="bord vk" style="--k:${TEGEL[i] || '#33425c'}">${icoon(i)}</span>`;
const kop = (teken, titel, onder) => `<div class="kop">${teken}<div><h2>${titel}</h2><p>${onder}</p></div></div>`;
const knopA = (doe, i, t, o = {}) => `<button class="a ${o.hoofd ? 'hoofd' : ''}" data-do="${doe}"${o.lang ? ` aria-label="${o.lang}"` : ''}${o.aan != null ? ` aria-pressed="${o.aan}"` : ''}>${icoon(i)}${t}</button>`;
const seg = l => `<div class="seg"><i style="--v:${l.length};--n:${Math.max(0, l.findIndex(x => x[2]))}"></i>${l.map(([doe, t, aan]) => `<button data-do="${doe}" class="${aan ? 'aan' : ''}" aria-current="${!!aan}">${t}</button>`).join('')}</div>`;
const schakel = (doe, aan, t, o = {}) => `<button class="schakel" data-do="${doe}" aria-pressed="${!!aan}">${o.teken || ''}<span class="m"><b>${t}</b>${o.uitleg ? `<small>${o.uitleg}</small>` : ''}</span></button>`;
const leegte = (i, t, u) => `<div class="leegte">${icoon(i)}<b>${t}</b>${u}</div>`;
const STN = { o: 'Open', d: 'Dicht', m: 'Deels open', w: 'Wordt klaargemaakt' };
const st = (s, t) => `<span class="st ${s || 'x'}">${t || STN[s] || 'Stand onbekend'}</span>`;
const maat = (n, w) => `<div><span>${n}</span><b>${w}</b></div>`;
const tip = (t, k = '', i = 'let') => `<div class="tip ${k}">${icoon(i)}<div>${t}</div></div>`;
const versheid = t => { if (!t) return ''; const d = new Date(t); return dag(d) === dag(new Date()) ? 'stand van ' + klok(d) : 'laatste stand is van ' + datum(d); };
const liftTijd = s => s && s.van != null ? `${minNaarTijd(s.van)}–${s.tot != null ? minNaarTijd(s.tot) : '?'}` : '';
const herkomst = () => S.gps ? S.gps.ll : map.getCenter().toArray();

// onder de knoppen bovenin, ook als die op twee regels staan of er net een bij komt
function plaatsMelding() { const m = $('#melding'), o = Math.max(...[...document.querySelectorAll('#boven button')].map(b => b.getBoundingClientRect().bottom)); if (o > 60) m.style.setProperty('--mtop', o + 12 + 'px'); else m.style.removeProperty('--mtop'); }
// een tweede regel (na \n) komt er klein onder; teken is een bord of vakje ervoor
function melding(t, knop, doe, ms = 5000, teken = '') {
  if (zak?.aan()) return zak.bewaar([t, knop, doe, ms, teken]); // niemand kijkt: na het ontgrendelen
  const m = $('#melding'), [kop_, onder_] = String(t).split('\n'); m.innerHTML = `${teken}<span>${onder_ ? `<b>${esc(kop_)}</b><small>${esc(onder_)}</small>` : esc(t)}</span>${knop ? `<button>${esc(knop)}</button>` : ''}`; m.hidden = false; clearTimeout(melding.t);
  plaatsMelding(); melding.o ||= new ResizeObserver(plaatsMelding); melding.o.observe($('#boven'));
  if (knop) $('button', m).onclick = () => { m.hidden = true; doe(); };
  if (ms) melding.t = setTimeout(() => { m.hidden = true; }, ms);
}

// de opslag van de browser is vol: zeg het als er iets van jou niet bewaard is, hoogstens een keer per minuut
const VANJOU = new Set(['plannen', 'favoriet', 'gereden', 'punten', 'thuis', 'groep', 'groepen', 'dagsom', 'vallen', 'afwacht']); let volT = 0;
addEventListener('pkvol', e => { if (!VANJOU.has(e.detail) || Date.now() - volT < 60000) return; volT = Date.now(); setTimeout(() => melding('De opslag van je browser is vol, dus dit is niet bewaard. Wis een oude dag bij Alle dagen, en maak eerst een kopie.', null, null, 12000), 300); });

// een vraag in beeld, met of zonder invoerveld; geeft null bij annuleren
function vraag(titel, tekst, { invoer, ok = 'OK', nee = 'Annuleer', gevaar, soort = '', kop = '', meer = '' } = {}) { // kop en meer zijn html van onszelf
  return new Promise(klaar => {
    const v = document.createElement('div'); v.id = 'vraag'; v.className = soort;
    v.innerHTML = `<form role="alertdialog" aria-label="${esc(titel)}" tabindex="-1">${kop}<h3>${esc(titel)}</h3>${tekst ? `<p>${esc(tekst)}</p>` : ''}${meer}${invoer != null ? `<input maxlength="40" autocomplete="off" aria-label="${esc(titel)}" value="${esc(invoer)}">` : ''}<div><button type="button" class="k nee">${esc(nee)}</button><button class="k ${gevaar ? 'gevaar' : 'hoofd'}">${esc(ok)}</button></div></form>`;
    const weg = w => { v.remove(); klaar(w); }, i = $('input', v); $('.nee', v).onclick = () => weg(null); v.onclick = e => { if (e.target === v) weg(null); }; v.onkeydown = e => { if (e.key === 'Escape') weg(null); };
    $('form', v).onsubmit = e => { e.preventDefault(); weg(i ? i.value.trim() || null : true); };
    document.body.append(v); if (i) { i.focus(); i.select(); } else $(soort ? 'form' : gevaar ? '.nee' : '.hoofd', v).focus({ preventScroll: true }); /* komt hij vanzelf, dan geen rand om de knop */ geschiedenis();
  });
}

zetVraag(vraag);

// ---------- blad: komt van onderen, half of helemaal open, en volgt je vinger
const blad = $('#blad'), inhoud = $('#inhoud');
let bladOp = null;
const B = { open: false, vol: false, laag: false, y: 0, weg: 0 };
// bladen die iets op de kaart tekenen: omlaag slepen maakt ze laag in plaats van weg, dan blijft het op de kaart staan
const BIJDAG = ['dag', 'vallen', 'valbij', 'groepsdag', 'groepskaart', 'jacht', 'jachtst'], BLIJFT = [...BIJDAG, 'plan', 'afspraak', 'buslijn', 'bushalte', 'fotoklok', 'cam', 'tijd'], gekozen = () => /^(?:[plq]\d+|x|rondje)$/.test(bladOp || ''), kanLaag = () => smal() && (gekozen() || BLIJFT.includes(bladOp)) && !nieuw?.bezig(); // gekozen: een piste, lift, plek of punt dat je aantikte
const smal = () => !matchMedia('(min-width: 820px), (min-width: 600px) and (max-height: 500px)').matches, balkHoog = () => innerHeight - $('#balk').getBoundingClientRect().top;
// half open: het antwoord van een route of plan, met Start, komt altijd boven de tabbalk uit
const halfHoog = () => { const g = bladOp === 'groepskaart' && $(innerHeight < 720 ? '.gdwie' : '.gdwie + .bij', blad); if (g) return Math.min(innerHeight * .6, g.getBoundingClientRect().bottom - blad.getBoundingClientRect().top + inhoud.scrollTop + balkHoog() + 14); /* waar reed iedereen: tot en met de namen, de rest is kaart */ const d = bladOp === 'dag' && !nieuw?.bezig() && $('.tegels', blad); if (d) return Math.min(innerHeight * .74, Math.max(innerHeight * .57, 440), d.getBoundingClientRect().bottom - blad.getBoundingClientRect().top + inhoud.scrollTop + balkHoog() + 44); /* Mijn dag: tot en met de cijfers en een stuk van de knop, de rest is kaart */ const t = $('.totaal', blad), n = t ? t.getBoundingClientRect().bottom - blad.getBoundingClientRect().top + inhoud.scrollTop + balkHoog() + 12 : 0; return Math.max(Math.min(innerHeight * .74, Math.max(innerHeight * .57, 440)), Math.min(n, innerHeight * .8)); };
function standen() {
  const hoog = blad.offsetHeight, alles = inhoud.offsetTop + (inhoud.firstElementChild?.offsetHeight || 0) + parseFloat(getComputedStyle(inhoud).paddingBottom) + 2;
  const vol = Math.max(0, hoog - alles), half = Math.max(vol, hoog - Math.round(halfHoog())); if (!kanLaag()) return { hoog, vol, half };
  const k = $('h2', inhoud), n = k?.nextElementSibling, e = n?.matches('p, .valbalk') && n.offsetHeight ? n : k, kop = e ? e.getBoundingClientRect().bottom - blad.getBoundingClientRect().top + inhoud.scrollTop : 70; return { hoog, vol, half, laag: Math.max(half, hoog - Math.round(balkHoog() + kop + 12)) };
}
function zetBlad(y, veer = true) {
  B.y = y; const mob = smal(), op = B.open && mob ? blad.offsetHeight - y : 0, b = document.body.classList;
  b.toggle('sleept', !veer); blad.style.transform = mob ? `translate3d(0,${y.toFixed(1)}px,0)` : '';
  b.toggle('blad-open', B.open); b.toggle('blad-laag', B.open && B.laag); tabLicht(); b.toggle('blad-hoog', op > halfHoog() + innerHeight * .05);
  // alleen op wat er mee omhoog gaat: de knoppen en de naam van de kaartmaker. Op de hele pagina gezet rekent de browser bij elke stap van je vinger de stijl van alle rijen opnieuw uit
  const h = Math.max(0, op - balkHoog()) + 'px'; for (const e of [$('#knoppen'), $('#kpraat'), $('#bron')]) if (e && e.style.getPropertyValue('--op') !== h) e.style.setProperty('--op', h);
}
function schik(veer = true) {
  if (!B.open) return zetBlad(blad.offsetHeight + 40, veer);
  if (B.laag && !kanLaag()) B.laag = false; document.body.classList.toggle('blad-laag', B.laag); /* eerst de klasse: laag staat de naam op een regel, en dat meet standen() */
  const m = standen(), was = blad.classList.contains('vol'); blad.classList.toggle('vol', B.vol); if ((was || B.laag) && !B.vol && smal()) inhoud.scrollTop = 0; zetBlad(B.vol ? m.vol : B.laag ? m.laag : m.half, veer); if (B.laag !== !!B.wasLaag) { B.wasLaag = B.laag; vallen?.laag(B.laag); }
}
const zetHalf = () => { B.vol = B.laag = false; schik(); }, zetLaag = () => { B.vol = false; B.laag = true; schik(); };
const maatKijk = new ResizeObserver(() => { if (B.open && !B.sleep) schik(); });
function toon(html, o = {}) {
  const zelfde = B.open && !!o.id && bladOp === o.id, sc = inhoud.scrollTop, was = new Map(), glij = zelfde ? [...inhoud.querySelectorAll('.seg > i')].map(e => e.style.getPropertyValue('--n')) : [];
  if (zelfde) inhoud.querySelectorAll('[aria-pressed]').forEach(e => was.set(e.dataset.do, e.getAttribute('aria-pressed')));
  if (S.wijs) { S.wijs = null; naThuis(); $('#melding').hidden = true; } // er gaat een blad open, dus je wijst niets meer aan
  fbBlad(bladOp, o.id); if (o.id !== bladOp) S.vorig = B.open ? bladOp : null; if (o.id !== 'buslijn' && o.id !== 'bushalte') buslijnen?.weg(); if (o.id !== 'rondje') rondjes?.weg();
  const hub = meer?.van(bladOp, o.id); if (hub) S.terug = { naam: hub, doe: () => DOE[hub.toLowerCase()]() }; else if (bladOp === 'filter' && o.id === 'instellingen') S.terug = { naam: 'Kaartlagen', doe: toonFilter };
  if (S.terug) { if (!S.terug.id) S.terug.id = o.id; else if (S.terug.id !== o.id) { const t = S.terug; S.terug = null; if (t.lijn && t.lijn === S.res && o.id !== 'plan') planLijnWeg(); } }
  inhoud.innerHTML = `<div class="bin${zelfde ? '' : ' nieuw'}">${S.terug ? `<button class="terugknop" data-do="terug">${icoon('terug')}${S.terug.naam || (S.terug.tab === 'eten' ? 'Eten' : 'Open')}</button>` : ''}${html}</div>`; bladOp = o.id || null; rijen?.laag(); clearTimeout(B.weg);
  // schuifjes beginnen op hun oude plek, zodat je ze ziet bewegen
  const na = []; inhoud.querySelectorAll('.seg > i').forEach((e, i) => { const n = e.style.getPropertyValue('--n'); if (glij[i] != null && glij[i] !== n) { e.style.setProperty('--n', glij[i]); na.push(() => e.style.setProperty('--n', n)); } });
  inhoud.querySelectorAll('[aria-pressed]').forEach(e => { const n = e.getAttribute('aria-pressed'), w = was.get(e.dataset.do); if (w != null && w !== n) { e.setAttribute('aria-pressed', w); na.push(() => e.setAttribute('aria-pressed', n)); } });
  if (na.length) { inhoud.offsetWidth; na.forEach(f => f()); }
  if (!B.open) { blad.hidden = false; zetBlad(blad.offsetHeight + 40, false); blad.offsetWidth; B.open = true; }
  if (!zelfde) { const h = $('#bladhulp'), n = HULPBIJ[bladOp]; h.hidden = !n; h.setAttribute('aria-label', 'Hulp bij ' + n); blad.classList.toggle('met-hulp', !!n); }
  if (!zelfde) B.laag = false; if (!zelfde) B.vol = !!o.vol && !nieuw?.bezig(); /* in de rondleiding meteen half: het kaartje staat erboven */ if (!zelfde) nieuw?.blad(bladOp); dagModus(bladOp === 'dag' || bladOp === 'valbij');
  if (!(B.sleep && zelfde)) schik(); /* vernieuwt het blad onder je vinger, dan blijft het waar je het vasthoudt */ inhoud.scrollTop = zelfde ? sc : 0; maatKijk.disconnect(); maatKijk.observe(inhoud.firstElementChild); geschiedenis();
}
// op deze bladen staat naast het kruisje een vraagteken
const HULPBIJ = { route: 'Route', plannen: 'Route', plan: 'je plan', dag: 'Mijn dag', dagen: 'Alle dagen', open: 'Open', sneeuw: 'Sneeuw en weer', weer: 'Weer', eten: 'Eten', filter: 'Kaartlagen', groep: 'Groep', vandaag: 'Vandaag', druk: 'Drukte', meer: 'Meer', instellingen: 'Instellingen' };
// het deel van een lange lijst dat je bij het openen niet ziet, komt erbij zodra het blad in beeld is: het openen zelf blijft dan vlot
const naBeeld = f => requestAnimationFrame(() => setTimeout(f));
const planLijnWeg = () => { S.res = null; tekenStappen(map, D, []); document.body.classList.remove('heeft-route'); };
// een tik op de kaart terwijl je plan of je dag openstaat: laat zien wat je aantikte, en ga bij sluiten daarheen terug. Geeft false als er niets te bewaren was
function evenKijken() {
  const van = bladOp, t = S.terug, k = { plan: ['Je plan', () => samen.toonPlan(false)], dag: ['Mijn dag', toonDag], vallen: ['Waar je viel', () => vallen.toonAlle(true)] }[van]; if (t?.blijf) { t.id = null; return true; } if (!smal() || nieuw?.bezig() || !k) return false;
  S.terug = { blijf: true, naam: k[0], lijn: van === 'plan' ? S.res : null, doe: async () => { if (await k[1]() === false) return; if (bladOp === van) zetLaag(); } }; return true;
}
function sluit(naarKaart = true) {
  if (S.terug?.lijn && S.terug.lijn === S.res || !S.onder && !nieuw?.bezig() && document.body.classList.contains('heeft-route')) planLijnWeg(); S.terug = null; // geen route zonder blad of balk: dan bleef de kaart lichter en kon je hem niet weghalen
  fbBlad(bladOp); if (B.open) { B.open = false; B.vol = B.laag = false; bladOp = null; rijen?.laag(); schik(); B.weg = setTimeout(() => { blad.hidden = true; }, smal() ? 450 : 0); }
  zetKeuze(map, []); map.getSource('spoor').setData(fc([])); buslijnen?.weg(); dagModus(false);
  if (naarKaart) tabAan('kaart');
}
const ruimte = () => smal() ? { top: 120, left: 74, right: 74, bottom: 40 + Math.max(balkHoog() + (S.onder ? 70 : 0), B.open ? Math.min(blad.offsetHeight - B.y, halfHoog()) : 0) } : { top: 60, left: 440, right: 90, bottom: 60 };
const volgUit = () => { S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); };
function dagModus(aan) { for (const l of ['dag-waas', 'dagspoor-rand', 'dagspoor', 'dagspoor-wie', 'dagspoor-letter']) map.setLayoutProperty(l, 'visibility', aan ? 'visible' : 'none'); document.body.classList.toggle('dagop', aan); routeBijDag(map, aan); jacht?.aan(aan); vallen?.blad(bladOp); }
// het midden van het stuk kaart dat vrij is. Geen 'padding' in flyTo: die blijft hangen en telt bij fitBounds nog eens mee, en dan schiet de kaart het gebied uit
const midden = () => { const r = ruimte(); return [(r.left - r.right) / 2, (r.top - r.bottom) / 2]; };
function pas(cs, z = 15.2) {
  volgUit();
  const b = new ml.LngLatBounds(); cs.forEach(c => b.extend(c)); map.fitBounds(b, { padding: ruimte(), maxZoom: z, duration: 900, pitch: map.getPitch(), bearing: map.getBearing() });
}
{
  let s = null, net_ = 0; const nu = () => performance.now();
  const begin = (x, y, doel) => { s = { x, y, b: B.y, ly: y, lt: nu(), v: 0, m: standen(), in: !!doel.closest('#inhoud'), zij: !!doel.closest('.uren,.dagen,.maten,.fstrook') }; };
  const beweeg = (e, x, y) => {
    if (!s || !smal() || !B.open) return; const dx = x - s.x, dy = y - s.y;
    if (!s.k) { if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return; s.k = s.zij && Math.abs(dx) > Math.abs(dy) ? 'zij' : B.vol && s.in && (dy < 0 || inhoud.scrollTop > 0) ? 'rol' : 'sleep'; }
    if (s.k !== 'sleep') return; if (e.cancelable) e.preventDefault(); B.sleep = true;
    const n = nu(); s.v = .7 * (y - s.ly) / Math.max(1, n - s.lt) + .3 * s.v; s.ly = y; s.lt = n;
    const w = s.b + dy; zetBlad(w < s.m.vol ? s.m.vol - (s.m.vol - w) * .16 : w, false);
  };
  const eind = () => {
    const q = s; s = null; if (q?.k !== 'sleep') return; B.sleep = false; net_ = nu();
    const v = nu() - q.lt > 90 ? 0 : q.v, doel = B.y + v * 170, m = q.m, op = [m.laag ?? m.hoog, m.half, m.vol].sort((a, b) => Math.abs(a - doel) - Math.abs(b - doel))[0];
    if (op === m.hoog) { document.body.classList.remove('sleept'); return DOE.dicht(); } B.laag = op === m.laag && op !== m.half; if (m.vol !== m.half || B.laag) B.vol = !B.laag && op === m.vol; schik();
  };
  blad.addEventListener('touchstart', e => { if (e.touches.length === 1) begin(e.touches[0].clientX, e.touches[0].clientY, e.target); else s = null; }, { passive: true });
  blad.addEventListener('touchmove', e => beweeg(e, e.touches[0].clientX, e.touches[0].clientY), { passive: false }); blad.addEventListener('touchend', eind); blad.addEventListener('touchcancel', eind);
  const g = $('#greep'); g.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { begin(e.clientX, e.clientY, g); g.setPointerCapture(e.pointerId); } });
  g.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') beweeg(e, e.clientX, e.clientY); }); g.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') eind(); });
  g.addEventListener('click', () => { if (nu() - net_ > 300) { B.vol = !B.vol; schik(); } });
  const open_ = () => { if (smal() && !B.vol) { B.vol = true; B.laag = false; schik(); } };
  // laag: een tik ergens op het blad haalt het weer omhoog, behalve op het kruisje
  blad.addEventListener('click', e => { if (!B.laag || e.target.closest('.dicht, .valbalk button')) return; e.preventDefault(); e.stopPropagation(); if (nu() - net_ > 300) zetHalf(); }, true);
  blad.addEventListener('wheel', e => { if (e.deltaY > 0) open_(); }, { passive: true });
  inhoud.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && e.target.getBoundingClientRect().bottom > innerHeight - balkHoog()) open_(); });
}
function tabAan(t) { S.tab = t; tabLicht(); }
// Open, Eten en alles wat je vanuit Meer opent horen onderin bij Meer
function tabLicht() { const t = B.laag ? 'kaart' : ['open', 'eten'].includes(S.tab) || S.tab === 'kaart' && B.open && S.terug?.naam === 'Meer' ? 'meer' : S.tab; if (tabLicht.t === t) return; tabLicht.t = t; document.querySelectorAll('#balk button').forEach((b, i) => { const a = b.dataset.do === 'tab:' + t; b.classList.toggle('aan', a); if (a) { b.setAttribute('aria-current', 'page'); $('#balk').style.setProperty('--n', i); } else b.removeAttribute('aria-current'); }); }

// ---------- bewaard: pistes, liften en plekken met een bladwijzer. De naam gaat mee, voor als de nummering ooit verschuift
const naamVan = (t, id) => (t === 'p' ? D.pd.pistes : t === 'l' ? D.liften : D.plekken)[id]?.[t === 'q' ? 'n' : 'naam'] || '';
const isFav = (t, id) => S.fav.some(f => f.t === t && f.id === id);
const ster = (t, id) => knopA(`ster:${t}:${id}`, 'bewaar', isFav(t, id) ? 'Bewaard' : 'Bewaar', { aan: isFav(t, id), lang: 'Bewaar bij favorieten' });
const kijkA = (t, id = '') => S.binnen === false ? '' : knopA(`kijk:${t}:${id}`, 'uitzicht', 'Kijk', { lang: 'Kijk met je telefoon waar het ligt' }); // js/kijkscherm.js
// een piste die een naam kreeg of anders ging heten, houdt haar oude namen in `oud`
const heette = f => f.t === 'p' && D.pd.pistes[f.id]?.oud?.includes(f.n);
function herstelFav() {
  const nieuw = f => heette(f) ? { ...f, n: naamVan('p', f.id) } : f; S.recent = S.recent.map(nieuw);
  const l = S.fav.map(nieuw).map(f => { if (naamVan(f.t, f.id) === f.n) return f; const lijst = f.t === 'p' ? D.pd.pistes : f.t === 'l' ? D.liften : D.plekken, i = f.n ? lijst.findIndex(x => (x.naam || x.n) === f.n) : -1; return i < 0 ? null : { ...f, id: i }; }).filter(Boolean);
  S.fav = l; S.recent = S.recent.filter(f => naamVan(f.t, f.id) === f.n);
}

// ---------- piste
function profiel(p) {
  const z = p.prof, n = z.length, W = 340, H = 92, lo = Math.min(...z), hi = Math.max(...z), sp = Math.max(hi - lo, 30), k = KLEUR[kleurVan(p)] === KLEUR.zwart ? 'var(--label)' : KLEUR[kleurVan(p)];
  const x = i => 2 + i / (n - 1) * (W - 4), y = v => 16 + (1 - (v - lo) / sp) * (H - 34);
  const pt = z.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`), d = p.len / (n - 1); let vl = '';
  for (let i = 0; i < n - 1; i++) if ((z[i] - z[i + 1]) / d < .045) vl += `M${pt[i]}L${pt[i + 1]}`;
  return `<div class="groep pad"><div class="profkop"><span>Hoogteprofiel</span>${vl ? '<span><i></i>vlak</span>' : ''}</div><div class="prof"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Hoogteprofiel van ${hi} naar ${lo} meter"><defs><linearGradient id="pv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${k};stop-opacity:.32"/><stop offset="1" style="stop-color:${k};stop-opacity:.02"/></linearGradient></defs><path d="M2,${H - 14}L${pt.join('L')}L${W - 2},${H - 14}Z" fill="url(#pv)"/><path d="M${pt.join('L')}" fill="none" style="stroke:${k}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/><path d="${vl}" fill="none" stroke="#ff9500" stroke-width="4" stroke-linecap="round"/><text x="2" y="9">${getal(z[0])} m</text><text x="${W - 2}" y="${H - 2}" text-anchor="end">${getal(z[n - 1])} m</text></svg></div></div>`;
}
function toonPiste(id, vlieg) {
  const p = D.pd.pistes[id], s = stand.piste(id), delen = stand.pisteDelen(id), k = kleurVan(p);
  const cs = p.w.flatMap(i => D.pd.wegen[i].c);
  zetKeuze(map, p.w.map(i => lijn(D.pd.wegen[i].c, { k })));
  const oud = delen.length && !stand.vanVandaag;
  const overdag = avond() && s !== 'o' && { o: 'Nu dicht, was vandaag open', m: 'Nu dicht, was vandaag deels open' }[stand.dagPiste(id)];
  const uitleg = !GB.stand ? 'Voor dit gebied is er geen live stand' : !stand.data ? 'Er is nog geen stand opgehaald' : !delen.length ? 'Het station zegt niet of deze piste open is. Kijk op het bord bij de piste.' : versheid(delen[0].t);
  let l = '';
  if (delen.length > 1 && !oud) l = `<ul>${delen.map(d => `<li><span>${esc(d.naam)}</span>${st(d.s)}</li>`).join('')}</ul>`;
  const rel = p.vlak >= 80 ? tip(`${meters(p.vlak)} van deze piste is vlak. Hou op je snowboard vaart voordat je daar bent.`) : '';
  toon(`${kop(bord(k), esc(pnaam(p)), `${k === 'geen' ? 'Verbinding' : KLEURNAAM[k]} · ${esc(p.station)}`)}
    <div class="stand">${st(oud ? null : s, overdag || GB.stand && stand.data && !delen.length && 'Niet gemeld')}<small>${uitleg}</small>${overdag ? '' : l}</div>
    <div class="acties">${knopA('naar:p:' + id, 'route', 'Route', { hoofd: true, lang: 'Route naar deze piste' })}${knopA('gereden:' + id, 'vink', jacht?.heeft(id) ? 'Gereden' : 'Afvinken', { aan: !!jacht?.heeft(id), lang: 'Afvinken als gereden' })}${ster('p', id)}${kijkA('p', id)}</div>
    ${sterren?.blok(id) || ''}
    ${jacht?.regel(id) || ''}
    ${tijden?.blok(id) || ''}
    ${fotos?.piste(id) || ''}
    ${vlucht?.knop('p', id) || ''}
    <div class="maten">${maat('Lengte', meters(p.len))}${maat('Omlaag', getal(p.top - p.dal) + ' m')}${maat('Steilste stuk', Math.max(0, p.steil) + '%')}${maat('Bovenaan', getal(p.top) + ' m')}</div>
    ${zon?.blok('p', id) || ''}
    ${mist?.blok(id) || ''}
    ${sneeuw?.blok(p) || ''}
    ${cams?.vlakbij(p.w.map(i => D.pd.wegen[i].c)) || ''}
    ${p.prof.length > 3 ? profiel(p) : ''}${rel}`, { id: 'p' + id });
  if (vlieg) pas(cs); S.laatste = () => toonPiste(id);
}

// ---------- lift
function liftStand(id) {
  const s = stand.lift(id), t = liftTijd(s);
  if (!s) return { h: st(null), t: '', u: !GB.stand ? 'Voor dit gebied is er geen live stand' : stand.data ? 'De officiële site meldt deze lift niet' : 'Er is nog geen stand opgehaald' };
  if (s.oud) return { h: st(null, 'Stand onbekend'), t, u: versheid(s.t) };
  if (avond() && s.s !== 'o' && stand.dagLift(id)?.s === 'o') return { h: st('d', 'Nu dicht, was vandaag open'), t, u: versheid(s.t), s: 'd' };
  if (s.reden === 'na') return { h: st('d', 'Dicht voor vandaag'), t, u: 'sloot om ' + minNaarTijd(s.tot), s: 'd' };
  if (s.reden === 'voor') return { h: st('w', 'Gaat open om ' + minNaarTijd(s.van)), t, u: versheid(s.t), s: 'w' };
  const over = s.s === 'o' && s.tot != null ? Math.round(s.tot - nuSec() / 60) : null;
  return { h: st(s.s, over != null && over <= 45 ? `Nog ${over} min open` : null), t, u: versheid(s.t), s: s.s, over };
}
// waar je route bij deze lift nu mee rekent: { sec, van }. De knoppen en de rij van nu staan in rijscherm.js
const rijTelt = id => { const t = samen.tempoVoor(), sec = rijen.voorRoute('nu')(id, nuSec()), q = rijen.nu(id), z = rijen.zelf(id), live = q?.t != null && !(z && (z.t || 0) >= q.t); return sec != null ? { sec, van: live ? q.van === 'rijcamera' ? 'foto' : 'nu' : z ? 'zelf' : 'verwacht' } : { sec: t.wachtLift?.[id] ?? t.wacht ?? WACHT, van: t.wachtLift?.[id] != null ? 'gemeten' : t.wacht ? 'dagen' : 'schatting' }; };
function toonLift(id, vlieg) {
  const l = D.liften[id], q = liftStand(id), s = stand.lift(id);
  zetKeuze(map, [lijn(l.c, {})]);
  const bij = !l.weg && rijen.hier(id), rijblok = l.weg ? '' : rijen.blok(id, rijTelt(id)); // sta je bij deze lift, dan staan de knoppen voor de rij meteen bovenaan
  const extra = [l.zit && `${l.zit} personen per ${l.soort === 'stoeltjeslift' ? 'stoel' : 'cabine'}`, l.kap && 'met kap', l.warm && 'verwarmd', l.beide && 'ook naar beneden te nemen'].filter(Boolean).join(', ');
  toon(`${kop(vak(l.soort), esc(l.naam || SOORTNAAM[l.soort]), `${SOORTNAAM[l.soort]} · ${esc(l.station)}`)}
    <div class="stand">${q.h}<small>${q.u}</small></div>${l.weg ? '' : rijen.kop(id)}
    ${bij ? rijblok : l.weg ? '' : rijen.kijk(id)}
    <div class="acties">${knopA('naar:l:' + id, 'route', 'Route', { hoofd: true, lang: 'Route naar deze lift' })}${knopA('van:l:' + id, 'top2', 'Start boven', { lang: 'Vanaf boven bij deze lift vertrekken' })}${ster('l', id)}${kijkA('l', id)}</div>
    ${bij ? rijen.kijk(id) : rijblok}
    ${fotos?.lift(id) || ''}
    <div class="maten">${maat(q.t && !stand.vanVandaag ? 'Laatst bekend' : 'Vandaag', q.t || (GB.stand && stand.data ? 'Niet gemeld' : 'Onbekend'))}${maat('Duurt', (l.min < 1 ? 1 : Math.round(l.min)) + ' min')}${maat('Omhoog', getal(l.h1 - l.h0) + ' m')}${maat('Bovenaan', getal(l.h1) + ' m')}</div>
    ${s && !q.t && !s.oud ? tip('De live lijst geeft voor deze lift geen tijden. Kijk op het bord bij de lift hoe laat hij sluit.', 'kalm', 'klok') : ''}
    ${l.soort === 'sleeplift' || l.soort === 'touwlift' ? tip('Sleeplift: met een snowboard lastiger. In de routeplanner kun je sleepliften vermijden.') : ''}
    ${extra ? `<p class="bij na">${extra[0].toUpperCase() + extra.slice(1)}.</p>` : ''}${cams?.vlakbij([l.c]) || ''}`, { id: 'l' + id });
  if (vlieg) pas(l.c); S.laatste = () => toonLift(id);
}

// ---------- plekken
const uren = t => t.replace(/\bMo\b/g, 'ma').replace(/\bTu\b/g, 'di').replace(/\bWe\b/g, 'wo').replace(/\bTh\b/g, 'do').replace(/\bFr\b/g, 'vr').replace(/\bSa\b/g, 'za').replace(/\bSu\b/g, 'zo').replace(/\bPH\b/g, 'feestdagen').replace(/\boff\b/g, 'dicht').replace(/\bDec\b/g, 'dec').replace(/\bJun\b/g, 'juni').replace(/\bJul\b/g, 'juli').replace(/\bAug\b/g, 'aug').replace(/\bApr\b/g, 'apr').replace(/\bJan\b/g, 'jan').replace(/\bFeb\b/g, 'feb').replace(/\bSep\b/g, 'sept').replace(/\bNov\b/g, 'nov').replace(/\bMay\b/g, 'mei').replace(/\bMar\b/g, 'mrt').replace(/\bOct\b/g, 'okt').replace(/;\s*/g, ', ').replace(/-/g, '–');
function toonPlek(i, vlieg) {
  const q = D.plekken[i], d = S.gps ? afstand(S.gps.ll, q.ll) : null;
  zetKeuze(map, []);
  const tel = q.tel?.split(';')[0].trim(), web = q.web && (/^https?:/.test(q.web) ? q.web : 'https://' + q.web);
  toon(`${kop(vak(q.c === 'top' || q.c === 'col' ? 'berg' : q.c === 'plaats' ? 'punt' : q.c), esc(q.n || q.s || PLEKNAAM[q.c]), esc(q.c === 'plaats' ? 'Plaats' : q.s || PLEKNAAM[q.c]) + (q.keuken || q.zoek ? ' · ' + esc(q.keuken ? q.keuken.replace(/[;_]/g, ' ') : q.zoek) : ''))}
    <div class="acties">${knopA('naar:q:' + i, 'route', 'Route', { hoofd: true, lang: 'Route hierheen' })}${tel ? `<a class="a" href="tel:${esc(tel.replace(/[^+\d]/g, ''))}">${icoon('tel')}Bel</a>` : ''}${web ? `<a class="a" href="${esc(web)}" target="_blank" rel="noopener">${icoon('web')}Website</a>` : ''}${ster('q', i)}${kijkA('q', i)}</div>
    <div class="maten">${q.c === 'eten' ? maat('Ligging', q.piste ? (q.dp < 130 ? 'Aan de piste' : 'Op de berg') : 'In het dorp') : ''}${maat('Hoogte', getal(q.h) + ' m')}${d != null ? maat('Hemelsbreed', meters(d)) : ''}</div>
    ${q.c === 'bus' ? buslijnen?.blok(q.ll) || '' : ''}${zon?.blok('q', i) || ''}
    ${q.open ? `<div class="groep pad"><h3>Openingstijden</h3><p style="margin-top:3px;font-size:calc(15px * var(--g))">${esc(uren(q.open))}</p><p class="bij" style="margin-left:0">Volgens OpenStreetMap, kan in de feestweek anders zijn.</p></div>` : q.c === 'eten' ? tip(`Openingstijden zijn niet bekend.${tel ? ' Bel even als je er speciaal heen gaat.' : ''}`, 'kalm', 'klok') : ''}`, { id: 'q' + i });
  if (vlieg) map.flyTo({ center: q.ll, zoom: Math.max(map.getZoom(), 15), offset: midden(), duration: 700 });
  merk([{ ll: q.ll, n: q.n || '', k: '#ff3b30' }]); S.laatste = () => toonPlek(i);
}
let merkjes = [], zetPunten;
function merk(l) { if (!l.length && S.onder && S.res) l = [{ ll: S.res.lijn.at(-1), n: R.naar?.naam || '', k: '#ff3b30' }, ...busMerken(S.res.stappen)]; merkjes = l; (zetPunten ||= maakPunten(map))([...S.punten.map(p => ({ ll: p.ll, n: p.naam, k: '#af52de' })), ...l]); }

async function toonPunt(ll, o = {}) {
  const h = await hoogte(ll), b = net.bijPiste(ll, 150), eigen = S.punten.findIndex(p => afstand(p.ll, ll) < 3);
  const g = ll[1].toFixed(5) + ', ' + ll[0].toFixed(5); S.punt = h ? [ll[0], ll[1], h] : ll; S.puntNaam = o.naam || '';
  merk(o.gps || eigen >= 0 ? [] : [{ ll, n: '', k: '#ff3b30' }]);
  toon(`${kop(vak(o.gps ? 'gps' : 'punt'), esc(eigen >= 0 ? S.punten[eigen].naam : o.naam || (o.gps ? 'Hier ben je' : 'Punt op de kaart')), b ? (b.d < 25 ? 'Op ' : `${meters(b.d)} van `) + esc(pnaam(D.pd.pistes[b.p])) : 'Niet bij een piste')}
    <div class="acties">${o.gps ? '' : knopA('naar:x', 'route', 'Route', { hoofd: true, lang: 'Route hierheen' })}${knopA('deelplek', 'deel', 'Deel', { hoofd: o.gps, lang: 'Deel deze plek' })}${eigen >= 0 ? knopA('puntweg:' + eigen, 'weg', 'Verwijder') : knopA('puntop', 'plus', 'Bewaar', { lang: 'Bewaar als punt' })}${o.gps ? '' : kijkA('x')}</div>
    <div class="maten">${h ? maat('Hoogte', getal(h) + ' m') : ''}${o.gps ? maat('Nauwkeurig op', meters(S.gps.acc)) : ''}${maat('Coördinaten', g)}</div>
    ${o.gps ? hulpBlok() : ''}`, { id: o.gps ? 'gps' : 'x' });
  S.laatste = null;
}
const hulpBlok = () => tip(`<b>Hulp nodig?</b> Bel <a href="tel:112">112</a>${GB.hulp === 'ch' ? ', in Frankrijk en in Zwitserland. In Zwitserland haalt <a href="tel:1414">1414</a> (Rega) je met de helikopter' : ''}. Noem de coördinaten hierboven.`, 'rood', 'hulp');

// ---------- zoeken
let index = null;
function maakIndex() {
  index = [];
  D.pd.pistes.forEach(p => { if (p.naam) index.push({ z: norm(p.naam), x: norm((BIJNAAM[p.naam] || []).join(' ')), n: p.naam, s: `${KLEURNAAM[kleurVan(p)]} · ${p.station}`, t: 'p', id: p.id, w: 2 + Math.min(p.len / 2000, 1) }); });
  D.liften.forEach(l => { if (l.naam && !l.weg) index.push({ z: norm(l.naam), n: l.naam, s: `${SOORTNAAM[l.soort]} · ${l.station}`, t: 'l', id: l.id, w: ['gondel', 'kabelbaan', 'kabelspoor'].includes(l.soort) ? 3.5 : 2.4 }); });
  D.plekken.forEach((q, i) => { if (q.n && !q.weg) index.push({ z: norm(q.n), x: norm([q.zoek, (q.keuken || '').replace(/[;_]/g, ' '), q.c === 'eten' ? q.s : ''].join(' ')), n: q.n, s: `${q.c === 'plaats' ? 'Plaats' : q.s || PLEKNAAM[q.c]} · ${getal(q.h)} m`, t: 'q', id: i, c: q.c, w: q.c === 'plaats' ? (['village', 'town'].includes(q.s) ? 3.6 : 1) : q.piste ? 2 : 1 }); });
  for (const x of index) x.j = x.z.replace(/ /g, '');
}
// woorden voor een soort plek: [woord, soort, eventueel alleen deze]
const SOORTWOORD = [[/^(?:eten|lunch(?:en)?|terras(?:sen|je|jes)?|restaurants?|resto|drinken|berghut(?:ten)?|hut(?:ten)?|food)$/, 'eten'], [/^(?:bars?|cafes?|kroeg|apres|koffie)$/, 'eten', /Bar|Café/], [/^(?:wcs?|toilet(?:ten|s)?)$/, 'wc'], [/^(?:hulp|ehbo|hulppost|pistedienst)$/, 'hulp', /Pistedienst|Huisarts/], [/^(?:dokter|huisarts|arts)$/, 'hulp', /Huisarts/], [/^(?:apotheek|apotheken|pharmacy)$/, 'hulp', /Apotheek/], [/^(?:aed|aeds|defibrillator)$/, 'hulp', /AED/], [/^(?:bus|bussen|skibus|bushaltes?|haltes?|busstop)$/, 'bus'], [/^(?:winkels?|shop)$/, 'winkel'], [/^(?:supermarkt(?:en)?|supermarket|boodschappen|buurtwinkel)$/, 'winkel', /Supermarkt|Buurtwinkel/], [/^(?:bakker|bakkers|bakkerij|brood|bakery)$/, 'winkel', /Bakker/], [/^(?:skiverhuur|verhuur|skiwinkels?|skihuur|skiservice)$/, 'ski'], [/^uitzicht(?:punt(?:en)?)?$/, 'uitzicht']];
// wat iemand typt, en hoe het in de keuken van een restaurant staat
const KEUKEN = [[/^hamburgers?$/, 'burger'], [/^pannenkoek(?:en)?$/, 'crepe'], [/^ijsjes?$/, 'ice'], [/^friet(?:en|jes)?$|^patat$/, 'fries'], [/^italiaanse?$/, 'italian']], keuken = a => KEUKEN.find(([r]) => r.test(a))?.[1];
const SOORTLOOS = new Set('naar de het een in bij van op te waar is route dichtstbijzijnde dichtbijzijnde dichtbij dichtste buurt nearest near the to'.split(' ')), HOORT = [[/^(?:ski|stoeltjes|sleep)?lift(?:en)?$|^gondel$|^kabelbaan$/, 'l'], [/^pistes?$|^afdaling$/, 'p']];
// hoeveel letters verschillen, met wisselen van twee letters als een fout; stopt boven max
function fout(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 9; let v2 = [], v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) { n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) n[j] = Math.min(n[j], v2[j - 2] + 1); } v2 = v; v = n; }
  return v[b.length];
}
function zoek(t) {
  const w = norm(t).split(' ').filter(Boolean); if (!w.length) return [];
  const hier = herkomst(), k = w.filter(a => !SOORTLOOS.has(a)), si = k.findIndex(a => SOORTWOORD.some(([r]) => r.test(a))), rest = k.filter((_, i) => i !== si);
  if (si < 0) { // gewoon op naam; lukt dat niet, dan zonder 'naar de' en zonder 'lift' of 'piste' erbij
    let l = k.length ? opNaam(k, hier) : []; if (l.length || (l = opNaam(w, hier)).length) return l; const f = k.filter(a => !/^(?:le|la|les|l|du|des|d)$/.test(a)); if (f.length && f.length < k.length && (l = opNaam(f, hier)).length) return l;
    const b = k.map(a => keuken(a) || a); if (b.some((a, i) => a !== k[i]) && (l = opNaam(b, hier)).length) return l;
    const h = HOORT.find(([r]) => k.some(a => r.test(a))), m = h && k.filter(a => !h[0].test(a)); if (!m?.length) return l; l = opNaam(m, hier); const g = l.filter(x => x.t === h[1]); return g.length ? g : l;
  }
  const [, c, s] = SOORTWOORD.find(([r]) => r.test(k[si])); if (!rest.length) return rondom(c, s, hier);
  // "eten in avoriaz": rond die plek. Is de naam zelf zo'n plek, zoals een restaurant, dan die
  const l = opNaam(w, hier), p = opNaam(rest, hier)[0]; if (!p) return l; if (p.t === 'q' && p.c === c) return l.length ? l : opNaam(rest, hier); return [...l, ...rondom(c, s, plek(p.t, p.id).ll, 3000).filter(q => !l.some(y => y.t === 'q' && y.id === q.id))];
}
function rondom(c, s, hier, max = Infinity) {
  return D.plekken.map((q, i) => ({ q, i, d: afstand(q.ll, hier) })).filter(x => x.q.c === c && !x.q.weg && x.d < max && (!s || s.test(x.q.s || ''))).sort((a, b) => a.d - b.d).slice(0, 25).map(({ q, i, d }) => ({ n: q.n || `${PLEKNAAM[q.c]} ${bijPlaats(q.ll)}`.trim(), s: [q.n && (q.s || PLEKNAAM[q.c]), `op ${getal(q.h)} m hoogte`].filter(Boolean).join(' · '), t: 'q', id: i, c: q.c, r: meters(d) }));
}
function opNaam(w, hier) {
  const aan = w.join(''); return index.map(x => {
    let s = 0; const d = x.z.split(' '); if (aan.length > 5 && x.j.includes(aan) && !w.every(a => d.some(q => q.startsWith(a)))) s = 2; // superchatel, prelajoux
    else for (const a of w) { const e = d.includes(a) ? 3 : d.some(q => q.startsWith(a)) ? 2 : a.length > 2 && x.z.includes(a) ? 1 : a.length > 3 && d.some(q => fout(a, q, a.length > 6 ? 2 : 1) <= (a.length > 6 ? 2 : 1) || (q.length > a.length && fout(a, q.slice(0, a.length), 1) <= 1)) ? .5 : 0; if (!e && a.length > 2 && x.x && (x.x.split(' ').some(q => q.startsWith(a) || (a.length > 4 && fout(a, q, 1) <= 1)))) { s += .8; continue; } if (!e) return null; s += e; }
    if (x.z === w.join(' ')) s += 4; return { x, s: s * 2 + x.w - Math.min(afstand(plek(x.t, x.id).ll, hier) / 9000, 2) };
  }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 40).map(a => a.x);
}
function plek(t, id) {
  if (t === 'p') { const p = D.pd.pistes[id], w = hoofdlijn(D.pd, p); return { ll: [...w[0][0].slice(0, 2), p.top], naam: pnaam(p), t, id }; }
  if (t === 'l') { const l = D.liften[id]; return { ll: [...l.c[0].slice(0, 2), l.h0], naam: l.naam || SOORTNAAM[l.soort], t, id }; }
  if (t === 'lb') { const l = D.liften[id]; return { ll: [...l.c.at(-1).slice(0, 2), l.h1], naam: 'Boven bij ' + (l.naam || SOORTNAAM[l.soort]), t, id }; }
  if (t === 'h') { const h = net.bus.haltes[id]; return { ll: h.slice(1, 4), naam: 'Halte ' + h[0], t: 'x' }; }
  const q = D.plekken[id]; return { ll: [...q.ll, q.h], naam: q.n || PLEKNAAM[q.c], t, id };
}
const zstand = x => { const a = avond(), s = x.t === 'p' ? (a ? stand.dagPiste(x.id) : stand.piste(x.id)) : x.t === 'l' ? (a ? stand.dagLift(x.id)?.s : stand.lift(x.id)?.s) : null; return s ? `<span class="r">${st(s, a ? { o: 'Was open', d: 'Was dicht', m: 'Was deels open' }[s] : s === 'w' ? 'Bijna open' : '')}</span>` : ''; };
const zrij = x => `<button class="rij" data-do="gekozen:${x.t}:${x.id}">${x.t === 'p' ? bord(kleurVan(D.pd.pistes[x.id])) : vak(x.t === 'l' ? D.liften[x.id].soort : ['top', 'col'].includes(x.c) ? 'berg' : x.c === 'plaats' ? 'punt' : x.c)}<span class="m"><b>${esc(x.n)}</b><small>${esc(x.s)}</small>${x.t === 'p' ? sterren?.klein(x.id) || '' : ''}</span>${x.r ? `<span class="r cijfer">${x.r}</span>` : zstand(x)}</button>`;
const favRij = f => index.find(x => x.t === f.t && x.id === f.id) || { t: f.t, id: f.id, n: f.n || 'Naamloos', s: '', c: f.t === 'q' ? D.plekken[f.id]?.c : null };
function zoekLijst() {
  const t = $('#zoekveld').value, l = zoek(t), vakje = (kopje, r) => r.length ? `${kopje ? `<p class="kopje">${kopje}</p>` : ''}<div class="groep">${r.join('')}</div>` : ''; let h = '';
  const rij = (doe, i, b, u) => `<button class="rij" data-do="gekozen:${doe}">${vak(i)}<span class="m"><b>${b}</b><small>${u}</small></span></button>`;
  const eigen = S.punten.map((p, i) => [p, rij('e:' + i, 'punt', esc(p.naam), 'Eigen punt')]);
  if (!norm(t)) {
    const boven = S.kies?.startsWith('af') ? [rij('kaart', 'punt', 'Kies op de kaart', 'Tik daarna op de plek')] : S.kies ? [rij('gps', 'gps', S.kies === 'thuis' ? 'Waar ik nu ben' : 'Mijn plek', 'Via gps, werkt ook zonder internet'), rij('kaart', 'punt', 'Kies op de kaart', 'Tik daarna op de plek')] : [];
    if (S.kies && S.kies !== 'thuis' && !S.kies.startsWith('af') && (S.thuis || S.kies === 'stop')) boven.unshift(rij('thuis', 'huis', 'Thuis', S.thuis ? esc(S.thuis.waar || 'Bewaard op deze telefoon') : 'Iedereen stelt zelf in waar dat is'));
    if (!S.kies) { h += functies?.snel() || ''; boven.push(rondjes?.zoekRij('', rij) || ''); }
    h += vakje('', boven.filter(Boolean)) + vakje('Bewaard', [...S.fav.map(f => zrij(favRij(f))), ...eigen.map(x => x[1])]) + vakje('Laatst bekeken', S.recent.filter(f => !isFav(f.t, f.id)).slice(0, 4).map(f => zrij(favRij(f))));
    h += vakje('Snel naar', GB.snel.map(n => index.find(x => x.t === 'l' && x.n === n)).filter(Boolean).map(zrij));
  } else { const eerst = [...(!S.kies && /^(?:handige )?harry$|^(?:uitleg|rondleiding|help|hoe werkt)/.test(norm(t)) ? [rij('harry', 'info', 'Handige Harry', 'Laat zien hoe iets werkt')] : []), ...(/^(?:naar )?t?huis$/.test(norm(t)) && S.kies !== 'thuis' && !S.kies?.startsWith('af') ? [rij('thuis', 'huis', 'Thuis', S.thuis ? esc(S.thuis.waar || 'Bewaard op deze telefoon') : 'Kies eerst waar je slaapt')] : []), ...(!S.kies && zonVraag(norm(t)) ? [zonVraag(norm(t)).doe === 'zon' ? rij('zon', 'zon', 'Zon en schaduw op de kaart', 'Schuif door de dag en zie waar de zon schijnt') : rij('eetzon', 'eten', 'Eten in de zon', 'Waar nu de zon op het terras staat')] : []), ...(!S.kies && vandaagVraag(norm(t)) ? [rij('vandaag' + (vandaagVraag(norm(t)).morgen ? ':morgen' : ''), 'zonwolk', vandaagVraag(norm(t)).morgen ? 'Morgen' : 'Hoe wordt de dag', 'Het weer, wat er open is, je bus en je plan')] : []), ...(S.kies ? [] : [rondjes?.zoekRij(norm(t), rij), wens?.zoekRij(t, rij, !l.length)].filter(Boolean)), ...eigen.filter(([p]) => norm(p.naam).includes(norm(t))).map(x => x[1]), ...(S.kies ? [] : buslijnen?.zoekRijen(t, rij) || [])], r = S.kies || !functies ? [...eerst, ...l.map(zrij)] : functies.meng(t, eerst, l, zrij); h = r.length ? vakje('', r) : leegte('zoek', 'Niets gevonden', `Geen resultaat voor "${esc(t)}". Probeer een deel van de naam; accenten hoeven niet.`); }
  $('#zoeklijst').innerHTML = h; $('#zoeklijst').scrollTop = 0;
}
function openZoek(kies) { S.kies = kies || null; if (!$('#melding button')) $('#melding').hidden = true; $('#zoeker').hidden = false; const v = $('#zoekveld'); v.value = ''; v.placeholder = kies === 'van' ? 'Waar vertrek je?' : kies === 'naar' ? 'Waar wil je heen?' : kies === 'thuis' ? 'Waar slaap je?' : kies === 'stop' ? 'Volgende stop' : kies === 'afplek' ? 'Waar spreek je af?' : kies === 'aflid' ? 'Waar is die nu?' : 'Zoek op naam'; zoekLijst(); v.focus({ preventScroll: true }); geschiedenis(); }
$('#zoekveld').addEventListener('input', zoekLijst);
function sluitZoek() { $('#zoeker').hidden = true; $('#zoekveld').blur(); }

// ---------- route
// 'nu': liften draaien en er is een stand van vandaag. 'dag': reken met wat er op de laatste skidag open was.
// 's ochtends gaan de liften een voor een open. Zolang het gebied vandaag nog niet echt draait (60 liften, zie live/publiceer.py) telt de laatste skidag, hoogstens tot 10:00
function routeModus() { const n = nuSec(), begint = n < 10 * 3600 && !!stand.draaidag && stand.draaidag !== dag(new Date()); return stand.vanVandaag && n >= 8.5 * 3600 && n < 17 * 3600 && !begint ? 'nu' : stand.draaidag ? 'dag' : 'niets'; }
function opties(modus) {
  const o = { bord: R.bord, max: R.max, geenSleep: R.geenSleep, geenBus: R.geenBus, alleenOpen: modus !== 'niets' && R.alleenOpen, streng: false, eindOnbekend: 16 * 60 };
  const een = f => { const m = new Map(); return id => { let v = m.get(id); if (v === undefined) m.set(id, v = f(id) ?? null); return v; }; };
  if (modus === 'nu') { const n = nuSec() / 60; o.lift = een(id => { const q = stand.lift(id); return q?.s === 'w' && q.van != null && n < q.van + 20 && n < 630 ? { ...q, s: 'o' } : q; }); /* gaat zo open: de route wacht er dan op */ o.piste = een(id => stand.piste(id)); } else if (modus === 'dag') { o.lift = een(id => stand.dagLift(id)); o.piste = een(id => stand.dagPiste(id)); }
  o.ster = sterren?.boete(); const t = samen.tempoVoor(); o.tempo = t.tempo; o.wacht = t.wacht; o.wachtLift = t.wachtLift; o.rij = rijen?.voorRoute(modus); o.rijMerk = rijen?.merk(); return o;
}
// is thuis ingesteld en weten we waar je bent, dan staat bovenaan tot wanneer je met de lift thuis kunt komen
function huisCheck() {
  const c = $('#huischip'), weg = () => { c.hidden = true; }; if (!S.thuis || !S.gps || !S.binnen || routeModus() !== 'nu' && !net.bus || afstand(S.gps.ll, S.thuis.ll) < 700) return weg();
  const van = S.gps.h ? [...S.gps.ll, S.gps.h] : S.gps.ll, modus = routeModus(), o = { ...opties(modus), ...(R.was || {}), thuisNaar: true }, nu = nuSec(), r = net.zoek(van, S.thuis.ll, o, nu); let t, k;
  if (r ? !r.bussen && (!r.liften || modus !== 'nu') : modus !== 'nu') return weg(); // na sluitingstijd alleen nog voor de laatste bus
  if (r) { const u = net.uiterlijk(van, S.thuis.ll, o, nu); if (!u || u - nu > 2.5 * 3600) return weg(); k = u - nu < 900 ? 'weg' : u - nu < 2700 ? 'oud' : 'vers'; t = u - nu < 300 ? 'Ga nu naar huis' : `Naar huis: vertrek voor ${minNaarTijd(u / 60)}`; if (k !== 'vers' && S.huisK !== k) navigator.vibrate?.([60, 80, 60]); S.huisK = k; }
  else { if (!net.zoek(van, S.thuis.ll, o, null)) return weg(); k = 'weg'; t = `Naar huis haal je niet meer met de lift${net.bus ? ' of de bus' : ''}`; }
  c.className = 'chip glas ' + k; $('span', c).textContent = t; c.hidden = false;
}
// rond de lunch staat Eten op de kaart, zolang je in het gebied bent. Tijdens een route, een blad of een film verbergt stijl.css hem
function eetChip() { const n = nuSec(); $('#eetchip').hidden = !S.gps || !S.binnen || n < 11.5 * 3600 || n >= 14 * 3600; }
function wijsAan(k) { sluit(false); S.wijs = k; melding(k === 'thuis' ? 'Zoom in en tik op je huis.' : 'Tik op de kaart op de plek.', 'Annuleren', S.wijsUit = () => { S.wijs = null; $('#melding').hidden = true; const { planNa, vandaagNa, skidagNa } = S; naThuis(); S.skidagNa = skidagNa; if (k === 'foto') fotos.wijsUit(); else if (k.startsWith('af')) samen.afspreken.terug(); else if (k === 'stop' || planNa) samen.toonPlan(); else if (vandaagNa) vandaag.toon(vandaagNa === 'morgen'); else toonRoute(); }, 0); geschiedenis(); }
// waar je heen gaat als Thuis gekozen is: je plan, de route naar huis of Vandaag. Er staat er hoogstens een klaar, en wie iets anders gaat doen begint schoon
function naThuis(k, v = true) { S.planNa = S.huisNa = S.vandaagNa = false; S.skidagNa = null; if (k) S[k] = v; }
function naarHuis() { if (!S.thuis) { naThuis('huisNa'); return openZoek('thuis'); } merk([]); R.van = { t: 'gps', naam: 'Mijn plek' }; if (!S.gps) startGps(true); zetRoute('naar', { ...S.thuis, naam: 'Thuis' }); }
function kiesKlaar(k, p) {
  if (k === 'foto') return fotos.gekozen(p); if (k === 'stop') return samen.stopErbij(p); if (k.startsWith('af')) return samen.afspreken.gekozen(k, p);
  if (k !== 'thuis') return zetRoute(k, p);
  if (p.t === 'gps' && !S.gps) return melding('Nog geen gps. Kies je thuis op de kaart.', 'Kies', () => openZoek('thuis'), 8000);
  S.thuis = { t: 'x', ll: p.t === 'gps' ? S.gps.ll : p.ll, waar: p.t === 'gps' ? 'Gekozen met gps' : p.naam }; bewaar('thuis', S.thuis); for (const q of ['van', 'naar']) if (R[q]?.naam === 'Thuis') R[q] = { ...S.thuis, naam: 'Thuis' }; bewaar('route', R); melding('Thuis is bewaard, alleen op deze telefoon.'); huisCheck();
  const { planNa, huisNa, vandaagNa, skidagNa } = S; naThuis(); S.skidagNa = skidagNa; if (planNa) samen.toonPlan(); else if (huisNa) naarHuis(); else if (vandaagNa) vandaag.toon(vandaagNa === 'morgen'); else toonRoute();
}
function rekenRoute() {
  S.res = null; S.dorp = false; const v = R.van?.t === 'gps' ? (S.gps ? { ...R.van, ll: S.gps.h ? [...S.gps.ll, S.gps.h] : S.gps.ll } : null) : R.van;
  if (R.naar?.t === 'gps' && !R.naar.ll && S.gps) R.naar = { ...R.naar, ll: S.gps.ll };
  if (!v || !R.naar?.ll) return; // zonder gps heeft Mijn plek nog geen plek
  const modus = routeModus(), o = opties(modus), thuis = p => p.naam === 'Thuis' || p.t === 'gps' && !!S.thuis && afstand(p.ll, S.thuis.ll) < 60; o.thuisVan = thuis(v); o.thuisNaar = thuis(R.naar);
  let t0 = modus === 'nu' ? nuSec() : null, let_ = [];
  // met de bus telt de tijd ook als de liften dicht zijn. Is het avond en wil je het dorp uit naar een lift, dan bedoel je morgenochtend
  const naarDorp = net.inDorp(R.naar.ll, o.thuisNaar), dorp = naarDorp || net.inDorp(v.ll, o.thuisVan), vroeg = nuSec() < 7 * 3600 || !!S.wanneer && nuSec() < 8.5 * 3600, avondweg = dorp && !naarDorp && (vroeg || nuSec() >= 17 * 3600), morgen = avondweg && S.wanneer !== 'nu', start = 8.5 * 3600; S.dorp = avondweg ? morgen ? 'morgen' : 'nu' : false;
  S.vroeg = vroeg; // na middernacht is het al vandaag
  if (morgen) { t0 = start; if (!vroeg) o.dag = dag(new Date(Date.now() + 864e5)); } else if (dorp) t0 = nuSec();
  let laatste = false, r = net.zoek(v.ll, R.naar.ll, o, t0), nacht = !!r && net.naSluiten(r, t0);
  if (nacht) { const q = net.zoek(v.ll, R.naar.ll, { ...o, nacht: true }, t0); if (q && !(q.loop > 3000)) { r = q; nacht = false; let_.push(['kalm', 'De pistes zijn nu dicht. Deze route gaat daarom over de weg.', 'klok', 'boven']); } }
  if (!r && dorp && modus !== 'nu') { r = net.zoek(v.ll, R.naar.ll, o, null); if (r) t0 = null; }
  if (r && t0 != null) { // een vaste vertrektijd: dan niet te vroeg bij de halte gaan staan
    const q = net.voorBus(v.ll, R.naar.ll, o, t0, r); if (q) { const { b, t } = q; r = q.r; t0 = t; laatste = q.laatste; let_.push([laatste ? 'rood' : 'kalm', `Ga ${morgen ? vroeg ? 'vanochtend ' : 'morgen ' : ''}om <b>${uur(t)}</b> weg voor de bus van ${uur(b.vertrek)}.${laatste ? ` Dat is de laatste${b.zonder ? `; mis je hem, dan is het ${meters(b.zonder.m)} lopen` : ''}.` : ''}`, 'klok', 'boven']); }
    if (morgen) let_.push(['kalm', `${t0 === start ? `Dit is voor ${vroeg ? 'vanochtend' : 'morgen'}, als je om <b>08:30</b> weggaat. ` : ''}Wil je op een andere tijd weg, maak dan een plan.`, 'plan', 'boven']);
  }
  if (!r && t0 != null) { const later = net.zoek(v.ll, R.naar.ll, o, null); if (later) { r = later; t0 = null; let_.push(['rood', 'Dit haal je vandaag niet meer: er sluit onderweg een lift. Dit is de route voor een dag dat je eerder vertrekt.']); } }
  if (!r && o.geenBus) { o.geenBus = false; t0 = modus === 'nu' ? nuSec() : null; r = net.zoek(v.ll, R.naar.ll, o, t0) || (t0 = null, net.zoek(v.ll, R.naar.ll, o, null)); if (r) { let_ = [['', 'Zonder skibus lukt het niet, dus hij zit toch in de route.']]; if (modus === 'nu' && t0 == null) let_.push(['rood', 'Dit haal je vandaag niet meer: er sluit onderweg een lift.']); } }
  if (!r && o.alleenOpen) { r = net.zoekDicht(v.ll, R.naar.ll, o); t0 = null; if (r) let_.push(['rood', `Er is geen route met alleen open pistes en liften. ${dichtIn(r, o)} Kijk op de borden of vraag de pistedienst.`]); }
  if (!r) { S.res = { geen: true }; return; }
  if (nacht && net.naSluiten(r, t0)) let_.unshift(['rood', 'De pistes zijn dan dicht. Ga er in het donker niet op: er rijden pistemachines met kabels. Deze route is voor overdag.']); else nacht = false;
  const dagnaam = stand.draaidag && (stand.draaidag === dag(new Date()) ? 'vandaag' : 'op ' + datum(new Date(stand.draaidag + 'T12:00')));
  if (modus === 'dag' && (!r.dorp || r.liften || r.m > 50)) let_.push(stand.vanVandaag ? ['kalm', `${stilTekst()} Deze route gebruikt wat ${dagnaam} open was. Kijk ${nuSec() < 10 * 3600 ? 'straks' : 'morgenochtend'} nog een keer.`] : ['', `Er is geen stand van vandaag. Deze route gebruikt wat ${dagnaam} open was. Kijk op de borden.`]);
  if (o.alleenOpen) {
    const weg = [...new Set(r.stappen.filter(x => (x.s === SOORT.LIFT && !o.lift(x.ref)) || (x.s === SOORT.PISTE && x.m > 150 && !(typeof x.ref === 'number' && o.piste(x.ref)))).map(x => x.s === SOORT.LIFT ? D.liften[x.ref].naam || SOORTNAAM[D.liften[x.ref].soort] : typeof x.ref === 'number' ? pnaam(D.pd.pistes[x.ref]) : 'het pisteveld'))];
    if (weg.length) let_.push(['kalm', `Niet gemeld of dit open is: ${weg.slice(0, 3).map(esc).join(', ')}${weg.length > 3 ? ` en nog ${weg.length - 3}` : ''}. Let daar op het bord.`]);
  }
  const te = net.teZwaar(r, R.max), zwaarst = Math.max(...te.map(x => net.zwaar(x.ref)));
  if (r.korter && r.sec - r.korter.sec > 600) let_.push(['kalm', `Over ${r.korter.kleur === 'vrij' ? 'een niet geprepareerde piste' : r.korter.kleur} kan het ${duur(r.sec - r.korter.sec)} sneller.`]);
  if (te.length) let_.push(['', `Zonder ${{ 1: 'blauw', 2: 'rood', 3: 'zwart' }[zwaarst] || 'een niet geprepareerde piste'} lukt het niet: ${[...new Set(te.map(x => typeof x.ref === 'number' ? pnaam(D.pd.pistes[x.ref]) : D.pd.vlakken[+x.ref.slice(1)]?.n || 'het pisteveld'))].slice(0, 3).map(esc).join(', ')}.`]);
  let_.push(...(sterren?.route(r, o, q => net.zoek(v.ll, R.naar.ll, q, t0)) || []));
  if (modus === 'nu' && !morgen && !nacht) let_.push(...(rijen?.omweg(r, o, q => net.zoek(v.ll, R.naar.ll, q, t0)) || []));
  const onb = r.stappen.filter(x => x.s === SOORT.LIFT && modus === 'nu' && !(stand.lift(x.ref)?.tot != null)).map(x => D.liften[x.ref].naam).filter(Boolean);
  let uiterst = null;
  if (t0 != null && !nacht && !morgen && !laatste && (r.liften || r.bussen)) uiterst = net.uiterlijk(v.ll, R.naar.ll, o, t0); if (r.dorp && uiterst - t0 > 4 * 3600) uiterst = null;
  if (r.dorp && t0 != null && !r.bussen && !o.geenBus && r.loop > 900) { // te voet: waarom niet met de bus
    const b = net.zoek(v.ll, R.naar.ll, o, null)?.stappen.find(x => x.bus)?.bus, d = o.dag || dag(new Date()), later = b && net.bus.daarna(b.vanH, b.uitH, t0, d), eerst = b && net.bus.daarna(b.vanH, b.uitH, 0, dag(new Date(Date.parse(d + 'T12:00Z') + 864e5))), lang = r.stappen.filter(x => x.s === SOORT.LOPEN).reduce((a, x) => a + x.sec, 0);
    let_.push([later ? 'kalm' : '', `${!b ? net.bus.bij(R.naar.ll, 700).length ? 'Een bus helpt hier niet.' : 'Voor deze plek kent de kaart geen bus.' : later ? `Lopen is nu sneller dan wachten op de bus van ${uur(later.dep)}.` : `Er gaat ${morgen ? 'dan' : 'vandaag'} geen bus meer die kant op.${eerst ? ` De eerste ${morgen ? 'daarna' : 'morgen'} gaat rond ${uur(eerst.dep)}.` : ''}`} Lopen is <b>${meters(r.loop)}</b>, ongeveer ${duur(lang)}.`, 'lopen', 'boven']);
  }
  S.res = { ...r, t0, let_, uiterst, onb, acc: R.van?.t === 'gps' ? S.gps.acc : null };
}
// de dienstregeling en de straten pas na het openen laden: de kaart hoeft er niet op te wachten. Zonder bussen werkt de route zoals altijd
async function laadBus() {
  S.busWacht = true; try { const [b, l] = await Promise.all(['bus', 'lopen'].map(haalData)); if (!b.patronen || !l.r) return; const adem = () => new Promise(ok => setTimeout(ok)); /* in drie stukken: anders hapert de kaart net als je begint te schuiven */ const weg = new Wegen(l); await adem(); const bus = new Bus(b, weg); await adem(); net.metBus(bus); buslijnen?.laag().catch(e => console.warn('buslijnen', e)); if (bladOp === 'route') toonRoute(true, false); else if (D.plekken[/^q(\d+)$/.exec(bladOp || '')?.[1]]?.c === 'bus') toonPlek(+bladOp.slice(1)); huisCheck(); } catch (e) { console.warn('bussen', e); } finally { S.busWacht = false; if (!net.bus && bladOp === 'route') $('.dagen [data-do=buslijnen]')?.remove(); vandaag.vers(); }
}
// voor de rondleiding: van het centrum van Châtel naar Linga, zonder je eigen route te bewaren
function busvoorbeeld() {
  const was = [R.van, R.naar, S.wanneer], h = net.bus?.haltes.find(q => q[0] === "Place de l'Église"), l = D.liften.find(q => q.naam === 'Linga'); S.rt = 'route';
  if (h && l) { R.van = { t: 'x', ll: [h[1] + .0011, h[2] + .0006], naam: 'Châtel centrum' }; R.naar = plek('l', l.id); S.wanneer = null; } toonRoute(); return () => { [R.van, R.naar, S.wanneer] = was; tekenRoute(null); S.res = null; };
}
function dichtIn(r, o) {
  const l = [...new Set(r.stappen.map(x => x.s === SOORT.LIFT ? ['d', 'w'].includes(o.lift(x.ref)?.s) && `${D.liften[x.ref].naam || SOORTNAAM[D.liften[x.ref].soort]} (dicht)` : x.s === SOORT.PISTE && typeof x.ref === 'number' && ({ d: `${pnaam(D.pd.pistes[x.ref])} (dicht)`, m: `${pnaam(D.pd.pistes[x.ref])} (deels dicht)` })[o.piste(x.ref)]).filter(Boolean))];
  return l.length ? `Onderweg: ${l.slice(0, 4).map(esc).join(', ')}.` : '';
}
const RANG = { groen: 0, blauw: 1, geen: 0, rood: 2, zwart: 3, vrij: 4 };
function halte(ll) { let b = null; for (const q of D.plekken) if (q.c === 'bus' && q.n) { const d = afstand(q.ll, ll); if (d < 350 && (!b || d < b.d)) b = { d, n: q.n }; } return b?.n; }
// de dichtstbijzijnde plaats, om te laten zien welke plek je koos
function bijPlaats(ll) { let b = null; for (const q of D.plekken) if (q.c === 'plaats' && q.n) { const d = afstand(q.ll, ll); if (!b || d < b.d) b = { d, n: q.n }; } return b && b.d < 3000 ? (b.d < 600 ? 'in ' : 'bij ') + b.n : ''; }
function stapRij(x, i, t0) {
  let b, n, s;
  if (x.s === SOORT.PISTE) {
    const p = typeof x.ref === 'number' ? D.pd.pistes[x.ref] : null, v = typeof x.ref === 'string' ? D.pd.vlakken[+x.ref.slice(1)] : null, k = p ? kleurVan(p) : v?.k || 'geen';
    b = bord(k); n = p ? pnaam(p) : v?.n || 'Over het pisteveld'; const sp = p ? (routeModus() === 'dag' ? stand.dagPiste(p.id) : stand.piste(p.id)) : null;
    s = `${meters(x.m)}${x.daal > 5 ? `, ${getal(x.daal)} m omlaag` : ''}${x.vlak > 80 && R.bord ? ` · <span class="st w">${meters(x.vlak)} vlak</span>` : ''}${sp === 'd' ? ' · ' + st('d') : sp === 'm' ? ' · ' + st('m') : ''}`;
  } else if (x.s === SOORT.LIFT) {
    const l = D.liften[x.ref], q = routeModus() === 'dag' ? stand.dagLift(x.ref) : stand.lift(x.ref); b = vak(l.soort); n = `${l.naam || SOORTNAAM[l.soort]}`;
    const d = l.h1 - l.h0; s = `${SOORTNAAM[l.soort]}${Math.abs(d) > 40 ? `, ${getal(d)} m ${x.omlaag ? 'omlaag' : 'omhoog'}` : ''}${q && q.tot != null ? ` · tot <span class="cijfer">${minNaarTijd(q.tot)}</span>` : ''}${q && q.s !== 'o' ? ' · ' + st(q.s) : ''}${liftZin(x) && `<br>${liftZin(x)}`}`;
  } else if (x.bus) {
    const z = busZin(x.bus, l => net.bus.naam(l)), w = x.bus.wacht; b = vak('bus'); n = z.kop;
    s = [`Instappen bij ${esc(x.bus.van)}${w > 300 && x.bus.vertrek != null && !x.bus.elke ? `, ${duur(w)} wachten` : ''}`, esc(z.tijd), esc(z.uit), esc(z.let)].filter(Boolean).join('<br>');
  } else if (x.s === SOORT.BUS) { const a = halte(x.c[0]), z = halte(x.c.at(-1)); b = vak('bus'); n = z ? `Skibus naar ${z}` : 'Skibus'; s = `${a ? `Instappen bij ${esc(a)}. ` : ''}Rijdt niet altijd: kijk op het bord bij de halte`; } else { const w = S.res?.stappen[i + 1]; b = vak('lopen'); n = w?.s === SOORT.LIFT ? `Lopen naar ${D.liften[w.ref].naam || 'de lift'}` : w?.bus ? `Lopen naar halte ${w.bus.van}` : w?.s === SOORT.BUS ? 'Lopen naar de skibus' : w ? 'Lopen naar de piste' : `Lopen naar ${R.naar?.naam || 'je bestemming'}`; s = meters(x.m) + (!S.res?.dorp ? '' : x.weg ? ' over straat' : ' hemelsbreed, over straat is het verder'); }
  return `<li><button class="rij" data-do="stap:${i}">${b}<span class="m"><b>${esc(n)}</b><small>${s}</small></span><span class="r"><b class="cijfer">${duur(x.sec)}</b>${t0 != null ? `<span class="tijd">${uur(x.bus?.vertrek != null && !x.bus.elke ? x.bus.vertrek : t0 + x.start)}</span>` : ''}</span></button></li>`;
}
function toonRoute(her = true, vlieg = true) {
  if (!R.van && S.gps) R.van = { t: 'gps', naam: 'Mijn plek' };
  tabAan('route'); if (her) rekenRoute();
  const r = S.res, veld = (k, l, p) => `<button class="veld ${k}" data-do="kies:${k}" aria-label="${l}: ${p ? esc(p.naam) : 'nog kiezen'}"><i></i>${p ? `<b>${esc(p.naam)}</b>${p.naam === 'Thuis' ? `<small>${esc(bijPlaats(p.ll))}</small>` : ''}` : `<b class="leeg">${k === 'van' ? 'Kies vertrek' : 'Waar wil je heen?'}</b>`}</button>`;
  S.rt = 'route'; let h = `<h2 class="naast">Route</h2>${samen.kiesSeg('route')}<div class="vakken">${veld('van', 'Van', R.van)}${veld('naar', 'Naar', R.naar)}<button class="wissel" data-do="wissel" aria-label="Van en naar omdraaien">${icoon('wissel')}</button></div>`;
  const snel = `<div class="dagen">${R.naar?.naam === 'Thuis' ? `<button class="opt ico" data-do="kies:thuis">${icoon('huis')}Thuis wijzigen</button>` : `<button class="opt ico" data-do="huis">${icoon('huis')}${S.thuis ? 'Naar huis' : 'Thuis instellen'}</button>`}${net.bus || S.busWacht ? `<button class="opt ico" data-do="buslijnen">${icoon('bus')}Bustijden</button>` : ''}<button class="opt ico" data-do="rondjes">${icoon('rondje')}Beste rondjes</button>${S.fav.slice(0, 5).map(f => `<button class="opt" data-do="naar:${esc(f.t)}:${esc(f.id)}">${esc(f.n || 'Naamloos')}</button>`).join('')}</div>`,
    keuzes = `<div class="groep opties"><details class="keuzes" ${S.opties ? 'open' : ''}><summary class="rij"><span class="m"><b>Opties</b><small>${[['Alleen groen', 'Tot en met blauw', 'Tot en met rood', 'Tot en met zwart'][R.max], R.bord && 'vlak vermijden', R.geenSleep && 'geen sleeplift', R.geenBus && 'geen bus', routeModus() !== 'niets' && R.alleenOpen && 'alleen wat open is'].filter(Boolean).join(', ')}</small></span></summary>
      <div style="padding:0 16px"><p class="bij" style="margin:0">Moeilijkste piste</p>${seg([[1, 'blauw'], [2, 'rood'], [3, 'zwart']].map(([n, k]) => ['max:' + n, `<span class="st-k" style="--k:${KLEUR[k]}"></span>${KLEURNAAM[k]}`, R.max === n]))}<p class="bij" style="margin:8px 0 0">Tempo</p>${samen.tempoSeg()}</div>
      ${schakel('opt:bord', R.bord, 'Vlakke stukken vermijden')}${schakel('opt:geenSleep', R.geenSleep, 'Geen sleeplift')}${schakel('opt:geenBus', R.geenBus, 'Geen bus')}${routeModus() !== 'niets' ? schakel('opt:alleenOpen', R.alleenOpen, 'Alleen wat open is') : ''}${sterren?.optie() || ''}${routemeld?.opties() || ''}</details></div>`;
  if (!S.gps && (R.van?.t === 'gps' || R.naar?.t === 'gps' && !R.naar.ll)) h += tip(`Wacht op gps. Lukt het niet, kies dan zelf ${R.van?.t === 'gps' ? 'een vertrekpunt' : 'waar je heen wilt'}.`, 'kalm', 'gps') + snel + keuzes;
  else if (r?.geen) h += tip('Geen route gevonden. Misschien ligt een van de punten te ver van een piste of lift.', 'rood') + snel + keuzes;
  else if (r) { // eerst het antwoord en wat er mis is, dan de stappen; instellen staat onderaan
    const laatste = r.liften && r.bussen ? 'de laatste lift of bus' : r.bussen ? 'de laatste bus' : 'de laatste lift', mis = r.bussen === 1 && r.stappen.find(x => x.bus).bus.zonder, berg = !r.dorp || r.liften || r.m > 50; // berg: er zit een piste of lift in, niet alleen de bus
    const tot = r.stappen.reduce((a, x) => a + x.sec, 0) || 1, let_ = k => r.let_.filter(q => (q[0] === 'rood' || q[3] === 'boven') === k).map(([k, t, i]) => tip(t, k, i || (k === 'kalm' ? 'info' : 'let'))).join(''), haast = r.uiterst && r.uiterst - r.t0 < 1200, uiterst = r.uiterst ? tip(`${r.uiterst - r.t0 < 300 ? `<b>Vertrek nu meteen</b>: je haalt ${laatste} maar net.` : `Vertrek uiterlijk rond <b>${minNaarTijd(r.uiterst / 60)}</b>, ${r.dorp && !r.liften && r.m > 50 && r.uiterst + r.skiEind > 16.6 * 3600 ? 'daarna gaan de pistes dicht.' : `anders haal je ${laatste} niet.`}`}${mis ? ` Mis je de bus, dan is het ${meters(mis.m)} lopen.` : ''}${r.onb.length ? ` Van ${r.onb.slice(0, 2).map(esc).join(' en ')} staan geen tijden in de live lijst; daar rekent de kaart met 16:00.` : ''} Reken zelf ook wat speling.`, r.uiterst - r.t0 < 1200 ? 'rood' : '', 'klok') : '';
    h += `${S.dorp ? seg([['wanneer:nu', 'Nu', S.dorp === 'nu'], ['wanneer:morgen', S.vroeg ? 'Vanochtend' : 'Morgen', S.dorp === 'morgen']]) : ''}<div class="totaal"><div><b class="cijfer">${duur(r.sec)}</b><span>${[r.t0 != null && `Aankomst rond ${uur(r.t0 + r.sec)}`, r.bussen && `${r.bussen} ${r.bussen === 1 ? 'bus' : 'bussen'}`, r.loop > 70 && meters(r.loop).replace(' ', '\u00a0') + '\u00a0lopen', (!r.dorp || r.liften) && `${r.liften} ${r.liften === 1 ? 'lift' : 'liften'}`, (!r.dorp || r.m > 50) && meters(r.m) + ' piste'].filter(Boolean).join(' · ')}</span></div><button class="k hoofd" data-do="routestart">${icoon('gps')}Start</button></div>
      <div class="kleurbalk">${r.stappen.map(x => `<i class="${x.s === SOORT.LIFT ? 'lift' : ''}" style="flex:${(x.sec / tot * 100).toFixed(1)};--k:${x.s === SOORT.PISTE ? KLEUR[typeof x.ref === 'number' ? kleurVan(D.pd.pistes[x.ref]) : 'geen'] : '#c7c7cc'}"></i>`).join('')}</div>
      ${let_(true)}${haast ? uiterst : ''}
      <ol class="groep">${r.stappen.map((x, i) => stapRij(x, i, r.t0)).join('')}</ol>
      ${S.binnen === false || S.dorp === 'morgen' ? '' : `<div class="kn"><button class="k vliegop" data-do="kijk:r">${icoon('uitzicht')}Kijk waar je heen moet</button></div>`}${vlucht?.knop('r') || ''}
      ${haast ? '' : uiterst}${let_(false)}
      ${routeModus() === 'niets' && berg ? tip(`${GB.stand ? 'Er is geen stand van vandaag' : 'Voor dit gebied is er geen live stand'}, dus de kaart weet niet wat er open is. Kijk op de borden.`, '', 'let') : ''}
      ${r.bussen ? `<p class="bij na">Bustijden: ${[...new Set(r.stappen.filter(x => x.bus).map(x => { const b = net.bus.bronnen[x.bus.bron]; return `${esc(b.naam)}, winter ${b.seizoen}`; }))].join(' en ')}. Dit is de dienstregeling, niet waar de bus nu rijdt.</p>` : ''}${berg ? `<p class="bij na">${samen.tempoTekst()} ${rijen?.zin(r) || ''}</p>` : ''}${sneeuw?.route(r) || ''}${cams?.route(r) || ''}${snel}${keuzes}`;
    tekenRoute(r); if (vlieg) setTimeout(() => pas(r.lijn, 15), 30);
  } else h += snel + tip('Kies waar je heen wilt. De kaart zoekt pistes en liften die op elkaar aansluiten.', 'kalm', 'info') + keuzes;
  toon(h, { id: 'route' });
  if (!r || r.geen) tekenRoute(null);
  $('.keuzes', inhoud)?.addEventListener('toggle', e => { S.opties = e.target.open; });
}
function tekenRoute(r) {
  onderweg?.uit(!r); samen?.afspreken.uit();
  zetKeuze(map, []);
  tekenStappen(map, D, r ? r.stappen : []);
  merk(r ? [{ ll: r.lijn[0], n: '', k: '#34c759' }, { ll: r.lijn.at(-1), n: R.naar.naam, k: '#ff3b30' }, ...busMerken(r.stappen)] : []);
  document.body.classList.toggle('heeft-route', !!r);
}
function zetRoute(k, p, wensen) { if (k === 'naar' && !wensen) wens?.terug(); R[k] = p; S.wanneer = null; bewaar('route', { ...R, van: R.van?.t === 'gps' ? R.van : R.van }); if (k === 'naar' && !R.van) { R.van = { t: 'gps', naam: 'Mijn plek' }; startGps(true); } toonRoute(); }

// ---------- open
const TYPEK = { green: 'groen', blue: 'blauw', red: 'rood', black: 'zwart', yellow: 'zwart' };
const openMeer = () => { const l = (rondjes?.knop() || '') + (sterren?.deur() || ''); return l.replace('</div><div class="groep">', ''); }; // Beste rondjes en Jouw sterren, samen in een vak
function toonOpen() {
  tabAan('open'); const d = stand.data;
  if (!GB.stand) return toon(`<h2>Open</h2>${leegte('open', 'Geen live stand', `Voor ${esc(GB.naam)} weet de kaart niet wat er open of dicht is. Kijk op de borden${GB.site ? ' of op de officiële site' : ''}.`)}${GB.site ? `<div class="kn"><a class="k hoofd" href="${esc(GB.site)}" target="_blank" rel="noopener">Officiële site</a></div>` : ''}${openMeer()}`, { id: 'open', vol: true });
  if (!d) return toon(`<h2>Open</h2>${leegte('open', 'Nog geen stand', 'Daar is een keer internet voor nodig.')}<div class="kn"><button class="k hoofd" data-do="ververs">Probeer opnieuw</button></div>${openMeer()}`, { id: 'open', vol: true });
  const oud = !stand.vanVandaag, laat = avond(), k = S.openKeuze;
  const rijen = i => {
    const [key, naam, kl, , s0, van, tot] = i, c = D.kop[key]; let s = s0, id = c ? (c.p ? 'p:' + c.p[0] : 'l:' + c.l[0]) : null;
    if (s === 'o' && tot && nuSec() / 60 > +tot.slice(0, 2) * 60 + +tot.slice(3)) s = 'd';
    const was = laat && (d.d?.k || []).includes(key); if (laat) s = was ? 'o' : 'd';
    const teken = k === 'p' ? bord(TYPEK[kl] || 'geen') : vak(k === 'v' ? 'wissel' : c?.l ? D.liften[c.l[0]].soort : 'stoeltjeslift');
    const m = `${teken}<span class="m"><b>${esc(naam)}</b>${k !== 'p' && van ? `<small class="cijfer">${van}${tot ? '–' + tot : ''}</small>` : ''}${c?.p ? sterren?.klein(c.p[0]) || '' : ''}</span><span class="r">${oud ? st(null, 'Onbekend') : laat && k !== 'v' ? st(was ? 'o' : 'd', was ? 'Was open' : 'Was dicht') : st(s0 === 'w' && laat ? 'd' : s)}</span>`;
    return id ? `<button class="rij" data-do="open:${id}">${m}</button>` : `<div class="rij stil">${m}</div>`;
  };
  const stn = Object.entries(d.s).map(([slug, v]) => ({ slug, ...v, l: v.i.filter(i => i[3] === k) })).filter(v => v.l.length);
  const rang = v => { const i = VOLG.findIndex(n => v.n === n); return i < 0 ? 4.5 : i; };
  stn.sort((a, b) => rang(a) - rang(b));
  const isOpen = i => stand.isOpen(i, laat), alles = Object.values(d.s).flatMap(v => v.i), [po, pn] = stand.tel('p', laat), [lo, ln] = stand.tel('l', laat);
  const ring = (o, n, t) => `<div class="ring"><svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="23"/>${o ? `<circle cx="27" cy="27" r="23" stroke-dasharray="${(o / n * 144.5).toFixed(1)} 200"/>` : ''}</svg><div><b>${o}</b><span>van ${n} ${t}</span></div></div>`;
  toon(`<h2>${laat ? 'Vandaag open' : oud ? 'Pistes en liften' : 'Nu open'}</h2><p class="bij na">${versheid(d.t)[0].toUpperCase() + versheid(d.t).slice(1)}, van de officiële sites.${laat ? ' De liften staan nu stil.' : ''}${stand.fout ? ' Verversen lukt nu niet.' : ''}</p>
    ${oud ? tip(`Deze stand is niet van vandaag. Daarom staat er geen open of dicht bij.${Date.now() - new Date(d.t) > 40 * 36e5 && navigator.onLine ? ' Er komt geen nieuwe stand meer binnen, kijk dus op de borden of op de officiële site.' : ''}`, 'rood') : `<div class="ringen">${ring(lo, ln, 'liften')}${ring(po, pn, 'pistes')}</div>`}${openMeer()}
    ${seg([['l', 'Liften'], ['p', 'Pistes'], ...(alles.some(i => i[3] === 'v') ? [['v', 'Verbindingen']] : [])].map(([a, b]) => ['ok:' + a, b, k === a]))}
    <div class="groep">${stn.map((v, n) => { const o = v.l.filter(isOpen).length; return `<details ${S.openSt === v.slug || (!S.openSt && n === 0) ? 'open' : ''} data-st="${v.slug}"><summary class="rij"><span class="m"><b>${esc(v.n)}</b><small>${oud ? v.l.length : `${o} van ${v.l.length} ${laat && k !== 'v' ? 'waren open' : 'open'}`}${dag(new Date(v.t)) === dag(new Date(d.t)) && v.t !== d.t ? ', van ' + klok(new Date(v.t)) : ''}</small></span>${oud ? '' : `<span class="meter"><i style="width:${o / v.l.length * 100}%"></i></span>`}</summary>${S.openSt === v.slug || (!S.openSt && n === 0) ? v.l.map(rijen).join('') : ''}</details>`; }).join('')}</div>
    <div class="kn twee"><button class="k" data-do="ververs">Ververs</button><a class="k" href="${esc(GB.site)}" target="_blank" rel="noopener">Officiële site</a></div>`, { id: 'open', vol: true });
  // de rijen van de dichte dorpen: vlak na het eerste beeld, een dorp per keer, of meteen als je er een opentikt
  const leeg = [], vulIn = e => { const i = leeg.indexOf(e); if (i < 0) return; leeg.splice(i, 1); e.insertAdjacentHTML('beforeend', stn.find(v => v.slug === e.dataset.st).l.map(rijen).join('')); }, verder = () => { if (!leeg.length || !leeg[0].isConnected) return; vulIn(leeg[0]); setTimeout(verder); };
  inhoud.querySelectorAll('details').forEach(e => { if (!e.open) { leeg.push(e); e.firstElementChild.addEventListener('click', () => vulIn(e)); } e.addEventListener('toggle', () => { if (e.open) { vulIn(e); S.openSt = e.dataset.st; } }); }); naBeeld(verder);
}

// ---------- eten
function toonEten() {
  tabAan('eten'); const h = herkomst(), eerst = B.open && bladOp === 'eten' ? 40 : Math.ceil(innerHeight / 58) + 1; // staat hij al open, dan meteen alles: anders verspringt de plek waar je was
  const l = D.plekken.map((q, i) => ({ q, i, d: afstand(q.ll, h) })).filter(x => x.q.c === 'eten' && !x.q.weg && (!S.etenPiste || x.q.piste) && zon.eten.mag(x.i)).sort((a, b) => a.d - b.d).slice(0, 40);
  const rij = ({ q, i, d }) => `<button class="rij" data-do="open:q:${i}">${vak('eten')}<span class="m"><b>${esc(q.n)}</b><small>${esc(q.s)} · ${getal(q.h)} m</small>${zon.eten.regel(i)}</span><span class="r cijfer">${meters(d)}</span></button>`;
  toon(`<h2>Eten en drinken</h2><p class="bij">Dichtstbij eerst, ${S.gps ? 'vanaf jouw plek' : 'vanaf het midden van de kaart'}, hemelsbreed.</p>
    ${seg([['ep:1', 'Op de berg', S.etenPiste], ['ep:0', 'Ook in de dorpen', !S.etenPiste]])}
    <div class="dagen">${zon.eten.knop()}<button class="opt ico" data-do="zoekop:wc">${icoon('wc')}Wc dichtbij</button><button class="opt ico" data-do="zoekop:winkel">${icoon('winkel')}Winkels</button><button class="opt ico" data-do="zoekop:hulp">${icoon('hulp')}Hulppost</button></div>
    ${zon.eten.noot()}<div class="groep">${!l.length ? zon.eten.leeg() : ''}${l.slice(0, eerst).map(rij).join('')}</div>
    <p class="bij na">Namen en tijden komen vooral van OpenStreetMap. Of een zaak vandaag open is, weet de kaart niet.</p>`, { id: 'eten', vol: true });
  const lijst = $('.groep', inhoud); if (l.length > eerst) naBeeld(() => { if (lijst.isConnected) lijst.insertAdjacentHTML('beforeend', l.slice(eerst).map(rij).join('')); });
}

// ---------- het weerbericht; het blad Weer staat in weerscherm.js
async function haalWeer() {
  if (Date.now() - (haalWeer.t || 0) < 15000 || S.weer?.d?.[0].h.cloud_cover && Date.now() - S.weer.t < 20 * 60000) return; haalWeer.t = Date.now(); // bij het openen vragen de kaart en Vandaag er tegelijk om
  try {
    const wp = i => GB.weer.map(q => q[i]).join(','), u = `https://api.open-meteo.com/v1/forecast?latitude=${wp(1)}&longitude=${wp(0)}&elevation=${wp(2)}&hourly=temperature_2m,snowfall,rain,weather_code,wind_gusts_10m,cloud_cover&past_days=2&daily=snowfall_sum,temperature_2m_min,temperature_2m_max,weather_code,wind_gusts_10m_max&timezone=Europe%2FParis&forecast_days=4`;
    const r = await fetch(u); if (!r.ok) return; const j = await r.json();
    if (Array.isArray(j) && j.length === 2) { S.weer = { t: Date.now(), d: j.map(x => ({ h: x.hourly, d: x.daily })) }; bewaar('weer', S.weer); }
  } catch { /* geen net: laatste verwachting blijft staan */ } finally { haalWeer.t = 0; }
}

// ---------- filters en over
// ---------- satelliet: online stukje voor stukje, of in een keer op je telefoon
// F.sat: false is de winterkaart, true de luchtfoto uit de zomer, 'winter' de winterfoto. Elk zijn eigen bestand
const FOTO = { zomer: { pak: 'satelliet', p: SATELLIET, naam: 'De satellietkaart' }, winter: { pak: 'winterfoto', p: WINTERFOTO, naam: 'De winterfoto' } }, fotoKlaar = {}, welke = () => F.sat === 'winter' ? 'winter' : 'zomer';
const satUit = v => v === 'winter' && GB.winterfoto ? 'winter' : v === '1' && !!GB.satelliet;
async function satPak(w) { const { pak, p } = FOTO[w]; if (fotoKlaar[w]) return; if (VAST) { zetPak(pak, p.u, await (await fetch(p.u)).blob()); fotoKlaar[w] = true; return; } const r = 'caches' in window && await (await caches.open(OPSLAG)).match(p.u); fotoKlaar[w] = !!r; zetPak(pak, p.u, r ? await r.blob() : undefined); }
function satNiet(w) { F.sat = false; melding(FOTO[w].naam + ' staat nog niet op je telefoon. Daar is een keer internet voor nodig.'); }
async function zetSat(aan) {
  if (aan === 'winter' && !GB.winterfoto) aan = F.sat = !!GB.satelliet; const w = aan === 'winter' ? 'winter' : 'zomer', wil = F.sat;
  if (aan) { await satPak(w); if (F.sat !== wil) return; /* intussen iets anders gekozen */ if (!fotoKlaar[w] && !navigator.onLine) { satNiet(w); aan = false; } else if (!fotoKlaar[w]) leesbaar(FOTO[w].pak).then(ok => { if (ok || fotoKlaar[w] || F.sat !== wil) return; satNiet(w); zetSat(false); if (bladOp === 'filter') toonFilter(); }); }
  zetSatelliet(map, aan); document.body.classList.toggle('sat', !!aan); $('#bron').textContent = aan ? '© OpenStreetMap, ' + (w === 'winter' ? 'Copernicus, ' : '') + GB.bron.kort : '© OpenStreetMap'; jacht?.verf();
}
const fotoDagen = () => { const l = (GB.winterfoto?.dagen || []).map(d => new Date(d + 'T12:00').toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })); return l.length > 1 ? l.slice(0, -1).join(', ') + ' en ' + l.at(-1) : l[0] || ''; };
function satRegel() {
  const w = welke(), { p } = FOTO[w], n = S.satLaad?.[w];
  return `<p class="bij na">${w === 'winter' ? `Echte satellietbeelden van ${fotoDagen()} samen, met de fijne lijnen uit de zomerfoto. Het is dus niet de sneeuw van vandaag.` : `Zomerfoto's, dus zonder sneeuw.${GB.winterfoto ? ' Kies Winterfoto voor witte bergen.' : ''}`}</p>${VAST || fotoKlaar[w] ? '' : `<div class="groep"><button class="rij" data-do="satop"><span class="bord vk" style="--k:#0071e3">${icoon('offline')}</span><span class="m"><b>${n != null ? `Opslaan ${n}%` : 'Bewaar op je telefoon'}</b><small>${Math.round(p.b / 1e6)} MB, dan werkt hij ook zonder internet</small></span></button></div>`}`;
}
async function satOp() {
  const w = welke(), { pak, p, naam } = FOTO[w], laad = S.satLaad ||= {}; if (laad[w] != null) return; laad[w] = 0; toonFilter(); let vorig = 0;
  try { const b = await haalPak(p, l => { const n = Math.min(99, Math.round(l / p.b * 100)); if (n >= vorig + 5) { vorig = laad[w] = n; if (bladOp === 'filter') toonFilter(); } }); await (await caches.open(OPSLAG)).put(p.u, new Response(b, { headers: { 'content-type': 'application/octet-stream', 'content-length': String(p.b) } })); zetPak(pak, p.u, b); fotoKlaar[w] = true; melding(naam + ' staat op je telefoon.'); } catch { melding('Opslaan lukte niet. Probeer het met beter internet nog eens.'); }
  laad[w] = null; if (bladOp === 'filter') toonFilter();
}
function toonFilter() {
  toon(`<h2>Kaartlagen</h2>
    ${GB.satelliet || GB.winterfoto ? seg([['sat:0', 'Winterkaart', !F.sat], ...(GB.winterfoto ? [['sat:winter', 'Winterfoto', F.sat === 'winter']] : []), ...(GB.satelliet ? [['sat:1', 'Satelliet', !!F.sat && F.sat !== 'winter']] : [])]) : ''}
    ${F.sat ? satRegel() : isDonker() ? `<div class="groep">${schakel('witkaart', witKaart(), 'Witte kaart', { uitleg: 'Witte sneeuw, ook als de app donker is' })}</div>` : ''}
    <h3 class="kopje">Zo zien de pistes eruit</h3>${stijlRij()}${vulStand().vanVandaag && stand.data ? lijnUitleg(map.nacht_) : ''}
    <div class="groep kl">${Object.keys(F0.kleur).map(k => `<button data-do="fk:${k}" aria-pressed="${F.kleur[k]}"><i style="--k:${KLEUR[k]}">${icoon('vink')}</i>${KLEURNAAM[k]}</button>`).join('')}</div>
    <div class="groep">${GB.stand ? schakel('f:alleenOpen', F.alleenOpen, 'Alleen wat open is', { uitleg: stand.vanVandaag ? 'Verbergt wat volgens de stand dicht is' : 'Werkt pas met een stand van vandaag' }) : ''}${schakel('f:vlak', F.vlak, 'Vlakke stukken', { uitleg: 'Oranje: hier valt een snowboard stil' })}${schakel('f:geenSleep', F.geenSleep, 'Sleepliften verbergen')}${schakel('f:vorm', F.vorm, 'Vorm per kleur', { uitleg: 'Rondje groen, vierkant blauw, driehoek rood, ruit zwart' })}</div>
    ${rijen?.laagRij() ? `<div class="groep">${rijen.laagRij()}</div>` : ''}
    <div class="groep">${fotos?.laagRij() || ''}${jacht?.laagRij() || ''}${zon?.laagRij() || ''}${mist?.laagRij() || ''}${sneeuw?.laagRij() || ''}${cams?.laagRij() || ''}</div>
    ${buslijnen?.laagRij() || ''}
    <h3 class="kopje">Plekken</h3><div class="groep">${Object.keys(F0.plek).map(k => schakel('fp:' + k, F.plek[k], PLEKNAAM[k], { teken: vak(k) })).join('')}</div>
    <div class="groep"><button class="rij pijl" data-do="instellingen"><span class="bord vk" style="--k:#8e8e93">${icoon('tandwiel')}</span><span class="m"><b>Instellingen</b><small>Donker, grotere letters en updates</small></span></button></div>`, { id: 'filter' });
  const rij = $('.stijlen'), k = rij?.querySelector('[aria-pressed=true]'); if (k) rij.scrollLeft = k.offsetLeft - (rij.clientWidth - k.offsetWidth) / 2;
}
let instal = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); instal = e; if (['over', 'instellingen'].includes(bladOp)) overVers(); });
// je dag, je route of je plan loopt: dan houdt Harry zijn mond en gaat Vandaag niet vanzelf open
const bezigOpBerg = () => spoorAan() || onderweg.loopt() || haal('loop', null)?.dag === dag(new Date());
let eersteKeer = false; // wie de kaart voor het eerst opent ziet bovenaan wat hij kan
function toonOver(eerst) {
  if (eerst || bladOp !== 'over') eersteKeer = eerst === true; haalApk();
  const los = APP || matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad/.test(navigator.userAgent);
  const uitleg = [['punt', 'Tik op een piste, lift of plek voor details.'], ['plus', 'Hou je vinger op de kaart om een punt te kiezen.'], ['wissel2', 'Draai en kantel met twee vingers.'], ['klok', 'Zonder internet zie je de laatste stand, met de tijd erbij.']];
  const borden = tip('Deze kaart vervangt de borden en de pistedienst niet. Een dicht bord is dicht, ook als de kaart open zegt. Pistes en vlakke stukken kunnen in het echt anders liggen.', 'rood');
  toon(`<div class="over">${eersteKeer ? '' : '<img src="iconen/icoon-192.png" alt="">'}<h2>Pistekaart</h2><p>${esc(GB.naam)}</p></div>
    ${eersteKeer ? nieuw.welkom() + borden : ''}
    ${S.gps ? '' : `<div class="kn"><button class="k ${eersteKeer ? '' : 'hoofd'}" data-do="stip">Laat zien waar ik ben</button></div><p class="bij na">Je ziet jezelf dan als blauwe stip, ook zonder internet. ${samen.inGroep() ? 'Je groep ziet je plek alleen als je dat bij Groep aanzet.' : 'Je plek blijft op je telefoon.'}</p>`}
    ${!eersteKeer ? '' : S.offline || S.heel && (APP || heeftSchil()) ? tip(APP ? 'De hele kaart zit in de app en werkt zonder internet. Met internet ververst hij de stand en het weer.' : 'De hele kaart staat op je telefoon en opent ook zonder internet.', '', 'vink').replace('class="ic', 'style="color:var(--open)" class="ic') : S.nooit ? tip('Deze browser laat de kaart niets bewaren, dus zonder internet opent hij niet. Zet cookies aan, of open hem in Safari of Chrome.', 'kalm', 'offline') : S.vol ? tip(`Er is te weinig ruimte om de kaart te bewaren. Maak ongeveer ${Math.ceil(Object.values(PAKKEN).reduce((a, p) => a + p.b, 0) / 1e6) + 5} MB vrij, anders werkt hij niet zonder internet.`, 'kalm', 'offline') + '<div class="kn"><button class="k" data-do="opslaan">Probeer opnieuw</button></div>' : tip(`Nog aan het opslaan${S.laad ? ` (${S.laad}%)` : ''}. Hou de kaart open met internet tot dit klaar is.`, 'kalm', 'offline')}
    ${eersteKeer ? '' : borden}
    ${eersteKeer && gebieden.rij() ? `<div class="groep">${gebieden.rij()}</div>` : ''}
    ${los ? '' : `<h3 class="kopje">Zet hem op je beginscherm</h3><div class="groep rust">${ios ? 'Open de kaart in Safari, tik op het deelknopje en kies "Zet op beginscherm". Open hem daarna een keer vanaf het beginscherm met internet, want de iPhone bewaart die versie apart.' : 'Tik in Chrome op de drie puntjes en kies "Toevoegen aan startscherm" of "App installeren".'}</div>${instal ? '<div class="kn"><button class="k hoofd" data-do="instal">Zet op beginscherm</button></div>' : ''}${eersteKeer && S.apk && /Android/.test(navigator.userAgent) ? `<div class="groep"><a class="rij pijl" href="${APK}"><span class="bord vk" style="--k:#2a9d4a">${icoon('offline')}</span><span class="m"><b>Android-app</b><small>Downloaden${S.apk > 1e6 ? `, ${Math.round(S.apk / 1e6)} MB` : ''}. Daarna werkt hij zichzelf bij</small></span></a></div>` : ''}`}
    <h3 class="kopje">Zo werkt het</h3><div class="groep">${uitleg.map(([i, t]) => `<div class="rij stil"><span class="bord vk" style="--k:#8e8e93">${icoon(i)}</span><span class="m" style="font-size:calc(15px * var(--g));line-height:1.35">${t}</span></div>`).join('')}</div>
    <h3 class="kopje">Bronnen</h3><p class="tekst bij">Pistes, liften en plekken: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap-bijdragers</a> (ODbL), basiskaart via Protomaps. Hoogtes: ${GB.bron.hoogte}.${GB.satelliet ? ` Satelliet: ${GB.bron.foto}.` : ''}${GB.winterfoto ? ` Winterfoto: bevat bewerkte Copernicus Sentinel-gegevens (${GB.winterfoto.dagen.map(d => d.slice(0, 4)).sort().join(' en ')}).` : ''}${GB.stand ? ` ${GB.stand.odh ? 'Stand' : 'Stand en sneeuw'}: ${GB.stand.bronnen}.` : ''}${net?.bus ? ` Dienstregelingen: ${net.bus.bronnen.map(b => `<a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.wie)}</a>${/^alleen|bronvermelding/.test(b.licentie) ? '' : ` (${esc(b.licentie)})`}`).join(', ')}. Haltes en straten: OpenStreetMap.` : ''} Weer: Open-Meteo. Kaartsoftware: MapLibre. Letter: Inter. Dit is geen officiële kaart van ${esc(GB.naam)}. <a href="privacy.html" target="_blank" rel="noopener">Privacy</a>.</p>`, { id: 'over' });
}

// ---------- gps
let ikM = null, wacht = null, getekend = null, nauwLeeg = true, gpsRust = false;
// niet in beeld: gps uit, behalve als de browser je dag bijhoudt. De app houdt je dag zelf bij, los van dit scherm
function gpsZuinig() {
  if (document.hidden) { if (wacht != null && (APP || !Spoor.buf)) { navigator.geolocation.clearWatch(wacht); wacht = null; gpsRust = true; } }
  else if (gpsRust) { gpsRust = false; startGps(true, true); }
}
// sommige telefoons zwijgen nadat de kaart even weg was, of zolang je stilstaat: na 45 seconden vragen we het opnieuw
let gewekt = 0; function gpsWek() { if (wacht == null || document.hidden || Date.now() - Math.max(S.gps?.t || 0, gewekt) < 45000) return; gewekt = Date.now(); navigator.geolocation.clearWatch(wacht); wacht = null; startGps(true, true); }
// 'zelf' = de kaart start hem zelf bij het openen: dan geen uitleg in beeld als het niet mag
function startGps(stil, zelf) {
  if (!('geolocation' in navigator)) return melding('Deze telefoon geeft geen plek door.');
  if (!stil) { S.volg = true; $('#kgps').setAttribute('aria-pressed', 'true'); }
  if (!zelf) kompasAan();
  if (wacht != null) { if (S.gps && !stil) naarMij(); return; }
  wacht = navigator.geolocation.watchPosition(p => {
    const eerste = !S.gps, x = p.coords.longitude, y = p.coords.latitude; S.binnen = inKader([x, y]); S.gps = { ll: [p.coords.longitude, p.coords.latitude], acc: p.coords.accuracy, t: gpsTijd(p), h: S.gps && afstand(S.gps.ll, [x, y]) < 30 ? S.gps.h : undefined };
    S.gps.v = p.coords.speed; if (p.coords.heading != null && p.coords.speed > 1.5) S.koers = p.coords.heading;
    vallen?.gps(p); Spoor.gaten?.meting(gpsTijd(p));
    spoorPunt(p); samen.opGps(); onderweg.opGps(); oudeStip(); if (eerste) bewaar('gps', true); if (zak?.aan()) { tekenLater = [eerste || !!tekenLater?.[0]]; return; } toonGps(eerste);
  }, e => {
    if (e.code === 1) { navigator.geolocation.clearWatch(wacht); wacht = null; S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); if (zelf) bewaar('gps', false); else melding('De kaart mag je plek niet zien. Zet locatie aan ' + (APP ? 'voor Pistekaart in de instellingen van je telefoon.' : 'voor deze site in de instellingen van je browser.'), null, null, 7000); } else if (!S.gps && !zelf) melding('Nog geen gps. Buiten lukt het meestal binnen een minuut.');
  }, { enableHighAccuracy: true, maximumAge: 4000, timeout: 30000 });
}
// je stip, je nauwkeurigheid en het volgen. In de zakstand gebeurt dit niet, en daarna een keer
let tekenLater = null;
function toonGps(eerste) {
  if (!eerste && getekend && Date.now() - getekend.t < 15000 && afstand(getekend.ll, S.gps.ll) < 4 && Math.abs(getekend.acc - S.gps.acc) < 15) return; getekend = { ...S.gps, t: Date.now() };
  if (!ikM) { const e = document.createElement('div'); e.className = 'ik'; e.innerHTML = '<div class="h" hidden></div><div class="r"></div>'; ikM = new ml.Marker({ element: e, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(S.gps.ll).addTo(map); }
  ikM.setLngLat(S.gps.ll); draaiIk(); tekenNauw(); oudeStip();
  if (!S.binnen) { if (eerste && !gebieden.buiten(S.gps.ll)) melding('Je bent buiten het gebied van deze kaart.'); S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); } else if (S.volg && (eerste || naastMidden())) naarMij(eerste);
  plekbalk().then(() => { if (eerste) { huisCheck(); eetChip(); } }); if (bladOp === 'route' && (eerste && R.naar?.t === 'gps' && !R.naar.ll || R.van?.t === 'gps' && (eerste || S.res?.acc > 100 && S.gps.acc < S.res.acc / 3))) toonRoute();
}
// een enkele telefoon geeft een onmogelijke tijd mee; dan telt het moment dat de meting binnenkomt
const gpsTijd = p => Math.abs(Date.now() - p.timestamp) < 600000 ? p.timestamp : Date.now();
let kompasOp = false;
function kompasAan() { // een iPhone geeft het kompas alleen na een tik
  if (kompasOp) return; const kompas = e => { const a = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (a == null) return; const k = a + (screen.orientation?.angle || 0); if (S.koers != null && Math.abs((k - S.koers + 540) % 360 - 180) < 3) return; S.koers = k; draaiIk(); };
  if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then(r => { if (r === 'granted') { kompasOp = true; addEventListener('deviceorientation', kompas); } }).catch(() => {});
  else { kompasOp = true; addEventListener('deviceorientationabsolute', kompas); }
}
// blauwe schijf: zo groot als de gps onzeker is. De stip wordt grijs als de laatste meting ouder is dan een minuut
function tekenNauw() {
  const { ll, acc } = S.gps, c = []; if (acc > 15 && acc < 3000) for (let i = 0; i <= 48; i++) { const h = i / 48 * 2 * Math.PI; c.push([ll[0] + Math.cos(h) * acc / 77200, ll[1] + Math.sin(h) * acc / 111200]); }
  if (!c.length && nauwLeeg) return; nauwLeeg = !c.length; map.getSource('nauw').setData(fc(c.length ? [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [c] } }] : []));
}
function oudeStip() { if (ikM) ikM.getElement().classList.toggle('oud', Date.now() - S.gps.t > 60000); }
async function gpsBijStart() {
  let mag = null; try { mag = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch { /* oudere iPhone */ }
  if (mag === 'denied') return; if (APP || mag === 'granted' || haal('gps', false)) startGps(S.gedeeld, true);
}
function draaiIk() { if (!ikM || S.koers == null || zak?.aan()) return; ikM.setRotation(S.koers); $('.h', ikM.getElement()).hidden = false; }
// volgen: de kaart schuift pas mee als je stip merkbaar uit het midden is. Elke meting schuiven is steeds een halve seconde tekenen, ook als je stilstaat of in de lift zit: dat was verreweg het meeste werk van een open kaart
function naastMidden() { const p = map.project(S.gps.ll), k = map.getContainer(); return map.getZoom() < 13.4 || Math.hypot(p.x - k.clientWidth / 2, p.y - k.clientHeight / 2) > 24; }
function naarMij(eerst) { map.easeTo({ center: S.gps.ll, zoom: eerst || map.getZoom() < 13.4 ? 14.3 : map.getZoom(), duration: 500, padding: { top: 0, left: 0, right: 0, bottom: 0 } }); }
async function plekbalk() {
  const b = $('#plekbalk'); if (!S.gps) { b.hidden = true; return; }
  const g = S.gps, p = net.bijPiste(g.ll, 60), h = await hoogte(g.ll), q = p && D.pd.pistes[p.p];
  if (h) g.h = h; const vaag = g.acc > 300; // dan zeggen piste en hoogte niets
  b.innerHTML = vaag ? `<b>Je plek is nog niet nauwkeurig</b><small>Op ${meters(g.acc)} na. Buiten wordt het beter</small>` : `<b>${q ? `<i style="background:${KLEUR[kleurVan(q)]}"></i>` : ''}${q ? esc(pnaam(q)) : 'Niet op een piste'}</b><small class="cijfer">${[h && getal(h) + ' m', g.v > 1 ? kmu(g.v) : `op ${meters(g.acc)} nauwkeurig`].filter(Boolean).join(' · ')}</small>`; b.hidden = false; document.body.classList.add('met-plek');
}

// ---------- mijn dag: afdalingen, meters en snelheid. Alles blijft op de telefoon.
const Spoor = { toppen: new Toppen(), dag: dag(new Date()), nu: dag(new Date()), buf: null, gaten: null, zoekers: null, gewist: {} };
const dagTab = () => { const a = spoorAan(), b = $('#tabdag'); b.classList.toggle('bezig', a); b.setAttribute('aria-label', a ? 'Mijn dag, loopt nu' : 'Mijn dag'); vallen?.loopt(a); };
const spoorAan = () => APP ? window.PistekaartApp.spoorAan() : !!Spoor.buf;
const spoorTekst = d => APP ? window.PistekaartApp.spoorLees(d) : haal('spoor.' + d, '');
const spoorHier = d => { const t = spoorTekst(d); return dagGebieden(d).length > 1 ? t.split('\n').filter(r => { const q = r.split(','); return !r || inKader([+q[1], +q[2]]); }).join('\n') : t; }; // alleen het stuk in dit gebied
function spoorPunt(p) { // alleen in de browser; de app schrijft zelf, ook met het scherm uit
  if (!Spoor.buf || APP) return; if (spoorKlaar()) return spoorUit(); const c = p.coords, t = Math.round(gpsTijd(p) / 1000); if (!Spoor.toppen.mag(t, c.speed)) return;
  Spoor.buf.push([t, c.longitude.toFixed(6), c.latitude.toFixed(6), Math.round(c.accuracy), c.speed == null ? -1 : c.speed.toFixed(1), Math.round(c.altitude || 0)].join(','));
  if (Spoor.buf.length >= 5) spoorSchrijf();
}
function spoorSchrijf() { // past het niet meer, dan blijven de punten in het geheugen en zeggen we het een keer
  if (!Spoor.buf?.length) return; const k = 'spoor.' + dag(new Date()); if (bewaar(k, haal(k, '') + Spoor.buf.join('\n') + '\n')) { Spoor.buf = []; return; }
  if (!Spoor.vol) { Spoor.vol = true; melding('De opslag van je browser is vol, dus Mijn dag kan niets meer bewaren. Wis een oude dag bij Alle dagen, en maak eerst een kopie.', null, null, 15000); }
}
// begonnen voor 19:00 stopt om 19:00, later begonnen om middernacht
const spoorKlaar = () => { const l = haal('loopt', null); return !l || l.dag !== dag(new Date()) || !l.laat && nuSec() >= 19 * 3600; };
// in de browser: het scherm aanhouden, en zeggen als dat niet (meer) lukt. Het alarm bij een val en je plek delen lopen ook alleen dan door
const wakker = maakWakker({ nodig: () => !!Spoor.buf, bij: s => { zak?.toon(); schermTip(); if (s === 'weg' && !zak?.aan() && !Spoor.gezegd) { Spoor.gezegd = true; melding(schermTekst(s, navigator.userAgent), null, null, 12000); } } }), schermAan = () => wakker.vraag();
const schermTip = () => { const e = $('#dagscherm'), s = Spoor.buf && schermTekst(wakker.stand, navigator.userAgent); if (e) e.innerHTML = s ? tip(s) : ''; };
// terug in beeld: de browser stond stil, dus zeg hoeveel er ontbreekt
function spoorTerug() { if (!Spoor.buf || !Spoor.weg) return; const s = Spoor.gaten.tussen(Spoor.weg, Date.now()); Spoor.weg = 0; if (s.gemist && !zak?.aan()) melding(gemistTekst(s), null, null, 9000); }
if (!APP) document.addEventListener('click', () => { if (Spoor.buf && wakker.stand !== 'aan') schermAan(); }, true); // een iPhone geeft het scherm na het openen pas vrij na een tik
function spoorUit() { spoorSchrijf(); Spoor.buf = null; Spoor.gaten?.stop(Date.now()); wakker.los(); bewaar('loopt', null); zak?.toon(); dagTab(); if (bladOp === 'dag') toonDag(); }
// na opnieuw openen: de gaten uit wat er al staat, en de tijd dat de kaart dicht was
function gatenVan(van) {
  const nu = Date.now(), t = spoorTekst(dag(new Date())).split('\n').map(r => +r.split(',')[0] * 1000).filter(x => x > (van || 1) && x <= nu), g = new Gaten(van || t.at(-1) || nu);
  if (van) t.forEach(x => g.meting(x)); g.beeld(true, g.laatst); g.beeld(document.hidden, nu); return g;
}
function spoorVerder() { if (APP || !haal('loopt', null)) return; if (spoorKlaar()) return bewaar('loopt', null); Spoor.buf = []; Spoor.gaten = gatenVan(haal('loopt', {}).van); Spoor.weg = Spoor.gaten.laatst; { const t = () => { if ($('#vraag')) setTimeout(t, 1000); else if ($('#melding').hidden) spoorTerug(); }; setTimeout(t, 1500); }; startGps(true, true); schermAan(); dagTab(); }
async function spoorZet(aan) {
  if (aan && bijwerken.sluitZo()) return window.spoorMelding('bijwerken'); // Android sluit de app zo, en dan stopt je dag mee
  Spoor.vanaf = aan ? Date.now() / 1000 : 0; const el = aan && dagElders(dag(new Date())); if (el) { dagErbij(dag(new Date()), bewaar); melding(`Vandaag reed je ook in ${el.naam}. Hier zie je alleen wat je in ${GB.naam} rijdt.`, null, null, 9000); } else if (aan) dagMerk(dag(new Date()), bewaar);
  if (APP) { if (aan) window.PistekaartApp.spoorStart(); else window.PistekaartApp.spoorStop(); Spoor.nee = false; for (let i = 0; i < 40 && spoorAan() !== aan && !Spoor.nee; i++) await new Promise(r => setTimeout(r, 250)); } else if (aan) { bewaar('loopt', { dag: dag(new Date()), laat: nuSec() >= 19 * 3600, van: Date.now() }); Spoor.buf = []; Spoor.gaten = new Gaten(Date.now()); Spoor.weg = 0; Spoor.gezegd = false; startGps(true); await schermAan(); } else spoorUit();
  dagTab(); Spoor.dag = dag(new Date()); toonDag(); if (APP && aan && spoorAan()) waak.vraagEens();
}
// sloot Android de app terwijl Mijn dag liep: zeg het, en vraag een keer of hij mag doorlopen
const waak = maakWaak({ A: APP ? window.PistekaartApp : null, melding, vraag, vrij: () => !document.hidden && !$('#vraag') && !$('#begin') && $('#melding').hidden, naDag: () => { dagTab(); if (bladOp === 'dag') toonDag(); }, doe: d => DOE[d]() });
// de Android-app zegt wat er met Mijn dag aan de hand is; hij kan zelf geen tekst in de kaart zetten
const SPOORTEKST = { plek: 'Mijn dag kan niet beginnen: de app mag je plek niet gebruiken. Zet Locatie aan bij Instellingen, Apps, Pistekaart, Rechten.', precies: 'Mijn dag kan niet beginnen: de app krijgt alleen ongeveer je plek. Zet Precieze locatie aan bij Instellingen, Apps, Pistekaart, Rechten.', gps: 'Locatie staat uit op je telefoon. Mijn dag gaat verder zodra je hem aanzet.', gpsaan: 'Locatie staat weer aan. Mijn dag loopt door.', melden: 'Zonder meldingen zie je het alarm niet als je telefoon op slot zit. Zet Meldingen aan bij Instellingen, Apps, Pistekaart.', mislukt: 'Mijn dag kon niet beginnen. Probeer het nog een keer.', bijwerken: 'De app werkt zich nu bij en sluit zo even. Open hem weer en start dan Mijn dag.' };
window.spoorMelding = wat => { if (wat === 'weer') { dagTab(); return waak.kijk(); } if (!Object.hasOwn(SPOORTEKST, wat)) return; if (/^(?:plek|precies|mislukt|bijwerken)$/.test(wat)) Spoor.nee = true; melding(SPOORTEKST[wat], null, null, wat === 'gpsaan' ? 4000 : 12000); };
const alleDagen = overal => { const l = APP ? window.PistekaartApp.spoorDagen().split(',').filter(Boolean) : Object.keys(localStorage).filter(k => k.startsWith('pk.spoor.')).map(k => k.slice(9)); return [...new Set([...l, ...Object.keys(haal('dagsom', {}))])].filter(d => /^\d{4}-\d\d-\d\d$/.test(d) && (overal || dagInGebied(d))).sort(); };
// de cijfers per dag voor dit gebied; reed je die dag ook ergens anders, dan staat het tweede gebied in dagdeel
const sommen = () => { const op = k => Object.entries(haal(k, {})); return Object.fromEntries([...op('dagsom').filter(([d]) => dagHier(d)), ...op('dagdeel').filter(([d]) => !dagHier(d) && dagInGebied(d))]); };
const dagNaam = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => d === dag(new Date()) ? 'Vandaag' : isNaN(new Date(d + 'T12:00')) ? d : new Intl.DateTimeFormat('nl-NL', o).format(new Date(d + 'T12:00')).replace(/^./, c => c.toUpperCase());
const kmu = v => Math.round(v * 3.6) + ' km/u';
const zoekers = () => Spoor.zoekers ||= [new Zoeker(D.pd.wegen.map(w => ({ id: w.p, c: w.c }))), new Zoeker(D.liften.map(l => ({ id: l.id, c: l.c })))];
let dagBeurt = 0; // wat het laatst gevraagd is wint: een trage dag mag niet over een andere heen komen
async function hoogtes(p, stil) { const h = []; let t0 = performance.now(); for (const q of p) { h.push(await hoogte([q[1], q[2]]) ?? (q[5] || null)); if (stil && performance.now() - t0 > 20) { await new Promise(ok => setTimeout(ok)); t0 = performance.now(); } } return h; }
// alleen de cijfers van een rij punten, zonder iets te bewaren: om twee opnames van dezelfde dag naast elkaar te leggen
async function cijfersVan(punten) { const p = schoon(punten), u = await inStukjes(verwerkStap(p, await hoogtes(p, true), D, ...zoekers())), l = u.delen.filter(x => x.soort !== 'op'); return l.length ? { af: u.afdalingen, liften: u.liften, daal: u.daal, m: u.m, top: +u.top.toFixed(1), van: Math.min(...l.map(x => x.t0)), tot: Math.max(...l.map(x => x.t1)), ...(u.delen.some(x => x.weg) && { weg: 1 }) } : null; }
async function berekenDag(d, stil, opnieuw) {
  spoorSchrijf(); const wis = Spoor.gewist[d], tekst = dagInGebied(d) ? spoorTekst(d) : '', meer = dagGebieden(d).length > 1, eerste = dagHier(d); if (!opnieuw && Spoor.klaar?.d === d && Spoor.klaar.n === tekst.length) return Spoor.klaar;
  // op de achtergrond in stukjes: na het inlezen van een hele week stond het scherm anders seconden stil
  const p = schoon(leesPunten(tekst).filter(q => !meer || inKader([q[1], q[2]]))), h = await hoogtes(p, stil);
  const u = stil ? await inStukjes(verwerkStap(p, h, D, ...zoekers())) : verwerk(p, h, D, ...zoekers()); if (Spoor.gewist[d] !== wis) return berekenDag(d, stil, opnieuw); // intussen gewist: niet terugzetten
  const af = u.delen.filter(x => x.soort === 'af'); u.lift = u.delen.filter(x => x.soort === 'lift').reduce((a, x) => a + x.t1 - x.t0, 0); u.hoog = Math.round(Math.max(0, ...h.filter(Number.isFinite))); u.lang = Math.max(0, ...af.map(x => x.m));
  const tot = (p.at(-1)?.[0] || 0) * 1000, nieuw = u.pistes.filter(i => D.pd.pistes[i].naam && !S.gereden.has(i) && gewistOp('ger', i) < tot); /* zelf uitgevinkt na die dag: niet terugzetten */ if (nieuw.length) { nieuw.forEach(i => { S.gereden.add(i); markeer('ger', i, false, undefined, tot); }); bewaar('gereden', [...S.gereden]); }
  if (eerste) vallen?.reken(d, u); // eerst: vallen in de lift tellen niet mee in het dagtotaal
  if (!eerste) { if (u.delen.length) bewaar('dagdeel', { ...haal('dagdeel', {}), [d]: { n: tekst.length, af: u.afdalingen, liften: u.liften, daal: u.daal, m: u.m, top: +u.top.toFixed(1), p: [], r: REKEN } }); tijden?.na({ d, n: tekst.length, p, u }); const r = { d, n: tekst.length, p, h, u }; if (!stil && d === Spoor.dag) Spoor.klaar = r; return r; } // de dagtotalen, de groep en de prestaties rekenen met het eerste gebied
  const som = haal('dagsom', {}), nuN = stil ? spoorTekst(d).length : 0, later = stil && nuN !== tekst.length && som[d]?.n === nuN; // intussen rekende Mijn dag al met meer metingen
  if (u.delen.length && !later) { if (gewistOp('dag', d) < tot) markeer('dag', d, false, undefined, tot); som[d] = { n: tekst.length, af: u.afdalingen, liften: u.liften, daal: u.daal, m: u.m, top: +u.top.toFixed(1), sec: u.sec, hoog: u.hoog, lang: u.lang, tp: u.tp, w: u.wachten.filter(w => w != null), p: u.pistes.slice(0, 300), g: GB.id, val: vallen?.aantal(d), r: REKEN }; bewaar('dagsom', som); if (Date.parse(dag(new Date())) - Date.parse(d) < 10 * 864e5) samen.opDag(d); }
  if (tekst.length && dagHier(d)) { const l = u.delen.filter(x => x.soort === 'lift').map(x => Math.floor(nuSec(new Date(x.t0 * 1000)) / 60)); bewaar('lifttijd', { ...haal('lifttijd', {}), [d]: l.length ? [Math.min(...l), Math.max(...l)] : [] }); bewaar('liftrij', { ...haal('liftrij', {}), [d]: u.delen.filter(x => x.soort === 'lift').map((x, i) => [x.lift, u.wachten[i]]).filter(x => x[1] != null) }); /* per lift hoe lang je wachtte, voor je eigen reistijden (lifttijd.js); blijft op deze telefoon */ } // eerste en laatste lift, voor de prestaties. Niet in dagsom: dat gaat naar de groep
  jacht?.na({ nieuw, d, stil }); if (!later) tijden?.na({ d, n: tekst.length, p, u }); const r = { d, n: tekst.length, p, h, u }; if (!stil && d === Spoor.dag) Spoor.klaar = r; return r;
}
// de lijn van de dag: liften grijs, afdalingen donkerder naarmate je harder ging
const TEMPO = [[7, '#dc8cff'], [12, '#bb4cf2'], [18, '#8f22cf'], [1e9, '#5f0f99']], LIFTLIJN = '#6b7a96';
function dagLijnen({ p, u }, tot = p.length - 1, los = null) {
  const uit = [], soort = new Array(p.length).fill(null); for (const x of u.delen) if (x.a != null) for (let i = x.a; i <= x.b; i++) soort[i] = x.soort;
  let k = null, c = null; for (let i = 1; i <= tot; i++) {
    const v = p[i][4] > 0 ? p[i][4] : afstand([p[i - 1][1], p[i - 1][2]], [p[i][1], p[i][2]]) / Math.max(1, p[i][0] - p[i - 1][0]), n = los && (i <= los.a || i > los.b) ? '#b4b8c2' : soort[i] === 'lift' ? LIFTLIJN : soort[i] === 'af' ? TEMPO.find(t => v < t[0])[1] : '#8e8e93';
    if (n !== k) { k = n; c = [[p[i - 1][1], p[i - 1][2]]]; uit.push({ k, c }); } c.push([p[i][1], p[i][2]]);
  }
  return uit;
}
const tekenDag = (q, tot, los) => map.getSource('spoor').setData(fc(q.p.length > 1 ? dagLijnen(q, tot, los).map(x => lijn(x.c, { k: x.k })) : []));
function dagGrafiek({ p, h, u }) {
  const W = 340, H = 104, n = p.length, t0 = p[0][0], T = Math.max(1, p[n - 1][0] - t0), st_ = Math.max(1, Math.floor(n / 260)), ix = []; for (let i = 0; i < n; i += st_) if (h[i] != null) ix.push(i); if (ix.length < 3) return '';
  const g = ix.map(i => h[i]), lo = Math.min(...g), hi = Math.max(...g), sp = Math.max(60, hi - lo), x = i => 2 + (p[i][0] - t0) / T * (W - 4), y = v => 16 + (1 - (v - lo) / sp) * (H - 38), pt = i => `${x(i).toFixed(1)},${y(h[i]).toFixed(1)}`;
  const deel_ = so => u.delen.filter(q => q.soort === so && q.a != null).map(q => { const l = ix.filter(i => i >= q.a && i <= q.b); return l.length > 1 ? 'M' + l.map(pt).join('L') : ''; }).join('');
  return `<div class="groep pad"><div class="profkop"><span>Hoogte over de dag</span><span><i style="background:var(--tint)"></i>afdaling</span></div><div class="prof"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Hoogte over de dag, van ${getal(lo)} tot ${getal(hi)} meter"><path d="M${ix.map(pt).join('L')}" fill="none" stroke="var(--label3)" stroke-width="1.6" stroke-linejoin="round"/><path d="${deel_('af')}" fill="none" stroke="var(--tint)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><text x="2" y="9">${getal(hi)} m</text><text x="2" y="${H - 2}">${klok(new Date(t0 * 1000))}</text><text x="${W - 2}" y="${H - 2}" text-anchor="end">${klok(new Date(p[n - 1][0] * 1000))}</text></svg></div></div>`;
}
function dagTijd({ u }) {
  const tot = Math.max(1, u.tot - u.van), stond = (u.wachten || []).reduce((a, w) => a + (w || 0), 0), rijt = stond > 60 ? stond : 0, rust = Math.max(0, tot - u.sec - u.lift - rijt), d = [['Op de piste', u.sec, 'var(--tint)'], ['In de lift', u.lift, '#ef7d00'], ['In de rij', rijt, '#ff3b30'], [rijt ? 'Pauze en de rest' : 'Pauze en wachten', rust, 'var(--label3)']].filter(x => x[1] > 60);
  return `<div class="groep pad"><div class="tijdbalk" role="img" aria-label="${d.map(x => x[0] + ' ' + duur(x[1])).join(', ')}">${d.map(x => `<i style="flex:${x[1]};background:${x[2]}"></i>`).join('')}</div><div class="tijdleg">${d.map(x => `<div><i style="background:${x[2]}"></i><span>${x[0]}</span><b>${duur(x[1])}</b></div>`).join('')}</div></div>`;
}
const tegel = (k, n, w) => `<div style="--k:var(--${k})"><span>${n}</span><b>${w}</b></div>`;
function dagRij(d) { // Alle dagen blijft ernaast staan, ook als je daar bent
  const l = [...new Set([...alleDagen(), dag(new Date())])].sort().slice(-6).reverse();
  return `<div class="dagen">${l.map(x => `<button class="opt" data-do="dagkies:${esc(x)}" aria-pressed="${x === d}">${dagNaam(x, { weekday: 'short', day: 'numeric' })}</button>`).join('')}<button class="opt" data-do="dagen" aria-pressed="${!d}">Alle dagen</button></div>`;
}
async function toonDag() {
  tabAan('dag'); const ik = ++dagBeurt, d = Spoor.dag, vandaag = dag(new Date()), aan = spoorAan(), q = await berekenDag(d), { p, u } = q; if (ik !== dagBeurt || d !== Spoor.dag || S.tab !== 'dag') return false; const som = sommen()[d], ook = dagInGebied(d) ? dagGebieden(d).filter(g => g.id !== GB.id) : []; Spoor.u = u; Spoor.p = p; tekenDag(q);
  const t = s => klok(new Date(s * 1000));
  const rij = (x, i) => { const l = x.soort === 'lift' ? D.liften[x.lift] : null, namen = x.pistes?.filter(q => D.pd.pistes[q].naam) || [];
    return `<button class="rij" data-do="dagstuk:${i}">${l ? vak(l.soort) : x.weg ? vak('bus') : x.soort === 'op' ? vak('lopen') : bord(namen.length ? kleurVan(D.pd.pistes[namen[0]]) : 'geen')}<span class="m"><b>${l ? esc(l.naam || SOORTNAAM[l.soort]) : x.weg ? 'Bus of auto' : x.soort === 'op' ? 'Omhoog, geen bekende lift' : esc(namen.slice(0, 2).map(q => D.pd.pistes[q].naam).join(', ') || 'Afdaling') + (namen.length > 2 ? ` en ${namen.length - 2} meer` : '')}${x.soort === 'af' && tijden?.merk(d, x) ? ' ' + tijden.merk(d, x) : ''}</b><small>${x.weg ? `${meters(x.m)} over de weg, telt niet mee` : l || x.soort === 'op' ? `${getal(Math.abs(x.h1 - x.h0))} m ${x.h1 < x.h0 ? 'omlaag' : 'omhoog'}` : `${meters(x.m)} in ${tijd(x.sec)}, ${getal(x.h0 - x.h1)} m omlaag, top ${kmu(x.top)}`}</small></span><span class="r cijfer">${t(x.t0)}</span></button>`; };
  const cijfers = u.delen.length ? { af: u.afdalingen, daal: u.daal, m: u.m, top: u.top } : som, extra = (n, w) => `<div class="rij stil kaal kort"><span class="m">${n}</span><span class="r cijfer"><b>${w}</b></span></div>`;
  const mist = !APP && aan && Spoor.gaten?.tussen(0, Date.now()), begon = aan && (Spoor.vanaf || p[0]?.[0]), knop = d === vandaag ? `<div class="kn">${aan && !APP ? '<button class="k hoofd" data-do="zak">Zakstand: zwart scherm</button>' : ''}<button class="k ${aan ? 'stop' : 'start'}" data-do="dagaan:${aan ? 0 : 1}">${aan ? 'Stop met bijhouden' : u.delen.length ? 'Ga verder' : 'Start'}</button></div>${APP ? aan ? `<p class="bij na">Loopt door met het scherm uit en stopt vanzelf ${nuSec() < 19 * 3600 ? 'om 19:00' : 'om middernacht'}.</p>` : '' : `<div id="dagscherm"></div><p class="bij na">${uitleg(navigator.userAgent)}${mist?.gemist ? ` Sinds het starten miste hij ${minuten(mist.gemist)}.` : ''}</p>`}` : '';
  toon(`<h2 class="hb">Mijn dag</h2>${vallen?.balk(d, cijfers?.af) || ''}
    ${dagRij(d)}
    ${cijfers ? `<div class="tegels">${tegel('dicht', cijfers.af === 1 ? 'Afdaling' : 'Afdalingen', getal(cijfers.af))}${tegel('tint', 'Omlaag', getal(cijfers.daal) + ' m')}${tegel('open', 'Gereden', meters(cijfers.m))}${topscherm.tegel(d, kmu(cijfers.top))}</div><div id="dagtop"></div>${knop}`
      : dagElders(d) && !dagInGebied(d) ? leegte('dag', `Deze dag staat bij ${esc(dagElders(d).naam)}`, 'Een dag hoort bij een skigebied. Open dat gebied bij Meer, onder Instellingen.') + knop
      : d !== vandaag ? leegte('dag', 'Niets bijgehouden', 'Op deze dag stond het bijhouden uit.')
      : aan ? `<div class="loopt"><i></i><div><b>Loopt${begon ? ` sinds <span class="cijfer">${t(begon)}</span>` : ''}</b><span>Je eerste afdaling verschijnt na ongeveer 30 meter hoogteverschil.</span></div></div>${knop}`
      : `${knop}<p class="bij na">${p.length ? 'Nog geen afdaling. Na ongeveer 30 meter hoogteverschil verschijnt hij hier.' : 'Start bij je eerste lift. Je ziet je afdalingen, meters en topsnelheid, en gereden pistes worden vanzelf afgevinkt. ' + (samen.inGroep() ? 'Je gps-lijn blijft op je telefoon. Je groep ziet je dagtotalen alleen als je dat aanzet.' : 'Alles blijft op je telefoon.')}</p>`}
    ${waak.tekst(d, p) ? `<p class="bij na">${waak.tekst(d, p)}</p>` : ''}${d === vandaag ? waak.regel(icoon) : ''}
    ${invoer?.bronTekst(d) ? `<p class="bij na">${invoer.bronTekst(d)}</p>` : ''}
    ${ook.length ? `<p class="bij na">Je reed deze dag ook in ${ook.map(g => esc(g.naam)).join(' en ')}. Dat stuk zie je als je dat gebied opent.</p>` : ''}
    ${invoer?.naast(d) || ''}
    <div id="dagval"></div>
    ${u.delen.length ? '<div id="dagfoto"></div>' : ''}<div id="dagjacht"></div><div id="dagfotos"></div>
    ${u.delen.length ? `<div class="acties">${knopA('speel', 'speel', 'Speel af', { lang: 'Speel je dag af op de kaart' })}${knopA('dagdeel', 'deel', 'Deel', { lang: 'Deel een plaatje of filmpje van je dag' })}${knopA('gpx', 'offline', 'GPX', { lang: 'Bewaar als GPX-bestand, voor Strava en andere apps' })}</div>
      ${vlucht?.knop('d') || ''}
      ${tijden?.regel(d) || ''}${dagGrafiek(q)}${dagTijd(q)}${rondjes?.dag(u) || ''}
      <div class="groep">${extra('Langste afdaling', meters(u.lang))}${extra('Hoogste punt', getal(u.hoog) + ' m')}${extra('Gemiddelde snelheid', kmu(u.m / Math.max(1, u.sec)))}${extra('Liften', u.liften)}</div>
      <h3 class="kopje">Verloop</h3><p class="bij">Tik op een afdaling voor je tijden en waar hij was. Paars is waar je reed, donkerder is harder. Grijs is de lift.</p><div class="groep">${u.delen.map((x, i) => x.soort === 'op' && !x.weg && x.h1 - x.h0 < 80 ? '' : rij(x, i)).reverse().join('')}</div>
      <div class="kn"><button class="k stop" data-do="dagwis">Wis deze dag</button></div><p class="bij na">Snelheid en hoogte zijn een schatting uit gps.</p>` : ''}
    ${camera?.rij() || ''}${invoer?.rij() || ''}`, { id: 'dag' }); if (!APP) schermTip();
  deelDag?.bij(d);
  groepsDag?.bij(d);
  vallen?.bij(d);
  jacht?.bij(d);
  sterren?.bij();
  fotos?.bij(d);
  topscherm.bij(d);
}
// het klassement van de groep en je pistes bijwerken zonder dat je Mijn dag opent, hoogstens elke 10 minuten
let dagBijT = Date.now(); const dagBij = () => { if (document.hidden || !spoorAan() || !samen.deeltTotalen() && !F.jacht || bladOp === 'dag' || S.speelStop || Date.now() - dagBijT < 600000) return; dagBijT = Date.now(); berekenDag(dag(new Date()), true); };
// dagen waar na de laatste keer kijken nog metingen bij kwamen (de app loopt door met het scherm uit)
let inhaalt = null; const dagInhaal = () => inhaalt ||= haalIn().finally(() => { inhaalt = null; }); // wie er tijdens het rekenen om vraagt wacht op dezelfde ronde
async function haalIn() { for (const d of alleDagen()) { const t = spoorTekst(d); const som = sommen()[d]; if (t && (som?.n !== t.length || !som.p || som.r !== REKEN || tijden?.mist(d, t.length) || dagHier(d) && !(haal('lifttijd', {})[d] && haal('liftrij', {})[d]))) await berekenDag(d, true, true); } }
const dagPas = () => { if (Spoor.u.delen.length) { pas(Spoor.p.map(q => [q[1], q[2]]), 14.5); vallen?.gepast(); } };
async function toonDagen() {
  const ik = ++dagBeurt, waar = bladOp + S.tab, even = setTimeout(() => melding('Even je dagen uitrekenen.', null, null, 3000), 500); await dagInhaal(); clearTimeout(even); if (ik !== dagBeurt || bladOp + S.tab !== waar) return; // je bent al ergens anders
  const som = sommen(), l = Object.keys(som).sort(), elders = Object.keys(haal('dagsom', {})).filter(d => !dagInGebied(d)).length, op = f => l.reduce((a, d) => a + f(som[d]), 0), max = f => Math.max(0, ...l.map(d => f(som[d]))), piek = max(x => x.daal), laatst = l.slice(-10);
  tabAan('dag'); toon(`<h2>Mijn dag</h2>
    ${dagRij(null)}
    ${reis?.knop() || ''}
    ${l.length ? `<div class="tegels">${tegel('dicht', l.length === 1 ? 'Dag' : 'Dagen', l.length)}${tegel('tint', 'Omlaag', getal(op(x => x.daal)) + ' m')}${tegel('open', 'Gereden', meters(op(x => x.m)))}${tegel('let', 'Topsnelheid', kmu(max(x => x.top)))}</div>
      ${l.length > 1 ? `<div class="groep pad"><div class="profkop"><span>Meters omlaag per dag</span></div><div class="staven">${laatst.map(d => `<button data-do="dagkies:${esc(d)}" aria-label="${dagNaam(d)}: ${getal(som[d].daal)} meter omlaag">${som[d].daal === piek ? `<b class="cijfer">${getal(piek)}</b>` : ''}<i style="height:${Math.max(4, som[d].daal / piek * 96).toFixed(0)}px"></i><span>${new Intl.DateTimeFormat('nl-NL', { weekday: 'short' }).format(new Date(d + 'T12:00'))}</span></button>`).join('')}</div></div>` : ''}
      ${vallen?.som(l) || ''}
      <div class="groep">${[...l].reverse().map(d => `<button class="rij kaal pijl" data-do="dagkies:${esc(d)}"><span class="m"><b>${dagNaam(d)}</b><small>${getal(som[d].af)} ${som[d].af === 1 ? 'afdaling' : 'afdalingen'}, ${meters(som[d].m)}, top ${kmu(som[d].top)}${vallen?.tekst(d) || ''}</small></span><span class="r cijfer">${getal(som[d].daal)} m</span></button>`).join('')}</div>` : leegte('dag', 'Nog geen dagen', 'Zet bij je eerste lift Mijn dag aan, dan staat hier straks je hele week.')}
    ${elders ? `<p class="bij na">Nog ${elders} ${elders === 1 ? 'dag' : 'dagen'} in een ander skigebied. Die zie je als je dat gebied opent.</p>` : ''}
    ${fotos?.deur() || ''}${jacht?.deur() || ''}
    ${camera?.rij() || ''}${invoer?.rij() || ''}
    <h3 class="kopje">Je gegevens</h3><p class="bij">${samen.inGroep() ? 'Je gps-lijnen, foto\'s en vallen staan alleen op deze telefoon.' : 'Alles staat alleen op deze telefoon.'} Een kopie zet je terug op een andere telefoon of na opnieuw installeren.</p><div class="kn twee"><button class="k" data-do="kopie">Maak een kopie</button><button class="k" data-do="terugzet">Zet kopie terug</button></div>`, { id: 'dagen', vol: true });
}
// je dag afspelen op de kaart; pauzes gaan snel voorbij, liften drie keer zo snel als afdalingen
function speel() {
  const q = Spoor.klaar, { p, h, u } = q; if (p.length < 5) return; const soort = new Array(p.length).fill('x'), nr = new Array(p.length).fill(0); let af = 0; for (const x of u.delen) { if (x.soort === 'af') af++; if (x.a != null) for (let i = x.a; i <= x.b; i++) { soort[i] = x.soort; nr[i] = af; } }
  const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + (soort[i] === 'af' ? Math.min(12, p[i][0] - p[i - 1][0]) : soort[i] === 'lift' ? Math.min(12, p[i][0] - p[i - 1][0]) / 3 : .2));
  const C = c.at(-1), ms = Math.max(12000, Math.min(60000, u.afdalingen * 5000)), hud = $('#speler'), m = new ml.Marker({ element: Object.assign(document.createElement('div'), { className: 'ik speelstip', innerHTML: '<div class="r"></div>' }) }).setLngLat([p[0][1], p[0][2]]).addTo(map); let i = 0, t0 = null, vorig = 0, laatst = 0, mid = [p[0][1], p[0][2]], stop = false;
  sluit(); volgUit(); dagModus(true); document.body.classList.add('speelt'); hud.hidden = false; map.jumpTo({ center: mid, zoom: 14.1, pitch: Math.max(map.getPitch(), 45) });
  const klaar = stil => { if (stop) return; stop = true; m.remove(); hud.hidden = true; document.body.classList.remove('speelt'); S.speelStop = null; map.jumpTo({ pitch: map.getTerrain() ? 62 : 0 }); if (stil === true) return dagModus(false); toonDag().then(() => pas(p.map(x => [x[1], x[2]]), 14.5)); }; S.speelStop = klaar;
  const beeld = nu => {
    if (stop) return; t0 ??= nu; const x = (nu - t0) / ms * C; if (x >= C) return klaar(); while (i < p.length - 2 && c[i + 1] < x) i++;
    const f = Math.max(0, Math.min(1, (x - c[i]) / Math.max(1e-6, c[i + 1] - c[i]))), a = p[i], b = p[i + 1], ll = [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; m.setLngLat(ll); const kk = 1 - Math.exp(-Math.min(400, nu - (vorig || nu)) / 280); vorig = nu; mid = [mid[0] + (ll[0] - mid[0]) * kk, mid[1] + (ll[1] - mid[1]) * kk]; map.jumpTo({ center: mid });
    if (nu - laatst > 140) { laatst = nu; tekenDag(q, i); const v = b[4] > 0 ? b[4] : 0; $('.m', hud).innerHTML = `<b class="cijfer">${klok(new Date(a[0] * 1000))}</b><small>${soort[i] === 'lift' ? 'In de lift' : nr[i] ? `Afdaling ${nr[i]} van ${af}` : 'Onderweg'}</small>`; $('.r', hud).innerHTML = `<b class="cijfer">${kmu(v)}</b><small class="cijfer">${h[i] != null ? getal(h[i]) + ' m' : ''}</small>`; $('u i', hud).style.width = (x / C * 100).toFixed(1) + '%'; }
    requestAnimationFrame(beeld);
  }; requestAnimationFrame(beeld);
}
// een bestand delen of bewaren: in de app via Android, anders via de deelknop van de browser of als download
async function geefBestand(naam, blob) {
  if (APP) { // in stukken, want een filmpje is te groot voor een keer
    const b = new Uint8Array(await blob.arrayBuffer()), S_ = 786432; for (let a = 0; a < b.length; a += S_) { let t = ''; for (let i = a; i < Math.min(b.length, a + S_); i += 32768) t += String.fromCharCode(...b.subarray(i, Math.min(b.length, a + S_, i + 32768))); if (!window.PistekaartApp.deelStuk(naam, btoa(t), !a)) return melding('Delen lukt niet. Is je opslag vol?'); await new Promise(ok => setTimeout(ok)); }
    return window.PistekaartApp.deelKlaar(naam, blob.type); }
  const f = new File([blob], naam, { type: blob.type }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: naam }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); melding('Bewaard bij je downloads.');
}
const KOPIE = ['valkeuze', 'gereden', 'punten', 'favoriet', 'recent', 'thuis', 'dagsom', 'daggebied', 'dagook', 'plannen', 'route', 'filter', 'vallen', 'dagbron', 'dagnotitie', 'lifttijd', 'letters', 'sterren'];
async function maakKopie() {
  spoorSchrijf(); const foto = await fotos?.kopie().catch(() => null), uit = { ...(foto ? { foto } : {}), soort: 'pistekaart-kopie', versie: 1, gemaakt: new Date().toISOString(), k: kopieVan(KOPIE), spoor: Object.fromEntries(alleDagen(true).map(d => [d, spoorTekst(d)]).filter(x => x[1])) };
  return geefBestand(`pistekaart-kopie-${dag(new Date())}.json`, new Blob([JSON.stringify(uit)], { type: 'application/json' }));
}
function zetTerug() {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  i.onchange = async () => {
    let d; try { d = JSON.parse(await i.files[0].text()); } catch { /* geen json */ } if (d?.soort !== 'pistekaart-kopie' || typeof d.k !== 'object') return melding('Dit bestand is geen kopie van de pistekaart.');
    if (!await vraag('Kopie terugzetten?', 'Je dagen en afgevinkte pistes worden samengevoegd. Thuis en instellingen komen uit de kopie. Van foto’s komt alleen het kleine beeld terug, met de plek.', { ok: 'Zet terug' })) return;
    kopieTerug(d.k, KOPIE, samenvoegen, bewaar); tochNiet(d.k); for (const g of GEBIEDEN) bewaar('prijzen', null, g.id); // je prestaties uit de kopie zijn geen nieuws
    spoorSchrijf(); const mis = []; for (const [x, t] of Object.entries(d.spoor || {}).sort().reverse()) if (/^\d{4}-\d\d-\d\d$/.test(x) && typeof t === 'string') { const hier = spoorTekst(x), n = hier ? vulAan(hier, leesPunten(t)).tekst : t; if (n === hier) continue; if (APP) window.PistekaartApp.spoorZet(x, n); else if (!bewaar('spoor.' + x, n)) mis.push(x); }
    await fotos?.terugzet(d.foto).catch(e => console.warn(e));
    if (mis.length) await vraag('Niet alles paste', `De opslag van je browser is vol. Van ${mis.length} ${mis.length === 1 ? 'dag' : 'dagen'} staat de lijn er niet in, de nieuwste zijn eerst gezet. Bewaar de kopie dus.`, { ok: 'Oke' });
    location.reload();
  }; i.click();
}
// ---------- stand
// de knop naar Vandaag, met erbij hoe vers de stand is. De stand zelf zit in het blad Open
function standChip() {
  const c = $('#standchip'), d = stand.data; let k, t;
  if (!GB.stand) { k = 'rust'; t = 'geen live stand'; } else if (!d) { k = navigator.onLine && !stand.fout ? 'rust' : 'weg'; t = navigator.onLine && !stand.fout ? 'stand laden' : 'geen stand'; } else if (!stand.vanVandaag) { const gis = dag(new Date(d.t)) === dag(new Date(Date.now() - 864e5)); k = gis && nuSec() < 8.5 * 3600 ? 'rust' : 'weg'; t = 'stand van ' + (gis ? 'gisteren' : datum(new Date(d.t)).replace(/^\w+ /, '')); } else { k = avond() ? 'rust' : stand.leeftijd < 45 ? 'vers' : 'oud'; t = (avond() ? 'liften nu dicht' : 'stand ' + klok(new Date(d.t))) + (navigator.onLine ? '' : ', geen internet'); }
  const n = welkeDag(dag(new Date()), nuSec()).morgen ? 'Morgen' : 'Vandaag'; c.className = 'chip glas ' + k; $('b', c).textContent = n; $('span', c).textContent = t; c.setAttribute('aria-label', `${n}: het weer en je dag. ${t[0].toUpperCase() + t.slice(1)}`);
}
let vulT = null, vulKey = '', vulWas = '';
// na sluitingstijd is alles dicht; de kaart toont dan wat er overdag open was, anders is hij 's avonds nutteloos
const avond = () => stand.vanVandaag && routeModus() === 'dag' && stand.draaidag === dag(new Date());
// 's ochtends voor de eerste stand telt de laatste skidag, net als voor de route: anders lijkt alles open
const vulStand = () => avond() || !stand.vanVandaag && stand.draaidag ? { vanVandaag: true, piste: id => stand.dagPiste(id), lift: id => stand.dagLift(id) } : stand;
// wat er per piste en lift open is, als een regel tekst: is die gelijk, dan hoeft een nieuwe stand niet alle pistes opnieuw naar de kaart te sturen
const vulSom = s => D.pd.pistes.map(p => s.piste(p.id) || '-').join('') + D.liften.map(l => s.lift(l.id)?.s || '-').join('');
function hervul() { const s = vulStand(); vulWas = vulSom(s); vul(map, D, s, F); jacht?.verf(); }
let standT = 0;
const standNodig = () => { const n = nuSec(), wacht_ = Date.now() - standT; return navigator.onLine && (stand.leeftijd > 9.5 || !stand.vanVandaag) && wacht_ > (n > 7 * 3600 && n < 18.5 * 3600 ? 150000 : 1800000); };
async function ververs(luid) {
  const ok = luid || standNodig() ? await stand.ververs() : null; if (ok) standT = Date.now(); standChip();
  const key = (stand.data?.t || '') + stand.vanVandaag + avond(); if (key !== vulKey) { vulKey = key; if (vulSom(vulStand()) !== vulWas) hervul(); else jacht?.verf(); if (bladOp === 'open') toonOpen(); else if (S.laatste && /^[pl]/.test(bladOp || '')) S.laatste(); }
  if (luid) melding(ok ? 'Stand is bijgewerkt.' : 'Geen verbinding. Je ziet de laatst bekende stand.');
}

// ---------- alles op de telefoon zetten
async function uitOpslag() {
  if (VAST) { await Promise.all(Object.entries(PAKKEN).map(async ([n, p]) => zetPak(n, p.u, await (await fetch(p.u)).blob()))); return true; }
  if (!('caches' in window)) return false; const c = await caches.open(OPSLAG); let alles = true; S.heel = true;
  await Promise.all(Object.entries(PAKKEN).map(async ([n, p]) => { const r = await c.match(p.u); const o = r || await ouder(c, p.u); zetPak(n, p.u, await o?.blob()); if (!r) alles = false; if (!o) S.heel = false; })); // een oudere versie blijft in gebruik tot de nieuwe helemaal binnen is
  return alles;
}
const half = new Map(); // wat er al binnen is van een pakket: na een storing gaat het daar verder
async function haalPak(p, zeg) {
  // no-store en een eigen adres: anders mengt de browser dit met de losse stukjes die de kaart al ophaalde
  let stuk = half.get(p.u) || []; half.set(p.u, stuk); let len = stuk.reduce((a, b) => a + b.length, 0); if (len >= p.b) { stuk = []; half.set(p.u, stuk); len = 0; }
  const r = await fetch(p.u + '&heel=1', { cache: 'no-store', headers: len ? { range: `bytes=${len}-` } : {} }); if (r.status !== 200 && r.status !== 206) { half.delete(p.u); throw new Error('antwoord ' + r.status); }
  if (r.status === 200 && len) { stuk.length = 0; len = 0; }
  const lezer = r.body.getReader();
  for (;;) {
    let t; const stil = new Promise((_, nee) => { t = setTimeout(() => { nee(new Error('verbinding viel stil')); lezer.cancel().catch(() => {}); }, 25000); });
    const { done, value } = await Promise.race([lezer.read(), stil]).finally(() => clearTimeout(t)); if (done) break;
    stuk.push(value); len += value.length; zeg(len);
  }
  if (len > p.b) { half.delete(p.u); throw Object.assign(new Error(`andere versie: ${len} van ${p.b}`), { anders: true }); } if (len !== p.b) throw new Error(`onvolledig: ${len} van ${p.b}`);
  half.delete(p.u); const b = new Blob(stuk), som = crypto.subtle && [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 10);
  if (som && !p.u.endsWith('v=' + som)) throw Object.assign(new Error('beschadigd'), { anders: true });
  return b;
}
async function slaOp() {
  const c = await caches.open(OPSLAG), tot = Object.values(PAKKEN).reduce((a, p) => a + p.b, 0); let klaar = 0; const chip = $('#laadchip'), vol = e => { throw Object.assign(e, { vol: true }); };
  let mist = 0; for (const p of Object.values(PAKKEN)) if (!(await c.match(p.u))) mist += p.b; const plek = await navigator.storage?.estimate?.().catch(() => null); if (plek?.quota && plek.quota - plek.usage < mist * 1.1) vol(new Error('opslag vol'));
  const zeg = x => { S.laad = Math.min(99, Math.round(x / tot * 100)); chip.hidden = false; $('span', chip).textContent = `Opslaan ${S.laad}%`; chip.style.setProperty('--p', S.laad); meer?.net(); };
  zeg(0);
  for (const [n, p] of Object.entries(PAKKEN)) {
    if (!(await c.match(p.u))) {
      const b = await haalPak(p, l => zeg(klaar + l));
      zetPak(n, p.u, b); await c.put(p.u, new Response(b, { headers: { 'content-type': 'application/octet-stream', 'content-length': String(p.b) } })).catch(vol);
    }
    klaar += p.b; zeg(klaar);
  }
  herstel(map); drieD.probeer();
  for (const q of await c.keys()) if (overbodig(q.url)) await c.delete(q);
}
const haalApk = () => { if (APP || haalApk.was) return; haalApk.was = true; fetch('apk.json', { cache: 'no-store' }).then(r => r.json()).then(d => { S.apk = d.code > 0 && (d.b || 1); if (S.apk) { overVers(); meer?.vers(); } }).catch(() => { haalApk.was = false; }); }; // pas als je Instellingen opent: daar staat de knop
const overVers = () => bladOp === 'over' ? toonOver() : meer?.net(); // in Instellingen alleen de regel zelf, anders verspringt het blad onder je vinger
let bezig = false, poging = 0;
// staat de schil erop? 'ready' alleen wacht eeuwig als er bij het ophalen een bestand niet aankwam
const heeftSchil = () => !window.DEMO_CODE && !!navigator.serviceWorker?.controller; // in de demo is er wel een service worker, maar die toont alleen meldingen en bewaart niets
async function schil(ms) {
  if (APP) return true;
  try {
    const r = await navigator.serviceWorker.register('sw.js'); if (window.DEMO_CODE) return false; if (r.active) return true; const w = r.installing || r.waiting; if (!w) return false;
    return await new Promise(ja => { const t = setTimeout(() => ja(false), ms), kijk = () => { const k = w.state; if (k === 'activated' || k === 'redundant') { clearTimeout(t); ja(k === 'activated'); } }; w.addEventListener('statechange', kijk); kijk(); });
  } catch (e) { console.warn('sw', e); return false; }
}
// opslaan lukte niet; staat er nog een oudere kaart op de telefoon, dan werkt alles gewoon en zeggen we niets
function laadKlacht() { const c = $('#laadchip'); c.hidden = !!S.heel && (APP || heeftSchil()); $('span', c).textContent = S.vol ? 'Te weinig ruimte' : 'Nog niet offline'; c.style.setProperty('--p', 0); overVers(); }
async function offline() {
  if (VAST) { S.offline = true; return; }
  if (bezig || S.offline || S.nooit) return; if (haal('vol', null) === dag(new Date())) { S.vol = true; return laadKlacht(); } bezig = true;
  try {
    if (!APP && !('serviceWorker' in navigator)) { S.nooit = true; return; }
    let sw = await schil(20000); // eerst de kaart zelf; duurt dat lang of ging het mis, dan alvast de grote bestanden
    if (!('caches' in window)) return;
    const was = await uitOpslag(); if (!was) await slaOp();
    if (!sw && !window.DEMO_CODE && !(sw = await schil(90000))) throw new Error('de kaart zelf staat er nog niet op');
    S.offline = sw; $('#laadchip').hidden = true; poging = 0; navigator.storage?.persist?.();
    const zeg = net => { const vrij = $('#melding').hidden && $('#zoeker').hidden && !$('#vraag') && bladOp !== 'vandaag' && !nieuw?.bezig() && !nieuw?.nieuws.komt(); if (vrij && !net) melding('Klaar. De kaart werkt nu ook zonder internet.', null, null, 7000); else setTimeout(zeg, 2000, !vrij); }; if (sw && !was) zeg(); // niet over een andere melding, een kaartje, Vandaag of de zoeklijst heen, en na een kaartje mag Vandaag eerst
    overVers();
  } catch (e) {
    console.warn('opslaan', e); if (e.vol) { S.vol = true; bewaar('vol', dag(new Date())); } laadKlacht(); if (e.anders) S.anders = (S.anders || 0) + 1; if (e.vol || S.anders > 2) return; // opnieuw proberen kost dan elke keer de hele download
    setTimeout(() => { if (navigator.onLine) offline(); }, Math.min(60000, 2000 * 2 ** poging++));
  } finally { bezig = false; }
}

async function deel(t) { if (APP) return window.PistekaartApp.deel(t); try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); melding('Gekopieerd.'); } } catch { /* geannuleerd */ } }

// een gedeelde link opent de kaart op die plek
function openLink() { // een kapotte link mag het starten nooit tegenhouden
  try { return leesLink(); } catch (e) { console.warn('link', e); history.replaceState(history.state, '', location.pathname + location.search); melding('Deze link klopt niet.'); return true; }
}
function leesLink() {
  if (samen.openLink(location.hash)) { history.replaceState(history.state, '', location.pathname + location.search); return true; }
  if (wens.openLink(location.hash)) { history.replaceState(history.state, '', location.pathname + location.search); return true; }
  const st = /^#stijl=([a-z]+)(?:,(-?\d+\.\d+),(-?\d+\.\d+),(\d+(?:\.\d+)?))?$/.exec(location.hash); // een ontwerp uit de demo, eventueel met de plek erbij
  if (st) { history.replaceState(history.state, '', location.pathname + location.search); if (!STIJLEN.some(s => s.id === st[1])) return false; S.stijlLink = true; DOE.stijl(st[1]); const ll = [+st[2], +st[3]]; if (st[4] && inKader(ll)) map.jumpTo({ center: ll, zoom: +st[4] }); melding('Ontwerp ' + STIJLEN.find(s => s.id === st[1]).naam + '. Wisselen doe je bij Kaartlagen.', 'Wissel', () => toonFilter()); return true; }
  const kk = /^#kijk=(?:([plq]):(\d+)|x:(-?\d+\.\d+),(-?\d+\.\d+)(?:,(.*))?)$/.exec(location.hash); // uit de Android-app, die zelf geen camera geeft
  if (kk) { history.replaceState(history.state, '', location.pathname + location.search); const [, t, id, la, lo, n] = kk; S.gedeeld = true; if (t && !({ p: D.pd.pistes, l: D.liften, q: D.plekken })[t][+id]) return false; if (t) { ({ p: toonPiste, l: toonLift, q: toonPlek })[t](+id, true); DOE.kijk(t, id); return true; } const ll = [+lo, +la]; if (!inKader(ll)) return false; let naam = ''; try { naam = decodeURIComponent(n || '').slice(0, 60); } catch { /* zonder naam */ } toonPunt(ll, { naam: naam || 'Punt op de kaart' }).then(() => DOE.kijk('x')); return true; }
  const m = /^#plek=(-?\d+\.\d+),(-?\d+\.\d+)(?:,(.*))?$/.exec(location.hash); if (!m) return false; history.replaceState(history.state, '', location.pathname + location.search);
  const ll = [+m[2], +m[1]]; if (!inKader(ll)) { melding('Die plek ligt buiten het gebied van deze kaart.'); return true; }
  let n = ''; try { n = decodeURIComponent(m[3] || '').slice(0, 40); } catch { /* kapotte link: zonder naam */ } S.gedeeld = true; map.jumpTo({ center: ll, zoom: 14.8 }); toonPunt(ll, { naam: n || 'Gedeelde plek' }); return true;
}

// ---------- knoppen
const DOE = {
  kijk: (t, id = '') => { // een iPhone geeft het kompas alleen als je het vraagt tijdens de tik zelf, dus nog voor het laden
    const mag = globalThis.DeviceOrientationEvent?.requestPermission?.().catch(() => 'denied'); import('./kijkscherm.js').then(m => { window.kaartTest.kijk = m.open({ S, D, R, bord, vak, pnaam, kleurVan, SOORTNAAM, melding, startGps, geschiedenis }, [t, t === 'x' || t === 'r' ? '' : +id], mag); }).catch(e => { console.warn('kijken', e); melding('Dit lukt nu niet. Sluit de kaart en open hem opnieuw.'); });
  },
  ster: (t, id) => { id = +id; const l = t === 'l' ? D.liften[id].c[0] : t === 'q' ? D.plekken[id].ll : D.pd.wegen[D.pd.pistes[id].w[0]].c[0]; { const oud = S.fav.find(f => f.t === t && f.id === id); markeer('fav', favMerk(oud || { t, ll: l.slice(0, 2) }), !!oud); } S.fav = isFav(t, id) ? S.fav.filter(f => !(f.t === t && f.id === id)) : [...S.fav, { t, id, n: naamVan(t, id), ll: l.slice(0, 2) }]; bewaar('favoriet', S.fav); S.laatste?.(); },
  liftvoorbeeld: () => { const l = D.liften.find(q => q.naam === GB.voorbeeld?.[0]) || D.liften.find(q => q.naam && !q.weg); toonLift(l.id, true); },
  stip: () => { sluit(); startGps(); }, huis: naarHuis, dagen: toonDagen, speel, speelstop: () => S.speelStop?.(), kopie: maakKopie, terugzet: zetTerug,
  gpx: () => { const { p, h } = Spoor.klaar; geefBestand(`pistekaart-${Spoor.dag}.gpx`, new Blob([maakGpx(`${GB.naam} ${Spoor.dag}`, p, h)], { type: 'application/gpx+xml' })); },
  zoek: () => openZoek(), zoekdicht: () => { naThuis(); sluitZoek(); }, dicht: () => { if (S.terug?.blijf) return DOE.terug(); onderweg.klein(); sluit(); merk([]); }, filter: () => { onderweg.klein(); tabAan('kaart'); toonFilter(); }, meer: () => { onderweg.klein(); tabAan('meer'); meer.toon(); }, instellingen: () => { onderweg.klein(); tabAan('meer'); if (!['filter', 'instellingen'].includes(bladOp)) S.terug = { naam: 'Meer', doe: () => DOE.meer() }; meer.instel(); }, over: toonOver,
  noord: () => map.easeTo({ bearing: 0, duration: 400 }), gps: () => { if (S.volg && S.gps) { S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); } else startGps(); }, mijnplek: () => S.gps && toonPunt(S.gps.ll, { gps: true }),
  tab: t => { if (B.laag && !gekozen() && t === (BIJDAG.includes(bladOp) ? ['dag', 'groep'].includes(S.tab) && S.tab : 'route')) return zetHalf(); if (t === 'kaart') { if (!kanLaag() || BIJDAG.includes(bladOp) || B.laag && gekozen()) DOE.dicht(); else zetLaag(); } else if (t === 'route') { if (S.rt === 'plan') samen.toonPlannen(); else toonRoute(); } else { onderweg.klein(); ({ open: toonOpen, eten: toonEten, dag: () => DOE.dag(), groep: () => samen.DOE.groep(), meer: () => DOE.meer() })[t](); /* Open en Eten staan niet meer onderin, maar zoeken, de microfoon, de helpdesk en oude links openen ze zo nog */ } },
  os: k => { if (k === 'sneeuw') return DOE.weer(); onderweg.klein(); toonOpen(); }, // os:sneeuw: zo heette het weer eerst
  terug: () => { const { tab: t, doe } = S.terug || {}; S.terug = null; bladOp = null; if (doe) return doe(); DOE.tab(t || 'kaart'); }, zoekop: t => { openZoek(); $('#zoekveld').value = t; zoekLijst(); $('#zoekveld').blur(); },
  open: (t, id) => { if (S.terug?.blijf) sluit(); onderweg.klein(); S.terug = ['open', 'eten'].includes(S.tab) ? { tab: S.tab } : S.terug; bladOp = null; tabAan('kaart'); ({ p: toonPiste, l: toonLift, q: toonPlek })[t](+id, true); },
  ok: k => { S.openKeuze = k; toonOpen(); }, ep: v => { S.etenPiste = v === '1'; toonEten(); }, ververs: () => ververs(true),
  gereden: id => { id = +id; const er = jacht.heeft(id); if (er) for (const i of jacht.delen(id)) { S.gereden.delete(i); markeer('ger', i); /* elk deel: je andere telefoon reed misschien een ander stuk */ } else { S.gereden.add(id); markeer('ger', id, false); } bewaar('gereden', [...S.gereden]); const t = S.terug; toonPiste(id); S.terug ||= t; jacht.na({ nieuw: er ? [] : [id], d: dag(new Date()), hand: true }); }, // een piste uit meer delen is er een: weghalen doe je in een keer
  naar: (t, id) => { merk([]); zetRoute('naar', t === 'x' ? { t: 'x', ll: S.punt, naam: S.punten.find(p => afstand(p.ll, S.punt) < 3)?.naam || S.puntNaam || 'Punt op de kaart' } : plek(t, +id)); }, van: (t, id) => zetRoute('van', plek(t === 'l' ? 'lb' : t, +id)),
  kies: k => { naThuis(); openZoek(k); }, wissel: () => { [R.van, R.naar] = [R.naar, R.van]; if (R.naar?.t === 'gps') R.naar = S.gps ? { t: 'x', ll: S.gps.ll, naam: 'Waar ik was' } : null; bewaar('route', R); toonRoute(); },
  wanneer: w => { S.wanneer = w; toonRoute(); }, busvoorbeeld,
  opt: k => { R[k] = !R[k]; if (R.was && k in R.was) R.was[k] = R[k]; bewaar('route', R); toonRoute(); }, max: n => { R.max = +n; if (R.was) R.was.max = +n; bewaar('route', R); toonRoute(); }, stap: i => { const x = S.res?.stappen[+i]; if (!x) return; zetHalf(); pas(x.c, 15.6); },
  gekozen: (t, id) => {
    const k = S.kies; if (t === 'wens') { const v = $('#zoekveld').value.trim(); sluitZoek(); return wens.toonWens(v || null); } sluitZoek();
    if (t === 'kaart') return wijsAan(k); if (t === 'zon') return DOE.zonop(); if (t === 'harry') return DOE.harry(); if (t === 'weer') return DOE.weer(); if (t === 'vandaag') return DOE.vandaag(id); if (t === 'eetzon') { zon.eten.zin(); return DOE.tab('eten'); } if (t === 'buslijn' || t === 'buslijnen' || t === 'rondjes') return DOE[t](id);
    if (t === 'gps') { startGps(true); return kiesKlaar(k, { t: 'gps', naam: 'Mijn plek', ll: S.gps?.ll }); }
    if (t === 'thuis') { if (k === 'stop') return samen.stopErbij({ thuis: 1 }); if (!S.thuis) return naarHuis(); if (k) return zetRoute(k, { ...S.thuis, naam: 'Thuis' }); map.flyTo({ center: S.thuis.ll, zoom: 15 }); return toonPunt(S.thuis.ll, { naam: 'Thuis' }); }
    const p = t === 'e' ? { ...S.punten[+id], t: 'x' } : null;
    if (k) return kiesKlaar(k, p || plek(t, +id));
    if (p) { map.flyTo({ center: p.ll, zoom: 15 }); return toonPunt(p.ll); }
    S.recent = [{ t, id: +id, n: naamVan(t, +id) }, ...S.recent.filter(f => !(f.t === t && f.id === +id))].slice(0, 8); bewaar('recent', S.recent); DOE.open(t, id);
  },
  letters: k => { kiesLetters(k); meer.vers(); },
  thema: k => { kiesThema(k); meer.vers(); }, witkaart: () => { zetWit(!witKaart()); toonFilter(); }, stijl: async k => { await kiesStijl(map, D, k); hervul(); if (bladOp === 'filter') toonFilter(); },
  satstil: async v => { F.sat = satUit(v); await zetSat(F.sat); bewaar('filter', F); },
  sat: async v => { F.sat = satUit(v); await zetSat(F.sat); bewaar('filter', F); toonFilter(); }, satop: satOp,
  f: k => { F[k] = !F[k]; bewaar('filter', F); hervul(); toonFilter(); }, fk: k => { F.kleur[k] = !F.kleur[k]; bewaar('filter', F); hervul(); toonFilter(); }, fp: k => { F.plek[k] = !F.plek[k]; bewaar('filter', F); hervul(); toonFilter(); },
  puntop: async () => { const n = await vraag('Hoe heet dit punt?', '', { invoer: S.puntNaam || 'Afspreekpunt', ok: 'Bewaar' }); if (!n) return; S.punten.push({ naam: n.slice(0, 40), ll: S.punt }); bewaar('punten', S.punten); merk([]); toonPunt(S.punt); },
  puntweg: i => { S.punten.splice(+i, 1); bewaar('punten', S.punten); merk([]); sluit(); },
  deelplek: () => { const [lo, la] = bladOp === 'gps' && S.gps ? S.gps.ll : S.punt; const e = S.punten.find(p => afstand(p.ll, [lo, la]) < 3), n = bladOp === 'gps' ? '' : e?.naam || ''; deel(`${n || (bladOp === 'gps' ? 'Ik ben hier' : 'Hier spreken we af')}: ${la.toFixed(5)}, ${lo.toFixed(5)}\n${LINK}plek=${la.toFixed(5)},${lo.toFixed(5)}${n ? ',' + encodeURIComponent(n) : ''}`); },
  dag: async () => { Spoor.dag = dag(new Date()); if (await toonDag() !== false && !spoorAan()) dagPas(); }, dagkies: async d => { Spoor.dag = d; if (await toonDag() !== false) dagPas(); }, dagaan: v => spoorZet(v === '1'),
  dagstuk: i => { const x = Spoor.u.delen[+i]; if (x.a == null) return; zetHalf(); tekenDag(Spoor.klaar, undefined, x); pas(Spoor.p.slice(x.a, x.b + 1).map(q => [q[1], q[2]]), 15.6); tijden?.onder(+i); },
  dagwis: async () => { const d = Spoor.dag, weg = () => { Spoor.gewist[d] = (Spoor.gewist[d] || 0) + 1; }; if (!await vraag('Deze dag wissen?', 'Je afdalingen, snelheden, foto\'s en notitie van deze dag verdwijnen uit de kaart.', { ok: 'Wis', gevaar: true })) return; weg(); if (spoorAan() && d === dag(new Date())) await spoorZet(false); weg(); if (APP) window.PistekaartApp.spoorWis(d); else localStorage.removeItem('pk.spoor.' + d); markeer('dag', d); const som = haal('dagsom', {}); delete som[d]; bewaar('dagsom', som); for (const g of GEBIEDEN) { const l = haal('dagdeel', {}, g.id); if (l[d]) { delete l[d]; bewaar('dagdeel', l, g.id); } } const ook = haal('dagook', {}); if (ook[d]) { delete ook[d]; bewaar('dagook', ook); } const lt = haal('lifttijd', {}); delete lt[d]; bewaar('lifttijd', lt); Spoor.klaar = null; Spoor.vol = false; vallen?.wis(d); tijden?.wis(d); samen.dagWeg(d); invoer?.wis(d); reis?.wis(d); await deelDag.wis(d); await fotos?.wis(d); toonDag(); },
  opslaan: () => { S.vol = false; S.laad = 0; poging = 0; bewaar('vol', null); offline(); overVers(); },
  instal: async () => { instal?.prompt(); await instal?.userChoice; instal = null; toonOver(); },
};
// de helpdesk van Harry: pas laden als iemand hem opent
let help = null; const helpdesk = async (f, a) => { try { help ||= import('./helpscherm.js').then(m => { const h = m.maakHelpscherm({ $, D, S, GB, net: () => net, toon, melding, icoon, schakel, deel, bladOp: () => bladOp, toonDag, toonPlan: () => samen.toonPlan(false), kan: n => !!(DOE[n] || samen?.DOE[n] || nieuw?.DOE[n] || gebieden?.DOE[n]), doe: d => { const [n, ...r] = d.split(':'); return (DOE[n] || samen.DOE[n] || gebieden.DOE[n])?.(...r); }, tour: () => !!nieuw?.bezig(), tourStop: f => nieuw.stop(f), laat: r => nieuw.laat(r), K: () => nieuw.K, ai: { vraagHarry, aiStand, aiKiesbaar, zetAi } }); Object.assign(DOE, h.DOE); return h; }); return (await help)[f](a); } catch (e) { console.warn('helpdesk', e); help = null; melding('De helpdesk opent nu niet. Sluit de kaart en open hem opnieuw.'); } };
DOE.helpdesk = van => helpdesk('open', van === 'blad' ? bladOp : van || '');
// de terugknop van Android: sluit wat open staat; false betekent dat er niets meer te sluiten was
let wacht_ = false; // er staat een stap in de geschiedenis die een open blad voorstelt
const ietsOpen = () => B.open || andersOpen(), andersOpen = () => zak?.aan() || !!S.fbwijs || !!fotos?.open() || !!S.wijs || zon?.aan() || mist?.aan() || !!S.speelStop || !$('#zoeker').hidden || !!$('#vraag') || !!S.kijkt || !!nieuw?.bezig();
function geschiedenis() { if (APP) return; if (ietsOpen() && !wacht_) { wacht_ = true; history.pushState({ kaart: 1 }, ''); } }
addEventListener('popstate', () => { wacht_ = false; if (ietsOpen()) { window.kaartTerug(); geschiedenis(); } });
const bijwerken = maakBijwerken({ melding, vraag, spoorAan: () => spoorAan(), bezet: () => !!zak?.aan() || !!S.fbwijs || !!fotos?.bezet() || !!S.wijs || !!S.speelStop || !!S.kijkt || !$('#zoeker').hidden || !!$('#vraag') || !!nieuw?.bezig() }); Object.assign(DOE, bijwerken.DOE, waak.DOE);
window.kaartTerug = () => { if (zak?.aan()) { zak.tik(); return true; } /* terug ontgrendelt niet */ if (S.fbwijs && (!S.fbwijs.loop || !B.open && !S.kijkt && $('#zoeker').hidden && !$('#vraag'))) { S.fbwijs.stop(); return true; } if (S.kijkt && !$('#vraag')) { S.kijkt(); return true; } if (!$('#vraag') && fotos?.terug()) return true; if (nieuw?.bezig()) { nieuw.stop(); return true; } if (S.speelStop) { S.speelStop(); return true; } if ($('#vraag')) { $('#vraag .nee').click(); return true; } if (!$('#zoeker').hidden) { DOE.zoekdicht(); return true; } if (S.wijs) { S.wijsUit(); return true; } if (vallen?.los()) return true; if (B.open) { if (S.terug) DOE.terug(); else if (['groepmaak', 'groepnodig', 'groepbeheer'].includes(bladOp) && samen.inGroep()) samen.DOE.groep(); else if (bladOp === 'fotoklok') DOE.fotoklaar(); else if (bladOp === 'fotos' || bladOp === 'fotoin') toonDag(); else if (bladOp === 'dagen' || bladOp === 'deeldag' || bladOp === 'valkeuze' || bladOp === 'valbij' || bladOp === 'invoer') DOE.dag(); else if (bladOp === 'deelgroep') DOE.gdterug(); else if (bladOp === 'deeljacht' || bladOp === 'jachtst' || bladOp === 'jachtprijs') DOE.jwterug(); else if (bladOp === 'jacht') DOE.dag(); else if (bladOp === 'groepsdag' || bladOp === 'afspreken') samen.DOE.groep(); else if (bladOp === 'afplek') samen.DOE.afterug(); else if (B.laag) DOE.dicht(); else if (bladOp === 'plan' || bladOp === 'skidag') samen.toonPlannen(); else if (B.vol && !['vandaag', 'weer'].includes(bladOp) && ['kaart', 'dag', 'groep'].includes(S.tab)) { zetHalf(); } else DOE.dicht(); return true; } return !!zon?.uit() || !!mist?.uit(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; if (B.laag && b.closest('#boven')) B.laag = false; /* een knopje bovenaan, zoals je volgende stop: dat blad mag weer omhoog */ const [a, ...r] = b.dataset.do.split(':'); (DOE[a] || samen?.DOE[a] || nieuw?.DOE[a] || gebieden?.DOE[a])?.(...r); });

function opKaart() {
  const kies = pt => {
    const vk = r => [[pt.x - r, pt.y - r], [pt.x + r, pt.y + r]];
    const q = map.queryRenderedFeatures(vk(12), { layers: ['n-liftpunt', 'n-plek', 'n-top', 'n-punt', 'n-punt-b'] })[0], bus = rijen?.raak(pt) || cams?.raak(pt, q) || buslijnen?.raak(pt, q);
    if (bus) return bus; if (q) return q; const n = map.queryRenderedFeatures(vk(4), { layers: ['n-piste', 'n-lift'] })[0];
    const l = map.queryRenderedFeatures(vk(5), { layers: ['raak', 'raak-lift'] }); if (!l.length) return n;
    // de lijn die het dichtst bij de vinger ligt wint
    const px = f => { const c = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates; let m = 1e9; for (const s of c) for (let i = 1; i < s.length; i++) { const a = map.project(s[i - 1]), b = map.project(s[i]), dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(a.x + t * dx - pt.x, a.y + t * dy - pt.y)); } return m; };
    return l.map(f => ({ f, d: px(f) + (f.properties.k === 'geen' ? 4 : 0) })).sort((a, b) => a.d - b.d)[0].f;
  };
  map.on('click', async e => {
    if (S.reisKaart || !S.wijs && (e.originalEvent?.target.closest?.('.valpunt') || vallen.wijs(e))) return; if (S.wijs) { const k = S.wijs, ll = e.lngLat.toArray(); S.wijs = null; $('#melding').hidden = true; const h = await hoogte(ll);
      if (k === 'thuis') { // eerst laten zien welke plek het is
        merk([{ ll, n: 'Thuis', k: '#5e5ce6' }]); map.easeTo({ center: ll, zoom: Math.max(15.5, map.getZoom()), offset: [0, -170], duration: 500 }); const bij = bijPlaats(ll), ja = await vraag('Is dit je thuis?', `De plek ligt ${bij || 'niet bij een dorp'}${h ? `, op ${getal(h)} m` : ''}.`, { ok: 'Dit is thuis', nee: 'Kies opnieuw' }); merk([]); if (!ja) return wijsAan(k);
      }
      return kiesKlaar(k, { t: 'x', ll: h ? [...ll, h] : ll, naam: 'Punt op de kaart' }); }
    const f = kies(e.point);
    if (S.tab === 'route' && S.res && !f) return; if (f?.doe) return f.doe();
    if (!f) { if (vallen.los()) return; if (kanLaag()) zetLaag(); else if (B.open) DOE.dicht(); return; }
    const blijf = evenKijken(); if (!blijf) onderweg.klein(); tabAan('kaart'); const p = f.properties; if (f.source !== 'plekken' && !(blijf && S.terug.lijn)) merk([]);
    if (f.source === 'liften' || f.source === 'liftpunt') toonLift(p.l); else if (f.source === 'plekken') toonPlek(p.i); else if (f.source === 'punten') toonPunt(f.geometry.coordinates);
    else toonPiste(p.p ?? D.pd.pistes.findIndex(x => x.naam === p.n && kleurVan(x) === p.k));
    if (B.laag && gekozen()) zetHalf(); // nog eens dezelfde aangetikt: weer omhoog
  });
  // lang drukken kiest een punt
  let t = null, s = null; const stop = () => { clearTimeout(t); t = null; };
  map.on('touchstart', e => { stop(); if (e.points.length > 1 || S.reisKaart || S.fbwijs && !S.fbwijs.loop) return; s = e.point; const ll = e.lngLat.toArray(); t = setTimeout(() => { navigator.vibrate?.(20); if (!evenKijken()) onderweg.klein(); tabAan('kaart'); toonPunt(ll); }, 550); });
  map.on('touchmove', e => { if (s && Math.hypot(e.point.x - s.x, e.point.y - s.y) > 8) stop(); }); map.on('touchend', stop); map.on('touchcancel', stop);
  map.on('contextmenu', e => { if (!('ontouchstart' in window) && !S.reisKaart) toonPunt(e.lngLat.toArray()); });
  map.on('dragstart', () => { if (S.volg) { S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); } });
  map.on('rotate', () => { const b = map.getBearing(); $('#knoord').hidden = Math.abs(b) < 1; $('#knoord svg').style.transform = `rotate(${-b}deg)`; });
  map.on('moveend', e => { if (e.vlieg) return; const c = map.getCenter(); bewaar('zicht', { c: [+c.lng.toFixed(5), +c.lat.toFixed(5)], z: +map.getZoom().toFixed(2), b: +map.getBearing().toFixed(1), ...(F.d3 && map.getTerrain() ? { h: Math.round(map.getPitch()) } : {}) }); });
}

// ---------- start
(async () => {
  try {
    // de kaart en de gegevens tegelijk: na elkaar kostte dat op een traag net seconden
    let diep = null; const gegevens = haalSet(['pistes', 'liften', 'plekken', 'net', 'koppeling']), kaartje = (async () => {
      S.nooit = !!window.GEENOPSLAG; try { if (!APP && !('caches' in window)) throw new Error('geen opslag'); await uitOpslag(); } catch (e) { if (VAST) throw e; S.nooit = true; for (const [n, p] of Object.entries(PAKKEN)) zetPak(n, p.u); }
      diep = F.d3 && leesbaar('terrein'); // stond 3D aan, dan alvast kijken of de hoogtes er zijn
      return maakKaart('kaart', haal('zicht', GB.start));
    })(); kaartje.catch(() => {}); // gaat er bij allebei iets mis, dan vertelt de eerste het
    [D.pd, D.liften, D.plekken, D.net, D.kop] = await gegevens;
    stand = new Stand(D.kop); standChip(); map = await kaartje;
    // de pistes meteen naar de kaart: die rekent ernaast door terwijl de rest hieronder klaargezet wordt. Een ander ontwerp heeft eerst zijn eigen lagen nodig
    const gewoon = stijlKeuze() === 'lijnen'; if (gewoon) hervul();
    net = new Net(D.net, D.pd, D.liften); maakIndex(); herstelFav();
    drieD = maakDrieD({ map, F, knop: $('#k3d'), haal, bewaar, leesbaar, melding, bezet: () => !!S.speelStop || !!zak?.aan() }); Object.assign(DOE, drieD.DOE);
    window.kaartTest = { map, D, S, R, Spoor, huisCheck, stand, net, toonPiste, toonLift, toonPlek, DOE };
    routemeld = maakRoutemeld({ D, S, SOORTNAAM, stand, routeModus, schakel, melding, zak: () => !!zak?.aan(), stapteken: s => s.pauze ? vak('klok') : s.s === SOORT.LIFT ? vak(D.liften[s.ref].soort) : s.s === SOORT.PISTE ? bord(s.piste ? kleurVan(s.piste) : typeof s.ref === 'number' ? kleurVan(D.pd.pistes[s.ref]) : 'geen') : vak(s.s === SOORT.BUS ? 'bus' : 'lopen'), vers: () => { if (bladOp === 'route') toonRoute(false, false); else if (bladOp === 'plan') samen.toonPlan(false); } }); Object.assign(DOE, routemeld.DOE);
    samen = maakSamen({ TEGEL, rijVerwacht: () => !!rijen?.heeft() && routeModus() !== 'niets', $, D, S, R, map, net, stand, toon, sluit, tabAan, melding, vraag, openZoek, merk, pas, midden, seg, schakel, knopA, tip, leegte, bord, vak, kop, maat, plek, kleurVan, pnaam, SOORTNAAM, dagNaam, kmu, deel, startGps, zetHalf, tekenRoute, toonRoute, zetRoute, routeModus, opties, herstelFav, volgUit, routeKlein: () => onderweg.klein(), routemeld, sneeuw: () => sneeuw.wens, mist: () => mist, bladOp: () => bladOp, kan: d => !!DOE[d] });
    const spraak = maakSpraak({ $, D, S, R, net, stand, mist: () => mist, index: () => index, toon, melding, vraag, merk, startGps, zetRoute, plek, opties, routeModus, avond, herkomst, PLEKNAAM, wens: t => wens.zegWens(t), functie: (l, r) => functies?.hoort(l, r), help: l => helpdesk('hoort', l), zon: () => zon, vandaag: morgen => vandaag.zin(morgen), ga: (p, e) => wens.ga(p, e), bladOp: () => bladOp, teken: q => q.t === 'p' ? bord(kleurVan(D.pd.pistes[q.id])) : vak(q.t === 'l' ? D.liften[q.id].soort : q.t === 'e' || q.c === 'plaats' ? 'punt' : ['top', 'col'].includes(q.c) ? 'berg' : q.c), doe: d => { const [a, ...r] = d.split(':'); return (DOE[a] || samen.DOE[a])?.(...r); } }); Object.assign(DOE, spraak.DOE); Object.assign(DOE, maakFeedback({ $, D, S, toon, tabAan, seg, melding, vraag, deel, hoor: () => spraak.hoor, bladOp: () => bladOp, naamPiste: pnaam, geef: geefBestand, sluit, map, geschiedenis, doe: d => { const [a, ...r] = d.split(':'); return (DOE[a] || samen?.DOE[a] || gebieden?.DOE[a])?.(...r); } }).DOE);
    deelDag = maakDeelDag({ $, map, Spoor, toon, seg, icoon, melding, geefBestand, dagNaam, kmu, TEMPO, bladOp: () => bladOp, fotos: () => fotos }); Object.assign(DOE, deelDag.DOE);
    let begonnen; const begin = new Promise(ok => { begonnen = ok; }); /* de kaart staat in beeld */ sneeuw = maakSneeuw({ begin, $, D, S, F, map, stand, melding, schakel, pnaam, avond, bladOp: () => bladOp, fc, punt, toonFilter }); Object.assign(DOE, sneeuw.DOE);
    gebieden = maakGebieden({ S, toon, tip, melding, vraag, icoon, haalPak, bladOp: () => bladOp, spoorAan: () => spoorAan(), spoorStop: () => spoorZet(false) });
    groepsDag = maakGroepsdag({ $, D, map, toon, tabAan, schakel, icoon, melding, leegte, pas, dagModus, dagNaam, deelDag, samen, bladOp: () => bladOp }); Object.assign(DOE, groepsDag.DOE);
    reis = maakReis({ $, D, S, Spoor, map, ml, toon, tabAan, icoon, bord, melding, leegte, knopA, dagModus, sluit, volgUit, dagNaam, dagInhaal, zoekers, hoogte, spoorTekst: spoorHier, kmu, deelDag, bladOp: () => bladOp, dagen: toonDagen, open: d => DOE.dagkies(d) }); Object.assign(DOE, reis.DOE);
    vallen = maakVallen({ $, D, S, Spoor, map, samen, spoorAan, toon, toonDag, melding, schakel, knopA, tip, kop, maat, pas, zetHalf, zetLaag, dagPas, dagen: toonDagen, midden, merk, tabAan, dagNaam, kmu, volgUit, bladOp: () => bladOp, groepVers: () => groepVers() }); Object.assign(DOE, vallen.DOE);
    invoer = maakInvoer({ toon, melding, icoon, tip, tabAan, dagNaam, bladOp: () => bladOp, spoorTekst, spoorSchrijf, kmu, cijfersVan, open: d => DOE.dagkies(d) }); Object.assign(DOE, invoer.DOE);
    topscherm = maakTopscherm({ $, ml, map, D, Spoor, pas, zetHalf, tekenDag, zoekers, pnaam, bord, kleurVan, bladOp: () => bladOp, toonDag, versNaast: invoer.versNaast, stil: () => matchMedia('(prefers-reduced-motion: reduce)').matches }); Object.assign(DOE, topscherm.DOE); tijden = maakTijden({ $, D, S, map, Spoor, toon, bord, kop, icoon, kleurVan, pnaam, dagNaam, zetKeuze, pas, leegte, bladOp: () => bladOp, toonDag, open: (t, id) => DOE.open(t, id) }); Object.assign(DOE, tijden.DOE); window.kaartTest.tijden = tijden;
    camera = maakCamera({ toon, melding, icoon, tip, tabAan, bladOp: () => bladOp, spoorTekst: () => { spoorSchrijf(); return spoorTekst(dag(new Date())); }, fotos: () => fotos && { neemFotos: fotos.neemFotos, kies: DOE.fotokies, toon: DOE.fotos, leesFoto, gpsUitGpmf } }); Object.assign(DOE, camera.DOE);
    zetStations(D.pd.pistes); wens = maakWens({ $, D, S, R, net, stand, toon, melding, bord, pnaam, tip, sneeuw: () => sneeuw.wens, routeModus, opties, plek, merk, startGps, zetRoute, bladOp: () => bladOp, doe: d => DOE[d](), ster: id => sterren?.wens(id) }); Object.assign(DOE, wens.DOE);
    rondjes = maakRondjes({ $, D, S, R, Spoor, map, net, stand, toon, tabAan, melding, bord, vak, kop, tip, leegte, seg, pas, plek, merk, pnaam, kleurVan, SOORTNAAM, routeModus, opties, samen, versheid, dagNaam, volg: VOLG, zetKeuze, zetHalf, tekenDag, startGps, wens: () => wens, bladOp: () => bladOp }); Object.assign(DOE, rondjes.DOE); window.kaartTest.rondjes = rondjes;
    sterren = maakSterren({ $, D, S, R, net, bord, pnaam, kleurVan, schakel, seg, leegte, tip, toon, melding, tabAan, toonPiste, toonDag, dag: () => Spoor.u, jacht: () => jacht, bladOp: () => bladOp }); Object.assign(DOE, sterren.DOE); window.kaartTest.sterren = sterren;
    onderweg = maakOnderweg({ routemeld, $, D, S, R, map, melding, merk, bord, vak, pnaam, kleurVan, SOORTNAAM, routeModus, rekenRoute, tekenRoute, toonRoute, sluit, startGps, routeStap, bladOp: () => bladOp, tour: () => !!nieuw?.bezig() }); Object.assign(DOE, onderweg.DOE);
    if (!APP) { zak = maakZak({ $, map, wakker, melding, loopt: () => spoorAan(), gaten: () => Spoor.gaten, gpsT: () => S.gps?.t || 0, naUit: () => { if (tekenLater) { const [e] = tekenLater; tekenLater = null; getekend = null; toonGps(e); } plekbalk(); if (bladOp === 'dag') toonDag(); } }); Object.assign(DOE, zak.DOE); window.kaartTest.zak = zak; }
    fotos = maakFotos({ $, D, S, F, Spoor, map, ml, zoekers, toon, melding, vraag, icoon, tip, leegte, schakel, sluit, dagNaam, deelDag, bladOp: () => bladOp, geschiedenis, spoorTekst, hoogte, tekenDag, dagModus, spoorDagen: () => alleDagen(true), wijsAan, openDag: toonDag, toonFilter, tabAan }); Object.assign(DOE, fotos.DOE); window.kaartTest.fotos = fotos;
    S.speelMag = () => Spoor.klaar?.p.length > 4;
    vlucht = maakVlieg({ $, D, S, Spoor, map, icoon, bord, vak, pnaam, kleurVan, SOORTNAAM, melding, hoogteVeld, volgUit, tekenDag, bladOp: () => bladOp }); Object.assign(DOE, vlucht.DOE); window.kaartTest.vlieg = vlucht;
    zon = maakZon({ D, S, F, map, melding, schakel, sluit, toonEten, haalWeer, volgUit, bladOp: () => bladOp, geschiedenis, soorten: () => sneeuw.wens.so(), ruil: () => mist?.uit() }); Object.assign(DOE, zon.DOE); window.kaartTest.zon = zon;
    mist = maakMist({ D, S, F, map, toon, tabAan, melding, schakel, seg, tip, sluit, volgUit, bladOp: () => bladOp, geschiedenis, ruil: () => { const z = zon.staat, t = { dag: z.dag, min: z.min, nu: z.nu }; return zon.uit() ? t : null; } }); Object.assign(DOE, mist.DOE); window.kaartTest.mist = mist;
    jacht = maakJacht({ $, D, S, R, F, map, stand, toon, toonDag, toonPiste, toonFilter, tabAan, seg, schakel, tip, leegte, bord, icoon, melding, pas, zetHalf, dagNaam, deelDag, groepsDag, samen, avond, fc, lijn, dagInhaal, bladOp: () => bladOp, doe: d => DOE[d]() }); Object.assign(DOE, jacht.DOE); window.kaartTest.jacht = jacht;
    nieuw = maakNieuw({ $, D, S, F, toon, dagInhaal, dagen: alleDagen, vak, icoon, zetHalf, doe: d => { const [a, ...r] = d.split(':'); return (DOE[a] || samen.DOE[a] || gebieden.DOE[a])(...r); }, link: h => samen.openLink(h), map, overzicht: () => pas(GB.overzicht, 12), vraag, route: () => onderweg.loopt(), bezet: () => andersOpen(), wacht: ms => new Promise(r => setTimeout(r, ms)), melding, schakel, bladOp: () => bladOp, kan: n => !!(DOE[n] || samen.DOE[n]), loopt: () => bezigOpBerg(), dagLoopt: () => spoorAan() }); Object.assign(DOE, nieuw.DOE);
    meer = maakMeer({ $, S, toon, tegels: l => functies.tegels(l), seg, icoon, nieuw, gebieden, bijwerken, samen, rijen: () => rijen, heeftSchil, haalApk, bladOp: () => bladOp, doe: d => DOE[d]() }); Object.assign(DOE, meer.DOE); window.kaartTest.meer = meer; { const stip = () => meer.stip(!!nieuw.nieuws.stip()); stip(); addEventListener('pkbewaar', e => { if (e.detail === 'nieuws') stip(); }); } // iets nieuws nog niet bekeken: een stipje op de knop
    vandaag = maakVandaag({ $, D, S, R, net, stand, toon, tabAan, schakel, tip, bord, vak, pnaam, kmu, samen, sneeuw: () => sneeuw.wens, wens, mist, opties, routeModus, haalWeer, openZoek, naThuis, groepVers, bladOp: () => bladOp, klein: () => onderweg.klein(), tour: () => nieuw.bezig() || nieuw.nieuws.komt(), loopt: bezigOpBerg, harry: () => nieuw.nieuws.regel() + nieuw.deur('vd:harry'), doe: d => { const [a, ...r] = d.split(':'); return (DOE[a] || samen.DOE[a])?.(...r); },
      route: (van, naar, ochtend) => { merk([]); wens.terug(); S.rt = 'route'; R.van = van; R.naar = naar; S.wanneer = ochtend ? 'morgen' : null; bewaar('route', R); toonRoute(); }, plek }); Object.assign(DOE, vandaag.DOE);
    buslijnen = maakBuslijnen({ icoon, $, S, F, map, net, toon, tabAan, toonFilter, toonPlek, toonRoute, melding, schakel, knopA, tip, vak, dagNaam, pas, midden, volgUit, merk, samen, bladOp: () => bladOp, klein: () => onderweg.klein() }); Object.assign(DOE, buslijnen.DOE); window.kaartTest.buslijnen = buslijnen;
    cams = maakCams({ S, F, map, toon, toonFilter, toonPiste, toonLift, weer: () => weer, toonRoute, schakel, icoon, tip, merk, midden, ruimte, volgUit, tabAan, samen: () => samen, bladOp: () => bladOp, klein: () => onderweg.klein() }); Object.assign(DOE, cams.DOE); window.kaartTest.cams = cams;
    rijen = maakRijen({ S, D, F, map, stand, toon, toonFilter, toonLift, vak, icoon, tip, schakel, melding, cams, tabAan, SOORTNAAM, spoor: () => spoorTekst(dag(new Date())) + (Spoor.buf?.length ? Spoor.buf.join('\n') + '\n' : ''), loopt: () => spoorAan(), instel: () => meer.instel(), bladOp: () => bladOp, klein: () => onderweg.klein() }); Object.assign(DOE, rijen.DOE); window.kaartTest.rijen = rijen;
    weer = maakWeer({ $, S, stand, toon, tabAan, tip, versheid, mist, cams, haalWeer, hulp: hulpBlok, doe: DOE, klein: () => onderweg.klein(), bladOp: () => bladOp }); Object.assign(DOE, weer.DOE);
    functies = maakFuncties({ $, S, GB, gebieden: GEBIEDEN.length, buskleur: BUSKLEUR, bus: () => !!net.bus || !!S.busWacht && GB.schil, reis: () => !!reis.knop(), groep: () => samen.inGroep(), sluitZoek, kan: n => !!(DOE[n] || samen.DOE[n] || gebieden.DOE[n]), doe: d => { const [a, ...r] = d.split(':'); return (DOE[a] || samen.DOE[a] || gebieden.DOE[a])(...r); } }); Object.assign(DOE, functies.DOE);
    if (F.sat) zetSat(F.sat).catch(() => {}); await kiesStijl(map, D, stijlKeuze(), false); if (gewoon) jacht.verf(); else hervul(); opKaart(); merk([]); drieD.start(diep, begin); await eersteBeeld(map); $('#begin').classList.add('weg'); setTimeout(() => $('#begin').remove(), 450);
    await Promise.race([new Promise(naBeeld), new Promise(ok => setTimeout(ok, 600))]); naHetBegin(map); begonnen(); cams.laag(); rijen.begin(); // eerst laten zien, dan de rest. In een tabblad op de achtergrond komt er geen beeld: dan na een halve seconde
    map.addControl(new ml.ScaleControl({ maxWidth: 90 }), 'top-left'); $('.maplibregl-ctrl-top-left').style.display = 'none';
    addEventListener('resize', () => schik(false));
    volgLetters(map); addEventListener('letters', () => dispatchEvent(new Event('resize')));
    if (VAST && !stand.vanVandaag) { try { const d = await (await fetch('./stand.json')).json(); if (!stand.data || d.t > stand.data.t) { stand.zet(d); standChip(); hervul(); } } catch { /* zonder stand werkt de kaart ook */ } }
    ververs(); offline(); haalWeer(); setTimeout(() => mist.haal(), 4000); { S.busWacht = true; let t = setTimeout(() => { t = 0; laadBus(); }, 2500); map.once('idle', () => { if (t) { clearTimeout(t); laadBus(); } }); } // na de eerste namen en pijlen op de kaart, anders hapert juist het eerste beeld
    setInterval(() => { if (!document.hidden) { ververs(); huisCheck(); dagBij(); } }, 180000); setInterval(() => { if (!document.hidden) { standChip(); eetChip(); } }, 60000); // om 17:00 wordt Vandaag Morgen
    document.addEventListener('visibilitychange', () => { gpsZuinig(); if (document.hidden) { if (Spoor.buf) { Spoor.weg ||= Date.now(); Spoor.gaten.beeld(true, Date.now()); } } else { Spoor.gaten?.beeld(false, Date.now()); ververs(); schermAan(); spoorTerug(); dagBij(); } }); setInterval(() => { if (!document.hidden && navigator.onLine) { herstel(map); drieD.probeer(); } }, 20000); addEventListener('online', () => { herstel(map); drieD.probeer(); ververs(); haalWeer(); if (!S.offline) offline(); }); addEventListener('offline', standChip); addEventListener('pagehide', spoorSchrijf); document.addEventListener('visibilitychange', () => { if (document.hidden) return spoorSchrijf(); const nu = dag(new Date()); if (nu !== Spoor.nu) { if (Spoor.dag === Spoor.nu) Spoor.dag = nu; Spoor.nu = nu; } { dagTab(); if (bladOp === 'dag') toonDag(); } }); dagTab();
    { const neem = k => { if (k === 'favoriet') { S.fav = haal(k, []); herstelFav(); } else if (k === 'punten') S.punten = haal(k, []); else if (k === 'gereden') S.gereden = new Set(haal(k, [])); }; addEventListener('storage', e => { for (const k of ['favoriet', 'punten', 'gereden']) if (e.key === sleutel(k)) neem(k); }); addEventListener('pkvers', () => { neem('favoriet'); neem('gereden'); jacht.verf(); jacht.stil(); }); } // iets veranderde buiten dit scherm om: een ander tabblad, of je andere telefoon
    addEventListener('hashchange', () => { if (openLink()) { vandaag.link(); nieuw.nieuws.link(); } }); const link = openLink(), eerste = !haal('gezien', false); if (link) bewaar('gezien', true); else if (eerste) { bewaar('gezien', true); bewaar('harrysinds', dag(new Date())); toonOver(true); }
    onderweg.verder(); gpsBijStart(); spoorVerder(); waak.kijk(); setTimeout(() => { if (bladOp !== 'dag') dagInhaal().catch(() => {}); }, 8000); setInterval(() => { if (!document.hidden && S.gps) { gpsWek(); oudeStip(); } }, 15000);
    bijwerken.gestart(); invoer.uitAndroid(); nieuw.nieuws.start({ link, eerste }); /* eerst het kaartje, daarna Vandaag */ vandaag.vanzelf({ link, eerste });
  } catch (e) { console.error(e); bijwerken.mislukt(); window.laadFout(e); terugWeg($('#begin')); }
})();
