// Wat is er nieuw: een lijst met knoppen, en een rondleiding die elk onderdeel opent en aanwijst waar je het vindt.
import { dag } from './hulp.js';
import { naarLink } from './plan.js';
import { G } from './groep.js';
import { themaKeuze, kiesThema } from './thema.js';
export const NIEUW = 4; // hoger zetten als er weer iets te laten zien is

export function maakNieuw(x) {
  const { $, D, S, F, toon, vak, icoon, doe, wacht } = x, el = $('#tour'); let i = -1, terug = null;
  const voorbeeld = () => { // een dagplan voor morgen, om te laten zien hoe het werkt
    const l = (n, pauze = 0) => { const q = D.liften.find(y => y.naam === n); return { t: 'l', id: q.id, n, ll: [...q.c[0].slice(0, 2), q.h0], pauze }; }, e = D.plekken.findIndex(q => q.c === 'eten' && q.berg && q.n && Math.abs(q.ll[0] - 6.79) < .03 && Math.abs(q.ll[1] - 46.2) < .03), eten = e < 0 ? l('Crosets', 60) : { t: 'q', id: e, n: D.plekken[e].n, ll: [...D.plekken[e].ll, D.plekken[e].h || 0], pauze: 60 };
    return '#plan=' + naarLink({ naam: 'Voorbeeld', dag: dag(new Date(Date.now() + 864e5)), start: 570, max: 2, stops: [l('Super-Châtel'), eten, l('Linga')] });
  };
  const L = [
    ['maan', '#30415f', 'Donkere kaart', 'De hele app en de kaart in het donker. Kies zelf, of laat hem meegaan met je telefoon. Zit onder dit knopje.', '#knoppen [data-do=filter]', () => { const was = themaKeuze(); terug = () => kiesThema(was); doe('dicht'); kiesThema('donker'); x.overzicht(); }],
    ['plan', '#0071e3', 'Dagplan', 'Kies je stops voor morgen. Je ziet hoe laat je waar bent en of je de laatste lift haalt. Tik op een stop om hem te wijzigen.', '[data-do="tab:route"]', () => x.link(voorbeeld())],
    ['groep', '#5e5ce6', 'Groep', 'Zie op de kaart waar iedereen is en wie de meeste hoogtemeters maakt. Inloggen is alleen je naam aantikken.', '#groepknop', async () => { await (window.DEMO_CODE && !G.sleutel ? x.link('#groep=' + window.DEMO_CODE) : doe('groep')); await wacht(300); x.overzicht(); }],
    ['dag', '#2a9d4a', 'Mijn dag', 'Heeft nu een eigen tab. Met een grafiek van je dag en hoeveel tijd je op de piste, in de lift en in pauze was.', '#tabdag', () => doe('tab:dag')],
    ['speel', '#a957d6', 'Speel je dag af', 'Kijk je hele dag terug op de kaart. Paars is waar je reed, donkerder is harder. Met Deel maak je er een plaatje van.', '#speler', async () => { await doe('tab:dag'); await wacht(500); if (S.speelMag?.()) doe('speel'); }],
    ['vink', '#1f9d4d', 'Alle dagen', 'Je hele week bij elkaar, en welke pistes je al gereden hebt.', null, () => doe('dagen')],
    ['huis', '#ef7d00', 'Naar huis', 'Zeg een keer waar je slaapt. Daarna plan je met een tik de weg terug, en zie je hoe laat je uiterlijk weg moet.', '[data-do=huis].opt, [data-do="kies:thuis"]', () => doe('rt:route')],
    ['web', '#1f9fd1', 'Satelliet', 'Luchtfoto onder de pistes, zodat je beter ziet waar je bent. Aan en uit zit onder dit knopje.', '#knoppen [data-do=filter]', async () => { const was = !!F.sat; terug = () => { if (!was) doe('satstil:0'); }; doe('dicht'); await doe('satstil:1'); x.map.easeTo({ center: [6.843, 46.262], zoom: 13.5, duration: 900 }); }],
    ['ster', '#e0a100', 'Bewaren', 'Bewaar een piste, lift of restaurant. Die staat daarna bovenaan als je zoekt.', '[data-do^="ster:"]', () => doe('open:p:' + Math.max(0, D.pd.pistes.findIndex(p => p.naam === 'Le Linga')))],
    ['sneeuw', '#0a84ff', 'Sneeuw en weer', 'Zit nu in de tab Open, samen met de webcams.', '[data-do="tab:open"]', () => doe('os:sneeuw')],
  ];
  const weg = () => { document.querySelectorAll('.wijs').forEach(e => e.classList.remove('wijs')); };
  async function stap(n) {
    weg(); S.speelStop?.(true); terug?.(); terug = null; if (n < 0 || n >= L.length) return stop(true); i = n; const [, , t, u, waar, actie] = L[n];
    el.innerHTML = `<div class="tk"><small>Nieuw, ${n + 1} van ${L.length}</small><button data-do="tourstop" aria-label="Rondleiding stoppen">${icoon('sluit')}</button></div><b>${t}</b><p>${u}</p><div class="tn"><button class="k" data-do="tour:${n - 1}" ${n ? '' : 'disabled'}>Vorige</button><button class="k hoofd" data-do="tour:${n + 1}">${n + 1 < L.length ? 'Volgende' : 'Klaar'}</button></div>`;
    el.hidden = false; document.body.classList.add('tourt'); doe('dicht'); await actie(); await wacht(700); if (i !== n) return; if (!S.speelStop) x.zetHalf(); if (waar) document.querySelectorAll(waar).forEach(e => e.classList.add('wijs'));
  }
  function stop(klaar) { weg(); S.speelStop?.(true); terug?.(); terug = null; i = -1; el.hidden = true; document.body.classList.remove('tourt'); if (klaar) toonNieuw(); }
  function toonNieuw() {
    toon(`<h2>Wat is er nieuw</h2><p class="bij na">Tik op iets om het te openen.</p><div class="kn"><button class="k hoofd" data-do="tour:0">Laat alles zien</button></div>
      <div class="groep">${L.map(([ic, k, t, u], n) => `<button class="rij pijl" data-do="tour:${n}"><span class="bord vk" style="--k:${k}">${icoon(ic)}</span><span class="m"><b>${t}</b><small>${u.split('. ')[0].replace(/\.$/, '')}.</small></span></button>`).join('')}</div>`, { id: 'nieuw', vol: true });
  }
  return { DOE: { nieuw: toonNieuw, tour: n => stap(+n), tourstop: () => stop(false) }, bezig: () => i >= 0, stop: () => stop(false) };
}
