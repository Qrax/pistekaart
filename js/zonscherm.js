// Het scherm bij js/zon.js: de kaartlaag Zon met de tijdschuif, en de zon bij een restaurant, in de lijst Eten en bij een piste.
// Het rekenen gebeurt in een Worker (js/zon.js zelf). De kaartlaag krijgt een keer per dag van elk beeldpunt wanneer de zon er komt en gaat;
// daarna kost slepen niets meer dan een plaatje tekenen op de videochip. Is er niets te doen, dan stopt de Worker en is zijn geheugen vrij.
import { $, dag, klok, datum, nuSec, hoofdlijn, minNaarTijd } from './hulp.js';
import { icoon } from './iconen.js';
import { GB } from './gebied.js';
import { terreinTegel } from './kaart.js';
import { weerBij, dagErbij, zonOp, hoort } from './sneeuw.js';
import { zonOm, zonStand, middernacht, zonDag, zonZin, inZon, tijd, netjes, pixels, tegelsVoor, wolkSoort } from './zon.js';

const LAT = GB.midden[1], LON = GB.midden[0], RAD = Math.PI / 180, GROF = 11, FIJN = 12, WEER_OUD = 24 * 3600e3, klem = (v, a, b) => Math.max(a, Math.min(b, v)), mengt = (a, b, f) => a.map((x, i) => x + (b[i] - x) * f);
const BOMEN = 'Bomen en gebouwen tellen niet mee.', STREEK = ['noorden', 'noordoosten', 'oosten', 'zuidoosten', 'zuiden', 'zuidwesten', 'westen', 'noordwesten'];

// ---------- de kleuren: schaduw is koel en doorzichtig, zon warm; laag bij de horizon wordt het licht oranje. [schaduw, dekking], [zon, dekking, hoe dekkend]
const TINT = { licht: { s: [22, 38, 96], sd: .47, z: [255, 190, 70], laag: [255, 138, 62], zd: .4, dek: .8 }, nacht: { s: [2, 6, 20], sd: .56, z: [255, 204, 120], laag: [255, 146, 80], zd: .42, dek: .3 }, foto: { s: [8, 16, 52], sd: .52, z: [255, 206, 120], laag: [255, 150, 80], zd: .22, dek: .3 } };

export const VS = `#version 300 es
uniform mat4 u_m; uniform vec4 u_vak; out vec2 v;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1); v = u_vak.xy + p * u_vak.zw; gl_Position = u_m * vec4(p, 0., 1.); }`;
// eerst een klein beeld van de hele kaart: hoeveel zon heeft elk punt nu. De zon doet er een paar minuten over om achter een berg te zakken, dat geeft de zachte rand
const FS_TIJD = `#version 300 es
precision highp float; precision highp int; precision highp usampler2D; uniform usampler2D u_t; uniform float u_nu, u_z; in vec2 v; out vec4 k;
float s(float a, float b) { return a < .5 ? 0. : smoothstep(a - u_z, a + u_z, u_nu) * (1. - smoothstep(b - u_z, b + u_z, u_nu)); }
void main() { vec4 t = vec4(texelFetch(u_t, ivec2(gl_FragCoord.xy), 0)); k = vec4(max(s(t.x, t.y), s(t.z, t.w)), 0., 0., 1.); }`;
export const ZACHT = `float zacht(vec2 q) { vec2 p = q * u_maat - .5, i = floor(p), f = p - i, a = 1. - f, w0 = a * a * a / 6., w1 = (4. - 6. * f * f + 3. * f * f * f) / 6., w3 = f * f * f / 6., g0 = w0 + w1, g1 = 1. - g0, h0 = (i - .5 + w1 / g0) / u_maat, h1 = (i + 1.5 + w3 / g1) / u_maat;
  return mix(mix(texture(u_s, h1).r, texture(u_s, vec2(h0.x, h1.y)).r, g0.x), mix(texture(u_s, vec2(h1.x, h0.y)).r, texture(u_s, h0).r, g0.x), g0.y); }`; // ook voor js/mistscherm.js
// dan dat beeld op de kaart, vloeiend vergroot, met warm licht op de hellingen die naar de zon kijken
const FS_KAART = `#version 300 es
precision highp float; uniform sampler2D u_s, u_l; uniform vec2 u_maat, u_rand; uniform vec3 u_zon, u_koel, u_warm, u_grijs; uniform vec4 u_a; uniform float u_glad; in vec2 v; out vec4 k;
${ZACHT}
void main() { if (v.x < 0. || v.y < 0. || v.x > 1. || v.y > 1.) discard; vec2 g = (texture(u_l, v).rg * 255. - 127.5) / 85., r = min(v, 1. - v) / u_rand;
  float zon = u_glad > .5 ? zacht(v) : texture(u_s, v).r, b = max(0., dot(normalize(vec3(-g, 1.)), u_zon)), s = u_a.x * (1. - zon), w = u_a.y * zon * (.16 + .84 * smoothstep(.04, .8, b)), rand = smoothstep(0., 1., min(1., min(r.x, r.y)));
  k = (vec4(u_koel * s + u_warm * w, s + w * u_a.z) + vec4(u_grijs, 1.) * u_a.w * (1. - s - w * u_a.z)) * rand; }`;

