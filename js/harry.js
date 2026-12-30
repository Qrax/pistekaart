// Handige Harry: de marmot die je door de app leidt. Hier staat hoe hij eruitziet, wat hij kan laten zien en welke tips hij geeft; het afspelen zit in nieuw.js.
// Een onderwerp erbij? Zet het in ONDERWERPEN met in `kan` de naam van een knop (data-do) die erbij hoort: bestaat die knop niet, dan noemt Harry het onderwerp niet.

// ---------- hoe hij eruitziet. Houding: zwaait, wijst (hoek in graden, 90 is omlaag), denkt of blij
const BONT = '#ffd79a', WANT = '#ff9500', WANTD = '#d97700', VACHT = '#a87447', VACHTD = '#8a5b34', BUIK = '#f0d6b4', DONKER = '#33241a';
const want = (x, y, hoek, wat) => `<g transform="translate(${x} ${y}) rotate(${hoek})">${wat === 'wijst' ? `<rect x="2" y="-3.6" width="17" height="7.2" rx="3.6" fill="${WANT}"/><rect x="-8" y="-7.5" width="15" height="15" rx="6.5" fill="${WANT}"/><path d="M4 6.6c2.4.3 4-.4 4.6-2.4" fill="none" stroke="${WANTD}" stroke-width="1.6" stroke-linecap="round"/>` : wat === 'blij' ? `<rect x="-6" y="-18" width="7.400" height="17" rx="3.700" fill="${WANT}"/><rect x="-7.500" y="-7" width="16" height="15" rx="6.500" fill="${WANT}"/><path d="M1.500-2.500h6M1.500 1.500h5.500" stroke="${WANTD}" stroke-width="1.500" stroke-linecap="round"/>` : `<rect x="-7.5" y="-9" width="15" height="17" rx="7" fill="${WANT}"/><rect x="-12" y="-4" width="8" height="6.6" rx="3.3" fill="${WANT}" transform="rotate(30 -6 0)"/>`}<rect x="${wat === 'wijst' ? -10.5 : -7}" y="${wat === 'wijst' ? -6 : 6.5}" width="${wat === 'wijst' ? 4.6 : 14}" height="${wat === 'wijst' ? 12 : 4.6}" rx="2.3" fill="${BONT}"/></g>`;
const arm = d => `<path d="${d}" fill="none" stroke="${VACHTD}" stroke-width="11" stroke-linecap="round"/>`;
export function harry(houding = 'zwaait', hoek = 90) {
  const h = houding, oog = h === 'blij' ? `<path d="M34.5 47.5c1.6-3.4 6-3.4 7.6 0M57.9 47.5c1.6-3.4 6-3.4 7.6 0" fill="none" stroke="${DONKER}" stroke-width="2.6" stroke-linecap="round"/>`
    : [38.3, 61.7].map(x => `<ellipse cx="${x}" cy="47" rx="3.7" ry="4.2" fill="${DONKER}"/><circle cx="${x + (h === 'denkt' ? 1.6 : 1.2)}" cy="${h === 'denkt' ? 44.8 : 45.5}" r="1.35" fill="#fff"/>`).join('') + (h === 'denkt' ? `<path d="M33.6 40.4l6-1.5M66.4 37.6l-6 .2" fill="none" stroke="${VACHTD}" stroke-width="2.2" stroke-linecap="round"/>` : '');
  const voor = { zwaait: `<g class="zwaai">${arm('M80 92L87 74')}${want(89, 64, 14)}</g>`, wijst: arm('M78 94L85 82') + want(87, 77, hoek, 'wijst'), blij: arm('M80 94L86 80') + want(88, 70, 0, 'blij'), denkt: arm('M27 100L36 82') + want(39, 74, 24) }[h] || '';
  return `<svg class="harry" viewBox="0 0 108 100" aria-hidden="true" focusable="false">
    <path d="M17 101c0-19 13-28 33-28s33 9 33 28z" fill="${VACHT}"/><path d="M33 101c0-13 7-19 17-19s17 6 17 19z" fill="${BUIK}"/>
    <circle cx="25.5" cy="36" r="6.6" fill="${VACHTD}"/><circle cx="74.5" cy="36" r="6.6" fill="${VACHTD}"/><circle cx="25.8" cy="36.6" r="3.2" fill="#d99a7a"/><circle cx="74.2" cy="36.6" r="3.2" fill="#d99a7a"/>
    <path d="M50 21c17 0 27.5 11 28 27 .5 15-10.500 26-28 26S21.500 63 22 48c.5-16 11-27 28-27z" fill="${VACHT}"/>
    <path d="M50 47c5.500 0 8 3.500 12.500 5.500 4 1.800 5 4.500 4 8C64.500 67.500 58 71.500 50 71.500S35.500 67.500 33.500 60.500c-1-3.500 0-6.200 4-8C42 50.500 44.500 47 50 47z" fill="${BUIK}"/>
    <ellipse cx="29.500" cy="57" rx="4.200" ry="2.800" fill="#e8836b" opacity=".45"/><ellipse cx="70.500" cy="57" rx="4.200" ry="2.800" fill="#e8836b" opacity=".45"/>
    <path d="M45.600 61.500h4.200v5.200a1.600 1.600 0 0 1-1.600 1.600h-1a1.600 1.600 0 0 1-1.600-1.600zM50.200 61.500h4.200v5.200a1.600 1.600 0 0 1-1.600 1.600h-1a1.600 1.600 0 0 1-1.600-1.600z" fill="#fff" stroke="#d9bf9c" stroke-width=".6"/>
    <path d="M50 56.500v4M50 60.500c-1.800 2.600-6.400 2.600-8.200-.6M50 60.500c1.800 2.600 6.400 2.600 8.200-.6" fill="none" stroke="${DONKER}" stroke-width="1.900" stroke-linecap="round"/>
    <path d="M44.800 53.600c0-2.200 2.300-3.200 5.200-3.200s5.200 1 5.200 3.200-3 4-5.200 4-5.200-1.800-5.200-4z" fill="${DONKER}"/><ellipse cx="48.400" cy="52.400" rx="1.500" ry=".8" fill="#fff" opacity=".6"/>${oog}
    <path d="M23.500 33C24 16.500 35 8.500 50 8.500S76 16.500 76.500 33z" fill="#0a6ae0"/><path d="M35 14.500C31 19 29.500 25 29.500 31M50 9v8M65 14.500c4 4.500 5.500 10.500 5.500 16.500" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2" stroke-linecap="round"/><circle cx="50" cy="7.500" r="6.600" fill="${BONT}"/><path d="M46 9a4.500 4.500 0 0 0 7 1" fill="none" stroke="#f0b45c" stroke-width="1.600" stroke-linecap="round"/>
    <rect x="21" y="29.500" width="58" height="8.400" rx="4.200" fill="#0850ad"/><rect x="30.500" y="22" width="39" height="16.400" rx="8" fill="#1f2937"/><path d="M40.500 24.500h19c3.800 0 6.800 2.300 6.800 5.600 0 3.400-2.600 5.700-6 5.700-3.600 0-5.600-2-10.300-2s-6.700 2-10.300 2c-3.400 0-6-2.300-6-5.700 0-3.300 3-5.600 6.800-5.600z" fill="#ffb340"/><path d="M39 26.600l-3 6M44 26.200l-3.600 7" stroke="#fff" stroke-opacity=".65" stroke-width="1.700" stroke-linecap="round"/>
    <path d="M27 72c6 5.500 14 7.500 23 7.500S67 77.500 73 72c2.500 1.500 3.500 4.500 2.500 7.500C69 85 60 87 50 87s-19-2-25.500-7.500C23.500 76.500 24.500 73.500 27 72z" fill="#e0342f"/><path d="M60 84.500l9.500-1.800 2.500 14.800-8.500 1.500z" fill="#c42823"/><path d="M61.500 92.500l9-1.600" stroke="#fff" stroke-opacity=".75" stroke-width="2.200"/>
    ${voor}${h === 'denkt' ? '<g fill="#8e9aab"><circle cx="82" cy="27" r="2.200"/><circle cx="88.500" cy="19.500" r="3.300"/><circle cx="97" cy="10" r="4.600"/></g>' : ''}</svg>`;
}

