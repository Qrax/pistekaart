// Meldingen op je telefoon als de kaart dicht is (Web Push). De server stuurt ze (server/werker.js), de service worker toont ze (bouw/sw_melding.js), en hier staat het aan- en uitzetten.
// In de Android-app bestaat Web Push niet: daar komen een nieuwe afspraak en een harde val binnen terwijl Mijn dag loopt (Spoor.java).
import { GROEP, APP } from './config.js';
import { bewaar, haal } from './hulp.js';
import * as groep from './groep.js';

const { G } = groep, UUR = 3600e3, sw = APP ? null : globalThis.navigator?.serviceWorker, ua = globalThis.navigator?.userAgent || '', LINK = /^#(afspraak|nood|tel)=[a-z0-9]{1,24}$/;
const IOS = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && globalThis.navigator?.maxTouchPoints > 1, los = () => !!globalThis.matchMedia?.('(display-mode: standalone)').matches || !!globalThis.navigator?.standalone;
const heeft = () => !!sw && 'PushManager' in globalThis && 'Notification' in globalThis, mag = () => heeft() ? Notification.permission : 'denied';
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), bytes = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

// ---------- kan de server het? Zijn openbare sleutel staat in /versie. Zonder die sleutel, of bij een oudere server, laat de kaart er niets van zien
export const kanServer = () => !!haal('pushsleutel', null)?.k;
let gevraagd = 0; async function vraagSleutel() { // niet via vraagServer: een oude server zegt hier 401, en daar zou de kaart je op uitloggen
  const s = haal('pushsleutel', null); if (!G.sleutel || !navigator.onLine || s && Math.abs(Date.now() - s.t) < 12 * UUR || Math.abs(Date.now() - gevraagd) < 60e3) return; gevraagd = Date.now();
  try { const r = await fetch(GROEP + '/versie', { cache: 'no-store', signal: AbortSignal.timeout?.(12000) }); if (r.status >= 500) return; const k = r.ok ? (await r.json()).push : null; bewaar('pushsleutel', { k: typeof k === 'string' && /^[\w-]{87}$/.test(k) ? k : null, t: Date.now() }); if (!s || s.k !== haal('pushsleutel', null)?.k) teken(); } catch { /* later nog eens */ }
}

// ---------- wie wil ze: per persoon, want op een telefoon kan een ander inloggen of een andere groep openstaan
const lijst = () => haal('meldaan', []), wil = () => !!G.ik && lijst().includes(G.ik.id), zetWil = aan => bewaar('meldaan', [...lijst().filter(i => i !== G.ik.id), ...(aan ? [G.ik.id] : [])]);
// app: de Android-app; niets: kan hier niet; beginscherm: iPhone in de browser; geweigerd: de browser mag niet; ja: het kan
export const staanAan = () => hoe() === 'ja' && wil() && mag() === 'granted';
export function hoe() {
  if (APP) return 'app'; if (!kanServer()) return 'niets';
  if (IOS && !los() && !('PushManager' in globalThis)) { const v = /OS (\d+)[_.](\d+)/.exec(ua) || /Version\/(\d+)\.(\d+)/.exec(ua); return v && v[1] * 100 + +v[2] < 1604 ? 'niets' : 'beginscherm'; }
  return !heeft() ? 'niets' : mag() === 'denied' ? 'geweigerd' : 'ja';
}

