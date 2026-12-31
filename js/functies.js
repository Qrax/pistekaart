// De zoekbalk vindt ook wat de app kan: typ "webcam", "bus naar huis" of "letters groter" en de functie staat bovenaan. De microfoon gebruikt dezelfde lijst.
// Bovenin de lijst en het vinden (zonder scherm, dus te testen), onderin de regels in de zoeklijst en de snelle knoppen.
import { norm, esc } from './hulp.js';
import { icoon } from './iconen.js';

// k: naam in de code, n: wat er staat, u: een regel uitleg, i en c: teken en kleur
// w: woorden die genoeg zijn, b: woorden die erbij mogen maar niets zeggen, p: hele zinnetjes, met | ertussen
// doe: de eerste die bestaat, naar: waar op dat blad het staat (staat het daar niet, dan de volgende doe)
// als: alleen als het hier iets te bieden heeft, al: deze regel stond er al onder een andere naam, soort: zoeken op dit woord geeft al precies deze plekken
export const FUNCTIES = [
  { k: 'wc', n: 'Wc dichtbij', u: 'De dichtstbijzijnde bovenaan', i: 'wc', c: '#5e5ce6', doe: ['zoekop:wc'], soort: 'wc', w: 'wc wcs toilet toiletten toiletje plassen plasje plas pissen poepen plee restroom bathroom loo', b: 'openbaar openbare nodig hoognodig moet' },
  { k: 'huis', n: 'Naar huis', u: o => o.thuis ? 'De weg naar waar je slaapt, ook met de bus' : 'Kies eerst waar je slaapt', i: 'huis', c: '#2a9d4a', doe: ['huis'], w: 'huis thuis home hotel appartement chalet slaapplek slaapadres residentie accommodatie terugweg', b: 'bus skibus lift laatste weg route terug brengen breng snel go way back take bring', p: 'bus naar huis|naar huis|go home|bus home|weg naar huis|terug naar huis' },
  { k: 'hulp', n: 'Hulp nodig? Bel 112', u: 'Toont waar je bent, om door te geven', i: 'hulp', c: '#ff3b30', doe: [o => o.plek ? 'mijnplek' : 'stip'], w: 'hulp help 112 1414 ehbo sos nood noodgeval noodnummer alarmnummer ongeluk ongeval gewond ambulance pistedienst redding reddingsdienst emergency rescue injured accident', b: 'bellen nummer eerste nodig first aid', p: 'first aid|eerste hulp' },
  { k: 'weer', n: 'Weer', u: 'Per uur en per dag, boven en in het dorp', i: 'zonwolk', c: '#0a84ff', doe: ['weer', 'os:sneeuw'], w: 'weer weerbericht weersverwachting weervoorspelling voorspelling verwachting temperatuur graden regen regent regenen wind waait windkracht vorst koud warm weather forecast rain temperature', b: 'bericht morgen vandaag wordt week' },
  { k: 'sneeuw', n: 'Sneeuw', u: 'Hoeveel er ligt en wat er nog komt', i: 'sneeuw', c: '#1f9fd1', doe: ['weer', 'os:sneeuw'], naar: '#wrsneeuw .groep', w: 'sneeuw sneeuwt sneeuwen sneeuwhoogte sneeuwdiepte sneeuwdikte sneeuwval sneeuwkwaliteit poeder poedersneeuw powder snow snowfall lawine lawines lawinegevaar avalanche', b: 'verse vers nieuwe hoeveel hoogte cm ligt gevaar kwaliteit fresh' },
  { k: 'mist', n: 'Zicht en mist', u: 'Waar je in de wolken zit, per uur', i: 'mist', c: '#7d8794', doe: ['mistop', 'mist'], w: 'mist mistig zicht nevel wolk wolken bewolking bewolkt fog foggy clouds cloudy visibility whiteout', b: 'slecht goed waar' },
  { k: 'zon', n: 'Zon en schaduw op de kaart', u: 'Schuif door de dag en zie waar de zon schijnt', i: 'zon', c: '#f0a000', doe: ['zonop', 'zon'], al: ['zon', 'eetzon'], w: 'zon zonnetje zonnig zonnige zonneschijn schaduw zonsondergang zonsopkomst zonsopgang sun sunny sunset sunrise shadow shade', b: 'waar schijnt piste pistes' },
  { k: 'webcams', n: 'Webcams', u: 'Kijk hoe het er boven nu bij ligt', i: 'uitzicht', c: '#33425c', doe: ['weer', 'os:sneeuw'], naar: '#wrcams .groep, .cams a', als: o => o.GB.cams?.length || o.GB.webcams?.length, w: 'webcam webcams webcamera cam cams camera cameras livecam livecams livebeeld livebeelden', b: 'live beeld beelden bekijken piste pistes' },
  { k: 'druk', n: 'Drukte bij de liften', u: 'Waar je lang in de rij staat, en waar niet', i: 'rij', c: '#c8102e', doe: ['drukte'], w: 'drukte druk drukste rij rijen wachtrij wachtrijen wachttijd wachttijden wachten rustig rustige rustigst rustigste queue queues crowded crowds busy waiting lines', b: 'lift liften nu lang lange kort bij lifts line time times', p: 'hoe druk is het|hoe lang is de rij' },
  { k: 'bus', n: 'Buslijnen en bustijden', u: 'Alle lijnen, met de tijden per halte', i: 'bus', c: 'bus', doe: ['buslijnen'], al: ['buslijnen'], als: o => o.bus, w: 'bus bussen busje bustijd bustijden buslijn buslijnen skibus skibussen shuttle shuttlebus dienstregeling busrooster navette pendelbus vertrektijden timetable', b: 'tijd tijden lijn lijnen vertrek laatste eerste rooster naar huis times schedule' },
  { k: 'wens', n: 'Zoek een piste die bij je past', u: 'Bijvoorbeeld lang, breed en blauw', i: 'piste', c: '#0a6ae0', doe: ['wensblad', 'wensvoorbeeld'], al: ['wens'], w: 'piste pistes afdaling afdalingen slope slopefinder run runs aanrader aanraders suggestie suggesties pistezoeker', b: 'leuk leuke mooi mooie goed goede nieuw nieuwe fijne passende past bij welke zoeken zoek vinden kiezen kies best beste nice good find tip tips advies', p: 'wat zal ik skien|waar zal ik skien|waar is het leuk' },
  { k: 'rondjes', n: 'Beste rondjes', u: 'Meeste tijd op de piste per minuut lift', i: 'rondje', c: '#0071e3', doe: ['rondjes'], al: ['rondjes'], w: 'rondje rondjes ratio liftratio verhouding lap laps loop loops herhalen', b: 'beste best goede lift piste snowboard ski kort korte' },
  { k: 'open', n: 'Wat is er open', u: 'Alle liften en pistes, per dorp', i: 'open', c: '#2a9d4a', doe: ['os:stand', 'tab:open'], als: o => o.GB.stand, w: 'open geopend dicht gesloten openingstijden sluitingstijd sluitingstijden closed status', b: 'liften lift pistes piste nu vandaag welke hoe laat lifts', p: 'wat is er open|wat is open|welke liften zijn open|welke pistes zijn open|open lifts' },
  { k: 'eten', n: 'Eten en drinken', u: 'Restaurants en hutten, aan de piste en in het dorp', i: 'eten', c: '#ef7d00', doe: ['tab:eten'], w: 'eten drinken drankje restaurant restaurants restaurantje resto lunch lunchen lunchplek ontbijt diner honger trek dorst koffie bier biertje chocomel terras terrasje kroeg cafe berghut berghutten hut hutten bar bars apres food drink drinks restaurants snack hungry dinner beer coffee', b: 'lekker lekkers plek dichtbij goed ergens ski iets' },
  { k: 'winkel', n: 'Winkels', u: 'De dichtstbijzijnde bovenaan', i: 'winkel', c: '#d6409f', doe: ['zoekop:winkel'], soort: 'winkel', w: 'winkel winkels winkelen supermarkt supermarkten boodschappen boodschap bakker brood shop shops shopping store grocery groceries', b: 'dichtbij doen' },
  { k: 'vallen', n: 'Vallen', u: 'Hoe vaak je viel, en een alarm na een harde val', i: 'val', c: '#ff9500', doe: ['dag'], naar: '#dagval details', w: 'val vallen gevallen viel valpartij valpartijen valalarm valdetectie alarm crash crashes falls fall fell', b: 'tellen teller hard harde aantal hoe vaak count' },
  { k: 'snelheid', n: 'Topsnelheid', u: 'Staat bij Mijn dag, met de plek waar', i: 'meter', c: '#ff9500', doe: ['dag'], w: 'snelheid snelheden topsnelheid snelheidsmeter snelst snelste kmu kmh speed topspeed fastest', b: 'hoogste gemiddelde maximale max hoe hard top km u h' },
  { k: 'tijden', n: 'Je tijden en PR\'s', u: 'Je beste tijd per piste en per stuk', i: 'klok', c: '#e0a100', doe: ['tijden'], w: 'tijden pr prs record records recordtijd recordtijden stopwatch segment segmenten sectie secties rondetijd besttijd personal', b: 'tijd beste snelste piste stuk per run klok best time', p: 'tijd per piste|tijd per run|beste tijd|snelste tijd|personal record|best time' },
  { k: 'dag', n: 'Mijn dag', u: 'Afdalingen, meters en topsnelheid', i: 'dag', c: '#2a9d4a', doe: ['dag', 'tab:dag'], w: 'dag statistieken stats cijfers bijhouden opnemen meten tracken track tracker tracking recorden recording hoogtemeters logboek', b: 'vandaag start starten beginnen gereden skidag day start hoeveel afdalingen meters', p: 'mijn dag|my day|dag bijhouden|start mijn dag' },
  { k: 'vandaag', n: 'Hoe wordt de dag', u: 'Het weer, wat er open is, je bus en je plan', i: 'zonwolk', c: '#5e5ce6', doe: ['vandaag'], al: ['vandaag'], w: 'vandaag morgen today tomorrow', b: 'dag plan wat hoe wordt' },
  { k: 'fotos', n: 'Foto\'s op de piste', u: 'Je foto\'s en filmpjes op de plek waar je ze maakte', i: 'camera', c: '#0071e3', doe: ['fotos'], w: 'foto fotos film films filmpje filmpjes video videos photo photos picture pictures album', b: 'eigen maken gemaakt bekijken s' },
  { k: 'gopro', n: 'Foto\'s van je camera', u: 'GoPro, Insta360, Ricoh Theta of DJI', i: 'camera', c: '#5e5ce6', doe: ['camera'], w: 'gopro insta360 insta ricoh theta dji osmo actioncam actioncamera 360 camera cameras', b: 'foto fotos film filmpjes koppelen verbinden inladen overzetten beelden s' },
  { k: 'kijk', n: 'Kijk met je camera', u: o => o.route ? 'Een pijl wijst waar je heen moet' : 'Zie welke bergen je voor je hebt', i: 'uitzicht', c: '#0a84ff', doe: [o => o.route ? 'kijk:r' : 'kijk:om'], als: o => o.binnen !== false, w: 'kijk kijken camera ar pijl richting kompas compass bergtoppen berg bergen look', b: 'heen rond waar om heen wijzen wijs met naam namen welke' },
  { k: 'invoer', n: 'Dag inladen uit een andere app', u: 'Slopes, Strava, Garmin, Ski Tracks of Apple Watch', i: 'offline', c: '#ff6a00', doe: ['invoer'], w: 'slopes strava garmin skitracks komoot polar suunto watch applewatch smartwatch horloge gpx fit importeren import inladen invoeren', b: 'dag app apple ski tracks bestand koppelen uit andere sync', p: 'ski tracks|andere app' },
  { k: 'jacht', n: 'Jouw pistes', u: 'Wat je al reed, en wat je nog niet had', i: 'vink', c: '#2a9d4a', doe: ['jacht'], w: 'verzamelen verzamel verzameling afvinken afgevinkt jacht prijs prijzen badges procent percentage voortgang gereden collect checklist', b: 'pistes piste alle al hoeveel', p: 'jouw pistes|mijn pistes|gereden pistes|my slopes|my runs' },
  { k: 'sterren', n: 'Sterren', u: 'De beste en slechtste pistes, en wat je overslaat', i: 'ster', c: '#e0a100', doe: ['sterren'], w: 'ster sterren cijfer cijfers beoordeling beoordelingen beoordelen waardering score rating ratings rate stars review overslaan overgeslagen vermijden stremmen gestremd favoriet favorieten skip avoid', b: 'piste pistes geven beste slechtste slechte' },
  { k: 'reis', n: o => o.reis ? 'Je reis' : 'Alle dagen', u: 'Je hele vakantie bij elkaar', i: 'kaart', c: '#5e5ce6', doe: [o => o.reis ? 'reis' : 'dagen'], w: 'reis vakantie wintersport trip holiday vacation reisverslag samenvatting terugkijken terugblik recap wrapped', b: 'week hele dagen overzicht', p: 'alle dagen|hele week|all days|deze week' },
  { k: 'groep', n: 'Groep', u: o => o.groep ? 'Waar iedereen is, en jullie dag naast elkaar' : 'Zie waar je vrienden zijn', i: 'groep', c: '#ff9500', doe: ['groep'], w: 'groep groepje groepscode vriend vrienden friend friends group klassement ranglijst leaderboard locatie locatiedelen live anderen iedereen', b: 'delen deel plek mijn code uitnodigen maken waar' },
  { k: 'groepskaart', n: 'Waar reed iedereen', u: 'De groep op de kaart, elk een eigen kleur', i: 'kaart', c: '#0071e3', als: o => o.groep, doe: ['gdkaart'], w: 'waar reed iedereen groepskaart kleuren colours', b: 'groep kaart gereden vandaag' },
  { k: 'afspreken', n: 'Spreek af', u: 'Een plek waar iedereen snel kan zijn', i: 'punt', c: '#ff3b30', doe: ['spreekaf'], w: 'afspreken afspraak afspraken afspreekpunt afspreekplek ontmoeten treffen verzamelpunt verzamelplek meet meeting meetup', b: 'plek punt groep vrienden lunch waar samen', p: 'spreek af|meet up|elkaar treffen' },
  { k: 'meldingen', n: 'Meldingen', u: o => o.groep ? 'Trillen bij een afspraak of een harde val' : 'Werken zodra je in een groep zit', i: 'bel', c: '#ff3b30', doe: ['groep'], naar: '#meldblok, [data-do="meldaan"]', w: 'melding meldingen notificatie notificaties pushbericht pushberichten berichten notification notifications geluid trillen', b: 'aan uit zetten push' },
  { k: 'donker', n: 'Donker of licht', u: 'Automatisch, of zelf kiezen', i: 'maan', c: '#5e5ce6', doe: ['instellingen', 'filter'], naar: '[data-do^="thema:"]', w: 'donker donkere licht lichte dark darkmode light lightmode nacht nachtmodus nachtstand thema theme helderheid zwart wit witte', b: 'modus mode stand kaart scherm achtergrond kleur kleuren', p: 'dark mode|night mode' },
  { k: 'letters', n: 'Lettergrootte', u: 'Grotere of gewone letters', i: 'aa', c: '#8e8e93', doe: ['instellingen', 'filter'], naar: '[data-do^="letters:"]', w: 'letter letters lettertype lettergrootte tekst tekstgrootte leesbaar leesbaarheid font fontsize', b: 'groot grote groter klein kleine kleiner grootte size text maat te big bigger' },
  { k: 'satelliet', n: 'Satellietkaart', u: 'Luchtfoto of witte winterfoto onder de pistes', i: 'web', c: '#0071e3', doe: ['filter'], naar: '[data-do^="sat:"]', als: o => o.GB.satelliet, w: 'satelliet satellietkaart satellietfoto satellietbeeld luchtfoto luchtfotos satellite aerial winterfoto winterfotos sneeuwfoto', b: 'kaart beeld foto s winter witte wit' },
  { k: '3d', n: 'Kaart in 3D', u: o => o.d3 ? 'Staat aan. Tik om hem weer plat te leggen' : 'Zie de bergen omhoog komen', i: 'berg', c: '#7d6b5d', doe: ['3d'], w: '3d 3dkaart reliefkaart relief kantelen driedimensionaal terrain tilt', b: 'kaart bergen hoogte map beeld' },
  { k: 'lagen', n: 'Kaartlagen', u: 'Wat je op de kaart ziet, en hoe', i: 'lagen', c: '#0071e3', doe: ['filter'], w: 'laag lagen kaartlaag kaartlagen legenda legend filter filters layers winterkaart weergave verbergen ontwerp ontwerpen stijl pistekleuren sleeplift sleepliften vlak kleur kleuren', b: 'kaart pistes op de stukken map piste' },
  { k: 'instellingen', n: 'Instellingen', u: 'Licht of donker, letters, meldingen en updates', i: 'tandwiel', c: '#8e8e93', doe: ['instellingen', 'filter'], w: 'instelling instellingen instellen opties voorkeuren menu settings setting options preferences', b: 'app' },
  { k: 'meer', n: 'Meer', u: 'Alles wat de kaart kan, bij elkaar', i: 'meer', c: '#0071e3', doe: ['meer'], w: 'meer menu functies mogelijkheden' },
  { k: 'updates', n: 'Updates', u: 'Welke versie je hebt, en of er een nieuwe is', i: 'offline', c: '#2a9d4a', doe: ['instellingen', 'over'], naar: '#bijrij', w: 'update updates updaten bijwerken versie versienummer version upgrade upgraden', b: 'app nieuwe nieuwste laatste zoek naar kaart' },
  { k: 'nieuw', n: 'Wat is er nieuw', u: 'Rondleiding langs de nieuwe onderdelen', i: 'ster', c: '#5e5ce6', doe: ['nieuw'], w: 'nieuw nieuws nieuwtjes nieuwigheden vernieuwd veranderd changelog news', b: 'functies functie app kaart', p: 'wat is er nieuw|wat is nieuw|whats new|what s new|nieuwe functies|new features' },
  { k: 'harry', n: 'Handige Harry', u: 'Laat zien hoe iets werkt', i: 'info', c: '#ff9500', doe: ['harry'], al: ['harry'], w: 'harry uitleg help hulp handleiding tutorial rondleiding gids instructie instructies manual howto faq', b: 'handige van app hoe werkt kaart', p: 'hoe werkt dit|hoe werkt de app|hoe werkt het|wat kan de app|wat kan de kaart' },
  { k: 'feedback', n: 'Feedback geven', u: 'Zeg wat er niet werkt, of wat je mist', i: 'praatje', c: '#5e5ce6', doe: ['feedback'], w: 'feedback klacht klachten klagen bug bugs fout fouten foutje foutmelding probleem problemen storing kapot idee ideeen verbetering verbeteringen contact complaint broken report', b: 'geven app melden melding doorgeven sturen werkt niet nieuw goed', p: 'werkt niet|het werkt niet|doet het niet|not working' },
  { k: 'offline', n: 'Zonder internet', u: 'Of de kaart helemaal op je telefoon staat', i: 'offline', c: '#33425c', doe: ['over'], w: 'offline internet wifi bereik ontvangst downloaden download dataverbruik roaming netwerk', b: 'zonder geen kaart werken werkt data opslaan mobiel mobiele no without' },
  { k: 'route', n: 'Route', u: 'Van hier naar elke piste, lift of plek', i: 'route', c: '#0071e3', doe: ['rt:route', 'tab:route'], w: 'route routes navigatie navigeren navigeer routeplanner navigation directions', b: 'plannen maken naar start weg' },
  { k: 'plan', n: 'Plan een dag', u: 'Kies wat je leuk vindt, de kaart maakt je dag', i: 'plan', c: '#d6409f', doe: ['skidag', 'rt:plan'], w: 'plan plannen planning planner dagplan dagplanning programma dagprogramma itinerary', b: 'dag skidag route maken een mijn morgen vandaag day my', p: 'plan een dag|skidag maken|dag plannen' },
  { k: 'gebied', n: 'Skigebied kiezen', u: o => 'Je kijkt nu naar ' + o.GB.naam, i: 'berg', c: '#7d6b5d', doe: ['gebieden'], als: o => o.gebieden > 1, w: 'skigebied skigebieden gebied gebieden resort resorts dolomieten', b: 'ander andere wisselen kiezen veranderen' },
  { k: 'account', n: 'Kopie maken', u: 'Bewaar je dagen, of zet ze op een andere telefoon', i: 'deel', c: '#8e8e93', doe: ['dagen'], naar: '[data-do="kopie"]', w: 'kopie backup reservekopie overzetten export exporteren', b: 'maken nieuwe andere telefoon gegevens dagen' },
];

