// Mijn dag in de Android-app vanaf 1.5: sloot je telefoon de app, dan staat hier hoe laat dat was en hoeveel er mist, en vraagt hij een keer of de app mag doorlopen. De Java-kant is Waak.java.
// Een oudere app kent dit niet, en in de browser doet zakstand.js iets wat erop lijkt. Dan doet dit niets.
import { bewaar, dag, haal, klok } from './hulp.js';
import { minuten } from './zakstand.js';

export const KORT = 2 * 60000; // korter dan dit is geen melding waard
const HOE = { vast: 'De app liep vast', uit: 'Je telefoon ging uit', zelf: 'De app werd gesloten', bij: 'De app werd bijgewerkt' }, hoe = r => HOE[r] || 'Je telefoon sloot de app';
// van de app: van-tot-reden met komma's ertussen, in milliseconden. tot 0: die dag niet meer verder gegaan
export const leesGat = s => String(s || '').split(',').map(r => /^(\d{12,14})-(0|\d{12,14})-([a-z]*)$/.exec(r)).filter(Boolean).map(m => ({ van: +m[1], tot: +m[2], r: m[3] })).filter(g => !g.tot || g.tot > g.van);
const lang = g => !g.tot || g.tot - g.van >= KORT, om = t => 'rond ' + klok(new Date(t)), dagje = (t, nu) => { const n = Math.round((Date.parse(dag(nu)) - Date.parse(dag(new Date(t)))) / 864e5); return n < 1 ? '' : n === 1 ? 'gisteren ' : new Intl.DateTimeFormat('nl-NL', { weekday: 'long' }).format(new Date(t)) + ' '; };
// een of twee zinnen voor het bericht na het openen, of niets
export function gatTekst(l, nu = new Date()) {
  const m = l.filter(lang), open = m.findLast?.(g => !g.tot) ?? m.filter(g => !g.tot).at(-1); if (!m.length) return '';
  if (open) return `${hoe(open.r)} ${dagje(open.van, nu)}${om(open.van)}. Mijn dag stopte toen ook.`;
  const samen = minuten(Math.round(m.reduce((n, g) => n + g.tot - g.van, 0) / 60000)); return m.length === 1 ? `${hoe(m[0].r)} ${om(m[0].van)}. Mijn dag loopt weer, er mist ${samen}.` : `${m.every(g => g.r === m[0].r) ? hoe(m[0].r) : 'De app ging dicht,'} ${m.length} keer. Mijn dag loopt weer, er mist samen ${samen}.`;
}
// wat er bij die dag nog mist. Punten uit een andere app vullen een gat; p: de punten van de dag, met seconden vooraan
export const nogOpen = (l, p) => l.filter(lang).filter(g => { const tot = g.tot || g.van + 6 * 36e5; let n = 0; for (const q of p) { const t = q[0] * 1000; if (t > g.van + 30000 && t < tot - 30000 && ++n > 5) return false; } return true; });
export function dagTekst(l, p) {
  const m = nogOpen(l, p); if (!m.length) return ''; const wat = m.map(g => g.tot ? `${klok(new Date(g.van))} tot ${klok(new Date(g.tot))}` : `alles na ${klok(new Date(g.van))}`), rij = wat.length < 2 ? wat[0] : wat.slice(0, -1).join(', ') + ' en ' + wat.at(-1);
  return `Hier mist ${rij}. ${m.every(g => g.r === m[0].r) ? hoe(m[0].r) : 'De app was toen dicht'}. Hield een andere app je dag ook bij, dan vult die het gat.`;
}

export function maakWaak({ A, melding, vraag, vrij, naDag, doe }) {
  const kan = !!A?.spoorGat, mag = () => !A?.achterMag || !!A.achterMag(), per = () => haal('spoorgat', {}); let klaar = [], t = 0;
  // het gat eerst opschrijven, dan pas tegen de app zeggen dat we het hebben
  function kijk() {
    if (!kan) return; const l = leesGat(A.spoorGat()); if (!l.length) return; const o = per();
    for (const g of l) { const d = dag(new Date(g.van)); o[d] = [...(o[d] || []), [g.van, g.tot, g.r]].slice(-20); } bewaar('spoorgat', Object.fromEntries(Object.entries(o).sort().slice(-20))); A.spoorGatOk(); klaar.push(...l); naDag(); clearTimeout(t); zeg();
  }
  function zeg() {
    if (!klaar.length) return; if (!vrij()) { t = setTimeout(zeg, 1000); return; } const s = gatTekst(klaar), eigen = klaar.some(g => !['vast', 'uit', 'bij'].includes(g.r)); klaar = [];
    if (s) melding(s, eigen && !mag() ? 'Voorkom dit' : '', () => doe('achter'), 15000);
  }
  // een keer, nadat Mijn dag begonnen is. Nee is nee: daarna staat er alleen nog een regel bij Mijn dag
  async function vraagEens() {
    if (mag() || haal('achter', null)) return; const ja = await vraag('Mijn dag laten doorlopen?', 'Je telefoon kan de app op de achtergrond sluiten om stroom te sparen. Dan stopt je dag zonder dat je het merkt. Zeg hierna ook ja tegen Android.', { ok: 'Doorlopen', nee: 'Niet nu' });
    bewaar('achter', { t: Date.now(), ja: !!ja }); if (ja) A.achterVraag();
  }
  if (kan) window.achterKlaar = ja => { if (ja) melding('Goed zo. Je telefoon laat Mijn dag nu met rust.'); naDag(); };
  return {
    kan, mag, kijk, vraagEens, tekst: (d, p) => dagTekst((per()[d] || []).map(([van, tot, r]) => ({ van, tot, r })), p), DOE: { achter: () => A?.achterVraag?.() },
    regel: icoon => mag() ? '' : `<div class="groep"><button class="rij pijl" data-do="achter"><span class="bord vk" style="--k:#e08600">${icoon('let')}</span><span class="m"><b>Laat Mijn dag doorlopen</b><small>Je telefoon kan de app nu sluiten om stroom te sparen. Tik om dat uit te zetten</small></span></button></div>`,
  };
}
