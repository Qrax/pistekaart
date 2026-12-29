// Dag van de groep: iedereen die zijn dagtotalen deelt naast elkaar, wie wat won, en een plaatje of filmpje van de hele groep.
// Bovenin het rekenwerk, zonder scherm, dus te testen in node. Het beeld maakt deeldag.js, op de telefoon zelf.
import { dag, duur, esc, getal, haal, hoofdlijn, KLEUR, meters } from './hulp.js';
import { afstand } from './route.js';
import { G, ververs, deeltPistes, zetDeel, zetPistes, totaal } from './groep.js';
import { GB, EERSTE } from './gebied.js';

// een gps-uitschieter wint niet: harder dan 120 km/u telt niet als topsnelheid, een gemiddelde boven 80 km/u evenmin
export const TOPMAX = 33.4, GEMMAX = 22.3, GEMVANAF = 1000;
const kmu = v => Math.round(v * 3.6), km = m => (m / 1000).toFixed(m >= 10000 ? 0 : 1).replace('.', ',');
// k: sleutel, n: naam, h: boven de kolom, e: eenheid, t: getal zoals het in de tabel staat, w: wat je wint
export const CIJFERS = [
  { k: 'daal', n: 'Hoogtemeters', h: 'Omlaag', e: 'm', t: v => getal(v), w: 'Meeste hoogtemeters', v: v => getal(v) + ' m' },
  { k: 'top', n: 'Topsnelheid', h: 'Top', e: 'km/u', t: v => String(kmu(v)), w: 'Topsnelheid', v: v => kmu(v) + ' km/u' },
  { k: 'gem', n: 'Gemiddelde snelheid', h: 'Gem.', e: 'km/u', t: v => String(kmu(v)), w: 'Hoogste gemiddelde', v: v => kmu(v) + ' km/u' },
  { k: 'm', n: 'Afstand', h: 'Afstand', e: 'km', t: km, w: 'Meeste kilometers', v: meters },
  { k: 'af', n: 'Afdalingen', h: 'Afd.', e: 'keer', t: v => String(v), w: 'Meeste afdalingen', v: v => String(v) },
  { k: 'lang', n: 'Langste afdaling', h: 'Langste', e: 'km', t: km, w: 'Langste afdaling', v: meters },
  { k: 'hoog', n: 'Hoogste punt', h: 'Hoogst', e: 'm', t: v => getal(v), w: 'Hoogste punt', v: v => getal(v) + ' m' },
  { k: 'sec', n: 'Tijd op de piste', h: 'Piste', e: 'uur', t: v => { const m = Math.max(1, Math.round(v / 60)); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }, w: 'Langst op de piste', v: duur },
  { k: 'val', n: 'Gevallen', h: 'Gevallen', e: 'keer', t: v => String(v), w: 'Vaakst gevallen', v: v => v + ' keer', nul: true },
];
// dagtotalen van een of meer dagen naar een regel per persoon
export function overzicht(dagen) {
  const per = new Map(), pl = x => x > 0 && Number.isFinite(x) ? x : 0;
  for (const d of dagen) {
    let q = per.get(d.lid); if (!q) per.set(d.lid, q = { lid: d.lid, dagen: 0, af: 0, daal: 0, m: 0, sec: 0, top: 0, hoog: 0, lang: 0, val: null, gm: 0, gs: 0, raar: false, p: new Set() });
    q.dagen++; for (const k of ['af', 'daal', 'm', 'sec']) q[k] += pl(d[k]); for (const k of ['hoog', 'lang']) q[k] = Math.max(q[k], pl(d[k]));
    if (pl(d.top) > TOPMAX) q.raar = true; else q.top = Math.max(q.top, pl(d.top));
    if (pl(d.m) && d.sec >= 60) { if (d.m / d.sec > GEMMAX) q.raar = true; else { q.gm += d.m; q.gs += d.sec; } }
    if (Number.isFinite(d.val)) q.val = (q.val || 0) + pl(d.val); if (Array.isArray(d.p) && (d.g || EERSTE) === GB.id) for (const i of d.p) q.p.add(i);
  }
  return [...per.values()].map(q => ({ ...q, gem: q.gs ? q.gm / q.gs : 0 }));
}
export const heeft = (q, c) => c.nul ? q[c.k] != null : q[c.k] > 0;
export const kolommen = l => CIJFERS.filter(c => l.some(q => heeft(q, c)));
export const sorteer = (l, k, naam = () => '') => { const c = CIJFERS.find(x => x.k === k); return [...l].sort((a, b) => heeft(b, c) - heeft(a, c) || (heeft(a, c) ? b[k] - a[k] : 0) || naam(a.lid).localeCompare(naam(b.lid))); };
// per cijfer wie het hoogst staat. Gelijk op het scherm is gelijk; heeft iedereen hetzelfde, dan wint niemand
export function winnaars(l) {
  const uit = new Map(); for (const c of CIJFERS) {
    const mee = l.filter(q => heeft(q, c) && q[c.k] > 0 && (c.k !== 'gem' || q.gm >= GEMVANAF)); if (l.length < 2 || !mee.length) continue;
    const max = Math.max(...mee.map(q => q[c.k])), w = mee.filter(q => c.t(q[c.k]) === c.t(max)); if (w.length < l.length) uit.set(c.k, { v: max, leden: w.map(q => q.lid) });
  } return uit;
}
export function samen(l) {
  const s = k => l.reduce((a, q) => a + (q[k] || 0), 0), pistes = new Map(); for (const q of l) for (const i of q.p) pistes.set(i, (pistes.get(i) || 0) + 1);
  return { daal: s('daal'), m: s('m'), af: s('af'), sec: s('sec'), gem: s('gs') ? s('gm') / s('gs') : 0, val: l.some(q => q.val != null) ? s('val') : null, pistes };
}
// de reis: de laatste rij dagen met hoogstens vier lege dagen ertussen, zodat een vorige vakantie niet meetelt
export function reisDagen(dagen) { const l = [...new Set(dagen)].sort(), n = d => Date.parse(d + 'T12:00Z') / 864e5; let i = l.length - 1; while (i > 0 && n(l[i]) - n(l[i - 1]) <= 5) i--; return l.slice(Math.max(0, i)); }
// de gereden pistes als een doorlopende rij punten, steeds de dichtstbijzijnde als volgende; dikker is vaker gereden
export function pisteLijn(pistes, pd, leden) {
  const open = [...pistes].filter(([i]) => pd.pistes[i] && !pd.pistes[i].weg).map(([i, n]) => { const p = pd.pistes[i], w = hoofdlijn(pd, p); return { n, k: KLEUR[p.kleur] || KLEUR.geen, w, a: w[0][0], z: w.at(-1).at(-1) }; }), pt = []; let hier = null, t = 0;
  while (open.length) {
    let b = 0; for (let i = 1; i < open.length; i++) if (hier ? afstand(hier, open[i].a) < afstand(hier, open[b].a) : open[i].a[1] > open[b].a[1]) b = i;
    const q = open.splice(b, 1)[0], breed = 3.6 + 2.6 * (leden > 1 ? (q.n - 1) / (leden - 1) : 0); for (const c of q.w) c.forEach((ll, i) => { if (i) t += afstand(c[i - 1], ll) / 20; pt.push({ ll: [ll[0], ll[1]], t, k: q.k, s: 'af', b: breed, los: !i }); }); hier = q.z;
  } return pt;
}

