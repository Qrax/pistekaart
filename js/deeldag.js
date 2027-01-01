// Deel je dag: een plaatje of een kort filmpje van je skidag, met de kaart, alle paden die je reed, de cijfers en je eigen foto.
// Alles wordt op de telefoon gemaakt en bewaard; er gaat niets naar een server.
// Wat erop komt staat in een 'bron': je eigen dag (hieronder), die van de groep (groepsdag.js) of je hele reis (reis.js). Een bron heeft punten (pt), koppen, cijfers en soms een lijst met namen.
// De reis geeft ook een 'verhaal' mee: hoe het filmpje de dagen en foto's over de tijd verdeelt.
import { ml } from './kaart.js';
import { GB } from './gebied.js';
import { kaartBeelden } from './iconen.js';
import { afstand } from './route.js';
import { bewaar, datum, getal, haal, klok, meters, regels, ROND_THUIS } from './hulp.js';
import { stijlBeelden } from './stijlen.js';

const LETTER = '-apple-system, BlinkMacSystemFont, Inter, sans-serif', FOTOS = 'pistekaart-fotos';
const MAAT = { verhaal: [1080, 1920], bericht: [1080, 1350] };
const FILM = { b: 720, h: 1280, begin: 900, rit: 10800, slot: 3300, zoom: 1.5 }; // milliseconden, samen 15 seconden
const VERBERG = /^(n-plek|n-cam|n-rij|n-liftpunt|n-lift|n-punt|n-punt-t|n-punt-b|n-busnaam|bus(?:net|lijn).*|n-plaats2|piste-pijl|route.*|keuze.*|nauw|vlak|raak.*|dagspoor.*|n-teken|sneeuw|n-sneeuw|zon-.*|jacht.*|af|af-rand|s-(pijl|punt|lamp|keuze.*|route.*))$/;
const glad = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const doek = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// ---------- foto van de dag: verkleind, een per dag, alleen in de opslag van deze telefoon
const memo = new Map(), sleutel = d => new URL('foto-van-de-dag/' + d, location.href).href;
const opslag = () => 'caches' in window ? caches.open(FOTOS) : null;
async function fotoVan(d) { // { img, url } of null
  if (memo.has(d)) return memo.get(d);
  const r = await (await opslag())?.match(sleutel(d)), f = r ? await laadFoto(await r.blob()).catch(() => null) : null; memo.set(d, f); return f;
}
async function laadFoto(blob) { const url = URL.createObjectURL(blob), img = new Image(); img.src = url; try { await img.decode(); } catch (e) { URL.revokeObjectURL(url); throw e; } return { img, url }; }
async function bewaarFoto(d, bestand) {
  const { img, url } = await laadFoto(bestand), s = Math.min(1, 2160 / Math.max(img.naturalWidth, img.naturalHeight)), c = doek(Math.round(img.naturalWidth * s), Math.round(img.naturalHeight * s));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
  const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88)); if (!b) throw new Error('geen beeld');
  await (await opslag())?.put(sleutel(d), new Response(b, { headers: { 'content-type': 'image/jpeg', 'content-length': String(b.size) } })); vergeet(d); zetPunt(d, null); memo.set(d, await laadFoto(b));
}
const zetPunt = (d, p) => { const l = haal('fotopunt', {}); if (p) l[d] = p.map(v => +v.toFixed(3)); else delete l[d]; bewaar('fotopunt', l); };
function vergeet(d) { const f = memo.get(d); if (f) URL.revokeObjectURL(f.url); memo.delete(d); }
async function wisFoto(d) { vergeet(d); zetPunt(d, null); await (await opslag())?.delete(sleutel(d)); }

// ---------- de rit: punten met kleur, zonder het stuk rond Thuis
function rit(q, tempo, heel) { // heel: ook het stuk rond Thuis, alleen voor je eigen scherm
  const { p, h, u } = q, soort = new Array(p.length).fill(null), nr = new Array(p.length).fill(0); let af = 0, weg = false;
  for (const x of u.delen) { if (x.soort === 'af') af++; if (x.a != null) for (let i = x.a; i <= x.b; i++) { soort[i] = x.soort; nr[i] = af; } }
  const thuis = heel ? null : haal('thuis', null)?.ll, uit = []; let los = true;
  for (let i = 0; i < p.length; i++) {
    const ll = [p[i][1], p[i][2]]; if (thuis && afstand(ll, thuis) < ROND_THUIS) { los = weg = true; continue; }
    const v = i && !(p[i][4] > 0) ? afstand([p[i - 1][1], p[i - 1][2]], ll) / Math.max(1, p[i][0] - p[i - 1][0]) : p[i][4], s = soort[i];
    uit.push({ ll, t: p[i][0], v, h: h[i], s, nr: nr[i], los }); los = false;
  }
  // kleur naar snelheid, over een paar metingen gemiddeld, anders verspringt hij te vaak
  uit.forEach((x, i) => { const w = uit.slice(Math.max(0, i - 4), i + 5).filter(y => y.s === x.s), v = w.reduce((a, y) => a + y.v, 0) / w.length; x.k = x.s === 'af' ? tempo.find(t => v < t[0])[1] : x.s === 'lift' ? '#33425c' : '#8e8e93'; });
  return { pt: uit, af, weg };
}

