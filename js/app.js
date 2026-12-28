import { $, esc, norm, getal, meters, duur, klok, dag, datum, nuSec, minNaarTijd, bewaar, haal, KLEUR, KLEURNAAM } from './hulp.js';
import { icoon } from './iconen.js';
import { Net, afstand, SOORT } from './route.js';
import { Stand } from './stand.js';
import { Zoeker, leesPunten, schoon, verwerk } from './dag.js';
import { PAKKEN, SATELLIET, VERSIE } from './pakket.js';
import { APP, APK, APKVERSIE, BASIS } from './config.js';
import { maakSamen } from './samen.js';
import { samenvoegen } from './groep.js';
import { maakNieuw, NIEUW } from './nieuw.js';
import { themaKeuze, kiesThema } from './thema.js';
import { dagPlaatje } from './plaatje.js';
import { maakKaart, zetSatelliet, vul, zetPak, hoogte, ml, fc, lijn, punt } from './kaart.js';

document.querySelectorAll('[data-i]').forEach(e => { e.innerHTML = icoon(e.dataset.i); });

const D = {}; let map, net, stand, samen, nieuw;
const F0 = { kleur: { groen: true, blauw: true, rood: true, zwart: true, vrij: true, geen: true }, alleenOpen: false, vlak: false, geenSleep: false, plek: { eten: true, wc: true, hulp: true, uitzicht: false, ski: false, winkel: false, bus: false } };
const F = { ...F0, ...haal('filter', {}) }; F.kleur = { ...F0.kleur, ...F.kleur }; F.plek = { ...F0.plek, ...F.plek };
const R = { van: null, naar: null, bord: true, max: 2, geenSleep: false, geenBus: false, alleenOpen: true, tempo: 'eigen', ...haal('route', {}) };
const S = { tab: 'kaart', gps: null, volg: false, koers: null, gereden: new Set(haal('gereden', [])), punten: haal('punten', []), openKeuze: 'l', etenPiste: true, kies: null, weer: haal('weer', null), res: null, fav: haal('favoriet', []), recent: haal('recent', []), thuis: haal('thuis', null) };
const SOORTNAAM = { gondel: 'Gondel', kabelbaan: 'Kabelbaan', stoeltjeslift: 'Stoeltjeslift', sleeplift: 'Sleeplift', touwlift: 'Touwlift', loopband: 'Loopband' };
const PLEKNAAM = { eten: 'Eten en drinken', wc: 'Toilet', hulp: 'Hulp', winkel: 'Winkel', ski: 'Skiwinkel', bus: 'Bushalte', uitzicht: 'Uitzicht', top: 'Top', col: 'Pas', plaats: 'Plaats' };
const VOLG = ['Châtel', 'Avoriaz', 'Montriond', 'Morzine', 'Les Gets', 'Torgon', "La Chapelle d'Abondance", 'Abondance'];

// ---------- kleine bouwstenen
const kleurVan = p => p.kleur || 'geen';
const pnaam = p => p.naam || (p.soort === 'verbinding' || !p.kleur ? 'Verbindingsstuk' : `${KLEURNAAM[p.kleur]}e piste zonder naam`.replace('Groene', 'Groene').replace('Roode', 'Rode').replace('Freeridee', 'Freeride'));
const TEGEL = { eten: '#ef7d00', wc: '#5e5ce6', hulp: '#ff3b30', winkel: '#d6409f', ski: '#1f9fd1', bus: '#0071e3', uitzicht: '#2a9d4a', berg: '#7d6b5d', punt: '#ff3b30', gps: '#007aff', lopen: '#8e8e93', wissel: '#8e8e93', camera: '#0071e3' };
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

function melding(t, knop, doe, ms = 5000) {
  const m = $('#melding'); m.innerHTML = `<span>${esc(t)}</span>${knop ? `<button>${esc(knop)}</button>` : ''}`; m.hidden = false; clearTimeout(melding.t);
  if (knop) $('button', m).onclick = () => { m.hidden = true; doe(); };
  if (ms) melding.t = setTimeout(() => { m.hidden = true; }, ms);
}

// een vraag in beeld, met of zonder invoerveld; geeft null bij annuleren
function vraag(titel, tekst, { invoer, ok = 'OK', gevaar } = {}) {
  return new Promise(klaar => {
    const v = document.createElement('div'); v.id = 'vraag';
    v.innerHTML = `<form role="alertdialog" aria-label="${esc(titel)}"><h3>${esc(titel)}</h3>${tekst ? `<p>${esc(tekst)}</p>` : ''}${invoer != null ? `<input maxlength="40" autocomplete="off" aria-label="${esc(titel)}" value="${esc(invoer)}">` : ''}<div><button type="button" class="k nee">Annuleer</button><button class="k ${gevaar ? 'gevaar' : 'hoofd'}">${esc(ok)}</button></div></form>`;
    const weg = w => { v.remove(); klaar(w); }, i = $('input', v); $('.nee', v).onclick = () => weg(null); v.onclick = e => { if (e.target === v) weg(null); }; v.onkeydown = e => { if (e.key === 'Escape') weg(null); };
    $('form', v).onsubmit = e => { e.preventDefault(); weg(i ? i.value.trim() || null : true); };
    document.body.append(v); if (i) { i.focus(); i.select(); } else $(gevaar ? '.nee' : '.hoofd', v).focus({ preventScroll: true }); geschiedenis();
  });
}

// ---------- blad: komt van onderen, half of helemaal open, en volgt je vinger
const blad = $('#blad'), inhoud = $('#inhoud');
let bladOp = null;
const B = { open: false, vol: false, y: 0, weg: 0 };
const smal = () => !matchMedia('(min-width: 820px), (min-width: 600px) and (max-height: 500px)').matches, balkHoog = () => innerHeight - $('#balk').getBoundingClientRect().top;
function standen() {
  const hoog = blad.offsetHeight, alles = inhoud.offsetTop + (inhoud.firstElementChild?.offsetHeight || 0) + parseFloat(getComputedStyle(inhoud).paddingBottom) + 2;
  const vol = Math.max(0, hoog - alles); return { hoog, vol, half: Math.max(vol, hoog - Math.round(innerHeight * .57)) };
}
function zetBlad(y, veer = true) {
  B.y = y; const mob = smal(), op = B.open && mob ? blad.offsetHeight - y : 0, b = document.body.classList;
  b.toggle('sleept', !veer); blad.style.transform = mob ? `translate3d(0,${y.toFixed(1)}px,0)` : '';
  b.toggle('blad-open', B.open); b.toggle('blad-hoog', op > innerHeight * .62); document.documentElement.style.setProperty('--op', Math.max(0, op - balkHoog()) + 'px');
}
function schik(veer = true) {
  if (!B.open) return zetBlad(blad.offsetHeight + 40, veer);
  const m = standen(); blad.classList.toggle('vol', B.vol); if (!B.vol && smal()) inhoud.scrollTop = 0; zetBlad(B.vol ? m.vol : m.half, veer);
}
const zetHalf = () => { B.vol = false; schik(); };
const maatKijk = new ResizeObserver(() => { if (B.open && !B.sleep) schik(); });
function toon(html, o = {}) {
  const zelfde = B.open && !!o.id && bladOp === o.id, sc = inhoud.scrollTop, was = new Map(), glij = zelfde ? [...inhoud.querySelectorAll('.seg > i')].map(e => e.style.getPropertyValue('--n')) : [];
  if (zelfde) inhoud.querySelectorAll('[aria-pressed]').forEach(e => was.set(e.dataset.do, e.getAttribute('aria-pressed')));
  inhoud.innerHTML = `<div class="bin${zelfde ? '' : ' nieuw'}">${html}</div>`; bladOp = o.id || null; clearTimeout(B.weg);
  // schuifjes beginnen op hun oude plek, zodat je ze ziet bewegen
  const na = []; inhoud.querySelectorAll('.seg > i').forEach((e, i) => { const n = e.style.getPropertyValue('--n'); if (glij[i] != null && glij[i] !== n) { e.style.setProperty('--n', glij[i]); na.push(() => e.style.setProperty('--n', n)); } });
  inhoud.querySelectorAll('[aria-pressed]').forEach(e => { const n = e.getAttribute('aria-pressed'), w = was.get(e.dataset.do); if (w != null && w !== n) { e.setAttribute('aria-pressed', w); na.push(() => e.setAttribute('aria-pressed', n)); } });
  if (na.length) { inhoud.offsetWidth; na.forEach(f => f()); }
  if (!B.open) { blad.hidden = false; zetBlad(blad.offsetHeight + 40, false); blad.offsetWidth; B.open = true; }
  if (!zelfde) B.vol = !!o.vol; dagModus(bladOp === 'dag');
  schik(); inhoud.scrollTop = zelfde ? sc : 0; maatKijk.disconnect(); maatKijk.observe(inhoud.firstElementChild); geschiedenis();
}
function sluit(naarKaart = true) {
  if (B.open) { B.open = false; B.vol = false; bladOp = null; schik(); B.weg = setTimeout(() => { blad.hidden = true; }, smal() ? 450 : 0); }
  map.getSource('keuze').setData(fc([])); map.getSource('spoor').setData(fc([])); dagModus(false);
  if (naarKaart) tabAan('kaart');
}
const ruimte = () => smal() ? { top: 120, left: 40, right: 74, bottom: 40 + Math.max(balkHoog(), B.open ? Math.min(blad.offsetHeight - B.y, innerHeight * .57) : 0) } : { top: 60, left: 440, right: 90, bottom: 60 };
const volgUit = () => { S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); };
function dagModus(aan) { for (const l of ['dag-waas', 'dagspoor-rand', 'dagspoor']) map.setLayoutProperty(l, 'visibility', aan ? 'visible' : 'none'); }
// het midden van het stuk kaart dat vrij is. Geen 'padding' in flyTo: die blijft hangen en telt bij fitBounds nog eens mee, en dan schiet de kaart het gebied uit
const midden = () => { const r = ruimte(); return [(r.left - r.right) / 2, (r.top - r.bottom) / 2]; };
function pas(cs, z = 15.2) {
  volgUit();
  const b = new ml.LngLatBounds(); cs.forEach(c => b.extend(c)); map.fitBounds(b, { padding: ruimte(), maxZoom: z, duration: 900, pitch: map.getPitch(), bearing: map.getBearing() });
}
{
  let s = null, net_ = 0; const nu = () => performance.now();
  const begin = (x, y, doel) => { s = { x, y, b: B.y, ly: y, lt: nu(), v: 0, m: standen(), in: !!doel.closest('#inhoud'), zij: !!doel.closest('.uren,.dagen,.maten') }; };
  const beweeg = (e, x, y) => {
    if (!s || !smal() || !B.open) return; const dx = x - s.x, dy = y - s.y;
    if (!s.k) { if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return; s.k = s.zij && Math.abs(dx) > Math.abs(dy) ? 'zij' : B.vol && s.in && (dy < 0 || inhoud.scrollTop > 0) ? 'rol' : 'sleep'; }
    if (s.k !== 'sleep') return; if (e.cancelable) e.preventDefault(); B.sleep = true;
    const n = nu(); s.v = .7 * (y - s.ly) / Math.max(1, n - s.lt) + .3 * s.v; s.ly = y; s.lt = n;
    const w = s.b + dy; zetBlad(w < s.m.vol ? s.m.vol - (s.m.vol - w) * .16 : w, false);
  };
  const eind = () => {
    const q = s; s = null; if (q?.k !== 'sleep') return; B.sleep = false; net_ = nu();
    const v = nu() - q.lt > 90 ? 0 : q.v, doel = B.y + v * 170, m = q.m, op = [m.hoog, m.half, m.vol].sort((a, b) => Math.abs(a - doel) - Math.abs(b - doel))[0];
    if (op === m.hoog) { document.body.classList.remove('sleept'); return DOE.dicht(); } if (m.vol !== m.half) B.vol = op === m.vol; schik();
  };
  blad.addEventListener('touchstart', e => { if (e.touches.length === 1) begin(e.touches[0].clientX, e.touches[0].clientY, e.target); else s = null; }, { passive: true });
  blad.addEventListener('touchmove', e => beweeg(e, e.touches[0].clientX, e.touches[0].clientY), { passive: false }); blad.addEventListener('touchend', eind); blad.addEventListener('touchcancel', eind);
  const g = $('#greep'); g.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { begin(e.clientX, e.clientY, g); g.setPointerCapture(e.pointerId); } });
  g.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') beweeg(e, e.clientX, e.clientY); }); g.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') eind(); });
  g.addEventListener('click', () => { if (nu() - net_ > 300) { B.vol = !B.vol; schik(); } });
  const open_ = () => { if (smal() && !B.vol) { B.vol = true; schik(); } };
  blad.addEventListener('wheel', e => { if (e.deltaY > 0) open_(); }, { passive: true });
  inhoud.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && e.target.getBoundingClientRect().bottom > innerHeight - balkHoog()) open_(); });
}
function tabAan(t) { S.tab = t; document.querySelectorAll('#balk button').forEach((b, i) => { const a = b.dataset.do === 'tab:' + t; b.classList.toggle('aan', a); if (a) { b.setAttribute('aria-current', 'page'); $('#balk').style.setProperty('--n', i); } else b.removeAttribute('aria-current'); }); }

