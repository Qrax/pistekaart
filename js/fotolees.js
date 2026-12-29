// Leest uit een foto of filmpje wanneer en waar het gemaakt is, zonder het hele bestand in het geheugen te halen. Er gaat niets naar een server.
// JPG (ook .insp van Insta360), HEIC, AVIF, WebP en PNG: tijd, plek en 360-kenmerk uit EXIF en XMP. MP4, MOV, .insv en .360: tijd uit de kop, plek uit GoPro (GPMF), Insta360 (staart) of de telefoon.
// De vormen komen uit de openbare beschrijvingen: EXIF 2.32, ISO 14496-12, github.com/gopro/gpmf-parser, Google Photo Sphere XMP, en voor Insta360 wat ExifTool erover opschreef. Test: node test/fotolees.test.mjs
const STUK = 65536, KOP = 48e6; // een kop van een filmpje groter dan dit lezen we niet
const L1 = new TextDecoder('latin1'), U8 = new TextDecoder();

// een venster op het bestand: kleine stukjes, met de laatste paar in het geheugen
class Venster {
  constructor(blob) { this.b = blob; this.n = blob.size; this.stuk = new Map(); }
  async lees(a, n) { // DataView; korter als het bestand ophoudt
    n = Math.max(0, Math.min(n, this.n - a)); if (a < 0 || n <= 0) return new DataView(new ArrayBuffer(0));
    const i = Math.floor(a / STUK); if (Math.floor((a + n - 1) / STUK) !== i) return new DataView(await this.b.slice(a, a + n).arrayBuffer());
    let s = this.stuk.get(i); if (!s) { s = await this.b.slice(i * STUK, (i + 1) * STUK).arrayBuffer(); if (this.stuk.size > 7) this.stuk.delete(this.stuk.keys().next().value); this.stuk.set(i, s); }
    const o = a - i * STUK; return new DataView(s, o, Math.max(0, Math.min(n, s.byteLength - o)));
  }
}
const bytes = (v, a, n) => new Uint8Array(v.buffer, v.byteOffset + a, Math.max(0, Math.min(n, v.byteLength - a))), latijn = (v, a, n) => L1.decode(bytes(v, a, n)), vier = (v, a) => a + 4 <= v.byteLength ? latijn(v, a, 4) : '';
const knip = s => s.replace(/\0[\s\S]*$/, '').trim(), sub = (v, a, n) => new DataView(v.buffer, v.byteOffset + a, Math.max(0, Math.min(n, v.byteLength - a)));
// tijd zonder zone als seconden, alsof het UTC was. Een camera zonder ingestelde klok schrijft nullen
export const kaleTijd = s => { const m = /^\s*(\d{4})[:\-/. ]?(\d\d)[:\-/. ]?(\d\d)[T _]+(\d\d)[:.]?(\d\d)(?:[:.]?(\d\d))?/.exec(s || ''); if (!m) return null; const [, j, ma, d, u, mi, se] = m.map(Number), t = Date.UTC(j, ma - 1, d, u, mi, se || 0) / 1000; return j > 1990 && j < 2100 && ma > 0 && ma < 13 && d > 0 && d < 32 && u < 25 && mi < 60 ? t : null; };
const zone = s => { const m = /^\s*([+-])(\d\d):?(\d\d)/.exec(s || ''); return m ? (m[1] === '-' ? -1 : 1) * (m[2] * 3600 + m[3] * 60) : /^\s*Z/.test(s || '') ? 0 : null; };
const plek = (lon, lat) => Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (Math.abs(lat) > 1e-4 || Math.abs(lon) > 1e-4) ? [+lon.toFixed(6), +lat.toFixed(6)] : null;