// ---------- de kaart als plaatje: een tweede kaart buiten beeld, in het formaat van het plaatje
// een brede lage kaart laat zien waar het hoogtebeeld ophoudt: die kanten lopen weg, in het donker in de kleur van het vak eronder
function randWeg(g, c, m, schaal) {
  const y = m.getCenter().lat, a = m.project([GB.kader[0], y]).x * schaal, b = m.project([GB.kader[2], y]).x * schaal, kant = (x0, x1, van, tot) => { const k = document.documentElement.classList.contains('donker') ? [10, 22, 48] : [...g.getImageData(van < tot ? 1 : c.width - 2, c.height >> 1, 1, 1).data.slice(0, 3)], vol = `rgb(${k})`, leeg = `rgba(${k},0)`, l = g.createLinearGradient(van, 0, tot, 0); l.addColorStop(0, vol); l.addColorStop(1, leeg); g.fillStyle = l; g.fillRect(x0, 0, x1 - x0, c.height); };
  if (a > 0) kant(0, a + 130, a, a + 130); if (b < c.width) kant(b - 130, c.width, b, b - 130);
}
// wacht tot de tekening echt klaar is; neem je hem eerder over, dan staat het scherm zo lang stil
async function getekend(c) {
  const gl = c.getContext('webgl2'), s = gl?.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush();
  for (let i = 0; i < 300 && gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await new Promise(ok => setTimeout(ok, 10)); gl.deleteSync(s);
}
// blijft staan tot je weg() zegt, zodat reis.js er meer beelden van dezelfde maat mee kan maken
async function buitenKaart(map, pt, w, h, schaal, rand) {
  const el = Object.assign(document.createElement('div'), { style: `position:fixed;left:-20000px;top:0;width:${w}px;height:${h}px`, inert: true }); document.body.append(el);
  const st = map.getStyle(); delete st.terrain; delete st.sky; for (const l of st.layers) if (map.letters_?.[l.id]) l.layout = { ...l.layout, 'text-size': map.letters_[l.id] }; // grotere letters gelden niet voor een beeld om te delen
  st.layers = st.layers.filter(l => !VERBERG.test(l.id)).map(l => l.id === 'dag-waas' ? { ...l, layout: { visibility: 'visible' }, paint: { ...l.paint, 'background-opacity': .42 } } : l);
  const grens = l => { const b = new ml.LngLatBounds(); l.forEach(p => b.extend(p.ll)); return b; }, zeef = {}; let m, vers = true; const weg = () => { m?.remove(); el.remove(); };
  try {
    m = new ml.Map({ container: el, style: st, bounds: grens(pt), fitBoundsOptions: { padding: rand, maxZoom: 14.6 }, interactive: false, attributionControl: false, fadeDuration: 0, pixelRatio: schaal, maxCanvasSize: [4096, 4096], canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true } });
    m.once('style.load', () => { kaartBeelden(m); stijlBeelden(m, map); }); await new Promise(ok => { m.once('load', ok); setTimeout(ok, 9000); });
  } catch (e) { weg(); throw e; }
  // kaal: ook een beeld zonder lijn, voor het filmpje
  async function beeld(pt, rand, namen, { zij, kaal } = {}) {
    if (!vers) m.fitBounds(grens(pt), { padding: rand, maxZoom: 14.6, duration: 0 }); vers = false;
    // niet voorbij de rand van de kaart kijken als dat te vermijden is
    const src = st.sources.relief?.bounds, z = m.getBounds(); if (src) {
      const g = src, c = m.getCenter();
      const dx = z.getEast() - z.getWest() > g[2] - g[0] ? 0 : Math.max(0, g[0] - z.getWest()) - Math.max(0, z.getEast() - g[2]), dy = z.getNorth() - z.getSouth() > g[3] - g[1] ? 0 : Math.max(0, g[1] - z.getSouth()) - Math.max(0, z.getNorth() - g[3]);
      if (dx || dy) { m.jumpTo({ center: [c.lng + dx, c.lat + dy] }); if (pt.some(p => { const q = m.project(p.ll); return q.x < 14 || q.y < rand.top / 2 || q.x > w - 14 || q.y > h - rand.bottom / 2; })) m.jumpTo({ center: c }); }
    }
    // namen alleen waar geen tekst overheen komt en niet half over de rand
    const hoek = (a, e) => { const q = m.unproject([a, e]); return [q.lng, q.lat]; }, l = namen[2] || 40, o = w - 40, n = namen[0], z_ = h - namen[1], vlak = { type: 'Polygon', coordinates: [[hoek(l, n), hoek(o, n), hoek(o, z_), hoek(l, z_), hoek(l, n)]] };
    for (const id of ['n-plaats', 'n-top']) if (m.getLayer(id)) { const f = id in zeef ? zeef[id] : zeef[id] = m.getFilter(id); m.setFilter(id, f ? ['all', f, ['within', vlak]] : ['within', vlak]); }
    const foto = async () => { await new Promise(ok => { m.once('idle', ok); m.triggerRepaint(); setTimeout(ok, 12000); }); await getekend(m.getCanvas()); const c = doek(Math.round(w * schaal), Math.round(h * schaal)); const g = c.getContext('2d'); g.drawImage(m.getCanvas(), 0, 0, c.width, c.height); if (zij) randWeg(g, c, m, schaal); return c; };
    // de lijn komt onder de namen
    const c = kaal ? await foto() : null, stuk = { type: 'FeatureCollection', features: stukken(pt).map(([a, e]) => ({ type: 'Feature', properties: { k: pt[e].k, d: dikte(pt[e]) * .8, o: (pt[e].o || 0) * .7 + (pt[e].naast || 0) * .8 }, geometry: { type: 'LineString', coordinates: pt.slice(a, e + 1).map(p => p.ll) } })) };
    if (m.getSource('rit')) m.getSource('rit').setData(stuk); else {
      m.addSource('rit', { type: 'geojson', data: stuk }); const rond = { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['get', 'd'] };
      m.addLayer({ id: 'rit-rand', type: 'line', source: 'rit', layout: rond, paint: { 'line-color': '#fff', 'line-width': ['+', ['get', 'd'], RAND * .8], 'line-offset': ['get', 'o'] } }, 'n-top'); m.addLayer({ id: 'rit', type: 'line', source: 'rit', layout: rond, paint: { 'line-color': ['get', 'k'], 'line-width': ['get', 'd'], 'line-offset': ['get', 'o'] } }, 'n-top');
    }
    return { c, vol: await foto(), xy: pt.map(p => { const q = m.project(p.ll); return [q.x * schaal, q.y * schaal]; }), schaal };
  }
  return { beeld, weg };
}
async function kaartBeeld(map, pt, w, h, schaal, rand, namen, zij) { const k = await buitenKaart(map, pt, w, h, schaal, rand); try { return await k.beeld(pt, rand, namen, { zij, kaal: true }); } finally { k.weg(); } }
// de lijn komt in het filmpje op twee doeken: een witte rand onder en de kleur boven, zodat hij per stukje kan groeien
const BREED = { af: 5.4, lift: 2.6 }, RAND = 2.6, dikte = p => p.b || BREED[p.s] || 2;
function stukken(pt, van = 1, tot = pt.length - 1) { // [begin, eind] van elk stuk met een kleur
  const uit = []; let i = Math.max(1, van); while (i <= tot) { if (pt[i].los) { i++; continue; } const a = i; while (i <= tot && !pt[i].los && pt[i].k === pt[a].k && pt[i].s === pt[a].s) i++; uit.push([a - 1, i - 1]); } return uit;
}
// een stuk van de lijn d pixels naar rechts, gezien in de rijrichting. Kijkt ook naar de punten ervoor en erna, anders sluit het filmpje niet aan waar het verder groeit
function opzij(xy, pt, a, e, d) {
  const uit = []; for (let i = a; i <= e; i++) { const v = i && !pt[i].los ? i - 1 : i, n = i + 1 < pt.length && !pt[i + 1].los ? i + 1 : i, dx = xy[n][0] - xy[v][0], dy = xy[n][1] - xy[v][1], l = Math.hypot(dx, dy) || 1; uit.push([xy[i][0] - dy / l * d, xy[i][1] + dx / l * d]); } return uit;
}
function trek(g, k, pt, van, tot, rand) {
  g.lineCap = g.lineJoin = 'round';
  for (const [a, e] of stukken(pt, van, tot)) { const xy = pt[e].naast ? opzij(k.xy, pt, a, e, pt[e].naast * .8 * k.schaal) : null, p = i => xy ? xy[i - a] : k.xy[i]; g.beginPath(); g.moveTo(...p(a)); for (let i = a + 1; i <= e; i++) g.lineTo(...p(i)); g.lineWidth = (dikte(pt[e]) + (rand ? RAND : 0)) * k.schaal * .8; g.strokeStyle = rand ? '#fff' : pt[e].k; g.stroke(); }
}