// ---------- bewaard: pistes, liften en plekken met een ster. De naam gaat mee, voor als de nummering ooit verschuift
const naamVan = (t, id) => (t === 'p' ? D.pd.pistes : t === 'l' ? D.liften : D.plekken)[id]?.[t === 'q' ? 'n' : 'naam'] || '';
const isFav = (t, id) => S.fav.some(f => f.t === t && f.id === id);
const ster = (t, id) => knopA(`ster:${t}:${id}`, 'ster', isFav(t, id) ? 'Bewaard' : 'Bewaar', { aan: isFav(t, id), lang: 'Bewaar bij favorieten' });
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
  map.getSource('keuze').setData(fc(p.w.map(i => lijn(D.pd.wegen[i].c, {}))));
  const oud = delen.length && !stand.vanVandaag;
  const overdag = avond() && s !== 'o' && { o: 'Nu dicht, was vandaag open', m: 'Nu dicht, was vandaag deels open' }[stand.dagPiste(id)];
  const uitleg = !delen.length ? 'De officiële site noemt deze piste niet apart' : oud ? versheid(delen[0].t) : versheid(delen[0].t);
  let l = '';
  if (delen.length > 1 && !oud) l = `<ul>${delen.map(d => `<li><span>${esc(d.naam)}</span>${st(d.s)}</li>`).join('')}</ul>`;
  const rel = p.vlak >= 80 ? tip(`${meters(p.vlak)} van deze piste is vlak. Hou op je snowboard vaart voordat je daar bent.`) : '';
  toon(`${kop(bord(k), esc(pnaam(p)), `${k === 'geen' ? 'Verbinding' : KLEURNAAM[k]} · ${esc(p.station)}`)}
    <div class="stand">${st(oud ? null : s, overdag)}<small>${uitleg}</small>${overdag ? '' : l}</div>
    <div class="acties">${knopA('naar:p:' + id, 'route', 'Route', { hoofd: true, lang: 'Route naar deze piste' })}${knopA('gereden:' + id, 'vink', S.gereden.has(id) ? 'Gereden' : 'Afvinken', { aan: S.gereden.has(id), lang: 'Afvinken als gereden' })}${ster('p', id)}</div>
    <div class="maten">${maat('Lengte', meters(p.len))}${maat('Omlaag', getal(p.top - p.dal) + ' m')}${maat('Steilste stuk', Math.max(0, p.steil) + '%')}${maat('Bovenaan', getal(p.top) + ' m')}</div>
    ${p.prof.length > 3 ? profiel(p) : ''}${rel}`, { id: 'p' + id });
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
  toon(`${kop(vak(l.soort), esc(l.naam || SOORTNAAM[l.soort]), `${SOORTNAAM[l.soort]} · ${esc(l.station)}`)}
    <div class="stand">${q.h}<small>${q.u}</small></div>
    <div class="acties">${knopA('naar:l:' + id, 'route', 'Route', { hoofd: true, lang: 'Route naar deze lift' })}${knopA('van:l:' + id, 'top2', 'Start boven', { lang: 'Vanaf boven bij deze lift vertrekken' })}${ster('l', id)}</div>
    <div class="maten">${maat('Vandaag', q.t || 'Niet gemeld')}${maat('Duurt', (l.min < 1 ? 1 : Math.round(l.min)) + ' min')}${maat('Omhoog', getal(l.h1 - l.h0) + ' m')}${maat('Bovenaan', getal(l.h1) + ' m')}</div>
    ${s && !q.t && !s.oud ? tip('Voor deze lift staan geen tijden online. Kijk op het bord bij de lift hoe laat hij sluit.', 'kalm', 'klok') : ''}
    ${l.soort === 'sleeplift' || l.soort === 'touwlift' ? tip('Sleeplift: met een snowboard lastiger. In de routeplanner kun je sleepliften vermijden.') : ''}
    ${extra ? `<p class="bij na">${extra[0].toUpperCase() + extra.slice(1)}.</p>` : ''}`, { id: 'l' + id });
  if (vlieg) pas(l.c); S.laatste = () => toonLift(id);
}

// ---------- plekken
const uren = t => t.replace(/\bMo\b/g, 'ma').replace(/\bTu\b/g, 'di').replace(/\bWe\b/g, 'wo').replace(/\bTh\b/g, 'do').replace(/\bFr\b/g, 'vr').replace(/\bSa\b/g, 'za').replace(/\bSu\b/g, 'zo').replace(/\bPH\b/g, 'feestdagen').replace(/\boff\b/g, 'dicht').replace(/\bDec\b/g, 'dec').replace(/\bJun\b/g, 'juni').replace(/\bJul\b/g, 'juli').replace(/\bAug\b/g, 'aug').replace(/\bApr\b/g, 'apr').replace(/\bJan\b/g, 'jan').replace(/\bFeb\b/g, 'feb').replace(/\bSep\b/g, 'sept').replace(/\bNov\b/g, 'nov').replace(/\bMay\b/g, 'mei').replace(/\bMar\b/g, 'mrt').replace(/\bOct\b/g, 'okt').replace(/;\s*/g, ', ').replace(/-/g, '–');
function toonPlek(i, vlieg) {
  const q = D.plekken[i], d = S.gps ? afstand(S.gps.ll, q.ll) : null;
  map.getSource('keuze').setData(fc([]));
  const tel = q.tel?.split(';')[0].trim(), web = q.web && (/^https?:/.test(q.web) ? q.web : 'https://' + q.web);
  toon(`${kop(vak(q.c === 'top' || q.c === 'col' ? 'berg' : q.c === 'plaats' ? 'punt' : q.c), esc(q.n || q.s || PLEKNAAM[q.c]), esc(q.c === 'plaats' ? 'Plaats' : q.s || PLEKNAAM[q.c]) + (q.keuken || q.zoek ? ' · ' + esc(q.keuken ? q.keuken.replace(/[;_]/g, ' ') : q.zoek) : ''))}
    <div class="acties">${knopA('naar:q:' + i, 'route', 'Route', { hoofd: true, lang: 'Route hierheen' })}${tel ? `<a class="a" href="tel:${esc(tel.replace(/[^+\d]/g, ''))}">${icoon('tel')}Bel</a>` : ''}${web ? `<a class="a" href="${esc(web)}" target="_blank" rel="noopener">${icoon('web')}Website</a>` : ''}${ster('q', i)}</div>
    <div class="maten">${q.c === 'eten' ? maat('Ligging', q.piste ? (q.dp < 130 ? 'Aan de piste' : 'Op de berg') : 'In het dorp') : ''}${maat('Hoogte', getal(q.h) + ' m')}${d != null ? maat('Hemelsbreed', meters(d)) : ''}</div>
    ${q.open ? `<div class="groep pad"><h3>Openingstijden</h3><p style="margin-top:3px;font-size:15px">${esc(uren(q.open))}</p><p class="bij" style="margin-left:0">Volgens OpenStreetMap, kan in de feestweek anders zijn.</p></div>` : q.c === 'eten' ? tip(`Openingstijden zijn niet bekend.${tel ? ' Bel even als je er speciaal heen gaat.' : ''}`, 'kalm', 'klok') : ''}`, { id: 'q' + i });
  if (vlieg) map.flyTo({ center: q.ll, zoom: Math.max(map.getZoom(), 15), offset: midden(), duration: 700 });
  merk([{ ll: q.ll, n: q.n || '', k: '#ff3b30' }]); S.laatste = () => toonPlek(i);
}
let merkjes = [];
function merk(l) { merkjes = l; map.getSource('punten').setData(fc([...S.punten.map(p => punt(p.ll, { n: p.naam, k: '#af52de' })), ...l.map(p => punt(p.ll, { n: p.n, k: p.k }))])); }

