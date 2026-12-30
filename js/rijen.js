// Hoe lang is de rij bij een lift nu. Alleen rekenwerk, geen scherm en geen internet. De afspraken staan in RIJEN.md, het sturen en ophalen in rijdeel.js.
export const OUD = 45 * 60e3, STAAT = 10 * 60e3; // zo lang telt een meting als nu, en zo lang een telefoon die er nog staat zonder nieuw bericht
const HELFT = 10 * 60e3, VOOR = 5 * 60e3;        // na tien minuten telt een meting half zo zwaar; en zoveel mag een klok voorlopen
const FOTO = 40 * 60e3, KLAS = [[0, 5, 2], [5, 15, 8], [10, 25, 15], [20, 40, 25]]; // een foto van het rijvak telt veertig minuten. Per klasse (leeg, kort, lang, vol) waar de minuten voor een route tussen liggen, en wat het is zonder verwachting: een aanname
const MEEST = 120, PER = 60, DAG = 864e5, KEUR = /^[a-z0-9-]{1,48}@-?\d{1,3}\.\d\d,-?\d{1,2}\.\d\d$/;
export const niveau = min => min < 5 ? 0 : min < 15 ? 1 : 2;
export const goedeSleutel = s => typeof s === 'string' && KEUR.test(s);
// vaste tekst voor een lift: naam, soort en waar hij begint (op een kilometer na). De nummers in liften.json schuiven bij een nieuwe kaart, dit niet. De soort zit erin omdat de loopband Pré la Joux naast de stoeltjeslift Pré la Joux begint
export const liftSleutel = l => `${`${l.naam || ''} ${l.soort || 'lift'}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').replace(/[^a-z0-9]+/gi, ' ').trim().toLowerCase().replace(/ /g, '-').slice(0, 48)}@${l.c[0][0].toFixed(2)},${l.c[0][1].toFixed(2)}`;

// het antwoord van de server: { v: 1, t, l: { sleutel: [[ms, minuten, soort], ...] } }. Geeft een Map met per lift de nieuwste eerst, of null als het geen antwoord is.
// scheef: hoeveel ms de klok van de server voorloopt op die van deze telefoon. Wat niet klopt valt weg, de rest blijft
export function leesRijen(d, scheef = 0) {
  if (d?.v !== 1 || !d.l || typeof d.l !== 'object' || Array.isArray(d.l)) return null; const uit = new Map(), t = Number.isFinite(d.t) ? d.t : null;
  for (const [s, l] of Object.entries(d.l)) if (goedeSleutel(s) && Array.isArray(l)) {
    const g = l.filter(x => Array.isArray(x) && Number.isFinite(x[0]) && x[0] > 0 && (t == null || x[0] <= t + VOOR && x[0] > t - 2 * DAG) && Number.isInteger(x[1]) && x[1] >= 0 && x[1] <= MEEST && ['m', 'n', 'z'].includes(x[2])).map(x => [x[0] - scheef, x[1], x[2]]).sort((a, b) => b[0] - a[0]).slice(0, PER); if (g.length) uit.set(s, g);
  }
  return uit;
}

/* De rij bij lift l nu: { min, niveau, van, t, n, minstens } of null.
   min: minuten, null als we alleen een webcam hebben. van: 'gemeten', 'gemeld', 'rijcamera', 'verwacht' of 'camera'. t: de tijd van de nieuwste meting die meetelt. n: hoeveel metingen.
   minstens: true als er nu iemand staat die al zo lang wacht: het wordt dus langer. cam: bij 'verwacht' en 'rijcamera', hoe druk het boven op de webcam is (0, 1, 2 of null).
   Bij 'rijcamera' (rijcam = rijStand() uit drukte.js: een camera die beneden de rij ziet) is min null, want een foto zegt niet hoe lang het duurt. vol: 0 leeg, 1 korte rij, 2 lange rij, 3 vol. t: de tijd van de foto.
   verwacht: de schatting in minuten of null, en reken: minuten om een route mee te rekenen, nooit om te laten zien. */
export function rijNu(l, { nu = Date.now(), rijen, cam, rijcam, schat } = {}) {
  const al = (rijen?.get(liftSleutel(l)) || []).filter(x => x[0] <= nu + VOOR && nu - x[0] < (x[2] === 'n' ? STAAT : OUD)).sort((a, b) => b[0] - a[0]);
  if (al.length) {
    const klaar = al.filter(x => x[2] !== 'n'), staat = al.filter(x => x[2] === 'n'); let min = null, van = 'gemeten', som = 0, zwaar = 0, gemeten = 0;
    for (const [t, m, s] of klaar) { const g = .5 ** (Math.max(0, nu - t) / HELFT) * (s === 'z' ? .7 : 1); som += g * m; zwaar += g; if (s === 'm') gemeten += g; } // een tik is een gok, een meting niet
    if (zwaar) { min = Math.round(som / zwaar); if (gemeten < zwaar / 2) van = 'gemeld'; }
    const lang = Math.max(-1, ...staat.map(x => x[1])), minstens = min == null || lang > min; if (minstens) { min = lang; van = 'gemeten'; }
    return { min, niveau: niveau(min), van, t: Math.min(nu, minstens ? staat.find(x => x[1] === lang)[0] : klaar[0][0]), n: al.length, minstens };
  }
  // de webcams die we tellen staan bij de top van een lift: druk op de foto is dus geen rij beneden. Hij staat naast de verwachting, niet in de plaats ervan
  const c = cam?.vers && [0, 1, 2].includes(cam.niveau) ? cam.niveau : null;
  if (rijcam && KLAS[rijcam.k] && rijcam.t <= nu + VOOR && nu - rijcam.t < FOTO) {
    const [van, tot, los] = KLAS[rijcam.k], s = Number.isFinite(schat?.min) ? schat.min : null; return { min: null, niveau: Math.min(2, rijcam.k), van: 'rijcamera', t: Math.min(nu, rijcam.t), n: 0, minstens: false, cam: c, vol: rijcam.k, verwacht: s, reken: s == null ? los : Math.max(van, Math.min(tot, s)) };
  }
  if (schat) return { min: schat.min ?? null, niveau: schat.niveau ?? niveau(schat.min), van: 'verwacht', t: null, n: 0, minstens: false, cam: c };
  return c == null ? null : { min: null, niveau: c, van: 'camera', t: null, n: 0, minstens: false };
}
