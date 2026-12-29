// Zoekt bij een getypte of gesproken vraag het antwoord uit helpdesk.js. Alles op de telefoon: eigen woorden, synoniemen, tikfouten, samenstellingen, Nederlands en Engels.
// Zo werkt het: elk woord wordt een begrip ("toilet", "restroom" en "plassen" zijn allemaal wc). Hoe zeldzamer een begrip in de lijst, hoe zwaarder het telt. Een vraag scoort op hoeveel begrippen hij raakt (dekking)
// en hoe goed hij op een van de bekende manieren van vragen lijkt. Genoeg punten en ver genoeg voor de tweede is zeker, daaronder twijfel, en anders weet Harry het niet.
import { VRAGEN, VRAAG, mag, antwoord } from './helpdesk.js';

export const norm = s => (s || '').toLowerCase().replace(/['’`´]/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9%]+/g, ' ').replace(/%/g, ' procent ').trim().replace(/ +/g, ' ');

// ---------- woorden. Links het begrip, rechts wat mensen zeggen
const BEGRIP = `
wc: wc wcs toilet toiletten plassen plasje pissen poepen restroom bathroom loo washroom pee piemelen toiletje sanitair
eten: eten restaurant resto lunch lunchen dineren diner ontbijt ontbijten honger trek food eat eating hungry dinner meal restaurants berghut hut hutten hutje snack burger hamburger pizza friet patat keuken maaltijd
drinken: drinken koffie bier biertje bar kroeg cafe apres chocomel glühwein gluhwein drink drinks beer coffee dorst wijn
terras: terras terrasje terrassen terrace patio buitenzitten
zon: zon zonnetje zonnig zonnige zonneschijn sun sunny sunshine zonlicht
schaduw: schaduw schadow shadow shade
zononder: zonsondergang sunset zonsopkomst zonsopgang sunrise
winkel: winkel winkels supermarkt supermarket bakker bakkerij bakery boodschappen brood shop shops shopping store grocery groceries spar carrefour kiosk drogist apotheek pharmacy
skiwinkel: skiwinkel skiverhuur huren verhuur rental rent slijpen waxen wax skiservice repareren reparatie binding bindingen kanten sharpen edges
hulppost: hulppost dokter huisarts arts doctor ehbo aed ziekenhuis hospital kliniek firstaid medisch medical ziek zuster defibrillator
pistedienst: pistedienst pisteurs skipatrol patrol redding reddingsdienst hulpdiensten hulpdienst rescue ambulance traumaheli helikopter helicopter emergency 112 1414 rega
nood: nood noodgeval noodnummer alarmnummer spoed sos ongeluk ongeval accident gewond injured hurt bewusteloos unconscious botsing gebotst aangereden gebroken bloed bloeden
val: val vallen viel vielen gevallen valpartij valpartijen onderuit klapper smak crash crashes crashed fall falls fell fallen tuimelen gecrasht gestuiterd buiteling
alarm: alarm valalarm valdetectie detectie detection afgaan piepen piept
lawine: lawine lawines avalanche avalanches sneeuwschuif lawinegevaar
offpiste: offpiste freeride freeriden toerskien tourskien toertocht backcountry ongeprepareerd touring variant
langlauf: langlaufen langlauf wandelen wandeling wandelroute winterwandelen sneeuwschoenen sleeen slee rodelen rodelbaan sledding hiking snowshoe
weer: weer weerbericht weersverwachting weather forecast voorspelling verwachting regen regenen regent rain neerslag onweer storm stormen
warmte: temperatuur graden koud warm vriezen vriest temperature cold degrees min10 gevoelstemperatuur
wind: wind waait waaien windkracht windstoten vlagen windy winds windvlagen hardewind
mist: mist mistig zicht wolk wolken bewolking bewolkt nevel fog foggy cloud clouds cloudy visibility whiteout helder clear mistbank
sneeuw: sneeuw snow sneeuwt sneeuwen gesneeuwd sneeuwval sneeuwhoogte sneeuwdikte poeder powder poedersneeuw snowfall snowing sneeuwdek cm
ijs: ijzig ijs ijsplaat ijsplaten icy ice glad bevroren papperig pap papzooi slush slushy bobbels hobbels hobbelig moguls bumps bumpy brei nat drassig dun conditie conditions kwaliteit quality buckels
webcam: webcam webcams webcamera cam cams livebeeld livebeelden livecam livecams
druk: druk drukte crowded crowds busy volk mensenmassa overvol vol mensen people
rij: rij wachtrij queue queues waiting line lines wachtrijen
wacht: wachten wachttijd wachttijden wacht wait gewacht
lift: lift liften gondel gondels gondola gondolas kabelbaan stoeltjeslift stoeltje chairlift chairlifts lifts eitje skilift skiliften cabine telecabine liftje
sleeplift: sleeplift sleepliften sleepje sleepjes anker ankers ankerlift pannenkoeken tellerlift tbar draglift draglifts buttonlift poma pommel sleep touwlift
piste: piste pistes afdaling afdalingen slope slopes run runs pistetje baan banen helling trail trails skipiste skipistes
open: open geopend opened opengaan opening openingstijd openingstijden opent opens draait draaien draaiende running status
dicht: dicht gesloten closed toe afgesloten sluit sluiten shut sluitingstijd close closes closing dichte dichtgaan stil
verbinding: verbinding verbindingen oversteek oversteken connection link overkant grens zwitserland zwitserse switzerland swiss grensovergang doorsteek
bus: bus bussen skibus skibussen busje shuttle navette halte haltes bushalte pendelbus stop haltetje
dienstregeling: dienstregeling bustijd bustijden buslijn buslijnen rooster timetable schedule vertrektijd vertrektijden vertrekt lijn
laat: vertraging delayed delay telaat
laatstelift: laatstelift
gemist: gemist missed vastzitten gestrand stranded stuck vast
route: route routes navigatie navigeren navigeer routeplanner navigation directions navigate weg directie brengen breng bereiken
start: start starten beginnen begin begint gestart started starting
stop: stoppen stopt gestopt beeindigen afsluiten quit end beëindigen
opties: optie opties instelling instellingen instellen settings setting voorkeur voorkeuren
vermijd: vermijden overslaan omzeilen avoid skip mijden eromheen omheen nooitmeer overgeslagen ontwijken
huis: huis thuis huisje hotel appartement chalet slaap slapen slaapt slaapplek home verblijf accommodatie residentie logeren sleep hut2 adres address overnachten
auto: auto car parkeerplaats parkeren geparkeerd parked parking garage
bewaar: bewaren bewaar opslaan opgeslagen bewaard bewaarde save saved opslagen onthouden
favoriet: favoriet favorieten favourite favorite favourites favorites bladwijzer bookmark lievelings lieveling
ster: ster sterren stars star cijfer beoordelen beoordeling beoordelingen beoordeeld rating ratings rate waarderen score recensie review
afvink: afvinken afgevinkt vinkje vinkjes afvink vink verzamelen verzameld verzameling badges prestatie prestaties collect done gehad
zoek: zoeken zoek zoekbalk search find finden vinden vind opzoeken gevonden zoekveld
praat: praten microfoon spraak inspreken stem voice speech spreken spraakherkenning talk microphone mic zeggen praat ingesproken dicteren
kleur: kleur kleuren colour colours color colors blauw blauwe rood rode zwart zwarte groen groene blue red black green gekleurd kleurtjes
kleurenblind: kleurenblind colorblind colourblind
vorm: vorm vormen vormpjes rondje2 driehoek vierkant ruit symbolen shapes
legenda: legenda legend betekent betekenis betekenen meaning mean means symbool stippellijn streepjes gestreept gestippeld onderbroken
vlak: vlak vlakke plat platte flat oranje orange stilvalt stilvallen steppen vlakstuk doorglijden
steil: steil steile steilte steilheid steep gradient helling2 hellingshoek procent percentage
lengte: lengte lang lange langste length long kilometer kilometers km meter meters distance afstand
hoogte: hoogte hoogtemeter hoogtemeters hoogteverschil hoogteprofiel altitude elevation vertical hoog
beginner: beginner beginners beginnend makkelijk makkelijke eenvoudig eenvoudige easy leren oefenen oefenpiste kinderen kids kindjes kind net2 bang makkelijker learner
moeilijk: moeilijk moeilijke moeilijkste zwaar uitdagend uitdagende hard2 difficult lastig lastige pittig
breed: breed brede wide smal smalle rustig rustige quiet leuk leuke leukste mooi mooie mooiste aanrader aanraden aanbevelen suggest recommend nice fun carven past passen passend
rondje: rondje rondjes laps lap loop loops herhalen ratio verhouding
vlieg: vlieg vliegen vlucht fly flying drone flyover zweven dronebeeld
3d: 3d driedimensionaal kantelen gekanteld tilt schuin reliëf relief scheef
draai: gedraaid roteren rotate noorden noord north kompas compass ondersteboven draaiknop kop
zoom: zoom zoomen inzoomen uitzoomen vergroten
satelliet: satelliet satellietfoto satellietbeeld satellite luchtfoto luchtfotos aerial satellietkaart gras
stijl: uiterlijk stijl style ontwerp design tekenen getekend sneeuwbaan panorama uitziet uitzien look looks weergave lijntjes
laag: laag lagen kaartlaag kaartlagen layer layers filter filters icoontjes icoontje tonen verbergen verberg hide show weghalen verstoppen
donker: donker donkere dark nachtstand nachtmodus night licht lichte light fel thema theme helderheid brightness
letters: letters letter tekst lettergrootte font lettertype lettertjes leesbaar text groter leesbril lezen
kijk: richting kant pijl arrow camerabeeld ar augmented omhoog omhooghouden wijst wijzen aanwijzen bergtop bergtoppen herken
gps: gps locatie location plek positie position stip bolletje stipje standplaats place ligging
deel: delen deel share sharing gedeeld sturen stuur send doorsturen versturen posten post deelt stuurt gestuurd
whatsapp: whatsapp instagram insta sms facebook tiktok snapchat story appen app2
plaatje: plaatje afbeelding picture2 image screenshot kaartje
filmpje: filmpje filmpjes film video videos clip movie
foto: foto fotos photo photos picture pictures fotootje selfie
gopro: gopro insta360 dji osmo theta 360 actioncam actioncamera helmcamera insta
camera: camera cameras camra
koppel: koppelen kopelen koppel verbinden connect gekoppeld aansluiten pair pairing bluetooth
klok: klok clock tijdzone
mijndag: mijndag skidag opname opnemen opgenomen bijhouden bijgehouden record recorded recording records track tracking tracker tracken registreren gemeten meten meet2 loopt logboek
snelheid: snelheid topsnelheid speed topspeed snel snelst snelste fast fastest faster kmu kmh hardst snelheden sneller harder
stats: statistieken stats cijfers statistics statistiek totaal gegevens2 grafiek
schermuit: schermuit zakstand vergrendelen vergrendeld broekzak zak pocket lockscreen achtergrond background jaszak binnenzak slot ontgrendelen
pauze: pauze pauzeren pause gepauzeerd break
weekje: week vakantie holiday dagen days gisteren yesterday reis trip vacation wintersport vorige eergisteren reisverslag
speel: afspelen terugkijken terugzien replay terugspelen speel terugblik paars paarse
wis: wissen verwijderen delete remove verwijder wis weggooien leegmaken gewist deleted erase resetten reset weg2
kopie: kopie backup reservekopie veiligstellen restore terugzetten terugkrijgen
exporteer: exporteren export geexporteerd gpx uploaden upload
importeer: importeren import inladen inlezen invoeren toevoegen add overnemen ingeladen toevoeg importeer
bestand: bestand file files fit skiz
slopes: slopesapp
strava: strava komoot polar suunto skitracks relive andereapp
garmin: garmin connect2
horloge: horloge watch smartwatch applewatch polshorloge galaxywatch fitbit
plan: plan plannen dagplan planning programma uitstippelen itinerary planner gepland dagplanning planned stippelen
stops: stops tussenstop tussenstops
morgen: morgen tomorrow overmorgen
groep: groep group groepje vriend vrienden friend friends anderen iedereen everybody everyone maten rest ploeg vriendengroep mates vriendin gezelschap lid leden members niemand nobody ons2
uitnodig: uitnodigen uitnodiging invite qr qrcode groepslink nodig2 erbij
code: code groepscode codes
afspreek: afspreken afspraak afspraken afspreekpunt verzamelpunt treffen ontmoeten meeting meetup samenkomen verzamelplek afgesproken
klassement: klassement ranglijst leaderboard winnaar gewonnen vergelijken compare wedstrijd vergelijk winner won beste2
melding: melding meldingen notificatie notificaties notification notifications pushbericht pushberichten berichten bericht seintje trilt trillen berichtje gewaarschuwd waarschuwing push
kwijt: kwijt kwijtgeraakt verloren vermist missing
verdwaald: verdwaald verdwalen lost
zichtbaar: zichtbaar onzichtbaar volgen gevolgd tracked bespioneren meekijken
prive: privacy prive geheim openbaar private avg gdpr gegevens data2 verkocht advertenties reclame cookies persoonlijk personal
login: inloggen login account registreren wachtwoord password google signup aanmelden ingelogd email mailadres emailadres
uitlog: uitloggen uitlog logout verlaten afmelden leave
offline: offline internet wifi bereik ontvangst signal verbinding2 netwerk network vliegtuigstand downloaden download gedownload binnenhalen hotspot
data: data dataverbruik roaming databundel bundel mb verbruik verbruikt 4g 5g
opslag: opslag opslagruimte ruimte geheugen storage space schijfruimte groot2
batterij: batterij accu battery stroom powerbank leegtrekken energie opladen laden2 stroomverbruik
update: update updaten updates bijwerken versie version bijgewerkt nieuwste verouderd upgrade vernieuwen geupdate
nieuw: nieuw nieuwe new nieuws nieuwtjes veranderd changed changelog wijzigingen changes
android: android apk playstore samsung pixel huawei xiaomi oneplus
iphone: iphone ios appstore ipad apple safari
beginscherm: beginscherm startscherm installeren install installatie homescreen snelkoppeling geinstalleerd installed pwa
gebied: skigebied skigebieden gebied gebieden resort resorts dolomieten oostenrijk austria vallees sellaronda italie thorens courchevel meribel
telefoon: telefoon phone mobiel telefoons toestel gsm tablet
vandaag: vandaag today ochtend ochtends morning ochtendscherm vanochtend
tips: tips tip popup popups
harry: harry marmot beest robot chatgpt ai mens bot chatbot
helpdesk: helpdesk vraag vragen question questions klantenservice support
uitleg: uitleg uitleggen handleiding rondleiding tutorial manual instructie gids howto werkwijze uitgelegd snap begrijp
probleem: stuk kapot fout bug broken crasht vastloopt hapert traag slow langzaam error probleem storing hangt frozen foutmelding
klopt: klopt kloppen onjuist wrong incorrect verkeerd verkeerde ernaast betrouwbaar accurate accuraat vertrouwen trust onnauwkeurig nauwkeurig fout2 anders2
stand: stand liftstand actueel live vers ververst verversen refresh bijgewerkt2 realtime
onbekend: onbekend unknown
taal: taal language engels english frans french duits german vertalen translate spanish deutsch francais
gratis: gratis free betalen kosten kost prijs price cost costs betaald geld abonnement subscription premium euro
skipas: skipas skipass liftpas liftpass skipassen skipasje dagkaart liftkaart
reserveer: reserveren reservering reservation book boeken booking geboekt tafel table reserveer
officieel: officieel officiele official bron bronnen openstreetmap source sources osm
punt: punt pin marker speld markering markeren prikken
tempo: tempo pace langzamer
melden: melden doorgeven gemeld report doorgeef aangeven rapporteren waarschuwen
idee: idee suggestie feedback klacht verzoek contact voorstel request
kaart: kaart map maps kaartje2 pistekaart plattegrond
app: app apps applicatie website site programma2 application
hulp: hulp help helpen
bord: bord borden sign signs touw lint
wens: rustig2
tijdstip: tijdstip
tijd: tijd tijden time times uur uren hours duur duurt minuten duren
snowboard: snowboard snowboarden snowboarder board snowboarding boarden
leeg: leeg empty blank wit niks niets nothing
waarbenik: waarbenik
samen: samen together
aan: aan aanzetten activeren enable aanstaan
uit: uit uitzetten disable uitschakelen uitstaan
telling: hoeveel tellen telt geteld count counting aantal vaak keer
gemiddeld: gemiddelde average gemiddeld
vannacht: vannacht
teruggaan: terug terugweg back beneden omlaag down
plaatsnaam: plaatsnaam chatel morzine avoriaz morgins linga champery torgon champoussin montriond ardent lindarets joux plaine mossettes abondance vallei dorp dorpen village villages dal bestemming
uitleg: rondleiden begeleiden instructies instructions guide wegwijs gebruiksaanwijzing
praat: typen typ luistert hoort verstaat siri assistent opdracht handschoenen handsfree besturing mond control speak listen dictate
zoek: zoekfunctie nergens naam name heet noemen where2
kleur: moeilijkheidsgraad difficulty levels niveau niveaus makkelijkst gestreepte dunne
gps: gpsje mezelf midden volg follow volgt bevind rijd standpunt pinpoint dot lagging springt verspringt
toestemming: toestemming toegang permission permissions geweigerd toestaan access denied allow machtiging
3d: bergen opzij zijkant terrein flatten terrain
draai: omdraaien turn upside schuif schuiven verschuiven rechtzetten recht turned
satelliet: beelden bovenaf bomen huizen echte
stijl: folder poster kaartbeeld lelijk dikkere breder mooiere prettier eruitzien eruitziet uitzicht2 vormgeving
laag: rommelig clean namen overzichtelijk tekentjes symbooltjes scherm2
vlak: vaart skate boring uitlopen vals schuiven2 afzetten doorskaten duwen geel gele klunen vastlopen
sleeplift: liftschotel beugel beugellift teller
kleurenblind: blind onderscheiden kleurenblindheid deuteranoop
punt: neergezet drop vlaggetje skiberging pinnetje stipzetten
favoriet: lijstje bovenaan hartje bucket like liked
afvink: gereden reed completionist afstrepen verzamel left overgebleven mark list volledig compleet
steil: steiler steilst steilere steepness steeper graad steepest daling dalen gedaald verval
hoogte: top hoogste
vlieg: virtueel preview tevoren alvast vogelvlucht voorproefje through
breed: verras uitzicht view geschikt gevorderden korte lekker2 knieen bijzonder prachtig prachtige gezellig leukere cruisen cruising
beginner: simpels simpele nursery bunny oefenweide durf eng enge angst scared beginning novice lesje veilige
probleem: sloom laggy keeps schokt reageert reageren vastgelopen vast2 ermee knoppen opnieuw2 opstarten crashing stuck2 freeze freezes traagheid haperen loading storingen defect mankeert haperend zwart2 nietwerkt weigert
stop: annuleren cancel opzeggen kruisje einde eindigen finish afronden halt klaar
route: geraak reach way afslag afslagen afgeslagen onderweg reroute berekenen berekent omleiding rijroute paden komen2 vervoer2
opties: houdt rekening niveau2 aanpassen wijzigen veranderen wijzig verander change edit bewerken
huis: apartment accommodation verhuisd overnacht overnachting overnachtingsplek logeer logeert verblijven visible2 inbrekers onderkomen gite
laatstelift: deadline omkeren uiterlijk latest halen2 redden sluitingstijd2
gemist: vastzit gestrande
bus: stapt opstappen uitstappen instappen overstap catch lijnbus buschauffeur chauffeur
dienstregeling: busschema volgende last2 nachtbus rijdt zondag vanavond
laat: opdagen voorbij bekennen showing komtniet
raar: raar rare gek gekke weird vreemd vreemde strange omweg omwegen onmogelijk belachelijk onlogisch
wacht: liftrit2 rekent include korter
tempo: racer langer slower takes longer estimated aankomsttijd schatting2 krap korter2 haast gehaast rijtempo looptempo
stap: stap stappen step next afslaan aanwijzing aanwijzingen gesproken spoken guidance aankomst arrival gearriveerd eruit
geluid: geluid sound mute stil2 toon volume geluiden
kijk: rechts links veld richten point points berg bergnaam bergen2 oriënteren orienteren orientatie waarheen
klopt: kalibreren calibrate compleet2 war verschuift foute onjuiste juist gelijk nauwkeurigheid verschil verschillen verschilt differ differs different difference afwijking afwijkt overdreven hoger hogere lager higher lower meer2 minder
rondje: meeste meest most efficient value liftrit yoyo steeds2 dezelfde
open: bedrijf vroeg eerste2 avondskien operationeel available beschikbaar toegankelijk bereikbaar aan2
stand: recent outdated updated info informatie laatst vandaan old oud oude verouderde gegevens3
bord: rope hing gespannen net3 paal
dicht: afgezet geblokkeerd2 gestremd
deels: deels half halve gedeeltelijk gedeelte partly partially klaargemaakt klaarmaken voorbereiding
prep: geprepareerd geprepareerde prepareren geveegd gewalst gewalste walsen groomed grooming groomer groomers freshly pistenbully pistebully pistenbullys machine machines rupsvoertuig ratrak corduroy ribbeltjes aangeveegd bewerkt
verbinding: buitenland paspoort crossing connected portes soleil doorgang
onbekend: vraagteken vraagtekens ontbreekt ontbreken missing2
weer: jas dikke droog komst zonneschijn2 weertype klimaat sneeuwstorm weerkaart
mist: potdicht laaghangende vlek stralend trekt
zon: middagzon ochtendzon zonkant schijnt smiddags zonnekaart zonuren
schaduw: verdwijnt vlekken
sneeuw: verse fresh depth dik deep overnight centimeters natuursneeuw kunstsneeuw poederdag sneeuwpak sneeuwkanon inch bijgevallen
ijs: harde hard zacht bulten bulterig kale stenen ondergrond bare patches smeltende smelt gesmolten condition sneeuwtoestand hobbel bult rotsen grasplekken rul sorbet betonnen spiegelglad
gevaar: gevaar gevaarlijk gevaarlijke risk risico danger dangerous veilig safe veiligheid lawinerisico lawineniveau lawineschaal level stabiel
druk: packed kerstvakantie massa busiest area2 mensenmenigte uitgestorven leeg2 drukste drukker gezinnen
wind: gusts stilgelegd vanwege windkracht2 waai storm2
eten: terecht vegetarisch frietje borrelen grab pub kaasfondue raclette tartiflette lunchplek lekkers dorstig menu menukaart menukaarten kaartlezen2 vegan glutenvrij dessert soep
drinken: borrel warme2 chocolate hot2 water2 wijntje cocktail
terras: buiten outside ligstoel sit bakken2 zonneterras uitbuiken
winkel: kopen koop buy zonnebrand medicijnen paracetamol croissants skibril helm skistok stokken baguette batterijen kaas drogisterij tabak sigaretten souvenir souvenirs
skiwinkel: blunt tuned onderhoud kapotte bot schoenen skischoen skischoenen botte sleutelen snowboardschoen wasje2
hulppost: pijn zeer pleister verstuikt verstuikte enkel knie pols center hoofdpijn blaar voel blessure geblesseerd wond verzwikt duizelig hoogteziekte onderkoeld bevroren2 spalk
bel: bel bellen belt call calls gebeld nummer number telefoonnummer opbellen roept
mijndag: dag day geskied skied skieden skiede meting log ritten rit skistatistieken gps2 activiteit sessie workout
schermuit: rugzak keep intussen ondertussen muziek luisteren wegstoppen
gat: gat gaten middag helft vergeten rechte onvolledig incomplete ontbrak overgeslagen2 vergat
snelheid: maximale max maximum hoogste2 haalde record2 kph mph
pauze: stilgestaan onderbreken rusten verdeling actieve hoelang spent longest
speel: play animatie again spoor track2 terugkijk
weekje: weekoverzicht overzicht overzichtje verslag dagboek previous eerdere summary samenvatting maandag dinsdag woensdag donderdag vrijdag zaterdag jaar2 jaaroverzicht
wis: rid autorit vergeet uitschrijven forget wipe everything achterlaten nul
exporteer: doorzetten move overzetten2
importeer: overzetten load bring sync health synchroniseren synchronisatie
bestand: deelknop logbook exportbestand
tegelijk: tegelijk naast allebei beide both dubbel bijten tegelijkertijd simultaan two
plan: zullen verzin bedenk verrassingsdag tour regel2 schema agenda route2
stops: meerdere multiple volgorde ertussen bestemmingen punten via2 langs onderweg2
planlift: haalbaar realistic speling behind achterlopen achter uitlopen2 haalt
deel: thuisfront social media opscheppen story2 meegaan
filmpje: wazig fails halverwege render exporteert
foto: kiekjes kiekje plak genomen maakte camerarol fotorol album galerij gallery afbeeldingen selfies
gopro: actiecamera helmcam footage action
klok: datum uurtje
nieuwtel: nieuwtel
dagbeeld: dagbeeld
val: wipeout wipeouts wipe gestruikeld struikelen tumble tumbles tumbled
nietmee: nietmee
vertrekpunt: vertrekpunt startpunt beginpunt vertrekplek startplek
grijs: grijs grijze grijzig grijsje grey gray
overboven: overboven
land: land landen country countries
melding: buzz buzzes notify notified alerted ping piepje pushmelding
upload: uploaded online geupload cloud server servers
ster: drama geweldig geweldige mening rapportcijfer onvoldoende loved hated slechtste waardeloze verschrikkelijke vonden vond oordeel blokkeer blokkeren rotpiste vreselijke vreselijk afschuwelijk top2 waardeloos liefste hekel
nood: aanspreekbaar beweegt bedolven opstaan heli noodsituatie ernstig hersenschudding verdraaid boom2 heartattack ademen
kwijt: spoorloos teruggekomen answering
kindje: kindje zoontje zoon dochter dochtertje kid son daughter
verdwaald: beland geraakt2
val: lag lig onderuitgegaan valse valteller grond snuit bek gezicht2 geduikeld neergaan
alarm: test testen proberen valbeveiliging functie2 detect alert switch2 gepiep signaal noodsignaal
automatisch: automatisch automatically vanzelf automatic zelfstandig
offpiste: couloir ongebaande buitenom tree itineraire bomen2 bosje kloof
langlauf: loipe langlaufloipe winterwandeling sneeuwschoenwandeling wandelpad slee2 sleetje hike snowshoeing
groep: clubje team familie gezin groepsnaam allen vriendenclub kring wij2 broer zus ouders vader moeder vrouw man2 collega collegas jan2 kameraad kameraden makkers
uitnodig: voeg persoon personen meedoen aansluiten2 join toetreden uitgenodigd binnenlaten
zichtbaar: invisible stalken history visible bespied verstoppen2 waarnemen
nietzien: disappeared verdwenen verdween
afspreek: centraal arrange verspreid shall ontmoeting afzeggen verzetten bijeenkomen hergroeperen
klassement: dagtotalen podium strijd onderlinge verst vaakst onderling koning kampioen2 scores
melding: trillingen vibrating alerts mededelingen seint
uitlog: opheffen ontbinden eruitgooien kick gooien koos vertrekken2
telefoon: gestolen gekocht spullen overstappen transfer meenemen meeverhuizen
login: verplicht mail gebruikersnaam registration required gast registratie wachtwoorden user
coordinaten: coordinaten coordinates lat lng exacte breedtegraad lengtegraad gpscoordinaten
offline: vliegtuigmodus klaarzetten voorbereiden without3 netwerkverbinding dekking coverage
opslag: gb disk full size vrijmaken enough schijf zwaar2 installatiegrootte
data: mobile usage besparen vreet gebruikt gb2 internetkosten
batterij: drain drains power zuinig kou energiebesparing spaarstand vermogen
update: check versienummer laden ophalen
nieuw: functies features toegevoegd snufjes additions veranderingen kwamen verbeterd verbeteringen
website: browser chrome firefox computer laptop pc desktop
android: veilig2
beginscherm: bureaublad snelstart
letters: klein kleine kleiner piepklein bigger larger ogen slechtziend bril vergroot read groot size2 vergrootglas
donker: mode verblind bed bright fel2 verblindend wit2
gebied: areas trois tignes fassa gardena selva wolkenstein corvara canazei arabba ortisei badia menuires orelle tania pralognan alpen andorra italy tirol zillertal alpe huez ischgl gemeente2
prive: anoniem sell verklaring privacyverklaring spioneert vreemde stored recht2
kopie: copy veiligheidskopie raak
vandaag: every daily overview briefing openspringt dagoverzicht ochtendoverzicht blad elkemorgen
tips: hints adviezen popjes irritante irritant stoort
harry: dier human kunstmatige intelligentie real gevoel hierachter handige wezen artificial
helpdesk: medewerker chatgeschiedenis person chat gesprek reads
idee: feature klagen verbeterpunt maker makers programmeur ontwikkelaar developer bouwer bedenker mis
bestaat: bestaat bestaan ontbrekende
taal: nederlands languages dutch
gratis: pay paid hiervoor verdienen aankopen proefperiode verborgen kostte goedkoop
officieel: papieren ontbrekend compleet3
kanniet: beperkingen beperking limitations limits nadelen nadeel zwakke tekortkomingen
skipas: dagpas kassa poortje poortjes ticket tickets office korting pasje pas passen2 weekpas
geldig: geldig valid
sport: skier ski skis skien skiing skied2 skiers
parkeren: parkeren parkeer parkeerplaats parkeerplaatsen parkeerplek parkeergarage parking park
liftvast: gestopt stilstaat hangen hangt
eten: pannenkoek pannenkoeken crepe crepes wafel wafels kebab hamburger hamburgers mcdonalds snackbar friet patat broodje broodjes soepje salade biefstuk vlees vegetarier ontbijt ontbijten breakfast dinner diner snack toetje ijsje taart croque
skiwinkel: waxen wax glijden slijpen skionderhoud kanten
harry: animal beest dieren bever marmot marmotje mascotte knuffel poppetje
weer: vannacht vriezen celsius min graden buien bui opklaren opklaringen
snelheid: hoogstesnelheid kmh
gebied: verkeerdgebied skioord skioorden
`;
// hele uitdrukkingen, in deze volgorde. Links wat er staat, rechts waar het in verandert
const ZIN = [
  [/\bgraden (?:helling|steil)\b|\bhelling (?:van|heeft|is)\b/g, 'steil'], [/\b(?:starting|start|departure) (?:point|place|location)\b/g, 'vertrekpunt route'], [/\b(?:grijs|grijze|grey|gray) (?:\w+ )?(?:vlak\w*|vlek\w*|waas|sluier|gebied\w*|areas?|patch\w*|stuff|deel|delen|stuk\w*|zones?)\b|\b(?:stuk\w*|delen|kaart|map|berg|bergen)(?: \w+){0,3} (?:grijs|grey|gray)\b/g, m => `${m} grijs mist`],
  [/\bop (?:mijn|m n|zijn|haar|onze) (?:\w+ )?(?:bek|plaat|gezicht|kont|gat|snuit|snufferd|smoel|giechel|neus|kin)\b/g, 'gevallen'], [/\bsteeds (?:maar )?(?:opnieuw|weer) (?=.*\blift)|\blift\b.*\b(?:steeds (?:maar )?(?:opnieuw|weer)|again and again|over and over)\b/g, 'lift rondje '],
  [/\b(?:les )?(?:3|drie) valle\w*\b/g, 'trois vallees'], [/\b(?:is|was) (?:\w+ )?niet waar\b|\bnot true\b/g, 'klopt niet'], [/\bnaar (?:de |het |een )?(?:dorp|plaatsnaam|piste|lift|restaurant|les crosets|les gets) (?:te )?(?:gaan|komen|rijden|skien)\b/g, m => `${m} route`],
  [/\bgrijze? (?:stip|bolletje|punt|puntje|cirkel)\b|\b(?:grey|gray) dot\b/g, 'gps stip klopt niet'], [/\bhoe veel\b/g, 'hoeveel'], [/\b(hoe (?:steil|moeilijk|breed|zwaar)|how (?:steep|hard|wide|difficult)|hoeveel procent) (?:is|zijn|ligt|are) (?!(?:dat|dit|die|deze|een|the|this|that|hij|it|het) |(?:it|hij|het|dit|dat)$)(?:(?:de|la|le|les|l|the) )?(.+)$/g, (m, a, b) => onbekend(b) ? `${a} is piste` : m], [/\b(?:hoe lang|how long) (?:is|are) (?:(?:de|la|le|les|l|the) )?(.+)$/g, (m, b) => /^(?:piste|afdaling|run|slope)\b/.test(b) || onbekend(b) ? 'lengte piste' : m],
  [/\b(?:my|mijn) (?:ski ?)?(?:day|dag)\b/g, 'mijndag'], [/\bles (?:gets|crosets|lindarets|prodains)\b|\bpre (?:la|de la) joux\b|\b(?:super|petit|la chapelle) ?(?:chatel|d abondance|dabondance)\b|\bplaine dranse\b/g, 'plaatsnaam'], [/\bportes du soleil\b/g, 'skigebied'], [/^ ?(?:\w+ )?(?:moet|moeten) (?:\w+ ){0,4}(?:nodig|plassen|poepen|piesen|kakken) ?$|\bhoge nood\b/g, 'wc'], [/\b(?:staat|staan|zit|zitten) er niet (?:op|bij|tussen)\b/g, 'nietzien'], [/\b(?:veel |zo |erg )?te (?:wit|fel|licht|helder)\b/g, 'donker scherm'], [/\b(?:zet|plaatst|toont) (?:me|mij)\b(?! op on)/g, 'gps klopt'], [/\btussen de bomen\b/g, 'offpiste'], [/\b(?:horloge|watch|garmin) (?:staat|zegt|geeft|says|shows)\b/g, 'slopesapp klopt snelheid'], [/\b(?:waar|waarin) .*niet goed in\b/g, 'nadelen'], [/\bwelke (?:piste|afdaling|run|helling|lift) (?:ik (?:nu |hier )?(?:op )?|(?:ben|zit|sta|rijd) ik)(?:ben|zit|sta|rijd|op)?\b|\b(?:what|which) (?:slope|piste|run) am i\b/g, 'waarbenik gps piste'], [/\bski patrol (?:number|nummer|phone)\b/g, 'pistedienst nummer hulppost'], [/\b(?:mis|mist|missen|missing|ontbreekt|ontbreken) (?:\w+ ){0,3}(?:afdaling\w*|rit\w*|run|runs|uur|uren|stuk|dag|middag|ochtend)\b/g, 'gat mijndag'], [/\bgo pro\b/g, 'gopro'], [/\b3 d\b/g, '3d'], [/\bqr code\b/g, 'qrcode'], [/\bapple watch\b/g, 'applewatch'], [/\bapp ?store\b/g, 'appstore'], [/\b(?:google )?play ?store\b/g, 'playstore'], [/\bski tracks\b/g, 'skitracks'], [/\bapple health\b/g, 'horloge importeren'],
  [/\b(from|in|than|to|use|using|with|like|dan|uit|met|naar|van|zoals|en|door|vanuit|door|of|ook|mijn|bij|laat|liet|heb|had|maar|omdat) slopes\b(?! (?:are|look|is))/g, '$1 slopesapp'], [/^slopes\b(?! (?:are|look|near|open|in|for|with))|\bslopes (?=(?:zegt|geeft|app|says|shows|gives|file|bestand|heeft|dag|had|export\w*)\b)/g, 'slopesapp '],
  [/\b(?:google maps|google earth)\b/g, 'satelliet kaart'], [/\b(?:home ?screen|start ?scherm|begin ?scherm)\b/g, 'beginscherm'], [/\b(?:dark|night) ?mode\b|\bdonkere? (?:modus|stand)\b/g, 'nachtmodus'], [/\bfirst aid\b|\beerste hulp\b/g, 'ehbo'], [/\bski patrol\b/g, 'skipatrol'],
  [/\bt bars?\b|\b(?:drag|button|surface) lifts?\b/g, 'sleeplift'], [/\boff ?pistes?\b|\bbuiten de pistes?\b|\bnaast de pistes?\b|\bdoor het bos\b|\bin het bos\b/g, 'offpiste'], [/\bcolou?r ?blind\b/g, 'kleurenblind'], [/\baugmented reality\b/g, 'ar'],
  [/\b(?:laatste|last) (?:lift|gondel|gondola|stoeltjeslift|chairlift)\b/g, 'laatstelift lift'], [/\b(?:ski ?pass?|lift ?pass?|dagkaart)(?:sen|es)?\b/g, 'skipas'],
  [/\b(?:dicht ?bij|dichtst(?:e |)bijzijnde|dichts ?bij ?zijnde|dichts ?bij(?:zijnde?)?|vlakbij|in de buurt|hier ergens|near ?by|near me|nearest|closest|close to me|hier dichtbij)\b/g, ' '],
  [/\bhoe laat\b|\bvanaf hoe laat\b|\btot hoe laat\b|\bwanneer\b|\bwhat time\b|\bwhen\b/g, 'tijdstip'], [/\bhoe (?:hard|snel) (?=(?:ik|ging|ga|reed|rijd|was|ben|heb|ski|we|wij|did|jij|je)\b)|\bhow fast\b/g, 'snelheid '], [/\b(?:te|too) (?:laat|late)\b/g, 'telaat'],
  [/\b(?:where am i|waar (?:ben|zit|sta) ik(?: nu| hier)?|waar ik (?:nu |hier )?(?:ben|sta|zit))\b/g, 'waarbenik gps'], [/\bgeen idee waar\b|\bweet niet (?:meer )?waar\b|\bde weg kwijt\b/g, 'verdwaald'],
  [/\b(?:geen hand voor ogen|(?:zie|zien) (?:helemaal |hier |bijna |echt )*(?:niks|niets|geen steek|geen moer)(?! (?:bij|op|in|van)\b)|cant see (?:anything|a thing))\b/g, 'mist'], [/\bwhite ?out\b/g, 'mist'],
  [/\b(?:werkt|werken|doet|doen|lukt|gaat|opent|laadt|reageert) (?:\w+ )?(?:het |hij |ie |ze |er |echt |helemaal |nog |meer |steeds |weer |nu |gewoon |ook |al |zo )*niet\b|\b(?:not|doesnt|isnt|wont|dont) (?:work|working|load|loading|open|opening)\b|\bdoet (?:niks|niets|raar)\b|\bloopt vast\b/g, 'stuk'],
  [/\b(?:klopt|kloppen) (?:\w+ ){0,3}(?:niet|niks|niets)\b|\b(?:is|are|was) (?:wrong|incorrect|not right|fout|verkeerd)\b/g, 'klopt niet'],
  [/\b(?:turn|switch|zet|zetten) (?:\w+ ){0,3}(?:off|uit)\b|\b(?:turn|switch|shut) off\b|\buit (?:te )?(?:zetten|schakelen|doen)\b|\b(?:kan|mag|moet) (?:\w+ ){1,3}uit$/g, m => m.replace(/\b(?:turn|switch|off|zet|zetten)\b/g, '') + ' uitzetten'],
  [/\b(?:turn|switch|zet|zetten) (?:\w+ ){0,3}(?:on|aan)\b|\baan (?:te )?(?:zetten|doen)\b/g, m => m.replace(/\b(?:turn|switch|on|zet|zetten)\b/g, '') + ' aanzetten'],
  [/\b(?:scherm|screen|telefoon|phone) (?:\w+ )?(?:uit|off|dicht|op slot|locked)\b|\block ?screen\b|\b(?:in|uit) (?:mijn |m n |de |je |mn |my )?(?:broek|jas|binnen)?(?:zak|jas|pocket)\b|\bop slot\b/g, 'schermuit'], [/\b(?:blijf|sta|blijven|kom|val|valt|keep)(?: ik| we| steeds| dan| er| altijd)* (?:stil ?staan|stil|steken|getting stuck)\b/g, 'stilvallen'],
  [/\b(?:op|naar|in) (?:de|een|het) (?:andere|zelfde) (?=app)/g, 'andereapp '], [/\b(?:andere|other|different|another) apps?\b/g, 'andereapp'], [/\bniet (?:meer )?(?:open|draaien)\b/g, 'dicht'], [/\b(?:deze|die|hele|all|this|whole) (?:week|vakantie)\b/g, 'week'],
  [/\b(?:naam|namen) van (?:die|deze|de|dat) (?:berg|bergen|top|toppen)\b|\bwelke (?:berg|bergen|top) (?:is|zie|zijn)\b/g, 'bergtop'], [/\bwelke kant\b|\bwhich way\b|\bwaar ?heen\b/g, 'richting'], [/\bop (?:de|een) kaart\b|\bon the map\b/g, 'opdekaart'],
  [/\b(?:hoe vaak|how many times|how often)\b/g, 'vaak'], [/\b(?:hoeveel|how much|how many)\b/g, 'hoeveel'], [/\bhoe (?:lang|long)\b|\bhow long\b/g, 'duur'], [/\bhoe ver\b|\bhow far\b/g, 'afstand'], [/\bzelf stops?\b/g, 'stops'],
];
// twee dingen die samen iets anders betekenen dan los: [alles wat erin moet staan, wat er niet in mag, wat dan weg kan, wat erbij komt]
const SAMEN = [
  [[/\b(?:camera|cameras|cam|cams|beelden|live)\b/, /\b(?:dorp\w*|village|plaatsnaam|berg|bergen|top|boven|resort|gebied|town|mountain|piste|lift|plein|meer|daar)\b/], /\b(?:mijn|my|gopro|helm\w*|actie\w*|foto|fotos|360|insta\w*|koppel\w*|slopes)\b/, /\b(?:camera|cameras|cam|cams|beelden|live|hangt|hangen|staat)\b/g, 'webcam'],
  [[/\b(?:zonder|weinig|minste?|niet|geen|nooit|minder|zo min mogelijk|no|not|avoid|hekel|without|less|least|korte)\b(?: \w+){0,6} (?:wacht\w*|rij|rijen|wachtrij\w*|queues?|queueing|waiting|lines?|lift|liften|stoel|tijd kwijt)\b/, /\b(?:veel|meeste?|lots?|most|mogelijk|meters|kilometers|langste|piste|pistes|ski|skien|doorskien|skiing|afdaling\w*|runs)\b/], /\b(?:waarom|klopt|rekent?|telt|include|laatste|open|dicht|sleeplift|anker|tijden|bus|brug|route)\b/, /\b(?:wacht\w*|rij|rijen|wachtrij\w*|queues?|queueing|waiting|lines?|zitten|hekel|avoid)\b/g, 'rondje'],
  [[/\b(?:boven|daarboven|top|up there|summit|op de berg|on the mountain)\b/, /\b(?:hoe|how|what|whats|kijken|kijkje|zien|see|spieken|peek|check|is het|is it)\b/, /\b(?:nu|now|eruit|uitziet|look|looks|looking|like|mooi|helder|even|hoe het|er ?bij|peek|spieken|kijkje|zicht|op dit moment|momenteel|currently)\b/], /\b(?:kom|komen|naar boven|get|go|route|hoogte|hoog|lift|laatste|steil|hoeveel|koud|warm|graden|wind|waait|sneeuw\w*|restaurant|eten|snel\w*|open|dicht|zoek\w*|scherm|blad|knop|groep|van boven af|balk)\b/, /\b(?:boven|top|mooi|helder|look|looks|looking|eruit|uitziet|weer)\b/g, 'webcam overboven'],
  [[/\b(?:vandaag|today)\b/, /\b(?:kort|in een keer|in 1 keer|oogopslag|glance|overzicht\w*|samenvatting|summary|recap|bij elkaar|op een rij|alles over|alles van|rijtje|short|quick|snel|voor ?staat|te wachten|everything|weten|need to know|belangrijk\w*)\b/], /\b(?:week|weken|vakantie|reis|holiday|dagen|gisteren|gereden|geskied|mijn (?:ski ?)?dag|my (?:ski ?)?day|groep|uit|off|gevallen|van mij|over mij)\b/, /\b(?:kort|keer|elkaar|rij|samenvatting|summary|recap|overzicht|weten)\b/g, 'vandaag dagbeeld'],
  [[/\b(?:niet|geen|not|cant|wont|nie)\b(?: \w+){0,3} (?:mee|meega|meegaan|meedoe|meedoen|join|joining|coming|come|erbij|bij zijn|bij|make it)\b|\b(?:haak|haken)\b.*\baf\b|\b(?:sla|slaan|skip)\b.*\b(?:lunch|plan|afspraak|dag|over)\b|\bblijf\b.*\b(?:bed|thuis|binnen|huisje|hotel)\b|\b(?:afmelden|afzeggen|afhaken|afzeg)\b.*\b(?:plan|morgen|lunch|afspraak|vandaag|tomorrow|groep|vanmiddag)\b|\bzeg\b.*\baf\b.*\b(?:plan|morgen|lunch|afspraak)\b/, /\b(?:ik|we|wij|i|im|me|mij|ons|you|group)\b/], /\b(?:rekent?|telt|tellen|neemt|loopt|lift|kopie|gpx|route|foto\w*|telefoon|stip|kaart|gegevens|uitloggen|verlaten|horloge)\b/, /\b(?:afmelden|afzeggen|meedoen|meedoe|weten)\b/g, 'nietmee'],
  [[/\b(?:al|already|eerder|nog niet|nog|not|havent|yet|still)\b/, /\b(?:geweest|gehad|gereden|geskied|gedaan|deed|doen|over|left|done|been|skied|did|mis|missen|missing|was ik|was i)\b/, /\b(?:waar|welke|which|where|piste|pistes|slope|slopes|runs|kaart|map|over om te)\b/], /\b(?:gevallen|tijd|plek|parkeer\w*|kamer\w*|dagen|gisteren|uur|rit|import\w*|opname|lift|restaurant|gegeten|rij|foto\w*|iemand|groep|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)\b/, /\b(?:waar (?:ben|was) ik|waar ik|kaart|map|missing)\b/g, 'afvink'],
  [[/\b(?:later|nog eens|volgende keer|terug ?vinden|weer (?:terug ?)?vinden|lijstje|bookmark|pin|onthoud\w*|vergeten|remember|vast ?houden|hou\w*\b.*\bvast|markeer|markeren|bewaar|bewaren|opslaan|save|keep)\b/, /\b(?:restaurant\w*|resto|eten|berghut|hut|hutje|tent|tentje|eetadres|adresje\w*|adres|cafe|bar|zaak|zaakje|place)\b/], /\b(?:mijn plek|thuis|auto|route|plan|foto\w*|kopie|gegevens|dagen|hotel|mij|open|reserv\w*|slaap\w*)\b/, /\b(?:restaurant\w*|resto|eten|berghut|hut|hutje|tent|tentje|eetadres|adres\w*|cafe|bar|zaak|zaakje|place|leuke?|vast|vinden|vanavond|later)\b/g, 'favoriet bewaren'],
  [[/\b(?:bewaard?|bewaren|bewaart|opgeslagen|opslaan|slaan|slaat|sla|verzamel\w*|houden|houdt|weten|weet|collect\w*|store\w*|keep|know|save|track)\b/, /\b(?:(?:over|van|about|on|from) (?:mij|me|ons|us|mijn|gebruikers|users)|wat (?:\w+ )?(?:slaan|bewaren|verzamelen|houden|weten|slaat|bewaart|verzamelt|houdt) (?:jullie|ze|de app|die app)|what (?:\w+ )?(?:do|does|data) (?:you|they|the app|it) (?:collect|store|keep|know|save|track)\w*|(?:gegevens|data|informatie|info)\b.*\b(?:app|jullie|you|me|mij))\b/], /\b(?:kwijt|terug|foto\w*|dagen|restaurant|piste|pistes|plek|gps|route|snelheid|gevallen|telefoon|waar|wie|mb|bundel|internet|gebruikt|slaapt?|slaap)\b/, /\b(?:bewaard?|bewaren|bewaart|opgeslagen|opslaan|slaan|slaat|sla|verzamel\w*|houden|keep|collect\w*|store\w*|save|data)\b/g, 'privacy gegevens'],
  [[/\b(?:gegevens|data|informatie|info|wat ik|foto\w*)\b/, /\b(?:veilig|safe|wat gebeurt er met|what happens (?:to|with)|doorgegeven|doorsturen|verkoop\w*|sell)\b/], /\b(?:lawine\w*|piste|gevallen|val|telefoon|internet|kwijt|bundel)\b/, /\b(?:veilig|safe|data)\b/g, 'privacy gegevens'],
  [[/\b(?:telefoon|telefoons|mobiel|mobiele|mobieltje|toestel|phone|iphone|gsm|scherm|screen)\b/, /\b(?:kwijt|weg|stuk|kapot|gestolen|gejat|verloren|lost|broke|broken|stolen|gebroken|oude|old|nieuw|nieuwe|new|ander|andere|another|water)\b/, /\b(?:dagen|days|terug|terugkrijgen|back|alles|gegevens|spullen|overzetten|nieuwe?|new|andere?|another|old|oude|en nu|wat nu|gestolen|stolen|kwijt|lost|stuff|everything)\b/], /\b(?:batterij|accu|update|versie|groot|stip|schermuit|ziet er|uiterlijk|look|gebied|knop|blad|ander scherm|letters)\b/, /\b(?:nieuwe?|stuk|kapot|gestolen|gejat|kwijt|weg|scherm|dagen|days)\b/g, 'nieuwtel'],
  [[/\b(?:samsung|pixel|iphone|android|huawei|toestel|telefoon|phone|mobiel)\b/, /\b(?:alles|dagen|days|skidagen|spullen|gegevens|foto\w*)\b/, /\b(?:over|overzetten|mee|meenemen|naar|move|transfer|redden|terug|restore|verhuiz\w*)\b/], /\b(?:batterij|accu|ruimte|groot|pc|computer|gopro|camera)\b/, /\b(?:samsung|pixel|iphone|android|huawei|nieuwe?|new|dagen|days|skidagen)\b/g, 'nieuwtel'],
  [[/\b(?:laat|zegt?|vertelt?|hoor|krijg|merk|weet ik|ping|let me know|tell me|hear|geeft)\b/, /\b(?:als|wanneer|when|if|dat|bij|anything)\b/, /\b(?:groep|vriend\w*|iemand|anderen|rest|group|friends?|someone|others)\b/, /\b(?:nieuw\w*|stuurt|bericht\w*|beslis\w*|voorstel\w*|afspra\w*|plan|plans|posts?|iets|something|changes?|verander\w*|gebeurt|signaal)\b/], /\b(?:gevallen|val|valt|viel|crash\w*|112|alarm|waar|locatie|kijkt|ziet|hard|foto\w*)\b/, /\b(?:plan|plans|voorstel|nieuwe?|iemand|vrienden|someone|anderen|laat|stuurt|signaal)\b/g, 'melding groep'],
  [[/\b(?:vanuit|vanaf|starting|start|starten|begin|beginnen|vertrekken)\b/, /\b(?:route|niet vanaf hier|in plaats van|instead|niet waar ik)\b/, /\b(?:dorp|piste|lift|restaurant|plaatsnaam|car park|parkeerplaats|hotel|hier|here|bij|in|from|at)\b/], /\b(?:bus|tijdstip|hoe laat|stoppen|mijndag|opname|tik)\b/, /\b(?:car park|parkeerplaats|hotel|starting|start|starten|begin|beginnen|vertrekken|plan|lift|piste|bij mij|in plaats van|instead)\b/g, 'route vertrekpunt'],
  [[/\b(?:kijk|kijken|zien|see|look|hangt|hangen|hebben ze)\b/, /\b(?:even|live|nu|now|camera|cam)\b/, /\b(?:plein|dorp|village|straat|plaatsnaam)\b/], /\b(?:kaart|route|bus|restaurant|open|waar|kom|mijn|afstand|foto\w*)\b/, /\b(?:kijk|kijken|zien|hangt|hangen|camera|cam|live)\b/g, 'webcam'],
  [[/\b(?:ander|andere|anders|another|different|elders|other|elsewhere|zelf|wijzig\w*|verander\w*|change|kiezen|choose|dan waar)\b/, /\b(?:vertrek\w*|start\w*|begin\w*|vanaf|from)\b/], /\b(?:plan|bus|thuis|dagen|mijndag|telefoon|skigebied|gebied|horloge|app|apps|halte|tempo|scherm|beginscherm)\b/, /\b(?:punt|start|starten|begint|beginnen|begin|plek|place|waar ik (?:nu )?(?:ben|sta)|dan waar|veranderen|ander|andere)\b/g, 'route vertrekpunt'],
  [[/\b(?:van|from) .+ (?:naar|to) .+\b(?:terwijl|maar|but|while|al)\b.*\b(?:zit|ben|sta|am|are|zijn)\b/], /\b(?:bus|snelheid|tijd)\b/, /\b(?:parkeerplaats|parkeren|hotel|auto|zit|ben)\b/g, 'route vertrekpunt'],
  [[/\b(?:om|at|rond|tegen) (?:half |kwart (?:voor |over )?)?(?:een|twee|drie|vier|vijf|zes|negen|tien|elf|twaalf|noon|one|two|three|four|ten|eleven|twelve|\d+)\b|\btijd\b.*\b(?:prikken|afspreken)\b|\btime\b.*\b(?:spot|place)\b/, /\b(?:we|wij|iedereen|allemaal|rest|groep|samen|elkaar|zijn (?:tween|drieen|vieren|vijven|zessen|allen)|all|everyone|lets|regroup)\b/, /\b(?:staan|zien|eten|lunch\w*|koffie|verzamel\w*|meet|treffen|afspreken|prikken|regroup|zijn)\b/], /\b(?:bus|open|dicht|route|terug|laatste|huis|gesloten|halen|haal|sluit|rij|kaart|sneeuw|zon|weer (?:is|wordt))\b/, /\b(?:half|staan|lift|plek|place|tijd|time|splitsen|zien)\b/g, 'afspreken afspraak'],
  [[/\b(?:verzamelen|verzamel|treffen|samen\w*|bij elkaar|elkaar|meet|meeten|prikken|gather|met (?:zijn|z n|ons) allen|with (?:everyone|friends)|agree)\b/, /\b(?:uur|half|kwart|tijd|tijdstip|time|vanmiddag|vanavond|lunch\w*|koffie|eten|two|one|three|twelve|bij de lift|place|\d+)\b/], /\b(?:pistes|dagen|vakantie|kaart|overzicht|route|vergelijk\w*|foto\w*|vandaag|horloge|meter\w*|hoeveel|bus|hoe lang)\b/, /\b(?:verzamelen|verzamel|two|one|three|half|prikken|samen|lift|lunchen|lunch|koffie|eten|drinken|tijdstip|plek|uur|time|place)\b/g, 'afspreken afspraak'],
];
// een land of skigebied dat er niet in zit
const LAND = /\b(?:noorwegen|norway|zweden|sweden|finland|lapland|spanje|spain|andorra|duitsland|germany|garmisch|oberstdorf|feldberg|winterberg|sauerland|willingen|oostenrijk|austria|tirol|tyrol|zillertal|mayrhofen|gerlos|ischgl|solden|saalbach|kitzbuhel|st anton|sankt anton|obertauern|schladming|zell am see|kaprun|stubai|serfaus|tsjechie|czech\w*|polen|poland|slowakije|slovakia|slovenie|slovenia|bulgarije|bulgaria|bansko|roemenie|romania|servie|bosnie|georgie|gudauri|turkije|turkey|japan|niseko|china|korea|canada|whistler|banff|amerika|america|verenigde staten|usa|colorado|aspen|vail|utah|californie|chili|chile|argentinie|argentina|nieuw zeeland|new zealand|australie|australia|zermatt|verbier|st moritz|sankt moritz|davos|klosters|saas fee|engelberg|laax|flims|arosa|lenzerheide|adelboden|grindelwald|wengen|andermatt|crans montana|nendaz|livigno|bormio|cervinia|courmayeur|la thuile|sestriere|madonna di campiglio|kronplatz|chamonix|les deux alpes|les 2 alpes|alpe d ?huez|tignes|val d ?isere|la plagne|les arcs|paradiski|serre chevalier|la clusaz|flaine|grand massif|samoens|megeve|la rosiere|valloire|val cenis|pyreneeen|pyrenees|schotland|scotland)\b/, VRAAGTLAND = /^(?:(?:en|ook|of) )?(?:werkt?|works?|doet|does|do|heb|hebben|have|is|zit|zitten|staat|staan|kan|can|kunnen|gebruik\w*|use|bruikbaar|beschikbaar|available|ondersteun\w*|support\w*)\b.*\b(?:in|voor|for|at|van|of|have|heb je|hebben jullie|is) (\w+)(?: (?:ook|erin|erbij|beschikbaar|available|gebruiken|er ook (?:bij|in)|too|as well|supported))*$/, NAARLAND = /\b(?:heb je|hebben jullie|doet hij|werkt|works?|erbij|erin|cover|support|do you have)\b/;

// woorden die niets zeggen over het onderwerp
const VUL = new Set(('de het een en of er is zijn ben bent was waren ik je jij we wij me mij mijn m n mn jouw jullie onze ons hun hen hem haar zij ze hij ie u uw hier daar nu even ook nog al dan dat die dit deze maar want dus toch wel eens eigenlijk gewoon echt heel erg zo nou nog steeds steeds weer weleens soms altijd nooit misschien graag alsjeblieft aub hoi hallo hey harry2 zeg ' +
  'kan kun kunnen kunt mag moet moeten wil willen zou zouden zal ga gaan gaat ging doe doen doet deed gedaan maak maken maakt gemaakt zie zien ziet zag laat laten heb hebben heeft had hebt word wordt worden werd geworden krijg krijgen krijgt gekregen kom komen komt kwam staat staan zit zitten ligt liggen blijft blijf blijven zet zetten geef geven geeft neem nemen neemt weet weten wou lekker ergens iets wat welke welk hoe waar waarom wie waarvoor waarmee ' +
  'aan2 in op van voor met bij te om naar tot door over onder boven tussen tegen na per als toen tijdens zonder2 omdat zodat ding dingen dinges zoiets soort manier deze ander andere anders alles alle allemaal elke elk hele helemaal iemand geen niet meer veel weinig beetje paar een twee drie eerst eerste laatste zelf zelfs vanaf vanuit binnen gelijk meteen straks net pas ooit goed goede beter beste slecht slechte nodig ' +
  'a an the to my me i is are do does did where what which who how can could would should will show see get got go going come of for in on at with from by it its this that these those and or if be been am was were have has had you your we our they them their there here please just any some all want need about into out up so not no yes than then too very really also still when2 make made take give let us im ive id whats hows gonna' +
  ' le la as one another many sta around both2 volgens terwijl denkt denken zei zeiden zegt zeg says said but because even2 every2 own right now like left2 more most2 extra alleen only bekijken kijken houden hou halen haal kies kiezen druk2 bepaalde voordat raken raak2 geraak2 klaar2 zoals zonder without vul invullen enter set gaat2 gaan2 hetzelfde hier2 daar2 ja nee ok oke jongen gast man zeggen2 even eventjes nou hoor he hè tja ofzo enzo zeker natuurlijk via gebruik gebruiken use used using werkt werken work works mogelijk possible hoezo lukt opeens ineens plotseling suddenly elkaar each other opdekaart ene toe2 vroeger later eerder mee steeds twintig tien dus thing things something anything lot januari februari maart april mei juni oktober november december january february march feel feels feeling voelt voelen').split(' '));
// woorden die wel iets zeggen, maar zelden waar het over gaat
const LICHT = { app: .3, kaart: .3, telefoon: .55, piste: .5, lift: .6, tijdstip: .6, tijd: .55, open: .75, dicht: .8, vandaag: .55, morgen: .55, aan: .35, uit: .6, hulp: .7, samen: .4, sport: .12, snowboard: .5, plaatsnaam: .7, website: .6, tegelijk: .7, automatisch: .6, bel: .7, raar: .7, gevaar: .8, opties2: .7, deels: .9, verschil: .6, start: .6, stop: .75, telling: .5, leeg: .6, teruggaan: .5, gps: .75, laag: .6, zoek: .45, lengte: .6, groep: .8, eten: .9, probleem: .8, klopt: .9, camera: .8, kleur: .8, nieuw: .7, moeilijk: .7, opties: .7, bewaar: .75, deel: .8, stand: .7, uitleg: .8, klok: .6, breed: .8, stats: .7, foto: .9, app2: .3, beginner: .9, tips: 1.1, bord: .7 };

// ---------- van woord naar begrip
export function stam(w) {
  if (w.length < 4 || /\d/.test(w)) return w; let s = w.replace(/(?:etjes?|tjes?|jes?)$/, ''); if (s.length < 3) s = w; if (s === w) s = w.replace(/(?:en|e|s|t|n)$/, ''); if (s.length < 3) s = w;
  return s.replace(/([bcdfghjklmnpqrstvwxz])\1$/, '$1').replace(/v$/, 'f').replace(/z$/, 's').replace(/([aeou])\1(?=[^aeiou]$)/, '$1').replace(/dt$|d$/, 't');
}
const WOORD = new Map(), STAM = new Map(); // elk bekend woord en zijn stam, met het begrip
for (const r of BEGRIP.trim().split('\n')) { const [b, l] = r.split(/: /); for (const w of [b, ...l.split(' ')]) { const n = norm(w); if (!WOORD.has(n)) WOORD.set(n, b); if (n.length > 3 && !STAM.has(stam(n))) STAM.set(stam(n), b); } }
const LANG = [...WOORD.keys()].filter(w => w.length > 2 && !VUL.has(w)).sort((a, b) => b.length - a.length);

// een tikfout: een letter anders, te veel, te weinig of twee verwisseld; bij lange woorden twee
export function afstand(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 9; let u = [], v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; let laag = i; for (let j = 1; j <= b.length; j++) { n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) n[j] = Math.min(n[j], u[j - 2] + 1); laag = Math.min(laag, n[j]); } if (laag > max) return 9; u = v; v = n; }
  return v[b.length];
}
const ken = w => { const b = WOORD.get(w) || w.length > 3 && STAM.get(stam(w)); if (b) return b; if (/^ge.{3}/.test(w)) { const r = w.slice(2); return WOORD.get(r) || STAM.get(stam(r)) || null; } return null; };
// twee woorden aan elkaar, zoals lifttijden of pistekleur
const splits = w => { if (w.length < 7) return null; for (let i = w.length - 3; i > 2; i--) { const a = w.slice(0, i), b = w.slice(i), k = ken(a) || /[se]$/.test(a) && a.length > 4 && ken(a.slice(0, -1)) || a.length > 5 && /en$/.test(a) && ken(a.slice(0, -2)), l = ken(b); if (k && l && (a.length > 3 || WOORD.has(a)) && (b.length > 3 || WOORD.has(b))) return [k, l]; } return null; };
let GEWOON = null; // woorden uit de lijst zelf die geen begrip zijn
const GOK = new Map();
function gok(w) { // het dichtstbijzijnde bekende woord
  if (GOK.has(w)) return GOK.get(w); let b = null, d = 9; const max = w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0;
  if (max && !/\d/.test(w)) for (const q of LANG) { if (q.length < 4 || q.length < 5 && w.length > 4 && q.length < w.length - 1) continue; const n = afstand(w, q, max); if (n < d && !(n > 0 && q.length < 5 && q[0] !== w[0])) { d = n; b = q; if (n === 1 && max === 1) break; } }
  const r = b ? WOORD.get(b) : null; if (GOK.size > 500) GOK.clear(); GOK.set(w, r); return r;
}