// ---------- het abonnement gelijk houden met wat er hoort te zijn. 'push' = wat de server van deze telefoon weet
let teken = () => {}, fout = '', loopt = null, weer = false, was = '', keek = 0, begonnen = false;
const hoort = () => !!G.sleutel && !G.wacht && !haal('kopienog', null) && wil() && kanServer() && mag() === 'granted';
export function sync(nu) {
  if (!heeft()) return Promise.resolve(); vraagSleutel(); const merk = [G.sleutel, hoort(), haal('pushsleutel', null)?.k].join(); if (nu !== true && merk === was && Math.abs(Date.now() - keek) < (fout ? 60e3 : 600e3)) { opruimen().catch(() => {}); return loopt || Promise.resolve(); } was = merk; keek = Date.now();
  if (loopt) { weer = true; return loopt; } return loopt = (async () => { do { weer = false; try { await gelijk(); } catch (e) { fout ||= 'nu'; console.warn('meldingen', e); } } while (weer); })().finally(() => { loopt = null; });
}
async function gelijk() {
  const had = haal('push', null); let reg = await sw.getRegistration(); if (!hoort()) { fout = ''; if (had || !begonnen && mag() === 'granted' && await reg?.pushManager.getSubscription()) await weg(reg, had || { ik: 0 }); begonnen = true; return; }
  const { sleutel } = G, ik = G.ik.id, k = haal('pushsleutel', null).k; fout = 'nu'; if (had && had.ik !== ik) await weg(reg, had); // van een ander, of van je andere groep: eerst helemaal los
  reg ||= await sw.register('sw.js'); if (!reg.active) await Promise.race([sw.ready, new Promise((_, nee) => setTimeout(nee, 30000, new Error('de service worker staat er nog niet op')))]);
  let s = await reg.pushManager.getSubscription(); if (s && s.options?.applicationServerKey && b64(s.options.applicationServerKey) !== k) { await s.unsubscribe(); s = null; } s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(k) });
  if (G.sleutel !== sleutel || !hoort()) { weer = true; bewaar('push', { ik, url: s.endpoint, k, t: 0 }); return; } // intussen uitgelogd of gewisseld: de volgende ronde ruimt op
  if (had?.ik === ik && had.url === s.endpoint && had.k === k && Math.abs(Date.now() - had.t) < 20 * UUR) { fout = ''; return opruimen(); }
  bewaar('push', { ik, url: s.endpoint, k, t: 0 }); try { await groep.vraagServer('PUT', '/push', { url: s.endpoint, p: b64(s.getKey('p256dh')), a: b64(s.getKey('auth')) }); } catch (e) { if (e.code === 400) fout = 'dienst'; if (e.code === 404) bewaar('pushsleutel', null); if (e.code === 403) { fout = ''; return; } throw e; } if (G.sleutel === sleutel) bewaar('push', { ik, url: s.endpoint, k, t: Date.now() }); fout = '';
}
// eerst op de telefoon zelf, want dat werkt ook zonder internet: daarna kan de pushdienst hier niets meer afgeven. De server hoort het zodra het kan
async function weg(reg, had) {
  if (!had.weg) { const s = await reg?.pushManager.getSubscription(); if (s) await s.unsubscribe(); await opruimen(reg); bewaar('push', had = { ik: had.ik, weg: 1 }); }
  const sl = G.sleutel && G.ik?.id === had.ik ? G.sleutel : groep.anders().find(q => q.ik.id === had.ik)?.sleutel; if (sl) { const r = await fetch(GROEP + '/push', { method: 'DELETE', headers: { authorization: 'Bearer ' + sl }, signal: AbortSignal.timeout?.(12000) }); if (r.status >= 500) throw new Error('antwoord ' + r.status); }
  bewaar('push', null); const mijn = [G.ik, ...groep.anders().map(q => q.ik)].filter(Boolean).map(i => i.id); bewaar('meldaan', lijst().filter(i => mijn.includes(i))); // uitgelogd is ook hier weer uit
}
// wat er nog in de balk van de telefoon staat weghalen: de kaart staat nu open en laat het zelf zien
async function opruimen(reg) { if (document.hidden && !reg || !haal('push', null)) return; for (const n of await (reg || await sw.getRegistration())?.getNotifications?.() || []) n.close(); }

// ---------- berichten van de service worker
// er kwam een melding binnen terwijl de kaart in beeld is: haal de stand op en laat het zelf zien. Alleen als dat echt lukt zeggen we ja
async function zelf(m) { if (document.hidden || !G.sleutel || m.w !== G.ik?.id) return false; for (let i = 0; i < 2; i++) if (await groep.ververs() && G.stand?.nu >= m.n && !document.hidden) return true; return false; }
sw?.addEventListener('message', async e => {
  const { open, melding } = e.data || {}; if (LINK.test(open)) { history.replaceState(history.state, '', location.pathname + location.search); location.hash = open; } // een tik op een melding: js/samen.js en js/valscherm.js openen de link
  if (melding) { const ja = await zelf(melding).catch(() => false); e.ports[0]?.postMessage(ja); }
}); sw?.startMessages?.();
// wat je in de Android-app al zag, hoeft daar niet ook nog als melding te komen
let zagBij; const appZag = () => { zagBij = G.sleutel; const l = haal('afgezien', {})[G.ik?.id]; if (Array.isArray(l)) window.PistekaartApp.afGezien?.(l.join()); };
if (APP) { globalThis.addEventListener('pkbewaar', e => { if (e.detail === 'afgezien') appZag(); }); appZag(); vraagSleutel(); G.naar.push(() => { vraagSleutel(); if (zagBij !== G.sleutel) appZag(); }); } else if (heeft()) { G.naar.push(() => { sync(); }); document.addEventListener('visibilitychange', () => document.hidden || sync()); globalThis.addEventListener('online', () => sync(true)); setTimeout(sync, 3000); } else G.naar.push(vraagSleutel);

