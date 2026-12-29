// Het blad Meer, achter de drie puntjes op de kaart: alles over de app zelf. Kaartlagen gaat alleen over de kaart.
// Is er iets nieuws te zien, dan zet stip(true) een stipje op de knop en bij Wat is er nieuw (het is het attribuut data-stip op #kmeer).
import { APP, APK } from './config.js';
import { PAKKEN, VAST } from './gebied.js';
import { themaKeuze } from './thema.js';
import { letterRij } from './letters.js';
import { hoe, staanAan } from './meldingen.js';
import { feedbackRij } from './feedbackscherm.js';

const IETS = ['nieuw', 'harry', 'over', 'gebieden', 'dagen', 'groep']; // wie een van deze bladen vanuit Meer opent, gaat met een tik terug
export function maakMeer({ $, S, toon, seg, icoon, nieuw, gebieden, bijwerken, samen, heeftSchil, haalApk, bladOp }) {
  const rij = (doe, i, kleur, b, u, bij = '') => `<button class="rij pijl" data-do="${doe}"><span class="bord vk" style="--k:${kleur}">${icoon(i)}</span><span class="m"><b>${b}</b><small>${u}</small></span>${bij}</button>`;

  // ---------- staat alles op je telefoon? [soort, uitleg]
  function staat() {
    if (window.DEMO_CODE && !VAST) return ['mis', 'Dit is de demo. Die werkt alleen met internet'];
    if (S.offline || S.heel && (APP || heeftSchil())) return ['klaar', APP ? 'Alles zit in de app' : 'Alles staat op je telefoon'];
    if (S.nooit) return ['mis', 'Deze browser bewaart niets. Zet cookies aan, of open de kaart in Safari of Chrome'];
    if (S.vol) return ['vol', `Te weinig ruimte. Maak ongeveer ${Math.ceil(Object.values(PAKKEN).reduce((a, p) => a + p.b, 0) / 1e6) + 5} MB vrij en tik dan hier`];
    return ['bezig', `Nog aan het opslaan${S.laad ? `, ${S.laad}%` : ''}. Hou de kaart open met internet`];
  }
  function netRij() {
    const [k, t] = staat(), e = k === 'vol' ? 'button' : 'div';
    return `<${e} id="netrij" class="rij${k === 'vol' ? '' : ' stil'}" data-staat="${k}"${k === 'vol' ? ' data-do="opslaan"' : ''}><span class="bord vk" style="--k:${{ klaar: '#2a9d4a', bezig: '#8e8e93' }[k] || '#c2410c'}">${icoon(k === 'klaar' ? 'vink' : 'offline')}</span><span class="m"><b>Zonder internet</b><small>${t}</small></span></${e}>`;
  }
  // alleen in een groep valt er iets te melden; het aan- en uitzetten staat bij Groep
  const meldRij = () => { const h = hoe(); return !samen.inGroep() || h === 'niets' ? '' : rij('meldbij', 'bel', '#ff3b30', 'Meldingen', h === 'app' ? 'Van je groep, zolang Mijn dag loopt' : h === 'beginscherm' ? 'Kan op een iPhone alleen vanaf je beginscherm' : staanAan() ? 'Staan aan' : 'Staan uit'); };

  function toonMeer() {
    haalApk(); const los = APP || matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    toon(`<h2>Meer</h2>
      <div class="groep">${rij('nieuw', 'cadeau', '#0071e3', 'Wat is er nieuw', 'Laat zien wat er pas bij kwam', '<i class="nstip"></i>')}${nieuw.deur()}</div>
      <h3 class="kopje">Licht of donker</h3>${seg([['auto', 'Automatisch'], ['licht', 'Licht'], ['donker', 'Donker']].map(([k, n]) => ['thema:' + k, n, themaKeuze() === k]))}
      <h3 class="kopje">Lettergrootte</h3>${letterRij()}<p class="bij na">Automatisch volgt je telefoon.</p>
      <h3 class="kopje">De app</h3><div class="groep"><div id="bijrij">${bijwerken.rij()}</div>${netRij()}</div>
      <div class="groep">${meldRij()}${gebieden.rij()}${rij('dagen', 'dag', '#2a9d4a', 'Alle dagen', 'Je hele week, en een kopie maken')}${!APP && S.apk && /Android/.test(navigator.userAgent) ? `<a class="rij pijl" href="${APK}"><span class="bord vk" style="--k:#2a9d4a">${icoon('offline')}</span><span class="m"><b>Android-app</b><small>Downloaden${S.apk > 1e6 ? `, ${Math.round(S.apk / 1e6)} MB` : ''}. Daarna werkt hij zichzelf bij</small></span></a>` : ''}${feedbackRij()}${rij('over', 'info', '#8e8e93', 'Over deze kaart', los ? 'Uitleg en bronnen' : 'Uitleg, beginscherm en bronnen')}</div>`, { id: 'meer', vol: true });
  }
  return {
    toon: toonMeer, vers: () => { if (bladOp() === 'meer') toonMeer(); }, van: id => IETS.includes(id),
    net: () => { const e = $('#netrij'), h = e && netRij(); if (e && e.outerHTML !== h) e.outerHTML = h; }, // tijdens het opslaan loopt het percentage mee
    stip: aan => { const k = $('#kmeer'); if (!k) return; k.toggleAttribute('data-stip', !!aan); k.setAttribute('aria-label', aan ? 'Meer, er is iets nieuws' : 'Meer'); },
    DOE: { meldbij: async () => { await samen.DOE.groep(); setTimeout(() => $('#meldblok')?.scrollIntoView({ block: 'center' }), 350); } },
  };
}