const onbekend = z => !z.split(' ').some(w => WOORD.has(w) || w.length > 3 && STAM.has(stam(w)));
// de namen van pistes, liften en plekken staan voor hun soort: hoe steil is Combe à Floret wordt hoe steil is piste. l = [[naam, soort]], uit wat de kaart al geladen heeft
let NAMEN = null; const LID = /^(?:le|la|les|l|de|du|des|d|a|au|aux|en|et|the|ts|tsd|tk|tc|tph)$/;
export function zetNamen(l) {
  NAMEN = new Map(); const los = new Map(); for (const [n, s] of l || []) { const w = norm(n).split(' '); while (w.length > 1 && LID.test(w[0])) w.shift(); const eigen = w.filter(q => q.length > 3 && !LID.test(q) && !VUL.has(q) && !WOORD.has(q) && !/\d/.test(q)); if (!eigen.length) continue; const t = w.join(' '); if (!NAMEN.has(t)) NAMEN.set(t, s); if (s === 'piste' || s === 'lift') for (const q of eigen) if (q.length > 5 && !STAM.has(stam(q)) && !los.has(q)) los.set(q, s); }
  for (const [q, s] of los) if (!NAMEN.has(q)) NAMEN.set(q, s);
}
function zonderNamen(t) {
  if (!NAMEN?.size) return t; const w = t.split(' '), uit = []; for (let i = 0; i < w.length; i++) { let raak = 0; for (let n = Math.min(6, w.length - i); n > 0 && !raak; n--) { const s = NAMEN.get(w.slice(i, i + n).join(' ')); if (s) { while (uit.length && LID.test(uit.at(-1)) && uit.at(-1) !== 'en') uit.pop(); if (uit.at(-1) !== s) uit.push(s); i += n - 1; raak = 1; } } if (!raak) uit.push(w[i]); } return uit.join(' ');
}
// de begrippen in een zin: [{ b, s, w }], s = hoe zeker het woord dat betekent. Een onbekend woord blijft zichzelf, met een ? ervoor
export function begrippen(tekst, streng, los) {
  let t = norm(tekst); if (!streng) t = zonderNamen(t); if (!los) for (const [er, niet, weg, bij] of SAMEN) if (er.every(q => q.test(t)) && !niet.test(t)) t = `${t.replace(weg, ' ')} ${bij}`.replace(/ +/g, ' ').trim(); t = ` ${t} `; for (const [van, naar] of ZIN) t = t.replace(van, naar); const uit = [];
  const ws = t.split(' ').filter(Boolean); for (let i = 0; i < ws.length; i++) {
    let w = ws[i]; const na = ws[i + 1]; if (na && w.length > 2 && na.length > 2 && WOORD.has(w + na)) { w += na; i++; } // hulp post, web cam, top snelheid
    const direct = WOORD.get(w); if (direct) { uit.push({ b: direct, s: 1, w }); continue; } if (VUL.has(w) || w.length < 2 || /^\d+$/.test(w)) continue;
    const b = ken(w); if (b) { uit.push({ b, s: .95, w }); continue; } if (GEWOON?.has(stam(w))) { uit.push({ b: '=' + stam(w), s: .9, w }); continue; }
    const d = splits(w); if (d) { uit.push({ b: d[0], s: .85, w }, { b: d[1], s: .85, w }); continue; } if (streng) { uit.push({ b: '=' + stam(w), s: 1, w }); continue; }
    const g = gok(w); if (g) uit.push({ b: g, s: .75, w }); else uit.push({ b: '?' + w, s: 1, w });
  }
  const m = new Map(); for (const q of uit) if (!m.has(q.b) || m.get(q.b).s < q.s) m.set(q.b, q); return [...m.values()];
}