// ---------- EXIF: een TIFF-mapje met velden
const MAAT = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
function map_(v, o, le) {
  const uit = new Map(); if (o + 2 > v.byteLength || o < 8) return uit; const n = Math.min(v.getUint16(o, le), 400);
  for (let i = 0; i < n; i++) {
    const p = o + 2 + i * 12; if (p + 12 > v.byteLength) break; const id = v.getUint16(p, le), soort = v.getUint16(p + 2, le), k = v.getUint32(p + 4, le), m = MAAT[soort]; if (!m || k > 70000) continue; const a = m * k > 4 ? v.getUint32(p + 8, le) : p + 8; if (a + m * k > v.byteLength) continue;
    if (soort === 2) { uit.set(id, knip(latijn(v, a, k))); continue; } const l = [];
    for (let j = 0; j < Math.min(k, 64); j++) { const q = a + j * m; l.push(soort === 3 ? v.getUint16(q, le) : soort === 4 ? v.getUint32(q, le) : soort === 5 ? v.getUint32(q, le) / (v.getUint32(q + 4, le) || NaN) : soort === 9 ? v.getInt32(q, le) : soort === 10 ? v.getInt32(q, le) / (v.getInt32(q + 4, le) || NaN) : soort === 8 ? v.getInt16(q, le) : soort === 11 ? v.getFloat32(q, le) : soort === 12 ? v.getFloat64(q, le) : v.getUint8(q)); }
    uit.set(id, l);
  }
  return uit;
}
export function leesExif(v) { // v begint bij II of MM
  const orde = vier(v, 0), le = orde.startsWith('II'); if (!le && !orde.startsWith('MM') || v.byteLength < 14 || v.getUint16(2, le) !== 42) return null;
  const w = (m, k) => { const q = m.get(k); return Array.isArray(q) ? q[0] : q; }, t = (m, k) => { const q = m.get(k); return typeof q === 'string' ? q : ''; };
  const m0 = map_(v, v.getUint32(4, le), le), me = map_(v, w(m0, 0x8769) || 0, le), mg = map_(v, w(m0, 0x8825) || 0, le), uit = { merk: t(m0, 0x10f), model: t(m0, 0x110), draai: w(m0, 0x112) || 1 };
  uit.lokaal = kaleTijd(t(me, 0x9003)) ?? kaleTijd(t(me, 0x9004)) ?? kaleTijd(t(m0, 0x132)); const z = zone(t(me, 0x9011)) ?? zone(t(me, 0x9012)) ?? zone(t(me, 0x9010)); if (z != null) uit.zone = z;
  if (w(me, 0xa002) && w(me, 0xa003)) uit.maat = [w(me, 0xa002), w(me, 0xa003)];
  const g = (k, r, min) => { const q = mg.get(k); return Array.isArray(q) && q.length >= 3 ? (q[0] + (q[1] || 0) / 60 + (q[2] || 0) / 3600) * (t(mg, r).toUpperCase().startsWith(min) ? -1 : 1) : NaN; };
  if (!t(mg, 9).toUpperCase().startsWith('V')) { const ll = plek(g(4, 3, 'W'), g(2, 1, 'S')); if (ll) { uit.ll = ll; const h = w(mg, 6); if (Number.isFinite(h)) uit.h = Math.round(w(mg, 5) === 1 ? -h : h); const f = w(mg, 0x1f); if (f > 0 && f < 1e5) uit.nauw = Math.round(f); }
    const d = /^(\d{4})[:\-](\d\d)[:\-](\d\d)/.exec(t(mg, 0x1d)), u = mg.get(7); if (d && Array.isArray(u) && u.every(Number.isFinite) && u.length > 2 && +d[1] > 2000) uit.gps = Date.UTC(d[1], d[2] - 1, d[3], u[0], u[1], u[2]) / 1000; }
  const k = w(mg, 0x11); if (Number.isFinite(k)) uit.koers = Math.round(k); return uit;
}
function leesXmp(s) { // het 360-kenmerk van Google, dat alle 360-camera's schrijven
  const w = n => new RegExp(`GPano:${n}(?:="([^"]*)"|>([^<]*)<)`).exec(s)?.slice(1).find(q => q != null); if (!/equirectangular/i.test(w('ProjectionType') || '')) return null;
  const n = k => +w(k) || 0, [b, h, x, y, W, H] = ['CroppedAreaImageWidthPixels', 'CroppedAreaImageHeightPixels', 'CroppedAreaLeftPixels', 'CroppedAreaTopPixels', 'FullPanoWidthPixels', 'FullPanoHeightPixels'].map(n);
  return { bol: 'equi', ...(b && W && H && (b < W || h < H) ? { deel: [x / W, y / H, b / W, h / H].map(q => +q.toFixed(4)) } : {}), ...(w('PoseHeadingDegrees') != null && n('PoseHeadingDegrees') >= 0 ? { koers: Math.round(n('PoseHeadingDegrees')) } : {}) };
}
const mengt = (uit, x) => { for (const k in x || {}) if (x[k] != null && x[k] !== '' && uit[k] == null) uit[k] = x[k]; return uit; };