async function toonPunt(ll, o = {}) {
  const h = await hoogte(ll), b = net.bijPiste(ll, 150), eigen = S.punten.findIndex(p => afstand(p.ll, ll) < 3);
  const g = ll[1].toFixed(5) + ', ' + ll[0].toFixed(5); S.punt = h ? [ll[0], ll[1], h] : ll; S.puntNaam = o.naam || '';
  merk(o.gps || eigen >= 0 ? [] : [{ ll, n: '', k: '#ff3b30' }]);
  toon(`${kop(vak(o.gps ? 'gps' : 'punt'), esc(eigen >= 0 ? S.punten[eigen].naam : o.naam || (o.gps ? 'Hier ben je' : 'Punt op de kaart')), b ? (b.d < 25 ? 'Op ' : `${meters(b.d)} van `) + esc(pnaam(D.pd.pistes[b.p])) : 'Niet bij een piste')}
    <div class="acties">${o.gps ? '' : knopA('naar:x', 'route', 'Route', { hoofd: true, lang: 'Route hierheen' })}${knopA('deelplek', 'deel', 'Deel', { hoofd: o.gps, lang: 'Deel deze plek' })}${eigen >= 0 ? knopA('puntweg:' + eigen, 'weg', 'Verwijder') : knopA('puntop', 'plus', 'Bewaar', { lang: 'Bewaar als punt' })}</div>
    <div class="maten">${h ? maat('Hoogte', getal(h) + ' m') : ''}${o.gps ? maat('Nauwkeurig op', meters(S.gps.acc)) : ''}${maat('Coördinaten', g)}</div>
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
const zstand = x => { const a = avond(), s = x.t === 'p' ? (a ? stand.dagPiste(x.id) : stand.piste(x.id)) : x.t === 'l' ? (a ? stand.dagLift(x.id)?.s : stand.lift(x.id)?.s) : null; return s ? `<span class="r">${st(s, a ? { o: 'Was open', d: 'Was dicht', m: 'Was deels open' }[s] : s === 'w' ? 'Bijna open' : '')}</span>` : ''; };
const zrij = x => `<button class="rij" data-do="gekozen:${x.t}:${x.id}">${x.t === 'p' ? bord(kleurVan(D.pd.pistes[x.id])) : vak(x.t === 'l' ? D.liften[x.id].soort : ['top', 'col'].includes(x.c) ? 'berg' : x.c === 'plaats' ? 'punt' : x.c)}<span class="m"><b>${esc(x.n)}</b><small>${esc(x.s)}</small></span>${zstand(x)}</button>`;
const favRij = f => index.find(x => x.t === f.t && x.id === f.id) || { t: f.t, id: f.id, n: f.n || 'Naamloos', s: '', c: f.t === 'q' ? D.plekken[f.id]?.c : null };
function zoekLijst() {
  const t = $('#zoekveld').value, l = zoek(t), vakje = (kopje, r) => r.length ? `${kopje ? `<p class="kopje">${kopje}</p>` : ''}<div class="groep">${r.join('')}</div>` : ''; let h = '';
  const rij = (doe, i, b, u) => `<button class="rij" data-do="gekozen:${doe}">${vak(i)}<span class="m"><b>${b}</b><small>${u}</small></span></button>`;
  const eigen = S.punten.map((p, i) => [p, rij('e:' + i, 'punt', esc(p.naam), 'Eigen punt')]);
  if (!norm(t)) {
    const boven = S.kies ? [rij('gps', 'gps', S.kies === 'thuis' ? 'Waar ik nu ben' : 'Mijn plek', 'Via gps, werkt ook zonder internet'), rij('kaart', 'punt', 'Kies op de kaart', 'Tik daarna op de plek')] : [];
    if (S.kies !== 'thuis' && (S.thuis || S.kies === 'stop')) boven.unshift(rij('thuis', 'huis', 'Thuis', S.thuis ? esc(S.thuis.waar || 'Bewaard op deze telefoon') : 'Iedereen stelt zelf in waar dat is'));
    h += vakje('', boven) + vakje('Bewaard', [...S.fav.map(f => zrij(favRij(f))), ...eigen.map(x => x[1])]) + vakje('Laatst bekeken', S.recent.filter(f => !isFav(f.t, f.id)).slice(0, 4).map(f => zrij(favRij(f))));
    h += vakje('Snel naar', ['Super-Châtel', 'Linga', 'Pré la Joux', 'Ardent', 'Prodains Express 3S', 'Crosets', 'Morgins-Foilleuse', 'Pléney'].map(n => index.find(x => x.t === 'l' && x.n === n)).filter(Boolean).map(zrij));
  } else { const r = [...eigen.filter(([p]) => norm(p.naam).includes(norm(t))).map(x => x[1]), ...l.map(zrij)]; h = r.length ? vakje('', r) : leegte('zoek', 'Niets gevonden', `Geen resultaat voor "${esc(t)}". Probeer een deel van de naam; accenten hoeven niet.`); }
  $('#zoeklijst').innerHTML = h; $('#zoeklijst').scrollTop = 0;
}
function openZoek(kies) { S.kies = kies || null; $('#zoeker').hidden = false; const v = $('#zoekveld'); v.value = ''; v.placeholder = kies === 'van' ? 'Waar vertrek je?' : kies === 'naar' ? 'Waar wil je heen?' : kies === 'thuis' ? 'Waar slaap je of staat je auto?' : kies === 'stop' ? 'Lift, piste, dorp of eten' : 'Piste, lift, eten of dorp'; zoekLijst(); v.focus({ preventScroll: true }); geschiedenis(); }
$('#zoekveld').addEventListener('input', zoekLijst);
function sluitZoek() { $('#zoeker').hidden = true; $('#zoekveld').blur(); }

// ---------- route
// 'nu': liften draaien en er is een stand van vandaag. 'dag': reken met wat er op de laatste skidag open was.
function routeModus() { const n = nuSec(); return stand.vanVandaag && n >= 8.5 * 3600 && n < 17 * 3600 ? 'nu' : stand.draaidag ? 'dag' : 'niets'; }
function opties(modus) {
  const o = { bord: R.bord, max: R.max, geenSleep: R.geenSleep, geenBus: R.geenBus, alleenOpen: modus !== 'niets' && R.alleenOpen, streng: false, eindOnbekend: 16 * 60 };
  const een = f => { const m = new Map(); return id => { let v = m.get(id); if (v === undefined) m.set(id, v = f(id) ?? null); return v; }; };
  if (modus === 'nu') { o.lift = een(id => stand.lift(id)); o.piste = een(id => stand.piste(id)); } else if (modus === 'dag') { o.lift = een(id => stand.dagLift(id)); o.piste = een(id => stand.dagPiste(id)); }
  const t = samen.tempoVoor(); o.tempo = t.tempo; o.wacht = t.wacht; return o;
}
// is thuis ingesteld en weten we waar je bent, dan staat bovenaan tot wanneer je met de lift thuis kunt komen
function huisCheck() {
  const c = $('#huischip'), weg = () => { c.hidden = true; }; if (!S.thuis || !S.gps || !S.binnen || routeModus() !== 'nu' || afstand(S.gps.ll, S.thuis.ll) < 700) return weg();
  const van = S.gps.h ? [...S.gps.ll, S.gps.h] : S.gps.ll, o = opties('nu'), nu = nuSec(), r = net.zoek(van, S.thuis.ll, o, nu); let t, k;
  if (r && !r.liften) return weg();
  if (r) { const u = net.uiterlijk(van, S.thuis.ll, o, nu); if (!u || u - nu > 2.5 * 3600) return weg(); k = u - nu < 900 ? 'weg' : u - nu < 2700 ? 'oud' : 'vers'; t = u - nu < 300 ? 'Ga nu naar huis' : `Naar huis: vertrek voor ${minNaarTijd(u / 60)}`; if (k !== 'vers' && S.huisK !== k) navigator.vibrate?.([60, 80, 60]); S.huisK = k; }
  else { if (!net.zoek(van, S.thuis.ll, o, null)) return weg(); k = 'weg'; t = 'Naar huis haal je niet meer met de lift'; }
  c.className = 'chip glas ' + k; $('span', c).textContent = t; c.hidden = false;
}
function naarHuis() { if (!S.thuis) { S.huisNa = true; return openZoek('thuis'); } merk([]); R.van = { t: 'gps', naam: 'Mijn plek' }; if (!S.gps) startGps(true); zetRoute('naar', { ...S.thuis, naam: 'Thuis' }); }
function kiesKlaar(k, p) {
  if (k === 'stop') return samen.stopErbij(p);
  if (k !== 'thuis') return zetRoute(k, p);
  if (p.t === 'gps' && !S.gps) return melding('Nog geen gps. Kies je thuis op de kaart.', 'Kies', () => openZoek('thuis'), 8000);
  S.thuis = { t: 'x', ll: p.t === 'gps' ? S.gps.ll : p.ll, waar: p.t === 'gps' ? 'Gekozen met gps' : p.naam }; bewaar('thuis', S.thuis); melding('Thuis is bewaard, alleen op deze telefoon.'); huisCheck();
  if (S.planNa) { S.planNa = false; samen.toonPlan(); } else if (S.huisNa) { S.huisNa = false; naarHuis(); } else toonRoute();
}
function rekenRoute() {
  S.res = null; const v = R.van?.t === 'gps' ? (S.gps ? { ...R.van, ll: S.gps.h ? [...S.gps.ll, S.gps.h] : S.gps.ll } : null) : R.van;
  if (!v || !R.naar) return;
  const modus = routeModus(), o = opties(modus);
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
  const r = S.res, veld = (k, l, p) => `<button class="veld ${k}" data-do="kies:${k}" aria-label="${l}: ${p ? esc(p.naam) : 'nog kiezen'}"><i></i>${p ? `<b>${esc(p.naam)}</b>` : `<b class="leeg">${k === 'van' ? 'Kies vertrek' : 'Waar wil je heen?'}</b>`}</button>`;
  S.rt = 'route'; let h = `<h2>Route</h2>${samen.kiesSeg('route')}<div class="vakken">${veld('van', 'Van', R.van)}${veld('naar', 'Naar', R.naar)}<button class="wissel" data-do="wissel" aria-label="Van en naar omdraaien">${icoon('wissel')}</button></div>
    <div class="dagen">${R.naar?.naam === 'Thuis' ? '<button class="opt" data-do="kies:thuis">Thuis wijzigen</button>' : `<button class="opt ico" data-do="huis">${icoon('huis')}${S.thuis ? 'Naar huis' : 'Thuis instellen'}</button>`}${S.fav.slice(0, 5).map(f => `<button class="opt" data-do="naar:${f.t}:${f.id}">${esc(f.n || 'Naamloos')}</button>`).join('')}</div>
    <div class="groep"><details class="keuzes" ${S.opties ? 'open' : ''}><summary class="rij"><span class="m"><b>Opties</b><small>${[['', 'Tot en met blauw', 'Tot en met rood', 'Tot en met zwart'][R.max], R.bord && 'vlak vermijden', R.geenSleep && 'geen sleeplift', R.geenBus && 'geen skibus', routeModus() !== 'niets' && R.alleenOpen && 'alleen wat open is'].filter(Boolean).join(', ')}</small></span></summary>
      <div style="padding:0 16px"><p class="bij" style="margin:0">Moeilijkste piste</p>${seg([[1, 'blauw'], [2, 'rood'], [3, 'zwart']].map(([n, k]) => ['max:' + n, `<span class="st-k" style="--k:${KLEUR[k]}"></span>${KLEURNAAM[k]}`, R.max === n]))}<p class="bij" style="margin:8px 0 0">Tempo</p>${samen.tempoSeg()}</div>
      ${schakel('opt:bord', R.bord, 'Vlakke stukken vermijden')}${schakel('opt:geenSleep', R.geenSleep, 'Geen sleeplift')}${schakel('opt:geenBus', R.geenBus, 'Geen skibus')}${routeModus() !== 'niets' ? schakel('opt:alleenOpen', R.alleenOpen, 'Alleen wat open is') : ''}</details></div>`;
  if (R.van?.t === 'gps' && !S.gps) h += tip('Wacht op gps. Lukt het niet, kies dan zelf een vertrekpunt.', 'kalm', 'gps');
  else if (r?.geen) h += tip('Geen route gevonden. Misschien ligt een van de punten te ver van een piste of lift.', 'rood');
  else if (r) {
    const tot = r.stappen.reduce((a, x) => a + x.sec, 0) || 1;
    h += `<div class="totaal"><b class="cijfer">${duur(r.sec)}</b><span>${r.t0 != null ? `Aankomst rond ${minNaarTijd((r.t0 + r.sec) / 60)} · ` : ''}${r.liften} ${r.liften === 1 ? 'lift' : 'liften'} · ${meters(r.m)} piste</span></div>
      <div class="kleurbalk">${r.stappen.map(x => `<i class="${x.s === SOORT.LIFT ? 'lift' : ''}" style="flex:${(x.sec / tot * 100).toFixed(1)};--k:${x.s === SOORT.PISTE ? KLEUR[typeof x.ref === 'number' ? kleurVan(D.pd.pistes[x.ref]) : 'geen'] : '#c7c7cc'}"></i>`).join('')}</div>
      ${r.uiterst ? tip(`${r.uiterst - r.t0 < 300 ? '<b>Vertrek nu meteen</b>: je haalt de laatste lift maar net.' : `Vertrek uiterlijk rond <b>${minNaarTijd(r.uiterst / 60)}</b>, anders haal je de laatste lift niet.`}${r.onb.length ? ` Van ${r.onb.slice(0, 2).map(esc).join(' en ')} staan geen tijden online; daar rekent de kaart met 16:00.` : ''} Reken zelf ook wat speling.`, r.uiterst - r.t0 < 1200 ? 'rood' : '', 'klok') : ''}
      ${r.let_.map(([k, t]) => tip(t, k, k === 'kalm' ? 'info' : 'let')).join('')}
      ${routeModus() === 'niets' ? tip('Er is geen stand van vandaag, dus de kaart weet niet wat er open is. Kijk op de borden.', '', 'let') : ''}
      <ol class="groep">${r.stappen.map((x, i) => stapRij(x, i, r.t0)).join('')}</ol><p class="bij na">${samen.tempoTekst()}</p>`;
    tekenRoute(r); if (vlieg) setTimeout(() => pas(r.lijn, 15), 30);
  } else h += tip('Kies waar je heen wilt. De kaart zoekt pistes en liften die op elkaar aansluiten.', 'kalm', 'info');
  toon(h, { id: 'route' });
  if (!r || r.geen) tekenRoute(null);
  $('.keuzes', inhoud)?.addEventListener('toggle', e => { S.opties = e.target.open; });
}
function tekenRoute(r) {
  map.getSource('keuze').setData(fc([]));
  map.getSource('route').setData(fc(r ? r.stappen.map((x, i) => lijn(x.c, { s: x.s, i })) : []));
  merk(r ? [{ ll: r.lijn[0], n: '', k: '#34c759' }, { ll: r.lijn.at(-1), n: R.naar.naam, k: '#ff3b30' }] : []);
  document.body.classList.toggle('heeft-route', !!r);
}
function zetRoute(k, p) { R[k] = p; bewaar('route', { ...R, van: R.van?.t === 'gps' ? R.van : R.van }); if (k === 'naar' && !R.van) { R.van = { t: 'gps', naam: 'Mijn plek' }; startGps(true); } toonRoute(); }

// ---------- open
const TYPEK = { green: 'groen', blue: 'blauw', red: 'rood', black: 'zwart', yellow: 'zwart' };
const openSeg = k => seg([['os:stand', 'Pistes en liften', k === 'stand'], ['os:sneeuw', 'Sneeuw en weer', k === 'sneeuw']]);
function toonOpen() {
  S.os = 'stand';
  tabAan('open'); const d = stand.data;
  if (!d) return toon(`<h2>Open</h2>${openSeg('stand')}${leegte('open', 'Nog geen stand', 'Daar is een keer internet voor nodig.')}<div class="kn"><button class="k hoofd" data-do="ververs">Probeer opnieuw</button></div>`, { id: 'open', vol: true });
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
  const ring = (o, n, t) => `<div class="ring"><svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="23"/>${o ? `<circle cx="27" cy="27" r="23" stroke-dasharray="${(o / n * 144.5).toFixed(1)} 200"/>` : ''}</svg><div><b>${o}</b><span>van ${n} ${t}</span></div></div>`;
  toon(`<h2>${laat ? 'Vandaag open' : 'Nu open'}</h2>${openSeg('stand')}<p class="bij na">${versheid(d.t)[0].toUpperCase() + versheid(d.t).slice(1)}, van de officiële sites.${laat ? ' De liften staan nu stil.' : ''}${stand.fout ? ' Verversen lukt nu niet.' : ''}</p>
    ${oud ? tip('Deze stand is niet van vandaag. Daarom staat er geen open of dicht bij.', 'rood') : `<div class="ringen">${ring(lo, ln, 'liften')}${ring(po, pn, 'pistes')}</div>`}
    ${seg([['l', 'Liften'], ['p', 'Pistes'], ['v', 'Verbindingen']].map(([a, b]) => ['ok:' + a, b, k === a]))}
    <div class="groep">${stn.map((v, n) => { const o = v.l.filter(isOpen).length; return `<details ${S.openSt === v.slug || (!S.openSt && n === 0) ? 'open' : ''} data-st="${v.slug}"><summary class="rij"><span class="m"><b>${esc(v.n)}</b><small>${oud ? v.l.length : `${o} van ${v.l.length} ${laat && k !== 'v' ? 'waren open' : 'open'}`}${dag(new Date(v.t)) === dag(new Date(d.t)) && v.t !== d.t ? ', van ' + klok(new Date(v.t)) : ''}</small></span>${oud ? '' : `<span class="meter"><i style="width:${o / v.l.length * 100}%"></i></span>`}</summary>${v.l.map(rijen).join('')}</details>`; }).join('')}</div>
    <div class="kn twee"><button class="k" data-do="ververs">Ververs</button><a class="k" href="https://www.portesdusoleil.com/live/" target="_blank" rel="noopener">Officiële site</a></div>`, { id: 'open', vol: true });
  inhoud.querySelectorAll('details').forEach(e => e.addEventListener('toggle', () => { if (e.open) S.openSt = e.dataset.st; }));
}

// ---------- eten
function toonEten() {
  tabAan('eten'); const h = herkomst();
  const l = D.plekken.map((q, i) => ({ q, i, d: afstand(q.ll, h) })).filter(x => x.q.c === 'eten' && !x.q.weg && (!S.etenPiste || x.q.piste)).sort((a, b) => a.d - b.d).slice(0, 40);
  toon(`<h2>Eten en drinken</h2><p class="bij">Dichtstbij eerst, ${S.gps ? 'vanaf jouw plek' : 'vanaf het midden van de kaart'}, hemelsbreed.</p>
    ${seg([['ep:1', 'Op de berg', S.etenPiste], ['ep:0', 'Ook in de dorpen', !S.etenPiste]])}
    <div class="groep">${l.map(({ q, i, d }) => `<button class="rij" data-do="open:q:${i}">${vak('eten')}<span class="m"><b>${esc(q.n)}</b><small>${esc(q.s)} · ${getal(q.h)} m</small></span><span class="r cijfer">${meters(d)}</span></button>`).join('')}</div>
    <p class="bij na">Namen en tijden komen vooral van OpenStreetMap. Of een zaak vandaag open is, weet de kaart niet.</p>`, { id: 'eten', vol: true });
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
  S.os = 'sneeuw'; tabAan('open'); const d = stand.data, z = [];
  for (const [st_, v] of Object.entries(d?.s || {})) for (const w of v.w || []) if ((w.sneeuw && w.sneeuw !== '0 cm') || (w.lawine && +w.lawine)) z.push({ ...w, station: v.n.split(' - ')[0], t: v.t });
  const gezien = new Set(), zones = z.filter(w => { const k = w.zone + w.hoogte; if (gezien.has(k)) return false; gezien.add(k); return true; });
  const law = Math.max(0, ...zones.filter(w => /ch[aâ]tel|sommet/i.test(w.zone)).map(w => +w.lawine || 0)), lw = ['', 'gering', 'matig', 'aanzienlijk', 'groot', 'zeer groot'];
  const naam = w => /ch[aâ]tel - s(omm|t)/i.test(w.zone) ? (/sommet/i.test(w.zone) ? 'Châtel, boven' : 'Châtel, dorp') : w.zone === 'Sommet du domaine' ? 'Avoriaz, boven' : /^haut/i.test(w.zone) ? w.station + ', boven' : /^bas/i.test(w.zone) ? w.station + ', dorp' : w.zone;
  const gr = v => (Math.round(v) || 0) + '°', graad = v => gr(v).replace('-', '−'); let h = `<h2>Sneeuw en weer</h2>${openSeg('sneeuw')}`;
  if (S.weer) {
    const [dal, top] = S.weer.d, nu = new Date(), key = dag(nu) + 'T' + klok(nu).slice(0, 2) + ':00', i0 = Math.max(0, top.h.time.indexOf(key)), vers = Date.now() - S.weer.t < 6 * 3600000, bekend = top.h.time.indexOf(key) >= 0;
    if (bekend) {
      const uur = +klok(nu).slice(0, 2), [ic0, t0] = WC(top.h.weather_code[i0]), vd = top.d.time.map((t, i) => ({ t, i })).filter(x => x.t >= dag(nu)), lo = Math.min(...vd.map(x => top.d.temperature_2m_min[x.i])), hi = Math.max(...vd.map(x => top.d.temperature_2m_max[x.i])), sp = Math.max(1, hi - lo);
      const uren_ = Array.from({ length: 16 }, (_, j) => i0 + j).filter(i => top.h.time[i]), sneeuwt = uren_.some(i => top.h.snowfall[i] >= .1);
      h += `<div class="weer ${uur < 7 || uur >= 18 ? 'nacht' : top.h.weather_code[i0] <= 2 ? '' : 'grijs'}"><div class="wnu"><div><span>Op 2.050 m</span><b class="cijfer">${graad(top.h.temperature_2m[i0])}</b><span>${t0}</span></div><div class="r">${icoon(ic0)}<div><span>Dorp ${graad(dal.h.temperature_2m[i0])}</span><span>Vlagen ${Math.round(top.h.wind_gusts_10m[i0])} km/u</span></div></div></div>
        <div class="uren">${uren_.map((i, j) => { const [ic, t] = WC(top.h.weather_code[i]), s = top.h.snowfall[i]; return `<div class="uur"><span class="cijfer">${j ? top.h.time[i].slice(11, 13) + ' u' : 'Nu'}</span><span title="${t}">${icoon(ic)}</span><b class="cijfer">${graad(top.h.temperature_2m[i])}</b>${sneeuwt ? `<small>${s >= .1 ? s.toFixed(1).replace('.', ',') + ' cm' : ''}</small>` : ''}<small class="cijfer">${Math.round(top.h.wind_gusts_10m[i])} km/u</small></div>`; }).join('')}</div></div>
      <div class="groep">${vd.map(({ t, i }) => { const [ic] = WC(top.d.weather_code[i]), a = top.d.temperature_2m_min[i], b = top.d.temperature_2m_max[i], sn = top.d.snowfall_sum[i]; return `<div class="rij stil dagr"><span class="m"><b>${t === dag(nu) ? 'Vandaag' : new Intl.DateTimeFormat('nl-NL', { weekday: 'long' }).format(new Date(t + 'T12:00')).replace(/^./, c => c.toUpperCase())}</b><small>${sn >= .5 ? Math.round(sn) + ' cm sneeuw' : 'Geen sneeuw'}</small>${top.d.wind_gusts_10m_max[i] >= 50 ? `<small style="color:var(--let)">Vlagen ${Math.round(top.d.wind_gusts_10m_max[i])} km/u</small>` : ''}</span>${icoon(ic)}<span class="r cijfer">${graad(a)}</span><span class="band"><i style="left:${((a - lo) / sp * 100).toFixed(0)}%;right:${((hi - b) / sp * 100).toFixed(0)}%"></i></span><span class="r cijfer"><b>${graad(b)}</b></span></div>`; }).join('')}</div>
      <p class="bij na">Verwachting van ${dag(new Date(S.weer.t)) === dag(nu) ? klok(new Date(S.weer.t)) : datum(new Date(S.weer.t))}${vers ? '' : ', dus verouderd'}, voor 2.050 m. Wind is de zwaarste vlaag; bij harde wind gaan liften dicht.</p>`;
    }
  }
  if (!S.weer) h += tip('De weersverwachting is nog niet opgehaald. Daar is internet voor nodig.', 'kalm', 'info');
  if (zones.length) h += `<h3 class="kopje">Sneeuw nu</h3><p class="bij">Volgens de stations, ${versheid(d.t)}.</p><div class="groep">${zones.map(w => `<div class="rij stil kaal"><span class="m"><b>${esc(naam(w))}</b><small>${[w.hoogte && getal(w.hoogte) + ' m', w.temp_ochtend && 'ochtend ' + esc(w.temp_ochtend), w.temp_middag && 'middag ' + esc(w.temp_middag)].filter(Boolean).join(' · ')}</small></span><span class="r cijfer"><b>${esc(w.sneeuw || 'Onbekend')}</b>${+w.lawine ? `<span class="tijd">lawine ${w.lawine} van 5</span>` : ''}</span></div>`).join('')}</div>`;
  if (law) h += tip(`Lawinegevaar ${law} van 5 (${lw[law]}) in de cijfers van Châtel en Avoriaz. Dat gaat over buiten de pistes; blijf daar weg zonder kennis en spullen.`);
  h += `<h3 class="kopje">Webcams</h3><p class="bij">Alleen met internet.</p><div class="cams">${[['Châtel', 'chatel'], ['Avoriaz', 'avoriaz-1800'], ['Champéry', 'champery'], ['Les Crosets', 'val-dilliez-les-crosets-champoussin'], ['Morgins', 'morgins'], ['Morzine', 'morzine-avoriaz'], ['Les Gets', 'les-gets'], ['Torgon', 'torgon']].map(([n, s]) => `<a href="https://www.portesdusoleil.com/webcams/webcam-${s}/" target="_blank" rel="noopener">${icoon('camera')}${n}</a>`).join('')}</div>${hulpBlok().replace('hierboven', 'uit "Hier ben je" (tik op de plekbalk)')}<p class="bij na">Weer: Open-Meteo.</p>`;
  toon(h, { id: 'sneeuw', vol: true }); haalWeer();
}

// ---------- filters en over
// ---------- satelliet: online stukje voor stukje, of in een keer op je telefoon
let satKlaar = false;
async function satPak() { if (APP) { zetPak('satelliet', SATELLIET.u, await (await fetch(SATELLIET.u)).blob()); satKlaar = true; return; } const r = 'caches' in window && await (await caches.open(OPSLAG)).match(SATELLIET.u); satKlaar = !!r; zetPak('satelliet', SATELLIET.u, r ? await r.blob() : undefined); }
async function zetSat(aan) { if (aan) { await satPak(); if (!satKlaar && !navigator.onLine) { F.sat = false; melding('De satellietkaart staat nog niet op je telefoon. Daar is een keer internet voor nodig.'); aan = false; } } zetSatelliet(map, aan); document.body.classList.toggle('sat', aan); $('#bron').textContent = aan ? '© OpenStreetMap, IGN, swisstopo' : '© OpenStreetMap'; }
function satRegel() { return `<p class="bij na">Zomerfoto's, dus zonder sneeuw.</p>${APP || satKlaar ? '' : `<div class="groep"><button class="rij" data-do="satop"><span class="bord vk" style="--k:#0071e3">${icoon('offline')}</span><span class="m"><b>${S.satLaad != null ? `Opslaan ${S.satLaad}%` : 'Bewaar op je telefoon'}</b><small>${Math.round(SATELLIET.b / 1e6)} MB, dan werkt hij ook zonder internet</small></span></button></div>`}`; }
async function satOp() {
  if (S.satLaad != null) return; S.satLaad = 0; toonFilter(); let vorig = 0;
  try { const b = await haalPak(SATELLIET, l => { const n = Math.min(99, Math.round(l / SATELLIET.b * 100)); if (n >= vorig + 5) { vorig = S.satLaad = n; if (bladOp === 'filter') toonFilter(); } }); await (await caches.open(OPSLAG)).put(SATELLIET.u, new Response(b, { headers: { 'content-type': 'application/octet-stream', 'content-length': String(SATELLIET.b) } })); zetPak('satelliet', SATELLIET.u, b); satKlaar = true; melding('De satellietkaart staat op je telefoon.'); } catch { melding('Opslaan lukte niet. Probeer het met beter internet nog eens.'); }
  S.satLaad = null; if (bladOp === 'filter') toonFilter();
}
function toonFilter() {
  const n = D.pd.pistes.filter(p => p.naam).length;
  toon(`<h2>Kaartlagen</h2>
    ${seg([['sat:0', 'Winterkaart', !F.sat], ['sat:1', 'Satelliet', F.sat]])}
    ${F.sat ? satRegel() : ''}
    ${seg([['auto', 'Automatisch'], ['licht', 'Licht'], ['donker', 'Donker']].map(([k, n]) => ['thema:' + k, n, themaKeuze() === k]))}
    <div class="groep kl">${Object.keys(F0.kleur).map(k => `<button data-do="fk:${k}" aria-pressed="${F.kleur[k]}"><i style="--k:${KLEUR[k]}">${icoon('vink')}</i>${KLEURNAAM[k]}</button>`).join('')}</div>
    <div class="groep">${schakel('f:alleenOpen', F.alleenOpen, 'Alleen wat open is', { uitleg: stand.vanVandaag ? 'Verbergt wat volgens de stand dicht is' : 'Werkt pas met een stand van vandaag' })}${schakel('f:vlak', F.vlak, 'Vlakke stukken', { uitleg: 'Oranje: hier valt een snowboard stil' })}${schakel('f:geenSleep', F.geenSleep, 'Sleepliften verbergen')}</div>
    <h3 class="kopje">Plekken</h3><div class="groep">${Object.keys(F0.plek).map(k => schakel('fp:' + k, F.plek[k], PLEKNAAM[k], { teken: vak(k) })).join('')}</div>
    <div class="groep"><button class="rij pijl" data-do="dagen"><span class="bord vk" style="--k:#2a9d4a">${icoon('dag')}</span><span class="m"><b>Alle dagen</b><small>${S.gereden.size} van de ${n} pistes gereden, en een kopie maken</small></span></button><button class="rij pijl" data-do="nieuw"><span class="bord vk" style="--k:#e0a100">${icoon('ster')}</span><span class="m"><b>Wat is er nieuw</b><small>Rondleiding langs de nieuwe onderdelen</small></span></button><button class="rij pijl" data-do="over"><span class="bord vk" style="--k:#8e8e93">${icoon('info')}</span><span class="m"><b>Over deze kaart</b><small>Uitleg, bronnen en versie</small></span></button></div>`, { id: 'filter' });
}
let instal = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); instal = e; if (bladOp === 'over') toonOver(); });
function toonOver() {
  const los = APP || matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad/.test(navigator.userAgent);
  const uitleg = [['punt', 'Tik op een piste, lift of plek voor details.'], ['plus', 'Hou je vinger op de kaart om een punt te kiezen.'], ['wissel2', 'Draai en kantel met twee vingers.'], ['klok', 'Zonder internet zie je de laatste stand, met de tijd erbij.']];
  toon(`<div class="over"><img src="iconen/icoon-192.png" alt=""><h2>Pistekaart</h2><p>Portes du Soleil</p></div>
    ${S.gps ? '' : `<div class="kn"><button class="k hoofd" data-do="stip">Laat zien waar ik ben</button></div><p class="bij na">Je ziet jezelf dan als blauwe stip, ook zonder internet. Je plek blijft op je telefoon.</p>`}
    ${S.offline ? tip(APP ? 'De hele kaart zit in de app en werkt zonder internet. Met internet ververst hij de stand en het weer.' : 'De hele kaart staat op je telefoon en opent ook zonder internet.', '', 'vink').replace('class="ic', 'style="color:var(--open)" class="ic') : tip(`Nog aan het opslaan${S.laad ? ` (${S.laad}%)` : ''}. Hou de kaart open met internet tot dit klaar is.`, 'kalm', 'offline')}
    ${tip('Deze kaart vervangt de borden en de pistedienst niet. Een dicht bord is dicht, ook als de kaart open zegt. Pistes en vlakke stukken kunnen in het echt anders liggen.', 'rood')}
    ${los ? '' : `<h3 class="kopje">Zet hem op je beginscherm</h3><div class="groep rust">${ios ? 'Open de kaart in Safari, tik op het deelknopje en kies "Zet op beginscherm". Open hem daarna een keer vanaf het beginscherm met internet, want de iPhone bewaart die versie apart.' : 'Tik in Chrome op de drie puntjes en kies "Toevoegen aan startscherm" of "App installeren".'}</div>${instal ? '<div class="kn"><button class="k hoofd" data-do="instal">Zet op beginscherm</button></div>' : ''}${S.apk && /Android/.test(navigator.userAgent) ? `<div class="groep"><a class="rij pijl" href="${APK}"><span class="bord vk" style="--k:#2a9d4a">${icoon('offline')}</span><span class="m"><b>Android-app</b><small>Downloaden, 21 MB</small></span></a></div>` : ''}`}
    <h3 class="kopje">Zo werkt het</h3><div class="groep">${uitleg.map(([i, t]) => `<div class="rij stil"><span class="bord vk" style="--k:#8e8e93">${icoon(i)}</span><span class="m" style="font-size:15px;line-height:1.35">${t}</span></div>`).join('')}</div>
    <h3 class="kopje">Bronnen</h3><p class="tekst bij">Pistes, liften en plekken: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap-bijdragers</a> (ODbL), basiskaart via Protomaps. Hoogtes: IGN RGE ALTI en swisstopo swissALTI3D. Satelliet: IGN BD ORTHO en swisstopo SWISSIMAGE. Stand en sneeuw: portesdusoleil.com, lesgets.com en skipass-pds-ch.ch. Weer: Open-Meteo. Kaartsoftware: MapLibre. Letter: Inter. Dit is geen officiële kaart van Portes du Soleil. <a href="privacy.html" target="_blank" rel="noopener">Privacy</a>.</p><p class="bij na">Versie ${esc(VERSIE)}</p>`, { id: 'over' });
}