// ---------- tekenen
const tekst = (g, s, x, y, f, k = '#fff', al = 'left') => { g.font = `${f} ${LETTER}`; g.fillStyle = k; g.textAlign = al; g.fillText(s, x, y); };
const waas = (g, W, y0, y1, a0, a1) => { const v = g.createLinearGradient(0, y0, 0, y1); for (let i = 0; i <= 8; i++) v.addColorStop(i / 8, `rgba(8,18,38,${(a0 + (a1 - a0) * glad(i / 8)).toFixed(3)})`); g.fillStyle = v; g.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); };
// de foto vult zijn vak; punt zegt welk deel je ziet, van 0 (links, boven) tot 1 (rechts, onder)
const puntVan = d => haal('fotopunt', {})[d] || [.5, .5];
// een rij foto's (van de dagen van je reis) deelt het vak: naast elkaar in een breed vak, anders onder elkaar; vanaf vier twee aan twee
function vulFotos(g, l, w, h) {
  const n = l.length, breed = w > h * 1.25, vakken = n === 4 ? [0, 1, 2, 3].map(i => [i % 2 / 2, (i >> 1) / 2, .5, .5]) : breed ? l.map((_, i) => [i / n, 0, 1 / n, 1]) : n === 3 ? [[0, 0, 1, .5], [0, .5, .5, .5], [.5, .5, .5, .5]] : l.map((_, i) => [0, i / n, 1, 1 / n]);
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); l.forEach((f, i) => { const [x, y, b, k] = vakken[i], a = x ? 4 : 0, o = y ? 4 : 0, bw = b * w - a - (x + b < .99 ? 4 : 0), bh = k * h - o - (y + k < .99 ? 4 : 0); g.save(); g.translate(x * w + a, y * h + o); vulFoto(g, f.img, bw, bh, f.punt); g.restore(); }); return [0, 0];
}
function vulFoto(g, img, w, h, punt) { if (Array.isArray(img)) return vulFotos(g, img, w, h); const iw = img.naturalWidth, ih = img.naturalHeight, s = Math.max(w / iw, h / ih), bw = w / s, bh = h / s; g.drawImage(img, (iw - bw) * punt[0], (ih - bh) * punt[1], bw, bh, 0, 0, w, h); return [(iw - bw) * s, (ih - bh) * s]; }
function kopRegel(g, kop, onder, y) { tekst(g, kop, 72, y, '700 84px'); tekst(g, onder, 72, y + 62, '500 40px', 'rgba(255,255,255,.86)'); }
function cijferBlok(g, cijfers, y, breed) { cijfers.forEach(([n, w], i) => { const x = 72 + (i % 2) * 486, r = y + Math.floor(i / 2) * breed; tekst(g, n, x, r, '500 34px', 'rgba(255,255,255,.82)'); tekst(g, w, x, r + 82, '700 84px'); }); }
const voet = (g, y, bron) => { const s = `Pistekaart ${GB.naam}  ·  ${bron}`; let k = 26; do g.font = `500 ${k}px ${LETTER}`; while (g.measureText(s).width > 936 && --k > 16); tekst(g, s, 72, y, `500 ${k}px`, 'rgba(255,255,255,.72)'); };
// met een foto: foto boven, kaart in het midden en de cijfers in een balk onderaan
const fotoHoog = H => H > 1500 ? 860 : 520, balkHoog = 230;
// waar alles staat, als [x, y, breed, hoog]. Met een lijst namen erbij schuift de kaart op; in het korte formaat staan foto en kaart dan naast elkaar
function indeling(H, foto, lijst) {
  const W = 1080, lang = H > 1500; if (!lijst) return foto ? { foto: [0, 0, W, fotoHoog(H)], kaart: [0, fotoHoog(H), W, H - fotoHoog(H) - balkHoog] } : { foto: null, kaart: [0, 0, W, H] };
  const n = Math.min(lijst.rij.length, 24), dubbel = n > 12, rijen = dubbel ? Math.ceil(n / 2) : n, los = 78 + (lijst.extra.length ? 52 : 0), rij = Math.min(lang ? 64 : 50, ((lang ? 830 : 610) - los) / rijen), h = Math.round(los + rijen * rij), rest = H - balkHoog - h, f = Math.round(rest * .56);
  return { lijst: { y: rest, h, rij, dubbel, rijen, n }, ...(!foto ? { foto: null, kaart: [0, 0, W, rest] } : lang ? { foto: [0, 0, W, f], kaart: [0, f, W, rest - f] } : { foto: [0, 0, 600, rest], kaart: [600, 0, 480, rest] }) };
}
const pasTekst = (g, s, f, max) => { g.font = `${f} ${LETTER}`; if (g.measureText(s).width <= max) return s; while (s.length > 1 && g.measureText(s + '…').width > max) s = s.slice(0, -1); return s.trimEnd() + '…'; };
// de namen met hun cijfers; de winnaar van een kolom is geel
const GOUD = '#ffd54a';
function tekenLijst(g, v, { kop, rij, extra, wint }) {
  const { y, h, rij: rh, dubbel, rijen } = v, vak = dubbel ? 444 : 936, let_ = Math.round(Math.min(dubbel ? 28 : 34, rh * .6)), kol = dubbel ? kop.slice(0, 2) : kop, naam = dubbel ? 214 : 250, stap = (vak - naam) / kol.length; let r = rij; if (r.length > 24) r = [...r.slice(0, 23), { naam: `en ${rij.length - 23} anderen`, cel: [] }];
  g.fillStyle = '#0a1630'; g.fillRect(0, y, 1080, h); g.font = `700 ${let_}px ${LETTER}`; const w0 = Math.max(...r.map(q => q.cel[0] ? g.measureText(q.cel[0].t).width : 0));
  for (let b = 0; b < (dubbel ? 2 : 1); b++) {
    const x0 = 72 + b * 492; kol.forEach(([n, e], i) => { // de eenheid onder de naam: naast elkaar liepen zes kolommen in elkaar over
      const x = x0 + naam + (i + 1) * stap; let k = dubbel ? 22 : 24; do g.font = `600 ${k}px ${LETTER}`; while (g.measureText(n).width > stap - 14 && --k > 14); tekst(g, n, x, y + 31, `600 ${k}px`, 'rgba(255,255,255,.8)', 'right'); if (e && e !== 'keer') tekst(g, e, x, y + 56, '500 21px', 'rgba(255,255,255,.55)', 'right');
    });
    if (wint && !b) { g.beginPath(); g.arc(x0 + 9, y + 38, 9, 0, 7); g.fillStyle = GOUD; g.fill(); tekst(g, 'de hoogste', x0 + 28, y + 46, dubbel ? '500 21px' : '500 24px', 'rgba(255,255,255,.66)'); }
    r.slice(b * rijen, (b + 1) * rijen).forEach((q, i) => {
      const my = y + 66 + (i + .5) * rh, ty = my + let_ * .35, s = rh * .38; if (i) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x0, y + 66 + i * rh, vak, 1.5); }
      if (q.kleur) { g.beginPath(); g.arc(x0 + s, my, s, 0, 7); g.fillStyle = q.kleur; g.fill(); tekst(g, q.teken || [...q.naam][0].toUpperCase(), x0 + s, my + s * .38, `700 ${Math.round(s * 1.05)}px`, '#fff', 'center'); }
      const f = `600 ${let_}px`; tekst(g, pasTekst(g, q.naam, f, naam + stap - s * 2 - 14 - w0 - 16), x0 + (q.kleur ? s * 2 + 14 : 0), ty, f);
      q.cel.slice(0, kol.length).forEach((c, j) => tekst(g, c.t, x0 + naam + (j + 1) * stap, ty, `${c.w ? 700 : 500} ${let_}px`, c.w ? GOUD : 'rgba(255,255,255,.92)', 'right'));
    });
  }
  // wat niet in een kolom past: wie won het, zoveel als er op een regel gaan
  let x = 72; const f1 = '500 25px', f2 = '700 25px'; for (const [n, wie, w] of extra) { const a = n + '  ', b = `${wie}, ${w}`; g.font = `${f1} ${LETTER}`; const la = g.measureText(a).width; g.font = `${f2} ${LETTER}`; const lb = g.measureText(b).width; if (x + la + lb > 1010) continue; tekst(g, a, x, y + h - 18, f1, 'rgba(255,255,255,.72)'); tekst(g, b, x + la, y + h - 18, f2, GOUD); x += la + lb + 44; }
}
function tekenPlaatje(g, H, { kaart, foto, punt, kop, onder, cijfers, bron, lijst }) {
  const W = 1080, lang = H > 1500, v = indeling(H, !!foto, lijst); let speling = null; onder = pasTekst(g, onder, '500 40px', 936);
  if (lijst) {
    const y = H - balkHoog; g.drawImage(kaart, 0, 0, kaart.width, kaart.height, ...v.kaart); if (foto) speling = vulFoto(g, foto, v.foto[2], v.foto[3], punt); waas(g, W, lang ? 430 : 330, 0, 0, .82); kopRegel(g, kop, onder, lang ? 210 : 140);
    g.fillStyle = '#fff'; if (foto) if (lang) g.fillRect(0, v.foto[3] - 4, W, 8); else g.fillRect(v.foto[2] - 4, 0, 8, v.foto[3]); tekenLijst(g, v.lijst, lijst); g.fillStyle = '#13244a'; g.fillRect(0, y, W, balkHoog);
    const br = cijfers.map(([n, w]) => { g.font = `700 56px ${LETTER}`; const a = g.measureText(w).width; g.font = `500 29px ${LETTER}`; return Math.max(a, g.measureText(n).width); }), gat = (936 - br.reduce((a, b) => a + b, 0)) / (br.length - 1); let x = 72;
    cijfers.forEach(([n, w], i) => { tekst(g, n, x, y + 66, '500 29px', 'rgba(255,255,255,.8)'); tekst(g, w, x, y + 128, '700 56px'); x += br[i] + gat; });
  } else if (foto) {
    const f = fotoHoog(H), y = H - balkHoog; g.drawImage(kaart, 0, 0, kaart.width, kaart.height, 0, f, W, y - f); speling = vulFoto(g, foto, W, f, punt); waas(g, W, lang ? 430 : 330, 0, 0, .78); kopRegel(g, kop, onder, lang ? 210 : 140);
    g.fillStyle = '#fff'; g.fillRect(0, f - 4, W, 8); g.fillStyle = '#0a1630'; g.fillRect(0, y, W, balkHoog);
    cijfers.forEach(([n, w], i) => { const x = 72 + [0, 204, 474, 716][i]; tekst(g, n, x, y + 66, '500 29px', 'rgba(255,255,255,.8)'); tekst(g, w, x, y + 128, '700 56px'); });
  } else {
    const cy = H - (lang ? 400 : 350); g.drawImage(kaart, 0, 0, W, H); waas(g, W, cy - 330, H, 0, .93); waas(g, W, lang ? 470 : 380, 0, 0, .86); kopRegel(g, kop, onder, lang ? 210 : 150); cijferBlok(g, cijfers, cy, lang ? 160 : 142);
  }
  voet(g, H - (foto || lijst ? 40 : 58), lijst ? bron + '  ·  Snelheid is geschat uit gps' : bron); return speling; // zoveel is de foto te verschuiven
}