// ---------- de lijst een keer klaarzetten
// De gewichten zijn geleerd: elke zin uit helpdesk.js moest zijn eigen vraag terugvinden zonder dat hij zelf meetelde. dek = hoeveel van je vraag het onderdeel kent, dice en vol = hoe goed een zin past, ruw en drie = dezelfde woorden en letters, nb = welke woorden bij dit onderdeel vaker voorkomen dan elders, antw = het staat in het antwoord
export const WEEG = { dek: 1.33, dice: 1.78, vol: 1.19, ruw: 2.53, drie: 3.06, nb: 1.014, antw: 1.77, blad: .35, vorig: .6, kop: .25, onb: .8, kort: 4.2, ja: .5, kier: .12, ken: .42, twijfel: .3 };
let L = null, IDF = null, GEM = 1, RUW = null, DRIE = null, DEEL = null, DN = 1;
const drieen = t => { const s = ` ${norm(t)} `, m = new Set(); for (let i = 0; i < s.length - 2; i++) m.add(s.slice(i, i + 3)); return m; }, drieZwaar = g => DRIE.get(g) ?? Math.log(1 + DN * 2);
const ruw = t => new Set(norm(t).split(' ').filter(Boolean).map(stam)), ruwZwaar = b => RUW.get(b) ?? 4;
let BOUW = []; const PRECIES = new Map(), setVan = (t, los) => new Set(begrippen(t, true, los).map(q => q.b)), METSAMEN = new Set('webcam rondjes vandaag nietmee afvink bewaar privacy telefoon route afspreek meld'.split(' ')) /* alleen bij deze antwoorden tellen de regels van SAMEN mee, dat scheelt een derde van het klaarzetten */, telop = (m, l) => { let n = 0; for (const s of l) { n++; for (const b of s) m.set(b, (m.get(b) || 0) + 1); } return n; };
const eentje = q => { const z = [q.v, ...q.p.split('|')], t = z.map(s => ({ b: setVan(s, !METSAMEN.has(q.id)), r: ruw(s), d: drieen(s) })).filter(s => s.b.size), tel = new Map(); telop(tel, t.map(s => s.b)); for (const s of z) if (!PRECIES.has(norm(s))) PRECIES.set(norm(s), q.id); return { q, t, tel, a: setVan(antwoord(q, { stand: 1, bus: 1, weer: 1, meer: 1, cams: 1, tel: 1, ch: 1, gebied: '' }).replace(/<[^>]+>/g, ' '), true) }; };
// in stukjes van een paar duizendsten, zodat het blad intussen gewoon schuift. Vraag je eerder iets, dan doet klaarzetten de rest in een keer
export const begint = t => { klaarzetten(); const u = []; for (const [s, id] of PRECIES) if (s.startsWith(t) && !u.includes(id)) u.push(id); return u; }; // onderdelen met een zin die zo begint, voor tijdens het typen
export async function vastKlaarzetten() { while (!L && BOUW.length < VRAGEN.length) { const t = performance.now(); while (!L && BOUW.length < VRAGEN.length && performance.now() - t < 9) BOUW.push(eentje(VRAGEN[BOUW.length])); await new Promise(r => setTimeout(r, 12)); } klaarzetten(); }
export function klaarzetten() {
  if (L) return L; while (BOUW.length < VRAGEN.length) BOUW.push(eentje(VRAGEN[BOUW.length])); L = BOUW;
  const df = new Map(); DEEL = new Map(); for (const l of L) for (const [b, n] of l.tel) { df.set(b, (df.get(b) || 0) + Math.min(1, .4 + .2 * n)); DEEL.set(b, (DEEL.get(b) || 0) + n / l.t.length / L.length); }
  IDF = new Map([...df].map(([b, n]) => [b, Math.log(1 + L.length / (n + .5)) * (LICHT[b] || 1)])); GEWOON = new Set([...df.keys()].filter(b => b[0] === '=').map(b => b.slice(1))); GEM = [...IDF.values()].reduce((a, b) => a + b, 0) / IDF.size;
  const T = L.flatMap(l => l.t), rf = new Map(), gf = new Map(); telop(rf, T.map(s => s.r)); DN = telop(gf, T.map(s => s.d)); RUW = new Map([...rf].map(([b, n]) => [b, Math.log(1 + DN / n) / 2])); DRIE = new Map([...gf].map(([b, n]) => [b, Math.log(1 + DN / n)]));
  for (const s of T) { s.bz = s.rz = s.dz = 0; for (const b of s.b) s.bz += IDF.get(b) || 0; for (const b of s.r) s.rz += ruwZwaar(b); for (const g of s.d) s.dz += drieZwaar(g); } return L;
}
const zwaar = q => q.b[0] === '?' ? GEM * WEEG.onb : (IDF.get(q.b) ?? GEM * WEEG.onb) * q.s;

