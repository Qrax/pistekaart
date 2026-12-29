// Het scherm bij js/sneeuw.js: hoe een piste erbij ligt en wat voor piste het is, meldingen van de groep, de kaartlaag en een regel bij de route.
import { esc, getal, klok, dag, datum, nuSec, bewaar, haal } from './hulp.js';
import { icoon } from './iconen.js';
import { haalData } from './gebied.js';
import { G, vraagServer, ververs } from './groep.js';
import { SOORT } from './route.js';
import { MELD, MELDNAAM, MELD_OUD, schat, soort, hoort, momenten, hobbelTekst, sleutelVan, telt, oordeel, stationSneeuw, drukte } from './sneeuw.js';

const KL = { hard: '#0fb0d0', zacht: '#96551f', hobbelig: '#f0389a' }, KL_D = { hard: '#39d3f0', zacht: '#d8a06a', hobbelig: '#ff62b2' }, GROEP3 = { hard: 'hard', ijzig: 'hard', zacht: 'zacht', papperig: 'zacht', hobbelig: 'hobbelig' }, LEG = [['hard', 'Hard of ijzig'], ['zacht', 'Zacht of papperig'], ['hobbelig', 'Hobbelig of grote kans op hobbels']];
const WEER_OUD = 24 * 3600e3; // een verwachting van langer geleden is geen basis voor een schatting

