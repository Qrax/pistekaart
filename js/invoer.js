// Opnames uit andere apps lezen: GPX, TCX, FIT, KML, Slopes, Ski Tracks, en die ingepakt in een gz of zip. Zonder scherm of kaart, dus te testen in node.
// Een bestand kan van iedereen komen: we kijken naar de inhoud en niet naar de naam, en alles heeft een grens (grootte, aantal, diepte).
import { leesPunten, VAAG } from './dag.js';
import { afstand } from './route.js';

export class Leesfout extends Error { constructor(soort) { super(soort); this.soort = soort; } }
// soort fout -> wat je op het scherm ziet
export const FOUT = {
  onbekend: 'Dit bestand ken ik niet. Kies een GPX-, FIT-, TCX- of Slopes-bestand.', kapot: 'Dit bestand is beschadigd of niet helemaal opgehaald.', leeg: 'Er staan geen plekken in dit bestand.', tijd: 'In dit bestand staan geen tijden, dus er is geen dag van te maken.',
  groot: 'Dit bestand is te groot om hier uit te pakken.', slot: 'Dit bestand zit op slot met een wachtwoord.', oud: 'Je browser kan dit ingepakte bestand niet openen. Kies een GPX-bestand.', kopie: 'Dit is een kopie van de pistekaart. Zet die terug bij Alle dagen.',
};
const GRENS = { stuk: 60e6, samen: 700e6, stuks: 6000, lijst: 60e6, diep: 2, punten: 300000 }, KOP = 65536;
const SOORT = /\.(gpx|tcx|fit|kml|kmz|gz|slopes|skiz|zip)$/i, tekst = b => new TextDecoder().decode(b), basis = n => n.split(/[\\/]/).pop().toLowerCase();

// ---------- uitpakken
const lees = async (blob, a, b) => new Uint8Array(await blob.slice(a, b).arrayBuffer());
// de eerste bytes uitpakken en dan stoppen, of alles tot de grens: een zipbom loopt nooit door
async function pakUit(blob, vorm, budget, tot = 0) {
  if (typeof DecompressionStream === 'undefined') throw new Leesfout('oud');
  let r; try { r = blob.stream().pipeThrough(new DecompressionStream(vorm)).getReader(); } catch { throw new Leesfout('oud'); }
  const l = []; let n = 0;
  for (;;) {
    let q; try { q = await r.read(); } catch { if (tot && n) break; throw new Leesfout('kapot'); }
    if (q.done) break; n += q.value.length; budget.over -= q.value.length; l.push(q.value);
    if (tot && n >= tot) { r.cancel().catch(() => {}); break; }
    if (n > GRENS.stuk || budget.over < 0) { r.cancel().catch(() => {}); throw new Leesfout('groot'); }
  }
  const uit = new Uint8Array(n); let i = 0; for (const s of l) { uit.set(s, i); i += s.length; } return uit;
}

