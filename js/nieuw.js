// Handige Harry leidt je rond: elke stap opent het echte onderdeel en wijst aan waar je het vindt. Drie reeksen gebruiken dezelfde stappen: wat er nieuw is (hier), de korte ronde en de onderwerpen (harry.js).
import { APP } from './config.js';
import { dag, haal, bewaar } from './hulp.js';
import { harry, POOT, RONDE, ONDERWERPEN, KOPJES, kiesTip } from './harry.js';
import { maakNieuws } from './nieuws.js';
import { naarLink } from './plan.js';
import { G } from './groep.js';
import { hoe } from './meldingen.js';
import { themaKeuze, kiesThema, isDonker } from './thema.js';
import { GB, GEBIEDEN } from './gebied.js';
import { feedbackRij } from './feedbackscherm.js';
export const NIEUW = 33; // elke update met iets nieuws: een hoger, en hieronder een blokje uit(nummer, [...]) erbij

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
  const linga = async s => { doe('open:p:' + piste().id); await wacht(500); document.querySelector(s)?.scrollIntoView({ block: 'center' }); };
  // elk onderdeel weet in welke update het kwam. De laatste update staat voorop en daarbinnen het belangrijkste eerst: in die volgorde laat Harry het zien
  const uit = (v, l) => l.map(q => Object.assign(q, { v }));
  const ALLES = [...uit(33, [
    ['klok', '#e0a100', 'Je tijd per piste', 'Rijd je een piste van boven tot onder, dan krijg je een tijd, ook per stuk. Was je sneller dan ooit, dan staat er PR. Je vorige dagen tellen mee. Kijk bij Mijn dag.', ['[data-do="tijden"]', '.tegels', '[data-do^="dagaan:"]'], dagje],
  ]), ...uit(32, [
    ['let', '#e08600', 'Mijn dag blijft lopen', 'Sluit je telefoon de app, dan gaat hij meestal vanzelf verder en zegt wat er mist. Tik bij Mijn dag op Laat Mijn dag doorlopen, dan gebeurt het minder.', '[data-do="achter"], [data-do^="dagaan:"]', () => doe('tab:dag'), () => APP && !!window.PistekaartApp?.spoorGat],
  ]), ...uit(31, [
    ['groep', '#0071e3', 'Waar reed iedereen', 'De hele groep op de kaart, elk in een eigen kleur. Tik op een naam voor alleen die lijn. Je vindt het bij Groep, en je kunt het delen als plaatje of filmpje.', '.gdwie, [data-do^="gdkaart"]', () => samen('gdkaart'), inGroep],
  ]), ...uit(30, [
    ['rij', '#c8102e', 'Drukte bij de liften', 'Op de kaart staat hoe lang de rij bij een lift ongeveer is. Een rand van streepjes is een verwachting. Je route rekent ermee, en bij Meer staat waar het rustig is.', '[data-do^="open:l:"] .rijr, [data-do="rijlaagd"]', () => doe('drukte'), () => x.kan('drukte')],
  ]), ...uit(29, [
    ['meer', '#0071e3', 'Nieuwe knoppen onderin', 'Groep staat nu onderin. Open en Eten vind je bij Meer, naast het weer, de webcams en de bus. Daar zitten ook de instellingen.', '#tabmeer, #tabgroep', () => doe('meer')],
  ]), ...uit(28, [
    ['klok', '#ff3b30', 'Je tijd in de rij', 'Mijn dag telt op hoe lang je bij de liften stond, ook in een dag uit Slopes. Een rit met de bus telt niet meer als afdaling.', ['.tijdbalk', '[data-do="invoer"]'], dagje],
  ]), ...uit(27, [
    ...(GB.winterfoto ? [['berg', '#1f9fd1', 'Winterfoto', 'Echte satellietbeelden met witte bergen onder de pistes. Kies Winterfoto bij Kaartlagen. Het is niet de sneeuw van vandaag.', '#knoppen [data-do=filter]', async () => { const was = F.sat; terug = () => { if (was !== 'winter') doe('satstil:' + (was ? 1 : 0)); }; doe('dicht'); await doe('satstil:winter'); x.map.easeTo({ center: GB.foto_kijk, zoom: 13, duration: 900 }); }]] : []),
    ['piste', '#0a6ae0', 'Pistes nagelopen', 'Er kloppen meer namen, kleuren en lengtes. Een dunne, bleke piste meldt het station niet. Wat elke lijn betekent staat bij Kaartlagen.', ['.lijnen', '.stijlen'], () => doe('filter')],
    ['wijs', '#5e5ce6', 'Geef je feedback', 'Werkt er iets niet of heb je een idee? Schrijf het op en tik in de app aan wat je bedoelt. Er gaat een plaatje mee, zonder je plek of je thuis. Een foto kan ook.', '.fb-twee', () => doe('feedback'), () => x.kan('feedback')],
  ]), ...uit(26, [
    ['klok', '#ef7d00', 'Lange rij bij de lift?', 'Tik op een lift en zet hoe lang je in de rij stond. Je route rekent er dan mee. Mijn dag meet nu ook een rij van drie kwartier.', '[data-do^="rijzet:"]', () => doe('liftvoorbeeld'), () => x.kan('liftvoorbeeld')],
    ['berg', '#0071e3', 'Witte kaart in het donker', 'Is de app donker, dan kan de kaart nu toch wit. Zet Witte kaart aan bij Kaartlagen.', '[data-do="witkaart"]', () => doe('filter'), () => isDonker() && !F.sat],
  ]), ...uit(25, [
    ['helpdesk', '#0071e3', 'Vraag het Harry', 'Tik op het vraagteken en stel je vraag over de app, getypt of ingesproken. Hij antwoordt ook zonder internet en laat zien waar het zit.', '#hdveld', () => doe('helpdesk:rond'), () => x.kan('helpdesk')],
  ]), ...uit(24, [
    ['zonwolk', '#1f7fd1', 'Al het weer bij elkaar', 'Op de kaart staat hoe koud het is. Tik erop voor het weer per uur en per dag, de zon, de mist, de sneeuw en de webcams.', '.weer, .wr-k', () => doe('weer'), () => x.kan('weer')],
    ['tandwiel', '#8e8e93', 'Alle instellingen', 'Licht of donker, grotere letters en updates staan bij elkaar. Je vindt ze bij Meer, onder Instellingen.', '#inhoud [data-do^="thema:"]', () => doe('instellingen'), () => x.kan('instellingen')],
    ['zoek', '#1a8f4c', 'Zoek wat je nodig hebt', 'Typ bijvoorbeeld wc, naar huis, bustijden of webcams in de zoekbalk en tik erop. Zeggen tegen de microfoon werkt ook.', '#zoekknop', () => { doe('dicht'); x.overzicht(); }],
  ]), ...uit(23, [
    ['uitzicht', '#0a84ff', 'Kijk waar je heen moet', 'Hou je telefoon omhoog: een pijl en een lijn over de berg wijzen je naar de piste. Wijst hij ernaast, sleep het beeld dan goed. Sta stil als je kijkt.', '[data-do^="kijk:"]', () => linga('[data-do^="kijk:"]'), () => S.binnen !== false],
    ['ster', '#e0a100', 'Geef pistes sterren', 'Was het een slechte piste, geef hem dan 1 ster of sla hem over. De route gaat er dan omheen. Je beste en slechtste staan bij Open.', '[data-do^="sterzet:"]', () => linga('[data-do^="sterzet:"]')],
    ['rondje', '#1a8f4c', 'Beste rondjes', 'Welke lift geeft de meeste piste voor je tijd in de lift en de rij? De beste staat bovenaan. Tik erop om hem op de kaart te zien.', '[data-do^="rondje:"]', () => doe('rondjes')],
    ...(GB.cams ? [['camera', '#0a84ff', 'Webcams op de kaart', 'Tik op een camera en kijk zelf hoe het er boven bij ligt. Bij een paar staat hoeveel mensen er in beeld waren, met de tijd erbij.', '[data-do^="cam:"]', () => doe('weer')]] : []),
  ]), ...uit(22, [ // en alles van daarvoor
    ...(GB.id === 'portes-du-soleil' ? [['route', '#1a8f4c', 'Je route valt op', 'De rest van de kaart wordt rustig. Bus, lift, piste en lopen hebben elk een eigen lijn, en bij elke nieuwe stap krijg je een berichtje.', '.totaal', () => { terug = doe('busvoorbeeld'); }],
    ['klok', '#007c89', 'Alle bustijden', 'Tik op een buslijn of halte en zie hoe laat de bus gaat, vandaag of morgen. Werkt ook zonder internet.', '[data-do^="buslijn:"]', () => doe('buslijnen')]] : []),
    ['camera', '#c2410c', 'Foto\'s op de piste', 'Kies foto\'s of filmpjes van je telefoon, GoPro of 360-camera. Je ziet op welke piste je ze maakte.', '[data-do=fotokies]', () => doe('fotos')],
    ['zonwolk', '#1f7fd1', 'Vandaag', 'Hoe wordt de dag: het weer, wat er open is, je bus, je plan en hoe laat je terug moet. Tik linksboven op Vandaag. ’s Ochtends gaat hij een keer vanzelf open, en na 17:00 gaat hij over morgen.', '.vd-c', () => doe('vandaag')],
    ['vink', '#e0a100', 'Jouw pistes', 'Verzamel ze allemaal. Je ziet per station hoeveel je er al reed en welke je nog mist, haalt prestaties en vergelijkt met je groep. Met Rijd wat je nog niet had krijg je er een dag voor.', '.jw-top', () => doe('jacht')],
    ['lagen', '#e0a100', 'Jouw pistes op de kaart', 'Wat je reed licht op en de rest wordt rustig. Komt er een bij, dan zie je hem verschijnen. Aan en uit zit onder dit knopje.', '#knoppen [data-do=filter]', async () => { const was = !!F.jacht; terug = () => { if (!was && F.jacht) doe('jwlaagt'); }; if (!was) doe('jwlaagt'); doe('dicht'); x.overzicht(); }],
    ['zon', '#f08c00', 'Zon', 'Sleep over de dag en zie de schaduw van de bergen over de kaart schuiven. Bij elk restaurant staat tot hoe laat het terras zon heeft, en bij Eten kies je Nu in de zon. Je vindt het bij Weer.', '#zonpaneel .zb', async () => { terug = () => doe('zonuit'); doe('zonop'); x.overzicht(); await wacht(400); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) doe('zonspeel'); }],
    ['mist', '#6b7688', 'Zicht en mist', 'Grijs op de kaart is waar je waarschijnlijk in de wolken zit. Sleep over de uren, tik op Per gebied voor de zin per plek, en kijk op de webcam of het klopt. Het is een verwachting. Je vindt het bij Weer.', '.mvl', async () => { terug = () => doe('mistuit'); doe('mistop'); x.overzicht(); }],
    ['kaart', '#5e5ce6', 'Je reis', 'Je hele vakantie als verhaal, dag voor dag, met je foto\'s en een eigen zin erbij. Zet alle dagen samen op de kaart, of deel er een plaatje of filmpje van.', '.reistop', () => doe('reis'), heeftDag],
    ['piste', '#1a8f4c', 'Plan mijn dag', 'Zeg wat je leuk vindt, rustig of juist vol. Je krijgt een hele dag: pistes die passen, eten aan de piste en op tijd terug. Bevalt hij niet, tik dan op Andere dag.', '[data-do=skmaak]', () => doe('skidag')],
    ...(GB.id === 'portes-du-soleil' ? [['bus', '#0a84ff', 'Welke bus', 'Van je huis naar de lift en terug: welke bus, bij welke halte en hoe laat. Zeg een keer waar je huis is en tik op Naar huis. Dan telt de laatste bus ook mee.', '[data-do^="stap:"]', () => { terug = doe('busvoorbeeld'); }]] : []),
    ['lagen', '#1f7fd1', 'Kies hoe de pistes eruitzien', 'Sneeuwbaan, Panorama, Stroom, Avond of de gewone lijnen. Tik op een voorbeeld, de kaart erboven verandert meteen mee.', '.stijlen', () => doe('filter')],
    ['piste', '#0a6ae0', 'Zoek een piste die bij je past', 'Tik aan of typ wat je wilt, zoals lang, breed en zonder hobbels. Je ziet welke pistes passen, wat er niet bekend is, en de route erheen. Werkt ook met de microfoon.', '.wk', () => doe('wensvoorbeeld')],
    ['vlieg', '#0a84ff', 'Vlieg over de piste', 'Bekijk een piste, je route of je hele dag in 3D, alsof er een drone voor je uit vliegt. Tik op de kaart voor pauze, sleep om rond te kijken.', '.vliegop', async () => { doe('open:p:' + Math.max(0, D.pd.pistes.findIndex(p => p.naam === 'Le Linga'))); await wacht(700); document.querySelector('.vliegop')?.scrollIntoView({ block: 'center' }); }],
    ['offline', '#0a84ff', 'Dagen uit een andere app', 'Reed je met Slopes, Strava, Garmin of een Apple Watch? Kies het bestand en de dag staat in Mijn dag. Hield je zelf ook bij, dan vult hij alleen de gaten en zie je de cijfers naast elkaar.', '[data-do=invoerkies]', () => doe('invoer')],
    ['val', '#c2410c', 'Hoe vaak viel je', 'Mijn dag telt je vallen. Sleep het blad omlaag en tik op een val op de kaart: je ziet hoe laat, op welke piste en hoe hard. Klopt er een niet, tik dan op Geen val. Er is ook een alarm na een harde val, dat zet je zelf aan. Het belt nooit zelf 112.', '#dagval .groep', async () => { await dagje(); await wacht(900); const e = document.querySelector('#dagval'); e?.querySelector('details')?.setAttribute('open', ''); e?.scrollIntoView({ block: 'center' }); }, heeftDag],
    ['groep', '#5e5ce6', 'Groep', 'Zie op de kaart waar iedereen is en wie de meeste hoogtemeters maakt. Inloggen is alleen je naam aantikken.', '#tabgroep', async () => { await samen('groep'); await wacht(300); x.overzicht(); }],
    ['punt', '#c2410c', 'Afspreken', 'De kaart zoekt een plek waar iedereen snel kan zijn, om te eten of bij een lift. Stuur hem naar de groep, dan ziet iedereen op de kaart hoe laat en hoe ver het is.', '[data-do^="afsoort:"], [data-do^="afkies:"]', () => samen('spreekaf'), inGroep],
    ['bel', '#ff3b30', 'Meldingen', APP ? 'Je telefoon trilt bij een nieuwe afspraak of een harde val van iemand uit je groep, zolang Mijn dag loopt en je je plek deelt.' : 'Je telefoon trilt als iemand uit je groep wil afspreken, ook als de kaart dicht is. Je zet ze zelf aan bij Groep.', '#meldblok', async () => { await samen('groep'); await wacht(500); document.querySelector('#meldblok')?.scrollIntoView({ block: 'center' }); }, () => inGroep() && (!G.sleutel || hoe() !== 'niets')],
    ['beker', '#e0a100', 'Dag van de groep', 'Ieders topsnelheid, gemiddelde en hoogtemeters naast elkaar, en wie wat won. Met een plaatje of filmpje van de hele groep.', '.gdtab', () => samen('gdag'), inGroep],
    ['sneeuw', '#2f8fd8', 'Hoe ligt de piste erbij', 'Open een piste: je ziet wat voor piste het is en een schatting van de sneeuw. Zeg zelf Goed, Hobbelig of IJzig, dan ziet de groep dat.', '.sn-k', async () => { doe('open:p:' + Math.max(0, D.pd.pistes.findIndex(p => p.naam === 'Le Linga'))); await wacht(500); document.querySelector('.sn-k')?.scrollIntoView({ block: 'center' }); }],
    ['camera', '#e0457b', 'Foto en filmpje van je dag', 'Alle paden die je reed op de kaart, met je cijfers en een eigen foto. Als plaatje of als filmpje van 15 seconden om te delen.', '.ddbeeld', async () => { await dagje(); await wacht(600); if (S.speelMag?.()) doe('dagdeel'); }, heeftDag],
    ['mic', '#0a84ff', 'Zeg waar je heen wilt', 'Tik op de grote microfoon en zeg bijvoorbeeld: breng me naar Linga, waar is de dichtstbijzijnde wc, of naar huis.', '#kpraat', () => { doe('dicht'); x.overzicht(); }, () => !!$('#kpraat')],
    ['maan', '#30415f', 'Donkere kaart', 'De hele app en de kaart in het donker. Kies zelf, of laat hem meegaan met je telefoon. Je vindt het bij Meer, onder Instellingen.', '#tabmeer', () => { const was = themaKeuze(); terug = () => kiesThema(was); doe('dicht'); kiesThema('donker'); x.overzicht(); }],
    ['plan', '#0071e3', 'Dagplan', 'Kies je stops voor morgen. Je ziet welke bus, lift en piste je neemt, hoe laat je waar bent en of je de laatste lift haalt. Tik op een stop om hem te wijzigen.', '[data-do="tab:route"]', () => x.link(voorbeeld())],
    ['deel', '#ac39c9', 'Eigen groep maken', 'Iedereen kan nu een groep maken. Je krijgt een link en een QR-code om rond te sturen.', '#tabgroep', () => doe('groepnieuw')],
    ['dag', '#2a9d4a', 'Mijn dag', 'Heeft nu een eigen tab. Met een grafiek van je dag en hoeveel tijd je op de piste, in de lift en in pauze was.', '#tabdag', dagje],
    ['speel', '#a957d6', 'Speel je dag af', 'Kijk je hele dag terug op de kaart. Paars is waar je reed, donkerder is harder. Met Deel maak je er een plaatje van.', '#speler', async () => { await dagje(); await wacht(500); if (S.speelMag?.()) doe('speel'); }, heeftDag],
    ['dag', '#1f9d4d', 'Alle dagen', 'Je hele week bij elkaar, met een grafiek en een kopie om te bewaren.', null, () => doe('dagen'), heeftDag],
    ['huis', '#ef7d00', 'Naar huis', 'Zeg een keer waar je slaapt. Daarna plan je met een tik de weg terug, en zie je hoe laat je uiterlijk weg moet.', '[data-do=huis].opt, [data-do="kies:thuis"]', () => doe('rt:route')],
    ...(GB.satelliet ? [['web', '#1f9fd1', 'Satelliet', 'Luchtfoto onder de pistes, zodat je beter ziet waar je bent. Aan en uit zit onder dit knopje.', '#knoppen [data-do=filter]', async () => { const was = F.sat; terug = () => { if (was !== true) doe('satstil:' + (was || 0)); }; doe('dicht'); await doe('satstil:1'); x.map.easeTo({ center: GB.foto_kijk, zoom: 13.5, duration: 900 }); }]] : []),
    ['bewaar', '#0071e3', 'Bewaren', 'Bewaar een piste, lift of restaurant. Die staat daarna bovenaan als je zoekt.', '[data-do^="ster:"]', () => doe('open:p:' + Math.max(0, D.pd.pistes.findIndex(p => p.naam === 'Le Linga')))],
    ...(GEBIEDEN.length > 1 ? [['berg', '#7d6b5d', 'Andere skigebieden', 'De kaart werkt nu ook in ' + GEBIEDEN.filter(g => g.id !== GB.id).map(g => g.naam).join(' en ') + '. Je favorieten en dagen blijven per gebied apart.', '[data-do^="gebied:"]', () => doe('gebieden')]] : []),
  ])];
  // wat al in de app zat die iedereen nu heeft: nog wel in de lijst, niet meer in de rondleiding
  const EERDER = ['Donkere kaart', 'Dagplan', 'Mijn dag', 'Speel je dag af', 'Alle dagen', 'Naar huis', 'Satelliet', 'Bewaren'], al = q => EERDER.includes(q[2]);
  let L = [], N = 0; const vers = () => { const l = ALLES.filter(q => !q[6] || q[6]()); L = [...l.filter(q => !al(q)), ...l.filter(al)]; N = l.filter(q => !al(q)).length; };
  // wat Harry moet weten om iets te laten zien
  const kaart = () => { doe('dicht'); x.overzicht(); }, zie = s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; }, kan = l => l.find(n => x.kan(n));
  const piste = () => { const l = D.pd.pistes; let i = l.findIndex(p => p.naam === 'Le Linga'); if (i < 0) i = l.reduce((b, p, n) => p.naam && !p.weg && ['blauw', 'rood'].includes(p.kleur) && (b < 0 || p.len > l[b].len) ? n : b, -1); i = Math.max(0, i); return { id: i, naam: l[i].naam || 'een piste' }; };
  const K = { APP, GB, S, heeftDag, inGroep: () => !!G.sleutel, dagje, samen: wat => samen(wat), piste, voorbeeld, terug: f => { terug = f; }, link: x.link, doe, kaart, overzicht: x.overzicht, wacht, zie, kan, loopt: () => x.dagLoopt() };
  // de reeks die nu loopt: s = soort (nieuw, ronde of onderwerp), l = stappen, k = onderwerp
  let reeks = null; const vorm = ([, , t, z, waar, d]) => ({ t, z, waar, doe: d }), nieuwReeks = () => { vers(); return { s: 'nieuw', l: L.map(vorm), n: N }; };
  function begin(r, n = 0) { if (i >= 0 && reeks) opruim(); reeks = r; return stap(n); }
  // het blad staat half open, dus wat je moet zien kan eronder zitten: schuif het tot net onder de kop of boven de tabbalk
  const inBeeld = e => { const h = document.querySelector('#inhoud'); if (!e || !h) return; const r = e.getBoundingClientRect(), boven = Math.max(h.getBoundingClientRect().top, smal() ? el.getBoundingClientRect().bottom : 0) + 8, onder = Math.min(innerHeight, document.querySelector('#balk')?.getBoundingClientRect().top || innerHeight) - 12;
    const n = r.height > onder - boven ? (r.top < boven || r.top > (boven + onder) / 2 ? r.top - boven : 0) /* past niet helemaal: laat hem staan als het begin al in beeld is */ : r.bottom > onder ? r.bottom - onder : Math.min(0, r.top - boven); if (Math.abs(n) < 2) return;
    const naar = Math.max(0, h.scrollTop + n); if (h.firstElementChild) h.firstElementChild.style.minHeight = Math.ceil(h.clientHeight + naar) + 'px'; h.scrollTo({ top: naar, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }; // het blad staat half buiten beeld: zonder die hoogte valt er niets te schuiven
  const poot = Object.assign(document.createElement('div'), { id: 'poot', hidden: true, innerHTML: POOT }); document.body.append(poot); let doel = null, pootT = 0, echt = [];
  // de want tikt op wat er bedoeld wordt en blijft erbij als het blad schuift. Ligt het onder het kaartje of de tabbalk, of uit beeld, dan is hij weg
  function volgPoot() {
    const q = doel?.isConnected ? doel.getBoundingClientRect() : null, k = el.getBoundingClientRect(), t = document.querySelector('#balk').getBoundingClientRect().top; if (!q || !q.width) { poot.hidden = true; return; }
    const px = q.left + (q.width < 80 ? q.width * .55 : Math.min(q.width * .72, q.width - 14)), py = q.top + Math.min(q.height * .62, 40), onder = py > innerHeight - 74 || !!doel.closest('#balk'), y = onder ? q.top + 8 : py, bedekt = px > k.left && px < k.right && y > k.top - 6 && y < k.bottom + (onder ? 40 : 0);
    poot.hidden = bedekt || y < 0 || y > innerHeight || !doel.closest('#balk') && y > t && smal(); poot.classList.toggle('om', onder); poot.style.transform = `translate(${Math.round(Math.min(px, innerWidth - 40))}px,${Math.round(y)}px)`;
  }
  const smal = () => !matchMedia('(min-width: 820px), (min-width: 600px) and (max-height: 500px)').matches;
  // licht op wat bij de stap hoort. Staat er een rij keuzes in `waar`, dan telt de eerste die er is
  const zoekDoel = s => { for (const w of [s.waar].flat()) { const l = [...document.querySelectorAll(w)].filter(e => e.getClientRects().length); if (l.length) return l; } return []; };
  function wijsAan(s) {
    echt = zoekDoel(s); const l = [...new Set(echt.map(e => e.matches('.rij') && e.closest('.groep') || e.closest('.seg') || e.closest('button')?.parentElement.closest('.groep') || e))]; /* een rand om een rij valt weg in de lijst */
    l.forEach(e => { if (getComputedStyle(e).borderRadius === '0px' && e.offsetWidth < innerWidth) e.style.borderRadius = '22px'; e.classList.add('wijs'); }); doel = echt.sort((a, b) => !!b.closest('#inhoud') - !!a.closest('#inhoud'))[0] || null; return l;
  }
  // Harry wijst naar wat er oplicht. Zou zijn kaartje eroverheen liggen, dan gaat het naar beneden
  function richt(l, s) {
    clearInterval(pootT); el.classList.remove('onder'); pootT = setInterval(() => { if (!doel?.isConnected) wijsAan(s); volgPoot(); }, 120); /* een blad dat zichzelf ververst, wijst hij opnieuw aan */ if (!doel) return;
    const over = e => { const k = el.getBoundingClientRect(), q = e.getBoundingClientRect(); return q.top < k.bottom - 4 && q.bottom > k.top + 4 && q.left < k.right && q.right > k.left; };
    if (doel.closest('#boven')) { document.body.classList.add('tourboven'); if (over(doel)) el.style.setProperty('--tb', Math.round(doel.getBoundingClientRect().bottom + 12) + 'px'); /* een knopje onder de zoekbalk: het kaartje komt daar weer onder */ } /* op een kleine telefoon ligt het kaartje over de zoekbalk: nu niet */ else if (over(doel)) { const vrij = echt.find(e => !over(e)); if (vrij) doel = vrij; else if (!doel.closest('#inhoud') && smal()) { el.classList.add('onder'); if (over(doel)) el.classList.remove('onder'); } }
    if ((s.h || 'wijst') === 'wijst') { const a = el.querySelector('.harry')?.getBoundingClientRect(), q = doel.getBoundingClientRect(); if (a) { const hoek = Math.atan2(q.top + Math.min(q.height / 2, 40) - a.top - a.height * .75, q.left + q.width * .6 - a.right) * 180 / Math.PI; el.querySelector('.hf').innerHTML = harry('wijst', Math.round(hoek / 15) * 15); } }
    volgPoot();
  }
  const weg = () => { document.querySelectorAll('.wijs').forEach(e => e.classList.remove('wijs')); doel = null; clearInterval(pootT); poot.hidden = true; document.body.classList.remove('tourboven'); el.style.removeProperty('--tb'); };
  const opruim = () => { weg(); S.speelStop?.(true); terug?.(); terug = null; };
  let loopt = null; // wat een stap opent: tik je snel door, dan wacht de volgende daarop, anders komt het blad van de vorige er nog overheen
  const zegt = v => typeof v === 'function' ? v() : v;
  function kaartje(n, s) {
    const r = reeks, nw = r.s === 'nieuw', oud = nw && n >= r.n, m = nw ? r.n : r.l.length, waar = nw ? oud ? 'Zat er al in' : `Nieuw, ${n + 1} van ${m}` : `${r.s === 'ronde' ? 'Handige Harry' : r.t}${m > 1 ? `, ${n + 1} van ${m}` : ''}`, verder = !oud && n + 1 < m;
    const links = n && !oud ? [`tstap:${n - 1}`, 'Vorige'] : r.s === 'ronde' ? ['tourstop', 'Overslaan'] : r.s === 'onderwerp' ? [r.terug || 'harry', 'Terug'] : ['', 'Vorige'], t = zegt(s.t), extra = !G.sleutel && window.DEMO_CODE && ['Afspreken', 'Meldingen', 'Dag van de groep'].includes(t) ? '<span id="tnaam"> Tik eerst op je naam.</span>' : t === 'Meldingen' && G.sleutel && window.DEMO_CODE && hoe() === 'niets' ? ' Op dit toestel kan het hier niet.' : '';
    el.innerHTML = `<div class="tk"><span class="hf">${harry(s.h || 'wijst')}</span><div><small>${waar}</small><b>${t}</b></div><button data-do="tourstop" aria-label="Rondleiding stoppen">${icoon('sluit')}</button></div><p>${zegt(s.z)}${extra}</p><div class="tn"><button class="k" data-do="${links[0]}" ${links[0] ? '' : 'disabled'}>${links[1]}</button><button class="k hoofd" data-do="tstap:${oud ? -1 : n + 1}">${verder ? 'Volgende' : 'Klaar'}</button></div>`;
  }
  async function stap(n) {
    const r = reeks; if (!r) return; opruim(); const nw = r.s === 'nieuw', oud = nw && n >= r.n && i !== r.n - 1; if (n < 0 || n >= r.l.length || nw && n >= r.n && !oud) return stop(true); const toets = el.hidden || el.contains(document.activeElement); i = n; if (!n) x.dagInhaal().catch(() => {}); /* dan staan je pistes er al bij de volgende stap */ const s = r.l[n]; $('#melding').hidden = true;
    el.classList.remove('onder'); kaartje(n, s); el.hidden = false; document.body.classList.add('tourt'); if (toets) el.querySelector('.hoofd').focus({ preventScroll: true }); /* wie met toetsen of een schermlezer werkt, blijft op het kaartje */ doe('dicht'); const hier = () => i === n && reeks === r; if (loopt) { await Promise.race([loopt, wacht(4000)]); if (!hier()) return; opruim(); doe('dicht'); }
    const dit = loopt = (async () => s.doe())().catch(e => console.warn(e)); await dit; if (loopt === dit) loopt = null; await wacht(700); if (!hier()) return; if (!S.speelStop) x.zetHalf(); if (typeof s.z === 'function') { const p = el.querySelector('p'), z = zegt(s.z); if (p.innerHTML !== z) p.innerHTML = z; } /* nu het openstaat weet hij pas wat er te zien is */ if (!s.waar) return; const l = wijsAan(s); inBeeld(l.find(e => e.closest('#inhoud'))); richt(l, s);
  }
  // klaar: na wat er nieuw is terug naar die lijst, na de korte ronde naar de kaart, en na een onderwerp blijft open wat Harry liet zien, zodat je zelf verder kunt
  function stop(klaar, daarna) {
    const r = reeks, s = r?.l[i], eind = () => { opruim(); if (daarna) return daarna(); if (r?.kort) { if (klaar) { x.dagLoopt() ? doe('tab:dag') : doe('dicht'); x.map.easeTo({ ...r.kort, duration: 800 }); /* de kaart weer zoals hij stond */ zeg('Dat was het nieuws.', 'Hele lijst', () => toonNieuw(), 6000); } return; } if (r?.s === 'onderwerp') return s?.na?.(); if (r?.s === 'ronde') return klaar ? kaart() : doe('dicht'); if (klaar) { kaart(); toonNieuw(); } };
    i = -1; el.hidden = true; document.body.classList.remove('tourt'); eind(); loopt?.then(() => { if (i < 0) eind(); });
  }
  // alleen wat er sinds jouw vorige versie bij kwam
  const laatNieuw = l => { nieuws.gekeken(); if (l.length) begin({ s: 'nieuw', l: l.map(vorm), n: l.length, kort: { center: x.map.getCenter(), zoom: x.map.getZoom() } }); };
  const nieuws = maakNieuws({ x, nu: NIEUW, alle: () => { vers(); return L.slice(0, N); }, laat: laatNieuw, lijstOpen: () => toonNieuw() });
  function toonNieuw() {
    reeks = null; nieuws.gekeken(); vers(); const k = nieuws.nieuw().length; const rij = ([ic, k, t, u], n) => `<button class="rij pijl" data-do="tour:${n}"><span class="bord vk" style="--k:${k}">${icoon(ic)}</span><span class="m"><b>${t}</b><small>${u.split('. ')[0].replace(/\.$/, '')}.</small></span></button>`;
    toon(`<h2>Wat is er nieuw</h2><p class="bij na">Tik op iets om het te openen.</p><div class="kn"><button class="k hoofd" data-do="${k && !window.DEMO_CODE ? 'nwlaat' : 'tour:0'}">Start de rondleiding</button></div>
      ${k ? `<h3 class="kopje">Nieuw in deze update</h3><div class="groep">${L.slice(0, k).map(rij).join('')}</div>${k < N ? '<h3 class="kopje">Kort geleden</h3>' : ''}` : ''}${k < N ? `<div class="groep">${L.slice(k, N).map((q, n) => rij(q, n + k)).join('')}</div>` : ''}${N < L.length ? `<h3 class="kopje">Zat er al in</h3><div class="groep">${L.slice(N).map((q, n) => rij(q, n + N)).join('')}</div>` : ''}`, { id: 'nieuw', vol: true });
  }
  // Harry's eigen blad: wat wil je doen?
  const tipsAan = () => haal('harrytips', true), hoofd = () => `<span class="bord hk">${harry('zwaait')}</span>`;
  const deur = (doe_ = 'harry') => `<button class="rij pijl" data-do="${doe_}">${hoofd()}<span class="m"><b>Handige Harry</b><small>Laat zien hoe iets werkt</small></span></button>`;
  function toonHarry() {
    if (i >= 0) return stop(false, toonHarry); if (x.bladOp() === 'over') S.terug = { naam: 'Over deze kaart', doe: () => doe('over') }; const l = ONDERWERPEN(K), rij = o => `<button class="rij pijl" data-do="harrydoe:${o.k}"><span class="bord vk" style="--k:${o.c}">${icoon(o.i)}</span><span class="m"><b>${o.t}</b><small>${o.u}</small></span></button>`;
    toon(`<div class="hkop">${harry('zwaait')}<div><h2>Handige Harry</h2><p>Wat wil je doen? Ik laat het je zien.</p></div></div>
      <div class="groep"><button class="rij pijl" data-do="helpdesk:harry"><span class="bord vk" style="--k:#0a84ff">${icoon('helpdesk')}</span><span class="m"><b>Stel een vraag</b><small>Harry zoekt het antwoord, ook zonder internet</small></span></button></div>
      <div class="kn"><button class="k hoofd" data-do="harryronde">Korte ronde langs alles</button></div>
      ${Object.entries(KOPJES).map(([b, n]) => { const q = l.filter(o => o.bij === b); return q.length ? `<h3 class="kopje">${n}</h3><div class="groep">${q.map(rij).join('')}</div>` : ''; }).join('')}
      <h3 class="kopje">Verder</h3><div class="groep"><button class="rij pijl" data-do="nieuw"><span class="bord vk" style="--k:#0071e3">${icoon('cadeau')}</span><span class="m"><b>Wat is er nieuw</b><small>Alles wat er pas bij kwam</small></span>${nieuws.stip()}</button>${x.schakel('harrytips', tipsAan(), 'Tips van Harry', { uitleg: 'Hoogstens een per dag, nooit terwijl je dag loopt' })}${feedbackRij()}</div>`, { id: 'harry', vol: true });
  }
  // het welkom voor wie de kaart voor het eerst opent
  const welkom = () => `<div class="hwel"><div class="hballon"><b>Hoi, ik ben Handige Harry</b><p>Zal ik je laten zien wat de kaart kan? Het zijn zes stapjes.</p></div>${harry('zwaait')}</div><div class="kn twee"><button class="k" data-do="dicht">Ik kijk zelf rond</button><button class="k hoofd" data-do="harryronde">Loop met me mee</button></div>`;
  const zeg = (z, knop, f, ms) => { x.melding(z, knop, f, ms); $('#melding').insertAdjacentHTML('afterbegin', `<i class="hm">${harry('zwaait')}</i>`); };
  // er gaat een blad open: heeft Harry daar een tip bij?
  let tipT = 0; function blad(id) {
    clearTimeout(tipT); if (!id || i >= 0) return; tipT = setTimeout(() => {
      if (x.bladOp() !== id || document.hidden) return; const vandaag = dag(new Date()), was = haal('harrytip', {}), t = kiesTip(id, { aan: tipsAan(), loopt: x.loopt(), bezet: i >= 0 || ['#melding', '#vraag', '#valalarm', '#noodbalk'].some(zie) || !$('#zoeker').hidden || !!S.wijs || !!S.speelStop, vandaag, eerste: haal('harrysinds', null), was, k: K }); if (!t) return;
      bewaar('harrytip', { l: [...(was.l || []), t.k], dag: vandaag }); zeg(t.z, t.naar || t.doe ? 'Laat zien' : 'Oké', () => t.doe ? doe(t.doe) : t.naar && onderwerp(t.naar), 9000);
    }, 2600);
  }
  const onderwerp = k => { const o = ONDERWERPEN(K).find(q => q.k === k); if (o) begin({ s: 'onderwerp', ...o }); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && i >= 0 && !document.querySelector('#vraag')) { e.preventDefault(); stop(false); } });
  return { DOE: { nieuw: () => { if (i >= 0) return stop(false, toonNieuw); if (x.bladOp() === 'harry') S.terug = { naam: 'Handige Harry', doe: toonHarry }; toonNieuw(); }, nwkaart: () => nieuws.toon(), nwlaat: () => laatNieuw(nieuws.nieuw()), tour: n => begin(nieuwReeks(), +n), tstap: n => stap(+n), tourstop: () => stop(false), harry: toonHarry, harrydoe: onderwerp, harryronde: () => begin({ s: 'ronde', l: RONDE(K) }), harrytips: () => { bewaar('harrytips', !tipsAan()); toonHarry(); } },
    bezig: () => i >= 0, stop: f => stop(false, f), laat: begin, K, deur, welkom, blad, zeg, nieuws, alles: ALLES };
}
