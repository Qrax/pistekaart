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
  const open = [...pistes].filter(([i]) => pd.pistes[i] && !pd.pistes[i].weg).map(([i, n]) => { const p = pd.pistes[i], w = hoofdlijn(pd, p); return { i, n, k: KLEUR[p.kleur] || KLEUR.geen, w, a: w[0][0], z: w.at(-1).at(-1) }; }), pt = []; let hier = null, t = 0;
  while (open.length) {
    let b = 0; for (let i = 1; i < open.length; i++) if (hier ? afstand(hier, open[i].a) < afstand(hier, open[b].a) : open[i].a[1] > open[b].a[1]) b = i;
    const q = open.splice(b, 1)[0], breed = 3.6 + 2.6 * (leden > 1 ? (q.n - 1) / (leden - 1) : 0); for (const c of q.w) c.forEach((ll, i) => { if (i) t += afstand(c[i - 1], ll) / 20; pt.push({ ll: [ll[0], ll[1]], t, k: q.k, s: 'af', b: breed, los: !i, p: q.i }); }); hier = q.z;
  } return pt;
}

/* Waar reed iedereen: per persoon een eigen kleur. l: regels uit overzicht(), in een vaste volgorde; kleur: van regel naar kleur.
   Reden er meer over dezelfde piste, dan liggen de lijnen naast elkaar (naast, in pixels) en zijn ze smaller. Van wie geen pistes bekend zijn komt niets */
export function lijnPerLid(l, pd, kleur) {
  const op = new Map(); for (const q of l) for (const i of q.p) op.set(i, [...(op.get(i) || []), q.lid]);
  let t = 0; return l.flatMap(q => { const r = pisteLijn(new Map([...q.p].map(i => [i, 1])), pd, 1).map(p => { const n = op.get(p.p).length, b = n < 3 ? 3.8 : n < 5 ? 3 : 2.3; return { ...p, t: p.t + t, k: kleur(q), lid: q.lid, b, naast: +((op.get(p.p).indexOf(q.lid) - (n - 1) / 2) * (b + .7)).toFixed(2) }; }); t = r.at(-1)?.t ?? t; return r; });
}
// waar de letter van iemand komt: halverwege een piste waar zo min mogelijk anderen reden, en niet boven op de letter van een ander
export function lettersBij(pt, afst = null) {
  if (afst == null) { let a = [180, 90], b = [-180, -90]; for (const { ll } of pt) { a = [Math.min(a[0], ll[0]), Math.min(a[1], ll[1])]; b = [Math.max(b[0], ll[0]), Math.max(b[1], ll[1])]; } afst = pt.length ? Math.max(200, afstand(a, b) * .09) : 0; } // zo ver uit elkaar dat ze elkaar niet raken als alles in beeld staat
  const per = new Map(); for (const p of pt) { const m = per.get(p.lid) || per.set(p.lid, new Map()).get(p.lid); (m.get(p.p) || m.set(p.p, []).get(p.p)).push(p); }
  const samenOp = new Map(); for (const m of per.values()) for (const i of m.keys()) samenOp.set(i, (samenOp.get(i) || 0) + 1);
  const uit = []; for (const [lid, m] of [...per].sort((a, b) => a[1].size - b[1].size)) {
    const kan = [...m].map(([i, l]) => ({ n: samenOp.get(i), v: l.length, p: l[l.length >> 1] })).sort((a, b) => a.n - b.n || b.v - a.v), ruimte = c => Math.min(...uit.map(u => afstand(u.ll, c.p.ll)), 1e9), q = kan.find(c => ruimte(c) > afst) || kan.reduce((a, c) => a && ruimte(a) >= ruimte(c) ? a : c, null); if (q) uit.push({ lid, ll: q.p.ll, k: q.p.k });
  } return uit;
}