// inhoudsopgave van een zip; alleen het einde en de opgave worden gelezen, niet het hele bestand
export async function zipLijst(blob) {
  const n = blob.size, staart = await lees(blob, Math.max(0, n - 65557), n), dv = new DataView(staart.buffer); let e = -1;
  for (let i = staart.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Leesfout('kapot');
  let len = dv.getUint32(e + 12, true), van = dv.getUint32(e + 16, true);
  if (van === 0xffffffff || len === 0xffffffff || dv.getUint16(e + 10, true) === 0xffff) { // zip64: grote bestanden, zoals die van Apple Gezondheid
    if (e < 20 || dv.getUint32(e - 20, true) !== 0x07064b50) throw new Leesfout('kapot');
    const p = Number(dv.getBigUint64(e - 12, true)), k = await lees(blob, p, p + 56); if (k.length < 56) throw new Leesfout('kapot');
    const d = new DataView(k.buffer); if (d.getUint32(0, true) !== 0x06064b50) throw new Leesfout('kapot'); len = Number(d.getBigUint64(40, true)); van = Number(d.getBigUint64(48, true));
  }
  if (len > GRENS.lijst) throw new Leesfout('groot'); if (van + len > n) throw new Leesfout('kapot');
  const b = await lees(blob, van, van + len), d = new DataView(b.buffer), uit = [];
  for (let p = 0; p + 46 <= b.length && d.getUint32(p, true) === 0x02014b50;) {
    const vlag = d.getUint16(p + 8, true), hoe = d.getUint16(p + 10, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true); let klein = d.getUint32(p + 20, true), groot = d.getUint32(p + 24, true), plek = d.getUint32(p + 42, true);
    if (p + 46 + nl + xl > b.length) break;
    for (let x = p + 46 + nl, eind = x + xl; x + 4 <= eind; x += 4 + d.getUint16(x + 2, true)) if (d.getUint16(x, true) === 1) { // zip64-maten
      let q = x + 4; const max = Math.min(eind, q + d.getUint16(x + 2, true)), acht = () => { if (q + 8 > max) throw new Leesfout('kapot'); q += 8; return Number(d.getBigUint64(q - 8, true)); }; if (groot === 0xffffffff) groot = acht(); if (klein === 0xffffffff) klein = acht(); if (plek === 0xffffffff) plek = acht();
    }
    uit.push({ naam: tekst(b.subarray(p + 46, p + 46 + nl)), hoe, klein, groot, plek, slot: !!(vlag & 1) }); p += 46 + nl + xl + cl;
  }
  return uit;
}
async function zipStuk(blob, z, budget, tot = 0) {
  if (z.slot) throw new Leesfout('slot'); if (z.hoe && z.hoe !== 8) throw new Leesfout('kapot');
  const k = await lees(blob, z.plek, z.plek + 30); if (k.length < 30 || new DataView(k.buffer).getUint32(0, true) !== 0x04034b50) throw new Leesfout('kapot');
  const d = new DataView(k.buffer), a = z.plek + 30 + d.getUint16(26, true) + d.getUint16(28, true); if (a + z.klein > blob.size) throw new Leesfout('kapot'); const deel = blob.slice(a, a + z.klein);
  if (z.hoe) return pakUit(deel, 'deflate-raw', budget, tot);
  if (!tot && deel.size > GRENS.stuk) throw new Leesfout('groot'); return lees(deel, 0, tot || deel.size);
}

// ---------- de soorten zelf. Een punt is hier altijd [seconden, lengte, breedte, nauwkeurigheid, snelheid of -1, hoogte]
const goed = (la, lo) => Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 && (Math.abs(la) > .01 || Math.abs(lo) > .01);
const getal = (s, anders) => { const n = s == null || s === '' ? NaN : +s; return Number.isFinite(n) ? n : anders; };
// een tijd zonder tijdzone lezen we als UTC en tellen we in k.n; klokVan bepaalt daarna wat er bedoeld is
const TIJD = /^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d(?::\d\d(?:\.\d{1,9})?)?) ?(?:(Z)|([+-]\d\d):?(\d\d)?)?$/i;
const tijd = (s, k) => { const m = TIJD.exec((s || '').trim()); if (!m) return NaN; const kaal = !m[3] && !m[4]; if (kaal && k) k.n++; const t = Date.parse(`${m[1]}T${m[2]}${kaal || m[3] ? 'Z' : `${m[4]}:${m[5] || '00'}`}`); return Number.isFinite(t) && t > 0 ? t / 1000 : NaN; };
// herhaalde stukken uit een XML-bestand, zonder het hele bestand te ontleden; de lengtegrenzen houden een nepbestand snel
function* blokken(t, naam) {
  const re = new RegExp(`<((?:[\\w-]{1,24}:)?${naam})((?:\\s[^>]{0,600})?)>`, 'g'); let m;
  while ((m = re.exec(t))) { if (m[2].endsWith('/')) { yield [m[2], '']; continue; } const e = t.indexOf(`</${m[1]}>`, re.lastIndex); if (e < 0) return; yield [m[2], t.slice(re.lastIndex, e)]; re.lastIndex = e; }
}
const VELD = new Map(), veld = (t, n) => { if (!VELD.has(n)) VELD.set(n, new RegExp(`<(?:[\\w-]{1,24}:)?${n}(?:\\s[^>]{0,200})?>\\s*([^<]{1,80})`)); const m = VELD.get(n).exec(t); return m?.[1].trim(); };
const ATTR = new Map(), attr = (t, n) => { if (!ATTR.has(n)) ATTR.set(n, new RegExp(`\\s${n}\\s*=\\s*["']([^"']{0,120})["']`)); return ATTR.get(n).exec(t)?.[1]; };
const vol = p => { if (p.length > GRENS.punten) throw new Leesfout('groot'); };
const klaar = (p, zag) => { if (p.length) return p; throw new Leesfout(zag ? 'tijd' : 'leeg'); };
const maker = s => { s = (s || '').replace(/&\w+;/g, ' ').replace(/^https?:\/\/(www\.)?/, '').trim(); const k = [[/slopes/i, 'Slopes'], [/strava/i, 'Strava'], [/garmin|edge|fenix|forerunner/i, 'Garmin'], [/ski ?tracks/i, 'Ski Tracks'], [/apple/i, 'Apple Watch'], [/pistekaart/i, 'Pistekaart'], [/zepp|amazfit/i, 'Zepp'], [/komoot/i, 'Komoot'], [/suunto/i, 'Suunto'], [/polar/i, 'Polar'], [/coros/i, 'Coros']].find(x => x[0].test(s)); return k?.[1] || null; };

