// Een vraag aan Harry door Claude laten beantwoorden, via onze eigen Worker (server/hulp). Lukt het om wat voor reden ook niet, dan komt er null uit en antwoordt Harry zelf, zoals zonder internet.
// Er gaat pas iets weg als iemand een keer ja zei. Mee gaan alleen de vraag, en bij een vervolg de vorige vraag met het antwoord. Geen naam, plek, dag of iets anders van de telefoon.
import { HULP } from './config.js';
import { G } from './groep.js';
import { bewaar, haal, dag } from './hulp.js';

const MS = 12000, RUST = 120000, UUR = 3600000, LANG = 300; let stel = null, rust = 0, niet = null, loopt = null, kijkt = null, keekT = 0;
export const AI = { titel: 'Harry laten meedenken?', tekst: 'Je vraag gaat dan naar Claude van Anthropic, zonder je naam en plek. Zeg je nee, dan antwoordt Harry met wat hij zelf weet.', ok: 'Ja, prima', nee: 'Nee' };
export const zetVraag = f => { stel = f; }; // app.js geeft hier zijn eigen vraagvenster

// De Worker doet ook de feedback en kan zonder Claude draaien. Of vragen aanstaat zegt hij zelf; daar kijken we hoogstens eens per uur naar, zonder iets mee te sturen
const kan = () => !!HULP && !globalThis.DEMO_CODE && !!G.sleutel && niet !== G.sleutel, aan = () => haal('hulpaan', null)?.aan === true, zetAan = a => bewaar('hulpaan', { aan: a, t: Date.now() });
const kijk = () => kijkt ||= (async () => { keekT = Date.now(); const c = new AbortController(), tm = setTimeout(() => c.abort(), 4000); try { const r = await fetch(HULP + '/versie', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: c.signal }); if (r.ok) zetAan((await r.json()).aan === true); } catch { /* dan blijft het zoals het was */ } finally { clearTimeout(tm); kijkt = null; } })();
const oud = () => navigator.onLine && Date.now() - keekT > RUST && !(Math.abs(Date.now() - (haal('hulpaan', null)?.t || 0)) < UUR);

// uit = kan hier of nu niet (geen adres, geen groep, geen internet, op voor vandaag, of de Worker zegt dat het uitstaat), vraag = nog niet gevraagd of het mag, ja of nee = wat iemand koos.
// De eerste keer weet hij het nog niet en zegt hij uit; even later klopt het
export function aiStand() {
  if (!kan()) return 'uit'; const w = haal('hulpai', null); if (w === false) return 'nee'; if (oud()) kijk();
  return !aan() || !navigator.onLine || Date.now() < rust || haal('hulpop', null) === dag(new Date()) ? 'uit' : w === true ? 'ja' : 'vraag';
}
export const aiKiesbaar = () => kan() && aan(); // is er iets om aan of uit te zetten?
export const zetAi = ja => bewaar('hulpai', !!ja);

/* vraagHarry('hoe bewaar ik een piste', { vraag, antwoord }) geeft { tekst, toon, zeker } of null.
   tekst = gewone tekst van een ander, dus in het scherm altijd door esc(); toon = de id van een vraag uit helpdesk.js met een Laat zien, of null; zeker = staat het in de uitleg van de app */
export async function vraagHarry(tekst, vorige) {
  const v = String(tekst || '').trim().slice(0, LANG); if (!v || aiStand() === 'nee') return null; if (kijkt && !aan()) await kijkt;
  const s = aiStand(); if (s !== 'ja' && s !== 'vraag') return null;
  if (s === 'vraag') { if (!stel) return null; const ja = await stel(AI.titel, AI.tekst, { ok: AI.ok, nee: AI.nee }); zetAi(!!ja); if (!ja || aiStand() !== 'ja') return null; }
  loopt?.abort(); const c = loopt = new AbortController(), sl = G.sleutel; let laat = false; const tm = setTimeout(() => { laat = true; c.abort(); }, MS); // een nieuwe vraag zet de vorige stil
  try {
    const r = await fetch(HULP + '/vraag', { method: 'POST', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: c.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + sl }, body: JSON.stringify({ vraag: v, ...(vorige?.vraag && vorige?.antwoord ? { vorige: { vraag: String(vorige.vraag).slice(0, LANG), antwoord: String(vorige.antwoord).slice(0, 600) } } : {}) }) }), j = await r.json().catch(() => null);
    if (r.ok) return typeof j?.tekst === 'string' && j.tekst.trim() ? { tekst: j.tekst.trim().slice(0, 700), toon: typeof j.toon === 'string' ? j.toon : null, zeker: j.zeker === true } : null;
    if (r.status === 429) bewaar('hulpop', dag(new Date())); else if (r.status === 403 || r.status === 401) niet = sl; else if (j?.uit) zetAan(false); else if (r.status >= 500 && !j?.reden) rust = Date.now() + RUST; return null; // reden = alleen deze vraag lukte niet
  } catch { if (laat || !c.signal.aborted && navigator.onLine) rust = Date.now() + RUST; return null; } finally { clearTimeout(tm); if (loopt === c) loopt = null; }
}
