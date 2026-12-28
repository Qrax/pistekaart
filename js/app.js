import { $, esc, norm, getal, meters, duur, klok, dag, datum, nuSec, minNaarTijd, bewaar, haal, KLEUR, KLEURNAAM } from './hulp.js';
import { icoon } from './iconen.js';
import { Net, afstand, SOORT } from './route.js';
import { Stand } from './stand.js';
import { Zoeker, leesPunten, schoon, verwerk } from './dag.js';
import { PAKKEN, VERSIE } from './pakket.js';
import { APP, APK, APKVERSIE } from './config.js';
import { maakKaart, vul, zetPak, hoogte, ml, fc, lijn, punt } from './kaart.js';

document.querySelectorAll('[data-i]').forEach(e => { e.innerHTML = icoon(e.dataset.i); });

const D = {}; let map, net, stand;
const F0 = { kleur: { groen: true, blauw: true, rood: true, zwart: true, vrij: true, geen: true }, alleenOpen: false, vlak: false, geenSleep: false, plek: { eten: true, wc: true, hulp: true, uitzicht: false, ski: false, winkel: false, bus: false } };
const F = { ...F0, ...haal('filter', {}) }; F.kleur = { ...F0.kleur, ...F.kleur }; F.plek = { ...F0.plek, ...F.plek };
const R = { van: null, naar: null, bord: true, max: 2, geenSleep: false, geenBus: false, alleenOpen: true, ...haal('route', {}) };
const S = { tab: 'kaart', gps: null, volg: false, koers: null, gereden: new Set(haal('gereden', [])), punten: haal('punten', []), openKeuze: 'l', etenPiste: true, kies: null, weer: haal('weer', null), res: null };
const SOORTNAAM = { gondel: 'Gondel', kabelbaan: 'Kabelbaan', stoeltjeslift: 'Stoeltjeslift', sleeplift: 'Sleeplift', touwlift: 'Touwlift', loopband: 'Loopband' };
const PLEKNAAM = { eten: 'Eten en drinken', wc: 'Toilet', hulp: 'Hulp', winkel: 'Winkel', ski: 'Skiwinkel', bus: 'Bushalte', uitzicht: 'Uitzicht', top: 'Top', col: 'Pas', plaats: 'Plaats' };
const VOLG = ['Châtel', 'Avoriaz', 'Montriond', 'Morzine', 'Les Gets', 'Torgon', "La Chapelle d'Abondance", 'Abondance'];

// ---------- kleine bouwstenen
const kleurVan = p => p.kleur || 'geen';
const pnaam = p => p.naam || (p.soort === 'verbinding' || !p.kleur ? 'Verbindingsstuk' : `${KLEURNAAM[p.kleur]}e piste zonder naam`.replace('Groene', 'Groene').replace('Roode', 'Rode').replace('Freeridee', 'Freeride'));
const bord = (k, t = '') => `<span class="bord" style="--k:${KLEUR[k]}">${t}</span>`;
const vak = i => `<span class="bord vk">${icoon(i)}</span>`;
const STN = { o: 'Open', d: 'Dicht', m: 'Deels open', w: 'Wordt klaargemaakt' };
const st = (s, t) => `<span class="st ${s || 'x'}">${t || STN[s] || 'Stand onbekend'}</span>`;
const maat = (n, w) => `<div><b>${w}</b><span>${n}</span></div>`;
const tip = (t, k = '', i = 'let') => `<div class="tip ${k}">${icoon(i)}<div>${t}</div></div>`;
const versheid = t => { if (!t) return ''; const d = new Date(t); return dag(d) === dag(new Date()) ? 'stand van ' + klok(d) : 'laatste stand is van ' + datum(d); };
const liftTijd = s => s && s.van != null ? `${minNaarTijd(s.van)}–${s.tot != null ? minNaarTijd(s.tot) : '?'}` : '';
const herkomst = () => S.gps ? S.gps.ll : map.getCenter().toArray();

function melding(t, knop, doe, ms = 5000) {
  const m = $('#melding'); m.innerHTML = `<span>${esc(t)}</span>${knop ? `<button>${esc(knop)}</button>` : ''}`; m.hidden = false; clearTimeout(melding.t);
  if (knop) $('button', m).onclick = () => { m.hidden = true; doe(); };
  if (ms) melding.t = setTimeout(() => { m.hidden = true; }, ms);
}