// ---------- JPG
async function jpg(z) {
  const uit = {}; let p = 2;
  for (let i = 0; i < 400; i++) {
    const v = await z.lees(p, 4); if (v.byteLength < 4 || v.getUint8(0) !== 255) break; const m = v.getUint8(1); if (m === 255) { p++; continue; } if (m === 0xda || m === 0xd9) break; const n = v.getUint16(2); if (n < 2) break;
    if (m === 0xe1) { const s = await z.lees(p + 4, n - 2), kop = latijn(s, 0, 30); if (kop.startsWith('Exif\0')) mengt(uit, leesExif(sub(s, 6, n))); else if (kop.startsWith('http://ns.adobe.com/xap/1.0/\0')) mengt(uit, leesXmp(U8.decode(bytes(s, 29, n)))); }
    else if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { const s = await z.lees(p + 5, 4); if (s.byteLength === 4) uit.beeld = [s.getUint16(2), s.getUint16(0)]; }
    p += 2 + n;
  }
  if (uit.beeld) uit.maat = uit.beeld; delete uit.beeld; return uit;
}
// ---------- HEIC en AVIF: EXIF en XMP staan als losse stukken in de meta-doos
const dozen = function* (v, a = 0, z = v.byteLength) { while (a + 8 <= z) { let n = v.getUint32(a), k = 8; if (n === 1) { if (a + 16 > z) return; n = Number(v.getBigUint64(a + 8)); k = 16; } else if (!n) n = z - a; if (n < k) return; yield { t: vier(v, a + 4), a: a + k, n: Math.min(n - k, z - a - k), heel: n - k }; a += n; } };
async function heic(z) {
  const uit = {}; let meta = null; for await (const d of buiten(z)) if (d.t === 'meta') { if (d.n < 8e6) meta = await z.lees(d.a, d.n); break; } if (!meta) return uit;
  const soort = new Map(), plaats = new Map(); let idat = 0;
  for (const d of dozen(meta, 4)) {
    if (d.t === 'idat') idat = d.a;
    if (d.t === 'iinf') { const v0 = meta.getUint8(d.a); for (const e of dozen(meta, d.a + (v0 ? 8 : 6), d.a + d.n)) if (e.t === 'infe') { const v = meta.getUint8(e.a); if (v < 2) continue; const id = v > 2 ? meta.getUint32(e.a + 4) : meta.getUint16(e.a + 4), o = e.a + (v > 2 ? 10 : 8), t = vier(meta, o); soort.set(id, t === 'mime' ? latijn(meta, o + 4, e.a + e.n - o - 4) : t); } }
    if (d.t === 'iloc') { let p = d.a; const v = meta.getUint8(p), m = meta.getUint16(p + 4), A = m >> 12, B = m >> 8 & 15, C = m >> 4 & 15, I = v ? m & 15 : 0, g = n => { const w = n === 8 ? Number(meta.getBigUint64(p)) : n === 4 ? meta.getUint32(p) : n === 2 ? meta.getUint16(p) : 0; p += n; return w; }; p += 6; let k = g(v < 2 ? 2 : 4);
      while (k-- && p < d.a + d.n) { const id = g(v < 2 ? 2 : 4), hoe = v ? g(2) & 15 : 0; g(2); const basis = g(C), st = []; let e = g(2); while (e--) { g(I); st.push([basis + g(A), g(B)]); } plaats.set(id, { hoe, st }); } }
  }
  for (const [id, t] of soort) {
    const x = t === 'Exif', q = plaats.get(id); if (!x && !t.includes('rdf+xml') || !q?.st.length) continue; const [a, n] = q.st[0], v = q.hoe === 1 ? sub(meta, idat + a, n) : q.hoe ? null : await z.lees(a, Math.min(n, 4e6)); if (!v || v.byteLength < 16) continue;
    if (!x) { mengt(uit, leesXmp(U8.decode(bytes(v, 0, n)))); continue; } for (let i = 4; i < 64 && i + 14 < v.byteLength; i++) if (['II*\0', 'MM\0*'].includes(vier(v, i))) { mengt(uit, leesExif(sub(v, i, n))); break; }
  }
  delete uit.draai; return uit; // de browser draait HEIC zelf al goed
}
async function webp(z) { const uit = {}; let p = 12; for (let i = 0; i < 60; i++) { const v = await z.lees(p, 8); if (v.byteLength < 8) break; const t = vier(v, 0), n = v.getUint32(4, true); if (t === 'EXIF') { const s = await z.lees(p + 8, Math.min(n, 4e6)); mengt(uit, leesExif(latijn(s, 0, 4) === 'Exif' ? sub(s, 6, n) : s)); } if (t === 'XMP ') mengt(uit, leesXmp(U8.decode(bytes(await z.lees(p + 8, Math.min(n, 4e6)), 0, n)))); p += 8 + n + (n & 1); } return uit; }
async function png(z) { const uit = {}; let p = 8; for (let i = 0; i < 400; i++) { const v = await z.lees(p, 8); if (v.byteLength < 8) break; const n = v.getUint32(0), t = vier(v, 4); if (t === 'IEND') break; if (t === 'eXIf') mengt(uit, leesExif(await z.lees(p + 8, Math.min(n, 4e6)))); p += 12 + n; } return uit; }

