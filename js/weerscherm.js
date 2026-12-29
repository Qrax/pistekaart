// Het blad Weer en het knopje met de temperatuur op de kaart. Alles over het weer staat hier bij elkaar: nu, per uur, per dag, zon en mist op de kaart, de webcams en de sneeuw bij de stations.
// app.js haalt het weerbericht op (haalWeer) en js/vandaag.js rekent ermee. Komt er iets nieuws binnen, dan verandert alleen het blok waar het in staat en verspringt het blad niet.
import { esc, getal, klok, dag, datum, nuSec } from './hulp.js';
import { icoon } from './iconen.js';
import { GB } from './gebied.js';
import { sneeuwPlekken, plekNaam, lawine } from './stand.js';
import { dagCode, isNacht, weerKnop, weerTeken, weerVan } from './vandaag.js';

const graad = v => String(Math.round(v) || 0).replace('-', '−') + '°', groot = t => t[0].toUpperCase() + t.slice(1), UREN = 16, VERS = 6 * 3600e3;

export function maakWeer({ $, S, stand, toon, tabAan, tip, versheid, mist, cams, haalWeer, hulp, doe, klein, bladOp }) {
  const [DAL, TOP] = GB.weer, HOOG = getal(TOP[2]); let was = {}, tm = 0;
  const nu = () => { const v = dag(new Date()), min = Math.floor(nuSec() / 60); return { v, min, uur: Math.floor(min / 60) }; };

  // ---------- het knopje op de kaart, naast Vandaag
  function knop() {
    const { v, uur } = nu(), c = $('#weerchip'), w = weerKnop(S.weer, v, uur, Date.now(), TOP), k = w ? w.ic + w.graad : '-'; if (c.k_ === k) return; c.k_ = k;
    $('.i', c).innerHTML = icoon(w?.ic || 'zonwolk'); $('b', c).textContent = w ? graad(w.graad) : ''; $('b', c).hidden = !w;
    c.setAttribute('aria-label', w ? `Weer. Boven is het ${w.graad < 0 ? 'min ' : ''}${Math.abs(w.graad)} graden, ${w.naam.toLowerCase()}` : 'Weer, webcams, zon en mist');
  }

  // Past het niet naast Vandaag (kleine telefoon, grote letters, geen internet), dan komt het achteraan. De andere knopjes blijven dan staan waar ze stonden.
  // --weeronder: tot waar het komt, zodat het kaartje van Harry eronder blijft als hij ernaar wijst
  { const c = $('#weerchip'), v = $('#standchip'), rij = c.parentElement, plaats = () => { c.style.order = v.offsetWidth + 8 + c.offsetWidth > rij.clientWidth ? 9 : ''; document.documentElement.style.setProperty('--weeronder', rij.offsetTop + c.offsetTop + c.offsetHeight + 'px'); }, kijk = new ResizeObserver(plaats); for (const e of [c, v, rij]) kijk.observe(e); }

  // ---------- nu, per uur en per dag
  function weerBlok() {
    const { v, min, uur } = nu(), w = weerVan(S.weer, v, uur, Date.now(), TOP); if (!w) return tip(S.weer ? 'Het weerbericht op je telefoon is te oud. Met internet haalt de kaart een nieuw.' : 'Er staat nog geen weerbericht op je telefoon. Daar is een keer internet voor nodig.', 'kalm', 'info');
    const { h, d } = S.weer.d[1], t = new Date(S.weer.t), i0 = h.time.indexOf(`${v}T${String(uur).padStart(2, '0')}:00`), donker = isNacht(v, min, TOP), nacht = new Map(), wel = i => { const g = h.time[i].slice(0, 10), u = +h.time[i].slice(11, 13), k = g + u; if (!nacht.has(k)) nacht.set(k, isNacht(g, u * 60 + 30, TOP)); return nacht.get(k); };
    const uren = Array.from({ length: UREN }, (_, j) => i0 + j).filter(i => h.time[i] && h.temperature_2m[i] != null), sneeuwt = uren.some(i => h.snowfall[i] >= .1), [ic0, t0] = weerTeken(w.code, donker);
    const perUur = uren.map((i, j) => { const [ic, n] = weerTeken(h.weather_code[i], wel(i)), s = h.snowfall[i]; return `<div class="uur"><span class="cijfer">${j ? h.time[i].slice(11, 13) + ' u' : 'Nu'}</span><span title="${n}">${icoon(ic)}</span><b class="cijfer">${graad(h.temperature_2m[i])}</b>${sneeuwt ? `<small>${s >= .1 ? s.toFixed(1).replace('.', ',') + ' cm' : ''}</small>` : ''}<small class="cijfer">${Math.round(h.wind_gusts_10m[i])} km/u</small></div>`; }).join('');
    const dagen = d.time.map((g, i) => ({ g, i, a: d.temperature_2m_min[i], b: d.temperature_2m_max[i] })).filter(q => q.g >= v && q.a != null), lo = Math.min(...dagen.map(q => q.a)), hi = Math.max(...dagen.map(q => q.b)), sp = Math.max(1, hi - lo);
    const perDag = dagen.map(({ g, i, a, b }) => {
      const code = dagCode(h, g, d.weather_code[i]), [ic, n] = weerTeken(code), cm = d.snowfall_sum[i], wind = Math.round(d.wind_gusts_10m_max[i]);
      return `<div class="rij stil dagr"><span class="m"><b>${g === v ? 'Vandaag' : groot(new Intl.DateTimeFormat('nl-NL', { weekday: 'long', timeZone: 'UTC' }).format(new Date(g + 'T12:00Z')))}</b><small>${cm >= .5 ? Math.round(cm) + ' cm sneeuw' : n === 'Sneeuw' ? 'Een paar vlokken' : /Regen|Onweer/.test(n) ? n : n + ', geen sneeuw'}</small>${wind >= 50 ? `<small class="wr-let">Vlagen ${wind}\u00a0km/u</small>` : ''}</span>${icoon(ic)}<span class="r cijfer">${graad(a)}</span><span class="band"><i style="left:${((a - lo) / sp * 100).toFixed(0)}%;right:${((hi - b) / sp * 100).toFixed(0)}%"></i></span><span class="r cijfer"><b>${graad(b)}</b></span></div>`;
    }).join('');
    return `<p class="bij wr-t">Weerbericht van ${dag(t) === v ? klok(t) : `${datum(t)} ${klok(t)}`}${Date.now() - S.weer.t < VERS ? '' : ', dus verouderd'}.</p>
      <div class="weer ${donker ? 'nacht' : w.code <= 2 ? '' : 'grijs'}"><div class="wr-nu"><div><span>Boven, ${HOOG}\u00a0m</span><b class="cijfer">${graad(w.boven)}</b></div><div><span>Dorp, ${getal(DAL[2])}\u00a0m</span><b class="cijfer">${graad(w.dal)}</b></div></div><p class="wr-zin">${icoon(ic0)}<span>${t0}, vlagen ${w.vlagen}\u00a0km/u boven</span></p>
        <div class="uren" tabindex="0" role="group" aria-label="Weer per uur, op ${HOOG} m">${perUur}</div></div>
      <div class="groep">${perDag}</div>
      <p class="bij na">Per uur en per dag gaat over ${HOOG}\u00a0m. Wind is de zwaarste vlaag; bij harde wind gaan liften dicht.</p>`;
  }

  // ---------- zon en mist op de kaart. De regel eronder is dezelfde als op Vandaag
  function kaartBlok() {
    const k = (d, i, kl, t, u) => `<button data-do="${d}"><span class="bord vk" style="--k:${kl}">${icoon(i)}</span><b>${t}</b><small>${u}</small></button>`;
    return `<h3 class="kopje">Op de kaart</h3><div class="wr-k">${k('zonop', 'zon', '#f08c00', 'Zon en schaduw', 'Waar de zon schijnt')}${GB.mist?.length ? k('mistop', 'mist', '#6b7688', 'Zicht en mist', 'Waar het dicht zit') : ''}</div>${(r => r && `<div class="groep">${r}</div>`)(mist.rij(nu().v).replace('data-do="vd:', 'data-do="wr:'))}${cams.zicht()}`;
  }

  const camBlok = () => GB.cams ? cams.sneeuw() : GB.webcams?.length ? `<h3 class="kopje">Webcams</h3><p class="bij">Alleen met internet.</p><div class="cams">${GB.webcams.map(([n, s]) => `<a href="${esc(s)}" target="_blank" rel="noopener">${icoon('camera')}${esc(n)}</a>`).join('')}</div>` : '';

  // ---------- wat de stations melden
  function sneeuwBlok() {
    const d = stand.data, l = GB.stand ? sneeuwPlekken(d) : [], g = lawine(l);
    return `${l.length ? `<h3 class="kopje">Sneeuw bij de stations</h3><p class="bij">${groot(versheid(d.t))}.</p><div class="groep">${l.map(q => `<div class="rij stil kaal"><span class="m"><b>${esc(plekNaam(q))}</b><small>${[q.hoogte && getal(q.hoogte) + ' m', q.temp_ochtend && 'ochtend ' + esc(q.temp_ochtend), q.temp_middag && 'middag ' + esc(q.temp_middag)].filter(Boolean).join(' · ').replace(/(^|\s)-(?=\d)/g, '$1−')}</small></span><span class="r cijfer"><b>${esc(q.sneeuw || 'Onbekend')}</b>${+q.lawine ? `<span class="tijd">lawine ${q.lawine} van 5</span>` : ''}</span></div>`).join('')}</div>` : ''}${g ? tip(esc(g.zin)) : ''}${hulp().replace('hierboven', 'uit "Hier ben je" (tik op de plekbalk)')}<p class="bij na">Weer: Open-Meteo, met modellen van onder meer Météo-France en DWD.</p>`;
  }

  // ---------- het blad
  const BLOK = { wrweer: weerBlok, wrkaart: kaartBlok, wrcams: camBlok, wrsneeuw: sneeuwBlok };
  function toonWeer() {
    klein(); tabAan('kaart'); was = Object.fromEntries(Object.entries(BLOK).map(([k, f]) => [k, f()]));
    toon(`<h2>Weer</h2>${Object.entries(was).map(([k, h]) => `<div id="${k}">${h}</div>`).join('')}`, { id: 'weer', vol: true }); haalWeer(); mist.haal();
  }
  // de webcams houdt camkaart.js zelf bij: die weet welk dorp je open hebt staan
  function vers() { knop(); if (bladOp() !== 'weer') return; for (const k in BLOK) if (k !== 'wrcams') { const h = BLOK[k](), e = $('#' + k); if (e && was[k] !== h) { was[k] = h; e.innerHTML = h; } } }
  const straks = () => { clearTimeout(tm); tm = setTimeout(vers, 150); };
  addEventListener('pkbewaar', e => { if (['weer', 'mist', 'stand'].includes(e.detail)) straks(); }); setInterval(() => { if (!document.hidden) vers(); }, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) vers(); });
  /* de terugknop voor een blad dat je hier opent. Kwam je zelf van Vandaag, dan staat die knop er daarna ook weer, en je bent terug op de plek waar je was */
  function terug() {
    const t = S.terug, i = $('#inhoud'), y = i.scrollTop, open = [...i.querySelectorAll('details')].map(e => e.open);
    return { naam: 'Weer', doe: () => { S.terug = t ? { naam: t.naam, tab: t.tab, doe: t.doe } : null; toonWeer(); i.querySelectorAll('details').forEach((e, n) => { e.open = !!open[n]; }); i.scrollTop = y; } };
  }
  knop();
  return { toon: toonWeer, terug, DOE: { weer: toonWeer, wr: (...r) => { S.terug = terug(); doe[r[0]](...r.slice(1)); } } };
}
