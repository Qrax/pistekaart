// Het blad Helpdesk: je stelt Handige Harry een vraag en krijgt een kort antwoord, met Laat zien erbij. De vragen en antwoorden staan in helpdesk.js, het zoeken in helpzoek.js. Alles gebeurt op de telefoon.
// Wordt pas geladen als iemand het opent, dus het openen van de kaart wordt er niet trager van. x.ai is het aansluitpunt voor een antwoord van Claude (vraagai.js: { vraagHarry, aiStand, aiKiesbaar, zetAi }); zonder dat merkt niemand er iets van.
import { VRAGEN, VRAAG, ONDERWERP, VAAK, antwoord, mag, verwant, vanBlad } from './helpdesk.js';
import { zoekVraag, scoor, vastKlaarzetten, zetNamen, begint, norm } from './helpzoek.js';
import { esc, haal, bewaar, datum } from './hulp.js';
import { harry } from './harry.js';
import { G } from './groep.js';
import { APP, RIJ_DELEN } from './config.js';
import { kanServer } from './meldingen.js';

// waar je vandaan kwam: de naam op de terugknop, en hoe je er weer komt
export const BLAD = { route: ['Route', 'tab:route'], plannen: ['Route', 'tab:route'], plan: ['Je plan'], open: ['Open', 'os:stand'], sneeuw: ['Sneeuw en weer', 'os:sneeuw'], weer: ['Weer', 'weer'], vandaag: ['Vandaag', 'vandaag'], druk: ['Drukte', 'drukte'], eten: ['Eten', 'tab:eten'], dag: ['Mijn dag'], dagen: ['Alle dagen', 'dagen'], filter: ['Kaartlagen', 'filter'], groep: ['Groep', 'groep'], meer: ['Meer', 'meer'], instellingen: ['Instellingen', 'instellingen'], over: ['Over deze kaart', 'over'], harry: ['Handige Harry', 'harry'] };
const MAX = 20, kaal = h => String(h).replace(/<[^>]+>/g, '');

