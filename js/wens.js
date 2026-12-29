// Zoek een piste die bij je past. Bovenin: van gewone taal naar een wens. Onderin: de pistes op volgorde, met de weg erheen en de lift terug omhoog.
// Alleen rekenwerk, geen scherm en geen internet, zodat test/wens.test.mjs en de MCP-server (mcp/) hetzelfde gebruiken als de app.
// Wat we niet weten zeggen we: van de meeste pistes is de breedte onbekend, en hobbels zijn altijd een schatting.
import { getal, hoofdlijn, meters, norm, KLEURNAAM } from './hulp.js';
import { afstand, SOORT, TEMPO } from './route.js';
import { hoort, schat, zonUren, zinTijd } from './sneeuw.js';

export const KLEUREN = ['groen', 'blauw', 'rood', 'zwart'], LIFTNAAM = { stoeltjeslift: 'stoeltjeslift', gondel: 'gondel', kabelbaan: 'kabelbaan', kabelspoor: 'treintje', sleeplift: 'sleeplift', touwlift: 'touwlift', loopband: 'loopband' };
const KABINE = ['gondel', 'kabelbaan', 'kabelspoor'], SLEEP = ['sleeplift', 'touwlift'];

// ---------- taal. Elk begrip wordt een merkje (_lang), daarna kijken we of er 'geen' of 'niet te' voor staat
const KL = 'groene?n?|greens?|blauwe?n?|blues?|rode?n?|rood|reds?|zwarte?n?|blacks?', welke = w => /^gr/.test(w) ? 'groen' : /^b(?:lau|lu)/.test(w) ? 'blauw' : /^r/.test(w) ? 'rood' : 'zwart';
const MERK = [
  // je eigen lijst: wat je nog niet reed. Een heel zinsdeel, want 'niet' zou anders iets uitsluiten
  [/\b(?:(?:die|welke|dat|waar) )?(?:(?:ik|je|jij|we|wij) )?(?:heb |hebben |hebt )?(?:ik |je |we )?nog (?:niet|nooit)(?: eerder)?(?: op)?(?: (?:heb|hebt|hebben|ben|zijn|gereden|gehad|gedaan|geskied|gesnowboard|geboard|geweest|reed|reden|had|hadden|afgevinkt))+\b/g, ' _nogniet '],
  [/\b(?:die |welke )?(?:ik |je |we )?nog mis(?:sen|t)?\b/g, ' _nogniet '], [/\b(?:(?:that|which) )?(?:(?:i|we) )?(?:have not|havent|have never|did not|didnt|not|never)(?: yet)?(?: been)? (?:ridden|skied|done|had|on|boarded|snowboarded)(?: yet| before)?\b/g, ' _nogniet '],
  [/\b(?:nieuwe?|new)(?! (?:sneeuw|snow))\b/g, ' _nieuw '],
  [/\b(?:hoe ?lang|how long|zo snel mogelijk|as soon as possible|a?long the way|onderweg|on the way)\b/g, ' '],
  [new RegExp(`\\b(?:max|maximaal|maximum|hooguit|hoogstens|tot en met|t m|tot|up to|at most|(?:niet|niks|niets|geen|not|nothing|no) (?:moeilijker|zwaarder|steiler|hoger|meer|harder|steeper|more|higher|above|over|boven)(?: difficult)?(?: dan| than)?)(?: een| de| a)? (${KL})\\b`, 'g'), (_, k) => ` _max${welke(k)} `],
  [new RegExp(`\\b(?:(?:ge)?makkelijker|eenvoudiger|lichter|easier|simpler|(?:minder|less) (?:moeilijk|zwaar|steil|difficult|steep)) (?:dan|than)(?: een| a)? (${KL})\\b`, 'g'), (_, k) => ` _max${KLEUREN[Math.max(0, KLEUREN.indexOf(welke(k)) - 1)]} `],
  [/\b(?:niet|not)(?: al)?(?: te| too| so| that)? (?:ver|far)(?: weg| away| rijden)?\b/g, ' _dichtbij '],
  [/\b(?:dichtbij|dichtst ?bij\w*|dichts\w* bij\w*|dichtste|vlakbij|hier in de buurt|in de buurt|near ?by|nearest|closest|close by|close to (?:me|here)|near (?:me|here)|snelste|fastest)\b/g, ' _dichtbij '],
  [new RegExp(`\\b(${KL})\\b`, 'g'), (_, k) => ` _${welke(k)} `],
  [/\b(?:makkelijke?|gemakkelijke?|makkelijker|eenvoudige?|simpele?|simple|easy|easier|easiest|beginners?|beginner ?pistes?|beginnende?|kind(?:eren|erpiste|je|jes)?|kids?|child(?:ren)?|learners?|leren|eerste keer|first time(?:rs?)?|lichte?)\b/g, ' _makkelijk '],
  [/\b(?:moeilijke?|uitdagende?|uitdagends|uitdaging|lastige?|pittig(?:e|s)?|stevige?|difficult|challeng(?:e|ing)|expert|advanced|tough)\b/g, ' _moeilijk '],
  [/\b(?:lange?|langere?|langste|lang[- ]gerekte|long|longer|longest)\b/g, ' _lang '], [/\b(?:korte?|kortere?|short|shorter)\b/g, ' _kort '],
  [/\b(?:breed|brede|bredere?|breedste|ruime?|wide|wider|widest|broad)\b/g, ' _breed '], [/\b(?:smal(?:le)?|smaller|nauwe?|narrow|tight)\b/g, ' _smal '],
  [/\b(?:hobbel\w*|hobbl\w*|mogul\w*|buckel\w*|bump\w*|bobbel\w*|bult(?:en|ig|ige)?|bubbels?)\b/g, ' _hobbel '], [/\b(?:strak(?:ke)?|smooth|groomed|geprepareerde?|gewalste?|gladgestreken)\b/g, ' _strak '],
  [/\b(?:steile?|steiler|steep|steeper|snelle|te snel|too fast|fast|hard naar beneden|te hard)\b/g, ' _steil '],
  [/\b(?:rustige?|rustig aan|kalme?|kalmpjes|relax(?:ed|te?|ing)?|gentle|mellow|chill(?:e|ed|en)?|flauwe?|ontspannen|cruis\w*|slow|langzaam|calm|zachtjes)\b/g, ' _rustig '], [/\b(?:vlak(?:ke)? stuk(?:ken|jes)?|flat (?:sections?|bits?|parts?|stretch(?:es)?)|vlak(?:ke)?|flats?|lopen|steppen|skating|klunen)\b/g, ' _vlak '],
  [/\b(?:stoeltjes ?lift(?:en|je|jes)?|stoeltjes?|stoel ?lift(?:en)?|zetel ?lift(?:en)?|chair ?lifts?|chairs?)\b/g, ' _stoel '], [/\b(?:gondel(?:s|lift|liften)?|gondolas?|cabine(?:s|lift|liften)?|cable ?cars?|kabel ?ba(?:an|nen)|eitjes?)\b/g, ' _gondel '],
  [/\b(?:sleep ?lift(?:en|je|jes)?|sleepjes?|slepers?|pannen?koek\w*|anker ?lift(?:en)?|ankers?|drag ?lifts?|drags?|t ?bars?|button ?lifts?|surface lifts?|pomas?|platters?|trek ?lift(?:en)?)\b/g, ' _sleep '],
  [/\b(?:zon|zonnige?|zonnetje|zonneschijn|sun|sunny|sunshine|sunlight)\b/g, ' _zon '], [/\b(?:open|geopende?)\b/g, ' _open '],
  [/\b(?:eten|lunch(?:en)?|restaurants?|restaurantje|eetplek\w*|food|eat|hut(?:je)?|koffie|coffee|drinken|drinks?|bar(?:s|retje)?|chocomel|bier(?:tje)?|beers?|stop voor eten)\b/g, ' _eten '],
  [/\b(?:druk(?:ke)?|drukte|crowd(?:s|ed)?|busy|mensen|people|queues?|wachtrij(?:en)?|rijen)\b/g, ' _druk '], [/\b(?:stil(?:le)?|quiet|uitgestorven|empty|leeg|lege)\b/g, ' _stil '],
];
// 'nee'-woorden, en woorden die het bereik daarvan afsluiten
const NEE = /^(?:geen|zonder|niet|nooit|no|not|non|without|avoid|avoiding|vermijd|vermijden|never|dont|don't|nor|noch|isnt|isn't|doesnt|dont|arent|wont|cant|nothing|niks|niets|behalve|except|weinig|minder|less)$/, STOP = /^(?:maar|but|wel|just|gewoon|liefst|graag|met|with|want|die|dat|that|which|alleen|only|enkel|please)$/, OF = /^(?:of|or|nor|noch)$/, EN = /^(?:en|and|,)$/;
const ONGEWENST = new Set(['hobbel', 'sleep', 'druk', 'vlak']), KLEURMERK = new Set(KLEUREN);
const VULLING = new Set(('ik i we wij je jij me mij my mijn ons our us a an the de het een die dat deze that this thats is are be er there here hier nu now today vandaag morgen tomorrow wil willen wou zou want wants would like love zoek zoeken look looking search find vind vinden geef give laat zien show toon weet know ken any some iets something ergens somewhere hebben heb have has had met with zonder en and also ook of or maar but wel niet not no geen te too zo so very heel erg echt really lekker lekkere nice nicely mooi mooie leuk leuke fijn fijne good goede great prettig pretty fun tof gave alleen only enkel just gewoon liefst graag please alsjeblieft beetje bit little quite vrij best piste pistes afdaling afdalingen baan run runs slope slopes route routes trail trails track weg way ski skien skiing skier snowboard snowboarden snowboarder snowboarding boarden board rijden ride riding naar to in on op bij at from van vanaf voor for om door through onder omlaag down naar beneden boven omhoog up terug back lift lifts liften skilift skiliften hoe how kom komen kan kun kunnen can could do does doe doen get ga gaan go going waar where wat what welke which waarvan plek place current huidige locatie location waar ben breng bring take neem navigeer guide me erheen heen toe naartoe daar it him het hem als if dan then die ze ons samen together rondje rondjes lap laps rondjes meer more minder less than dan hey hoi hallo hello hi oke ok uh eh euh dus nou even snel graad niveau level kleur color colour type soort one eentje stuk stukken goed goede uur uurtje now zijn was waren staat ligt liggen lig er moet moeten must should need nodig zit zitten wordt worden all alle alles every elke elk zeg eens nog dichter want' + ' lekkerste mooiste leukste beste favorite favoriete suggest suggestion suggestie recommend aanrader tip tips raad aan advies halen haal pak pakken laten zoiets such overal nergens nothing niks niets').split(' '));
const NAAMWOORD = /\b(?:pistes?|afdaling(?:en)?|runs?|slopes?|trails?|baan|route|blauwtje)\b/;