// geeft per onderdeel een score (s), de kans dat het deze is (p) en hoeveel van je vraag het onderdeel herkent (d)
export function scoor(tekst, { blad, vorige, k, zonder } = {}) {
  klaarzetten(); const Q = begrippen(tekst).map(q => ({ ...q, z: zwaar(q) })); if (!Q.length) return { l: [], Q }; const som = Q.reduce((a, q) => a + q.z, 0), top = [...Q].sort((a, b) => b.z - a.z), noem = Math.min(som, top.slice(0, 4).reduce((a, q) => a + q.z, 0) + .35 * top.slice(4).reduce((a, q) => a + q.z, 0)) || 1;
  const R = ruw(tekst), D = drieen(tekst); let rs = 0, ds = 0; for (const b of R) rs += ruwZwaar(b); for (const g of D) ds += drieZwaar(g); const was = vorige && VRAAG[vorige], buur = was ? new Set([vorige, ...(was.ook || '').split(' ')]) : null;
  const l = L.filter(x => mag(x.q, k)).map(x => {
    const zo = zonder?.id === x.q.id, n0 = Math.max(1, x.t.length - (zo ? 1 : 0)); let dek = 0, antw = 0, nb = 0, dice = 0, vol = 0, lr = 0, ld = 0;
    for (const q of Q) { const n = (x.tel.get(q.b) || 0) - (zo && zonder.set.has(q.b) ? 1 : 0); if (n > 0) dek += q.z * Math.min(1, .62 + .1 * n); else if (x.a.has(q.b)) antw += q.z; if (q.b[0] !== '?') nb += (q.b[0] === '=' ? .8 : 1) * q.s * Math.log((n / n0 + .02) / ((DEEL.get(q.b) || 0) + .02)) * Math.min(1, q.z / 2.5); }
    x.t.forEach((t, i) => { if (zo && zonder.i === i) return; let a = 0, b = 0, c = 0; for (const q of Q) if (t.b.has(q.b)) a += q.z; if (a) { dice = Math.max(dice, 2 * a / (noem + t.bz)); vol = Math.max(vol, Math.min(1, a / t.bz) * Math.min(1, a / WEEG.kort)); } for (const w of t.r) if (R.has(w)) b += ruwZwaar(w); lr = Math.max(lr, 2 * b / (rs + t.rz)); for (const g of t.d) if (D.has(g)) c += drieZwaar(g); ld = Math.max(ld, 2 * c / (ds + t.dz)); });
    let s = WEEG.dek * dek / noem + WEEG.dice * Math.min(1, dice) + WEEG.vol * vol + WEEG.ruw * lr ** 2 + WEEG.drie * ld ** 2 + WEEG.nb * nb + WEEG.antw * antw / noem; if (dek) { if (blad && (x.q.blad || '').split(' ').includes(blad)) s += WEEG.blad; if (buur?.has(x.q.id) && Q.length <= 3) s += WEEG.vorig; if (Q.length <= 2 && x.q.kop) s += WEEG.kop; } return { id: x.q.id, s, d: (dek + .4 * antw) / som, l: Math.max(lr, ld), dek, vol };
  }).sort((a, b) => b.s - a.s); const m = l[0].s; let e = 0; for (const x of l) e += x.p = Math.exp(x.s - m); for (const x of l) x.p /= e; return { l, Q };
}

