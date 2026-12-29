// Het scherm "Uit een andere app": een bestand kiezen, laten zien welke dagen erin staan, en die bij Mijn dag zetten.
import { esc, dag, klok, haal, bewaar } from './hulp.js';
import { APP } from './config.js';
import { GB, GEBIEDEN, dagHier, dagMerk, gebiedVan, inKader } from './gebied.js';
import { markeer } from './groep.js';
import { leesOpnames, perDag, vulAan, FOUT, Leesfout } from './invoer.js';

const HOE = [ // stappen uit de eigen hulppagina's van de apps, nagekeken op 28 december 2026
  ['Slopes', 'dag', '#0a84ff', 'Op je telefoon', ['Open de dag in het <b>Logbook</b> en tik op de drie puntjes.', 'Kies <b>Export As</b> en dan <b>GPX File</b>. Bewaar het bestand. <b>Slopes File</b> mag ook.']],
  ['Strava', 'route', '#e8590c', 'Alleen op de website', ['Open je activiteit op strava.com, niet in de app.', 'Kies in het menu met de puntjes <b>Export Original</b> of <b>Export GPX</b>.']],
  ['Garmin', 'gps', '#33425c', 'Op een computer', ['Open de activiteit in Garmin Connect en klik op het tandwiel rechtsboven.', 'Kies <b>Export File</b> en zet het bestand op je telefoon. Uitpakken hoeft niet.']],
  ['Ski Tracks', 'ski', '#1f9d4d', 'Op je telefoon', ['Deel de dag vanuit Ski Tracks als <b>SKIZ</b>-bestand en bewaar het.']],
  ['Apple Watch', 'klok', '#d6336c', 'Op je iPhone', ['Open <b>Gezondheid</b>, tik op <b>Overzicht</b> en dan op je foto of initialen.', 'Kies <b>Exporteer alle gezondheidsgegevens</b> en bewaar de zip. De kaart leest daaruit alleen je routes in het skigebied.']],
];
const RUIMTE = 300000; // zoveel tekens blijven er vrij, zodat Mijn dag zelf kan blijven meten

