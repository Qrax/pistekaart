// Nieuw in deze update: Harry legt na een update een keer een kaartje neer met alleen wat jij nog niet had. Hij wacht tot je met niets anders bezig bent, en bij Later blijft er een regel staan tot je gekeken hebt.
import { haal, bewaar } from './hulp.js';
import { harry } from './harry.js';
export const MEEST = 8, RUST = 4000; // hoogstens zoveel stappen, en zo lang van het scherm af voordat hij er midden in komt

// wat je telefoon onthoudt: van = de update die je al had, voor = de update waarvan je het kaartje zag, gezien = of je ook gekeken hebt.
// Wie nog niets onthield komt van de oude melding. Die schreef zich al op als gezien voordat er iets te zien was, dus alles vanaf 23 telt nog als nieuw. Hoger dan 23 heeft hij nooit geschreven, dat doen alleen de tests
export function stand(o, oud, nu) {
  if (Number.isFinite(o?.voor)) { if (o.voor >= nu) return { van: Number.isFinite(o.van) ? o.van : nu, kaart: false, stip: o.voor === nu && !o.gezien }; oud = o.voor; } else oud = Number.isFinite(oud) ? oud > 23 ? oud : Math.min(oud, 22) : 0;
  return { van: oud, kaart: oud < nu, stip: oud < nu };
}
// de lijst staat al op volgorde: de laatste update voorop, en daarbinnen het belangrijkste eerst
export const watNieuw = (l, van) => l.filter(q => q.v > van).slice(0, MEEST);
export const inKort = l => { const t = l.map(q => q[2]); return t.length < 3 ? t.join(' en ') : `${t[0]}, ${t[1]} en nog ${t.length - 2}`; };

export function maakNieuws({ x, nu, alle, laat, lijstOpen }) {
  let wil = false, aan = 0, gelegd = false, tik = 0, link = false, klok = 0; const zie = s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; };
  const staat = () => stand(haal('nieuws', null), haal('nieuw', 0), nu), nieuw = () => watNieuw(alle(), staat().van), schrijf = gezien => bewaar('nieuws', { van: staat().van, voor: nu, gezien });
  // stoort hij nu niemand? Mijn dag mag lopen, een route niet. Een blad dat jij openzette gaat voor, en na een gedeelde link kijk je eerst naar wat je kreeg
  const kan = () => wil && !document.hidden && !link && !x.route() && !x.bezet() && !['#melding', '#valalarm', '#noodbalk'].some(zie) && !x.bladOp() && Date.now() - tik > RUST;
  const klaar = () => { wil = false; if (!aan) { clearInterval(klok); klok = 0; } }, wacht = () => { klok ||= setInterval(kijk, 500); };
  // echt in beeld: niets eroverheen, en lang genoeg om te lezen. Eerder schrijft hij niets op
  const inBeeld = () => !document.hidden && Date.now() - aan > 1000 && !!document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('#vraag');
  function kijk() {
    if (aan) { if (zie('#valalarm') || zie('#noodbalk')) return opzij(); if (!gelegd && inBeeld()) { gelegd = true; schrijf(false); } return; }
    if (!wil) return klaar(); if (document.querySelector('#begin') || !kan()) return; if (!nieuw().length) return klaar(); if (window.DEMO_CODE) { klaar(); return lijstOpen(); } toon();
  }
  async function toon() {
    const l = nieuw(); if (!l.length || aan) return; wil = gelegd = false; aan = Date.now(); wacht();
    const ja = await x.vraag('Nieuw in deze update', 'Zal ik het je laten zien?', { ok: 'Laat zien', nee: 'Later', soort: 'nieuws', kop: harry('blij'), meer: `<ul>${l.map(q => `<li><span class="bord vk" style="--k:${q[1]}">${x.icoon(q[0])}</span>${q[2]}</li>`).join('')}</ul>` });
    const weg = aan < 0; aan = 0; tik = Date.now(); if (weg) { wil = true; return; } klaar(); schrijf(!!ja); if (ja) laat(l);
  }
  // een alarm of een gedeelde link gaat voor: het kaartje gaat weg en komt daarna terug
  const opzij = () => { if (aan > 0) { aan = -1; document.querySelector('#vraag.nieuws .nee')?.click(); } };
  addEventListener('pointerdown', () => { tik = Date.now(); link = false; }, true);
  return {
    start: o => { if (o.eerste) return bewaar('nieuws', { van: nu, voor: nu, gezien: true }); if (x.S.stijlLink || !staat().kaart) return; wil = true; link = !!o.link; wacht(); },
    link: () => { link = true; opzij(); }, komt: () => kan() && nieuw().length > 0, nieuw, toon, gekeken: () => { if (staat().stip) schrijf(true); klaar(); }, stip: () => staat().stip && nieuw().length ? '<i class="nwstip" role="img" aria-label="Nog niet bekeken"></i>' : '',
    regel: () => { const l = staat().stip ? nieuw() : []; return l.length ? `<button class="rij pijl" data-do="nwkaart"><span class="bord vk" style="--k:#e0a100">${x.icoon('ster')}</span><span class="m"><b>Nieuw in deze update</b><small>${inKort(l)}</small></span><i class="nwstip"></i></button>` : ''; },
  };
}
