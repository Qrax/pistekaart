// Afspreken: een plek waar iedereen snel kan zijn. Alleen rekenwerk, geen scherm; dat staat in afspreekscherm.js.
// Van iedereen een keer de weg naar alle knopen (bereik uit wens.js), en dan per plek kijken wie er het laatst is.
import { afstand, SOORT } from './route.js';
import { bereik } from './wens.js';
import { instap } from './skidag.js';
import { ineens } from './plan.js';

// OUD: minuten waarna we zeggen dat een plek oud is. BIJ: meters waarbinnen twee plekken er maar een zijn. DUUR: hoe lang je er blijft, in minuten
export const OUD = 20, BIJ = 400, DUUR = { eten: 60, lift: 10 }, KLEUR_ = ['groen', 'blauw', 'rood', 'zwart'];
const SLUIT = 17 * 3600, VOOR = 3600, GRENS = 10800, en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1);

// de plekken waar je kunt afspreken, met de knopen eromheen. Een keer per kaart
const kast = new WeakMap();
function plekkenVan(net, liften, plekken, soort) {
  let k = kast.get(net); if (!k) kast.set(net, k = {}); const met = l => l.map(c => ({ ...c, aan: net.rond(c.ll, 260, false) })), van = {
    eten: () => plekken.map((e, id) => ({ e, id })).filter(({ e }) => e.c === 'eten' && e.piste && e.n && !e.weg).map(({ e, id }) => ({ t: 'q', id, naam: e.n, ll: [...e.ll, e.h] })),
    lift: () => liften.filter(l => l.naam && !l.weg && !['touwlift', 'loopband'].includes(l.soort)).flatMap(l => [{ t: 'l', id: l.id, naam: l.naam, ll: [...l.c[0].slice(0, 2), l.h0] }, { t: 'lb', id: l.id, naam: 'Boven bij ' + l.naam, ll: [...l.c.at(-1).slice(0, 2), l.h1] }]) };
  return (soort === 'alles' ? ['eten', 'lift'] : [soort]).flatMap(s => k[s] ||= met(van[s]()));
}

/* x = { mensen: [{ id, naam, ll: [lon, lat, hoogte?], bord, max: 1 tot 3 of null als we het niet weten, oud: minuten, tempo, wacht }],
     soort: 'eten' | 'lift' | 'alles', of vast: { t, id, naam, ll } voor een plek die je zelf koos,
     net, liften, plekken, o: de opties van de routeplanner (lift() en piste() als de stand bekend is), dag,
     nu: seconde op de dag, om: seconde waarop je wilt afspreken, of null voor zo snel mogelijk, aantal: 3 }
   Geeft { l: [{ plek, langste, som, klaar, mensen: [{ id, naam, sec, weg, aan, haast, laat, mis, oud, gokt, route() }], zegt }], kanNiet: [{ id, naam, mis }], zegt: [..] }.
   Volgorde: eerst waar iedereen kan komen, dan de kortste langste reistijd (op de minuut, zoals op het scherm), dan de kleinste som.
   mis = waarom iemand er niet komt: 'ver' (geen piste of lift in de buurt), 'laat' (de lift is dan dicht) of 'weg' (geen open weg die diegene rijdt) */