// ---------- eerst: is dit nood? Dan geen zoekwerk, maar 112. Vragen over hoe het alarm werkt horen daar niet bij. Bij twijfel wint nood
const LIJF = '(?:been|benen|arm|armen|pols|enkel|schouder|rug|nek|sleutelbeen|knie|hoofd|heup|voet|hand|rib|ribben|leg|wrist|ankle|shoulder|back|neck|knee|head)';
const NOOD = new RegExp(String.raw`\b(?:gewond|zwaargewond|verwond|aanspreekbaar|noodsituatie|noodgeval|hersenschudding|bewusteloos|buiten (?:bewustzijn|westen)|hartaanval|hartstilstand|hartinfarct|hartklachten|hartproblemen|ontwricht|dislocated|bekneld|ingeklemd|onderkoeling|frostbite|blauw van de kou|staat in brand|on fire|(?:er is|there is|theres) (?:een |a )?(?:brand|fire)|beroerte|reanim\w+|bedolven|ongeluk|ongeval|botsing|aangereden|overreden|sos|mayday|spoed|bloedt?|bloeden|flauwgevallen|flauw gevallen|snijwond|stuiptrek\w*|onwel|onderkoeld|stikt|epilep\w+|levensgevaar\w*|injured|unconscious|bleeding|accident|buried|emergency|heart attack|stroke|seizure|fainted|passed out|collapsed|choking|hypothermia|(?:heli|helikopter|helicopter|ambulance|dokter|doctor|redding) (?:\w+ )?(?:nodig|snel|hebben|sturen|quick|quickly|now|asap)|(?:nood|noodsituatie) hier|we need help|get help now|help nodig|(?:skier|snowboarder|man|woman|person) down)\b|\b(?:geen|niet|slecht|nauwelijks|amper|moeilijk) (?:lucht|adem\w*)\b|\b(?:valt|viel|val) (?:\w+ )?flauw\b|\bdoor het ijs (?:gezakt|gevallen)\b|\b(?:klap|tik|stoot|blow) (?:op|tegen|to) (?:de |the )?(?:\w+ )?${LIJF}\b|\badem(?:t|en)? (?:\w+ )?(?:niet|nauwelijks|slecht)\b|\b(?:not|cant|cannot|isnt|stopped|barely) breath\w*|\b(?:pijn|druk|steken|pressure|pain) (?:op|in|on) (?:de|mijn|zijn|haar|the|my|his|her) (?:borst|chest)\b|\b(?:van|over|off) (?:het|de|een|the|a) (?:rand\w*|berg|afgrond|klif|ledge|edge|mountain) (?:\w+ )?(?:gevallen|gegleden|gestort)\b|\bchest pain\b|\bin elkaar gezakt\b|\bhoofd (?:\w+ )?gestoten\b|\b(?:hard|vol|lelijk) op (?:\w+ )?${LIJF}\b|\b${LIJF} (?:\w+ ){0,3}tussen\b|\bhit (?:my|his|her) head\b|\b(?:off|over) (?:the |a )?(?:cliff|edge)\b`
  + String.raw`|\b(?:gebroken|gebroke|broken|broke|breekt|brak)(?: \w+){0,2} ${LIJF}\b|\b${LIJF} (?:\w+ ){0,4}(?:gebroken|gebroke|broken|uit de kom|open)\b|\b${LIJF} (?:staat|ligt|hangt|zit) (?:\w+ )?(?:raar|scheef|krom|gek|verkeerd|dubbel|dwars)\b|\b${LIJF} (?:\w+ ){0,3}(?:niet|nauwelijks|cant|cannot) (?:meer )?(?:optillen|bewegen|strekken|buigen|gebruiken|belasten)\b|\b(?:cant|cannot|kan|can not) (?:\w+ ){0,2}(?:move|lift|bend|feel) (?:my|his|her) ${LIJF}\b|\b${LIJF} (?:\w+ ){0,3}(?:geklapt|geknald|geslagen|popped|snapped|gescheurd|geraakt)\b|\b(?:geklapt|geknald|geslagen|gestoten|popped|snapped) (?:\w+ ){0,3}${LIJF}\b|\b(?:in|down) (?:een |de |a |the )?(?:ravijn|gletsjerspleet|spleet|kloof|afgrond|ravine|crevasse|cliff)\b|\bbroke (?:my|his|her|their|a)\b`);
