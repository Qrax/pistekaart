// Nieuwe versies van binnenuit: op het web via de service worker, in de Android-app via Bijwerken.java. Herladen gebeurt alleen na een tik, en nooit terwijl Mijn dag loopt.
import { APP } from './config.js';
import { VERSIE } from './pakket.js';
import { $, esc, haal, bewaar, dag } from './hulp.js';
import { icoon } from './iconen.js';
const UUR = 3600000, MIN = 60000, LOOPT = ['zoekt', 'bezig', 'app', 'installeert'], MIS = ['fout', 'vol', 'vals', 'geennet'];

export function maakBijwerken({ melding, vraag, spoorAan, bezet }) {
  const A = APP && window.PistekaartApp?.zoekUpdate ? window.PistekaartApp : null, sw = APP ? null : navigator.serviceWorker;
  let st = { k: 'rust' }, app = null, laatst = navigator.onLine ? Date.now() : 0, mis = false, open = '', straks = null, zelf = false, wacht = null, had = !!sw?.controller;
  let stil = 0, na = false, wens = ''; // de app 1.3 doet een ding tegelijk en zegt niets terug als je dan iets vraagt. stil: tot wanneer hij nog zoekt, na: daarna de app ophalen, wens: wat je het laatst vroeg
  const rust = {};                     // per soort: tot wanneer we het niet opnieuw vragen
  const herlaad = () => { if (spoorAan()) return melding('Mijn dag loopt. Stop die eerst, of laad de nieuwe versie vanavond.'); if (A) A.laadUpdate(); else location.reload(); };
  const mb = n => `${n} MB`;

  // ---------- wat er te zien is onder Over deze kaart
  const TEKST = {
    rust: () => ['Zoek naar updates', `Versie ${VERSIE}`], zoekt: () => ['Zoeken', `Versie ${VERSIE}`], niets: () => ['Zoek naar updates', app?.moet ? `Versie ${VERSIE}. Een nieuwere past pas na de app hieronder` : `Dit is de nieuwste, versie ${VERSIE}`],
    bezig: () => [`Nieuwe versie ophalen${st.pct ? ` ${st.pct}%` : ''}`, 'Je kunt gewoon doorgaan'], klaar: () => ['Laad de nieuwe versie', 'Hij staat klaar. Je bent zo weer terug'], vraag: () => ['Haal de nieuwe versie op', `${mb(st.mb)}, en je zit niet op wifi. Tik om toch op te halen`],
    app: () => [st.heb ? 'Nieuwe app klaarzetten' : `Nieuwe app ophalen${st.pct ? ` ${st.pct}%` : ''}`, 'Daarna installeert hij meteen. Vraagt Android nog iets, zeg dan ja'], installeert: () => ['De nieuwe app wordt geïnstalleerd', 'De kaart sluit zo even. Open hem daarna gewoon weer'], appklaar: () => ['Installeer de nieuwe app', 'Je gegevens blijven staan'],
    geennet: () => ['Zoek naar updates', 'Er is nu geen internet'], fout: () => ['Zoek naar updates', 'Het ophalen lukte niet. Probeer het zo nog eens'], vol: () => ['Zoek naar updates', `Je telefoon is te vol. Maak ongeveer ${mb(st.mb)} vrij`], vals: () => ['Zoek naar updates', 'De download klopte niet en is niet gebruikt. Probeer het later nog eens'],
  };
  const knop = (doe, i, kleur, [b, u]) => `<button class="rij" data-do="${doe}"><span class="bord vk" style="--k:${kleur}">${icoon(i)}</span><span class="m"><b>${esc(b)}</b><small>${esc(u)}</small></span></button>`;
  const rij = () => knop('update', 'offline', ['klaar', 'vraag', 'appklaar'].includes(st.k) ? '#0071e3' : '#8e8e93', TEKST[st.k]()) + (app && !['app', 'appklaar', 'installeert'].includes(st.k) ? knop('updateapp', 'offline', '#2a9d4a', [`Werk de app bij naar ${app.naam}`, `${mb(app.mb)}. ${app.moet ? 'Nodig voor nieuwe versies van de kaart' : 'Je gegevens blijven staan'}`]) : '');
  const teken = () => { const e = $('#bijrij'); if (e) e.innerHTML = rij(); };
  const foutK = () => ({ k: navigator.onLine ? 'fout' : 'geennet' });
  function zet(s) {
    const was = st.k; clearTimeout(wacht); st = s; mis = s.k === 'fout' || s.k === 'geennet'; teken();
    if (s.k === 'zoekt' || s.eigen) wacht = setTimeout(() => zet(foutK()), s.eigen ? 50000 : 45000); // eigen: je tikte net, en de app zei nog niets
    if (s.k === 'installeert') wacht = setTimeout(() => zet({ k: 'appklaar' }), MIN);
    if (s.k === 'appklaar') rust.appklaar = Date.now() + (was === 'installeert' ? UUR : 5000); // meestal installeert hij meteen. Zei je net nee tegen Android, dan niet nog eens
    if (['app', 'installeert'].includes(s.k) && ['app', 'appklaar'].includes(open)) { open = 'weg'; $('#vraag .nee')?.click(); } // hij gaat al verder, dus de vraag is niet meer nodig
    bericht(s.k, was); zeg();
  }
  function bericht(k, was) {
    if (k === 'installeert') return melding('De app werkt zich bij en sluit zo even. Open hem daarna gewoon weer.', '', null, 20000);
    if (!zelf) return; if (['app', 'bezig'].includes(was)) $('#melding').hidden = true; // de voortgang die er stond
    if ($('#bijrij')?.getClientRects().length) return; // wie Over deze kaart open heeft ziet het daar al
    if (k === 'app' || k === 'bezig') melding(TEKST[k]()[0], '', null, 0);
    else if (MIS.includes(k) && LOOPT.includes(was)) melding(TEKST[k]()[1] + '.', k === 'fout' || k === 'geennet' ? 'Opnieuw' : '', () => wens === 'app' ? DOE.updateapp() : DOE.update(), 12000);
    else if (k === 'appklaar' && was === 'installeert') melding('De nieuwe app is binnen.', 'Installeer', () => DOE.updateapp(), 15000);
    else if (k === 'niets' && was === 'app') melding('Je hebt de nieuwste app al.');
  }

  // ---------- de vraag midden in beeld. Later telt een dag, per soort. Zonder antwoord komt hij de volgende keer weer, na een ja die mislukt pas na een uur of als internet terug is. Nooit tijdens Mijn dag of over iets anders heen
  const VRAAG = {
    klaar: () => ['Er is een nieuwe versie', 'Hij staat klaar. Je bent zo weer terug.', 'Laden', herlaad],
    vraag: () => ['Er is een nieuwe versie', `Hij is ${mb(st.mb)} en je zit niet op wifi.`, 'Haal op', () => DOE.update()],
    app: () => ['Er is een nieuwe app', `Versie ${app.naam}, ${mb(app.mb)}${st.k === 'vraag' ? ', en je zit niet op wifi' : ''}. Hij haalt zichzelf op en installeert meteen. Je gegevens blijven staan.`, 'Bijwerken', () => DOE.updateapp()],
    appklaar: () => ['De nieuwe app is binnen', 'De kaart sluit even als hij installeert. Open hem daarna gewoon weer. Je gegevens blijven staan.', 'Installeer', () => DOE.updateapp()],
  };
  const isApp = w => w === 'app' || w === 'appklaar', vandaag = w => (isApp(w) && app ? app.naam + ' ' : '') + dag(new Date()), nee = () => { const n = haal('updatenee', null); return n && typeof n === 'object' ? n : {}; };
  // wat er nu te vragen is, het belangrijkste eerst. In een nieuwe app zit de nieuwe kaart ook, dus die gaat voor een kaart die nog opgehaald moet worden
  const wat = () => st.k === 'appklaar' ? ['appklaar'] : LOOPT.includes(st.k) ? [] : [st.k === 'klaar' && 'klaar', app && 'app', st.k === 'vraag' && 'vraag'].filter(Boolean);
  async function zeg() {
    clearTimeout(straks); if (spoorAan()) rust.appklaar = 0; if (open || document.hidden) return;
    const nu = Date.now(), n = nee(), l = wat().filter(w => n[isApp(w) ? 'app' : w] !== vandaag(w)), w = l.find(w => !(rust[w] > nu)); if (!l.length) return;
    if (!w) { straks = setTimeout(zeg, Math.min(...l.map(w => rust[w])) - nu + 50); return; }
    if (spoorAan() || $('#begin') || bezet?.()) { straks = setTimeout(zeg, 10000); return; }
    const [kop, uitleg, ok, doe] = VRAAG[w](); open = w; const ja = await vraag(kop, uitleg, { ok, nee: 'Later' }), weg = open === 'weg'; open = ''; if (weg) return;
    if (ja) { rust[w] = Date.now() + UUR; return doe(); }
    bewaar('updatenee', { ...nee(), [isApp(w) ? 'app' : w]: vandaag(w) }); for (const q of ['klaar', 'app', 'vraag']) rust[q] = Date.now() + 10 * MIN; zeg(); // niet meteen de volgende vraag
  }

  // ---------- zoeken
  async function zoek(tik) {
    if (LOOPT.includes(st.k) || st.k === 'klaar' && !tik) return; zelf = !!tik; if (tik) wens = 'kaart';
    if (!navigator.onLine) { laatst = 0; if (tik) zet({ k: 'geennet' }); return; } laatst = Date.now(); // zonder internet telt niet: dan zoekt hij zodra het er weer is
    if (A) { if (tik) zet({ k: 'zoekt' }); stil = Date.now() + MIN; return A.zoekUpdate(false); }
    if (!sw) { if (tik) zet({ k: 'niets' }); return; }
    if (tik) zet({ k: 'zoekt' });
    try {
      const reg = await sw.getRegistration(); if (!reg) { if (tik) zet({ k: 'fout' }); return; }
      await reg.update(); const n = reg.installing || reg.waiting; await gemist(); if (st.k === 'klaar') return;
      if (!n) { if (st.k !== 'bezig') zet({ k: 'niets' }); return; }
      zet({ k: 'bezig' }); n.addEventListener('statechange', () => { if (n.state === 'redundant' && st.k === 'bezig') zet({ k: 'fout' }); });
    } catch { mislukt(); if (tik) zet(foutK()); }
  }
  const mislukt = () => { mis = true; laatst = Math.min(laatst, Date.now() - UUR + 10 * MIN); }; // over tien minuten nog eens, of zodra internet terug is
  window.appUpdate = s => {
    if (s.app) app = s.app; else if (s.k === 'niets') app = null; stil = 0; if (s.k === 'fout') { mislukt(); s = foutK(); }
    if (na && s.k !== 'bezig') { na = false; if (app) { setTimeout(() => A.haalApp(), 300); return zet({ k: 'app', eigen: true }); } }
    if (['app', 'appklaar', 'installeert'].includes(s.k)) zelf = true; // die komen alleen na een tik
    if (!zelf && MIS.includes(s.k) && st.k === 'rust') return; zet(s.k === 'niets' && !zelf ? { k: 'rust' } : s);
  };
  // de nieuwe service worker nam het over: vanaf de volgende keer laden is alles nieuw
  // niet alleen kijken of er al een was: een pagina die net voor de eerste overname laadde, heeft er geen en zou de volgende versie missen
  const ONS = 'pistekaart-schil-' + VERSIE.split(' ')[1], schillen = async () => { try { return (await caches.keys()).filter(k => k.startsWith('pistekaart-schil-')); } catch { return []; } };
  sw?.addEventListener('controllerchange', async () => { if (had || (await schillen()).some(k => k !== ONS)) zet({ k: 'klaar' }); had = true; });
  // op een trage telefoon was de overname er soms al voordat we hier luisterden. Dan is onze eigen schil weg en staat er een andere
  const gemist = async () => { if (!sw?.controller || st.k === 'klaar') return; const l = await schillen(); if (l.length && !l.includes(ONS) && st.k !== 'klaar') zet({ k: 'klaar' }); };
  // in een ander tabblad op Later getikt: dan hoeft hij hier ook niet meer
  addEventListener('storage', e => { if (open && open !== 'weg' && e.key === 'pk.updatenee' && nee()[isApp(open) ? 'app' : open] === vandaag(open)) { open = 'weg'; $('#vraag .nee')?.click(); } });
  // een pagina die dagen openstaat, of een app op het beginscherm die nooit opnieuw laadt, zoekt zelf: bij terugkomen en elk uur
  const tik = e => {
    if (document.hidden) return; if (e?.type === 'visibilitychange') rust.appklaar = Date.now() + 1500; // terug van een ander scherm: staat er nog een app klaar, dan nu vragen
    if (e?.type === 'online' && mis) { laatst = 0; rust.app = rust.vraag = 0; } if (Date.now() - laatst > UUR) zoek(); else gemist(); zeg();
  };
  document.addEventListener('visibilitychange', tik); addEventListener('pageshow', e => { if (e.persisted) tik(); }); addEventListener('online', tik); setInterval(tik, 180000);

  const DOE = {
    update: () => { if (st.k === 'klaar') herlaad(); else if (st.k === 'vraag') { zelf = true; wens = 'kaart'; zet({ k: 'bezig', eigen: true }); A.zoekUpdate(true); } else if (st.k === 'appklaar') DOE.updateapp(); else zoek(true); },
    updateapp: () => {
      if (spoorAan()) return melding('Mijn dag loopt. Stop die eerst, dan kan de app bijwerken.'); if (['app', 'installeert'].includes(st.k)) return; zelf = true; wens = 'app';
      if (st.k === 'bezig') { na = true; return melding('Eerst komt de nieuwe kaart binnen, daarna de app.', '', null, 6000); }
      na = stil > Date.now(); zet({ k: 'app', eigen: true, heb: st.k === 'appklaar' }); if (!na) A.haalApp();
    },
  };
  return { DOE, rij, gestart: () => { A?.gestart(); if (A) setTimeout(() => zoek(), 4000); else for (const s of [0, 10, 40]) setTimeout(gemist, s * 1000); }, mislukt: () => A?.mislukt(), sluitZo: () => st.k === 'installeert' };
}
