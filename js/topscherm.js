// Tik op Topsnelheid in Mijn dag: waar, hoe laat en hoe gemeten, met het getal van de andere app ernaast
import { esc, klok, getal, haal, dag } from './hulp.js';
import { snelheden, stappen } from './topsnel.js';

export function maakTopscherm({ $, ml, map, D, Spoor, pas, zetHalf, tekenDag, zoekers, pnaam, bord, kleurVan, bladOp, toonDag, versNaast, stil }) {
  let open = null, speld = null; // open: de dag waarvan het blok open staat
  const kmu = v => Math.round(v * 3.6), t = s => klok(new Date(s * 1000));
  const zoek = q => { const r = q?.u.delen.filter(x => x.soort === 'af' && x.ti > 0).reduce((a, x) => !a || x.top > a.top ? x : a, null); return r && { r, i: r.ti, p: q.p[r.ti] }; };
  const piste = p => { let b = null; for (const [id, q] of zoekers()[0].bij([p[1], p[2]], 35)) if (!b || q.d < b.d) b = { id, d: q.d }; return b && D.pd.pistes[b.id]; };
  const tegel = (d, v) => zoek(Spoor.klaar?.d === d && Spoor.klaar) ? `<button style="--k:var(--let)" data-do="topzie" aria-expanded="${open === d}" aria-controls="dagtop"><span>Topsnelheid</span><b>${v}</b></button>` : `<div style="--k:var(--let)"><span>Topsnelheid</span><b>${v}</b></div>`;

  // je snelheid vlak voor en na de top, zoals de telefoon hem gaf. Een uitschieter zie je dus boven de stip uitkomen
  function grafiek({ p }, { i, r }) {
    const v = snelheden(p, stappen(p)), t0 = p[i][0], l = []; for (let k = Math.max(r.a + 1, 0); k <= r.b; k++) if (Math.abs(p[k][0] - t0) <= 40) l.push([p[k][0] - t0, v[k] * 3.6 * Math.sqrt(1 + r.hel ** 2)]); if (l.length < 4) return '';
    const W = 340, H = 92, a = Math.min(-10, l[0][0]), b = Math.max(10, l.at(-1)[0]), top = r.top * 3.6, hi = Math.max(top, ...l.map(q => q[1])) * 1.05, x = s => 6 + (s - a) / (b - a) * (W - 12), y = q => 18 + (1 - q / hi) * (H - 36), kant = x(0) > W * .7 ? 'end' : x(0) < W * .3 ? 'start' : 'middle';
    return `<div class="prof"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Je snelheid rond de top, van ${Math.round(l[0][1])} naar ${Math.round(top)} en dan ${Math.round(l.at(-1)[1])} km/u"><path d="M6 ${y(0)}H${W - 6}" stroke="var(--label3)" stroke-width="1" opacity=".5"/><path d="M${l.map(q => `${x(q[0]).toFixed(1)},${y(q[1]).toFixed(1)}`).join('L')}" fill="none" stroke="var(--let)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(0).toFixed(1)}" cy="${y(top).toFixed(1)}" r="4.5" fill="var(--let)" stroke="var(--vlak)" stroke-width="2"/><text x="${x(0).toFixed(1)}" y="${(y(top) - 8).toFixed(1)}" text-anchor="${kant}">${Math.round(top)} km/u</text><text x="6" y="${H - 3}">${Math.round(-a)} s ervoor</text><text x="${W - 6}" y="${H - 3}" text-anchor="end">${Math.round(b)} s erna</text></svg></div>`;
  }
  function naast(d, top) {
    const n = haal('naast', {})[d]; if (!n?.a || !(n.b?.top > 0)) return ''; const v = kmu(n.b.top) - kmu(top), app = esc(n.app);
    return `<div class="topnaast"><div><span>Mijn dag</span><b>${kmu(top)} km/u</b></div><div><span>${app}</span><b>${kmu(n.b.top)} km/u</b></div></div><p>${n.hun ? '' : `Geteld door de kaart uit de metingen van ${app}. `}${!v ? 'Precies gelijk.' : `${v > 0 ? app : 'Mijn dag'} zit ${Math.abs(v)} km/u hoger.`}</p>`;
  }
  // om de hoeveel seconden er rond de top gemeten is
  const tussen = (p, i) => { const l = []; for (let k = Math.max(1, i - 4); k <= Math.min(p.length - 1, i + 4); k++) l.push(p[k][0] - p[k - 1][0]); return Math.max(1, Math.round(l.sort((a, b) => a - b)[l.length >> 1])); };
  function blok(d) {
    const e = $('#dagtop'), q = Spoor.klaar, z = q?.d === d && zoek(q); if (!e) return; if (open !== d || !z) { e.innerHTML = ''; return; }
    const { r, i, p } = z, w = piste(p), h = q.h[i], s = tussen(q.p, i), eigen = q.p[i][4] > 0;
    e.innerHTML = `<div class="groep pad topblok"><button class="topkop" data-do="topkaart">${bord(w ? kleurVan(w) : 'geen')}<span><b>${w ? esc(pnaam(w)) : 'Naast de piste'}</b><small>Om ${t(p[0])}${Number.isFinite(h) ? `, op ${getal(h)}\u00a0m` : ''}${r.hel >= .03 ? `, helling ${Math.round(r.hel * 100)}%` : ''}</small></span></button>
      ${grafiek(q, z)}${naast(d, r.top)}
      <details class="tophoe"><summary>Hoe is dit gemeten?</summary><p>${eigen ? 'De gps van je telefoon meet je snelheid' : 'Dit bestand heeft geen snelheden. De kaart rekent hem uit de plekken'}, hier elke ${s === 1 ? 'seconde' : `${s} seconden`}, op ${Math.max(1, Math.round(p[3]))} m nauwkeurig. De helling telt mee.</p><p>Een piek telt alleen als de meting ervoor of erna er dicht bij zit en de afstand ook klopt. Zo wint een gps-fout niet. Een heel korte piek valt daardoor soms lager uit.</p><p>Slopes en andere apps rekenen net anders. Een paar km/u verschil is gewoon, na slechte ontvangst ook meer.</p></details></div>`;
  }
  function prik(d) { // de speld hoort bij de lijn van de dag en gaat met Mijn dag weg (.dagop)
    speld?.remove(); speld = null; const z = open === d && zoek(Spoor.klaar?.d === d && Spoor.klaar); if (!z) return;
    const b = document.createElement('button'); b.className = 'toppunt'; b.dataset.do = 'topkaart'; b.textContent = kmu(z.r.top) + ' km/u'; b.setAttribute('aria-label', `Topsnelheid ${kmu(z.r.top)} km/u, om ${t(z.p[0])}`); speld = new ml.Marker({ element: b, anchor: 'bottom', offset: [0, -7] }).setLngLat([z.p[1], z.p[2]]).addTo(map);
  }
  const kaart = () => { const q = Spoor.klaar, z = zoek(q); if (!z) return; zetHalf(); tekenDag(q, undefined, z.r); const { a, b } = z.r, l = q.p.slice(Math.max(a, z.i - 40), Math.min(b, z.i + 40) + 1); pas(l.map(p => [p[1], p[2]]), 16); };
  return {
    tegel, sluit: () => { open = null; speld?.remove(); speld = null; },
    // na elke keer tekenen van Mijn dag
    bij(d) {
      if (open && open !== d) open = null; blok(d); prik(d);
      versNaast?.(d).then(n => { if (n && bladOp() === 'dag' && Spoor.dag === d) toonDag(); }).catch(e => console.warn('naast', e)); // stond er al een andere app naast, dan is ons getal daar nog van de oude telling
    },
    DOE: {
      topzie: () => { const d = Spoor.dag; open = open === d ? null : d; blok(d); prik(d); $('[data-do=topzie]')?.setAttribute('aria-expanded', !!open); if (!open) return tekenDag(Spoor.klaar); kaart(); $('#dagtop').scrollIntoView({ block: 'start', behavior: stil() ? 'auto' : 'smooth' }); },
      topkaart: kaart,
    },
  };
}
