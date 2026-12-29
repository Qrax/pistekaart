// Plan mijn dag: van een wens naar een hele skidag. Van huis naar de lift, pistes die passen en op elkaar volgen, eten rond het middaguur, op tijd thuis.
// Alleen rekenwerk, geen scherm. Eerst kiezen we op geschatte reistijd van piste naar piste (bereik uit wens.js), daarna rekent plan.js de dag echt door.
// Klopt er dan iets niet, dan kiezen we opnieuw zonder dat stuk. De uitkomst is een rij stops, dus gewoon een dagplan.
import { getal, norm } from './hulp.js';
import { GB } from './gebied.js';
import { afstand, SOORT, TEMPO } from './route.js';
import { rit, rekenen, lukken, ineens } from './plan.js';
import { bereik, einden, zoekWens, KLEUREN, LIFTNAAM } from './wens.js';
import { hoort, schat, soort, zonUren, zinTijd } from './sneeuw.js';

const heeftLift = (net, b) => net.r.some(e => e[2] === SOORT.LIFT && b.best[e[0]] < 9000);
// n: hoogstens zoveel pistes, voor: hoogstens zoveel voor het eten, eet: minuten aan tafel, rust: minuten na elke piste, klaar: dan is de laatste piste uit, start: gewone vertrektijd. Tijden in minuten op de dag
export const VAART = { rustig: { n: 5, voor: 3, eet: 90, rust: 15, klaar: 900, start: 600 }, gewoon: { n: 7, voor: 4, eet: 60, rust: 5, klaar: 930, start: 540 }, vol: { n: 12, voor: 6, eet: 45, rust: 0, klaar: 975, start: 510 } };
export const EET = [720, 810], SPELING = 30; // eten tussen 12:00 en 13:30, en minstens een half uur over voor de laatste lift
const SLEEP = ['sleeplift', 'touwlift'], KANDIDATEN = 30, BREED = 45, REIS = .55, EEN = KLEUREN.map((k, i) => ['groene', 'blauwe', 'rode', 'zwarte'][i]), LUCHT = 25, GEENPISTE = /snow ?cross|board(?:er)? ?cross|snow ?park|\bstade\b|champ de ski/i, SNEEUW = { ijzig: -12, papperig: -8, zacht: -2, hard: -3, vers: 4 }, SNEEUWZIN = { ijzig: 'kans op ijs', papperig: 'waarschijnlijk papperig', vers: 'verse sneeuw' };
const en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1), hoofd = t => t && t[0].toUpperCase() + t.slice(1);

// waar kom je op de berg als je van huis gaat, en hoe lang duurt dat: te voet over straat en met hooguit twee bussen. Terug naar huis rekenen we even lang
export function* instap(net, ll, o, t0) {
  const B = net.bus, uit = new Map(), kan = (k, sec) => { if (sec < (uit.get(k) ?? 5400)) uit.set(k, sec); }; if (!B || !net.inDorp(ll, true)) { for (const q of net.thuisRond(ll, true)) kan(q.k, q.sec); return [...uit].map(([k, sec]) => ({ k, sec })); }
  const n = net.k.length, p = B.metHoogte(ll), S = net.straat(p, p, { A: true, Z: true, max: 2500 }, net.rond(p, 350, true), []).S, best = new Map(); let nu = []; for (const q of S) q.k < n ? kan(q.k, q.sec) : nu.push([q.k - n - 1, q.sec]); yield;
  for (let ronde = 0; ronde < 2 && !o.geenBus; ronde++) {
    const verder = new Map(); for (const [h, s] of nu) for (const [pi, i] of B.bijHalte[h]) { const q = B.p[pi], v = B.volgende(pi, i, t0 + s, o.dag, 60); if (v) for (let j = i + 1; j < q.h.length; j++) { const sec = s + v.wacht + (q.t[j] - q.t[i]) * 60; if (sec < (best.get(q.h[j]) ?? 5400) && !q.geenUit?.includes(j)) { best.set(q.h[j], sec); verder.set(q.h[j], sec); } } }
    nu = []; for (const [h, s] of verder) { for (const q of net.knopenBij(h)) kan(q.k, s + q.sec); nu.push([h, s]); if (!ronde) for (const q of B.over(h)) nu.push([q.h, s + q.sec]); yield; }
  }
  return [...uit].map(([k, sec]) => ({ k, sec }));
}