export function maakGroepsdag(x) {
  const { $, D, map, toon, tabAan, icoon, melding, leegte, pas, dagModus, bladOp, dagNaam, deelDag, samen: groep } = x; let kies = null, op = 'daal';
  const lid = id => G.stand?.leden.find(m => m.id === id), naam = id => lid(id)?.naam || '?', en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1), kort = l => l.length > 3 ? `${l.slice(0, 2).join(', ')} en ${l.length - 2} anderen` : en(l);
  function dagen() { // wat de server heeft; je eigen dagen van deze telefoon, die zijn verser
    const l = (G.stand?.dagen || []).filter(d => lid(d.lid)); if (!G.totalen || !G.ik || !lid(G.ik.id)) return l;
    const hier = haal('dagsom', {}), daar = new Map(l.filter(d => d.lid === G.ik.id).map(d => [d.dag, d])); // op een nieuwe telefoon weet alleen de server nog welke pistes het waren
    return [...l.filter(d => d.lid !== G.ik.id || !hier[d.dag]), ...Object.entries(hier).filter(([d]) => /^\d{4}-\d\d-\d\d$/.test(d)).map(([d, q]) => ({ ...q, p: q.p || daar.get(d)?.p, dag: d, lid: G.ik.id }))];
  }
  function stand() {
    const alles = dagen().filter(d => d.af > 0 && d.dag <= dag(new Date())), reis = reisDagen(alles.map(d => d.dag)); if (kies !== 'reis' && !reis.includes(kies)) kies = reis.includes(dag(new Date())) ? dag(new Date()) : reis.at(-1) || null;
    const l = overzicht(alles.filter(d => kies === 'reis' ? reis.includes(d.dag) : d.dag === kies)); return { reis, l, som: samen(l), win: winnaars(l) };
  }
  const datumTekst = reis => { const f = (d, o) => new Intl.DateTimeFormat('nl-NL', o).format(new Date(d + 'T12:00')), lang = { day: 'numeric', month: 'long' }; return kies !== 'reis' ? f(kies, { weekday: 'long', ...lang }) : reis[0].slice(0, 7) === reis.at(-1).slice(0, 7) ? `${+reis[0].slice(8)} tot en met ${f(reis.at(-1), lang)}` : `${f(reis[0], lang)} tot en met ${f(reis.at(-1), lang)}`; };

  function toonDag(vers) {
    if (!G.sleutel) return groep.DOE.groep(); tabAan('kaart'); const { reis, l, som, win } = stand(), rol = $('.gdtab')?.scrollLeft || 0, kol = kolommen(l), ik = G.ik.id; if (!kol.some(c => c.k === op)) op = 'daal';
    const niet = (G.stand?.leden || []).filter(m => !dagen().some(d => d.lid === m.id)), stil = niet.filter(m => m.id !== ik), geenDag = (G.stand?.leden || []).filter(m => !niet.includes(m) && !l.some(q => q.lid === m.id));
    const cel = (q, c) => { const w = win.get(c.k)?.leden.includes(q.lid); return `<td class="${w ? 'wint' : ''}${c.k === op ? ' op' : ''}">${heeft(q, c) ? `<span>${c.t(q[c.k])}</span>` : '<span class="vaag" aria-label="geen meting">-</span>'}</td>`; };
    const tabel = () => `<div class="groep"><div class="dagen gdtab"><table><thead><tr><th scope="col">Naam</th>${kol.map(c => `<th scope="col" aria-sort="${c.k === op ? 'descending' : 'none'}"><button data-do="gdop:${c.k}" aria-label="Sorteer op ${c.n.toLowerCase()}" class="${c.k === op ? 'op' : ''}">${c.h}<small>${c.e}</small></button></th>`).join('')}</tr></thead><tbody>${sorteer(l, op, naam).map(q => `<tr><th scope="row">${groep.avatar(lid(q.lid))}<b>${esc(naam(q.lid))}</b></th>${kol.map(c => cel(q, c)).join('')}</tr>`).join('')}</tbody>
      ${l.length > 1 ? `<tfoot><tr><th scope="row">Samen</th>${kol.map(c => `<td>${['daal', 'm', 'af', 'sec', 'val', 'gem'].includes(c.k) && som[c.k] ? c.t(som[c.k]) : ''}</td>`).join('')}</tr></tfoot>` : ''}</table></div></div>`;
    const kaartje = c => { const w = win.get(c.k); return `<button data-do="gdop:${c.k}"><small>${c.w}</small><b class="cijfer">${c.v(w.v)}</b><span>${w.leden.length === 1 ? groep.avatar(lid(w.leden[0])) : ''}${esc(kort(w.leden.map(naam)))}</span></button>`; };
    toon(`<h2>Dag van de groep</h2>
      ${l.length ? `<div class="dagen">${reis.map(d => `<button class="opt" data-do="gddag:${esc(d)}" aria-pressed="${d === kies}">${dagNaam(d, { weekday: 'short', day: 'numeric' })}</button>`).join('')}${reis.length > 1 ? `<button class="opt" data-do="gddag:reis" aria-pressed="${kies === 'reis'}">Hele reis</button>` : ''}</div>
      <p class="bij na">${l.length > 1 ? `Samen <b>${getal(som.daal)} m</b> omlaag en <b>${meters(som.m)}</b>, in ${getal(som.af)} ${som.af === 1 ? 'afdaling' : 'afdalingen'}${som.pistes.size ? ` op ${som.pistes.size} ${som.pistes.size === 1 ? 'piste' : 'verschillende pistes'}` : ''}.` : `Alleen ${l[0].lid === ik ? 'jij hebt' : esc(naam(l[0].lid)) + ' heeft'} ${kies === 'reis' ? 'nog' : 'deze dag'} iets gedeeld. Vanaf twee mensen zie je wie wint.`}</p>
      ${tabel()}<p class="bij na">Tik boven een kolom om te sorteren.${win.size ? ' Geel is de hoogste.' : ''}</p>
      <div class="kn"><button class="k hoofd" data-do="gddeel">${icoon('deel')}${kies === 'reis' ? 'Deel de hele reis' : 'Deel de groepsdag'}</button></div>
      ${win.size ? `<h3 class="kopje">Wie won wat</h3><div class="gdwin">${kol.filter(c => win.has(c.k)).map(kaartje).join('')}</div>` : ''}` : leegte('beker', G.stand ? 'Nog niets te vergelijken' : 'Laden', G.stand ? 'Zet Mijn dag aan bij je eerste lift en deel je dagtotalen met de groep. Dan staat hier wie wat won.' : navigator.onLine ? 'De groep komt er zo aan.' : 'Zodra er internet is zie je de groep.')}
      ${G.totalen && !deeltPistes() ? `<div class="groep">${x.schakel('gdpist', false, 'Deel ook mijn pistes en vallen', { uitleg: 'Welke pistes je reed en hoe vaak je viel. Je gps-lijn blijft op je telefoon' })}</div>` : ''}
      ${G.totalen ? '' : `<div class="groep">${x.schakel('groepdeel:totalen', false, 'Deel mijn dagtotalen', { uitleg: groep.TOTUITLEG })}</div>`}
      <p class="bij na">${l.length ? `Snelheden zijn een schatting uit gps. Harder dan ${kmu(TOPMAX)} km/u is een meetfout en telt niet mee${l.some(q => q.raar) ? `, dat was nu zo bij ${esc(kort(l.filter(q => q.raar).map(q => naam(q.lid))))}` : ''}. Het gemiddelde is alleen het rijden, zonder stilstaan en liften${l.some(q => heeft(q, CIJFERS[2]) && q.gm < GEMVANAF) ? ', en wint pas vanaf 1 km' : ''}. ` : ''}${stil.length && l.length ? `Van ${esc(kort(stil.map(m => m.naam)))} zijn er nog geen dagtotalen. ` : ''}${geenDag.length && l.length && kies !== 'reis' ? `Van ${esc(kort(geenDag.map(m => m.naam)))} is er deze dag niets.` : ''}</p>`, { id: 'groepsdag', vol: true });
    const t = $('.gdtab'); if (t) t.scrollLeft = rol; opKaart(som, l.length); if (!vers) ververs();
  }
  // de gereden pistes ook op de gewone kaart, achter het blad
  function opKaart(som, n) {
    const pt = pisteLijn(som.pistes, D.pd, n), f = []; for (const p of pt) { if (p.los) f.push({ type: 'Feature', properties: { k: p.k }, geometry: { type: 'LineString', coordinates: [] } }); f.at(-1).geometry.coordinates.push(p.ll); }
    map.getSource('spoor').setData({ type: 'FeatureCollection', features: f }); dagModus(true); const wat = kies + som.pistes.size; if (pt.length && wat !== opKaart.was) pas(pt.map(p => p.ll), 14.5); opKaart.was = wat;
  }
  function deel() {
    const { reis, l, som, win } = stand(); if (!l.length) return; const pt = pisteLijn(som.pistes, D.pd, l.length); if (pt.length < 2) return melding('Van deze dag weet ik nog niet welke pistes jullie reden. Laat iedereen de kaart een keer openen.');
    const kol = kolommen(l).filter(c => ['daal', 'top', 'gem', 'm', 'af', 'val'].includes(c.k)), rij = sorteer(l, 'daal', naam), g = G.groep && !G.groep.vast ? G.groep.naam + ', ' : '', dt = datumTekst(reis), onder = g + dt; let extra = ['lang', 'hoog', 'sec'].filter(k => win.has(k)).map(k => { const c = CIJFERS.find(q => q.k === k), w = win.get(k); return [c.w, kort(w.leden.map(naam)), c.v(w.v)]; });
    const regel = q => ({ naam: naam(q.lid), kleur: groep.lidKleur(lid(q.lid)), cel: kol.map(c => ({ t: heeft(q, c) ? c.t(q[c.k]) : '-', w: !!win.get(c.k)?.leden.includes(q.lid) })) });
    deelDag.deel({
      id: 'deelgroep', titel: kies === 'reis' ? 'Deel de hele reis' : 'Deel de groepsdag', foto: `groep-${G.ik.id}-${kies}`, naam: kies === 'reis' ? `groepsreis-${reis.at(-1)}` : `groepsdag-${kies}`, pt,
      kop: kies === 'reis' ? 'Onze wintersport' : 'Onze skidag', onder: onder[0].toUpperCase() + onder.slice(1), cijfers: [['Afdalingen', getal(som.af)], ['Samen omlaag', getal(som.daal) + ' m'], ['Samen gereden', meters(som.m)], ['Pistes', String(som.pistes.size)]],
      lijst: { kop: kol.map(c => [c.h, c.e]), rij: rij.map(regel), extra, wint: win.size > 0 }, rang: rij.slice(0, 6).map((q, i) => ({ naam: naam(q.lid), n: i + 1, w: getal(q.daal) + ' m', o: q.top ? `Top ${kmu(q.top)} km/u` : '' })).reverse(),
      tekst: 'Op het beeld staan de namen en cijfers van iedereen die dagtotalen deelt. Vraag het even voor je het buiten de groep stuurt.',
      merk: JSON.stringify([kies, G.ik.id, l.map(q => [q.lid, naam(q.lid), q.daal, q.top, q.m, q.af, q.val, q.p.size])]),
    });
  }
  const DOE = { gdag: () => { x.samen.binnen(); kies = null; opKaart.was = null; toonDag(); }, gdterug: () => toonDag(true), gddag: d => { kies = d; toonDag(true); }, gdop: k => { op = k; toonDag(true); const t = $('.gdtab'), e = $('.gdtab button.op'); if (t && e) { const a = e.parentElement.offsetLeft - t.querySelector('th').offsetWidth - 8; if (a < t.scrollLeft || a + e.parentElement.offsetWidth + 140 > t.scrollLeft + t.clientWidth) t.scrollTo({ left: a, behavior: 'smooth' }); } }, gddeel: deel, gdpist: () => { doeMee(); toonDag(true); } };
  // je dagtotalen en je pistes delen, en alles wat er al is meteen sturen
  function doeMee() { if (!G.totalen) zetDeel('totalen', true); zetPistes(true); const som = haal('dagsom', {}); for (const d of Object.keys(som)) totaal(d, som[d]); setTimeout(() => ververs(), 900); }
  G.naar.push(() => { if (bladOp() === 'groepsdag') toonDag(true); });
  // onder Mijn dag: de weg naar de groep
  function bij() { const e = $('#dagfoto'); if (!e || !G.sleutel || !G.totalen) return; e.insertAdjacentHTML('afterend', `<div class="groep"><button class="rij pijl" data-do="gdag"><span class="bord vk" style="--k:#e0a100">${icoon('beker')}</span><span class="m"><b>Dag van de groep</b><small>Ieders snelheid en hoogtemeters, en wie wat won</small></span></button></div>`); }
  return { DOE, bij, dagen, doeMee };
}
