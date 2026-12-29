// De pagina Vandaag, vanaf 17:00 Morgen: hoe wordt de dag, en wat geldt daarvan voor jou. Het rekenwerk staat in js/vandaag.js, de tekening bovenaan in js/lucht.js.
// Alles komt uit wat de telefoon al heeft: weerbericht, stand, dienstregeling, plannen en groep. Een blok waar niets over te zeggen is valt weg. Thuis blijft op de telefoon.
import { esc, norm, getal, meters, duur, klok, dag, datum, nuSec, minNaarTijd, bewaar, haal, stilTekst } from './hulp.js';
import { icoon } from './iconen.js';
import { afstand } from './route.js';
import { uur, busZin } from './bus.js';
import { GB, dagHier, inKader } from './gebied.js';
import { G, alle } from './groep.js';
import { sneeuwPlekken, lawine } from './stand.js';
import { zonDag, zonOm } from './zon.js';
import { schat, hoort, zonUren, zinTijd, dagErbij, MELDNAAM } from './sneeuw.js';
import { leesWens, KLEUREN } from './wens.js';
import { geldig } from './afspreken.js';
import { inStukjes } from './plan.js';
import { lucht, luchtSoort } from './lucht.js';
import { AVOND, VAN, welkeDag, magOpen, weerVan, dichteVerbindingen, eersteLiften, uiterlijkUit, opBerg } from './vandaag.js';

const graad = n => String(n).replace('-', '−') + '°', groot = t => t[0].toUpperCase() + t.slice(1), en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1), HARD = 50, WEER_OUD = 24 * 3600e3, STIL = 4 * 3600e3;
const GOED = { vers: 12, goed: 8, zacht: 2, hard: -6, hobbelig: -6, papperig: -12, ijzig: -20 }; // welke sneeuw rijdt fijn, om uit de mooie pistes te kiezen
const BIJPAD = /^(?:acc[eè]s|liaison|retour|jonction|raccord|traverse|variante|chemin)\b/i; // stukken om ergens te komen, geen pistes om voor te gaan