// iets dat pas nood is als het over iemand gaat
const ERG = new RegExp(String.raw`\b(?:zie|zag|ligt|lag) (?:\w+ ){0,2}(?:iemand|man|vrouw|kind|jongen|meisje|skier|snowboarder)\b(?!.*\b(?:plan|kaart|groep)\b)|\b(?:iemand|man|vrouw|kind|jongen|meisje|skier) (?:\w+ )?liggen\b|\b(?:staat?|sta|komt?|kom|kan|kunnen|krijgt?) (?!er )(?:\w+ ){0,4}(?:niet|niemand|nauwelijks) (?:\w+ ){0,2}(?:op(?! (?:de|het|een|mijn|je)\b)|opstaan|overeind|omhoog|bewegen|lopen|staan)\b|\b(?:beweegt|bewegen|reageert|praat|antwoordt) (?:\w+ )?(?:niet|nauwelijks|nergens)\b|\bzegt (?:\w+ )?(?:niks|niets)\b|\bblijft (?:\w+ ){0,2}liggen\b|\b(?:ligt|lig|liggen|lies|lying|laying) (?:\w+ ){0,3}(?:stil|roerloos|still|motionless)\b|\b(?:niet|nooit|niks) (?:\w+ )?wakker\b|\b(?:cant|cannot|can not|doesnt|wont|isnt|not|never) (?:get up|move|moving|walk|stand|talk|talking|wake|waking|respond\w*)\b|\bnot (?:moving|responding|awake)\b|\b(?:tegen|into|hit) (?:\w+ ){0,3}(?:boom|paal|hek|rots|muur|tree|pole|post|rock|fence|skier|snowboarder)\b|\b(?:hard|lelijk|zwaar|flink|keihard) (?:gevallen|onderuit\w*|gecrasht|gebotst|neergekomen)\b|\b(?:crash\w*|fell|fall\w*|hurt) (?:\w+ )?(?:bad|badly|hard)\b|\bbad(?:ly)? (?:crash\w*|fall|hurt)\b|\b(?:heeft|hebben|got|is|was) (?:\w+ ){0,3}(?:bezeerd|hurt)\b|\b(?:heel (?:veel|erg)|veel|erge?|vreselijke?) pijn\b|\b(?:dood|dead|dying|sterft|stervend)\b|\b(?:lying|laying) (?:in|on|by|next)\b|\b(?:valt|viel|zakt) (?:\w+ )?weg\b|\b(?:heeft|need|needs) (?:\w+ )?(?:hulp|help) ?(?:nodig)?\b|\b(?:gilt|schreeuwt|huilt|kermt|screaming|crying)\b.*\b(?:pijn|pain)\b|\bstopt niet met bloeden\b|\b(?:hij|zij|ze|he|she|iemand|is helemaal) (?:is )?(?:\w+ )?in de war\b|\btegen\b(?: \w+){1,4} (?:geknald|gebotst|geklapt|geskied|gereden|gevlogen)\b|\b(?:snee|wond|jaap|gash|deep cut)\b|\bogen (?:\w+ )?niet (?:\w+ )?open\b|\b(?:schudt|schuimt|stuipt|shaking|foaming|convuls\w*)\b|\b(?:wont|cant|not) open (?:his|her) eyes\b|\b(?:zie|zag|see|saw) iemand vallen\b|\biemand (?:zie|zag) vallen\b|\b(?:see|saw) someone fall\b|\bvan de piste (?:af ?)?(?:gevallen|gegleden|geraakt)\b`);
const MENS = '(?:iemand|vriend\\w*|vrouw|man|kind|kinderen|kindje|zoon\\w*|dochter\\w*|broer\\w*|zus\\w*|opa|oma|vader|moeder|papa|mama|pap|mam|neef\\w*|nicht\\w*|jongen|meisje|collega|partner|maat|jongste|oudste|kleuter|peuter|kleintje|broertje|zusje|tante|oom|persoon|mensen|baby|someone|somebody|person|people|friend\\w*|girlfriend|boyfriend|wife|husband|son|daughter|kid|kids|child|children|brother|sister|dad|mom|mum|father|mother|guy|girl|boy|skier|snowboarder)';
const WIE = new RegExp(`\\b(?:${MENS}|ik|hij|zij|ze|die|we|wij|er|he|she|i|my|gevallen|val)\\b`), DERDE = new RegExp(`\\b${MENS}\\b`);
// de vraag gaat over de app en niet over wat er nu gebeurt. KRING alleen als het gaat om wie iets te zien of te horen krijgt
const OVER = /\b(?:alarm|valalarm|automatisch|automatically|hoe werkt|wat gebeurt er als|wat gebeurd er als|what happens|does (?:it|the)|belt (?:hij|ie|de|het)|testen|functie|function|switch|alert|vals|als ik(?! iemand)|if i|stel dat|per ongeluk|tellen|telt|geteld|hoe vaak|waar (?:ben|zie) ik|zie ik|video|foto|(?:telefoon|scherm|phone|screen|binding|ski|stok|lift) (?:is )?(?:\w+ )?(?:kapot|gebroken|broken|dood|dead)|(?:batterij|accu|battery)|broken (?:phone|screen|ski|binding|link)|gebroken (?:ski|stok|binding|scherm))\b/;
const KRING = /\b(?:krijg\w*|ziet|zien|weet|weten|hoort|bericht|melding|gewaarschuwd|sees?|notified|know)\b.*\b(?:groep|vrienden|anderen|group|friends|others)\b|\b(?:groep|vrienden|anderen|group|friends|others)\b.*\b(?:krijg\w*|ziet|zien|weet|weten|bericht|melding|gewaarschuwd|sees?|notified|know)\b/;
const BEL = /\b(?:bel|bellen|call|nummer|number)\b.*\b(?:112|1414|ambulance|rega|redding\w*|hulpdienst\w*|pistedienst|help|rescue|politie)\b|\b(?:112|1414|ambulance|rega|redding\w*|hulpdienst\w*|rescue)\b.*\b(?:bel|bellen|call|nummer|number)\b|^(?:112|1414|sos|nood|noodnummer|alarmnummer|ambulance|rega)$|^(?:(?:help|hulp|me|mij|ons|us|nu|now|snel|quick|aub|alsjeblieft|please|iemand|heeft|nodig) ?)*\b(?:help|hulp)(?: (?:help|hulp|me|mij|ons|us|nu|now|snel|quick|aub|alsjeblieft|please))*$/;
// een lawine die nu gebeurt, of een vraag naar het cijfer
const LAW = /\b(?:lawines?|avalanches?|sneeuwschuif|sneeuwmassa|sneeuwplaat|snow ?slides?)\b/, LAWNU = /\b(?:help|hulp|onder|bedolven|buried|geraakt|meegesleurd|meegesleept|meegenomen|caught|trapped|hit|iemand|someone|mensen|people|kwijt|weg|gone|missing|wat nu|what now|gebeurd|happened|afgegaan|afgekomen|naar beneden|coming down|ligt|zitten in)\b/;
const LAWVRAAG = /\b(?:gevaar\w*|risico|kans\w*|cijfer|niveau|schaal|level|risk|danger\w*|forecast|rating|verwacht\w*|vandaag|today|morgen|tomorrow|gisteren|vorige?|ooit|vaak|van 5|info|informatie|bulletin|bericht|pieper|airbag|cursus|voorkom\w*|veroorza\w*|herken\w*|wat is|what is|wat betekent|waar staat|zijn er|are there|hoe (?:groot|hoog|veilig)|gevoelig)\b/;
const SCHUIF = /\bsneeuw\b.*\b(?:meegenomen|meegesleurd|bedolven)\b|\b(?:alles|helling|sneeuw|everything)\b.*\b(?:naar beneden|los|came down)\b.*\b(?:eronder|bedolven|underneath)\b|\bonder (?:de |een |het )?(?:\w+ )?(?:sneeuw|ijs)\b|\bunder (?:the )?snow\b|\b(?:door|in) (?:de )?sneeuw (?:bedolven|begraven)\b|\b(?:sneeuw|helling|berghelling|snow|slope) (?:\w+ ){0,3}(?:los|naar beneden|afgegleden|schoof|gleed|slid|gave way|came down)\b.*\b(?:weg|kwijt|onder|gone|missing|help)\b/;
// de hulpdienst vraagt waar je bent, of je zoekt je coördinaten
const DIENST = /\b(?:112|1414|911|\w*centrale|meldkamer|pistewacht\w*|ambulance|hulpdienst\w*|hulpverlen\w*|redding\w*|rega|pistedienst|ski ?patrol|rescue|dispatch\w*|operator|emergency|politie|dokter|aan de (?:telefoon|lijn)|on the phone|gewonde|slachtoffer|victim)\b|\b(?:ze|they) (?:\w+ )?(?:vragen|willen|moeten|ask|asking|want|need)\b/;
const WAARIK = /\bwaar (?:ik|we|wij|hij|zij|ze|iemand|de \w+|mijn \w+)(?: \w+){0,4} ?\b(?:ben|zijn|sta|staan|lig|liggen|ligt|zit|zitten|is|staat|bevinden?)\b|\bwaar (?:ben|zijn|sta|staan|lig|liggen|zit|zitten) (?:ik|we|wij)\b|\b(?:mijn|onze|exacte|precieze|juiste|my|our|exact|precise)(?: \w+)? (?:plek|locatie|positie|coordinaten|location|position|coordinates|place)\b|\bwhere (?:(?:i|we|he|she) (?:am|are|is)|(?:am|are) (?:i|we))\b|\b(?:ze|zij|hulp\w*|ambulance|heli\w*|centrale) (?:\w+ ){0,3}(?:ons|mij|me) (?:\w+ )?(?:vinden|vindt|vind)\b|\bfind (?:me|us)\b/;
const COORD = /\b(?:coordinaat|coordinaten|coordinates|coordinate|breedtegraad|lengtegraad|latitude|longitude)\b|\blat long?\b/, UITLEG = /\bleg(?:gen)? (?:\w+ ){0,4}uit\b|\buit ?leggen\b|\b(?:beschrijf|beschrijven|omschrijven|explain|describe)\b|\b(?:cijfers|getallen|nummers|numbers)\b.*\b(?:doorgeven|geven|noemen|give|tell)\b/, STUUR = /\b(?:stuur|sturen|deel|delen|send|share|doorsturen|whatsapp|sms|link|appen|moeder|thuisfront|invoeren|typen|zoeken|van een)\b/;
const HANGT = /\b\w*(?:lift|liften|gondel|gondola|kabelbaan|cabine|cable ?car|stoeltje)\b/, STILST = /\b(?:vast|hangen?|hangt|stil|stilgevallen|stilstaat|stopt|gestopt|stopped|stuck|trapped|opgesloten|beweegt niet|niet (?:meer )?(?:beweegt|bewegen|verder)|hanging|not moving|gaat niet verder|bungel\w*|doet het niet|kapot)\b/, ERIN = /\b(?:we|wij|ons|ik|erin|eraan|kind\w*|kids|iemand|mensen|i|im|me|us|on it|inside|halverwege|halfway)\b/, GEENHANG = /\b(?:hoe lang|duurt|laatste|gemist|missed|last|rij|wachten|wacht|queue|route|open|dicht|als de|waarom|wanneer|tijdstip|why|when)\b/;
const WEG = /\b(?:kwijt|verdwaald|kwijtgeraakt|vermist|verdwenen|spoorloos|missing|lost)\b|\b(?:is|zijn|raakte?|geraakt|raak) (?:\w+ )?(?:zoek|zoekgeraakt)\b|\b(?:vind|vinden|zien|zie|find|see) (?:\w+ ){0,4}(?:nergens|niet meer|anywhere)\b|\b(?:cant|cannot) find\b|\b(?:niks|niets) (?:meer )?(?:van )?(?:\w+ )?gehoord\b|\bniet (?:terug|teruggekomen|beneden aangekomen|opgedaagd)\b|\bis (?:er |hij |ze |zij |he |she )?(?:niet meer|weg|gone)$|\b(?:hij|ze|zij|he|she|die) (?:komt|kwam|is|daagt) (?:\w+ )?niet(?: (?:terug|aan|op|opdagen|meer|beneden))?$|\b(?:not|didnt|doesnt) show(?:ing|ed)? up\b|\b(?:not|hasnt|never) (?:come back|came back|returned)\b/, DING = /\b(?:kaart|opdekaart|map|app|stip|bolletje|telefoon|phone|pas|skipas|stok\w*|handschoen\w*|sleutel\w*|ski|skis|auto|plan|foto\w*|dagen|naam|lijst|gps|scherm|screen|route|lijn|batterij|binding|helm|bril|wanten?)\b/;
const NOODWOORD = 'helikopter collapsed fainted seizure hartaanval gewond bewusteloos lawine avalanche ambulance gebroken ongeluk ongeval bedolven noodgeval flauwgevallen aanspreekbaar hersenschudding coordinaten unconscious injured emergency accident breathing bleeding coordinates'.split(' '), recht = t => t.split(' ').map(w => w.length < 5 || /^gewo(?:ne|nde|onte)$/.test(w) || VUL.has(w) || WOORD.has(w) ? w : NOODWOORD.find(q => afstand(w, q, q.length > 8 ? 2 : 1) < 9 && w[0] === q[0]) || w).join(' ');
const KENMENS = new RegExp(`\\b(?:heeft iemand|hebben jullie|heb je|has anyone|have you|did anyone)\\b.*\\b${MENS}\\b.*\\b(?:gezien|seen|see)\\b|\\b(?:has anyone|have you|did anyone) (?:seen|see) .*\\b${MENS}\\b`); const MENSOF = new RegExp(`\\b(?:${MENS}|elkaar|iedereen)\\b`), KINDWEG = /\b(?:waar is|waar zijn|where is|wheres|where are) (?:mijn|onze|ons|my|our) (?:\w+ )?(?:kind|kinderen|kindje|zoon\w*|dochter\w*|jongste|oudste|kleuter|peuter|son|daughter|kid|kids|child|children)\b|\b(?:my|our) (?:\w+ )?(?:kid|kids|child|son|daughter|boy|girl) (?:is|are) gone\b/;
const VERDWAALD = /\b(?:verdwaald|verdwaalt|de weg kwijt)\b|^(?:(?:help|im|i am|we are|were|completely|totally) )*lost\b(?! (?:my|the|a|an|our)\b)|(?:^|\b(?:ik|we|wij|en) )(?:weet|weten) (?:\w+ ){0,3}niet (?:\w+ )?waar (?:ik|we|wij)(?: \w+){0,2} (?:ben|zijn|sta|staan|zit|zitten)\b|\b(?:dont|do not|no) (?:know|idea) where (?:i am|we are)\b/;
// gaat het over iemand met wie iets mis is, dan is een gewoon antwoord nooit zeker en staat nood vooraan
const ZORG = /\b(?:huil\w*|pijn|bloed\w*|niet lekker|niet goed|duizelig|hurt\w*|cry|crying|geklapt|gestoten|gestruikeld|bevroren|paniek|panic|misselijk|overgeven|flauw|gewond\w*|gilt|zwak|bewust\w*|adem\w*|breath\w*|pain|sick|dizzy|ogen|redden|noodgeval|dringend|urgent|raar|vreemd|gek|strange|weird)\b/;
const ANDER = new RegExp(`\\b(?:opa|oma|papa|mama|pap|mam|tante|oom|dad|mom|mum)\\b|\\b(?:mijn|onze|my|our|een|de|the|a) (?:\\w+ )?${MENS.replace('|mensen', '').replace('|people', '').replace('kinderen|', '').replace('|kids', '').replace('|children', '')}\\b`);
export const zorg = t => ZORG.test(t) && DERDE.test(t) && !OVER.test(t) && !KRING.test(t) && !DING.test(t);
// welk antwoord hoort bij de paniek? null = geen nood
export function paniek(tekst) {
  const t = recht(norm(tekst)), over = OVER.test(t) || KRING.test(t), app = /\bapp\b/.test(t) && !/\bhelp\b/.test(t), wie = WIE.test(t);
  if (LAW.test(t) && (LAWNU.test(t) ? !/\bhoe (?:groot|hoog)\b/.test(t) : !LAWVRAAG.test(t)) || SCHUIF.test(t) && wie && !over) return 'lawinenu';
  const erg = !over && !app && NOOD.test(t), hangt = HANGT.test(t) && STILST.test(t) && ERIN.test(t) && !GEENHANG.test(t); if (!erg && !over && WAARIK.test(t) && DIENST.test(t) || !STUUR.test(t) && (COORD.test(t) || UITLEG.test(t) && WAARIK.test(t))) return 'coord';
  if (erg || !hangt && !over && !app && (wie && ERG.test(t) || DERDE.test(t) && !DING.test(t) && !WEG.test(t) && /\bhelp\b|\b(?:is|zijn|has|was)\b(?: \w+){0,6} (?:gevallen|fallen|aangereden|geschept|terechtgekomen|terecht gekomen)\b|\bfell\b|(?<!\b(?:kwijt|zoek|los|leeg|weg) )\bgeraakt\b/.test(t) && !/\b(?:vaker|vaakst|hoeveel|meeste|wie|who|most)\b/.test(t)) || BEL.test(t) && !/\b(?:zelf|automatisch|automatically|itself|app|krijgt|alarm)\b/.test(t)) return 'nood';
  if (hangt) return 'liftvast'; return WEG.test(t) && MENSOF.test(t) && !DING.test(t) && !over || (KINDWEG.test(t) || KENMENS.test(t)) && !DING.test(t) ? 'kwijt' : VERDWAALD.test(t) && !DING.test(t) ? 'verdwaald' : null;
}
export const isNood = tekst => ['nood', 'lawinenu'].includes(paniek(tekst));

