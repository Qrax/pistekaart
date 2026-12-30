// Hoe druk is het bij de liften: op de kaart, op het blad van een lift, op het blad Drukte en in je route.
// Het rekenen staat in rijen.js en rijschat.js, het delen in rijdeel.js. De afspraken staan in RIJEN.md.
// Twee dingen gaan altijd voor: een getal dat gemeten of gemeld is staat er met zijn leeftijd, en een verwachting ziet er anders uit en heet ook zo.
import { esc, meters, dag, nuSec, bewaar, haal, duur } from './hulp.js';
import { GB, haalData } from './gebied.js';
import { RIJ_DELEN } from './config.js';
import { WACHT, SOORT, afstand } from './route.js';
import { STAPPEN, zelfGoed } from './lifttijd.js';
import { fc, punt } from './kaart.js';
import { uur, RIJKLAS } from './drukte.js';
import { liftSleutel, rijNu, niveau, OUD } from './rijen.js';
import { verwacht, zetSchat } from './rijschat.js';
import { kanRij, deelRij, zetDeelRij, maakRijdeel } from './rijdeel.js';

const magDelen = () => RIJ_DELEN && kanRij() && deelRij(); // RIJ_DELEN uit (config.js): dan bestaat het delen hier niet

const BIJ = 300, CAMBIJ = 150; // zo dicht bij het instappunt sta je bij de lift; en zo dicht bij de top hoort een webcam bij de lift
export const KNOPPEN = [0, 5, 10, 20, 30, 45];  // minuten in de rij die je met een tik zet; alle zes staan ook in STAPPEN
const KL = ['#1a7f3c', '#b45309', '#c8102e'], KLEIN = ['loopband', 'touwlift'], LANG = 10; // vanaf zoveel minuten is een rij het noemen waard als de route eromheen gaat
// twee camera's hangen beneden en zien de rij van vier liften zelf. Alleen een link: het beeld blijft bij wie het maakt
const PL = ['chatel/pierre-longue', 'Pierre Longue'], RF = ['lesgets/depart-ranfoilly', 'Ranfoilly'], KIJK = { 'rochassons-stoeltjeslift@6.79,46.22': PL, 'chaux-des-rosees-stoeltjeslift@6.79,46.22': PL, 'ranfoilly-express-stoeltjeslift@6.68,46.14': RF, 'rosta-stoeltjeslift@6.68,46.14': RF };
const live = q => q?.van === 'gemeten' || q?.van === 'gemeld', foto = q => q?.van === 'rijcamera', echt = q => live(q) || foto(q); // echt: iemand of iets zag de rij, het is geen verwachting
const zwaar = q => q.min ?? q.reken, om = t => uur(Math.floor(nuSec(new Date(t)) / 60)); // om mee te rekenen en te sorteren. Wat een foto aan minuten geeft (reken) staat nergens op het scherm

