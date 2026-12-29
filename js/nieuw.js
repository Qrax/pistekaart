// Wat is er nieuw: een lijst met knoppen, en een rondleiding die elk onderdeel opent en aanwijst waar je het vindt.
import { APP } from './config.js';
import { dag, haal } from './hulp.js';
import { naarLink } from './plan.js';
import { G } from './groep.js';
import { hoe } from './meldingen.js';
import { themaKeuze, kiesThema } from './thema.js';
import { GB, GEBIEDEN } from './gebied.js';
export const NIEUW = 21; // hoger zetten als er weer iets te laten zien is

export function maakNieuw(x) {
  const { $, D, S, F, toon, vak, icoon, doe, wacht } = x, el = $('#tour'); let i = -1, terug = null;
  const voorbeeld = () => { // een dagplan voor morgen, om te laten zien hoe het werkt
    const l = (n, pauze = 0) => { const q = D.liften.find(y => y.naam === n); return { t: 'l', id: q.id, n, ll: [...q.c[0].slice(0, 2), q.h0], pauze }; }, e = D.plekken.findIndex(q => q.c === 'eten' && q.berg && q.n && Math.abs(q.ll[0] - 6.79) < .03 && Math.abs(q.ll[1] - 46.2) < .03), [v0, v1, v2] = GB.voorbeeld, eten = e < 0 ? l(v1, 60) : { t: 'q', id: e, n: D.plekken[e].n, ll: [...D.plekken[e].ll, D.plekken[e].h || 0], pauze: 60 };
    return '#plan=' + naarLink({ naam: 'Voorbeeld', dag: dag(new Date(Date.now() + 864e5)), start: 570, max: 2, stops: [l(v0), eten, l(v2)] });
  };
  // de laatste kolom zegt of er iets te zien is: zonder dag of groep slaat de rondleiding die stap over
  // de dagen zelf, niet de sommen: die zijn net na het openen nog niet uitgerekend
  const dagen = () => { const nu = dag(new Date()), s = haal('dagsom', {}); return x.dagen().filter(d => d !== nu || s[d]); };
  const heeftDag = () => dagen().length > 0, inGroep = () => !!G.sleutel || !!window.DEMO_CODE;
  // staat er vandaag nog niets, dan laat hij je laatste dag zien
  const dagje = async () => { const l = dagen(); await doe('tab:dag'); if (l.length && !l.includes(dag(new Date()))) await doe('dagkies:' + l.at(-1)); };
  // in de demo kies je eerst een naam; daarna komt het blad waar het om ging vanzelf
  const samen = async wat => { if (G.sleutel || !window.DEMO_CODE) return doe(wat); const n = i, na = () => { if (!G.sleutel) return; $('#tnaam')?.remove(); G.naar.splice(G.naar.indexOf(na), 1); if (i === n) setTimeout(() => i === n && doe(wat), 400); }; G.naar.push(na); await x.link('#groep=' + window.DEMO_CODE); };
  const ALLES = [
    ['zonwolk', '#1f7fd1', 'Vandaag', 'Hoe wordt de dag: het weer, wat er open is, je bus, je plan en hoe laat je terug moet. Tik linksboven op Vandaag. ’s Ochtends gaat hij een keer vanzelf open, en na 17:00 gaat hij over morgen.', '.vd-c', () => doe('vandaag')],
    ['vink', '#e0a100', 'Jouw pistes', 'Verzamel ze allemaal. Je ziet per station hoeveel je er al reed en welke je nog mist, haalt prestaties en vergelijkt met je groep. Met Rijd wat je nog niet had krijg je er een dag voor.', '.jw-top', () => doe('jacht')],
    ['lagen', '#e0a100', 'Jouw pistes op de kaart', 'Wat je reed licht op en de rest wordt rustig. Komt er een bij, dan zie je hem verschijnen. Aan en uit zit onder dit knopje.', '#knoppen [data-do=filter]', async () => { const was = !!F.jacht; terug = () => { if (!was && F.jacht) doe('jwlaagt'); }; if (!was) doe('jwlaagt'); doe('dicht'); x.overzicht(); }],
    ['zon', '#f08c00', 'Zon', 'Sleep over de dag en zie de schaduw van de bergen over de kaart schuiven. Bij elk restaurant staat tot hoe laat het terras zon heeft, en bij Eten kies je Nu in de zon.', '#kzon', async () => { terug = () => doe('zonuit'); doe('zonop'); x.overzicht(); await wacht(400); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) doe('zonspeel'); }],
    ['kaart', '#5e5ce6', 'Je reis', 'Je hele vakantie als verhaal, dag voor dag, met je foto\'s en een eigen zin erbij. Zet alle dagen samen op de kaart, of deel er een plaatje of filmpje van.', '.reistop', () => doe('reis'), heeftDag],
    ['piste', '#1a8f4c', 'Plan mijn dag', 'Zeg wat je leuk vindt, rustig of juist vol. Je krijgt een hele dag: pistes die passen, eten aan de piste en op tijd terug. Bevalt hij niet, tik dan op Andere dag.', '[data-do=skmaak]', () => doe('skidag')],
    ...(GB.id === 'portes-du-soleil' ? [['bus', '#0a84ff', 'Welke bus', 'Van je huis naar de lift en terug: welke bus, bij welke halte en hoe laat. Zeg een keer waar je huis is en tik op Naar huis. Dan telt de laatste bus ook mee.', '[data-do^="stap:"]', () => { terug = doe('busvoorbeeld'); }]] : []),
    ['lagen', '#1f7fd1', 'Kies hoe de pistes eruitzien', 'Sneeuwbaan, Panorama, Stroom, Avond of de gewone lijnen. Tik op een voorbeeld, de kaart erboven verandert meteen mee.', '.stijlen', () => doe('filter')],
    ['piste', '#0a6ae0', 'Zoek een piste die bij je past', 'Tik aan of typ wat je wilt, zoals lang, breed en zonder hobbels. Je ziet welke pistes passen, wat er niet bekend is, en de route erheen. Werkt ook met de microfoon.', '.wk', () => doe('wensvoorbeeld')],
    ['vlieg', '#0a84ff', 'Vlieg over de piste', 'Bekijk een piste, je route of je hele dag in 3D, alsof er een drone voor je uit vliegt. Tik op de kaart voor pauze, sleep om rond te kijken.', '.vliegop', async () => { doe('open:p:' + Math.max(0, D.pd.pistes.findIndex(p => p.naam === 'Le Linga'))); await wacht(700); document.querySelector('.vliegop')?.scrollIntoView({ block: 'center' }); }],
    ['offline', '#0a84ff', 'Dagen uit een andere app', 'Reed je met Slopes, Strava, Garmin of een Apple Watch? Kies het bestand en de dag staat in Mijn dag. Hield je zelf ook bij, dan vult hij alleen de gaten.', '[data-do=invoerkies]', () => doe('invoer')],
    ['val', '#c2410c', 'Hoe vaak viel je', 'Mijn dag telt je vallen. Klopt er een niet, tik dan op Geen val. Er is ook een alarm na een harde val, dat zet je zelf aan. Het belt nooit zelf 112.', '#dagval .groep', async () => { await dagje(); await wacht(900); const e = document.querySelector('#dagval'); e?.querySelector('details')?.setAttribute('open', ''); e?.scrollIntoView({ block: 'center' }); }, heeftDag],
    ['groep', '#5e5ce6', 'Groep', 'Zie op de kaart waar iedereen is en wie de meeste hoogtemeters maakt. Inloggen is alleen je naam aantikken.', '#groepknop', async () => { await samen('groep'); await wacht(300); x.overzicht(); }],
    ['punt', '#c2410c', 'Afspreken', 'De kaart zoekt een plek waar iedereen snel kan zijn, om te eten of bij een lift. Stuur hem naar de groep, dan ziet iedereen op de kaart hoe laat en hoe ver het is.', '[data-do^="afsoort:"], [data-do^="afkies:"]', () => samen('spreekaf'), inGroep],
    ['bel', '#ff3b30', 'Meldingen', APP ? 'Je telefoon trilt bij een nieuwe afspraak of een harde val van iemand uit je groep, zolang Mijn dag loopt en je je plek deelt.' : 'Je telefoon trilt als iemand uit je groep wil afspreken, ook als de kaart dicht is. Je zet ze zelf aan bij Groep.', '#meldblok', async () => { await samen('groep'); await wacht(500); document.querySelector('#meldblok')?.scrollIntoView({ block: 'center' }); }, () => inGroep() && (!G.sleutel || hoe() !== 'niets')],
    ['beker', '#e0a100', 'Dag van de groep', 'Ieders topsnelheid, gemiddelde en hoogtemeters naast elkaar, en wie wat won. Met een plaatje of filmpje van de hele groep.', '.gdtab', () => samen('gdag'), inGroep],
    ['sneeuw', '#2f8fd8', 'Hoe ligt de piste erbij', 'Open een piste: je ziet wat voor piste het is en een schatting van de sneeuw. Zeg zelf Goed, Hobbelig of IJzig, dan ziet de groep dat.', '.sn-k', async () => { doe('open:p:' + Math.max(0, D.pd.pistes.findIndex(p => p.naam === 'Le Linga'))); await wacht(500); document.querySelector('.sn-k')?.scrollIntoView({ block: 'center' }); }],
    ['camera', '#e0457b', 'Foto en filmpje van je dag', 'Alle paden die je reed op de kaart, met je cijfers en een eigen foto. Als plaatje of als filmpje van 15 seconden om te delen.', '.ddbeeld', async () => { await dagje(); await wacht(600); if (S.speelMag?.()) doe('dagdeel'); }, heeftDag],
    ['mic', '#0a84ff', 'Zeg waar je heen wilt', 'Tik op de grote microfoon en zeg bijvoorbeeld: breng me naar Linga, waar is de dichtstbijzijnde wc, of naar huis.', '#kpraat', () => { doe('dicht'); x.overzicht(); }, () => !!$('#kpraat')],
    ['maan', '#30415f', 'Donkere kaart', 'De hele app en de kaart in het donker. Kies zelf, of laat hem meegaan met je telefoon. Zit onder dit knopje.', '#knoppen [data-do=filter]', () => { const was = themaKeuze(); terug = () => kiesThema(was); doe('dicht'); kiesThema('donker'); x.overzicht(); }],
    ['plan', '#0071e3', 'Dagplan', 'Kies je stops voor morgen. Je ziet welke bus, lift en piste je neemt, hoe laat je waar bent en of je de laatste lift haalt. Tik op een stop om hem te wijzigen.', '[data-do="tab:route"]', () => x.link(voorbeeld())],
    ['deel', '#ac39c9', 'Eigen groep maken', 'Iedereen kan nu een groep maken. Je krijgt een link en een QR-code om rond te sturen.', '#groepknop', () => doe('groepnieuw')],
    ['dag', '#2a9d4a', 'Mijn dag', 'Heeft nu een eigen tab. Met een grafiek van je dag en hoeveel tijd je op de piste, in de lift en in pauze was.', '#tabdag', dagje],
    ['speel', '#a957d6', 'Speel je dag af', 'Kijk je hele dag terug op de kaart. Paars is waar je reed, donkerder is harder. Met Deel maak je er een plaatje van.', '#speler', async () => { await dagje(); await wacht(500); if (S.speelMag?.()) doe('speel'); }, heeftDag],
    ['dag', '#1f9d4d', 'Alle dagen', 'Je hele week bij elkaar, met een grafiek en een kopie om te bewaren.', null, () => doe('dagen'), heeftDag],
    ['huis', '#ef7d00', 'Naar huis', 'Zeg een keer waar je slaapt. Daarna plan je met een tik de weg terug, en zie je hoe laat je uiterlijk weg moet.', '[data-do=huis].opt, [data-do="kies:thuis"]', () => doe('rt:route')],
    ...(GB.satelliet ? [['web', '#1f9fd1', 'Satelliet', 'Luchtfoto onder de pistes, zodat je beter ziet waar je bent. Aan en uit zit onder dit knopje.', '#knoppen [data-do=filter]', async () => { const was = !!F.sat; terug = () => { if (!was) doe('satstil:0'); }; doe('dicht'); await doe('satstil:1'); x.map.easeTo({ center: GB.foto_kijk, zoom: 13.5, duration: 900 }); }]] : []),
    ['ster', '#e0a100', 'Bewaren', 'Bewaar een piste, lift of restaurant. Die staat daarna bovenaan als je zoekt.', '[data-do^="ster:"]', () => doe('open:p:' + Math.max(0, D.pd.pistes.findIndex(p => p.naam === 'Le Linga')))],
    ...(GEBIEDEN.length > 1 ? [['berg', '#7d6b5d', 'Andere skigebieden', 'De kaart werkt nu ook in ' + GEBIEDEN.filter(g => g.id !== GB.id).map(g => g.naam).join(' en ') + '. Je favorieten en dagen blijven per gebied apart.', '[data-do^="gebied:"]', () => doe('gebieden')]] : []),
    ['sneeuw', '#0a84ff', 'Sneeuw en weer', 'Zit nu in de tab Open, samen met de webcams.', '[data-do="tab:open"]', () => doe('os:sneeuw')],
  ];
  // wat al in de app zat die iedereen nu heeft: nog wel in de lijst, niet meer in de rondleiding
  const EERDER = ['Donkere kaart', 'Dagplan', 'Mijn dag', 'Speel je dag af', 'Alle dagen', 'Naar huis', 'Satelliet', 'Bewaren', 'Sneeuw en weer'], al = q => EERDER.includes(q[2]);
  let L = ALLES, N = L.length; const vers = () => { const l = ALLES.filter(q => !q[6] || q[6]()); L = [...l.filter(q => !al(q)), ...l.filter(al)]; N = l.filter(q => !al(q)).length; };
  // het blad staat half open, dus wat je moet zien kan eronder zitten: schuif het tot net onder de kop of boven de tabbalk
  const inBeeld = e => { const h = document.querySelector('#inhoud'); if (!e || !h) return; const r = e.getBoundingClientRect(), boven = h.getBoundingClientRect().top + 8, onder = Math.min(innerHeight, document.querySelector('#balk')?.getBoundingClientRect().top || innerHeight) - 12; let n = r.bottom - onder; if (n <= 0) return;
    if (r.height > onder - boven) { if (r.top < (boven + onder) / 2) return; n = r.top - boven; } // past niet helemaal: laat hem staan als het begin al in beeld is
    const naar = h.scrollTop + n; if (h.firstElementChild) h.firstElementChild.style.minHeight = Math.ceil(h.clientHeight + naar) + 'px'; h.scrollTo({ top: naar, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }; // het blad staat half buiten beeld: zonder die hoogte valt er niets te schuiven
  const weg = () => { document.querySelectorAll('.wijs').forEach(e => e.classList.remove('wijs')); };
  const opruim = () => { weg(); S.speelStop?.(true); terug?.(); terug = null; };
  let loopt = null; // wat een stap opent: tik je snel door, dan wacht de volgende daarop, anders komt het blad van de vorige er nog overheen
  async function stap(n) {
    opruim(); const oud = n >= N && i !== N - 1; if (n < 0 || n >= L.length || n >= N && !oud) return stop(true); i = n; if (!n) x.dagInhaal().catch(() => {}); /* dan staan je pistes er al bij de volgende stap */ const [, , t, u, waar, actie] = L[n];
    el.innerHTML = `<div class="tk"><small>${oud ? 'Zat er al in' : `Nieuw, ${n + 1} van ${N}`}</small><button data-do="tourstop" aria-label="Rondleiding stoppen">${icoon('sluit')}</button></div><b>${t}</b><p>${u}${!G.sleutel && window.DEMO_CODE && ['Afspreken', 'Meldingen', 'Dag van de groep'].includes(t) ? '<span id="tnaam"> Tik eerst op je naam.</span>' : ''}${t === 'Meldingen' && G.sleutel && window.DEMO_CODE && hoe() === 'niets' ? ' Op dit toestel kan het hier niet.' : ''}</p><div class="tn"><button class="k" data-do="tour:${n - 1}" ${n && !oud ? '' : 'disabled'}>Vorige</button><button class="k hoofd" data-do="tour:${oud ? -1 : n + 1}">${!oud && n + 1 < N ? 'Volgende' : 'Klaar'}</button></div>`;
    el.hidden = false; document.body.classList.add('tourt'); doe('dicht'); if (loopt) { await Promise.race([loopt, wacht(4000)]); if (i !== n) return; opruim(); doe('dicht'); }
    const dit = loopt = (async () => actie())().catch(e => console.warn(e)); await dit; if (loopt === dit) loopt = null; await wacht(700); if (i !== n) return; if (!S.speelStop) x.zetHalf(); if (!waar) return; const l = [...new Set([...document.querySelectorAll(waar)].map(e => e.matches('.rij') && e.closest('.groep') || e.closest('.seg') || e.closest('button')?.parentElement.closest('.groep') || e))]; /* een rand om een rij valt weg in de lijst */ l.forEach(e => { if (getComputedStyle(e).borderRadius === '0px' && e.offsetWidth < innerWidth) e.style.borderRadius = '22px'; e.classList.add('wijs'); }); inBeeld(l.find(e => e.closest('#inhoud')));
  }
  function stop(klaar) { const eind = () => { opruim(); if (klaar) { doe('dicht'); x.overzicht(); toonNieuw(); } }; i = -1; el.hidden = true; document.body.classList.remove('tourt'); eind(); loopt?.then(() => { if (i < 0) eind(); }); }
  function toonNieuw() {
    vers(); const rij = ([ic, k, t, u], n) => `<button class="rij pijl" data-do="tour:${n}"><span class="bord vk" style="--k:${k}">${icoon(ic)}</span><span class="m"><b>${t}</b><small>${u.split('. ')[0].replace(/\.$/, '')}.</small></span></button>`;
    toon(`<h2>Wat is er nieuw</h2><p class="bij na">Tik op iets om het te openen.</p><div class="kn"><button class="k hoofd" data-do="tour:0">Start de rondleiding</button></div>
      <div class="groep">${L.slice(0, N).map(rij).join('')}</div>${N < L.length ? `<h3 class="kopje">Zat er al in</h3><div class="groep">${L.slice(N).map((q, n) => rij(q, n + N)).join('')}</div>` : ''}`, { id: 'nieuw', vol: true });
  }
  return { DOE: { nieuw: toonNieuw, tour: n => stap(+n), tourstop: () => stop(false) }, bezig: () => i >= 0, stop: () => stop(false) };
}
