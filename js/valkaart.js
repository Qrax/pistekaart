// Je vallen op de kaart: de tekens, de smalle balk als het blad laag staat, en bij Val toevoegen je lijn aantikken.
// Tellen staat in vallen.js, bewaren en het alarm in valscherm.js.
import { esc, klok } from './hulp.js';
import { icoon } from './iconen.js';
import { afstand } from './route.js';

const tijd = t => klok(new Date(t * 1000)), stuks = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
// een val is [t, lengte, breedte] als je hem zelf toevoegde, anders [t, lengte, breedte, hoogte, klap, graden, snelheid ervoor, erna]
export const heeftPlek = q => !!(q[1] || q[2]);
// de regel in de balk. vallen = undefined: er is die dag niet geteld, dan zeggen we er niets over
export const balkZin = (af, vallen) => [af != null ? stuks(af, 'afdaling', 'afdalingen') : '', vallen ? stuks(vallen, 'val', 'vallen') : vallen === 0 && af ? 'geen val geteld' : ''].filter(Boolean).join(', ');
// de val waar je bij bent, met de vorige en de volgende. Alleen vallen met een plek tellen mee, en ze staan op tijd
export function plaatsVan(l, t) { const m = l.filter(heeftPlek).sort((a, b) => a[0] - b[0]), i = m.findIndex(q => q[0] === t); return i < 0 ? null : { q: m[i], i, n: m.length, vorige: m[i - 1]?.[0] ?? null, volgende: m[i + 1]?.[0] ?? null }; }
// plekken met wat lucht erboven, anders ligt de bovenste val half onder de zoekbalk
export const ruim = c => { const b = c.map(q => q[1]), hoog = Math.max(...b); return [...c, [c[b.indexOf(hoog)][0], hoog + (hoog - Math.min(...b)) * .07]]; };
// waar op je lijn tikte je? p: [t, lengte, breedte, ...], ll: de plek onder je vinger, ver(q): hoeveel pixels dat punt van je vinger ligt.
// Reed je er vaker langs, dan geeft hij elke keer een tijd, met de dichtstbijzijnde eerst
export function opJeLijn(p, ll, ver, max = 40, tussen = 240) {
  const uit = []; let k = null; for (const q of p) { if (afstand([q[1], q[2]], ll) > 2500) continue; const d = ver([q[1], q[2]]); if (d > max) continue; if (k && q[0] - k.eind <= tussen) { k.eind = q[0]; if (d < k.d) { k.d = d; k.q = q; } } else uit.push(k = { eind: q[0], d, q }); }
  return uit.sort((a, b) => a.d - b.d).map(x => x.q);
}

