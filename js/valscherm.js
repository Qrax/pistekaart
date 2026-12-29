// Vallen in beeld: tellen, verbeteren, de punten op de kaart, het alarm na een harde val en de melding aan de groep. De rekenregel staat in vallen.js.
// In de Android-app meet Spoor.java, ook met het scherm uit, en komt het alarm uit Alarm.java. In de browser gebeurt het hier, alleen met de kaart in beeld.
// Er wordt nooit iemand gebeld en hulpdiensten krijgen niets; 112 is altijd een knop die je zelf indrukt.
import { esc, bewaar, haal, dag, klok, meters } from './hulp.js';
import { icoon } from './iconen.js';
import { APP, GROEP } from './config.js';
import { G, nood as stuurNood, samenvoegen } from './groep.js';
import { Val, REGEL, inLift } from './vallen.js';
import { ml } from './kaart.js';
import { maakValkaart, balkZin, heeftPlek, ruim } from './valkaart.js';

const TEL = 30, OUD = 3 * 3600e3, tijd = t => klok(new Date(t * 1000));
const ander = d => { const b = haal('dagbron', {})[d]; return b && !b.d; }; // de hele dag komt uit een andere app: daar telde niemand vallen
const plekTekst = ll => `${ll[1].toFixed(5)}, ${ll[0].toFixed(5)}`; // breedte eerst, zoals hulpdiensten het vragen