// ---------- blad
const blad = $('#blad'), inhoud = $('#inhoud');
let bladOp = null;
function toon(html, o = {}) {
  const zelfde = o.id && bladOp === o.id, sc = inhoud.scrollTop;
  inhoud.innerHTML = html; blad.hidden = false; bladOp = o.id || null;
  if (!zelfde) { blad.classList.toggle('vol', !!o.vol); inhoud.scrollTop = 0; blad.style.animation = 'none'; blad.offsetWidth; blad.style.animation = ''; } else inhoud.scrollTop = sc;
  maatBlad();
}
function maatBlad() {
  document.body.classList.toggle('blad-open', !blad.hidden);
  const h = blad.hidden ? 0 : blad.offsetHeight, smal = innerWidth < 820;
  document.body.classList.toggle('blad-hoog', smal && h > innerHeight * .52);
  document.documentElement.style.setProperty('--op', smal ? h + 'px' : '0px');
}
function sluit(naarKaart = true) {
  blad.hidden = true; bladOp = null; maatBlad(); map.getSource('keuze').setData(fc([])); map.getSource('spoor').setData(fc([]));
  if (naarKaart) tabAan('kaart');
}
const ruimte = () => innerWidth < 820 ? { top: 120, left: 40, right: 74, bottom: 40 + Math.min(blad.hidden ? 0 : blad.offsetHeight, innerHeight * .5) } : { top: 60, left: 460, right: 90, bottom: 60 };
function pas(cs, z = 15.2) {
  const b = new ml.LngLatBounds(); cs.forEach(c => b.extend(c)); map.fitBounds(b, { padding: ruimte(), maxZoom: z, duration: 700, pitch: map.getPitch(), bearing: map.getBearing() });
}
{ // slepen aan de greep
  let y0 = null, h0 = 0, g = $('#greep');
  g.addEventListener('pointerdown', e => { y0 = e.clientY; h0 = blad.offsetHeight; g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointermove', e => { if (y0 == null) return; const d = e.clientY - y0; blad.style.transform = d > 0 ? `translateY(${d}px)` : ''; if (d < -30) { blad.classList.add('vol'); } });
  g.addEventListener('pointerup', e => { const d = e.clientY - y0; y0 = null; blad.style.transform = ''; if (d > 70) blad.classList.contains('vol') && d < innerHeight * .45 ? blad.classList.remove('vol') : sluit(); else if (Math.abs(d) < 6) blad.classList.toggle('vol'); maatBlad(); });
}
function tabAan(t) { S.tab = t; document.querySelectorAll('#balk button').forEach(b => b.classList.toggle('aan', b.dataset.do === 'tab:' + t)); }

// ---------- piste
function profiel(p) {
  const z = p.prof, n = z.length, W = 340, H = 84, lo = Math.min(...z), hi = Math.max(...z), sp = Math.max(hi - lo, 30);
  const x = i => 4 + i / (n - 1) * (W - 8), y = v => 14 + (1 - (v - lo) / sp) * (H - 34);
  const pt = z.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`), d = p.len / (n - 1); let vl = '';
  for (let i = 0; i < n - 1; i++) if ((z[i] - z[i + 1]) / d < .045) vl += `M${pt[i]}L${pt[i + 1]}`;
  return `<div class="prof"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Hoogteprofiel van ${hi} naar ${lo} meter"><path d="M4,${H - 14}L${pt.join('L')}L${W - 4},${H - 14}Z" fill="${KLEUR[kleurVan(p)]}" opacity=".14"/><path d="M${pt.join('L')}" fill="none" stroke="${KLEUR[kleurVan(p)]}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="${vl}" fill="none" stroke="#ff9d00" stroke-width="4.5" stroke-linecap="round"/><text x="4" y="10">${getal(z[0])} m</text><text x="${W - 4}" y="${H - 2}" text-anchor="end">${getal(z[n - 1])} m</text></svg></div>`;
}
function toonPiste(id, vlieg) {
  const p = D.pd.pistes[id], s = stand.piste(id), delen = stand.pisteDelen(id), k = kleurVan(p);
  const cs = p.w.flatMap(i => D.pd.wegen[i].c);
  map.getSource('keuze').setData(fc(p.w.map(i => lijn(D.pd.wegen[i].c, {}))));
  const oud = delen.length && !stand.vanVandaag;
  const overdag = avond() && s !== 'o' && { o: 'Nu dicht, was vandaag open', m: 'Nu dicht, was vandaag deels open' }[stand.dagPiste(id)];
  const uitleg = !delen.length ? 'De officiële site noemt deze piste niet apart' : oud ? versheid(delen[0].t) : versheid(delen[0].t);
  let l = '';
  if (delen.length > 1 && !oud) l = `<ul>${delen.map(d => `<li><span>${esc(d.naam)}</span>${st(d.s)}</li>`).join('')}</ul>`;
  const rel = p.vlak >= 80 ? tip(`${meters(p.vlak)} vlak (oranje in het profiel). Hou op je snowboard vaart voordat je daar bent.`) : '';
  toon(`<div class="kop">${bord(k)}<div><h2>${esc(pnaam(p))}</h2><p>${k === 'geen' ? 'Verbinding' : KLEURNAAM[k]} · ${esc(p.station)}</p></div></div>
    <div class="stand">${st(oud ? null : s, overdag)}<small>${uitleg}</small>${overdag ? '' : l}</div>
    <div class="maten">${maat('lang', meters(p.len))}${maat('omlaag', getal(p.top - p.dal) + ' m')}${maat('steilste stuk', Math.max(0, p.steil) + '%')}${maat('bovenaan', getal(p.top) + ' m')}</div>
    ${p.prof.length > 3 ? profiel(p) : ''}${rel}
    <div class="kn"><button class="k hoofd" data-do="naar:p:${id}">${icoon('route')}Route hierheen</button><button class="k" data-do="gereden:${id}" aria-pressed="${S.gereden.has(id)}">${icoon('vink')}${S.gereden.has(id) ? 'Gereden' : 'Afvinken als gereden'}</button></div>`, { id: 'p' + id });
  if (vlieg) pas(cs); S.laatste = () => toonPiste(id);
}

// ---------- lift
function liftStand(id) {
  const s = stand.lift(id), t = liftTijd(s);
  if (!s) return { h: st(null), t: '', u: 'De officiële site meldt deze lift niet' };
  if (s.oud) return { h: st(null, 'Stand onbekend'), t, u: versheid(s.t) };
  if (avond() && s.s !== 'o' && stand.dagLift(id)?.s === 'o') return { h: st('d', 'Nu dicht, was vandaag open'), t, u: versheid(s.t), s: 'd' };
  if (s.reden === 'na') return { h: st('d', 'Dicht voor vandaag'), t, u: 'sloot om ' + minNaarTijd(s.tot), s: 'd' };
  if (s.reden === 'voor') return { h: st('w', 'Gaat open om ' + minNaarTijd(s.van)), t, u: versheid(s.t), s: 'w' };
  const over = s.s === 'o' && s.tot != null ? Math.round(s.tot - nuSec() / 60) : null;
  return { h: st(s.s, over != null && over <= 45 ? `Nog ${over} min open` : null), t, u: versheid(s.t), s: s.s, over };
}
function toonLift(id, vlieg) {
  const l = D.liften[id], q = liftStand(id), s = stand.lift(id);
  map.getSource('keuze').setData(fc([lijn(l.c, {})]));
  const extra = [l.zit && `${l.zit} personen per ${l.soort === 'stoeltjeslift' ? 'stoel' : 'cabine'}`, l.kap && 'met kap', l.warm && 'verwarmd', l.beide && 'ook naar beneden te nemen'].filter(Boolean).join(', ');
  toon(`<div class="kop">${vak(l.soort)}<div><h2>${esc(l.naam || SOORTNAAM[l.soort])}</h2><p>${SOORTNAAM[l.soort]} · ${esc(l.station)}</p></div></div>
    <div class="stand">${q.h}<small>${q.u}</small></div>
    <div class="maten">${maat('vandaag', q.t || 'Niet gemeld')}${maat('duurt', (l.min < 1 ? 1 : Math.round(l.min)) + ' min')}${maat('omhoog', getal(l.h1 - l.h0) + ' m')}${maat('bovenaan', getal(l.h1) + ' m')}</div>
    ${extra ? `<p class="bij">${extra[0].toUpperCase() + extra.slice(1)}.</p>` : ''}
    ${s && !q.t && !s.oud ? tip('Voor deze lift staan geen tijden online. Kijk op het bord bij de lift hoe laat hij sluit.', 'kalm', 'klok') : ''}
    ${l.soort === 'sleeplift' || l.soort === 'touwlift' ? tip('Sleeplift: met een snowboard lastiger. In de routeplanner kun je sleepliften vermijden.') : ''}
    <div class="kn"><button class="k hoofd" data-do="naar:l:${id}">${icoon('route')}Route naar deze lift</button><button class="k" data-do="van:l:${id}">Vanaf boven vertrekken</button></div>`, { id: 'l' + id });
  if (vlieg) pas(l.c); S.laatste = () => toonLift(id);
}

// ---------- plekken
const uren = t => t.replace(/\bMo\b/g, 'ma').replace(/\bTu\b/g, 'di').replace(/\bWe\b/g, 'wo').replace(/\bTh\b/g, 'do').replace(/\bFr\b/g, 'vr').replace(/\bSa\b/g, 'za').replace(/\bSu\b/g, 'zo').replace(/\bPH\b/g, 'feestdagen').replace(/\boff\b/g, 'dicht').replace(/\bDec\b/g, 'dec').replace(/\bJun\b/g, 'juni').replace(/\bJul\b/g, 'juli').replace(/\bAug\b/g, 'aug').replace(/\bApr\b/g, 'apr').replace(/\bJan\b/g, 'jan').replace(/\bFeb\b/g, 'feb').replace(/\bSep\b/g, 'sept').replace(/\bNov\b/g, 'nov').replace(/\bMay\b/g, 'mei').replace(/\bMar\b/g, 'mrt').replace(/\bOct\b/g, 'okt').replace(/;\s*/g, ', ').replace(/-/g, '–');
function toonPlek(i, vlieg) {
  const q = D.plekken[i], d = S.gps ? afstand(S.gps.ll, q.ll) : null;
  map.getSource('keuze').setData(fc([]));
  const tel = q.tel?.split(';')[0].trim(), web = q.web && (/^https?:/.test(q.web) ? q.web : 'https://' + q.web);
  toon(`<div class="kop">${vak(q.c === 'top' || q.c === 'col' ? 'berg' : q.c === 'plaats' ? 'punt' : q.c)}<div><h2>${esc(q.n || q.s || PLEKNAAM[q.c])}</h2><p>${esc(q.c === 'plaats' ? 'Plaats' : q.s || PLEKNAAM[q.c])}${q.keuken || q.zoek ? ' · ' + esc(q.keuken ? q.keuken.replace(/[;_]/g, ' ') : q.zoek) : ''}</p></div></div>
    <div class="maten">${maat('hoogte', getal(q.h) + ' m')}${d != null ? maat('hemelsbreed', meters(d)) : ''}${q.c === 'eten' ? maat('ligging', q.dp < 130 && q.h > 1150 ? 'Aan de piste' : q.h > 1400 ? 'Op de berg' : 'In het dorp') : ''}</div>
    ${q.open ? `<div class="stand"><span>${esc(uren(q.open))}</span><small>openingstijd volgens OpenStreetMap, kan in de feestweek anders zijn</small></div>` : q.c === 'eten' ? `<p class="bij" style="margin-top:12px">Openingstijden zijn niet bekend.${tel ? ' Bel even als je er speciaal heen gaat.' : ''}</p>` : ''}
    <div class="kn"><button class="k hoofd" data-do="naar:q:${i}">${icoon('route')}Route hierheen</button>${tel ? `<a class="k" href="tel:${esc(tel.replace(/[^+\d]/g, ''))}">${icoon('tel')}Bellen</a>` : ''}${web ? `<a class="k" href="${esc(web)}" target="_blank" rel="noopener">${icoon('web')}Website</a>` : ''}</div>`, { id: 'q' + i });
  if (vlieg) map.flyTo({ center: q.ll, zoom: Math.max(map.getZoom(), 15), padding: ruimte(), duration: 700 });
  merk([{ ll: q.ll, n: q.n || '', k: '#d21f2f' }]); S.laatste = () => toonPlek(i);
}
let merkjes = [];
function merk(l) { merkjes = l; map.getSource('punten').setData(fc([...S.punten.map(p => punt(p.ll, { n: p.naam, k: '#7b3f98' })), ...l.map(p => punt(p.ll, { n: p.n, k: p.k }))])); }

async function toonPunt(ll, o = {}) {
  const h = await hoogte(ll), b = net.bijPiste(ll, 150), eigen = S.punten.findIndex(p => afstand(p.ll, ll) < 3);
  const g = ll[1].toFixed(5) + ', ' + ll[0].toFixed(5); S.punt = h ? [ll[0], ll[1], h] : ll;
  merk(o.gps || eigen >= 0 ? [] : [{ ll, n: '', k: '#d21f2f' }]);
  toon(`<div class="kop">${vak(o.gps ? 'gps' : 'punt')}<div><h2>${esc(eigen >= 0 ? S.punten[eigen].naam : o.gps ? 'Hier ben je' : 'Punt op de kaart')}</h2><p>${b ? (b.d < 25 ? 'Op ' : `${meters(b.d)} van `) + esc(pnaam(D.pd.pistes[b.p])) : 'Niet bij een piste'}</p></div></div>
    <div class="maten">${h ? maat('hoogte', getal(h) + ' m') : ''}${o.gps ? maat('nauwkeurig op', meters(S.gps.acc)) : ''}<div style="grid-column:span 2"><b>${g}</b><span>coördinaten</span></div></div>
    <div class="kn">${o.gps ? '' : `<button class="k hoofd" data-do="naar:x">${icoon('route')}Route hierheen</button>`}<button class="k ${o.gps ? 'hoofd' : ''}" data-do="deelplek">${icoon('deel')}Deel deze plek</button>${eigen >= 0 ? `<button class="k" data-do="puntweg:${eigen}">${icoon('weg')}Verwijderen</button>` : `<button class="k" data-do="puntop">${icoon('plus')}Bewaar als punt</button>`}</div>
    ${o.gps ? hulpBlok() : ''}`, { id: o.gps ? 'gps' : 'x' });
  S.laatste = null;
}
const hulpBlok = () => tip('<b>Hulp nodig?</b> Bel <a href="tel:112">112</a>, in Frankrijk en in Zwitserland. In Zwitserland haalt <a href="tel:1414">1414</a> (Rega) je met de helikopter. Noem de coördinaten hierboven.', 'rood', 'hulp');

// ---------- zoeken
let index = null;
function maakIndex() {
  index = [];
  D.pd.pistes.forEach(p => { if (p.naam) index.push({ z: norm(p.naam), n: p.naam, s: `${KLEURNAAM[kleurVan(p)]} · ${p.station}`, t: 'p', id: p.id, w: 2 + Math.min(p.len / 2000, 1) }); });
  D.liften.forEach(l => { if (l.naam && !l.weg) index.push({ z: norm(l.naam), n: l.naam, s: `${SOORTNAAM[l.soort]} · ${l.station}`, t: 'l', id: l.id, w: ['gondel', 'kabelbaan'].includes(l.soort) ? 3.5 : 2.4 }); });
  D.plekken.forEach((q, i) => { if (q.n && !q.weg) index.push({ z: norm(q.n), x: norm([q.zoek, (q.keuken || '').replace(/[;_]/g, ' '), q.c === 'eten' ? q.s : ''].join(' ')), n: q.n, s: `${q.c === 'plaats' ? 'Plaats' : q.s || PLEKNAAM[q.c]} · ${getal(q.h)} m`, t: 'q', id: i, c: q.c, w: q.c === 'plaats' ? (['village', 'town'].includes(q.s) ? 3.6 : 1) : q.piste ? 2 : 1 }); });
}
const SOORTWOORD = { eten: 'eten', restaurant: 'eten', bar: 'eten', lunch: 'eten', cafe: 'eten', wc: 'wc', toilet: 'wc', hulp: 'hulp', ehbo: 'hulp', dokter: 'hulp', bus: 'bus', skibus: 'bus', winkel: 'winkel', supermarkt: 'winkel', skiverhuur: 'ski', uitzicht: 'uitzicht' };
// hoeveel letters verschillen, met wisselen van twee letters als een fout; stopt boven max
function fout(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 9; let v2 = [], v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) { n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) n[j] = Math.min(n[j], v2[j - 2] + 1); } v2 = v; v = n; }
  return v[b.length];
}
function zoek(t) {
  const w = norm(t).split(' ').filter(Boolean); if (!w.length) return [];
  const hier = herkomst(), srt = w.length === 1 && SOORTWOORD[w[0]];
  if (srt) return D.plekken.map((q, i) => ({ q, i, d: afstand(q.ll, hier) })).filter(x => x.q.c === srt && !x.q.weg).sort((a, b) => a.d - b.d).slice(0, 25).map(({ q, i, d }) => ({ n: q.n || PLEKNAAM[q.c], s: `${q.s || PLEKNAAM[q.c]} · ${getal(q.h)} m · ${meters(d)} weg`, t: 'q', id: i, c: q.c }));
  return index.map(x => {
    let s = 0; const d = x.z.split(' ');
    for (const a of w) { const e = d.includes(a) ? 3 : d.some(q => q.startsWith(a)) ? 2 : a.length > 2 && x.z.includes(a) ? 1 : a.length > 3 && d.some(q => fout(a, q, a.length > 6 ? 2 : 1) <= (a.length > 6 ? 2 : 1) || (q.length > a.length && fout(a, q.slice(0, a.length), 1) <= 1)) ? .5 : 0; if (!e && a.length > 2 && x.x && (x.x.split(' ').some(q => q.startsWith(a) || (a.length > 4 && fout(a, q, 1) <= 1)))) { s += .8; continue; } if (!e) return null; s += e; }
    if (x.z === w.join(' ')) s += 4; return { x, s: s * 2 + x.w - Math.min(afstand(plek(x.t, x.id).ll, hier) / 9000, 2) };
  }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 40).map(a => a.x);
}
function plek(t, id) {
  if (t === 'p') { const p = D.pd.pistes[id], w = D.pd.wegen[(p.pad || p.w)[0]]; return { ll: [...w.c[0].slice(0, 2), p.top], naam: pnaam(p), t, id }; }
  if (t === 'l') { const l = D.liften[id]; return { ll: [...l.c[0].slice(0, 2), l.h0], naam: l.naam || SOORTNAAM[l.soort], t, id }; }
  if (t === 'lb') { const l = D.liften[id]; return { ll: [...l.c.at(-1).slice(0, 2), l.h1], naam: 'Boven bij ' + (l.naam || SOORTNAAM[l.soort]), t, id }; }
  const q = D.plekken[id]; return { ll: [...q.ll, q.h], naam: q.n || PLEKNAAM[q.c], t, id };
}
const zrij = x => `<button class="rij" data-do="gekozen:${x.t}:${x.id}">${x.t === 'p' ? bord(kleurVan(D.pd.pistes[x.id])) : vak(x.t === 'l' ? D.liften[x.id].soort : ['top', 'col'].includes(x.c) ? 'berg' : x.c === 'plaats' ? 'punt' : x.c)}<span class="m"><b>${esc(x.n)}</b><small>${esc(x.s)}</small></span>${x.t === 'p' && stand.piste(x.id) ? `<span class="r">${st(stand.piste(x.id))}</span>` : x.t === 'l' && stand.lift(x.id)?.s ? `<span class="r">${st(stand.lift(x.id).s)}</span>` : ''}</button>`;
function zoekLijst() {
  const t = $('#zoekveld').value, l = zoek(t); let h = '';
  if (!norm(t)) {
    if (S.kies) h += `<button class="rij" data-do="gekozen:gps">${vak('gps')}<span class="m"><b>Mijn plek</b><small>Via gps, werkt ook zonder internet</small></span></button><button class="rij" data-do="gekozen:kaart">${vak('punt')}<span class="m"><b>Aanwijzen op de kaart</b><small>Tik daarna op de plek</small></span></button>`;
    h += S.punten.map((p, i) => `<button class="rij" data-do="gekozen:e:${i}">${vak('punt')}<span class="m"><b>${esc(p.naam)}</b><small>Eigen punt</small></span></button>`).join('');
    const snel = ['Super-Châtel', 'Linga', 'Pré la Joux', 'Ardent', 'Prodains Express 3S', 'Crosets', 'Morgins-Foilleuse', 'Pléney'].map(n => index.find(x => x.t === 'l' && x.n === n)).filter(Boolean);
    h += `<p class="kopje">Snel naar</p>` + snel.map(zrij).join('');
  } else h = l.length ? l.map(zrij).join('') : `<p class="bij" style="padding:20px 0">Niets gevonden voor "${esc(t)}". Probeer een deel van de naam; accenten hoeven niet.</p>`;
  $('#zoeklijst').innerHTML = h;
}
function openZoek(kies) { S.kies = kies || null; $('#zoeker').hidden = false; const v = $('#zoekveld'); v.value = ''; v.placeholder = kies === 'van' ? 'Waar vertrek je?' : kies === 'naar' ? 'Waar wil je heen?' : 'Piste, lift, eten of dorp'; zoekLijst(); v.focus(); }
$('#zoekveld').addEventListener('input', zoekLijst);
function sluitZoek() { $('#zoeker').hidden = true; $('#zoekveld').blur(); }

// ---------- route
// 'nu': liften draaien en er is een stand van vandaag. 'dag': reken met wat er op de laatste skidag open was.
function routeModus() { const n = nuSec(); return stand.vanVandaag && n >= 8.5 * 3600 && n < 17 * 3600 ? 'nu' : stand.draaidag ? 'dag' : 'niets'; }
function rekenRoute() {
  S.res = null; const v = R.van?.t === 'gps' ? (S.gps ? { ...R.van, ll: S.gps.h ? [...S.gps.ll, S.gps.h] : S.gps.ll } : null) : R.van;
  if (!v || !R.naar) return;
  const modus = routeModus(), o = { bord: R.bord, max: R.max, geenSleep: R.geenSleep, geenBus: R.geenBus, alleenOpen: modus !== 'niets' && R.alleenOpen, streng: false, eindOnbekend: 16 * 60 };
  if (modus === 'nu') { o.lift = id => stand.lift(id); o.piste = id => stand.piste(id); } else if (modus === 'dag') { o.lift = id => stand.dagLift(id); o.piste = id => stand.dagPiste(id); }
  let t0 = modus === 'nu' ? nuSec() : null, r = net.zoek(v.ll, R.naar.ll, o, t0), let_ = [];
  if (!r && t0 != null) { const later = net.zoek(v.ll, R.naar.ll, o, null); if (later) { r = later; t0 = null; let_.push(['rood', 'Dit haal je vandaag niet meer: er sluit onderweg een lift. Dit is de route voor een dag dat je eerder vertrekt.']); } }
  if (!r && o.geenBus) { o.geenBus = false; t0 = modus === 'nu' ? nuSec() : null; r = net.zoek(v.ll, R.naar.ll, o, t0) || (t0 = null, net.zoek(v.ll, R.naar.ll, o, null)); if (r) { let_ = [['', 'Zonder skibus lukt het niet, dus hij zit toch in de route.']]; if (modus === 'nu' && t0 == null) let_.push(['rood', 'Dit haal je vandaag niet meer: er sluit onderweg een lift.']); } }
  if (!r && o.alleenOpen) { r = net.zoek(v.ll, R.naar.ll, { ...o, alleenOpen: false }, null); t0 = null; if (r) let_.push(['rood', `Er is geen route met alleen open pistes en liften. ${dichtIn(r, o)} Kijk op de borden of vraag de pistedienst.`]); }
  if (!r) { S.res = { geen: true }; return; }
  const dagnaam = stand.draaidag && (stand.draaidag === dag(new Date()) ? 'vandaag' : 'op ' + datum(new Date(stand.draaidag + 'T12:00')));
  if (modus === 'dag') let_.push(stand.vanVandaag ? ['kalm', `De liften staan nu stil. Deze route gebruikt wat ${dagnaam} open was. Kijk morgenochtend nog een keer.`] : ['', `Er is geen stand van vandaag. Deze route gebruikt wat ${dagnaam} open was. Kijk op de borden.`]);
  if (o.alleenOpen) {
    const weg = [...new Set(r.stappen.filter(x => (x.s === SOORT.LIFT && !o.lift(x.ref)) || (x.s === SOORT.PISTE && x.m > 150 && !(typeof x.ref === 'number' && o.piste(x.ref)))).map(x => x.s === SOORT.LIFT ? D.liften[x.ref].naam || SOORTNAAM[D.liften[x.ref].soort] : typeof x.ref === 'number' ? pnaam(D.pd.pistes[x.ref]) : 'het pisteveld'))];
    if (weg.length) let_.push(['kalm', `Niet gemeld of dit open is: ${weg.slice(0, 3).map(esc).join(', ')}${weg.length > 3 ? ` en nog ${weg.length - 3}` : ''}. Let daar op het bord.`]);
  }
  const te = r.stappen.filter(x => x.s === SOORT.PISTE && typeof x.ref === 'number' && RANG[kleurVan(D.pd.pistes[x.ref])] > R.max);
  if (te.length) let_.push(['', `Zonder ${te.some(x => D.pd.pistes[x.ref].kleur === 'zwart') ? 'zwart' : 'rood'} lukt het niet: ${[...new Set(te.map(x => pnaam(D.pd.pistes[x.ref])))].slice(0, 3).map(esc).join(', ')}.`]);
  const onb = r.stappen.filter(x => x.s === SOORT.LIFT && modus === 'nu' && !(stand.lift(x.ref)?.tot != null)).map(x => D.liften[x.ref].naam).filter(Boolean);
  let uiterst = null;
  if (t0 != null && r.liften) uiterst = net.uiterlijk(v.ll, R.naar.ll, o, t0);
  S.res = { ...r, t0, let_, uiterst, onb };
}
function dichtIn(r, o) {
  const l = [...new Set(r.stappen.map(x => x.s === SOORT.LIFT ? ['d', 'w'].includes(o.lift(x.ref)?.s) && `${D.liften[x.ref].naam || SOORTNAAM[D.liften[x.ref].soort]} (dicht)` : x.s === SOORT.PISTE && typeof x.ref === 'number' && ({ d: `${pnaam(D.pd.pistes[x.ref])} (dicht)`, m: `${pnaam(D.pd.pistes[x.ref])} (deels dicht)` })[o.piste(x.ref)]).filter(Boolean))];
  return l.length ? `Onderweg: ${l.slice(0, 4).map(esc).join(', ')}.` : '';
}
const RANG = { groen: 0, blauw: 1, geen: 0, rood: 2, zwart: 3, vrij: 4 };
function halte(ll) { let b = null; for (const q of D.plekken) if (q.c === 'bus' && q.n) { const d = afstand(q.ll, ll); if (d < 350 && (!b || d < b.d)) b = { d, n: q.n }; } return b?.n; }
function stapRij(x, i, t0) {
  let b, n, s;
  if (x.s === SOORT.PISTE) {
    const p = typeof x.ref === 'number' ? D.pd.pistes[x.ref] : null, v = typeof x.ref === 'string' ? D.pd.vlakken[+x.ref.slice(1)] : null, k = p ? kleurVan(p) : v?.k || 'geen';
    b = bord(k); n = p ? pnaam(p) : v?.n || 'Over het pisteveld'; const sp = p ? (routeModus() === 'dag' ? stand.dagPiste(p.id) : stand.piste(p.id)) : null;
    s = `${meters(x.m)}${x.daal > 5 ? `, ${getal(x.daal)} m omlaag` : ''}${x.vlak > 80 && R.bord ? ` · <span class="st w">${meters(x.vlak)} vlak</span>` : ''}${sp === 'd' ? ' · ' + st('d') : sp === 'm' ? ' · ' + st('m') : ''}`;
  } else if (x.s === SOORT.LIFT) {
    const l = D.liften[x.ref], q = routeModus() === 'dag' ? stand.dagLift(x.ref) : stand.lift(x.ref); b = vak(l.soort); n = `${l.naam || SOORTNAAM[l.soort]}`;
    const d = l.h1 - l.h0; s = `${SOORTNAAM[l.soort]}${Math.abs(d) > 40 ? `, ${getal(d)} m ${x.omlaag ? 'omlaag' : 'omhoog'}` : ''}${q && q.tot != null ? ` · tot <span class="cijfer">${minNaarTijd(q.tot)}</span>` : ''}${q?.s === 'd' ? ' · ' + st('d') : ''}`;
  } else if (x.s === SOORT.BUS) { const a = halte(x.c[0]), z = halte(x.c.at(-1)); b = vak('bus'); n = z ? `Skibus naar ${z}` : 'Skibus'; s = `${a ? `Instappen bij ${esc(a)}. ` : ''}Rijdt niet altijd: kijk op het bord bij de halte`; } else { const w = S.res?.stappen[i + 1]; b = vak('lopen'); n = w?.s === SOORT.LIFT ? `Lopen naar ${D.liften[w.ref].naam || 'de lift'}` : w?.s === SOORT.BUS ? 'Lopen naar de skibus' : w ? 'Lopen naar de piste' : `Lopen naar ${R.naar?.naam || 'je bestemming'}`; s = meters(x.m); }
  return `<li><button class="rij" data-do="stap:${i}">${b}<span class="m"><b>${esc(n)}</b><small>${s}</small></span><span class="r"><b class="cijfer">${duur(x.sec)}</b>${t0 != null ? `<span class="tijd">${minNaarTijd((t0 + x.start) / 60)}</span>` : ''}</span></button></li>`;
}
function toonRoute(her = true, vlieg = true) {
  if (!R.van && S.gps) R.van = { t: 'gps', naam: 'Mijn plek' };
  tabAan('route'); if (her) rekenRoute();
  const r = S.res, veld = (k, l, p) => `<button class="veld" data-do="kies:${k}"><small>${l}</small>${p ? `<b>${esc(p.naam)}</b>` : `<b class="leeg">${k === 'van' ? 'Kies vertrek' : 'Kies bestemming'}</b>`}</button>`;
  let h = `<h2>Route</h2><div class="vakken" style="margin-top:12px">${veld('van', 'Van', R.van)}${veld('naar', 'Naar', R.naar)}<button class="wissel" data-do="wissel" aria-label="Van en naar omdraaien">${icoon('wissel')}</button></div>
    <details class="keuzes" ${S.opties ? 'open' : ''}><summary><span class="m"><b>Opties</b><small>${[['', 't/m blauw', 't/m rood', 't/m zwart'][R.max], R.bord && 'vlak vermijden', R.geenSleep && 'geen sleeplift', R.geenBus && 'geen skibus', routeModus() !== 'niets' && R.alleenOpen && 'alleen wat open is'].filter(Boolean).join(', ')}</small></span></summary><div class="opties"><button class="opt" data-do="opt:bord" aria-pressed="${R.bord}">Vlak vermijden</button>${[[1, 'blauw'], [2, 'rood'], [3, 'zwart']].map(([n, k]) => `<button class="opt" data-do="max:${n}" aria-pressed="${R.max === n}"><i style="--k:${KLEUR[k]}"></i>t/m ${k}</button>`).join('')}<button class="opt" data-do="opt:geenSleep" aria-pressed="${R.geenSleep}">Geen sleeplift</button><button class="opt" data-do="opt:geenBus" aria-pressed="${R.geenBus}">Geen skibus</button>${routeModus() !== 'niets' ? `<button class="opt" data-do="opt:alleenOpen" aria-pressed="${R.alleenOpen}">Alleen wat open is</button>` : ''}</div></details>`;
  if (R.van?.t === 'gps' && !S.gps) h += tip('Wacht op gps. Lukt het niet, kies dan zelf een vertrekpunt.', 'kalm', 'gps');
  else if (r?.geen) h += tip('Geen route gevonden. Misschien ligt een van de punten te ver van een piste of lift.', 'rood');
  else if (r) {
    const tot = r.stappen.reduce((a, x) => a + x.sec, 0) || 1;
    h += `<div class="totaal"><b class="cijfer">${duur(r.sec)}</b><span>${r.t0 != null ? `aankomst rond ${minNaarTijd((r.t0 + r.sec) / 60)} · ` : ''}${r.liften} ${r.liften === 1 ? 'lift' : 'liften'} · ${meters(r.m)} piste</span></div>
      <div class="kleurbalk">${r.stappen.map(x => `<i class="${x.s === SOORT.LIFT ? 'lift' : ''}" style="flex:${(x.sec / tot * 100).toFixed(1)};--k:${x.s === SOORT.PISTE ? KLEUR[typeof x.ref === 'number' ? kleurVan(D.pd.pistes[x.ref]) : 'geen'] : '#c4d0de'}"></i>`).join('')}</div>
      ${r.uiterst ? tip(`${r.uiterst - r.t0 < 300 ? '<b>Vertrek nu meteen</b>: je haalt de laatste lift maar net.' : `Vertrek uiterlijk rond <b>${minNaarTijd(r.uiterst / 60)}</b>, anders haal je de laatste lift niet.`}${r.onb.length ? ` Van ${r.onb.slice(0, 2).map(esc).join(' en ')} staan geen tijden online; daar rekent de kaart met 16:00.` : ''} Reken zelf ook wat speling.`, r.uiterst - r.t0 < 1200 ? 'rood' : '', 'klok') : ''}
      ${r.let_.map(([k, t]) => tip(t, k, k === 'kalm' ? 'info' : 'let')).join('')}
      ${routeModus() === 'niets' ? tip('Er is geen stand van vandaag, dus de kaart weet niet wat er open is. Kijk op de borden.', '', 'let') : ''}
      <ol class="stappen">${r.stappen.map((x, i) => stapRij(x, i, r.t0)).join('')}</ol><p class="bij">Tijden zijn een schatting, met een paar minuten wachten per lift.</p>`;
    tekenRoute(r); if (vlieg) setTimeout(() => pas(r.lijn, 15), 30);
  } else h += tip('Kies waar je heen wilt. De kaart zoekt pistes en liften die op elkaar aansluiten.', 'kalm', 'info');
  toon(h, { id: 'route' });
  if (!r || r.geen) tekenRoute(null);
  $('.keuzes', inhoud)?.addEventListener('toggle', e => { S.opties = e.target.open; });
}
function tekenRoute(r) {
  map.getSource('keuze').setData(fc([]));
  map.getSource('route').setData(fc(r ? r.stappen.map((x, i) => lijn(x.c, { s: x.s, i })) : []));
  merk(r ? [{ ll: r.lijn[0], n: '', k: '#1b8a4b' }, { ll: r.lijn.at(-1), n: R.naar.naam, k: '#d21f2f' }] : []);
  document.body.classList.toggle('heeft-route', !!r);
}
function zetRoute(k, p) { R[k] = p; bewaar('route', { ...R, van: R.van?.t === 'gps' ? R.van : R.van }); if (k === 'naar' && !R.van) { R.van = { t: 'gps', naam: 'Mijn plek' }; startGps(true); } toonRoute(); }

// ---------- open
const TYPEK = { green: 'groen', blue: 'blauw', red: 'rood', black: 'zwart', yellow: 'zwart' };
function toonOpen() {
  tabAan('open'); const d = stand.data;
  if (!d) return toon(`<h2>Wat is er open</h2>${tip('Nog geen stand opgehaald. Daar is een keer internet voor nodig.', 'rood')}<div class="kn"><button class="k hoofd" data-do="ververs">Opnieuw proberen</button></div>`, { id: 'open', vol: true });
  const oud = !stand.vanVandaag, laat = avond(), k = S.openKeuze;
  const rijen = i => {
    const [key, naam, kl, , s0, van, tot] = i, c = D.kop[key]; let s = s0, id = c ? (c.p ? 'p:' + c.p[0] : 'l:' + c.l[0]) : null;
    if (s === 'o' && tot && nuSec() / 60 > +tot.slice(0, 2) * 60 + +tot.slice(3)) s = 'd';
    const was = laat && (d.d?.k || []).includes(key); if (laat) s = was ? 'o' : 'd';
    const teken = k === 'p' ? bord(TYPEK[kl] || 'geen') : vak(k === 'v' ? 'wissel' : c?.l ? D.liften[c.l[0]].soort : 'stoeltjeslift');
    const m = `${teken}<span class="m"><b>${esc(naam)}</b>${k !== 'p' && van ? `<small class="cijfer">${van}${tot ? '–' + tot : ''}</small>` : ''}</span><span class="r">${oud ? st(null, 'Onbekend') : laat && k !== 'v' ? st(was ? 'o' : 'd', was ? 'Was open' : 'Was dicht') : st(s0 === 'w' && laat ? 'd' : s)}</span>`;
    return id ? `<button class="rij" data-do="open:${id}">${m}</button>` : `<div class="rij stil">${m}</div>`;
  };
  const stn = Object.entries(d.s).map(([slug, v]) => ({ slug, ...v, l: v.i.filter(i => i[3] === k) })).filter(v => v.l.length);
  const rang = v => { const i = VOLG.findIndex(n => v.n === n); return i < 0 ? 4.5 : i; };
  stn.sort((a, b) => rang(a) - rang(b));
  const isOpen = i => laat && i[3] !== 'v' ? d.d.k.includes(i[0]) : i[4] === 'o', alles = Object.values(d.s).flatMap(v => v.i), tel = q => { const l = alles.filter(i => i[3] === q); return [l.filter(isOpen).length, l.length]; };
  const [po, pn] = tel('p'), [lo, ln] = tel('l');
  toon(`<h2>Wat is er open</h2><p class="bij">${versheid(d.t)[0].toUpperCase() + versheid(d.t).slice(1)}, van de officiële sites.${stand.fout ? ' Verversen lukt nu niet.' : ''}</p>
    ${oud ? tip('Deze stand is niet van vandaag. Daarom staat er geen open of dicht bij.', 'rood') : `<div class="maten">${maat(laat ? 'pistes waren open' : 'pistes open', `${po} van ${pn}`)}${maat(laat ? 'liften waren open' : 'liften open', `${lo} van ${ln}`)}</div>${laat ? tip('De liften staan nu stil. Je ziet wat er vandaag open was.', 'kalm', 'klok') : ''}`}
    <div class="seg">${[['l', 'Liften'], ['p', 'Pistes'], ['v', 'Verbindingen']].map(([a, b]) => `<button data-do="ok:${a}" class="${k === a ? 'aan' : ''}">${b}</button>`).join('')}</div>
    <div style="margin-top:8px">${stn.map((v, n) => { const o = v.l.filter(isOpen).length; return `<details ${S.openSt === v.slug || (!S.openSt && n === 0) ? 'open' : ''} data-st="${v.slug}"><summary><span class="m"><b>${esc(v.n)}</b><small>${oud ? v.l.length : `${o} van ${v.l.length} ${laat && k !== 'v' ? 'waren open' : 'open'}`}${dag(new Date(v.t)) === dag(new Date(d.t)) && v.t !== d.t ? ', van ' + klok(new Date(v.t)) : ''}</small></span>${oud ? '' : `<span class="meter"><i style="width:${o / v.l.length * 100}%"></i></span>`}</summary>${v.l.map(rijen).join('')}</details>`; }).join('')}</div>
    <div class="kn"><button class="k" data-do="ververs">Stand verversen</button><a class="k" href="https://www.portesdusoleil.com/live/" target="_blank" rel="noopener">${icoon('web')}Officiële site</a></div>`, { id: 'open', vol: true });
  inhoud.querySelectorAll('details').forEach(e => e.addEventListener('toggle', () => { if (e.open) S.openSt = e.dataset.st; }));
}

// ---------- eten
function toonEten() {
  tabAan('eten'); const h = herkomst();
  const l = D.plekken.map((q, i) => ({ q, i, d: afstand(q.ll, h) })).filter(x => x.q.c === 'eten' && !x.q.weg && (!S.etenPiste || x.q.piste)).sort((a, b) => a.d - b.d).slice(0, 40);
  toon(`<h2>Eten en drinken</h2><p class="bij">Dichtstbij eerst, ${S.gps ? 'vanaf jouw plek' : 'vanaf het midden van de kaart'}, hemelsbreed.</p>
    <div class="seg"><button data-do="ep:1" class="${S.etenPiste ? 'aan' : ''}">Op de berg</button><button data-do="ep:0" class="${S.etenPiste ? '' : 'aan'}">Ook in de dorpen</button></div>
    <div>${l.map(({ q, i, d }) => `<button class="rij" data-do="open:q:${i}">${vak('eten')}<span class="m"><b>${esc(q.n)}</b><small>${esc(q.s)} · ${getal(q.h)} m</small></span><span class="r cijfer">${meters(d)}</span></button>`).join('')}</div>
    <p class="bij">Namen en tijden komen van OpenStreetMap. Of een zaak vandaag open is, weet de kaart niet.</p>`, { id: 'eten', vol: true });
}

// ---------- sneeuw en weer
const WC = c => c === 0 ? ['zon', 'Zon'] : c <= 2 ? ['zonwolk', 'Half bewolkt'] : c === 3 ? ['wolk', 'Bewolkt'] : c <= 48 ? ['mist', 'Mist'] : c <= 67 || (c >= 80 && c <= 82) ? ['regen', 'Regen'] : c <= 77 || c === 85 || c === 86 ? ['vlok', 'Sneeuw'] : ['regen', 'Onweer'];
async function haalWeer() {
  if (S.weer && Date.now() - S.weer.t < 20 * 60000) return;
  try {
    const u = 'https://api.open-meteo.com/v1/forecast?latitude=46.267,46.215&longitude=6.841,6.79&elevation=1200,2050&hourly=temperature_2m,snowfall,rain,weather_code,wind_gusts_10m&daily=snowfall_sum,temperature_2m_min,temperature_2m_max,weather_code,wind_gusts_10m_max&timezone=Europe%2FParis&forecast_days=4';
    const r = await fetch(u); if (!r.ok) return; const j = await r.json();
    if (Array.isArray(j) && j.length === 2) { S.weer = { t: Date.now(), d: j.map(x => ({ h: x.hourly, d: x.daily })) }; bewaar('weer', S.weer); if (bladOp === 'sneeuw') toonSneeuw(); }
  } catch { /* geen net: laatste verwachting blijft staan */ }
}
function toonSneeuw() {
  tabAan('sneeuw'); const d = stand.data, z = [];
  for (const [st_, v] of Object.entries(d?.s || {})) for (const w of v.w || []) if ((w.sneeuw && w.sneeuw !== '0 cm') || (w.lawine && +w.lawine)) z.push({ ...w, station: v.n.split(' - ')[0], t: v.t });
  const gezien = new Set(), zones = z.filter(w => { const k = w.zone + w.hoogte; if (gezien.has(k)) return false; gezien.add(k); return true; });
  const law = Math.max(0, ...zones.filter(w => /ch[aâ]tel|sommet/i.test(w.zone)).map(w => +w.lawine || 0)), lw = ['', 'gering', 'matig', 'aanzienlijk', 'groot', 'zeer groot'];
  const naam = w => /ch[aâ]tel - s(omm|t)/i.test(w.zone) ? (/sommet/i.test(w.zone) ? 'Châtel, boven' : 'Châtel, dorp') : w.zone === 'Sommet du domaine' ? 'Avoriaz, boven' : /^haut/i.test(w.zone) ? w.station + ', boven' : /^bas/i.test(w.zone) ? w.station + ', dorp' : w.zone;
  let h = `<h2>Sneeuw en weer</h2>`;
  if (S.weer) {
    const [dal, top] = S.weer.d, nu = new Date(), key = dag(nu) + 'T' + klok(nu).slice(0, 2) + ':00', i0 = Math.max(0, top.h.time.indexOf(key)), vers = Date.now() - S.weer.t < 6 * 3600000, bekend = top.h.time.indexOf(key) >= 0;
    if (bekend) {
      h += `<h3 class="kopje">Komende uren op 2.050 m</h3><p class="bij">Verwachting van ${dag(new Date(S.weer.t)) === dag(nu) ? klok(new Date(S.weer.t)) : datum(new Date(S.weer.t))}${vers ? '' : ', dus verouderd'}. Wind is de zwaarste vlaag.</p><div class="uren">${Array.from({ length: 16 }, (_, j) => i0 + j).filter(i => top.h.time[i]).map(i => { const [ic, t] = WC(top.h.weather_code[i]), s = top.h.snowfall[i]; return `<div class="uur"><span class="cijfer">${top.h.time[i].slice(11, 16)}</span><span title="${t}">${icoon(ic)}</span><b class="cijfer">${Math.round(top.h.temperature_2m[i])}°</b><small class="${s >= .1 ? 'sn' : ''}">${s >= .1 ? s.toFixed(1).replace('.', ',') + ' cm' : ''}</small><small class="cijfer">${Math.round(top.h.wind_gusts_10m[i])} km/u</small></div>`; }).join('')}</div>`;
      const vd = top.d.time.map((t, i) => ({ t, i })).filter(x => x.t >= dag(nu));
      h += `<div>${vd.map(({ t, i }) => { const [ic] = WC(top.d.weather_code[i]); return `<div class="rij stil">${icoon(ic)}<span class="m"><b>${t === dag(nu) ? 'Vandaag' : new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric' }).format(new Date(t + 'T12:00'))}</b><small>vlagen tot ${Math.round(top.d.wind_gusts_10m_max[i])} km/u</small></span><span class="r"><b class="cijfer">${Math.round(top.d.temperature_2m_min[i])}° / ${Math.round(top.d.temperature_2m_max[i])}°</b><span class="tijd">${top.d.snowfall_sum[i] >= .5 ? Math.round(top.d.snowfall_sum[i]) + ' cm verse sneeuw' : 'geen verse sneeuw'}</span></span></div>`; }).join('')}</div>`;
    }
  }
  if (!S.weer) h += tip('De weersverwachting is nog niet opgehaald. Daar is internet voor nodig.', 'kalm', 'info');
  if (zones.length) h += `<h3 class="kopje">Sneeuw nu</h3><p class="bij">Volgens de stations, ${versheid(d.t)}.</p><div class="zones">${zones.map(w => `<div class="zone"><h3>${esc(naam(w))}${w.hoogte ? ` <span class="bij">${getal(w.hoogte)} m</span>` : ''}</h3><div class="maten">${maat('sneeuw', esc(w.sneeuw || '?'))}${w.temp_ochtend ? maat('ochtend', esc(w.temp_ochtend)) : ''}${w.temp_middag ? maat('middag', esc(w.temp_middag)) : ''}${+w.lawine ? maat('lawine', w.lawine + ' van 5') : ''}</div></div>`).join('')}</div>`;
  if (law) h += tip(`Lawinegevaar ${law} van 5 (${lw[law]}) in de cijfers van Châtel en Avoriaz. Dat gaat over buiten de pistes; blijf daar weg zonder kennis en spullen.`);
  h += `<h3 class="kopje">Webcams</h3><p class="bij">Alleen met internet.</p><div class="cams">${[['Châtel', 'chatel'], ['Avoriaz', 'avoriaz-1800'], ['Champéry', 'champery'], ['Les Crosets', 'val-dilliez-les-crosets-champoussin'], ['Morgins', 'morgins'], ['Morzine', 'morzine-avoriaz'], ['Les Gets', 'les-gets'], ['Torgon', 'torgon']].map(([n, s]) => `<a class="k" href="https://www.portesdusoleil.com/webcams/webcam-${s}/" target="_blank" rel="noopener">${icoon('camera')}${n}</a>`).join('')}</div>${hulpBlok().replace('hierboven', 'uit "Hier ben je" (tik op de plekbalk)')}<p class="bij">Weer: Open-Meteo.</p>`;
  toon(h, { id: 'sneeuw', vol: true }); haalWeer();
}

// ---------- filters en over
function toonFilter() {
  const sch = (d, a, t, s = '') => `<button class="schakel" data-do="${d}" aria-pressed="${!!a}"><span class="m"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></button>`;
  const n = D.pd.pistes.filter(p => p.naam).length;
  toon(`<h2>Op de kaart</h2><div class="opties">${Object.keys(F0.kleur).map(k => `<button class="opt" data-do="fk:${k}" aria-pressed="${F.kleur[k]}"><i style="--k:${KLEUR[k]}"></i>${KLEURNAAM[k]}</button>`).join('')}</div>
    <div style="margin-top:10px">${sch('f:alleenOpen', F.alleenOpen, 'Alleen wat open is', stand.vanVandaag ? 'Verbergt wat volgens de stand dicht is' : 'Werkt pas met een stand van vandaag')}${sch('f:vlak', F.vlak, 'Vlakke stukken', 'Oranje: hier valt een snowboard stil')}${sch('f:geenSleep', F.geenSleep, 'Sleepliften verbergen')}</div>
    <h3 class="kopje">Plekken</h3><div class="opties">${Object.keys(F0.plek).map(k => `<button class="opt" data-do="fp:${k}" aria-pressed="${F.plek[k]}">${PLEKNAAM[k]}</button>`).join('')}</div>
    <p class="bij" style="margin-top:16px">Je hebt ${S.gereden.size} van de ${n} pistes met een naam afgevinkt.</p>
    <div class="kn"><button class="k" data-do="over">${icoon('info')}Over deze kaart</button></div>`, { id: 'filter' });
}
let instal = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); instal = e; if (bladOp === 'over') toonOver(); });
function toonOver() {
  const los = APP || matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad/.test(navigator.userAgent);
  toon(`<h2>Pistekaart Portes du Soleil</h2>
    ${S.offline ? tip(APP ? 'De hele kaart zit in de app. Hij werkt ook zonder internet; met internet ververst hij de stand en het weer.' : 'De hele kaart staat op je telefoon. Hij opent ook zonder internet.', 'kalm', 'vink') : tip(`Nog aan het opslaan (${S.laad || 0}%). Hou de kaart open met internet tot dit klaar is.`, '', 'offline')}
    ${los ? '' : `<h3 class="kopje">Zet hem op je beginscherm</h3><p>${ios ? 'Open de kaart in Safari, tik op het deelknopje en kies "Zet op beginscherm". Open hem daarna een keer vanaf het beginscherm met internet, want de iPhone bewaart die versie apart.' : 'Tik in Chrome op de drie puntjes en kies "Toevoegen aan startscherm" of "App installeren".'}</p>${instal ? `<div class="kn"><button class="k hoofd" data-do="instal">${icoon('offline')}Zet op beginscherm</button></div>` : ''}${S.apk && /Android/.test(navigator.userAgent) ? `<p class="bij" style="margin-top:12px">Liever een gewone app? <a href="${APK}">Download de Android-app</a> (24 MB).</p>` : ''}`}
    ${tip('Deze kaart vervangt de borden en de pistedienst niet. Pistes en vlakke stukken kunnen in het echt anders liggen. Een dicht bord is dicht, ook als de kaart open zegt.', 'rood')}
    <h3 class="kopje">Hoe het werkt</h3><p>Tik op een piste, lift of plek voor details. Hou je vinger op de kaart om een punt te kiezen. Met twee vingers draai en kantel je. Zonder internet zie je de laatste stand met de tijd erbij; van een andere dag laat de kaart open en dicht weg.</p>
    <h3 class="kopje">Bronnen</h3><p class="tekst bij">Pistes, liften en plekken: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap-bijdragers</a> (ODbL), basiskaart via Protomaps. Hoogtes: IGN RGE ALTI en swisstopo swissALTI3D. Stand en sneeuw: portesdusoleil.com, lesgets.com en skipass-pds-ch.ch. Weer: Open-Meteo. Kaartsoftware: MapLibre. Letter: Sofia Sans. Dit is geen officiële kaart van Portes du Soleil.</p><p class="bij">Versie ${esc(VERSIE)}</p>`, { id: 'over' });
}

// ---------- gps
let ikM = null, wacht = null;
function startGps(stil) {
  if (!('geolocation' in navigator)) return melding('Deze telefoon geeft geen plek door.');
  if (!stil) { S.volg = true; $('#kgps').setAttribute('aria-pressed', 'true'); }
  if (wacht != null) { if (S.gps && !stil) naarMij(); return; }
  wacht = navigator.geolocation.watchPosition(p => {
    const eerste = !S.gps; S.gps = { ll: [p.coords.longitude, p.coords.latitude], acc: p.coords.accuracy, t: p.timestamp };
    if (p.coords.heading != null && p.coords.speed > 1.5) S.koers = p.coords.heading;
    if (!ikM) { const e = document.createElement('div'); e.className = 'ik'; e.innerHTML = '<div class="h" hidden></div><div class="r"></div>'; ikM = new ml.Marker({ element: e, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(S.gps.ll).addTo(map); }
    ikM.setLngLat(S.gps.ll); draaiIk(); spoorPunt(p);
    const ver = S.gps.ll[0] < 6.5 || S.gps.ll[0] > 7.03 || S.gps.ll[1] < 46.07 || S.gps.ll[1] > 46.41;
    if (ver) { if (eerste) melding('Je bent buiten het gebied van deze kaart.'); S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); } else if (S.volg) naarMij(eerste);
    plekbalk(); if (eerste && bladOp === 'route' && R.van?.t === 'gps') toonRoute();
  }, e => {
    if (e.code === 1) { navigator.geolocation.clearWatch(wacht); wacht = null; S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); melding('De kaart mag je plek niet zien. Zet locatie aan ' + (APP ? 'voor Pistekaart in de instellingen van je telefoon.' : 'voor deze site in de instellingen van je browser.'), null, null, 7000); } else if (!S.gps) melding('Nog geen gps. Buiten lukt het meestal binnen een minuut.');
  }, { enableHighAccuracy: true, maximumAge: 4000, timeout: 30000 });
  const kompas = e => { const a = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (a != null) { S.koers = a + (screen.orientation?.angle || 0); draaiIk(); } };
  if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then(r => r === 'granted' && addEventListener('deviceorientation', kompas)).catch(() => {});
  else addEventListener('deviceorientationabsolute', kompas);
}
function draaiIk() { if (!ikM || S.koers == null) return; ikM.setRotation(S.koers); $('.h', ikM.getElement()).hidden = false; }
function naarMij(eerst) { map.easeTo({ center: S.gps.ll, zoom: eerst || map.getZoom() < 13.4 ? 15 : map.getZoom(), duration: 500, padding: { top: 0, left: 0, right: 0, bottom: 0 } }); }
async function plekbalk() {
  const b = $('#plekbalk'); if (!S.gps) { b.hidden = true; return; }
  const g = S.gps, p = net.bijPiste(g.ll, 60), h = await hoogte(g.ll), q = p && D.pd.pistes[p.p];
  if (h) g.h = h;
  b.innerHTML = `<b>${q ? `<i style="width:13px;height:13px;border-radius:50%;flex:none;background:${KLEUR[kleurVan(q)]}"></i>` : ''}${q ? esc(pnaam(q)) : 'Niet op een piste'}</b><small class="cijfer">${h ? getal(h) + ' m hoog · ' : ''}op ${meters(S.gps.acc)} nauwkeurig</small>`; b.hidden = false;
}

// ---------- mijn dag: afdalingen, meters en snelheid. Alles blijft op de telefoon.
const Spoor = { dag: dag(new Date()), buf: null, slot: null, zoekers: null };
const spoorAan = () => APP ? window.PistekaartApp.spoorAan() : !!Spoor.buf;
const spoorTekst = d => APP ? window.PistekaartApp.spoorLees(d) : haal('spoor.' + d, '');
function spoorDagen() {
  const l = APP ? window.PistekaartApp.spoorDagen().split(',').filter(Boolean) : Object.keys(localStorage).filter(k => k.startsWith('pk.spoor.')).map(k => k.slice(9));
  const v = dag(new Date()); return [...new Set([...l, v])].sort().slice(-7);
}
function spoorPunt(p) { // alleen in de browser; de app schrijft zelf, ook met het scherm uit
  if (!Spoor.buf || APP) return; const c = p.coords, t = Math.round(p.timestamp / 1000); if (Spoor.vorig && t - Spoor.vorig < 3) return; Spoor.vorig = t;
  Spoor.buf.push([t, c.longitude.toFixed(6), c.latitude.toFixed(6), Math.round(c.accuracy), c.speed == null ? -1 : c.speed.toFixed(1), Math.round(c.altitude || 0)].join(','));
  if (Spoor.buf.length >= 5) spoorSchrijf();
}
function spoorSchrijf() { if (!Spoor.buf?.length) return; const k = 'spoor.' + dag(new Date()); bewaar(k, haal(k, '') + Spoor.buf.join('\n') + '\n'); Spoor.buf = []; }
async function spoorZet(aan) {
  if (APP) { if (aan) window.PistekaartApp.spoorStart(); else window.PistekaartApp.spoorStop(); for (let i = 0; i < 40 && spoorAan() !== aan; i++) await new Promise(r => setTimeout(r, 250)); } else if (aan) { Spoor.buf = []; startGps(true); try { Spoor.slot = await navigator.wakeLock?.request('screen'); } catch { /* mag niet, dan zonder */ } } else { spoorSchrijf(); Spoor.buf = null; Spoor.slot?.release?.(); Spoor.slot = null; }
  $('#kdag').setAttribute('aria-pressed', spoorAan()); Spoor.dag = dag(new Date()); toonDag();
}
async function toonDag() {
  spoorSchrijf(); tabAan('kaart'); const d = Spoor.dag, vandaag = dag(new Date()), aan = spoorAan(), p = schoon(leesPunten(spoorTekst(d)));
  Spoor.zoekers ||= [new Zoeker(D.pd.wegen.map(w => ({ id: w.p, c: w.c }))), new Zoeker(D.liften.map(l => ({ id: l.id, c: l.c })))];
  const h = []; for (const q of p) h.push(await hoogte([q[1], q[2]]) ?? (q[5] || null));
  const u = verwerk(p, h, D, ...Spoor.zoekers); Spoor.u = u; Spoor.p = p;
  const nieuw = u.pistes.filter(i => D.pd.pistes[i].naam && !S.gereden.has(i)); if (nieuw.length) { nieuw.forEach(i => S.gereden.add(i)); bewaar('gereden', [...S.gereden]); }
  map.getSource('spoor').setData(fc(p.length > 1 ? [lijn(p.map(q => [q[1], q[2]]), {})] : []));
  const dagen = spoorDagen(), kmu = v => Math.round(v * 3.6) + ' km/u', t = s => klok(new Date(s * 1000));
  const rij = (x, i) => { const l = x.soort === 'lift' ? D.liften[x.lift] : null, namen = x.pistes?.filter(q => D.pd.pistes[q].naam) || [];
    return `<button class="rij" data-do="dagstuk:${i}">${l ? vak(l.soort) : x.soort === 'op' ? vak('lopen') : bord(namen.length ? kleurVan(D.pd.pistes[namen[0]]) : 'geen')}<span class="m"><b>${l ? esc(l.naam || SOORTNAAM[l.soort]) : x.soort === 'op' ? 'Omhoog, geen bekende lift' : esc(namen.slice(0, 2).map(q => D.pd.pistes[q].naam).join(', ') || 'Afdaling') + (namen.length > 2 ? ` en ${namen.length - 2} meer` : '')}</b><small>${l || x.soort === 'op' ? `${getal(Math.abs(x.h1 - x.h0))} m ${x.h1 < x.h0 ? 'omlaag' : 'omhoog'}` : `${meters(x.m)}, ${getal(x.h0 - x.h1)} m omlaag, top ${kmu(x.top)}`}</small></span><span class="r cijfer">${t(x.t0)}</span></button>`; };
  toon(`<h2>Mijn dag</h2>
    ${dagen.length > 1 ? `<div class="opties">${dagen.map(x => `<button class="opt" data-do="dagkies:${x}" aria-pressed="${x === d}">${x === vandaag ? 'Vandaag' : new Intl.DateTimeFormat('nl-NL', { weekday: 'short', day: 'numeric' }).format(new Date(x + 'T12:00'))}</button>`).join('')}</div>` : ''}
    ${d === vandaag ? `<div class="kn"><button class="k ${aan ? '' : 'hoofd'}" data-do="dagaan:${aan ? 0 : 1}">${icoon('dag')}${aan ? 'Stoppen met bijhouden' : 'Dag bijhouden'}</button></div>${aan ? `<p class="bij" style="margin-top:10px">${APP ? 'Loopt door met het scherm uit en stopt vanzelf om 19:00.' : 'Loopt alleen zolang de kaart in beeld is. De Android-app gaat door met het scherm uit.'}</p>` : ''}` : ''}
    ${u.delen.length ? `<div class="maten">${maat(u.afdalingen === 1 ? 'afdaling' : 'afdalingen', u.afdalingen)}${maat('omlaag', getal(u.daal) + ' m')}${maat('gereden', meters(u.m))}${maat('topsnelheid', kmu(u.top))}</div>
      <div style="margin-top:10px">${u.delen.map((x, i) => x.soort === 'op' && x.h1 - x.h0 < 80 ? '' : rij(x, i)).reverse().join('')}</div>
      <div class="kn"><button class="k" data-do="dagdeel">${icoon('deel')}Delen</button><button class="k" data-do="dagwis">${icoon('weg')}Wissen</button></div><p class="bij" style="margin-top:12px">Pistes die je reed zijn afgevinkt. Snelheid en hoogte zijn een schatting uit gps.</p>`
    : tip(p.length ? 'Nog geen hele afdaling of lift gezien. Na ongeveer 30 meter hoogteverschil verschijnt hij hier.' : d === vandaag ? 'Zet het aan bij je eerste lift. Je ziet dan je afdalingen, meters en topsnelheid, en gereden pistes worden vanzelf afgevinkt. Alles blijft op je telefoon.' : 'Op deze dag is niets bijgehouden.', 'kalm', 'info')}`, { id: 'dag' });
}

// ---------- stand
function standChip() {
  const c = $('#standchip'), d = stand.data; let k, t;
  if (!d) { k = 'weg'; t = navigator.onLine ? 'Stand laden' : 'Geen stand'; } else if (!stand.vanVandaag) { k = 'weg'; t = 'Stand van ' + (Date.now() - new Date(d.t) < 864e5 * 1.5 ? 'gisteren' : datum(new Date(d.t)).replace(/^\w+ /, '')); } else { k = stand.leeftijd < 45 ? 'vers' : 'oud'; t = (avond() ? 'Open vandaag, liften nu dicht' : 'Stand ' + klok(new Date(d.t))) + (navigator.onLine ? '' : ', geen internet'); }
  c.className = 'chip ' + k; $('span', c).textContent = t;
}
let vulT = null, vulKey = '';
// na sluitingstijd is alles dicht; de kaart toont dan wat er overdag open was, anders is hij 's avonds nutteloos
const avond = () => stand.vanVandaag && routeModus() === 'dag' && stand.draaidag === dag(new Date());
function hervul() { vul(map, D, avond() ? { vanVandaag: true, piste: id => stand.dagPiste(id), lift: id => stand.dagLift(id) } : stand, F); }
async function ververs(luid) {
  const ok = await stand.ververs(); standChip();
  const key = (stand.data?.t || '') + stand.vanVandaag + avond(); if (key !== vulKey) { vulKey = key; hervul(); if (bladOp === 'open') toonOpen(); else if (S.laatste && /^[pl]/.test(bladOp || '')) S.laatste(); }
  if (luid) melding(ok ? 'Stand is bijgewerkt.' : 'Geen verbinding. Je ziet de laatst bekende stand.');
}

// ---------- alles op de telefoon zetten
const OPSLAG = 'pistekaart-pakken';
async function uitOpslag() {
  if (APP) { await Promise.all(Object.entries(PAKKEN).map(async ([n, p]) => zetPak(n, p.u, await (await fetch(p.u)).blob()))); return true; }
  if (!('caches' in window)) return false; const c = await caches.open(OPSLAG); let alles = true;
  for (const [n, p] of Object.entries(PAKKEN)) { const r = await c.match(p.u); if (r) zetPak(n, p.u, await r.blob()); else { zetPak(n, p.u); alles = false; } }
  return alles;
}
async function haalPak(p, zeg) {
  // no-store en een eigen adres: anders mengt de browser dit met de losse stukjes die de kaart al ophaalde
  const r = await fetch(p.u + '&heel=1', { cache: 'no-store' }); if (r.status !== 200) throw new Error('antwoord ' + r.status);
  const lezer = r.body.getReader(), stuk = []; let len = 0;
  for (;;) {
    let t; const stil = new Promise((_, nee) => { t = setTimeout(() => { nee(new Error('verbinding viel stil')); lezer.cancel().catch(() => {}); }, 25000); });
    const { done, value } = await Promise.race([lezer.read(), stil]).finally(() => clearTimeout(t)); if (done) break;
    stuk.push(value); len += value.length; zeg(len);
  }
  if (len !== p.b) throw new Error(`onvolledig: ${len} van ${p.b}`);
  const b = new Blob(stuk), som = crypto.subtle && [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 10);
  if (som && !p.u.endsWith('v=' + som)) throw new Error('beschadigd');
  return b;
}
async function slaOp() {
  const c = await caches.open(OPSLAG), tot = Object.values(PAKKEN).reduce((a, p) => a + p.b, 0); let klaar = 0; const chip = $('#laadchip');
  const zeg = x => { S.laad = Math.min(99, Math.round(x / tot * 100)); chip.hidden = false; $('span', chip).textContent = `Opslaan ${S.laad}%`; chip.style.backgroundImage = `linear-gradient(90deg, #ffb800 ${S.laad}%, transparent 0)`; };
  zeg(0);
  for (const [n, p] of Object.entries(PAKKEN)) {
    if (!(await c.match(p.u))) {
      const b = await haalPak(p, l => zeg(klaar + l));
      await c.put(p.u, new Response(b, { headers: { 'content-type': 'application/octet-stream', 'content-length': String(p.b) } })); zetPak(n, p.u, b);
    }
    klaar += p.b; zeg(klaar);
  }
  for (const q of await c.keys()) if (!Object.values(PAKKEN).some(p => new URL(p.u, location.href).href === q.url)) await c.delete(q);
}
// de app haalt zichzelf niet op; hij zegt alleen dat er een nieuwere is
if (!APP) fetch('apk.json', { cache: 'no-store' }).then(r => r.json()).then(d => { S.apk = d.code > 0; }).catch(() => {});
async function nieuweApp() {
  try { const d = await (await fetch(APKVERSIE, { cache: 'no-store' })).json(); if (d.code > window.PistekaartApp.versie()) melding('Er is een nieuwere versie van de app.', 'Downloaden', () => { location.href = APK; }, 15000); } catch { /* geen net, of nog niets nieuws */ }
}
let bezig = false, poging = 0;
async function offline() {
  if (APP) { S.offline = true; nieuweApp(); return; }
  if (bezig || S.offline) return; bezig = true;
  try {
    let sw = false;
    if ('serviceWorker' in navigator) { try { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; sw = true; } catch (e) { console.warn('sw', e); } }
    if (!('caches' in window)) return;
    const was = await uitOpslag(); if (!was) await slaOp();
    S.offline = sw; $('#laadchip').hidden = true; poging = 0; navigator.storage?.persist?.();
    if (sw && !was) melding('Klaar. De kaart werkt nu ook zonder internet.', null, null, 7000);
    if (bladOp === 'over') toonOver();
  } catch (e) {
    console.warn('opslaan', e); $('#laadchip').hidden = false; $('#laadchip span').textContent = 'Nog niet offline'; $('#laadchip').style.backgroundImage = '';
    setTimeout(() => { if (navigator.onLine) offline(); }, Math.min(60000, 2000 * 2 ** poging++));
  } finally { bezig = false; }
}

async function deel(t) { if (APP) return window.PistekaartApp.deel(t); try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); melding('Gekopieerd.'); } } catch { /* geannuleerd */ } }