// ---------- gps
let ikM = null, wacht = null, getekend = null, nauwLeeg = true, gpsRust = false;
// niet in beeld: gps uit, behalve als de browser je dag bijhoudt. De app houdt je dag zelf bij, los van dit scherm
function gpsZuinig() {
  if (document.hidden) { if (wacht != null && (APP || !Spoor.buf)) { navigator.geolocation.clearWatch(wacht); wacht = null; gpsRust = true; } }
  else if (gpsRust) { gpsRust = false; startGps(true, true); }
}
// 'zelf' = de kaart start hem zelf bij het openen: dan geen uitleg in beeld als het niet mag
function startGps(stil, zelf) {
  if (!('geolocation' in navigator)) return melding('Deze telefoon geeft geen plek door.');
  if (!stil) { S.volg = true; $('#kgps').setAttribute('aria-pressed', 'true'); }
  if (!zelf) kompasAan();
  if (wacht != null) { if (S.gps && !stil) naarMij(); return; }
  wacht = navigator.geolocation.watchPosition(p => {
    const eerste = !S.gps, x = p.coords.longitude, y = p.coords.latitude; S.binnen = x > 6.5 && x < 7.03 && y > 46.07 && y < 46.41; S.gps = { ll: [p.coords.longitude, p.coords.latitude], acc: p.coords.accuracy, t: gpsTijd(p), h: S.gps && afstand(S.gps.ll, [x, y]) < 30 ? S.gps.h : undefined };
    S.gps.v = p.coords.speed; if (p.coords.heading != null && p.coords.speed > 1.5) S.koers = p.coords.heading;
    spoorPunt(p); samen.opGps(); oudeStip(); if (!eerste && getekend && Date.now() - getekend.t < 15000 && afstand(getekend.ll, S.gps.ll) < 4 && Math.abs(getekend.acc - S.gps.acc) < 15) return; getekend = { ...S.gps, t: Date.now() };
    if (!ikM) { const e = document.createElement('div'); e.className = 'ik'; e.innerHTML = '<div class="h" hidden></div><div class="r"></div>'; ikM = new ml.Marker({ element: e, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(S.gps.ll).addTo(map); }
    ikM.setLngLat(S.gps.ll); draaiIk(); tekenNauw(); oudeStip(); if (eerste) bewaar('gps', true);
    if (!S.binnen) { if (eerste) melding('Je bent buiten het gebied van deze kaart.'); S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); } else if (S.volg) naarMij(eerste);
    plekbalk().then(() => { if (eerste) huisCheck(); }); if (eerste && bladOp === 'route' && R.van?.t === 'gps') toonRoute();
  }, e => {
    if (e.code === 1) { navigator.geolocation.clearWatch(wacht); wacht = null; S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); if (zelf) bewaar('gps', false); else melding('De kaart mag je plek niet zien. Zet locatie aan ' + (APP ? 'voor Pistekaart in de instellingen van je telefoon.' : 'voor deze site in de instellingen van je browser.'), null, null, 7000); } else if (!S.gps && !zelf) melding('Nog geen gps. Buiten lukt het meestal binnen een minuut.');
  }, { enableHighAccuracy: true, maximumAge: 4000, timeout: 30000 });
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
function draaiIk() { if (!ikM || S.koers == null) return; ikM.setRotation(S.koers); $('.h', ikM.getElement()).hidden = false; }
function naarMij(eerst) { map.easeTo({ center: S.gps.ll, zoom: eerst || map.getZoom() < 13.4 ? 14.3 : map.getZoom(), duration: 500, padding: { top: 0, left: 0, right: 0, bottom: 0 } }); }
async function plekbalk() {
  const b = $('#plekbalk'); if (!S.gps) { b.hidden = true; return; }
  const g = S.gps, p = net.bijPiste(g.ll, 60), h = await hoogte(g.ll), q = p && D.pd.pistes[p.p];
  if (h) g.h = h;
  b.innerHTML = `<b>${q ? `<i style="background:${KLEUR[kleurVan(q)]}"></i>` : ''}${q ? esc(pnaam(q)) : 'Niet op een piste'}</b><small class="cijfer">${h ? getal(h) + ' m' : ''}${g.v > 1 ? ` · ${kmu(g.v)}` : ` · op ${meters(g.acc)} nauwkeurig`}</small>`; b.hidden = false; document.body.classList.add('met-plek');
}

// ---------- mijn dag: afdalingen, meters en snelheid. Alles blijft op de telefoon.
const Spoor = { dag: dag(new Date()), nu: dag(new Date()), buf: null, slot: null, zoekers: null };
const dagTab = () => { const a = spoorAan(), b = $('#tabdag'); b.classList.toggle('bezig', a); b.setAttribute('aria-label', a ? 'Mijn dag, loopt nu' : 'Mijn dag'); };
const spoorAan = () => APP ? window.PistekaartApp.spoorAan() : !!Spoor.buf;
const spoorTekst = d => APP ? window.PistekaartApp.spoorLees(d) : haal('spoor.' + d, '');
function spoorPunt(p) { // alleen in de browser; de app schrijft zelf, ook met het scherm uit
  if (!Spoor.buf || APP) return; if (spoorKlaar()) return spoorUit(); const c = p.coords, t = Math.round(gpsTijd(p) / 1000); if (Spoor.vorig && t - Spoor.vorig < 3) return; Spoor.vorig = t;
  Spoor.buf.push([t, c.longitude.toFixed(6), c.latitude.toFixed(6), Math.round(c.accuracy), c.speed == null ? -1 : c.speed.toFixed(1), Math.round(c.altitude || 0)].join(','));
  if (Spoor.buf.length >= 5) spoorSchrijf();
}
function spoorSchrijf() { if (!Spoor.buf?.length) return; const k = 'spoor.' + dag(new Date()); bewaar(k, haal(k, '') + Spoor.buf.join('\n') + '\n'); Spoor.buf = []; }
// begonnen voor 19:00 stopt om 19:00, later begonnen om middernacht
const spoorKlaar = () => { const l = haal('loopt', null); return !l || l.dag !== dag(new Date()) || !l.laat && nuSec() >= 19 * 3600; };
async function schermAan() { if (Spoor.buf && !document.hidden) try { Spoor.slot = await navigator.wakeLock?.request('screen'); } catch { /* mag niet, dan zonder */ } }
function spoorUit() { spoorSchrijf(); Spoor.buf = null; Spoor.slot?.release?.(); Spoor.slot = null; bewaar('loopt', null); dagTab(); if (bladOp === 'dag') toonDag(); }
function spoorVerder() { if (APP || !haal('loopt', null)) return; if (spoorKlaar()) return bewaar('loopt', null); Spoor.buf = []; startGps(true, true); schermAan(); dagTab(); }
async function spoorZet(aan) {
  if (APP) { if (aan) window.PistekaartApp.spoorStart(); else window.PistekaartApp.spoorStop(); for (let i = 0; i < 40 && spoorAan() !== aan; i++) await new Promise(r => setTimeout(r, 250)); } else if (aan) { bewaar('loopt', { dag: dag(new Date()), laat: nuSec() >= 19 * 3600 }); Spoor.buf = []; startGps(true); await schermAan(); } else spoorUit();
  dagTab(); Spoor.dag = dag(new Date()); toonDag();
}
const alleDagen = () => { const l = APP ? window.PistekaartApp.spoorDagen().split(',').filter(Boolean) : Object.keys(localStorage).filter(k => k.startsWith('pk.spoor.')).map(k => k.slice(9)); return [...new Set([...l, ...Object.keys(haal('dagsom', {}))])].filter(d => /^\d{4}-\d\d-\d\d$/.test(d)).sort(); };
const dagNaam = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => d === dag(new Date()) ? 'Vandaag' : new Intl.DateTimeFormat('nl-NL', o).format(new Date(d + 'T12:00')).replace(/^./, c => c.toUpperCase());
const kmu = v => Math.round(v * 3.6) + ' km/u';
async function berekenDag(d, stil) {
  spoorSchrijf(); const tekst = spoorTekst(d); if (Spoor.klaar?.d === d && Spoor.klaar.n === tekst.length) return Spoor.klaar;
  const p = schoon(leesPunten(tekst)), h = []; for (const q of p) h.push(await hoogte([q[1], q[2]]) ?? (q[5] || null));
  Spoor.zoekers ||= [new Zoeker(D.pd.wegen.map(w => ({ id: w.p, c: w.c }))), new Zoeker(D.liften.map(l => ({ id: l.id, c: l.c })))];
  const u = verwerk(p, h, D, ...Spoor.zoekers), af = u.delen.filter(x => x.soort === 'af'); u.lift = u.delen.filter(x => x.soort === 'lift').reduce((a, x) => a + x.t1 - x.t0, 0); u.hoog = Math.round(Math.max(0, ...h.filter(Number.isFinite))); u.lang = Math.max(0, ...af.map(x => x.m));
  const nieuw = u.pistes.filter(i => D.pd.pistes[i].naam && !S.gereden.has(i)); if (nieuw.length) { nieuw.forEach(i => S.gereden.add(i)); bewaar('gereden', [...S.gereden]); }
  if (u.delen.length) { const som = haal('dagsom', {}); som[d] = { n: tekst.length, af: u.afdalingen, liften: u.liften, daal: u.daal, m: u.m, top: +u.top.toFixed(1), sec: u.sec, hoog: u.hoog, lang: u.lang, tp: u.tp, w: u.wachten }; bewaar('dagsom', som); samen.opDag(d, som[d]); }
  const r = { d, n: tekst.length, p, h, u }; if (!stil) Spoor.klaar = r; return r;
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
  const tot = Math.max(1, u.tot - u.van), rust = Math.max(0, tot - u.sec - u.lift), d = [['Op de piste', u.sec, 'var(--tint)'], ['In de lift', u.lift, '#ef7d00'], ['Pauze en wachten', rust, 'var(--label3)']].filter(x => x[1] > 60);
  return `<div class="groep pad"><div class="tijdbalk" role="img" aria-label="${d.map(x => x[0] + ' ' + duur(x[1])).join(', ')}">${d.map(x => `<i style="flex:${x[1]};background:${x[2]}"></i>`).join('')}</div><div class="tijdleg">${d.map(x => `<div><i style="background:${x[2]}"></i><span>${x[0]}</span><b>${duur(x[1])}</b></div>`).join('')}</div></div>`;
}
const tegel = (k, n, w) => `<div style="--k:var(--${k})"><span>${n}</span><b>${w}</b></div>`;
async function toonDag() {
  tabAan('dag'); const d = Spoor.dag, vandaag = dag(new Date()), aan = spoorAan(), q = await berekenDag(d), { p, u } = q, som = haal('dagsom', {})[d]; Spoor.u = u; Spoor.p = p; tekenDag(q);
  const dagen = [...new Set([...alleDagen(), vandaag])].sort().slice(-6), t = s => klok(new Date(s * 1000));
  const rij = (x, i) => { const l = x.soort === 'lift' ? D.liften[x.lift] : null, namen = x.pistes?.filter(q => D.pd.pistes[q].naam) || [];
    return `<button class="rij" data-do="dagstuk:${i}">${l ? vak(l.soort) : x.soort === 'op' ? vak('lopen') : bord(namen.length ? kleurVan(D.pd.pistes[namen[0]]) : 'geen')}<span class="m"><b>${l ? esc(l.naam || SOORTNAAM[l.soort]) : x.soort === 'op' ? 'Omhoog, geen bekende lift' : esc(namen.slice(0, 2).map(q => D.pd.pistes[q].naam).join(', ') || 'Afdaling') + (namen.length > 2 ? ` en ${namen.length - 2} meer` : '')}</b><small>${l || x.soort === 'op' ? `${getal(Math.abs(x.h1 - x.h0))} m ${x.h1 < x.h0 ? 'omlaag' : 'omhoog'}` : `${meters(x.m)}, ${getal(x.h0 - x.h1)} m omlaag, top ${kmu(x.top)}`}</small></span><span class="r cijfer">${t(x.t0)}</span></button>`; };
  const cijfers = u.delen.length ? { af: u.afdalingen, daal: u.daal, m: u.m, top: u.top } : som, extra = (n, w) => `<div class="rij stil kaal kort"><span class="m">${n}</span><span class="r cijfer"><b>${w}</b></span></div>`;
  toon(`<h2>Mijn dag</h2>
    <div class="dagen">${dagen.map(x => `<button class="opt" data-do="dagkies:${x}" aria-pressed="${x === d}">${dagNaam(x, { weekday: 'short', day: 'numeric' })}</button>`).join('')}<button class="opt" data-do="dagen">Alle dagen</button></div>
    ${cijfers ? `<div class="tegels">${tegel('dicht', cijfers.af === 1 ? 'Afdaling' : 'Afdalingen', cijfers.af)}${tegel('tint', 'Omlaag', getal(cijfers.daal) + ' m')}${tegel('open', 'Gereden', meters(cijfers.m))}${tegel('let', 'Topsnelheid', kmu(cijfers.top))}</div>` : leegte('dag', p.length ? 'Nog geen afdaling' : d === vandaag ? 'Hou je dag bij' : 'Niets bijgehouden', p.length ? 'Na ongeveer 30 meter hoogteverschil verschijnt hij hier.' : d === vandaag ? 'Start bij je eerste lift. Je ziet je afdalingen, meters en topsnelheid, en gereden pistes worden vanzelf afgevinkt. Alles blijft op je telefoon.' : 'Op deze dag stond het bijhouden uit.')}
    ${d === vandaag ? `<div class="kn"><button class="k ${aan ? 'stop' : 'start'}" data-do="dagaan:${aan ? 0 : 1}">${aan ? 'Stop met bijhouden' : u.delen.length ? 'Ga verder' : 'Start'}</button></div>${aan ? `<p class="bij na">${APP ? `Loopt door met het scherm uit en stopt vanzelf ${nuSec() < 19 * 3600 ? 'om 19:00' : 'om middernacht'}.` : 'Loopt alleen zolang de kaart in beeld is. De Android-app gaat door met het scherm uit.'}</p>` : ''}` : ''}
    ${u.delen.length ? `<div class="acties">${knopA('speel', 'speel', 'Speel af', { lang: 'Speel je dag af op de kaart' })}${knopA('dagdeel', 'deel', 'Deel', { lang: 'Deel een plaatje van je dag' })}${knopA('gpx', 'offline', 'GPX', { lang: 'Bewaar als GPX-bestand, voor Strava en andere apps' })}</div>
      ${dagGrafiek(q)}${dagTijd(q)}
      <div class="groep">${extra('Langste afdaling', meters(u.lang))}${extra('Hoogste punt', getal(u.hoog) + ' m')}${extra('Gemiddelde snelheid', kmu(u.m / Math.max(1, u.sec)))}${extra('Liften', u.liften)}</div>
      <h3 class="kopje">Verloop</h3><p class="bij">Tik op een stuk om het op de kaart te zien. Paars is waar je reed, donkerder is harder. Grijs is de lift.</p><div class="groep">${u.delen.map((x, i) => x.soort === 'op' && x.h1 - x.h0 < 80 ? '' : rij(x, i)).reverse().join('')}</div>
      <div class="kn"><button class="k stop" data-do="dagwis">Wis deze dag</button></div><p class="bij na">Snelheid en hoogte zijn een schatting uit gps.</p>` : ''}`, { id: 'dag' });
}
// het klassement van de groep bijwerken zonder dat je Mijn dag opent, hoogstens elke 10 minuten
let dagBijT = Date.now(); const dagBij = () => { if (document.hidden || !spoorAan() || !samen.deeltTotalen() || bladOp === 'dag' || S.speelStop || Date.now() - dagBijT < 600000) return; dagBijT = Date.now(); berekenDag(dag(new Date()), true); };
// dagen waar na de laatste keer kijken nog metingen bij kwamen (de app loopt door met het scherm uit)
async function dagInhaal() { for (const d of alleDagen()) { const t = spoorTekst(d); if (t && haal('dagsom', {})[d]?.n !== t.length) await berekenDag(d, true); } }
const dagPas = () => { if (Spoor.u.delen.length) pas(Spoor.p.map(q => [q[1], q[2]]), 14.5); };
async function toonDagen() {
  await dagInhaal();
  const som = haal('dagsom', {}), l = Object.keys(som).sort(), op = f => l.reduce((a, d) => a + f(som[d]), 0), max = f => Math.max(0, ...l.map(d => f(som[d]))), piek = max(x => x.daal), laatst = l.slice(-10);
  const alle = D.pd.pistes.filter(p => p.naam && !p.weg), klaar = alle.filter(p => S.gereden.has(p.id)), perSt = {}; for (const p of alle) (perSt[p.station] ||= []).push(p);
  const stn = Object.entries(perSt).map(([n, v]) => [n, v, v.filter(p => S.gereden.has(p.id)).length]).sort((a, b) => b[2] / b[1].length - a[2] / a[1].length || b[1].length - a[1].length);
  tabAan('dag'); toon(`<h2>Alle dagen</h2>
    ${l.length ? `<div class="tegels">${tegel('dicht', l.length === 1 ? 'Dag' : 'Dagen', l.length)}${tegel('tint', 'Omlaag', getal(op(x => x.daal)) + ' m')}${tegel('open', 'Gereden', meters(op(x => x.m)))}${tegel('let', 'Topsnelheid', kmu(max(x => x.top)))}</div>
      ${l.length > 1 ? `<div class="groep pad"><div class="profkop"><span>Meters omlaag per dag</span></div><div class="staven">${laatst.map(d => `<button data-do="dagkies:${d}" aria-label="${dagNaam(d)}: ${getal(som[d].daal)} meter omlaag">${som[d].daal === piek ? `<b class="cijfer">${getal(piek)}</b>` : ''}<i style="height:${Math.max(4, som[d].daal / piek * 96).toFixed(0)}px"></i><span>${new Intl.DateTimeFormat('nl-NL', { weekday: 'short' }).format(new Date(d + 'T12:00'))}</span></button>`).join('')}</div></div>` : ''}
      <div class="groep">${[...l].reverse().map(d => `<button class="rij kaal pijl" data-do="dagkies:${d}"><span class="m"><b>${dagNaam(d)}</b><small>${som[d].af} ${som[d].af === 1 ? 'afdaling' : 'afdalingen'}, ${meters(som[d].m)}, top ${kmu(som[d].top)}</small></span><span class="r cijfer">${getal(som[d].daal)} m</span></button>`).join('')}</div>` : leegte('dag', 'Nog geen dagen', 'Zet bij je eerste lift Mijn dag aan, dan staat hier straks je hele week.')}
    <h3 class="kopje">Pistes verzamelen</h3><p class="bij">${klaar.length} van de ${alle.length} pistes met een naam gereden.</p>
    <div class="groep">${stn.map(([n, v, k]) => `<details><summary class="rij"><span class="m"><b>${esc(n)}</b><small>${k} van ${v.length}</small></span><span class="meter"><i style="width:${k / v.length * 100}%"></i></span></summary>${v.sort((a, b) => S.gereden.has(b.id) - S.gereden.has(a.id) || a.naam.localeCompare(b.naam)).map(p => `<button class="rij" data-do="open:p:${p.id}">${bord(kleurVan(p))}<span class="m"><b>${esc(p.naam)}</b></span>${S.gereden.has(p.id) ? `<span class="r st o kaalst">${icoon('vink')}</span>` : ''}</button>`).join('')}</details>`).join('')}</div>
    <h3 class="kopje">Je gegevens</h3><p class="bij">Alles staat alleen op deze telefoon. Een kopie zet je terug op een andere telefoon of na opnieuw installeren.</p><div class="kn twee"><button class="k" data-do="kopie">Maak een kopie</button><button class="k" data-do="terugzet">Zet kopie terug</button></div>`, { id: 'dagen', vol: true });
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
  if (APP) { const b = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); return window.PistekaartApp.deelBestand(naam, blob.type, btoa(t)); }
  const f = new File([blob], naam, { type: blob.type }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: naam }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); melding('Bewaard bij je downloads.');
}
const KOPIE = ['gereden', 'punten', 'favoriet', 'recent', 'thuis', 'dagsom', 'plannen', 'route', 'filter'];
function maakKopie() {
  spoorSchrijf(); const uit = { soort: 'pistekaart-kopie', versie: 1, gemaakt: new Date().toISOString(), k: Object.fromEntries(KOPIE.map(k => [k, haal(k, null)]).filter(x => x[1] != null)), spoor: Object.fromEntries(alleDagen().map(d => [d, spoorTekst(d)]).filter(x => x[1])) };
  return geefBestand(`pistekaart-kopie-${dag(new Date())}.json`, new Blob([JSON.stringify(uit)], { type: 'application/json' }));
}
function zetTerug() {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  i.onchange = async () => {
    let d; try { d = JSON.parse(await i.files[0].text()); } catch { /* geen json */ } if (d?.soort !== 'pistekaart-kopie' || typeof d.k !== 'object') return melding('Dit bestand is geen kopie van de pistekaart.');
    if (!await vraag('Kopie terugzetten?', 'Je dagen en afgevinkte pistes worden samengevoegd. Thuis en instellingen komen uit de kopie.', { ok: 'Zet terug' })) return;
    for (const k of KOPIE) if (d.k[k] != null) bewaar(k, samenvoegen[k] && haal(k, null) ? samenvoegen[k](haal(k, null), d.k[k]) : d.k[k]);
    for (const [x, t] of Object.entries(d.spoor || {})) if (/^\d{4}-\d\d-\d\d$/.test(x) && typeof t === 'string' && t.length > spoorTekst(x).length) { if (APP) window.PistekaartApp.spoorZet(x, t); else bewaar('spoor.' + x, t); }
    location.reload();
  }; i.click();
}
// ---------- stand
function standChip() {
  const c = $('#standchip'), d = stand.data; let k, t;
  if (!d) { k = 'weg'; t = navigator.onLine ? 'Stand laden' : 'Geen stand'; } else if (!stand.vanVandaag) { k = 'weg'; t = 'Stand van ' + (Date.now() - new Date(d.t) < 864e5 * 1.5 ? 'gisteren' : datum(new Date(d.t)).replace(/^\w+ /, '')); } else { k = avond() ? 'rust' : stand.leeftijd < 45 ? 'vers' : 'oud'; t = (avond() ? 'Open vandaag, liften nu dicht' : 'Stand ' + klok(new Date(d.t))) + (navigator.onLine ? '' : ', geen internet'); }
  c.className = 'chip glas ' + k; $('span', c).textContent = t;
}
let vulT = null, vulKey = '';
// na sluitingstijd is alles dicht; de kaart toont dan wat er overdag open was, anders is hij 's avonds nutteloos
const avond = () => stand.vanVandaag && routeModus() === 'dag' && stand.draaidag === dag(new Date());
function hervul() { vul(map, D, avond() ? { vanVandaag: true, piste: id => stand.dagPiste(id), lift: id => stand.dagLift(id) } : stand, F); }
let standT = 0;
const standNodig = () => { const n = nuSec(), wacht_ = Date.now() - standT; return navigator.onLine && (stand.leeftijd > 9.5 || !stand.vanVandaag) && wacht_ > (n > 7 * 3600 && n < 18.5 * 3600 ? 150000 : 1800000); };
async function ververs(luid) {
  const ok = luid || standNodig() ? await stand.ververs() : null; if (ok) standT = Date.now(); standChip();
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
  if (len !== p.b) throw new Error(`onvolledig: ${len} van ${p.b}`);
  half.delete(p.u); const b = new Blob(stuk), som = crypto.subtle && [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 10);
  if (som && !p.u.endsWith('v=' + som)) throw new Error('beschadigd');
  return b;
}
async function slaOp() {
  const c = await caches.open(OPSLAG), tot = Object.values(PAKKEN).reduce((a, p) => a + p.b, 0); let klaar = 0; const chip = $('#laadchip');
  const zeg = x => { S.laad = Math.min(99, Math.round(x / tot * 100)); chip.hidden = false; $('span', chip).textContent = `Opslaan ${S.laad}%`; chip.style.setProperty('--p', S.laad); };
  zeg(0);
  for (const [n, p] of Object.entries(PAKKEN)) {
    if (!(await c.match(p.u))) {
      const b = await haalPak(p, l => zeg(klaar + l));
      await c.put(p.u, new Response(b, { headers: { 'content-type': 'application/octet-stream', 'content-length': String(p.b) } })); zetPak(n, p.u, b);
    }
    klaar += p.b; zeg(klaar);
  }
  for (const q of await c.keys()) if (![...Object.values(PAKKEN), SATELLIET].some(p => new URL(p.u, location.href).href === q.url)) await c.delete(q);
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
    console.warn('opslaan', e); $('#laadchip').hidden = false; $('#laadchip span').textContent = 'Nog niet offline'; $('#laadchip').style.setProperty('--p', 0);
    setTimeout(() => { if (navigator.onLine) offline(); }, Math.min(60000, 2000 * 2 ** poging++));
  } finally { bezig = false; }
}