// ---------- waar de kaart niets van weet: dan zegt Harry dat meteen, in plaats van een gok
const BUITEN = [
  [/\b(?:taxi|taxis|uber|cab|trein|treinen|train|treinstation|vliegtuig|vliegveld|luchthaven|vlucht (?:naar|terug|omboeken|boeken|vertraagd|gemist)|mijn vlucht|my flight|airport|flight|in de file|files|snelweg|tolweg|tol|vignet|benzine|tanken|tankstation|laadpaal|sneeuwkettingen|autohuur|huurauto|traffic|autobahn|rijtijd|terugreis)\b/, 'vervoer', 'Taxi\'s, treinen en de weg met de auto ken ik niet. Vraag het bij het toeristenbureau of kijk op internet.'],
  [/^(?!.*\b(?:waar|where|kind\w*|kids)\b).*(?:\b(?:leer|leren|leert|learn|teach)\b.*\b(?:ski\w*|board\w*|snowboard\w*|carv\w*|parallel|remmen|bocht\w*|turns?|spring\w*|jump\w*|kanten)\b|\b(?:kickflip|backflip|frontflip|salto|butter\w*|ollie|nollie|railslide|snowplough|snowplow|pizzapunt|ploegbocht|parallelbocht|heelside|toeside|stuntje|trucje|trucs?|tricks?)\b|\bparallel\b|\bzet (?:ik|je) (?:\w+ )?kanten\b|\bin de bocht\b|\bbochten? (?:maken|draaien|ingaan)\b|\bhoe val (?:je|ik) (?:\w+ ){0,2}(?:goed|zonder|veilig)\b|\b(?:ski|snowboard)? ?(?:techniek|technique)\b|\bhoe (?:\w+ ){0,3}(?:rem|remmen|remt|carv\w*|spring\w*|bochten|bocht|bochtje)\b|\bhow (?:do|to|can|should) (?:\w+ ){0,2}(?:stop|brake|turn|carve|jump|ski|snowboard) ?(?:(?:on|with) (?:\w+ )?(?:skis?|snowboard|board))?$|\bhoe (?:kom|ga|rijd|ski|moet) (?:ik|je) (?:\w+ ){0,3}(?:steile?|zwarte|ijzige|hobbelige) (?:\w+ ){0,2}(?:af|door)\b|\bbeter (?:leren )?(?:skien|boarden|snowboarden)\b)/, 'techniek', 'Hoe je iets op ski\'s of een board doet kan ik je niet leren. Dat doet een skischool in het dorp wel.'],
  [/\b(?:skischool|skiles|skilessen|snowboardles|privel?es|skileraar|leraar|instructeur|instructor|lessons?|ski lessons|esf|lesgroep|oppas|babysit\w*|kinderopvang|creche|kinderclub|childcare)\b/, 'les', 'Skilessen en opvang ken ik niet. Vraag het bij de skischool in het dorp.'],
  [/\b(?:pinnen|pinautomaat|pinapparaat|geldautomaat|atm|cash|contant|wisselkoers|koers|frank naar|euro is een|francs?|fooi|tip geven|bank|geld (?:halen|opnemen|wisselen)|withdraw)\b/, 'geld', 'Waar je geld haalt weet ik niet. Vraag het in een winkel in het dorp.'],
  [/\b(?:kost|kosten|prijs|prijzen|duur|goedkoop\w*|cheap|expensive|how much is|price of)\b.*\b(?:bier\w*|beer|koffie|eten|lunch|pizza|fondue|menu|huur\w*|ski|skis|skiles|drankje|fles|wijn|cola|snowboard|burger|gluhwein|chocomel)\b|\b(?:bier\w*|beer|pizza|koffie|lunch|fondue|burger|gluhwein)\b.*\b(?:kost|kosten|prijs|duur|euro|cost|expensive)\b/, 'prijs', 'Prijzen van eten, drinken en huur ken ik niet. Op de site van het restaurant staan ze soms wel.'],
  [/\b(?:hotel|kamer|appartement|chalet|huisje|room) (?:boeken|huren|reserveren|zoeken|vrij)\b|\b(?:boek|book|huur) (?:\w+ ){0,3}(?:hotel|kamer|appartement|chalet|huisje|room)\b|\b(?:goed|leuk|good) hotel\b|\b(?:inchecken|uitchecken|check ?in|check ?out|schoonmaak|receptie|toeristenbelasting)\b/, 'slapen', 'Over kamers en huisjes weet ik niets. Vraag het je verhuurder.'],
  [/\b(?:welke|wat voor|what|which) (?:\w+ ){0,3}(?:ski|skis|snowboard|board|skischoenen|helm|skibril|goggles|stokken|jas) (?:\w+ ){0,5}(?:kopen|nemen|buy|koop|passen|beste|get)\b|\b(?:kopen|koop|buy)\b.*\b(?:ski|skis|snowboard|skischoenen|helm|skibril|handschoenen|boots)\b|\b(?:maat|lengte) (?:\w+ )?(?:ski|skis|stokken|schoenen|snowboard)\b/, 'spullen', 'Over welke ski\'s of kleding bij je passen kan ik niets zeggen. Vraag het in de skiwinkel; die vind je bij Eten onder Winkels.'],
  [/\b(?:zwembad|sauna|spa|massage|bioscoop|casino|kerk|museum|ijsbaan (?:open|in)|naar de ijsbaan|schaatsen|schaatsbaan|ice ?rink|bowlen|bowling|nachtclub|discotheek|disco|club|uitgaan|nightlife|vuurwerk|fireworks|kerstmarkt|markt|concert|dj|zwemmen|swimming|shoppen|gym|sportschool|yoga|golf|escaperoom|paragliden|paragliding|helikoptervlucht|hondenslee|ijsklimmen|swimming pool|cinema)\b/, 'uitje', 'Uitjes naast het skiën ken ik niet. Bij het toeristenbureau weten ze het wel.'],
  [/\b(?:recept|recipe|mop|mopje|grap|grapje|joke|raadsel|gedicht|liedje|zing|muziek|spotify|voetbal\w*|wk|formule 1|darts|uitslag|nieuws van (?!de groep|mijn groep|onze groep)|politiek|president|koning van|hoofdstad|minister\w*|aandelen|bitcoin|horoscoop|huiswerk|hoeveel is \d+|wat is \d+ (?:plus|keer|min)|netflix|dj|film|films|movie|serie|boek|wekker|timer|alarm om|sneeuwpop|snowman|iglo|hond|honden|dog|kat|poes|huisdier\w*|wijn (?:past|bij)|welke wijn|was doen|wassen|strijken|kampioen|songfestival|vertaal|translate (?:this|to)|schrijf (?:een|me)|write (?:me|a)|bestel|bestellen|order (?:a|me)|bezorg\w*|thuisbezorgd|winterbanden|harry (?:styles|potter)|weegt|hoe oud is|hoe zwaar is|wie is de|gisteravond gewonnen|gewonnen gisteravond|wifi ?wachtwoord|wachtwoord van|wifi password|solliciteer\w*|sollicitatie\w*|baas|werk mail|televisie|tv|verliefd|tinder|kapper|tandarts|dentist|postkantoor|postzegel\w*|wasserette|wasmachine|dierenarts|paspoort|verzekering\w*|insurance|visum|coronatest)\b/, 'anders', 'Daar weet ik niets van. Ik ken alleen deze kaart en wat hij kan.'],
];
// ---------- een praatje
const PRAAT = [
  [/^(?:hoi|hallo|hey|hee|hi|hello|yo|goede ?(?:morgen|middag|avond)|goeie ?morgen|good (?:morning|evening)|bonjour|salut|moin)(?: (?:harry|daar|there|handige harry))?$/, 'ja', 'Hoi. Vraag maar raak: over de pistes, je route, de bus, je dag of je groep.'],
  [/^(?:(?:hartstikke |heel erg |heel |super )?bedankt|dank(?: je| jullie)?(?: wel)?|dankjewel|dankje|thanks|thank you|thx|merci|top|toppie|super|mooi|fijn|prima|goed zo|lekker|perfect|great|nice|oke|ok)(?: (?:harry|dankjewel|bedankt|man|joh))?$/, 'ja', 'Graag gedaan. Veel plezier op de piste.'],
  [/^(?:doei|dag|dag harry|tot ziens|later|bye|ciao|houdoe|ajuus)$/, 'ja', 'Tot straks. Let op de borden.'],
  [/\b(?:rot ?(?:ding|app|ap|zooi)|kut\w*|klote\w*|stom(?:me)? (?:ding|app|marmot|kaart)|waardeloos|waardeloze|shit|bagger|troep|crap|useless|sucks|wat een (?:ding|onzin|ramp)|k ?app|flikker op|rot op)\b/, 'nee', 'Vervelend. Vertel wat er misgaat, dan zoek ik met je mee.'],
];