export function maakInvoer(x) {
  const { toon, melding, icoon, tip, tabAan, dagNaam, bladOp, spoorTekst, spoorSchrijf } = x, brug = APP ? window.PistekaartApp : null; let klaar = null, bezig = 0;
  const naam = d => d.slice(0, 4) === dag(new Date()).slice(0, 4) ? dagNaam(d) : dagNaam(d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }), gebiedNaam = id => GEBIEDEN.find(g => g.id === id)?.naam || 'een ander gebied', en = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' en ' + l.at(-1) : l[0] || '';
  const knop = (t, hoofd) => `<button class="k ${hoofd ? 'hoofd' : ''}" data-do="invoerkies">${t}</button>`;

  function toonInvoer() {
    bezig++; klaar = null; tabAan('dag'); toon(`<h2>Uit een andere app</h2><p class="bij na0">Reed je met een andere app? Kies het bestand, dan staat die dag ook in Mijn dag. Het bestand blijft op je telefoon.</p>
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
    if (ik !== bezig) return; const { dagen } = perDag(opnames, ll => inKader(ll) ? GB.id : gebiedVan(ll)?.id, dag); spoorSchrijf();
    const hier = [], ander = new Map(); for (const d of dagen) { if (d.p.length < 5) continue; if (d.dag > dag(new Date()) || d.dag < '2000') { fouten.push([naam(d.dag), 'Die datum klopt niet: de klok van je horloge of telefoon stond verkeerd.']); continue; } const eigen = spoorTekst(d.dag); if (d.gebied !== GB.id) { ander.set(d.gebied, [...(ander.get(d.gebied) || []), d.dag]); continue; } if (eigen && !dagHier(d.dag)) { fouten.push([naam(d.dag), 'Van deze dag staat er al iets in een ander skigebied. Die blijft zoals hij is.']); continue; } const v = vulAan(eigen, d.p); hier.push({ ...d, nieuw: v.n, had: v.had }); }
    klaar = { dagen: hier.reverse(), ander, fouten, mis, elders, opnames: opnames.length }; toonUitslag();
  }
  function toonUitslag() {
    const { dagen, ander, fouten, mis, opnames, elders } = klaar, l = dagen.filter(d => d.nieuw), t = s => klok(new Date(s * 1000)), nets = !dagen.length && !ander.size && !fouten.length && (opnames || elders);
    const rij = d => `<div class="rij stil kaal"><span class="m"><b>${naam(d.dag)}</b><small>${esc(en(d.apps))}, ${t(d.p[0][0])} tot ${t(d.p.at(-1)[0])}</small></span><span class="r">${!d.nieuw ? 'Staat er al' : d.had ? 'Vult aan' : 'Nieuw'}</span></div>`;
    const veel = dagen.length > 5, knoppen = `<div class="kn">${l.length ? '<button class="k hoofd" data-do="invoerja">Zet erbij</button>' : dagen.length ? `<button class="k hoofd" data-do="dagkies:${esc(dagen[0].dag)}">Open ${dagen.length === 1 ? 'deze dag' : 'de laatste dag'}</button>` : ''}${knop('Kies een ander bestand', !dagen.length)}</div>`; // bij een lange lijst staat de knop erboven, anders moet je eerst helemaal naar beneden
    toon(`<h2>${l.length ? l.length === 1 ? 'Deze dag erbij zetten?' : `Deze ${l.length} dagen erbij zetten?` : dagen.length ? 'Staat er al in' : 'Geen dag gevonden'}</h2>
      ${l.some(d => d.had) ? '<p class="bij na0">Wat je zelf bijhield blijft staan. Alleen de gaten worden gevuld.</p>' : ''}
      ${veel ? knoppen : ''}
      ${dagen.length ? `<div class="groep">${dagen.slice(0, 60).map(rij).join('')}</div>${dagen.length > 60 ? `<p class="bij na">En nog ${dagen.length - 60} dagen.</p>` : ''}` : ''}
      ${nets ? tip(`De opname ligt buiten ${esc(en(GEBIEDEN.map(g => g.naam)))}. Mijn dag werkt alleen in een skigebied van de kaart.`) : ''}
      ${[...ander].map(([g, d]) => tip(`${d.length === 1 ? `${esc(naam(d[0]))} was` : `${d.length} dagen waren`} in ${esc(gebiedNaam(g))}. Open eerst dat gebied en kies het bestand dan nog een keer.`, 'kalm', 'berg')).join('')}
      ${fouten.slice(0, 5).map(([n, f]) => tip(`<b>${esc(n)}</b><br>${esc(f)}`)).join('')}${mis ? tip(`${mis === 1 ? 'Een opname' : mis + ' opnames'} in de zip kon ik niet lezen, vaak omdat er geen plekken in staan.`, 'kalm', 'info') : ''}
      ${veel ? '' : knoppen}`, { id: 'invoer', vol: dagen.length > 4 || fouten.length > 1 });
  }
  // schrijft een dag en zegt of het paste. Op de telefoon houden we wat ruimte over; past dat niet, dan zetten we terug wat er stond
  function schrijf(d, p) {
    for (let i = 0; i < 6; i++) {
      const was = spoorTekst(d), v = vulAan(was, p); if (!v.n) return true;
      if (brug?.spoorVul) { const r = brug.spoorVul(d, v.tekst, was.length); if (r === 1) continue; return r === 0; } // 1: er kwam net een meting bij, opnieuw
      if (brug) { brug.spoorZet(d, v.tekst); return brug.spoorLees(d).length >= v.tekst.length; }
      const k = 'pk.spoor.' + d, oud = localStorage.getItem(k); try { localStorage.setItem(k, JSON.stringify(v.tekst)); localStorage.setItem('pk.proef', '0'.repeat(RUIMTE)); return true; } catch { if (oud == null) localStorage.removeItem(k); else localStorage.setItem(k, oud); return false; } finally { localStorage.removeItem('pk.proef'); }
    } return false;
  }
  async function zetErbij() {
    if (!klaar) return; spoorSchrijf(); const l = klaar.dagen.filter(d => d.nieuw), gelukt = [], bron = haal('dagbron', {}); klaar = null; // nieuwste eerst: past niet alles, dan heb je die in elk geval
    for (const d of l) { if (!schrijf(d.dag, d.p)) break; gelukt.push(d.dag); markeer('dag', d.dag, false); dagMerk(d.dag, bewaar); const o = bron[d.dag]; bron[d.dag] = { a: [...new Set([...(o?.a || []), ...d.apps])], ...(o ? o.d && { d: 1 } : d.had && { d: 1 }) }; }
    bewaar('dagbron', bron); if (!gelukt.length) return toonVol(l, 0); await x.open(gelukt[0]); if (gelukt.length < l.length) return melding(`De opslag is vol: ${gelukt.length} van de ${l.length} dagen staan erin, de nieuwste eerst.`, null, null, 12000);
    melding(gelukt.length === 1 ? 'De dag staat erbij.' : `${gelukt.length} dagen staan erbij.`);
  }
  const toonVol = l => toon(`<h2>Past er niet bij</h2>${tip(`De opslag van ${APP ? 'je telefoon' : 'deze pagina'} is vol, dus ${l.length === 1 ? 'deze dag is' : 'deze dagen zijn'} niet bewaard. Er is niets veranderd aan wat er al stond.`)}<p class="bij na">${APP ? 'Maak ruimte op je telefoon en probeer het opnieuw.' : 'Maak bij Alle dagen een kopie en wis daarna een paar oude dagen. In de Android-app past veel meer.'}</p><div class="kn"><button class="k hoofd" data-do="dagen">Naar Alle dagen</button></div>`, { id: 'invoer' });
  // Android: een bestand dat een andere app met ons deelde staat klaar bij de app
  async function uitAndroid(net) { // net: er is net iets gedeeld
    let l = []; try { l = JSON.parse(brug?.invoerLijst?.() || '[]'); } catch { /* niets */ } if (!l.length) { if (net) melding('Dat bestand kon ik niet openen.'); return; }
    const b = []; for (const q of l) try { const r = await fetch('invoer/' + q.nr, { cache: 'no-store' }); if (r.ok) b.push({ naam: q.naam, blob: await r.blob() }); } catch { /* al weg */ } brug.invoerKlaar(); if (b.length) lees(b); else melding('Dat bestand kon ik niet openen.');
  }
  if (brug?.invoerLijst) { window.appInvoer = () => uitAndroid(true); }
  const bronTekst = d => { const b = haal('dagbron', {})[d]; return b ? `${b.d ? 'Aangevuld met' : 'Ingelezen uit'} ${esc(en(b.a))}.` : ''; };
  return { DOE: { invoer: toonInvoer, invoerkies: kiesBestand, invoerja: zetErbij }, lees, uitAndroid: () => uitAndroid(), bronTekst, wis: d => { const b = haal('dagbron', {}); if (b[d]) { delete b[d]; bewaar('dagbron', b); } },
    rij: () => `<div class="groep"><button class="rij pijl" data-do="invoer"><span class="bord vk" style="--k:#0a84ff">${icoon('offline')}</span><span class="m"><b>Uit een andere app</b><small>Slopes, Strava, Garmin, Ski Tracks of Apple Watch</small></span></button></div>` };
}