export function maakGroepsdag(x) {
  const { $, D, map, toon, tabAan, icoon, melding, leegte, pas, dagModus, bladOp, dagNaam, deelDag, samen: groep } = x; let kies = null, op = 'daal', een = null;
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
    if (!G.sleutel) return groep.DOE.groep(); tabAan('groep'); const { reis, l, som, win } = stand(), rol = $('.gdtab')?.scrollLeft || 0, kol = kolommen(l), ik = G.ik.id; if (!kol.some(c => c.k === op)) op = 'daal';
    const niet = (G.stand?.leden || []).filter(m => !dagen().some(d => d.lid === m.id)), stil = niet.filter(m => m.id !== ik), geenDag = (G.stand?.leden || []).filter(m => !niet.includes(m) && !l.some(q => q.lid === m.id));
    const cel = (q, c) => { const w = win.get(c.k)?.leden.includes(q.lid); return `<td class="${w ? 'wint' : ''}${c.k === op ? ' op' : ''}">${heeft(q, c) ? `<span>${c.t(q[c.k])}</span>` : '<span class="vaag" aria-label="geen meting">-</span>'}</td>`; };
    const tabel = () => `<div class="groep"><div class="dagen gdtab"><table><thead><tr><th scope="col">Naam</th>${kol.map(c => `<th scope="col" aria-sort="${c.k === op ? 'descending' : 'none'}"><button data-do="gdop:${c.k}" aria-label="Sorteer op ${c.n.toLowerCase()}" class="${c.k === op ? 'op' : ''}">${c.h}<small>${c.e}</small></button></th>`).join('')}</tr></thead><tbody>${sorteer(l, op, naam).map(q => `<tr><th scope="row">${groep.avatar(lid(q.lid))}<b>${esc(naam(q.lid))}</b></th>${kol.map(c => cel(q, c)).join('')}</tr>`).join('')}</tbody>
      ${l.length > 1 ? `<tfoot><tr><th scope="row">Samen</th>${kol.map(c => `<td>${['daal', 'm', 'af', 'sec', 'val', 'gem'].includes(c.k) && som[c.k] ? c.t(som[c.k]) : ''}</td>`).join('')}</tr></tfoot>` : ''}</table></div></div>`;
    toon(`<h2>Dag van de groep</h2>
      ${l.length ? `<div class="dagen">${reis.map(d => `<button class="opt" data-do="gddag:${esc(d)}" aria-pressed="${d === kies}">${dagNaam(d, { weekday: 'short', day: 'numeric' })}</button>`).join('')}${reis.length > 1 ? `<button class="opt" data-do="gddag:reis" aria-pressed="${kies === 'reis'}">Hele reis</button>` : ''}</div>
      <p class="bij na">${l.length > 1 ? `Samen <b>${getal(som.daal)} m</b> omlaag en <b>${meters(som.m)}</b>, in ${getal(som.af)} ${som.af === 1 ? 'afdaling' : 'afdalingen'}${som.pistes.size ? ` op ${som.pistes.size} ${som.pistes.size === 1 ? 'piste' : 'verschillende pistes'}` : ''}.` : `Alleen ${l[0].lid === ik ? 'jij hebt' : esc(naam(l[0].lid)) + ' heeft'} ${kies === 'reis' ? 'nog' : 'deze dag'} iets gedeeld. Vanaf twee mensen zie je wie wint.`}</p>
      ${tabel()}<p class="bij na">Tik boven een kolom om te sorteren.${win.size ? ' Geel is de winnaar, veeg opzij voor de rest.' : ''}</p>
      <div class="kn"><button class="k hoofd" data-do="gddeel">${icoon('deel')}${kies === 'reis' ? 'Deel de hele reis' : 'Deel de groepsdag'}</button><button class="k" data-do="gdkaart:blijf">${icoon('kaart')}Waar reed iedereen</button></div>` : leegte('beker', G.stand ? 'Nog niets te vergelijken' : 'Laden', G.stand ? 'Zet Mijn dag aan bij je eerste lift en deel je dagtotalen met de groep. Dan staat hier wie wat won.' : navigator.onLine ? 'De groep komt er zo aan.' : 'Zodra er internet is zie je de groep.')}
      ${G.totalen && !deeltPistes() ? `<div class="groep">${x.schakel('gdpist', false, 'Deel ook mijn pistes en vallen', { uitleg: 'Welke pistes je reed en hoe vaak je viel. Je gps-lijn blijft op je telefoon' })}</div>` : ''}
      ${G.totalen ? '' : `<div class="groep">${x.schakel('groepdeel:totalen', false, 'Deel mijn dagtotalen', { uitleg: groep.TOTUITLEG })}</div>`}
      <p class="bij na">${l.length ? `Snelheden zijn een schatting uit gps. Harder dan ${kmu(TOPMAX)} km/u is een meetfout en telt niet mee${l.some(q => q.raar) ? `, dat was nu zo bij ${esc(kort(l.filter(q => q.raar).map(q => naam(q.lid))))}` : ''}. Het gemiddelde is alleen het rijden, zonder stilstaan en liften${l.some(q => heeft(q, CIJFERS[2]) && q.gm < GEMVANAF) ? ', en wint pas vanaf 1 km' : ''}. ` : ''}${stil.length && l.length ? `Van ${esc(kort(stil.map(m => m.naam)))} zijn er nog geen dagtotalen. ` : ''}${geenDag.length && l.length && kies !== 'reis' ? `Van ${esc(kort(geenDag.map(m => m.naam)))} is er deze dag niets.` : ''}</p>`, { id: 'groepsdag', vol: true });
    const t = $('.gdtab'); if (t) t.scrollLeft = rol; een = null; opKaart(l); if (!vers) ververs();
  }
  const kleur = q => groep.lidKleur(lid(q.lid) || { id: 1 }), opNaam = l => [...l].sort((a, b) => (lid(a.lid)?.nr || a.lid) - (lid(b.lid)?.nr || b.lid)); // vaste volgorde, zodat je lijn altijd aan dezelfde kant ligt
  // de gereden pistes ook op de gewone kaart, achter het blad: elk een eigen kleur, of alleen die ene
  function opKaart(l, rand) {
    const alle = lijnPerLid(opNaam(l), D.pd, kleur), pt = een == null ? alle : alle.filter(p => p.lid === een), f = []; for (const p of pt) { if (p.los) f.push({ type: 'Feature', properties: { k: p.k, b: een == null ? p.b / 5 : .9, naast: een == null ? p.naast : 0 }, geometry: { type: 'LineString', coordinates: [] } }); f.at(-1).geometry.coordinates.push(p.ll); }
    for (const q of lettersBij(pt)) f.push({ type: 'Feature', properties: { k: q.k, wie: [...naam(q.lid)][0].toUpperCase() }, geometry: { type: 'Point', coordinates: q.ll } });
    map.getSource('spoor').setData({ type: 'FeatureCollection', features: f }); dagModus(true); const wat = [kies, een, alle.length, rand].join(); if (pt.length && wat !== opKaart.was) pas(pt.map(p => p.ll), 14.5); opKaart.was = wat; return alle;
  }
  // het blad erbij: half open, zodat je de kaart ziet. Tik op een naam en alleen die blijft staan
  function toonKaart(vers) {
    const rol = $('.gdwie')?.scrollLeft || 0;
    if (!G.sleutel) return groep.DOE.groep(); tabAan('groep'); const { reis, l } = stand(), wie = opNaam(l), met = wie.filter(q => q.p.size), zonder = wie.filter(q => !q.p.size); if (een != null && !met.some(q => q.lid === een)) een = null;
    const q = met.find(m => m.lid === een), alleen = q ? [...q.p].filter(i => met.every(m => m === q || !m.p.has(i))).map(i => D.pd.pistes[i]?.naam).filter((n, i, a) => n && a.indexOf(n) === i) : [], samenOp = met.length > 1 ? [...met[0].p].filter(i => met.every(m => m.p.has(i))).length : 0, ps = n => `${n} ${n === 1 ? 'piste' : 'pistes'}`;
    toon(`<h2>Waar reed iedereen</h2>
      ${l.length ? `<div class="dagen">${reis.map(d => `<button class="opt" data-do="gkdag:${esc(d)}" aria-pressed="${d === kies}">${dagNaam(d, { weekday: 'short', day: 'numeric' })}</button>`).join('')}${reis.length > 1 ? `<button class="opt" data-do="gkdag:reis" aria-pressed="${kies === 'reis'}">Hele reis</button>` : ''}</div>` : ''}
      ${met.length ? `<div class="dagen gdwie" role="group" aria-label="Wie zie je">${met.map(m => `<button data-do="gkwie:${esc(m.lid)}" aria-pressed="${m.lid === een}" class="${een != null && m.lid !== een ? 'vaag' : ''}">${groep.avatar(lid(m.lid))}<span><b>${esc(naam(m.lid))}</b><small>${ps(m.p.size)}</small></span></button>`).join('')}</div>
      <p class="bij na">${q ? `<b>${esc(naam(q.lid))}</b> ging <b>${getal(q.daal)} m</b> omlaag in ${q.af} ${q.af === 1 ? 'afdaling' : 'afdalingen'}.${met.length > 1 && alleen.length ? ` Alleen ${esc(naam(q.lid))} reed ${esc(kort(alleen))}.` : ''} Tik nog eens op de naam voor iedereen.` : met.length > 1 ? `Elk een eigen kleur, naast elkaar waar jullie dezelfde piste reden.${samenOp ? ` ${samenOp === 1 ? 'Een piste reden' : samenOp + ' pistes reden'} jullie allemaal.` : ''} Tik op een naam voor alleen die lijn.` : 'Zodra er meer mensen hun pistes delen staan die hier ook, elk in een eigen kleur.'}</p>
      <div class="kn"><button class="k hoofd" data-do="gkdeel">${icoon('deel')}Deel als plaatje of filmpje</button><button class="k" data-do="gdterug">${icoon('beker')}Wie won wat</button></div>` : leegte('kaart', G.stand ? 'Nog geen pistes te zien' : 'Laden', G.stand ? 'Zet Mijn dag aan bij je eerste lift en deel je dagtotalen met de groep. Dan komen jullie pistes hier op de kaart.' : navigator.onLine ? 'De groep komt er zo aan.' : 'Zodra er internet is zie je de groep.')}
      ${G.totalen && !deeltPistes() ? `<div class="groep">${x.schakel('gkpist', false, 'Deel ook mijn pistes en vallen', { uitleg: 'Welke pistes je reed en hoe vaak je viel. Je gps-lijn blijft op je telefoon' })}</div>` : ''}${G.totalen ? '' : `<div class="groep">${x.schakel('gkpist', false, 'Deel mijn dagtotalen', { uitleg: groep.TOTUITLEG })}</div>`}
      ${met.length ? `<p class="bij na">Dit zijn de pistes die jullie telefoons herkenden, niet de precieze gps-lijn. Liften en stukken naast de piste staan er niet op.${zonder.length ? ` Van ${esc(kort(zonder.map(m => naam(m.lid))))} zijn alleen de cijfers bekend.` : ''}</p>` : ''}`, { id: 'groepskaart' });
    const g = $('.gdwie'); if (g) g.scrollLeft = rol; opKaart(l, 1); if (!vers) ververs();
  }
  function deel() {
    const { reis, l, som, win } = stand(); if (!l.length) return; const pt = lijnPerLid(opNaam(l), D.pd, kleur); if (pt.length < 2) return melding('Van deze dag weet ik nog niet welke pistes jullie reden. Laat iedereen de kaart een keer openen.');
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
  const DOE = { gdag: () => { x.samen.binnen(); kies = null; opKaart.was = null; toonDag(); }, gdterug: () => toonDag(true), gddag: d => { kies = d; toonDag(true); }, gdop: k => { op = k; toonDag(true); const t = $('.gdtab'), e = $('.gdtab button.op'); if (t && e) { const a = e.parentElement.offsetLeft - t.querySelector('th').offsetWidth - 8; if (a < t.scrollLeft || a + e.parentElement.offsetWidth + 140 > t.scrollLeft + t.clientWidth) t.scrollTo({ left: a, behavior: 'smooth' }); } }, gddeel: deel, gkdeel: deel, gdkaart: a => { if (a !== 'blijf') { x.samen.binnen(); kies = null; } een = null; opKaart.was = null; toonKaart(a === 'blijf'); }, gkdag: d => { kies = d; toonKaart(true); }, gkwie: i => { een = String(een) === String(i) ? null : stand().l.find(q => String(q.lid) === String(i))?.lid ?? null; toonKaart(true); }, gkpist: () => { doeMee(); toonKaart(true); }, gdpist: () => { doeMee(); toonDag(true); } };
  // je dagtotalen en je pistes delen, en alles wat er al is meteen sturen
  function doeMee() { if (!G.totalen) zetDeel('totalen', true); zetPistes(true); const som = haal('dagsom', {}); for (const d of Object.keys(som)) totaal(d, som[d]); setTimeout(() => ververs(), 900); }
  G.naar.push(() => { if (bladOp() === 'groepsdag') toonDag(true); else if (bladOp() === 'groepskaart') toonKaart(true); });
  // onder Mijn dag: de weg naar de groep
  function bij() { const e = $('#dagfoto'); if (!e || !G.sleutel || !G.totalen) return; e.insertAdjacentHTML('afterend', `<div class="groep"><button class="rij pijl" data-do="gdag"><span class="bord vk" style="--k:#e0a100">${icoon('beker')}</span><span class="m"><b>Dag van de groep</b><small>Ieders snelheid en hoogtemeters, en wie wat won</small></span></button><button class="rij pijl" data-do="gdkaart"><span class="bord vk" style="--k:#0071e3">${icoon('kaart')}</span><span class="m"><b>Waar reed iedereen</b><small>Op de kaart, elk een eigen kleur</small></span></button></div>`); }
  return { DOE, bij, dagen, doeMee };
}
