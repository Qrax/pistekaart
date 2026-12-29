// Het scherm bij js/mist.js: de grijze waas op de kaart met de schuif per uur, het blad Zicht en mist, en de zin op Vandaag, bij een piste en bij een plan.
// De verwachting komt hoogstens een keer per uur binnen, voor de vaste punten in GB.mist, en blijft op de telefoon staan voor als er geen internet is. Er staat altijd bij van hoe laat hij is.
import { $, dag, klok, datum, nuSec, esc, bewaar, haal } from './hulp.js';
import { icoon } from './iconen.js';
import { GB } from './gebied.js';
import { terreinTegel } from './kaart.js';
import { dagErbij } from './sneeuw.js';
import { maakVeld, zetTegel, pixels, tegelsVoor, lonVan, latVan } from './zon.js';
import { VS, ZACHT } from './zonscherm.js';
import { adres, RUN, verwerk, goed, heeft, gewicht, alleen, zicht, gebiedZicht, nuZin, planZicht, kansTijd, grijs, maakVeldTekenaar, VERS, OUD, VAN, TOT, STAP, DALMIST } from './mist.js';

const PUNT = GB.mist || [], LAAG = Math.min(...PUNT.map(p => p[3])), HOOG = Math.max(...PUNT.map(p => p[4])), ZOOM = 11, klem = (v, a, b) => Math.max(a, Math.min(b, v)), en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1);
const TINT = { licht: [112, 124, 143, .66], nacht: [150, 164, 186, .58], foto: [228, 233, 241, .74] }; // kleur en hoe dekkend waar het het dichtst zit: de pistes en namen liggen er altijd bovenop

const FS = `#version 300 es
precision highp float; uniform sampler2D u_s; uniform vec2 u_maat, u_rand; uniform vec4 u_k; uniform float u_glad; in vec2 v; out vec4 k;
${ZACHT}
void main() { if (v.x < 0. || v.y < 0. || v.x > 1. || v.y > 1.) discard; vec2 r = min(v, 1. - v) / u_rand; float a = (u_glad > .5 ? zacht(v) : texture(u_s, v).r) * u_k.a * smoothstep(0., 1., min(1., min(r.x, r.y))); k = vec4(u_k.rgb * a, a); }`;
function maakLaag(staat, kwijt) { // staat() geeft { V: het veld, B: een byte per beeldpunt, tint, aan, zoom }
  let gl = null, P = null, tx = null, vao = null, vuil = true, maat = 0;
  function klaar() { // de nieuwe bytes naar de videochip
    const { V, B } = staat(); if (!P || !V || !B) return null; gl.activeTexture(gl.TEXTURE0);
    if (vuil || maat !== B.length) { vuil = false; if (!tx) { tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); } else gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, V.w, V.h, 0, gl.RED, gl.UNSIGNED_BYTE, B); maat = B.length; }
    return V;
  }
  function teken(m, vak, glad) {
    const V = klaar(); if (!V) return; const s = staat(), { p, u } = P, r = Math.min(.2, 75 / 512 / 2 ** s.zoom * V.N / V.w), [a, b, c, d] = s.tint; gl.useProgram(p); gl.bindVertexArray(vao); gl.uniformMatrix4fv(u.u_m, false, m); gl.uniform4fv(u.u_vak, vak); gl.uniform1f(u.u_glad, glad); gl.uniform2f(u.u_maat, V.w, V.h); gl.uniform2f(u.u_rand, r, r * V.w / V.h); gl.uniform4f(u.u_k, a / 255, b / 255, c / 255, d * s.aan);
    gl.bindTexture(gl.TEXTURE_2D, tx); gl.uniform1i(u.u_s, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null);
  }
  return {
    id: 'mist', type: 'custom', renderingMode: '2d', terrainTileRevision: 0, ververs(nieuw) { if (nieuw) vuil = true; this.terrainTileRevision++; },
    onAdd(_, g) { gl = g; vao = gl.createVertexArray(); vuil = true; try { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); gl.deleteShader(q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('mist: ' + gl.getProgramInfoLog(p)); P = { p, u: Object.fromEntries(['u_m', 'u_vak', 'u_s', 'u_maat', 'u_rand', 'u_k', 'u_glad'].map(n => [n, gl.getUniformLocation(p, n)])) }; } catch (e) { P = null; kwijt(e); } },
    onRemove() { if (gl && !gl.isContextLost()) { if (tx) gl.deleteTexture(tx); gl.deleteVertexArray(vao); if (P) gl.deleteProgram(P.p); } tx = P = null; maat = 0; },
    render(_, { defaultProjectionData: q }) { const { V } = staat(); if (!V) return; const M = q.mainMatrix, x = V.x0 / V.N, y = V.y0 / V.N, w = V.w / V.N, h = V.h / V.N, m = new Float32Array(16); for (let i = 0; i < 4; i++) { m[i] = M[i] * w; m[4 + i] = M[4 + i] * h; m[8 + i] = M[8 + i]; m[12 + i] = M[i] * x + M[4 + i] * y + M[12 + i]; } teken(m, [0, 0, 1, 1], 1); },
    renderToTerrainTile(_, { tileID: { canonical: c } }) { const { V } = staat(); if (!V) return; const n = V.N / 2 ** c.z; teken([2, 0, 0, 0, 0, -2, 0, 0, 0, 0, 1, 0, -1, 1, 0, 1], [(c.x * n - V.x0) / V.w, (c.y * n - V.y0) / V.h, n / V.w, n / V.h], 0); }, // met 3D aan, per tegel over de bergen
  };
}