export const zoekPlek = x => ineens(zoeken(x));
export function* zoeken(x) { // spreek je later af, dan mag een lift die nog open moet gaan ook
  const { mensen, soort = 'eten', vast, net, liften, plekken = [], dag, nu, om = null, aantal = 3 } = x, o = om == null || !x.o.lift ? x.o : { ...x.o, lift: l => { const s = x.o.lift(l); return s?.s === 'w' && s.van != null ? { ...s, s: 'o' } : s; } }, t0 = om == null ? nu : Math.max(nu, om - VOOR), n = net.k.length;
  const tot = l => (o.lift?.(l)?.tot ?? o.eindOnbekend ?? 960) * 60, dicht = l => ['d', 'w'].includes(o.lift?.(l)?.s), leeg = { l: [], kanNiet: [], zegt: [] }; if (!mensen.length) return leeg;

  // ---------- van iedereen de weg naar overal. Nooit over iets dat dicht is of moeilijker dan diegene rijdt
  const W = []; for (const m of mensen) {
    const q = { ...o, streng: true, alleenOpen: true, geenBus: true, geenSleep: !!m.geenSleep, max: m.max ?? 2, bord: !!m.bord, tempo: m.tempo || 1, wacht: m.wacht ?? undefined, lift: o.lift, piste: o.piste, dag };
    const dorp = net.inDorp(m.ll); let start = dorp ? yield* instap(net, m.ll, { ...q, geenBus: !!o.geenBus }, t0) : []; if (!start.length) start = net.rond(m.ll, 350, true);
    W.push({ m, q, start, dorp, b: bereik(net, start, q, { t0, grens: GRENS }) }); yield;
  }
  // van iemand naar een plek: { sec, k: de laatste knoop, -1 = gewoon ernaartoe lopen } of null
  const naar = (w, c, b = w.b, eind = true) => {
    const d = afstand(w.m.ll, c.ll), h = w.m.ll[2] == null || c.ll[2] == null ? 0 : Math.abs(w.m.ll[2] - c.ll[2]); let k = -1, sec = d < 250 && h <= Math.max(12, d * .25) ? d / .9 : Infinity, best = sec;
    for (const a of c.aan) { const s = b.best[a.k] + a.sec * 1.3; if (s < best) { best = s; k = a.k; sec = b.tijd[a.k] + a.sec; } }
    return sec === Infinity || eind && k >= 0 && t0 + sec > SLUIT ? null : { sec, k };
  };
  const C = vast ? [{ ...vast, aan: net.rond(vast.ll, 260, false) }] : plekkenVan(net, liften, plekken, soort).filter(c => c.t === 'q' || !dicht(c.id)); yield;
  let rijen = C.map(c => ({ c, r: W.map(w => naar(w, c)) })); yield;

  // ---------- wie nergens kan komen telt niet mee voor de volgorde: eerst nog met de skibus proberen
  let nergens = W.map((_, i) => rijen.every(q => !q.r[i])); if (!o.geenBus) for (const [i, w] of W.entries()) if (nergens[i] && w.start.length) { w.q = { ...w.q, geenBus: false }; w.b = bereik(net, w.start, w.q, { t0, grens: GRENS }); w.bus = true; for (const q of rijen) q.r[i] = naar(w, q.c); nergens[i] = rijen.every(q => !q.r[i]); yield; }
  const waarom = (w, c) => { if (!w.start.length) return 'ver'; w.altijd ||= bereik(net, w.start, w.q, { grens: GRENS }); return (c ? [c] : C).some(c => naar(w, c, w.altijd, false)) ? 'laat' : 'weg'; };
  const kanNiet = W.filter((_, i) => nergens[i]).map(w => ({ id: w.m.id, naam: w.m.naam, mis: waarom(w), max: w.q.max })), mee = W.map((_, i) => i).filter(i => !nergens[i]), zegt = []; yield;
  for (const mis of ['ver', 'laat', 'weg']) { const l = kanNiet.filter(q => q.mis === mis); if (l.length) zegt.push(misZin(l, mis, !!vast)); }
  if (!mee.length) { if (t0 > SLUIT - 1800) zegt.unshift('De liften gaan dicht of zijn al dicht. Kies een tijd voor morgen.'); return { l: [], kanNiet, zegt }; }
  for (const q of rijen) { const s = mee.map(i => q.r[i]).filter(Boolean).map(r => r.sec); q.mis = mee.length - s.length; q.langste = Math.max(...s); q.min = Math.round(q.langste / 60); q.som = s.reduce((a, b) => a + b, 0); }
  const samen = vast || mensen.length < 2 ? 1 : 2; // een plek waar maar een van jullie kan komen is geen afspraak
  rijen = rijen.filter(q => mee.length - q.mis >= samen).sort((a, b) => a.mis - b.mis || a.min - b.min || a.som - b.som);
  const kies = []; for (const q of rijen) { if (kies.length >= aantal) break; if (!kies.some(k => afstand(k.c.ll, q.c.ll) < BIJ)) kies.push(q); } yield;

  if (o.lift && liften.filter(q => !q.weg && !dicht(q.id)).length < 8) zegt.unshift('Bijna alle liften zijn dicht.');
  if (!kies.length) { zegt.unshift(t0 > SLUIT - 1800 ? 'De liften gaan dicht of zijn al dicht. Kies een tijd voor morgen.' : 'Er is te weinig open om bij elkaar te komen.'); return { l: [], kanNiet, zegt }; }

  // ---------- de gekozen plekken: wie er komt, en tot wanneer je er nog heen kunt
  const l = []; for (const { c, r, langste, som } of kies) {
    const p = W.map((w, i) => {
      const z = r[i], m = w.m, uit = { id: m.id, naam: m.naam, ll: m.ll, oud: m.oud > OUD ? Math.round(m.oud) : 0, gokt: m.max == null, max: w.q.max }; if (!z) return { ...uit, nergens: nergens[i], mis: nergens[i] ? kanNiet.find(q => q.id === m.id).mis : waarom(w, c) };
      const pad = z.k < 0 ? null : w.b.pad(z.k); let uiterst = Infinity, lift = 0, bus = false; if (pad) { uiterst = SLUIT - z.sec; for (const ri of pad.rand) { const e = net.r[ri]; if (e[2] === SOORT.LIFT) { lift++; uiterst = Math.min(uiterst, tot(e[3]) - 60 - w.b.tijd[e[0]]); } else if (e[2] === SOORT.BUS) bus = true; } }
      return { ...uit, sec: z.sec, uiterst, liften: lift, bus, route: () => wegVan(w, c, z, pad) };
    });
    const bij = liften.filter(q => !q.weg && !dicht(q.id) && afstand(q.c[0], c.ll) < 700); // tot wanneer gaat er bij deze plek nog een lift
    l.push(opTijd({ plek: { t: c.t, id: c.id, naam: c.naam, ll: c.ll }, langste, som, laatst: bij.length ? Math.max(...bij.map(q => tot(q.id))) : (o.eindOnbekend ?? 960) * 60, mensen: p }, om, nu)); yield;
  }
  const oud = W.filter((w, i) => !nergens[i] && w.m.oud > OUD), gok = W.filter((w, i) => !nergens[i] && w.m.max == null);
  if (oud.length) zegt.push(oud.length > 2 ? `Al meer dan ${OUD} minuten geen nieuwe plek van ${oud.map(w => w.m.naam).join(', ').replace(/^Jij/, 'jou').replace(/, ([^,]*)$/, ' en $1')}.` : oud.map(w => `${w.m.naam === 'Jij' ? 'Jouw plek' : 'De plek van ' + w.m.naam} is ${Math.round(w.m.oud)} minuten oud.`).join(' '));
  if (gok.length) zegt.push(gok.length > 2 ? 'Voor de anderen is hooguit rood gerekend, want hun kleur is niet bekend.' : `Welke kleur ${wie(gok.map(w => w.m))} ${ww(gok.map(w => w.m), 'rijdt', 'rijden')} weet de kaart niet, dus is hooguit rood gerekend.`);
  if (!o.lift) zegt.push('De kaart weet nu niet wat er open is. Kijk op de borden.'); return { l, kanNiet, zegt };

  // de weg op de kaart. Wie in het dorp begint gaat over straat en met de bus, dat rekent de routeplanner zelf uit
  function wegVan(w, c, z, pad) {
    if (!pad) return { sec: z.sec, lijn: [w.m.ll, c.ll], stappen: [{ s: SOORT.LOPEN, ref: null, m: afstand(w.m.ll, c.ll), sec: z.sec, c: [w.m.ll, c.ll] }] };
    const r = w.dorp && net.zoek(w.m.ll, c.ll, { ...w.q, geenBus: !!o.geenBus }, t0); if (r) return r;
    const T = new Float64Array(n + 1); T.set(w.b.tijd); T[n] = z.sec; return net.bouw(w.m.ll, c.ll, { m: 0, ...w.b.start(pad.van) }, pad.rand, z.k, T, t0, w.q);
  }
}
// werkwoord bij een rijtje namen; het scherm geeft jezelf de naam Jij
const ww = (l, een, meer, jij = een) => l.length > 1 ? meer : l[0].naam === 'Jij' ? jij : een, wie = l => en(l.map(q => q.naam));
const misZin = (l, mis, hier) => `${wie(l)} ${mis === 'ver' ? `${ww(l, 'is', 'zijn', 'bent')} te ver van een piste of lift.` : mis === 'laat' ? `${ww(l, 'komt', 'komen')} er niet meer: de liften gaan dicht.` : `${ww(l, 'kan', 'kunnen', 'kunt')} ${hier ? 'hier niet' : 'nergens'} komen: geen open weg tot en met ${KLEUR_[l[0].max]}.`}`;

