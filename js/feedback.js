// Feedback: bewaren op je telefoon, versturen naar onze eigen Worker (server/hulp/feedback.js) zodra dat kan, en een lijst met meldingen ordenen. Geen scherm, dat is feedbackscherm.js.
// Mee gaan alleen de tekst, het scherm, wat je aanwees, de versie, het soort telefoon en het plaatje dat je er zelf bij deed. Wie je bent ziet de server aan je groep, en alleen als je was ingelogd toen je het schreef. Nooit je plek, thuis of route.
// Het plaatje gaat apart, na de tekst: op een slechte verbinding is je bericht dan al binnen. Het staat in js/fbbeeld.js; hier staat alleen beeld: 1 bij het bericht. binnen: 1 = de tekst is er al, alleen het plaatje nog niet.
import { HULP } from './config.js';
import { G, anders } from './groep.js';
import { bewaar, haal, norm, klok, dag, datum } from './hulp.js';
import { Plaat, alsBasis } from './fbbeeld.js';

export const SOORT = [['fout', 'Werkt niet'], ['idee', 'Idee'], ['vraag', 'Vraag']], STAND = ['Nieuw', 'Doen', 'Klaar', 'Niet'], VOORJOU = ['Verstuurd', 'Wordt aan gewerkt', 'Klaar', 'Gaat niet door'], LANG = 1000;
export const soortNaam = s => SOORT.find(q => q[0] === s)?.[1] || 'Vraag';
export const aan = () => !!HULP && !globalThis.DEMO_CODE; // staat het adres van de Worker erin?

// het soort telefoon, in woorden en zonder het precieze model
export function toestel(ua = '', { app = 0, los = false, raak = 0 } = {}) {
  const a = /Android (\d+)/.exec(ua), i = /(iPhone|iPad)/.exec(ua)?.[1] || (/Macintosh/.test(ua) && raak > 1 ? 'iPad' : ''), v = /OS (\d+)[_.](\d+)/.exec(ua) || /Version\/(\d+)\.(\d+)/.exec(ua), waar = a || /Android/.test(ua) ? `Android${a ? ' ' + a[1] : ''}` : i ? i + (v ? ` ${v[1]}.${v[2]}` : '') : 'Computer';
  const br = app ? `app ${app}` : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Edg/.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'browser'; return `${waar}, ${br}${los && !app ? ' vanaf beginscherm' : ''}`;
}
const nieuwId = () => [...crypto.getRandomValues(new Uint8Array(20))].map(b => (b % 36).toString(36)).join('');

// ---------- de wachtrij: wat nog niet bij de server is. Elk bericht houdt zijn eigen nummer, dus nog eens sturen telt bij de server een keer
export const rij = () => haal('feedbackrij', []).filter(q => q && q.id && typeof q.tekst === 'string');
export const erbij = q => { const n = { id: nieuwId(), t: Date.now(), ik: G.sleutel && G.ik?.id || 0, ...q }; return bewaar('feedbackrij', [...rij(), n]) ? n : null; };
export const eraf = id => { if (rij().some(q => q.id === id && q.beeld)) Plaat.weg(id); return bewaar('feedbackrij', rij().filter(q => q.id !== id)); };
const zet = (id, d) => bewaar('feedbackrij', rij().map(q => q.id === id ? { ...q, ...d } : q));

export async function vraag(m, pad, d, sleutel = G.sleutel, ms = 12000) {
  const c = new AbortController(), tm = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(HULP + '/feedback' + pad, { method: m, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: c.signal, headers: { ...(d ? { 'content-type': 'application/json' } : {}), ...(sleutel ? { authorization: 'Bearer ' + sleutel } : {}) }, body: d ? JSON.stringify(d) : undefined }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.fout || 'antwoord ' + r.status), { status: r.status, j }); return j;
  } finally { clearTimeout(tm); }
}
/* Alles wat wacht een voor een versturen. Geeft { weg: hoeveel er aankwamen, reden: waarom er nog iets staat } ('net', 'vol', 'uit') of null als er niets te doen was.
   Wie intussen is uitgelogd stuurt zonder naam; wie niet was ingelogd toen hij schreef ook, want dat stond er toen bij. */
