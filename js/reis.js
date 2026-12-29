// Je reis: je hele vakantie als verhaal, dag voor dag, met alle dagen op een kaart en een plaatje of filmpje om te delen.
// Bovenin het rekenwerk, zonder scherm, dus te testen in node. De beelden maakt deeldag.js, op de telefoon zelf; er gaat niets naar een server.
import { bewaar, esc, getal, haal, KLEUR, meters, ROND_THUIS } from './hulp.js';
import { afstand } from './route.js';
import { leesPunten, schoon, verwerkStap } from './dag.js';
import { inStukjes } from './plan.js';
import { reisDagen, pisteLijn, TOPMAX } from './groepsdag.js';
import { dagElders, dagHier } from './gebied.js';

// tien kleuren die onderling verschillen, ook voor wie rood en groen slecht uit elkaar houdt (elk paar nagerekend), op de lichte en de donkere kaart
export const KLEUREN = ['#1111ee', '#ff0000', '#118855', '#dd33bb', '#22bbee', '#992211', '#aabb22', '#772299', '#ff88aa', '#7766ff'];
// een getekende lijn zonder het stuk rond Thuis; na elk gat begint hij opnieuw
export function zonderThuis(pt, thuis, r = ROND_THUIS) { if (!thuis) return pt; let gat = false; const uit = []; for (const p of pt) { if (afstand(p.ll, thuis) < r) { gat = true; continue; } uit.push(gat ? { ...p, los: true } : p); gat = false; } return uit; }
export const kleurVan = i => KLEUREN[i % KLEUREN.length];
// reed je op meer dagen over dezelfde piste, dan liggen de lijnen een stukje naast elkaar; samen nooit breder dan 9 beeldpunten
export const naast = (i, n) => n < 2 ? 0 : +((i - (n - 1) / 2) * Math.min(1.5, 9 / (n - 1))).toFixed(2);
export const MAXZIN = 280, FILMTIJD = 13800; // tekens in je notitie; milliseconden voor de dagen en foto's samen, met begin en slot erbij is het filmpje 18 seconden

const vorm = o => { const f = new Intl.DateTimeFormat('nl-NL', { timeZone: 'UTC', ...o }); return d => f.format(new Date(d + 'T12:00Z')); }; // een keer maken, dit is duur
const dagLang = vorm({ day: 'numeric', month: 'long' }), dagKort = vorm({ day: 'numeric', month: 'short' }), weekdag = vorm({ weekday: 'long' }), hoofd = s => s.replace(/^./, c => c.toUpperCase());
const pl = x => x > 0 && Number.isFinite(x) ? x : 0, en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1);