// x: ml, map, melding, pas, zetLaag, bladOp, kmu, plek(q), dagNaam, dagPas, toonDag, lijst(): de vallen die nu in beeld horen
export function maakValkaart(x) {
  const { map, bladOp } = x; let punten = [], nu = null, zicht = null, gepast = false, speld = null, kop = null, bezig = false;
  // ---------- de tekens
  function teken(l) {
    punten.forEach(k => k.m.remove()); punten = l.filter(heeftPlek).map(q => { const b = document.createElement('button'); b.className = 'valpunt'; b.dataset.do = 'valzie:' + q[0]; b.innerHTML = icoon('val'); b.setAttribute('aria-label', 'Val om ' + tijd(q[0])); return { t: q[0], m: new x.ml.Marker({ element: b }).setLngLat([q[1], q[2]]).addTo(map) }; });
    if (nu != null && !punten.some(k => k.t === nu)) { nu = null; vers(); } licht();
  }
  const licht = () => { for (const k of punten) { const e = k.m.getElement(), aan = k.t === nu; e.classList.toggle('aan', aan); e.toggleAttribute('aria-current', aan); } };
  // ---------- de balk. Hij staat altijd in het blad, en je ziet hem alleen als het blad laag staat (of op een breed scherm als je een val aantikte)
  function binnen() {
    const w = nu != null && plaatsVan(x.lijst(), nu); if (!w) return kop ? `<span class="m"><b>${esc(kop.naam)}</b>${kop.zin ? `<small>${esc(kop.zin)}</small>` : ''}</span>${kop.n ? `<button class="vb-knop" data-do="valzoom">${zicht ? kop.terug : kop.n === 1 ? 'Toon val' : 'Toon vallen'}</button>` : ''}` : '';
    const pijl = (t, k, n) => w.n > 1 ? `<button class="vb-pijl ${k}" data-do="valzie:${t}" aria-label="${n}" ${t == null ? 'disabled' : ''}>${icoon('terug')}</button>` : '', q = w.q, dagDeel = kop?.dag ? x.dagNaam(kop.dag(q), { weekday: 'short', day: 'numeric' }) + ' ' : '';
    return `${pijl(w.vorige, '', 'Vorige val')}<span class="m" role="status"><b>${esc(dagDeel)}${tijd(q[0])}, ${esc(x.plek(q))}</b><small>${w.n > 1 ? `${w.i + 1} van ${w.n}, ` : ''}${q.length > 3 ? `${w.n > 1 ? 'ongeveer' : 'Je reed ongeveer'} ${x.kmu(q[6])}` : w.n > 1 ? 'zelf toegevoegd' : 'Zelf toegevoegd'}</small></span>${pijl(w.volgende, 'om', 'Volgende val')}`;
  }
  const klas = () => 'valbalk' + (nu != null ? ' val' : ''), vers = () => { const e = document.querySelector('#valbalk'); if (e) { e.className = klas(); e.innerHTML = binnen(); } };
  // k: { naam, zin, n (hoeveel vallen met een plek), terug (tekst van de knop terug naar alles), dag(q) als er meer dagen door elkaar staan }
  const balk = k => { kop = k; return `<div id="valbalk" class="${klas()}">${binnen()}</div>`; };
  function kies(t) {
    const w = plaatsVan(x.lijst(), +t); if (!w) return x.melding('Van deze val is de plek niet bekend.'); nu = w.q[0]; gepast = false; licht(); vers(); bezig = true; x.zetLaag(); bezig = false;
    x.pas([[w.q[1], w.q[2]]], Math.min(16.5, Math.max(15, map.getZoom())));
  }
  function los() { if (nu == null) return false; nu = null; licht(); vers(); return true; }
  // de knop in de balk: al je vallen in beeld, en nog een keer voor de hele dag
  function zoom(vallen) { if (zicht && !vallen) { zicht = null; vers(); return kop.alles(); } const c = x.lijst().filter(heeftPlek).map(q => [q[1], q[2]]); if (!c.length) return; if (c.length === 1) return kies(x.lijst().find(heeftPlek)[0]); zicht = 'vallen'; gepast = false; vers(); x.pas(ruim(c), 15.5); }
  // het blad ging omlaag of omhoog: stond je hele dag in beeld en heb je de kaart niet zelf verzet, dan past hij zich aan de nieuwe ruimte aan
  function laag(aan) { if (bezig) return; if (!aan) { zicht = null; if (!los()) vers(); } if (gepast && nu == null && bladOp() === 'dag') x.dagPas(); }
  for (const e of ['dragstart', 'zoomstart', 'rotatestart', 'pitchstart']) map.on(e, q => { if (q.originalEvent) gepast = false; });
  // ---------- Val toevoegen: de speld op je lijn
  const prik = ll => { speld?.remove(); speld = null; if (!ll) return; const e = document.createElement('i'); e.className = 'valpunt aan nieuw'; e.innerHTML = icoon('val'); speld = new x.ml.Marker({ element: e }).setLngLat(ll).addTo(map); };
  // welk blad er open is: buiten Val toevoegen geen speld, en je gekozen val is weg zodra je iets anders opent
  let was = null; function blad(op) {
    if (op !== 'valbij') prik(null); if (op !== 'dag' && op !== 'vallen') { nu = null; zicht = null; gepast = false; } if (was === 'vallen' && op !== was) teken([]); /* de vallen van alle dagen horen alleen bij dat blad */ was = op;
    document.body.classList.toggle('valop', op === 'vallen'); document.body.classList.toggle('valwijs', op === 'valbij');
  }
  return { teken, balk, kies, los, zoom, laag, prik, blad, past: () => { gepast = true; }, gekozen: () => nu, tik: (e, p) => { const v = e.point; return opJeLijn(p, e.lngLat.toArray(), c => { const q = map.project(c); return Math.hypot(q.x - v.x, q.y - v.y); }); } };
}