// Slopes zet in een GPX de snelheid in mijl per uur, de rest in meter per seconde (nagekeken op echte bestanden). We zoeken uit wat het is door de plekken na te meten; is dat niet te zeggen, dan tellen alleen de plekken
export function snelheidGoed(p) {
  const r = []; for (let i = 1; i < p.length; i++) { const dt = p[i][0] - p[i - 1][0], v = dt > 0 && dt <= 15 ? afstand([p[i - 1][1], p[i - 1][2]], [p[i][1], p[i][2]]) / dt : 0; if (v > 3 && v < 40 && p[i][4] > 0 && p[i - 1][4] > 0) r.push((p[i][4] + p[i - 1][4]) / 2 / v); }
  // drie keer op rij precies dezelfde snelheid is geen meting maar een schatting van de telefoon, zonder ontvangst: goed genoeg voor de lijn, niet voor je topsnelheid
  for (let i = 0, k; i < p.length; i = k) { k = i + 1; while (k < p.length && p[k][4] === p[i][4]) k++; if (k - i > 2 && p[i][4] > 3 && p[i][4] % 1) for (let j = i; j < k; j++) p[j][3] = Math.max(p[j][3], VAAG + 1); }
  if (!p.some(q => q[4] > 0)) return p; r.sort((a, b) => a - b); const m = r.length < 20 ? 0 : r[r.length >> 1], deel = m < .4 || m > 5 ? 0 : m < 1.5 ? 1 : m < 2.84 ? 2.23694 : 3.6;
  if (deel !== 1) for (const q of p) q[4] = deel && q[4] >= 0 ? q[4] / deel : -1; return p;
}
function leesGpx(t) {
  const p = [], k = { n: 0 }; let zag = 0;
  for (const [a, b] of blokken(t, 'trkpt')) {
    const la = getal(attr(a, 'lat'), NaN), lo = getal(attr(a, 'lon'), NaN); if (!goed(la, lo)) continue; zag++; const s = tijd(veld(b, 'time'), k); if (Number.isNaN(s)) continue;
    p.push([s, lo, la, 10, getal(veld(b, 'speed') ?? /\sspeed="([\d.]{1,12})"/.exec(b)?.[1], -1), getal(veld(b, 'ele'), 0)]); vol(p);
  }
  const e = { n: 0 }, gemaakt = tijd(veld(t.slice(0, Math.min(20000, Math.max(0, t.search(/<(?:[\w-]{1,24}:)?trk[\s>]/)))), 'time'), e); // de tijd bovenin, vaak het begin van de dag
  return { app: maker(attr(/<(?:[\w-]{1,24}:)?gpx\s[^>]{0,4000}/.exec(t)?.[0] || '', 'creator')), p: snelheidGoed(klaar(p, zag)), kaal: k.n > p.length / 2, gemaakt: e.n || Number.isNaN(gemaakt) ? null : gemaakt };
}
function leesTcx(t) {
  const p = [], k = { n: 0 }; let zag = 0;
  for (const [, b] of blokken(t, 'Trackpoint')) { const la = getal(veld(b, 'LatitudeDegrees'), NaN), lo = getal(veld(b, 'LongitudeDegrees'), NaN); if (!goed(la, lo)) continue; zag++; const s = tijd(veld(b, 'Time'), k); if (Number.isNaN(s)) continue; p.push([s, lo, la, 10, getal(veld(b, 'Speed'), -1), getal(veld(b, 'AltitudeMeters'), 0)]); vol(p); }
  let app = null; for (const n of ['Creator', 'Author']) for (const [, b] of blokken(t, n)) app ||= maker(veld(b, 'Name')); return { app, p: snelheidGoed(klaar(p, zag)), kaal: k.n > p.length / 2 };
}
function leesKml(t) { // alleen sporen met tijden (gx:Track): rijen <when> en <gx:coord> naast elkaar
  const p = [], k = { n: 0 }; let zag = /<coordinates/.test(t) ? 1 : 0;
  for (const [, b] of blokken(t, 'Track')) { const w = [...blokken(b, 'when')].map(x => tijd(x[1], k)), c = [...blokken(b, 'coord')].map(x => x[1].trim().split(/\s+/).map(Number)); zag += c.length; for (let i = 0; i < Math.min(w.length, c.length); i++) if (!Number.isNaN(w[i]) && goed(c[i][1], c[i][0])) { p.push([w[i], c[i][0], c[i][1], 10, -1, getal(c[i][2], 0)]); vol(p); } }
  return { app: maker(t.slice(0, 3000)), p: klaar(p, zag), kaal: k.n > p.length / 2 };
}
// Slopes (GPS.csv) en Ski Tracks (Nodes.csv): geen kopregel; tijd, breedte, lengte, hoogte, koers, snelheid, en bij Slopes de nauwkeurigheid (plek en hoogte, in meters)
function leesCsv(t, metFout) {
  const p = []; let i = 0;
  while (i < t.length) {
    let e = t.indexOf('\n', i); if (e < 0) e = t.length; const r = t.slice(i, Math.min(e, i + 400)).trim().split(/\s*[,;|\t]\s*/).map(x => x === '' ? NaN : +x); i = e + 1;
    let s = r[0]; if (r.length < 4 || !(s > 0) || !goed(r[1], r[2])) continue; if (s > 1e11) s /= 1000; else if (s < 978307200) s += 978307200; // milliseconden, of geteld vanaf 2001 zoals Apple doet
    p.push([s, r[2], r[1], metFout && r[6] > 0 ? r[6] : 10, r[5] >= 0 ? r[5] : -1, getal(r[3], 0)]); vol(p);
  }
  return snelheidGoed(klaar(p, 0));
}
// Metadata.xml van Slopes: elke afdaling en lift met de cijfers die Slopes zelf laat zien
export function leesRitten(t) {
  const uit = []; for (let i = t.indexOf('<Action '), e; i >= 0 && (e = t.indexOf('>', i)) > 0; i = t.indexOf('<Action ', e)) {
    const a = t.slice(i, Math.min(e, i + 20000));
    const g = n => getal(attr(a, n), NaN), soort = { run: 'af', lift: 'lift' }[(attr(a, 'type') || '').toLowerCase()], t0 = tijd(attr(a, 'start')), t1 = tijd(attr(a, 'end')), q = [g('vertical'), g('distance'), g('topSpeed')]; if (!soort || !(t1 >= t0) || q.some(x => !(x >= 0 && x < 1e6))) continue;
    const ll = [(g('minLong') + g('maxLong')) / 2, (g('minLat') + g('maxLat')) / 2]; uit.push({ soort, t0, t1, daal: q[0], m: q[1], top: q[2], ll: goed(ll[1], ll[0]) ? ll : null }); if (uit.length > 2000) break;
  } return uit;
}
// FIT, het formaat van Garmin, Wahoo, Suunto en Strava: blokjes met een omschrijving vooraf. Alleen de metingen (bericht 20) en de maker (bericht 0)
const FITMAKER = { 1: 'Garmin', 23: 'Suunto', 32: 'Wahoo', 123: 'Polar', 265: 'Strava', 294: 'Coros' };
export function leesFit(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), p = []; let app = null, i = 0, t = null, zag = 0;
  const waarde = (d, q, f) => { // [getal of null]; de hoogste waarde van elk type betekent 'niets gemeten'
    const [, plek, len, soort] = f, le = !d.groot, o = q + plek, teken = [1, 0x83, 0x85].includes(soort);
    if (len === 1) { const v = teken ? dv.getInt8(o) : dv.getUint8(o); return v === (teken ? 127 : 255) ? null : v; }
    if (len === 2) { const v = teken ? dv.getInt16(o, le) : dv.getUint16(o, le); return v === (teken ? 32767 : 65535) ? null : v; }
    if (len === 4) { const v = teken ? dv.getInt32(o, le) : dv.getUint32(o, le); return v === (teken ? 2147483647 : 4294967295) ? null : v; } return null;
  };
  while (i + 12 <= b.length && b[i] >= 12 && tekst(b.subarray(i + 8, i + 12)) === '.FIT') { // er kunnen meer opnames achter elkaar staan
    const n = dv.getUint32(i + 4, true), eind = n ? Math.min(b.length, i + b[i] + n) : b.length, def = []; let q = i + b[i]; t = null; i = eind + 2;
    while (q < eind) {
      const h = b[q++]; let d;
      if (h & 0x80) { d = def[h >> 5 & 3]; if (t != null) t += (h & 31) - (t & 31) + ((h & 31) < (t & 31) ? 32 : 0); } // samengeperste tijd: 5 bits erbij
      else if (h & 0x40) {
        if (q + 5 > eind) break; const groot = b[q + 1] === 1, nr = dv.getUint16(q + 2, !groot), nv = b[q + 4], v = []; let len = 0; q += 5; if (q + nv * 3 > eind) break;
        for (let k = 0; k < nv; k++, q += 3) { v.push([b[q], len, b[q + 1], b[q + 2]]); len += b[q + 1]; }
        if (h & 0x20) { const nd = b[q++]; if (q + nd * 3 > eind) break; for (let k = 0; k < nd; k++, q += 3) len += b[q + 1]; } // velden van losse makers: alleen overslaan
        def[h & 15] = { groot, nr, v, len }; continue;
      } else d = def[h & 15];
      if (!d || q + d.len > eind) break; // onleesbaar of afgekapt: wat er al is houden we
      const x = {}; if (d.nr === 20 || d.nr === 0) { for (const f of d.v) x[f[0]] = waarde(d, q, f); } else { const f = d.v.find(f => f[0] === 253); if (f) x[253] = waarde(d, q, f); }
      q += d.len; if (d.nr === 0) app ||= FITMAKER[x[1]] || null; if (x[253] != null && d.nr !== 0) t = x[253];
      if (d.nr !== 20 || x[0] == null || x[1] == null) continue; const la = x[0] * 180 / 2 ** 31, lo = x[1] * 180 / 2 ** 31; if (!goed(la, lo)) continue; zag++; if (t == null) continue;
      const hoog = x[78] ?? x[2], v = x[73] ?? x[6]; p.push([t + 631065600, lo, la, x[31] || 10, v == null ? -1 : v / 1000, hoog == null ? 0 : hoog / 5 - 500]); vol(p);
    }
  }
  return { app, p: klaar(p, zag) };
}

