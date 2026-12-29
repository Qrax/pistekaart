// Het scherm "Uit een andere app": een bestand kiezen, laten zien welke dagen erin staan, en die bij Mijn dag zetten.
import { esc, dag, klok, duur, getal, zone, haal, bewaar } from './hulp.js';
import { APP } from './config.js';
import { GB, GEBIEDEN, dagMerk, dagErbij, dagElders, dagInGebied, gebiedVan, inKader } from './gebied.js';
import { markeer } from './groep.js';
import { leesOpnames, perDag, vulAan, eigenPunten, hunDag, klokVan, schuifOp, FOUT, Leesfout } from './invoer.js';
import { leesPunten } from './dag.js';
import { REKEN } from './topsnel.js';

const HOE = [ // stappen uit de eigen hulppagina's van de apps, nagekeken op 28 december 2026
  ['Slopes', 'dag', '#0a84ff', 'Op je telefoon', ['Open de dag in het <b>Logbook</b> en tik op de drie puntjes.', 'Kies <b>Export As</b> en dan <b>Slopes File</b>. Bewaar het bestand.', 'Een <b>GPX File</b> mag ook, maar daar zitten de cijfers van Slopes zelf niet in.']],
  ['Strava', 'route', '#e8590c', 'Alleen op de website', ['Open je activiteit op strava.com, niet in de app.', 'Kies in het menu met de puntjes <b>Export Original</b> of <b>Export GPX</b>.']],
  ['Garmin', 'gps', '#33425c', 'Op een computer', ['Open de activiteit in Garmin Connect en klik op het tandwiel rechtsboven.', 'Kies <b>Export File</b> en zet het bestand op je telefoon. Uitpakken hoeft niet.']],
  ['Ski Tracks', 'ski', '#1f9d4d', 'Op je telefoon', ['Deel de dag vanuit Ski Tracks als <b>SKIZ</b>-bestand en bewaar het.']],
  ['Apple Watch', 'klok', '#d6336c', 'Op je iPhone', ['Open <b>Gezondheid</b>, tik op <b>Overzicht</b> en dan op je foto of initialen.', 'Kies <b>Exporteer alle gezondheidsgegevens</b> en bewaar de zip. De kaart leest daaruit alleen je routes in het skigebied.']],
];
const RUIMTE = 300000; // zoveel tekens blijven er vrij, zodat Mijn dag zelf kan blijven meten