// de losse want die op het scherm tikt waar Harry over praat. De vingertop zit in de hoek linksboven
export const POOT = `<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false"><g transform="translate(29 32) rotate(-128) scale(1.550)">${want(0, 0, 0, 'wijst')}</g></svg>`;

// ---------- wat hij laat zien. Een stap: t = kop, z = wat Harry zegt, doe = wat er opengaat, waar = wat hij aanwijst, h = houding, als = alleen dan.
// k: { APP, GB, S, heeftDag, inGroep, dagje, samen, piste, voorbeeld, terug, link, doe, kaart, zie } uit nieuw.js. Een tekst mag ook een functie zijn: dan kijkt hij naar hoe het nu is
export const RONDE = k => [
  { h: 'zwaait', t: 'Tik op een piste', z: () => `Dit is ${k.piste().naam}. Je ziet ${k.GB.stand ? 'of hij open is, ' : ''}hoe steil hij is en hoe je er komt. Bij liften en restaurants werkt het net zo.`, waar: k.GB.stand ? '.stand' : '.maten', doe: () => k.doe('open:p:' + k.piste().id) },
  { t: 'Zie waar je bent', z: 'Tik op dit pijltje, dan sta je als blauwe stip op de kaart. Dat werkt ook zonder internet.', waar: '#kgps', doe: k.kaart },
  { t: 'Zeg waar je heen wilt', z: () => k.zie('#kpraat') ? 'Typ het bovenaan, of tik op de microfoon en zeg het. Je krijgt de weg over de pistes en liften.' : 'Typ het bovenaan. Je krijgt de weg over de pistes en liften.', waar: '#zoekknop, #kpraat', doe: k.kaart },
  { t: 'Begin met Vandaag', z: () => `Het weer, ${k.GB.stand ? 'wat er open is, ' : ''}je plan en hoe laat je terug moet. ’s Ochtends gaat hij een keer vanzelf open.`, waar: '.vd-c', doe: () => k.doe('vandaag') },
  { t: 'Hou je dag bij', z: () => `Tik bij je eerste lift op Start. Je ziet je afdalingen, hoogtemeters en topsnelheid.${k.APP ? ' Dat gaat door met het scherm uit.' : ' In de browser telt hij alleen met de kaart in beeld.'}`, waar: '[data-do^="dagaan:"]', doe: () => k.doe('tab:dag') },
  { h: 'blij', t: 'Ski samen', z: 'Hier zit je groep: zie waar iedereen is en spreek af. Mij vind je terug bij Vandaag. De borden en de pistedienst gaan altijd voor.', waar: '#tabgroep', doe: k.kaart },
];
export const KOPJES = { berg: 'Op de berg', dag: 'Je dag', samen: 'Samen en veilig', kaart: 'De kaart' };
export const ONDERWERPEN = k => [
  { k: 'piste', bij: 'berg', i: 'piste', c: '#0a6ae0', t: 'Een piste zoeken', u: 'Lang, breed, rustig of juist steil', l: [
    { t: 'Zeg wat je zoekt', z: 'Tik aan of typ wat je wilt, zoals breed en zonder hobbels. Dan zie je welke pistes passen.', waar: '.wk', doe: () => k.doe('wensvoorbeeld') },
    { t: 'Kijk hoe hij erbij ligt', z: () => `Hier heb je ${k.piste().naam}${k.GB.stand ? ': open of dicht, de sneeuw en het hoogteprofiel' : ', met het hoogteprofiel'}. Met Route breng ik je erheen.`, waar: '[data-do^="naar:p:"]', doe: () => k.doe('open:p:' + k.piste().id) }] },
  { k: 'ster', bij: 'berg', i: 'ster', c: '#e0a100', t: 'Pistes sterren geven', u: 'En slechte pistes overslaan', kan: ['sterzet'], l: [
    { t: 'Geef sterren', z: 'Tik op 1 tot 5 sterren. Bij een slechte piste kun je kiezen voor overslaan, dan gaat de route eromheen.', waar: '[data-do^="sterzet:"]', doe: () => k.doe('open:p:' + k.piste().id) }] },
  { k: 'rondje', bij: 'berg', i: 'rondje', c: '#1a8f4c', t: 'Veel piste, weinig lift', u: 'De beste rondjes', kan: ['rondjes'], l: [
    { t: 'Beste rondjes', z: 'Bovenaan staat de lift waar je het langst rijdt voor je tijd in de lift en de rij. Tik erop, dan zie je hem op de kaart.', waar: '[data-do^="rondje:"]', doe: () => k.doe('rondjes') }] },
  { k: 'route', bij: 'berg', i: 'route', c: '#1a8f4c', t: 'Ergens heen', u: 'De weg over pistes en liften', l: [
    { t: 'Kies waar je heen wilt', z: 'Je vertrekt vanaf je eigen plek. Tik op Naar en kies een lift, een piste of een restaurant.', waar: '.veld.naar', doe: () => k.doe('rt:route') },
    { t: 'Zeggen kan ook', z: 'Tik op de microfoon en zeg bijvoorbeeld: waar is de dichtstbijzijnde wc.', waar: '#kpraat', doe: k.kaart, als: () => k.zie('#kpraat') },
    { t: 'De weg naar huis', z: 'Zeg een keer waar je slaapt. Daarna plan je met een tik de weg terug.', waar: '[data-do=huis].opt, [data-do="kies:thuis"].opt', doe: () => k.doe('rt:route') }] },
  { k: 'open', bij: 'berg', i: 'open', c: '#2a9d4a', t: 'Zien wat er open is', u: 'Liften en pistes, per station', als: () => !!k.GB.stand, l: [
    { t: 'Open of dicht', z: 'Per station zie je welke liften en pistes open zijn. De tijd erbij zegt hoe vers dat is.', waar: ['details[open] > summary', '[data-do="tab:meer"]'], doe: () => k.doe('os:stand') }] },
  { k: 'weer', bij: 'berg', i: 'zonwolk', c: '#1f7fd1', t: 'Het weer bekijken', u: 'Per uur, met sneeuw en webcams', l: [
    { t: 'Tik op het weer', z: 'Naast Vandaag staat hoe koud het boven is. Tik erop voor al het weer.', waar: '#weerchip', doe: k.kaart },
    { t: 'Alles over het weer', z: () => `Per uur en per dag, boven en in het dorp. Eronder staan zon en mist op de kaart${k.GB.cams ? ', de webcams' : ''}${k.GB.stand ? ' en de sneeuw' : ''}.`, waar: ['.weer', '.wr-k'], doe: () => k.doe('weer') }] },
  { k: 'eten', bij: 'berg', i: 'eten', c: '#ef7d00', t: 'Eten vinden', u: 'Dichtbij, en in de zon als je wilt', l: [
    { t: 'Eten in de buurt', z: () => `De dichtste staat bovenaan.${k.zie('.zonknop') ? ' Met Nu in de zon zie je waar het terras zon heeft.' : ''} Een wc, winkel of hulppost vind je hier ook.`, waar: '.dagen', doe: () => k.doe('tab:eten') }] },
  { k: 'zon', bij: 'berg', i: 'zon', c: '#f08c00', t: 'De zon opzoeken', u: 'Waar en hoe laat hij schijnt', l: [
    { t: 'Zon en schaduw', z: 'Je vindt dit bij Weer. Sleep over de dag: de schaduw van de bergen schuift mee.', waar: '#zonpaneel .zb', doe: () => { k.terug(() => k.doe('zonuit')); k.doe('zonop'); k.overzicht(); } }] },
  { k: 'mist', bij: 'berg', i: 'zonwolk', c: '#7a8597', t: 'Zien waar het mistig is', u: 'Waar je in de wolken zit', kan: ['mist', 'mistop'], l: [
    { t: 'Mist en wolken', z: 'Je vindt dit bij Weer. Je ziet op welke hoogte je in de mist zit. Het is een verwachting, dus kijk ook op een webcam.', waar: '.mvl', doe: () => { k.terug(() => k.doe('mistuit')); k.doe('mistop'); } }] },
  { k: 'plan', bij: 'dag', i: 'plan', c: '#1a8f4c', t: 'Je dag plannen', u: 'Pistes, eten en op tijd terug', l: [
    { t: 'Zeg wat je leuk vindt', z: 'Rustig of juist vol, breed of steil. Ik maak er een hele dag van.', waar: '[data-do=skmaak]', doe: () => k.doe('skidag') },
    { t: 'Zo ziet een plan eruit', z: 'Je ziet hoe laat je waar bent en of je de laatste lift haalt. Sleep een plan omlaag, dan blijft het op de kaart staan.', waar: '.totaal', doe: () => k.link(k.voorbeeld()), na: () => k.doe('dicht') }] },
  { k: 'bus', bij: 'dag', i: 'bus', c: '#0a84ff', t: 'De bus nemen', u: 'Welke bus, waar en hoe laat', als: () => k.GB.id === 'portes-du-soleil', l: [
    { t: 'Welke bus je neemt', z: 'Een voorbeeld: waar je instapt, hoe laat hij gaat en waar je eruit moet. Kijk ook op het bord bij de halte.', waar: '[data-do^="stap:"]', doe: () => { k.terug(k.doe('busvoorbeeld')); }, na: () => k.doe('dicht') },
    { t: 'Zeg waar je slaapt', z: 'Dan staat je bus elke ochtend bij Vandaag, en hoe laat je terug moet. Het blijft op je telefoon.', waar: '[data-do=huis].opt, [data-do="kies:thuis"].opt', doe: () => k.doe('rt:route') }] },
  { k: 'bustijd', bij: 'dag', i: 'klok', c: '#0a84ff', t: 'Bustijden bekijken', u: 'Elke lijn met zijn haltes en tijden', kan: ['buslijnen', 'buslijn', 'lijnen'], l: [
    { t: 'Alle bustijden', z: 'Tik op een lijn of op een halte, dan zie je hoe laat de bus gaat.', waar: '[data-do^="buslijn:"]', doe: () => k.doe(k.kan(['buslijnen', 'buslijn', 'lijnen'])) }] },
  { k: 'dag', bij: 'dag', i: 'dag', c: '#2a9d4a', t: 'Je dag bijhouden', u: 'Afdalingen, hoogtemeters en snelheid', l: [
    { t: () => k.loopt() ? 'Mijn dag loopt al' : 'Start bij de eerste lift', z: () => `${k.loopt() ? 'Hier zie je hoe het gaat, en hier stop je.' : 'Meer hoef je niet te doen.'}${k.APP ? ' Hij gaat door met het scherm uit en stopt vanzelf aan het eind van de dag.' : ' In de browser telt hij alleen met de kaart in beeld.'}`, waar: '[data-do^="dagaan:"]', doe: () => k.doe('tab:dag') },
    { t: 'Dit was je dag', z: 'Wat je reed, waar je harder ging en hoe vaak je de lift nam. Tik op een stuk om het op de kaart te zien.', waar: '.tegels', doe: k.dagje, als: k.heeftDag }] },
  { k: 'deel', bij: 'dag', i: 'camera', c: '#e0457b', t: 'Je dag delen', u: 'Als plaatje of filmpje', l: [
    { t: 'Plaatje of filmpje', z: 'Alle pistes die je reed op de kaart, met je cijfers en een eigen foto erbij.', waar: '.ddbeeld', doe: async () => { await k.dagje(); await k.wacht(600); if (k.S.speelMag?.()) k.doe('dagdeel'); }, als: k.heeftDag },
    { h: 'denkt', t: 'Eerst een dag rijden', z: 'Je hebt nog geen dag bijgehouden. Heb je er een, dan staat bij Mijn dag de knop Deel.', waar: '#tabdag', doe: () => k.doe('tab:dag'), als: () => !k.heeftDag() }] },
  { k: 'foto', bij: 'dag', i: 'camera', c: '#c2410c', t: 'Foto\'s van je camera', u: 'Zien op welke piste ze gemaakt zijn', kan: ['fotos', 'fotokaart', 'camera', 'gopro'], l: [
    { t: 'Foto\'s op de kaart', z: 'Kies de foto\'s van je GoPro of 360-camera, dan zie je op welke piste je ze maakte.', waar: '[data-do=fotokies]', doe: () => k.doe(k.kan(['fotos', 'fotokaart', 'camera', 'gopro'])) }] },
  { k: 'invoer', bij: 'dag', i: 'offline', c: '#0a84ff', t: 'Een dag uit een andere app', u: 'Slopes, Strava, Garmin of Apple Watch', l: [
    { t: 'Kies het bestand', z: 'Bewaar je dag in die andere app als bestand en kies het hier. Dan staat hij in Mijn dag.', waar: '[data-do=invoerkies]', doe: () => k.doe('invoer') }] },
  { k: 'groep', bij: 'samen', i: 'groep', c: '#5e5ce6', t: 'Je groep zien', u: 'Waar iedereen is, en afspreken', l: [
    { t: 'Je groep', z: () => k.inGroep() ? 'Zie op de kaart waar iedereen is. Jij kiest zelf of je je plek deelt.' : 'Maak een groep of vul een code in. Daarna zie je op de kaart waar iedereen is.', waar: '#tabgroep', doe: () => k.samen('groep') },
    { t: 'Afspreken', z: 'Ik zoek een plek waar iedereen snel kan zijn, om te eten of bij een lift. Je stuurt hem naar de groep.', waar: '[data-do^="afsoort:"], [data-do^="afkies:"]', doe: () => k.samen('spreekaf'), als: k.inGroep }] },
  { k: 'val', bij: 'samen', i: 'val', c: '#ff3b30', t: 'Vallen en het alarm', u: 'Tellen, en hulp na een harde val', l: [
    { t: 'Tellen en alarm', z: 'Mijn dag telt je vallen. Het alarm na een harde val zet je hier zelf aan. Het belt nooit zelf 112.', waar: '[data-do="valzet:alarm"]', doe: () => k.doe('valkeuze') }] },
  { k: 'offline', bij: 'kaart', i: 'offline', c: '#0a84ff', t: 'Zonder internet', u: 'Werkt hij straks op de berg?', l: [
    { t: 'Zonder internet', z: () => k.zie('#netrij[data-staat=klaar]') ? 'Alles staat op je telefoon. Zonder internet zie je de laatste stand, met de tijd erbij.' : 'Hier staat of de kaart al op je telefoon staat. Is hij nog bezig, laat hem dan even open met internet.', waar: '#netrij', doe: () => k.doe('instellingen') }] },
  { k: 'stijl', bij: 'kaart', i: 'lagen', c: '#e0a100', t: 'De kaart mooier maken', u: 'Satelliet, donker en grotere letters', l: [
    { t: 'Kies hoe hij eruitziet', z: 'Tik op een voorbeeld, de kaart erboven verandert meteen mee.', waar: '.stijlen', doe: () => k.doe('filter') },
    { t: 'Donker en letters', z: 'Die zitten onderin bij Meer, onder Instellingen. Daar zoek je ook naar updates.', waar: '[data-do^="thema:"]', doe: () => k.doe('instellingen') }] },
].filter(o => (!o.kan || k.kan(o.kan)) && (!o.als || o.als())).map(o => ({ ...o, l: o.l.filter(s => !s.als || s.als()) })).filter(o => o.l.length);

