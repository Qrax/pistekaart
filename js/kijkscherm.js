// Het kijkscherm: hou je telefoon omhoog en zie waar een piste, lift, plek of je route ligt, met een pijl en een lijn over de helling. Laadt pas als je het opent.
// Het beeld van de camera gaat alleen naar het scherm: er wordt niets van bewaard of verstuurd. Geeft de telefoon geen camera (de Android-app tot en met 1.3), of sta je in de mist, dan tekent de kaart de bergen zelf.
// Het rekenwerk staat in kijk.js. Hier staan de camera, de sensoren en het tekenen.
import { getal, meters, bewaar, haal, hoofdlijn, KLEUR } from './hulp.js';
import { icoon } from './iconen.js';
import { GB, inKader } from './gebied.js';
import { APP, SITE } from './config.js';
import { terreinTegel } from './kaart.js';
import { SOORT } from './route.js';
import { overPiste } from './routebeeld.js';
import { voortgang } from './onderweg.js';
import { maakVeld, zetTegel, tegelsVoor, pixels } from './zon.js';
import { TOPPEN } from './kijktoppen.js';
import * as K from './kijk.js';

const RAD = Math.PI / 180, LANG_GOED = 30 * 60e3, SLAAP = 120e3, GROEN = '#2ce57f', LICHT = '#a5f2cb', DONKER = '#0c4229', TAU = 2 * Math.PI, klem = (v, a, b) => Math.max(a, Math.min(b, v));
const STIJL = `#kijk { position: fixed; inset: 0; z-index: 10; background: #0d1422; color: #fff; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; animation: in .2s; }
#kijk video, #kijk canvas { position: absolute; inset: 0; width: 100%; height: 100%; } #kijk video { object-fit: cover; } #kijk video[hidden], #kijk canvas[hidden] { display: none; }
#kijk .kglas { background: rgba(16,22,34,.66); -webkit-backdrop-filter: blur(18px) saturate(160%); backdrop-filter: blur(18px) saturate(160%); box-shadow: 0 0 0 .5px rgba(255,255,255,.18), 0 6px 20px rgba(0,0,0,.28); color: #fff; }
#kijk .kboven { position: absolute; top: calc(10px + env(safe-area-inset-top)); left: calc(12px + env(safe-area-inset-left)); right: calc(12px + env(safe-area-inset-right)); display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; pointer-events: none; } #kijk .kboven > * { pointer-events: auto; }
#kijk .krond { flex: none; width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; } #kijk .krond .ic { width: 24px; height: 24px; }
#kijk .kpil { min-height: 48px; border-radius: 24px; padding: 0 16px 0 12px; display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: calc(15px * var(--g)); } #kijk .kpil .ic { width: 22px; height: 22px; }
#kijk .kmeld { flex: 0 1 auto; min-width: 0; margin: 0; padding: 9px 14px; border-radius: 18px; font-size: calc(14px * var(--g)); line-height: 1.3; text-align: center; text-wrap: balance; pointer-events: none; } #kijk .kmeld:empty { visibility: hidden; }
#kijk .konder { position: absolute; left: calc(12px + env(safe-area-inset-left)); right: calc(12px + env(safe-area-inset-right)); bottom: calc(12px + env(safe-area-inset-bottom)); max-width: 460px; margin: 0 auto; border-radius: 26px; padding: 12px 14px 10px; }
#kijk .kdoel { display: flex; align-items: center; gap: 12px; } #kijk .kdoel .m { flex: 1; min-width: 0; display: grid; } #kijk .kdoel b { font-size: calc(18px * var(--g)); font-weight: 650; line-height: 1.2; } #kijk .kdoel .m small { font-size: calc(14px * var(--gm)); line-height: 1.3; color: rgba(255,255,255,.84); } #kijk .kdoel .m .kw { font-size: calc(16px * var(--g)); font-weight: 600; color: #4df09a; } #kijk .kw:empty { display: none; } #kijk .kdoel .m b { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
#kijk .kweg { padding: 0 16px; } #kijk .kweg[hidden], #kijk .kmeld[hidden] { display: none; }
body.kijkt #melding { top: calc(74px + env(safe-area-inset-top)) !important; bottom: auto !important; right: 12px; margin: 0 auto; } body.kijkt:has(#melding:not([hidden])) .kmeld { opacity: 0; }
#kijk .klet { margin: 8px 0 0; padding-top: 8px; border-top: .5px solid rgba(255,255,255,.2); font-size: calc(13px * var(--gm)); line-height: 1.3; color: rgba(255,255,255,.84); } #kijk .klet.fel { color: #ffd60a; font-weight: 600; }
#kijk .kslaap { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 12px; background: rgba(8,12,20,.82); font-weight: 600; font-size: calc(17px * var(--g)); } #kijk .kslaap[hidden] { display: none; } #kijk .kslaap .ic { width: 40px; height: 40px; }
@media (max-height: 500px) { #kijk .konder { left: auto; width: min(46vw, 380px); margin: 0; } #kijk .klet { margin-top: 6px; padding-top: 6px; } } @media (prefers-reduced-transparency: reduce) { #kijk .kglas { background: #101622; -webkit-backdrop-filter: none; backdrop-filter: none; } }`;
const VS = 'attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}', FS = `precision highp float;varying vec2 q;uniform sampler2D s;uniform vec3 r,u,f;uniform vec2 k,v;uniform vec3 l;
void main(){vec3 d=normalize(f+r*q.x*k.x+u*q.y*k.y);float a=atan(d.x,d.y)/6.2831853;float e=(v.x-asin(clamp(d.z,-1.,1.)))/(v.x-v.y);vec4 c=texture2D(s,vec2(fract(a+1.),clamp(e,.001,.999)));gl_FragColor=vec4(mix(l,c.rgb,c.a),1.);}`;