// ---------- knoppen
const DOE = {
  zoek: () => openZoek(), zoekdicht: sluitZoek, dicht: () => { if (S.tab === 'route') { tekenRoute(null); S.res = null; } sluit(); merk([]); }, filter: toonFilter, over: toonOver,
  '3d': () => { const aan = !map.getTerrain(); if (aan) { map.setTerrain({ source: 'terrein', exaggeration: 1.2 }); map.easeTo({ pitch: 62, duration: 900 }); } else { map.easeTo({ pitch: 0, duration: 600 }); setTimeout(() => map.setTerrain(null), 620); } $('#k3d').setAttribute('aria-pressed', aan); },
  noord: () => map.easeTo({ bearing: 0, duration: 400 }), gps: () => { if (S.volg && S.gps) { S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); } else startGps(); }, mijnplek: () => S.gps && toonPunt(S.gps.ll, { gps: true }),
  tab: t => { if (t === 'kaart') { if (S.tab === 'route') { tekenRoute(null); S.res = null; } sluit(); merk([]); } else if (t === 'route') toonRoute(); else { if (S.tab === 'route') tekenRoute(null); ({ open: toonOpen, eten: toonEten, sneeuw: toonSneeuw })[t](); } },
  open: (t, id) => { blad.classList.remove('vol'); bladOp = null; tabAan('kaart'); ({ p: toonPiste, l: toonLift, q: toonPlek })[t](+id, true); },
  ok: k => { S.openKeuze = k; toonOpen(); }, ep: v => { S.etenPiste = v === '1'; toonEten(); }, ververs: () => ververs(true),
  gereden: id => { id = +id; S.gereden.has(id) ? S.gereden.delete(id) : S.gereden.add(id); bewaar('gereden', [...S.gereden]); toonPiste(id); },
  naar: (t, id) => { merk([]); zetRoute('naar', t === 'x' ? { t: 'x', ll: S.punt, naam: S.punten.find(p => afstand(p.ll, S.punt) < 3)?.naam || 'Punt op de kaart' } : plek(t, +id)); }, van: (t, id) => zetRoute('van', plek(t === 'l' ? 'lb' : t, +id)),
  kies: k => openZoek(k), wissel: () => { [R.van, R.naar] = [R.naar, R.van]; if (R.naar?.t === 'gps') R.naar = S.gps ? { t: 'x', ll: S.gps.ll, naam: 'Waar ik was' } : null; bewaar('route', R); toonRoute(); },
  opt: k => { R[k] = !R[k]; bewaar('route', R); toonRoute(); }, max: n => { R.max = +n; bewaar('route', R); toonRoute(); }, stap: i => { const x = S.res.stappen[+i]; blad.classList.remove('vol'); maatBlad(); pas(x.c, 15.6); },
  gekozen: (t, id) => {
    const k = S.kies; sluitZoek();
    if (t === 'kaart') { S.wijs = k; sluit(false); return melding('Tik op de kaart op de plek.', 'Annuleren', () => { S.wijs = null; toonRoute(); }, 0); }
    if (t === 'gps') { startGps(true); return zetRoute(k, { t: 'gps', naam: 'Mijn plek', ll: S.gps?.ll }); }
    const p = t === 'e' ? { ...S.punten[+id], t: 'x' } : null;
    if (k) return zetRoute(k, p || plek(t, +id));
    if (p) { map.flyTo({ center: p.ll, zoom: 15 }); return toonPunt(p.ll); }
    DOE.open(t, id);
  },
  f: k => { F[k] = !F[k]; bewaar('filter', F); hervul(); toonFilter(); }, fk: k => { F.kleur[k] = !F.kleur[k]; bewaar('filter', F); hervul(); toonFilter(); }, fp: k => { F.plek[k] = !F.plek[k]; bewaar('filter', F); hervul(); toonFilter(); },
  puntop: () => { const n = prompt('Hoe heet dit punt?', 'Afspreekpunt'); if (!n) return; S.punten.push({ naam: n.slice(0, 40), ll: S.punt }); bewaar('punten', S.punten); merk([]); toonPunt(S.punt); },
  puntweg: i => { S.punten.splice(+i, 1); bewaar('punten', S.punten); merk([]); sluit(); },
  deelplek: () => { const [lo, la] = bladOp === 'gps' && S.gps ? S.gps.ll : S.punt; deel(`Ik ben hier: ${la.toFixed(5)}, ${lo.toFixed(5)}\nhttps://www.google.com/maps?q=${la.toFixed(6)},${lo.toFixed(6)}`); },
  dag: () => { Spoor.dag = dag(new Date()); toonDag(); }, dagkies: d => { Spoor.dag = d; toonDag(); }, dagaan: v => spoorZet(v === '1'),
  dagstuk: i => { const x = Spoor.u.delen[+i]; blad.classList.remove('vol'); maatBlad(); const c = Spoor.p.slice(x.a ?? 0, (x.b ?? 0) + 1).map(q => [q[1], q[2]]); if (c.length > 1) { map.getSource('keuze').setData(fc([lijn(c, {})])); pas(c, 15.6); } },
  dagdeel: () => { const u = Spoor.u, t = `${Spoor.dag === dag(new Date()) ? 'Vandaag' : datum(new Date(Spoor.dag + 'T12:00'))} in Portes du Soleil: ${u.afdalingen} afdalingen, ${getal(u.daal)} m omlaag, ${meters(u.m)}, top ${Math.round(u.top * 3.6)} km/u.`; deel(t); },
  dagwis: () => melding('Alles van deze dag wissen?', 'Wissen', () => { if (spoorAan() && Spoor.dag === dag(new Date())) spoorZet(false); if (APP) window.PistekaartApp.spoorWis(Spoor.dag); else localStorage.removeItem('pk.spoor.' + Spoor.dag); toonDag(); }),
  instal: async () => { instal?.prompt(); await instal?.userChoice; instal = null; toonOver(); },
};
// de terugknop van Android: sluit wat open staat; false betekent dat er niets meer te sluiten was
let wacht_ = false; // er staat een stap in de geschiedenis die een open blad voorstelt
const ietsOpen = () => !blad.hidden || !$('#zoeker').hidden;
function geschiedenis() { if (APP) return; if (ietsOpen() && !wacht_) { wacht_ = true; history.pushState({ kaart: 1 }, ''); } }
new MutationObserver(geschiedenis).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
addEventListener('popstate', () => { wacht_ = false; if (ietsOpen()) { window.kaartTerug(); geschiedenis(); } });
window.kaartTerug = () => { if (!$('#zoeker').hidden) { sluitZoek(); return true; } if (!blad.hidden) { if (blad.classList.contains('vol') && S.tab === 'kaart') { blad.classList.remove('vol'); maatBlad(); } else DOE.dicht(); return true; } return false; };
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; const [a, ...r] = b.dataset.do.split(':'); DOE[a]?.(...r); });