export function maakVandaag(x) {
  const { $, D, S, R, net, stand, toon, tabAan, schakel, tip, bord, vak, pnaam, kmu, samen, sneeuw, wens, mist, opties, routeModus, bladOp } = x;
  let wil = null, U = {}, beurt = 0, was = {}, tm = 0, geraakt = false, weg = 0, linkT = 0;
  const vandaag = () => dag(new Date()), nu = () => { const v = vandaag(), sec = nuSec(); return { v, sec, ...welkeDag(v, sec, wil) }; };
  const noem = d => { const v = vandaag(); return d === v ? 'vandaag' : d === dagErbij(v, -1) ? 'gisteren' : 'op ' + datum(new Date(d + 'T12:00')); };
  const rij = (doe, teken, t, u = '', r = '') => { const m = `${teken}<span class="m"><b>${t}</b>${[u].flat().filter(Boolean).map(q => `<small>${q}</small>`).join('')}</span>${r ? `<span class="r cijfer">${r}</span>` : ''}`; return doe ? `<button class="rij pijl" data-do="${doe}">${m}</button>` : `<div class="rij stil">${m}</div>`; };
  const tegel = (i, k) => `<span class="bord vk" style="--k:${k}">${icoon(i)}</span>`, groep = l => { l = l.filter(Boolean); return l.length ? `<div class="groep">${l.join('')}</div>` : ''; };

  // ---------- de kop
  const weer = ({ dag: d, morgen, sec }) => weerVan(S.weer, d, morgen ? 12 : Math.floor(sec / 3600), Date.now(), GB.weer[1], morgen ? 0 : undefined);
  const zonWoord = z => z.soort === 'geen' ? ['Geen', 'bewolkt'] : z.soort === 'deel' ? ['tot ' + minNaarTijd(z.tot), 'dan bewolkt'] : z.soort === 'heel' ? ['tot ' + minNaarTijd(z.tot), 'in het dal korter'] : z.soort === 'op' ? ['Onder', 'sinds ' + minNaarTijd(z.onder)] : ['tot ' + minNaarTijd(z.onder), 'als het helder is'];
  function kop(n, w) {
    const [lon, lat] = GB.weer[1], min = n.morgen ? 720 : Math.floor(n.sec / 600) * 10, z = zonDag(n.dag, lat, lon), [, hoogte] = zonOm(n.dag, min, lat, lon), hoog = getal(GB.weer[1][2]), cijfer = (t, a, b) => `<div><span>${t}</span><b class="cijfer">${a}</b><small>${b}</small></div>`;
    const zon = w ? w.zon : { soort: 'onbekend', onder: z.onder }, l = []; if (w) {
      if (w.nacht != null) l.push(cijfer(n.morgen ? 'Komende nacht' : 'Vannacht', w.nacht < .5 ? 'Geen' : Math.round(w.nacht) + ' cm', 'verse sneeuw'));
      l.push(cijfer('Wind', `${n.morgen ? w.top ?? w.vlagen : w.vlagen} km/u`, !n.morgen && w.top >= HARD && w.top > w.vlagen + 9 ? `later ${w.top}` : 'vlagen'));
    } l.push(cijfer('Zon', ...zonWoord(zon)));
    const t = w && new Date(w.t), lk = { hoogte, deel: (min - z.op) / (z.onder - z.op), wolk: w?.wolk, naam: w?.naam }, { licht, dek } = luchtSoort(lk), los = w && w.verloop && !norm(w.verloop.zin).includes(norm(w.naam)) ? w.naam.toLowerCase() + ' ' : '';
    return `<div class="vd-lucht lu-k ${licht} ${dek}"><button class="vd-knop" data-do="vd:weer" aria-label="Meer over het weer"></button><div class="vd-b">${lucht(lk)}<h2>${n.morgen ? 'Morgen' : 'Vandaag'}</h2><span>${groot(datum(new Date(n.dag + 'T12:00')))}</span>
      ${w ? `<b class="vd-g cijfer">${graad(w.boven)}</b><strong>${(w.verloop?.zin || w.naam).replace(/’s /g, '’s\u00a0')}</strong><span>${n.morgen ? 'Om 12 uur' : 'Nu'} ${los}op ${hoog} m, dorp\u00a0${graad(w.dal)}</span>` : `<strong class="vd-geen">${S.weer ? 'Het weerbericht is te oud' : 'Geen weerbericht'}</strong><span>Daar is internet voor nodig.</span>`}</div>
      <div class="vd-v"><div class="vd-c">${l.join('')}</div><div class="vd-m" aria-hidden="true"><small>${w ? `Weerbericht van ${dag(t) === n.v ? klok(t) : datum(t)}${w.oud ? ', dus verouderd' : ''}` : ''}</small><b>Meer weer</b></div></div></div>`;
  }

  // ---------- wat er open is
  function openRij(n) {
    if (!GB.stand) return ''; const d = stand.data; if (!d) return rij('vd:ververs', vak('stoeltjeslift'), 'Nog geen stand', 'Daar is een keer internet voor nodig.');
    const m = routeModus(), laat = m !== 'nu', dd = stand.draaidag; if (laat && !dd) return rij('vd:os:stand', vak('stoeltjeslift'), 'Geen stand van vandaag', `De laatste is ${noem(dag(new Date(d.t))).replace('op ', 'van ')}.`);
    const [lo, ln] = stand.tel('l', laat), [po, pn] = stand.tel('p', laat), was = dd && `${groot(noem(dd))} ${lo === 1 ? 'was' : 'waren'} ${lo} van de ${ln} liften open`, t = klok(new Date(d.t));
    if (n.morgen) return rij('vd:os:stand', vak('stoeltjeslift'), laat ? was : `Nu ${lo} van de ${ln} liften open`, [`En ${po} van de ${pn} pistes. Dat is de beste gok voor morgen; kijk ’s ochtends nog een keer.`]);
    if (laat) return rij('vd:os:stand', vak('stoeltjeslift'), !stand.vanVandaag ? 'Geen stand van vandaag' : /open/.test(stilTekst()) ? 'De liften gaan open' : 'De liften draaien nog niet', [stand.vanVandaag && stand.tel('l', false)[0] ? `Nu ${stand.tel('l', false)[0]}, stand van ${t}.` : '', `${was}, en ${po} van de ${pn} pistes.`]);
    const dicht = n.sec < 15.5 * 3600 ? dichteVerbindingen(d, eigenStation()) : [], over = dicht.length - 2; // later op de dag gaan ze gewoon dicht
    return rij('vd:os:stand', vak('stoeltjeslift'), `${lo} van de ${ln} liften open`, [`En ${po} van de ${pn} pistes, om ${t}.`, dicht.length && `<span class="vd-let">Dicht: ${esc(dicht.slice(0, 2).join(', '))}${over > 0 ? ` en nog ${over} ${over === 1 ? 'verbinding' : 'verbindingen'}` : ''}</span>`]);
  }
  const eigenStation = () => { let b = null; if (S.thuis) for (const l of D.liften) { const d = !l.weg && afstand(S.thuis.ll, l.c[0]); if (d && (!b || d < b.d)) b = { d, s: l.station }; } return b?.s.split(' - ')[0] || GB.volg[0]; };
  function lawineTip() { const d = stand.data, t = d && new Date(d.t), v = vandaag(), l = d && dag(t) >= dagErbij(v, -1) && lawine(sneeuwPlekken(d)); return l ? tip(`${esc(l.zin)}${dag(t) === v ? '' : ' Dit is het cijfer van gisteren.'}`) : ''; }

  // ---------- van huis naar de lift, en weer terug
  const vanHuis = () => !!S.gps && S.binnen && !(S.thuis && afstand(S.gps.ll, S.thuis.ll) < 700), boven = () => vanHuis() && !net.inDorp(S.gps.ll); // van huis, en al op de berg
  const vanHier = n => boven() || n.sec >= 12 * 3600 && vanHuis(); // 's middags telt de weg naar huis vanaf waar je staat, ook in een dorp. 's ochtends wacht je daar op de bus
  const heenNodig = n => n.morgen || n.sec < 12 * 3600 && !boven();
  const wacht = (i, k, t) => rij('', tegel(i, k), t, '<span class="vd-w">Even rekenen</span>');
  function heenRij(n) {
    if (!heenNodig(n)) return ''; if (!S.thuis) return rij('vdthuis', tegel('huis', '#5e5ce6'), 'Waar slaap je?', `Dan staat hier ${net.bus || S.busWacht ? 'welke bus je moet hebben' : 'je eerste lift'} en hoe laat je terug moet. Het blijft op je telefoon.`);
    const e = U.heen; if (e === undefined) return wacht('bus', '#0a84ff', 'Naar de lift'); if (!e) return ''; const b = e.bus, naam = esc(e.lift.naam), aan = uur(e.t + e.r.sec), s = !n.morgen && stand.vanVandaag ? stand.lift(e.lift.id) : null, van = s?.van != null && s.van * 60 > n.sec ? `Die gaat om ${minNaarTijd(s.van)} open.` : '', lopen = `${meters(e.r.loop || afstand(S.thuis.ll, e.ll))}, ongeveer ${duur(e.r.sec)}.`;
    if (!b) return rij('vdlift', tegel('lopen', '#0a84ff'), `Loop naar ${naam}`, [`${groot(lopen)} ${van}`]);
    const z = busZin(b, l => net.bus?.naam?.(l) || ''), om = b.vertrek != null && (!b.elke || b.eerst);
    return rij('vdlift', tegel('bus', '#0a84ff'), om ? `Bus ${b.ongeveer ? 'rond' : 'om'} ${uur(b.vertrek)} naar ${naam}` : `Met de bus naar ${naam}`, [`${esc(z.kop)}, vanaf halte ${esc(b.van)}. ${om ? `Ga om ${uur(e.t)} weg, dan ben je er rond ${aan}.` : esc(z.tijd) + '.'} ${van}`, e.laatste && '<span class="vd-let">Dat is de laatste bus.</span>', z.let && esc(z.let) + '.']);
  }
  function terugRij(n) {
    if (n.morgen || !S.thuis) return ''; const l = U.terug; if (l === undefined) return wacht('huis', '#5e5ce6', 'Uiterlijk terug'); if (!l?.length) return ''; const [a, ...r] = l, met = 'de laatste ' + (!l.some(q => q.bus) ? 'lift' : l.some(q => q.lift) ? 'lift of bus' : 'bus');
    return rij(a.hier ? 'vd:huis' : 'vdterug', tegel('huis', '#5e5ce6'), a.hier ? `Vertrek hier voor ${uur(a.t)}` : `Uit ${esc(a.n)} weg voor ${uur(a.t)}`, [r.length && `Uit ${en(r.map(q => `${esc(q.n)} voor ${uur(q.t)}`))}.`, `Daarna haal je ${met} naar huis niet${{ nu: '', niets: ', als alles open is' }[routeModus()] ?? `, als er open is wat ${noem(stand.draaidag)} open was`}.`]);
  }

  // ---------- je plannen, mooie pistes, de groep en gisteren
  function planBlok(n) {
    const l = alle().filter(p => p.dag === n.dag && (!samen.afspreken.is(p) || geldig(p, n.v, n.sec / 60))).sort((a, b) => a.start - b.start);
    return groep(l.length ? l.map(p => samen.planRij(p).replace('data-do="', 'data-do="vd:')) : n.morgen || n.sec < 11 * 3600 ? [rij('vd:skidag', tegel('plan', '#1a8f4c'), 'Plan mijn dag', `Nog geen plan voor ${n.morgen ? 'morgen' : 'vandaag'}. Zeg wat je leuk vindt.`)] : []);
  }
  function mooiBlok(n) {
    const l = U.mooi; if (!l?.length || n.morgen) return ''; const m = routeModus(), echt = m === 'nu';
    return `<h3 class="kopje">${echt ? 'Nu mooi' : 'Mooi vandaag'}</h3><div class="groep">${l.map(q => rij(`vd:open:p:${q.id}`, bord(D.pd.pistes[q.id].kleur), esc(pnaam(D.pd.pistes[q.id])), esc(q.zin), meters(D.pd.pistes[q.id].len))).join('')}</div><p class="bij na">${echt ? '' : m === 'niets' ? 'Of ze open zijn weet de kaart nu niet. ' : `Open ${noem(stand.draaidag)}, kijk straks of ze dat nu ook zijn. `}De sneeuw is een schatting. De borden en de pistedienst gaan altijd voor.</p>`;
  }
  function groepRij(n) {
    if (n.morgen || !G.sleutel || routeModus() !== 'nu') return ''; const l = opBerg(G.stand?.leden || [], G.ik?.id, Date.now(), S.thuis?.ll, { binnen: inKader, dorp: ll => net.inDorp(ll) }); if (!l.length) return '';
    const m = l[0], min = Math.round((Date.now() - m.plek.t) / 60e3), namen = l.map(q => q.naam); return rij('vd:groep', tegel('groep', '#5e5ce6'), l.length > 4 ? `${l.length} van de groep zijn al boven` : `${esc(en(namen))} ${l.length > 1 ? 'zijn' : 'is'} al boven`, `${l.length > 1 ? esc(m.naam) + ' is ' + esc(samen.waar(m.plek.ll)) : esc(groot(samen.waar(m.plek.ll)))}, ${min < 2 ? 'net gezien' : `${min} min geleden`}.`);
  }
  function dagRij(n) {
    const d = n.sec >= AVOND ? n.v : dagErbij(n.v, -1), s = dagHier(d) && haal('dagsom', {})[d]; if (!s?.af) return ''; return rij(`vd:dagkies:${d}`, tegel('dag', '#2a9d4a'), `${groot(noem(d))} ${getal(s.daal)} m omlaag`, `${s.af} ${s.af === 1 ? 'afdaling' : 'afdalingen'}, ${meters(s.m)}, top ${kmu(s.top)}`);
  }

  // ---------- het zware rekenwerk: na elkaar, met lucht ertussen, zodat de pagina er meteen staat. sleutel = waar de uitkomst van afhangt
  const kwart = n => Math.floor(n.sec / 900), sleutel = n => JSON.stringify([n.dag, n.morgen, stand.data?.t, routeModus(), S.thuis?.ll, !!net.bus, S.weer?.t, R.max, R.bord, R.geenBus, R.geenSleep, vanHier(n) && S.gps.ll.map(q => q.toFixed(3)), kwart(n)]);
  async function reken(n) {
    const k = sleutel(n); if (U.k === k || S.busWacht) return; const ik = ++beurt, m = routeModus(), o = { ...opties(m), ...(R.was || {}), dag: n.dag }, oud = U; U = { ...(oud.dag === n.dag && oud.thuis === S.thuis ? oud : {}), k, dag: n.dag, thuis: S.thuis };
    const adem = () => new Promise(ok => setTimeout(ok, 16)), stap = async (naam, f) => { await adem(); if (ik !== beurt) return false; try { const r = await f(); if (ik !== beurt) return false; U[naam] = r; } catch (e) { console.warn('vandaag', naam, e); U[naam] = null; } vers(); return true; };
    const start = n.morgen ? 8.5 * 3600 : Math.max(8.5 * 3600, n.sec), hier = vanHier(n) ? S.gps.h ? [...S.gps.ll, S.gps.h] : S.gps.ll : null, mag = m === 'niets' ? undefined : id => o.lift(id)?.s === 'o';
    if (!await stap('heen', () => S.thuis && heenNodig(n) ? inStukjes(eersteLiften(net, D.liften, S.thuis.ll, o, start, { mag, snel: GB.snel }), () => ik !== beurt) : null)) return;
    if (!n.morgen) {
      if (hier && S.thuis) { if (!await stap('terug', () => { const u = uiterlijkUit(net, hier, S.thuis.ll, o, n.sec); return u ? [{ ...u, hier: true }] : []; })) return; }
      else if (S.thuis) { const l = []; for (const q of dorpen()) { await adem(); if (ik !== beurt) return; const u = uiterlijkUit(net, q.ll, S.thuis.ll, o, Math.max(9 * 3600, n.sec)); if (u?.lift) l.push({ ...u, n: q.n, ll: q.ll }); if (l.length > 2) break; } if (!await stap('terug', () => l)) return; }
      await stap('mooi', () => n.sec < 15.5 * 3600 && m !== 'niets' ? mooi(n, m, hier || U.heen?.ll) : null);
    }
  }
  // de dorpen aan de piste waar je heen kunt gaan, die met veel liften en dichtbij eerst. Wat naast je huis ligt niet: daar loop je
  function dorpen() {
    const st = new Set(D.liften.filter(l => !l.weg).flatMap(l => l.station.split(' - ')).map(norm)), gehad = new Set();
    return D.plekken.filter(q => q.c === 'plaats' && st.has(norm(q.n)) && afstand(S.thuis.ll, q.ll) > 2500).map(q => ({ n: q.n, ll: [...q.ll, q.h || 0], k: D.liften.filter(l => !l.weg && l.len > 400 && afstand(l.c[0], q.ll) < 1500).length })).map(q => ({ ...q, w: 2 * q.k - afstand(S.thuis.ll, q.ll) / 1000 })).filter(q => q.k > 1 && !gehad.has(q.n) && gehad.add(q.n)).sort((a, b) => b.w - a.w).slice(0, 6);
  }
  /* twee of drie open pistes in jouw kleur: eerst zoals 'Zoek een piste' ze zoekt, dan de mooiste sneeuw eruit. Bij elke staat waarom */
  function mooi(n, m, vanaf) {
    const u = Math.min(15, Math.max(10, Math.floor(n.sec / 3600))), w = leesWens(''), wr = weer(n), vers = S.weer?.d && Date.now() - S.weer.t < WEER_OUD ? S.weer : null, zon = !wr || !['geen', 'op'].includes(wr.zon.soort), sn = sneeuw(), so = sn.so(), meld = sn.melding();
    Object.assign(w, { raak: 1, zon, lengte: 'lang', hobbels: 'geen', kleuren: KLEUREN.slice(Math.max(0, Math.min(3, R.max) - 1), Math.min(3, R.max) + 1) }); const start = vanaf || (l => l && [...l.c[0].slice(0, 2), l.h0])(D.liften.find(l => l.naam === GB.voorbeeld[0]));
    const l = wens.zoekt(w, { hier: start, t0: null, dag: n.dag, uur: u, aantal: 16 }).l.filter(k => !BIJPAD.test(D.pd.pistes[k.id].naam) && (m === 'nu' ? stand.piste(k.id) : stand.dagPiste(k.id)) === 'o').map(k => {
      const p = D.pd.pistes[k.id], r = hoort(p, so?.[p.id]), s = vers && r ? schat({ p, r, weer: vers, dag: n.dag, uur: u, druk: sn.druk(p) }) : null, q = meld?.(p), z = zon && r ? zonUren(r, n.dag) : null, tot = wr?.zon.soort === 'deel' ? Math.min(z?.[1] ?? 0, wr.zon.tot / 60) : z?.[1], echt = z && tot - Math.max(z[0], u) >= .5;
      const zegt = q ? `${en(q.s.map(t => MELDNAAM[t] || t)).toLowerCase()} volgens ${q.wie === 'Jij' ? 'jou' : q.wie}` : s ? s.k === 'vers' ? s.waarom[0] : s.tekst.toLowerCase() + (s.waarom.length === 1 ? ` (${s.waarom[0]})` : '') : '', schijnt = echt ? `zon ${z[0] > u + .5 ? `van ${zinTijd(z[0])} ` : ''}tot ${zinTijd(tot)}${wr ? '' : ', als het helder is'}` : '';
      return { id: k.id, naam: norm(p.naam), punten: k.punten + (q ? q.s.includes('goed') ? 16 : -16 : s ? GOED[s.k] ?? 0 : 0) + (echt ? 6 : 0), zin: groot([zegt, schijnt].filter(Boolean).join('. ').replace(/\. z/, '. Z') || 'Een lange afdaling') + '.', mat: q ? !q.s.includes('goed') : s && GOED[s.k] < 0, slecht: s && GOED[s.k] < -10 && !q };
    }).filter(k => !k.slecht).sort((a, b) => b.punten - a.punten), gehad = new Set(), uit = l.filter(k => !gehad.has(k.naam) && gehad.add(k.naam)); const fijn = uit.filter(k => !k.mat); return (fijn.length > 1 ? fijn : uit).slice(0, 3); // liever twee fijne dan drie met een matige erbij
  }

  // ---------- het blad
  function lijst(n, w) {
    const hard = w && (w.top ?? w.vlagen) >= HARD ? tip(`Vlagen tot ${Math.max(w.top ?? 0, n.morgen ? 0 : w.vlagen)} km/u boven. Bij harde wind gaan liften dicht.`, '', 'wind') : '';
    return `${hard}${lawineTip()}${groep([openRij(n), mist.rij(n.dag), heenRij(n), terugRij(n)])}${planBlok(n)}${mooiBlok(n)}${groep([groepRij(n), dagRij(n)])}<div class="groep">${x.harry()}${schakel('vdauto', haal('vdauto', true), '’s Ochtends vanzelf open', { uitleg: 'Een keer per dag, tussen 06:00 en 10:30' })}</div>`;
  }
  // alleen vervangen wat anders is: anders springen de wolken en leest een schermlezer alles opnieuw voor
  const zet = (id, h) => { if (was[id] === h) return; was[id] = h; const e = $(id); if (e) e.innerHTML = h; };
  // de lucht beweegt zolang je kijkt: uit beeld, of 40 seconden na je laatste tik, staan sneeuw en wolken stil zoals ze zijn. Anders tekent de telefoon 60 beelden per seconde zolang de pagina openligt
  let luchtT = 0; const luchtGaat = aan => { clearTimeout(luchtT); $('#vdkop')?.classList.toggle('stil', !aan); if (aan) luchtT = setTimeout(() => luchtGaat(false), 40000); }, kijkt = new IntersectionObserver(l => luchtGaat(l.at(-1).isIntersecting));
  function toonVandaag(morgen) {
    wil = morgen ? 'morgen' : null; const n = nu(), w = weer(n); if (!n.morgen && n.sec >= VAN) bewaar('vdgezien', n.v); S.terug = null; x.klein(); tabAan('kaart'); was = { '#vdkop': kop(n, w), '#vdlijst': lijst(n, w) };
    toon(`<div id="vdkop">${was['#vdkop']}</div><div id="vdlijst">${was['#vdlijst']}</div>`, { id: 'vandaag', vol: true }); kijkt.disconnect(); kijkt.observe($('#vdkop')); x.haalWeer(); mist.haal(); x.groepVers(); setTimeout(() => { if (bladOp() === 'vandaag') reken(nu()); }, 420); // eerst het blad rustig omhoog
  }
  function vers() { if (bladOp() !== 'vandaag') return; const n = nu(), w = weer(n); zet('#vdkop', kop(n, w)); zet('#vdlijst', lijst(n, w)); reken(n); }
  const straks = () => { clearTimeout(tm); tm = setTimeout(vers, 150); }; // er komt vaak een paar dingen tegelijk binnen
  addEventListener('pkbewaar', e => { if (['weer', 'mist', 'stand', 'plannen', 'groepstand', 'thuis', 'dagsom'].includes(e.detail)) straks(); }); setInterval(() => { if (!document.hidden) vers(); }, 60000); G.naar.push(straks);

  // ---------- vanzelf open, een keer per dag. Staat er een melding, alarm of vraag in beeld, dan wachten we tot die weg is; raak je de kaart al aan, dan storen we niet
  const zie = s => { const e = $(s); return !!e && !e.hidden; };
  function vanzelf({ link = false, eerste = false, over = false } = {}, tot = Date.now() + 90000) {
    const v = vandaag(), k = magOpen({ aan: haal('vdauto', true), sec: nuSec(), dag: v, laatst: haal('vdgezien', null), eerste, link, tour: x.tour(), loopt: x.loopt() || !!haal('dagsom', {})[v], bezet: ['#melding', '#vraag', '#valalarm', '#noodbalk'].some(zie), bezig: geraakt || !over && !!bladOp() || zie('#zoeker') });
    if (geraakt && k === 'nee' && !link && !eerste && nuSec() >= VAN) bewaar('vdgezien', v); if (k === 'ja') toonVandaag(); else if (k === 'wacht' && Date.now() < tot) setTimeout(() => { if (!document.hidden) vanzelf({ link, eerste, over }, tot); }, 700);
  }
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, e => { if (!e.target.closest?.('#vraag, #tour')) geraakt = true; /* een antwoord op een vraag is nog niet zelf iets doen op de kaart */ if ($('#vdkop')?.getBoundingClientRect().bottom > 0) luchtGaat(true); }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { weg = Date.now(); return; } if (!weg || Date.now() - weg < 600e3) return vers(); geraakt = false; vanzelf({ link: Date.now() - linkT < 10000, over: Date.now() - weg > STIL }); }); // de app stond nog open van gisteren. Opent een link hem weer (Android), dan is die net al geopend en gaat die voor

  // ---------- hardop
  function zin(morgen) {
    const n = { ...nu(), ...welkeDag(vandaag(), nuSec(), morgen ? 'morgen' : null) }, w = weer(n), l = []; if (w) l.push(`${n.morgen ? 'Morgen is het boven' : 'Boven is het nu'} ${w.boven < 0 ? 'min ' : ''}${Math.abs(w.boven)} graden. ${w.verloop?.zin || w.naam}.`, w.nacht >= .5 ? `Er ${n.morgen ? 'valt komende nacht' : 'viel vannacht'} ${Math.round(w.nacht)} centimeter sneeuw.` : ''); else l.push('Ik heb geen weerbericht.');
    if (!n.morgen && routeModus() === 'nu') { const [a, b] = stand.tel('l', false); l.push(`Er zijn ${a} van de ${b} liften open.`); } return l.filter(Boolean).join(' ');
  }
  const hierheen = () => { const m = wil === 'morgen'; S.terug = { doe: () => toonVandaag(m), naam: nu().morgen ? 'Morgen' : 'Vandaag' }; }; // een tik op een regel: met een knop terug
  return { toon: toonVandaag, vers: straks, vanzelf, link: () => { linkT = Date.now(); }, zin, DOE: {
    vandaag: d => toonVandaag(d === 'morgen'), vdauto: () => { bewaar('vdauto', !haal('vdauto', true)); vers(); }, vdthuis: () => { x.naThuis('vandaagNa', wil || true); x.openZoek('thuis'); },
    vd: (...r) => { if (r[0] !== 'ververs') hierheen(); x.doe(r.join(':')); },
    vdlift: () => { if (!U.heen) return; hierheen(); x.route({ ...S.thuis, naam: 'Thuis' }, x.plek('l', U.heen.lift.id), true); }, vdterug: () => { const q = U.terug?.[0]; if (!q) return; hierheen(); x.route({ t: 'x', ll: q.ll, naam: q.n }, { ...S.thuis, naam: 'Thuis' }); },
  } };
}