// woorden waar niemand iets mee zoekt
const VUL = new Set('de het een en of er is zijn ben ik je jij we wij me mij mijn m n ons onze jouw jullie hier daar nu even ook nog dan dat die dit deze waar hoe wat welke wanneer kan kun kunnen moet wil willen ga gaan gaat gaan laat doe zie zien toon vind vinden zoek zoeken heb hebben heeft wordt word staat zit aan in op van voor met bij te om naar tot a an the to my me i is are do does where how can show find of for at open please graag alsjeblieft'.split(' '));
const woorden = s => new Set((s || '').split(' ').filter(Boolean)), LIJST = FUNCTIES.map(f => ({ f, w: woorden(f.w), b: woorden(f.b), p: (f.p || '').split('|').filter(Boolean) }));

// een tikfout: een letter anders, te veel, te weinig of twee verwisseld. Bij lange woorden mogen het er twee zijn
export function tikfout(a, b) {
  const max = Math.min(a.length, b.length) >= 8 ? 2 : Math.min(a.length, b.length) >= 4 ? 1 : 0; if (!max || Math.abs(a.length - b.length) > max || a[0] !== b[0] && a[1] !== b[1]) return false;
  let u = [], v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) { n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) n[j] = Math.min(n[j], u[j - 2] + 1); } u = v; v = n; }
  return v[b.length] <= max;
}
// hoe goed past dit woord: 3 = het is dit woord, 2 = het begin ervan, 1 = een tikfout, 0 = niet
const past = (a, w) => { if (w.has(a)) return 3; if (a.length < 3) return 0; let r = 0; for (const q of w) { if (q.startsWith(a)) return 2; if (!r && tikfout(a, q)) r = 1; } return r; };