function maakLaag(staat, kwijt) { // staat() geeft wat er nu te zien moet zijn: { nu, zon: [richting, hoogte], tint, wolk, aan, zoom }
  let gl = null, P = {}, V = null, nieuw = null, tx = {}, fb = null, vao = null, vuil = true, getoond = null;
  const bouw = fs => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); gl.deleteShader(q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('zon: ' + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const textuur = (w, h, bin, soort, type, d, glad) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, bin, w, h, 0, soort, type, d); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, glad ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, glad ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
  const wis = () => { for (const t of Object.values(tx)) gl.deleteTexture(t); if (fb) gl.deleteFramebuffer(fb); tx = {}; fb = null; };
  function laad() { // nieuwe uitkomst van de Worker naar de videochip
    const { U, L, V: v } = nieuw; nieuw = null; wis(); V = v; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.activeTexture(gl.TEXTURE0);
    tx.t = textuur(V.w, V.h, gl.RGBA16UI, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, U); tx.l = textuur(V.w, V.h, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, L, true); tx.s = textuur(V.w, V.h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, null, true); fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx.s, 0);
  }
  function teken(m, vak, glad) {
    if (!V) return; const s = staat(), T = s.tint, { p, u } = P.kaart, [az, el] = s.zon, a = az * RAD, h = el * RAD, w = 1 - s.wolk, rgb = c => c.map(x => x / 255);
    gl.useProgram(p); gl.bindVertexArray(vao); gl.uniformMatrix4fv(u.u_m, false, m); gl.uniform4fv(u.u_vak, vak); gl.uniform1f(u.u_glad, glad); gl.uniform2f(u.u_maat, V.w, V.h); const r = Math.min(.2, 75 / 512 / 2 ** s.zoom * V.N / V.w); gl.uniform2f(u.u_rand, r, r * V.w / V.h); // aan de rand van het gebied loopt de kaart zelf ook zacht weg
    gl.uniform3f(u.u_zon, Math.sin(a) * Math.cos(h), -Math.cos(a) * Math.cos(h), Math.sin(h)); gl.uniform3fv(u.u_koel, rgb(T.s)); gl.uniform3fv(u.u_warm, rgb(mengt(T.laag, T.z, klem((el - 2) / 12, 0, 1)))); gl.uniform3fv(u.u_grijs, rgb(T === TINT.licht ? [150, 160, 178] : [40, 46, 60])); gl.uniform4f(u.u_a, T.sd * (1 - .5 * s.wolk) * s.aan, T.zd * w * s.aan, T.dek, .2 * s.wolk * s.aan);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tx.l); gl.uniform1i(u.u_l, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx.s); gl.uniform1i(u.u_s, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
  }
  return {
    id: 'zon', type: 'custom', renderingMode: '2d', terrainTileRevision: 0,
    zet(d) { nieuw = d; vuil = true; this.terrainTileRevision++; }, ververs(tijdAnders) { if (tijdAnders) vuil = true; this.terrainTileRevision++; }, heeft: () => !!(V || nieuw),
    onAdd(_, g) { gl = g; vao = gl.createVertexArray(); try { P = { tijd: bouw(FS_TIJD), kaart: bouw(FS_KAART) }; } catch (e) { P = {}; kwijt(e); } },
    onRemove() { if (!gl || gl.isContextLost()) return; wis(); gl.deleteVertexArray(vao); for (const x of Object.values(P)) gl.deleteProgram(x.p); V = nieuw = null; },
    prerender() {
      if (!P.tijd || !nieuw && !(vuil && V)) return; if (nieuw) laad(); vuil = false; const { p, u } = P.tijd, s = staat(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, V.w, V.h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true);
      gl.useProgram(p); gl.bindVertexArray(vao); gl.uniformMatrix4fv(u.u_m, false, [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0, -1, -1, 0, 1]); gl.uniform4f(u.u_vak, 0, 0, 1, 1); gl.uniform1f(u.u_nu, s.nu * 10); gl.uniform1f(u.u_z, 25); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx.t); gl.uniform1i(u.u_t, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
    },
    render(_, { defaultProjectionData: q }) { // de kaart plat of gekanteld zonder bergen
      if (!V || !P.kaart) return; const M = q.mainMatrix, x = V.x0 / V.N, y = V.y0 / V.N, w = V.w / V.N, h = V.h / V.N, m = new Float32Array(16); for (let i = 0; i < 4; i++) { m[i] = M[i] * w; m[4 + i] = M[4 + i] * h; m[8 + i] = M[8 + i]; m[12 + i] = M[i] * x + M[4 + i] * y + M[12 + i]; } teken(m, [0, 0, 1, 1], 1);
    },
    renderToTerrainTile(_, { tileID: { canonical: c } }) { // met 3D aan legt MapLibre hem per tegel over de bergen
      if (!V || !P.kaart) return; const n = V.N / 2 ** c.z; teken([2, 0, 0, 0, 0, -2, 0, 0, 0, 0, 1, 0, -1, 1, 0, 1], [(c.x * n - V.x0) / V.w, (c.y * n - V.y0) / V.h, n / V.w, n / V.h], 0); // elke tegel is ruim een miljoen punten, dus hier zonder de gladde vergroting: over de bergen zie je dat niet
    },
  };
}

