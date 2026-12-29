// Het scherm bij buslijn.js: een blad per buslijn met de tijden, een blad per halte met alle bussen daar, en de lijnen op de kaart.
// De kaartlagen maakt dit bestand zelf, pas als ze nodig zijn.
import { esc, norm, meters, duur, dag, nuSec, bewaar, BUSKLEUR } from './hulp.js';
import { kleed } from './thema.js';
import { waasWeg } from './routebeeld.js';
import { GB } from './gebied.js';
import { fc, lijn } from './kaart.js';
import { afstand, SOORT } from './route.js';
import { uur } from './bus.js';
import { kanten, kantNaam, vertrek, straks, grens, bijHalte, haltesBij, haltesVan, dichtst, stukken, alleStukken, ongeveer, zoekLijn, naarHuis } from './buslijn.js';

const punt = (c, p) => ({ type: 'Feature', properties: p, geometry: { type: 'Point', coordinates: c } }), Zm = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s];
export function maakBuslijnen(x) {
  const { $, S, F, map, net, toon, toonFilter, toonPlek, toonRoute, melding, schakel, knopA, tip, vak, dagNaam, pas, merk, samen, midden } = x;
  let Z = null, tijdeling = 0, netKlaar = null; // Z: wat er openstaat, { l: lijn, k: kant, halte: naam, h: nummer, dag, rit: [patroon, begin in s] of null, van: waarom deze halte }
  const vandaag = () => dag(new Date()), B = () => net.bus, laatst = () => { const n = [GB.laatste_dag].find(d => d >= vandaag()) || dag(new Date(Date.now() + 7 * 864e5)); return n; };
  const dagen = () => { const l = []; for (let d = new Date(vandaag() + 'T12:00'); dag(d) <= laatst() && l.length < 10; d = new Date(+d + 864e5)) l.push(dag(d)); if (Z && !l.includes(Z.dag)) l.push(Z.dag); return l; }; // de dag van je plan staat er altijd bij
  const kort = d => d === vandaag() ? 'Vandaag' : d === dag(new Date(Date.now() + 864e5)) ? 'Morgen' : dagNaam(d, { weekday: 'short', day: 'numeric' });
  const en = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' en ' + l.at(-1) : l[0], elke = e => `${Math.round(e / 60)} min`, rond = (t, ca) => (ca ? 'rond ' : '') + uur(t), plek = h => B().haltes[h].slice(1, 3), naamVan = h => B().haltes[h][0];
  // het nummer van de lijn in het vakje, zoals op de bus; een lange naam krijgt het busteken
  const bord = l => { const q = B().lijnen[l], n = q.n.replace(/ .*/, ''); return !q.trein && q.n === n && n.length <= 3 ? `<span class="bord vk busnr" style="--k:${BUSKLEUR}">${esc(n)}</span>` : q.trein ? `<span class="bord vk busnr" style="--k:#33425c">${esc(n)}</span>` : vak('bus'); };
  // zonder dienstregeling: nog aan het laden, of dit gebied heeft er geen
  function kan(verder) {
    if (B()) return true; if (!S.busWacht) { melding('Voor dit gebied kent de kaart geen bustijden.'); return false; }
    melding('De bustijden komen eraan.'); clearInterval(tijdeling); let n = 0; tijdeling = setInterval(() => { if (B()) { clearInterval(tijdeling); $('#melding').hidden = true; verder(); } else if (++n > 60 || !S.busWacht) clearInterval(tijdeling); }, 300); return false;
  }

  // ---------- waarheen je teruggaat als je dit sluit
  function onthoud(naarHalte) {
    const van = x.bladOp(), oud = S.terug; if (oud && !oud.id || van === 'buslijn' && !naarHalte) return; const t = oud && { ...oud }, hier = van === 'buslijn' ? Z : halte_, erf = t?.blijf ? { blijf: true, lijn: t.lijn, route: t.route } : {}, weer = f => () => { if (t) S.terug = { ...t, id: null }; f(); };
    S.terug = van === 'plan' ? { naam: 'Je plan', blijf: true, lijn: S.res, doe: () => samen.toonPlan(false) } : van === 'route' && !S.onder ? { naam: 'Route', blijf: true, route: true, doe: () => toonRoute(false, false) }
      : van === 'bushalte' ? { naam: 'Halte', ...erf, doe: weer(() => toonHalte(hier.h, true)) } : van === 'buslijn' ? { naam: esc(B().naam(Z.l)), ...erf, doe: weer(() => { Z = { ...hier, pas: true }; teken(); }) } : van === 'buslijnen' ? { naam: 'Buslijnen', doe: weer(() => toonLijnen(...(keuze_ || []))) } : van === 'filter' ? { naam: 'Kaartlagen', doe: toonFilter } : /^q\d+$/.test(van || '') ? { naam: 'Halte', doe: weer(() => toonPlek(+van.slice(1))) }  : null;
    if (!S.terug) x.klein(); x.tabAan('kaart');
  }

  // ---------- een lijn
  // kom je uit een plan of route, dan de dag, de kant en de rit die daarin staan
  function rit(l, h) {
    const van = x.bladOp(), uit = van === 'plan' || van === 'route', b = uit && S.res?.stappen?.map(q => q.bus).find(q => q?.l === l && (h == null || q.vanH === h)); if (!uit) return {}; const morgen = dag(new Date(Date.now() + 864e5)), d = van === 'plan' ? samen.planDag() : S.dorp === 'morgen' && !S.vroeg ? morgen : null, K = kanten(B(), l);
    const past = k => k.p.filter(pi => { const q = B().p[pi].h, i = q.indexOf(b.vanH); return i >= 0 && q.indexOf(b.uitH, i + 1) > i; }), i = b ? K.findIndex(k => past(k).some(pi => B().p[pi].naar === b.naar)) : -1, j = b && i < 0 ? K.findIndex(k => past(k).length) : i; return { d: d >= vandaag() ? d : null, k: j < 0 ? null : j, t: b && !b.elke ? b.vertrek : null };
  }
  // halte: nummer in bus.haltes, of niets: dan de dichtstbijzijnde bij jou, bij thuis, of anders de eerste. kant: welke kant op
  function open(l, halte, kant) {
    if (!kan(() => open(l, halte, kant))) return; l = +l; if (!B().lijnen[l]) return melding('Deze buslijn staat niet meer in de kaart.');
    const zelfde = x.bladOp() === 'buslijn' && Z?.l === l, mee = zelfde ? {} : rit(l, halte === '' || halte == null ? null : +halte), d = zelfde ? Z.dag : mee.d || vandaag(), K = kanten(B(), l), nu = nuSec(), oudeKant = Z?.k; if (!zelfde) onthoud();
    let h = halte === '' || halte == null ? null : +halte, van = null, k = kant === '' || kant == null ? mee.k ?? null : +kant; const vast = h != null && !!B().haltes[h];
    if (!vast) { const p = S.gps && S.binnen ? [S.gps.ll, 'jou'] : S.thuis ? [S.thuis.ll, 'je thuis'] : null, q = p && dichtst(B(), l, p[0], K[k]); if (q && q.d < 4000) { h = q.h; van = { bij: p[1], d: q.d }; } else h = B().p[K[k ?? 0].p[0]].h[0]; }
    // de kant waar je hier kunt instappen; kan het naar beide, dan die waarvan jouw paal is, en anders de eerstvolgende bus
    if (k == null) { const n = naamVan(h), s = K.map((q, i) => { const v = vertrek(B(), q, n, d); return { i, kan: v.kan, paal: q.p.some(pi => B().p[pi].h.some((y, j) => y === h && j < B().p[pi].h.length - 1)), eerst: straks(v, d === vandaag() ? nu : 0).eerst }; }).filter(q => q.kan).sort((a, b) => b.paal - a.paal || a.eerst - b.eerst || a.i - b.i); k = s[0]?.i ?? 0; }
    const v0 = mee.t != null && vertrek(B(), K[k], naamVan(h), d).vast.find(q => Math.abs(q.t - mee.t) < 30); Z = { l, k, h, halte: naamVan(h), dag: d, rit: v0 ? [v0.pi, v0.t] : null, van }; if (!zelfde || oudeKant !== k) Z.pas = true; teken();
  }
  // ritten met een andere bestemming of een bijzonderheid krijgen een letter, met uitleg onder de tijden
  function letters(v, k) {
    const l = [], wat = q => [q.naar !== k.naar[0] && `rijdt naar ${q.naar}`, q.let].filter(Boolean).join('. '), alles = [...v.vast, ...v.blok], gelijk = alles.length > 0 && alles.every(q => wat(q) === wat(alles[0])) ? wat(alles[0]) : '';
    const van = q => { const t = wat(q); if (!t || gelijk) return ''; let i = l.indexOf(t); if (i < 0) i = l.push(t) - 1; return 'abcdefghij'[i] || '*'; }; return { van, l, gelijk };
  }
  function teken() {
    const b = B(), { l, h } = Z, q = b.lijnen[l], K = kanten(b, l), k = K[Z.k], nu = Z.dag === vandaag() ? nuSec() : null, v = vertrek(b, k, Z.halte, Z.dag), s = straks(v, nu ?? 0), g = grens(v), L = letters(v, k), mp = i => b.p[i], br = b.bronnen[q.bron];
    // de rit waar de haltes bij horen: aangetikt, of de eerstvolgende
    const rit = Z.rit ? v.vast.find(y => y.pi === Z.rit[0] && y.t === Z.rit[1]) : nu == null ? v.vast[0] : s.vast[0], blok = !Z.rit && (!rit || s.blok.some(y => y.a <= (nu ?? 0))) ? s.blok[0] : null, r = Z.rit && rit ? rit : blok || rit || v.vast.at(-1) || v.blok[0] || null, pi = r?.pi ?? k.p[0], p = mp(pi), i0 = r?.i ?? Math.max(0, p.h.findIndex(y => naamVan(y) === Z.halte));
    const over = t => { const m = Math.round((t - nu) / 60); return m < 1 ? 'nu' : m < 60 ? `over ${m} min` : `over ${duur(t - nu)}`; }, mk = y => { const c = L.van(y); return c ? `<sup>${c}</sup>` : ''; };
    let kaarten = '';
    if (nu != null && g) kaarten = [...s.blok.map(y => ({ t: Math.max(nu, y.a), h: `<div class="breed"><b class="cijfer">Elke ${elke(y.e)}${mk(y)}</b><span>${y.a > nu ? `vanaf rond ${uur(y.a)}, ` : ''}tot ${y.eind === 'pistes' ? 'de pistes dichtgaan, ' : ''}rond ${uur(y.z)}</span></div>` })), ...s.vast.map(y => ({ t: y.t, h: `<div><b class="cijfer">${uur(y.t)}${mk(y)}</b><span>${y.ca ? 'ongeveer, ' : ''}${over(y.t)}</span></div>` }))].sort((a, c) => a.t - c.t).slice(0, 3).map(y => y.h).join('');
    const dan = () => { for (let d = new Date(Z.dag + 'T12:00'), n = 0; n < 9; n++) { d = new Date(+d + 864e5); const w = grens(vertrek(b, k, Z.halte, dag(d))); if (w) return `${n ? dagNaam(dag(d)) : Z.dag === vandaag() ? 'Morgen' : 'De dag erna'} gaat de eerste om ${rond(w.eerste, ongeveer(b, pi, i0))}.`; } return ''; };
    const straksH = !v.kan ? tip(`${v.uit ? 'Hier stap je alleen uit' : 'Hier stopt hij deze kant op niet'}. Kies de andere kant of een andere halte.`, '', 'bus') : !g ? tip(`${Z.dag === vandaag() ? 'Vandaag' : dagNaam(Z.dag)} rijdt hij hier niet. ${dan()}`, 'rood', 'bus') : nu == null ? `<div class="busnu"><div><b class="cijfer">${rond(g.eerste, false)}</b><span>de eerste</span></div><div><b class="cijfer">${uur(g.laatste)}</b><span>de laatste</span></div></div>` : kaarten ? `<div class="busnu">${kaarten}</div>` : tip(`Vandaag gaat er vanaf hier geen bus meer. ${dan()}`, 'rood', 'bus');
    // de hele dag, per uur zoals op het bord
    const uren = new Map(); for (const y of v.vast) { const u = Math.floor(Math.round(y.t / 60) / 60); if (!uren.has(u)) uren.set(u, []); uren.get(u).push(y); }
    const heel = !g ? '' : `<h3 class="kopje">${Z.dag === vandaag() ? 'De hele dag' : dagNaam(Z.dag)}</h3><div class="groep busdag">${v.blok.map(y => `<div class="blok"><b class="cijfer">${uur(y.a)} tot ${uur(y.z)}</b><span>elke ${elke(y.e)}${mk(y)}</span></div>`).join('')}${[...uren].map(([u, t]) => `<div class="uur"><b class="cijfer">${String(u % 24).padStart(2, '0')}</b><div>${t.map(y => `<button class="cijfer${nu != null && y.t < nu - 30 ? ' geweest' : ''}" data-do="busrit:${y.pi}:${y.t}" aria-pressed="${rit === y && r === y}" aria-label="${uur(y.t)}">${uur(y.t).slice(3)}${mk(y)}</button>`).join('')}</div></div>`).join('')}</div>${L.l.map((t, i) => `<p class="bij na"><b>${'abcdefghij'[i] || '*'}</b> ${esc(t)}.</p>`).join('')}`;
    // alle haltes van die rit
    const t0 = r ? (r.t ?? null) : null, basis = t0 != null ? t0 - p.t[i0] * 60 : null, uitst = j => j > 0 && !p.geenUit?.includes(j), haltes = p.h.map((y, j) => {
      const n = naamVan(y), hier = j === i0, tijd = basis != null ? uur(basis + p.t[j] * 60) : j < i0 ? '' : hier ? 'hier' : `+${p.t[j] - p.t[i0]} min`, ca = basis != null && ongeveer(b, pi, j), extra = [hier && 'Jouw halte', j && j === p.h.length - 1 && 'Eindhalte', j < p.h.length - 1 && p.geenIn?.includes(j) && 'alleen uitstappen', !uitst(j) && j > 0 && 'alleen instappen'].filter(Boolean).join(', ');
      return `<li class="${j < i0 ? 'voor' : hier ? 'hier' : ''}"><button class="rij kort" data-do="busop:${y}"${hier ? ' aria-current="true"' : ''}><i></i><span class="m"><b>${esc(n)}</b>${extra ? `<small>${extra}</small>` : ''}</span><span class="r cijfer">${ca ? 'rond ' : ''}${tijd}</span></button></li>`;
    }).join('');
    const ca = v.vast.some(y => y.ca) || p.t.some((_, j) => ongeveer(b, pi, j)), eerlijk = [v.blok.length && 'De folder noemt geen losse tijden, alleen hoe vaak de bus rijdt.', ca && (v.blok.length && !v.vast.length ? 'De minuten tussen de haltes zijn deels geschat uit de afstand.' : 'Niet elke halte staat met een tijd op de folder. Een tijd met "rond" of "ongeveer" is geschat uit de afstand: sta er een paar minuten eerder.'), b.haltes[h][4] && 'De plek van deze halte is niet precies bekend.'].filter(Boolean);
    S.punt = [...plek(h), b.haltes[h][3]]; S.puntNaam = 'Halte ' + Z.halte;
    toon(`<div class="kop">${bord(l)}<div><h2>${esc(b.naam(l))}</h2><p>${esc(q.net)}${q.gratis ? ' · gratis' : ''}</p></div></div>
      ${br.oud ? tip(`Dit zijn de tijden van winter ${esc(br.seizoen)}. Van deze winter zijn ze nog niet bekend.`, 'rood') : ''}
      ${K.length > 1 ? `<div class="buskant">${K.map((y, i) => `<button class="opt" data-do="buskant:${i}" aria-pressed="${i === Z.k}">Naar ${esc(kantNaam(y))}</button>`).join('')}</div>` : `<p class="bij na">Naar ${esc(kantNaam(k))}</p>`}
      <div class="dagen">${dagen().map(d => `<button class="opt" data-do="busdag:${d}" aria-pressed="${d === Z.dag}">${kort(d)}</button>`).join('')}</div>
      <h3 class="kopje">Vanaf ${esc(Z.halte)}</h3>${Z.van ? `<p class="bij">Dichtst bij ${Z.van.bij}, ${meters(Z.van.d)} hemelsbreed.</p>` : ''}
      ${straksH}${L.gelijk ? tip(esc(L.gelijk.replace(/^./, c => c.toUpperCase())) + '.', 'kalm', 'info') : ''}
      <div class="acties">${knopA('naar:x', 'lopen', 'Naar de halte', { lang: 'Route naar halte ' + esc(Z.halte) })}${knopA('bushalte:' + h, 'bus', 'Alle bussen hier')}</div>
      ${heel}
      <h3 class="kopje">Haltes</h3><p class="bij">${t0 != null ? `De bus van ${rond(t0, r.ca)} vanaf ${esc(Z.halte)}, naar ${esc(p.naar)}.` : `Zo lang rijdt hij vanaf ${esc(Z.halte)}, naar ${esc(p.naar)}.`} Tik op een halte om daar de tijden te zien.</p><ol class="groep bushaltes">${haltes}</ol>
      ${eerlijk.length ? tip(eerlijk.join(' '), 'kalm', 'info') : ''}
      <p class="bij na">Tijden van <a href="${esc(br.url)}" target="_blank" rel="noopener">${esc(br.naam)}</a>, winter ${esc(br.seizoen)}${br.datum ? `, bijgewerkt op ${dagNaam(br.datum, { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}. ${q.gratis ? '' : 'Of je een kaartje nodig hebt staat er niet bij. '}Dit is de dienstregeling, niet waar de bus nu rijdt: kijk ook op het bord bij de halte.</p>`, { id: 'buslijn' }); { const e = $('#inhoud .dagen'), a = e?.querySelector('[aria-pressed=true]'); if (a) e.scrollLeft = a.offsetLeft - (e.clientWidth - a.offsetWidth) / 2; }
    opKaart(pi, i0); if (Z.pas) { Z.pas = false; const c = stukken(b, pi).flatMap(y => y.c); if (c.length) setTimeout(() => pas(c, 15), 30); }
  }

  // ---------- een halte: alles wat daar stopt
  let halte_ = null, keuze_ = null;
  const rij = (y, nu, bij, huis) => { // bij: de halte waar je naar kijkt. Vertrekt hij van de paal ernaast, dan staat die erbij. huis: een regel uit naarHuis, dan staat er waar je in- en uitstapt
    const b = B(), t = y.vast.map(v => uur(v.t)), bl = y.blok[0], loopt = bl && bl.a <= nu, g = grens(y.v), r = y.vast[0] && (!loopt || y.vast[0].t - nu < bl.e) ? y.vast[0].t : null;
    const s = [bl && `${loopt ? '' : `vanaf ${uur(bl.a)} `}elke ${elke(bl.e)}, tot rond ${uur(bl.z)}`, t.length && (r != null && t.length > 1 ? `${bl ? 'en ' : ''}daarna ${en(t.slice(1))}` : bl ? `ook om ${en(t)}` : t.length === 1 ? 'de laatste vandaag' : '')].filter(Boolean).join(' ') || (g ? `vandaag niet meer, de laatste ging ${rond(g.laatste, y.v.vast.at(-1)?.ca)}` : 'rijdt vandaag niet');
    return `<button class="rij${isFinite(y.eerst) ? '' : ' gehad'}" data-do="buslijn:${y.l}:${y.h}:${y.kant}">${bord(y.l)}<span class="m"><b>${huis ? `Vanaf ${esc(y.halte)}` : `Naar ${esc(y.vast[0] && r != null ? y.vast[0].naar : kantNaam(y.k))}`}</b><small>${esc(b.naam(y.l))}${s ? ', ' + s : ''}</small>${bij && y.halte !== bij ? `<small>Vanaf ${esc(y.halte)}</small>` : huis ? `<small>Eruit bij ${esc(y.uit)}</small>` : ''}</span>${r != null ? `<span class="r"><b class="cijfer">${uur(r)}</b><span class="tijd">${y.vast[0].ca ? 'ongeveer' : r - nu < 3570 ? `over ${Math.max(1, Math.round((r - nu) / 60))} min` : ''}</span></span>` : ''}</button>`;
  };
  function lijst(hs, bij) { const nu = nuSec(), l = bijHalte(B(), hs, vandaag(), nu), a = l.filter(y => isFinite(y.eerst)), z = l.filter(y => !isFinite(y.eerst)); return { a, z, html: (a.length ? `<div class="groep">${a.map(y => rij(y, nu, bij)).join('')}</div>` : l.length ? tip('Vandaag gaat hier geen bus meer.', 'rood', 'bus') : '') + (z.length ? `<div class="groep"><details><summary class="rij"><span class="m"><b>${a.length ? 'Vandaag niet meer' : 'Lijnen die hier stoppen'}</b><small>${[...new Set(z.map(y => B().naam(y.l)))].map(esc).join(', ')}</small></span></summary>${z.map(y => rij(y, nu, bij)).join('')}</details></div>` : '') }; }
  const voet = () => '<p class="bij na">Dit is de dienstregeling, niet waar de bus nu rijdt.</p>';
  function toonHalte(h, stil) { // stil: je tikte hem op de kaart aan, dus de kaart blijft staan
    if (!kan(() => toonHalte(h, stil))) return; h = +h; if (!B().haltes[h]) return; if (x.bladOp() !== 'bushalte') onthoud(true); halte_ = { h }; const q = B().haltes[h], hs = B().groep(h).filter(y => B().p.some(p => p.h.includes(y))).sort((a, c) => afstand(plek(a), plek(h)) - afstand(plek(c), plek(h))), d = S.gps && S.binnen ? afstand(S.gps.ll, plek(h)) : null, l = lijst(hs, q[0]), namen = [...new Set(hs.map(naamVan))].filter(n => n !== q[0]);
    S.punt = [...plek(h), q[3]]; S.puntNaam = 'Halte ' + q[0];
    toon(`<div class="kop">${vak('bus')}<div><h2>${esc(q[0])}</h2><p>Bushalte${d != null ? `, ${meters(d)} hemelsbreed` : ''}</p></div></div><div class="acties">${knopA('naar:x', 'route', 'Route', { hoofd: true, lang: 'Route naar deze halte' })}${knopA('van:h:' + h, 'bus', 'Vertrek hier', { lang: 'Route vanaf deze halte' })}</div>
      ${namen.length ? `<p class="bij na">Met ${namen.map(esc).join(' en ')} ernaast.</p>` : ''}${l.html || tip('Hier stopt volgens de dienstregeling geen bus.', 'kalm', 'bus')}${q[4] ? tip('De plek van deze halte is niet precies bekend.', 'kalm', 'info') : ''}${voet()}`, { id: 'bushalte' });
    opKaart(null, null, h); const onder = map.project(plek(h)).y > $('#blad').getBoundingClientRect().top - 30; if (stil !== true || onder) { x.volgUit(); map.easeTo({ center: plek(h), zoom: stil === true ? map.getZoom() : Math.max(14.5, map.getZoom()), offset: midden(), duration: 700 }); }
  }
  // voor het blad van een halte uit OpenStreetMap
  function blok(ll) { if (!B()) return S.busWacht ? tip('De bustijden komen eraan.', 'kalm', 'klok') : ''; const hs = haltesBij(B(), ll); return hs.length ? `<h3 class="kopje">Bussen hier</h3>${lijst(hs, naamVan(hs[0])).html}${voet()}` : tip('Van deze halte kent de kaart geen tijden. Kijk op het bord.', 'kalm', 'bus'); }

  // ---------- de bus naar huis, bovenaan alle lijnen. Weten we niet waar je bent, dan vanaf het begin van de lijn
  function huisBlok() {
    const t = S.thuis; if (!t) return `<div class="groep"><button class="rij pijl" data-do="huis"><span class="bord vk" style="--k:#5e5ce6">${x.icoon('huis')}</span><span class="m"><b>Waar slaap je?</b><small>Dan staat hier de bus naar huis. Het blijft op je telefoon</small></span></button></div>`;
    const hier = S.gps && S.binnen && afstand(S.gps.ll, t.ll) > 700 ? S.gps.ll : null, nu = nuSec(), l = naarHuis(B(), t.ll, hier, vandaag(), nu), a = l.filter(y => isFinite(y.eerst));
    return `<h3 class="kopje">Naar huis</h3>${a.length ? '' : `<p class="bij">${l.length ? 'Vandaag gaat er geen bus meer naar je huis.' : 'Hier gaat geen bus rechtstreeks naar je huis.'}</p>`}<div class="groep">${a.map(y => rij(y, nu, null, true)).join('')}<button class="rij pijl" data-do="huis"><span class="bord vk" style="--k:#5e5ce6">${x.icoon('huis')}</span><span class="m"><b>De hele weg naar huis</b><small>Met pistes, liften en bus</small></span></button></div>`;
  }
  // ---------- alle lijnen, of een paar om uit te kiezen
  function toonLijnen(l = null, bij = null) {
    if (!kan(() => toonLijnen(l, bij))) return; if (x.bladOp() !== 'buslijnen') onthoud(); keuze_ = l && [l, bij]; const b = B(), hier = bij || S.gps && S.binnen ? S.gps.ll : S.thuis?.ll || map.getCenter().toArray(), per = new Map(); (l || b.lijnen.map((_, i) => i)).forEach(i => { const n = b.lijnen[i].net; if (!per.has(n)) per.set(n, []); per.get(n).push({ i, d: dichtst(b, i, hier)?.d ?? 1e9 }); });
    const rijL = ({ i }) => { const K = kanten(b, i), nu = nuSec(), rijdt = K.some(k => k.p.some(pi => { const d = b.dienst(vandaag())[pi]; return d.r.some(t => t + b.p[pi].t.at(-1) * 60 > nu) || d.i.some(q => q[1] + b.p[pi].t.at(-1) * 60 > nu); })); return `<button class="rij pijl${rijdt ? '' : ' gehad'}" data-do="buslijn:${i}${bij ? ':' + (dichtst(b, i, bij)?.h ?? '') : ''}">${bord(i)}<span class="m"><b>${esc(b.naam(i))}</b><small>${K.slice(0, 2).map(k => esc(kantNaam(k))).join(' – ')}${rijdt ? '' : '. Vandaag niet meer'}</small></span></button>`; };
    toon(`<h2>${l ? 'Welke bus?' : 'Buslijnen'}</h2>${l ? '<p class="bij">Deze lijnen rijden allemaal over deze weg.</p>' : `${huisBlok()}<div class="groep">${schakel('buslaag', F.bus, 'Toon op de kaart', { uitleg: 'Tik daarna op een lijn of halte voor de tijden' })}</div>`}
      ${[...per].map(([n, q]) => ({ n, q, d: Math.min(...q.map(y => y.d)) })).sort((a, c) => a.d - c.d).map(({ n, q }) => `<h3 class="kopje">${esc(n)}</h3><div class="groep">${q.map(rijL).join('')}</div>`).join('')}<p class="bij na">De dichtstbijzijnde staan bovenaan. Bronnen: ${b.bronnen.map(q => esc(q.naam)).join(', ')}.</p>`, { id: 'buslijnen', vol: !l });
  }

  // ---------- op de kaart
  const rnd = { 'line-cap': 'round', 'line-join': 'round' };
  function lagen() {
    if (map.getSource('buslijn')) return; for (const s of ['busnet', 'busnethalte', 'buslijn', 'buslijnhalte']) map.addSource(s, { type: 'geojson', data: fc([]) });
    const voor = ['n-top', 'n-plaats2', 'n-plek'].find(l => map.getLayer(l)), k = BUSKLEUR, onder = map.getLayer('lift-rand') ? 'lift-rand' : voor, L = l => map.addLayer(l, /^busnet/.test(l.id) ? onder : voor), echt = ['!', ['get', 'schets']], schets = ['get', 'schets'];
    L({ id: 'busnet-rand', type: 'line', source: 'busnet', filter: echt, layout: rnd, paint: { 'line-color': '#fff', 'line-width': Zm(10, 2.6, 13, 5, 17, 10), 'line-opacity': .85 } });
    L({ id: 'busnet', type: 'line', source: 'busnet', filter: echt, layout: rnd, paint: { 'line-color': k, 'line-width': Zm(10, 1.4, 13, 2.8, 17, 6) } });
    L({ id: 'busnet-schets', type: 'line', source: 'busnet', filter: schets, paint: { 'line-color': k, 'line-width': Zm(10, 1, 13, 1.8, 17, 3), 'line-dasharray': [1.5, 3], 'line-opacity': .75 } });
    L({ id: 'busnet-raak', type: 'line', source: 'busnet', paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 20 } });
    L({ id: 'busnet-halte', type: 'circle', source: 'busnethalte', minzoom: 12.4, paint: { 'circle-radius': Zm(12.4, 2.4, 14, 4.2, 17, 7), 'circle-color': '#fff', 'circle-stroke-color': k, 'circle-stroke-width': Zm(12.4, 1.4, 15, 2.6) } });
    L({ id: 'buslijn-rand', type: 'line', source: 'buslijn', filter: echt, layout: rnd, paint: { 'line-color': '#fff', 'line-width': Zm(10, 6, 13, 10.5, 17, 21) } });
    L({ id: 'buslijn', type: 'line', source: 'buslijn', filter: echt, layout: rnd, paint: { 'line-color': k, 'line-width': Zm(10, 3.8, 13, 7, 17, 16) } });
    L({ id: 'buslijn-schets-rand', type: 'line', source: 'buslijn', filter: schets, layout: rnd, paint: { 'line-color': '#fff', 'line-width': Zm(10, 4, 13, 6.5, 17, 10), 'line-opacity': .7 } });
    L({ id: 'buslijn-schets', type: 'line', source: 'buslijn', filter: schets, paint: { 'line-color': k, 'line-width': Zm(10, 2, 13, 3.4, 17, 6), 'line-dasharray': [1.6, 2] } });
    L({ id: 'buslijn-halte', type: 'circle', source: 'buslijnhalte', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, ['case', ['get', 'hier'], 7, 2.2], 13, ['case', ['get', 'hier'], 9, 4.6], 17, ['case', ['get', 'hier'], 12, 8]], 'circle-color': ['case', ['get', 'hier'], k, '#fff'], 'circle-stroke-color': ['case', ['get', 'hier'], '#fff', k], 'circle-stroke-width': ['case', ['get', 'hier'], 3, 2.4], 'circle-opacity': ['case', ['get', 'voor'], .6, 1] } });
    map.addLayer({ id: 'n-busnaam', type: 'symbol', source: 'buslijnhalte', layout: { 'text-field': ['step', ['zoom'], ['case', ['get', 'groot'], ['get', 'n'], ''], 13.4, ['get', 'n']], 'text-font': ['Kaart 750'], 'text-size': 13 * Math.min(1.2, Math.max(1, +document.documentElement.style.getPropertyValue('--g') || 1)), 'text-anchor': 'top', 'text-offset': [0, .95], 'text-optional': true, 'text-max-width': 9, 'symbol-sort-key': ['case', ['get', 'hier'], 0, ['get', 'groot'], 1, 2] }, paint: { 'text-color': '#1d1d1f', 'text-halo-color': 'rgba(255,255,255,.94)', 'text-halo-width': 2 } }); kleed(map);
  }
  // de lijn van een rit, met haltes; of alleen een halte
  function opKaart(pi, i0, h) {
    lagen(); waasWeg(map, 'bus', true); const b = B(); if (!S.terug?.lijn && !S.terug?.route) merk([]); if (pi == null) { map.getSource('buslijn').setData(fc([])); return map.getSource('buslijnhalte').setData(fc([punt(plek(h), { h, n: naamVan(h), hier: true, groot: true, voor: false })])); }
    const p = b.p[pi]; map.getSource('buslijn').setData(fc(stukken(b, pi).map(s => lijn(s.c, { schets: s.schets }))));
    const gezien = new Map(); p.h.forEach((q, i) => { if (!gezien.has(q) || i === i0) gezien.set(q, i); }); map.getSource('buslijnhalte').setData(fc([...gezien].map(([q, i]) => punt(plek(q), { h: q, n: naamVan(q), hier: i === i0, groot: i === i0 || !i || i === p.h.length - 1, voor: i < i0 }))));
  }
  function weg() { waasWeg(map, 'bus', false); if (!map.getSource('buslijn')) return; map.getSource('buslijn').setData(fc([])); map.getSource('buslijnhalte').setData(fc([])); }
  // alle lijnen: het uitrekenen gaat in stukjes, zodat de kaart blijft bewegen
  async function laag() {
    if (!F.bus || !B()) { if (map.getSource('busnet')) for (const s of ['busnet', 'busnethalte']) map.getSource(s).setData(fc([])); return; }
    lagen(); let t = performance.now(); netKlaar ||= await alleStukken(B(), async () => { if (performance.now() - t > 12) { await new Promise(r => setTimeout(r, 0)); t = performance.now(); } }); if (!F.bus) return;
    map.getSource('busnet').setData(fc(netKlaar.map(s => lijn(s.c, { schets: s.schets, l: [...s.l].join() })))); const hs = [...new Set(B().p.flatMap(p => p.h))]; map.getSource('busnethalte').setData(fc(hs.map(h => punt(plek(h), { h, n: naamVan(h) }))));
  }
  // wat ligt er onder je vinger? eerst een halte, dan een busstuk van de route, dan een lijn. q is de plek of lift die daar ook ligt: wie het dichtst bij is wint. Geeft { doe } of niets
  function raak(pt, q) {
    const kijk = (r, l) => { l = l.filter(y => map.getLayer(y)); return l.length ? map.queryRenderedFeatures([[pt.x - r, pt.y - r], [pt.x + r, pt.y + r]], { layers: l }) : []; }, ver = c => { const a = map.project(c); return Math.hypot(a.x - pt.x, a.y - pt.y); };
    const recht = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a.x + t * dx - pt.x, a.y + t * dy - pt.y); }, lang = f => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).reduce((m, c) => { const p = c.map(y => map.project(y)); for (let i = 1; i < p.length; i++) m = Math.min(m, recht(p[i - 1], p[i])); return m; }, 1e9);
    const h = [...kijk(14, ['buslijn-halte']), ...kijk(12, ['busnet-halte'])].map(f => ({ n: f.properties.h, d: ver(f.geometry.coordinates) })).sort((a, b) => a.d - b.d)[0];
    if (h && (q?.geometry.type !== 'Point' || h.d <= ver(q.geometry.coordinates))) return { doe: () => x.bladOp() === 'buslijn' && haltesVan(B(), Z.l).includes(h.n) ? op(h.n) : toonHalte(h.n, true) }; if (!B() || q && (q.source !== 'punten' || q.properties.k === '#af52de')) return null; // op een stip van je route ligt vaak de bus: die telt, behalve bij een punt dat je zelf bewaarde
    const p = kijk(9, ['route-bus-rand', 'route-bus', 'route', 'route-loop']).find(f => f.properties.s === SOORT.BUS)?.properties, t = p && S.res?.stappen?.[p.i]?.bus, l = p?.bus ?? t?.l; if (l != null) return { doe: () => open(l, p.halte ?? t?.vanH) }; if (q) return null;
    const net_ = kijk(8, ['busnet-raak']).map(f => ({ f, d: lang(f) })).filter(y => y.d < 13); if (!net_.length) return null; const d = Math.min(...net_.map(y => y.d)), piste = kijk(5, ['raak', 'raak-lift']); if (piste.length && Math.min(...piste.map(lang)) < d) return null;
    const ls = [...new Set(net_.filter(y => y.d < d + 3).flatMap(y => String(y.f.properties.l).split(',').map(Number)))].sort((a, b) => a - b); return { doe: () => ls.length === 1 ? open(ls[0], dichtst(B(), ls[0], map.unproject(pt).toArray())?.h) : toonLijnen(ls, map.unproject(pt).toArray()) };
  }
  // een andere halte van deze lijn; kun je er deze kant op niet instappen, dan de kant waar dat wel kan
  function op(h) { const K = kanten(B(), Z.l), n = naamVan(+h); if (!vertrek(B(), K[Z.k], n, Z.dag).kan) { const i = K.findIndex(k => vertrek(B(), k, n, Z.dag).kan); if (i >= 0 && i !== Z.k) Z.k = i; } Object.assign(Z, { h: +h, halte: n, van: null, rit: null }); teken(); }

  // ---------- zoeken en Kaartlagen
  function zoekRijen(t, rij) {
    const alle = () => rij('buslijnen', 'bus', 'Buslijnen en bustijden', 'Alle lijnen, met de tijden per halte'); if (!B()) return S.busWacht && /^(?:skibus|bus|bussen|buslijnen|bustijden)$/.test(norm(t)) ? [alle()] : []; const r = zoekLijn(B(), t, S.gps && S.binnen ? S.gps.ll : S.thuis?.ll || GB.midden); if (!r) return []; const K = l => kanten(B(), l).slice(0, 2).map(k => esc(kantNaam(k))).join(' – ');
    return r.alle ? [alle()] : r.l.map(l => rij('buslijn:' + l, 'bus', esc(B().naam(l)), `${esc(B().lijnen[l].net)} · ${K(l)}`));
  }
  const laagRij = () => B() || S.busWacht ? `<div class="groep">${schakel('buslaag', F.bus, 'Buslijnen op de kaart', { uitleg: 'Tik op een lijn of halte voor de tijden' })}<button class="rij pijl kaal" data-do="buslijnen"><span class="m"><b>Alle bustijden</b><small>Per lijn en per halte</small></span></button></div>` : '';
  return { weg, laag, raak, blok, zoekRijen, laagRij, DOE: {
    buslijn: open, bushalte: toonHalte, buslijnen: () => toonLijnen(), busop: op, buskant: i => { Z.k = +i; Z.rit = null; Z.pas = true; const n = kanten(B(), Z.l)[Z.k]; if (!vertrek(B(), n, Z.halte, Z.dag).kan) { const q = dichtst(B(), Z.l, plek(Z.h), n); if (q) Object.assign(Z, { h: q.h, halte: naamVan(q.h), van: null }); } teken(); },
    busdag: d => { Z.dag = d; Z.rit = null; teken(); }, busrit: (pi, t) => { Z.rit = Z.rit?.[0] === +pi && Z.rit[1] === +t ? null : [+pi, +t]; teken(); },
    buslaag: () => { F.bus = !F.bus; bewaar('filter', F); laag(); x.bladOp() === 'filter' ? toonFilter() : toonLijnen(); if (F.bus && map.getZoom() < 11) map.easeTo({ zoom: 11.5, duration: 600 }); },
  } };
}