// alle reizen, de nieuwste eerst; welke dagen bij elkaar horen bepaalt reisDagen in groepsdag.js
export function reizen(dagen) {
  let l = [...new Set(dagen)].filter(d => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d + 'T12:00Z'))).sort(); const uit = [];
  while (l.length) { const r = reisDagen(l); uit.push(r); l = l.slice(0, -r.length); } return uit;
}
export function periode(l, kort) {
  const a = l[0], z = l.at(-1), f = kort ? dagKort : dagLang, tm = kort ? ' t/m ' : ' tot en met '; return a === z ? f(a) : (a.slice(0, 7) === z.slice(0, 7) ? +a.slice(8) : f(a)) + tm + f(z);
}
// de reis bij elkaar opgeteld. Een oude of ingelezen dag mist soms een getal; harder dan 120 km/u is een meetfout, net als bij de groep
export function reisSom(l, som, hier = () => true) {
  const u = { dagen: l.length, af: 0, daal: 0, m: 0, sec: 0, top: 0, hoog: 0, lang: 0, raar: false, pistes: new Set() };
  for (const d of l) {
    const q = som[d] || {}; for (const k of ['af', 'daal', 'm', 'sec']) u[k] += pl(q[k]); for (const k of ['hoog', 'lang']) u[k] = Math.max(u[k], pl(q[k]));
    if (pl(q.top) > TOPMAX) u.raar = true; else u.top = Math.max(u.top, pl(q.top)); if (hier(d) && Array.isArray(q.p)) for (const i of q.p) u.pistes.add(i);
  } return u;
}
// iets om het je bij voor te stellen. Naar beneden afgerond, zodat het nooit te veel is; onder de 1 zeggen we niets
export const MONTBLANC = 4807, EIFFEL = 330, MARATHON = 42195; // Mont Blanc: 4.807,47 m, gemeten in september 2026. Eiffeltoren met antenne sinds 2022
export function vergelijk({ daal, m }) {
  const keer = (a, b) => (Math.floor(a / b * 10 + 1e-9) / 10).toLocaleString('nl-NL'), uit = [];
  if (daal >= MONTBLANC) uit.push({ i: 'berg', n: keer(daal, MONTBLANC) + ' keer de Mont Blanc', t: 'Van de top, op 4.807 m, tot aan zee' }); else if (daal >= EIFFEL) uit.push({ i: 'berg', n: keer(daal, EIFFEL) + ' keer de Eiffeltoren', t: 'Van de antenne, op 330 m, tot de grond' });
  if (m >= MARATHON) uit.push({ i: 'ski', n: keer(m, MARATHON) + ' keer een marathon', t: 'Zo ver reed je, een marathon is 42,2 km' }); return uit;
}
// in welke plaatsen je was: het skistation van je pistes, waar je het meest reed eerst
export function plaatsen(p, pd) { const per = new Map(); for (const i of p || []) { const q = pd.pistes[i]; if (q?.station) per.set(q.station, (per.get(q.station) || 0) + (q.len || 1)); } return [...per].sort((a, b) => b[1] - a[1]).map(q => q[0]); }
export const opsom = (l, n) => l.length > n + 1 ? `${l.slice(0, n).join(', ')} en ${l.length - n} andere` : en(l);
export function langste(u, pd) {
  const x = u.delen.filter(q => q.soort === 'af').reduce((a, q) => !a || q.m > a.m ? q : a, null); if (!x) return null;
  const n = (x.pistes || []).map(i => pd.pistes[i]).filter(q => q?.naam); return { m: x.m, daal: x.h0 - x.h1, namen: [...new Set(n.map(q => q.naam))], kleur: n[0]?.kleur || 'geen' };
}
// tienduizend punten per dag zijn te veel om te tekenen: om de 20 meter een, en altijd het begin en eind van elk stuk
export function dun({ p, h, u }, stap = 20) {
  const vast = new Set([p.length - 1]); for (const x of u.delen) if (x.a != null) vast.add(x.a).add(x.b); const q = [], hh = [], naar = []; let v = null;
  p.forEach((r, i) => { const ll = [r[1], r[2]]; if (!v || vast.has(i) || afstand(v, ll) >= stap) { q.push(r); hh.push(h[i]); v = ll; } naar.push(q.length - 1); });
  return { p: q, h: hh, u: { delen: u.delen.map(x => x.a == null ? x : { ...x, a: naar[x.a], b: naar[x.b] }) } };
}
export const schoonZin = t => String(t ?? '').replace(/\r/g, '').trim().slice(0, MAXZIN).replace(/[\uD800-\uDBFF]$/, '').trimEnd();
export const spreid = (l, n) => l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.round(i * (l.length - 1) / (n - 1))]);

// het filmpje. l: per dag { m, foto, lijn }; geeft per dag wanneer hij getekend wordt en wanneer zijn foto er staat. Hoogstens zes foto's, samen de helft van de tijd
export function filmPlan(l, ms = FILMTIJD) {
  const met = new Set(spreid(l.map((q, i) => q.foto ? i : -1).filter(i => i >= 0), 6)), f = met.size ? Math.min(2400, ms / 2 / met.size) : 0, n = l.filter(q => q.lijn).length, m = l.reduce((a, q) => a + (q.lijn ? pl(q.m) : 0), 0), rest = ms - f * met.size; let t = 0;
  return l.map((q, i) => { const van = t; if (q.lijn) t += rest * (.5 / n + .5 * (m ? pl(q.m) / m : 1 / n)); const r = { van, tot: t, foto: null }; if (met.has(i)) r.foto = [t, t += f]; return r; });
}
// per punt het moment in het filmpje: binnen een dag naar afstand, liften drie keer zo snel als afdalingen
export function filmSom(pt, plan) {
  const ver = plan.map(() => 0), tot = pt.map((p, i) => ver[p.dag] += p.los || !i ? 0 : afstand(pt[i - 1].ll, p.ll) / (p.s === 'af' ? 1 : p.s === 'lift' ? 3 : 2));
  return pt.map((p, i) => { const q = plan[p.dag]; return q.van + (q.tot - q.van) * (ver[p.dag] ? tot[i] / ver[p.dag] : 1); });
}
// l: per dag { d, pt, m, daal, foto, zin, waar, k }
export function maakVerhaal(l) {
  const plan = filmPlan(l.map(q => ({ m: q.m, foto: q.foto, lijn: q.pt.length > 1 }))), pt = l.flatMap((q, i) => q.pt.length > 1 ? q.pt.map((p, n) => ({ ...p, dag: i, los: p.los || !n, o: p.s === 'af' ? naast(i, l.length) : 0 })) : []), som = filmSom(pt, plan); let voor = 0; const v = l.map(q => (voor += pl(q.daal)) - pl(q.daal));
  return { pt, verhaal: {
    ms: FILMTIJD, som, fotos: l.flatMap((q, i) => plan[i].foto ? [{ dag: q.d, van: plan[i].foto[0], tot: plan[i].foto[1], naam: hoofd(weekdag(q.d)), zin: q.zin }] : []),
    regel(i) { const j = pt[i].dag, q = l[j], { van, tot } = plan[j], f = tot > van ? Math.max(0, Math.min(1, (som[i] - van) / (tot - van))) : 1; return { naam: hoofd(weekdag(q.d)), onder: dagLang(q.d) + (q.waar ? ', ' + q.waar : ''), w: getal(v[j] + pl(q.daal) * f) + ' m', o: 'omlaag tot nu toe', k: q.k }; },
  } };
}