// ---------- het land: een keer inlezen en bewaren zolang de kaart open is
let ver = null, dicht = null; const adem = () => new Promise(ok => setTimeout(ok));
async function veld(kader, zoom) {
  const V = maakVeld(kader, zoom), l = tegelsVoor(kader, zoom); let mis = 0;
  await Promise.all(l.map(async k => { const t = await terreinTegel(...k).catch(() => null); if (t) zetTegel(V, k, await pixels(t.data)); else mis++; })); if (mis > l.length / 2) throw new Error('geen hoogtes'); return V;
}
async function land([x, y]) {
  if (!dicht || Math.abs(x - dicht.m[0]) > .02 || Math.abs(y - dicht.m[1]) > .014) { const V = await veld([Math.max(GB.binnen[0], x - .05), Math.max(GB.binnen[1], y - .035), Math.min(GB.binnen[2], x + .05), Math.min(GB.binnen[3], y + .035)], 13); V.m = [x, y]; dicht = V; }
  ver ||= await veld(GB.binnen, 12); return [dicht, ver];
}
async function rustig(g, klaar) { for (;;) { const t = performance.now(); do { const r = g.next(); if (r.done) return r.value; } while (performance.now() - t < 9); await adem(); if (klaar()) return null; } }

export function open(x, wat, mag) {
  const { S, D, R } = x; S.kijkt?.(); const el = document.createElement('div'), brug = APP ? window.PistekaartApp : null, magCamera = !!navigator.mediaDevices?.getUserMedia && (!APP || !!brug?.kijkCamera?.());
  el.id = 'kijk'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Kijken met je telefoon');
  el.innerHTML = `<style>${STIJL}</style><video playsinline muted autoplay hidden aria-hidden="true"></video><canvas class="kberg" hidden></canvas><canvas class="kteken" tabindex="0" role="img" aria-label="Waar het ligt. Sleep om het beeld goed te zetten."></canvas>
    <div class="kboven"><button class="krond kglas" data-k="dicht" aria-label="Sluiten">${icoon('sluit')}</button><p class="kmeld kglas" role="status"></p><button class="kpil kweg kglas" data-k="recht" hidden>Zet terug</button><button class="kpil kglas" data-k="wissel"></button></div>
    <div class="konder kglas"><div class="kdoel"><span class="kt"></span><span class="m"><b></b><small class="kw"></small><small class="kd"></small></span></div><p class="klet">Sta stil als je kijkt. De borden en de pistedienst gaan voor.</p></div>
    <button class="kslaap" data-k="wakker" hidden>${icoon('camera')}Tik om verder te kijken</button>`;
  document.body.append(el); const $ = s => el.querySelector(s), video = $('video'), berg = $('.kberg'), doek = $('.kteken'), g = doek.getContext('2d'), van = document.activeElement;
  let uit = false, slaapt = false, beeld = magCamera && haal('kijkbeeld', 'camera') !== 'bergen' ? 'camera' : 'bergen', stroom = null, camFout = '', vraagNr = 0;
  let zet = haal('kijkzet', null); if (!zet || !(Date.now() - zet.t < LANG_GOED)) zet = { y: 0, p: 0, t: 0 }; let hoek = klem(+haal('kijkhoek', K.LANG) || K.LANG, 40, 95);
  const zien = () => document.documentElement.classList.contains('donker') ? 'donker' : 'licht', schaal = () => +getComputedStyle(document.documentElement).getPropertyValue('--g') || 1;

  // ---------- de camera: alleen aan zolang je kijkt
  async function camera() {
    const nr = ++vraagNr; stop(); if (beeld !== 'camera' || slaapt || uit || document.hidden) return; camFout = '';
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 }, resizeMode: { ideal: 'none' } /* niet bijsnijden: dan klopt de beeldhoek niet meer */ } });
      if (nr !== vraagNr || uit || slaapt || document.hidden || beeld !== 'camera') { s.getTracks().forEach(t => t.stop()); return; } stroom = s; s.getVideoTracks()[0].onended = () => { if (stroom === s) { stop(); if (!uit && !slaapt && !document.hidden) { camFout = 'weg'; bergen(); } } }; video.srcObject = s; video.hidden = false; await video.play().catch(() => {}); vraag();
    } catch (e) { if (nr !== vraagNr || uit) return; camFout = e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'nee' : 'geen'; bergen(); }
  }
  function stop() { stroom?.getTracks().forEach(t => { t.onended = null; t.stop(); }); stroom = null; video.srcObject = null; video.hidden = true; }
  function bergen() { stop(); beeld = 'bergen'; knop(); plaat(); vraag(); }
  function knop() { const b = $('[data-k=wissel]'), naarCam = beeld === 'bergen'; b.innerHTML = naarCam ? `${icoon('camera')}Camera` : `${icoon('berg')}Bergen`; b.setAttribute('aria-label', naarCam ? magCamera ? 'Met je camera kijken' : 'Met je camera kijken, opent in je browser' : 'De bergen tekenen in plaats van de camera, bijvoorbeeld in de mist'); berg.hidden = !naarCam; }

  // ---------- de sensoren: de draaisensor voor het gladde beeld, het kompas voor waar het noorden is
  const koers = new K.Koers(); let nu = null, relT = 0, gevoeld = 0, iosAcc = null, handen = { y: S.koers != null ? S.koers * RAD : 0, p: -.05, r: 0 }, vorig = 0, relY = null, geen = false, magNiet = false;
  const scherm = () => screen.orientation?.angle ?? window.orientation ?? 0, west = () => K.wijking(oog?.ll[0] ?? GB.midden[0]);
  function opStand(e) {
    if (e.alpha == null || e.beta == null || e.gamma == null || uit) return; const t = performance.now(), abs = e.type === 'deviceorientationabsolute' || e.absolute === true && e.webkitCompassHeading == null, s = K.stand(e.alpha, e.beta, e.gamma, scherm()), dt = Math.min(200, t - (gevoeld || t));
    if (abs) { if (t - relT > 400) { relY = null; houding(s, dt); koers.meet(null, s.y + west(), t); gevoeld = t; } else koers.meet(relY, s.y + west(), t); vraag(); return; }
    relT = t; relY = s.y; houding(s, dt); gevoeld = t;
    if (e.webkitCompassHeading != null && e.webkitCompassAccuracy !== -1) { // iPhone: de richting van de bovenkant van het toestel. Die is alleen te vertrouwen als de bovenkant niet recht omhoog of achterover wijst
      iosAcc = e.webkitCompassAccuracy; const b = e.beta * RAD, ligt = Math.cos(b); koers.meet(relY, relY + K.rond(e.webkitCompassHeading * RAD + west() + e.alpha * RAD), t, ligt > .3 && Math.abs(e.gamma) < 75);
    }
    vraag();
  }
  const houding = (s, dt) => { nu = nu ? { p: K.glad(nu.p, s.p, dt), r: K.glad(nu.r, s.r, dt) } : { p: s.p, r: s.r }; };
  async function sensoren(m) {
    const O = globalThis.DeviceOrientationEvent; if (!O) { geen = true; return; }
    if (O.requestPermission) { const r = await (m || O.requestPermission().catch(() => 'denied')); if (r !== 'granted') { magNiet = true; geen = true; return vraag(); } magNiet = false; geen = false; }
    if (uit || slaapt || document.hidden) return; luister(true); setTimeout(() => { if (!uit && !gevoeld) { geen = true; vraag(); } }, 1800);
  }
  function luister(aan) { for (const n of ['deviceorientation', 'deviceorientationabsolute']) { removeEventListener(n, opStand); if (aan) addEventListener(n, opStand); } if (aan) { koers.wis(); relT = 0; relY = null; } }
  const yGlad = { v: null };
  function blik(dt) { // waar je nu heen kijkt, met wat je zelf goed sleepte erbij
    if (!gevoeld || !nu) return { y: handen.y, p: handen.p, r: 0 }; const y = koers.nu(relY); if (y == null) return { y: handen.y, p: nu.p + zet.p, r: nu.r }; yGlad.v = K.glad(yGlad.v, y, dt); return { y: yGlad.v + zet.y, p: nu.p + zet.p, r: nu.r };
  }

  // ---------- waar je staat, en wat er vanaf daar te zien is
  let oog = null, velden = null, Z = null, hoogte = null, T = null, namen = [], staat = 'gps', bezig = false, gerekend = null, plaatVan = null;
  const wegVan = ll => !gerekend || Math.hypot((ll[0] - gerekend.ll[0]) * 77100, (ll[1] - gerekend.ll[1]) * 111150);
  async function reken() {
    if (uit || slaapt || bezig) return; const p = S.gps; if (!p) { staat = 'gps'; return vraag(); } if (!inKader(p.ll)) { staat = 'buiten'; return vraag(); }
    const stap = wat[0] === 'r' ? S.res : null; if (gerekend && wegVan(p.ll) < Math.max(9, Math.min(40, (p.acc || 0) / 2)) && gerekend.res === stap) return; bezig = true; if (!oog) { staat = 'laden'; vraag(); }
    try {
      const ll = p.ll.slice(), v = await land(ll); if (uit) return; hoogte = K.hoogteUit(v); const h = K.oogHoogte(ll, hoogte); if (h == null) { staat = 'buiten'; return; }
      const o = K.maakOog(ll, h), z = await rustig(K.rondom(o, v), () => uit); if (!z) return; velden = v; oog = o; Z = z; gerekend = { ll, t: Date.now(), res: stap }; T = doel(ll); namen = bordjes(); staat = ''; kaartje(); plaat();
    } catch (e) { console.warn('kijken', e); staat = 'geen'; } finally { bezig = false; vraag(); }
  }
  const lijnVan = (c, kabel, dan) => { const q = K.verdeel(c, kabel ? 30 : 12), h = kabel ? K.opKabel(q, hoogte) : K.opGrond(q, hoogte), v = [], l = []; q.forEach((p, i) => { if (h[i] != null) { v.push(oog.van(p, h[i])); l.push(p); } }); return { v, c: l, zicht: v.map(p => K.zichtbaar(Z, p, kabel ? 1 : 2)), kabel, dan }; };
  const opPunt = (ll, op = 2) => { const h = hoogte(ll); return h == null ? null : oog.van(ll, h + op); };
  const dagNaam = l => l.naam || x.SOORTNAAM[l.soort];
  function doel(ll) { // { naam, t: icoon, sub, v: waar de pijl heen wijst, zicht, lijnen }
    const [soort, id] = wat, pd = D.pd;
    if (soort === 'p') {
      const p = pd.pistes[id], st = hoofdlijn(pd, p).map(c => lijnVan(c)).filter(l => l.v.length > 1); if (!st.length) return null; let b = 0, m = 1e9; st.forEach((l, i) => { const d = K.opLijn(l.c, ll).d; if (d < m) { m = d; b = i; } });
      let l = m < 60 ? st[b] : st[0], k = K.mikpunt(l.c, l.zicht, ll);
      if (k.begin && !l.zicht[0]) for (const q of st) { const i = q.zicht.findIndex((z, i) => z && q.zicht[i + 2] !== false); if (i >= 0) { l = q; k = { i, deel: true }; break; } } // het begin ligt achter een berg: wijs dan naar het eerste stuk dat je wel ziet
      return { naam: x.pnaam(p), t: x.bord(x.kleurVan(p)), sub: k.deel ? 'Begint achter de berg' : k.begin ? 'Begint hier' : k.i === l.c.length - 1 ? 'Tot hier' : 'Volg de lijn', v: l.v[k.i], zicht: l.zicht[k.i], lijnen: st, l: l.c[k.i] };
    }
    if (soort === 'l') { const l = D.liften[id], q = lijnVan(l.c, true), onder = K.opLijn([l.c[0]], ll).d < 60, i = onder ? q.v.length - 1 : 0; return { naam: dagNaam(l), t: x.vak(l.soort), sub: onder ? 'Gaat naar daar' : 'Instappen', v: q.v[i], zicht: q.zicht[i], lijnen: [q], l: q.c[i] }; }
    if (soort === 'q') { const q = D.plekken[id], v = opPunt(q.ll, 3); return v && { naam: q.n || q.s || 'Deze plek', t: x.vak(['top', 'col'].includes(q.c) ? 'berg' : q.c === 'plaats' ? 'punt' : q.c), sub: '', v, zicht: K.zichtbaar(Z, v, 6), lijnen: [], l: q.ll }; }
    if (soort === 'x') { const q = S.punt; if (!q) return null; const v = opPunt(q, 2); return v && { naam: S.puntNaam || 'Punt op de kaart', t: x.vak('punt'), sub: '', v, zicht: K.zichtbaar(Z, v, 4), lijnen: [], l: q }; }
    // de route: het stuk waar je nu bent, en de twee erna dunner
    const r = S.res; if (!r?.stappen?.length) return null; const g = voortgang(r, ll, 0); let n = R.van?.t !== 'gps' && g.af > 400 ? 0 : g.stap; const st = r.stappen, eind = i => K.opLijn([st[i].c.at(-1)], ll).d; while (n < st.length - 1 && eind(n) < 30) n++;
    const maak = (i, dan) => { const s = st[i], c = s.s === SOORT.LIFT ? s.c : overPiste(D.pd, s); return c.length > 1 ? lijnVan(c, s.s === SOORT.LIFT, dan) : null; }, l = maak(n), lijnen = [l, ...[1, 2].map(k => n + k < st.length ? maak(n + k, true) : null)].filter(q => q?.v.length > 1); if (!l?.v.length) return null;
    const b = K.opLijn(l.c, ll); if (b.d < 90) for (const k of ['v', 'c', 'zicht']) l[k] = l[k].slice(Math.min(b.i, l[k].length - 2)); // wat je al gehad hebt valt weg
    const s = st[n], na = st[n + 1], lift = s.s === SOORT.LIFT, k = lift ? { i: b.i < 3 && b.d < 90 ? l.v.length - 1 : 0 } : K.mikpunt(l.c, l.zicht, ll, { richtBegin: b.d > 90 }), klaar = !lift && k.i === l.c.length - 1;
    const naam = q => q.s === SOORT.LIFT ? dagNaam(D.liften[q.ref]) : q.s === SOORT.PISTE ? typeof q.ref === 'number' ? x.pnaam(D.pd.pistes[q.ref]) : 'Over het pisteveld' : q.bus ? q.bus.lijn : 'Lopen', kop = s.s === SOORT.LOPEN && na && na.s !== SOORT.LOPEN ? 'Loop naar ' + (na.bus ? 'halte ' + na.bus.van : naam(na)) : naam(s), teken = q => q.s === SOORT.LIFT ? x.vak(D.liften[q.ref].soort) : q.s === SOORT.PISTE ? x.bord(typeof q.ref === 'number' ? x.kleurVan(D.pd.pistes[q.ref]) : 'geen') : x.vak(q.s === SOORT.BUS ? 'bus' : 'lopen');
    return { naam: kop, t: teken(s), sub: klaar && na ? s.s === SOORT.LOPEN ? '' : 'Tot ' + naam(na) : klaar ? 'Je bestemming' : k.begin ? 'Begint hier' : lift ? 'Instappen' : 'Volg de lijn', v: l.v[k.i], zicht: l.zicht[k.i], lijnen, l: l.c[k.i] };
  }
  // de naambordjes: alleen wat je echt kunt zien
  function bordjes() {
    const l = [], toppen = TOPPEN[GB.id] || D.plekken.filter(q => q.c === 'top' && q.n && q.h).map(q => [q.n, ...q.ll, q.h]), eigen = wat[0] + wat[1];
    for (const [n, lon, lat, h] of toppen) { const v = oog.van([lon, lat], h), d = K.ver(v); if (d < 250 || d > 28e3 || !K.zichtbaar(Z, v, 12)) continue; l.push({ k: 'top', t: n, h, v, w: K.hoek(v) / RAD * .5 + (h - 1700) / 500 - d / 9e3 }); }
    D.liften.forEach((q, i) => { if ('l' + i === eigen || !q.naam || q.weg) return; for (const [c, h] of [[q.c[0], 6], [q.c.at(-1), 8]]) { const v = opPunt(c, h); if (!v || K.ver(v) > 3500 || K.ver(v) < 40 || !K.zichtbaar(Z, v, 4)) continue; l.push({ k: 'lift', t: q.naam, v, w: 2.5 - K.ver(v) / 900 }); return; } });
    D.pd.pistes.forEach((p, i) => { if ('p' + i === eigen || !p.naam || p.weg || p.len < 200) return; const c = hoofdlijn(D.pd, p).flat(); if (Math.min(...[c[0], c[c.length >> 1], c.at(-1)].map(q => K.ver(oog.van(q, 0)))) > 3500) return; let b = null; const s = Math.max(1, c.length >> 4); for (let j = 0; j < c.length; j += s) { const v = opPunt(c[j], 1), d = v && K.ver(v); if (!v || d < 60 || d > 3200 || !K.zichtbaar(Z, v, 1)) continue; const w = Math.abs(j / c.length - .4) * 900 + d; if (!b || w < b.w) b = { v, w, d }; } if (b) l.push({ k: 'piste', t: p.naam, kl: KLEUR[x.kleurVan(p)], v: b.v, w: 2.2 - b.d / 800 + Math.min(.5, p.len / 4000) }); });
    return l.sort((a, b) => b.w - a.w);
  }

  // ---------- de getekende bergen, op de videochip
  let gl = null, P = null, U = {}, tex = null, plaatNr = 0;
  function chip() {
    gl = berg.getContext('webgl', { antialias: false, alpha: false }); if (!gl) return false; const sh = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); return q; }; P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return false; gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); for (const n of ['s', 'r', 'u', 'f', 'k', 'v', 'l']) U[n] = gl.getUniformLocation(P, n);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, K.PLAAT.b, K.PLAAT.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [n, w] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, n, w); return true;
  }
  berg.addEventListener('webglcontextlost', e => { e.preventDefault(); plaatVan = null; }); berg.addEventListener('webglcontextrestored', () => { gl = null; plaat(); });
  async function plaat() { // begint waar je heen kijkt en werkt dan naar beide kanten: het eerste stuk staat er meteen
    if (beeld !== 'bergen' || !oog || uit) return; const s = zien(), k = gerekend.t + s; if (plaatVan === k) return; plaatVan = k; const nr = ++plaatNr, o = oog, v = velden, W = K.VERF[s]; if (!gl && !chip()) { gl = null; return; }
    for (const V of v) if (V.verf !== s) { if (!await rustig((function* () { yield* K.verf(V, W); return true; })(), () => uit || nr !== plaatNr)) { if (nr === plaatNr) plaatVan = null; return; } V.verf = s; }
    const { b, h } = K.PLAAT, B = 64, n = b / B, m = Math.floor(((blikNu?.y || 0) / TAU + 1) % 1 * n), st = K.stappen(); let t = performance.now();
    for (let i = 0; i < n; i++) { const j = ((m + (i & 1 ? (i + 1) / 2 : -i / 2)) % n + n) % n * B, q = K.strook(o, v, j, j + B, W, K.PLAAT, st); if (uit || nr !== plaatNr || !gl || gl.isContextLost()) return; gl.bindTexture(gl.TEXTURE_2D, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, j, 0, B, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(q.buffer)); vuil = true; vraag(); if (performance.now() - t > 9) { await adem(); if (uit || nr !== plaatNr) return; t = performance.now(); } }
  }
  function tekenBerg(q, b, h) {
    if (!gl || gl.isContextLost()) return; const r = Math.min(2, devicePixelRatio || 1), w = Math.round(b * r), hh = Math.round(h * r); if (berg.width !== w || berg.height !== hh) { berg.width = w; berg.height = hh; } gl.viewport(0, 0, w, hh);
    gl.uniform3fv(U.r, q.R); gl.uniform3fv(U.u, q.U); gl.uniform3fv(U.f, q.f); gl.uniform2f(U.k, b / 2 / q.brand, h / 2 / q.brand); gl.uniform2f(U.v, K.PLAAT.boven, K.PLAAT.onder); gl.uniform3fv(U.l, K.VERF[zien()].waas.map(c => c / 255)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------- het tekenen
  let raf = 0, blikNu = null, vuil = true, laatst = 0, was = null, toonde = new Set(), zegT = 0; const vraag = () => { if (!raf && !uit && !slaapt && !document.hidden) raf = requestAnimationFrame(beeldje); };
  function beeldje(t) {
    raf = 0; if (uit || slaapt) return; if (t - laatst < 30) return vraag(); const dt = Math.min(200, t - (laatst || t - 33)), s = blik(dt), b = el.clientWidth, h = el.clientHeight; laatst = t;
    const vw = stroom && video.videoWidth || (h > b ? 9 : 16), vh = stroom && video.videoHeight || (h > b ? 16 : 9), brand = K.brandVan(vw, vh, b, h, hoek), q = K.maakBlik(s, brand, b, h); blikNu = s;
    if (!vuil && was && Math.abs(K.rond(was.y - s.y)) + Math.abs(was.p - s.p) + Math.abs(was.r - s.r) < 5e-4 && was.b === b && was.h === h && was.brand === brand) return; was = { ...s, b, h, brand }; vuil = false;
    if (beeld === 'bergen') tekenBerg(q, b, h); teken(q, b, h); kaartje(q);
    if (Math.abs(K.rond((yGlad.v ?? 0) - (koers.nu(relY) ?? yGlad.v ?? 0))) > 1e-3 && gevoeld) { vuil = true; vraag(); }
  }
  const op = (q, v) => { const p = q.zie(v); return p[2] > 1 ? p : null; };
  function lijn(q, l, b, h) { // de lijn over de helling: vol waar je hem ziet, stippen waar hij achter een berg ligt. Zo breed als een piste daar is
    const breed = d => klem(q.brand * (l.kabel ? 5 : 9) / d, l.kabel ? 3 : 4.5, 15) * (l.dan ? .6 : 1), stukken = []; let nu = null; const ver = (p) => p[0] < -200 || p[0] > b + 200 || p[1] < -300 || p[1] > h + 300;
    l.v.forEach((v, i) => { const p = op(q, v); if (!p || ver(p) || K.ver(v) < 6) { nu = null; return; } const z = l.zicht[i], w = Math.round(breed(p[2])); if (!nu || nu.z !== z || nu.w !== w) { const eerst = nu?.p.at(-1); nu = { z, w, p: eerst ? [eerst] : [] }; stukken.push(nu); } nu.p.push(p); });
    const pad = s => { g.beginPath(); s.p.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); }; g.lineCap = g.lineJoin = 'round';
    for (const s of stukken) if (s.z && s.p.length > 1) { pad(s); g.strokeStyle = DONKER; g.lineWidth = s.w + (l.dan ? 3 : 4); g.setLineDash([]); g.stroke(); }
    for (const s of stukken) if (s.p.length > 1) { pad(s); g.strokeStyle = l.dan ? LICHT : GROEN; g.globalAlpha = s.z ? 1 : .6; g.lineWidth = s.z ? s.w : 3; g.setLineDash(s.z ? [] : [.1, 9]); g.stroke(); } g.setLineDash([]);
    if (!l.dan) { g.globalAlpha = 1; g.strokeStyle = 'rgba(0,50,26,.85)'; let m = 34; for (const s of stukken) if (s.z && s.w >= 6) for (let i = 1; i < s.p.length; i++) { const [a, c] = [s.p[i - 1], s.p[i]], d = Math.hypot(c[0] - a[0], c[1] - a[1]); m -= d; if (m > 0 || d < .5) continue; m = 62; const u = [(c[0] - a[0]) / d, (c[1] - a[1]) / d], k = s.w * .34; g.lineWidth = Math.max(1.6, s.w * .2); g.beginPath(); g.moveTo(c[0] - u[0] * k - u[1] * k, c[1] - u[1] * k + u[0] * k); g.lineTo(c[0] + u[0] * k * .6, c[1] + u[1] * k * .6); g.lineTo(c[0] - u[0] * k + u[1] * k, c[1] - u[1] * k - u[0] * k); g.stroke(); } }
    g.globalAlpha = 1;
  }
  function rand(q, b, h) { // de bergrand uit de hoogtes: ligt hij niet op de echte, dan sleep je hem goed
    if (!Z || beeld !== 'camera') return; const half = Math.atan(Math.hypot(b, h) / 2 / q.brand) + .04; g.beginPath(); let los = true; for (let a = q.y - half; a <= q.y + half; a += .25 * RAD) { const p = op(q, [Math.sin(a) * 1e4, Math.cos(a) * 1e4, K.helling(Z, a) * 1e4]); if (!p) { los = true; continue; } if (los) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); los = false; }
    const fel = sleept || !zet.t; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = fel ? 4 : 3; g.stroke(); g.strokeStyle = `rgba(255,255,255,${sleept ? 1 : fel ? .85 : .5})`; g.lineWidth = fel ? 2 : 1.3; g.stroke();
  }
  const rondje = (x0, y0, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x0, y0, w, h, r); else g.rect(x0, y0, w, h); };
  function teken(q, b, h) {
    const r = Math.min(2.5, devicePixelRatio || 1), w = Math.round(b * r), hh = Math.round(h * r); if (doek.width !== w || doek.height !== hh) { doek.width = w; doek.height = hh; } g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, b, h); if (!oog) return; const G = schaal();
    rand(q, b, h); if (T) for (const l of [...T.lijnen].reverse()) lijn(q, l, b, h);
    const p = T && op(q, T.v), ky = kaart?.top || h - 130, inb = p && p[0] > 16 && p[0] < b - 16 && p[1] > 74 && p[1] < h - 14 && !(p[1] > ky - 8 && p[0] > kaart.left - 14 && p[0] < kaart.right + 14), scheef = -q.r, lt = (t, m, dik = 600) => { g.font = `${dik} ${m * G}px Inter, -apple-system, system-ui, sans-serif`; let s = t; while (s.length > 4 && g.measureText(s).width > 210) s = s.slice(0, -2).trimEnd() + '…'; return [s, g.measureText(s).width]; };
    let rp = null; if (T && !inb) { const a = hulp(q, b, h), w = Math.atan2(a.dp, a.dy), c = Math.cos(w), s = -Math.sin(w), my = (74 + ky) / 2, f = Math.min((b / 2 - 46) / Math.max(1e-3, Math.abs(c)), Math.max(4, (ky - 74) / 2 - 40) / Math.max(1e-3, Math.abs(s))); rp = { x: b / 2 + c * f, y: my + s * f, a: w }; }
    // het scherm scheef houden: de bordjes blijven waterpas. We rekenen in een beeld dat om het midden is teruggedraaid
    const cs = Math.cos(-scheef), sn = Math.sin(-scheef), om = ([X, Y]) => [b / 2 + (X - b / 2) * cs - (Y - h / 2) * sn, h / 2 + (X - b / 2) * sn + (Y - h / 2) * cs]; g.save(); g.translate(b / 2, h / 2); g.rotate(scheef); g.translate(-b / 2, -h / 2); const vast = [];
    const pijl = inb ? om(p) : null; const dicht = (x0, x1, y0, y1) => { const n = Math.max(1, Math.round((x1 - x0) / 70)); for (let i = 0; i < n; i++) { const H = [0, 1].flatMap(k => [y0, y1].map(Y => om([x0 + (x1 - x0) * (i + k) / n, Y]))), X = H.map(q => q[0]), Y = H.map(q => q[1]); vast.push({ x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) }); } }; /* achter de knoppen en het kaartje geen bordjes */ dicht(-99, b + 99, -900, 66); dicht(kaart?.left ?? 0, kaart?.right ?? b, ky, h + 40);
    for (const [X, Y, n, o] of [pijl && [...pijl, 92, 8], rp && [...om([rp.x, rp.y]), 34, 34]].filter(Boolean)) vast.push({ x0: X - 30, x1: X + 30, y0: Y - n, y1: Y + o });
    const inzicht = []; for (const n of namen) { const s = op(q, n.v); if (!s || s[0] < 6 || s[0] > b - 6 || s[1] < 20 || s[1] > h - 20) continue; const [X, Y] = om(s), top = n.k === 'top', [t, tb] = lt(n.t, top ? 13 : 12.5), hm = top ? lt(`${getal(n.h)} m`, 11.5, 500) : null; const br = top ? Math.max(tb, hm[1]) + 14 : tb + 32; inzicht.push({ n, t, x: klem(X, br / 2 + 6, b - br / 2 - 6), y: top ? Y - 20 : Y - 7, px: X, py: Y, b: br, h: (top ? 32 : 24) * G, w: n.w + (toonde.has(n) ? .6 : 0), los: top ? 5 : 2, hm: hm?.[0] }); }
    inzicht.sort((a, c) => c.w - a.w); const rij = []; for (const q of inzicht) if (q.n.k !== 'top' || !rij.some(o => o.n.k === 'top' && Math.abs(o.px - q.px) < 34)) rij.push(q); /* van een groep pieken alleen de hoogste */ const telt = { top: 0, lift: 0, piste: 0 }, max = b > h ? { top: 7, lift: 4, piste: 5 } : { top: 4, lift: 3, piste: 4 }, l = K.schik(rij.filter(q => telt[q.n.k]++ < max[q.n.k] * 2), vast).filter(q => { const n = telt[q.n.k + '_'] = (telt[q.n.k + '_'] || 0) + 1; return n <= max[q.n.k]; }); toonde = new Set(l.map(q => q.n)); g.textBaseline = 'middle';
    for (const c of l) if (c.n.k === 'top' || c.y1 < c.py - 14) { g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 3; g.beginPath(); g.moveTo(c.px, c.y1); g.lineTo(c.px, c.py - 2); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.3; g.stroke(); }
    for (const c of l) {
      const top = c.n.k === 'top', m = (c.x0 + c.x1) / 2; rondje(c.x0, c.y0, c.x1 - c.x0, c.h, top ? 9 : c.h / 2); g.fillStyle = 'rgba(16,22,34,.72)'; g.fill(); g.fillStyle = '#fff';
      if (top) { g.textAlign = 'center'; lt(c.t, 13); g.fillText(c.t, m, c.y0 + 11 * G); lt(c.hm, 11.5, 500); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(c.hm, m, c.y0 + 23.5 * G); }
      else { const my = c.y0 + c.h / 2, X = c.x0 + 13; if (c.n.k === 'piste') { g.beginPath(); g.arc(X, my, 5.5, 0, TAU); g.fillStyle = c.n.kl; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); } else { g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X - 6, my - 3); g.lineTo(X + 6, my - 6); g.moveTo(X, my - 4); g.lineTo(X, my - 1); g.stroke(); rondje(X - 4, my - 1, 8, 6.5, 2); g.stroke(); } g.fillStyle = '#fff'; g.textAlign = 'left'; lt(c.t, 12.5); g.fillText(c.t, c.x0 + 24, my + .5); }
    }
    if (pijl) { // de pijl omlaag naar waar je moet zijn
      const [X, Y] = [pijl[0], pijl[1] - 8]; g.beginPath(); for (const [i, [dx, dy]] of [[0, 0], [-21, -27], [-8.5, -23], [-8.5, -76], [8.5, -76], [8.5, -23], [21, -27]].entries()) i ? g.lineTo(X + dx, Y + dy) : g.moveTo(X + dx, Y + dy); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = DONKER; g.lineWidth = 7; g.stroke(); g.fillStyle = GROEN; g.strokeStyle = GROEN; g.lineWidth = 2; if (T.zicht) { g.fill(); g.stroke(); } else { g.globalAlpha = .4; g.fill(); g.globalAlpha = 1; g.setLineDash([6, 5]); g.stroke(); g.setLineDash([]); }
    }
    g.restore();
    if (rp) { // buiten beeld: een grote pijl aan de rand
      g.save(); g.translate(rp.x, rp.y); g.beginPath(); g.arc(0, 0, 32, 0, TAU); g.fillStyle = 'rgba(16,22,34,.7)'; g.fill(); g.rotate(-rp.a); g.beginPath(); g.moveTo(20, 0); g.lineTo(-2, 17); g.lineTo(-2, 6.5); g.lineTo(-19, 6.5); g.lineTo(-19, -6.5); g.lineTo(-2, -6.5); g.lineTo(-2, -17); g.closePath(); g.fillStyle = GROEN; g.fill(); g.restore();
    }
  }
  const hulp = (q, b, h) => { const dy = K.rond(K.richting(T.v) - q.y), dp = K.hoek(T.v) - q.p; return { dy, dp: Math.abs(dy) > 1.2 ? 0 : dp, ...K.aanwijzing(dy, dp, Math.atan((b / 2 - 16) / q.brand), Math.atan((h / 2 - 80) / q.brand)) }; };

  // ---------- de tekst: onder waar het is, boven wat er mis is
  let boven = null, onder = null, wijst = '', kaart = null; const zeg = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  function kaartje(q) {
    const nuT = performance.now(); if (q && nuT - zegT < 200) return; if (q) zegT = nuT; const p = S.gps, los = !gevoeld || !nu;
    if (T) { if (q) wijst = hulp(q, q.b, q.h).t; const d = K.ver(T.v), k = [T.t, T.naam].join(); if (onder !== k) { onder = k; $('.kt').innerHTML = T.t; } zeg($('.kdoel b'), T.naam); zeg($('.kw'), wijst); zeg($('.kd'), [meters(d) + (d > 400 ? ' hemelsbreed' : ''), T.zicht ? T.sub : 'Achter de berg'].filter(Boolean).join(' · ')); }
    else { zeg($('.kdoel b'), staat ? { gps: 'Waar ben je?', laden: 'Bergen laden', buiten: 'Buiten het gebied', geen: 'Geen bergen' }[staat] : 'Om je heen'); zeg($('.kw'), ''); zeg($('.kd'), staat ? { gps: 'Wachten op je plek. Buiten lukt het meestal binnen een minuut.', laden: 'Een paar tellen.', buiten: `Dit werkt alleen in ${GB.naam}.`, geen: 'De hoogtes zijn nog niet geladen. Daar is een keer internet voor nodig.' }[staat] : 'Hier is niets om naartoe te wijzen.'); if (onder !== staat) { onder = staat; $('.kt').innerHTML = x.vak('berg'); } }
    const plat = !los && nu.p < -58 * RAD, m = !oog && staat ? '' : camFout === 'nee' && beeld === 'bergen' ? 'De kaart mag je camera niet gebruiken. Dit zijn de bergen, getekend.' : camFout && beeld === 'bergen' ? 'De camera doet het niet. Dit zijn de bergen, getekend.' : magNiet ? 'Tik hier om je telefoon te laten meedraaien.' : plat ? 'Hou je telefoon rechtop.' : los && geen ? 'Geen kompas gevonden. Sleep ' + (beeld === 'camera' ? 'de witte lijn op de bergrand.' : 'om rond te kijken.') : p?.acc > 60 ? `Je plek is op ${meters(p.acc)} na bekend. Dichtbij klopt de lijn dan niet.`
      : koers.twijfel || iosAcc > 25 ? 'Je kompas twijfelt. Draai je telefoon in een acht, of sleep het beeld goed.' : !zet.t && !los && oog ? beeld === 'camera' ? 'Klopt het niet? Sleep de witte lijn op de bergrand.' : 'Klopt de richting niet? Sleep het beeld goed.' : '';
    if (boven !== m) { boven = m; const e = $('.kmeld'); e.textContent = m; e.style.pointerEvents = magNiet ? 'auto' : ''; } const terug = !m && !!zet.t && !los; $('.kweg').hidden = !terug; $('.kmeld').hidden = terug; const rijdt = p?.v > 2.2, l = $('.klet'); l.classList.toggle('fel', rijdt); kaart = $('.konder').getBoundingClientRect(); zeg(l, rijdt ? 'Je beweegt. Kijk pas als je stilstaat of in de lift zit.' : 'Sta stil als je kijkt. De borden en de pistedienst gaan voor.');
  }

  // ---------- slepen en knijpen
  const vingers = new Map(); let knijp = 0, sleept = false; const bewaarZet = () => { zet.t = Date.now(); bewaar('kijkzet', zet); };
  const schuif = (dx, dy) => { const s = blikNu || handen, br = was?.brand || 700, c = Math.cos(s.r), n = Math.sin(s.r), a = -(dx * c + dy * n) / br / Math.max(.3, Math.cos(s.p)), p = -(dx * n - dy * c) / br; if (gevoeld && nu) { zet.y = K.rond(zet.y + a); zet.p = klem(zet.p + p, -.3, .3); } else { handen.y = K.rond(handen.y + a); handen.p = klem(handen.p + p, -1.2, 1.2); } vuil = true; vraag(); };
  doek.onpointerdown = e => { try { doek.setPointerCapture(e.pointerId); } catch {} vingers.set(e.pointerId, [e.clientX, e.clientY]); knijp = 0; wakkerT = Date.now(); };
  doek.onpointermove = e => {
    const a = vingers.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; if (!sleept && vingers.size === 1 && Math.hypot(dx, dy) < 5) return; vingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (vingers.size > 1) { const [p, q] = [...vingers.values()], n = Math.hypot(p[0] - q[0], p[1] - q[1]); if (knijp) { hoek = klem(hoek * knijp / n, 40, 95); vuil = true; vraag(); } knijp = n; sleept = false; return; } sleept = true; schuif(dx, dy);
  };
  doek.onpointerup = doek.onpointercancel = e => { if (!vingers.delete(e.pointerId)) return; if (knijp) { bewaar('kijkhoek', Math.round(hoek * 10) / 10); knijp = 0; } if (sleept) { sleept = false; if (gevoeld && nu) bewaarZet(); } vuil = true; vraag(); kaartje(); };
  doek.onwheel = e => { e.preventDefault(); hoek = klem(hoek * Math.exp(e.deltaY / 900), 40, 95); vuil = true; vraag(); };
  doek.onkeydown = e => { const s = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 30], ArrowDown: [0, -30] }[e.key]; if (!s) return; e.preventDefault(); e.stopPropagation(); schuif(...s); if (gevoeld && nu) bewaarZet(); };

  // ---------- slapen, wakker worden en dicht
  let wakkerT = Date.now(); const klok = setInterval(() => { if (document.hidden) return; if (!slaapt && Date.now() - wakkerT > SLAAP) return slaap(true); reken(); kaartje(); vuil = true; vraag(); }, 1000);
  function slaap(aan) { slaapt = aan; $('.kslaap').hidden = !aan; if (aan) { vraagNr++; stop(); luister(false); } else { wakkerT = Date.now(); sensoren(); camera(); reken(); vuil = true; vraag(); } }
  const opZicht = () => { if (document.hidden) { vraagNr++; stop(); luister(false); } else if (!slaapt) { sensoren(); camera(); vuil = true; vraag(); } }, opMaat = () => { vuil = true; vraag(); }, opThema = () => { plaat(); vuil = true; vraag(); }, opToets = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dichtDoen(); } };
  function dichtDoen() {
    if (uit) return; uit = true; vraagNr++; stop(); luister(false); clearInterval(klok); cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', opZicht); removeEventListener('pagehide', opZicht); removeEventListener('resize', opMaat); removeEventListener('thema', opThema); document.removeEventListener('keydown', opToets, true); document.body.classList.remove('kijkt');
    if (gl) { gl.deleteTexture(tex); gl.getExtension('WEBGL_lose_context')?.loseContext(); gl = null; } el.remove(); if (S.kijkt === dichtDoen) S.kijkt = null; try { van?.focus?.({ preventScroll: true }); } catch {}
  }
  el.addEventListener('click', e => {
    wakkerT = Date.now(); if (magNiet && e.target.closest('.kmeld')) { sensoren(); return; } const k = e.target.closest('[data-k]')?.dataset.k; if (k) e.stopPropagation(); if (k === 'dicht') dichtDoen(); else if (k === 'wakker') slaap(false); else if (k === 'recht') { zet = { y: 0, p: 0, t: 0 }; bewaar('kijkzet', null); vuil = true; vraag(); kaartje(); }
    else if (k === 'wissel') { if (beeld === 'camera') { bewaar('kijkbeeld', 'bergen'); camFout = ''; bergen(); } else if (magCamera) { bewaar('kijkbeeld', 'camera'); beeld = 'camera'; plaatNr++; plaatVan = null; knop(); camera(); vuil = true; vraag(); } else naarBrowser(); }
  });
  // De Android-app tot en met 1.3 geeft geen camera door. In de browser kan het wel; index.html erbij, anders opent Android de link weer in de app. Thuis gaat niet mee in de link
  function naarBrowser() { const thuis = T?.l && S.thuis?.ll && Math.hypot((T.l[0] - S.thuis.ll[0]) * 77100, (T.l[1] - S.thuis.ll[1]) * 111150) < 250; if (!T || thuis) return x.melding(thuis ? 'Kies een piste of lift. Naar Thuis kijken kan alleen in de app.' : 'Nog even wachten op je plek.'); const [s, id] = wat; dichtDoen(); location.href = `${SITE}index.html#${GB.schil ? '' : `gebied=${GB.id}&`}kijk=${['p', 'l', 'q'].includes(s) ? `${s}:${id}` : `x:${T.l[1].toFixed(5)},${T.l[0].toFixed(5)},${encodeURIComponent(T.naam)}`}`; }
  document.addEventListener('visibilitychange', opZicht); addEventListener('pagehide', opZicht); addEventListener('resize', opMaat); addEventListener('thema', opThema); document.addEventListener('keydown', opToets, true); document.body.classList.add('kijkt');
  S.kijkt = dichtDoen; x.geschiedenis(); knop(); kaartje(); doek.focus({ preventScroll: true }); x.startGps(true); sensoren(mag); camera(); reken(); vraag();
  return { dicht: dichtDoen, staat: () => ({ beeld, oog, T, namen, Z, blik: blikNu, zet, hoek, stroom, camFout, slaapt, toont: [...toonde].map(n => n.t), koers, brand: was?.brand, gevoeld: !!gevoeld, plaat: plaatVan }), slaap };
}