async function deel(t) { if (APP) return window.PistekaartApp.deel(t); try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); melding('Gekopieerd.'); } } catch { /* geannuleerd */ } }

// een gedeelde link opent de kaart op die plek
function openLink() {
  if (samen.openLink(location.hash)) { history.replaceState(history.state, '', location.pathname + location.search); return true; }
  const m = /^#plek=(-?\d+\.\d+),(-?\d+\.\d+)(?:,(.*))?$/.exec(location.hash); if (!m) return false; history.replaceState(history.state, '', location.pathname + location.search);
  const ll = [+m[2], +m[1]]; if (ll[0] < 6.5 || ll[0] > 7.03 || ll[1] < 46.07 || ll[1] > 46.41) { melding('Die plek ligt buiten het gebied van deze kaart.'); return true; }
  let n = ''; try { n = decodeURIComponent(m[3] || '').slice(0, 40); } catch { /* kapotte link: zonder naam */ } S.gedeeld = true; map.jumpTo({ center: ll, zoom: 14.8 }); toonPunt(ll, { naam: n || 'Gedeelde plek' }); return true;
}

// ---------- knoppen
const DOE = {
  ster: (t, id) => { id = +id; const l = t === 'l' ? D.liften[id].c[0] : t === 'q' ? D.plekken[id].ll : D.pd.wegen[D.pd.pistes[id].w[0]].c[0]; S.fav = isFav(t, id) ? S.fav.filter(f => !(f.t === t && f.id === id)) : [...S.fav, { t, id, n: naamVan(t, id), ll: l.slice(0, 2) }]; bewaar('favoriet', S.fav); S.laatste?.(); },
  stip: () => { sluit(); startGps(); }, huis: naarHuis, dagen: toonDagen, speel, speelstop: () => S.speelStop?.(), kopie: maakKopie, terugzet: zetTerug,
  gpx: () => { const { p, h } = Spoor.klaar; geefBestand(`pistekaart-${Spoor.dag}.gpx`, new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Pistekaart" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Portes du Soleil ${Spoor.dag}</name><trkseg>\n${p.map((q, i) => `<trkpt lat="${q[2]}" lon="${q[1]}">${h[i] != null ? `<ele>${h[i].toFixed(1)}</ele>` : ''}<time>${new Date(q[0] * 1000).toISOString()}</time></trkpt>`).join('\n')}\n</trkseg></trk></gpx>\n`], { type: 'application/gpx+xml' })); },
  zoek: () => openZoek(), zoekdicht: sluitZoek, dicht: () => { if (S.tab === 'route') { tekenRoute(null); S.res = null; } sluit(); merk([]); }, filter: toonFilter, over: toonOver,
  '3d': () => { const aan = !map.getTerrain(); if (aan) { map.setTerrain({ source: 'terrein', exaggeration: 1.2 }); map.easeTo({ pitch: 62, duration: 900 }); } else { map.easeTo({ pitch: 0, duration: 600 }); setTimeout(() => map.setTerrain(null), 620); } $('#k3d').setAttribute('aria-pressed', aan); },
  noord: () => map.easeTo({ bearing: 0, duration: 400 }), gps: () => { if (S.volg && S.gps) { S.volg = false; $('#kgps').setAttribute('aria-pressed', 'false'); } else startGps(); }, mijnplek: () => S.gps && toonPunt(S.gps.ll, { gps: true }),
  tab: t => { if (t === 'kaart') { if (S.tab === 'route') { tekenRoute(null); S.res = null; } sluit(); merk([]); } else if (t === 'route') { if (S.rt === 'plan') samen.toonPlannen(); else toonRoute(); } else { if (S.tab === 'route') tekenRoute(null); ({ open: S.os === 'sneeuw' ? toonSneeuw : toonOpen, eten: toonEten, dag: () => DOE.dag() })[t](); } },
  os: k => { if (S.tab === 'route') tekenRoute(null); k === 'sneeuw' ? toonSneeuw() : toonOpen(); },
  open: (t, id) => { bladOp = null; tabAan('kaart'); ({ p: toonPiste, l: toonLift, q: toonPlek })[t](+id, true); },
  ok: k => { S.openKeuze = k; toonOpen(); }, ep: v => { S.etenPiste = v === '1'; toonEten(); }, ververs: () => ververs(true),
  gereden: id => { id = +id; S.gereden.has(id) ? S.gereden.delete(id) : S.gereden.add(id); bewaar('gereden', [...S.gereden]); toonPiste(id); },
  naar: (t, id) => { merk([]); zetRoute('naar', t === 'x' ? { t: 'x', ll: S.punt, naam: S.punten.find(p => afstand(p.ll, S.punt) < 3)?.naam || S.puntNaam || 'Punt op de kaart' } : plek(t, +id)); }, van: (t, id) => zetRoute('van', plek(t === 'l' ? 'lb' : t, +id)),
  kies: k => openZoek(k), wissel: () => { [R.van, R.naar] = [R.naar, R.van]; if (R.naar?.t === 'gps') R.naar = S.gps ? { t: 'x', ll: S.gps.ll, naam: 'Waar ik was' } : null; bewaar('route', R); toonRoute(); },
  opt: k => { R[k] = !R[k]; bewaar('route', R); toonRoute(); }, max: n => { R.max = +n; bewaar('route', R); toonRoute(); }, stap: i => { const x = S.res?.stappen[+i]; if (!x) return; zetHalf(); pas(x.c, 15.6); },
  gekozen: (t, id) => {
    const k = S.kies; sluitZoek();
    if (t === 'kaart') { S.wijs = k; sluit(false); return melding('Tik op de kaart op de plek.', 'Annuleren', () => { S.wijs = null; if (k === 'stop' || S.planNa) { S.planNa = false; samen.toonPlan(); } else toonRoute(); }, 0); }
    if (t === 'gps') { startGps(true); return kiesKlaar(k, { t: 'gps', naam: 'Mijn plek', ll: S.gps?.ll }); }
    if (t === 'thuis') { if (k === 'stop') return samen.stopErbij({ thuis: 1 }); if (k) return zetRoute(k, { ...S.thuis, naam: 'Thuis' }); map.flyTo({ center: S.thuis.ll, zoom: 15 }); return toonPunt(S.thuis.ll, { naam: 'Thuis' }); }
    const p = t === 'e' ? { ...S.punten[+id], t: 'x' } : null;
    if (k) return kiesKlaar(k, p || plek(t, +id));
    if (p) { map.flyTo({ center: p.ll, zoom: 15 }); return toonPunt(p.ll); }
    S.recent = [{ t, id: +id, n: naamVan(t, +id) }, ...S.recent.filter(f => !(f.t === t && f.id === +id))].slice(0, 8); bewaar('recent', S.recent); DOE.open(t, id);
  },
  thema: k => { kiesThema(k); toonFilter(); },
  satstil: async v => { F.sat = v === '1'; await zetSat(F.sat); bewaar('filter', F); },
  sat: async v => { F.sat = v === '1'; await zetSat(F.sat); bewaar('filter', F); toonFilter(); }, satop: satOp,
  f: k => { F[k] = !F[k]; bewaar('filter', F); hervul(); toonFilter(); }, fk: k => { F.kleur[k] = !F.kleur[k]; bewaar('filter', F); hervul(); toonFilter(); }, fp: k => { F.plek[k] = !F.plek[k]; bewaar('filter', F); hervul(); toonFilter(); },
  puntop: async () => { const n = await vraag('Hoe heet dit punt?', '', { invoer: S.puntNaam || 'Afspreekpunt', ok: 'Bewaar' }); if (!n) return; S.punten.push({ naam: n.slice(0, 40), ll: S.punt }); bewaar('punten', S.punten); merk([]); toonPunt(S.punt); },
  puntweg: i => { S.punten.splice(+i, 1); bewaar('punten', S.punten); merk([]); sluit(); },
  deelplek: () => { const [lo, la] = bladOp === 'gps' && S.gps ? S.gps.ll : S.punt; const e = S.punten.find(p => afstand(p.ll, [lo, la]) < 3), n = bladOp === 'gps' ? '' : e?.naam || ''; deel(`${n || (bladOp === 'gps' ? 'Ik ben hier' : 'Hier spreken we af')}: ${la.toFixed(5)}, ${lo.toFixed(5)}\n${BASIS}#plek=${la.toFixed(5)},${lo.toFixed(5)}${n ? ',' + encodeURIComponent(n) : ''}`); },
  dag: async () => { Spoor.dag = dag(new Date()); await toonDag(); if (!spoorAan()) dagPas(); }, dagkies: async d => { Spoor.dag = d; await toonDag(); dagPas(); }, dagaan: v => spoorZet(v === '1'),
  dagstuk: i => { const x = Spoor.u.delen[+i]; if (x.a == null) return; zetHalf(); tekenDag(Spoor.klaar, undefined, x); pas(Spoor.p.slice(x.a, x.b + 1).map(q => [q[1], q[2]]), 15.6); },
  dagdeel: async () => { const q = Spoor.klaar, u = q.u, b = await dagPlaatje({ kop: Spoor.dag === dag(new Date()) ? 'Mijn skidag' : dagNaam(Spoor.dag, { weekday: 'long' }), onder: datum(new Date(Spoor.dag + 'T12:00')).replace(/^./, c => c.toUpperCase()), cijfers: [[u.afdalingen === 1 ? 'Afdaling' : 'Afdalingen', String(u.afdalingen)], ['Omlaag', getal(u.daal) + ' m'], ['Gereden', meters(u.m)], ['Topsnelheid', kmu(u.top)]], delen: dagLijnen(q).map(x => ({ c: x.c, kleur: x.k === '#8e8e93' ? 'rgba(255,255,255,.4)' : '#fff', breed: x.k === '#8e8e93' ? 4 : 9 })) }); geefBestand(`skidag-${Spoor.dag}.png`, b); },
  dagwis: async () => { if (!await vraag('Deze dag wissen?', 'Je afdalingen en snelheden van deze dag verdwijnen van je telefoon.', { ok: 'Wis', gevaar: true })) return; if (spoorAan() && Spoor.dag === dag(new Date())) spoorZet(false); if (APP) window.PistekaartApp.spoorWis(Spoor.dag); else localStorage.removeItem('pk.spoor.' + Spoor.dag); const som = haal('dagsom', {}); delete som[Spoor.dag]; bewaar('dagsom', som); Spoor.klaar = null; toonDag(); },
  instal: async () => { instal?.prompt(); await instal?.userChoice; instal = null; toonOver(); },
};
// de terugknop van Android: sluit wat open staat; false betekent dat er niets meer te sluiten was
let wacht_ = false; // er staat een stap in de geschiedenis die een open blad voorstelt
const ietsOpen = () => B.open || !!S.speelStop || !$('#zoeker').hidden || !!$('#vraag');
function geschiedenis() { if (APP) return; if (ietsOpen() && !wacht_) { wacht_ = true; history.pushState({ kaart: 1 }, ''); } }
addEventListener('popstate', () => { wacht_ = false; if (ietsOpen()) { window.kaartTerug(); geschiedenis(); } });
window.kaartTerug = () => { if (nieuw?.bezig()) { nieuw.stop(); return true; } if (S.speelStop) { S.speelStop(); return true; } if ($('#vraag')) { $('#vraag .nee').click(); return true; } if (!$('#zoeker').hidden) { sluitZoek(); return true; } if (B.open) { if (bladOp === 'dagen') DOE.dag(); else if (bladOp === 'plan') samen.toonPlannen(); else if (B.vol && (S.tab === 'kaart' || S.tab === 'dag')) { zetHalf(); } else DOE.dicht(); return true; } return false; };
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; const [a, ...r] = b.dataset.do.split(':'); (DOE[a] || samen?.DOE[a] || nieuw?.DOE[a])?.(...r); });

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
    if (S.wijs) { const k = S.wijs, ll = e.lngLat.toArray(); S.wijs = null; $('#melding').hidden = true; const h = await hoogte(ll); return kiesKlaar(k, { t: 'x', ll: h ? [...ll, h] : ll, naam: 'Punt op de kaart' }); }
    const f = kies(e.point);
    if (S.tab === 'route' && S.res && !f) return;
    if (!f) { if (B.open) DOE.dicht(); return; }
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
    net = new Net(D.net, D.pd, D.liften); stand = new Stand(D.kop); maakIndex(); herstelFav(); standChip();
    if (APP || 'caches' in window) await uitOpslag(); else for (const [n, p] of Object.entries(PAKKEN)) zetPak(n, p.u);
    map = await maakKaart('kaart', D, haal('zicht', { c: [6.838, 46.252], z: 12.1 }));
    window.kaartTest = { map, D, S, R, Spoor, huisCheck, stand, net, toonPiste, toonLift, toonPlek, DOE };
    samen = maakSamen({ $, D, S, R, map, net, stand, toon, sluit, tabAan, melding, vraag, openZoek, merk, pas, midden, seg, schakel, knopA, tip, leegte, bord, vak, kop, maat, plek, kleurVan, pnaam, SOORTNAAM, dagNaam, kmu, deel, startGps, zetHalf, tekenRoute, toonRoute, routeModus, opties, herstelFav, bladOp: () => bladOp });
    S.speelMag = () => Spoor.klaar?.p.length > 4;
    nieuw = maakNieuw({ $, D, S, F, toon, vak, icoon, zetHalf, doe: d => { const [a, ...r] = d.split(':'); return (DOE[a] || samen.DOE[a])(...r); }, link: h => samen.openLink(h), map, overzicht: () => pas([[6.66, 46.15], [6.87, 46.29]], 12), wacht: ms => new Promise(r => setTimeout(r, ms)) });
    if (F.sat) zetSat(true).catch(() => {}); hervul(); opKaart(); merk([]); $('#begin').classList.add('weg'); setTimeout(() => $('#begin').remove(), 450);
    map.addControl(new ml.ScaleControl({ maxWidth: 90 }), 'top-left'); $('.maplibregl-ctrl-top-left').style.display = 'none';
    addEventListener('resize', () => schik(false));
    if (APP && !stand.vanVandaag) { try { const d = await (await fetch('./stand.json')).json(); if (!stand.data || d.t > stand.data.t) { stand.zet(d); standChip(); hervul(); } } catch { /* zonder stand werkt de kaart ook */ } }
    ververs(); offline(); haalWeer();
    setInterval(() => { if (!document.hidden) { ververs(); huisCheck(); dagBij(); } }, 180000);
    document.addEventListener('visibilitychange', () => { gpsZuinig(); if (!document.hidden) { ververs(); schermAan(); dagBij(); } }); addEventListener('online', () => { ververs(); haalWeer(); if (!S.offline) offline(); }); addEventListener('offline', standChip); addEventListener('pagehide', spoorSchrijf); document.addEventListener('visibilitychange', () => { if (document.hidden) return spoorSchrijf(); const nu = dag(new Date()); if (nu !== Spoor.nu) { if (Spoor.dag === Spoor.nu) Spoor.dag = nu; Spoor.nu = nu; } { dagTab(); if (bladOp === 'dag') toonDag(); } }); dagTab();
    addEventListener('hashchange', openLink); if (openLink()) bewaar('gezien', true); else if (!haal('gezien', false)) { bewaar('gezien', true); toonOver(); }
    if (haal('nieuw', 0) < NIEUW) { const oud = $('#blad').hidden; bewaar('nieuw', NIEUW); if (window.DEMO_CODE) nieuw.DOE.nieuw(); else if (oud) melding('Er is veel nieuw op de kaart.', 'Laat zien', () => nieuw.DOE.nieuw(), 12000); }
    gpsBijStart(); spoorVerder(); setTimeout(() => { if (bladOp !== 'dag') dagInhaal().catch(() => {}); }, 8000); setInterval(() => !document.hidden && S.gps && oudeStip(), 15000);
    if (navigator.serviceWorker) { let had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) melding('Er staat een nieuwe versie klaar.', 'Laden', () => location.reload(), 0); had = true; }); }
  } catch (e) { console.error(e); $('#begin p').textContent = 'De kaart wil niet laden. Heb je even internet? Herlaad dan de pagina.'; }
})();
