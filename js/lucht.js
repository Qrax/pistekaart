// De lucht boven de pagina Vandaag, getekend uit het weerbericht en de stand van de zon: wolken, sneeuw, regen of mist, en bergen die met het licht mee kleuren.
// Alle kleuren staan in stijl.css, zodat hij vanzelf meegaat met licht en donker. Er staat niets op wat niet in het bericht staat; de vorm van de maan weten we niet, dus die tekenen we niet.
const G = Math.PI, r1 = n => Math.round(n * 10) / 10;
// een vaste reeks 'toevallige' getallen: elke keer dezelfde sterren en vlokken, dus geen sprong bij verversen
const reeks = z => () => { z = z * 16807 % 2147483647; return z / 2147483647; };

/* hoogte = zon in graden boven de horizon, wolk = procent of null, naam = uit het weerbericht (Zon, Sneeuw, ...) of null als er geen bericht is */
export function luchtSoort({ hoogte, wolk, naam }) {
  const licht = hoogte > 7 ? 'dag' : hoogte > -5 ? 'laag' : 'nacht', val = { Sneeuw: 'sneeuw', Regen: 'regen', Onweer: 'regen', Mist: 'mist' }[naam] || null;
  return { licht, dek: !naam ? 'geen' : val || naam === 'Bewolkt' || wolk >= 75 ? 'dicht' : naam === 'Zon' && !(wolk >= 40) ? 'helder' : 'half', val };
}

const wolkje = (x, y, s, o, n) => `<g class="lu-drijf" style="--n:${n}" opacity="${o}"><g transform="translate(${x} ${y}) scale(${s})"><circle cx="2" cy="4" r="15"/><circle cx="24" cy="-9" r="22"/><circle cx="51" cy="-2" r="18"/><circle cx="71" cy="7" r="12"/><rect x="-13" y="2" width="96" height="17" rx="8.5"/></g></g>`;
const boom = ([x, y, h]) => `M${x} ${y - h}l${r1(h * .2)} ${r1(h * .42)}h-${r1(h * .1)}l${r1(h * .2)} ${r1(h * .34)}h-${r1(h * .13)}l${r1(h * .17)} ${r1(h * .3)}h-${r1(h * .68)}l${r1(h * .17)}-${r1(h * .3)}h-${r1(h * .13)}l${r1(h * .2)}-${r1(h * .34)}h-${r1(h * .1)}z`;
const BOMEN = [[14, 252, 34], [33, 248, 25], [50, 247, 30], [70, 244, 19], [330, 254, 24], [349, 252, 33], [368, 249, 26], [386, 246, 36]].map(boom).join('');

// deel = hoe ver de dag is, van 0 (zon op) tot 1 (zon onder)
export function lucht({ hoogte, deel, wolk, naam }) {
  const { licht, dek, val } = luchtSoort({ hoogte, wolk, naam }), t = Math.max(0, Math.min(1, deel)), zx = r1(258 + 112 * t), zy = r1(196 - 138 * Math.sin(G * t)), links = t < .5, zon = licht !== 'nacht' && (dek === 'helder' || dek === 'half'), q = reeks(77);
  let h = `<rect class="lu-l" width="400" height="264"/>`;
  if (licht === 'nacht' && (dek === 'helder' || dek === 'half')) h += `<g class="lu-ster">${Array.from({ length: dek === 'helder' ? 34 : 14 }, () => `<circle cx="${r1(q() * 400)}" cy="${r1(q() * 165)}" r="${r1(.5 + q() * .8)}" opacity="${r1(.35 + q() * .6)}"/>`).join('')}</g>`;
  if (zon) h += `<circle class="lu-gloed" cx="${zx}" cy="${zy}" r="150"/><circle class="lu-zon" cx="${zx}" cy="${zy}" r="17"/>`;
  if (dek === 'half') h += `<g class="lu-wolk">${wolkje(r1(Math.min(312, zx + 6)), r1(Math.min(zy + 27, 150)), .86, .93, 0)}${wolkje(196, 34, .5, .6, 1)}${wolkje(20, 158, .62, .42, 2)}</g>`;
  if (dek === 'dicht') h += `<g class="lu-wolk dik">${wolkje(-30, 26, 2.2, .5, 0)}${wolkje(150, 6, 2.5, .6, 1)}${wolkje(258, 58, 2, .75, 2)}${wolkje(60, 92, 1.7, .5, 1)}${wolkje(214, 118, 1.5, .55, 0)}</g>`;
  // de bergen: ver weg in de nevel, daarvoor twee toppen met een kant in het licht en een kant in de schaduw
  h += `<path class="lu-ver" d="M0 238l40-13 30 6 34-18 30 9 34-24 30 13 34-34 36 28 36-30 34 26 32-18 30 16v64H0z"/>
    <g class="lu-berg ${links ? 'li' : 're'}"><g transform="matrix(1 0 0 .52 0 125)"><path class="a" d="M-6 262l38-37 14 4 26-38 9-3 14-27 7 28-9 19 15 21-11 15 6 18z"/><path class="b" d="M95 161l16 21 12 6 21 32 16 7 34 35H103l-6-18 11-15-15-21 9-19z"/></g>
    <path class="a" d="M176 262l44-40 15-2 25-34 11-4 25-33 14-21 6 30-13 21 15 24-14 25 9 34z"/><path class="b" d="M310 128l19 25 13 7 26 38 14 5 32 29v30H313l-9-34 14-25-15-24 13-21z"/></g>`;
  if (val === 'mist') h += `<g class="lu-mist"><rect class="lu-drijf" style="--n:0" x="-60" y="96" width="520" height="96"/><rect class="lu-drijf" style="--n:1" x="-60" y="140" width="520" height="92"/><rect class="lu-drijf" style="--n:2" x="-60" y="182" width="520" height="86"/></g>`;
  if (val === 'sneeuw') h += `<g class="lu-vlok">${Array.from({ length: 64 }, () => { const d = r1(7 + q() * 7); return `<circle cx="${r1(q() * 410 - 5)}" cy="${r1(q() * 252)}" r="${r1(1 + q() * 1.9)}" style="--d:${d}s;--w:-${r1(q() * d)}s"/>`; }).join('')}</g>`;
  if (val === 'regen') h += `<g class="lu-drup">${Array.from({ length: 40 }, () => { const x = r1(q() * 420), y = r1(q() * 235), d = r1(.8 + q() * .5); return `<path d="M${x} ${y}l-3 13" style="--d:${d}s;--w:-${r1(q() * d)}s"/>`; }).join('')}</g>`;
  h += `<path class="lu-boom" d="${BOMEN}"/><path class="lu-voor" d="M0 250c44-14 92-9 150-2s96 12 146 7 78-14 104-13v30H0z"/>`; // loopt door in het vak met de cijfers eronder
  return `<svg class="lu" viewBox="0 0 400 263" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="lu-l" x2="0" y2="1"><stop class="l1"/><stop class="l2" offset=".55"/><stop class="l3" offset="1"/></linearGradient><radialGradient id="lu-g"><stop class="g1"/><stop class="g2" offset=".3"/><stop class="g3" offset="1"/></radialGradient><linearGradient id="lu-m" x2="0" y2="1"><stop class="m1"/><stop class="m2" offset=".5"/><stop class="m1" offset="1"/></linearGradient></defs>${h}</svg>`;
}