const sleutelVan = q => q.ik && [G, ...anders()].find(g => g.ik?.id === q.ik)?.sleutel || null;
let loopt = null, straks = 0, keer = 0;
export const stuur = () => loopt ||= (async () => {
  if (!HULP) return { weg: 0, reden: 'uit' }; let weg = 0, reden = ''; clearTimeout(straks);
  for (const q of rij()) {
    if (q.mis || q.binnen) continue; if (!navigator.onLine) { reden = 'net'; break; }
    try { await vraag('POST', '', { id: q.id, soort: q.soort, tekst: q.tekst, scherm: q.scherm, onderdeel: q.onderdeel || '', versie: q.versie, toestel: q.toestel }, sleutelVan(q)); if (q.beeld && sleutelVan(q)) zet(q.id, { binnen: 1 }); else eraf(q.id); weg++; }
    catch (e) { if ([400, 413].includes(e.status)) { zet(q.id, { mis: 1 }); continue; } /* die komt er nooit door */ reden = e.status === 429 ? 'vol' : 'net'; break; }
  }
  // dan de plaatjes. Weigert de server er een voorgoed, of lukt het een week lang niet, dan blijft het bij de tekst
  for (const q of reden === 'net' ? [] : rij().filter(q => q.binnen)) {
    const p = await Plaat.haal(q.id); if (!p) { eraf(q.id); weg++; continue; } if (!navigator.onLine) { reden = 'net'; break; }
    try { await vraag('POST', '/beeld/' + q.id, { b: alsBasis(p.b) }, sleutelVan(q), 45000); eraf(q.id); weg++; }
    catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429 || Date.now() - q.t > 7 * 864e5) { eraf(q.id); weg++; continue; } reden = e.status === 429 ? 'vol' : 'net'; break; }
  }
  keer = reden ? keer + 1 : 0; if (reden) straks = setTimeout(() => { if (!document.hidden) stuur(); }, reden === 'vol' ? 36e5 : Math.min(6e5, 3e4 * 2 ** keer)); // boven op de berg zegt een telefoon vaak dat er internet is terwijl er niets doorkomt
  if (weg) globalThis.dispatchEvent?.(new CustomEvent('pkbewaar', { detail: 'feedbackweg' })); return weg || reden ? { weg, reden } : null;
})().finally(() => { loopt = null; });
export function blijfSturen() {
  const nu = () => { if (rij().some(q => !q.mis)) stuur(); }; addEventListener('online', nu); document.addEventListener('visibilitychange', () => { if (!document.hidden) nu(); }); setTimeout(nu, 6000); setTimeout(() => Plaat.ruim(['klad', ...rij().filter(q => q.beeld).map(q => q.id)]), 20000);
}

// ---------- een lijst ordenen: bijna gelijke meldingen bij elkaar, de nieuwste voorop
const NIKS = new Set('aan aangezien alle als app bij ben dan dat deze die dit doe doet door dus een eens ene erg even fijn gaat gewoon goed graag had heb hebben heeft het hier hoe ik iets is je jij kaart kan kun kunnen kunt leuk maar meer mee met mij misschien moet naar niet nog ook onder over piste pistekaart soms steeds the toch tot van veel vind voor waar waarom wat weer wel werkt wil worden wordt zijn zit zo zou'.split(' '));
const woorden = t => [...new Set(norm(t).split(' ').filter(w => w.length > 2 && !NIKS.has(w)).map(w => w.slice(0, 6)))];
const lijkt = (a, b) => { if (a.kaal === b.kaal) return true; const n = a.w.filter(x => b.w.includes(x)).length; return n > 1 && 2 * n / (a.w.length + b.w.length) >= .5; };
export function bijElkaar(l) {
  const uit = []; for (const q of [...l].sort((a, b) => b.t - a.t)) { const m = { q, kaal: norm(q.tekst), w: woorden(q.tekst) }, g = uit.find(g => g.some(x => lijkt(x, m))); if (g) g.push(m); else uit.push([m]); } return uit.map(g => g.map(m => m.q));
}
export const wanneer = (t, nu = Date.now()) => { const d = new Date(t); return dag(d) === dag(new Date(nu)) ? 'vandaag ' + klok(d) : `${datum(d).replace(/^\S+ /, '')} ${klok(d)}`; };
// om in een chat te plakken: per soort, bijna gelijke onder elkaar, met de stand ervoor
export function alsTekst(l, nu = Date.now()) {
  const een = q => q.tekst.replace(/\s*\n+\s*/g, ' / '), bij = q => [q.naam || 'zonder naam', q.scherm, q.onderdeel && 'wees aan: ' + q.onderdeel, q.beeld && 'met plaatje', q.toestel, q.versie, wanneer(q.t, nu)].filter(Boolean).join(', ');
  return [`Feedback op de pistekaart, ${l.length} ${l.length === 1 ? 'melding' : 'meldingen'}. Dit is wat mensen zelf typten.`, ...SOORT.map(([s, n]) => { const g = bijElkaar(l.filter(q => q.soort === s)); return g.length && `${n}\n${g.map(g => g.map((q, i) => `${i ? '  ook: ' : `- [${STAND[q.stand] || 'Nieuw'}] `}${een(q)} (${bij(q)})`).join('\n')).join('\n')}`; })].filter(Boolean).join('\n\n');
}