/* x = { wens: uit leesWens, vaart: 'rustig' | 'gewoon' | 'vol', start: minuten, dag, thuis: { ll } of null, eten (standaard ja), net, pd, liften, plekken, so (soort.json),
     max: de moeilijkste kleur onderweg als die anders mag zijn dan in de wens, lift: nummer van de lift waar de dag begint en eindigt in plaats van thuis,
     o: de opties waar het plan straks mee rekent (max, tempo, wacht, bord, en lift() en piste() als de stand bekend is), weer, druk(p), melding(p), mist: Set van pistes die je nog niet reed (bij wens.nieuw), niet: [[nummers van pistes]] van dagen die je al zag }
   Geeft { stops, redenen: { p12: 'waarom' }, zegt: [wat niet lukte], thuisTip, start, max, geenSleep, u: uitkomst van reken, pistes: [nummers] }. Lukt er niets, dan is stops null en staat in zegt waarom. In voorstel staat dan wat wel lukt, want dat is echt uitgerekend:
     { s: 'ruimer', max } onderweg iets moeilijkers, { s: 'kleur', kleuren } een kleur erbij, { s: 'lift', id, n, ver, kleuren? } bij een andere lift beginnen (met die kleuren), { s: 'kort', n } een korte dag met n pistes.
   Een andere dag: nog een keer, met de pistes van de vorige dagen in niet. */
