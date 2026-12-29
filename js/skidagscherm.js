// Het scherm bij js/skidag.js: zeg wat je leuk vindt, en er komt een dagplan uit. Dat plan is verder gewoon een plan uit samen.js.
import { esc, dag, nuSec, minNaarTijd, bewaar, haal } from './hulp.js';
import { icoon } from './iconen.js';
import { leesWens, KLEUREN, KLEURNAAM } from './wens.js';
import { KNOP } from './wensscherm.js';
import { mistNog } from './jacht.js';
import { maken, VAART } from './skidag.js';
import { inStukjes } from './plan.js';
import { GB } from './gebied.js';

const KIES = ['lang', 'breed', 'zon', 'hobbels', 'rustig', 'sleep', 'nieuw'], NAAM = { rustig: 'Rustig', gewoon: 'Gewoon', vol: 'Vol' }, WEER_OUD = 24 * 3600e3;
const UITLEG = { rustig: 'Hooguit vijf pistes met lucht ertussen, en lang aan tafel.', gewoon: 'Een stuk of zeven pistes, met een uur om te eten.', vol: 'Tot twaalf pistes, kort eten en door tot het eind van de middag.' };

// y: de bouwstenen uit samen.js. zet(plan, uitkomst) opent het plan
export function maakSkidag(x, y) {
  const { $, D, S, R, net, toon, melding, tabAan, seg, schakel, tip, openZoek } = x, vandaag = () => dag(new Date()), leeg = () => ({ w: leesWens(''), vaart: 'gewoon', eten: true, start: null });
  let k = { ...leeg(), ...haal('skidag', {}) }, dagK = null, beurt = 0, bezig = false, naar = null, uitleg = null; if (!VAART[k.vaart] || !k.w?.liftNiet) k = leeg(); // k: je keuzes, naar: het plan dat vervangen wordt, uitleg: waarom het niet lukte
  const dagNu = () => { const l = y.dagen(); return l.includes(dagK) ? dagK : nuSec() > 14.5 * 3600 && l[1] || l[0]; };
  const start = () => { const n = nuSec() / 60, s = k.start ?? VAART[k.vaart].start; return dagNu() === vandaag() && n > s ? Math.min(960, Math.ceil(n / 15) * 15) : s; };

  function blad() {
    S.rt = 'plan'; tabAan('route'); const d = dagNu(), l = y.dagen(), t = start(), kn = (q, n, aan) => `<button class="opt" data-do="sk:${q}" aria-pressed="${!!aan}">${n}</button>`;
    toon(`<h2>Plan mijn dag</h2><p class="bij na0">Zeg wat je leuk vindt. Je krijgt een dag met pistes die passen, eten en op tijd terug.</p>
      ${uitleg ? tip(uitleg.zegt.map(esc).join(' '), 'rood') + (uitleg.voorstel?.length ? `<div class="kn">${uitleg.voorstel.map((v, i) => `<button class="k" data-do="skvoor:${i}">${esc(voorTekst(v))}</button>`).join('')}</div>` : '') : ''}
      <div class="wk vier" role="group" aria-label="Kleur">${KLEUREN.map(q => kn(q, KLEURNAAM[q], k.w.kleuren?.includes(q))).join('')}</div><div class="wk" role="group" aria-label="Wat je leuk vindt">${KIES.map(q => kn(q, KNOP[q][0], KNOP[q][1](k.w))).join('')}</div>
      ${seg(Object.keys(VAART).map(v => ['skvaart:' + v, NAAM[v], k.vaart === v]))}<p class="bij">${UITLEG[k.vaart]}</p>
      <div class="kn"><button class="k hoofd" data-do="skmaak" aria-live="polite">${bezig ? wacht : `${icoon('piste')}Maak mijn dag`}</button></div>
      ${l.length > 1 ? `<div class="dagen">${l.map(q => `<button class="opt" data-do="skdag:${q}" aria-pressed="${q === d}">${y.kort(q)}</button>`).join('')}</div>` : ''}
      <div class="groep">${schakel('sketen', k.eten, 'Eten rond het middaguur', { uitleg: 'Aan de piste, tussen 12:00 en 13:30' })}<div class="regel skt"><span>Vertrek</span>${y.stapper('sktijd', minNaarTijd(t), t <= 420, t >= 960)}</div>
        <button class="rij pijl" data-do="skthuis:blad"><span class="bord vk" style="--k:#5e5ce6">${icoon('huis')}</span><span class="m"><b>${S.thuis ? 'Van huis tot huis' : 'Thuis instellen'}</b><small>${S.thuis ? esc(S.thuis.waar || 'Bewaard op deze telefoon') : `Nu begin en eindig je bij ${esc(GB.voorbeeld[0])}`}</small></span></button></div>`, { id: 'skidag', vol: true });
  }
  // de knoppen onder de uitleg als het niet lukte: elk voorstel is al uitgerekend, dus erop tikken geeft een dag
  const voorTekst = v => v.s === 'ruimer' ? `Onderweg mag ook ${KLEUREN[v.max]}` : v.s === 'kleur' ? `${KLEURNAAM[v.kleuren.at(-1)]} erbij` : v.s === 'lift' ? `Begin bij ${v.n}${v.kleuren ? `, ${v.kleuren.at(-1)} erbij` : ''}` : 'Een korte dag';
  function voorstel(i) { const v = uitleg?.voorstel?.[i]; if (!v) return; if (v.kleuren) { k.w.kleuren = v.kleuren; k.w.max = KLEUREN.indexOf(v.kleuren.at(-1)); bewaar('skidag', k); } maakDag({ max: v.max, lift: v.id, kort: v.s === 'kort' || undefined }); }
  const wacht = '<span class="draai"></span>Even rekenen', stil = () => { beurt++; bezig = false; }, bewaarK = () => { stil(); uitleg = null; bewaar('skidag', k); blad(); };

  // rekenen in stukjes, zodat het scherm blijft bewegen. Geeft null als er intussen iets anders is gekozen
  async function maak(z, d, t0) {
    const n = ++beurt, bus = net.bus, sn = x.sneeuw?.(), p = { stops: [], dag: d, max: z.w.max == null ? R.max : Math.max(1, z.w.max) }, o = y.opties(p), wens = structuredClone(z.w); bezig = true;
    try {
      const r = await inStukjes(maken({ wens, vaart: z.vaart, eten: z.eten, start: t0, max: z.max, lift: z.lift, kort: z.kort, niet: z.gehad, dag: d, thuis: S.thuis, net, pd: D.pd, liften: D.liften, plekken: D.plekken, so: sn?.so(), o, laatste: y.dagen().length < 2, weer: S.weer?.d && Date.now() - S.weer.t < WEER_OUD ? S.weer : null, druk: sn?.druk, melding: d === vandaag() ? sn?.melding() : null, mist: z.w.nieuw ? mistNog(D.pd, S.gereden) : null }), () => n !== beurt) || null;
      return r && n === beurt && net.bus !== bus ? maak(z, d, t0) : r; // de dienstregeling kwam er net bij: dan nog eens, nu met de bus
    } finally { if (n === beurt) bezig = false; }
  }
  // van uitkomst naar plan. In skidag staat waarom elke stop erin zit en wat er nodig is voor een andere dag; nooit waar je slaapt
  function erin(p, r, z, t0, d) { const { u, stops } = r; return y.zet({ ...p, dag: d, start: r.start, startZelf: true, max: r.max, geenSleep: r.geenSleep, stops, skidag: { w: z.w, vaart: z.vaart, eten: z.eten, max: z.max, lift: z.lift, kort: z.kort, start: t0, echt: r.start, red: r.redenen, zegt: r.zegt, begin: r.thuisTip ? r.stops[0].n : null, gehad: [...(z.gehad || []), r.pistes].slice(-5) } }, u), true; }
  async function maakDag(extra) {
    if (bezig) return; const z = { w: k.w, vaart: k.vaart, eten: k.eten, ...extra }, d = dagNu(), t0 = start(), p = naar && y.plan()?.id === naar ? y.plan() : null; uitleg = null; const b = maak(z, d, t0); blad(); const r = await b; if (!r) return; if (x.bladOp() !== 'skidag') return;
    if (!r.stops) { uitleg = r; return blad(); } erin(p || { id: y.nieuwId(), naam: 'Dagplan', groep: false, mijn: true, mee: [] }, r, z, t0, d);
  }
  // nog een dag met dezelfde wensen, in hetzelfde plan
  async function ander(schoon) {
    const p = y.plan(), z = p?.skidag; if (!z || bezig) return; const nu = p.dag === vandaag() ? Math.min(960, Math.ceil(nuSec() / 900) * 15) : 0, t0 = Math.max(nu, p.start === z.echt ? z.start : p.start), u = schoon ? { ...z, gehad: [], lift: undefined } : z, b = maak(u, p.dag, t0); document.querySelectorAll('[data-do="skander"]').forEach(e => { e.innerHTML = wacht; }); const r = await b; if (!r || y.plan()?.id !== p.id || x.bladOp() !== 'plan') return;
    if (!r.stops) { melding(r.zegt[0]); return y.zet(p); } erin(p, r, u, t0, p.dag); if (!schoon) melding('Dit is een andere dag.', 'Vorige', () => { if (y.plan()?.id === p.id) y.zet(p); });
  }

  const mag = p => p.skidag && p.mijn;
  return {
    kop: p => !mag(p) ? '' : `${p.skidag.zegt.map(t => tip(esc(t), '', 'let')).join('')}${p.skidag.begin && !S.thuis ? `<button class="tip wgps" data-do="skthuis:plan">${icoon('huis')}<div>Je dag begint bij ${esc(p.skidag.begin)}. Zeg waar je slaapt, dan gaat hij van huis tot huis.</div></button>` : ''}<div class="kn twee"><button class="k" data-do="skander" aria-live="polite">${bezig ? wacht : `${icoon('wissel')}Andere dag`}</button><button class="k" data-do="skwens">Andere wensen</button></div>`,
    reden: (p, s) => p.skidag?.red[s.t + s.id] || '',
    voet: p => p.skidag ? ' Breedte, sneeuw en hobbels zijn schattingen, en de zon telt alleen als het helder is. Of een restaurant open is weet de kaart niet. De borden en de pistedienst gaan altijd voor.' : '',
    // terug van Thuis instellen: opnieuw maken, nu van huis tot huis
    thuisKlaar() { const n = S.skidagNa; if (!n || S.planNa) return false; S.skidagNa = null; if (n === 'plan' && !S.thuis) return false; if (n === 'blad') { blad(); return true; } setTimeout(() => ander(true), 60); return false; },
    DOE: {
      skidag: () => { stil(); naar = null; uitleg = null; blad(); }, sknieuw: () => { stil(); naar = null; uitleg = null; k.w.nieuw = true; bewaar('skidag', k); blad(); }, // vanuit Jouw pistes: een dag met wat je nog niet had
      skwens: () => { stil(); const p = y.plan(), z = p.skidag; naar = p.id; dagK = p.dag; k = { w: structuredClone(z.w), vaart: z.vaart, eten: z.eten, start: z.start === VAART[z.vaart].start ? null : z.start }; uitleg = null; blad(); }, skmaak: () => maakDag(), skvoor: i => voorstel(+i), skander: () => ander(),
      sk: q => { const w = k.w; if (KLEUREN.includes(q)) { const l = new Set(w.kleuren || []); l.has(q) ? l.delete(q) : l.add(q); w.kleuren = l.size && l.size < 4 ? KLEUREN.filter(c => l.has(c)) : null; w.max = w.kleuren ? KLEUREN.indexOf(w.kleuren.at(-1)) : null; } else KNOP[q][2](w, !KNOP[q][1](w)); bewaarK(); },
      skvaart: v => { k.vaart = v; bewaarK(); }, sketen: () => { k.eten = !k.eten; bewaarK(); }, sktijd: v => { k.start = Math.max(420, Math.min(960, start() + 15 * v)); bewaarK(); }, skdag: d => { dagK = d; bewaarK(); }, skthuis: n => { S.planNa = true; S.skidagNa = n; openZoek('thuis'); },
    },
  };
}