/* Wat het wordt als je om die tijd afspreekt (om in seconden, null = zo snel mogelijk). Per persoon: weg = hoe laat weg, aan = hoe laat er,
   laat = pas na de afgesproken tijd, haast = moet nu weg omdat er een lift sluit. klaar = iedereen is er, eind = klaar met eten, zegt = wat je moet weten */
export function opTijd(k, om, nu) {
  const mensen = k.mensen.map(m => { if (m.mis) return m; const weg = om == null ? nu : Math.max(nu, Math.min(om - m.sec, m.uiterst)), aan = weg + m.sec; return { ...m, weg, aan, laat: om != null && aan > om + 60, haast: m.uiterst - nu < 600 }; });
  const er = mensen.filter(m => !m.mis), klaar = Math.max(om ?? 0, ...er.map(m => m.aan)), eind = klaar + (k.plek.t === 'q' ? DUUR.eten : DUUR.lift) * 60, zegt = [];
  for (const mis of ['ver', 'laat', 'weg']) { const l = mensen.filter(m => m.mis === mis && !m.nergens); if (l.length) zegt.push(misZin(l, mis, true)); }
  const laat = er.filter(m => m.laat), haast = er.filter(m => m.haast); if (laat.length) zegt.push(`${wie(laat)} ${ww(laat, 'is', 'zijn', 'bent')} er pas later.`); if (haast.length) zegt.push(`${wie(haast)} ${ww(haast, 'moet', 'moeten')} nu weg, anders is de lift dicht.`);
  if (eind > k.laatst - 1800) zegt.push(`${eind > k.laatst ? 'Daarna gaat hier geen lift meer' : 'Daarna gaan de liften hier bijna dicht'}. Kijk of iedereen dan nog thuiskomt.`); // waar iedereen slaapt weten we niet
  return { ...k, klaar, eind, mensen, zegt };
}