export const maakDag = x => ineens(maken(x));
export function* maken(x) {
  const d = yield* proef(x), { zoek, ...uit } = d; if (d.stops || !zoek) return uit;
  // ---------- het lukt zo niet: uitrekenen wat wel lukt. Nooit meer dan een kleur moeilijker dan gevraagd, en wie groen vraagt krijgt nooit rood
  const w = x.wens, eigen = w.max ?? x.o.max ?? 2, voorstel = [], meer = w.kleuren && eigen < 3 ? { ...w, kleuren: [...w.kleuren, KLEUREN[eigen + 1]], max: eigen + 1 } : null, lukt = function* (y) { const r = yield* proef({ ...x, ...y }); return r.stops ? r : null; }, max = Math.max(1, x.max ?? eigen);
  if (eigen > 0 && max === eigen && max < 3 && (yield* lukt({ max: max + 1 }))) voorstel.push({ s: 'ruimer', max: max + 1 });
  if (!voorstel.length && meer && (yield* lukt({ max: undefined, wens: meer }))) voorstel.push({ s: 'kleur', kleuren: meer.kleuren });
  // een andere lift om te beginnen: dichtstbij eerst, en niet nog een keer op een plek die net niet lukte. Lukt dat nergens, dan met een kleur erbij
  const hier = x.thuis?.ll || zoek.van.ll, lijst = startLiften(x, hier).filter(l => !zoek.knopen.has(l.k)), elders = function* (y) { const gehad = [zoek.van.ll]; for (const l of lijst) { if (gehad.length > 7) return; if (gehad.some(q => afstand(q, l.ll) < 600)) continue; gehad.push(l.ll); if (yield* lukt({ ...y, lift: l.id })) return { s: 'lift', id: l.id, n: l.n, ver: x.thuis?.ll ? l.ver : null }; } };
  const l = yield* elders({}); if (l) voorstel.push(l); if (!voorstel.length && meer) { const l = yield* elders({ max: undefined, wens: meer }); if (l) voorstel.push({ ...l, kleuren: meer.kleuren }); }
  if (!voorstel.length) { const r = yield* lukt({ kort: true }); if (r) voorstel.push({ s: 'kort', n: r.pistes.length }); }
  // ---------- waarom niet, en wat wel. Alleen wat net bleek te kloppen
  const v = Object.fromEntries(voorstel.map(q => [q.s, q])), van = zoek.van.thuis ? 'je huis' : kortNaam(zoek.van.n), kl = w.kleuren ? `met alleen ${w.kleuren.join(' of ').replace(/ of (?=.* of )/g, ', ')} ` : '', zegt = [];
  zegt.push(v.ruimer ? `Vanaf ${van} lukt een hele dag niet zonder een ${EEN[v.ruimer.max]} piste onderweg.` : v.kleur ? `Vanaf ${van} zijn er te weinig ${en(w.kleuren.map(k => EEN[KLEUREN.indexOf(k)]))} pistes voor een hele dag. Met ${v.kleur.kleuren.at(-1)} erbij lukt het wel.` : `Vanaf ${van} lukt ${kl}geen hele dag${zoek.waarom ? `: ${zoek.waarom}` : ''}.`);
  if (v.lift) zegt.push(`Begin je bij ${v.lift.n}${v.lift.kleuren ? ` en mag ${v.lift.kleuren.at(-1)} erbij` : ''}, dan lukt het ${voorstel.length > 1 ? 'ook' : 'wel'}.${v.lift.ver ? ` Dat is hemelsbreed ${v.lift.ver < 1500 ? `${Math.round(v.lift.ver / 100) * 100} m` : `${Math.round(v.lift.ver / 1000)} km`} van je huis.` : ''}`); if (v.kort) zegt.push(`Een korte dag met ${v.kort.n === 1 ? '1 piste' : `${v.kort.n} pistes`} lukt wel.`);
  if (!voorstel.length) zegt.push(`Ook ${eigen > 2 ? '' : 'met een kleur erbij of '}vanaf een andere lift lukt het niet. Vraag iets minder, vertrek eerder of kies een andere dag.`);
  return { ...uit, zegt: [...(zoek.ver ? [`Vanaf je huis vindt de kaart geen weg naar een lift. De dichtstbijzijnde is ${van}.`] : []), ...zegt], voorstel };
}
const kortNaam = n => n.split(' - ').length > 2 ? n.split(' - ')[0] : n; // in drie talen achter elkaar: dan de eerste
// liften waar je over de weg kunt komen: de bekende van dit gebied, en liften met een bushalte erbij. Dichtstbij eerst
function startLiften({ net, liften, plekken, o }, ll) {
  const halte = plekken.filter(q => q.c === 'bus'), onder = new Map(); for (const e of net.r) if (e[2] === SOORT.LIFT && !onder.has(e[3])) onder.set(e[3], e[0]);
  return liften.filter(l => !l.weg && l.naam && !SLEEP.includes(l.soort) && l.soort !== 'loopband' && !(o.alleenOpen && o.lift?.(l.id)?.s === 'd')).filter(l => GB.snel?.includes(l.naam) || halte.some(q => afstand(q.ll, l.c[0]) < 300))
    .map(l => ({ id: l.id, n: kortNaam(l.naam), ll: l.c[0], k: onder.get(l.id), ver: Math.round(afstand(ll, l.c[0])) })).sort((a, b) => a.ver - b.ver);
}
// een keer proberen. zoek staat erbij als het met een andere vraag misschien wel lukt
function* proef(x) {
  const { net, pd, liften, plekken, so, dag, niet = [] } = x, V = VAART[x.vaart] || VAART.gewoon, w = { ...x.wens, eten: false, dichtbij: false }, eigen = w.max ?? x.o.max ?? 2, max = Math.max(1, x.max ?? eigen), zegt = [], E = einden(net), tempo = x.o.tempo || 1;
  const o = { ...x.o, dag, max, geenSleep: !!x.o.geenSleep || w.liftNiet.includes('sleeplift') }, open = id => o.alleenOpen && o.piste ? o.piste(id) : null, mis = (t, waarom) => ({ stops: null, zegt: waarom == null ? [...zegt, t] : [t], pistes: [], ...(waarom == null ? {} : { zoek: { waarom, ver: !huis && x.thuis?.ll && x.lift == null, knopen: new Set((in_ || []).filter(q => q.sec < 1500).map(q => q.k)), van: huis ? { thuis: true, ll: x.thuis.ll } : lift } }) });
  if (!w.kleuren && eigen < max) w.kleuren = KLEUREN.slice(0, eigen + 1); // onderweg mag het moeilijker, je pistes blijven wat je vroeg
  // onderweg nooit over iets moeilijkers dan gevraagd of iets dat dicht is, ook niet als er dan weinig overblijft
  const q = { ...o, streng: true, geenBus: true, alleenOpen: true, lift: l => o.geenSleep && SLEEP.includes(liften[l].soort) ? { s: 'd' } : o.alleenOpen && o.lift ? o.lift(l) : null, piste: open };

  // ---------- het begin: thuis, of anders de eerste lift van dit gebied
  const l0 = x.lift != null && liften[x.lift] && !liften[x.lift].weg ? liften[x.lift] : liften.find(l => l.naam === GB.voorbeeld[0] && !l.weg) || liften.find(l => !l.weg && !SLEEP.includes(l.soort)), alsLift = l => ({ t: 'l', id: l.id, n: l.naam || LIFTNAAM[l.soort], ll: [...l.c[0].slice(0, 2), l.h0], pauze: 0 }); let lift = alsLift(l0), huis = x.thuis?.ll && x.lift == null ? { thuis: 1, n: 'Thuis', pauze: 0 } : null, t0 = (x.start ?? V.start) * 60, in_, b0;
  const begin = function* (ll) { in_ = yield* instap(net, ll, o, t0); b0 = bereik(net, in_, q, { t0, grens: 10800 }); yield; return pd.pistes.filter(p => p.naam && !p.weg && !['d', 'm'].includes(open(p.id)) && E.get(p.id)?.boven.some(k => b0.best[k] < 9000)); };
  let kan = yield* begin(huis ? x.thuis.ll : lift.ll); if (huis && !kan.length && !heeftLift(net, b0)) for (const l of startLiften(x, x.thuis.ll).slice(0, 6)) { // zo ver van een lift af: dan de dichtstbijzijnde waar je wel kunt beginnen
    lift = alsLift(liften[l.id]); const ander = yield* begin(lift.ll); if (ander.length) { zegt.push(`Vanaf je huis vindt de kaart geen weg naar een lift. Deze dag begint daarom bij ${kortNaam(lift.n)}, ${Math.max(1, Math.round(l.ver / 1000))} km verderop.`); huis = null; kan = ander; break; } }
  const dicht = o.alleenOpen && (liften.filter(l => !l.weg && o.lift?.(l.id)?.s === 'o').length < 8 || pd.pistes.filter(p => !p.weg && !['d', 'm'].includes(open(p.id))).length < 8); if (!kan.length) return dicht ? mis('Op de laatste skidag was bijna alles dicht. Daar is geen dag van te maken. Kijk ’s ochtends nog een keer.') : mis('', pd.pistes.some(p => p.naam && !p.weg && E.get(p.id)?.boven.some(k => b0.best[k] < 9000)) ? 'er is geen open piste waar je kunt komen' : heeftLift(net, b0) ? `je komt op geen enkele piste zonder iets moeilijkers dan ${KLEUREN[Math.min(max, 2)]}` : o.alleenOpen ? 'er is geen open lift waar je kunt komen' : 'er is geen lift waar je kunt komen');

  // ---------- pistes die passen, en als dat er te weinig zijn makkelijkere erbij
  const zoek = (w, aantal) => zoekWens(w, { pd: { ...pd, pistes: kan }, liften, plekken, so, net, o: { ...o, streng: true }, dag, uur: 12, weer: x.weer, druk: x.druk, melding: x.melding, dicht: o.piste ? open : null, mist: x.mist, aantal, diep: aantal, max });
  const eis = zoek(w, KANDIDATEN + 6); zegt.push(...eis.zegt.filter(t => /tegelijk|begrepen/.test(t))); yield; let C = [];
  const erbij = (l, vul) => { for (const k of l) { const p = k.p, n = norm(p.naam), er = C.find(c => c.n === n); if (er || k.zonder) continue; let s = Infinity; for (const b of E.get(p.id).boven) s = Math.min(s, b0.best[b] < Infinity ? b0.tijd[b] : Infinity); const m = x.melding?.(p); C.push({ k, p, n, vul, sec: p.len / (TEMPO[p.kleur] || 3.5) * tempo, v: k.punten - (vul ? 24 : 0) - s / 60 * .2 - (o.piste && !open(p.id) ? 10 : 0) - (GEENPISTE.test(p.naam) || p.top - p.dal < 60 && w.lengte !== 'kort' ? 20 : 0) - (m?.s.some(q => SNEEUW[q] < -5 || q === 'dun') ? 12 : 0) - niet.filter(d => d.includes(p.id)).length * 40 }); } };
  erbij(eis.l); const echt = C.length; if (w.kleuren && echt < V.n + 4) { const rest = KLEUREN.slice(0, eigen + 1).filter(k => !w.kleuren.includes(k)); if (rest.length) { erbij(zoek({ ...w, kleuren: rest, max }, V.n + 6).l, true); yield; } }
  const nieuw = C.length; if (w.nieuw && nieuw < V.n + 4) { erbij(zoek({ ...w, nieuw: false }, V.n + 6).l, 'oud'); yield; } // te weinig nieuws in de buurt: dan ook pistes die je al kent
  const geenDag = () => { if (x.laatste && t0 > 13 * 3600 || dicht || t0 > 13 * 3600) zegt.length = 0; return x.laatste && t0 > 13 * 3600 ? mis('Dit was de laatste skidag.') : dicht ? mis('Er is te weinig open voor een hele dag. Kijk ’s ochtends nog een keer.') : t0 > 13 * 3600 ? mis('Je vertrekt te laat om er nog een skidag van te maken. Vertrek eerder of kies een andere dag.') : mis('', ''); };
  if (!C.length) return geenDag();
  C.sort((a, b) => b.v - a.v); C = C.slice(0, KANDIDATEN); const midden = C[Math.min(C.length - 1, 9)].v; for (const c of C) { // 22 is een gewone piste; de reistijd gaat er straks af
    c.waarde = 22 + Math.max(-26, Math.min(30, (c.v - midden) * .8)); const r = hoort(c.p, so?.[c.p.id]); c.zon = w.zon && r ? zonUren(r, dag) : null; const druk = x.weer ? x.druk?.(c.p) ?? null : null; c.sn = r && x.weer ? [10, 12, 14].map(uur => schat({ p: c.p, r, weer: x.weer, dag, uur, druk })) : null; c.soort = soort(c.p, r, dag).zin.replace(/\.$/, ''); }
  const N = C.length, plaats = new Map(C.map((c, i) => [c.p.id, i])), blok = t => t < 11 * 3600 ? 0 : t < 13.5 * 3600 ? 1 : 2, opTijd = (c, t) => (c.sn?.[blok(t)] ? SNEEUW[c.sn[blok(t)].k] || 0 : 0) + (c.zon ? t / 3600 >= c.zon[0] - .2 && t / 3600 <= c.zon[1] ? 6 : -8 : 0); yield;

  // ---------- van elke plek naar elke piste, naar eten en naar huis: hoe lang, uiterlijk hoe laat weg voor de liften, en welke pistes je dan al rijdt
  for (const c of C) { c.rit = rit(pd, c.p); c.ll = [...c.rit.lijn[0][0].slice(0, 2), c.p.top]; } const boven = C.map(c => net.rond(c.ll, 260, false)), eetAan = new Map(), rijen = new Map(), weg = new Set(), SLUIT = 17 * 3600;
  const eet = plekken.map((e, i) => ({ e, i })).filter(({ e }) => e.c === 'eten' && e.piste && e.n && !e.weg), aan = i => { let l = eetAan.get(i); if (!l) { const e = plekken[i]; eetAan.set(i, l = net.rond([...e.ll, e.h], 260, false)); } return l; };
  function naar(b, l) {
    let z = null, c = Infinity; for (const a of l) { const s = b.best[a.k] + a.sec * 1.3; if (s < c) { c = s; z = a; } } if (!z) return null; const sec = b.tijd[z.k] + z.sec; let laat = SLUIT - sec + (z.sec > 300 ? z.sec : 0), over = 0; const m = new Map();
    for (const ri of b.pad(z.k).rand) { const e = net.r[ri]; if (e[2] === SOORT.LIFT) laat = Math.min(laat, (q.lift(e[3])?.tot ?? o.eindOnbekend ?? 960) * 60 - 600 - b.tijd[e[0]]); else { const i = plaats.get(net.pisteVan(e)); if (i != null) m.set(i, (m.get(i) || 0) + e[4]); } } for (const [i, d] of m) if (d > C[i].p.len * .5) over |= 1 << i; return { sec, laat, over };
  }
  function* rij(s) { // s: 'b' begin, 3 = piste, 'q12' = eetplek
    let r = rijen.get(s); if (r) return r; const e = typeof s === 'string' && s[0] === 'q' ? plekken[+s.slice(1)] : null, b = s === 'b' ? b0 : bereik(net, net.rond(e ? [...e.ll, e.h] : C[s].rit.uit, 350, true, q), q, { grens: 4800 });
    r = { p: boven.map((l, j) => j === s ? null : naar(b, l)), huis: s === 'b' ? null : naar(b, in_), eet: e ? [] : eet.map(({ e, i }) => { let d = Infinity; for (const a of aan(i)) d = Math.min(d, b.tijd[a.k] + (b.best[a.k] < Infinity ? a.sec : Infinity)); return { i, d, s: d + (e.dp > 130 ? 240 : 0) + (/Bar|Café/.test(e.s || '') ? 300 : 0) }; }).filter(a => a.d < 2400).sort((a, b) => a.s - b.s).slice(0, 4) };
    for (const a of r.eet) a.r = naar(b, aan(a.i)); rijen.set(s, r); yield; return r;
  }

  // ---------- de dag stap voor stap uitbreiden en steeds de beste halve dagen bewaren
  function* kies(eten, klaar) {
    let laag = [{ s: 'b', t: t0, v: 0, m: 0, o: 0, n: 0, eet: !eten, l: [] }], best = null; const rust = V.rust * 60, telt = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };
    for (let stap = 0; stap <= V.n + 1 && laag.length; stap++) {
      const uit = new Map(), zet = s => { const k = `${s.m},${s.s},${s.eet}`, er = uit.get(k); s.r = s.v - s.t / 60 * .35; if (!er || s.r > er.r) uit.set(k, s); };
      for (const s of laag) {
        const R = yield* rij(s.s), piste = typeof s.s === 'number';
        if (piste && s.eet && R.huis && !weg.has(s.s + '>h') && s.t + SPELING * 60 <= R.huis.laat) { const v = s.v - R.huis.sec / 60 * REIS - (klaar - s.t / 60) * .1; if (!best || v > best.v) best = { v, l: s.l, wacht: s.wacht || 0 }; }
        if (!s.eet) for (const a of R.eet) { const t = s.t + a.d, wacht = Math.max(0, (EET[0] + 6) * 60 - t); // te vroeg voor het eten: dan krijgt elke piste wat meer lucht
          if (a.r && wacht <= s.n * LUCHT * 60 && t <= (EET[1] - 10) * 60 && s.n && !weg.has(`${s.s}>q${a.i}`)) zet({ ...s, wacht, s: 'q' + a.i, t: t + wacht + V.eet * 60, v: s.v - a.s / 60 * REIS - wacht / 60 * .25 - Math.max(0, t / 60 - 760) * .12, o: s.o | a.r.over, eet: true, l: [...s.l, 'q' + a.i] }); }
        if (s.n < (s.eet ? V.n : V.voor + 2)) for (let j = 0; j < N; j++) {
          const d = R.p[j]; if (!d || s.m & (1 << j) || weg.has(s.s + '>' + j)) continue; const van = s.t + (piste ? rust : 0), t = van + d.sec, na = t + C[j].sec; if (van + SPELING * 60 > d.laat || na > klaar * 60 || !s.eet && na > (EET[1] - 12) * 60) continue;
          zet({ s: j, t: na, v: s.v + C[j].waarde + opTijd(C[j], t) - d.sec / 60 * REIS - 6 * telt(d.over & (s.m | s.o)) - (s.o & (1 << j) ? 6 : 0) - (d.over & (1 << j) ? 8 : 0) - (!s.eet && s.n >= V.voor ? 12 : 0), m: s.m | (1 << j), o: s.o | d.over, n: s.n + 1, eet: s.eet, wacht: s.wacht, l: [...s.l, j] });
        }
      }
      const l = [...uit.values()].sort((a, b) => b.r - a.r); laag = [...l.filter(s => s.eet).slice(0, BREED), ...l.filter(s => !s.eet).slice(0, BREED)]; yield;
    }
    return best;
  }
  const stopVan = (s, i, l) => { if (typeof s === 'string') { const n = +s.slice(1), e = plekken[n]; return { t: 'q', id: n, n: e.n, ll: [...e.ll, e.h], pauze: V.eet }; } const { p, ll } = C[s]; return { t: 'p', id: p.id, n: p.naam, ll, pauze: typeof l[i + 1] === 'number' ? V.rust : 0 }; };
  // de wachttijd voor het eten in stukjes van vijf minuten over de pistes ervoor
  const lucht = (stops, l, wacht) => { const n = l.findIndex(s => typeof s === 'string'); for (let i = 0, k = Math.ceil(wacht / 300); n > 0 && i < k; i++) stops[1 + i % n].pauze += 5; return stops; };
  const los = s => s.thuis ? { ll: x.thuis.ll, thuis: true, pauze: 0 } : s.t === 'p' ? { ll: s.ll, pauze: s.pauze, ...rit(pd, pd.pistes[s.id]) } : { ll: s.ll, pauze: s.pauze || 0 };
  const zwaar = r => r.stappen.some(y => y.s === SOORT.PISTE && y.m > 60 && KLEUREN.indexOf(typeof y.ref === 'number' ? pd.pistes[y.ref].kleur : pd.vlakken?.[+String(y.ref).slice(1)]?.k) > max || y.s === SOORT.LIFT && o.geenSleep && SLEEP.includes(liften[y.ref].soort));

  // ---------- kiezen, echt doorrekenen, en wat niet past eruit
  let eten = x.eten !== false, klaar = V.klaar, af = null, vast = null; if (eten && t0 > (EET[1] - 45) * 60) { eten = false; zegt.push('Je vertrekt pas rond het middaguur, dus eten zit er niet in.'); }
  for (let poging = 0; poging < 9 && !af; poging++) {
    const b = yield* kies(eten, klaar); if (!b) { if (eten && poging < 8) { eten = false; zegt.push('Eten tussen 12:00 en 13:30 paste er niet in. Neem iets mee, of zet er zelf een plek bij.'); continue; } break; }
    const rond = huis || lift, stops = lucht([{ ...rond }, ...b.l.map(stopVan), { ...rond }], b.l, b.wacht), st = stops.map(los), sl = ['b', ...b.l, 'h']; let start = t0;
    if (huis) { const r = net.zoek(st[0].ll, st[1].ll, { ...o, thuisVan: true }, t0), i = r?.stappen.findIndex(s => s.bus) ?? -1, bus = r?.stappen[i]?.bus; yield; if (bus?.vertrek != null && (!bus.elke || bus.eerst) && r.stappen.slice(0, i).every(s => s.s === SOORT.LOPEN)) start = Math.max(t0, Math.floor((bus.vertrek - r.stappen[i].start - 180) / 300) * 300); } // een vaste vertrektijd: niet te vroeg bij de halte staan
    const u = yield* rekenen(net, st, o, start); let fout = u.benen.findIndex(z => !z.r || z.fout && z.fout !== 'laat' || zwaar(z.r)); const e = eten ? b.l.findIndex(s => typeof s === 'string') + 1 : 0;
    if (fout < 0 && e && (u.tijden[e].aan < EET[0] * 60 || u.tijden[e].aan > EET[1] * 60)) fout = e - 1; if (fout >= 0) { weg.add(sl[fout] + '>' + sl[fout + 1]); continue; }
    // met een half uur vertraging moet het ook nog kunnen. Eerst eerder klaar zijn; blijft het op hetzelfde stuk hangen (een bus die maar een keer gaat), dan dat stuk eruit en de dag weer op volle lengte
    let ver = 0; const past = function* (g) { ver = 0; for (let y = g.next(); ; y = g.next()) { if (y.done) return y.value; ver++; yield; } }, basis = !u.fout && (!u.bussen || (yield* past(lukken(net, st, o, start))));
    if (!basis || !(yield* past(lukken(net, st, o, start + SPELING * 60, basis)))) { const stuk = u.fout || ver >= sl.length - 1 ? null : sl[ver] + '>' + sl[ver + 1]; if (stuk && stuk === vast) { weg.add(stuk); klaar = V.klaar; vast = null; } else { klaar -= 25; vast = stuk; } continue; }
    af = { stops, u, l: b.l, start };
  }
  if (!af || af.l.length < (x.kort ? 1 : 3) && t0 < 11 * 3600) return geenDag();

  // ---------- waarom deze stops, en wat er niet lukte
  const redenen = {}, pistes = af.l.filter(s => typeof s === 'number'); let voor = null;
  const kort = t => t.replace(/ \(schatting\)/g, '').replace(/^lang, .*/, 'lang').replace(/^.* lang$/, 'niet zo lang').replace(/^steilste stuk (.*)/, w.helling === 'steil' ? 'steil, tot $1' : 'steilste stuk $1').replace(/^kort, .*/, 'kort').replace(/^niet steil, .*/, 'niet steil').replace('ongeveer', 'rond');
  af.l.forEach((s, i) => {
    if (typeof s === 'string') { const e = plekken[+s.slice(1)], r = af.u.benen[i].r; redenen[s] = `${e.dp < 130 ? 'Aan de piste' : 'Op de berg'}, ${r.sec < 120 ? 'vlak bij' : `${Math.round(r.sec / 60)} min na`} ${voor.p.naam}`; return; }
    const c = voor = C[s], t = af.u.tijden[i + 1].aan, sn = c.sn?.[blok(t)], goed = c.k.goed.filter(y => !/^terug omhoog|open$|hiervandaan|^eten|^zon /.test(y)).map(kort), let_ = c.k.mis.filter(y => !/^terug omhoog|^geen lift|^zon tot|geen zon/.test(y)).map(y => w.helling === 'steil' && /^steilste/.test(y) ? 'niet zo steil' : kort(y));
    if (c.zon) t / 3600 <= c.zon[1] && t / 3600 >= c.zon[0] - .2 ? goed.push(`zon tot ${zinTijd(c.zon[1])}`) : let_.push('dan geen zon'); else if (w.zon) let_.push('bijna geen zon');
    if (sn && SNEEUWZIN[sn.k]) (SNEEUW[sn.k] > 0 ? goed : let_).push(SNEEUWZIN[sn.k]); const weet = [c.k.weet.includes('hoe breed hij is') && 'breedte', o.piste && !open(c.p.id) && 'of hij open is'].filter(Boolean);
    if (!goed.length) goed.push(c.soort || `${getal(c.p.top - c.p.dal)} m omlaag`); if (c.vul === 'oud') goed.unshift('deze ken je al'); else if (c.vul) goed.unshift(`${EEN[KLEUREN.indexOf(c.p.kleur)]} erbij om de dag te vullen`); redenen['p' + c.p.id] = [hoofd(goed.slice(0, 3).join(', ')), let_.length && `Let op: ${en(let_.slice(0, 2))}`, weet.length && `Niet bekend: ${en(weet)}`].filter(Boolean).join('. ');
  });
  if (pistes.some(i => C[i].vul === 'oud')) { const n = pistes.filter(i => C[i].vul !== 'oud').length; zegt.push(n ? `Er ${n === 1 ? 'zit 1 piste' : `zitten ${n} pistes`} in die je nog niet had. De rest ken je al, want in de buurt is er te weinig nieuws dat past.` : 'In de buurt reed je alles wat hierbij past al. Deze dag is dus met pistes die je kent. Kies een kleur erbij, of begin ergens anders.'); }
  else if (pistes.some(i => C[i].vul)) zegt.push(`Er ${echt === 1 ? 'is maar 1 piste' : `zijn maar ${echt} pistes`} in de buurt die ${echt === 1 ? 'past' : 'passen'} bij wat je vraagt. Daarom zitten er makkelijkere bij.`); else if (pistes.length < Math.ceil(V.n / 2)) zegt.push(`Meer dan ${pistes.length === 1 ? '1 piste' : pistes.length + ' pistes'} paste er niet in.`);
  const over = [...new Set(af.u.benen.flatMap(b => net.teZwaar(b.r, eigen)).map(s => net.naam(s.ref) || 'een piste zonder naam'))]; if (w.kleuren && over.length) zegt.push(`Tussen de pistes door ga je ook even over ${over.length > 2 ? `${KLEUREN[Math.min(3, eigen + 1)]}: ${over.slice(0, 2).join(', ')} en meer` : `${KLEUREN[Math.min(3, eigen + 1)]}: ${over.join(' en ')}`}.`);
  const dubbel = niet.length && pistes.filter(i => niet.at(-1).includes(C[i].p.id)).length; if (dubbel && dubbel >= pistes.length * .7) zegt.push('Er is weinig anders dat past, dus deze dag lijkt op de vorige.');
  if (x.lift != null && x.thuis?.ll) zegt.unshift(`Deze dag begint en eindigt bij ${kortNaam(lift.n)}. Hoe je daar komt staat er niet in.`);
  return { stops: af.stops, redenen, zegt, thuisTip: !x.thuis?.ll, start: Math.round(af.start / 60), max, geenSleep: o.geenSleep, u: af.u, pistes: pistes.map(i => C[i].p.id) };
}