function opKaart() {
  const kies = pt => {
    const vk = r => [[pt.x - r, pt.y - r], [pt.x + r, pt.y + r]];
    const q = map.queryRenderedFeatures(vk(12), { layers: ['n-liftpunt', 'n-plek', 'n-top', 'n-punt'] })[0];
    if (q) return q; const n = map.queryRenderedFeatures(vk(4), { layers: ['n-piste', 'n-lift'] })[0];
    const l = map.queryRenderedFeatures(vk(5), { layers: ['raak', 'raak-lift'] }); if (!l.length) return n;
    // de lijn die het dichtst bij de vinger ligt wint
    const px = f => { const c = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates; let m = 1e9; for (const s of c) for (let i = 1; i < s.length; i++) { const a = map.project(s[i - 1]), b = map.project(s[i]), dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(a.x + t * dx - pt.x, a.y + t * dy - pt.y)); } return m; };
    return l.map(f => ({ f, d: px(f) + (f.properties.k === 'geen' ? 4 : 0) })).sort((a, b) => a.d - b.d)[0].f;
  };
  map.on('click', async e => {
    if (S.wijs) { const k = S.wijs, ll = e.lngLat.toArray(); S.wijs = null; $('#melding').hidden = true; const h = await hoogte(ll); return zetRoute(k, { t: 'x', ll: h ? [...ll, h] : ll, naam: 'Punt op de kaart' }); }
    const f = kies(e.point);
    if (S.tab === 'route' && S.res && !f) return;
    if (!f) { if (!blad.hidden) DOE.dicht(); return; }
    if (S.tab === 'route') tekenRoute(null); tabAan('kaart'); const p = f.properties; if (f.source !== 'plekken') merk([]);
    if (f.source === 'liften' || f.source === 'liftpunt') toonLift(p.l); else if (f.source === 'plekken') toonPlek(p.i); else if (f.source === 'punten') toonPunt(f.geometry.coordinates);
    else toonPiste(p.p ?? D.pd.pistes.findIndex(x => x.naam === p.n && kleurVan(x) === p.k));
  });
  // lang drukken kiest een punt
  let t = null, s = null; const stop = () => { clearTimeout(t); t = null; };
  map.on('touchstart', e => { stop(); if (e.points.length > 1) return; s = e.point; const ll = e.lngLat.toArray(); t = setTimeout(() => { navigator.vibrate?.(20); if (S.tab === 'route') tekenRoute(null); tabAan('kaart'); toonPunt(ll); }, 550); });
  map.on('touchmove', e => { if (s && Math.hypot(e.point.x - s.x, e.point.y - s.y) > 8) stop(); }); map.on('touchend', stop); map.on('touchcancel', stop);
  map.on('contextmenu', e => { if (!('ontouchstart' in window)) toonPunt(e.lngLat.toArray()); });
  map.on('dragstart', () => { if (S.volg) { S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); } });
  map.on('rotate', () => { const b = map.getBearing(); $('#knoord').hidden = Math.abs(b) < 1; $('#knoord svg').style.transform = `rotate(${-b}deg)`; });
  map.on('moveend', () => { const c = map.getCenter(); bewaar('zicht', { c: [+c.lng.toFixed(5), +c.lat.toFixed(5)], z: +map.getZoom().toFixed(2), b: +map.getBearing().toFixed(1) }); });
}

