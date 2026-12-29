// Rondkijken in een 360-foto: een uitgerekte bolfoto (equirectangular) om je heen. Slepen, knijpen, en met je telefoon draaien als je dat aanzet. Alles met WebGL, zonder bibliotheek.
const VS = 'attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 q;uniform sampler2D s;uniform mat3 m;uniform vec2 k;uniform vec4 d;
void main(){vec3 r=normalize(m*vec3(q*k,-1.));float lon=atan(r.x,-r.z)/6.2831853+.5,lat=acos(clamp(r.y,-1.,1.))/3.14159265;vec2 u=(vec2(lon,lat)-d.xy)/d.zw;
gl_FragColor=u.x<0.||u.x>1.||u.y<0.||u.y>1.?vec4(.07,.07,.08,1.):texture2D(s,u);}`;
const G = Math.PI / 180;
export const kanBol = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };
// draai-matrix (kolommen) uit richting, kanteling en rol
export const draai = (y, p) => { const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p); return [cy, 0, sy, -sp * sy, cp, sp * cy, -cp * sy, -sp, cp * cy]; };
// de stand van de telefoon (graden, zoals de browser ze geeft) als matrix; scherm = hoe het scherm gedraaid is
export function uitGyro(al, be, ga, scherm = 0) {
  const a = al * G, b = be * G, c = ga * G, s = scherm * G, [cA, sA, cB, sB, cC, sC, cS, sS] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c), Math.cos(s), Math.sin(s)];
  // telefoon naar aarde (oost, noord, omhoog), volgorde Z X Y zoals in de standaard
  const R = [[cA * cC - sA * sB * sC, -sA * cB, cA * sC + sA * sB * cC], [sA * cC + cA * sB * sC, cA * cB, sA * sC - cA * sB * cC], [-cB * sC, sB, cB * cC]];
  const x = R.map(r => r[0] * cS - r[1] * sS), y = R.map(r => r[0] * sS + r[1] * cS), z = R.map(r => r[2]), om = v => [v[0], v[2], -v[1]]; // aarde naar kijkruimte: omhoog is y, noord is -z
  return [...om(x), ...om(y), ...om(z)];
}
const keer = (a, b) => { const r = []; for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) r.push(a[i] * b[k * 3] + a[3 + i] * b[k * 3 + 1] + a[6 + i] * b[k * 3 + 2]); return r; };

export async function maakBol(vak, buffer, { deel, opStuk } = {}) { // vak: een leeg element dat het scherm vult
  const c = document.createElement('canvas'); c.className = 'bolvlak'; c.tabIndex = 0; c.setAttribute('role', 'img'); c.setAttribute('aria-label', '360-foto. Sleep om rond te kijken.'); vak.append(c); const gl = c.getContext('webgl2', { antialias: false }) || c.getContext('webgl', { antialias: false }); if (!gl) { c.remove(); throw new Error('geen webgl'); }
  const url = URL.createObjectURL(new Blob([buffer], { type: 'image/jpeg' })), img = new Image(); try { img.src = url; await img.decode(); } finally { URL.revokeObjectURL(url); }
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE); let beeld = img; if (img.naturalWidth > max) { beeld = document.createElement('canvas'); beeld.width = max; beeld.height = Math.round(max * img.naturalHeight / img.naturalWidth); beeld.getContext('2d').drawImage(img, 0, 0, beeld.width, beeld.height); }
  const sh = (t, b) => { const s = gl.createShader(t); gl.shaderSource(s, b); gl.compileShader(s); return s; }; let P = null, U = {}, tex = null;
  function zetOp() { P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('shader'); gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); for (const n of ['s', 'm', 'k', 'd']) U[n] = gl.getUniformLocation(P, n);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, beeld); for (const [n, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, n, v); gl.uniform4f(U.d, ...(deel || [0, 0, 1, 1])); }
  zetOp(); let y = 0, p = 0, hoek = 75, vy = 0, vp = 0, vuil = true, uit = false, gy = null, gy0 = 0, raf = 0, vorig = 0;
  function beeldje(nu) {
    raf = 0; if (uit) return; const dt = Math.min(50, nu - (vorig || nu)); vorig = nu; if (!vingers.size && (Math.abs(vy) > 1e-5 || Math.abs(vp) > 1e-5)) { y += vy * dt; p += vp * dt; const f = Math.exp(-dt / 260); vy *= f; vp *= f; vuil = true; } p = Math.max(-1.5, Math.min(1.5, p));
    const r = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * r), h = Math.round(c.clientHeight * r); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; vuil = true; }
    if (vuil && w && h && !gl.isContextLost()) { vuil = false; gl.viewport(0, 0, w, h); const t = Math.tan(hoek * G / 2), l = Math.max(w, h); gl.uniform2f(U.k, t * w / l, t * h / l); gl.uniformMatrix3fv(U.m, false, new Float32Array(gy ? keer(draai(y + gy0, 0), gy) : draai(y, p))); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    if (vingers.size || Math.abs(vy) > 1e-5 || Math.abs(vp) > 1e-5) vraag();
  }
  const vingers = new Map(), vraag = () => { if (!raf && !uit) raf = requestAnimationFrame(beeldje); }, per = () => hoek * G / Math.max(c.clientWidth, c.clientHeight); let ver = 0, tijd = 0;
  c.onpointerdown = e => { try { c.setPointerCapture(e.pointerId); } catch {} vingers.set(e.pointerId, [e.clientX, e.clientY]); vy = vp = 0; tijd = e.timeStamp; ver = 0; vraag(); };
  c.onpointermove = e => { const a = vingers.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1], dt = Math.max(1, e.timeStamp - tijd); tijd = e.timeStamp; vingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (vingers.size > 1) { const [q, r] = [...vingers.values()], n = Math.hypot(q[0] - r[0], q[1] - r[1]); if (ver) hoek = Math.max(30, Math.min(110, hoek * ver / n)); ver = n; vuil = true; return vraag(); }
    const k = per(); y -= dx * k; if (!gy) p += dy * k; const rem = v => Math.max(-.0025, Math.min(.0025, v)); vy = rem(vy * .6 - dx * k / dt * .4); vp = gy ? 0 : rem(vp * .6 + dy * k / dt * .4); vuil = true; vraag(); };
  c.onpointerup = c.onpointercancel = e => { vingers.delete(e.pointerId); ver = 0; if (e.timeStamp - tijd > 80 || matchMedia('(prefers-reduced-motion: reduce)').matches) vy = vp = 0; vorig = 0; vraag(); };
  c.onwheel = e => { e.preventDefault(); hoek = Math.max(30, Math.min(110, hoek * Math.exp(e.deltaY / 600))); vuil = true; vraag(); };
  c.onkeydown = e => { const s = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[e.key]; if (!s) { if (e.key === '+' || e.key === '-') { hoek = Math.max(30, Math.min(110, hoek * (e.key === '+' ? .85 : 1.18))); vuil = true; vraag(); } return; } e.preventDefault(); e.stopPropagation(); y += s[0]; p += s[1]; vuil = true; vraag(); };
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); }); c.addEventListener('webglcontextrestored', () => { try { zetOp(); vuil = true; vraag(); } catch { opStuk?.(); } });
  const maat = new ResizeObserver(vraag); maat.observe(c); let kreeg = null;
  const opStand = e => { if (e.alpha == null || e.beta == null) return; const m = uitGyro(e.alpha, e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0); if (!gy) { gy0 = Math.atan2(m[6], m[8]); /* begin waar je al keek */ p = 0; } gy = m; kreeg?.(true); kreeg = null; vuil = true; vraag(); };
  return {
    // met je telefoon rondkijken: iPhones vragen eerst toestemming, en alleen na een tik
    async gyro(aan) { removeEventListener('deviceorientation', opStand); if (!aan) { if (gy) { y += gy0 - Math.atan2(gy[6], gy[8]); gy = null; } vuil = true; vraag(); return 'uit'; } const O = globalThis.DeviceOrientationEvent; if (!O) return 'geen'; if (O.requestPermission) { const r = await O.requestPermission().catch(() => 'denied'); if (r !== 'granted') return 'nee'; } if (uit) return 'uit'; addEventListener('deviceorientation', opStand); const ok = await new Promise(k => { kreeg = k; setTimeout(() => k(false), 1500); }); if (!ok) { removeEventListener('deviceorientation', opStand); return 'geen'; } return 'aan'; },
    stand: () => ({ y, p, hoek, gyro: !!gy }), zet(a) { if (a.y != null) y = a.y; if (a.p != null) p = a.p; if (a.hoek) hoek = a.hoek; vuil = true; vraag(); }, teken: () => { vuil = true; beeldje(performance.now()); }, doek: c, focus: () => c.focus({ preventScroll: true }),
    dicht() { uit = true; cancelAnimationFrame(raf); maat.disconnect(); removeEventListener('deviceorientation', opStand); gl.deleteTexture(tex); gl.getExtension('WEBGL_lose_context')?.loseContext(); c.remove(); },
  };
}
