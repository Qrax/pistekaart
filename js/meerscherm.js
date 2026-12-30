// De bladen achter Meer, de laatste knop onderin. Meer is wat je kunt doen: grote tegels, en hulp eronder. Instellingen is hoe de app zich gedraagt. Kaartlagen gaat alleen over de kaart.
// Is er iets nieuws te zien, dan zet stip(true) een stipje op de knop en bij Wat is er nieuw (het is het attribuut data-stip op #tabmeer).
import { APP, APK } from './config.js';
import { PAKKEN, VAST } from './gebied.js';
import { themaKeuze } from './thema.js';
import { letterRij } from './letters.js';
import { hoe, staanAan } from './meldingen.js';
import { feedbackRij } from './feedbackscherm.js';

// de tegels: functies uit functies.js, met een korte naam. Wat hier niet bestaat valt weg
export const TEGELS = [['open', 'Open'], ['eten', 'Eten'], ['weer', 'Weer'], ['webcams', 'Webcams'], ['bus', 'Bustijden'], ['rondjes', 'Beste rondjes'], ['wens', 'Piste zoeken'], ['plan', 'Plan mijn dag'], ['fotos', 'Foto\'s']];
// wie een van deze bladen vanuit Meer of Instellingen opent, gaat met een tik terug
const TERUG = { meer: ['Meer', ['instellingen', 'nieuw', 'harry', 'open', 'eten', 'weer', 'buslijnen', 'rondjes', 'wens', 'skidag', 'fotos', 'druk']], instellingen: ['Instellingen', ['over', 'gebieden', 'dagen']] };
export function maakMeer({ $, S, toon, tegels, seg, icoon, nieuw, gebieden, bijwerken, samen, rijen, heeftSchil, haalApk, bladOp, doe }) {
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
  const groep = h => h && `<div class="groep">${h}</div>`;
  // alleen in een groep valt er iets te melden; het aan- en uitzetten staat bij Groep
  const meldRij = () => { const h = hoe(); return !samen.inGroep() || h === 'niets' ? '' : rij('meldbij', 'bel', '#ff3b30', 'Meldingen', h === 'app' ? 'Van je groep, zolang Mijn dag loopt' : h === 'beginscherm' ? 'Kan op een iPhone alleen vanaf je beginscherm' : staanAan() ? 'Staan aan' : 'Staan uit'); };

  // ---------- Meer: wat je kunt doen
  function toonMeer() {
    const iets = !!$('#tabmeer')?.hasAttribute('data-stip'), vers = rij('nieuw', 'cadeau', '#0071e3', 'Wat is er nieuw', 'Laat zien wat er pas bij kwam', '<i class="nstip"></i>'); // is er iets nieuws, dan staat het bovenaan bij Hulp: op een kleine telefoon zie je de stip anders niet
    toon(`<h2>Meer</h2>${rijen()?.deur() || ''}${tegels(TEGELS)}
      <h3 class="kopje">Hulp</h3><div class="groep">${iets ? vers : ''}${nieuw.deur()}${rij('helpdesk', 'helpdesk', '#0071e3', 'Stel een vraag', 'Over de app of de kaart')}${feedbackRij()}${iets ? '' : vers}</div>
      <div class="groep">${rij('instellingen', 'tandwiel', '#8e8e93', 'Instellingen', 'Licht of donker, letters en updates')}</div>`, { id: 'meer', vol: true });
  }
  // ---------- Instellingen: hoe de app zich gedraagt
  function toonInstellingen() {
    haalApk(); const los = APP || matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    toon(`<h2>Instellingen</h2>
      <h3 class="kopje">Licht of donker</h3>${seg([['auto', 'Automatisch'], ['licht', 'Licht'], ['donker', 'Donker']].map(([k, n]) => ['thema:' + k, n, themaKeuze() === k]))}
      <h3 class="kopje">Lettergrootte</h3>${letterRij()}<p class="bij na">Automatisch volgt je telefoon.</p>
      ${groep(meldRij() + gebieden.rij())}${groep(rijen()?.deelRij() || '')}
      <h3 class="kopje">De app</h3><div class="groep"><div id="bijrij">${bijwerken.rij()}</div>${netRij()}${!APP && S.apk && /Android/.test(navigator.userAgent) ? `<a class="rij pijl" href="${APK}"><span class="bord vk" style="--k:#2a9d4a">${icoon('offline')}</span><span class="m"><b>Android-app</b><small>Downloaden${S.apk > 1e6 ? `, ${Math.round(S.apk / 1e6)} MB` : ''}. Daarna werkt hij zichzelf bij</small></span></a>` : ''}</div>
      <div class="groep">${rij('dagen', 'dag', '#2a9d4a', 'Kopie en alle dagen', 'Bewaar je dagen, of zet ze terug')}<div id="telrij"></div>${rij('over', 'info', '#8e8e93', 'Over deze kaart', los ? 'Uitleg en bronnen' : 'Uitleg, beginscherm en bronnen')}</div>`, { id: 'instellingen', vol: true });
  }
  return {
    toon: toonMeer, instel: toonInstellingen, vers: () => { if (bladOp() === 'instellingen') toonInstellingen(); }, van: (blad, id) => TERUG[blad]?.[1].includes(id) && TERUG[blad][0],
    net: () => { const e = $('#netrij'), h = e && netRij(); if (e && e.outerHTML !== h) e.outerHTML = h; }, // tijdens het opslaan loopt het percentage mee
    stip: aan => { const k = $('#tabmeer'); if (!k) return; k.toggleAttribute('data-stip', !!aan); if (aan) k.setAttribute('aria-label', 'Meer, er is iets nieuws'); else k.removeAttribute('aria-label'); },
    DOE: { meldbij: async () => { S.terug = { naam: 'Instellingen', doe: () => doe('instellingen') }; await samen.DOE.groep(); setTimeout(() => $('#meldblok')?.scrollIntoView({ block: 'center' }), 350); } },
  };
}