// ---------- MP4 en MOV
async function* buiten(z) { let a = 0; for (let i = 0; i < 4000 && a + 8 <= z.n; i++) { const v = await z.lees(a, 16); let n = v.getUint32(0), k = 8; if (n === 1 && v.byteLength === 16) { n = Number(v.getBigUint64(8)); k = 16; } else if (!n) n = z.n - a; if (n < k) return; yield { t: vier(v, 4), a: a + k, n: Math.min(n - k, z.n - a - k) }; a += n; } }
const kind = (v, d, ...pad) => { for (const t of pad) { let q = null; for (const e of dozen(v, d.a, d.a + d.n)) if (e.t === t) { q = e; break; } if (!q) return null; d = q; } return d; };
const EEUW = 2082844800; // van 1904 naar 1970
const iso6709 = s => { const m = /([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)?/.exec(s || ''); if (!m) return null; const ll = plek(+m[2], +m[1]); return ll && { ll, ...(m[3] ? { h: Math.round(+m[3]) } : {}) }; };
function appleVelden(v, d) { // moov/meta met keys en ilst
  const a = v.getUint32(d.a) === 0 && vier(v, d.a + 4) !== 'hdlr' ? 4 : 0, m = { a: d.a + a, n: d.n - a }, k = kind(v, m, 'keys'), l = kind(v, m, 'ilst'), uit = {}; if (!k || !l) return uit;
  const namen = []; let p = k.a + 8; for (let i = v.getUint32(k.a + 4); i-- > 0 && p + 8 <= k.a + k.n;) { const n = v.getUint32(p); if (n < 8) break; namen.push(latijn(v, p + 8, n - 8)); p += n; }
  for (const e of dozen(v, l.a, l.a + l.n)) { const i = v.getUint32(e.a - 4), q = kind(v, e, 'data'); if (q && namen[i - 1] && q.n > 8) uit[namen[i - 1].replace('com.apple.quicktime.', '')] = U8.decode(bytes(v, q.a + 8, q.n - 8)); } return uit;
}
async function film(z) {
  const uit = { soort: 'film' }; let kop = null; for await (const d of buiten(z)) if (d.t === 'moov') { kop = d; break; } if (!kop) return uit; const heel = kop.n <= KOP, v = await z.lees(kop.a, heel ? kop.n : 1e6), M = { a: 0, n: v.byteLength };
  const mv = kind(v, M, 'mvhd'); if (mv) { const w = v.getUint8(mv.a), t = w ? Number(v.getBigUint64(mv.a + 4)) : v.getUint32(mv.a + 4), sch = v.getUint32(mv.a + (w ? 20 : 12)), n = w ? Number(v.getBigUint64(mv.a + 24)) : v.getUint32(mv.a + 16); if (t > EEUW + 631152000) uit.kop = t - EEUW; if (sch) uit.duur = Math.round(n / sch * 10) / 10; }
  const u = kind(v, M, 'udta'); if (u) for (const e of dozen(v, u.a, u.a + u.n)) { if (e.t === '\u00a9xyz') mengt(uit, iso6709(latijn(v, e.a + 4, e.n - 4))); if (e.t === 'GPMF') { const n = naamGpmf(sub(v, e.a, e.n)); if (n) mengt(uit, { merk: 'GoPro', model: n }); } if (e.t === '\u00a9mak') mengt(uit, { merk: knip(latijn(v, e.a + 4, e.n - 4)) }); if (e.t === '\u00a9mod') mengt(uit, { model: knip(latijn(v, e.a + 4, e.n - 4)) }); if (e.t === 'FIRM') uit.merk ||= 'GoPro'; }
  const me = kind(v, M, 'meta'); if (me) { const q = appleVelden(v, me); mengt(uit, iso6709(q['location.ISO6709'])); mengt(uit, { merk: q.make, model: q.model }); const t = kaleTijd(q.creationdate), s = zone((q.creationdate || '').slice(19).replace(/^\.\d+/, '')); if (t != null) { uit.lokaal = t; if (s != null) uit.zone = s; } }
  for (const e of dozen(v)) if (e.t === 'trak') {
    const h = kind(v, e, 'mdia', 'hdlr'), s = h ? vier(v, h.a + 8) : ''; if (s === 'vide' && !uit.maat) { const k = kind(v, e, 'tkhd'); if (k) { const w = [v.getUint32(k.a + k.n - 8) / 65536, v.getUint32(k.a + k.n - 4) / 65536].map(Math.round); if (w[0] && w[1]) uit.maat = w; } }
    for (const q of dozen(v, e.a, e.a + e.n)) if (q.t === 'uuid' && /Spherical>\s*true|equirectangular/i.test(latijn(v, q.a, q.n))) uit.bol = 'equi'; const sd = kind(v, e, 'mdia', 'minf', 'stbl', 'stsd');
    if (s === 'vide' && sd && /sv3d[\s\S]{0,200}equi/.test(latijn(v, sd.a, sd.n))) uit.bol = 'equi'; if (sd && vier(v, sd.a + 12) === 'gpmd') { uit.merk ||= 'GoPro'; mengt(uit, await gopro(z, v, e)); }
  }
  return uit;
}

// ---------- GoPro: een spoor met metingen, ongeveer een pakje per seconde. We lezen alleen de pakjes die nodig zijn
const RECHT = { b: [1, 'getInt8'], B: [1, 'getUint8'], s: [2, 'getInt16'], S: [2, 'getUint16'], l: [4, 'getInt32'], L: [4, 'getUint32'], f: [4, 'getFloat32'] };
function* klv(v, a = 0, z = v.byteLength) { while (a + 8 <= z) { const k = vier(v, a), t = v.getUint8(a + 4), m = v.getUint8(a + 5), n = v.getUint16(a + 6), l = m * n; if (k === '\0\0\0\0') return; yield { k, t: t ? String.fromCharCode(t) : '', m, n, a: a + 8, l: Math.min(l, z - a - 8) }; a += 8 + (l + 3 & ~3); } }
const waarden = (v, q) => { const r = RECHT[q.t]; if (!r) return []; const uit = []; for (let p = q.a; p + r[0] <= q.a + q.l; p += r[0]) uit.push(v[r[1]](p)); return uit; };
function naamGpmf(v) { let n = ''; for (const d of klv(v)) { if (d.k === 'DEVC' || d.k === 'STRM') { n ||= naamGpmf(sub(v, d.a, d.l)); continue; } if (d.k === 'MINF') return knip(latijn(v, d.a, d.l)); if (d.k === 'DVNM') n ||= knip(latijn(v, d.a, d.l)); } return /^(?:Camera|GoPro)?$|Global Settings|Calibration|Highlights/.test(n) ? '' : n; }
export function gpsUitGpmf(v) { // de metingen uit een pakje: { p: [[lon, lat, h, m/s]], utc, vast, model }
  const uit = { p: [], utc: null, vast: 0, model: naamGpmf(v) };
  for (const d of klv(v)) if (d.k === 'DEVC') for (const s of klv(v, d.a, d.a + d.l)) if (s.k === 'STRM') {
    let sch = [], fix = null, dop = null, utc = null, vorm = ''; for (const q of klv(v, s.a, s.a + s.l)) {
      if (q.k === 'SCAL') sch = waarden(v, q); else if (q.k === 'GPSF') fix = waarden(v, q)[0]; else if (q.k === 'GPSP') dop = waarden(v, q)[0] / 100; else if (q.k === 'TYPE') vorm = latijn(v, q.a, q.l);
      else if (q.k === 'GPSU') { const m = /^(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d(?:\.\d+)?)/.exec(latijn(v, q.a, q.l)); if (m) utc = Date.UTC(2000 + +m[1], m[2] - 1, m[3], m[4], m[5], 0) / 1000 + +m[6]; }
      else if (q.k === 'GPS5' && q.m === 20 && sch.length) { if (!(fix >= 2) || dop > 10) continue; const S = i => sch[i] || sch[0]; for (let p = q.a; p + 20 <= q.a + q.l; p += 20) { const w = [0, 1, 2, 3].map(i => v.getInt32(p + i * 4) / S(i)), ll = plek(w[1], w[0]); if (ll) uit.p.push([...ll, Math.round(w[2]), +w[3].toFixed(1)]); } uit.vast = fix; if (utc) uit.utc = utc; }
      else if (q.k === 'GPS9' && q.m === 32 && vorm.startsWith('lllllllSS') && sch.length > 7) for (let p = q.a; p + 32 <= q.a + q.l; p += 32) { const w = [0, 1, 2, 3, 4, 5, 6].map(i => v.getInt32(p + i * 4) / sch[i]), f = v.getUint16(p + 30), ll = plek(w[1], w[0]); if (f < 2 || v.getUint16(p + 28) / sch[7] > 10 || !ll) continue; if (!uit.p.length) { uit.utc = 946684800 + w[5] * 86400 + w[6]; uit.vast = f; } uit.p.push([...ll, Math.round(w[2]), +w[3].toFixed(1)]); }
    }
  }
  return uit;
}
async function gopro(z, v, trak) { // waar elk pakje staat: stsz (grootte), stsc (per brok), stco of co64 (plaats), stts (duur)
  const T = (...p) => kind(v, trak, 'mdia', 'minf', 'stbl', ...p), sz = T('stsz'), sc = T('stsc'), co = T('stco') || T('co64'), ts = T('stts'), md = kind(v, trak, 'mdia', 'mdhd'); if (!sz || !sc || !co || !ts || !md) return null;
  const groot = co.t === 'co64', n = v.getUint32(sz.a + 8), vast = v.getUint32(sz.a + 4), nb = v.getUint32(co.a + 4), ns = v.getUint32(sc.a + 4), S = v.getUint32(md.a + (v.getUint8(md.a) ? 20 : 12)) || 1000, plaats = [], maat = i => vast || (sz.a + 12 + i * 4 + 4 <= v.byteLength ? v.getUint32(sz.a + 12 + i * 4) : 0);
  for (let b = 0, r = 0; b < nb && plaats.length < n && plaats.length < 2e5; b++) { while (r + 1 < ns && v.getUint32(sc.a + 8 + (r + 1) * 12) <= b + 1) r++; const per = v.getUint32(sc.a + 8 + r * 12 + 4); let o = groot ? Number(v.getBigUint64(co.a + 8 + b * 8)) : v.getUint32(co.a + 8 + b * 4); for (let i = 0; i < per && plaats.length < n; i++) { plaats.push(o); o += maat(plaats.length - 1); } }
  const duur = v.getUint32(ts.a + 4) ? v.getUint32(ts.a + 12) / S : 1, uit = { merk: 'GoPro' }, lees = async i => maat(i) < 3e5 ? gpsUitGpmf(await z.lees(plaats[i], maat(i))) : null;
  // de eerste minuut heeft een GoPro vaak nog geen plek: eerst dicht op elkaar zoeken, daarna steeds verder
  let i = 0; for (let k = 0; i < plaats.length && k < 140; k++, i += k < 90 ? 1 : k - 88) { const q = await lees(i); if (!q) continue; uit.model ||= q.model; if (!q.p.length) continue; uit.ll = q.p[0].slice(0, 2); uit.h = q.p[0][2]; uit.na = Math.round(i * duur); if (q.utc) uit.gps = q.utc - i * duur; break; }
  return uit;
}

// ---------- Insta360: achter het gewone bestand staat een staart met eigen stukken, van achter naar voren
async function insta(z) {
  const s = await z.lees(z.n - 78, 78); if (s.byteLength < 78 || latijn(s, 46, 32) !== '8db42d694ccc418790edff439fe026bf') return null; const uit = { merk: 'Insta360' }, begin = z.n - s.getUint32(38, true); let v = s, e = z.n - 78;
  for (let i = 0; i < 60; i++) {
    const id = v.getUint16(0, true), n = v.getUint32(2, true), a = e - n; if (a < begin || !n && id) break;
    if (id === 0x700) { const g = await z.lees(a, Math.min(n, 53 * 4000)); for (let p = 0; p + 53 <= g.byteLength; p += 53) { if (latijn(g, p + 10, 1) !== 'A') continue; const ns = latijn(g, p + 19, 1), ew = latijn(g, p + 28, 1); if (!'NS'.includes(ns) || !'EWO'.includes(ew)) continue; const la = Math.abs(g.getFloat64(p + 11, true)), lo = Math.abs(g.getFloat64(p + 20, true)), ll = plek(ew === 'E' ? lo : -lo, ns === 'S' ? -la : la); if (!ll) continue; uit.ll = ll; uit.h = Math.round(g.getFloat64(p + 45, true)); const t = g.getUint32(p, true); if (t > 1.2e9) uit.gps = t; break; } }
    if (id === 0x101) { const g = await z.lees(a, Math.min(n, 4000)); for (let p = 0, k = 0; k < 3 && p + 2 <= g.byteLength; k++) { const t = g.getUint8(p), l = g.getUint8(p + 1); if (t === 0x12) uit.model = knip(latijn(g, p + 2, l)); p += 2 + l; } }
    if (id === 0x200 && n < 3e6) { const g = await z.lees(a, n); if (g.byteLength > 4 && g.getUint16(0) === 0xffd8) uit.voorbeeld = new Uint8Array(bytes(g, 0, n)); }
    e = a - 6; if (e < begin) break; v = await z.lees(e, 6); if (v.byteLength < 6) break;
  }
  return uit;
}

// ---------- alles bij elkaar
// tijden: u = zeker moment (seconden sinds 1970), l = wat de klok van de camera aangaf, zonder zone. gps = het moment volgens de satellieten
const BOLCAM = /theta|gear 360|gopro max|\bmax ?2?\b|insta360|one x|\bx[2-5]\b|one r|qoocam|evo|pixpro/i, NAAM = /(?:^|[^\d])(20\d\d)[-_.]?([01]\d)[-_.]?([0-3]\d)[ _T-]+(?:at )?([0-2]\d)[-_.h:]?([0-5]\d)[-_.m:]?([0-5]\d)/;
export async function leesFoto(blob, naam = blob.name || '') {
  const z = new Venster(blob), k = await z.lees(0, 16), ext = (/\.(\w{2,4})$/.exec(naam)?.[1] || '').toLowerCase(), merk = vier(k, 8), uit = { soort: 'foto' }; let q = null;
  try {
    if (k.byteLength > 3 && k.getUint16(0) === 0xffd8) q = await jpg(z); else if (vier(k, 0) === 'RIFF' && merk === 'WEBP') q = await webp(z); else if (k.byteLength > 7 && k.getUint32(0) === 0x89504e47) q = await png(z);
    else if (vier(k, 4) === 'ftyp' && /^(?:hei|hev|mif1|msf1|avi[fs])/.test(merk)) { q = await heic(z); uit.heic = !merk.startsWith('avi'); } else if (['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip', 'pnot'].includes(vier(k, 4))) q = await film(z);
    else if (k.byteLength > 3 && k.getUint32(0) === 0x1a45dfa3) q = { soort: 'film' };
    else if (/^(gif|bmp|jpe?g|png|hei[cf]|dng)$/.test(ext) || /^image\//.test(blob.type || '')) q = {}; else return null;
  } catch (e) { console.warn('foto', e); q = { half: true, ...(/^(mp4|mov|insv|360|m4v|lrv|3gp)$/.test(ext) ? { soort: 'film' } : {}) }; } // de tijd komt dan uit de naam
  Object.assign(uit, q); const i = await insta(z).catch(() => null); if (i) { for (const w of ['ll', 'h', 'gps', 'voorbeeld', 'merk', 'model']) if (i[w] != null) uit[w] = i[w]; }
  const is360 = ext === '360' || ext === 'insv' || ext === 'insp', m = uit.maat, cam = [uit.merk, uit.model].filter(Boolean); if (cam.length === 2 && cam[1].toLowerCase().startsWith(cam[0].split(' ')[0].toLowerCase())) cam.shift(); uit.cam = cam.join(' ').slice(0, 60); delete uit.merk; delete uit.model;
  if (is360 && uit.bol !== 'equi') uit.bol = ext === '360' ? 'eac' : 'vis'; else if (!uit.bol && m && Math.abs(m[0] / m[1] - 2) < .004 && m[0] >= 2000 && uit.soort === 'foto') uit.bol = BOLCAM.test(uit.cam) ? 'equi' : 'mis';
  if (uit.duur === 0) delete uit.duur;
  // welke tijd telt. Telefoons schrijven in een filmpje UTC; GoPro, Insta360 en DJI schrijven er de klok van de camera in
  const n = NAAM.exec(naam), uitNaam = n ? kaleTijd(`${n[1]}:${n[2]}:${n[3]} ${n[4]}:${n[5]}:${n[6]}`) : null;
  if (uit.lokaal != null) { uit.l = uit.lokaal; uit.t = 'camera'; if (uit.zone != null) { uit.u = uit.lokaal - uit.zone; uit.t = 'zone'; } }
  else if (uit.soort === 'film' && /insta360/i.test(uit.cam) && uitNaam != null) { uit.l = uitNaam; uit.t = 'naam'; }
  else if (uit.kop != null) { if (/gopro|insta360|dji|osmo/i.test(uit.cam) || is360) { uit.l = uit.kop; uit.t = 'camera'; } else { uit.u = uit.kop; uit.t = 'kop'; } }
  else if (uitNaam != null) { if (/^PXL_/.test(naam)) uit.u = uitNaam; else uit.l = uitNaam; uit.t = 'naam'; }
  else if (blob.lastModified > 9e11) { uit.u = Math.round(blob.lastModified / 1000); uit.t = 'bestand'; }
  if (uit.gps != null) uit.gps = Math.round(uit.gps); for (const w of ['lokaal', 'zone', 'kop']) delete uit[w]; return uit;
}