// de stations van deze kaart, voor "in Avoriaz"; de app vult ze bij het laden
export const STATIONS = []; export const zetStations = pistes => { STATIONS.length = 0; STATIONS.push(...new Set(pistes.map(p => p.station).filter(Boolean))); };
// geeft altijd een wens terug; raak = 0 als er niets in stond
export function leesWens(tekst, stations = STATIONS) {
  let t = ' ' + norm0(tekst) + ' '; const plek = []; const w = { kleuren: null, max: null, lengte: null, breedte: null, hobbels: null, helling: null, vlak: null, liftWel: [], liftNiet: [], zon: false, dichtbij: false, open: false, eten: false, stil: false, bij: [], botst: [], rest: [], raak: 0, noemt: NAAMWOORD.test(t) };
  for (const [s, n] of stations.flatMap(s => s.split(' - ').map(n => [s, norm(n)])).sort((a, b) => b[1].length - a[1].length)) { const kort = n.replace(/^(?:la|le|les|saint) /, ''); for (const x of new Set([n, n.length > 9 && kort.length > 6 ? kort : n])) if (t.includes(` ${x} `)) { plek.push(s); t = t.replace(` ${x} `, ` _bij${plek.length - 1} `); } }
  for (const [r, m] of MERK) t = t.replace(r, m); const ja = new Set(), nee = new Set(); let neg = 0, vorig = null, max = null;
  for (const q of t.split(/\s+/).filter(Boolean)) {
    if (q[0] !== '_') {
      if (NEE.test(q)) { neg = 4; vorig = null; } else if (OF.test(q)) neg = vorig?.neg ? 3 : 0; else if (EN.test(q)) { if (vorig?.neg) vorig.en = true; neg = 0; } else if (STOP.test(q)) { neg = 0; vorig = null; } else if (neg) neg--;
      if (!VULLING.has(q) && !NEE.test(q) && q !== ',' && !/^\d+$/.test(q)) w.rest.push(q); continue;
    }
    const m = q.slice(1); if (m.startsWith('bij')) { const s = plek[+m.slice(3)], l = neg > 0 || vorig?.en && vorig.m === 'bij' ? w.nietBij ||= [] : w.bij; if (!l.includes(s)) l.push(s); vorig = { m: 'bij', neg: l !== w.bij }; neg = 0; continue; } if (m.startsWith('max')) { max = m.slice(3); neg = 0; vorig = null; w.raak++; continue; }
    const n = neg > 0 || !!(vorig?.en && ((ONGEWENST.has(m) && ONGEWENST.has(vorig.m)) || (KLEURMERK.has(m) && KLEURMERK.has(vorig.m)))); if (!(n ? nee : ja).has(m)) w.raak++; (n ? nee : ja).add(m); vorig = { m, neg: n }; neg = 0;
  }
  if (ja.has('nieuw') || ja.has('nogniet')) { w.nieuw = true; w.noemt ||= ja.has('nogniet'); } // alleen als het gevraagd is, verder kent een wens dit niet
  if (w.bij.length || w.nietBij) w.raak++;
  // twee kanten op tegelijk: dan letten we daar niet op, en dat zeggen we erbij
  const kant = (a, b, na, nb) => { const x = a.some(([m, v]) => (v ? ja : nee).has(m)), y = b.some(([m, v]) => (v ? ja : nee).has(m)); if (x && y) { w.botst.push([na, nb]); return null; } return x ? 1 : y ? 2 : null; };
  w.lengte = [null, 'lang', 'kort'][kant([['lang', 1], ['kort', 0]], [['kort', 1], ['lang', 0]], 'lang', 'kort')] || null;
  w.breedte = [null, 'breed', 'smal'][kant([['breed', 1], ['smal', 0]], [['smal', 1]], 'breed', 'smal')] || null;
  w.hobbels = [null, 'geen', 'graag'][kant([['hobbel', 0], ['strak', 1]], [['hobbel', 1]], 'zonder hobbels', 'met hobbels')] || null;
  w.vlak = nee.has('vlak') ? 'geen' : null; w.helling = [null, 'rustig', 'steil'][kant([['steil', 0], ['rustig', 1], ['makkelijk', 1], ['moeilijk', 0], ['vlak', 1]], [['steil', 1], ['rustig', 0], ['moeilijk', 1], ['makkelijk', 0]], 'makkelijk of niet steil', 'moeilijk of steil')] || null;
  for (const [m, l] of [['stoel', ['stoeltjeslift']], ['gondel', KABINE], ['sleep', SLEEP]]) { if (ja.has(m) && nee.has(m)) { w.botst.push([`met ${LIFTNAAM[l[0]]}`, `zonder ${LIFTNAAM[l[0]]}`]); continue; } if (ja.has(m)) w.liftWel.push(...l); if (nee.has(m)) w.liftNiet.push(...l); }
  for (const m of ['zon', 'dichtbij', 'open', 'eten']) if (ja.has(m)) w[m] = true; w.stil = nee.has('druk') || ja.has('stil');
  // kleuren: 'geen rood' betekent ook geen zwart, 'makkelijk' zonder kleur is groen of blauw
  const N = KLEUREN.filter(k => nee.has(k)), J = KLEUREN.filter(k => ja.has(k)), dubbel = J.filter(k => N.includes(k)); for (const k of dubbel) w.botst.push([k, `geen ${k}`]);
  const plus = J.filter(k => !dubbel.includes(k)), min = N.filter(k => !dubbel.includes(k)), hard = min.filter(k => k === 'rood' || k === 'zwart').map(k => KLEUREN.indexOf(k)); let l = plus.length ? plus : KLEUREN.slice();
  if (!plus.length) { l = l.filter(k => !min.includes(k)); if (hard.length) l = l.filter(k => KLEUREN.indexOf(k) < Math.min(...hard)); if (min.some(k => k === 'groen' || k === 'blauw') && !hard.length) l = l.filter(k => KLEUREN.indexOf(k) > Math.max(...min.map(x => KLEUREN.indexOf(x)))); }
  if (max) { if (plus.length && plus.every(k => KLEUREN.indexOf(k) > KLEUREN.indexOf(max))) w.botst.push([plus.join(' of '), `hooguit ${max}`]); l = (plus.length ? KLEUREN.slice(Math.min(...plus.map(k => KLEUREN.indexOf(k)))) : l).filter(k => KLEUREN.indexOf(k) <= KLEUREN.indexOf(max)); if (!l.length) l = KLEUREN.slice(0, KLEUREN.indexOf(max) + 1); }
  if (!plus.length && !max && !min.length && w.helling && (ja.has('makkelijk') || ja.has('moeilijk'))) l = ja.has('makkelijk') ? ['groen', 'blauw'] : ['rood', 'zwart'];
  if (l.length && l.length < 4) { w.kleuren = l; w.max = KLEUREN.indexOf(l.at(-1)); } return w;
}
const norm0 = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’](?=(?:[sdtm]|re|ll|ve)\b)/g, '').replace(/['’]/g, ' ').replace(/[.!?;:,()"“”]+/g, ' , ').replace(/[^a-z0-9, ]+/g, ' ').replace(/\s+/g, ' ').trim();
// is dit een vraag om een soort piste, en niet om een plek met een naam? Bij twijfel nee: dan zoekt de app gewoon op naam
export function isWens(w) {
  const eigen = w.nieuw || w.kleuren || w.lengte || w.breedte || w.hobbels || w.helling || w.vlak || (w.noemt && (w.liftWel.length || w.liftNiet.length || w.zon || w.stil)) || w.botst.length; // eten of een stoeltjeslift dichtbij is iets anders
  return !!eigen && (w.noemt || w.raak > 1 || !!w.kleuren) && w.rest.length <= (w.raak > 3 ? 2 : w.raak > 1 && w.noemt ? 1 : 0);
}

const EN_ = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1);
const lifts = l => l.length ? [...new Set(l.map(s => KABINE.includes(s) ? 'gondel' : s === 'touwlift' ? 'sleeplift' : s))] : [];
// in woorden wat we begrepen, om te laten zien en voor te lezen
export function wensZin(w) {
  const l = [w.kleuren && (w.kleuren.length === 3 && w.kleuren[0] === 'groen' ? 'hooguit rood' : w.kleuren.join(' of ')), w.lengte, w.breedte, w.hobbels === 'geen' ? 'zonder hobbels' : w.hobbels && 'met hobbels', w.helling === 'rustig' ? 'niet steil' : w.helling, w.vlak && 'zonder vlakke stukken', w.liftWel.length && `terug met ${lifts(w.liftWel).join(' of ')}`, w.liftNiet.length && `geen ${lifts(w.liftNiet).join(' of ')}`, w.zon && 'in de zon', w.dichtbij && 'dichtbij', w.open && 'open', w.eten && 'met eten onderweg', w.stil && 'niet druk', w.bij.length && 'bij ' + w.bij.join(' of '), w.nietBij?.length && 'niet bij ' + w.nietBij.join(' of '), w.nieuw && 'die je nog niet had'];
  return l.filter(Boolean).join(', ');
}

// ---------- de weg: van een of meer knopen naar alle andere, met dezelfde kosten als de routeplanner. Een keer rekenen geeft de weg naar elke piste
export function bereik(net, start, o, { t0 = null, doel = null, grens = Infinity } = {}) {
  const n = net.k.length, best = new Float64Array(n).fill(Infinity), tijd = new Float64Array(n), terug = new Int32Array(n).fill(-1), via = new Int32Array(n).fill(-1), van = new Map(), hk = [], hc = []; let eind = -1;
  const op = (c, k) => { let i = hk.length; hk.push(k); hc.push(c); while (i) { const p = (i - 1) >> 1; if (hc[p] <= c) break; hk[i] = hk[p]; hc[i] = hc[p]; i = p; } hk[i] = k; hc[i] = c; };
  const af = () => { const k = hk[0], lk = hk.pop(), lc = hc.pop(), m = hk.length; if (m) { let i = 0; for (;;) { let a = 2 * i + 1; if (a >= m) break; if (a + 1 < m && hc[a + 1] < hc[a]) a++; if (lc <= hc[a]) break; hk[i] = hk[a]; hc[i] = hc[a]; i = a; } hk[i] = lk; hc[i] = lc; } return k; };
  for (const s of start) { const c = s.sec * (s.via ? 1 : 1.3); if (c < best[s.k]) { best[s.k] = c; tijd[s.k] = s.sec; van.set(s.k, s); op(c, s.k); } }
  while (hk.length) {
    const c = hc[0], k = af(); if (c > best[k]) continue; if (c > grens) break; if (doel?.has(k)) { eind = k; break; } const nu = via[k] < 0 ? null : net.pisteVan(net.r[via[k]]);
    for (const ri of net.uit[k]) { const e = net.r[ri]; if (best[e[1]] <= c) continue; const p = net.pisteVan(e), q = net.kosten(e, t0 == null ? null : t0 + tijd[k], o, p != null && nu === p); if (!q) continue; const cc = c + q.sec + q.boete; if (cc < best[e[1]] - 1e-6) { best[e[1]] = cc; tijd[e[1]] = tijd[k] + q.sec; terug[e[1]] = k; via[e[1]] = ri; op(cc, e[1]); } }
  }
  const pad = k => { const l = []; while (terug[k] >= 0) { l.push(via[k]); k = terug[k]; } return { van: k, rand: l.reverse() }; };
  return { best, tijd, eind, pad, start: k => van.get(k) };
}
// boven en onder aan elke piste: de knopen op het eerste en laatste stuk van de hoofdlijn. Zonder hoofdlijn (oude gegevens) beslist de hoogte. Eenmalig per net
export function einden(net) {
  if (net.einden_) return net.einden_; const op = new Map(), uit = new Map(); for (const e of net.r) if (e[2] === SOORT.PISTE) { let s = op.get(e[3]); if (!s) op.set(e[3], s = new Map()); s.set(e[8], e[0]); s.set(e[9], e[1]); } // per wegdeel: punt -> knoop
  for (const p of net.pistes) {
    const k = new Map(); let m = 0, lang = 0; for (const [w, a, b] of p.lijn || []) { const c = net.wegen[w].c, s = op.get(w); for (let i = a; i <= b; i++) { if (i > a) m += afstand(c[i - 1], c[i]); if (s?.has(i)) k.set(s.get(i), m); } lang = m; }
    if (k.size > 1) { const rand = Math.min(400, lang * .18), l = [...k], boven = l.filter(q => q[1] <= rand).map(q => q[0]), onder = l.filter(q => q[1] >= lang - rand).map(q => q[0]); if (boven.length && onder.length) { uit.set(p.id, { boven, onder }); continue; } }
    const l = [...new Set((p.w || []).flatMap(w => [...(op.get(w)?.values() || [])]))]; if (l.length < 2) continue; const hs = l.map(q => net.h[q]), top = Math.max(...hs), dal = Math.min(...hs), rand = Math.max(3, (top - dal) * .12); uit.set(p.id, { boven: l.filter((q, i) => hs[i] >= top - rand), onder: l.filter((q, i) => hs[i] <= dal + rand) });
  }
  return net.einden_ = uit;
}

const liftMag = (w, l, geenSleep) => !w.liftNiet.includes(l.soort) && !(geenSleep && SLEEP.includes(l.soort)) && (!w.liftWel.length || w.liftWel.includes(l.soort) || l.soort === 'loopband');
/* Het rondje: onder aan de piste met de lift terug naar boven. w = de wens (bepaalt welke liften mogen), max = moeilijkste kleur onderweg.
   Geeft { sec, liften: [id], m } of null als het zo niet kan. */
export function rondje(net, liften, id, w, o, max) {
  const e = einden(net).get(id); if (!e) return null; const doel = new Set(e.boven), q = { ...o, max, streng: true, geenBus: true, alleenOpen: true, wacht: o.wacht, lift: l => liftMag(w, liften[l], o.geenSleep) ? (o.alleenOpen && o.lift ? o.lift(l) : null) : { s: 'd' }, piste: o.alleenOpen ? o.piste : undefined };
  const b = bereik(net, e.onder.map(k => ({ k, sec: 0 })), q, { doel, grens: 5400 }); if (b.eind < 0) return null; const r = b.pad(b.eind).rand.map(i => net.r[i]);
  return { sec: b.tijd[b.eind], liften: r.filter(x => x[2] === SOORT.LIFT).map(x => x[3]), m: Math.round(r.reduce((a, x) => a + (x[2] === SOORT.PISTE || x[2] === SOORT.VLAK ? x[4] : 0), 0)) };
}

const min = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} u ${String(m % 60).padStart(2, '0')}`; };
/* De pistes die passen, beste eerst. x = {
     pd, liften, plekken, so (soort.json), net, o (opties van de routeplanner, met lift() en piste() voor de stand),
     hier: [lon, lat, hoogte?] of null, t0: seconde op de dag of null, dag, uur, weer, druk(p), melding(p), dicht(p): 'o' | 'd' | 'm' | null, ster(p-id): { punten, soort, tekst } of { x: true } = overslaan, uit sterren.js, mist: Set van pistes die je nog niet reed, aantal, max }
   Geeft { l: [{ id, punten, goed, mis, weet, rond, sec, route() }], zegt: [..], ruim } */
export function zoekWens(w, x) {
  const { pd, liften, so, net, hier = null, o } = x, max = w.max ?? x.max ?? 2, kl = w.kleuren || KLEUREN.slice(0, max + 1), zegt = w.botst.map(([a, b]) => `Je vraagt ${a} en ${b} tegelijk. Daar is dus niet op gelet.`), E_ = einden(net); let weg = null;
  if (w.nieuw && !x.mist) zegt.push('Welke pistes je al reed weet alleen de app op je telefoon. Daar is dus niet op gelet.');
  if (w.rest.length) zegt.push(`Niet begrepen: ${w.rest.slice(0, 4).join(', ')}.`);
  if (hier) { const q = { ...o, max, streng: true, lift: l => w.liftNiet.includes(liften[l].soort) || (o.geenSleep && SLEEP.includes(liften[l].soort)) ? { s: 'd' } : o.alleenOpen && o.lift ? o.lift(l) : null, piste: o.alleenOpen ? o.piste : undefined, alleenOpen: true }; weg = { o: q, b: bereik(net, net.rond(hier, 350, true, q), q, { t0: x.t0 ?? null }) }; }
  const eet = w.eten ? x.plekken.map((q, i) => ({ q, i })).filter(({ q }) => q.c === 'eten' && q.piste && q.n && !q.weg) : [];
  // eerste ronde: alles wat vast bekend is, voor alle pistes
  let ver = 0, al = 0, over = 0, l = []; for (const p of pd.pistes) {
    if (!p.naam || p.weg || p.soort === 'park' || !kl.includes(p.kleur) || p.len < 250 || (w.bij.length && !w.bij.includes(p.station)) || w.nietBij?.includes(p.station)) continue; const st = x.dicht ? x.dicht(p.id) : null; if (st === 'd') continue; const e = E_.get(p.id); if (!e) continue; if (w.nieuw && x.mist && !x.mist.has(p.id)) { al++; continue; } const sr = x.ster?.(p.id); if (sr?.x) { over++; continue; }
    const r = hoort(p, so?.[p.id]), k = { p, r, id: p.id, punten: 0, goed: [], mis: [], weet: [], sec: null }, vl = p.vlak / Math.max(1, p.len), gem = (p.top - p.dal) / Math.max(1, p.len) * 100;
    const zeg = (n, soort, t) => { k.punten += n; if (t) k[soort].push(t); };
    if (weg) { let b = -1; for (const q of e.boven) if (weg.b.best[q] < (b < 0 ? Infinity : weg.b.best[b])) b = q; if (b < 0) { ver++; continue; } k.knoop = b; k.sec = weg.b.tijd[b]; k.punten -= Math.min(150, k.sec / 60) * (w.dichtbij ? .9 : .25); if (w.dichtbij) k[k.sec <= 1200 ? 'goed' : 'mis'].push(`${min(k.sec)} hiervandaan`); }
    if (sr) zeg(sr.punten, sr.soort, sr.soort && sr.tekst); // sterren van jou of je groep
    const echt = p.len - p.vlak * (o.bord ? 1 : .6); k.punten -= vl * (o.bord ? 45 : 25); if (p.vlak >= 300 || (w.vlak && p.vlak >= 80)) zeg(w.vlak ? -20 : 0, 'mis', `${meters(p.vlak)} is vlak`); else if (w.vlak) zeg(8, 'goed', 'geen lange vlakke stukken'); if (p.soort === 'verbinding') k.punten -= 14;
    if (w.lengte === 'lang') { const n = 34 * Math.min(1, echt / 2600); if (p.len >= 1300) zeg(n, 'goed', `lang, ${meters(p.len)}`); else zeg(n - 12, 'mis', `${meters(p.len)} lang`); } else if (w.lengte === 'kort') { if (p.len <= 900) zeg(20, 'goed', `kort, ${meters(p.len)}`); else zeg(-(p.len - 900) / 60, 'mis', `${meters(p.len)} lang`); } else k.punten += 10 * Math.min(1, echt / 2000);
    if (w.breedte) { const b = r?.w, ok = w.breedte === 'breed' ? 1 : -1; if (b == null) k.weet.push('hoe breed hij is'); else if (b === 'weg') zeg(-26 * ok, ok > 0 ? 'mis' : 'goed', 'smal, loopt over een weg'); else if (b >= 25) zeg((b >= 45 ? 24 : 19) * ok, ok > 0 ? 'goed' : 'mis', `${b >= 50 ? 'heel breed' : 'breed'}, ongeveer ${b} m (schatting)`); else if (b >= 15) zeg(3 * ok, 'mis', `niet echt ${w.breedte}, ongeveer ${b} m (schatting)`); else zeg(-22 * ok, ok > 0 ? 'mis' : 'goed', `smal, ongeveer ${b} m (schatting)`); }
    if (w.helling === 'rustig') { const s = p.steil; zeg((s <= 24 ? 14 : s <= 30 ? 9 : s <= 34 ? 2 : s <= 40 ? -12 : -30) - (gem > 20 ? 8 : 0), s <= 32 ? 'goed' : 'mis', s <= 32 ? `niet steil, steilste stuk ${s}%` : `steilste stuk ${s}%`); } else if (w.helling === 'steil') { const s = p.steil; zeg(Math.max(-20, Math.min(25, (s - 34) * 1.2)), s >= 38 ? 'goed' : 'mis', `steilste stuk ${s}%`); }
    if (w.eten) { const c = hoofdlijn(pd, p).flat(); let b = null; for (const { q } of eet) { if (Math.abs(q.ll[1] - c[0][1]) > .05) continue; for (let i = 0; i < c.length; i += 2) { const d = afstand(q.ll, c[i]); if (d < 130 && (!b || d < b.d)) b = { d, n: q.n }; } } if (b) zeg(16, 'goed', `eten onderweg bij ${b.n}`); else zeg(-14, 'mis', 'geen eten langs de piste'); }
    if (w.zon) { const z = r && zonUren(r, x.dag), u = x.uur ?? 12; if (!r) k.weet.push('of er zon op staat'); else if (!z || z[1] - z[0] < 1) zeg(-14, 'mis', 'bijna geen zon'); else if (u >= z[1] - .3) zeg(-8, 'mis', `zon tot ${zinTijd(z[1])}`); else zeg(8 + Math.min(8, z[1] - z[0]), 'goed', `zon van ${zinTijd(z[0])} tot ${zinTijd(z[1])}, als het helder is`); }
    if (st === 'o') zeg(6, 'goed', w.open ? (x.nu ? 'nu open' : 'was open') : ''); else if (st === 'm') zeg(-9, 'mis', 'maar deels open'); else { k.punten -= 2; k.weet.push('of hij open is'); }
    // hobbels: wat vast bekend is, de schatting uit het weer komt in de tweede ronde
    k.ruw = p.ongeprep || r?.g === 0 || p.buckels || r?.u === 1; if (w.hobbels) { const ok = w.hobbels === 'geen' ? 1 : -1; if (k.ruw) zeg(-40 * ok, ok > 0 ? 'mis' : 'goed', 'wordt niet geprepareerd, dus hobbels'); else { if (r?.g === 1) k.punten += 5 * ok; k.punten -= Math.max(0, p.steil - 30) * .5 * ok; } } if (w.stil) k.weet.push('hoe druk het is');
    l.push(k);
  }
  // tweede ronde, alleen voor de kansrijke: hoe ligt hij erbij en kom je met de goede lift weer boven
  l.sort((a, b) => b.punten - a.punten); l = l.slice(0, x.diep || 24); let zonder = 0;
  for (const k of l) {
    const { p, r } = k, dr = w.hobbels && x.druk ? x.druk(p) : null, m = x.melding?.(p), s = w.hobbels && x.weer && r ? schat({ p, r, weer: x.weer, dag: x.dag, uur: x.uur, druk: dr }) : null;
    if (w.hobbels && !k.ruw) { const ok = w.hobbels === 'geen' ? 1 : -1; if (m) { const h = m.s.includes('hobbelig'); k.punten += (h ? -45 : 14) * ok; k[h === (ok > 0) ? 'mis' : 'goed'].push(`${h ? 'hobbelig' : 'niet hobbelig'} volgens ${m.wie === 'Jij' ? 'jou' : m.wie}`); } else if (s) { k.punten += [11, -7, -26][s.hobbels] * ok; if (ok > 0) k[s.hobbels ? 'mis' : 'goed'].push(['weinig kans op hobbels (schatting)', 'kans op hobbels (schatting)', 'grote kans op hobbels (schatting)'][s.hobbels]); else if (s.hobbels) k.goed.push('kans op hobbels (schatting)'); else k.mis.push('waarschijnlijk geen hobbels'); } else k.weet.push('of er nu hobbels liggen'); }
    k.rond = rondje(net, liften, p.id, w, o, max); const eis = w.liftWel.length || w.liftNiet.length, rd = k.rond;
    if (rd?.liften.length) { const n = liften[rd.liften[0]], een = rd.liften.length === 1; k.punten += (een ? 13 : 4 - 3 * rd.liften.length) - Math.max(0, rd.sec / 60 - 12) * .5; k.lap = `terug omhoog met ${een ? `${LIFTNAAM[n.soort]} ${n.naam || ''}`.trim() : `${rd.liften.length} liften`}, ${min(rd.sec)}`; (een && rd.sec < 1500 ? k.goed : k.mis).push(k.lap); } else if (!rd) { k.punten -= eis ? 60 : 10; k.zonder = !!eis; if (eis) zonder++; k.mis.push(eis ? `terug omhoog kan niet met alleen ${w.liftWel.length ? lifts(w.liftWel).join(' of ') : 'andere liften dan ' + lifts(w.liftNiet).join(' of ')}` : 'geen lift terug naar het begin gevonden'); }
  }
  if (over) zegt.push(over === 1 ? 'Een piste die je wilt overslaan telt niet mee.' : `${over} pistes die je wilt overslaan tellen niet mee.`);
  const goede = l.filter(k => !k.zonder), ruim = !!l.length && !goede.length; l = (goede.length ? goede : l).sort((a, b) => b.punten - a.punten).slice(0, x.aantal || 6);
  if (ruim) zegt.push(`Geen piste gevonden waar je met alleen ${lifts(w.liftWel).join(' of ') || 'andere liften'} rondjes kunt draaien. Dit komt het dichtst in de buurt.`);
  if (!l.length) zegt.push(al && !ver ? 'Wat hierbij past reed je allemaal al.' : ver ? `Er zijn wel pistes in ${kl.join(' of ')}, maar daar kom je vanaf hier niet zonder een moeilijkere piste${o.alleenOpen ? ' of een dichte lift' : ''}.` : `Geen ${kl.join(' of ')}e piste gevonden${w.bij.length ? ' bij ' + w.bij.join(' of ') : ''} die hierbij past.`.replace(/groen(?= of|e)e?/g, 'groene').replace(/blauw(?= of|e)e?/g, 'blauwe').replace(/rood(?= of|e)e?/g, 'rode').replace(/zwart(?= of|e)e?/g, 'zwarte'));
  for (const k of l) k.route = () => { if (k.knoop == null) return null; const { van, rand } = weg.b.pad(k.knoop), t = weg.b.tijd.slice(); const T = new Float64Array(t.length + 1); T.set(t); T[t.length] = t[k.knoop]; const r = net.bouw(hier, net.k[k.knoop], weg.b.start(van), rand, k.knoop, T, x.t0 ?? null, weg.o); return { ...r, sec: t[k.knoop] }; };
  return { l, zegt, ruim, max };
}
// een zin over een resultaat, om voor te lezen
export function zinOver(k, p) { const s = [`${p.naam}, ${p.kleur}`]; return `${s[0]}: ${EN_(k.goed.slice(0, 4)) || 'past het best'}.${k.mis.length ? ` Let op: ${k.mis[0]}.` : ''}${k.weet.length ? ` Niet bekend: ${EN_(k.weet.slice(0, 2))}.` : ''}`; }

// ---------- een link die de route opent vanaf je eigen plek: #naar=p12, met wat er onderweg mag: p12,m1,s = hooguit blauw en geen sleeplift.
// c = controle op de naam: nummers kunnen bij een nieuwe kaart verschuiven, en dan sturen we niemand naar een andere piste
export const merkVan = (t, b) => { let h = 7; const n = (t === 'q' ? b.n : b.naam) || `${t === 'q' ? b.c : b.soort} ${(t === 'q' ? b.ll : t === 'l' ? b.c[0] : [b.top, b.len]).slice(0, 2).map(x => Math.round(x * 1000)).join(' ')}`; for (const c of norm(n)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 46656).toString(36).padStart(3, '0'); }; // zonder naam telt de plek
export const naarLink = (t, id, b, { max, geenSleep } = {}) => `naar=${t}${id}${max != null ? ',m' + max : ''}${geenSleep ? ',s' : ''}${b ? ',c' + merkVan(t, b) : ''}`;
export function leesNaar(hash) { const m = /^#?naar=([plq])(\d{1,5})((?:,(?:m[0-3]|s|c[a-z0-9]{3}))*)$/.exec(hash || ''); if (!m) return null; const o = { t: m[1], id: +m[2], max: null, geenSleep: false, merk: null }; for (const q of m[3].split(',').filter(Boolean)) if (q[0] === 'm') o.max = +q[1]; else if (q === 's') o.geenSleep = true; else o.merk = q.slice(1); return o; }
export { KLEURNAAM, getal, TEMPO };