// ---------- het scherm
const UIT = 'Je telefoon trilt, ook als de kaart dicht is: bij een nieuwe afspraak, een antwoord op die van jou, een afspraak die niet doorgaat, een harde val, of als een ander met jouw naam inlogt';
const terug = () => IOS ? 'Ga op je iPhone naar Instellingen, dan Berichtgeving, kies Pistekaart en zet Sta berichtgeving toe aan.' : /Android/.test(ua) ? los() ? 'Hou het icoon van de kaart op je beginscherm ingedrukt, tik op App-info en dan op Meldingen, en zet ze daar aan.' : 'Tik naast het adres op het icoontje, dan op Rechten, en zet Meldingen daar aan.' : 'Klik naast het adres op het icoontje en sta meldingen daar toe.';
export function maakMeldingen({ tip, schakel, melding, bladOp, toonGroep }) {
  let bij = null; teken = () => { if (bladOp() === 'groep') toonGroep(true); };
  // voor het blad van de groep; leeg als het hier niet kan
  function blok() { const b = inhoud(); return b && `<div id="meldblok">${b}</div>`; }
  function inhoud() {
    const h = hoe(), k = '<h3 class="kopje">Wat jij hoort</h3>'; if (h === 'niets') return '';
    if (h === 'app') { const A = window.PistekaartApp, nieuw = !!A.afGezien, aan = !!A.spoorAan?.() && G.deel; return `${k}<p class="bij na">${nieuw ? 'Je telefoon trilt bij een nieuwe afspraak of een harde val' : 'Je telefoon trilt bij een harde val van een ander'}, maar alleen zolang Mijn dag loopt en je je plek deelt. Het kan een paar minuten duren. ${aan ? 'Dat is nu zo.' : 'Dat is nu niet zo, dus je ziet het pas als je de kaart opent.'}${nieuw ? '' : ' Voor nieuwe afspraken heb je eerst de nieuwste app nodig. Die vind je bij Meer, de drie puntjes op de kaart.'}</p>`; }
    if (h === 'beginscherm') return k + tip('<b>Meldingen kunnen op een iPhone alleen vanaf je beginscherm.</b> Tik in Safari op het deelknopje en kies Zet op beginscherm. Open de kaart daar, kies je naam nog een keer en zet Meldingen aan bij Groep. Vraagt de kaart hier daarna of jij dat bent, zeg dan ja.', 'kalm', 'bel');
    const aan = h === 'ja' && wil() && (mag() === 'granted' || bezig); return `${k}<div class="groep">${schakel('meldaan', aan, 'Meldingen', { uitleg: UIT })}</div>` + (h === 'geweigerd' ? tip(`Je browser houdt meldingen van deze kaart nu tegen. ${terug()} Kom daarna hier terug.`, 'kalm', 'bel')
      : !aan ? '' : G.wacht ? tip('Ze gaan aan zodra je op je andere telefoon hebt gezegd dat jij dit bent.', 'kalm', 'klok') : fout === 'dienst' ? tip('Deze browser gebruikt een pushdienst die de kaart niet kent, dus hier komt niets binnen. In Chrome, Edge, Firefox of Safari werkt het wel.', '', 'let') : fout && !loopt ? tip('Het aanzetten is nog niet gelukt. De kaart probeert het vanzelf nog eens zolang hij openstaat.', '', 'let')
        : `<p class="bij na">${groep.anders().length ? 'Je hoort alleen iets van de groep die je nu open hebt. ' : ''}Staat je telefoon op Niet storen, dan trilt hij niet.</p>`);
  }
  let bezig = false; async function zet(aan) {
    if (!aan) { zetWil(false); teken(); await sync(true); return teken(); } if (hoe() !== 'ja') return teken();
    bezig = true; let p = 'default'; try { p = await Notification.requestPermission(); } catch { /* dan blijft het uit */ } bezig = false; // als eerste in de tik, anders laat Safari de vraag niet zien
    if (p !== 'granted') { if (bladOp() === 'afspraak') melding(p === 'denied' ? 'Meldingen staan uit. Bij Groep staat hoe je ze alsnog aanzet.' : 'Meldingen staan nog uit. Je zet ze aan bij Groep.', null, null, 9000); else if (p !== 'denied') melding('Meldingen staan nog uit. Tik nog eens als je ze wilt.', null, null, 8000); return teken(); }
    zetWil(true); const r = sync(true); teken(); await r; teken(); if (!fout && !G.wacht && wil()) melding('Meldingen staan aan.');
  }
  // een keer, bij je eerste afspraak of je eerste Ik kom: een rustig voorstel op dat blad
  const kan = () => hoe() === 'ja' && !wil();
  return {
    blok, vraagBij: id => { if (kan() && !haal('meldvraag', false)) { bewaar('meldvraag', true); bij = id; } }, klaar: () => { bij = null; },
    voorstel: id => bij === id && kan() ? `${tip('<b>Wil je horen of het doorgaat?</b> Met meldingen trilt je telefoon, ook als de kaart dicht is.', 'kalm', 'bel')}<div class="kn twee"><button class="k" data-do="meldhier">Zet ze aan</button><button class="k" data-do="meldniet">Nu niet</button></div>` : '',
    verstuurd: () => kanServer() ? 'Verstuurd. Wie meldingen aan heeft hoort het nu, de rest ziet hem zodra de kaart opengaat.' : 'Verstuurd. De anderen zien hem zodra ze de kaart openen.',
    DOE: { meldaan: () => zet(!(wil() && mag() === 'granted')) },
    hier: { meldhier: async na => { await zet(true); bij = null; na(); }, meldniet: na => { bij = null; na(); melding('Goed. Je zet ze later aan bij Groep.'); } },
  };
}