export function maakMist({ D, S, F, map, toon, tabAan, melding, schakel, seg, tip, sluit, volgUit, bladOp, geschiedenis, ruil }) {
  // ---------- de verwachting
  let M = haal('mist', null), bezig = false, laatst = 0; const past = m => goed(m) && m.k.length === PUNT.length && m.laag === Math.floor(LAAG / STAP) * STAP; if (!past(M)) M = null;
  const vandaag = () => dag(new Date()), nuMin = () => nuSec() / 60, dezeDag = () => nuMin() < (TOT + .5) * 60 ? vandaag() : dagErbij(vandaag(), 1), morgen = () => dagErbij(vandaag(), 1);
  async function haalMist() {
    if (!PUNT.length || bezig || !navigator.onLine || Date.now() - laatst < 15000 || M && Date.now() - M.t < VERS && heeft(M, morgen())) return; bezig = true; laatst = Date.now();
    try {
      const run = fetch(RUN).then(r => r.ok ? r.json() : null).then(j => Number.isFinite(j?.last_run_initialisation_time) ? j.last_run_initialisation_time * 1000 : null).catch(() => null), r = await fetch(adres(PUNT)); if (!r.ok) return;
      const n = verwerk(await r.json(), PUNT, LAAG, HOOG, Date.now(), await Promise.race([run, new Promise(ok => setTimeout(ok, 4000, null))])); if (n) { M = n; bewaar('mist', n); vers(); }
    } catch { /* geen net: de laatste verwachting blijft staan, met zijn tijd erbij */ } finally { bezig = false; }
  }
  const toen = t => { const d = new Date(t); return dag(d) === vandaag() ? klok(d) : datum(d) + ' ' + klok(d); }, oud = () => Date.now() - M.t > OUD;
  const vanTijd = () => `Verwachting van ${toen(M.t)}${oud() ? ', dus verouderd' : ''}`, bron = () => `${vanTijd()}${M.run ? `, uit een weermodel van ${toen(M.run)}` : ''}.`;
  const nietDaar = d => !M ? 'Er staat nog geen verwachting op je telefoon. Daar is een keer internet voor nodig.' : `Voor ${d === vandaag() ? 'vandaag' : 'morgen'} staat er geen verwachting op je telefoon. Daar is internet voor nodig.`;
  const opNu = d => ({ nu: d === vandaag() ? nuMin() : null });

  // ---------- een doorsnede: de uren opzij, de hoogte omhoog, grijs waar je in de wolken zit
  const nacht = () => document.documentElement.classList.contains('donker') || document.body.classList.contains('donker') || !!map.nacht_;
  function tekenVak(c, g, d, dal, top) {
    const b = c.clientWidth, h = c.clientHeight, f = Math.min(3, devicePixelRatio || 1); if (!b || !h) return; c.width = Math.round(b * f); c.height = Math.round(h * f); const x = c.getContext('2d'); if (!heeft(M, d)) return;
    const W = (TOT - VAN) * 4 + 1, H = 28, k = new ImageData(W, H), [r, gr, bl] = nacht() ? [172, 184, 204] : [104, 116, 136], sterk = nacht() ? 200 : 225; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) k.data.set([r, gr, bl, sterk * grijs(kansTijd(M, g, d, VAN * 60 + i * 15, top - (top - dal) * j / (H - 1)) ?? 0)], (j * W + i) * 4);
    const t = Object.assign(document.createElement('canvas'), { width: W, height: H }); t.getContext('2d').putImageData(k, 0, 0); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(t, .5, .5, W - 1, H - 1, 0, 0, c.width, c.height);
  }
  const lijnen = (dal, top) => { const l = []; for (let z = Math.ceil((dal + 60) / 500) * 500; z < top - 60; z += 500) if ((top - z) / (top - dal) < .82) l.push(`<span style="top:${((top - z) / (top - dal) * 100).toFixed(1)}%">${String(z).replace(/(\d)(\d{3})$/, '$1.$2')} m</span>`); return `<div class="mhl" aria-hidden="true">${l.join('')}</div>`; };
  const uren = `<div class="zu" aria-hidden="true">${Array.from({ length: TOT - VAN + 1 }, (_, i) => `<span style="left:${(i / (TOT - VAN) * 100).toFixed(1)}%" class="${i % 2 ? 'on' : ''}">${VAN + i}</span>`).join('')}</div>`;

  // ---------- het paneel met de schuif
  const Z = { aan: false, dag: null, min: 600, nu: true, kracht: 0, V: null, B: null, mis: false, p: 0 }, wortel = document.documentElement, MIN = VAN * 60, MAX = TOT * 60;
  const paneel = document.body.appendChild(Object.assign(document.createElement('section'), { id: 'mistpaneel', className: 'glas', hidden: true })); paneel.setAttribute('aria-label', 'Zicht en mist');
  paneel.innerHTML = `<div class="zk"><div class="zt"><b class="cijfer"></b><small></small></div><button class="opt" data-do="mistnu">Nu</button><button class="opt" data-do="mistdag">Morgen</button><button class="zx" data-do="mistuit" aria-label="Zicht uitzetten"><span>${icoon('sluit')}</span></button></div>
    <div class="mb"><div class="mvl"><canvas></canvas><div class="mh"></div><i class="zl"></i><i class="ml"></i></div>${uren}<input type="range" min="${MIN}" max="${MAX}" step="10" aria-label="Tijd van de dag"></div>
    <p class="zw"></p><div class="mk"></div>`;
  const [E, Ed, En, Em, Eb, Ec, Eh, El, Ev, Ei, Ew, Ek] = ['.zt b', '.zt small', '[data-do=mistnu]', '[data-do=mistdag]', '.mb', 'canvas', '.mh', '.zl', '.ml', 'input', '.zw', '.mk'].map(s => $(s, paneel)), zetT = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  new ResizeObserver(() => { if (Z.aan) wortel.style.setProperty('--zon', paneel.offsetHeight + 'px'); }).observe(paneel);
  const cams = p => (p[5] || []).map(n => (GB.webcams || []).find(w => w[0] === n)).filter(Boolean), camKnop = p => cams(p).map(([n, u]) => `<a class="opt ico" href="${esc(u)}" target="_blank" rel="noopener" aria-label="Webcam ${esc(n)}">${icoon('camera')}${n === p[0] ? 'Webcam' : esc(n)}</a>`).join('');
  function plek() { // het deelgebied in het midden van de kaart
    const g = gewicht(PUNT, map.getCenter().toArray()); let i = g.indexOf(Math.max(...g)); if (g[i] - g[Z.p] < .06) i = Z.p; return i; // niet heen en weer springen op de grens
  }
  function toonPlek() {
    const p = PUNT[Z.p]; zetT(Ed, `Rond ${p[0]}`); Eh.innerHTML = lijnen(p[3], p[4]); tekenVak(Ec, alleen(PUNT, Z.p), Z.dag, p[3], p[4]); const nu = Z.dag === vandaag() ? (nuMin() - MIN) / (MAX - MIN) : -1; El.hidden = !(nu > 0 && nu < 1); El.style.left = nu * 100 + '%';
    const k = camKnop(p) + `<button class="opt" data-do="mistblad">Per gebied</button>`; if (Ek.w_ !== k) { Ek.w_ = k; Ek.innerHTML = k; }
  }
  function toonTijd() {
    const m = Math.round(Z.min), t = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, p = PUNT[Z.p], z = heeft(M, Z.dag) ? nuZin(M, alleen(PUNT, Z.p), Z.dag, Z.min, p[3], p[4]) : null; zetT(E, t); Ev.style.left = (Z.min - MIN) / (MAX - MIN) * 100 + '%'; if (+Ei.value !== m) Ei.value = m; Ei.setAttribute('aria-valuetext', `${t}${z ? ', ' + z.t.toLowerCase() : ''}`);
    En.setAttribute('aria-pressed', Z.nu); Em.setAttribute('aria-pressed', Z.dag !== vandaag()); const h = !z ? esc(nietDaar(Z.dag)) : `<b>${z.t}.</b> ${z.k ? '' : DALMIST + ' '}${bron()}${Z.mis ? ' De hoogtes van de bergen staan nog niet op je telefoon, dus op de kaart zie je het nog niet.' : ''}`; if (Ew.w_ !== h) { Ew.w_ = h; Ew.innerHTML = h; }
  }
  let beeld = 0, vuil = true;
  const vraagBeeld = () => { vuil = true; if (!beeld) beeld = requestAnimationFrame(teken); };
  function teken() { beeld = 0; if (!Z.aan) return; toonTijd(); if (vuil && Z.T) { vuil = false; Z.B = heeft(M, Z.dag) ? Z.T(M, Z.dag, Z.min) : Z.B?.fill(0) || null; laag.ververs(true); map.triggerRepaint(); } }
  const zet = (m, zelf) => { Z.min = klem(m, MIN, MAX); if (!zelf) Z.nu = false; vraagBeeld(); };
  const laag = maakLaag(() => ({ V: Z.V, B: Z.B, tint: TINT[F.sat ? 'foto' : map.nacht_ ? 'nacht' : 'licht'], aan: Z.kracht, zoom: map.getZoom() }), e => { console.warn(e); Z.mis = true; });
  const rustig = matchMedia('(prefers-reduced-motion: reduce)'), LEEG = id => ({ id, type: 'custom', render() {} });
  function verschijn() { const t0 = performance.now(), stap = t => { if (!Z.aan) return; Z.kracht = rustig.matches ? 1 : klem((t - t0) / 500, 0, 1); laag.ververs(); map.triggerRepaint(); if (Z.kracht < 1) requestAnimationFrame(stap); }; requestAnimationFrame(stap); }
  // de hoogtes komen uit het terreinpakket dat er al is, net als bij de zon. Ze gaan weg als je de laag uitzet
  async function veld() {
    try { const t = (await Promise.all(tegelsVoor(GB.kader, ZOOM).map(async k => [k, (await terreinTegel(...k))?.data]))).filter(q => q[1]); if (!t.length) throw new Error('geen hoogtes'); const V = maakVeld(GB.kader, ZOOM); for (const [k, b] of t) zetTegel(V, k, await pixels(b)); if (!Z.aan) return; Z.mis = false; Z.V = V; Z.T = maakVeldTekenaar(V, PUNT, lonVan, latVan); vraagBeeld(); verschijn(); }
    catch (e) { console.warn('mist', e); if (Z.aan) { Z.mis = true; toonTijd(); } }
  }
  function aan(o = {}) {
    if (!PUNT.length) return; if (!Z.aan) {
      const van = ruil?.(); Z.aan = true; Z.kracht = 0; Z.dag = dezeDag(); Z.nu = Z.dag === vandaag() && nuMin() >= MIN && nuMin() <= MAX; Z.min = Z.nu ? nuMin() : Z.dag === vandaag() ? klem(nuMin(), MIN, MAX) : 600; if (van && !van.nu) { Z.dag = van.dag; Z.nu = false; Z.min = klem(van.min, MIN, MAX); }
      paneel.hidden = false; document.body.classList.add('zonop', 'mistop'); $('#kmist')?.setAttribute('aria-pressed', 'true'); for (const l of [LEEG('mist-voor'), laag, LEEG('mist-na')]) map.addLayer(l, 'vlakken'); wortel.style.setProperty('--zon', paneel.offsetHeight + 'px'); veld(); geschiedenis();
    } else if (o.dag) Z.nu = false; if (o.dag) { Z.dag = o.dag; Z.nu = o.dag === vandaag() && o.min == null; } if (o.min != null) { Z.min = klem(o.min, MIN, MAX); Z.nu = !!o.nu; } Z.p = plek(); toonPlek(); toonTijd(); vraagBeeld(); haalMist();
  }
  function uit() {
    if (!Z.aan) return null; const t = { dag: Z.dag, min: Z.min, nu: Z.nu }; Z.aan = false; Z.V = Z.B = Z.T = null; paneel.hidden = true; document.body.classList.remove('zonop', 'mistop'); wortel.style.setProperty('--zon', '0px'); $('#kmist')?.setAttribute('aria-pressed', 'false'); for (const l of ['mist-voor', 'mist', 'mist-na']) if (map.getLayer(l)) map.removeLayer(l); return t;
  }
  function naarDag(d) { if (Z.dag !== d) { Z.dag = d; Z.nu = false; } toonPlek(); vraagBeeld(); }
  map.on('moveend', () => { if (!Z.aan) return; const p = plek(); if (p !== Z.p) { Z.p = p; toonPlek(); toonTijd(); } });
  { let vast = null, r = null; const sleep = e => zet(Math.round((MIN + klem((e.clientX - r.left) / r.width, 0, 1) * (MAX - MIN)) / 10) * 10), vlak = $('.mvl', paneel);
    Eb.onpointerdown = e => { if (e.button) return; vast = e.pointerId; r = vlak.getBoundingClientRect(); Eb.setPointerCapture(vast); paneel.classList.add('vast'); sleep(e); Ei.focus({ preventScroll: true }); e.preventDefault(); }; Eb.onpointermove = e => { if (vast === e.pointerId) sleep(e); }; Eb.onpointerup = Eb.onpointercancel = () => { vast = null; paneel.classList.remove('vast'); }; }
  Ei.addEventListener('input', () => zet(+Ei.value)); Ei.addEventListener('keydown', e => { const s = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 60, PageDown: -60 }[e.key]; if (!s) return; e.preventDefault(); e.stopPropagation(); zet(Math.round(Z.min / 10) * 10 + s); });

  // ---------- het blad Zicht en mist: per deelgebied, met de webcam ernaast
  let bd = null; const HOE = 'De kaart kijkt naar de vochtigheid op vier hoogtes, de lage bewolking en de sneeuw in twee weermodellen. Dat is nagekeken bij skistations en bergstations in de Alpen. Stond er vrij zicht, dan bleef het 19 van de 20 dagen ook vrij. Stond er waarschijnlijk in de wolken, dan klopte dat 7 van de 10 keer, en dan zat je er ongeveer de helft van die uren echt in. Voor later op de dag en voor morgen is het minder zeker. Mist in het dal met zon erboven, of mist achter een bergkam, zien de modellen vaak niet.';
  function toonBlad(d) {
    bd = d || (bladOp() === 'mist' && bd) || (Z.aan ? Z.dag : dezeDag()); const v = vandaag(), l = heeft(M, bd) ? gebiedZicht(M, PUNT, bd, opNu(bd)) : null; tabAan('kaart');
    toon(`<h2>Zicht en mist</h2>${seg([['mistblad:' + v, 'Vandaag', bd === v], ['mistblad:' + morgen(), 'Morgen', bd !== v]])}
      ${l ? `<p class="bij">Hoe grijzer, hoe groter de kans dat je in de wolken zit. ${bron()}</p><div class="kn"><button class="k hoofd" data-do="mistkaart:${bd}">${icoon('kaart')}Bekijk op de kaart</button></div>
      ${l.l.map(({ i, naam, z }) => { const p = PUNT[i]; return `<section class="groep mistvak"><div class="mvk"><h3>${esc(naam)}</h3>${camKnop(p)}</div><p>${z.zin}${z.na ? ` <span>${z.na}</span>` : ''}</p><div class="mb" aria-hidden="true"><div class="mvl"><canvas data-m="${i}"></canvas><div class="mh">${lijnen(p[3], p[4])}</div></div>${uren}</div></section>`; }).join('')}
      <h3 class="kopje">Hoe goed klopt dit</h3><p class="bij na">${HOE} Kijk dus ook op de webcam en om je heen. De borden en de pistedienst gaan altijd voor.</p><p class="bij na">Weer: Open-Meteo, met de modellen van Météo-France en de Duitse weerdienst DWD.</p>` : tip(esc(nietDaar(bd)), 'kalm', 'info')}`, { id: 'mist', vol: true });
    for (const c of document.querySelectorAll('#inhoud canvas[data-m]')) { const p = PUNT[c.dataset.m]; tekenVak(c, alleen(PUNT, +c.dataset.m), bd, p[3], p[4]); } haalMist();
  }

  // ---------- in woorden op andere plekken
  const teken_ = z => `<span class="bord vk" style="--k:${z.k ? '#6b7688' : '#2f8fd8'}">${icoon(z.k ? 'mist' : 'berg')}</span>`;
  function pisteVak(id) {
    const p = D.pd.pistes[id], d = dezeDag(); if (!p?.w?.length || !heeft(M, d)) return ''; const c = p.w.flatMap(i => D.pd.wegen[i].c), m = c[c.length >> 1], z = zicht(M, gewicht(PUNT, m), d, { ...opNu(d), dal: p.dal, top: p.top }); if (!z) return '';
    return `<h3 class="kopje">Zicht ${d === vandaag() ? 'vandaag' : 'morgen'}</h3><div class="groep"><button class="rij pijl" data-do="mistkijk:${id}">${teken_(z)}<span class="m"><b>${z.zin.replace(/\.$/, '')}</b>${z.na ? `<small>${z.na}</small>` : ''}<small>${vanTijd()}</small></span></button></div>`;
  }
  const blok = id => `<div id="mistblok" data-p="${id}">${pisteVak(id)}</div>`;
  // de regel op Vandaag. Verschilt het per deelgebied, dan staat erbij waar het dicht zit
  function rij(d) {
    if (!heeft(M, d)) return ''; const z = gebiedZicht(M, PUNT, d, opNu(d)); if (!z || d === vandaag() && nuMin() > MAX + 30) return ''; const w = z.wie, waar = w ? `Rond ${en(w.length > 3 ? [...w.slice(0, 2), `nog ${w.length - 2} plekken`] : w)}.` : '';
    return `<button class="rij pijl" data-do="vd:mistblad:${d}">${teken_(z)}<span class="m"><b>${z.zin.replace(/\.$/, '')}</b>${[esc(waar), z.na, vanTijd()].filter(Boolean).map(t => `<small>${t}</small>`).join('')}</span></button>`;
  }
  // bij een plan: alleen een waarschuwing, het plan zelf blijft zoals het is. l = [{ naam, ll, h, t }]
  function planTip(d, l) {
    const q = PUNT.length ? planZicht(M, PUNT, d, l) : []; if (!q.length) return ''; const n = [...new Set(q.map(s => s.naam))]; return tip(`Kans op weinig zicht: bij ${en(n.slice(0, 3).map(t => `<b>${esc(t)}</b>`))}${n.length > 3 ? ' en verder' : ''} zit je dan waarschijnlijk in de wolken. ${vanTijd()}. Je plan is niet veranderd.`, 'kalm', 'mist');
  }
  const zin = m => { const d = m ? morgen() : dezeDag(), z = heeft(M, d) && gebiedZicht(M, PUNT, d, opNu(d)); if (!z) return nietDaar(d); return `${d === vandaag() ? '' : 'Morgen: '}${z.wie ? `rond ${en(z.wie.slice(0, 3))}: ` : ''}${z.zin} ${z.k ? '' : DALMIST + ' '}${vanTijd()}.`; };

  function vers() { // een nieuwe verwachting, of het is later
    const e = $('#mistblok'); if (e && bladOp() === 'p' + e.dataset.p) { const h = pisteVak(+e.dataset.p); if (e.h_ !== h) { e.h_ = h; e.innerHTML = h; } } if (bladOp() === 'mist') { const s = $('#inhoud')?.scrollTop; toonBlad(); if (s) $('#inhoud').scrollTop = s; } if (Z.aan) { toonPlek(); toonTijd(); vraagBeeld(); }
  }
  setInterval(() => { if (document.hidden) return; if (Z.aan) { haalMist(); if (Z.nu) { if (Z.dag === vandaag() && nuMin() <= MAX) zet(nuMin(), true); else Z.nu = false; } toonPlek(); toonTijd(); } }, 60000);
  addEventListener('thema', () => setTimeout(() => { if (Z.aan) { toonPlek(); laag.ververs(); map.triggerRepaint(); } if (bladOp() === 'mist') toonBlad(); })); addEventListener('pkbewaar', e => { if (e.detail === 'filter' && Z.aan) setTimeout(() => { laag.ververs(); map.triggerRepaint(); }); }); addEventListener('resize', () => { if (Z.aan) toonPlek(); }); addEventListener('online', () => { laatst = 0; if (Z.aan) { if (Z.mis) veld(); haalMist(); } });
  map.on('webglcontextrestored', () => { if (Z.aan) { const t = uit(); setTimeout(() => aan(t), 300); } });
  const open = o => { sluit(); aan(o); };
  return { haal: haalMist, blok, rij, planTip, zin, uit, aan: () => Z.aan, staat: Z, heeft: d => heeft(M, d), laagRij: () => PUNT.length ? schakel('mist', Z.aan, 'Zicht en mist', { uitleg: 'Waar je waarschijnlijk in de wolken zit, per uur' }) : '',
    DOE: { mist: () => { if (Z.aan) uit(); else open(); }, mistuit: () => uit(), mistop: () => open(), mistkaart: d => open({ dag: d }), mistblad: (...d) => toonBlad(d.join(':') || null),
      mistnu: () => { if (nuMin() < MIN || nuMin() > MAX) return melding('De schuif loopt van 8:00 tot 17:00.'); naarDag(vandaag()); Z.nu = true; zet(nuMin(), true); }, mistdag: () => { if (Z.dag !== vandaag()) { if (dezeDag() === vandaag()) naarDag(vandaag()); else melding('Voor vandaag is het voorbij.'); } else naarDag(morgen()); },
      mistkijk: id => { const p = D.pd.pistes[+id], c = p.w.flatMap(i => D.pd.wegen[i].c), x = c.map(q => q[0]), y = c.map(q => q[1]); open(); volgUit(); const breed = innerWidth >= 820 || innerHeight <= 500 && innerWidth >= 600; map.fitBounds([[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]], { padding: { top: 120, left: breed ? 420 : 40, right: 74, bottom: breed ? 40 : (paneel.offsetHeight || 260) + 30 }, maxZoom: 13.6, duration: 800, pitch: map.getPitch(), bearing: map.getBearing() }); } } };
}