export function maakReis(x) {
  const { $, D, S, Spoor, map, toon, tabAan, icoon, bord, melding, leegte, knopA, dagModus, sluit, dagNaam, kmu, deelDag, bladOp } = x, hier = d => dagHier(d), inhoud = $('#inhoud');
  let kies = null, reis = [], naarDag = null, leg = null, bezig = false; const uit = new Set(), los = new Map(); // uit: dagen die op de kaart uit staan. los: zinnen die nog niet bewaard zijn
  const som = () => haal('dagsom', {}), alle = () => reizen(Object.keys(som())), zinVan = d => los.get(d) ?? haal('dagnotitie', {})[d] ?? '', naam = d => hoofd(weekdag(d)) + ' ' + dagLang(d), gebied = d => dagElders(d)?.naam;
  const topVan = q => pl(q.top) && q.top <= TOPMAX ? q.top : 0, wacht = () => new Promise(ok => setTimeout(ok));

  // ---------- een dag uitrekenen: pas als hij in beeld komt, een tegelijk en in stukjes, zodat het scherm blijft bewegen
  const klaar = new Map(); let beurt = Promise.resolve();
  function* lees(t) { const p = []; for (let i = 0; i < t.length;) { let e = t.indexOf('\n', i + 30000); if (e < 0) e = t.length; for (const q of leesPunten(t.slice(i, e))) p.push(q); i = e + 1; yield; } return schoon(p); }
  async function reken(d) { // { q, lang }, of null zonder punten
    const t = hier(d) ? x.spoorTekst(d) : ''; if (!t) return null; let q = Spoor.klaar?.d === d && Spoor.klaar.n === t.length ? Spoor.klaar : null;
    if (!q) {
      const p = await inStukjes(lees(t)), h = []; let t0 = performance.now(); for (const r of p) { h.push(await x.hoogte([r[1], r[2]]) ?? (r[5] || null)); if (performance.now() - t0 > 12) { await wacht(); t0 = performance.now(); } }
      const z = x.zoekers(); await wacht(); q = { p, h, u: await inStukjes(verwerkStap(p, h, D, ...z)) };
    }
    return q.p.length > 1 ? { q: dun(q), lang: langste(q.u, D.pd) } : null;
  }
  function dagLijn(d) { const n = som()[d]?.n, k = klaar.get(d); if (k && k.n === n) return k.v; const v = beurt = beurt.then(() => reken(d)).catch(e => { console.error(e); return null; }); klaar.set(d, { n, v }); return v; }
  // de lijn om te tekenen: je gps, en zonder gps de pistes die je die dag reed. heel: met het stuk rond Thuis, dat komt nooit op een beeld
  async function lijnVan(d, k, heel) {
    const r = await dagLijn(d); if (r) return deelDag.rit(r.q, [[Infinity, k]], heel).pt; const p = hier(d) ? (som()[d]?.p || []).filter(i => D.pd.pistes[i]) : [];
    const l = p.length ? pisteLijn(new Map(p.map(i => [i, 1])), D.pd, 1).map(q => ({ ...q, k })) : []; return heel ? l : zonderThuis(l, haal('thuis', null)?.ll);
  }

  // ---------- het blad
  function toonReis() {
    zinKlaar(); const l = alle(), s = som(); tabAan('dag'); reis = l.find(r => r.includes(kies)) || l[0] || []; kies = reis.at(-1) || null; if (!S.terug?.reis) S.terug = { naam: 'Alle dagen', doe: () => x.dagen(), reis: true };
    if (!reis.length) return toon(`<h2>Je reis</h2>${leegte('dag', 'Nog geen reis', 'Zet bij je eerste lift Mijn dag aan. Dan groeit hier je hele vakantie, dag voor dag.')}`, { id: 'reis', vol: true });
    const u = reisSom(reis, s, hier), verg = vergelijk(u), jaar = reis.at(-1).slice(0, 4), tegel = (k, n, w) => `<div style="--k:var(--${k})"><span>${n}</span><b>${w}</b></div>`;
    toon(`<h2>Je reis</h2><p class="bij na0 reiskop">${periode(reis)} ${jaar}, ${reis.length === 1 ? '1&nbsp;dag' : reis.length + '&nbsp;dagen'}</p>
      ${l.length > 1 ? `<div class="dagen">${l.map(r => `<button class="opt" data-do="reiskies:${esc(r[0])}" aria-pressed="${r === reis}">${periode(r, true)}${r.at(-1).slice(0, 4) !== l[0].at(-1).slice(0, 4) ? ' ' + r.at(-1).slice(0, 4) : ''}</button>`).join('')}</div>` : ''}
      <div class="groep pad reistop"><span>Omlaag</span><b class="cijfer">${getal(u.daal)} m</b>${verg.map(q => `<div>${icoon(q.i)}<p><strong>${q.n}</strong><small>${q.t}</small></p></div>`).join('')}</div>
      <div class="tegels">${tegel('open', 'Gereden', meters(u.m))}${tegel('dicht', u.af === 1 ? 'Afdaling' : 'Afdalingen', getal(u.af))}${u.hoog ? tegel('tint', 'Hoogste punt', getal(u.hoog) + ' m') : ''}${u.top ? tegel('let', 'Topsnelheid', kmu(u.top)) : ''}</div>
      <div class="acties">${knopA('reiskaart', 'kaart', 'Op de kaart', { lang: 'Alle dagen op de kaart' })}${knopA('reisdeel', 'deel', 'Deel', { hoofd: true, lang: 'Deel een plaatje of filmpje van je reis' })}</div>
      ${reis.map((d, i) => dagKaart(d, i, s[d] || {})).join('')}
      <p class="bij na">Snelheid en hoogte zijn een schatting uit gps.${u.raar ? ' Harder dan 120 km/u is een meetfout en telt hier niet mee.' : ''} Je foto's en wat je erbij schrijft staan alleen op deze telefoon.</p>`, { id: 'reis', vol: true });
    inhoud.querySelectorAll('.rd-zin textarea').forEach(groei); kijk(); if (naarDag) { kaartVan(naarDag)?.scrollIntoView({ block: 'center' }); naarDag = null; }
  }
  function dagKaart(d, i, q) {
    const el = !hier(d), pn = el ? [] : (q.p || []).map(n => D.pd.pistes[n]).filter(p => p?.naam), pt = el ? [] : plaatsen(q.p, D.pd), namen = [...new Set(pn.sort((a, b) => b.len - a.len).map(p => p.naam))], kaal = el || !(q.n || pn.length), top = topVan(q), zin = zinVan(d);
    const c = (n, w) => `<span><small>${n}</small><b>${w}</b></span>`, rij = (teken, b, s, k = '') => `<div class="rij stil ${k}">${teken}<span class="m"><b>${b}</b><small>${s}</small></span></div>`, vk = n => `<span class="bord vk" style="--k:#7d8798">${icoon(n)}</span>`;
    return `<article class="groep rd${kaal ? ' kaal' : ''}" data-dag="${d}" style="--k:${kleurVan(i)}"><button class="rd-op" data-do="reisdag:${esc(d)}" aria-label="Open ${esc(naam(d))}"><span class="rd-beeld">${kaal ? '' : '<span class="rd-wacht" role="status">Even tekenen</span>'}<span class="rd-kop"><b>${naam(d)}</b><small><i></i>Dag ${i + 1}${dagNaam(d) === 'Vandaag' ? ', vandaag' : ''}</small></span></span>
      <span class="rd-cijfers">${c('Omlaag', getal(pl(q.daal)) + ' m')}${c('Gereden', meters(pl(q.m)))}${top ? c('Topsnelheid', kmu(top)) : c(q.af === 1 ? 'Afdaling' : 'Afdalingen', getal(pl(q.af)))}</span></button>
      ${pl(q.lang) ? rij(el ? vk('piste') : bord('geen'), 'Langste afdaling', meters(q.lang), 'rd-lang') : ''}${el ? rij(vk('punt'), esc(gebied(d) || 'Ander skigebied'), 'Open dat skigebied om deze dag op de kaart te zien') : pt.length ? rij(vk('punt'), esc(opsom(pt, 2)), esc(namen.length ? opsom(namen, 2).replace(/andere$/, namen.length > 3 ? 'andere pistes' : 'andere') : 'Pistes zonder naam')) : ''}
      <label class="rd-zin"><textarea rows="1" maxlength="${MAXZIN}" data-zin="${d}" placeholder="Schrijf er iets bij" aria-label="Notitie bij ${esc(naam(d))}" autocomplete="off">${esc(zin)}</textarea><small class="cijfer" aria-live="polite"></small></label>
      <button class="rij rd-foto" data-do="reisfoto:${esc(d)}">${icoon('camera')}<span>Voeg een foto toe</span></button></article>`;
  }
  const kaartVan = d => bladOp() === 'reis' ? $(`.rd[data-dag="${d}"]`) : null;

  // ---------- de beelden op de dagen: wat je ziet eerst, een voor een
  const zicht = new Set(), beelden = new Map(); let oog = null, loopt = false, tweede = null, weg = 0; // tweede: de kaart buiten beeld, blijft staan zolang er dagen te tekenen zijn
  function kijk() { oog?.disconnect(); zicht.clear(); oog = new IntersectionObserver(l => { for (const e of l) e.isIntersecting ? zicht.add(e.target.dataset.dag) : zicht.delete(e.target.dataset.dag); werk(); }, { root: inhoud, rootMargin: '240px 0px' }); inhoud.querySelectorAll('.rd').forEach(e => oog.observe(e)); }
  function ruim() { clearTimeout(weg); if (loopt) return; tweede?.k.then(k => k.weg(), () => {}); tweede = null; }
  async function werk() {
    if (loopt) return; loopt = true; clearTimeout(weg); try { while (bladOp() === 'reis' && zicht.size) { const d = [...zicht].sort()[0]; zicht.delete(d); await vul(d).catch(e => { console.error(e); zetBeeld(d, null); }); } } finally { loopt = false; }
    if (bladOp() === 'reis') weg = setTimeout(ruim, 20000); else ruim();
  }
  const zetBeeld = (d, url, punt) => { const e = $('.rd-beeld', kaartVan(d) || document.body); if (!e) return; $('.rd-wacht', e)?.remove(); $('img', e)?.remove(); if (!url) return e.parentNode.parentNode.classList.add('kaal'); const i = Object.assign(new Image(), { src: url, alt: '' }); if (punt) i.style.objectPosition = punt.map(v => v * 100 + '%').join(' '); e.prepend(i); e.parentNode.parentNode.classList.remove('kaal'); };
  async function vul(d) {
    const e = kaartVan(d); if (!e || e.dataset.klaar) return; e.dataset.klaar = 1; const f = await deelDag.fotoVan(d).catch(() => null); if (f) { zetBeeld(d, f.url, deelDag.puntVan(d)); const t = $('.rd-foto span', kaartVan(d) || document.body); if (t) t.textContent = 'Andere foto'; }
    const r = await dagLijn(d), v = kaartVan(d), a = v && $('.rd-lang', v); if (!v) return; if (r?.lang && a) a.innerHTML = `${bord(r.lang.kleur)}<span class="m"><b>${esc(r.lang.namen.length ? r.lang.namen.slice(0, 2).join(', ') + (r.lang.namen.length > 2 ? ` en ${r.lang.namen.length - 2} meer` : '') : 'Langste afdaling')}</b><small>${r.lang.namen.length ? 'Langste afdaling, ' : ''}${meters(r.lang.m)} en ${getal(r.lang.daal)} m omlaag</small></span>`;
    if (!f && hier(d)) { const url = await plaat(d, v.clientWidth).catch(q => { console.error(q); return null; }); if (bladOp() === 'reis') zetBeeld(d, url); }
  }
  async function plaat(d, breed) { // het kaartbeeld van een dag, als plaatje zolang de app open is
    const w = Math.max(280, Math.min(480, Math.round(breed))), h = Math.round(w * .62), kl = [w, map.getPaintProperty('grond', 'background-color'), map.getLayoutProperty('sat15', 'visibility'), map.stijl_?.id].join(), k = [som()[d]?.n, reis.indexOf(d), kl, haal('thuis', null)?.ll].join(), was = beelden.get(d); if (was?.k === k) return was.url;
    const pt = (await lijnVan(d, kleurVan(Math.max(0, reis.indexOf(d))))).map(p => ({ ...p, b: p.s === 'af' ? 4 : 2 })), rand = { left: 26, right: 26, top: 24, bottom: 76 }; if (pt.length < 2) return null;
    if (tweede?.kl !== kl) { tweede?.k.then(q => q.weg(), () => {}); tweede = { kl, k: deelDag.buiten(pt, w, h, 2, rand) }; }
    const { vol } = await (await tweede.k).beeld(pt, rand, [12, 66, 46]), b = await new Promise(ok => vol.toBlob(ok, 'image/jpeg', .86)); if (!b) return null; if (was) URL.revokeObjectURL(was.url); const url = URL.createObjectURL(b); beelden.set(d, { k, url }); return url;
  }

  // ---------- je eigen zin bij een dag
  let zinT = 0; const groei = e => { e.style.height = 'auto'; e.style.height = e.scrollHeight + 'px'; };
  function zinKlaar() { // bewaar wat er nog openstaat; past het niet, dan blijft het in beeld staan en zeggen we het
    clearTimeout(zinT); if (!los.size) return true; const l = haal('dagnotitie', {}); for (const [d, t] of los) { const z = schoonZin(t); if (z) l[d] = z; else delete l[d]; }
    const ok = bewaar('dagnotitie', l); for (const d of los.keys()) { const e = $(`.rd-zin textarea[data-zin="${d}"] + small`); if (e) { e.textContent = ok ? '' : 'Niet bewaard'; e.classList.toggle('mis', !ok); if (ok) teller(e.previousElementSibling); } }
    if (ok) { los.clear(); zinKlaar.gezegd = false; } else if (!zinKlaar.gezegd) { zinKlaar.gezegd = true; melding('De opslag is vol, dus je notitie is niet bewaard. Maak een kopie bij Alle dagen en wis daarna een oude dag.', null, null, 12000); } return ok;
  }
  const teller = e => { const n = MAXZIN - e.value.length, t = e.nextElementSibling; t.classList.remove('mis'); t.textContent = n <= 40 ? n ? `Nog ${n}` : 'Vol' : ''; };
  inhoud.addEventListener('input', q => { const e = q.target.closest?.('[data-zin]'); if (!e) return; los.set(e.dataset.zin, e.value); teller(e); groei(e); clearTimeout(zinT); zinT = setTimeout(zinKlaar, 600); });
  inhoud.addEventListener('focusout', q => { if (q.target.dataset?.zin) zinKlaar(); }); addEventListener('pagehide', () => zinKlaar()); document.addEventListener('visibilitychange', () => { if (document.hidden) zinKlaar(); });
  addEventListener('thema', () => setTimeout(() => { if (bladOp() === 'reis') toonReis(); }, 60));

  // ---------- alle dagen op de grote kaart, met een legenda
  const opzij = v => { for (const n of ['dagspoor', 'dagspoor-rand']) map.setPaintProperty(n, 'line-offset', v); };
  async function opKaart() {
    const r = reis, l = new Map(), f = (k, c, o) => ({ type: 'Feature', properties: { k, o }, geometry: { type: 'LineString', coordinates: c } }); uit.clear(); if (leg) return;
    sluit(false); ruim(); x.volgUit(); dagModus(true); opzij(['interpolate', ['linear'], ['zoom'], 11, ['*', ['get', 'o'], .5], 14, ['get', 'o']]); S.reisKaart = true; document.body.classList.add('speelt', 'reisop'); const e = leg = Object.assign(document.createElement('section'), { id: 'reisleg', className: 'glas' }); e.setAttribute('aria-label', 'Legenda van je reis'); document.body.append(e);
    const teken = () => { // liften onderop, dan de dagen
      const lift = [], af = []; for (const [d, pt] of l) if (!uit.has(d)) { const o = naast(r.indexOf(d), r.length); let v = null; pt.forEach((p, i) => { if (p.los) { v = null; return; } if (!v || p.k !== v.properties.k) { v = f(p.k, [pt[i - 1].ll], p.s === 'af' ? o : 0); (p.s === 'af' ? af : lift).push(v); } v.geometry.coordinates.push(p.ll); }); }
      map.getSource('spoor').setData({ type: 'FeatureCollection', features: [...lift, ...af] });
    };
    const pas = () => { const b = new x.ml.LngLatBounds(); for (const pt of l.values()) for (const p of pt) b.extend(p.ll); if (b.isEmpty()) return; const breed = e.offsetWidth < innerWidth * .7; map.fitBounds(b, { padding: breed ? { top: 60, bottom: 60, left: e.offsetWidth + 50, right: 60 } : { top: 60, left: 34, right: 34, bottom: innerHeight - e.offsetTop + 28 }, maxZoom: 14.5, duration: 900, pitch: map.getPitch(), bearing: map.getBearing() }); };
    let kl = 0; const vak = () => {
      const niet = r.filter(d => l.has(d) && !l.get(d).length), aan = r.filter(d => l.get(d)?.length && !uit.has(d)).length;
      e.innerHTML = `<div class="rl-kop"><p><b>${periode(r, true)}</b><small role="status">${kl < r.length ? `Even rekenen, dag ${kl + 1} van ${r.length}` : 'Tik een dag aan of uit'}</small></p><button class="rl-alles" data-do="reisalles">${aan ? 'Alles uit' : 'Alles aan'}</button><button class="rl-dicht" data-do="reisterug" aria-label="Terug naar je reis">${icoon('sluit')}</button></div>
        <div class="rl-dagen">${r.map((d, i) => niet.includes(d) ? '' : `<button data-do="reislaag:${esc(d)}" aria-pressed="${!uit.has(d)}" style="--k:${kleurVan(i)}"><i></i>${dagNaam(d, { weekday: 'short', day: 'numeric' })}</button>`).join('')}</div>${niet.length && kl === r.length ? `<small class="rl-niet">${hoofd(en(niet.map(d => dagLang(d))))} ${niet.length > 1 ? 'staan' : 'staat'} er niet op: ${niet.every(d => !hier(d)) ? 'dat was in een ander skigebied' : 'daar is geen lijn van'}.</small>` : ''}`;
    };
    const stop = stil => { if (leg !== e) return; leg = null; S.speelStop = null; S.reisKaart = false; opzij(0); oogB.disconnect(); e.remove(); document.body.classList.remove('speelt', 'reisop'); if (stil !== 'blad') { map.getSource('spoor').setData({ type: 'FeatureCollection', features: [] }); dagModus(false); } if (!stil) toonReis(); };
    const oogB = new MutationObserver(() => { if (document.body.classList.contains('blad-open')) stop('blad'); }); oogB.observe(document.body, { attributes: true, attributeFilter: ['class'] }); // er ging iets anders open, zoals een melding van de groep
    S.speelStop = stop; opKaart.vers = () => { vak(); teken(); }; vak(); let eerst = true;
    for (const d of r) { const pt = await lijnVan(d, kleurVan(r.indexOf(d)), true); if (leg !== e) return; l.set(d, pt.length > 1 ? pt : []); kl++; vak(); if (pt.length > 1) { teken(); if (eerst) { eerst = false; pas(); } } await wacht(); }
    if ([...l.values()].some(q => q.length)) return pas(); stop(); melding('Van deze reis zijn er geen lijnen om te tekenen.');
  }

  // ---------- delen: het scherm, het plaatje en het filmpje zijn die van deeldag.js
  async function deel() {
    if (bezig) return; bezig = true; const r = reis, s = som(), kn = $('[data-do="reisdeel"]'), oud = kn?.innerHTML, l = []; zinKlaar(); if (kn) kn.disabled = true;
    try { for (const [i, d] of r.entries()) {
      if (kn) kn.lastChild.textContent = `Dag ${i + 1} van ${r.length}`; const k = kleurVan(i), pt = await lijnVan(d, k), q = s[d] || {}, foto = !!await deelDag.fotoVan(d).catch(() => null); if (bladOp() !== 'reis' || r !== reis) return;
      l.push({ d, pt, m: q.m, daal: q.daal, foto, zin: schoonZin(zinVan(d)), waar: hier(d) ? plaatsen(q.p, D.pd)[0] : gebied(d), k, q, top: topVan(q) });
    } } finally { bezig = false; if (kn?.isConnected) { kn.disabled = false; kn.innerHTML = oud; } }
    ruim(); const { pt, verhaal } = maakVerhaal(l); if (pt.length < 2) return melding('Van deze reis zijn er geen lijnen om te tekenen. Delen lukt dan niet.');
    const u = reisSom(r, s, hier), max = k => r.length > 1 ? Math.max(...l.map(q => pl(k === 'top' ? q.top : q.q[k]))) : -1, cel = (q, k, t) => { const v = pl(k === 'top' ? q.top : q.q[k]); return { t: v ? t(v) : '-', w: v > 0 && v === max(k) }; }, km = m => (m / 1000).toFixed(m >= 10000 ? 0 : 1).replace('.', ','), verst = l.find(q => pl(q.q.lang) === u.lang), hoogst = l.find(q => pl(q.q.hoog) === u.hoog), wd = q => weekdag(q.d), thuis = haal('thuis', null)?.ll;
    const metFoto = l.filter(q => q.foto), titel = periode(r, r.length > 1) + ' ' + r.at(-1).slice(0, 4), zin = verhaal.fotos.some(q => q.zin); S.terug = { naam: 'Je reis', doe: () => toonReis(), reis: true };
    const thuisTekst = `Alles wat je hier maakt blijft op je telefoon tot je zelf deelt.${thuis ? ' Het stuk rond Thuis staat er niet op.' : ''}`;
    return deelDag.deel({
      zonderFoto: () => ({ ...maakVerhaal(l.map(q => ({ ...q, foto: false }))), tekst: thuisTekst }), // ook in het filmpje
      id: 'deelreis', titel: 'Deel je reis', foto: 'reis-' + r[0], fotos: spreid(metFoto.map(q => q.d), 4), naam: 'skireis-' + r[0], pt, verhaal, kop: 'Mijn skireis', onder: titel,
      cijfers: [[r.length === 1 ? 'Dag' : 'Dagen', String(r.length)], ['Omlaag', getal(u.daal) + ' m'], ['Gereden', meters(u.m)], ...(u.top ? [['Topsnelheid', kmu(u.top)]] : [['Afdalingen', getal(u.af)]])],
      lijst: { kop: [['Omlaag', 'm'], ['Afstand', 'km'], ['Top', 'km/u']], rij: l.map(q => ({ naam: hoofd(wd(q)), teken: String(+q.d.slice(8)), kleur: q.k, cel: [cel(q, 'daal', v => getal(v)), cel(q, 'm', km), cel(q, 'top', v => String(Math.round(v * 3.6)))] })), extra: [...(u.lang ? [['Langste afdaling', wd(verst), meters(u.lang)]] : []), ...(u.hoog ? [['Hoogste punt', wd(hoogst), getal(u.hoog) + ' m']] : [])], wint: r.length > 1 },
      tekst: `${thuisTekst}${zin ? " In het filmpje staat je eigen zin onder de foto's." : ''}`, merk: JSON.stringify([l.map(q => [q.d, q.q.n, q.foto, q.zin]), thuis]),
    });
  }

  const DOE = {
    reis: async () => { const waar = bladOp() + S.tab; if (bladOp() !== 'dagen') await x.dagInhaal(); if (bladOp() + S.tab !== waar) return; S.terug = null; naarDag = null; kies = null; toonReis(); }, reiskies: d => { kies = d; toonReis(); inhoud.scrollTop = 0; }, reiskaart: opKaart, reisterug: () => S.speelStop?.(), reisdeel: deel,
    reisdag: d => { zinKlaar(); S.terug = { naam: 'Je reis', doe: () => { naarDag = d; toonReis(); }, reis: true }; return x.open(d); },
    reisfoto: d => deelDag.kiesFoto('kies', d, () => { const e = kaartVan(d); if (e) { delete e.dataset.klaar; vul(d); } melding('De foto staat erbij.'); }),
    reislaag: d => { uit.has(d) ? uit.delete(d) : uit.add(d); opKaart.vers?.(); }, reisalles: () => { const aan = reis.some(d => !uit.has(d) && leg?.querySelector(`[data-do="reislaag:${esc(d)}"]`)); uit.clear(); if (aan) reis.forEach(d => uit.add(d)); opKaart.vers?.(); },
  };
  // bovenaan Alle dagen, zodra er iets te vertellen is
  const knop = () => { const l = alle(); return l.flat().length < 2 ? '' : `<div class="groep"><button class="rij pijl reisknop" data-do="reis"><span class="bord vk" style="--k:#5e5ce6">${icoon('kaart')}</span><span class="m"><b>Je reis</b><small>${periode(l[0])}</small></span></button></div>`; };
  function wis(d) { los.delete(d); const l = haal('dagnotitie', {}); if (l[d]) { delete l[d]; bewaar('dagnotitie', l); } klaar.delete(d); const b = beelden.get(d); if (b) URL.revokeObjectURL(b.url); beelden.delete(d); return deelDag.wis('reis-' + d); }
  return { DOE, knop, wis };
}
