// Het scherm bij js/jacht.js: Jouw pistes met hoeveel je er al reed, de prestaties en de groep, de kaartlaag en het moment dat er een bij komt.
import { bewaar, dag, esc, getal, haal, hoofdlijn, KLEUR, KLEURNAAM, meters } from './hulp.js';
import { GB, dagHier } from './gebied.js';
import { G, deeltPistes, ververs } from './groep.js';
import { pisteLijn } from './groepsdag.js';
import { zonderThuis } from './reis.js';
import { NACHT } from './thema.js';
import { afstand } from './route.js';
import { penning } from './penningen.js';
import { REGEL, TELT, bijna, doelen, pistesVan, prestaties, vergelijk, voortgang } from './jacht.js';

const LAGEN = ['jacht-waas', 'jacht-gloed', 'jacht-rand', 'jacht', 'jacht-dicht', 'jacht-keuze-rand', 'jacht-keuze', 'jacht-keuze-lijn'], BLADEN = ['jacht', 'jachtst', 'jachtprijs'], GOUD = '#ffb800', kort = s => s.split(' - ')[0], en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1);
const stil = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function maakJacht(x) {
  const { $, D, S, R, F, map, stand, toon, tabAan, seg, schakel, tip, leegte, bord, icoon, melding, pas, zetHalf, dagNaam, deelDag, groepsDag, samen, avond, bladOp, fc, lijn } = x, L = pistesVan(D.pd), vandaag = () => dag(new Date());
  let deel = 'pistes', dagOp = false, nieuwst = null, hiervoor = null; // hiervoor = het blad waar je Jouw pistes opende: daar gaat terug heen, ook na een station of een piste
  const terugNaar = b => ({ dagen: { naam: 'Alle dagen', doe: () => x.doe('dagen') }, dag: { naam: 'Mijn dag', doe: () => x.toonDag() }, filter: { naam: 'Kaartlagen', doe: () => { tabAan('kaart'); x.toonFilter(); } }, groep: { naam: 'Groep', doe: () => samen.DOE.groep() } })[b] || null, weer = () => { S.terug = hiervoor && { ...hiervoor }; toonJacht(); };

  // ---------- wat de kaart weet: je pistes, je dagen van dit gebied en de stand
  const dagen = () => { const lt = haal('lifttijd', {}); return Object.entries(haal('dagsom', {})).filter(([d, q]) => /^\d{4}-\d\d-\d\d$/.test(d) && (q.g ? q.g === GB.id : dagHier(d))).map(([d, q]) => ({ dag: d, p: q.p, daal: q.daal, m: q.m, van: lt[d]?.[0] ?? null, tot: lt[d]?.[1] ?? null })); };
  const verder = () => voortgang(D.pd, S.gereden), prijzen = () => prestaties(D.pd, S.gereden, dagen(), { gebied: GB.id, vandaag: vandaag() });
  const status = p => avond() ? stand.dagPiste(p.id) : stand.vanVandaag ? stand.piste(p.id) : null, open = p => status(p) !== 'd', delen = id => { const i = L.van.get(id); return i == null ? [id] : L.l[i].ids; };
  const heeft = id => delen(id).some(i => S.gereden.has(i)), opKleur = l => [...l].sort((a, b) => TELT.indexOf(L.l[a].kleur) - TELT.indexOf(L.l[b].kleur) || L.l[b].m - L.l[a].m);

  // ---------- bouwstenen
  const ring = (n, tot, in_, k = '') => { const O = 2 * Math.PI * 26, d = tot ? n / tot : 0; return `<span class="jw-ring ${k}${d >= 1 ? ' vol' : ''}"><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="26"/>${d > 0 ? `<circle cx="30" cy="30" r="26" stroke-dasharray="${(d >= 1 ? O : Math.max(1, d * O)).toFixed(1)} ${O.toFixed(1)}"/>` : ''}</svg><b>${in_}</b></span>`; };
  // een balk per kleur: zo breed als er pistes zijn, gevuld tot waar je bent
  const balk = v => `<span class="jw-balk" aria-hidden="true">${TELT.filter(k => v.kleur[k]).map(k => `<i class="jk-${k}" style="flex-grow:${v.kleur[k].tot}"><u style="width:${(v.kleur[k].n / v.kleur[k].tot * 100).toFixed(1)}%"></u></i>`).join('')}</span>`;
  const perKleur = v => TELT.filter(k => v.kleur[k]).map(k => `${v.kleur[k].n} van ${v.kleur[k].tot} ${k}`).join(', '), stuks = n => `${getal(n)} ${n === 1 ? 'piste' : 'pistes'}`;
  const ST = { o: 'Open', d: 'Dicht', m: 'Deels open' }, rij = (i, r = '') => { const p = L.l[i], s = status(p); return `<button class="rij" data-do="jwpiste:${i}">${bord(p.kleur)}<span class="m"><b>${esc(p.naam)}</b><small>${meters(p.m)}${s && ST[s] ? `, ${avond() ? { o: 'was open', d: 'was dicht', m: 'was deels open' }[s] : ST[s].toLowerCase()}` : ''}</small></span>${r}</button>`; };
  const chip = i => { const p = L.l[i]; return `<button class="jw-chip" data-do="jwpiste:${i}"><i class="jk-${p.kleur}"></i>${esc(p.naam)}</button>`; };
  const doelZin = d => d.mist.length === 1 ? `Nog 1 en je hebt ${d.kleur ? `alle ${d.kleur === 'rood' ? 'rode' : d.kleur + 'e'} van` : 'heel'} ${esc(kort(d.st))}` : `Nog ${d.mist.length} en je hebt ${d.kleur ? `alle ${d.kleur === 'rood' ? 'rode' : d.kleur + 'e'} van` : 'heel'} ${esc(kort(d.st))}`;
  const medaille = (q, k = '') => `<span class="jw-pen ${k}${q.klaar ? ' heb' : ''}" style="--p:${(q.klaar ? 1 : q.nu / q.doel).toFixed(3)}"><span>${penning(q.k)}</span></span>`;
  const tellerVan = q => q.eenheid === 'km' ? `${meters(q.nu)} van ${meters(q.doel)}` : q.eenheid === 'm' ? `${getal(q.nu)} van ${getal(q.doel)} m` : `${getal(q.nu)} van ${getal(q.doel)}`;

  // ---------- de pagina, in drie delen
  function pistesDeel(v) {
    const st = v.st.map((s, i) => ({ s, i })).sort((a, b) => (b.s.n > 0) - (a.s.n > 0) || b.s.n / b.s.tot - a.s.n / a.s.tot || b.s.tot - a.s.tot), d = doelen(D.pd, v, { max: R.max, open });
    return `<div class="groep jw-top"><div class="jw-kop">${ring(v.n, v.tot, `${v.n}<small>van ${v.tot}</small>`, 'groot')}<div class="jw-kl">${TELT.filter(k => v.kleur[k]).map(k => `<div><span>${KLEURNAAM[k]}</span><b class="cijfer">${v.kleur[k].n}<small> / ${v.kleur[k].tot}</small></b><i class="jk-${k}"><u style="width:${(v.kleur[k].n / v.kleur[k].tot * 100).toFixed(1)}%"></u></i></div>`).join('')}</div></div>
        <p>${v.n ? `<b>${meters(v.m)}</b> van de ${meters(v.mTot)} piste in ${esc(GB.naam)}${v.n === v.tot ? '. Je hebt ze allemaal.' : ''}` : 'Rij een piste met Mijn dag aan, dan vinkt de kaart hem zelf af. Of tik op een piste en kies Afvinken.'}</p></div>
      <div class="kn"><button class="k hoofd" data-do="sknieuw">${icoon('piste')}Rijd wat je nog niet had</button></div><div class="kn"><button class="k" data-do="jwdeel" ${v.n ? '' : 'disabled'}>${icoon('deel')}Deel je voortgang</button></div>
      <div class="groep">${laagKnop('jwlaag')}</div>
      ${d.length ? `<h3 class="kopje">Bijna compleet</h3><div class="groep">${d.map(q => `<div class="jw-doel"><b>${doelZin(q)}</b><div>${opKleur(q.mist).slice(0, 6).map(chip).join('')}${q.mist.length > 6 ? `<button class="jw-chip" data-do="jwst:${L.st.findIndex(s => s.naam === q.st)}">en ${q.mist.length - 6} meer</button>` : ''}</div>${q.dicht ? `<small>${q.dicht === q.mist.length ? q.dicht === 1 ? 'Die is' : 'Die zijn' : `${q.dicht} ${q.dicht === 1 ? 'is' : 'zijn'}`} ${avond() ? 'vandaag dicht geweest' : 'nu dicht'}.</small>` : ''}</div>`).join('')}</div>` : ''}
      <h3 class="kopje">Per station</h3><div class="groep">${st.map(({ s, i }) => `<button class="rij pijl jw-st" data-do="jwst:${i}" aria-label="${esc(s.naam)}: ${s.n} van de ${s.tot} pistes gereden. ${perKleur(s)}">${ring(s.n, s.tot, s.n >= s.tot ? icoon('vink') : Math.floor(s.n / s.tot * 100) + '<small>%</small>')}<span class="m"><b>${esc(s.naam)}</b><small>${s.n} van ${s.tot}, ${meters(s.m)} van ${meters(s.mTot)}</small>${balk(s)}</span></button>`).join('')}</div>
      <p class="bij na">${REGEL}${v.los ? ` Je vinkte er ook ${v.los} af die niet ${v.los === 1 ? 'meetelt' : 'meetellen'}. Die blijven gewoon staan.` : ''}</p>`;
  }
  function prijsDeel() {
    const l = prijzen(), heb = l.filter(q => q.klaar), b = bijna(l, R.max), rest = l.filter(q => !q.klaar), kaart = q => `<button data-do="jwprijs:${q.k}" aria-label="${esc(q.naam)}, ${q.klaar ? 'gehaald' : tellerVan(q)}">${medaille(q)}<b>${esc(q.naam)}</b><small>${q.klaar ? q.dag ? dagNaam(q.dag, { day: 'numeric', month: 'short' }) : 'Gehaald' : q.doel > 1 ? tellerVan(q) : 'Nog niet'}</small></button>`;
    return `<p class="bij jw-tel"><b>${heb.length}</b> van de ${l.length} gehaald</p>
      ${b.length ? `<h3 class="kopje">Bijna gehaald</h3><div class="groep">${b.map(q => `<button class="rij pijl jw-bij" data-do="jwprijs:${q.k}">${medaille(q, 'klein')}<span class="m"><b>${esc(q.naam)}</b><small>${esc(q.nog)}</small><span class="jw-lijn"><u style="width:${(q.nu / q.doel * 100).toFixed(1)}%"></u></span></span></button>`).join('')}</div>` : ''}
      ${heb.length ? `<h3 class="kopje">Gehaald</h3><div class="jw-rek">${heb.map(kaart).join('')}</div>` : ''}
      <h3 class="kopje">${heb.length ? 'Nog te halen' : 'Allemaal nog te halen'}</h3><div class="jw-rek">${rest.map(kaart).join('')}</div>
      <p class="bij na">Alles komt uit je gereden pistes en je dagen op deze telefoon. Snelheid telt nergens mee, en dichte pistes en rijden buiten de piste ook niet. Rijd wat bij je past.</p>`;
  }
  function groepDeel() {
    if (!G.sleutel) return leegte('groep', 'Nog geen groep', 'Zit je in een groep, dan zie je hier wie de meeste pistes reed, en welke alleen jij hebt.') + `<div class="kn"><button class="k hoofd" data-do="groep">Naar Groep</button></div>`;
    if (!G.totalen) return `<p class="bij na">Meedoen kan als je je dagtotalen deelt. Dan zie je ook hoe ver de anderen zijn.</p><div class="groep">${schakel('jwmee', false, 'Doe mee', { uitleg: 'Deelt je dagtotalen en welke pistes je reed met je groep. Je gps-lijn blijft op je telefoon' })}</div>`;
    if (!deeltPistes()) return `<p class="bij na">Je deelt je dagtotalen, maar nog niet welke pistes je reed.</p><div class="groep">${schakel('jwmee', false, 'Deel ook mijn pistes', { uitleg: 'Welke pistes je reed en hoe vaak je viel. Je gps-lijn blijft op je telefoon' })}</div>`;
    const lid = id => G.stand?.leden.find(m => m.id === id), naam = id => id === G.ik.id ? 'Jij' : lid(id)?.naam || '?', u = vergelijk(D.pd, groepsDag.dagen(), G.ik.id, { gebied: GB.id, vandaag: vandaag(), alles: S.gereden }), max = u.l[0]?.n || 1, doet = new Set(u.l.map(q => q.lid)), niet = (G.stand?.leden || []).filter(m => !doet.has(m.id) && m.id !== G.ik.id).map(m => esc(m.naam)), meer = (l, f) => l.slice(0, 5).map(f).join('') + (l.length > 5 ? `<details><summary class="rij kaal"><span class="m"><b>Nog ${l.length - 5}</b></span></summary>${l.slice(5, 60).map(f).join('')}</details>` : '');
    if (!u.anderen) return leegte('beker', G.stand ? 'Nog niemand om mee te vergelijken' : 'Laden', G.stand ? 'Zodra iemand anders in je groep zijn dagtotalen en pistes deelt, zie je hier wie voorstaat.' : navigator.onLine ? 'De groep komt er zo aan.' : 'Zodra er internet is zie je de groep.');
    const iedereen = u.zonder.filter(q => q.n === u.anderen), rest = u.zonder.filter(q => q.n < u.anderen && q.n > 1), wie = u.anderen > 1 ? 'Iedereen behalve jij' : `${esc(naam(u.l.find(q => q.lid !== G.ik.id).lid))} wel, jij niet`;
    return `<p class="bij na">Samen reden jullie <b>${u.samen}</b> van de ${u.tot} pistes.</p>
      <div class="groep">${u.l.map(q => `<div class="rij stil jw-lid">${samen.avatar(lid(q.lid))}<span class="m"><b>${esc(naam(q.lid))}</b><small>${meters(q.m)}${q.vandaag ? `, vandaag ${q.vandaag} erbij` : ''}</small><span class="jw-lijn"><u style="width:${(q.n / max * 100).toFixed(1)}%;background:${samen.lidKleur(lid(q.lid))}"></u></span></span><span class="r cijfer"><b>${q.n}</b></span></div>`).join('')}</div>
      <h3 class="kopje">Alleen jij hebt</h3>${u.alleen.length ? `<p class="bij">${stuks(u.alleen.length)} die niemand anders in de groep reed.</p><div class="groep">${meer(u.alleen, i => rij(i))}</div>` : `<p class="bij">Nog geen. Rijd er een waar de anderen niet kwamen.</p>`}
      ${iedereen.length ? `<h3 class="kopje">${wie}</h3><p class="bij">${stuks(iedereen.length)} om in te halen.</p><div class="groep">${meer(iedereen, q => rij(q.i))}</div>` : ''}
      ${rest.length ? `<h3 class="kopje">${iedereen.length ? 'De meesten wel, jij niet' : 'De anderen wel, jij niet'}</h3><div class="groep">${meer(rest, q => rij(q.i, `<span class="r">${q.n} van ${u.anderen}</span>`))}</div>` : ''}
      ${u.zonder.length ? `<div class="kn"><button class="k hoofd" data-do="sknieuw">${icoon('piste')}Rijd wat je nog niet had</button></div>` : ''}
      <p class="bij na">Dit telt wat iedereen met Mijn dag reed, van de laatste drie weken. Afvinken met de hand telt hier niet.${niet.length ? ` Van ${en(niet.slice(0, 4))}${niet.length > 4 ? ` en ${niet.length - 4} anderen` : ''} zijn er geen gedeelde pistes.` : ''}</p>`;
  }
  function toonJacht(vers) {
    tabAan('dag'); const v = verder(); if (deel !== 'groep') nieuwst = null;
    toon(`<h2>Jouw pistes</h2>${seg([['jw:pistes', 'Pistes', deel === 'pistes'], ['jw:prijzen', 'Prestaties', deel === 'prijzen'], ['jw:groep', 'Groep', deel === 'groep']])}${deel === 'pistes' ? pistesDeel(v) : deel === 'prijzen' ? prijsDeel() : groepDeel()}`, { id: 'jacht', vol: true });
    if (deel === 'groep' && !vers && G.sleutel) ververs();
  }
  // een station: de kaart gaat erheen, met wat je er nog mist bovenaan
  function toonStation(i, blijf) {
    i = +i; const s = verder().st[i]; if (!s) return; const heb = L.st[i].l.filter(q => !s.mist.includes(q)); S.terug = { naam: 'Jouw pistes', doe: weer }; tabAan('dag');
    toon(`<div class="kop jw-stk">${ring(s.n, s.tot, s.n >= s.tot ? icoon('vink') : `${s.n}`)}<div><h2>${esc(s.naam)}</h2><p>${s.n} van de ${s.tot} pistes, ${meters(s.m)} van ${meters(s.mTot)}</p></div></div>${balk(s)}
      ${s.mist.length ? `<h3 class="kopje">${s.n && s.mist.length <= 10 ? `Nog ${s.mist.length} en je hebt heel ${esc(kort(s.naam))}` : 'Nog niet gereden'}</h3><div class="groep">${opKleur(s.mist).map(q => rij(q)).join('')}</div>` : `<p class="bij na">Je hebt heel ${esc(kort(s.naam))} gereden. Knap.</p>`}
      ${heb.length ? `<h3 class="kopje">Al gereden</h3><div class="groep">${opKleur(heb).map(q => rij(q, `<span class="r st o kaalst">${icoon('vink')}</span>`)).join('')}</div>` : ''}`, { id: 'jachtst' });
    toonStation.nu = i; if (!blijf) { zetHalf(); pas(L.st[i].l.flatMap(q => hoofdlijn(D.pd, D.pd.pistes[L.l[q].id]).flat().filter((_, n) => n % 4 === 0).map(c => [c[0], c[1]])), 14.2); }
  }
  function toonPrijs(k) {
    const q = prijzen().find(z => z.k === k); if (!q) return; S.terug = { naam: 'Prestaties', doe: weer }; const mist = opKleur(q.mist);
    toon(`<div class="jw-groot">${medaille(q, 'reus')}<h2>${esc(q.naam)}</h2><p>${esc(q.regel)}.</p>${q.klaar ? `<b class="jw-op">${q.dag ? `Gehaald op ${dagNaam(q.dag, { weekday: 'long', day: 'numeric', month: 'long' })}` : 'Gehaald'}</b>` : `${q.doel > 1 ? `<span class="jw-lijn"><u style="width:${(q.nu / q.doel * 100).toFixed(1)}%"></u></span><b class="cijfer">${tellerVan(q)}</b>` : ''}<p class="jw-nog">${esc(q.nog)}.</p>`}</div>
      ${mist.length && q.doel > 1 && mist.length <= 20 ? `<div class="groep">${mist.map(i => rij(i)).join('')}</div>` : ''}${!q.klaar && q.zwaar > R.max ? tip(`Hier is een ${['groene', 'blauwe', 'rode', 'zwarte'][q.zwaar]} piste voor nodig. Dat is moeilijker dan wat je bij Route hebt ingesteld, dus laat hem gerust liggen.`, 'kalm', 'info') : ''}`, { id: 'jachtprijs', vol: true });
  }
  const openPiste = i => { const p = L.l[+i], van = bladOp(), n = toonStation.nu; if (!p) return; S.terug = van === 'jachtst' ? { naam: kort(L.st[n].naam), doe: () => toonStation(n, true) } : { naam: 'Jouw pistes', doe: weer }; tabAan('kaart'); x.toonPiste(p.id, true); };

  // ---------- het plaatje: je gereden pistes op de kaart. Niets rond thuis en niemand anders erop
  function deelBeeld() {
    const v = verder(), l = prijzen(), ids = [...v.heb].map(i => L.l[i].id), pt = zonderThuis(pisteLijn(new Map(ids.map(i => [i, 1])), D.pd, 1), haal('thuis', null)?.ll); if (pt.length < 2) return melding(v.n ? 'Je pistes liggen allemaal rond Thuis. Dat delen we niet.' : 'Je hebt nog geen piste gereden om te delen.');
    // het filmpje trekt de pistes een voor een, met een teller die meeloopt
    let n = 0, m = 0; const som = [0], bij = pt.map((p, i) => { if (i) som.push(som[i - 1] + (p.los ? 0 : Math.min(400, afstand(pt[i - 1].ll, p.ll)))); if (p.los || !i) n++; if (i && !p.los) m += afstand(pt[i - 1].ll, p.ll); return [n, m]; }), eind = bij.at(-1);
    S.terug = { naam: 'Jouw pistes', doe: weer };
    deelDag.deel({
      id: 'deeljacht', titel: 'Deel je pistes', foto: 'pistes-' + GB.id, naam: 'mijn-pistes-' + GB.id, pt, kop: 'Mijn pistes', onder: GB.naam,
      cijfers: [[`Van de ${v.tot} pistes`, getal(v.n)], ['Aan piste', meters(v.m)], ['Stations', `${v.st.filter(s => s.n).length} van ${v.st.length}`], ['Prestaties', `${l.filter(q => q.klaar).length} van ${l.length}`]],
      verhaal: { ms: 9000, som, fotos: [], regel: i => ({ naam: `${Math.min(v.n, Math.round(bij[i][0] / eind[0] * v.n))} pistes`, onder: `van de ${v.tot} in ${GB.naam}`, w: meters(bij[i][1] / Math.max(1, eind[1]) * v.m), o: 'gereden', k: pt[i].k }) },
      tekst: `Op het beeld staan alleen jouw pistes${haal('thuis', null)?.ll ? ', zonder het stuk rond Thuis' : ''}. Het blijft op je telefoon tot je zelf deelt.`, merk: JSON.stringify([GB.id, ids, v.n, l.filter(q => q.klaar).length, haal('thuis', null)?.ll]),
    });
  }

  // ---------- de kaartlaag: een waas over alles, en jouw pistes er helder bovenop met een gouden gloed. Boven alle ontwerpen, onder de namen
  const Z = (...a) => ['interpolate', ['exponential', 1.5], ['zoom'], ...a], rond = { 'line-cap': 'round', 'line-join': 'round' }, uit = { visibility: 'none' }, dicht = ['==', ['get', 'd'], 1], vrij = ['!=', ['get', 'd'], 1];
  map.addSource('jacht', { type: 'geojson', data: fc([]) }); map.addSource('jacht-nieuw', { type: 'geojson', data: fc([]) });
  map.addLayer({ id: 'jacht-waas', type: 'background', layout: uit, paint: { 'background-color': '#eef3f9', 'background-opacity': .58 } }, 'raak');
  map.addLayer({ id: 'jacht-gloed', type: 'line', source: 'jacht', filter: vrij, layout: { ...rond, ...uit }, paint: { 'line-color': GOUD, 'line-width': Z(9.5, 6, 11, 9, 12.5, 14, 14, 22, 17, 46), 'line-blur': Z(10, 2, 14, 6, 17, 13), 'line-opacity': .8 } }, 'raak');
  map.addLayer({ id: 'jacht-rand', type: 'line', source: 'jacht', layout: { ...rond, ...uit }, paint: { 'line-color': '#fff', 'line-width': Z(9.5, 2.8, 11, 3.8, 12.5, 6, 14, 9.4, 17, 21) } }, 'raak');
  map.addLayer({ id: 'jacht', type: 'line', source: 'jacht', filter: vrij, layout: { ...rond, ...uit }, paint: { 'line-color': '#000', 'line-width': Z(9.5, 1.7, 11, 2.3, 12.5, 3.8, 14, 6, 17, 15) } }, 'raak');
  map.addLayer({ id: 'jacht-dicht', type: 'line', source: 'jacht', filter: dicht, layout: uit, paint: { 'line-color': '#000', 'line-width': Z(9.5, 1.2, 12.5, 2.8, 14, 4.4, 17, 11), 'line-dasharray': [.9, 1.3] } }, 'raak');
  // wat je aantikte ligt gewoon als gele band onder de pistes, dus onder de waas: hier nog eens erbovenop
  map.addLayer({ id: 'jacht-keuze-rand', type: 'line', source: 'keuze', layout: { ...rond, ...uit }, paint: { 'line-color': '#5c4a00', 'line-width': Z(10, 8.4, 13, 14.5, 17, 31) } }, 'raak');
  map.addLayer({ id: 'jacht-keuze', type: 'line', source: 'keuze', layout: { ...rond, ...uit }, paint: { 'line-color': '#ffcc00', 'line-width': Z(10, 6.6, 13, 12, 17, 26) } }, 'raak');
  map.addLayer({ id: 'jacht-keuze-lijn', type: 'line', source: 'keuze', layout: { ...rond, ...uit }, paint: { 'line-color': '#000', 'line-width': Z(9.5, 1.7, 11, 2.3, 12.5, 3.8, 14, 6, 17, 15) } }, 'raak');
  map.addLayer({ id: 'jacht-nieuw-gloed', type: 'line', source: 'jacht-nieuw', layout: rond, paint: { 'line-color': GOUD, 'line-width': Z(10, 11, 14, 28, 17, 52), 'line-blur': Z(10, 4, 14, 11, 17, 20), 'line-opacity': .9 } }, 'n-top');
  map.addLayer({ id: 'jacht-nieuw', type: 'line', source: 'jacht-nieuw', layout: rond, paint: { 'line-color': ['get', 'k'], 'line-width': Z(10, 3.4, 14, 8, 17, 17) } }, 'n-top');
  // met een route op de kaart gaat de laag even weg: dan telt alleen de weg
  const route = () => document.body.classList.contains('heeft-route'), aan = () => (F.jacht && !route() || BLADEN.includes(bladOp())) && !dagOp;
  function kleur() {
    const n = !!map.nacht_, sat = F.sat === true, K = n || sat ? { ...KLEUR, ...NACHT } : KLEUR, k = ['match', ['get', 'k'], ...TELT.flatMap(q => [q, K[q]]), K.geen]; for (const l of ['jacht', 'jacht-dicht']) map.setPaintProperty(l, 'line-color', k); map.setPaintProperty('jacht-keuze-lijn', 'line-color', ['match', ['get', 'k'], ...[...TELT, 'vrij', 'geen'].flatMap(q => [q, K[q]]), n || sat ? '#d3dce9' : '#33425c']);
    map.setPaintProperty('jacht-waas', 'background-color', n || sat ? '#0b111c' : '#eef3f9'); map.setPaintProperty('jacht-waas', 'background-opacity', n ? .48 : sat ? .4 : .58);
    map.setPaintProperty('jacht-rand', 'line-color', n || sat ? ['match', ['get', 'k'], 'zwart', '#f3f6fb', n ? '#0a0f19' : '#fff'] : '#fff'); map.setPaintProperty('jacht-gloed', 'line-opacity', n || sat ? .66 : .85);
  }
  let zicht = null, was = '';
  function verf() {
    const a = aan(); if (a) { // alleen opnieuw als er iets veranderde: je pistes, de stand of het filter
      const f = [], sl = []; for (const i of voortgang(D.pd, S.gereden).heb) { const p = L.l[i], s = status(p); if (!F.kleur[p.kleur] || F.alleenOpen && s === 'd') continue; sl.push(i + (s || '')); f.push([p, s === 'd' ? 1 : 0]); }
      const k = sl.join() + !!map.zacht_; if (k !== was) { was = k; map.getSource('jacht').setData(fc(f.flatMap(([p, d]) => p.ids.flatMap(id => D.pd.pistes[id].w.map(w => lijn(map.zacht_ && D.pd.wegen[w].g || D.pd.wegen[w].c, { k: p.kleur, d })))))); } kleur(); }
    if (a !== zicht) { zicht = a; for (const l of LAGEN) map.setLayoutProperty(l, 'visibility', a ? 'visible' : 'none'); }
  }
  addEventListener('thema', () => setTimeout(verf, 0)); let was_ = route(); new MutationObserver(() => { if (route() !== was_) { was_ = route(); verf(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const laagKnop = doe => schakel(doe, F.jacht, 'Jouw pistes op de kaart', { uitleg: F.jacht && route() ? 'Komt terug zodra je route van de kaart is' : 'Wat je reed licht op, de rest wordt rustig' });

  // ---------- er komt een piste bij: hij wordt op de kaart getrokken, met een kaartje erbij. Geen geluid, en niet als je iets aan het afspelen bent
  let trek = 0;
  function trekLijn(is) {
    cancelAnimationFrame(trek); const l = is.slice(0, 12).map(i => { const p = D.pd.pistes[L.l[i].id], c = hoofdlijn(D.pd, p); return { k: (map.nacht_ || F.sat === true ? NACHT : KLEUR)[p.kleur], c, m: c.reduce((a, q) => a + q.length, 0) }; }), bron = map.getSource('jacht-nieuw'), t0 = performance.now(), DUUR = stil() ? 0 : 1500, NA = 1800;
    const zet = d => bron.setData(fc(l.flatMap(({ k, c, m }) => { let n = Math.max(2, Math.ceil(m * d)); return c.flatMap(q => { const s = q.slice(0, Math.max(0, n)); n -= q.length; return s.length > 1 ? [lijn(s, { k })] : []; }); })));
    let vol = false; const stap = nu => { const t = nu - t0, d = DUUR ? Math.min(1, t / DUUR) : 1; if (!vol) { zet(1 - (1 - d) ** 2.2); vol = d >= 1; } map.setPaintProperty('jacht-nieuw-gloed', 'line-opacity', t < DUUR ? .9 : Math.max(0, .9 * (1 - (t - DUUR) / NA))); if (t < DUUR + NA) trek = requestAnimationFrame(stap); else bron.setData(fc([])); }; trek = requestAnimationFrame(stap);
  }
  let weg = 0, wacht = null;
  function kaartje({ titel, onder, beeld, goud }) {
    let e = $('#jwfeest'); if (!e) { e = document.createElement('div'); e.id = 'jwfeest'; e.setAttribute('role', 'status'); document.body.append(e); } clearTimeout(weg);
    const snip = stil() ? '' : `<span class="jw-snip" aria-hidden="true">${[...Array(goud ? 22 : 12)].map((_, i) => `<i style="--a:${(i * 360 / (goud ? 22 : 12) + (i % 3) * 9).toFixed(0)}deg;--r:${54 + i * 37 % 46}px;--k:${[KLEUR.groen, KLEUR.blauw, KLEUR.rood, GOUD][i % 4]};--w:${i * 53 % 160}ms"></i>`).join('')}</span>`;
    e.innerHTML = `<button data-do="jwfeest">${snip}${beeld}<span><b>${titel}</b><small>${onder}</small></span></button>`; e.hidden = false; e.classList.remove('uit'); weg = setTimeout(() => { e.classList.add('uit'); weg = setTimeout(() => { e.hidden = true; }, 350); }, goud ? 7000 : 4600);
  }
  const bezig = () => S.speelStop || S.reisKaart || document.body.classList.contains('tourt') || document.body.classList.contains('vliegt');
  /* na elke uitgerekende dag en elk vinkje. nieuw = nummers die er net bij kwamen, stil = op de achtergrond gerekend.
     Wie de app al gebruikte krijgt niet alles ineens te zien: de eerste keer onthouden we alleen wat er al gehaald is */
  // je andere telefoon zette er iets bij: wat je daarmee haalde heb je daar al gezien, dus niet later nog eens vieren
  const stilBij = () => { const al = haal('prijzen', null); if (al) bewaar('prijzen', [...new Set([...al, ...prijzen().filter(q => q.klaar).map(q => q.k)])]); };
  function na({ nieuw = [], d = null, stil: zacht = false, hand = false } = {}) {
    const er = new Set(nieuw), is = [...new Set(nieuw.map(i => L.van.get(i)).filter(i => i != null))].filter(i => !L.l[i].ids.some(q => S.gereden.has(q) && !er.has(q))), al = haal('prijzen', null) ?? (S.gereden.size > nieuw.length ? null : []), l = prijzen(), klaar = l.filter(q => q.klaar).map(q => q.k), alles = [...new Set([...(al || []), ...klaar])]; if (!haal('prijzen', null) || alles.length !== al?.length) bewaar('prijzen', alles);
    verf(); if (zacht && is.length && bladOp() === 'jacht') toonJacht(true); if (zacht && d !== vandaag()) return; const prijs = al ? l.filter(q => q.klaar && !al.includes(q.k)) : []; if (!is.length && !prijs.length) return;
    const v = verder(), heel = v.st.filter(s => !s.mist.length && is.some(i => L.l[i].station === s.naam)); if (hand && !heel.length && !prijs.length) return is.length && trekLijn(is);
    const p = prijs[0], tel = `${v.n} van de ${v.tot} pistes`, zin = is.length === 1 ? esc(L.l[is[0]].naam) : stuks(is.length);
    const feest = { is, prijs: p?.k, goud: !!(p || heel.length), titel: heel.length ? `Heel ${esc(kort(heel[0].naam))} gereden` : p ? prijs.length > 1 ? `${prijs.length} prestaties gehaald` : `Prestatie: ${esc(p.naam)}` : is.length === 1 ? `Nieuw: ${zin}` : `${getal(is.length)} nieuwe pistes`,
      onder: heel.length ? `${p ? `Prestatie: ${en(prijs.slice(0, 2).map(q => esc(q.naam)))}. ` : ''}${tel}` : prijs.length > 1 ? prijs.length > 3 ? `${prijs.slice(0, 2).map(q => esc(q.naam)).join(', ')} en ${prijs.length - 2} meer` : en(prijs.map(q => esc(q.naam))) : p ? (is.length ? `${is.length === 1 ? zin : stuks(is.length) + ' erbij'}, ${tel}` : esc(p.regel)) : tel, beeld: p ? medaille(p, 'klein') : ring(v.n, v.tot, heel.length ? icoon('vink') : `+${is.length}`) };
    if (document.hidden || bezig()) wacht = feest; else vier(feest);
  }
  function vier(f) { wacht = null; kaartje(f); kaartje.prijs = f.prijs; if (f.is.length) trekLijn(f.is); if (bladOp() === 'jacht') toonJacht(true); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && wacht && !bezig()) setTimeout(() => wacht && vier(wacht), 700); });

  // ---------- de weg erheen vanaf Mijn dag, Alle dagen, Kaartlagen en Groep
  const deur = zin => { const v = verder(); return `<div class="groep"><button class="rij pijl jw-deur" data-do="jacht">${ring(v.n, v.tot, Math.floor(v.n / v.tot * 100) + '<small>%</small>')}<span class="m"><b>Jouw pistes</b><small>${zin || (v.n ? `${v.n} van de ${v.tot} gereden` : 'Verzamel ze allemaal')}</small></span></button></div>`; };
  // onder Mijn dag staat ook hoeveel er op die dag bij kwamen
  const bij = d => { const e = $('#dagjacht'); if (!e) return; const al = new Set(), l = dagen().filter(q => q.dag <= d && q.p).sort((a, b) => a.dag < b.dag ? -1 : 1); let n = 0; for (const q of l) for (const i of new Set(q.p.map(p => L.van.get(p)))) if (i != null && !al.has(i)) { al.add(i); if (q.dag === d) n++; } const v = verder(); e.innerHTML = deur(n ? `${n} nieuwe op deze dag, ${v.n} van de ${v.tot}` : ''); };
  G.naar.push(() => { if (bladOp() === 'jacht' && deel === 'groep') toonJacht(true); });

  return {
    deur, bij, verf, na, stil: stilBij, heeft, delen, aan: v => { dagOp = v; verf(); }, laagRij: () => laagKnop('jwlaagf'),
    // onder een piste: waar hij voor meetelt
    regel(id) { const i = L.van.get(id); if (i == null) return ''; const s = verder().st.find(q => q.naam === L.l[i].station); return `<button class="jw-regel" data-do="jwst:${L.st.findIndex(q => q.naam === s.naam)}">${balk(s)}<span>${s.n} van de ${s.tot} pistes van ${esc(kort(s.naam))} gereden</span></button>`; },
    DOE: {
      jacht: van => { deel = ['prijzen', 'groep'].includes(van) ? van : 'pistes'; if (van === 'groep') samen.binnen(); hiervoor = terugNaar(bladOp()); weer(); x.dagInhaal().catch(() => {}); }, // dagen die nog niet uitgerekend zijn tellen meteen mee
      jw: d => { deel = d; const t = S.terug; toonJacht(); if (t && !S.terug) S.terug = t; }, jwst: i => toonStation(i), jwprijs: toonPrijs, jwpiste: openPiste, jwdeel: deelBeeld,
      jwlaag: () => { F.jacht = !F.jacht; bewaar('filter', F); verf(); toonJacht(true); }, jwlaagf: () => { F.jacht = !F.jacht; bewaar('filter', F); verf(); x.toonFilter(); },
      jwlaagt: () => { F.jacht = !F.jacht; bewaar('filter', F); verf(); }, // voor de rondleiding, zonder scherm
      jwmee: async () => { await groepsDag.doeMee(); toonJacht(true); }, jwterug: () => toonJacht(true),
      jwfeest: () => { const e = $('#jwfeest'); e.hidden = true; clearTimeout(weg); deel = kaartje.prijs ? 'prijzen' : 'pistes'; hiervoor = null; weer(); if (kaartje.prijs) toonPrijs(kaartje.prijs); },
    },
  };
}
