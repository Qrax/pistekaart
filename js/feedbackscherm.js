// Het blad Feedback: zeg wat er niet werkt, wat je mist of wat je wilt weten. Daaronder wat je eerder stuurde, en wat ermee gebeurt. Wie de kaart maakt krijgt er de lijst met alles bij.
// Onder het veld staat precies wat er meegaat. Het versturen zelf staat in js/feedback.js. Alles wat iemand typte gaat door esc().
// Er kan een plaatje bij: aanwijzen in de app zelf (js/aanwijs.js maakt het plaatje), of een foto van je telefoon. Je ziet het altijd eerst groot genoeg om te kijken wat erop staat. Bewaren en verkleinen: js/fbbeeld.js.
import { APP } from './config.js';
import { VERSIE } from './pakket.js';
import { esc, bewaar, haal, klok } from './hulp.js';
import { icoon } from './iconen.js';
import { G } from './groep.js';
import { Plaat, uitBestand, alsBeeld } from './fbbeeld.js';
import { maakAanwijs } from './aanwijs.js';
import { SOORT, STAND, VOORJOU, LANG, soortNaam, aan, toestel, rij as wachtrij, erbij, eraf, vraag as server, stuur, blijfSturen, bijElkaar, wanneer, alsTekst } from './feedback.js';

// ---------- welk scherm had iemand open? app.js zegt hier welk blad er opengaat en welk er dichtging. Bladen over de app zelf tellen niet, want daar kom je langs op weg hierheen
const NAAM = { dag: 'Mijn dag', dagen: 'Alle dagen', reis: 'Je reis', eten: 'Eten', filter: 'Kaartlagen', open: 'Nu open', route: 'Route', plan: 'Je plan', plannen: 'Plannen', skidag: 'Plan mijn dag', wens: 'Een piste zoeken', sneeuw: 'Sneeuw en weer', weer: 'Weer', vandaag: 'Vandaag', jacht: 'Jouw pistes', jachtst: 'Jouw pistes', sterren: 'Sterren', rondjes: 'Beste rondjes', rondje: 'Beste rondjes', invoer: 'Dag uit een andere app', groep: 'Groep', lid: 'Groep', groepnamen: 'Groep', groepwelkom: 'Groep', groepbeheer: 'Groep', groepsdag: 'Dag van de groep', afspraak: 'Afspreken', afspreken: 'Afspreken', afplek: 'Afspreken', vallen: 'Vallen', valbij: 'Vallen', noodklaar: 'Alarm na een val', fotos: 'Foto\'s', fotogroep: 'Foto\'s', fotoin: 'Foto\'s', fotoklok: 'Foto\'s', buslijnen: 'Bustijden', buslijn: 'Bustijden', bushalte: 'Bustijden', cam: 'Webcams', praat: 'Praten met de kaart', gebieden: 'Skigebied', instellingen: 'Instellingen', deeldag: 'Delen', deelgroep: 'Delen', deelreis: 'Delen', deeljacht: 'Delen' }, LANGS = ['feedback', 'feedbacklijst', 'meer', 'helpdesk', 'harry', 'nieuw', 'over'], LANGNAAM = { meer: 'Meer', helpdesk: 'Helpdesk', harry: 'Handige Harry', nieuw: 'Wat is nieuw', over: 'Over deze kaart' };
// zo gaat een blad weer open als je er iets op wilt aanwijzen
const HEROPEN = { dag: 'dag', dagen: 'dagen', eten: 'tab:eten', open: 'tab:open', route: 'tab:route', filter: 'filter', plan: 'rt:plan', plannen: 'rt:plan', skidag: 'skidag', wens: 'wensblad', sneeuw: 'weer', weer: 'weer', vandaag: 'vandaag', druk: 'drukte', jacht: 'jacht', sterren: 'sterren', rondjes: 'rondjes', reis: 'reis', groep: 'groep', fotos: 'fotos', buslijnen: 'buslijnen', gebieden: 'gebieden', instellingen: 'instellingen' };
const VASTE = ['Kaart', 'Vandaag', 'Route', 'Plannen', 'Mijn dag', 'Nu open', 'Eten', 'Weer', 'Zoeken', 'Groep', 'Webcams', 'Bustijden', 'Kijken met een pijl', 'Meldingen', 'Helpdesk', 'Instellingen', 'Iets anders'];
let zag = null; export function blad(van, naar) { if (van && van === zag?.id) { zag.t = Date.now(); zag.dicht = !naar; } if (naar && naar !== van && !LANGS.includes(naar)) zag = { id: naar, t: Date.now() }; }
export const feedbackRij = () => `<button class="rij pijl" data-do="feedback"><span class="bord vk" style="--k:#5e5ce6">${icoon('praatje')}</span><span class="m"><b>Feedback geven</b><small>Werkt iets niet, of heb je een idee?</small></span></button>`;