// ---------- start
(async () => {
  try {
    const j = async n => { const r = await fetch(`data/${n}.json`); if (!r.ok) throw new Error(n + ' ' + r.status); return r.json(); };
    [D.pd, D.liften, D.plekken, D.net, D.kop] = await Promise.all(['pistes', 'liften', 'plekken', 'net', 'koppeling'].map(j));
    net = new Net(D.net, D.pd, D.liften); stand = new Stand(D.kop); maakIndex(); standChip();
    if (APP || 'caches' in window) await uitOpslag(); else for (const [n, p] of Object.entries(PAKKEN)) zetPak(n, p.u);
    map = await maakKaart('kaart', D, haal('zicht', { c: [6.838, 46.252], z: 12.1 }));
    window.kaartTest = { map, D, S, stand, net, toonPiste, toonLift, toonPlek, DOE };
    hervul(); opKaart(); merk([]); $('#begin').classList.add('weg'); setTimeout(() => $('#begin').remove(), 400);
    map.addControl(new ml.ScaleControl({ maxWidth: 90 }), 'top-left'); $('.maplibregl-ctrl-top-left').style.display = 'none';
    addEventListener('resize', maatBlad); new ResizeObserver(maatBlad).observe(blad);
    if (APP && !stand.vanVandaag) { try { const d = await (await fetch('./stand.json')).json(); if (!stand.data || d.t > stand.data.t) { stand.zet(d); standChip(); hervul(); } } catch { /* zonder stand werkt de kaart ook */ } }
    ververs(); offline(); haalWeer();
    setInterval(() => { if (!document.hidden) { if (navigator.onLine) ververs(); else standChip(); } }, 180000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && stand.leeftijd > 4) ververs(); }); addEventListener('online', () => { ververs(); haalWeer(); if (!S.offline) offline(); }); addEventListener('offline', standChip); addEventListener('pagehide', spoorSchrijf); document.addEventListener('visibilitychange', () => { if (document.hidden) spoorSchrijf(); else { $('#kdag').setAttribute('aria-pressed', spoorAan()); if (bladOp === 'dag') toonDag(); } }); $('#kdag').setAttribute('aria-pressed', spoorAan());
    if (!haal('gezien', false)) { bewaar('gezien', true); toonOver(); }
    if (navigator.serviceWorker) { let had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) melding('Er staat een nieuwe versie klaar.', 'Laden', () => location.reload(), 0); had = true; }); }
  } catch (e) { console.error(e); $('#begin p').textContent = 'De kaart wil niet laden. Heb je even internet? Herlaad dan de pagina.'; }
})();