export function maakVallen(x) {
  const { $, D, S, Spoor, map, samen, spoorAan, toon, toonDag, melding, schakel, knopA, tip, kop, maat, pas, zetHalf, midden, merk, tabAan, dagNaam, kmu, volgUit, bladOp, zetLaag, dagPas } = x;
  const V = { tel: true, alarm: false, ...haal('valkeuze', {}) }, brug = APP ? window.PistekaartApp : null, vandaag = () => dag(new Date());

  // ---------- bewaren: per dag r = gemeten [t, lengte, breedte, hoogte, klap in g, graden gedraaid, snelheid ervoor, erna], lift = daarvan in de lift, weg = "geen val", bij = zelf toegevoegd [t, lengte, breedte]
  const alles = () => haal('vallen', {}), van = d => ({ r: [], lift: [], weg: [], bij: [], ...alles()[d] });
  const zet = (d, n) => { const a = alles(); if (n.r.length + n.bij.length) a[d] = n; else delete a[d]; bewaar('vallen', a); };
  samenvoegen.vallen = (hier, kopie) => ({ ...kopie, ...hier });
  function uitApp(d) { const t = brug?.valLees(d); if (!t) return; const r = t.split('\n').map(q => q.split(',').map(Number)).filter(q => q.length === 8 && q.every(Number.isFinite)), n = van(d); if (r.length !== n.r.length) zet(d, { ...n, r }); }
  const lijst = d => { const n = van(d); return [...n.r.filter(q => !n.weg.includes(q[0]) && !n.lift.includes(q[0])), ...n.bij].sort((a, b) => a[0] - b[0]); };
  const reken = (d, u) => { uitApp(d); const n = van(d); if (!n.r.length || !u.delen.length) return; const lift = n.r.filter(q => inLift(q[0], u.delen)).map(q => q[0]); if (String(lift) !== String(n.lift)) zet(d, { ...n, lift }); };
  const wis = d => zet(d, { r: [], bij: [] });
  const naarTotaal = d => { const s = haal('dagsom', {}); if (!s[d]) return; s[d].val = lijst(d).length; bewaar('dagsom', s); samen.opDag(d, s[d]); }; // na zelf verbeteren
  const keer = n => n === 1 ? '1 keer gevallen' : `${n} keer gevallen`, tekst = d => { const n = lijst(d).length; return n ? n === 1 ? ', 1 val' : `, ${n} vallen` : ''; };
  const som = l => { inBeeld = l; const v = l.flatMap(lijst), n = v.length, in_ = `${teken}<span class="m"><b>${keer(n)}</b><small>`; return !n ? '' : `<div class="groep">${v.some(heeftPlek) ? `<button class="rij pijl" data-do="valalle">${in_}Bekijk waar, op de kaart</small></span></button>` : `<div class="rij stil">${in_}Op ${l.length === 1 ? 'deze dag' : `deze ${l.length} dagen`}</small></span></div>`}</div>`; };
  const teken = `<span class="bord vk" style="--k:#c2410c">${icoon('val')}</span>`, plekVan = q => heeftPlek(q) ? samen.waar([q[1], q[2]]) : 'plek onbekend';

  // ---------- het blok in Mijn dag, met de punten op de kaart
  let openD = false, inBeeld = null; const aantal = d => { const n = lijst(d).length; return n || V.tel && !ander(d) ? n : undefined; };
  const alleVallen = () => (inBeeld || Object.keys(alles())).flatMap(lijst).sort((a, b) => a[0] - b[0]), K = maakValkaart({ ml, map, melding, pas, zetLaag, bladOp, kmu, dagNaam, dagPas, plek: plekVan, lijst: () => bladOp() === 'vallen' ? alleVallen() : lijst(Spoor.dag) });
  // de smalle balk van Mijn dag, voor als het blad laag staat
  const dagBalk = (d, af) => { uitApp(d); return K.balk({ naam: d === vandaag() ? 'Mijn dag' : dagNaam(d), zin: balkZin(af, aantal(d)), n: lijst(d).filter(heeftPlek).length, terug: 'Hele dag', alles: dagPas }); };
  const valRij = (q, los) => `<b>${tijd(q[0])}, ${esc(plekVan(q))}</b><small>${q.length > 3 ? `Je reed ongeveer ${kmu(q[6])}` : 'Zelf toegevoegd'}</small>`;
  // alle vallen van je reis op een kaart, met de lijst eronder
  function toonAlle(stil) {
    const l = alleVallen(), p = l.filter(heeftPlek), ds = [...new Set(l.map(q => dag(new Date(q[0] * 1000))))].reverse(), naam = 'Waar je viel'; if (!l.length) return x.dagen(); const past = () => p.length && pas(ruim(p.map(q => [q[1], q[2]])), 15); if (!S.terug?.blijf) S.terug = { naam: 'Alle dagen', doe: x.dagen }; tabAan('dag');
    toon(`<h2 class="hb">${naam}</h2>${K.balk({ naam, zin: `${balkZin(null, l.length)} op ${ds.length === 1 ? '1 dag' : ds.length + ' dagen'}`, n: p.length, terug: 'Toon vallen', alles: past, dag: q => dag(new Date(q[0] * 1000)) })}<p class="bij">Tik op een val om hem op de kaart te zien.</p>
      ${ds.map(d => `<h3 class="kopje">${dagNaam(d)}</h3><div class="groep">${l.filter(q => dag(new Date(q[0] * 1000)) === d).map(q => `<button class="rij" data-do="valzie:${esc(q[0])}">${teken}<span class="m">${valRij(q)}</span></button>`).join('')}</div>`).join('')}`, { id: 'vallen' });
    K.teken(l); zetLaag(); if (stil !== true) past();
  }
  function bij(d) {
    const e = $('#dagval'); uitApp(d); const l = lijst(d), nu = d === vandaag(); K.teken(l);
    if (!e || !nu && !Spoor.p?.length && !l.length) return;
    e.innerHTML = `<div class="groep"><details${openD ? ' open' : ''}><summary class="rij">${teken}<span class="m"><b>${l.length ? keer(l.length) : nu && !V.tel ? 'Vallen tellen staat uit' : ander(d) ? 'Vallen zijn niet geteld' : 'Geen val geteld'}</b>${l.length ? `<small>${l.length === 1 ? 'Om' : 'Laatste om'} ${tijd(l.at(-1)[0])}, ${esc(plekVan(l.at(-1)))}</small>` : ''}</span></summary>
      ${l.map(q => `<div class="rij valrij"><button class="m" data-do="valzie:${esc(q[0])}">${valRij(q)}</button><button class="weghaal" data-do="valweg:${esc(q[0])}">Geen val</button></div>`).join('')}
      <button class="rij pijl" data-do="valbij"><span class="bord vk" style="--k:#8e8e93">${icoon('plus')}</span><span class="m"><b>Val toevoegen</b></span></button>
      <button class="rij pijl" data-do="valkeuze"><span class="bord vk" style="--k:#8e8e93">${icoon('let')}</span><span class="m"><b>Tellen en alarm</b></span><span class="r">Alarm ${V.alarm ? 'aan' : 'uit'}</span></button></details>${l.some(heeftPlek) ? `<button class="rij pijl" data-do="valkaart"><span class="bord vk" style="--k:#0071e3">${icoon('kaart')}</span><span class="m"><b>${l.length === 1 ? 'Bekijk hem op de kaart' : 'Bekijk ze op de kaart'}</b></span></button>` : ''}</div>`;
    $('details', e).addEventListener('toggle', q => { openD = q.target.open; });
  }
  const ververs = () => { if (bladOp() === 'dag') bij(Spoor.dag); };
  // zelf een val toevoegen: tik op je lijn waar het was, of kies de tijd
  let keus = null; // { l: de keren dat je langs de aangetikte plek kwam, i: welke }
  function toonBij() {
    const d = Spoor.dag, p = Spoor.p || [], t = d === vandaag() && (spoorAan() || !p.length) ? Date.now() / 1000 : p.length ? p[p.length >> 1][0] : null; keus = null;
    toon(`<h2>Val toevoegen</h2><p class="bij na0" id="valwaar">${dagNaam(d)}. ${p.length > 1 ? 'Tik op je lijn waar je viel, of kies de tijd.' : 'De plek komt uit je bijgehouden lijn.'}</p><div id="valkeer"></div><div class="groep invul"><label><span>Hoe laat ongeveer?</span><input id="valtijd" type="time" value="${t ? tijd(t) : '12:00'}"></label></div><div class="kn"><button class="k hoofd" data-do="valerbij">Voeg toe</button><button class="k" data-do="valterug">Annuleer</button></div>`, { id: 'valbij' });
    $('#valtijd').addEventListener('input', () => { keus = null; bijVers(); });
  }
  // van kloktijd in de Alpen naar seconden: eerst schatten, dan het verschil goedzetten
  function bijMoment() {
    const m = /^(\d\d):(\d\d)$/.exec($('#valtijd').value); if (!m) return null; const q = keus?.l[keus.i], d = Spoor.dag, p = Spoor.p || [], wil = +m[1] * 60 + +m[2]; if (q) return { t: q[0], ll: [q[1], q[2]] };
    let t = Date.parse(d + 'T00:00Z') / 1000 + wil * 60; const [u, mi] = tijd(t).split(':').map(Number); t -= ((u * 60 + mi - wil + 2160) % 1440 - 720) * 60;
    const b = p.reduce((a, q) => !a || Math.abs(q[0] - t) < Math.abs(a[0] - t) ? q : a, null); return { t, ll: b && Math.abs(b[0] - t) < 300 ? [b[1], b[2]] : S.gps && Math.abs(S.gps.t / 1000 - t) < 300 ? S.gps.ll : null };
  }
  function bijVers() {
    const m = bijMoment(), l = keus?.l || []; K.prik(m?.ll); $('#valwaar').textContent = !m ? 'Kies een tijd.' : `${dagNaam(Spoor.dag)} om ${tijd(m.t)}, ${m.ll ? samen.waar(m.ll) : 'plek onbekend'}`;
    $('#valkeer').innerHTML = l.length > 1 ? `<p class="bij na">Je kwam hier ${l.length} keer langs. Welke keer viel je?</p><div class="dagen">${l.map((q, i) => `<button class="opt" data-do="valkeer:${i}" aria-pressed="${i === keus.i}">${tijd(q[0])}</button>`).join('')}</div>` : '';
  }
  // een tik op de kaart terwijl Val toevoegen open is. Geeft true als hij hier hoort, dan doet de kaart er verder niets mee
  function wijs(e) {
    const p = Spoor.p || []; if (bladOp() !== 'valbij' || p.length < 2) return false; const l = K.tik(e, p).slice(0, 8); if (!l.length) { melding('Tik op de paarse of grijze lijn van je dag.'); return true; }
    const eerst = l[0]; l.sort((a, b) => a[0] - b[0]); keus = { l, i: l.indexOf(eerst) }; $('#valtijd').value = tijd(eerst[0]); zetHalf(); bijVers(); pas([[eerst[1], eerst[2]]], Math.max(14.5, Math.min(16.5, map.getZoom()))); return true;
  }
  function erbij() {
    const m = bijMoment(); if (!m) return melding('Kies een tijd.'); let { t } = m; const d = Spoor.dag, ll = m.ll || [0, 0], n = van(d); if (t > Date.now() / 1000 + 60) return melding('Die tijd moet nog komen.'); while ([...n.r, ...n.bij].some(q => q[0] === t)) t++;
    zet(d, { ...n, bij: [...n.bij, [t, +ll[0].toFixed(6), +ll[1].toFixed(6)]] }); openD = true; naarTotaal(d); toonDag();
  }
  function weg(t) { t = +t; const d = Spoor.dag, was = van(d), zelf = was.bij.some(q => q[0] === t); zet(d, zelf ? { ...was, bij: was.bij.filter(q => q[0] !== t) } : { ...was, weg: [...was.weg, t] }); ververs(); naarTotaal(d); melding('Deze val telt niet meer mee.', 'Terug', () => { zet(d, was); ververs(); naarTotaal(d); }); }

  // ---------- keuzes, met een eerlijke uitleg
  function toonKeuze() {
    const vol = brug?.valScherm?.() === false;
    toon(`<h2>Tellen en alarm</h2><div class="groep">${schakel('valzet:tel', V.tel, 'Tel mijn vallen', { uitleg: APP ? 'Zolang Mijn dag loopt, ook met het scherm uit' : 'Zolang Mijn dag loopt en de kaart in beeld is' })}${schakel('valzet:alarm', V.alarm, 'Alarm na een harde val', { uitleg: V.alarm ? 'Aan zolang Mijn dag loopt' : 'Staat uit' })}</div>
      ${V.alarm && vol ? tip('Android laat het alarm nu niet over je vergrendelscherm heen zien.', 'rood') + '<div class="kn"><button class="k hoofd" data-do="valscherm">Sta dat toe</button></div>' : ''}
      <h3 class="kopje">Wat het alarm doet</h3><div class="groep rust">Val je hard en lig je daarna ongeveer ${REGEL.lig} seconden stil, dan ${APP ? 'gaat je telefoon trillen en piepen' : 'gaat je telefoon piepen'}. Tik binnen ${TEL} seconden op <b>Ik ben oké</b>, dan is er niets aan de hand. Doe je dat niet, dan staat op je scherm groot 112 met je plek. ${G.sleutel ? 'Je groep ziet dan waar je ligt, ook als je je plek niet deelt.' : 'Zit je in een groep, dan ziet die ook waar je ligt. Je zit nu niet in een groep.'}</div>
      ${tip('<b>Reken er niet op.</b> Hij mist vallen en geeft soms vals alarm. Hij belt nooit zelf en hulpdiensten krijgen niets. Hij vervangt de pistedienst niet.', 'rood')}
      <h3 class="kopje">Hoe snel ziet de groep het?</h3><div class="groep rust">Er komt geen pushbericht. Wie de kaart open heeft ziet het binnen een minuut na de aftelling. Wie de Android-app heeft, met Mijn dag en Mijn plek delen aan, krijgt binnen ongeveer vijf minuten een melding. De rest ziet het pas bij het openen van de kaart. Heb jij geen bereik, dan komt er niets aan.</div>
      <h3 class="kopje">Wat telt als val?</h3><div class="groep rust">Je reed, er was een klap, je telefoon ligt anders dan ervoor en je staat bijna stil. Omvallen terwijl je stilstaat telt niet. Rem je en ga je meteen in de sneeuw zitten, dan kan dat als val tellen. Je haalt hem met een tik weg.${APP ? ' Het alarm klinkt zo hard als je wekker staat.' : ' Op een iPhone hoor je het alarm niet als hij op stil staat, en trillen kan de kaart daar niet.'}</div>
      <div class="kn"><button class="k" data-do="valproef">Probeer het alarm</button><button class="k" data-do="valterug">Terug naar Mijn dag</button></div>`, { id: 'valkeuze', vol: true });
  }
  const naarApp = () => brug?.valZet?.(V.tel, V.alarm, GROEP + '/nood', G.sleutel || '');

  // ---------- meten in de browser. Op iPhone moet de vraag om toestemming in de tik zelf, daarom luisteren we mee voordat de knop zijn werk doet.
  let val = null, plekken = [], geluid = null, gevraagd = false; const wil = () => !APP && (V.tel || V.alarm);
  const beweeg = e => { const a = e.accelerationIncludingGravity; if (!val || a?.x == null) return; const u = val.meting(Date.now(), a.x / 9.80665, a.y / 9.80665, a.z / 9.80665); if (u) gezien(u); };
  function loopt(aan) { if (APP) return; const moet = aan && wil(); if (moet && !val) { val = new Val(); plekken = []; addEventListener('devicemotion', beweeg); } else if (!moet && val) { val = null; removeEventListener('devicemotion', beweeg); } }
  if (!APP) document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-do]')?.dataset.do || '', start = b === 'dagaan:1' || /^val(zet|proef)/.test(b); if (!wil() && !/^val/.test(b) || !start && !spoorAan()) return;
    if (!geluid) try { geluid = new AudioContext(); } catch { /* dan zonder geluid */ } geluid?.resume?.()?.catch(() => {});
    if (!gevraagd && typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) { gevraagd = true; DeviceMotionEvent.requestPermission().then(r => { if (r !== 'granted') melding('Zonder toestemming voor beweging kan de kaart geen vallen tellen.'); }).catch(() => { gevraagd = false; }); }
  }, true);
  let rijdt = 0;
  function gps(p) { // elke gps-meting in de browser
    const c = p.coords; if (!val) return; val.gps(Date.now(), c.speed ?? -1); plekken.push([Date.now(), c.longitude, c.latitude, c.altitude || 0, c.accuracy]); if (plekken.length > 60) plekken.shift();
    rijdt = c.speed >= REGEL.rijdt ? rijdt + 1 : 0; if (A?.fase === 'telt' && !A.proef && rijdt > 1) { klaar(); melding('Je rijdt weer, dus het alarm is uit.'); }
  }
  const bijTijd = t => plekken.reduce((a, q) => !a || Math.abs(q[0] - t) < Math.abs(a[0] - t) ? q : a, null);
  function gezien(u) {
    const q = bijTijd(u.t); if (u.soort === 'alarm') { if (V.alarm && !A && q) { const l = plekken.at(-1); begin({ t: u.t, ll: [l[1], l[2]], acc: Math.round(l[4]) }); } return; }
    if (!V.tel || !q) return; const d = vandaag(), n = van(d); zet(d, { ...n, r: [...n.r, [Math.round(u.t / 1000), +q[1].toFixed(6), +q[2].toFixed(6), Math.round(q[3]), +u.piek.toFixed(1), Math.round(u.hoek), +u.v0.toFixed(1), +u.v1.toFixed(1)]] }); ververs();
  }

  // ---------- het alarm zelf (browser)
  let A = null, tik = null; const scherm = document.createElement('div'); scherm.id = 'valalarm'; scherm.hidden = true; scherm.setAttribute('role', 'alertdialog'); document.body.append(scherm);
  function piep(hoog) { if (!geluid) return; const o = geluid.createOscillator(), g = geluid.createGain(), t = geluid.currentTime; o.type = 'square'; o.frequency.value = hoog ? 1320 : 880; g.gain.setValueAtTime(.35, t); g.gain.setValueAtTime(0, t + .32); o.connect(g).connect(geluid.destination); o.start(t); o.stop(t + .34); }
  function begin(n) { A = { ...n, fase: 'telt', eind: Date.now() + TEL * 1000, n: 0 }; if (!n.proef) { const oud = haal('nood', null); A.oud = oud?.weg ? oud : null; bewaar('nood', { t: n.t, ll: n.ll, acc: n.acc, telt: 1 }); } teken2(); clearInterval(tik); tik = setInterval(loop, 500); loop(); }
  function loop() {
    if (!A) return; const over = Math.ceil((A.eind - Date.now()) / 1000); A.n++; if (Date.now() - A.eind < 180000) { piep(A.n % 2); if (A.n % 2) navigator.vibrate?.([350, 150]); } // na drie minuten stil, dat spaart de batterij
    if (A.fase === 'telt') { const b = $('.valtel', scherm); if (b) b.textContent = Math.max(0, over); if (over <= 0) over_(); }
  }
  function over_() { A.fase = 'mis'; A.stuur = A.proef ? 'proef' : !G.sleutel ? 'geen' : 'bezig'; if (!A.proef) bewaar('nood', { t: A.t, ll: A.ll, acc: A.acc }); teken2(); if (A.stuur === 'bezig') verstuur(); }
  async function verstuur() {
    const n = haal('nood', null); if (!n || n.telt || !G.sleutel) return; let s;
    try { await stuurNood(n.weg ? null : { ll: n.ll.map(v => +v.toFixed(5)), acc: n.acc, t: n.t }); if (n.weg) bewaar('nood', null); s = 'ok'; setTimeout(verversGroep, 300); } catch (e) { s = e.code === 400 ? 'gebied' : e.code === 401 ? 'geen' : 'bezig'; if (s === 'bezig') { clearTimeout(verstuur.t); verstuur.t = setTimeout(verstuur, 15000); } else if (n.weg) bewaar('nood', null); }
    if (A?.fase === 'mis' && !A.proef) { A.stuur = s; teken2(); }
  }
  const verversGroep = () => x.groepVers();
  const STUUR = { proef: 'Dit is een proef. Er is niets verstuurd.', geen: 'Je zit niet in een groep, dus er is niemand gewaarschuwd.', gebied: 'Je bent buiten het skigebied. De groep ziet dit niet.', bezig: '<b>Nog niet bij de groep.</b> De kaart blijft het proberen.', ok: 'Je groep ziet dit op de kaart. Of iemand al gekeken heeft weten we niet.' };
  function teken2() {
    scherm.hidden = false; scherm.className = A.fase; scherm.innerHTML = A.fase === 'telt'
      ? `<div><h2>Ben je gevallen?</h2><b class="valtel" aria-live="off">${TEL}</b><p>${A.proef ? 'Dit is een proef.' : G.sleutel ? 'Daarna ziet je groep waar je ligt.' : 'Daarna zie je 112 en je plek.'}</p></div><button class="valoke" data-do="valoke">Ik ben oké</button><button class="valhulp" data-do="valhulp">Ik heb hulp nodig</button>`
      : `<div><a class="val112" href="tel:112">${icoon('tel')}Bel 112</a><p>Zeg waar je bent:</p><b class="valplek">${A.ll ? plekTekst(A.ll) : 'Geen gps'}</b><p>${A.ll ? esc(samen.waar(A.ll).replace(/^./, c => c.toUpperCase())) + '. ' : ''}Gevallen om ${klok(new Date(A.t))}${A.acc ? `, op ${meters(A.acc)} nauwkeurig` : ''}.</p><p class="valstuur">${STUUR[A.stuur]}</p></div><button class="valoke" data-do="valoke">Ik ben toch oké</button>`;
  }
  function klaar() { clearInterval(tik); const na = A?.fase === 'mis' && !A.proef; if (A?.fase === 'telt' && !A.proef) { bewaar('nood', A.oud); if (A.oud) verstuur(); } A = null; scherm.hidden = true; navigator.vibrate?.(0); if (na) { const n = haal('nood', null); if (n && G.sleutel) { bewaar('nood', { ...n, weg: 1 }); verstuur(); } else bewaar('nood', null); } }

  // ---------- de groep: wie is er misschien gevallen
  const stippen = new Map(), balk = document.createElement('div'); balk.id = 'noodbalk'; balk.hidden = true; balk.setAttribute('role', 'alert'); document.body.append(balk);
  const melders = () => G.sleutel ? (G.stand?.leden || []).filter(l => l.nood && Date.now() - l.nood.t < OUD) : [], ooit = l => l.id + ':' + l.nood.t;
  function groep() {
    naarApp(); const l = melders().filter(m => m.id !== G.ik.id), ik = melders().find(m => m.id === G.ik.id), gezien_ = haal('noodgezien', []), nieuw = l.find(m => !gezien_.includes(ooit(m)));
    for (const [id, m] of stippen) if (!l.some(q => q.id === id)) { m.remove(); stippen.delete(id); }
    for (const m of l) { let s = stippen.get(m.id); if (!s) { const e = document.createElement('button'); e.className = 'noodstip'; e.dataset.do = 'noodzie:' + m.id; e.innerHTML = `<i>${icoon('let')}</i><b>${esc(m.naam)}</b>`; s = new ml.Marker({ element: e }).setLngLat(m.nood.ll).addTo(map); stippen.set(m.id, s); } s.setLngLat(m.nood.ll); s.getElement().setAttribute('aria-label', `${m.naam} is misschien gevallen om ${klok(new Date(m.nood.t))}`); }
    const zelf = ik && !A && !haal('nood', null)?.weg, h = nieuw ? `<span><b>${esc(nieuw.naam)} is misschien hard gevallen</b>Om ${klok(new Date(nieuw.nood.t))}, ${esc(samen.waar(nieuw.nood.ll))}</span><button data-do="noodzie:${esc(nieuw.id)}">Bekijk</button>` : zelf ? '<span><b>Je groep ziet dat je misschien gevallen bent</b>Gaat het goed? Haal het dan weg.</span><button data-do="noodweg">Ik ben oké</button>' : '';
    if (h && balk.dataset.h !== h) { balk.innerHTML = h; if (nieuw) navigator.vibrate?.([300, 150, 300, 150, 300]); } balk.dataset.h = h; balk.hidden = !h; const o = /^nood(\d+)$/.exec(bladOp() || ''); if (o && !l.some(m => m.id === +o[1])) { toon(`<h2>Het gaat goed</h2><div class="groep rust">Deze melding is weggehaald.</div>`, { id: 'noodklaar' }); }
  }
  function toonNood(id) {
    const m = melders().find(q => q.id === +id); if (!m) return melding('Deze melding is er niet meer.'); bewaar('noodgezien', [...haal('noodgezien', []).slice(-20), ooit(m)]); tabAan('kaart'); S.punt = m.nood.ll; S.puntNaam = 'Bij ' + m.naam; merk([]); volgUit();
    toon(`${kop('<span class="bord" style="--k:#ff3b30">' + icoon('let') + '</span>', esc(m.naam) + ' is misschien gevallen', esc(samen.waar(m.nood.ll).replace(/^./, c => c.toUpperCase())))}
      <div class="acties">${knopA('naar:x', 'route', 'Route', { hoofd: true, lang: 'Route hierheen' })}<a class="a valbel" href="tel:112">${icoon('tel')}Bel 112</a></div>
      <div class="maten">${maat('Klap om', klok(new Date(m.nood.t)))}${maat('Nauwkeurig', m.nood.acc ? meters(m.nood.acc) : 'Onbekend')}${maat('Plek', plekTekst(m.nood.ll))}</div>
      ${tip(`De telefoon van ${esc(m.naam)} voelde een harde klap en lag daarna stil. Er kwam geen reactie op het alarm. Het kan vals alarm zijn: <b>bel ${esc(m.naam)} eerst</b>. Geen antwoord en is er niemand bij? Bel 112 en geef deze plek door.`, 'rood')}`, { id: 'nood' + m.id }); map.easeTo({ center: m.nood.ll, zoom: Math.max(15, map.getZoom()), duration: 700, offset: midden() }); groep();
  }
  G.naar.push(groep); groep();
  const link = () => { const m = /^#nood=(\d+)$/.exec(location.hash); if (!m) return; history.replaceState(history.state, '', location.pathname + location.search); x.groepVers().then(() => toonNood(m[1])); }; addEventListener('hashchange', link); setTimeout(link, 600);
  { const n = haal('nood', null); if (n && (n.weg || Date.now() - n.t > OUD)) { if (Date.now() - n.t > OUD) bewaar('nood', null); else verstuur(); } else if (n?.telt && !APP) begin(n); else if (n && !APP) { A = { ...n, fase: 'mis', stuur: G.sleutel ? 'bezig' : 'geen', eind: 0, n: 0 }; teken2(); verstuur(); } } // de pagina was even weg
  addEventListener('online', verstuur); loopt(spoorAan());

  const DOE = {
    valzie: async t => { if (!['dag', 'vallen'].includes(bladOp()) && await toonDag() === false) return; K.kies(t); }, valkaart: () => { zetLaag(); K.zoom(true); }, valzoom: () => K.zoom(), valalle: toonAlle, valkeer: i => { keus.i = +i; const q = keus.l[+i]; $('#valtijd').value = tijd(q[0]); bijVers(); }, valweg: weg, valbij: toonBij, valerbij: erbij, valterug: () => { openD = true; toonDag(); }, valkeuze: toonKeuze,
    valzet: k => { V[k] = !V[k]; bewaar('valkeuze', V); naarApp(); loopt(spoorAan()); toonKeuze(); }, valscherm: () => brug?.valSta?.(),
    valproef: () => { if (brug?.valProef) return brug.valProef(); begin({ t: Date.now(), ll: S.gps?.ll || null, acc: Math.round(S.gps?.acc || 0), proef: true }); }, valoke: klaar, valhulp: () => { if (A) over_(); }, noodzie: toonNood,
    noodweg: async () => { try { await stuurNood(null); melding('Weggehaald. Fijn dat het goed gaat.'); await verversGroep(); } catch { melding('Geen verbinding. Probeer het zo nog eens.'); } },
  };
  return { DOE, bij, reken, wis, tekst, som, loopt, gps, aantal, balk: dagBalk, wijs, toonAlle, blad: K.blad, laag: K.laag, los: K.los, gepast: K.past };
}