export function maakZon({ D, S, F, map, melding, schakel, sluit, toonEten, haalWeer, volgUit, bladOp, geschiedenis, soorten, ruil }) {
  // ---------- de Worker: komt als er iets te rekenen is en gaat weg als het klaar is
  let werk = null, nr = 0, rust = 0; const wacht = new Map(), velden = new Map();
  function ontsla() { clearTimeout(rust); werk?.terminate(); werk = null; velden.clear(); for (const [, q] of wacht) q.mis(new Error('gestopt')); wacht.clear(); }
  function vraag(m, over = [], deel) {
    if (!werk) { werk = new Worker(new URL('./zon.js', import.meta.url), { type: 'module' }); werk.onmessage = ({ data: d }) => { const q = wacht.get(d.n); if (!q) return; if (d.deel != null) return q.deel?.(d.deel); wacht.delete(d.n); if (!wacht.size) { clearTimeout(rust); rust = setTimeout(ontsla, 12000); } d.fout ? q.mis(new Error(d.fout)) : q.ok(d); }; werk.onerror = e => { e.preventDefault?.(); console.warn('zon', e.message); ontsla(); }; }
    clearTimeout(rust); return new Promise((ok, mis) => { const n = ++nr; wacht.set(n, { ok, mis, deel }); werk.postMessage({ ...m, n }, over); });
  }
  // de hoogtes komen uit het terreinpakket dat er al is: alleen de tegels van een zoom, samen anderhalve MB
  function veld(zoom) {
    if (!velden.has(zoom)) { const p = (async () => {
      const t = (await Promise.all(tegelsVoor(GB.kader, zoom).map(async k => [k, (await terreinTegel(...k))?.data]))).filter(x => x[1]); if (!t.length) throw new Error('geen hoogtes');
      const zelf = typeof OffscreenCanvas === 'undefined'; if (zelf) for (const x of t) x[1] = await pixels(x[1]); // oudere iPhones kunnen in een Worker geen plaatje lezen
      return vraag({ doe: 'veld', zoom, kader: GB.kader, tegels: t }, zelf ? [] : t.map(x => x[1]));
    })(); velden.set(zoom, p); p.then(opnieuw, () => { if (velden.get(zoom) === p) velden.delete(zoom); }); }
    return velden.get(zoom);
  }

  const opnieuw = () => { mislukt.clear(); for (const [k, u] of pistes) if (u.mis) pistes.delete(k); }; addEventListener('online', () => { opnieuw(); if (Z.aan && Z.klaar === 'mis') reken(Z.dag); vers(); }); // de hoogtes waren er niet en nu misschien wel

  // ---------- de tijd en het weer
  const nuMin = () => nuSec() / 60, dagen = new Map(), zd = d => { let v = dagen.get(d); if (!v) dagen.set(d, v = zonDag(d, LAT, LON)); return v; };
  const vandaag = () => dag(new Date()), dezeDag = () => { const v = vandaag(); return nuMin() < zd(v).onder ? v : dagErbij(v, 1); }; // is de zon onder, dan gaat het over morgen
  const weerOk = () => S.weer?.d && Date.now() - S.weer.t < WEER_OUD, midden = (GB.weer[0][2] + GB.weer[1][2]) / 2;
  function wolk(d, min, h = midden) { if (!weerOk()) return null; const u = Math.floor(min / 60), a = weerBij(S.weer, d, u, h), b = weerBij(S.weer, d, Math.min(23, u + 1), h); return a && b ? a.wolk + (b.wolk - a.wolk) * (min / 60 - u) : null; }
  const bericht = () => { const t = new Date(S.weer.t); return `het weerbericht van ${dag(t) === vandaag() ? klok(t) : datum(t)}`; };
  function weerZin(w) { return { dicht: () => `Bewolkt volgens ${bericht()}, dus de zon kan wegblijven.`, half: () => `Half bewolkt volgens ${bericht()}, dus de zon is er niet steeds.`, helder: () => `Helder volgens ${bericht()}.`, onbekend: () => 'Er is geen vers weerbericht op je telefoon, dus of er wolken zijn weet de kaart niet.' }[wolkSoort(w)](); }

  // ---------- eten: van alle plekken in een keer, per dag
  const eters = D.plekken.map((q, i) => ({ q, i })).filter(({ q }) => q.c === 'eten' && !q.weg), uitkomst = new Map(), bezig = new Map();
  function etenVoor(d) { // Map van plek naar [[van, tot], ...]
    if (!bezig.has(d)) { const p = veld(FIJN).then(() => vraag({ doe: 'plekken', zoom: FIJN, dag: d, l: eters.map(({ q }) => q.ll) })).then(r => { const m = new Map(r.l.map((x, k) => [eters[k].i, x])); uitkomst.set(d, m); return m; }); bezig.set(d, p); p.then(() => { vers(); merkEten(); }, () => { bezig.delete(d); mislukt.add(d); vers(); }); }
    return bezig.get(d);
  }
  const mislukt = new Set();
  function zegPlek(l, d, h) { // de zin, en of hij er nu in ligt
    const v = d === vandaag(), nu = v ? nuMin() : null, in_ = v && inZon(l, nu), w = in_ ? wolkSoort(wolk(d, nu, h)) : null, z = zonZin(l, nu); if (!v) return { t: l?.length ? 'Morgen z' + z.slice(1) : 'Morgen geen zon door de berg' };
    if (!l?.length) return { t: 'Vandaag geen zon door de berg' }; return { t: w === 'dicht' ? `Bewolkt, anders z${z.slice(1)}` : z, in: !!in_, dicht: w === 'dicht' };
  }
  const eten = {
    knop: () => { if (dezeDag() !== vandaag() || nuMin() < zd(vandaag()).op) return ''; return `<button class="opt ico zonknop" data-do="zoneten" aria-pressed="${!!S.etenZon}">${icoon('zon')}Nu in de zon</button>`; },
    mag: i => { if (!S.etenZon || !eten.knop()) return true; const m = uitkomst.get(vandaag()); return !m || !!inZon(m.get(i), nuMin()); },
    regel: i => { const d = dezeDag(), m = uitkomst.get(d); if (!m) { if (!mislukt.has(d)) etenVoor(d).catch(() => {}); return ''; } const l = m.get(i); if (l === null || l === undefined) return ''; const z = zegPlek(l, d, D.plekken[i].h); return `<small class="zonregel${z.in ? z.dicht ? ' grijs' : ' aan' : ''}">${icoon(z.dicht ? 'wolk' : 'zon')}${z.t.replace('Vandaag geen', 'Geen')}</small>`; },
    noot: () => { const d = dezeDag(); if (!uitkomst.has(d)) return ''; const v = d === vandaag(), w = v ? wolk(d, nuMin()) : null; return `<p class="bij na">Zon op het terras is geschat uit de hoogte van de bergen. ${BOMEN}${v ? ' ' + weerZin(w) : ''}</p>`; },
    zin: () => { if (!eten.knop()) return 'De zon is nu niet op. Dit zijn de plekken het dichtst bij.'; S.etenZon = true; return `Dit zijn de plekken waar nu de zon schijnt, de dichtste eerst.${wolkSoort(wolk(vandaag(), nuMin())) === 'dicht' ? ' Maar het weerbericht zegt bewolkt.' : ''}`; },
    leeg: () => S.etenZon ? `<div class="leegte">${icoon('zon')}<b>Hier ligt nu niets in de zon</b>Zet Nu in de zon uit om te zien hoe laat de zon komt.</div>` : '',
  };

  // ---------- het vak bij een plek of een piste
  const balk = (d, f, naam = '') => { const { op, onder } = zd(d), n = 60, st = Array.from({ length: n + 1 }, (_, k) => { const v = f(op + (onder - op) * k / n); return `rgba(var(--zonkleur),${v.toFixed(2)}) ${(k / n * 100).toFixed(1)}%`; }), nu = d === vandaag() ? (nuMin() - op) / (onder - op) : -1; return `<div class="zr">${naam ? `<span>${naam}</span>` : ''}<div style="--g:linear-gradient(90deg,${st.join()})">${nu > 0 && nu < 1 ? `<i style="left:${(nu * 100).toFixed(1)}%"></i>` : ''}</div></div>`; };
  const uren = (d, naam) => { const { op, onder } = zd(d), l = []; for (let u = Math.ceil(op / 60); u < onder / 60; u++) { const f = (u * 60 - op) / (onder - op); if (f > .04 && f < .96 && u % (onder - op > 660 ? 3 : 2) === 0) l.push(`<i style="left:${(f * 100).toFixed(1)}%">${u}</i>`); } return `<div class="zr uur${naam ? '' : ' kaal'}" aria-hidden="true">${naam ? '<span></span>' : ''}<div>${l.join('')}</div></div>`; };
  const vakje = (d, z, balken, wat, w, bij = '') => `<h3 class="kopje">Zon ${d === vandaag() ? 'vandaag' : 'morgen'}</h3><div class="groep"><div class="zonvak"><b class="${z.in ? z.dicht ? 'grijs' : 'aan' : ''}">${icoon(z.dicht ? 'wolk' : 'zon')}${z.t}</b>${balken}</div><button class="rij pijl kort" data-do="zonkijk:${wat}"><span class="m"><b>Bekijk de schaduw op de kaart</b></span></button></div><p class="bij na">Geschat uit de hoogte van de bergen. ${BOMEN}${bij}${w === undefined ? '' : ' ' + weerZin(w)}</p>`;
  const laden = d => `<h3 class="kopje">Zon ${d === vandaag() ? 'vandaag' : 'morgen'}</h3><div class="groep"><div class="zonvak laadt"><b>${icoon('zon')}Even rekenen</b><div class="zr"><div></div></div></div></div>`;
  function plekVak(i) {
    const d = dezeDag(), m = uitkomst.get(d); if (!m) { if (mislukt.has(d)) return ''; etenVoor(d).catch(() => {}); return laden(d); } const l = m.get(i); if (!l) return ''; const q = D.plekken[i], v = d === vandaag(), zacht = t => Math.max(0, ...l.map(([a, b]) => klem((t - a) / 6 + .5, 0, 1) * klem((b - t) / 6 + .5, 0, 1)));
    return vakje(d, zegPlek(l, d, q.h), balk(d, zacht) + uren(d), 'q:' + i, v && inZon(l, nuMin()) ? wolk(d, nuMin(), q.h) : undefined);
  }
  // een piste: 24 punten van boven naar beneden, samen drie delen. Lukt dat niet, dan de drie delen uit soort.json, die js/sneeuw.js ook gebruikt
  const pistes = new Map();
  function pisteVoor(id, d) {
    const k = id + d; if (!pistes.has(k)) { if (pistes.size > 40) pistes.clear(); const st = hoofdlijn(D.pd, D.pd.pistes[id]).filter(c => c.length > 1), lang = [], ps = []; let L = 0; for (const c of st) for (let i = 1; i < c.length; i++) { const l = Math.hypot((c[i][0] - c[i - 1][0]) * Math.cos(LAT * RAD), c[i][1] - c[i - 1][1]); lang.push([c[i - 1], c[i], L, l]); L += l; }
      for (let i = 0, j = 0; i < 24; i++) { const s = (i + .5) / 24 * L; while (j < lang.length - 1 && lang[j][2] + lang[j][3] < s) j++; const [a, b, s0, l] = lang[j], f = l ? (s - s0) / l : 0; ps.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
      const u = { l: null }; pistes.set(k, u); veld(FIJN).then(() => vraag({ doe: 'plekken', zoom: FIJN, dag: d, l: ps })).then(r => { u.l = r.l.filter(Boolean); if (u.l.length < 12) u.mis = true; }, () => { u.mis = true; }).then(vers); }
    return pistes.get(k);
  }
  function pisteVak(p) {
    if (!p.w?.length || p.len < 150) return ''; const d = dezeDag(), u = pisteVoor(p.id, d), r = u.mis && hoort(p, soorten()?.[p.id]); if (u.mis && !r) return ''; if (!u.l && !r) return laden(d);
    const n = r ? 3 : u.l.length, licht = r ? (i, t) => zonOp(r.d[i], zonStand(middernacht(d) + t * 60e3, LAT, LON)) > .03 : (i, t) => inZon(u.l[i], t), deel = (a, b) => t => { let s = 0; for (let i = a; i < b; i++) if (licht(i, t)) s++; return s / (b - a); }, glad = f => t => (f(t - 6) + f(t) + f(t + 6)) / 3, heel = deel(0, n), { op, onder } = zd(d);
    // net als zonUren in js/sneeuw.js: zon is minstens twee derde van de piste
    const l = []; let q = null, ooit = false; for (let t = Math.floor(op); t <= onder; t += 2) if (ooit ||= heel(t) > 0, heel(t) >= .65) { if (q) q[1] = t; else l.push(q = [t, t]); } else q = null; const w = netjes(l), v = d === vandaag(), h = (p.top + p.dal) / 2, z = w.length || !ooit ? zegPlek(w, d, h) : { t: `${v ? 'Vandaag' : 'Morgen'} alleen stukken in de zon` }, drie = p.len < 500 ? [['', 0, n]] : [['Boven', 0, n / 3], ['Midden', n / 3, 2 * n / 3], ['Onder', 2 * n / 3, n]].map(([a, b, c]) => [a, Math.round(b), Math.round(c)]);
    return vakje(d, z, drie.map(([naam, a, b]) => balk(d, glad(deel(a, b)), naam)).join('') + uren(d, drie.length > 1), 'p:' + p.id, z.in ? wolk(d, nuMin(), h) : undefined, w.length ? ' Zon betekent hier: op twee derde van de piste of meer.' : '');
  }
  const blok = (soort, id) => { const h = soort === 'q' ? D.plekken[id].c === 'eten' ? plekVak(id) : '' : pisteVak(D.pd.pistes[id]); return `<div id="zonblok" data-w="${soort}${id}">${h}</div>`; };
  function vers() { // er is iets uitgerekend, het weer is anders of het is later
    const e = $('#zonblok'), op = String(bladOp()); if (e && op === e.dataset.w) { const h = blok(op[0], +op.slice(1)); if (e.h_ !== h) { e.h_ = h; e.outerHTML = h; $('#zonblok').h_ = h; } } if (op === 'eten') { const k = [dezeDag(), uitkomst.has(dezeDag()), Math.floor(nuMin() / 5), S.weer?.t].join(); if (k !== etenKlaar) { etenKlaar = k; toonEten(); } }
  }
  let etenKlaar = '';

  // ---------- het paneel met de tijdschuif
  const Z = { aan: false, dag: null, min: 720, nu: true, speel: 0, kracht: 0, klaar: null }, wortel = document.documentElement;
  const paneel = document.body.appendChild(Object.assign(document.createElement('section'), { id: 'zonpaneel', className: 'glas', hidden: true })); paneel.setAttribute('aria-label', 'Zon en schaduw');
  paneel.innerHTML = `<div class="zk"><div class="zt"><b class="cijfer"></b><small></small></div><button class="opt" data-do="zonnu">Nu</button><button class="opt" data-do="zondag">Morgen</button><button class="zx" data-do="zonuit" aria-label="Zon uitzetten"><span>${icoon('sluit')}</span></button></div>
    <div class="zs"><button class="zp" data-do="zonspeel"></button><div class="zb"><svg viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true"></svg><i class="zl"></i><i class="zbol"></i><input type="range" step="1" aria-label="Tijd van de dag"><div class="zu" aria-hidden="true"></div></div></div>
    <p class="zw" role="status"></p>`;
  const [E, Ed, En, Em] = ['.zt b', '.zt small', '[data-do=zonnu]', '[data-do=zondag]'].map(s => $(s, paneel)), Es = $('.zb svg', paneel), Eb = $('.zbol', paneel), El = $('.zl', paneel), Ei = $('input', paneel), Eu = $('.zu', paneel), Ew = $('.zw', paneel), Ep = $('.zp', paneel), Ek = $('.zb', paneel), zetT = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  new ResizeObserver(() => wortel.style.setProperty('--zon', paneel.hidden ? '0px' : paneel.offsetHeight + 'px')).observe(paneel);
  const meet = () => { Z.breed = Ek.clientWidth; Z.hoog = Es.clientHeight; };
  const grenzen = () => zd(Z.dag), hoek = m => zonOm(Z.dag, m, LAT, LON), hoogst = () => Math.max(8, hoek(zd(Z.dag).hoog)[1]), yVan = h => 58 - klem(h / hoogst(), 0, 1) * 50;
  function tekenBoog() { // de baan van de zon over de dag; grijs waar het weerbericht wolken geeft
    const { op, onder } = grenzen(), n = 48, pt = [], st = [], bol = []; for (let k = 0; k <= n; k++) { const t = op + (onder - op) * k / n, h = hoek(t)[1], w = wolk(Z.dag, t), f = klem(h / 14, 0, 1), g = w == null ? 0 : klem((w - 30) / 55, 0, 1), c = mengt(mengt([255, 122, 56], [255, 190, 30], f), [150, 160, 176], g * .92); pt.push(`${(k / n * 300).toFixed(1)},${yVan(h).toFixed(1)}`); st.push(`<stop offset="${(k / n).toFixed(3)}" stop-color="rgb(${c.map(Math.round)})"/>`); bol.push(c); }
    Es.innerHTML = `<defs><linearGradient id="zg">${st.join('')}</linearGradient><clipPath id="zc"><rect x="0" y="-8" height="80"/></clipPath></defs><path d="M0,64L${pt.join('L')}L300,64Z" fill="url(#zg)" opacity=".2"/><path d="M0,64L${pt.join('L')}L300,64Z" fill="url(#zg)" opacity=".42" clip-path="url(#zc)"/><path d="M${pt.join('L')}" fill="none" stroke="url(#zg)" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    Z.knip = $('#zc rect', Es); Z.bol = bol; Ei.min = Math.ceil(op); Ei.max = Math.floor(onder); const l = []; for (let u = Math.ceil(op / 60); u * 60 < onder; u++) { const f = (u * 60 - op) / (onder - op); if (f > .03 && f < .97) l.push(`<span style="left:${(f * 100).toFixed(2)}%" class="${u % 2 ? 'on' : ''}">${u}</span>`); } Eu.innerHTML = l.join('');
    const nu = Z.dag === vandaag() ? (nuMin() - op) / (onder - op) : -1; El.hidden = !(nu > 0 && nu < 1); El.style.left = nu * 100 + '%';
    // zo hoog als de langste zin van deze dag, anders springt het paneel als de zon over de dag schuift
    const was = Ew.textContent; Ew.style.minHeight = ''; const hoogte = Math.max(...[...new Set(Array.from({ length: 49 }, (_, k) => wolk(Z.dag, op + (onder - op) * k / 48)).map(w => `${weerZin(w)} ${BOMEN}`))].map(z => { Ew.textContent = z; return Ew.offsetHeight; })); Ew.textContent = was; if (hoogte) Ew.style.minHeight = hoogte + 'px';
  }
  let beeld = 0, tekst = 0, laatst = 0, duur = 16;
  function toonTijd() {
    const { op, onder } = grenzen(), f = klem((Z.min - op) / (onder - op), 0, 1), [az, h] = hoek(Z.min), w = wolk(Z.dag, Z.min), m = Math.round(Z.min), t = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, c = Z.bol[Math.round(f * 48)];
    zetT(E, t); Eb.style.transform = `translate(${(f * Z.breed).toFixed(1)}px,${(yVan(h) / 64 * Z.hoog).toFixed(1)}px)`; Eb.style.setProperty('--b', `rgb(${c.map(Math.round)})`); Z.knip?.setAttribute('width', (f * 300).toFixed(1)); const streek = STREEK[Math.round(az / 45) % 8]; zetT(Ed, `Zon in het ${streek}`);
    if (Math.round(+Ei.value) !== m) Ei.value = m; Ei.setAttribute('aria-valuetext', `${t}, zon in het ${streek}${w == null ? '' : { dicht: ', bewolkt', half: ', half bewolkt', helder: ', helder' }[wolkSoort(w)]}`);
    En.setAttribute('aria-pressed', Z.nu); Em.setAttribute('aria-pressed', Z.dag !== vandaag()); const z = Z.klaar === 'mis' ? 'De hoogtes van de bergen staan nog niet op je telefoon. Daar is een keer internet voor nodig.' : `${weerZin(w)} ${BOMEN}`; zetT(Ew, z); Ew.classList.toggle('dicht', wolkSoort(w) === 'dicht');
  }
  function zet(m, zelf) { // elke beweging van de schuif; hoogstens een keer per beeld
    const { op, onder } = grenzen(); Z.min = klem(m, op, onder); if (!zelf) Z.nu = false; if (!beeld) beeld = requestAnimationFrame(teken);
  }
  // kan de telefoon de kaart niet zo snel tekenen (3D op een trage telefoon), dan loopt de knop toch mee met je vinger en volgt de schaduw in grotere stappen
  function teken(t) {
    beeld = 0; if (!Z.aan) return; toonTijd(); if (duur > 45 && t - laatst < duur * 1.5) { beeld = requestAnimationFrame(teken); return; }
    laatst = t; laag.ververs(true); map.triggerRepaint(); requestAnimationFrame(q => { duur = duur * .7 + klem(q - t, 8, 400) * .3; }); clearTimeout(tekst); tekst = setTimeout(merkEten, Z.speel ? 0 : 90);
  }
  const nacht = () => !!map.nacht_, laag = maakLaag(() => ({ nu: Z.min, zon: hoek(Z.min), tint: TINT[F.sat === true ? 'foto' : nacht() ? 'nacht' : 'licht'], wolk: klem(((wolk(Z.dag, Z.min) ?? 0) - 35) / 60, 0, 1), aan: Z.kracht, zoom: map.getZoom() }), e => { console.warn(e); Z.klaar = 'mis'; });
  function glij(naar, ms = 450) { const van = Z.min, t0 = performance.now(); cancelAnimationFrame(Z.glij); if (rustig.matches) return zet(naar, true); const stap = t => { const f = klem((t - t0) / ms, 0, 1), g = 1 - (1 - f) ** 3; zet(van + (naar - van) * g, true); if (f < 1 && Z.aan) Z.glij = requestAnimationFrame(stap); }; Z.glij = requestAnimationFrame(stap); }
  const rustig = matchMedia('(prefers-reduced-motion: reduce)');
  function verschijn() { const t0 = performance.now(), van = Z.kracht, stap = t => { Z.kracht = rustig.matches ? 1 : klem(van + (t - t0) / 500, 0, 1); laag.ververs(); map.triggerRepaint(); if (Z.kracht < 1 && Z.aan) requestAnimationFrame(stap); }; if (van < 1) requestAnimationFrame(stap); }
  // ---------- de schaduw uitrekenen: eerst grof, dat staat er meteen, dan fijn. Van twee dagen blijft de uitkomst staan zolang de laag aan is
  const kaarten = new Map();
  async function reken(d) {
    const toon_ = r => { if (!Z.aan || Z.dag !== d) return; laag.zet(r); map.triggerRepaint(); verschijn(); }; Z.klaar = null; const had = kaarten.get(d); if (had) { toon_(had); Z.klaar = 'fijn'; return; }
    paneel.classList.add('rekent'); const kan = () => Z.aan && Z.dag === d;
    try {
      const een = async (zoom, stap) => { await veld(zoom); if (!kan()) return; const t0 = performance.now(), r = await vraag({ doe: 'kaart', zoom, dag: d, stap }); (Z.duur ||= []).push([zoom, Math.round(performance.now() - t0)]); if (r.weg || !kan()) return; if (zoom === FIJN) { if (kaarten.size > 1) kaarten.delete(kaarten.keys().next().value); kaarten.set(d, r); } toon_(r); Z.klaar = zoom === FIJN ? 'fijn' : 'grof'; if (Z.wil) { Z.wil = false; speel(); } };
      await een(GROF, 12); if (kan()) etenVoor(d).catch(() => {}); if (kan()) await een(FIJN, 6);
    } catch (e) { if (kan()) { console.warn('zon', e); if (!Z.klaar) { Z.klaar = 'mis'; toonTijd(); } } }
    if (Z.dag === d) paneel.classList.remove('rekent');
  }
  // de restaurants die op dit moment zon hebben, met tot hoe laat
  let etenWas = '';
  function merkEten() {
    if (!Z.aan || !map.getSource('zon-eten')) return; const m = uitkomst.get(Z.dag), aan = F.plek.eten && m ? eters.filter(({ i }) => inZon(m.get(i), Z.min)) : [], dicht = wolkSoort(wolk(Z.dag, Z.min)) === 'dicht', k = [Z.dag, dicht, nacht(), ...aan.map(x => x.i)].join(); if (k === etenWas) return; etenWas = k; map.setPaintProperty('zon-eten', 'circle-color', dicht ? nacht() ? '#66748a' : '#a9b6c8' : '#ffb000'); // achter de wolken geen gouden gloed
    map.getSource('zon-eten').setData({ type: 'FeatureCollection', features: aan.map(({ q, i }) => ({ type: 'Feature', properties: { t: 'tot ' + tijd(inZon(m.get(i), Z.min)[1]), piste: q.piste ? 1 : 0 }, geometry: { type: 'Point', coordinates: q.ll } })) });
  }
  const LEEG = id => ({ id, type: 'custom', render() {} });
  const ber = (a, b) => ['case', ['==', ['get', 'piste'], 1], a, b]; // in een dorp liggen ze dicht op elkaar: daar blijven het stipjes tot je dichtbij bent
  const exp = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s];
  function lagen() {
    // met 3D aan bakt MapLibre de lagen op stapels; met een lege laag ervoor en erna is de zon een eigen stapel, en hoeft bij slepen alleen die opnieuw
    for (const l of [LEEG('zon-voor'), laag, LEEG('zon-na')]) map.addLayer(l, 'vlakken'); map.addSource('zon-eten', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }); etenWas = '';
    map.addLayer({ id: 'zon-eten', type: 'circle', source: 'zon-eten', minzoom: 11.4, paint: { 'circle-color': '#ffb000', 'circle-radius': exp(11.4, 2, 12.59, 4, 13, ber(13, 5), 14.4, ber(18, 9), 15.2, 22), 'circle-blur': exp(11.4, .15, 12.59, .15, 13, ber(.6, .2), 14.4, ber(.6, .4), 15.2, .62), 'circle-opacity': .95, 'circle-stroke-color': '#fff', 'circle-stroke-width': ['step', ['zoom'], 1, 12.6, 0] } }, 'n-plek');
    map.addLayer({ id: 'zon-tot', type: 'symbol', source: 'zon-eten', minzoom: 13.2, layout: { 'text-field': ['get', 't'], 'text-font': ['Kaart 750'], 'text-size': exp(13.2, 11, 16, 13.5), 'text-anchor': 'bottom', 'text-offset': [0, -1.05], 'text-padding': 0, 'symbol-sort-key': ['-', 1, ['get', 'piste']] }, paint: { 'text-halo-width': 2 } }, 'n-plek'); kleur();
  }
  function kleur() { if (!Z.aan || !map.getLayer('zon-tot')) return; const d = nacht(); map.setPaintProperty('zon-tot', 'text-color', d ? '#ffd27a' : '#8a4b00'); map.setPaintProperty('zon-tot', 'text-halo-color', d ? 'rgba(9,14,24,.92)' : 'rgba(255,252,240,.96)'); laag.ververs(); map.triggerRepaint(); }
  function aan() {
    if (Z.aan) return; Z.aan = true; Z.kracht = 0; Z.dag = dezeDag(); Z.nu = Z.dag === vandaag() && nuMin() >= zd(Z.dag).op; const { op, onder } = grenzen(); Z.min = Z.nu ? nuMin() : klem(600, op, onder); { const t = ruil?.(); if (t && !t.nu) { Z.dag = t.dag; Z.nu = false; const g = grenzen(); Z.min = klem(t.min, g.op, g.onder); } } haalWeer(); // stond de mist aan, dan gaat die uit en blijft het tijdstip staan
    paneel.hidden = false; document.body.classList.add('zonop'); $('#kzon')?.setAttribute('aria-pressed', 'true'); lagen(); meet(); tekenBoog(); toonTijd(); knopSpeel(); reken(Z.dag); geschiedenis();
  }
  function uit() {
    if (!Z.aan) return false; Z.aan = Z.wil = false; stopSpeel(); cancelAnimationFrame(Z.glij); paneel.hidden = true; document.body.classList.remove('zonop'); wortel.style.setProperty('--zon', '0px'); $('#kzon')?.setAttribute('aria-pressed', 'false'); for (const l of ['zon-voor', 'zon', 'zon-na', 'zon-eten', 'zon-tot']) if (map.getLayer(l)) map.removeLayer(l); if (map.getSource('zon-eten')) map.removeSource('zon-eten'); kaarten.clear(); if (![...bezig.keys()].some(d => !uitkomst.has(d))) ontsla(); return true;
  }
  function naarDag(d) { if (Z.dag === d) return; stopSpeel(); Z.dag = d; tekenBoog(); Z.nu = false; zet(Z.min); toonTijd(); reken(d); merkEten(); }
  // de hele dag in tien tellen
  const knopSpeel = () => { Ep.innerHTML = icoon(Z.speel ? 'pauze' : 'speel'); Ep.setAttribute('aria-label', Z.speel ? 'Pauze' : 'Speel de dag af'); };
  function stopSpeel() { if (!Z.speel) return; cancelAnimationFrame(Z.speel); Z.speel = 0; knopSpeel(); }
  function speel() {
    if (Z.speel) return stopSpeel(); if (!Z.klaar && Z.aan) { Z.wil = !Z.wil; return; } // de schaduw is er nog niet: begin zodra hij er is
    cancelAnimationFrame(Z.glij); const { op, onder } = grenzen(); const was = { min: Z.min, nu: Z.nu }; if (Z.min > onder - 5) Z.min = op; let v = null; const per = (onder - op) / 11000;
    const stap = t => { if (!Z.aan || !Z.speel) return; if (v != null) zet(Z.min + Math.min(80, t - v) * per); v = t; if (Z.min >= onder) { stopSpeel(); setTimeout(() => { if (Z.aan && !Z.speel && Z.min >= onder) { glij(was.min, 900); Z.nu = was.nu; } }, 900); return; } /* en weer terug naar waar je was */ Z.speel = requestAnimationFrame(stap); }; Z.speel = requestAnimationFrame(stap); knopSpeel();
  }
  // slepen mag overal op de boog; de schuif zelf is voor het toetsenbord en de schermlezer
  { let vast = null, r = null; const plek = e => { const { op, onder } = grenzen(); zet(op + klem((e.clientX - r.left) / r.width, 0, 1) * (onder - op)); };
    Ek.onpointerdown = e => { if (e.button) return; vast = e.pointerId; r = Ek.getBoundingClientRect(); Ek.setPointerCapture(vast); stopSpeel(); cancelAnimationFrame(Z.glij); paneel.classList.add('vast'); plek(e); Ei.focus({ preventScroll: true }); e.preventDefault(); };
    Ek.onpointermove = e => { if (vast === e.pointerId) plek(e); }; Ek.onpointerup = Ek.onpointercancel = () => { vast = null; paneel.classList.remove('vast'); }; }
  Ei.addEventListener('input', () => { stopSpeel(); zet(+Ei.value); }); Ei.addEventListener('keydown', e => { const s = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 60, PageDown: -60 }[e.key]; if (!s) return; e.preventDefault(); e.stopPropagation(); stopSpeel(); zet(Math.round(Z.min / 10) * 10 + s); });

  function kijk(soort, id) { // van een plek of piste naar de kaart met de schaduw
    sluit(); aan(); volgUit(); const breed = innerWidth >= 820 || innerHeight <= 500 && innerWidth >= 600, onder = breed ? 40 : (paneel.offsetHeight || 210) + 30, links = breed ? 420 : 40;
    if (soort === 'q') return map.easeTo({ center: D.plekken[id].ll, zoom: Math.max(map.getZoom(), 14), offset: [breed ? 190 : 0, breed ? 0 : (110 - onder) / 2], duration: 800 });
    const c = D.pd.pistes[id].w.flatMap(i => D.pd.wegen[i].c), x = c.map(q => q[0]), y = c.map(q => q[1]); map.fitBounds([[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]], { padding: { top: 120, left: links, right: 74, bottom: onder }, maxZoom: 14.6, duration: 800, pitch: map.getPitch(), bearing: map.getBearing() });
  }

  // ---------- bijhouden: de tijd loopt mee zolang je op Nu staat; met het scherm uit gebeurt er niets
  function tik() { if (document.hidden) return; vers(); if (!Z.aan) return; if (Z.nu) { if (Z.dag !== vandaag() || nuMin() > grenzen().onder) return; zet(nuMin(), true); } tekenBoog(); toonTijd(); }
  setInterval(tik, 30000); document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeel(); else tik(); });
  addEventListener('thema', () => setTimeout(kleur)); addEventListener('pkbewaar', e => { if (e.detail === 'weer') setTimeout(() => { vers(); if (Z.aan) { tekenBoog(); toonTijd(); laag.ververs(); map.triggerRepaint(); } }); if (e.detail === 'filter' && Z.aan) setTimeout(() => { etenWas = ''; merkEten(); kleur(); }); });
  addEventListener('resize', () => { if (Z.aan) { meet(); toonTijd(); } }); map.on('webglcontextrestored', () => { if (Z.aan) { uit(); setTimeout(aan, 300); } }); // de videochip was zijn geheugen kwijt

  const laagRij = () => schakel('zonlaag', Z.aan, 'Zon en schaduw', { uitleg: 'Waar de zon schijnt, op elk moment van de dag' });
  // wat de stem erbij zegt
  const zin = morgen => { const v = vandaag(), m = nuMin(), u = t => minNaarTijd(Math.round(t)), d = dagErbij(v, 1); return morgen || m >= zd(v).onder ? `${morgen ? '' : 'De zon is onder. '}Morgen komt hij om ${u(zd(d).op)} op en gaat hij om ${u(zd(d).onder)} onder. In het dal duurt het langer.` : `De zon gaat vandaag om ${u(zd(v).onder)} onder. Schuif over de boog om de schaduw te zien.`; };
  return { blok, eten, zin, laagRij, uit, aan: () => Z.aan, staat: Z, tik,
    DOE: { zon: () => { if (Z.aan) uit(); else { sluit(); aan(); } }, zonop: () => { sluit(); aan(); }, zonuit: () => uit(), zonlaag: () => { if (Z.aan) uit(); else { sluit(); aan(); } }, zonspeel: speel, zonkijk: (s, id) => kijk(s, +id), zoneten: () => { S.etenZon = !S.etenZon; toonEten(); },
      zonnu: () => { stopSpeel(); const v = vandaag(); if (nuMin() >= zd(v).onder || nuMin() < zd(v).op) return melding('De zon is nu niet op.'); naarDag(v); Z.nu = true; glij(nuMin()); }, zondag: n => { const v = vandaag(); if (n) return naarDag(dagErbij(v, 1)); if (Z.dag !== v) { if (dezeDag() === v) naarDag(v); else melding('De zon is vandaag al onder.'); } else naarDag(dagErbij(v, 1)); } } };
}