// welke functies passen bij wat iemand typt of zegt: [{ f, q }], q 3 = precies, 2 = nog aan het typen, 1 = een tikfout. Elk woord moet passen; een deel is niet genoeg
export function zoekFuncties(tekst) {
  const heel = norm(tekst), t = heel.split(' ').filter(Boolean); if (!heel) return [];
  const een = t.join(''), uit = LIJST.map((l, nr) => {
    let q = 0, z = 0; for (const p of l.p) if (p === heel) { q = 3; z = 1; } else if (heel.length > 4 && p.startsWith(heel)) q = Math.max(q, 2);
    if (t.length > 1 && l.w.has(een)) q = 3; // "go pro", "web cam", "ski bus"
    if (q < 3) {
      let laag = 9, raak = 0; for (const a of t) { const s = past(a, l.w); if (s === 3) { raak = Math.max(raak, 3); continue; } if (VUL.has(a) || l.b.has(a)) continue; if (s) { raak = Math.max(raak, s); laag = Math.min(laag, s); continue; } const b = past(a, l.b); if (!b) { raak = 0; break; } laag = Math.min(laag, b); }
      if (raak) q = Math.max(q, Math.min(raak, laag));
    }
    return q && { f: l.f, q, nr, z };
  }).filter(Boolean), top = Math.max(0, ...uit.map(u => u.q));
  return uit.filter(u => u.q === top).sort((a, b) => b.z - a.z || a.nr - b.nr);
}