// een dag als GPX, voor Strava en andere apps. p: punten, h: hoogte per punt
export const maakGpx = (naam, p, h) => `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Pistekaart" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${naam.replace(/[&<>]/g, ' ')}</name><trkseg>\n${p.map((q, i) => `<trkpt lat="${q[2]}" lon="${q[1]}">${h[i] != null ? `<ele>${h[i].toFixed(1)}</ele>` : ''}<time>${new Date(q[0] * 1000).toISOString()}</time></trkpt>`).join('\n')}\n</trkseg></trk></gpx>\n`;

// ---------- een gekozen bestand: geeft [{ app, p }] en telt wat niet lukte
// dichtbij(ll): hoort deze plek bij een skigebied van de kaart? In een zip met jaren aan opnames slaan we de rest zo over
export async function leesOpnames(blob, { dichtbij = () => true, zeg, budget = { over: GRENS.samen, stuks: GRENS.stuks }, diep = 0 } = {}) {
  const kop = await lees(blob, 0, 512); if (kop.length < 12) throw new Leesfout(kop.length ? 'onbekend' : 'leeg');
  if (kop[0] === 0x50 && kop[1] === 0x4b) return leesZip(blob, { dichtbij, zeg, budget, diep });
  if (kop[0] === 0x1f && kop[1] === 0x8b) { if (diep > GRENS.diep) throw new Leesfout('groot'); return leesOpnames(new Blob([await pakUit(blob, 'gzip', budget)]), { dichtbij, zeg, budget, diep: diep + 1 }); }
  if (blob.size > GRENS.stuk) throw new Leesfout('groot'); const o = ontleed(await lees(blob, 0, blob.size)); return { opnames: [o], mis: 0, elders: 0, fout: null };
}
function ontleed(b) {
  if (tekst(b.subarray(8, 12)) === '.FIT') return leesFit(b);
  const utf16 = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : null, t = utf16 ? new TextDecoder(utf16).decode(b) : tekst(b), begin = t.slice(0, 20000);
  for (const [n, f] of [['gpx', leesGpx], ['TrainingCenterDatabase', leesTcx], ['kml', leesKml]]) if (new RegExp(`<(?:[\\w-]{1,24}:)?${n}[\\s>/]`).test(begin)) return { ...f(t), half: !t.slice(-400).includes(n + '>') }; // zonder slot is het bestand afgekapt
  throw new Leesfout(/^\s*\{/.test(begin) && begin.includes('pistekaart-kopie') ? 'kopie' : 'onbekend');
}
// eerste plek in het begin van een GPX, TCX of KML; null als die er niet in staat
function eerstePlek(b) { const t = tekst(b), g = /<(?:[\w-]{1,24}:)?trkpt\s[^>]{0,600}>/.exec(t)?.[0], la = g ? attr(g, 'lat') : veld(t, 'LatitudeDegrees'), lo = g ? attr(g, 'lon') : veld(t, 'LongitudeDegrees'); return la != null && lo != null && goed(+la, +lo) ? [+lo, +la] : null; }
async function leesZip(blob, o) {
  const { dichtbij, zeg, budget, diep } = o; if (diep > GRENS.diep) throw new Leesfout('groot'); const l = (await zipLijst(blob)).filter(z => !z.naam.endsWith('/') && !z.naam.startsWith('__MACOSX')), vind = n => l.find(z => basis(z.naam) === n);
  const sl = vind('gps.csv') || vind('rawgps.csv'), sk = vind('nodes.csv');
  if (sl) { let p; try { p = leesCsv(tekst(await zipStuk(blob, sl, budget)), true); } catch (e) { const r = vind('rawgps.csv'); if (!r || r === sl) throw e; p = leesCsv(tekst(await zipStuk(blob, r, budget)), true); }
    let hun = []; const m = vind('metadata.xml'); if (m) try { hun = leesRitten(tekst(await zipStuk(blob, m, budget))); } catch { /* dan zonder de cijfers van Slopes */ }
    return { opnames: [{ app: 'Slopes', p, hun: hun.length ? hun : null }], mis: 0, elders: 0, fout: null }; }
  if (sk) return { opnames: [{ app: 'Ski Tracks', p: leesCsv(tekst(await zipStuk(blob, sk, budget)), false) }], mis: 0, elders: 0, fout: null };
  const rij = l.filter(z => SOORT.test(z.naam)), uit = { opnames: [], mis: 0, elders: 0, fout: null }; if (!rij.length) throw new Leesfout('onbekend');
  for (const [i, z] of rij.entries()) {
    if (--budget.stuks < 0) throw new Leesfout('groot'); if (i % 8 === 0) { if (!diep) zeg?.(i, rij.length); await new Promise(r => setTimeout(r)); }
    try {
      if (rij.length > 3 && /\.(gpx|tcx)$/i.test(z.naam)) { const p = eerstePlek(await zipStuk(blob, z, budget, KOP)); if (p && !dichtbij(p)) { uit.elders++; continue; } }
      const r = await leesOpnames(new Blob([await zipStuk(blob, z, budget)]), { ...o, zeg: null, diep: diep + 1 }); uit.opnames.push(...r.opnames); uit.mis += r.mis; uit.elders += r.elders;
    } catch (e) { if (!(e instanceof Leesfout)) throw e; if (budget.over < 0 || budget.stuks < 0) throw e; uit.mis++; uit.fout = e; if (e.soort === 'slot' || e.soort === 'oud') throw e; }
  }
  if (!uit.opnames.length && !uit.elders) throw uit.fout; if (/apple_health/i.test(rij[0].naam)) for (const x of uit.opnames) x.app ||= 'Apple Watch'; return uit;
}

// ---------- van opname naar dagen
// rijdend een punt per 3 s; langzaam in een rechte lijn (de lift) een per 9 s; stilstaand een per 20 s
export function dunUit(p) {
  const uit = []; let los = false; // los: het laatste punt mag nog weg als het op de lijn naar het volgende ligt
  const recht = (a, m, b) => { const f = (m[0] - a[0]) / (b[0] - a[0]), v = m[4] >= 0 ? m[4] : afstand([a[1], a[2]], [m[1], m[2]]) / (m[0] - a[0]); return v < 7 && Math.abs(m[4] - a[4]) < 1 && afstand([a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f], [m[1], m[2]]) < 4; };
  for (const q of p) {
    const k = uit.at(-1); if (!k) { uit.push(q); continue; } const dt = q[0] - k[0]; if (dt < 3) continue;
    if (dt < 20 && afstand([k[1], k[2]], [q[1], q[2]]) < 8) { los = false; continue; }
    if (los && q[0] - uit.at(-2)[0] <= 9 && recht(uit.at(-2), k, q)) uit.pop(); uit.push(q); los = uit.length > 1;
  }
  const z = p.at(-1); if (z && z[0] - uit.at(-1)[0] >= 3) uit.push(z); return metToppen(uit, p);
}
// Mijn dag telt een snelheid pas na drie metingen op rij. Door het uitdunnen viel dat stukje vaak weg, dus van elke vijf minuten blijven de snelste drie staan
function metToppen(uit, p) {
  const vast = l => { const per = new Map(); for (let i = 1; i < l.length - 1; i++) { const [a, b, c] = [l[i - 1], l[i], l[i + 1]], v = Math.min(a[4], b[4], c[4]); if (!(v > 5) || Math.max(a[3], b[3], c[3]) > VAAG || b[0] - a[0] > 10 || c[0] - b[0] > 10 || Math.round(b[0]) - Math.round(a[0]) < 1 || Math.round(c[0]) - Math.round(b[0]) < 1) continue; const k = Math.floor(b[0] / 300); if (!(per.get(k)?.v >= v)) per.set(k, { v, l: [a, b, c] }); } return per; };
  const er = vast(uit), erbij = []; for (const [k, x] of vast(p)) if (x.v > (er.get(k)?.v || 0) + .3) erbij.push(x.l); if (!erbij.length) return uit;
  const los = new Set(erbij.flat()), rond = new Set([...los].map(q => Math.round(q[0]))), tussen = q => erbij.some(l => q[0] > l[0][0] && q[0] < l[2][0]); return [...uit.filter(q => !los.has(q) && !rond.has(Math.round(q[0])) && !tussen(q)), ...los].sort((a, b) => a[0] - b[0]);
}
// ---------- klopt de klok van het bestand?
// hoe ver twee sporen op hetzelfde moment uit elkaar liggen: de middelste afstand in meters, of null als ze te weinig samen hebben. Allebei op volgorde van tijd
export function uitElkaar(a, b, schuif = 0) {
  const l = []; let i = 0; for (const q of b) { const s = q[0] + schuif; while (i < a.length && a[i][0] < s) i++; const v = a[i - 1], n = a[i]; if (!n) break; if (!v || n[0] - v[0] > 30) continue; const f = (s - v[0]) / (n[0] - v[0]); l.push(afstand([v[1] + (n[1] - v[1]) * f, v[2] + (n[2] - v[2]) * f], [q[1], q[2]])); }
  return l.length < 40 ? null : l.sort((x, y) => x - y)[l.length >> 1];
}
// begin van de eerste en de laatste keer minstens 80 meter omhoog; zonder hoogtes het begin en het eind
function klimTijden(p) {
  let laag = p[0], eerst = null, laatst = null, top = null; for (const q of p) { if (top) { if (q[5] > top[5]) top = q; else if (top[5] - q[5] > 30) { top = null; laag = q; } } else if (q[5] < laag[5] + 1) laag = q; else if (q[5] - laag[5] > 80) { eerst ??= laag[0]; laatst = laag[0]; top = q; } }
  return eerst == null ? [p[0][0], p.at(-1)[0]] : [eerst, laatst];
}
// Zonder tijdzone kan een tijd plaatselijk zijn of UTC. zone(s): hoeveel de klok in het skigebied voorloopt op UTC. eigen: wat Mijn dag zelf opnam, nu: nu in seconden
// Geeft hoeveel seconden erbij moet en waarom: spoor (ligt gelijk met Mijn dag), later (anders was het nog niet gebeurd), kop (de tijd bovenin), uren (de liften draaien dan), gok (allebei kan), vraag (geen van beide)
export function klokVan(o, { zone, eigen = [], nu = Infinity }) {
  const p = [...o.p].sort((a, b) => a[0] - b[0]), a = p[0][0], b = p.at(-1)[0], hier = -zone(a - zone(a)), keuzes = o.kaal ? [hier, 0] : [0, hier, -hier], uit = (schuif, hoe) => ({ schuif, hoe, keuzes, van: klimTijden(p)[0] });
  const ver = keuzes.map(s => uitElkaar(eigen, p, s)), i = ver.reduce((q, v, k) => v != null && (q < 0 || v < ver[q]) ? k : q, -1);
  if (i >= 0 && ver[i] < 120 && ver.every((v, k) => k === i || v == null || v > 300)) return uit(keuzes[i], 'spoor');
  if (!o.kaal) return { ...uit(0, null), botst: ver[0] > 1000 };
  if (b > nu + 120) return uit(hier, 'later');
  if (o.gemaakt) { const bij = keuzes.map(s => Math.min(Math.abs(o.gemaakt - a - s), Math.abs(o.gemaakt - b - s)) < 900); if (bij[0] !== bij[1]) return uit(keuzes[bij[0] ? 0 : 1], 'kop'); }
  const [t0, t1] = klimTijden(p), klok = s => (s + zone(s)) % 86400, kan = keuzes.map(s => klok(t0 + s) >= 8 * 3600 && klok(t1 + s) <= 17.25 * 3600 && t1 - t0 < 12 * 3600);
  return kan[0] ? uit(hier, kan[1] ? 'gok' : 'uren') : kan[1] ? uit(0, 'uren') : uit(hier, 'vraag');
}
export const schuifOp = (o, s) => s ? { ...o, p: o.p.map(q => [q[0] + s, ...q.slice(1)]) } : o;
// welke punten vallen in een gat van wat er al is? heeft: tijden op volgorde. Een gat is meer dan 45 s zonder meting
function inGaten(heeft, p, gat = 45, marge = 5) {
  const uit = []; let i = 0, laatst = -1;
  for (const q of p) {
    const s = Math.round(q[0]); if (s <= laatst) continue; while (i < heeft.length && heeft[i] < s) i++;
    const voor = i ? heeft[i - 1] : -Infinity, na = i < heeft.length ? heeft[i] : Infinity; if (na - voor <= gat || s - voor < marge || na - s < marge) continue; uit.push(q); laatst = s;
  }
  return uit;
}
// opnames -> per dag de punten binnen een gebied: [{ gebied, dag, apps, p, los }]; los: per opname apart, met de cijfers van de app zelf erbij. gebiedVan(ll) geeft een id of undefined, dagVan(Date) de datum
export function perDag(opnames, gebiedVan, dagVan) {
  const per = new Map(), kwart = new Map(), dagOp = s => { const k = Math.floor(s / 900); if (!kwart.has(k)) kwart.set(k, dagVan(new Date(k * 9e5))); return kwart.get(k); }; let buiten = 0;
  for (const { app, p, hun } of opnames) {
    const klopt = p.filter(q => q[3] <= 40).length > p.length / 3, hier = new Map(); // staat er in die kolom iets anders dan meters, dan telt hij niet mee
    for (const q of p) { if (klopt && q[3] > 40) continue; const g = gebiedVan([q[1], q[2]]); if (!g) { buiten++; continue; } const k = g + '|' + dagOp(q[0]); if (!hier.has(k)) hier.set(k, []); hier.get(k).push(klopt ? q : [q[0], q[1], q[2], 10, q[4], q[5]]); }
    for (const [k, l] of hier) { if (!per.has(k)) per.set(k, []); per.get(k).push({ app: app || 'een andere app', p: dunUit(l.sort((a, b) => a[0] - b[0])), ritten: hun?.filter(r => dagOp(r.t0) === k.split('|')[1] && (!r.ll || gebiedVan(r.ll) === k.split('|')[0])) || null }); }
  }
  // dezelfde dag uit twee apps: de langste is de basis, de rest vult alleen gaten
  const dagen = [...per].map(([k, l]) => {
    l.sort((a, b) => b.p.length - a.p.length); let p = [], apps = new Set();
    for (const o of l) { const n = p.length ? inGaten(p.map(q => Math.round(q[0])), o.p) : o.p; if (n.length) { apps.add(o.app); p = [...p, ...n].sort((a, b) => a[0] - b[0]); } }
    return { gebied: k.split('|')[0], dag: k.split('|')[1], apps: [...apps], p, los: l };
  });
  return { dagen: dagen.sort((a, b) => a.dag < b.dag ? -1 : 1), buiten };
}
// de cijfers van een dag zoals de andere app ze laat zien: alles van zijn afdalingen bij elkaar
export function hunDag(l) { const af = l?.filter(r => r.soort === 'af') || []; return af.length ? { af: af.length, liften: l.length - af.length, daal: Math.round(af.reduce((s, r) => s + r.daal, 0)), m: Math.round(af.reduce((s, r) => s + r.m, 0)), top: Math.max(...af.map(r => r.top)), van: Math.min(...l.map(r => r.t0)), tot: Math.max(...l.map(r => r.t1)) } : null; }
// een regel die uit een andere app komt krijgt een 1 achteraan, zodat we later nog weten wat Mijn dag zelf opnam
export const eigenPunten = t => leesPunten(t).filter(q => !q[6]);
const regel = (q, merk) => [Math.round(q[0]), q[1].toFixed(6), q[2].toFixed(6), Math.round(q[3]), q[4] >= 0 ? q[4].toFixed(1) : -1, Math.round(q[5]), ...(merk || q[6] ? [1] : [])].join(',');
// voegt punten toe aan wat er van die dag al staat, alleen waar niets gemeten is. De eigen regels blijven letterlijk staan
export function vulAan(eigen, p, merk = false) {
  const heeft = leesPunten(eigen).filter(q => q[3] <= 40).map(q => q[0]).sort((a, b) => a - b), nieuw = inGaten(heeft, p).map(q => regel(q, merk)); if (!nieuw.length) return { n: 0, had: heeft.length, tekst: eigen };
  const uit = []; let k = 0; for (const r of (eigen || '').split('\n').filter(r => r.trim())) { const s = parseFloat(r); while (k < nieuw.length && parseFloat(nieuw[k]) < s) uit.push(nieuw[k++]); uit.push(r); }
  return { n: nieuw.length, had: heeft.length, tekst: [...uit, ...nieuw.slice(k)].join('\n') + '\n' };
}
