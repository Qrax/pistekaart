// Maakt een QR-code van een korte tekst (tot 106 tekens), zonder dat er iets naar een server gaat. Niveau M: leest ook nog als er een vlek op zit.
const EC = [10, 16, 26, 18, 24, 16], BLOK = [1, 1, 1, 2, 2, 4], TOTAAL = [26, 44, 70, 100, 134, 172], LIJN = [0, 18, 22, 26, 30, 34];
const EXP = new Uint8Array(512), LOG = new Uint8Array(256); for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 0x11d : 0); }
const maal = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
function rest(d, n) { // Reed-Solomon
  let g = [1]; for (let i = 0; i < n; i++) { const h = [...g, 0]; g.forEach((v, j) => { h[j + 1] ^= maal(v, EXP[i]); }); g = h; }
  const r = [...d, ...new Array(n).fill(0)]; for (let i = 0; i < d.length; i++) { const k = r[i]; if (k) g.forEach((v, j) => { r[i + j] ^= maal(v, k); }); } return r.slice(-n);
}
const MASK = [(r, k) => (r + k) % 2, r => r % 2, (r, k) => k % 3, (r, k) => (r + k) % 3, (r, k) => (Math.floor(r / 2) + Math.floor(k / 3)) % 2, (r, k) => r * k % 2 + r * k % 3, (r, k) => (r * k % 2 + r * k % 3) % 2, (r, k) => ((r + k) % 2 + r * k % 3) % 2];
export function qr(tekst) { // geeft rijen van true (zwart) en false
  const b = new TextEncoder().encode(tekst), v = TOTAAL.findIndex((t, i) => t - EC[i] * BLOK[i] >= b.length + 2); if (v < 0) throw new Error('te lang voor een QR-code');
  const ruim = TOTAAL[v] - EC[v] * BLOK[v], bits = [0, 1, 0, 0]; for (const x of [b.length, ...b]) for (let i = 7; i >= 0; i--) bits.push(x >> i & 1); for (let i = 0; i < 4 && bits.length < ruim * 8; i++) bits.push(0); while (bits.length % 8) bits.push(0);
  const d = []; for (let i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; d.length < ruim; i++) d.push(i % 2 ? 0x11 : 0xec);
  const n = BLOK[v], kort = Math.floor(ruim / n), lang = ruim % n, bl = []; for (let i = 0, p = 0; i < n; i++) { const l = kort + (i >= n - lang ? 1 : 0); bl.push(d.slice(p, p += l)); } const ec = bl.map(x => rest(x, EC[v])), uit = [];
  for (let i = 0; i <= kort; i++) for (const x of bl) if (i < x.length) uit.push(x[i]); for (let i = 0; i < EC[v]; i++) for (const x of ec) uit.push(x[i]);
  const N = 21 + v * 4, m = Array.from({ length: N }, () => new Array(N).fill(null)), zet = (r, k, w) => { if (r >= 0 && k >= 0 && r < N && k < N) m[r][k] = !!w; };
  for (const [r0, k0] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let r = -1; r < 8; r++) for (let k = -1; k < 8; k++) zet(r0 + r, k0 + k, r >= 0 && r < 7 && k >= 0 && k < 7 && (r % 6 === 0 || k % 6 === 0 || r > 1 && r < 5 && k > 1 && k < 5));
  if (v) for (let r = -2; r < 3; r++) for (let k = -2; k < 3; k++) zet(LIJN[v] + r, LIJN[v] + k, Math.max(Math.abs(r), Math.abs(k)) !== 1);
  for (let i = 8; i < N - 8; i++) { zet(6, i, i % 2 === 0); zet(i, 6, i % 2 === 0); } zet(N - 8, 8, 1);
  const vorm = k => { let f = k, r = k << 10; for (let i = 14; i >= 10; i--) if (r >> i & 1) r ^= 0x537 << i - 10; f = (k << 10 | r) ^ 0x5412; for (let i = 0; i < 15; i++) { const w = f >> i & 1; if (i < 6) zet(i, 8, w); else if (i < 8) zet(i + 1, 8, w); else zet(N - 15 + i, 8, w); if (i < 8) zet(8, N - 1 - i, w); else if (i < 9) zet(8, 7, w); else zet(8, 14 - i, w); } zet(N - 8, 8, 1); };
  vorm(0); const vrij = []; for (let k = N - 1, op = true; k > 0; k -= 2, op = !op) { if (k === 6) k--; for (let i = 0; i < N; i++) for (const q of [k, k - 1]) { const r = op ? N - 1 - i : i; if (m[r][q] === null) vrij.push([r, q]); } }
  const vul = (h) => vrij.forEach(([r, k], i) => { m[r][k] = !!((uit[i >> 3] >> 7 - (i & 7) & 1) ^ (MASK[h](r, k) === 0 ? 1 : 0)); });
  const straf = () => { // lange rijen, blokken, patronen die op een hoek lijken, en te veel zwart of wit
    let s = 0, z = 0; for (const om of [0, 1]) for (let r = 0; r < N; r++) { let t = ''; for (let k = 0; k < N; k++) t += (om ? m[k][r] : m[r][k]) ? 1 : 0; for (const x of t.match(/0{5,}|1{5,}/g) || []) s += x.length - 2; s += 40 * ((t.match(/(?=10111010000)/g) || []).length + (t.match(/(?=00001011101)/g) || []).length); if (!om) z += t.replace(/0/g, '').length; }
    for (let r = 1; r < N; r++) for (let k = 1; k < N; k++) if (m[r][k] === m[r - 1][k] && m[r][k] === m[r][k - 1] && m[r][k] === m[r - 1][k - 1]) s += 3; return s + 10 * Math.floor(Math.abs(z / N / N * 100 - 50) / 5);
  };
  let best = 0, laag = Infinity; for (let h = 0; h < 8; h++) { vul(h); vorm(h); const s = straf(); if (s < laag) { laag = s; best = h; } } vul(best); vorm(best); return m;
}
export function qrSvg(tekst, naam) { const m = qr(tekst), N = m.length + 8; return `<svg class="qr" viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges" role="img" aria-label="${naam}"><rect width="${N}" height="${N}" fill="#fff"/><path fill="#000" d="${m.map((l, r) => l.map((z, k) => z ? `M${k + 4} ${r + 4}h1v1h-1z` : '').join('')).join('')}"/></svg>`; }