// in het filmpje van je reis: de foto van de dag beeldvullend, met de dag en je eigen zin eronder
function tekenFoto(g, { img, punt, naam, zin }, a, f) {
  const { b: W, h: H } = FILM, z = 1 + .04 * Math.max(0, Math.min(1, f)), F = W / 1080; g.save(); g.globalAlpha = a; g.save(); g.translate(W / 2 * (1 - z), H / 2 * (1 - z)); g.scale(z, z); vulFoto(g, img, W, H, punt); g.restore(); g.scale(F, F);
  g.font = `500 50px ${LETTER}`; const l = zin ? regels(zin, s => g.measureText(s).width <= 936, 5) : [], y = 1790 - l.length * 66; waas(g, 1080, y - 330, 1920, 0, .84); tekst(g, naam, 72, y, '700 88px'); l.forEach((r, i) => tekst(g, r, 72, y + 84 + i * 66, '500 50px', 'rgba(255,255,255,.94)')); g.restore();
}

// in het filmpje van je dag: een foto van de kaart als afdrukje boven de stip
function tekenKiekje(g, img, a, px, py, n) {
  const { b: W } = FILM, v = img.naturalWidth / img.naturalHeight, w = v >= 1 ? 380 : 300, h = Math.min(400, w / v), X = Math.max(w / 2 + 40, Math.min(W - w / 2 - 40, px)), Y = Math.max(h / 2 + 330, Math.min(1080 - h / 2, py - h / 2 - 60)); g.save(); g.globalAlpha = a; g.translate(X, Y + (1 - a) * 24); g.rotate((n % 2 ? 1 : -1) * .035); g.scale(.9 + .1 * a, .9 + .1 * a);
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 24; g.shadowOffsetY = 8; g.fillStyle = '#fff'; g.beginPath(); g.roundRect ? g.roundRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20, 14) : g.rect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20); g.fill(); g.shadowColor = 'transparent'; g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.clip(); const k = Math.max(w / img.naturalWidth, h / img.naturalHeight); g.drawImage(img, -img.naturalWidth * k / 2, -img.naturalHeight * k / 2, img.naturalWidth * k, img.naturalHeight * k); g.restore();
}