export function maakHelpscherm(x) {
  const { $, D, S, GB, net, toon, melding, icoon, schakel, doe, kan, deel } = x, wacht = ms => new Promise(r => setTimeout(r, ms));
  let van = null, l = [], nr = 0; // l = het gesprek, het nieuwste eerst
  const ios = /iP(?:hone|ad|od)/.test(navigator.userAgent), ai = () => x.ai?.vraagHarry ? x.ai.aiStand?.() ?? 'ja' : 'uit';
  const k = () => ({ app: APP, ios, stand: !!GB.stand, bus: !!net()?.bus, sat: !!GB.satelliet, winterfoto: !!GB.winterfoto, cams: !!GB.cams, tel: !!GB.tel, rij: !!GB.schil, deel: RIJ_DELEN, ch: GB.hulp === 'ch', gebied: GB.naam, groep: !!G.sleutel, thuis: !!S.thuis, push: kanServer(), mb: S.apk > 1 ? Math.round(S.apk / 1e6) : 0, achter: !!window.PistekaartApp?.achterMag, stapmeld: !!window.PistekaartApp?.routeZet, koppel: !!window.PistekaartApp?.cameraKan && window.PistekaartApp.cameraKan() !== 'nee', weer: kan('weer'), meer: kan('meer'), feedback: kan('feedback'), ai: ['ja', 'vraag'].includes(ai()) });

  // ---------- wat je vroeg en Harry niet wist: alleen op deze telefoon
  const open_ = () => haal('hulpvragen', []), zetOpen = q => bewaar('hulpvragen', q.slice(0, MAX));
  const onthoud = t => zetOpen([{ v: t.slice(0, 200), t: Date.now() }, ...open_().filter(q => norm(q.v) !== norm(t))]), vergeet = t => zetOpen(open_().filter(q => norm(q.v) !== norm(t)));

  // ---------- een antwoord laten zien
  const rij = (q, extra = '') => `<button class="rij pijl kort" data-do="hv:${q.id}${extra}"><span class="m"><b>${esc(q.v)}</b></span></button>`, rijen = (ids, extra) => { const u = ids.map(i => VRAAG[i]).filter(q => q && mag(q, k())); return u.length ? `<div class="groep">${u.map(q => rij(q, extra)).join('')}</div>` : ''; };
  const spec = { kaart: 1, piste: 1, dag: 1, groep: 1, samen: 1, zon: 'zonop', mist: 'mistop', bus: 'busvoorbeeld', lift: 'liftvoorbeeld', wens: 'wensvoorbeeld', plan: 1, deel: 1 };
  const kanStap = d => { if (d[0] !== '@') return kan(d.split(':')[0]); const [n, a] = d.slice(1).split(':'); return n === 'samen' ? kan(a) : n === 'bus' ? kan('busvoorbeeld') && !!net()?.bus : typeof spec[n] === 'string' ? kan(spec[n]) : !!spec[n]; }, stap = q => q.laat.find(([d]) => kanStap(d));
  const bel = () => `<a class="k gevaar" href="tel:112">${icoon('tel')}Bel 112</a>${GB.hulp === 'ch' ? `<a class="k" href="tel:1414">${icoon('tel')}1414, Zwitserland</a>` : ''}`;
  const doorsturen = i => `<div class="kn${kan('feedback') ? ' twee' : ''}"><button class="k" data-do="hstuur:${i}">Stuur naar iemand</button>${kan('feedback') ? `<button class="k" data-do="hmaker:${i}">Stuur naar de makers</button>` : ''}</div>`;
  const zegt = (t, h = 'wijst', klas = '') => `<div class="hda ${klas}"><span class="hdk">${harry(h)}</span><div class="hdb">${t}</div></div>`;
  // het antwoord uit helpdesk.js, met de knoppen erbij
  function eigen(q, g, kop = '') {
    const s = stap(q), kn = `${q.nood ? bel() : ''}${s ? `<button class="k${q.nood ? '' : ' hoofd'}" data-do="hlaat:${q.id}">Laat zien</button>` : ''}`, ook = [...new Set([...(g.ook || []), ...verwant(q, k()).map(o => o.id)])].filter(i => i !== q.id).slice(0, 3);
    const knoppen = kn ? `<div class="kn hdkn">${kn}</div>` : '', eerst = q.nood === 2; /* bij een ongeluk staat Bel 112 boven de uitleg */
    return (eerst ? knoppen : '') + zegt(`${kop ? `<small>${kop}</small>` : ''}<p>${antwoord(q, k())}</p>`, q.nood ? 'denkt' : 'wijst') + (eerst ? '' : knoppen) + (g.i ? `<p class="bij hdook">${g.ook?.length ? 'Of bedoel je' : 'Ook handig'}</p>${rijen(ook)}` : '') + (g.tekst ? `<button class="hdnee" data-do="hnee:${g.i}">Dit bedoelde ik niet</button>` : '');
  }
  function beeld(g) {
    const q = VRAAG[g.id]; if (g.denkt) return zegt('<p>Even nadenken<i class="hdp"><i></i><i></i><i></i></i></p>', 'denkt', 'denkt');
    if (g.van) { const t = VRAAG[g.van.toon], s = t && mag(t, k()) && stap(t); return zegt(`<p>${esc(g.van.tekst)}</p><small>Antwoord van Claude. Dat kan fout zijn, dus volg altijd de borden.</small>`) + (s ? `<div class="kn hdkn"><button class="k hoofd" data-do="hlaat:${t.id}">Laat zien</button></div>` : '') + (g.van.zeker ? t ? `<p class="bij hdook">Ook handig</p>${rijen([t.id, ...verwant(t, k()).map(o => o.id)].slice(0, 3))}` : '' : `${g.ook?.length ? `<p class="bij hdook">Misschien helpt dit</p>${rijen(g.ook)}` : ''}${doorsturen(g.i)}`); }
    if (g.soort === 'antwoord') return eigen(q, g, g.gok ? 'Ik denk dat je dit bedoelt.' : '');
    if (g.soort === 'keuze') return zegt('<p>Bedoel je een van deze?</p>', 'denkt') + rijen(g.ook, `:${g.i}`) + `<button class="hdnee" data-do="hnee:${g.i}">Geen van deze</button>`;
    if (g.soort === 'zin') return zegt(`<p>${esc(g.zin)}</p>`, g.blij ? 'blij' : 'denkt') + (g.ook?.length ? rijen(g.ook) : '');
    return zegt(`<p>Dat weet ik niet.${g.ook?.length ? ' Misschien helpt een van deze.' : ' Vraag het anders, of stuur je vraag naar iemand die het wel weet.'}</p>`, 'denkt') + (g.ook?.length ? rijen(g.ook) : '') + doorsturen(g.i);
  }
  const gesprek = () => l.map((g, n) => n ? `<details class="hdoud"><summary class="rij"><span class="m"><b>${esc(g.v)}</b></span></summary>${beeld(g)}</details>` : `<p class="hdv"><span class="lees">Jij vroeg: </span>${esc(g.v)}</p>${beeld(g)}`), teken = () => {
    const e = $('#hdgesprek'); if (!e) return; const h = gesprek(); e.innerHTML = h.length ? h[0] + (h.length > 1 ? `<div class="groep hdeerder"><p class="bij">Eerder gevraagd</p>${h.slice(1).join('')}</div>` : '') : ''; onder(); };

  // ---------- de vragen per onderwerp, en wat Harry niet wist
  function onder() {
    const e = $('#hdonder'); if (!e) return; const kk = k(), was = new Set([...e.querySelectorAll('details[open]')].map(d => d.dataset.o)), hier = van && !l.length ? vanBlad(van, kk).slice(0, 5) : [], vaak = l.length ? [] : VAAK.filter(i => mag(VRAAG[i], kk) && !hier.some(q => q.id === i)).slice(0, hier.length ? 3 : 5), niet = open_(), groep = ([o, naam]) => { const q = VRAGEN.filter(v => v.o === o && mag(v, kk)); return q.length ? `<details data-o="${o}"${was.has(o) ? ' open' : ''}><summary class="rij"><span class="m"><b>${naam}</b><small>${q.length} ${q.length === 1 ? 'vraag' : 'vragen'}</small></span></summary>${q.map(v => rij(v)).join('')}</details>` : ''; };
    e.innerHTML = `${hier.length ? `<h3 class="kopje">Over ${BLAD[van][0]}</h3><div class="groep">${hier.map(q => rij(q)).join('')}</div>` : ''}${vaak.length ? `<h3 class="kopje">Vaak gevraagd</h3><div class="groep">${vaak.map(i => rij(VRAAG[i])).join('')}</div>` : ''}
      <h3 class="kopje">Alle vragen</h3><div class="groep hdalle">${Object.entries(ONDERWERP).map(groep).join('')}</div>
      ${niet.length ? `<h3 class="kopje">Dit wist Harry niet</h3><p class="bij">Staat alleen op deze telefoon.</p><div class="groep">${niet.map((q, n) => `<button class="rij pijl kort" data-do="hopnieuw:${n}"><span class="m"><b>${esc(q.v)}</b><small>${datum(new Date(q.t))}</small></span></button>`).join('')}</div><div class="kn twee"><button class="k" data-do="hstuur:alles">Stuur door</button><button class="k" data-do="hwis">Wis</button></div>` : ''}
      ${x.ai?.aiKiesbaar?.() ? `<div class="groep">${schakel('hai', ai() === 'ja' || ai() === 'uit' && haal('hulpai', null) === true, 'Claude laten meedenken', { uitleg: 'Weet Harry het niet, dan gaat je vraag naar Claude van Anthropic, zonder je naam en plek' })}</div>` : ''}`;
  }

  function open(blad) {
    if (blad === 'rond') blad = ''; else if (x.tour()) return x.tourStop(() => open(blad)); const wil = blad === 'terug' ? van : BLAD[blad] ? blad : null; if (blad !== 'terug' && blad !== undefined && wil !== van) { van = wil; } // de rondleiding langs wat nieuw is opent hem zelf, die loopt door
    if (van) { const [naam, d] = BLAD[van]; S.terug = { naam, doe: () => d ? doe(d) : van === 'plan' ? x.toonPlan() : x.toonDag() }; } else S.terug = null;
    toon(`<div class="hkop hdkop${l.length ? ' klein' : ''}">${harry('zwaait')}<div><h2>Helpdesk</h2><p>Vraag het Harry. Hij antwoordt ook zonder internet.</p></div></div>
      <form id="hdform" autocomplete="off"><input id="hdveld" type="text" maxlength="200" enterkeyhint="send" autocapitalize="sentences" placeholder="Stel je vraag" aria-label="Stel je vraag">${kan('praat') ? `<button type="button" data-do="praat:help" aria-label="Zeg je vraag">${icoon('mic')}</button>` : ''}<button class="hdga" aria-label="Vraag het">${icoon('stuur')}</button></form>
      <div id="hdtip"></div>${kan('feedback') ? `<button class="rij pijl hdidee" data-do="feedback"><span class="m"><b>Idee of klacht doorgeven</b></span></button>` : ''}
      <div id="hdgesprek"></div><div id="hdonder"></div>`, { id: 'helpdesk', vol: true });
    const v = $('#hdveld'); $('#hdform').onsubmit = e => { e.preventDefault(); const t = v.value.trim(); if (!t) return v.focus(); v.value = ''; v.blur(); vraagt(t); };
    let tm = 0; v.oninput = () => { clearTimeout(tm); tm = setTimeout(tips, 160); }; v.onfocus = () => { klein(); $('#inhoud').scrollTop = 0; }; /* boven het toetsenbord */
    teken(); setTimeout(() => { namen(); vastKlaarzetten(); }, 350); // het zoeken klaarzetten terwijl je leest
  }
  // de namen van dorpen, pistes, liften en restaurants die de kaart al geladen heeft, zodat hoe steil is Combe à Floret gewoon een vraag over een piste is. Per gebied een keer
  let namenVan = null; const namen = () => { if (namenVan === GB.naam || !D.pd) return; namenVan = GB.naam; const pl = D.plekken || []; zetNamen([...pl.filter(q => q.n && q.c === 'plaats').map(q => [q.n, 'dorp']), ...D.pd.pistes.filter(p => p.naam).map(p => [p.naam, 'piste']), ...Object.values(D.liften || {}).filter(q => q?.naam).map(q => [q.naam, 'lift']), ...pl.filter(q => q.n && q.c === 'eten').map(q => [q.n, 'restaurant'])]); };
  // tijdens het typen: de vragen waar het op lijkt
  function tips() {
    const e = $('#hdtip'), t = $('#hdveld')?.value.trim(); if (!e) return; const kk = k(), nt = norm(t || ''); let r = [];
    if (nt.length > 2) { const zo = begint(nt).filter(i => mag(VRAAG[i], kk)).slice(0, 2), lijkt = scoor(t, { blad: van, k: kk }).l.filter((q, n, a) => q.s > 4.6 && q.s > a[0].s - 2.4).map(q => q.id); r = [...new Set([...zo, ...lijkt])].slice(0, 3); } // begint een vraag precies zo, dan staat die bovenaan
    e.innerHTML = r.length ? `<div class="groep">${r.map(i => rij(VRAAG[i])).join('')}</div>` : '';
  }
  const klein = () => $('.hdkop')?.classList.add('klein'); // zodra je iets vraagt maakt Harry bovenaan plaats voor het gesprek
  const naar = () => { $('#hdtip').innerHTML = ''; klein(); teken(); $('#inhoud').scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); };
  const erbij = g => { g.i = ++nr; l = [g, ...l.filter(q => !q.denkt)].slice(0, 12); if (x.bladOp() !== 'helpdesk') open('terug'); naar(); return g; };

  // ---------- een vraag
  function zelf(g, z) { // wat Harry zelf weet, zonder internet
    g.denkt = false; const top = z.top || []; if (z.soort === 'praat' || z.soort === 'buiten') Object.assign(g, { soort: 'zin', zin: z.zin, blij: z.soort === 'praat' && z.zeker === 'ja', ook: z.zeker === 'nee' && z.soort === 'praat' ? top : [] });
    else if (z.soort === 'nood' || z.zeker === 'ja') Object.assign(g, { soort: 'antwoord', id: z.id }); else if (z.zeker === 'twijfel') Object.assign(g, !z.keuze && (top.length < 2 || z.p >= .6 || VRAAG[z.id].nood) ? { soort: 'antwoord', id: z.id, gok: true, ook: top.filter(i => i !== z.id) } : { soort: 'keuze', ook: top });
    else { Object.assign(g, { soort: 'niet', ook: top.slice(0, 2) }); onthoud(g.v); }
    return g;
  }
  async function vraagt(t) {
    namen(); const oud = l[0], z = zoekVraag(t, { blad: van, vorige: oud?.id, k: k() }); if (z.soort === 'leeg') return; const g = { v: t, tekst: true };
    // weet hij het zeker, is het nood of gaat het ergens anders over, dan gaat er niets naar buiten
    if (z.zeker === 'ja' || z.soort === 'nood' || z.soort === 'praat' || z.soort === 'buiten' && z.s < 7 || VRAAG[z.id]?.nood || !['ja', 'vraag'].includes(ai())) return erbij(zelf(g, z)); return klim(g, z, oud);
  }
  async function klim(g, z, oud) { // eerst Claude vragen, en anders toch zijn eigen antwoord
    g.denkt = true; erbij(g); let r = null; try { r = await x.ai.vraagHarry(g.v, oud && !oud.denkt ? { vraag: oud.v, antwoord: oud.van?.tekst || (oud.soort === 'antwoord' ? kaal(antwoord(VRAAG[oud.id], k())) : oud.zin || '') } : undefined); } catch (e) { console.warn('vraagHarry', e); }
    if (!l.includes(g) || !g.denkt) return; if (typeof r?.tekst === 'string' && r.tekst.trim()) { Object.assign(g, { denkt: false, van: { tekst: r.tekst.trim(), toon: VRAAG[r.toon] ? r.toon : null, zeker: !!r.zeker }, ook: r.zeker ? [] : (z.top || []).slice(0, 2) }); if (!r.zeker) onthoud(g.v); else vergeet(g.v); } else zelf(g, z); teken();
  }
  // je sprak je vraag in: de telefoon geeft een paar manieren waarop hij het hoorde, de zin die Harry het best begrijpt telt
  function hoort(zinnen) { const u = zinnen.map(t => ({ t, z: zoekVraag(t, { blad: van, k: k() }) })); u.sort((a, b) => (b.z.zeker === 'ja') - (a.z.zeker === 'ja') || (b.z.s || 0) - (a.z.s || 0)); if (u.length) vraagt(u[0].t); }
  const toonVraag = (id, i) => { const q = VRAAG[id]; if (!q) return; const g = i && l.find(o => o.i === +i); if (g) { vergeet(g.v); Object.assign(g, { soort: 'antwoord', id, gok: false, ook: [], van: null }); return naar(); } $('#hdveld') && ($('#hdveld').value = ''); erbij({ v: q.v, soort: 'antwoord', id }); };

  // ---------- Laat zien: de rondleiding van een stap
  async function speciaal(d) {
    const [n, a] = d.slice(1).split(':'), K = x.K(); if (n === 'kaart') return K.kaart(); if (n === 'piste') return doe(`open:p:${K.piste().id}`); if (n === 'dag') return K.dagje(); if (n === 'groep') { await K.samen('groep'); return wacht(300); } if (n === 'samen') return K.samen(a);
    if (n === 'zon' || n === 'mist') { K.terug(() => doe(n + 'uit')); doe(n + 'op'); return n === 'zon' ? K.overzicht() : undefined; } if (n === 'bus') return K.terug(await doe('busvoorbeeld')); if (n === 'lift') return doe('liftvoorbeeld'); if (n === 'wens') return doe('wensvoorbeeld'); if (n === 'plan') return K.link(K.voorbeeld()); if (n === 'deel') { await K.dagje(); await wacht(600); if (S.speelMag?.()) return doe('dagdeel'); }
  }
  const zie = w => [w].flat().flatMap(s => [...document.querySelectorAll(s)]).find(e => e.getClientRects().length);
  function laat(id) {
    const q = VRAAG[id], s = q && stap(q); if (!s) return; const [d, waar, z] = s; if (!waar || d === 'harry') { S.terug = { naam: 'Helpdesk', doe: () => open('terug') }; doe(d); if (waar) $(waar)?.scrollIntoView({ block: 'center' }); return; } // Harry's eigen blad en de rondleidingen kunnen niet in een rondleiding
    const geenDag = (d === '@dag' || d === '@deel') && !x.K().heeftDag(); // zonder een gemeten dag is er nog niets te zien
    x.laat({ s: 'onderwerp', t: 'Helpdesk', terug: 'helpdesk:terug', l: [{ t: esc(q.v), z: geenDag ? 'Je hebt nog geen dag gemeten. Tik op Start bij je eerste lift, dan komt het hier te staan.' : z, waar: geenDag ? ['[data-do^="dagaan"]', '#tabdag'] : waar, doe: async () => { await (d[0] === '@' ? speciaal(d) : doe(d)); for (let i = 0; i < 12 && !zie(waar); i++) await wacht(150); /* een blad vult zichzelf soms pas later */ setTimeout(() => { const e = x.tour() && zie(waar), b = e && e.closest('#inhoud') && e.getBoundingClientRect(); if (b && (b.top > innerHeight - 110 || b.bottom < innerHeight * .4)) e.scrollIntoView({ block: 'center' }); }, 1900); } }] });
  }
  const vragen = i => i === 'alles' ? open_().map(q => q.v) : [l.find(g => g.i === +i)?.v].filter(Boolean);

  return { open, hoort, DOE: {
    hv: toonVraag, hlaat: laat, hnee: i => { const g = l.find(q => q.i === +i); if (!g) return; const z = { zeker: 'nee', soort: 'onbekend', top: [] }; onthoud(g.v); if (g === l[0] && !g.van && ['ja', 'vraag'].includes(ai()) && !VRAAG[g.id]?.nood) { l.shift(); return klim({ v: g.v, tekst: true }, z, l[0]); } Object.assign(g, zelf(g, z)); naar(); },
    hstuur: i => { const v = vragen(i); if (v.length) deel(`Weet jij dit over de pistekaart?\n${v.join('\n')}`); }, hmaker: i => { const v = vragen(i); if (!v.length) return; S.feedbackTekst = v.join('\n'); doe('feedback'); },
    hopnieuw: n => { const q = open_()[+n]; if (q) vraagt(q.v); }, hwis: () => { zetOpen([]); onder(); melding('Gewist.'); }, hai: () => { x.ai.zetAi(!(ai() === 'ja' || ai() === 'uit' && haal('hulpai', null) === true)); onder(); },
  } };
}
