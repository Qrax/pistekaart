// Het scherm bij js/rondje.js: Beste rondjes in de buurt, een rondje op de kaart, en jouw verhouding bij Mijn dag. Rekent pas als je erom vraagt, in stukjes.
import { esc, meters, duur, getal, nuSec, minNaarTijd, KLEUR, KLEURNAAM } from './hulp.js';
import { icoon } from './iconen.js';
import { SOORT } from './route.js';
import { inStukjes } from './plan.js';
import { bereik } from './wens.js';
import { tekenStappen } from './routebeeld.js';
import { zoekRondjes, stappen, nogKeer, zin, keer, minuten, dagRatio } from './rondje.js';

const DICHTBIJ = [25, 60], TOON = 12, BEGIN = { n: 'Begin', k: '#34c759' }, en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1);

export function maakRondjes(x) {
  const { $, D, S, R, map, net, stand, toon, melding, bord, vak, kop, tip, leegte, seg, pas, plek, pnaam, kleurVan, SOORTNAAM, routeModus, opties, samen, bladOp } = x;
  let waar = null, max = null, alles = null, sleutel = '', beurt = 0, lijst = [], keus = null, getekend = false, extra = false;
  // wie in de groep zit zei of hij boardt of skiet; anders weten we het niet
  const doe = () => samen.inGroep() ? R.bord ? 'boarden' : 'skiën' : 'rijden';
  const liftnaam = id => D.liften[id].naam || SOORTNAAM[D.liften[id].soort], namen = r => r.liften.map(liftnaam).join(' + ');
  const hier = () => S.gps && S.binnen ? S.gps.h ? [...S.gps.ll, S.gps.h] : S.gps.ll : null;
  const optie = m => ({ ...opties(m), max: max ?? R.max, streng: true });
  // de pistes van een rondje met een naam, op volgorde en elk een keer
  const pistes = st => [...new Set(st.filter(s => s.s === SOORT.PISTE && s.m > 60).map(s => net.naam(s.ref)).filter(Boolean))];

  // ---------- rekenen. Het zware deel hangt niet af van waar je bent, dus dat blijft staan tot de stand of je keuze verandert
  const sleutelNu = (m, o) => JSON.stringify([m, stand.data?.t, m === 'nu' && Math.floor(nuSec() / 900), o.max, o.bord, o.geenSleep, o.alleenOpen, o.tempo, o.wacht, o.wachtLift, o.rijMerk, o.ster?.merk]);
  function* werk(o, bekend) { const l = yield* zoekRondjes(net, { o, bekend }); for (const r of l) { yield; r.st = stappen(net, r, o).stappen; r.pistes_ = pistes(r.st); } return l; }
  async function reken() {
    const m = routeModus(), o = optie(m), k = sleutelNu(m, o); if (k === sleutel && alles) return alles;
    const ik = ++beurt, l = await inStukjes(werk(o, m !== 'niets'), () => ik !== beurt); if (!l) return null; alles = l; sleutel = k; return l;
  }
  // hoe ver het is vanaf hier, en hoe vaak het nog past voor de lift sluit
  function bij(l) {
    const m = routeModus(), o = optie(m), h = hier(), t0 = m === 'nu' ? nuSec() : null, b = h && bereik(net, net.rond(h, 350, true, o), { ...o, geenBus: true }, { t0 });
    return l.map(r => {
      const sec = b ? Number.isFinite(b.best[r.van]) ? b.tijd[r.van] : Infinity : null; let nog = null, tot = null;
      if (t0 != null) { const tt = r.liften.map(i => o.lift(i)?.tot).filter(q => q != null); if (tt.length) { tot = Math.min(...tt); nog = nogKeer(r, t0 + (Number.isFinite(sec) ? sec || 0 : 0), tot * 60); if (nog && sec === Infinity) nog = null; } }
      return { ...r, sec_: sec, nog, tot };
    }).filter(r => r.nog !== 0);
  }

  // ---------- de lijst
  const stationsVan = l => { const s = new Set(l.map(r => D.liften[r.id].station)), v = x.volg.filter(n => s.has(n)); return [...v, ...[...s].filter(n => n && !v.includes(n)).sort()]; };
  function rij(r, i) {
    const l = D.liften[r.id], ver = r.sec_ == null || waar === 'hier' && r.sec_ < 90 ? '' : Number.isFinite(r.sec_) ? r.sec_ < 90 ? 'vlakbij' : `${duur(r.sec_)} hiervandaan` : 'nu niet te bereiken met lift en piste';
    return `<button class="rij" data-do="rondje:${r.id}">${vak(l.soort)}<span class="m"><b>${esc(namen(r))}</b><small>${zin(r.goed, r.lift, r.wacht, doe())}</small><small>${esc(en(r.pistes_.slice(0, 3)) || 'Pistes zonder naam')}, ${meters(r.m)}</small>${ver || r.nog != null && r.nog <= 4 ? `<small>${[ver, r.nog != null && r.nog <= 4 && `nog ${r.nog} keer tot ${minNaarTijd(r.tot)}`].filter(Boolean).join(' · ')}</small>` : ''}</span><span class="r"><b class="cijfer">${keer(r.keer)}</b></span></button>`;
  }
  function vul(l) {
    const e = $('#rondlijst'); if (!e) return; const m = routeModus(), h = hier(), alle = bij(l); let toe = '';
    let k = waar === 'hier' ? DICHTBIJ.reduce((l, m) => l.length ? l : alle.filter(r => r.sec_ <= m * 60), []) : waar === 'alles' ? alle : alle.filter(r => D.liften[r.id].station === waar);
    if (waar === 'hier' && !k.length && alle.length) { k = alle; toe = tip('Vanaf hier kom je binnen een uur niet bij een goed rondje met alleen lift en piste. Dit is het beste van het hele gebied.', 'kalm', 'info'); }
    k.sort((a, b) => b.keer - a.keer); lijst = k; const zien = extra ? k : k.slice(0, TOON);
    $('#rondwaar').innerHTML = [['hier', 'In de buurt'], ['alles', 'Alles'], ...stationsVan(l).map(n => [n, n])].map(([q, n]) => `<button class="opt" data-do="rondwaar:${esc(q)}" aria-pressed="${waar === q}">${esc(n)}</button>`).join('');
    e.innerHTML = toe + (k.length ? `<div class="groep">${zien.map(rij).join('')}</div>${k.length > zien.length ? `<div class="kn"><button class="k" data-do="rondmeer">Nog ${k.length - zien.length} rondjes</button></div>` : ''}` : leegte('rondje', 'Geen rondje gevonden', l.length ? 'Kies een andere plek of een moeilijkere kleur.' : m === 'niets' ? 'Kies een moeilijkere kleur.' : 'De liften hier zijn dicht of gaan zo dicht.'));
    e.innerHTML += `<p class="bij na">Het getal is hoeveel minuten je rijdt per minuut lift en wachten.${R.bord ? ' Vlakke stukken en lopen tellen als wachten, en een sleeplift telt anderhalf keer.' : ' Lopen telt als wachten.'} Oefenliftjes en hele korte rondjes staan er niet bij. ${samen.tempoTekst()} De borden en de pistedienst gaan altijd voor.</p>`; if (!h && waar === 'hier') waar = 'alles';
  }
  function kopTekst() {
    const m = routeModus(); if (m === 'nu') return `Alleen wat open is, ${x.versheid(stand.data?.t)}.`;
    return m === 'dag' ? `De liften staan nu stil. Dit gaat uit van wat er ${x.dagNaam(stand.draaidag).toLowerCase()} open was.` : 'Er is geen stand, dus de kaart weet niet wat er open is.';
  }
  async function toonRondjes(nieuw = false) {
    const m = routeModus(), klaar = () => alles && sleutel === sleutelNu(m, optie(m)); if (waar == null || nieuw) waar = hier() ? 'hier' : waar && waar !== 'hier' ? waar : 'alles'; max ??= Math.max(1, R.max); extra = !nieuw && extra;
    toon(`<h2>Beste rondjes</h2><p class="bij">Het langst op de piste voor je tijd in de lift. ${kopTekst()}</p>
      <div class="dagen" id="rondwaar" role="group" aria-label="Waar"></div>
      <p class="bij na">Moeilijkste piste</p>${seg([[1, 'blauw'], [2, 'rood'], [3, 'zwart']].map(([n, k]) => ['rondmax:' + n, `<span class="st-k" style="--k:${KLEUR[k]}"></span>${KLEURNAAM[k]}`, max === n]))}
      <div id="rondlijst" aria-live="polite">${klaar() ? '' : '<p class="bij na">Even rekenen.</p>'}</div>`, { id: 'rondjes', vol: true });
    if (klaar()) return vul(alles); const l = await reken(); if (l && bladOp() === 'rondjes') vul(l);
  }

  // ---------- een rondje op de kaart. Ben je onderweg, dan blijft je route staan en komt het rondje er geel overheen
  function teken(st) {
    getekend = true; if (S.onder) return x.zetKeuze(map, st.map(s => ({ type: 'Feature', properties: s.s === SOORT.LIFT ? {} : { k: typeof s.ref === 'number' ? kleurVan(D.pd.pistes[s.ref]) : 'geen' }, geometry: { type: 'LineString', coordinates: s.c } })));
    S.res = null; x.zetKeuze(map, []); tekenStappen(map, D, st); document.body.classList.add('heeft-route'); x.merk([{ ll: st[0].c[0], ...BEGIN }]);
  }
  function weg() { // er komt een ander blad: haal het rondje van de kaart, tenzij er intussen een route op staat
    if (!getekend) return; getekend = false; if (S.onder || S.res) return; tekenStappen(map, D, []); document.body.classList.remove('heeft-route');
    if (map.getSource('punten').serialize().data.features?.some(f => f.properties.n === BEGIN.n && f.properties.k === BEGIN.k)) x.merk([]); // een nieuw punt dat er net op kwam blijft staan
  }
  function stapRij(s, i) {
    if (s.s === SOORT.LIFT) { const l = D.liften[s.ref], rit = l.min * 60; return `<li><button class="rij" data-do="rondstuk:${i}">${vak(l.soort)}<span class="m"><b>${esc(liftnaam(s.ref))}</b><small>${SOORTNAAM[l.soort]}, ${getal(l.h1 - l.h0)} m omhoog</small></span><span class="r"><b class="cijfer">${duur(rit)}</b>${s.sec - rit >= 30 ? `<span class="tijd">+ ${Math.max(1, minuten(s.sec) - minuten(rit))} wachten</span>` : ''}</span></button></li>`; }
    const p = typeof s.ref === 'number' ? D.pd.pistes[s.ref] : null, v = typeof s.ref === 'string' ? D.pd.vlakken[+s.ref.slice(1)] : null, piste = s.s === SOORT.PISTE;
    return `<li><button class="rij" data-do="rondstuk:${i}">${piste ? bord(p ? kleurVan(p) : v?.k || 'geen') : vak('lopen')}<span class="m"><b>${esc(!piste ? 'Lopen' : p ? pnaam(p) : v?.n || 'Over het pisteveld')}</b><small>${meters(s.m)}${piste && s.daal > 5 ? `, ${getal(s.daal)} m omlaag` : ''}${piste && s.vlak > 80 && R.bord ? ` · <span class="st w">${meters(s.vlak)} vlak</span>` : ''}</small></span><span class="r"><b class="cijfer">${duur(s.sec)}</b></span></button></li>`;
  }
  function toonRondje(id, vlieg = true) {
    const r = lijst.find(q => q.id === +id) || alles && bij(alles).find(q => q.id === +id); if (!r) return toonRondjes(); keus = r;
    const l = D.liften[r.id], st = r.st, tot = st.reduce((a, s) => a + s.sec, 0) || 1, m = routeModus(), o = optie(m), schuin = r.daal / Math.max(1, r.m) * 100, onb = o.piste ? [...new Set(st.filter(s => s.s === SOORT.PISTE && typeof s.ref === 'number' && s.m > 300 && net.naam(s.ref) && o.piste(s.ref) == null).map(s => net.naam(s.ref)))] : [];
    S.terug = { naam: 'Beste rondjes', doe: () => toonRondjes() }; x.tabAan('kaart'); const tips = [
      r.nog != null && r.nog <= 4 && tip(`Sluit om ${minNaarTijd(r.tot)}. Je kan dit nog ${r.nog} keer doen.`, r.nog < 2 ? 'rood' : '', 'klok'),
      R.bord && r.vm >= 100 && tip(`${meters(r.vm)} is vlak. Hou vaart voordat je daar bent.`), R.bord && r.vm < 100 && schuin < 8 && tip(`Rustig aflopend, gemiddeld ${Math.round(schuin)}%. Hou op je snowboard vaart.`, 'kalm', 'info'),
      r.loopM > 70 && tip(`Je loopt ${meters(r.loopM)}.`, 'kalm', 'info'), r.liften.some(i => D.liften[i].soort === 'sleeplift') && R.bord && tip('Met een sleeplift: met een snowboard lastiger.'),
      onb.length && tip(`Of ${en(onb.slice(0, 3).map(esc))} open ${onb.length > 1 ? 'zijn' : 'is'}, meldt de officiële site niet.`, 'kalm', 'info'), m !== 'nu' && tip(kopTekst(), 'kalm', 'info')].filter(Boolean);
    toon(`${kop(vak(l.soort), 'Rondje ' + esc(namen(r)), `${esc(l.station || '')} · ${meters(r.m)} piste, ${getal(r.daal)} m omlaag`)}
      <div class="totaal onder"><b class="rondzin">${zin(r.goed, r.lift, r.wacht, doe())}</b><span>Dat is ${keer(r.keer)} minuut rijden per minuut ${en(['lift', r.wacht >= 30 && 'wachten', R.bord && r.vlak >= 30 && 'vlak', r.loop >= 30 && 'lopen'].filter(Boolean))}. Een rondje duurt ${duur(r.sec)}${Number.isFinite(r.sec_) && r.sec_ > 90 ? `, en de lift is ${duur(r.sec_)} hiervandaan` : ''}.</span></div>
      <div class="kleurbalk">${st.map(s => `<i class="${s.s === SOORT.LIFT ? 'lift' : ''}" style="flex:${(s.sec / tot * 100).toFixed(1)};--k:${s.s === SOORT.PISTE ? KLEUR[typeof s.ref === 'number' ? kleurVan(D.pd.pistes[s.ref]) : 'geen'] : '#c7c7cc'}"></i>`).join('')}</div>
      <div class="kn"><button class="k hoofd" data-do="rondjega:${r.id}">${icoon('route')}Breng me erheen</button></div>
      ${tips.join('')}<ol class="groep">${st.map(stapRij).join('')}</ol>
      <p class="bij na">${samen.tempoTekst()} De borden en de pistedienst gaan altijd voor.</p>`, { id: 'rondje' });
    teken(st); if (vlieg) setTimeout(() => { if (bladOp() === 'rondje') pas(st.flatMap(s => s.c), 15); }, 30);
  }

  // ---------- Mijn dag: hoe lang je reed tegenover de lift en de rij
  function dag(u) {
    const d = dagRatio(u); if (!d || d.af < 300) return ''; const b = d.beste, per = d.per.filter(p => p.af >= 60), r1 = p => `<div class="rij stil">${vak(D.liften[p.lift].soort)}<span class="m"><b>${esc(liftnaam(p.lift))}</b><small>${p.n > 1 ? p.n + ' keer, ' : ''}${zin(p.af, p.rit, p.wacht, doe())}</small></span><span class="r"><b class="cijfer">${keer(p.keer)}</b></span></div>`;
    const nm = b && [...new Set(b.pistes.map(i => D.pd.pistes[i]?.naam).filter(Boolean))], uur = s => minNaarTijd(nuSec(new Date(s * 1000)) / 60);
    return `<h3 class="kopje">Piste tegenover lift</h3><p class="bij">${zin(d.af, d.lift, d.wacht, doe())}${d.wacht >= 60 ? `, waarvan ${minuten(d.wacht)} min in de rij` : ''}. Dat is ${keer(d.keer)} minuut rijden per minuut lift en wachten.</p><div class="groep">
      ${b ? `<button class="rij" data-do="dagrondje:${b.i}">${vak('beker')}<span class="m"><b>Je beste rondje: ${esc(liftnaam(b.lift))}</b><small>${zin(b.af, b.rit, b.wacht, doe())}, om ${uur(b.t0)}</small>${nm.length ? `<small>${esc(en(nm.slice(0, 3)))}</small>` : ''}</span><span class="r"><b class="cijfer">${keer(b.keer)}</b></span></button>` : ''}
      ${per.length > 1 ? `<details class="rondper"><summary class="rij kaal"><span class="m"><b>Per lift</b><small>${per.length} liften</small></span></summary>${per.map(r1).join('')}</details>` : ''}
      <button class="rij kaal" data-do="rondjes"><span class="m"><b>Beste rondjes van het gebied</b><small>Waar je nu het meeste piste per lift krijgt</small></span></button></div>`;
  }
  function dagRondje(i) { // van instappen tot de volgende lift
    const u = x.Spoor.u, l = u?.delen[+i]; if (!l) return; let e = l; for (let j = +i + 1; j < u.delen.length && u.delen[j].soort !== 'lift'; j++) if (u.delen[j].b != null) e = u.delen[j]; x.zetHalf(); x.tekenDag(x.Spoor.klaar, undefined, { a: l.a, b: e.b }); pas(x.Spoor.p.slice(l.a, e.b + 1).map(q => [q[1], q[2]]), 15.6);
  }

  const knop = () => `<div class="groep"><button class="rij pijl" data-do="rondjes">${vak('rondje')}<span class="m"><b>Beste rondjes</b><small>Meeste tijd op de piste per minuut lift</small></span></button></div>`;
  const zoekRij = (t, r) => !t || /\b(?:rondjes?|ratio|verhouding|laps?)\b/.test(t) ? r('rondjes', 'rondje', 'Beste rondjes', 'Meeste tijd op de piste per minuut lift') : '';
  return { weg, dag, knop, zoekRij, DOE: {
    rondjes: () => { max = Math.max(1, R.max); return toonRondjes(true); }, rondje: id => toonRondje(id), rondmeer: () => { extra = true; vul(alles); }, rondmax: n => { max = +n; toonRondjes(); }, dagrondje: dagRondje,
    rondstuk: i => { const s = keus?.st[+i]; if (s) { x.zetHalf(); pas(s.c, 16); } }, rondjega: id => { const r = keus; x.wens().ga(plek('l', +id), { max: Math.max(max, 1), geenSleep: false }); if (r) melding(`Boven: ${en(r.pistes_.slice(0, 3)) || 'volg de piste terug naar de lift'}.`, null, null, 7000); },
    rondwaar: (...k) => { k = k.join(':'); extra = false; if (k !== 'hier' || hier()) { waar = k; return toonRondjes(); } if (S.gps) return melding('Je bent nu buiten het gebied. Kies een plek.'); x.startGps(true); melding('Even je plek zoeken.'); const n = Date.now(), wacht = () => { if (bladOp() !== 'rondjes') return; if (hier()) { waar = 'hier'; return toonRondjes(); } if (Date.now() - n < 20000) setTimeout(wacht, 400); }; wacht(); },
  } };
}