export const geleden = ms => { const m = Math.max(0, Math.round(ms / 6e4)); return m < 2 ? 'net' : `${m} min geleden`; };
// "25 min", "Geen rij", "Al 20 min" als er nu nog iemand staat; een verwachting is nooit een precies getal: "Rond 20 min"
export const kortRij = q => foto(q) ? RIJKLAS[q.vol] : live(q) ? q.minstens ? `Al ${Math.round(q.min)} min` : q.min < 1 ? 'Geen rij' : `${Math.round(q.min)} min` : q.min < 5 ? 'Onder 10 min' : `Rond ${Math.round(q.min)} min`;
// de vorm zegt hetzelfde als de kleur: rond is rustig, een vak is gewoon, een punt aan twee kanten is druk
export function vorm(n, x, y, b, h) {
  if (n === 2) { const p = Math.min(h * .36, b / 3); return `M${x + p} ${y}H${x + b - p}L${x + b} ${y + h / 2}L${x + b - p} ${y + h}H${x + p}L${x} ${y + h / 2}Z`; }
  const r = n === 0 ? h / 2 : h * .2; return `M${x + r} ${y}H${x + b - r}A${r} ${r} 0 0 1 ${x + b} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + b - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}
export const merkje = q => `<svg class="rijm" viewBox="0 0 20 20" aria-hidden="true" data-n="${q.niveau}"${q.van === 'verwacht' ? ' data-schat' : ''}><path d="${vorm(q.niveau, 2.5, 2.5, 15, 15)}"/></svg>`;

export function maakRijen(x) {
  const { S, D, F, map, stand, toon, toonFilter, toonLift, vak, icoon, tip, schakel, melding, cams, bladOp, versheid, SOORTNAAM } = x;
  const schatten = new Map();
  // meten, melden en ophalen doet rijdeel.js; is er iets nieuws, dan roept die ons
  const deel = RIJ_DELEN ? maakRijdeel({ liften: () => D.liften, tekst: () => x.spoor(), loopt: () => x.loopt(), bij: () => vers() }) : null, binnen = n => deel?.rijen(n) || null;

  // ---------- wat we van een lift weten
  const zelf = id => { const q = haal('rijzelf', {})[id]; return zelfGoed(q, dag(new Date())) && q.g === GB.id && (q.n ?? null) === (D.liften[id].naam || null) ? q : null; };
  // de camera's die tellen staan allemaal boven aan een lift: ze zien wie eruit komt of langs rijdt, niet wie beneden in de rij staat. Dus nooit een rij noemen, en nooit in plaats van de verwachting: hooguit een regel erbij
  const camTop = D.liften.map(l => (GB.cams || []).filter(c => c.tel && c.ll && !c.ca && afstand(c.ll, l.c.at(-1)) < CAMBIJ).map(c => c.id)[0]);
  const boven = id => { const s = camTop[id] && cams.nu(camTop[id]); return s?.vers && s.niveau != null && s.z !== 0 ? `Boven is het ${['rustig', 'gewoon', 'druk'][s.niveau]}, geteld op de webcam om ${uur(s.m)}` : ''; };
  // true: open. null: we weten het niet (geen stand, of deze lift staat er niet in). false: dicht of nog niet open
  const open = id => { const s = stand.lift(id); return !s || s.oud ? GB.stand && stand.vanVandaag && stand.nacht ? false : null : s.s === 'o' && s.reden !== 'voor'; };
  function schat(id, ms) { const k = `${id}|${Math.floor(ms / 9e5)}`; if (!schatten.has(k)) { if (schatten.size > 4000) schatten.clear(); { const w = stand.lift(id), u = w && !w.oud && w.van != null && w.tot != null ? { van: w.van, tot: w.tot } : null; schatten.set(k, verwacht(D.liften[id], ms, u)); } } return schatten.get(k); }
  // de rij van nu, of null. Wat je zelf net zette telt mee als melding, ook als je niet deelt
  function nu(id) {
    const l = D.liften[id], o = open(id), n = Date.now(); if (!l || l.weg || o === false) return null; const z = zelf(id), k = liftSleutel(l); let rijen = binnen(n);
    if (z?.t && n - z.t < OUD) { const al = rijen?.get(k) || []; if (!al.some(q => q[2] === 'z' && Math.abs(q[0] - z.t) < 12e4)) rijen = new Map(rijen || []).set(k, [...al, [z.t, z.m, 'z']]); }
    const q = rijNu(l, { nu: n, rijen, rijcam: cams.rij?.(l, n), schat: o ? schat(id, n) : null }); return q && z?.t && n - z.t < OUD && q.t <= z.t + 12e4 ? { ...q, min: z.m, niveau: niveau(z.m), van: 'gemeld', t: z.t, minstens: false, ik: true } : q; // zette je het net zelf, dan zie je jouw getal en niet het midden met dat van een ander
  }
  const bron = q => foto(q) ? `Op de foto van ${om(q.t)}` : q.van === 'verwacht' ? 'Verwacht, niet gemeten' : `${q.ik ? 'Door jou gezet' : q.van === 'gemeten' ? 'Gemeten' : 'Gemeld'}, ${geleden(Date.now() - q.t)}`;

  // ---------- voor de route: seconden in de rij, of null als de routeplanner het zelf mag weten
  // Wat net gemeten of gemeld is gaat voor, als je er binnen drie kwartier bent. Dan wat je zelf zette, dan de verwachting voor het uur dat je er bent. Is die er niet, dan geldt wat Mijn dag bij deze lift mat
  const sec = min => Math.max(45, Math.round(min * 60)), KORT = 4; // zegt de schatting geen rij, dan stond je in het echt nog 1 tot 11 minuten (RIJEN.md, kop Schatting)
  function voorRoute(modus) {
    const n = Date.now(), klok = nuSec(), vandaag = dag(new Date()), had = new Map(), nul = n - klok * 1000, net = id => { if (!had.has(id)) { const q = modus === 'nu' ? nu(id) : null; had.set(id, echt(q) ? q : null); } return had.get(id); };
    return (id, t, d, o) => {
      const z = zelf(id), hier = (d || vandaag) === vandaag && (t ?? klok) - klok < OUD / 1000, q = hier ? net(id) : null; if (q && !(z && (z.t || 0) > q.t)) return sec(zwaar(q));
      if (z) return sec(z.m); if (t == null && modus !== 'nu') return null;
      const e = schat(id, nul + (Date.parse(d || vandaag) - Date.parse(vandaag)) + (t ?? klok) * 1000); return e?.min == null ? null : sec(Math.max(KORT, e.min));
    };
  }
  // verandert er iets aan de rijen, dan verandert dit ook: plannen en rondjes onthouden hun uitkomst zolang het gelijk blijft
  const metFoto = D.liften.filter(l => KIJK[liftSleutel(l)]), merk = () => JSON.stringify([[...binnen() || []].map(([k, l]) => [k, l[0]?.[0]]), haal('rijzelf', {}), geladen, metFoto.map(l => cams.rij?.(l)?.t)]);
  // welke rijen gaat deze route uit de weg? zoek(o) geeft de route met andere opties. Alleen zeggen als het echt tijd scheelt
  function omweg(r, o, zoek) {
    if (!r?.stappen || !o.rij || !D.liften.some(l => { const q = l.naam && nu(l.id); return q && zwaar(q) >= LANG; })) return [];
    const p = zoek({ ...o, rij: undefined, wacht: WACHT, wachtLift: undefined }), van = r => r.stappen.filter(s => s.s === SOORT.LIFT), er = new Set(van(r).map(s => s.ref)); if (!p?.stappen) return [];
    const mis = van(p).filter(s => !er.has(s.ref)).map(s => ({ s, q: nu(s.ref) })).filter(m => m.q && (foto(m.q) ? m.q.vol > 1 : m.q.min >= LANG)); if (!mis.length) return [];
    const echt = p.sec + van(p).reduce((a, s) => a + (o.rij(s.ref, null, o.dag, o) ?? o.wachtLift?.[s.ref] ?? o.wacht ?? WACHT) - WACHT, 0), win = echt - r.sec; if (win < 120) return [];
    const { s, q } = mis.sort((a, b) => zwaar(b.q) - zwaar(a.q))[0]; return [['kalm', `Deze route gaat om de rij bij <b>${esc(D.liften[s.ref].naam)}</b> heen. ${foto(q) ? `Daar staat een lange rij, op de foto van ${om(q.t)}` : live(q) ? `Die is rond ${Math.round(q.min)} min, ${bron(q)[0].toLowerCase() + bron(q).slice(1)}` : `Daar verwacht de kaart rond ${Math.round(q.min)} min`}. Dat scheelt rond ${duur(win)}.`, 'rij', 'boven']];
  }
  // onder de stappen: welke rijen echt gemeten of gemeld zijn. Dat de rest een verwachting is staat al in wachtTekst()
  function zin(r) {
    const l = [...new Map((r?.stappen || []).filter(s => s.s === SOORT.LIFT && !zelf(s.ref) && s.wacht >= 45).map(s => [s.ref, nu(s.ref)])).entries()].filter(([, q]) => echt(q)), g = l;
    return g.length ? `De rij bij ${g.slice(0, 3).map(([id, q]) => `${esc(D.liften[id].naam || SOORTNAAM[D.liften[id].soort])} is ${foto(q) ? `gezien op de foto van ${om(q.t)}` : `${q.van} (${geleden(Date.now() - q.t)})`}`).join(', ')}.` : '';
  }

  // ---------- op het blad van een lift
  function kopIn(id) { const q = nu(id), b = boven(id), c = b ? `<small>${b}</small>` : ''; if (!q) return c && `<span>${c}</span>`; const t = foto(q) ? RIJKLAS[q.vol] : live(q) ? q.minstens ? `Iemand staat hier al ${Math.round(q.min)} min` : q.min < 1 ? 'Geen rij' : `Rij van ${Math.round(q.min)} min` : q.min < 5 ? 'Waarschijnlijk geen lange rij' : `Verwacht rond ${Math.round(q.min)} min rij`; return `${merkje(q)}<span><b>${t}</b><small>${q.van === 'verwacht' ? 'Een schatting voor dit uur, niet gemeten' : bron(q)}${foto(q) && q.verwacht != null ? `. Verwacht ${q.verwacht < 5 ? 'onder 5' : `rond ${q.verwacht}`} min` : ''}</small>${c}</span>`; }
  const kop = id => `<div class="rijnu" data-rij="k${id}">${kopIn(id)}</div>`;
  const kijk = id => { const k = KIJK[liftSleutel(D.liften[id])]; return k ? `<a class="rijkijk" href="https://app.webcam-hd.com/${k[0]}" target="_blank" rel="noopener">${icoon('camera')}<span>Kijk zelf naar de rij<small>Webcam ${k[1]}</small></span></a>` : ''; };
  const hier = id => !!S.gps && S.binnen !== false && Date.now() - S.gps.t < 18e4 && afstand(S.gps.ll, D.liften[id].c[0]) < BIJ && open(id) !== false;
  function blok(id, rekent) { // rekent: { sec, van } uit app.js, waar je route nu mee rekent
    const z = zelf(id), er = hier(id), m = Math.round(rekent.sec / 60), w = { foto: '', nu: 'Dat is net gemeten of gemeld.', gemeten: 'Dat mat Mijn dag bij jou.', verwacht: 'Dat is wat de kaart voor nu verwacht.', dagen: 'Dat is het midden van jouw laatste dagen.', schatting: 'Een schatting, hier is nog niets gemeten.' }[rekent.van];
    return `<div class="groep rijvak"><p id="rijt${id}">${er ? 'Hoe lang is de rij nu?' : 'In de rij bij deze lift'}</p><div class="rijk" role="group" aria-labelledby="rijt${id}">${KNOPPEN.map((k, i) => `<button class="opt" data-do="rijzet:${id}:${k}" aria-pressed="${z?.m === k}" aria-label="${k ? `${k} minuten${i === KNOPPEN.length - 1 ? ' of langer' : ''}` : 'Geen rij'}">${k ? `<b>${k}${i === KNOPPEN.length - 1 ? '+' : ''}</b><small>min</small>` : '<b>Geen</b><small>rij</small>'}</button>`).join('')}</div></div>
      <p class="bij na">${z && rekent.van !== 'zelf' ? `Je zette zelf ${z.m ? z.m + ' min' : 'geen rij'}. Je route rekent nu met wat er daarna ${rekent.van === 'foto' ? 'op de foto stond' : 'gemeten is'}.` : z ? `Door jou gezet. Je route rekent ermee tot en met overmorgen${deel || KIJK[liftSleutel(D.liften[id])] ? ', of tot er iets nieuwers is' : ''}.` : `Je route rekent hier met ${rekent.van === 'foto' ? 'de rij op de foto' : rekent.van === 'verwacht' && m < 5 ? 'bijna geen rij' : `rond ${m} min`}. ${w} ${er ? magDelen() ? 'Tik aan hoe het nu is, dan ziet iedereen met de kaart het.' : 'Tik aan hoe het nu is, dan klopt je route.' : 'Stond je langer of korter? Tik het aan.'}`}</p>${z ? `<button class="k" data-do="rijweg:${id}">Terug naar de schatting</button>` : ''}`;
  }
  function zet(id, m) {
    const l = haal('rijzelf', {}); if (m == null) delete l[id]; else if (STAPPEN.includes(m)) l[id] = { m, d: dag(new Date()), n: D.liften[id].naam || null, g: GB.id, t: Date.now() }; else return; bewaar('rijzelf', l);
    const deelt = m != null && hier(id) && magDelen() && deel.meld(D.liften[id], m); laag(); toonLift(id); if (m != null) melding(deelt ? 'Dank je. Iedereen met de kaart ziet het nu.' : 'Je route rekent er nu mee.');
  }

  // ---------- het blad Drukte
  let meer = null; const alles = () => D.liften.filter(l => l.naam && !l.weg && !KLEIN.includes(l.soort) && l.len > 250).map(l => ({ l, q: nu(l.id), d: S.gps && S.binnen ? afstand(S.gps.ll, l.c[0]) : null })).filter(r => r.q);
  const groot = r => (+r.l.perUur || 0) + (['gondel', 'kabelbaan'].includes(r.l.soort) ? 3000 : r.l.soort === 'stoeltjeslift' ? 2000 : 0);
  // met gps dichtbij eerst; anders eerst wat gemeten is, en dan de langste rij of de grootste lift
  const volgorde = n => (a, b) => a.d != null ? a.d - b.d : echt(b.q) - echt(a.q) || (n === 2 ? zwaar(b.q) - zwaar(a.q) : 0) || groot(b) - groot(a);
  const rij = r => `<button class="rij" data-do="open:l:${r.l.id}">${vak(r.l.soort)}<span class="m"><b>${esc(r.l.naam)}</b><small>${esc(r.l.station)}${r.d != null ? ` · ${meters(r.d)}` : ''}</small></span><span class="r rijr"><b class="cijfer">${merkje(r.q)}${kortRij(r.q)}</b><small>${r.q.van === 'verwacht' ? 'verwacht' : foto(r.q) ? `foto ${om(r.q.t)}` : geleden(Date.now() - r.q.t)}</small></span></button>`;
  function lijstIn() {
    const l = alles(), KOP = [['Nu druk', 2], ['Nu rustig', 0], ['Ertussenin', 1]], g = l.filter(r => live(r.q)).length, f = l.filter(r => foto(r.q)).length, bij = (n, t) => `bij ${n} ${n === 1 ? 'lift' : 'liften'} ${t}`, zin = [g && bij(g, `is de rij net ${deel ? 'gemeten of gemeld' : 'door jou gezet'}`), f && bij(f, 'staat de rij op een foto')].filter(Boolean).join(', ');
    if (!l.length) return tip(!GB.stand ? 'Voor dit gebied weet de kaart niet welke liften draaien.' : !stand.vanVandaag ? 'Er is geen stand van vandaag, dus de kaart weet niet welke liften draaien.' : nuSec() > 15 * 3600 || nuSec() < 8 * 3600 ? 'De liften staan nu stil. Overdag zie je hier waar het rustig is en waar je lang staat.' : 'Er is nu nog niets over de rijen bekend.', 'kalm', 'klok');
    return `<p class="bij">${l[0].d != null ? 'Dichtbij eerst. ' : ''}${zin ? `${zin[0].toUpperCase() + zin.slice(1)}, de rest is een verwachting.` : deel ? 'Er is nu nergens een rij gemeten, dus dit is een verwachting.' : 'Dit is wat de kaart voor nu verwacht, geen meting.'}</p>${KOP.map(([t, n]) => { const r = l.filter(r => r.q.niveau === n).sort(volgorde(n)), k = meer === n ? r.length : 5; return r.length ? `<h3 class="kopje">${t}</h3><div class="groep">${r.slice(0, k).map(rij).join('')}${r.length > k ? `<button class="rij kaal" data-do="rijmeer:${n}"><span class="m rijmeer">Alle ${r.length} liften</span></button>` : ''}</div>` : ''; }).join('')}`;
  }
  function toonDrukte() {
    haalOp(); toon(`<h2>Drukte</h2><div data-rij="lijst">${lijstIn()}</div>${cams.geteld?.() || ''}
      <h3 class="kopje">Op de kaart</h3><div class="groep">${laagRij('rijlaagd')}</div>${uitleg()}
      <p class="bij na">${deel ? 'Gemeten wordt het door telefoons met Mijn dag aan, zonder naam. ' : 'De verwachting komt van hoeveel mensen een lift aankan, waar hij staat, de dag en het uur. Ze kan er tien minuten naast zitten. '}Sta je zelf in een rij? Tik op de lift en zet hoe lang.</p>`, { id: 'druk', vol: true });
  }
  // bovenaan Meer: meteen wat er te zeggen is
  function deurIn() { const l = alles(), b = l.filter(r => r.q.niveau === 2).sort((a, c) => echt(c.q) - echt(a.q) || zwaar(c.q) - zwaar(a.q))[0]; return !l.length ? 'Waar je lang staat, en waar niet' : b ? `Langst: ${esc(b.l.naam)}, ${kortRij(b.q).toLowerCase()}${echt(b.q) ? '' : ' verwacht'}` : 'Nergens een lange rij verwacht'; }
  // zonder schatting en zonder delen (een ander gebied) valt er niets te laten zien: dan blijven alleen de knoppen op het blad van een lift over
  const kan = !!GB.schil || RIJ_DELEN;
  const deur = () => { if (!kan) return ''; haalOp(); return `<div class="groep rijdeur"><button class="rij pijl" data-do="drukte"><span class="bord vk" style="--k:#c8102e">${icoon('rij')}</span><span class="m"><b>Drukte bij de liften</b><small data-rij="deur">${deurIn()}</small></span></button></div>`; };

  // ---------- op de kaart
  const aan = () => F.rijen !== false, laagRij = (doe = 'rijlaag') => schakel(doe, aan(), 'Drukte bij de liften', { uitleg: 'Hoe lang je ongeveer in de rij staat' });
  const uitleg = () => aan() ? `<div class="rijl">${[0, 1, 2].map(n => `<span>${merkje({ niveau: n, van: 'gemeten' })}${['Tot 5 min', '5 tot 15 min', 'Vanaf 15 min'][n]}</span>`).join('')}<span>${merkje({ niveau: 1, van: 'verwacht' })}Open rand: verwacht, niet gemeten</span>${D.liften.some(l => foto(nu(l.id))) ? '<span>Kort, lang of vol: gezien op een foto</span>' : ''}</div>` : '';
  // een plaatje per getal: drie keer zo groot getekend, dan is het op elke telefoon scherp. De witte rand houdt het leesbaar op de donkere kaart en op de foto's
  function plaatje(q) {
    const e = q.van !== 'verwacht', n = Math.round(q.min), t = foto(q) ? ['leeg', 'kort', 'lang', 'vol'][q.vol] : e ? q.minstens ? n + '+' : n < 1 ? '0' : String(n) : n < 5 ? '<10' : '±' + n, id = `rij-${e ? 'e' : 's'}${q.niveau}-${t}`; if (map.hasImage(id)) return id;
    const c = document.createElement('canvas'), g = c.getContext('2d'), f = "700 13.5px Inter, -apple-system, 'Helvetica Neue', sans-serif", f2 = f.replace('700 13.5', '600 9.5'), min = live(q), h = 20; g.font = f; const w1 = g.measureText(t).width; g.font = f2; const w2 = min ? g.measureText('min').width + 2 : 0, b = Math.ceil(w1 + w2 + (q.niveau === 2 ? 18 : 13)), W = b + 6, H = h + 6;
    c.width = W * 3; c.height = H * 3; g.scale(3, 3); g.lineJoin = 'round'; const p = new Path2D(vorm(q.niveau, 3, 3, b, h)); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(p); g.fillStyle = e ? KL[q.niveau] : '#fff'; g.fill(p); if (!e) { g.strokeStyle = KL[q.niveau]; g.lineWidth = 1.8; g.setLineDash([3.2, 2]); g.stroke(p); }
    g.fillStyle = e ? '#fff' : KL[q.niveau]; g.textBaseline = 'alphabetic'; const x0 = 3 + (b - w1 - w2) / 2, y0 = 3 + h / 2 + 4.8; g.font = f; g.fillText(t, x0, y0); if (min) { g.font = f2; g.fillText('min', x0 + w1 + 2, y0); }
    map.addImage(id, { width: W * 3, height: H * 3, data: new Uint8Array(g.getImageData(0, 0, W * 3, H * 3).data.buffer) }, { pixelRatio: 3 }); return id;
  }
  // het getal staat aan de kant waar de lift niet heen gaat: beginnen er twee op dezelfde plek, dan zie je zo bij welke het hoort
  const KANT = [['bottom', 0, -9], ['bottom-left', -3, -7], ['left', 11, 0], ['top-left', -3, 7], ['top', 0, 11], ['top-right', 3, 7], ['right', -11, 0], ['bottom-right', 3, -7]]; // noord, noordoost, oost en zo verder
  const kant = D.liften.map(l => { const [a, b] = [l.c[0], l.c.at(-1)], x = (a[0] - b[0]) * Math.cos(a[1] * Math.PI / 180), y = a[1] - b[1]; return Math.round((Math.atan2(x, y) * 4 / Math.PI + 8)) % 8; });
  let was = '';
  function laag() {
    // staat het blad van een lift open, dan gaat het om die: wat er vlak naast begint gaat even weg
    if (!klaar) return; const kies = D.liften[/^l(\d+)$/.exec(bladOp() || '')?.[1]], p = !aan() ? [] : D.liften.filter(l => !kies || l === kies || afstand(l.c[0], kies.c[0]) > CAMBIJ).map(l => ({ l, q: nu(l.id) })).filter(r => r.q).map(({ l, q }) => ({ l: l.id, b: plaatje(q), a: KANT[kant[l.id]][0], o: KANT[kant[l.id]].slice(1), z: l === kies || echt(q) || q.niveau === 2 ? 0 : q.niveau === 1 ? 1 : 2, p: (l === kies ? -200 : echt(q) ? 0 : 200) - zwaar(q) - groot({ l }) / 1e4 }));
    const k = JSON.stringify(p); if (k === was) return; was = k; const d = fc(p.map(q => punt(D.liften[q.l].c[0].slice(0, 2), q))); if (map.getSource('rijen')) return map.getSource('rijen').setData(d); if (!p.length) return; map.addSource('rijen', { type: 'geojson', data: d });
    // uitgezoomd alleen waar het druk is en wat gemeten is
    map.addLayer({ id: 'n-rij', type: 'symbol', source: 'rijen', minzoom: 11, filter: ['<=', ['get', 'z'], ['step', ['zoom'], 0, 12.8, 1, 14.2, 2]], layout: { 'icon-image': ['get', 'b'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 11, .82, 14, 1.06], 'icon-anchor': ['get', 'a'], 'icon-offset': ['get', 'o'], 'icon-padding': 1, 'symbol-sort-key': ['get', 'p'] } }, map.getLayer('route-waas') ? 'route-waas' : undefined);
  }
  // wie het getal aantikt bedoelt de lift
  const raak = pt => { if (!map.getLayer('n-rij')) return null; const f = map.queryRenderedFeatures([[pt.x - 5, pt.y - 5], [pt.x + 5, pt.y + 5]], { layers: ['n-rij'] })[0]; return f ? { source: 'liften', properties: { l: f.properties.l } } : null; };

  // ---------- bijhouden
  function vers() { laag(); for (const e of document.querySelectorAll('[data-rij]')) { const w = e.dataset.rij, h = w === 'lijst' ? lijstIn() : w === 'deur' ? deurIn() : kopIn(+w.slice(1)); if (e.h_ !== h && e.innerHTML !== h) e.innerHTML = e.h_ = h; } }
  function haalOp() { const n = nuSec(); if (n < 8 * 3600 || n > 17.5 * 3600) return; cams.haalDrukte?.(); if (deel) Promise.resolve(deel.ververs()).then(vers).catch(() => {}); } // die let zelf op hoe vaak
  let geladen = false; if (GB.schil) haalData('rijschat').then(d => { zetSchat(d); geladen = true; schatten.clear(); vers(); }).catch(() => {}); // de schatting is er alleen voor Portes du Soleil
  let klaar = false; const kijkt = () => aan() || ['druk', 'route', 'meer'].includes(bladOp()) || /^l\d/.test(bladOp() || '');
  function begin() { klaar = true; deel?.start(); laag(); haalOp(); document.fonts?.load("700 13px Inter").catch(() => {}); setInterval(() => { if (document.hidden) return; if (kijkt()) haalOp(); vers(); }, 60e3); addEventListener('online', () => { if (kijkt()) haalOp(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden && kijkt()) { haalOp(); vers(); } }); addEventListener('pkbewaar', e => { if (['stand', 'rijzelf', 'drukte'].includes(e.detail)) setTimeout(vers); }); }
  const heeft = () => geladen; // is er een verwachting voor dit gebied
  const zetLaag = na => () => { F.rijen = !aan(); bewaar('filter', F); haalOp(); laag(); na(); };
  return { nu, voorRoute, merk, omweg, zin, kop, kijk, blok, hier, heeft, deur, raak, laag, begin, live, zelf, haalOp, laagRij: () => kan ? laagRij() + uitleg() : '', deelRij: () => !RIJ_DELEN || !kanRij() ? '' : schakel('rijdeel', deelRij(), 'Deel je wachttijd', { uitleg: 'Welke lift, hoeveel minuten en hoe laat. Zonder naam, en nooit waar je verder bent' }),
    DOE: { ...(kan ? { drukte: () => { x.klein(); x.tabAan('meer'); toonDrukte(); } } : {}), rijmeer: n => { meer = +n; toonDrukte(); }, rijlaag: zetLaag(toonFilter), rijlaagd: zetLaag(toonDrukte), rijzet: (id, m) => zet(+id, +m), rijweg: id => zet(+id), rijdeel: () => { zetDeelRij(!deelRij()); x.instel(); } } };
}
