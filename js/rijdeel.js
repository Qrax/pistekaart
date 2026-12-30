// Rijen delen: tijdens Mijn dag stuurt de telefoon hoe lang je bij een lift stond, en iedereen haalt op wat er binnenkwam. Geen scherm. De server is server/hulp/rij.js, het rekenwerk rijen.js, de afspraken staan in RIJEN.md.
// Mee gaan alleen de lift, de minuten, hoe lang geleden het was en een bon: een willekeurige tekst die elke dag nieuw is. Geen naam, geen groep, geen plek en geen spoor. Een rij van langer dan drie kwartier geleden gaat niet meer weg.
import { HULP } from './config.js';
import { afstand } from './route.js';
import { Zoeker, leesPunten, schoon, verwerkStap } from './dag.js';
import { inStukjes } from './plan.js';
import { wachtrij } from './lifttijd.js';
import { liftSleutel, leesRijen, OUD, STAAT } from './rijen.js';
import { bewaar, haal, dag } from './hulp.js';

const MIN = 60e3, KIJK = 3 * MIN, VERVERS = 90e3, TERUG = 9000, MEEST = { m: 90, n: 90, z: 60 };
const DICHT = 70, ANDER = 40, SCHUIF = 8, STAANT = 5; // je staat in de rij als je binnen 70 m van het instappunt bent, geen andere lift bijna even dichtbij is, en je in minstens 5 minuten 8 m dichterbij kwam
const GROOT = new Set(['gondel', 'kabelbaan', 'kabelspoor', 'stoeltjeslift']); // hier staan de rijen
// waar het heen gaat. In de demo en op je eigen machine nergens heen, tenzij een test RIJ_TEST zet op het adres van zijn eigen Worker
const adres = () => globalThis.RIJ_TEST || (globalThis.DEMO_CODE || ['127.0.0.1', 'localhost'].includes(globalThis.location?.hostname) ? '' : HULP);

// ---------- de schakelaar. Wie in zijn browser vroeg om niet gevolgd te worden, zet hem zelf aan
export const kanRij = () => !!adres();
export const deelRij = () => kanRij() && (haal('deelrij', null) ?? !(globalThis.navigator?.globalPrivacyControl || globalThis.navigator?.doNotTrack === '1'));
export const zetDeelRij = aan => { bewaar('deelrij', !!aan); if (!aan) bewaar('rijwacht', wacht().filter(q => q.k === 'z')); }; // wat nog wachtte gaat dan ook niet meer weg; een eigen tik wel

// ---------- wat nog weg moet: [{ s: sleutel, m: minuten, k: soort, t: ms }]
const vers = (q, nu) => nu - q.t < (q.k === 'n' ? STAAT : OUD);
const wacht = (nu = Date.now()) => haal('rijwacht', []).filter(q => q && typeof q.s === 'string' && Number.isInteger(q.m) && Number.isFinite(q.t) && vers(q, nu));
const erbij = q => bewaar('rijwacht', [...wacht().filter(x => !(x.k === 'n' || x.s === q.s && x.k === 'z' && q.k === 'z')), q].slice(-30)); // je staat maar op een plek: het nieuwste bericht vervangt 'staat er nog'
const merk = q => [q.s, q.k, q.t, q.m].join();
const nieuweBon = () => [...crypto.getRandomValues(new Uint8Array(20))].map(b => (b % 36).toString(36)).join('');
function bon() { const d = dag(new Date(Date.now())), b = haal('rijbon', {}); if (b.d === d && /^[a-z0-9]{20}$/.test(b.b)) return b.b; const n = nieuweBon(); bewaar('rijbon', { d, b: n }); return n; }

let loopt = null, rust = 0, keer = 0;
// alles wat wacht een voor een. Als gewone tekst, dan hoeft de browser het niet eerst te vragen (scheelt een verzoek per bericht)
export const stuurRij = () => loopt ||= (async () => {
  let weg = 0; const gehad = new Set(); for (let q; (q = wacht().find(x => !gehad.has(merk(x)))); gehad.add(merk(q))) { // elke keer opnieuw kijken: er kan er een bijkomen terwijl hij stuurt
    const nu = Date.now(); if (!adres() || nu < rust || globalThis.navigator?.onLine === false) break; const c = new AbortController(), tm = setTimeout(() => c.abort(), 12000);
    try {
      const r = await fetch(adres() + '/rij', { method: 'POST', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: c.signal, body: JSON.stringify({ sleutel: q.s, min: q.m, soort: q.k, bon: bon(), oud: Math.max(0, Math.round((nu - q.t) / 1000)) }) });
      if (r.status === 429 || r.status >= 500) { rust = nu + (r.status === 429 ? 60 : Math.min(30, 2 ** ++keer)) * MIN; break; } keer = 0; if (r.ok) weg++; // elk ander nee is voorgoed: die komt er nooit door
      bewaar('rijwacht', wacht().filter(x => merk(x) !== merk(q)));
    } catch { rust = nu + Math.min(10, ++keer) * MIN; break; } finally { clearTimeout(tm); } // boven op de berg zegt een telefoon vaak dat er internet is terwijl er niets doorkomt
  }
  return weg;
})().finally(() => { loopt = null; });