export function maakFeedback({ $, D, S, toon, tabAan, seg, melding, vraag, deel, geef, hoor, bladOp, doe, naamPiste, map, sluit, geschiedenis }) {
  const wijzer = maakAanwijs({ map, D, S, bladOp, naamPiste, geschiedenis });
  const klad = () => haal('feedbackklad', {}); let k = null, net_ = '', lijst = null, filter = '', los = new Set(), bezig = false, mijn = haal('feedbackmijn', null), weg = new Set();
  const ik = () => G.sleutel && G.ik || null, mijnNu = () => mijn && ik() && mijn.ik === ik().id ? mijn : null, app = () => { try { return APP ? window.PistekaartApp?.versie?.() || 1 : 0; } catch { return 1; } };
  const telefoon = () => toestel(navigator.userAgent, { app: app(), los: matchMedia('(display-mode: standalone)').matches || !!navigator.standalone, raak: navigator.maxTouchPoints });
  // een piste, lift of eetplek die je open had staat erbij: "deze klopt niet" zegt anders niets. Een punt dat je zelf koos, of Thuis, nooit
  const waar = () => !zag || bladOp() !== zag.id && Date.now() - zag.t > 180e3 ? 'Kaart' : waarVan(zag.id);
  function waarVan(id) {
    const m = /^([plq])(\d+)$/.exec(id || ''); if (!m) return NAAM[id] || LANGNAAM[id] || 'Kaart';
    const n = m[1] === 'p' ? D.pd?.pistes[+m[2]] && naamPiste(D.pd.pistes[+m[2]]) : m[1] === 'l' ? D.liften?.[+m[2]]?.naam : D.plekken?.[+m[2]]?.n; return `${{ p: 'Piste', l: 'Lift', q: 'Plek' }[m[1]]}${n ? ' ' + n : ''}`.slice(0, 60);
  }
  const VRAAG = { fout: 'Wat deed je, en wat ging er mis?', idee: 'Wat zou je willen?', vraag: 'Wat wil je weten?' };

  // ---------- schrijven
  function toonFeedback() {
    const van = { harry: 'Handige Harry', meer: 'Meer', helpdesk: 'Helpdesk', over: 'Over deze kaart' }[bladOp()], b = bladOp(); if (van) S.terug = { naam: van, doe: () => doe(b) };
    wijzer.weg(); if (terugMet) terugMet = false; else if (bladOp() !== 'feedback' || !k) { const q = klad(); laatLos(); k = { soort: SOORT.some(s => s[0] === q.soort) ? q.soort : 'fout', tekst: typeof q.tekst === 'string' ? q.tekst : '', onderdeel: typeof q.onderdeel === 'string' ? q.onderdeel.slice(0, 80) : '', scherm: waar() }; net_ = ''; if (q.beeld) haalKlad(k, q); }
    if (S.feedbackTekst) { k.tekst = String(S.feedbackTekst).slice(0, LANG); k.soort = SOORT.some(s => s[0] === S.feedbackSoort) ? S.feedbackSoort : 'vraag'; if (van === 'Helpdesk') k.scherm = 'Helpdesk'; } S.feedbackTekst = S.feedbackSoort = null; teken(); haalMijn(); if (aan()) stuur();
  }
  function vorm() {
    const w = ik(), l = [...new Set([k.scherm, ...VASTE])], mic = hoor();
    return `<p class="bij na">Schrijf het zoals je het zou appen. Alles wordt gelezen.</p>${seg(SOORT.map(([s, n]) => ['fbsoort:' + s, n, k.soort === s]))}
      <div class="fb-veld${mic ? ' met-mic' : ''}"><textarea id="fbtekst" rows="4" maxlength="${LANG}" aria-label="Je feedback" placeholder="${VRAAG[k.soort]}">${esc(k.tekst)}</textarea>${mic ? `<button data-do="fbmic" aria-label="Inspreken">${icoon('mic')}</button>` : ''}<small id="fbtel" aria-live="polite"></small></div>
      <div id="fbbeeld">${beeldBlok()}</div>
      <div class="kn"><button class="k hoofd" id="fbstuur" data-do="fbstuur" disabled>Verstuur</button></div>
      <h3 class="kopje">Dit gaat mee</h3><div class="groep"><label class="rij stil kaal fb-over"><span class="m"><b>Gaat over</b></span><select id="fbscherm" aria-label="Waar gaat het over">${l.map(n => `<option${n === k.scherm ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <div id="fbmee">${mee()}</div><div class="rij stil kaal"><span class="m"><b>${esc(telefoon())}</b><small>Versie ${esc(VERSIE)}</small></span></div><div class="rij stil kaal"><span class="m"><b>${w ? 'Je naam: ' + esc(w.naam) : 'Zonder naam'}</b><small>${w ? 'Zo weten we wie we iets kunnen vragen' : 'Log in bij je groep, dan zie je hier wat ermee gebeurt'}</small></span></div></div>
      <p class="bij na"><span id="fbnooit">${nooit()}</span>${aan() ? '' : ' Versturen gaat nu nog met een berichtje: je kiest zelf naar wie.'}</p>`;
  }
  const mee = () => k.plaat || k.onderdeel ? `<div class="rij stil kaal"><span class="m"><b>${k.plaat ? 'Het plaatje hierboven' : 'Wat je aanwees'}</b><small>${[k.plaat && k.onderdeel && 'En wat je aanwees', k.plaat ? maatB(k.plaat) : esc(k.onderdeel)].filter(Boolean).join(', ')}</small></span></div>` : '';
  const nooit = () => k.plaat && !k.plaat.eigen ? 'Wij sturen nooit je plek, je thuis of je route mee. Wat op je foto staat gaat wel mee.' : 'Nooit je plek, je thuis of je route.';

  // ---------- een plaatje erbij: zelf aanwijzen, of een foto
  const magBeeld = () => !aan() || !!ik(); let terugMet = false, url = null, kiest = false; // zonder inlog neemt de server geen plaatjes aan
  const laatLos = () => { if (url) URL.revokeObjectURL(url); url = null; }, adres = () => url ||= URL.createObjectURL(new Blob([k.plaat.b], { type: 'image/jpeg' })), maatB = p => `${Math.max(1, Math.round(p.b.length / 1000))} kB`;
  async function haalKlad(bij, q) { const p = await Plaat.haal('klad'); if (!p || k !== bij || bij.plaat) return; bij.plaat = { ...p, zegt: typeof q.zegt === 'string' ? q.zegt : '' }; tekenBeeld(); }
  function beeldBlok() {
    const p = k.plaat, heeft = p || k.onderdeel, zegt = p ? p.eigen ? `Jouw plek, Thuis, je route en je groep staan er niet op.${p.zegt ? ' ' + p.zegt : ''}` : 'Kijk zelf even of er niets op staat wat je niet wilt delen, zoals je thuis of waar iemand is.' : '';
    return `<div class="kn twee fb-twee"><button class="k" data-do="fbwijs">${icoon('wijs')}${k.onderdeel ? 'Wijs opnieuw' : 'Wijs het aan'}</button>${magBeeld() ? `<button class="k" data-do="fbfoto"${kiest ? ' disabled' : ''}>${icoon('beeld')}${kiest ? 'Even wachten' : p && !p.eigen ? 'Andere foto' : 'Foto erbij'}</button>` : ''}</div>
      ${magBeeld() ? '' : '<p class="bij na">Een plaatje erbij kan als je in je groep bent ingelogd.</p>'}
      ${heeft ? `<div class="groep fb-b${p ? '' : ' kaal'}">${p ? `<button data-do="fbgroot" aria-label="Bekijk het plaatje groot"><img src="${adres()}" alt="${p.eigen ? 'Het scherm dat je aanwees' : 'De foto die je koos'}" width="${p.w}" height="${p.h}"></button>` : ''}<div>${k.onderdeel ? `<small>Je wees aan</small><b>${esc(k.onderdeel)}</b>` : '<b>Je foto</b>'}${zegt ? `<p>${esc(zegt)}</p>` : ''}<button class="k" data-do="fbbeeldweg">Haal weg</button></div></div>` : ''}`;
  }
  const tekenBeeld = () => { const e = $('#fbbeeld'); if (bladOp() !== 'feedback' || !e) return; e.innerHTML = beeldBlok(); const n = $('#fbnooit'); if (n) n.textContent = nooit(); const m = $('#fbmee'); if (m) m.innerHTML = mee(); };
  async function zetPlaat(p) { laatLos(); k.plaat = p; const m = k; if (p) { if (!await Plaat.zet('klad', p) && k === m) k.los = true; } else await Plaat.weg('klad'); }
  function wijsAan() {
    const t = $('#fbtekst'); if (t) k.tekst = t.value; clearTimeout(kladT); zetKlad(); const m = k, h = zag && !zag.dicht && Date.now() - zag.t < 180e3 ? /^[plq]\d+$/.test(zag.id) ? `open:${zag.id[0]}:${zag.id.slice(1)}` : HEROPEN[zag.id] : null;
    terugMet = true; sluit(); if (h) doe(h); wijzer.start(r => { // het blad gaat weg, en je ziet weer wat je open had
      k = m; if (r) { k.scherm = r.zoeker ? 'Zoeken' : r.blad ? waarVan(r.blad) : 'Kaart'; k.onderdeel = r.onderdeel.slice(0, 80); const zegt = [r.grijs && 'De tekst van dit scherm is grijs gemaakt, want daar kan je plek in staan.', r.zonderKaart && 'De kaart is weggelaten.', r.volgde && 'De kaart volgde jou, dus in het midden is waar je was. Wil je dat niet, haal het dan weg.', r.zonderRond && 'Er staat geen rondje op, want dan zie je waar die stip was.', r.plaat && r.echt === false && 'Dit is een schets: je telefoon kan het scherm niet precies natekenen.'].filter(Boolean).join(' ');
        if (r.plaat && magBeeld()) { zetPlaat({ ...r.plaat, zegt }); } else { zetPlaat(null); if (!r.plaat) melding('Het plaatje lukte niet. Wat je aanwees staat er wel bij.'); } }
      terugMet = true; toonFeedback(); zetKlad(); if (r) requestAnimationFrame(() => { const e = $('#fbstuur'), b = $('#balk'); if (e) $('#inhoud').scrollTop += Math.max(0, e.getBoundingClientRect().bottom + 14 - (b?.offsetHeight ? b.getBoundingClientRect().top : innerHeight)); }); });
  }
  function kiesFoto() {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true }), m = k; document.body.append(i); i.oncancel = () => i.remove(); // in de pagina hangen, anders ruimt Safari hem soms op voor je gekozen hebt
    i.onchange = async () => { const f = i.files[0]; i.remove(); if (!f) return; kiest = true; tekenBeeld(); try { const p = await uitBestand(f); if (k !== m) return; await zetPlaat({ ...p, eigen: false }); zetKlad(); } catch (e) { melding(e.message === 'groot' ? 'Deze foto is te groot om mee te sturen. Kies een andere.' : 'Deze foto kan je telefoon niet openen. Kies een andere, of maak er een schermafdruk van.'); } finally { kiest = false; tekenBeeld(); } }; i.click();
  }
  function groot(src = adres(), alt = 'Je plaatje') { // het hele scherm, om te kijken wat er precies op staat
    $('#fbkijk')?.remove(); const e = document.createElement('div'), van = document.activeElement; e.id = 'fbkijk'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', alt); e.innerHTML = `<button aria-label="Sluiten">${icoon('sluit')}</button><img src="${src}" alt="${alt}">`;
    const stop = () => { e.remove(); S.fbwijs = null; removeEventListener('keydown', toets); van?.isConnected && van.focus({ preventScroll: true }); }, toets = q => { if (q.key === 'Escape') { q.stopPropagation(); stop(); } }; e.onclick = stop; addEventListener('keydown', toets); document.body.append(e); S.fbwijs = { stop, loop: false }; e.firstChild.focus({ preventScroll: true }); geschiedenis();
  }
  const dank = () => `<div class="leegte fb-dank" role="status" tabindex="-1">${icoon('vink')}<b>Dankjewel</b>${net_}</div><div class="kn">${nog_ ? `<button class="k hoofd" data-do="fbdeel">${icoon('deel')}Stuur ook het plaatje</button>` : ''}<button class="k" data-do="fbnog">Nog iets doorgeven</button></div>`;
  function teken() {
    tabAan('kaart'); toon(`<h2>Feedback</h2>${net_ ? dank() : vorm()}<div id="fbmijn">${mijnBlok()}</div>`, { id: 'feedback', vol: true }); const t = $('#fbtekst'); if (!t) { $('#inhoud').scrollTop = 0; return $('.fb-dank')?.focus({ preventScroll: true }); } // je stond bij de knop, het bedankje staat bovenaan
    t.oninput = tel; $('#fbscherm').onchange = e => { k.scherm = e.target.value; }; tel();
  }
  let kladT = 0; function tel() {
    const t = $('#fbtekst'); if (!t) return; k.tekst = t.value; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 340) + 'px'; const n = LANG - t.value.length; $('#fbtel').textContent = n < 150 ? `Nog ${n} ${n === 1 ? 'teken' : 'tekens'}` : ''; $('#fbstuur').disabled = !t.value.trim() || bezig;
    clearTimeout(kladT); kladT = setTimeout(zetKlad, 400); // per ongeluk dicht: wat je typte staat er nog
  }
  const zetKlad = () => { if (k) bewaar('feedbackklad', k.tekst.trim() || k.onderdeel || k.plaat ? { soort: k.soort, tekst: k.tekst, ...(k.onderdeel ? { onderdeel: k.onderdeel } : {}), ...(k.plaat ? { beeld: 1, ...(k.plaat.zegt ? { zegt: k.plaat.zegt } : {}) } : {}) } : {}); };
  async function verstuur() {
    const tekst = ($('#fbtekst')?.value || '').trim(); if (!tekst || bezig) return; const p = magBeeld() ? k.plaat : null, q = erbij({ soort: k.soort, tekst, scherm: k.scherm, ...(k.onderdeel ? { onderdeel: k.onderdeel } : {}), ...(p ? { beeld: 1 } : {}), versie: VERSIE, toestel: telefoon() });
    if (!q) return melding('De opslag van je telefoon is vol, dus dit is niet bewaard. Kopieer je tekst even.', null, null, 9000); clearTimeout(kladT); bewaar('feedbackklad', {}); const staat = p ? Plaat.zet(q.id, p) : Promise.resolve(true); staat.then(() => Plaat.weg('klad')); laatLos(); k = { ...k, tekst: '', onderdeel: '', plaat: null }; nog_ = null;
    if (!aan()) { // het deelmenu moet meteen open, anders vindt de browser dat je er niet om vroeg
      const f = p && !APP ? new File([p.b], beeldNaam(q), { type: 'image/jpeg' }) : null, samen = !!f && !!navigator.canShare?.({ files: [f] }); net_ = 'Kies in het menu naar wie het gaat. Het blijft ook hier op je telefoon staan.'; if (p && !samen) nog_ = { p, naam: beeldNaam(q) }; const w = samen ? navigator.share({ files: [f], text: alsBericht(q) }).catch(() => {}) : deel(alsBericht(q)); teken(); return w; }
    bezig = true; const b = $('#fbstuur'); if (b) { b.disabled = true; b.textContent = 'Versturen'; } const vast = await staat, r = await Promise.race([stuur(), new Promise(ok => setTimeout(ok, p ? 9000 : 5000, { reden: 'traag' }))]); let er = wachtrij().some(x => x.id === q.id); if (er && !r?.reden) { await stuur(); er = wachtrij().some(x => x.id === q.id); } /* er liep al een ronde toen je tikte: die kende deze nog niet */ bezig = false; const half = er && wachtrij().find(x => x.id === q.id)?.binnen;
    net_ = half ? `Je tekst is binnen. Het plaatje gaat vanzelf zodra het internet beter is.${vast ? '' : ' Laat de app even open: het plaatje kon niet op je telefoon bewaard worden.'}` : !er ? q.ik ? 'Het is binnen. Hieronder zie je wat ermee gebeurt.' : 'Het is binnen, zonder je naam.' : r?.reden === 'vol' ? 'Er kwam vandaag al veel binnen. Het staat op je telefoon en gaat later vanzelf.' : r?.reden === 'traag' ? 'Het internet is traag. Het staat op je telefoon en gaat vanzelf. Je hoeft niets meer te doen.' : 'Er is nu geen internet. Het staat op je telefoon en gaat vanzelf zodra het kan. Je hoeft niets meer te doen.';
    if (bladOp() === 'feedback') teken(); else melding(half ? 'Je feedback is binnen. Het plaatje gaat vanzelf.' : er ? 'Je feedback gaat vanzelf zodra er internet is.' : 'Je feedback is binnen. Dankjewel.'); if (!er) haalMijn(true);
  }
  let nog_ = null; const beeldNaam = q => `pistekaart-feedback-${q.id.slice(0, 6)}.jpg`; // nog_: het plaatje moet nog apart gedeeld worden, omdat het niet samen met de tekst kan
  const alsBericht = q => `Feedback op de pistekaart: ${soortNaam(q.soort).toLowerCase()}\n\n${q.tekst}\n\nGaat over: ${q.scherm}${q.onderdeel ? `\nAangewezen: ${q.onderdeel}` : ''}\n${q.toestel}, versie ${q.versie}`;
  async function inspreken() {
    const f = hoor(); if (!f) return; const t = await f('Zeg wat je wilt doorgeven', 'Bijvoorbeeld: de knop doet niets, of: ik wil graag'); const e = $('#fbtekst'); if (!t || !e) return;
    const voor = e.value.replace(/\s+$/, ''), z = !voor || /[.!?]$/.test(voor) ? t[0].toUpperCase() + t.slice(1) : t; e.value = (voor ? voor + ' ' : '') .concat(z).slice(0, LANG); tel(); e.scrollTop = e.scrollHeight; // een tweede keer praten komt erachter
  }

  // ---------- wat je eerder stuurde
  const stip = s => `<i class="fb-s s${s}"></i>`;
  function mijnBlok() {
    const w = wachtrij().reverse(), m = mijnNu(), er = new Set(w.map(q => q.id)), l = [...w.map(q => ({ ...q, op: q.mis ? 'Kwam niet aan' : q.binnen ? navigator.onLine ? 'Binnen, het plaatje komt nog' : 'Binnen, het plaatje wacht op internet' : !aan() ? 'Staat op je telefoon' : navigator.onLine ? 'Wacht om te versturen' : 'Wacht op internet' })), ...(m?.l || []).filter(q => !er.has(q.id) && !weg.has(q.id))];
    const baas = m?.beheer ? `<div class="groep"><button class="rij pijl" data-do="feedbacklijst"><span class="bord vk" style="--k:#2a9d4a">${icoon('open')}</span><span class="m"><b>Alle feedback</b><small>${m.nieuw ? `${m.nieuw} nieuw` : 'Niets nieuws'}</small></span></button></div>` : '';
    return baas + (l.length ? `<h3 class="kopje">Wat je stuurde</h3><div class="groep">${l.map(q => `<div class="rij stil kaal fb-r"><span class="m"><b>${esc(q.tekst)}</b><small>${soortNaam(q.soort)}, ${wanneer(q.t)}${q.beeld ? ', met plaatje' : ''}</small><small class="fb-st">${stip(q.op ? 'w' : q.stand)}${q.op || VOORJOU[q.stand] || VOORJOU[0]}</small></span><button class="zx" data-do="fbweg:${q.id}" aria-label="Haal weg"><span>${icoon('sluit')}</span></button></div>`).join('')}</div>` : '');
  }
  const versMijn = () => { const e = $('#fbmijn'), h = mijnBlok(); if (bladOp() === 'feedback' && e && e.innerHTML !== h) e.innerHTML = h; };
  let haaltT = 0; async function haalMijn(nu) {
    const w = ik(); if (!w || !aan() || !navigator.onLine || !nu && Date.now() - haaltT < 5000) return; haaltT = Date.now();
    try { const r = await server('GET', ''); if (ik()?.id !== w.id) return; mijn = { ik: w.id, l: (Array.isArray(r.mijn) ? r.mijn : []).slice(0, 50), beheer: !!r.beheer, nieuw: +r.nieuw || 0 }; weg.clear(); bewaar('feedbackmijn', mijn); versMijn(); } catch { /* geen net, of een telefoon die nog niet bevestigd is: dan zoals het was */ }
  }
  async function haalWeg(id) {
    if (!await vraag('Weghalen?', wachtrij().some(q => q.id === id && !q.binnen) ? 'Het is nog niet verstuurd en is dan echt weg.' : 'Dan is het ook van de server weg.', { ok: 'Haal weg', gevaar: true })) return; const w = wachtrij().find(q => q.id === id); if (w) { eraf(id); if (!w.binnen) return versMijn(); } // binnen: de tekst staat al op de server
    weg.add(id); versMijn(); try { await server('DELETE', '/' + id); if (mijn?.l) { mijn.l = mijn.l.filter(q => q.id !== id); bewaar('feedbackmijn', mijn); } } catch { weg.delete(id); versMijn(); melding('Weghalen lukte niet. Probeer het met internet nog eens.'); }
  }

  // ---------- de hele lijst, alleen voor wie de kaart maakt. Blijft niet op de telefoon staan
  async function toonLijst() {
    if (bladOp() === 'feedback') S.terug = { naam: 'Feedback', doe: () => { k = null; toonFeedback(); } }; tekenLijst(); if (!aan()) return;
    try { const r = await server('GET', '/alles'); lijst = { l: Array.isArray(r.lijst) ? r.lijst : [], t: Date.now() }; los.clear(); } catch (e) { if (bladOp() === 'feedbacklijst') melding(e.status === 403 || e.status === 401 ? e.j?.wacht ? 'Bevestig deze telefoon eerst op je andere telefoon.' : 'Deze lijst is alleen voor wie de kaart maakt.' : 'Ophalen lukte niet. Probeer het met internet nog eens.'); if (!lijst) lijst = { l: [], t: 0, mis: true }; }
    if (bladOp() === 'feedbacklijst') tekenLijst();
  }
  const groepen = () => { const l = lijst.l.filter(q => !filter || q.soort === filter), vast = l.filter(q => los.has(q.id)); return [...bijElkaar(l.filter(q => !los.has(q.id))), ...vast.map(q => [q])].sort((a, b) => b[0].t - a[0].t); };
  const openG = g => g.some(q => q.stand < 2), meta = q => esc([q.naam || 'Zonder naam', q.scherm, wanneer(q.t)].filter(Boolean).join(', '));
  const bijBeeld = q => `${q.onderdeel ? `<p class="fb-m"><b>Wees aan</b> ${esc(q.onderdeel)}</p>` : ''}${q.beeld ? `<button class="k fb-zie" data-do="fbzie:${q.id}">${icoon('beeld')}Bekijk het plaatje</button>` : ''}`;
  async function zie(id) { // komt pas van de server als je erop tikt, en blijft niet op deze telefoon
    if (!/^[a-z0-9]{16,24}$/.test(id)) return; melding('Even ophalen.'); try { const r = await server('GET', '/beeld/' + id, null, undefined, 45000), u = URL.createObjectURL(alsBeeld(r.b)); $('#melding').hidden = true; groot(u, 'Plaatje bij de melding'); setTimeout(() => URL.revokeObjectURL(u), 30000); } catch (e) { melding(e.status === 404 ? 'Dit plaatje is er niet meer.' : 'Ophalen lukte niet. Probeer het met internet nog eens.'); }
  }
  function kaartje(g) {
    const [q, ...r] = g, ids = g.map(x => x.id).join('.'), st = g.some(x => x.stand !== q.stand) && openG(g) ? g.find(x => x.stand < 2).stand : q.stand;
    return `<div class="groep fb-g"><p class="fb-t">${esc(q.tekst)}</p><p class="fb-m">${filter ? '' : `<b>${soortNaam(q.soort)}</b> `}${meta(q)}<br>${esc(q.toestel)}, versie ${esc(q.versie)}</p>${bijBeeld(q)}${r.length ? `<details><summary class="rij kort"><span class="m"><b>Nog ${r.length} die erop ${r.length > 1 ? 'lijken' : 'lijkt'}</b></span></summary>${r.map(x => `<p class="fb-t klein">${esc(x.tekst)}</p><p class="fb-m">${meta(x)}</p>${bijBeeld(x)}`).join('')}<button class="k" data-do="fblos:${ids}">Haal uit elkaar</button></details>` : ''}
      <div class="fb-k" role="group" aria-label="Stand">${STAND.map((n, i) => `<button class="opt" data-do="fbstand:${i}:${ids}" aria-pressed="${st === i}">${n}</button>`).join('')}</div></div>`;
  }
  function tekenLijst() {
    tabAan('kaart'); if (!lijst) return toon(`<h2>Alle feedback</h2><p class="bij na">Even ophalen.</p>`, { id: 'feedbacklijst', vol: true }); const dicht = $('#fbdicht')?.open, open = new Set([...document.querySelectorAll('.fb-g details[open] [data-do^="fblos"]')].map(e => e.dataset.do)), g = groepen(), a = g.filter(openG), z = g.filter(x => !openG(x)), n = s => lijst.l.filter(q => (!s || q.soort === s) && q.stand < 2).length;
    toon(`<h2>Alle feedback</h2><p class="bij na">${lijst.mis ? 'Niet opgehaald.' : `${n('') || 'Niets'} open, ${lijst.l.length} in totaal. Opgehaald om ${klok(new Date(lijst.t))}.`}</p>
      <div class="dagen" role="group" aria-label="Soort">${[['', 'Alles'], ...SOORT].map(([s, t]) => `<button class="opt" data-do="fbfilter:${s}" aria-pressed="${filter === s}">${t}${n(s) ? ` ${n(s)}` : ''}</button>`).join('')}</div>
      ${lijst.l.length ? `<div class="kn"><button class="k" data-do="fbkopie">${icoon('deel')}Kopieer alles</button></div>` : ''}
      ${a.map(kaartje).join('')}${!a.length && !lijst.mis ? `<div class="leegte">${icoon('vink')}<b>Alles is bekeken</b>Er staat hier niets open.</div>` : ''}${z.length ? `<details id="fbdicht"${dicht ? ' open' : ''}><summary class="rij fb-af"><span class="m"><b>Klaar of niet gedaan</b></span><span class="r cijfer">${z.length}</span></summary>${z.map(kaartje).join('')}</details>` : ''}`, { id: 'feedbacklijst', vol: true });
    document.querySelectorAll('.fb-g [data-do^="fblos"]').forEach(e => { if (open.has(e.dataset.do)) e.closest('details').open = true; });
  }
  async function zetStand(st, ids) {
    const l = new Set(ids.split('.')), was = new Map(); for (const q of lijst.l) if (l.has(q.id)) { was.set(q.id, q.stand); q.stand = +st; } tekenLijst();
    try { const w = [...l]; for (let i = 0; i < w.length; i += 100) await server('PATCH', '', { ids: w.slice(i, i + 100), stand: +st }); haaltT = 0; } catch { for (const q of lijst.l) if (was.has(q.id)) q.stand = was.get(q.id); if (bladOp() === 'feedbacklijst') tekenLijst(); melding('Dat is niet bewaard. Probeer het met internet nog eens.'); }
  }
  async function kopieer() { const l = lijst.l.filter(q => !filter || q.soort === filter), t = alsTekst(l); try { await navigator.clipboard.writeText(t); melding(`${l.length} ${l.length === 1 ? 'melding' : 'meldingen'} gekopieerd.`); } catch { deel(t); } } // in de Android-app mag kopiëren niet altijd: dan het deelmenu

  addEventListener('pkbewaar', e => { if (e.detail === 'feedbackrij') versMijn(); if (e.detail === 'feedbackweg') { versMijn(); haalMijn(true); } }); addEventListener('offline', versMijn); addEventListener('online', () => setTimeout(versMijn, 300)); blijfSturen();
  return { DOE: {
    feedback: toonFeedback, fbstuur: verstuur, fbmic: inspreken, fbwijs: wijsAan, fbfoto: kiesFoto, fbgroot: () => k?.plaat && groot(), fbzie: zie, fbbeeldweg: async () => { k.onderdeel = ''; await zetPlaat(null); zetKlad(); tekenBeeld(); document.querySelector('#fbbeeld [data-do]')?.focus({ preventScroll: true }); }, fbdeel: () => nog_ && geef(nog_.naam, new Blob([nog_.p.b], { type: 'image/jpeg' })),
    fbnog: () => { k = null; net_ = ''; nog_ = null; const s = $('#inhoud'); toonNieuw(); if (s) s.scrollTop = 0; }, fbweg: haalWeg,
    fbsoort: s => { k.soort = s; const g = document.querySelector('#blad [data-do^="fbsoort"]')?.parentElement, t = $('#fbtekst'); if (!g || !t) return; [...g.querySelectorAll('button')].forEach((b, i) => { const a = b.dataset.do === 'fbsoort:' + s; b.classList.toggle('aan', a); b.setAttribute('aria-current', a); if (a) g.querySelector('i').style.setProperty('--n', i); }); t.placeholder = VRAAG[s]; tel(); }, // niet opnieuw tekenen: dan is je toetsenbord weg
    feedbacklijst: toonLijst, fbfilter: (s = '') => { filter = s; tekenLijst(); }, fbstand: zetStand, fblos: ids => { ids.split('.').forEach(i => los.add(i)); tekenLijst(); }, fbkopie: kopieer,
  } };
  function toonNieuw() { laatLos(); k = { soort: 'fout', tekst: '', scherm: waar() }; teken(); }
}
// Wis mijn gegevens bij Groep: dan ook hier. Een telefoon zonder recht hierop, of een server zonder feedback, houdt dat niet tegen
export async function wisFeedback() { if (!aan() || !G.sleutel) return; try { await server('DELETE', ''); } catch (e) { if (!e.status || e.status >= 500 && !e.j?.uit) throw e; } bewaar('feedbackmijn', null); }
