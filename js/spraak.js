// Praten met de kaart. Bovenin het verstaan (klank, bedoeling, kandidaten; zonder scherm, dus te testen), onderin de knoppen en het luisteren.
import { esc, meters, duur, klok, minNaarTijd, nuSec, bewaar, haal, stilTekst } from './hulp.js';
import { icoon } from './iconen.js';
import { afstand, SOORT } from './route.js';
import { G } from './groep.js';
import { APP } from './config.js';
import { leesWens, isWens } from './wens.js';

// ---------- klank: namen zijn Frans, wat de telefoon verstaat is Nederlands. Allebei worden een rijtje klanken.
// u = oe, y = uu, 2 = eu, S = sj, zj en de Franse j; een neusklank is gewoon klinker met n
const KL = 'aeiouyéèêëàâîïôûùü', K = `[${KL}]`, NK = `(?![${KL}nm])`, R_ = l => l.map(([p, u]) => [new RegExp(p, 'y'), u]);
const FRANS = R_([
  ['h', ''], ['eaux?', 'o'], ['aul?x$|aux?', 'o'], ['oeu|eu', '2'], ['ou[xst]?$|ou', 'u'], [`oy(?=${K})`, 'vaj'], ['oi[xst]?$|oi|oy', 'va'],
  [`(?:ain|ein|aim)${NK}`, 'en'], [`ien${NK}`, 'jen'], [`(?:in|im|yn|ym)${NK}`, 'en'], ['ent$|ant$|anc$', 'an'], [`(?:an|am|en|em|ân)${NK}`, 'an'], [`(?:on|om)${NK}`, 'on'], [`(?:un|um)${NK}`, '2n'],
  ['gn', 'nj'], ['vill', 'vil'], ['tch|sch|sh|ch', 'S'], ['ph', 'f'], ['th', 't'], ['qu|q|ck', 'k'], ['cc(?=[eiyé])', 'ks'], ['c(?=[eiyéèê])|ç', 's'], ['cc?', 'k'],
  ['ge(?=[aou])', 'S'], ['gu(?=[eiyéè])', 'g'], ['g(?=[eiyéèê])', 'S'], ['j', 'S'], ['(?:ai|ay|ey|ei)[stx]?$|ai|ay|ey|ei', 'e'], ['(?:ers?|ez|ets?|ées?|és|êts?)$', 'e'], ['es?$', ''],
  ['[éèêëe]', 'e'], ['[aàâ]', 'a'], [`i(?=${K})`, 'j'], ['[iîïy]', 'i'], ['[oô]', 'o'], ['[uûùü]', 'y'], ['x$', ''], ['x', 'ks'], ['[stdpz]+$', ''], ['w', 'v'], ['ss', 's'],
]);
const NEDERLANDS = R_([
  ['t?sch|tsj|sj|zj|sh|dj', 'S'], ['ch', 'g'], ['eaux?', 'o'], ['oe', 'u'], ['ou|au', 'au'], ['ui', '2i'], ['eu', '2'], ['ij|ei', 'ei'], ['ie(?=e|$|[^aeiou])', 'i'], ['ee|[éèêëe]', 'e'], ['aa|[aàâ]', 'a'], ['oo|[oô]', 'o'], ['uu|[uûùü]', 'y'], ['[iîïy]', 'i'],
  ['qu', 'kv'], ['ck|cc|q|c(?![eiy])', 'k'], ['c|ç', 's'], ['x', 'ks'], ['th|dt$|d$', 't'], ['ph', 'f'], ['h', ''], ['w', 'v'],
]);
const woorden = s => String(s || '').toLowerCase().normalize('NFC').replace(/œ/g, 'oe').replace(/[’'`´]/g, '').replace(/[^a-z0-9àâäçéèêëîïôöûùüÿ]+/g, ' ').trim().split(' ').filter(Boolean);
function lees(w, regels) {
  let u = '', i = 0; if (/^\d+$/.test(w)) return w;
  while (i < w.length) {
    // ille en il na een klinker is een j: mouille, soleil
    const il = regels === FRANS && /^(?:ill(?:es?$)?|il$)/.exec(w.slice(i)); if (il && i && (il[0] !== 'il' || /[aeiouy2]$/.test(u))) { u += /[aeou2y]$/.test(u) ? 'j' : 'ij'; i += il[0].length; continue; }
    if (regels === FRANS && w[i] === 's' && i && KL.includes(w[i - 1]) && w[i + 1] && KL.includes(w[i + 1])) { u += 'z'; i++; continue; }
    let raak = false; for (const [r, uit] of regels) { r.lastIndex = i; const m = r.exec(w); if (!m || (uit === '' && m[0] !== 'h' && w.length < 4)) continue; u += uit; i += m[0].length; raak = true; break; }
    if (!raak) u += w[i++];
  }
  return u.replace(/([^\d])\1+/g, '$1');
}
export const klank = (s, taal = 'fr') => woorden(s).map(w => lees(w, taal === 'fr' ? FRANS : NEDERLANDS)).join('').replace(/([^\d])\1+/g, '$1');

// hoe ver liggen twee klankrijtjes uit elkaar: klanken die op elkaar lijken kosten weinig
const KLINKER = new Set('aeiouy2'), LIJKT = {}; for (const [p, k] of [['pb', .3], ['td', .3], ['kg', .3], ['fv', .2], ['sz', .15], ['Ss', .4], ['Sz', .4], ['mn', .4], ['ij', .15], ['vb', .5], ['y2', .3], ['yu', .3], ['ei', .4], ['2e', .3], ['ou', .35], ['ao', .5], ['gS', .5], ['kS', .6], ['rl', .6], ['2o', .4], ['2u', .4], ['ae', .5]]) LIJKT[p] = LIJKT[p[1] + p[0]] = k;
const ruil = (a, b) => a === b ? 0 : LIJKT[a + b] ?? (KLINKER.has(a) && KLINKER.has(b) ? .6 : 1), los = (c, eind) => KLINKER.has(c) ? .55 : c === 'j' ? .4 : eind && 'stzdnpk'.includes(c) ? .4 : .85;
// als getallen, want dit draait duizenden keren per vraag; 'max' stopt zodra het toch te ver weg is
const TEKENS = 'abcdefgijklmnoprstuvyzSNhqwx0123456789', NR = new Map([...TEKENS].map((c, i) => [c, i])), V = TEKENS.length + 1, RUIL = new Float32Array(V * V), LOS = new Float32Array(V), LOSE = new Float32Array(V); [...TEKENS].forEach((a, i) => { LOS[i] = los(a); LOSE[i] = los(a, true); [...TEKENS].forEach((b, j) => { RUIL[i * V + j] = ruil(a, b); }); }); for (let i = 0; i < V; i++) RUIL[i * V + V - 1] = RUIL[(V - 1) * V + i] = 1; LOS[V - 1] = LOSE[V - 1] = .85;
const cijfers = s => Uint8Array.from(s, c => NR.get(c) ?? V - 1); let v_ = new Float32Array(80), r_ = new Float32Array(80);
function ver(a, b, max = 1e9) {
  const n = a.length, m = b.length; if (m > 78) return 1e9; let v = v_, r = r_; v[0] = 0; for (let j = 1; j <= m; j++) v[j] = v[j - 1] + (j === m ? LOSE : LOS)[b[j - 1]];
  for (let i = 1; i <= n; i++) { const c = a[i - 1], w = (i === n ? LOSE : LOS)[c], o = c * V; let laag = r[0] = v[0] + w; for (let j = 1; j <= m; j++) { const d = b[j - 1]; let x = v[j - 1] + RUIL[o + d]; const y = v[j] + w, z = r[j - 1] + (j === m ? LOSE : LOS)[d]; if (y < x) x = y; if (z < x) x = z; r[j] = x; if (x < laag) laag = x; } if (laag > max) return 1e9; const t = v; v = r; r = t; }
  return v[m];
}
export const afwijking = (a, b) => ver(cijfers(a), cijfers(b));

// ---------- namen klaarzetten: van elke naam ook de losse stukken, want niemand zegt "Prodains Express 3S"
const LID = /^(?:le|la|les|l|de|du|des|d|het|een|the|au|aux|en|et|a)$/, VOOR = /^(?:restaurant|hotel|hôtel|chalets?|chez|cafe|café|bar|auberge|buvette|refuge|piste|télésiège|telesiege|tapis|brasserie|crêperie|creperie|lift|express|zone|stade|snowpark|jonction|accès|variante)$/;
export const BIJNAAM = { 'Chavanette (Le Mur Suisse)': ['Swiss Wall', 'Zwitserse muur', 'Mur Suisse', 'The Wall'], 'Prodains Express 3S': ['Prodains Express', 'Prodains'], 'La Chapelle-d\'Abondance': ['La Chapelle'], 'Saint-Jean-d\'Aulps': ['Saint Jean', 'Sint Jan'] };
const kern = s => woorden(s).filter((w, i) => i || !LID.test(w)).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function maakNamen(index) {
  return index.map(x => {
    const vormen = new Map(), zet = (s, d) => { for (const t of ['fr', 'nl']) { const k = klank(s, t); if (k.length > 1 && !(vormen.get(k) >= d)) vormen.set(k, d); } };
    for (const n of [x.n, ...(BIJNAAM[x.n] || [])]) {
      const w = woorden(n), lang = w.filter(q => !LID.test(q)).join('').length || 1; zet(w.join(' '), 1);
      for (let i = 0; i < w.length; i++) for (let j = i; j < Math.min(w.length, i + 5); j++) { if (LID.test(w[i]) || LID.test(w[j]) || (i || j < w.length - 1) && w.slice(i, j + 1).every(q => VOOR.test(q) || /^\d+$/.test(q) || q.length < 3)) continue; const deel = w.slice(i, j + 1), stuk = deel.filter(q => !LID.test(q)).join('').length; zet(deel.join(' '), w.slice(0, i).every(q => LID.test(q) || VOOR.test(q) || /^\d+$/.test(q)) && j === w.length - 1 ? .99 : .84 + .12 * stuk / lang - (i ? .02 : 0)); }
    }
    return { ...x, kern: kern(x.n), vormen: [...vormen].map(([k, d]) => [cijfers(k), d]) };
  });
}
// soorten die je bij de naam zegt: "de piste Linga", "restaurant Tovassière"
const HINT = [[/^(?:ski|stoeltjes|sleep|cabine)?lift$|^gondel$|^kabelbaan$|^stoeltje$/, x => x.t === 'l'], [/^pistes?$|^afdaling$/, x => x.t === 'p'], [/^restaurant$|^bar$|^cafe$|^café$|^hut$/, x => x.c === 'eten'], [/^dorp(?:je)?$|^gehucht$/, x => x.c === 'plaats'], [/^top$|^berg$/, x => x.c === 'top'], [/^bushalte$|^halte$/, x => x.c === 'bus']];
export function kandidaten(tekst, namen, hier) {
  let w = woorden(tekst), hint = null, kl = null; if (!w.length) return [];
  while (w.length > 1 && /^(?:de|het|een|die|dat|deze|onze|mijn)$/.test(w[0])) w = w.slice(1);
  { const i = w.findIndex(q => /^(?:groene|blauwe|rode|zwarte)$/.test(q)); if (i >= 0 && w.length > 1) { kl = { g: 'groen', b: 'blauw', r: 'rood', z: 'zwart' }[w[i][0]]; w = w.filter((_, j) => j !== i); } }
  const vraag = new Set([w.join(' ')]); for (const [r, f] of HINT) { const i = w.findIndex(q => r.test(q)); if (i >= 0 && w.length > 1 && (i === 0 || i === w.length - 1)) { hint = f; w = w.filter((_, j) => j !== i); vraag.add(w.join(' ')); break; } }
  while (w.length > 1 && LID.test(w[0])) { w = w.slice(1); vraag.add(w.join(' ')); }
  const q = [...new Set([...vraag].flatMap(s => [klank(s, 'fr'), klank(s, 'nl')]))].filter(Boolean).map(cijfers), k = kern(w.join(' ')), uit = [];
  for (const x of namen) {
    let b = .6, lang = 0; if (x.kern === k) { b = 1; lang = 9; } else for (const [v, d] of x.vormen) for (const a of q) { const n = Math.max(a.length, v.length, 3), max = (1 - b / d) * n; if (Math.abs(a.length - v.length) * .4 >= max) continue; const s = (1 - ver(a, v, max) / n) * d; if (s > b) { b = s; lang = Math.min(a.length, v.length); } }
    if (!lang) continue;
    uit.push({ x, s: b, lang, r: b + .012 * Math.min(x.w || 1, 4) + (hint ? hint(x) ? .06 : -.05 : 0) + (kl && x.t === 'p' && x.s.toLowerCase().startsWith(kl) ? .08 : 0) - (hier && x.ll ? Math.min(afstand(x.ll, hier) / 9000, 2) * .012 : 0) });
  }
  // heten een lift en een piste hetzelfde, dan bedoelt bijna iedereen de lift: daar kun je ook heen
  const lift = new Set(uit.filter(u => u.x.t === 'l' && u.s >= .9).map(u => u.x.kern)); if (!hint) for (const u of uit) if (u.x.t === 'p' && lift.has(u.x.kern)) u.r -= .03;
  return uit.sort((a, b) => b.r - a.r).slice(0, 25);
}
// weten we het zeker? Anders de beste drie met verschillende namen, of dezelfde naam op verschillende plekken
export function kiesUit(l) {
  if (!l.length) return { zeker: null, keuze: [] }; const b = l[0], uit = [b], apart = (p, q) => !(p.t === q.t && p.s === q.s) && (!p.ll || !q.ll || afstand(p.ll, q.ll) > (p.t === q.t ? 1500 : 4000));
  for (const c of l.slice(1)) { if (uit.length > 2) break; if (!uit.some(u => u.x.kern === c.x.kern && !apart(u.x, c.x))) uit.push(c); }
  const t = uit[1], gelijk = t && t.x.kern === b.x.kern, ruimte = t ? b.r - t.r : 1;
  const zeker = b.s >= .97 ? !t || !(gelijk ? ruimte < .02 : t.s >= .97 && ruimte < .012) : b.lang > 4 && (b.s >= .8 && ruimte >= .055 || b.s >= .72 && ruimte >= .12) || b.s >= .9 && ruimte >= .055;
  return { zeker: zeker ? b.x : null, keuze: uit.filter(u => u.s >= (b.s >= .97 ? .9 : Math.max(.6, b.s - .22))).map(u => u.x) };
}

// ---------- bedoeling: wat wil je
const SOORTEN = [['wc', /^(?:wc|wcs|wc's|toilet(?:ten)?|plassen|plasje|pissen|poepen|plee)$/], ['eten', /^(?:eten|restaurant(?:s|je)?|honger|trek|lunch(?:en)?|dorst|drinken|koffie|bier(?:tje)?|terras(?:je|jes|sen)?|chocomel|chocolademelk|hut|bar|kroeg|cafe|café|eetplek|apres|ski|après)$/], ['hulp', /^(?:ehbo|hulppost|pistedienst|dokter|arts|ziekenhuis|hulp|eerste)$/], ['bus', /^(?:bus|bushalte|skibus|halte)$/], ['winkel', /^(?:winkel(?:tje)?|supermarkt|supermarktje|boodschappen)$/], ['ski', /^(?:skiverhuur|skiwinkel|verhuur|snowboardwinkel|skihuur)$/], ['uitzicht', /^(?:uitzicht|uitzichtpunt)$/], ['lift', /^(?:lift|skilift|gondel)$/]];
const VUL = /^(?:de|het|een|iets|wat|hier|er|ergens|dichtbij|dichtste|dichtst|dichtstbij|dichtsbijzijnde|dichtstbijzijnde|dichtstbijzijnd|dichtbijzijnde|bijzijnde|bij|in|buurt|naar|kan|kun|kunnen|ik|we|wij|je|moet|moeten|wil|willen|heb|hebben|heeft|ga|gaan|lekker|warme|warm|even|snel|nu|is|zijn|waar|zit|breng|me|mij|ons|te|om|nodig|zoek|vind|op|berg|eerstvolgende|volgende|eerste|open|route|graag|toe|heen|mag|en|of|naartoe|dichterbij|kopje|laat|zien|toon|plek|plekje)$/;
const STAART = /\s+(?:toe|heen|naartoe|alsjeblieft|alstublieft|graag|gaan|brengen|rijden|skiën|skien|boarden|snowboarden|nu|nou|even|dan|eens|ergens|precies|vandaag|zien|please)$/;
const kort = s => { let a; s = s.trim(); do { a = s; s = s.replace(STAART, '').trim(); } while (s !== a); return s; };
const ALLEN = "(?:met (?:z'n|zijn|zn|ons|de hele|de|onze) (?:allen|allemaal|groep|vrienden)|met iedereen|samen|allemaal|als groep)", SAMEN = new RegExp(`(?:^| )(?:afspreken|afspraak maken)(?: |$)|^(?:spreek|spreken|sprek)(?: we| wij)?(?: \\S+)*? af(?: |$)|^(?:maak|regel|plan) (?:een |de )?(?:afspraak|afspreekplek|afspreekpunt)(?: |$)|^(?:zoek|vind) (?:een |de )?(?:afspreekplek|afspreekpunt)|^waar .*(?:eten|lunchen|verzamelen|treffen|ontmoeten|drinken)\\b.*${ALLEN}|^waar .*${ALLEN} .*(?:eten|lunchen|verzamelen|treffen|drinken)(?: |$)|^waar (?:zullen|kunnen|gaan|moeten) (?:we|wij) (?:elkaar )?(?:verzamelen|treffen|ontmoeten|zien)(?: |$)`);
const THUIS = /^(?:(?:ons|mijn|het|de|m'n) )?(?:huis|thuis|appartement|hotel|chalet|huisje|slaapplek|auto|parkeerplaats|residentie)$/;
// "naar Avoriaz zonder rode pistes", "over blauw", "zonder sleeplift": die eis gaat eruit, de rest is waar je heen wilt
const KLW = '(groene?|blauwe?|rode?|rood|zwarte?)', KLI = { g: 0, b: 1, r: 2, z: 3 }, NOG = `(?: (?:en|of)(?: de)? ${KLW})?(?: (?:pistes?|stukken|afdalingen))?(?= |$)`;
const VERBOD = new RegExp(`(?: (?:maar|en|liefst|liever|wel))* (?:zonder|geen|niet over|niet via|niet op)(?: de| een)? ${KLW}${NOG}`, 'g'), OVER = new RegExp(`(?: (?:maar|en|liefst|liever|wel|alleen|hooguit|hoogstens|maximaal|max))* (?:over|via|met)(?: de| een)?(?: (?:alleen maar|alleen|hooguit|hoogstens|maximaal|max))? ${KLW}${NOG}`, 'g'), SLEEPLOOS = / (?:(?:maar|en|liefst) )?(?:zonder|geen|niet met)(?: een| de)? (?:sleeplift(?:en|je|jes)?|sleepjes?|ankers?|pannenkoek(?:en)?)(?= |$)/g;
function metEis(t) {
  if (!/(?:^| )(?:naar|richting) \S|^hoe kom/.test(t)) return null; const eis = {}, kl = l => l.filter(Boolean).map(k => KLI[k[0]]); let s = ' ' + t;
  s = s.replace(SLEEPLOOS, () => { eis.geenSleep = true; return ' '; }).replace(VERBOD, (_, a, b) => { const m = Math.min(...kl([a, b])) - 1; if (m >= 0) eis.tot = Math.min(eis.tot ?? 3, m); return ' '; }).replace(OVER, (_, a, b) => { eis.max = Math.max(...kl([a, b])); return ' '; }).replace(/ (?:maar|en|of)(?= |$)(?=\s*$)/, '').replace(/\s+/g, ' ').trim();
  if (!Object.keys(eis).length || !s || /(?:naar|richting) (?:beneden|boven|onder|een)(?: |$)/.test(s) || leesWens(s, []).raak) return null; return { s, eis };
}
const NIETNAAR = /(?:^| )(?:niet|nooit)(?: (?:meer|nu|nog|terug|weer|ook|meteen|gelijk))*(?: naar| richting) /, HIER = /^(?:hier|mijn plek|m'n plek|deze plek|waar (?:ik|we|wij) (?:nu |nou )?(?:ben|zijn|sta|staan))$/;
// wat er in een dal wel is maar niet op deze kaart staat: niet gokken op een naam die erop lijkt
const NIETHIER = /^(?:(?:de|het|een) )?(?:zwembad|bioscoop|sauna|spa|casino|politie(?:bureau)?|pinautomaat|geldautomaat|bank|tankstation|benzinepomp|treinstation|station|school|kerk|ijsbaan|bowlingbaan|bowling|museum|postkantoor)$/;
// waar is het dicht: "waar is het mistig", "hoe is het zicht", "zitten we in de wolken"
const MISTVRAAG = /(?:^| )(?:mist|mistig|nevel|zicht|(?:in|boven|onder|waar zijn) de wolken)(?: |$)/;
export const zonVraag = t => !/(?:^| )(?:zon|zonnetje|zonnig|zonnen|schaduw|zonsondergang|sunset|sunny|sun)(?: |$)/.test(t) || /(?:^| )(?:pistes?|afdaling|route|run|slope)(?: |$)/.test(t) ? null : /(?:^| )(?:terras\S*|eten|lunch\S*|restaurants?|drinken|koffie|bier\S*|zitten|hut|bar|cafe|café)(?: |$)/.test(t) ? { doe: 'eetzon' } : { doe: 'zon', onder: /(?:onder|sondergang|sunset)(?: |$)/.test(t), morgen: /(?:^| )morgen(?: |$)/.test(t) };
// het blad Weer: "wat voor weer wordt het", "hoeveel sneeuw ligt er". Webcams vindt js/functies.js, die schuift er meteen naartoe
export const weerVraag = t => /(?:^| )(?:weer|weerbericht|sneeuwt|sneeuwen|sneeuwhoogte|temperatuur|hoe koud)(?: |$)/.test(t) || /hoeveel sneeuw/.test(t) || /^(?:(?:de|laat de|toon de) )?sneeuw(?: zien)?$/.test(t);
// hoe wordt de dag: "goedemorgen", "wat gaan we doen", "hoe wordt het morgen". Alleen als dat de hele vraag is, dus "plan een dag voor morgen" en "waar is morgen zon" blijven wat ze waren
const DAN = '(?: (?:vandaag|morgen|de hele dag|dan|nou|eigenlijk|allemaal))*', DAGVRAAG = new RegExp(`^(?:vandaag|morgen|hoe (?:wordt|word|is|gaat) (?:de dag|vandaag|morgen)${DAN}(?: worden)?|hoe (?:wordt|word) het${DAN}|hoe is het (?:vandaag|morgen)|hoe ziet (?:de dag|onze dag|mijn dag|vandaag|morgen)${DAN} er ?uit${DAN}|wat (?:gaan|zullen|kunnen|doen|moeten) (?:we|wij)${DAN}(?: doen)?${DAN}|wat is (?:het|ons|mijn) plan(?: voor)?${DAN}|wat staat er${DAN} op het programma${DAN})$`);
export function vandaagVraag(t) {
  const z = t.replace(/^(?:goede?|goeie) ?morgen(?: (?:allemaal|samen))?(?: |$)/, ''); return z && !DAGVRAAG.test(z) ? null : { doe: 'vandaag', morgen: /(?:^| )morgen(?: |$)/.test(z) };
}
export function begrijp(tekst, kaal = 'route') {
  const t = String(tekst || '').toLowerCase().normalize('NFC').replace(/[.,!?;:"“”]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:(?:hey|hé|hoi|oké|oke|ok|eh|euh|uh|uhm|nou|dus|en|ja|kaart)\s+)+(?=.)/, ''); if (!t) return { doe: 'niets' };
  if (/^(?:stop|annuleer|annuleren|laat maar|niks|niets|sluit)$/.test(t)) return { doe: 'niets' };
  if (/(?:^| )(?:help|ongeluk|gewond|gevallen|noodgeval|nood|ambulance|112|alarm|lawine)(?: |$)/.test(t)) return { doe: 'nood' };
  // samen: "spreek af", "waar kunnen we afspreken", "waar zullen we eten met zijn allen"
  if (SAMEN.test(t)) return { doe: 'afspreken', soort: /(?:^| )(?:eten|lunch\S*|restaurant|drinken|koffie|borrelen|bier\S*)(?: |$)/.test(t) ? 'eten' : /(?:^| )(?:lift|gondel)(?: |$)/.test(t) ? 'lift' : '' };
  if (/^waar (?:ben ik|zijn we|zijn wij|sta ik|ben ik nou)/.test(t) || /^mijn plek$/.test(t)) return { doe: 'hier' };
  if (/hoe laat is het|hoe laat leven we/.test(t)) return { doe: 'tijd' };
  if (/^(?:wat|welke (?:liften|pistes)) (?:is|zijn) er (?:nu |nog |vandaag )*open|^welke (?:liften|pistes) (?:zijn|draaien)|^wat is (?:nu |nog |vandaag )*open/.test(t)) return { doe: 'watopen' };
  { const q = vandaagVraag(t); if (q) return q; }
  if (/^(?:plan|maak|bedenk|regel|verzin)\b.*\b(?:dag|skidag|dagplan)(?: (?:voor )?(?:morgen|vandaag|me|mij|ons))*$/.test(kort(t))) return { doe: 'skidag' };
  { const q = metEis(t); if (q) return { ...begrijp(q.s, kaal), eis: q.eis }; }
  // de zon: "waar schijnt de zon", "een terras in de zon". Gaat het om een piste, dan is de zon een wens
  const w_ = leesWens(tekst); { const q = zonVraag(t); if (q && w_.raak < (q.doe === 'zon' ? 2 : 3)) return q; }
  if (MISTVRAAG.test(t)) return { doe: 'mist', morgen: /(?:^| )morgen(?: |$)/.test(t) };
  // een soort piste, zoals "een lange blauwe zonder hobbels"; staat er een naam in, dan is het geen wens
  const wens = isWens(w_) && !(w_.rest.length && /^(?:is|zijn) (?!er ).+ (?:open|dicht|gesloten)$/.test(t)); if (wens && w_.raak > 1) return { doe: 'wens' };
  if (!wens && NIETNAAR.test(t)) { const m = /(?:^| )maar (?:(?:wel|liever|dan|toch|gewoon) )*(.+)$/.exec(t); return m ? begrijp(m[1], kaal) : { doe: 'niets', nee: true }; }
  if (weerVraag(t)) return { doe: 'weer' };
  if (wens) return { doe: 'wens' };
  if (/hoe laat.*(?:naar huis|terug|vertrekken|weg)$|(?:^| )(?:naar|terug naar) (?:huis|thuis)$/.test(kort(t)) || THUIS.test(kort(t)) || /^(?:breng|help) (?:me|mij|ons) (?:thuis|terug)$/.test(t)) return { doe: 'huis' };
  // een soort plek: "dichtstbijzijnde wc", "ik heb honger"; alleen als er verder geen naam in de zin staat
  { const w = t.split(' '), s = SOORTEN.find(([, r]) => w.some(q => r.test(q))), vol = s && w.every(q => VUL.test(q) || s[1].test(q)); if (vol) return { doe: 'dichtst', soort: s[0], hoe: /(?:^| )(?:naar|breng|route|dichtst\S*|plassen|plasje|pissen|poepen)(?: |$)/.test(t) && !/^waar|buurt/.test(t) ? 'route' : 'toon' }; }
  if (/(?:^| )laatste (?:(?:ski|stoeltjes|sleep)?lift(?:en)?|gondel|kabelbaan)(?: |$)/.test(t) && !/ naar /.test(t)) return { doe: 'laatste' };
  if (/(?:^| )laatste (?:ski)?bus(?: |$)/.test(t) && !/ naar /.test(t)) return { doe: 'huis' };
  { const q = /^(.+?) (?:in|bij|vlak ?bij|rond|in de buurt van|dicht ?bij) (.+)$/.exec(t), w = q?.[1].split(' '), s = q && SOORTEN.find(([, r]) => w.some(y => r.test(y))); if (s && w.every(y => VUL.test(y) || s[1].test(y))) return { doe: 'dichtst', soort: s[0], hoe: /(?:^| )(?:naar|breng|route)(?: |$)/.test(q[1]) && !/^waar/.test(t) ? 'route' : 'toon', ...(/^(?:(?:het|de) )?(?:dorp|centrum|buurt|omgeving|berg|piste|dal)$/.test(kort(q[2])) ? {} : { bij: kort(q[2]) }) }; }
  { const q = /^(?:.*? )?(?:van|vanaf|vanuit) (.+?) (?:naar|richting) (.+)$/.exec(t); if (q) { const b = begrijp('naar ' + q[2], kaal), v = kort(q[1]); return ['route', 'huis'].includes(b.doe) && !HIER.test(v) ? { ...b, van: v } : b; } }
  let m = /^(?:is|zijn|was|waren|draait|draaien|gaat|gaan) (.+?) (?:(?:nu|nog|al|vandaag|momenteel|eigenlijk|gewoon|weer) )*(?:open|dicht|gesloten|geopend)$/.exec(t) || /^(?:tot )?(?:hoe laat|wanneer|hoelang|hoe lang) (?:gaat|gaan|is|zijn|sluit|sluiten|opent|draait|draaien) (.+?)(?: (?:nu|nog|al|vandaag|weer))*(?: (?:open|dicht|gesloten))?$/.exec(t) || /^(?:draait|draaien|sluit) (.+?)(?: (?:nu|nog|al|vandaag))*$/.exec(t);
  if (m) return { doe: 'stand', wat: kort(m[1]) };
  m = /^waar (?:is|zit|zitten|zijn|hangt|hangen|blijft|blijven|staat|ligt|liggen|uithangt|vind ik|kan ik) (.+)$/.exec(t); if (m) { const w = kort(m[1]); return /^(?:iedereen|de groep|de rest|de anderen|anderen|mijn vrienden|onze vrienden|de jongens|jullie|allemaal)$/.test(w) ? { doe: 'groep' } : { doe: 'waar', wat: w }; }
  m = /^(?:zoek|toon|vind|open|wat is|laat|vertel(?: iets)? over) (.+)$/.exec(t); if (m && !/(?:^| )naar /.test(t)) return { doe: 'toon', wat: kort(m[1]) };
  m = /^(?:.* )?(?:naar|richting|na) (?:de top van |boven bij )?(.+)$/.exec(t) || /^(?:hoe|kan|kun|mag) (?:kom|kan|ga|moet|kunnen|komen|ik|we).*? (?:bij|in|op|tot) (.+)$/.exec(t) || /^(?:ik (?:wil|wou|zou|moet)|we (?:willen|gaan|moeten)|breng (?:me|mij|ons)|ga|navigeer) (.+)$/.exec(t);
  if (m) { const w = kort(m[1]); return THUIS.test(w) ? { doe: 'huis' } : { doe: 'route', wat: w }; }
  return { doe: kaal, wat: kort(t), kaal: true };
}

// de beste uitleg van alles wat de telefoon denkt gehoord te hebben
export function versta(gehoord, namen, { hier, leden = [], kaal } = {}) {
  let best = null; const l = gehoord.filter(Boolean).slice(0, 5);
  const al = new Set(); l.forEach((tekst, i) => {
    if (best && (best.zeker || best.wie || !best.wat) && best.s > .97) return; const b = begrijp(tekst, kaal), sl = b.doe + '|' + (b.soort || b.wat || ''); if (al.has(sl)) return; al.add(sl); let r = { ...b, tekst, s: 0 };
    const vast = t => { const k = kiesUit(kandidaten(t, namen, hier)); return k.zeker || k.keuze[0] || null; }; if (b.van) r.vanaf = THUIS.test(b.van) ? 'thuis' : vast(b.van); if (b.bij) r.bijPlek = vast(b.bij);
    if (b.nee) r.s = 1.2; else if (!b.wat) r.s = b.doe === 'niets' && l.length > 1 && tekst.length < 3 ? 0 : 1.02;
    else {
      let k = kandidaten(b.wat, namen, hier); if (NIETHIER.test(b.wat) && !(k[0]?.s >= .95)) k = []; const wie = leden.map(x => ({ x, s: Math.max(...['fr', 'nl'].flatMap(a => ['fr', 'nl'].map(c => { const p = klank(b.wat, a), q = klank(x.naam, c); return 1 - afwijking(p, q) / Math.max(p.length, q.length, 3); }))) })).sort((a, c) => c.s - a.s)[0];
      if (wie && b.doe !== 'stand' && wie.s >= (b.doe === 'waar' ? .74 : .86) && wie.s + (b.doe === 'waar' ? .12 : 0) >= (k[0]?.s || 0)) Object.assign(r, { wie: wie.x, s: wie.s + .03 });
      else Object.assign(r, kiesUit(k), { s: k[0]?.r || 0 });
    }
    r.s -= i * .025; if (!best || r.s > best.s + 1e-9) best = r;
  });
  return best || { doe: 'niets', tekst: '' };
}

// ---------- antwoorden in gewone zinnen
const KOMMA = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1);
export function standZin(naam, soort, q, tijd, avond) { // q: { s, van, tot, reden } of null
  const u = m => m != null ? minNaarTijd(m) : null, tot = u(q?.tot), van = u(q?.van), om = tijd ? ` Dat is de stand van ${tijd}.` : '';
  if (!q || !q.s) return `Ik weet niet of ${naam} open is. Er is geen stand van vandaag. Kijk op de borden.`;
  if (avond) return `Nu is alles dicht. ${naam} was vandaag ${{ o: 'open', d: 'dicht', m: 'deels open', w: 'dicht' }[q.s]}${q.s === 'o' && soort === 'l' && tot ? ` tot ${tot}` : ''}.`;
  if (q.reden === 'na') return `${naam} is nu dicht. ${soort === 'l' && tot ? `Hij ging tot ${tot}.` : ''}`.trim();
  if (q.reden === 'voor') return `${naam} gaat om ${van} open.${om}`;
  return { o: `${naam} is open${tot ? ` tot ${tot}` : ''}.`, d: `${naam} is dicht.`, m: `${naam} is deels open.`, w: `${naam} wordt nog klaargemaakt.` }[q.s] + om;
}

// ---------- scherm: knoppen, luisteren, antwoorden
export function maakSpraak(x) {
  const { $, D, S, R, net, stand, toon, melding, vraag, doe, plek } = x, A = APP ? window.PistekaartApp : null, Luister = window.SpeechRecognition || window.webkitSpeechRecognition;
  const kan = APP ? !!A?.luister && A.kanLuisteren() : !!Luister && isSecureContext; if (!kan) return { DOE: {}, kan };
  let namen = null, wacht = null, rec = null, laag = null, keuze = null, beurt = 0;
  const stip = document.createElement('button'); stip.id = 'kpraat'; stip.dataset.do = 'praat'; stip.setAttribute('aria-label', 'Zeg waar je heen wilt'); stip.innerHTML = icoon('mic'); document.body.insertBefore(stip, $('#blad'));
  const zk = document.createElement('button'); zk.id = 'zpraat'; zk.dataset.do = 'praat'; zk.setAttribute('aria-label', 'Zeg wat je zoekt'); zk.innerHTML = icoon('mic'); $('.zveld').append(zk); $('.zveld').classList.add('met-mic');

  const lijst = () => { const ll = q => q.t === 'e' ? q.ll : plek(q.t, q.id).ll; namen ||= maakNamen(x.index().map(q => ({ ...q, ll: ll(q) }))); return S.punten.length ? [...namen, ...maakNamen(S.punten.map((p, i) => ({ n: p.naam, s: 'Eigen punt', t: 'e', id: i, ll: p.ll, w: 4 })))] : namen; };

  // ---- hardop
  function zeg(t) { if (!t) return; if (A) return A.zeg(t); try { const s = window.speechSynthesis; if (!s) return; s.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'nl-NL'; const v = s.getVoices().find(q => /^nl[-_]NL/i.test(q.lang)) || s.getVoices().find(q => /^nl/i.test(q.lang)); if (v) u.voice = v; s.speak(u); } catch { /* dan alleen in beeld */ } }
  const stil = () => { if (A) A.zeg(''); else window.speechSynthesis?.cancel(); };

  // ---- luisteren
  let help = false; // je spreekt een vraag in voor de helpdesk
  const mag = async () => { if (!haal('spraakok', false)) { if (!await vraag('Praten met de kaart', 'Je stem wordt omgezet door de spraakherkenning van je telefoon, van Google of Apple. Wat je zegt kan naar hen gaan. De kaart zelf bewaart niets.', { ok: 'Begrepen' })) return false; bewaar('spraakok', true); } return true; };
  async function praat(doel) {
    if (wacht) return stop(); stil(); help = doel === 'help';
    const zoekt = !$('#zoeker').hidden; if (!APP && !navigator.onLine) return melding('Praten werkt alleen met internet. Typ het even.', help ? null : 'Zoek', () => zoekt || doe('zoek'));
    if (!await mag()) return;
    navigator.vibrate?.(30); const n = ++beurt; let l = null; setTimeout(lijst, 120); // de namen klaarzetten terwijl je praat
    if (zoekt) $('#zoekveld').blur();
    try { l = await (APP ? viaApp() : viaWeb()); } catch (e) { fout(e.message); return; } finally { if (n === beurt) { wacht = null; laagWeg(); } }
    if (n !== beurt || !l) return; if (!l.length) return nietVerstaan(''); navigator.vibrate?.(20); verwerk(l, !$('#zoeker').hidden);
  }
  // inspreken in een tekstveld: geeft wat er gezegd is, of niets als dat niet lukte of je stopte
  let kopje = null; async function hoor(titel, vb) {
    if (wacht) { stop(); return ''; } stil(); help = false; if (!APP && !navigator.onLine) { melding('Praten werkt alleen met internet. Typ het even.'); return ''; } if (!await mag()) return ''; navigator.vibrate?.(30); const n = ++beurt; let l = null; kopje = [titel, vb];
    try { l = await (APP ? viaApp() : viaWeb()); } catch (e) { fout(e.message, false); return ''; } finally { kopje = null; if (n === beurt) { wacht = null; laagWeg(); } } if (n !== beurt || !l) return ''; if (help) return l.length ? x.help(l) : melding('Ik hoorde niets. Probeer het nog eens, of typ je vraag.'); if (!l.length) melding('Dat verstond ik niet. Probeer het nog eens.'); else navigator.vibrate?.(20); return l[0] || '';
  }
  const viaApp = () => new Promise((ok, mis) => { wacht = { klaar: ok }; window.spraakKlaar = l => { delete window.spraakKlaar; if (typeof l === 'string') mis(new Error(l)); else ok(l); }; A.luister(navigator.onLine); });
  const viaWeb = () => new Promise((ok, mis) => {
    const r = rec = new Luister(); let l = [], klaar = false; const tm = setTimeout(() => { try { r.stop(); } catch { /* al klaar */ } }, 10000), eind = f => { if (klaar) return; klaar = true; clearTimeout(tm); rec = null; f(); };
    wacht = { klaar: () => eind(() => { try { r.abort(); } catch { /* al klaar */ } ok(null); }) }; r.lang = 'nl-NL'; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false; laagOp();
    r.onresult = e => { const q = e.results[e.results.length - 1]; l = [...q].map(a => (e.results.length > 1 ? [...e.results].slice(0, -1).map(p => p[0].transcript).join(' ') + ' ' : '') + a.transcript).map(t => t.trim()).filter(Boolean); if (laag) $('.hoor', laag).textContent = l[0] || ''; if (q.isFinal && l.length) eind(() => { try { r.stop(); } catch { /* al klaar */ } ok(l); }); };
    r.onerror = e => eind(() => e.error === 'no-speech' ? ok([]) : e.error === 'aborted' ? ok(null) : mis(new Error(e.error))); r.onend = () => eind(() => ok(l));
    try { r.start(); } catch (e) { eind(() => mis(e)); }
  });
  function stop() { const w = wacht; wacht = null; beurt++; w?.klaar(null); laagWeg(); }
  const fout = (c, typ = true) => melding({ network: 'Praten werkt alleen met internet. Typ het even.', 'not-allowed': 'De kaart mag je microfoon niet gebruiken. Zet dat aan bij de instellingen van je browser.', 'service-not-allowed': 'Spraak werkt hier niet. Open de kaart in Safari of Chrome zelf, niet vanaf je beginscherm.', 'audio-capture': 'Er is geen microfoon gevonden.', geen: 'Op deze telefoon staat geen spraakherkenning.', 'language-not-supported': 'Je telefoon verstaat hier geen Nederlands.' }[c] || 'Luisteren lukte niet. Probeer het nog eens.', typ && 'Typ het', () => help ? $('#hdveld')?.focus() : $('#zoeker').hidden && doe('zoek'), 7000);
  function laagOp() {
    laagWeg(); const veld = !$('#zoeker').hidden && S.kies; laag = document.createElement('div'); laag.id = 'praat'; laag.setAttribute('role', 'dialog'); laag.setAttribute('aria-label', help ? 'Stel je vraag' : kopje?.[0] || 'Zeg waar je heen wilt');
    laag.innerHTML = `<div class="kaartje"><b>${help ? 'Stel je vraag' : kopje ? esc(kopje[0]) : veld ? 'Zeg de naam' : 'Zeg waar je heen wilt'}</b><p class="hoor" aria-live="polite"></p><i class="golf">${icoon('mic')}</i><p class="vb">${help ? 'Bijvoorbeeld: waar zie ik hoe vaak ik viel' : kopje ? esc(kopje[1]) : veld ? 'Bijvoorbeeld: Linga, of Les Crosets' : 'Bijvoorbeeld: naar Linga, dichtstbijzijnde wc, een lange brede blauwe piste, naar huis'}</p><button class="k" data-do="praatstop">Stop</button><small>Spraakherkenning van Google of Apple. Je stem kan naar hen gaan.</small></div>`;
    laag.onclick = e => { if (e.target === laag) stop(); }; document.body.append(laag);
  }
  const laagWeg = () => { laag?.remove(); laag = null; };

  // ---- van gehoord naar gedaan
  const leden = () => (G.sleutel && G.stand?.leden || []).filter(m => m.id !== G.ik?.id);
  function verwerk(gehoord, zoekt) {
    const kies = zoekt && S.kies, r = versta(gehoord, lijst(), { hier: x.herkomst(), leden: kies ? [] : leden(), kaal: zoekt ? 'toon' : 'route' });
    if (kies) {
      if (r.doe === 'huis' && S.kies !== 'thuis') return S.thuis || S.kies === 'stop' ? doe('gekozen:thuis') : melding('Je thuis staat nog niet ingesteld.'); if (r.doe === 'hier') return doe('gekozen:gps');
      if (r.zeker) return doe(`gekozen:${r.zeker.t}:${r.zeker.id}`); $('#zoekveld').value = r.tekst; const l = r.keuze || [];
      $('#zoeklijst').innerHTML = l.length ? `<p class="kopje">Bedoel je</p><div class="praatkeuze">${l.map(q => knop(q, `gekozen:${q.t}:${q.id}`)).join('')}</div>` : `<div class="leegte">${icoon('mic')}<b>Niet gevonden</b>Ik hoorde "${esc(r.tekst)}". Probeer het nog eens of typ een deel van de naam.</div>`; return;
    }
    if (zoekt) doe('zoekdicht'); const f = x.functie?.(gehoord, r); if (f) { S.kies = null; f.doe(); return zeg(f.zin); } voer(r); // "webcams", "letters groter": js/functies.js
  }
  const knop = (q, d) => `<button data-do="${d}">${x.teken(q)}<span class="m"><b>${esc(q.n)}</b><small>${esc(q.s)}</small></span></button>`;
  const voet = `<div class="kn twee"><button class="k hoofd" data-do="praat">${icoon('mic')}Opnieuw</button><button class="k" data-do="zoek">Typ het</button></div>`;
  function nietVerstaan(t) { toon(`<h2>Dat verstond ik niet</h2><p class="bij na">${t ? `Ik hoorde "${esc(t)}". ` : ''}Zeg bijvoorbeeld "naar Linga", "dichtstbijzijnde wc" of "naar huis".</p>${voet}`, { id: 'praat' }); zeg('Dat verstond ik niet. Probeer het nog eens.'); }
  function voer(r) {
    S.kies = null; // anders zet een antwoord ongemerkt het veld dat nog openstond in het zoekscherm
    if (r.wie) return wie(r.wie, r.doe); if (r.wat && !r.zeker) {
      if (!r.keuze?.length) return nietVerstaan(r.tekst); keuze = r;
      toon(`<h2>Bedoel je</h2><p class="bij na">Ik hoorde "${esc(r.tekst)}".</p><div class="praatkeuze">${r.keuze.map((q, i) => knop(q, 'praatkies:' + i)).join('')}</div>${voet}`, { id: 'praat' }); return zeg(r.keuze.length > 1 ? 'Welke bedoel je?' : `Bedoel je ${r.keuze[0].n}?`);
    }
    const q = r.zeker; switch (r.doe) {
      case 'niets': if (r.nee) { melding('Goed, geen route.'); zeg('Goed, geen route.'); } return; case 'tijd': return zeg(`Het is ${klok(new Date())}.`), melding(`Het is ${klok(new Date())}.`);
      case 'nood': doe('stip'); zeg('Bel 112. Je plek en de nummers staan in beeld.'); return noodBeeld();
      case 'hier': if (!S.gps) { doe('stip'); return zeg('Ik zoek je plek.'); } doe('mijnplek'); return setTimeout(() => zeg(`Je bent ${($('#inhoud .kop p')?.textContent || 'hier').replace(/^./, c => c.toLowerCase())}.`), 400);
      case 'watopen': doe('os:stand'); return zeg(watOpen()); case 'weer': doe('weer'); return zeg('Hier zie je het weer, de webcams en de sneeuw.');
      case 'huis': if (!S.thuis) { doe('huis'); return zeg('Zeg eerst een keer waar je slaapt.'); } if (r.eis || r.vanaf) return naar({ ...S.thuis, naam: 'Thuis' }, 'huis', r); doe('huis'); return zegRoute('huis');
      case 'zon': doe('zonop'); if (r.morgen) doe('zondag:1'); return zeg(x.zon().zin(r.morgen));
      case 'mist': doe('mistop'); if (r.morgen) doe('mistdag'); return zeg(x.mist().zin(r.morgen));
      case 'vandaag': doe(r.morgen ? 'vandaag:morgen' : 'vandaag'); return zeg(x.vandaag(r.morgen));
      case 'eetzon': { const z = x.zon().eten.zin(); doe('tab:eten'); return zeg(z); }
      case 'groep': doe('groep'); return zeg(G.sleutel ? groepZin() : 'Log eerst in bij je groep.');
      case 'afspreken': doe('spreekaf:' + r.soort); return zeg(G.sleutel ? 'Ik zoek een plek waar iedereen snel kan zijn.' : 'Log eerst in bij je groep.');
      case 'wens': return zeg(x.wens(r.tekst)); case 'skidag': doe('skidag'); return zeg('Kies wat je leuk vindt, dan maak ik een dag.');
      case 'dichtst': return dichtst(r.soort, r.hoe, r.bijPlek);
      case 'laatste': { const av = x.avond(), l = D.liften.filter(y => y.soort !== 'loopband').map(y => av ? stand.dagLift(y.id) : stand.lift(y.id)).filter(y => y?.s === 'o' && y.tot != null).map(y => y.tot).sort((a, b) => a - b); doe('os:stand'); const z = !l.length || !stand.vanVandaag ? 'Ik weet niet hoe laat de liften sluiten. Kijk op de borden.' : av ? `Nu is alles dicht. De laatste lift ging tot ${minNaarTijd(l.at(-1))}.` : `De eerste liften sluiten om ${minNaarTijd(l[0])}, de laatste om ${minNaarTijd(l.at(-1))}. Zeg naar huis, dan hoor je wanneer jij weg moet.`; melding(z, null, null, 9000); return zeg(z); }
      case 'stand': return standVan(q);
      case 'waar': case 'toon': doe(`gekozen:${q.t}:${q.id}`); return zeg(q.t === 'e' ? q.n : `${q.n}. ${q.s.split(' · ')[0]}, ${meters(afstand(x.herkomst(), q.ll)).replace(' km', ' kilometer').replace(' m', ' meter')} hiervandaan.`);
      default: return naar(q.t === 'e' ? { ...S.punten[q.id], t: 'x' } : plek(q.t, q.id), undefined, r);
    }
  }
  function naar(p, zo = p.naam, { eis, vanaf } = {}) {
    const v = vanaf === 'thuis' ? S.thuis && { ...S.thuis, naam: 'Thuis' } : vanaf && (vanaf.t === 'e' ? { ...S.punten[vanaf.id], t: 'x' } : plek(vanaf.t, vanaf.id));
    if (eis) x.ga(p, { max: eis.max ?? (eis.tot != null ? Math.min(R.was?.max ?? R.max, eis.tot) : undefined), geenSleep: eis.geenSleep }); else { x.merk([]); R.van = { t: 'gps', naam: 'Mijn plek' }; if (!S.gps && !v) x.startGps(true); x.zetRoute('naar', p); }
    if (v) x.zetRoute('van', v); zegRoute(zo);
  }
  // wachten op gps mag even duren; loopt iemand intussen weg van de route, dan zeggen we niets meer
  function zegRoute(naam, tot = Date.now() + 15000, n = beurt) {
    if (n !== beurt || x.bladOp() !== 'route') return; const r = S.res; if (!r) { if (Date.now() < tot) { if (!S.gps && !zegRoute.g) { zegRoute.g = true; zeg('Ik zoek eerst je plek.'); } return setTimeout(() => zegRoute(naam, tot, n), 400); } zegRoute.g = false; return zeg('Ik weet niet waar je bent. Kies zelf een vertrekpunt.'); } zegRoute.g = false; zeg(routeZin(r, naam));
  }
  const kaal = h => { const e = document.createElement('div'); e.innerHTML = h; return e.textContent; };
  function routeZin(r, naam) {
    if (r.geen) return `Ik vind geen route naar ${naam}.`; const s = r.stappen.find(q => q.s !== SOORT.LOPEN || q.m > 80) || r.stappen[0], p = typeof s?.ref === 'number' && s.s === SOORT.PISTE ? D.pd.pistes[s.ref] : null;
    const eerst = !s ? '' : s.s === SOORT.LIFT ? `Neem eerst lift ${D.liften[s.ref].naam || ''}.` : p?.naam ? `Neem eerst piste ${p.naam}${p.kleur && p.kleur !== 'vrij' ? ', ' + p.kleur : ''}.` : s.s === SOORT.BUS ? 'Neem eerst de skibus.' : s.s === SOORT.LOPEN ? `Loop eerst ${meters(s.m).replace(' m', ' meter')}.` : '';
    const rood = r.let_.filter(q => q[0] === 'rood').map(q => kaal(q[1]).split('. ')[0].replace(/\.$/, '') + '.')[0], min = Math.max(1, Math.round(r.sec / 60)), tijd = min < 60 ? `${min} ${min === 1 ? 'minuut' : 'minuten'}` : `${Math.floor(min / 60)} uur${min % 60 ? ` en ${min % 60} minuten` : ''}`;
    const nu = x.routeModus() === 'nu', haast = r.uiterst && r.t0 != null && r.uiterst - r.t0 < 1200 ? r.uiterst - r.t0 < 300 ? ' Vertrek nu, je haalt de laatste lift maar net.' : ` Vertrek voor ${minNaarTijd(r.uiterst / 60)}, anders haal je de laatste lift niet.` : '';
    return `Naar ${naam}: ${tijd}${r.liften ? `, ${r.liften} ${r.liften === 1 ? 'lift' : 'liften'}` : ''}. ${rood ? 'Let op. ' + rood : (nu ? '' : stilTekst() + ' ') + eerst}${haast}`;
  }
  function dichtst(soort, hoe, bij) {
    const h = bij?.ll || x.herkomst(), l = soort === 'lift' ? D.liften.filter(q => q.naam && !q.weg && !['d', 'w'].includes((x.avond() ? stand.dagLift(q.id) : stand.lift(q.id))?.s)).map(q => ({ t: 'l', id: q.id, n: q.naam, d: afstand(q.c[0], h) })) : D.plekken.map((q, i) => ({ q, t: 'q', id: i, n: q.n || x.PLEKNAAM[q.c], d: afstand(q.ll, h) })).filter(({ q, d }) => q.c === soort && !q.weg && (soort !== 'eten' || q.piste || d < 400)); l.sort((a, b) => a.d - b.d); let b = l[0];
    if (!b) return zeg('Die ken ik hier niet.'); if (hoe !== 'route') { if (soort === 'eten') doe('tab:eten'); else doe(`open:${b.t}:${b.id}`); return zeg(`Het dichtst bij${bij ? ' ' + bij.n : ''} is ${b.n}, ${meters(b.d).replace(' km', ' kilometer').replace(' m', ' meter')} hemelsbreed.`); }
    // hemelsbreed dichtbij kan ver omhoog zijn: van de zes dichtste telt wie er het eerst is
    if (S.gps && !bij) { const o = x.opties(x.routeModus()), t0 = x.routeModus() === 'nu' ? nuSec() : null, v = S.gps.h ? [...S.gps.ll, S.gps.h] : S.gps.ll; let m = Infinity; for (const c of l.slice(0, 6)) { const r = net.zoek(v, plek(c.t, c.id).ll, o, t0); if (r && r.sec < m) { m = r.sec; b = c; } } }
    naar({ ...plek(b.t, b.id), naam: b.n }, b.q?.n || { wc: 'het toilet', hulp: 'de hulppost', bus: 'de bushalte' }[soort] || b.n);
  }
  function wie(m, d) {
    if (!m.plek) { doe('groep'); return zeg(`${m.naam} deelt nu geen plek.`); } const oud = Date.now() - m.plek.t, t = oud < 90e3 ? 'net gezien' : `${duur(oud / 1000).replace(' min', ' minuten').replace(/ u /, ' uur ')} geleden gezien`;
    doe('lidzie:' + m.id); if (d === 'route') return naar({ t: 'x', ll: m.plek.ll, naam: 'Bij ' + m.naam }, m.naam); const w = $('#inhoud .kop p')?.textContent || ''; zeg(`${m.naam} is ${w.replace(/^./, c => c.toLowerCase())}, ${t}.`);
  }
  const groepZin = () => { const l = leden().filter(m => m.plek && Date.now() - m.plek.t < 3 * 3600e3); return l.length ? `Ik zie ${KOMMA(l.map(m => m.naam))}.` : 'Nog niemand deelt een plek.'; };
  const watOpen = () => { if (!stand.vanVandaag) return 'Er is geen stand van vandaag. Kijk op de borden.'; if (x.avond()) return `Nu is alles dicht. Vandaag waren er ${D.liften.filter(q => stand.dagLift(q.id)?.s === 'o').length} liften open.`; const l = D.liften.map(q => stand.lift(q.id)).filter(q => q?.s), o = l.filter(q => q.s === 'o' && q.reden !== 'voor').length; return o ? `Er zijn nu ${o} van de ${l.length} liften open. Dat is de stand van ${klok(stand.tijd)}.` : 'Er zijn nu geen liften open.'; };
  function standVan(q) {
    doe(`gekozen:${q.t}:${q.id}`); const av = x.avond(), tijd = stand.vanVandaag ? klok(stand.tijd) : ''; if (!['p', 'l'].includes(q.t)) return zeg(`Of ${q.n} open is weet ik niet.`);
    const p = q.t === 'l' && !av && lijst().find(n => n.t === 'p' && n.kern === kern(q.n) && n.ll && afstand(n.ll, q.ll) < 4000), ps = p && stand.piste(p.id), oms = ps ? ` De piste ${p.n} is ${{ o: 'open', d: 'dicht', m: 'deels open' }[ps]}.` : '';
    zeg(standZin(q.n, q.t, q.t === 'l' ? av ? stand.dagLift(q.id) : stand.lift(q.id) : { s: av ? stand.dagPiste(q.id) : stand.piste(q.id) }, tijd, av) + (oms || ''));
  }
  function noodBeeld() { let n = 0; const k = () => { if (S.gps) return doe('mijnplek'); if (++n < 30) setTimeout(k, 500); }; k(); }

  return { kan, zeg, hoor, DOE: { praat, praatstop: stop, praatkies: i => { const q = keuze?.keuze[+i]; if (q) voer({ ...keuze, zeker: q }); } } };
}