// ---------- meten. Alleen het laatste stuk van de dag: daar passen een lange rij en de rit erna in
export function staart(tekst, nu, terug = TERUG) { // de laatste regels, zonder een hele dag te lezen
  let i = tekst.length; const van = nu / 1000 - terug; while (i > 0) { const j = tekst.lastIndexOf('\n', i - 2), t = parseFloat(tekst.slice(j + 1, j + 20)); if (Number.isFinite(t) && t < van) break; i = j + 1; } return leesPunten(tekst.slice(i));
}
const LEEG = { wegen: [], pistes: [] };
/* p: schone punten van het laatste stuk, liften: D.liften, nu in ms. Geeft { ritten: [{ id, min, t }], staat: { id, min, t } of null }: waar je vertrok en hoe lang je er stond, en waar je nu in de rij staat.
   zl: een Zoeker met de liften erin, zodat die maar een keer gemaakt wordt */
export async function meet(p, liften, nu, zl = new Zoeker(liften.map(l => ({ id: l.id, c: l.c })))) {
  const uit = { ritten: [], staat: null }; if (p.length < 5) return uit;
  const u = await inStukjes(verwerkStap(p, p.map(() => 0), { pd: LEEG, liften }, new Zoeker([]), zl)), l = u.delen.filter(x => x.soort === 'lift'); // zonder hoogte en pistes: alleen de liften, en dat is snel
  l.forEach((x, i) => { const s = u.wachten[i], q = liften[x.lift], t = x.t0 * 1000; if (s != null && !x.neer && q.naam && !q.weg && nu - t < OUD && x.t0 - s > p[0][0] + 60) uit.ritten.push({ id: x.lift, min: Math.min(MEEST.m, Math.round(s / 60)), t }); }); // begon het voor dit stuk, dan weten we niet hoe lang
  const a = p.length - 1, hier = p[a]; if (nu / 1000 - hier[0] > 180 || l.length && l.at(-1).b >= a - 2) return uit;
  const plek = [hier[1], hier[2]]; let bij = liften.filter(q => !q.weg).map(q => ({ q, d: afstand(plek, q.c[0]) })).filter(x => x.d < DICHT + ANDER).sort((x, y) => x.d - y.d);
  if (bij.some(x => x.d <= DICHT && GROOT.has(x.q.soort))) bij = bij.filter(x => GROOT.has(x.q.soort)); // naast Linga begint een sleepliftje: dan sta je voor Linga. Vertrek je toch met de ander, dan verbetert de meting het
  if (!bij[0] || bij[0].d > DICHT || !bij[0].q.naam || bij[1] && bij[1].d - bij[0].d < ANDER) return uit;
  const { q } = bij[0], s = wachtrij(p, a, q.c[0], { van: l.at(-1)?.b || 0, len: q.len }); if (s == null || s < STAANT * 60 || hier[0] - s <= p[0][0] + 60) return uit;
  // sta je echt in de rij, of klets je ernaast? In de rij kom je dichterbij. Per minuut het gemiddelde, want gps wiebelt
  const tot = hier[0], gem = (van, tm) => { const g = p.filter(x => x[0] >= van && x[0] <= tm).map(x => afstand([x[1], x[2]], q.c[0])); return g.length ? g.reduce((x, y) => x + y, 0) / g.length : NaN; };
  if (gem(tot - s, tot - s + 60) - gem(tot - 60, tot) >= SCHUIF) uit.staat = { id: q.id, min: Math.min(MEEST.n, Math.floor(s / 60)), t: hier[0] * 1000 }; return uit;
}

/* De hele machine. x: { liften: () => D.liften, tekst: () => het spoor van vandaag als tekst, loopt: () => staat Mijn dag aan, bij: () => er is iets nieuws om te tonen }
   Geeft { start, tik, meld, rijen, ververs }. start() een keer aanroepen; de rest gaat vanzelf. */