// H.264 in mp4 speelt overal; mp4 met een andere codec juist nergens, dus dan liever webm
const SOORTEN = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1', 'video/webm;codecs=h264', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
const filmSoort = () => typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream ? null : SOORTEN.find(s => MediaRecorder.isTypeSupported(s)) || null;

export function maakDeelDag(x) {
  const { $, map, Spoor, toon, seg, icoon, melding, geefBestand, kmu, TEMPO, bladOp } = x;
  let soort = 'plaatje', maat = 'verhaal', d = null, bron = null, foto = null, beurt = 0, blob = null, film = null, bezig = false, vak_ = null, kaarten = new Map(), invoer = null, sleutel_ = '', wekker = 0, metKiekjes = false;
  const open = () => !!bron && bladOp() === bron.id, wacht = ms => new Promise(ok => setTimeout(ok, ms));
  const gegevens = () => ({ kop: bron.kop, onder: bron.onder, cijfers: bron.cijfers, lijst: bron.lijst, bron: $('#bron').textContent });
  const mijnDag = (q, r) => ({ id: 'deeldag', titel: 'Deel je dag', foto: q.d, naam: 'skidag-' + q.d, pt: r.pt, af: r.af, kop: 'Mijn skidag', onder: datum(new Date(q.d + 'T12:00')).replace(/^./, c => c.toUpperCase()), cijfers: [[q.u.afdalingen === 1 ? 'Afdaling' : 'Afdalingen', String(q.u.afdalingen)], ['Omlaag', getal(q.u.daal) + ' m'], ['Gereden', meters(q.u.m)], ['Topsnelheid', kmu(q.u.top)]],
    tekst: 'Je foto en alles wat je hier maakt blijven op je telefoon tot je zelf deelt.' + (r.weg ? ' Het stuk rond Thuis staat er niet op.' : ''), merk: q.n + q.d + JSON.stringify(haal('thuis', null)?.ll) });
  const laad = () => Promise.all(['700 84px Inter', '500 40px Inter'].map(f => document.fonts.load(f))).catch(() => {});

  // de kaart onder het plaatje; het verhaal zonder foto is meteen de ondergrond van het filmpje
  function kaart(m, metFoto, film) {
    const lang = m === 'verhaal', H = MAAT[m][1], [, , kw, kh] = indeling(H, metFoto, film ? null : bron.lijst).kaart, vol = kh === H, naast = kw < 1080, op = naast ? 2 : 2.5, scherp = lang && vol, k = kw + 'x' + kh, kop = !metFoto || naast, laag = !metFoto && kh < 640; // laag: de kaart staat dan naast de titel
    if (!kaarten.has(k)) kaarten.set(k, kaartBeeld(map, bron.pt, kw / op, kh / op, scherp ? 1440 / 432 : op, naast ? { left: 22, right: 22, top: 60, bottom: 24 } : laag ? { left: 200, right: 30, top: 26, bottom: 18 } : { left: 34, right: 34, top: kop ? lang ? 132 : 100 : 28, bottom: vol ? lang ? 208 : 172 : 26 }, laag ? [20, 20, 225] : [kop ? lang ? 118 : 92 : 24, vol ? lang ? 190 : 160 : 24], !!bron.lijst && !vol).catch(e => { kaarten.delete(k); throw e; }));
    return kaarten.get(k);
  }
  async function plaatje(m) {
    const [W, H] = MAAT[m], [k] = await Promise.all([kaart(m, !!foto), laad()]), c = doek(W, H), g = c.getContext('2d'), al = { kaart: k.vol, foto: foto?.img, ...gegevens() };
    c.opnieuw = punt => tekenPlaatje(g, H, { ...al, punt }); c.speling = c.opnieuw(puntVan(d)); return c;
  }
  // de foto met je vinger goed schuiven: een onzichtbaar vlak over het fotodeel van het beeld
  function schuifvlak(c) {
    const e = document.createElement('div'), H = c.height, v = indeling(H, true, bron.lijst).foto; e.className = 'ddschuif'; e.style.height = v[3] / H * 100 + '%'; e.style.width = v[2] / 10.8 + '%'; let a = null, punt = null, wacht_ = 0;
    e.onpointerdown = q => { if (bezig) return; a = { x: q.clientX, y: q.clientY, p: puntVan(d), s: c.width / c.clientWidth }; e.setPointerCapture(q.pointerId); };
    e.onpointermove = q => { if (!a) return; punt = [q.clientX - a.x, q.clientY - a.y].map((v, i) => c.speling[i] > 1 ? Math.max(0, Math.min(1, a.p[i] - v * a.s / c.speling[i])) : a.p[i]); wacht_ ||= requestAnimationFrame(() => { wacht_ = 0; c.opnieuw(punt); }); };
    e.onpointerup = e.onpointercancel = () => { if (!a) return; a = null; if (!punt) return; zetPunt(d, punt); punt = null; filmWeg(); klaarMaken(c, ++beurt); };
    for (const t of ['touchstart', 'touchmove']) e.addEventListener(t, q => q.stopPropagation(), { passive: true }); return e;
  }

  // ---------- het scherm
  function scherm() {
    const mag = filmSoort(), isFilm = soort === 'film', [W, H] = isFilm ? MAAT.verhaal : MAAT[maat];
    const knop = !isFilm ? `<button class="k hoofd" data-do="dddeel" ${blob ? '' : 'disabled'}>${icoon('deel')}Deel plaatje</button>` : film ? `<button class="k hoofd" data-do="dddeel">${icoon('deel')}Deel filmpje</button>` : `<button class="k hoofd" data-do="ddmaak" ${bezig || !mag ? 'disabled' : ''}>${icoon('speel')}<span id="ddteller">${bezig ? 'Bezig' : 'Maak filmpje'}</span></button>`;
    toon(`<h2>${bron.titel}</h2>
      ${seg([['ddsoort:plaatje', 'Plaatje', !isFilm], ['ddsoort:film', 'Filmpje', isFilm]])}
      <div id="ddbeeld" class="ddbeeld" style="--v:${W / H}"><span class="ddwacht" role="status">Even maken</span></div>
      ${isFilm ? '' : `<div class="dagen ddmaat"><button class="opt" data-do="ddmaat:verhaal" aria-pressed="${maat === 'verhaal'}">Staand, voor een story</button><button class="opt" data-do="ddmaat:bericht" aria-pressed="${maat === 'bericht'}">Korter, voor een bericht</button></div>`}
      ${isFilm && mag && kiekjes().length ? `<div class="dagen ddmaat"><button class="opt" data-do="ddkiek" aria-pressed="${metKiekjes}">Met foto's onderweg</button></div>` : ''}
      ${isFilm && !mag ? `<p class="bij na">Dit toestel of deze browser kan geen filmpje maken. Een plaatje delen lukt wel.</p>` : ''}
      <div class="kn">${knop}</div>
      <div class="kn twee"><button class="k" data-do="ddfoto:camera" ${bezig ? 'disabled' : ''}>${icoon('camera')}Maak foto</button><button class="k" data-do="ddfoto:kies" ${bezig ? 'disabled' : ''}>${icoon('plus')}${foto && !foto.rij ? 'Andere foto' : 'Kies foto'}</button></div>
      ${foto ? `<div class="kn"><button class="k" data-do="ddfotoweg" ${bezig ? 'disabled' : ''}>${foto.rij ? "Zonder foto's" : 'Haal foto weg'}</button></div>` : ''}
      <p class="bij na">${foto && !foto.rij && !bezig && !(isFilm && film) ? 'Sleep de foto om hem goed te zetten. ' : ''}${isFilm && film && /webm/.test(film.type) ? 'Dit toestel maakt een webm-bestand. WhatsApp stuurt dat soms als document. ' : ''}${bron.tekst}</p>`, { id: bron.id, vol: true });
    if (vak_) plaats();
  }
  const plaats = () => $('#ddbeeld')?.replaceChildren(...(vak_.speling && !bezig ? [vak_, schuifvlak(vak_)] : [vak_])), zetBeeld = e => { vak_ = e; if (open()) plaats(); };
  async function klaarMaken(c, b) { if (soort !== 'plaatje') return; const uit = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .92)); if (b !== beurt) return; blob = uit; if (open()) scherm(); }
  async function ververs() {
    const b = ++beurt; blob = null; vak_ = null; scherm(); await wacht(60); // eerst het scherm, dan pas het zware werk
    try {
      const c = await plaatje(soort === 'film' ? 'verhaal' : maat); if (b !== beurt || !open()) return; zetBeeld(c);
      await klaarMaken(c, b);
    } catch (e) { console.error(e); if (b === beurt && open()) $('#ddbeeld').textContent = 'Het beeld wil niet lukken. Sluit dit scherm en probeer het nog eens.'; }
  }
  const kiekjes = () => bron?.id === 'deeldag' && d ? x.fotos?.()?.kiekjes(d) || [] : []; // foto's van de kaart, op het moment dat je daar reed
  const nogBezig = () => melding('Er wordt nog een filmpje klaargezet. Probeer het zo nog eens.');
  async function begin() {
    if (bezig) return nogBezig(); if (!Spoor.klaar?.u.delen.length) return melding('Er is nog geen afdaling om te delen.');
    const r = rit(Spoor.klaar, TEMPO); if (r.pt.length < 2) return melding('Deze dag speelde zich alleen rond Thuis af. Dat delen we niet.'); return deel(mijnDag(Spoor.klaar, r));
  }
  async function deel(b) {
    if (bezig) return nogBezig(); const k = b.id + b.merk + map.getPaintProperty('grond', 'background-color') + (map.foto_ || ''); if (k !== sleutel_) { kaarten = new Map(); filmWeg(); sleutel_ = k; }
    bron = b; d = b.foto; foto = await fotoVan(d) || await fotoRij(b.fotos); soort = 'plaatje'; clearTimeout(wekker); ruim(); return ververs();
  }
  // je reis zonder eigen foto krijgt die van de dagen, hoogstens vier
  async function fotoRij(l) { const f = (await Promise.all((l || []).slice(0, 4).map(async q => ({ punt: puntVan(q), img: (await fotoVan(q).catch(() => null))?.img })))).filter(q => q.img); return f.length ? { img: f, rij: true } : null; }
  // de kaartbeelden zijn groot: weg ermee zodra het scherm dicht is; een klaar filmpje blijft
  const ruim = () => { wekker = setTimeout(() => { if (open() || bezig) return ruim(); kaarten = new Map(); vak_ = blob = null; }, 5000); };
  const filmWeg = () => { if (film) URL.revokeObjectURL(film.url); film = null; };
  function kies(hoe, dag, na) { // na: wat er daarna moet gebeuren, voor een foto vanaf een ander scherm
    const dd = dag || (open() ? d : Spoor.dag); invoer?.remove(); invoer = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true }); if (hoe === 'camera') invoer.capture = 'environment'; document.body.append(invoer);
    invoer.onchange = async () => { const f = invoer.files[0]; if (!f) return; try { await bewaarFoto(dd, f); } catch (e) { return melding(e?.name === 'QuotaExceededError' ? 'Je telefoon heeft geen ruimte meer voor deze foto. Wis een oude dag bij Alle dagen, of maak ruimte vrij.' : 'Deze foto kan ik niet openen. Kies een andere.'); } filmWeg(); if (na) return na(); if (open() && d === dd) { foto = await fotoVan(dd); ververs(); } else if (bladOp() === 'dag' && Spoor.dag === dd) begin(); };
    invoer.click();
  }

  // ---------- filmpje: de dag tekent zich op de kaart, daarna het plaatje als slot
  async function maakFilm() {
    const type = filmSoort(); if (!type || bezig) return; bezig = true; filmWeg(); scherm(); const teller = t => { const e = $('#ddteller'); if (e) e.textContent = t; };
    let rec = null, slot = null, tot = 0; try {
      const [k, eind] = await Promise.all([kaart('verhaal', false, true), plaatje('verhaal')]), { pt, rang, verhaal } = bron, g0 = gegevens(), { b: W, h: H, begin: A, slot: C } = FILM, B = verhaal?.ms || FILM.rit, ZM = rang || verhaal ? 1 : FILM.zoom, KW = k.c.width, KH = k.c.height, F = 720 / 1080;
      const onder = doek(KW, KH), boven = doek(KW, KH), go = onder.getContext('2d'), gb = boven.getContext('2d'), c = doek(W, H), g = c.getContext('2d', { alpha: false });
      // tijd in de film: afdalingen op ware verhouding, liften veel sneller, stilstaan bijna niet
      const fotos = verhaal ? (await Promise.all(verhaal.fotos.map(async q => ({ ...q, punt: puntVan(q.dag), img: (await fotoVan(q.dag).catch(() => null))?.img })))).filter(q => q.img) : [];
      const som = verhaal ? verhaal.som : [0]; if (!verhaal) for (let i = 1; i < pt.length; i++) { const dt = pt[i].los ? 0 : Math.min(12, pt[i].t - pt[i - 1].t); som.push(som[i - 1] + (pt[i].s === 'af' ? dt : pt[i].s === 'lift' ? dt / 4 : Math.min(.15, dt))); }
      const kiek = metKiekjes ? (await Promise.all(kiekjes().map(async q => ({ t: q.t, img: await x.fotos().beeldVan(q.id) })))).filter(q => q.img) : [];
      const T = verhaal ? B : som.at(-1) || 1; let i = 0, getrokken = 0, mid = [KW / 2, KH / 2], vorig = 0, vt = 0, v = 0, mis = false;
      const teken = t => {
        const deel = Math.max(0, Math.min(1, (t - A) / B)), x_ = verhaal ? deel * T : glad(deel) * .25 * T + deel * .75 * T; while (i < pt.length - 1 && som[i + 1] <= x_) i++;
        const e = Math.min(i + 1, pt.length - 1), f = e === i || pt[e].los ? 0 : Math.max(0, Math.min(1, (x_ - som[i]) / Math.max(1e-6, som[e] - som[i]))), hier = [0, 1].map(j => k.xy[i][j] + (k.xy[e][j] - k.xy[i][j]) * f);
        if (i > getrokken) { trek(go, k, pt, getrokken + 1, i, true); trek(gb, k, pt, getrokken + 1, i, false); getrokken = i; }
        const z = 1 + (ZM - 1) * glad((t - A + 200) / 1300) * (1 - glad((t - A - B + 1000) / 1300)), dt = Math.min(200, t - vorig), kk = 1 - Math.exp(-dt / 520); vorig = t; mid = mid.map((m, j) => m + (hier[j] - m) * kk);
        const bw = KW / z, bh = KH / z, sx = Math.max(0, Math.min(KW - bw, mid[0] - bw / 2)), sy = Math.max(0, Math.min(KH - bh, mid[1] - bh / 2)); for (const l of [k.c, onder, boven]) g.drawImage(l, sx, sy, bw, bh, 0, 0, W, H);
        const px = (hier[0] - sx) * W / bw, py = (hier[1] - sy) * H / bh, rijdt = !rang && t > A - 200 && t < A + B; if (rijdt) { g.beginPath(); g.arc(px, py, 15, 0, 7); g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 10; g.fill(); g.shadowBlur = 0; g.beginPath(); g.arc(px, py, 10.5, 0, 7); g.fillStyle = verhaal ? verhaal.regel(i).k : '#0a84ff'; g.fill(); }
        g.save(); g.scale(F, F); waas(g, 1080, 470, 0, 0, .86); kopRegel(g, g0.kop, g0.onder, 210); waas(g, 1080, 1340, 1740, 0, .9); g.fillStyle = 'rgba(8,18,38,.9)'; g.fillRect(0, 1740, 1080, 180);
        if (rang || verhaal) { // de groep heeft geen klok of snelheid: van laag naar hoog wie er hoeveel omlaag ging. Je reis telt per dag op
          const p = verhaal ? verhaal.regel(i) : rang[Math.max(0, Math.min(rang.length - 1, Math.floor((t - A) / B * rang.length)))], f = verhaal ? '700 88px' : '700 104px'; tekst(g, pasTekst(g, p.naam, f, 936 - 420), 72, 1710, f); tekst(g, verhaal ? pasTekst(g, p.onder, '500 38px', 600) : `Nummer ${p.n} in hoogtemeters`, 72, 1768, '500 38px', 'rgba(255,255,255,.86)'); tekst(g, p.w, 1008, 1710, '700 88px', '#fff', 'right'); tekst(g, p.o, 1008, 1768, '500 38px', 'rgba(255,255,255,.86)', 'right');
        } else {
        if (t - vt > 180) { vt = t; v += ((pt[e].v || 0) - v) * .6; } const p = pt[i], lift = p.s === 'lift', af = p.s === 'af';
        tekst(g, klok(new Date(p.t * 1000)), 72, 1710, '700 104px'); tekst(g, lift ? 'In de lift' : p.nr ? `Afdaling ${p.nr} van ${bron.af}` : 'Onderweg', 72, 1768, '500 38px', 'rgba(255,255,255,.86)');
        tekst(g, af ? kmu(v) : Number.isFinite(p.h) ? getal(p.h) + ' m' : '', 1008, 1710, '700 104px', '#fff', 'right'); tekst(g, af ? Number.isFinite(p.h) ? getal(p.h) + ' m hoog' : '' : 'hoogte', 1008, 1768, '500 38px', 'rgba(255,255,255,.86)', 'right');
        }
        g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(72, 1808, 936, 8); g.fillStyle = '#fff'; g.fillRect(72, 1808, 936 * Math.min(1, x_ / T), 8); voet(g, 1866, g0.bron); g.restore();
        for (const q of fotos) { const u = t - A, a = Math.min(glad((u - q.van) / 280), glad((q.tot - u) / 280)); if (a > 0) tekenFoto(g, q, a, (u - q.van) / (q.tot - q.van)); }
        for (const [n, q] of kiek.entries()) { if (q.van == null && pt[e].t >= q.t && t - A >= (kiek[n - 1]?.van ?? -1e9) + (n ? 1150 : 0)) q.van = t - A; if (q.van != null) { const u = t - A - q.van, a = Math.min(glad(u / 220), glad((1350 - u) / 220)); if (a > 0) tekenKiekje(g, q.img, a, px, py, n); } }
        const s = glad((t - A - B - 350) / 550); if (s > 0) { g.globalAlpha = s; g.drawImage(eind, 0, 0, W, H); g.globalAlpha = 1; }
      };
      teken(0); zetBeeld(c); const stukken = [], stroom = c.captureStream(30); rec = new MediaRecorder(stroom, { mimeType: type, videoBitsPerSecond: 5e6 }); rec.ondataavailable = e => e.data.size && stukken.push(e.data); const klaar = new Promise((ok, fout) => { rec.onstop = ok; rec.onerror = e => fout(e.error || new Error('opnemen')); });
      try { slot = await navigator.wakeLock?.request('screen'); } catch { /* mag niet, dan zonder */ }
      rec.start(1000); tot = A + B + C; let weg; const t0 = performance.now(); await new Promise(ok => { const beeld = () => { const t = performance.now() - t0; if (document.hidden || !open() || soort !== 'film') { mis = true; return ok(); } teken(Math.min(t, tot)); teller(`Nog ${Math.max(1, Math.ceil((tot - t) / 1000))} seconden`); if (t >= tot) return ok(); requestAnimationFrame(beeld); }; weg = () => document.removeEventListener('visibilitychange', beeld); document.addEventListener('visibilitychange', beeld, { once: true }); requestAnimationFrame(beeld); }); weg();
      if (!mis) await wacht(120); if (rec.state !== 'inactive') rec.stop(); await klaar; stroom.getTracks().forEach(s => s.stop());
      if (mis) { if (open()) melding('Het filmpje stopte omdat de kaart uit beeld ging. Begin opnieuw en wacht ' + Math.round(tot / 1000) + ' seconden.'); } else {
        const kaal = type.split(';')[0], b = new Blob(stukken, { type: kaal }); if (b.size < 20000) throw new Error('leeg filmpje'); const url = URL.createObjectURL(b); film = { blob: b, type: kaal, url };
      }
    } catch (e) { console.error(e); try { if (rec && rec.state !== 'inactive') rec.stop(); } catch { /* al gestopt */ } if (open()) melding('Het filmpje wil niet lukken op dit toestel. Een plaatje delen kan wel.'); }
    slot?.release?.(); bezig = false; if (!open() || soort !== 'film') return; if (film) speelFilm(); else ververs();
  }
  function speelFilm() { const e = Object.assign(document.createElement('video'), { src: film.url, muted: true, loop: true, autoplay: true, playsInline: true, controls: true }); e.setAttribute('playsinline', ''); zetBeeld(e); scherm(); e.play().catch(() => {}); }

  const DOE = {
    dagdeel: begin,
    ddsoort: s => { if (bezig || s === soort) return; soort = s; if (s === 'film' && film) { beurt++; speelFilm(); } else ververs(); },
    ddkiek: () => { if (bezig) return; metKiekjes = !metKiekjes; filmWeg(); ververs(); },
    ddmaat: m => { if (m !== maat) { maat = m; ververs(); } },
    ddfoto: kies, ddfotoweg: async () => { await wisFoto(d); foto = null; if (bron.zonderFoto) { bron = { ...bron, ...bron.zonderFoto(), fotos: [] }; kaarten = new Map(); } filmWeg(); ververs(); }, ddmaak: maakFilm,
    dddeel: () => soort === 'film' ? film && geefBestand(`${bron.naam}.${film.type.includes('mp4') ? 'mp4' : 'webm'}`, film.blob) : blob && geefBestand(`${bron.naam}.jpg`, blob),
  };
  // onder Mijn dag: je foto, of de vraag om er een toe te voegen
  async function bij(dd) {
    const e = $('#dagfoto'); if (!e) return; const f = await fotoVan(dd).catch(() => null); if (!e.isConnected) return;
    e.innerHTML = f ? `<button class="dagfoto" data-do="dagdeel" aria-label="Foto van deze dag, tik om te delen"><img src="${f.url}" alt="" style="object-position:${puntVan(dd).map(v => v * 100 + '%').join(' ')}"></button>` : `<div class="groep"><button class="rij pijl" data-do="ddfoto:kies"><span class="bord vk" style="--k:#af52de">${icoon('camera')}</span><span class="m"><b>Voeg een foto toe</b><small>Komt op je plaatje en in je filmpje</small></span></button></div>`;
  }
  return { DOE, bij, deel, wis: wisFoto, zet: bewaarFoto, fotoVan, puntVan, kiesFoto: kies, rit, buiten: (...a) => buitenKaart(map, ...a) };
}