export function maakSneeuw({ begin, $, D, S, F, map, stand, melding, schakel, pnaam, avond, bladOp, fc, punt, toonFilter }) {
  let SO = null, naarId = new Map(); const uur = () => nuSec() / 3600, vandaag = () => dag(new Date());

  // ---------- meldingen: eerst op de telefoon, dan naar de groep. 'vuil' = nog niet verstuurd, 'ik' = als wie
  const scheef = () => G.stand?.scheef || 0, mijn = () => haal('meldingen', []).filter(m => m.t > Date.now() - MELD_OUD && dag(new Date(m.t)) === vandaag());
  // wat van jou is: in een groep telt wat je als dit lid meldde, en anders wat je tikte voordat je in een groep zat (dat staat alleen op deze telefoon)
  const mijnNu = () => { const l = mijn(), ik = G.ik?.id; return G.sleutel ? l.filter(m => m.ik === ik || !m.ik && !l.some(e => e.p === m.p && e.ik === ik)) : l; };
  function lijst() { // [{ p, s, t, wie }], van iedereen die nu telt
    const nu = Date.now(), ik = G.ik?.id, eigen = mijnNu(), l = eigen.filter(m => m.s.length).map(m => ({ ...m, wie: 'Jij' }));
    if (G.sleutel) for (const m of G.stand?.meldingen || []) { if (m.lid === ik && eigen.some(e => e.p === m.p && e.ik)) continue; l.push({ p: m.p, s: m.s, t: m.t + scheef(), wie: m.lid === ik ? 'Jij' : G.stand.leden.find(x => x.id === m.lid)?.naam || 'Iemand uit je groep' }); }
    return l.filter(m => telt(m, nu) && dag(new Date(m.t)) === vandaag());
  }
  let bezig = false;
  async function stuur() {
    if (bezig || !G.sleutel || !navigator.onLine || haal('kopienog', null)) return; bezig = true; let iets = false;
    try {
      for (const m of mijn().filter(m => m.vuil && m.ik === G.ik.id)) {
        await vraagServer('PUT', '/melding', { p: m.p, s: m.s, t: Math.min(m.t, Date.now()) - scheef() }).catch(e => { if (e.code !== 400) throw e; }); iets = true;
        bewaar('meldingen', mijn().map(x => x.p === m.p && x.t === m.t && x.ik === m.ik ? { ...x, vuil: false } : x));
      }
    } catch { /* geen net: bij online of de volgende ronde weer */ } finally { bezig = false; } if (iets) ververs();
  }
  function tik(id, w) {
    const p = sleutelVan(D.pd.pistes[id], D.pd.wegen), l = mijn(), van = mijnNu().find(m => m.p === p), los = G.sleutel && van && !van.ik, zelfde = m => m.p === p && (!G.sleutel || !m.ik || m.ik === G.ik.id), oud = van?.s || [], aan = los || !oud.includes(w); // nog niet bij de groep: een tik stuurt hem, en zet hem niet uit
    let s = aan ? [...oud.filter(x => x !== w), w] : oud.filter(x => x !== w); if (aan && w === 'goed') s = s.filter(x => ['goed', 'druk'].includes(x)); else if (aan && w !== 'druk') s = s.filter(x => x !== 'goed');
    const samen = !!G.sleutel; bewaar('meldingen', [...l.filter(m => !zelfde(m)), ...(s.length || samen ? [{ p, s, t: Date.now(), vuil: samen, ik: G.ik?.id || null }] : [])]); vers(); verf();
    if (aan && samen && !navigator.onLine) melding('Bewaard. Je groep ziet het zodra je weer internet hebt.'); stuur();
  }

  // ---------- het pistescherm
  const weerOk = () => S.weer?.d && Date.now() - S.weer.t < WEER_OUD, weerTijd = () => { const t = new Date(S.weer.t); return dag(t) === vandaag() ? klok(t) : `${datum(t)} ${klok(t)}`; };
  const open = l => (avond() ? stand.dagLift(l) : stand.lift(l))?.s !== 'd', dicht = id => (avond() ? stand.dagPiste(id) : stand.vanVandaag ? stand.piste(id) : null) === 'd';
  const schatting = (p, d, u) => { const r = hoort(p, SO?.[p.id]); return r && weerOk() ? schat({ p, r, weer: S.weer, dag: d, uur: u, druk: stand.vanVandaag ? drukte(p.id, SO, D.pd.pistes, D.liften, open) : null }) : null; };
  const regel = (kop, t, uitleg, k = '') => `<div class="sn-r ${k}"><small>${kop}</small><b>${t}</b>${uitleg ? `<p>${uitleg}</p>` : ''}</div>`, hoofd = t => t[0].toUpperCase() + t.slice(1);
  const woorden = l => MELD.map(m => m[0]).filter(k => l.includes(k)).map((x, i) => i ? MELDNAAM[x]?.toLowerCase() : MELDNAAM[x]).filter(Boolean).join(', ');
  function binnen(p) {
    const sl = sleutelVan(p, D.pd.wegen), l = lijst().filter(m => m.p === sl).sort((a, b) => b.t - a.t), toe = dicht(p.id), van = mijnNu().find(m => m.p === sl) || (l.find(m => m.wie === 'Jij')); let h = '';
    h += l.slice(0, 4).map(m => regel(`${esc(m.wie)}, ${klok(new Date(m.t))}${m.vuil ? ', nog niet verstuurd' : G.sleutel && m.wie === 'Jij' && m.ik === null ? ', alleen op deze telefoon' : ''}`, woorden(m.s), '', 'mens')).join('');
    const ms = SO && !toe ? momenten(vandaag(), uur()).map(([n, d, u]) => [n, schatting(p, d, u)]).filter(x => x[1]) : [];
    h += ms.map(([n, s]) => regel(`Schatting ${n.toLowerCase()}`, s.tekst + (s.hobbels && s.k !== 'hobbelig' ? `, ${hobbelTekst(s.hobbels)}` : ''), esc([...s.waarom, ...(s.hobbels && s.k === 'hobbelig' ? [hobbelTekst(s.hobbels)] : [])].map(t => hoofd(t) + '.').join(' ')))).join('');
    const bij = toe ? 'De piste is dicht, dus er is geen schatting.' : ms.length ? `De schatting komt uit het weer van ${weerTijd()}, de hoogte, de zon en de helling. Niemand heeft dit gemeten.` : !SO ? '' : !hoort(p, SO[p.id]) ? 'Van deze piste is te weinig bekend voor een schatting.' : 'Geen schatting: er is geen verse weersverwachting op je telefoon. Daar is internet voor nodig.';
    h = h || toe ? `<h3 class="kopje">Hoe ligt hij erbij</h3>${h ? `<div class="groep">${h}</div>` : ''}` : ''; const ss = !toe && stationSneeuw(stand, p);
    if (!toe) h += `<h3 class="kopje">Net gereden? Hoe ligt hij?</h3><div class="sn-k" role="group" aria-label="Zeg hoe deze piste erbij ligt">${MELD.map(([k, n]) => `<button class="opt" data-do="snmeld:${p.id}:${k}" aria-pressed="${!!van?.s.includes(k)}">${n}</button>`).join('')}</div><p class="bij na">${G.sleutel ? 'Je groep ziet je naam en de tijd.' : 'Je zit niet in een groep, dus alleen jij ziet dit.'} Na 4 uur telt het niet meer.</p>`; if (ss) h += `<p class="bij na">Het station meldde om ${klok(stand.tijd)} ${ss.woord} voor de zone rond ${getal(ss.hoogte)} m, niet voor deze piste apart.</p>`; if (bij) h += `<p class="bij na">${bij}</p>`;
    const r = hoort(p, SO?.[p.id]), w = soort(p, r, vandaag()); if (p.len >= 150) w.rijen = w.rijen.filter(x => x[0] !== 'Zon deze week'); /* dat staat preciezer in het vak Zon, js/zonscherm.js */ if (w.rijen.length || w.zin) h += `<h3 class="kopje">Wat voor piste</h3>${w.zin ? `<p class="bij">${w.zin}</p>` : ''}${w.rijen.length ? `<div class="groep">${w.rijen.map(([a, b]) => `<div class="sn-w"><span>${a}</span><b>${b}</b></div>`).join('')}</div>` : ''}`;
    return h;
  }
  const blok = p => `<div id="sneeuwblok" data-p="${p.id}">${binnen(p)}</div>`;
  function vers() { const e = $('#sneeuwblok'); if (e && String(bladOp()) === 'p' + e.dataset.p) { const h = binnen(D.pd.pistes[+e.dataset.p]); if (e.h_ !== h) { e.innerHTML = h; e.h_ = h; } } }

  // ---------- de route: alleen tekst, de route zelf rekent hier niet mee
  function route(r) {
    if (!r?.stappen) return ''; const nu = Date.now(), al = lijst(), gez = new Set(), mens = [], hob = [], tel = {}; let t = r.t0 ?? nuSec();
    for (const x of r.stappen) { const begin = t; t += x.sec || 0; const p = x.s === SOORT.PISTE && typeof x.ref === 'number' ? D.pd.pistes[x.ref] : null; if (!p || gez.has(p.id)) continue; gez.add(p.id);
      const sl = sleutelVan(p, D.pd.wegen), o = oordeel({ meldingen: al.filter(m => m.p === sl), nu }); if (o) { const m = o.l[0]; mens.push(`${esc(pnaam(p))}: ${m.s.map(k => MELDNAAM[k].toLowerCase()).join(' en ')} (${esc(m.wie === 'Jij' ? 'jij' : m.wie)}, ${klok(new Date(m.t))})`); continue; }
      const u = Math.floor(begin / 3600), s = u >= 8 && u < 18 && !dicht(p.id) ? schatting(p, vandaag(), u) : null; if (!s) continue; const g = GROEP3[s.k] || 'goed'; tel[g === 'hobbelig' ? 'goed' : g] = (tel[g === 'hobbelig' ? 'goed' : g] || 0) + p.len; if ((s.hobbels === 2 || s.k === 'hobbelig') && p.naam) hob.push(esc(p.naam)); }
    const tot = Object.values(tel).reduce((a, b) => a + b, 0), d = Object.entries(tel).sort((a, b) => b[1] - a[1]), W = { goed: 'goed', hard: 'hard', zacht: 'zacht' }, z = [];
    if (mens.length) z.push(`Uit je groep: ${mens.slice(0, 3).join('; ')}.`); if (tot) z.push(`Schatting: ${d[0][1] > .85 * tot ? 'overal ' + W[d[0][0]] : 'meest ' + W[d[0][0]] + ', deels ' + W[d[1][0]]}${hob.length ? `, grote kans op hobbels op ${hob.slice(0, 3).join(', ')}` : ''}.`);
    return z.length ? `<p class="bij na"><b>Sneeuw.</b> ${z.join(' ')} De route houdt hier geen rekening mee.</p>` : '';
  }

  // ---------- de kaartlaag: een zachte rand langs pistes die opvallen, en de meldingen als tekst
  map.addSource('sneeuw', { type: 'geojson', data: fc([]) }); const Z = (...a) => ['interpolate', ['exponential', 1.5], ['zoom'], ...a];
  map.addLayer({ id: 'sneeuw', type: 'line', source: 'pistes', layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-opacity': ['case', ['!=', ['feature-state', 'sn'], null], .62, 0], 'line-width': Z(10, 6, 12.5, 14, 14, 23, 17, 46), 'line-blur': Z(10, 1.2, 14, 4, 17, 9) } }, 'keuze-rand');
  map.addLayer({ id: 'n-sneeuw', type: 'symbol', source: 'sneeuw', minzoom: 11, layout: { visibility: 'none', 'text-field': ['get', 'n'], 'text-font': ['Kaart 750'], 'text-size': 13, 'text-max-width': 9, 'text-padding': 2, 'text-allow-overlap': false }, paint: { 'text-halo-width': 2.2 } });
  const donker = () => document.documentElement.classList.contains('donker') || F.sat === true, thema = () => { const d = document.documentElement.classList.contains('donker'), k = donker() ? KL_D : KL; map.setPaintProperty('sneeuw', 'line-color', ['match', ['feature-state', 'sn'], ...Object.entries(k).flat(), 'rgba(0,0,0,0)']); map.setPaintProperty('n-sneeuw', 'text-color', d ? '#ff9ccd' : '#b4126b'); map.setPaintProperty('n-sneeuw', 'text-halo-color', d ? 'rgba(9,14,24,.92)' : 'rgba(255,255,255,.96)'); }; thema(); addEventListener('thema', thema);
  const moment = () => momenten(vandaag(), uur())[0]; let was = '';
  function verf() {
    for (const l of ['sneeuw', 'n-sneeuw']) map.setLayoutProperty(l, 'visibility', F.sneeuw ? 'visible' : 'none'); if (!F.sneeuw) return; thema();
    const l = lijst(), per = new Map(); for (const m of l) { const id = naarId.get(m.p); if (id != null) per.set(id, [...(per.get(id) || []), m]); }
    map.getSource('sneeuw').setData(fc([...per].map(([id, a]) => { const c = D.pd.pistes[id].w.flatMap(i => D.pd.wegen[i].c), m = a.sort((x, y) => y.t - x.t)[0]; return punt(c[c.length >> 1], { p: id, n: `${woorden(m.s)}\n${m.wie}, ${klok(new Date(m.t))}` }); })));
    const [, d, u] = moment(), nu = Date.now(), k = [d, u, S.weer?.t, stand.data?.t, !!SO, ...l.map(m => m.p + m.s + m.t)].join('|'); if (k === was) return; was = k;
    for (const p of D.pd.pistes) { if (!p.w?.length) continue; const s = dicht(p.id) ? null : schatting(p, d, u), o = oordeel({ meldingen: per.get(p.id), schatting: s, nu }), g = !o ? null : o.bron === 'schatting' && o.hobbels === 2 ? 'hobbelig' : GROEP3[o.k]; for (const i of p.w) map.setFeatureState({ source: 'pistes', id: i }, { sn: g || null }); }
  }
  const laagRij = () => { const [n, , u] = moment(), kan = SO && weerOk(); return schakel('snlaag', F.sneeuw, 'Hoe de sneeuw ligt', { uitleg: F.sneeuw && !kan ? 'Geen verse weersverwachting, dus alleen meldingen van je groep' : 'Een schatting, met de meldingen van je groep' }) + (F.sneeuw ? `<div class="sn-l">${kan ? LEG.map(([k, t]) => `<span><i style="--k:${(donker() ? KL_D : KL)[k]}"></i>${t}</span>`).join('') + `<p>Schatting voor ${n === 'Nu' ? 'nu' : `${n.toLowerCase()}, ${u}:00`}. Geen rand: goed, vers of onbekend.</p>` : ''}</div>` : ''); };

  addEventListener('pkbewaar', e => { if (['weer', 'stand', 'filter'].includes(e.detail)) setTimeout(() => { vers(); verf(); }, 0); }); addEventListener('online', stuur); G.naar.push(() => { vers(); verf(); stuur(); });
  setInterval(() => { if (!document.hidden) { vers(); verf(); stuur(); } }, 60000);
  Promise.resolve(begin).then(() => haalData('soort')).then(j => { SO = j?.pistes || Object.keys(j || {}).length ? j : null; naarId = new Map(D.pd.pistes.filter(p => !p.weg && p.w?.length).map(p => [sleutelVan(p, D.pd.wegen), p.id])); vers(); verf(); stuur(); }).catch(() => {});
  // voor js/wensscherm.js: wat we van de piste weten, hoe druk hij ongeveer is en wat de groep er vandaag van zei
  const wens = { so: () => SO, druk: p => stand.vanVandaag && SO ? drukte(p.id, SO, D.pd.pistes, D.liften, open) : null, melding: () => { const l = lijst().sort((a, b) => b.t - a.t); return p => { if (!l.length) return null; const s = sleutelVan(p, D.pd.wegen); return l.find(m => m.p === s) || null; }; } };
  return { blok, route, laagRij, wens, DOE: { snmeld: (id, w) => tik(+id, w), snlaag: () => { F.sneeuw = !F.sneeuw; bewaar('filter', F); verf(); toonFilter(); } } };
}
