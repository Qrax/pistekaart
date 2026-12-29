// Nieuwe versies van binnenuit: op het web via de service worker, in de Android-app via Bijwerken.java. Herladen gebeurt alleen na een tik, en nooit terwijl Mijn dag loopt.
import { APP } from './config.js';
import { VERSIE } from './pakket.js';
import { $, esc, haal, bewaar, dag } from './hulp.js';
import { icoon } from './iconen.js';
const UUR = 3600000;

export function maakBijwerken({ melding, spoorAan }) {
  const A = APP && window.PistekaartApp?.zoekUpdate ? window.PistekaartApp : null, sw = APP ? null : navigator.serviceWorker;
  let st = { k: 'rust' }, app = null, laatst = Date.now(), gezegd = '', zelf = false, wacht = null, had = !!sw?.controller;
  const herlaad = () => { if (spoorAan()) return melding('Mijn dag loopt. Stop die eerst, of laad de nieuwe versie vanavond.'); if (A) A.laadUpdate(); else location.reload(); };
  const mb = n => `${n} MB`;

  // ---------- wat er te zien is onder Over deze kaart
  const TEKST = {
    rust: () => ['Zoek naar updates', `Versie ${VERSIE}`], zoekt: () => ['Zoeken', `Versie ${VERSIE}`], niets: () => ['Zoek naar updates', app?.moet ? `Versie ${VERSIE}. Een nieuwere past pas na de app hieronder` : `Dit is de nieuwste, versie ${VERSIE}`],
    bezig: () => [`Nieuwe versie ophalen${st.pct ? ` ${st.pct}%` : ''}`, 'Je kunt gewoon doorgaan'], klaar: () => ['Laad de nieuwe versie', 'Hij staat klaar. Je bent zo weer terug'], vraag: () => ['Haal de nieuwe versie op', `${mb(st.mb)}, en je zit niet op wifi. Tik om toch op te halen`],
    app: () => [`Nieuwe app ophalen${st.pct ? ` ${st.pct}%` : ''}`, 'Daarna installeert hij meteen. Vraagt Android nog iets, zeg dan ja'], installeert: () => ['De nieuwe app wordt geïnstalleerd', 'De kaart sluit zo even. Open hem daarna gewoon weer'], appklaar: () => ['Installeer de nieuwe app', 'Je gegevens blijven staan'],
    geennet: () => ['Zoek naar updates', 'Er is nu geen internet'], fout: () => ['Zoek naar updates', 'Het ophalen lukte niet. Probeer het zo nog eens'], vol: () => ['Zoek naar updates', `Je telefoon is te vol. Maak ongeveer ${mb(st.mb)} vrij`], vals: () => ['Zoek naar updates', 'De download klopte niet en is niet gebruikt. Probeer het later nog eens'],
  };
  const knop = (doe, i, kleur, [b, u]) => `<button class="rij" data-do="${doe}"><span class="bord vk" style="--k:${kleur}">${icoon(i)}</span><span class="m"><b>${esc(b)}</b><small>${esc(u)}</small></span></button>`;
  const rij = () => knop('update', 'offline', ['klaar', 'vraag', 'appklaar'].includes(st.k) ? '#0071e3' : '#8e8e93', TEKST[st.k]()) + (app && !['app', 'appklaar', 'installeert'].includes(st.k) ? knop('updateapp', 'offline', '#2a9d4a', [`Werk de app bij naar ${app.naam}`, `${mb(app.mb)}. ${app.moet ? 'Nodig voor nieuwe versies van de kaart' : 'Je gegevens blijven staan'}`]) : '');
  const teken = () => { const e = $('#bijrij'); if (e) e.innerHTML = rij(); };
  function zet(s) { clearTimeout(wacht); st = s; teken(); zeg(); if (s.k === 'zoekt') wacht = setTimeout(() => zet({ k: 'fout' }), 45000); if (s.k === 'installeert') { wacht = setTimeout(() => zet({ k: 'appklaar' }), 60000); melding('De app werkt zich bij en sluit zo even. Open hem daarna gewoon weer.', '', null, 20000); } }

  // ---------- de melding: een keer per stand, en pas als Mijn dag niet loopt
  function zeg(weer) {
    if (document.hidden || spoorAan() || !$('#begin')?.classList.contains('weg') && $('#begin')) return;
    const nu = st.k === 'klaar' || st.k === 'vraag' ? st.k : app ? 'app' + app.naam : ''; if (!nu || nu === gezegd && !weer) return;
    if (nu === 'klaar') melding('Er staat een nieuwe versie klaar.', 'Laden', herlaad, 0);
    else if (nu === 'vraag') { if (haal('updatevraag', '') === dag(new Date())) return; bewaar('updatevraag', dag(new Date())); melding(`Er is een nieuwe versie van ${mb(st.mb)}. Je zit niet op wifi.`, 'Haal op', () => DOE.update(), 15000); }
    else { if (haal('appvraag', '') === dag(new Date())) return; bewaar('appvraag', dag(new Date())); melding(`Er is een nieuwe app, ${mb(app.mb)}.`, 'Bijwerken', () => DOE.updateapp(), 15000); }
    gezegd = nu;
  }

  // ---------- zoeken
  async function zoek(tik) {
    if (['zoekt', 'bezig', 'app', 'installeert'].includes(st.k) || st.k === 'klaar' && !tik) return; zelf = !!tik; laatst = Date.now();
    if (!navigator.onLine) { if (tik) zet({ k: 'geennet' }); return; }
    if (A) { if (tik) zet({ k: 'zoekt' }); return A.zoekUpdate(false); }
    if (!sw) { if (tik) zet({ k: 'niets' }); return; }
    if (tik) zet({ k: 'zoekt' });
    try {
      const reg = await sw.getRegistration(); if (!reg) { if (tik) zet({ k: 'fout' }); return; }
      await reg.update(); const n = reg.installing || reg.waiting; if (st.k === 'klaar') return;
      if (!n) { if (st.k !== 'bezig') zet({ k: 'niets' }); return; }
      zet({ k: 'bezig' }); n.addEventListener('statechange', () => { if (n.state === 'redundant' && st.k === 'bezig') zet({ k: 'fout' }); });
    } catch { if (tik) zet({ k: navigator.onLine ? 'fout' : 'geennet' }); }
  }
  window.appUpdate = s => { if (s.app) app = s.app; else if (s.k === 'niets') app = null; if (!zelf && ['fout', 'vals', 'vol'].includes(s.k) && st.k === 'rust') return; zet(s.k === 'niets' && !zelf ? { k: 'rust' } : s); };
  // de nieuwe service worker nam het over: vanaf de volgende keer laden is alles nieuw
  // niet alleen kijken of er al een was: een pagina die net voor de eerste overname laadde, heeft er geen en zou de volgende versie missen
  const andere = async () => { try { return (await caches.keys()).some(k => k.startsWith('pistekaart-schil-') && k !== 'pistekaart-schil-' + VERSIE.split(' ')[1]); } catch { return false; } };
  sw?.addEventListener('controllerchange', async () => { if (had || await andere()) zet({ k: 'klaar' }); had = true; });
  // een pagina die dagen openstaat, of een app op het beginscherm die nooit opnieuw laadt, zoekt zelf: bij terugkomen en elk uur
  const tik = weer => { if (document.hidden) return; if (Date.now() - laatst > UUR) zoek(); zeg(weer); };
  document.addEventListener('visibilitychange', () => tik(true)); addEventListener('pageshow', e => { if (e.persisted) tik(true); }); addEventListener('online', () => tik()); setInterval(tik, 180000);

  const DOE = {
    update: () => { if (st.k === 'klaar') herlaad(); else if (st.k === 'vraag') { zet({ k: 'zoekt' }); zelf = true; A.zoekUpdate(true); } else if (st.k === 'appklaar') DOE.updateapp(); else zoek(true); },
    updateapp: () => { if (spoorAan()) return melding('Mijn dag loopt. Stop die eerst, dan kan de app bijwerken.'); zelf = true; A.haalApp(); },
  };
  return { DOE, rij, gestart: () => { A?.gestart(); if (A) setTimeout(() => zoek(), 10000); }, mislukt: () => A?.mislukt() };
}
