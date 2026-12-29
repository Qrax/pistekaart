// De plaatjes bij de prestaties in jacht.js: kleine getekende landschapjes, elk 64 bij 64. De ronding en de rand komen uit stijl.css.
const W = '#fff', SCHADUW = '#b3cae6', ROTS = '#5a709a', DIEP = '#2c4270', GOUD = '#ffc23d', ROOD = '#e5414b', GROEN = '#2aa45a', BLAUW = '#2477e5', INKT = '#171c2b';
const v = (d, k) => `<path d="${d}" fill="${k}"/>`, l = (d, k, b = 2.4, o = '') => `<path d="${d}" fill="none" stroke="${k}" stroke-width="${b}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`, o = (x, y, r, k) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${k}"/>`;
const lucht = (a, b) => `<path d="M0 0h64v64H0z" fill="${a}"/>${b ? `<path d="M0 34h64v30H0z" fill="${b}"/>` : ''}`;
// een top met sneeuw erop: x en y van de punt, halve breedte b, tot onderaan het beeld
const top = (x, y, b, k = ROTS, wit = .42) => { const h = 64 - y, r = b * wit, d = h * wit; return v(`M${x - b} 64L${x} ${y}L${x + b} 64z`, k) + v(`M${x} ${y}L${x + r} ${y + d}l${-r * .5} ${-d * .22}l${-r * .4} ${d * .3}l${-r * .45} ${-d * .34}l${-r * .65} ${d * .26}z`, W) + v(`M${x} ${y}L${x + b} 64H${x + b * .15}z`, 'rgba(16,28,58,.16)'); };
const boom = (x, y, s = 1, k = '#1f7d49') => v(`M${x} ${y}l${5 * s} ${7 * s}h${-2.4 * s}l${4 * s} ${6 * s}h${-13.2 * s}l${4 * s} ${-6 * s}h${-2.4 * s}z`, k) + v(`M${x - s} ${y + 13 * s}h${2 * s}v${3 * s}h${-2 * s}z`, '#6b4a33');
const vlag = (x, y, k, h = 15) => l(`M${x} ${y}v${h}`, INKT, 1.8) + v(`M${x + .6} ${y}l10 3.4l-10 3.6z`, k);
const getal = (t, y = 56, m = 20, k = INKT) => `<text x="32" y="${y}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-weight="800" font-size="${m}" letter-spacing="-1" fill="${k}">${t}</text>`;
const heuvel = (y = 44, k = W) => v(`M0 ${y + 4}Q18 ${y - 6} 36 ${y}T64 ${y - 2}V64H0z`, k);
const ster = (x, y, r, k = GOUD) => v([...Array(10)].map((_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; return `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join('') + 'z', k);
const stoel = (x, y, k = INKT) => l(`M${x} ${y}v8M${x - 5} ${y + 8}h10v6M${x - 5} ${y + 8}v6h13`, k, 2.2);

const BEELD = {
  tien: lucht('#a8d5fa') + o(50, 14, 6, GOUD) + top(30, 12, 34) + heuvel(42) + getal('10'),
  vijftig: lucht('#7dbcf3') + top(18, 18, 24, '#6c83ad') + top(42, 10, 30) + heuvel(42) + getal('50'),
  honderd: lucht('#3f7fd0') + top(10, 22, 20, '#7f95bc') + top(54, 20, 22, '#7f95bc') + top(32, 7, 26) + heuvel(42) + getal('100', 57, 19),
  helft: lucht('#dfeaf6') + v('M32 0h32v64H32z', '#5fa8ee') + `<g opacity=".28">${top(32, 14, 34)}</g><svg x="32" y="0" width="32" height="64" viewBox="32 0 32 64">${top(32, 14, 34)}${heuvel(50)}</svg>` + l('M32 5v54', GOUD, 2.6, 'stroke-dasharray="1 5"'),
  overal: lucht('#e9f1f9') + v('M0 40q16-10 30 0t34-4v28H0z', '#cfe0f1') + l('M13 20L31 13L50 22L42 39L52 52M42 39L22 34L13 20M22 34L15 51', '#8ea5c8', 2) + o(13, 20, 4.4, GROEN) + o(31, 13, 4.4, BLAUW) + o(50, 22, 4.4, ROOD) + o(42, 39, 4.4, INKT) + o(22, 34, 4.4, GOUD) + o(52, 52, 4.4, BLAUW) + o(15, 51, 4.4, ROOD),
  groen: lucht('#bfe6cd') + v('M0 26Q30 10 64 40V64H0z', W) + l('M10 23C30 26 14 40 34 44S50 56 58 58', GROEN, 6.5) + boom(48, 16, 1.05) + boom(56, 24, .8) + boom(13, 41, .95),
  station: lucht('#ffd9a0', '#ffe9c9') + top(48, 12, 30, '#8a7f9e') + heuvel(48) + v('M10 32h28v20H10z', '#b4623c') + v('M6 33L24 20L42 33z', '#6d3824') + v('M15 38h7v7h-7zM27 38h7v14h-7z', '#ffe08a') + vlag(24, 6, ROOD),
  kleuren: lucht('#9fd0f8') + top(32, 8, 40, ROTS, .5) + l('M30 24C24 36 16 42 6 62', GROEN, 5) + l('M31 24C30 38 26 48 23 62', BLAUW, 5) + l('M33 24C34 38 38 48 41 62', ROOD, 5) + l('M34 24C40 36 48 42 58 62', INKT, 5),
  drie: lucht('#8cc4f6') + top(12, 28, 18, '#7389b2') + top(52, 28, 18, '#7389b2') + top(32, 20, 22) + heuvel(52) + vlag(12, 14, GROEN, 14) + vlag(32, 6, ROOD, 14) + vlag(52, 14, BLAUW, 14),
  grens: lucht('#b9dcf8') + top(32, 16, 46, '#7d92b8', .55) + l('M32 18v44', INKT, 2.2, 'stroke-dasharray="4 4"') + v('M8 34h5.4v13H8z', '#1f4fae') + v('M13.4 34h5.2v13h-5.2z', W) + v('M18.6 34H24v13h-5.4z', ROOD) + v('M41 34h13v13H41z', ROOD) + v('M46 36.4h3v2.8h2.8v3H49V45h-3v-2.8h-2.8v-3H46z', W),
  ronde: lucht('#6fb2f0') + top(32, 20, 20) + l('M48 47A22 22 0 1 1 53.6 27', GOUD, 5) + v('M58.6 30.5L47 27.2L56.8 18z', GOUD) + o(32, 10.2, 3.2, W) + o(10.4, 30, 3.2, W) + o(20, 50, 3.2, W),
  vijftien: lucht('#d8e8f8') + v('M0 8L64 20V64H0z', W) + l('M17 15L52 24L12 33L51 42L20 51L40 58', BLAUW, 4.2) + o(17, 15, 4, GROEN) + o(40, 57, 4, ROOD),
  nieuw: lucht('#4c8fe0') + v('M0 30Q34 18 64 34V64H0z', W) + l('M60 34C40 34 46 46 28 48S10 56 6 64M64 38C46 39 50 50 32 52S15 59 12 66', '#a9c4e2', 2.2) + ster(17, 15, 8) + ster(40, 12, 4.4, W) + ster(52, 20, 3, W),
  lang: lucht('#ffcf8f', '#ffe2b8') + o(32, 22, 9, '#ff9a3d') + top(8, 22, 18, '#9a86a0') + top(57, 20, 20, '#9a86a0') + v('M0 40Q32 30 64 40V64H0z', W) + v('M31 36C22 40 46 43 34 48S10 54 12 64H42C40 56 56 54 46 48S35 40 33 36z', '#5b9ff0'),
  week: lucht('#cfe3f7') + v('M0 6L64 58V64H0z', ROTS) + v('M0 6L18 20.6l-5 1L15 28l-7-3L0 30z', W) + v('M0 6L64 58V64H56L0 18z', W) + l('M30 12L47 26', ROOD, 5) + v('M54.5 32.2L39.6 28.6L50 16.2z', ROOD),
  vroeg: lucht('#ff9f68', '#ffc98f') + o(32, 36, 12, '#fff0b8') + l('M32 15v5M14 22l3.5 3.5M50 22l-3.5 3.5', '#fff0b8', 2.6) + top(10, 34, 22, '#6d5f8c', .3) + top(54, 32, 24, '#6d5f8c', .3) + heuvel(52) + l('M0 16L64 4', INKT, 1.8) + stoel(20, 12.5),
  heledag: `<path d="M0 0h32v64H0z" fill="#ffbf7a"/><path d="M32 0h32v64H32z" fill="#33457f"/>` + o(15, 17, 6.5, '#fff0b8') + v('M50 10a7.5 7.5 0 1 0 6 11a6.3 6.3 0 0 1-6-11z', '#f4ecc8') + top(32, 22, 40, '#5a6796') + l('M0 36L64 28', W, 1.8) + stoel(32, 32, W),
  vijf: lucht('#e5414b') + v('M10 18h44v38q0 3-3 3H13q-3 0-3-3z', W) + l('M20 11v10M44 11v10', W, 4) + l('M20 30v18M27 30v18M34 30v18M41 30v18', INKT, 3.4) + l('M15 46L47 32', GOUD, 3.8),
  langste: lucht('#8ec8f7') + top(44, 6, 40) + v('M0 46Q30 34 64 46V64H0z', W) + l('M44 12C36 22 54 24 44 32S20 36 26 45S46 50 34 56S10 58 4 62', ROOD, 4.2) + o(44, 12, 3.4, GOUD),
  beroemd: lucht('#2c3f72') + v('M0 4L64 40V64H0z', W) + [[12, 19], [24, 27], [36, 34], [10, 32], [22, 40], [34, 47], [47, 42], [10, 46], [23, 54], [48, 55]].map(([x, y]) => `<path d="M${x - 6} ${y}q6-7.5 12 1.5q-5 5-12-1.5z" fill="${SCHADUW}"/>`).join('') + v('M46 6l9 9l-9 9l-9-9z', INKT) + l('M46 6l9 9l-9 9l-9-9z', W, 1.8),
};
export const penning = k => `<svg viewBox="0 0 64 64" aria-hidden="true">${BEELD[k] || BEELD.tien}</svg>`;
export const PENNINGEN = Object.keys(BEELD);