// ---------- een enkele tip op het goede moment: hoogstens een per dag, elke tip een keer, nooit terwijl je dag, route of plan loopt
export const TIPS = [
  { k: 'laag', blad: /^plan$/, z: 'Sleep het plan omlaag, dan zie je de hele route op de kaart.' },
  { k: 'thuis', blad: /^route$/, als: k => !k.S.thuis, z: 'Zeg waar je slaapt, dan weet ik ook hoe je weer thuis komt.', naar: 'route' },
  { k: 'zoek', blad: /^p\d+$/, als: k => k.S.recent.filter(f => f.t === 'p').length > 2, z: 'Zoek je een piste die breed of juist steil is? Dan zoek ik mee.', naar: 'piste' },
  { k: 'terras', blad: /^eten$/, als: k => k.zie('.zonknop'), z: 'Zal ik alleen de terrassen laten zien waar nu de zon schijnt?', doe: 'zoneten' },
  { k: 'deel', blad: /^dag$/, als: k => k.heeftDag(), z: 'Van een dag kun je een plaatje of filmpje maken.', naar: 'deel' },
];
// welke tip mag er nu? was = { l: al gegeven tips, dag: dag van de laatste }, eerste = de dag dat iemand de app voor het eerst opende: dan geen tips
export function kiesTip(blad, { aan = true, loopt = false, bezet = false, vandaag, eerste, was = {}, k }) {
  if (!aan || loopt || bezet || !blad || was.dag === vandaag || eerste === vandaag) return null;
  return TIPS.find(t => t.blad.test(blad) && !(was.l || []).includes(t.k) && (!t.als || t.als(k))) || null;
}