export function maakInvoer(x) {
  const { toon, melding, icoon, tip, tabAan, dagNaam, bladOp, spoorTekst, spoorSchrijf, kmu, cijfersVan } = x, brug = APP ? window.PistekaartApp : null; let klaar = null, ruw = null, bezig = 0;
  const naam = d => d.slice(0, 4) === dag(new Date()).slice(0, 4) ? dagNaam(d) : dagNaam(d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }), gebiedNaam = id => GEBIEDEN.find(g => g.id === id)?.naam || 'een ander gebied', en = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' en ' + l.at(-1) : l[0] || '';
  const knop = (t, hoofd) => `<button class="k ${hoofd ? 'hoofd' : ''}" data-do="invoerkies">${t}</button>`;

  function toonInvoer() {
    bezig++; klaar = ruw = null; tabAan('dag'); toon(`<h2>Uit een andere app</h2><p class="bij na0">Reed je met een andere app? Kies het bestand, dan staat die dag ook in Mijn dag. Het bestand blijft op je telefoon.</p>
      <div class="kn">${knop('Kies een bestand', true)}</div>
      <h3 class="kopje">Zo kom je aan een bestand</h3><div class="groep">${HOE.map(([n, i, k, waar, l]) => `<details><summary class="rij"><span class="bord vk" style="--k:${k}">${icoon(i)}</span><span class="m"><b>${n}</b><small>${waar}</small></span></summary><ol class="hoe">${l.map(s => `<li>${s}</li>`).join('')}</ol></details>`).join('')}</div>
      <p class="bij na">${brug?.invoerLijst ? 'Je kunt een bestand ook vanuit de andere app met Pistekaart delen. ' : ''}Andere apps en horloges werken ook, als ze een GPX-, FIT-, TCX- of KMZ-bestand met tijden maken.</p>`, { id: 'invoer', vol: true });
  }
  function kiesBestand() { // zonder accept: een iPhone maakt soorten die hij niet kent anders grijs
    const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true }); i.onchange = () => { if (i.files.length) lees([...i.files].map(f => ({ naam: f.name, blob: f }))); }; i.click();
  }
  const teken = t => { const e = document.querySelector('#invoertekst'); if (e) e.textContent = t; };
  async function lees(bestanden) {
    const ik = ++bezig; klaar = null; tabAan('dag'); toon(`<h2>Uit een andere app</h2><div class="leegte" role="status">${icoon('klok')}<b>Bezig met lezen</b><span id="invoertekst">${esc(bestanden.length > 1 ? bestanden.length + ' bestanden' : bestanden[0].naam)}</span></div>`, { id: 'invoer' }); await new Promise(r => setTimeout(r, 60));
    const opnames = [], fouten = []; let mis = 0, elders = 0; const ruim = GEBIEDEN.map(({ binnen: k }) => [k[0] - .5, k[1] - .4, k[2] + .5, k[3] + .4]), dichtbij = ll => ruim.some(k => inKader(ll, k));
    for (const { naam: n, blob } of bestanden) try { const r = await leesOpnames(blob, { dichtbij, zeg: (i, tot) => { if (ik === bezig) teken(`${i} van de ${tot} opnames`); } }); if (ik !== bezig) return; opnames.push(...r.opnames); if (r.opnames.some(o => o.half)) fouten.push([n, 'Dit bestand houdt halverwege op. Het laatste stuk kan missen.']); mis += r.mis; elders += r.elders; } catch (e) { if (!(e instanceof Leesfout)) console.warn('invoer', e); fouten.push([n, FOUT[e.soort] || FOUT.kapot]); }
    if (ik !== bezig) return; spoorSchrijf(); const nu = Date.now() / 1000, plek = ll => inKader(ll) ? GB.id : gebiedVan(ll)?.id, hierBij = o => o.p.some(q => plek([q[1], q[2]]));
    const klokken = opnames.map(o => hierBij(o) ? klokVan(o, { zone, nu, eigen: eigenBij(o.p) }) : { schuif: 0, hoe: null }); if (opnames.some((o, i) => klokken[i].botst)) fouten.push(['Is dit jouw dag?', 'Deze opname was op dezelfde tijd ergens anders dan Mijn dag.']);
    ruw = { opnames, klokken, fouten, mis, elders, plek, keuze: null }; return reken(ik);
  }
  // wat Mijn dag al heeft van de dagen rond deze opname, op volgorde
  function eigenBij(p) { let a = Infinity, b = -Infinity; for (const q of p) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); } if (b - a > 2 * 86400) return []; return [...new Set([a - 7200, (a + b) / 2, b + 7200].map(s => dag(new Date(s * 1000))))].flatMap(d => leesPunten(spoorTekst(d))).filter(q => q[3] <= 40).sort((a, b) => a[0] - b[0]); }
  // van opnames naar dagen, met de klok goed. Zonder tijdzone in het bestand kan het zijn dat we eerst vragen hoe laat het was
  async function reken(ik) {
    const { opnames, klokken, mis, elders, plek, keuze } = ruw, fouten = [...ruw.fouten], twijfel = klokken.filter(k => k.hoe === 'gok' || k.hoe === 'vraag'), t = s => klok(new Date(s * 1000));
    if (keuze == null && twijfel.some(k => k.hoe === 'vraag')) { const k = twijfel.find(k => k.hoe === 'vraag'); return toon(`<h2>Hoe laat was dit?</h2><p class="bij na0">${naam(dag(new Date((k.van + k.keuzes[0]) * 1000)))}: wanneer nam je je eerste lift? In het bestand staat geen tijdzone, dus de kaart weet het niet zeker.</p><div class="kn">${k.keuzes.map((s, i) => `<button class="k" data-do="invoerklok:${i}">Om ${t(k.van + s)}</button>`).join('')}</div>`, { id: 'invoer' }); }
    if (klokken.some((k, i) => k.schuif && !opnames[i].kaal)) fouten.push(['De klok liep verkeerd', 'De tijden in dit bestand zijn gelijkgezet met Mijn dag.']);
    const { dagen } = perDag(opnames.map((o, i) => { const k = klokken[i]; return schuifOp(o, twijfel.includes(k) && keuze != null ? k.keuzes[keuze] : k.schuif); }), plek, dag);
    const hier = []; for (const d of dagen) { if (d.p.length < 5) continue; if (d.dag > dag(new Date()) || d.dag < '2000') { fouten.push([naam(d.dag), 'Die datum klopt niet: de klok van je horloge of telefoon stond verkeerd.']); continue; } const v = vulAan(spoorTekst(d.dag), d.p); hier.push({ ...d, nieuw: v.n, had: v.had }); }
    hier.sort((a, b) => a.dag === b.dag ? b.p.length - a.p.length : a.dag < b.dag ? 1 : -1); // nieuwste eerst; twee gebieden op een dag: het grootste stuk eerst
    let n = 0; for (const d of hier) if (d.gebied === GB.id && n < 7 && (d.los.some(o => o.ritten?.length) || d.had)) { n++; d.naast = await maakNaast(d); if (ik !== bezig) return; }
    const l = haal('naast', {}); for (const d of hier) if (!d.nieuw && d.naast) zetNaast(l, d); bewaar('naast', kort(l));
    klaar = { dagen: hier, fouten, mis, elders, opnames: opnames.length, gok: twijfel.length ? { k: twijfel[0], keuze: keuze ?? 0, vraag: twijfel[0].hoe === 'vraag' } : null }; toonUitslag();
  }
  // ---------- twee opnames van dezelfde dag naast elkaar
  // a: wat Mijn dag telt, b: de andere app. hun: b zijn de cijfers die die app zelf laat zien; anders telt de kaart ook die punten. zelf: Mijn dag nam zelf op
  async function maakNaast(d) {
    const o = d.los.find(o => hunDag(o.ritten)) || d.los[0], hun = hunDag(o.ritten), t = spoorTekst(d.dag), eigen = eigenPunten(t).filter(q => inKader([q[1], q[2]])), a = eigen.length > 20 ? await cijfersVan(eigen) : null, b = hun || (a ? await cijfersVan(o.p) : null); if (!b) return null;
    // liep de ene app langer dan de andere, dan ook de tijd dat ze allebei liepen
    let samen = null; if (a && (Math.abs(a.van - b.van) > 600 || Math.abs(a.tot - b.tot) > 600)) { const van = Math.max(a.van, b.van) - 120, tot = Math.min(a.tot, b.tot) + 120, in_ = l => l.filter(q => q[0] >= van && q[0] <= tot), l = [await cijfersVan(in_(eigen)), hun ? hunDag(o.ritten.filter(r => r.t0 >= van && r.t1 <= tot)) : await cijfersVan(in_(o.p))]; if (l[0]?.af && l[1]?.af) samen = l.map(({ af, daal, m }) => ({ af, daal, m })); }
    const oud = haal('dagbron', {})[d.dag]; return { r: REKEN, app: o.app, hun: !!hun, zelf: !!a, a: a || await cijfersVan(o.p), b, ...(samen && { samen }), ...(a && oud?.a.includes(o.app) && !leesPunten(t).some(q => q[6]) && { vol: true }) };
  }
  const kort = l => Object.fromEntries(Object.entries(l).sort().slice(-60)), zetNaast = (l, d) => { const o = l[d.dag]; if (d.naast?.a && !(o?.hun && !d.naast.hun && o.app === d.naast.app)) l[d.dag] = d.naast; };
  const km = m => (m / 1000).toFixed(1).replace('.', ',') + ' km', WAAROM = n => n.hun ? [
    ['Gereden', `${n.app} telt elke slinger en de helling mee. Mijn dag meet in stappen van 25 meter over de kaart en komt vaak 5 tot 10 procent lager uit.`],
    ['Omlaag', `${n.app} neemt per afdaling het hoogste en het laagste punt, met de hoogte die je telefoon meet. Mijn dag haalt de hoogte uit de kaart.`],
    ['Topsnelheid', `Mijn dag telt een piek alleen als de meting ervoor of erna er dicht bij zit en de afstand ook klopt. Een uitschieter na slechte ontvangst telt in ${n.app} soms wel mee.`],
    ...(n.a.weg ? [['De bus', `Een rit met de bus of auto telt in Mijn dag niet als afdaling. ${n.app} telt hem vaak wel mee, soms ook als topsnelheid.`]] : []),
    ['Afdalingen en liften', 'Een lange stop of een stukje omhoog is in de ene app een nieuwe afdaling en in de andere niet.'],
  ] : [
    ['Zelfde telling', 'De kaart telt allebei de opnames op dezelfde manier. Het verschil zit dus in de metingen: elke app meet op andere momenten en niet overal is de ontvangst goed.'],
    [`De cijfers in ${n.app}`, `Die kunnen anders zijn, want ${n.app} telt op zijn eigen manier.${n.app === 'Slopes' ? ' Kies in Slopes een Slopes File in plaats van een GPX, dan staan ze hier.' : ''}`],
  ];
  function naastHtml(n) {
    if (!n?.a || !n.b) return ''; const { a, b } = n, app = esc(n.app), t = s => klok(new Date(s * 1000)), rij = (w, x, y) => `<tr><th scope="row">${w}</th><td>${x}</td><td>${y}</td></tr>`;
    const los = n.zelf ? [[b.van - a.van, 'begon'], [b.tot - a.tot, 'stopte']].filter(x => Math.abs(x[0]) > 600).map(([s, w]) => `${s < 0 ? app : 'Mijn dag'} ${w} ${duur(Math.abs(s))} eerder`) : []; // de een liep langer dan de ander
    return `<h3 class="kopje">Naast ${app}</h3><p class="bij">${n.vol ? `Deze dag was al aangevuld met ${app}, dus links staat niet alleen wat Mijn dag zelf opnam.` : n.zelf ? 'Links staat alleen wat Mijn dag zelf opnam.' : `Mijn dag stond uit. Links staat wat de kaart telt uit de punten van ${app}.`}${los.length ? ` ${los.join(', ')}.` : ''}</p>
      <div class="groep"><table class="naast"><thead><tr><td></td><th scope="col">Mijn dag</th><th scope="col">${app}</th></tr></thead><tbody>${rij('Afdalingen', getal(a.af), getal(b.af))}${rij('Liften', getal(a.liften), getal(b.liften))}${rij('Omlaag', getal(a.daal) + ' m', getal(b.daal) + ' m')}${rij('Gereden', km(a.m), km(b.m))}${rij('Topsnelheid', kmu(a.top), kmu(b.top))}${rij('Van en tot', `${t(a.van)}<br>${t(a.tot)}`, `${t(b.van)}<br>${t(b.tot)}`)}</tbody></table>${n.samen ? `<p class="naastsamen">Toen ze allebei liepen: ${n.samen.map(q => getal(q.af)).join(' en ')} afdalingen, ${n.samen.map(q => getal(q.daal)).join(' en ')} m omlaag, ${n.samen.map(q => km(q.m)).join(' en ')}.</p>` : ''}
      <details><summary class="rij"><span class="m"><b>Waarom verschilt dat?</b></span></summary><dl class="waarom">${WAAROM(n).map(([k, w]) => `<dt>${esc(k)}</dt><dd>${esc(w)}</dd>`).join('')}</dl></details></div>`;
  }
  function toonUitslag() {
    const { dagen, fouten, mis, opnames, elders, gok } = klaar, l = dagen.filter(d => d.nieuw), los = new Set(l.map(d => d.dag)).size, t = s => klok(new Date(s * 1000)), nets = !dagen.length && !fouten.length && (opnames || elders);
    const rij = d => `<div class="rij stil kaal"><span class="m"><b>${naam(d.dag)}</b><small>${d.gebied === GB.id ? '' : esc(gebiedNaam(d.gebied)) + '. '}${esc(en(d.apps))}, ${t(d.p[0][0])} tot ${t(d.p.at(-1)[0])}</small></span><span class="r">${!d.nieuw ? 'Staat er al' : d.had ? 'Vult aan' : 'Nieuw'}</span></div>`;
    const veel = dagen.length > 5, knoppen = `<div class="kn">${l.length ? '<button class="k hoofd" data-do="invoerja">Zet erbij</button>' : dagen.length ? `<button class="k hoofd" data-do="dagkies:${esc(dagen[0].dag)}">Open ${dagen.length === 1 ? 'deze dag' : 'de laatste dag'}</button>` : ''}${knop('Kies een ander bestand', !dagen.length)}</div>`; // bij een lange lijst staat de knop erboven, anders moet je eerst helemaal naar beneden
    toon(`<h2>${l.length ? los === 1 ? 'Deze dag erbij zetten?' : `Deze ${los} dagen erbij zetten?` : dagen.length ? 'Staat er al in' : 'Geen dag gevonden'}</h2>
      ${l.some(d => d.had) ? '<p class="bij na0">Wat je zelf bijhield blijft staan. Alleen de gaten worden gevuld.</p>' : ''}
      ${veel ? knoppen : ''}
      ${dagen.length ? `<div class="groep">${dagen.slice(0, 60).map(rij).join('')}</div>${dagen.length > 60 ? `<p class="bij na">En nog ${dagen.length - 60} dagen.</p>` : ''}` : ''}
      ${nets ? tip(`De opname ligt buiten ${esc(en(GEBIEDEN.map(g => g.naam)))}. Mijn dag werkt alleen in een skigebied van de kaart.`) : ''}
      ${gok ? tip(`In dit bestand staat geen tijdzone. ${gok.vraag ? '' : 'De tijden zijn gelezen als de tijd in het skigebied. '}Je eerste lift was dan om ${t(gok.k.van + gok.k.keuzes[gok.keuze])}.`, 'kalm', 'klok') + `<div class="kn"><button class="k" data-do="invoerklok:${1 - gok.keuze}">Nee, om ${t(gok.k.van + gok.k.keuzes[1 - gok.keuze])}</button></div>` : ''}
      ${dagen.length === 1 ? naastHtml(dagen[0].naast) : dagen.some(d => d.naast) ? '<p class="bij na">In Mijn dag zie je per dag de cijfers van allebei naast elkaar.</p>' : ''}
      ${fouten.slice(0, 5).map(([n, f]) => tip(`<b>${esc(n)}</b><br>${esc(f)}`)).join('')}${mis ? tip(`${mis === 1 ? 'Een opname' : mis + ' opnames'} in de zip kon ik niet lezen, vaak omdat er geen plekken in staan.`, 'kalm', 'info') : ''}
      ${veel ? '' : knoppen}`, { id: 'invoer', vol: dagen.length > 4 || fouten.length > 1 });
  }
  // schrijft een dag en zegt of het paste. Op de telefoon houden we wat ruimte over; past dat niet, dan zetten we terug wat er stond
  function schrijf(d, p) {
    for (let i = 0; i < 6; i++) {
      const was = spoorTekst(d), v = vulAan(was, p, true); if (!v.n) return true;
      if (brug?.spoorVul) { const r = brug.spoorVul(d, v.tekst, was.length); if (r === 1) continue; return r === 0; } // 1: er kwam net een meting bij, opnieuw
      if (brug) { brug.spoorZet(d, v.tekst); return brug.spoorLees(d).length >= v.tekst.length; }
      const k = 'pk.spoor.' + d, oud = localStorage.getItem(k); try { localStorage.setItem(k, JSON.stringify(v.tekst)); localStorage.setItem('pk.proef', '0'.repeat(RUIMTE)); return true; } catch { if (oud == null) localStorage.removeItem(k); else localStorage.setItem(k, oud); return false; } finally { localStorage.removeItem('pk.proef'); }
    } return false;
  }
  async function zetErbij() {
    if (!klaar) return; spoorSchrijf(); const l = klaar.dagen.filter(d => d.nieuw), gelukt = [], bron = haal('dagbron', {}), naast = haal('naast', {}); klaar = null; // nieuwste eerst: past niet alles, dan heb je die in elk geval
    for (const d of l) { const leeg = !spoorTekst(d.dag) && !dagElders(d.dag) && !haal('dagsom', {})[d.dag]; if (!schrijf(d.dag, d.p)) break; gelukt.push(d.dag); markeer('dag', d.dag, false); if (leeg) dagMerk(d.dag, bewaar, d.gebied); else dagErbij(d.dag, bewaar, d.gebied); zetNaast(naast, d); const o = bron[d.dag]; bron[d.dag] = { a: [...new Set([...(o?.a || []), ...d.apps])], ...(o ? o.d && { d: 1 } : d.had && { d: 1 }) }; }
    bewaar('dagbron', bron); bewaar('naast', kort(naast)); if (!gelukt.length) return toonVol(l, 0); const eerst = gelukt.find(dagInGebied), weg = l.slice(0, gelukt.length).filter(d => d.gebied !== GB.id); await x.open(eerst || gelukt[0]); if (gelukt.length < l.length) return melding(`De opslag is vol: ${gelukt.length} van de ${l.length} dagen staan erin, de nieuwste eerst.`, null, null, 12000);
    const over = weg.length ? ` Wat je in ${en([...new Set(weg.map(d => gebiedNaam(d.gebied)))])} reed zie je als je dat gebied opent.` : '', dagen = new Set(gelukt).size;
    melding((dagen === 1 ? 'De dag staat erbij.' : `${dagen} dagen staan erbij.`) + over, null, null, over ? 9000 : undefined);
  }
  const toonVol = l => toon(`<h2>Past er niet bij</h2>${tip(`De opslag van ${APP ? 'je telefoon' : 'deze pagina'} is vol, dus ${l.length === 1 ? 'deze dag is' : 'deze dagen zijn'} niet bewaard. Er is niets veranderd aan wat er al stond.`)}<p class="bij na">${APP ? 'Maak ruimte op je telefoon en probeer het opnieuw.' : 'Maak bij Alle dagen een kopie en wis daarna een paar oude dagen. In de Android-app past veel meer.'}</p><div class="kn"><button class="k hoofd" data-do="dagen">Naar Alle dagen</button></div>`, { id: 'invoer' });
  // Android: een bestand dat een andere app met ons deelde staat klaar bij de app
  async function uitAndroid(net) { // net: er is net iets gedeeld
    let l = []; try { l = JSON.parse(brug?.invoerLijst?.() || '[]'); } catch { /* niets */ } if (!l.length) { if (net) melding('Dat bestand kon ik niet openen.'); return; }
    const b = []; for (const q of l) try { const r = await fetch('invoer/' + q.nr, { cache: 'no-store' }); if (r.ok) b.push({ naam: q.naam, blob: await r.blob() }); } catch { /* al weg */ } brug.invoerKlaar(); if (b.length) lees(b); else melding('Dat bestand kon ik niet openen.');
  }
  if (brug?.invoerLijst) { window.appInvoer = () => uitAndroid(true); }
  // de telling van Mijn dag werd beter (REKEN): dan ook ons getal naast de andere app. Hun eigen cijfers veranderen niet; telden wij de punten van die app zelf, dan zijn die weg en laten we allebei staan
  let versB = null; async function versNaast(d) {
    const n = haal('naast', {})[d]; if (!n?.a || !n.hun || n.r === REKEN || versB === d) return false; versB = d;
    try { const t = spoorTekst(d), l = (n.zelf ? eigenPunten(t) : leesPunten(t)).filter(q => inKader([q[1], q[2]])), a = l.length > 20 ? await cijfersVan(l) : null, nu = haal('naast', {}); if (!nu[d]) return false; const { samen, ...rest } = nu[d]; nu[d] = { ...rest, r: REKEN, ...(samen && (!a || a.af === n.a.af) && { samen }), ...(a && { a }) }; bewaar('naast', nu); return !!a && ['top', 'af', 'daal', 'm'].some(k => a[k] !== n.a[k]); } finally { versB = null; }
  }
  const bronTekst = d => { const b = haal('dagbron', {})[d]; return b ? `${b.d ? 'Aangevuld met' : 'Ingelezen uit'} ${esc(en(b.a))}.` : ''; };
  return { DOE: { invoer: toonInvoer, invoerkies: kiesBestand, invoerja: zetErbij, invoerklok: v => { if (!ruw) return; ruw.keuze = +v ? 1 : 0; reken(++bezig); } }, naast: d => dagInGebied(d) ? naastHtml(haal('naast', {})[d]) : '', lees, uitAndroid: () => uitAndroid(), bronTekst, versNaast, wis: d => { const b = haal('dagbron', {}); if (b[d]) { delete b[d]; bewaar('dagbron', b); } const l = haal('naast', {}); if (l[d]) { delete l[d]; bewaar('naast', l); } },
    rij: () => `<div class="groep"><button class="rij pijl" data-do="invoer"><span class="bord vk" style="--k:#0a84ff">${icoon('offline')}</span><span class="m"><b>Uit een andere app</b><small>Slopes, Strava, Garmin, Ski Tracks of Apple Watch</small></span></button></div>` };
}