export function maakRijdeel({ liften, tekst, loopt: aan, bij = () => {} }) {
  let bezig = false, vorige = 0, gehaald = 0, haalt = null, zl = null, zlVan = null, map = null; const L = () => { const l = liften() || []; if (zlVan !== l) { zlVan = l; zl = new Zoeker(l.map(q => ({ id: q.id, c: q.c }))); } return l; };
  const bewaard = haal('rijen', null); if (bewaard && Date.now() - bewaard.op < OUD) map = leesRijen(bewaard.j, bewaard.scheef);

  // elke paar minuten: ben je net ergens vertrokken, of sta je nu ergens
  async function tik(nu = Date.now()) {
    if (bezig) return; bezig = true; vorige = nu; try {
      if (deelRij() && aan() && L().length) {
        const u = await meet(schoon(staart(tekst() || '', nu)), L(), nu, zl); let laatst = haal('rijlaatst', {}).t || 0, nieuw = false; if (!deelRij()) return; // intussen uitgezet
        for (const r of u.ritten) if (r.t > laatst + 2 * MIN) { erbij({ s: liftSleutel(zlVan[r.id]), m: r.min, k: 'm', t: r.t }); laatst = r.t; nieuw = true; } if (nieuw) bewaar('rijlaatst', { t: laatst }); // het vertrek kan een paar seconden schuiven als er meer punten zijn
        if (u.staat && u.staat.t > laatst) { erbij({ s: liftSleutel(zlVan[u.staat.id]), m: u.staat.min, k: 'n', t: u.staat.t }); nieuw = true; } if (nieuw) bij();
      }
      if (wacht(nu).length) await stuurRij();
    } finally { bezig = false; }
  }
  // zelf gemeld, met een tik op het blad van een lift. Dat vraag je zelf, dus het gaat ook als delen uit staat. Geeft false als het hier niet kan
  function meld(l, min, nu = Date.now()) { if (!kanRij() || !Number.isInteger(min) || min < 0) return false; erbij({ s: liftSleutel(l), m: Math.min(MEEST.z, min), k: 'z', t: nu }); eigen = [...eigen.filter(q => q.s !== liftSleutel(l)), { s: liftSleutel(l), m: Math.min(MEEST.z, min), k: 'z', t: nu }]; stuurRij(); bij(); return true; }
  let eigen = []; // wat je zelf tikte staat er meteen, ook zonder internet
  // voor rijNu(): wat de server het laatst gaf, met je eigen tik erbij zolang die er nog niet in zit
  function rijen(nu = Date.now()) {
    eigen = eigen.filter(q => nu - q.t < OUD); const los = eigen.filter(q => !map?.get(q.s)?.some(x => x[2] === 'z' && Math.abs(x[0] - q.t) < 2 * MIN && x[1] === q.m)); if (!los.length) return map; const uit = new Map(map || []); for (const q of los) uit.set(q.s, [[q.t, q.m, q.k], ...(uit.get(q.s) || [])]); return uit;
  }
  // ophalen. Mag je zo vaak vragen als je wilt: hij haalt hoogstens elke anderhalve minuut. Geeft dezelfde Map als rijen()
  const ververs = (nu = Date.now()) => {
    if (!kanRij() || nu - gehaald < VERVERS || globalThis.navigator?.onLine === false) return Promise.resolve(rijen(nu));
    return haalt ||= (async () => {
      const c = new AbortController(), tm = setTimeout(() => c.abort(), 12000); gehaald = nu;
      try { const r = await fetch(adres() + '/rijen', { credentials: 'omit', referrerPolicy: 'no-referrer', signal: c.signal }), j = r.ok && await r.json(), d = j && Number.isFinite(j.t) ? j.t - Date.now() : 0, scheef = Math.abs(d) > 3 * MIN ? d : 0, m = leesRijen(j, scheef); if (m) { map = m; bewaar('rijen', { op: Date.now(), scheef, j }); bij(); } } catch { /* geen bereik: het vorige blijft staan, en rijNu() laat weg wat te oud is */ } finally { clearTimeout(tm); haalt = null; }
      return rijen();
    })();
  };
  function start() {
    if (!kanRij()) return; const terug = () => { const nu = Date.now(); if (nu - vorige > MIN) tik(nu); }; setInterval(() => { if (aan() || wacht().length) tik(); }, KIJK);
    addEventListener('online', () => { rust = 0; keer = 0; terug(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) terug(); }); setTimeout(terug, 8000); // de Android-app zet de kaart stil met het scherm uit: bij het openen volgt wat er de laatste drie kwartier was
  }
  return { start, tik, meld, rijen, ververs };
}