// kom je na afloop nog thuis? Alleen voor jezelf, op je eigen telefoon: waar je slaapt gaat nergens heen. true, false, of null als er geen weg bekend is
export function nogThuis(net, plek, thuis, o, t) {
  const q = { ...o, thuisNaar: true }, r = net.zoek(plek.ll, thuis, q, t); if (r) return !(r.liften || r.m > 50) || t + (r.dorp ? r.skiEind : r.sec) <= SLUIT; return net.zoek(plek.ll, thuis, q, null) ? false : null;
}

// ---------- de afspraak zelf is een gewoon gedeeld plan met twee keer dezelfde plek. Een oudere app toont hem als plan, en 'Start dit plan' brengt je erheen.
// De server bewaart van een plan alleen naam, dag, tijd en stops; aan een pauze van 1 minuut bij de laatste stop (die kun je zelf niet kiezen en ziet niemand) herkennen we hem.
const MERK = 1;
export const isAfspraak = p => p?.stops?.length === 2 && p.stops[1].pauze === MERK && !!p.stops[0].ll && p.stops[0].n === p.stops[1].n && afstand(p.stops[0].ll, p.stops[1].ll || [0, 0]) < 5;
export function maakAfspraak({ id, plek, dag, om }) { // om: minuten op de dag
  const s = { t: plek.t, id: plek.t === 'x' ? null : plek.id ?? null, n: plek.naam.slice(0, 60), ll: plek.ll.filter(v => v != null).map((v, i) => i < 2 ? +v.toFixed(6) : Math.round(v)) };
  return { id, naam: `Afspreken ${/^(?:Boven bij|Op|Bij) /.test(s.n) ? s.n[0].toLowerCase() + s.n.slice(1) : 'bij ' + s.n}`.slice(0, 60), eigenNaam: true, dag, start: Math.round(om), max: 2, stops: [{ ...s, pauze: 0 }, { ...s, pauze: MERK }] };
}
// welke afspraken tellen nog: tot een half uur na de tijd, en die van morgen
export const NA = 30, geldig = (p, dag, min) => p.dag > dag || p.dag === dag && min < p.start + NA;