export function zoekVraag(tekst, o = {}) {
  const t = norm(tekst); if (!t) return { zeker: 'nee', soort: 'leeg', top: [] }; const erg = paniek(t); if (erg === 'nood' || erg === 'lawinenu') return { zeker: 'ja', soort: 'nood', id: erg, p: 1, top: [erg] };
  klaarzetten(); const vast = PRECIES.get(t); if (vast && mag(VRAAG[vast], o.k)) return { zeker: 'ja', soort: 'antwoord', id: vast, p: 1, s: 20, d: 1, top: [vast] }; /* letterlijk een zin uit de lijst */ if (erg) return { zeker: 'ja', soort: 'nood', id: erg, p: 1, top: [erg] };
  const { l: al, Q } = scoor(t, o), l = DING.test(t) && !DERDE.test(t) ? al.filter(x => !['nood', 'lawinenu', 'kwijt', 'verdwaald'].includes(x.id)) : al, [een, twee] = l, ids = l.slice(0, 3).filter(x => x.s > 4.4 && x.p > .03).map(x => x.id), s = een?.s || 0, p = een?.p || 0, uit = { p, s, d: een?.d || 0 };
  if (LAND.test(t) && !/\b(?:trein|vliegtuig|bus|taxi|rijden|vlucht)\b/.test(t)) return { zeker: 'ja', soort: 'antwoord', id: 'landniet', ...uit, p: 1, top: ['landniet'] };
  for (const [r, zeker, zin] of PRAAT) if (r.test(t) && !(zeker === 'nee' && s >= 7.5)) return { zeker, soort: 'praat', zin, ...uit, top: zeker === 'nee' ? ids : [] };
  for (const [r, w, zin] of BUITEN) if (r.test(t) && s < 9.6) return { zeker: 'nee', soort: 'buiten', wat: w, zin, ...uit, top: [] };
  const zn = zonderNamen(t), plek = [VRAAGTLAND.exec(zn)?.[1], ...(NAARLAND.test(zn) ? [...zn.matchAll(/\b(?:naar|in|voor|to|for) (?:de |the )?(\w+)/g)].map(m => m[1]) : [])]; if (s < 6.3 && plek.some(w => w?.length > 3 && !VUL.has(w) && Q.some(q => q.b === '?' + w))) return { zeker: 'twijfel', soort: 'antwoord', id: 'landniet', ...uit, p: .6, top: ['landniet'] }; // werkt het in een plaats die hij niet kent
  if (zorg(t) && !VRAAG[een?.id]?.nood) return { zeker: 'twijfel', soort: 'antwoord', ...uit, id: 'nood', p: .5, top: ['nood', 'hulppost', ...(s > 5 ? [een.id] : [])] };
  if ((!een || s < 5) && ANDER.test(t) && !/^(?:hoe|waar|welke?|wat voor|wat kost|kan|kunnen|mag|mogen|hoeveel|wanneer|waarom|heeft|how|where|which|can|may|do|does|why)\b/.test(t) && !OVER.test(t) && !DING.test(t)) return { zeker: 'twijfel', soort: 'antwoord', ...uit, id: 'nood', keuze: true, p: .3, top: ['nood', 'kwijt', 'hulppost'] };
  if (!een || !Q.some(q => q.b[0] !== '?') || s < 5 || een.d < .27 && een.l < .6) return { zeker: 'nee', soort: 'onbekend', ...uit, top: s > 3.8 ? ids : [] };
  // twee antwoorden die naar elkaar verwijzen: dan is het eerste goed genoeg, het andere staat eronder
  const buur = twee && ((VRAAG[een.id].ook || '').split(' ').includes(twee.id) || (VRAAG[twee.id].ook || '').split(' ').includes(een.id)), z = p + (buur ? twee.p * .6 : 0);
  return { zeker: s >= 7 && z >= .65 && (een.d >= .5 || een.l >= .55) || een.l > .93 || s >= 6.3 && z >= .8 && een.d >= .7 ? 'ja' : 'twijfel', soort: 'antwoord', id: een.id, ...uit, top: ids };
}