// zo goed past een naam op de kaart bij wat er staat, op dezelfde schaal: "Zone Vidéo" is bij "zon" een 2, bij "zone" een 3
export function naamPast(naam, tekst) {
  const d = norm(naam).split(' '), t = norm(tekst).split(' ').filter(Boolean); if (!t.length) return 0; if (norm(naam).replace(/ /g, '') === t.join('')) return 3;
  return Math.min(...t.map(a => d.includes(a) ? 3 : d.some(q => q.startsWith(a)) ? 2 : d.some(q => tikfout(a, q)) ? 1 : 0));
}

// ---------- in de zoeklijst
const SNEL = [['eten', 'Eten'], ['open', 'Open'], ['wc', 'Wc dichtbij'], ['huis', 'Naar huis'], ['weer', 'Weer'], ['bus', 'Bustijden'], ['webcams', 'Webcams'], ['wens', 'Piste die bij je past']], HOOG = 3;
export function maakFuncties({ $, S, GB, gebieden, bus, reis, groep, kan, doe, sluitZoek, buskleur }) {
  const nu = () => ({ GB, gebieden, bus: bus(), reis: reis(), groep: groep(), thuis: !!S.thuis, plek: !!S.gps, binnen: S.binnen, route: !!S.res?.stappen?.length, d3: $('#k3d')?.getAttribute('aria-pressed') === 'true' });
  const tekst = (v, o) => typeof v === 'function' ? v(o) : v, doelen = (f, o) => f.doe.map(d => tekst(d, o)).filter(d => kan(d.split(':')[0])), kent = (f, o) => (!f.als || !!f.als(o)) && doelen(f, o).length > 0;
  const teken = f => `<span class="bord vk" style="--k:${f.c === 'bus' ? buskleur : f.c}">${icoon(f.i)}</span>`;
  // twee functies die hetzelfde blad openen, zoals Instellingen en Kaartlagen: dan is er een genoeg
  function vind(t) { const o = nu(), al = new Set(); return zoekFuncties(t).filter(({ f }) => { if (!kent(f, o)) return false; const d = doelen(f, o)[0] + (f.naar || ''); if (al.has(d)) return false; al.add(d); return true; }); }

  // de hele lijst onder het zoekveld: er staat wat er al stond (eerst), daar komen de functies boven, en een naam die letterlijk past gaat overal voor.
  // Zoek je op een soort plek ("restaurant", dan heeft elke regel een afstand: r), dan niet: daar heten er een paar toevallig zo
  function meng(t, eerst, namen, rij) {
    const o = nu(), l = vind(t), q = l[0]?.q || 0, heeft = k => eerst.some(r => r.includes(`data-do="gekozen:${k}"`) || r.includes(`data-do="gekozen:${k}:`)), alles = f => f.soort && namen.length && namen.every(x => x.c === f.soort);
    const f = l.filter(({ f }) => !f.al?.some(heeft) && !alles(f)).slice(0, HOOG).map(({ f }) => `<button class="rij pijl" data-do="functie:${f.k}">${teken(f)}<span class="m"><b>${esc(tekst(f.n, o))}</b><small>${esc(tekst(f.u, o))}</small></span></button>`);
    if (l.length && !S.thuis) eerst = eerst.filter(r => !(l.some(({ f }) => f.k === 'huis') && r.includes('gekozen:thuis'))); // zonder thuis doen die twee hetzelfde
    const v = q ? namen.filter(x => !x.r && naamPast(x.n, t) >= q).slice(0, HOOG) : []; return [...v.map(rij), ...f, ...eerst, ...namen.filter(x => !v.includes(x)).map(rij)];
  }
  const snel = () => { const o = nu(), l = SNEL.map(([k, n]) => [FUNCTIES.find(f => f.k === k), n]).filter(([f]) => kent(f, o)); return `<div class="snelk" role="group" aria-label="Snel naar een functie">${l.map(([f, n]) => `<button data-do="functie:${f.k}">${teken(f)}<span>${n}</span></button>`).join('')}</div>`; };

  // de grote tegels op het blad Meer: l = [sleutel, korte naam]
  const tegels = l => { const o = nu(); return `<div class="mtegels">${l.map(([k, n]) => [FUNCTIES.find(f => f.k === k), n]).filter(([f]) => kent(f, o)).map(([f, n]) => `<button data-do="functie:${f.k}">${teken(f)}<span>${n}</span></button>`).join('')}</div>`; };

  // ---------- openen
  let beurt = 0;
  function open(k) {
    const f = FUNCTIES.find(q => q.k === k), o = nu(), l = f && doelen(f, o); if (!l?.length) return; const n = ++beurt, z = /^zoekop:(.+)$/.exec(l[0]);
    if (z && !$('#zoeker').hidden) { const v = $('#zoekveld'); v.value = z[1]; v.dispatchEvent(new Event('input')); return v.blur(); }
    sluitZoek(); const ga = i => { doe(l[i]); if (f.naar) zoekPlek(f.naar, n, () => i + 1 < l.length && ga(i + 1)); }; ga(0);
    if (k === 'hulp' && !o.plek) { let m = 0; const w = () => { if (n !== beurt || !$('#blad').hidden) return; if (S.gps) return doe('mijnplek'); if (++m < 40) setTimeout(w, 500); }; setTimeout(w, 500); }
  }
  // het blad gaat meteen open bij het stuk waar het om gaat, met de kop erboven. Sommige bladen tekenen zich kort daarna nog een keer: dan nog eens, tenzij je zelf al schuift
  function zoekPlek(kies, n, anders, tot = Date.now() + 1500) {
    if (n !== beurt) return; const zoek = () => $('#inhoud ' + kies.split(', ').join(', #inhoud ')); if (!zoek()) return Date.now() < tot ? setTimeout(() => zoekPlek(kies, n, anders, tot), 60) : anders();
    const blad = $('#blad'), b = $('#inhoud h2')?.textContent; let zelf = false; const raak = () => { zelf = true; }; for (const g of ['pointerdown', 'wheel']) blad.addEventListener(g, raak, { once: true, passive: true });
    const zet = () => { const e = zoek(); if (!e || zelf || n !== beurt || $('#inhoud h2')?.textContent !== b) return; const kop = [...document.querySelectorAll('#inhoud h3')].filter(h => h.compareDocumentPosition(e) & 4).at(-1); (kop && e.getBoundingClientRect().top - kop.getBoundingClientRect().top < 260 ? kop : e).scrollIntoView({ block: 'start' }); };
    zet(); for (const ms of [150, 500, 1000]) setTimeout(zet, ms);
  }

  // ---------- de microfoon: r is wat spraak.js ervan maakte. Kent die het al, of zegt iemand een naam die zo op de kaart staat, dan blijft het daarbij.
  // Bij "naar ..." wil iemand ergens heen: dan alleen een functie als er geen plek is die er goed op lijkt
  function hoort(gehoord, r) {
    if (r.wie || r.nee || r.eis || !['route', 'toon', 'waar', 'stand'].includes(r.doe) || r.zeker && (r.doe === 'route' && !r.kaal || naamPast(r.zeker.n, r.wat) === 3)) return null; const gok = r.zeker || r.keuze?.length, o = nu();
    for (const t of gehoord.slice(0, 5)) { const [l] = vind(t); if (l && (l.q === 3 || l.q === 1 && !gok)) return { doe: () => open(l.f.k), zin: `${tekst(l.f.n, o)}. ${tekst(l.f.u, o)}.` }; } return null;
  }
  return { meng, snel, tegels, hoort, vind, DOE: { functie: open } };
}
