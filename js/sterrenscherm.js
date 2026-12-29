// Het scherm bij js/sterren.js: sterren geven op het blad van een piste en in Mijn dag, de lijst met beste en slechtste, en wat de route ervan zegt.
import { esc, bewaar, haal, duur } from './hulp.js';
import { icoon } from './iconen.js';
import { G, vraagServer } from './groep.js';
import { SOORT } from './route.js';
import { sleutelVan } from './sneeuw.js';
import { WOORD, redenen, redenTekst, cijfer, sterTekst, schoon, metCijfer, metReden, metOver, oordeel, extra, voorWens, wieWat, volgorde } from './sterren.js';

export function maakSterren(x) {
  const { $, D, S, R, net, bord, pnaam, kleurVan, schakel, seg, leegte, tip, toon, melding, bladOp } = x, sl_ = new Map(), sl = id => { if (!sl_.has(id)) sl_.set(id, sleutelVan(D.pd.pistes[id], D.pd.wegen)); return sl_.get(id); };
  let mij = null, gr, net_ = null, kies = 'best', dagAlles = false; const eigen = () => mij ||= haal('sterren', {}), delen = id => x.jacht()?.delen(id) || [id]; // een piste uit meer delen is er een
  const groep = () => gr === undefined ? gr = haal('sterrengroep', null) : gr;

  // ---------- de groep. Kan de server het, dan staat er 'sterren' in de stand: dat verandert zodra iemand iets anders vindt. Een oudere server heeft het niet, en dan zijn het alleen jouw sterren
  const kan = () => !!G.sleutel && G.stand?.sterren != null, keus = () => haal('sterdeel', {})[G.ik?.id] || {}, deelt = () => kan() && !!keus().aan, zetKeus = d => bewaar('sterdeel', { ...haal('sterdeel', {}), [G.ik.id]: { ...keus(), ...d } });
  const ander = k => { const g = groep(); return kan() && g?.ik === G.ik.id ? G.stand.leden.filter(l => l.id !== g.ik && g.s[l.id]?.[k]).map(l => ({ ...g.s[l.id][k], naam: l.naam })) : []; };
  const van = id => { const k = sl(id); return k ? oordeel(eigen()[k], ander(k)) : null; };
  const merk = () => { const l = Object.values(eigen()); return l.length ? l.length + '.' + l.reduce((a, q) => a + q.t, 0) : 'leeg'; };
  let bezig = false; async function gelijk() { // eerst wat jij zei naar de groep, dan ophalen wat zij zeggen
    if (bezig || !kan() || !navigator.onLine || haal('kopienog', null)) return; bezig = true; const ik = G.ik.id;
    try {
      const d = keus(), m = merk(); if (d.aan && d.klaar !== m && m !== 'leeg') { await vraagServer('PUT', '/sterren', { s: eigen() }); if (G.ik?.id !== ik) return; zetKeus({ klaar: m }); G.stand.sterren += '+'; /* onze eigen wijziging: ophalen */ }
      else if (d.aan === 0 && d.klaar !== 'weg') { await vraagServer('DELETE', '/sterren'); if (G.ik?.id !== ik) return; zetKeus({ klaar: 'weg' }); }
      if (groep()?.ik !== ik || groep().v !== G.stand.sterren) {
        const r = await vraagServer('GET', '/sterren'); if (G.ik?.id !== ik) return; gr = { ik, v: r.v, s: Object.fromEntries(Object.entries(r.s || {}).map(([l, q]) => [l, schoon(q)])) }; G.stand.sterren = r.v; bewaar('sterrengroep', gr);
        if (keus().aan && keus().klaar !== 'leeg' && !gr.s[ik] && merk() !== 'leeg') zetKeus({ klaar: null }); // de server is ze kwijt: de volgende keer opnieuw
        vers();
      }
    } catch { /* geen net, of een telefoon op proef: later weer */ } finally { bezig = false; }
  }

  // ---------- geven
  // de redenen komen eronder: schuif het blad zo dat je ze ziet, en niet achter de balk met tabbladen
  function inBeeld(id) { const e = document.querySelector(`#blad [data-do^="sterom:${id}:"]`)?.parentElement, b = $('#inhoud'); if (!e || !b) return; const over = e.getBoundingClientRect().bottom - ($('#balk')?.getBoundingClientRect().top || innerHeight) + 14; if (over > 0) b.scrollBy({ top: over, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  function zet(id, f) {
    const nu = Date.now(), q = f(eigen()[sl(id)], nu), n = { ...eigen() }; for (const i of delen(id)) if (sl(i)) n[sl(i)] = q; net_ = id; mij = n; if (!bewaar('sterren', n)) mij = null; vers(); clearTimeout(zet.t); zet.t = setTimeout(gelijk, 2500); return q;
  }
  const rij = (id, c, naam) => `<div class="ss" role="group" aria-label="Sterren voor ${esc(naam)}">${[1, 2, 3, 4, 5].map(n => `<button data-do="sterzet:${id}:${n}" class="${n <= c ? 'vol' : ''}" aria-pressed="${n === c}" aria-label="${n} ${n === 1 ? 'ster' : 'sterren'}, ${WOORD[n].toLowerCase()}">${icoon('ster')}</button>`).join('')}</div>`;
  const waarom = (id, q) => q?.c ? `<div class="sr" role="group" aria-label="Waarom">${redenen(q.c).map(([k, n]) => `<button class="opt" data-do="sterom:${id}:${k}" aria-pressed="${q.r.includes(k)}">${n}</button>`).join('')}</div>` : '';
  const over = (id, q) => q && (q.x || q.c && q.c <= 3) ? schakel('sterover:' + id, q.x, 'Deze piste overslaan', { uitleg: 'De route gaat eromheen als dat kan' }) : '';
  const deelRij = () => !kan() ? '' : deelt() ? '' : `<button class="rij pijl" data-do="sterdeel:1"><span class="m"><b>Deel je sterren met je groep</b><small>Nu ziet alleen jij ze</small></span></button>`;

  // op het blad van een piste: een regel, en pas als je iets gaf de rest
  function binnen(id) {
    const o = van(id), q = o?.mij, naam = pnaam(D.pd.pistes[id]);
    return `<div class="groep st-b"><div class="sk"><span class="m"><b>${q?.c ? WOORD[q.c] : q?.x ? 'Overslaan' : 'Hoe vind je hem?'}</b>${o?.ander.length ? `<small>${esc(o.n > 1 ? `Gemiddeld ${cijfer(o.c)}: ${wieWat(o)}` : wieWat(o))}</small>` : ''}</span>${rij(id, q?.c || 0, naam)}</div>${waarom(id, q)}${over(id, q)}${q ? deelRij() + '<button class="rij pijl" data-do="sterren"><span class="m"><b>Beste en slechtste pistes</b></span></button>' : ''}</div>${q ? `<p class="bij na">${deelt() ? 'Je groep ziet je sterren.' : 'Alleen jij ziet je sterren.'}</p>` : ''}`;
  }
  const blok = id => sl(id) && D.pd.pistes[id].kleur && D.pd.pistes[id].naam ? `<div id="sterblok" data-p="${id}">${binnen(id)}</div>` : '';

  // in Mijn dag: de pistes die je die dag reed, de laatste bovenaan
  const vanDag = () => { const u = x.dag(), l = [...(u?.delen || [])].reverse().flatMap(d => [...(d.pistes || [])].reverse()), er = new Set(); return [...l, ...(u?.pistes || [])].map(i => delen(i)[0]).filter(i => { const p = D.pd.pistes[i]; return p?.naam && p.kleur && sl(i) && !er.has(i) && er.add(i); }); };
  function dagBinnen() {
    const l = vanDag(), toe = dagAlles || l.length <= 4 ? l : l.slice(0, 3);
    return !l.length ? '' : `<h3 class="kopje">Hoe waren de pistes?</h3><div class="groep">${toe.map(id => { const p = D.pd.pistes[id], q = van(id)?.mij; return `<div class="sk">${bord(kleurVan(p))}<button class="m" data-do="open:p:${id}"><b>${esc(p.naam)}</b>${q ? `<small>${esc([q.x ? 'Overslaan' : WOORD[q.c], redenTekst(q.r)].filter(Boolean).join(', '))}</small>` : ''}</button>${rij(id, q?.c || 0, p.naam)}</div>${net_ === id ? waarom(id, q) + over(id, q) : ''}`; }).join('')}${toe.length < l.length ? `<button class="rij pijl" data-do="sterdag"><span class="m"><b>Nog ${l.length - toe.length} pistes</b></span></button>` : ''}${lijst().length ? '<button class="rij pijl" data-do="sterren"><span class="m"><b>Beste en slechtste pistes</b></span></button>' : ''}</div>`;
  }
  function bij() { const e = $('#dagjacht'); if (!e || $('#dagster')) return; const h = dagBinnen(); if (h) e.insertAdjacentHTML('beforebegin', `<div id="dagster">${h}</div>`); }

  // ---------- de lijst
  const lijst = () => { const er = new Set(), l = []; for (const p of D.pd.pistes) { if (p.weg || !p.w?.length || !p.naam || er.has(p.id)) continue; const o = van(p.id); if (!o) continue; delen(p.id).forEach(i => er.add(i)); l.push({ id: p.id, o }); } return l; };
  function toonLijst(k) {
    if (k) kies = k; const l = lijst(), q = volgorde(l, kies), samen = l.some(e => e.o.ander.length), n = l.filter(e => e.o.x).length;
    toon(`<h2>${samen ? 'Jullie sterren' : 'Jouw sterren'}</h2>${seg([['sterlijst:best', 'Beste', kies === 'best'], ['sterlijst:slecht', 'Slechtste', kies === 'slecht'], ['sterlijst:over', n ? `Overslaan (${n})` : 'Overslaan', kies === 'over']])}
      ${q.length ? `<div class="groep">${q.map(({ id, o }) => { const p = D.pd.pistes[id], r = redenTekst([...new Set([...(o.mij?.r || []), ...o.ander.flatMap(a => a.r)])].slice(0, 3)); return `<button class="rij" data-do="steropen:${id}">${bord(kleurVan(p))}<span class="m"><b>${esc(p.naam)}</b><small>${esc([p.station, r].filter(Boolean).join(' · '))}</small>${o.ander.length ? `<small>${esc(wieWat(o))}</small>` : ''}</span><span class="r sg cijfer">${cijfer(o.c)}${icoon('ster')}</span></button>`; }).join('')}</div>`
        : leegte('ster', { best: 'Nog geen goede pistes', slecht: 'Nog geen slechte pistes', over: 'Je slaat niets over' }[kies], kies === 'over' ? 'Geef een piste 1 tot 3 sterren. Daarna kan je hem overslaan.' : 'Tik een piste aan op de kaart en geef sterren.')}
      ${kies === 'over' && n ? '<p class="bij na">De route en Zoek een piste gaan hier omheen. Is er geen andere weg, dan zegt de route dat. Dit geldt alleen voor jou.</p>' : ''}
      ${kan() ? `<div class="groep">${schakel('sterdeel:' + (deelt() ? 0 : 1), deelt(), 'Deel met je groep', { uitleg: deelt() ? 'Je groep ziet je naam bij je sterren' : 'Alleen jij ziet je sterren' })}</div>` : `<p class="bij na">Alleen jij ziet deze sterren. Ze staan op je telefoon${G.sleutel ? ' en in je account' : ''}.</p>`}`, { id: 'sterren', vol: true }); gelijk();
  }

  // ---------- in andere schermen
  const klein = id => { const o = id != null && van(id); return o ? `<small class="sg" aria-label="${sterTekst(o.c)}${o.x ? ', overslaan' : ''}">${cijfer(o.c)}${icoon('ster')}${o.x ? ' overslaan' : ''}</small>` : ''; };
  const deur = () => { const l = lijst(); return `<div class="groep"><button class="rij pijl" data-do="sterren"><span class="bord vk" style="--k:#b25000">${icoon('ster')}</span><span class="m"><b>${l.length ? 'Beste en slechtste pistes' : 'Jouw sterren'}</b><small>${l.length ? `Volgens ${l.some(q => q.o.ander.length) ? 'jullie' : 'jouw'} sterren` : 'Geef een piste sterren, dan staat hij hier'}</small></span></button></div>`; };
  const boete = () => { if (R.geenSter) return undefined; const m = new Map(); for (const { id, o } of alle()) { const e = extra(o); if (e) m.set(id, e); } return m.size ? Object.assign(id => m.get(id) || 0, { merk: [...m].join() }) : undefined; }; // merk: zo ziet een plan dat er iets veranderde
  function alle() { const l = []; for (const p of D.pd.pistes) if (p.w?.length) { const o = van(p.id); if (o) l.push({ id: p.id, o }); } return l; }
  // wat de route ermee deed: [[soort, tekst]] voor onder de route. zoek(o) rekent dezelfde route met andere opties
  function route(r, o, zoek) {
    if (!o.ster || !r?.stappen) return []; const op = r => [...new Set(r.stappen.filter(s => s.s === SOORT.PISTE && typeof s.ref === 'number' && s.m > 60).map(s => delen(s.ref)[0]))], er = op(r), slaat = id => van(id)?.x, noem = l => l.slice(0, 3).map(i => esc(pnaam(D.pd.pistes[i]))).join(' en ');
    const toch = er.filter(slaat); if (toch.length) return [['', `De route gaat over ${noem(toch)}. Die wil je overslaan, maar er is geen goede weg omheen.`]]; const uit = [], slecht = er.filter(i => extra(van(i)) > 0);
    const q = zoek({ ...o, ster: undefined }), mis = q?.stappen ? op(q).filter(i => slaat(i) || extra(van(i)) > 0 && !er.includes(i)) : [], scheelt = q ? r.sec - q.sec : 0;
    if (mis.length) uit.push(['kalm', `De route gaat om ${noem(mis)} heen${mis.some(slaat) ? ', want die wil je overslaan' : ', want die kreeg weinig sterren'}.${scheelt >= 90 ? ` Dat duurt ${duur(scheelt)} langer.` : ''}`]);
    if (slecht.length) uit.push(['kalm', `Op de route: ${slecht.slice(0, 3).map(i => `${esc(pnaam(D.pd.pistes[i]))} met ${sterTekst(van(i).mij?.c || van(i).c)}`).join(' en ')}.`]); return uit;
  }
  const optie = () => alle().some(q => extra(q.o)) ? schakel('opt:geenSter', R.geenSter, 'Ook over slechte pistes', { uitleg: 'Je sterren tellen niet mee voor de route' }) : '';

  // ---------- bijhouden wat er in beeld staat
  function zetIn(e, h) { if (!e || e.h_ === h) return; const a = e.contains(document.activeElement) && document.activeElement.dataset.do; e.innerHTML = h; e.h_ = h; if (a) e.querySelector(`[data-do="${a}"]`)?.focus({ preventScroll: true }); }
  function vers() { const e = $('#sterblok'), b = String(bladOp()); if (e && b === 'p' + e.dataset.p) zetIn(e, binnen(+e.dataset.p)); if (b === 'dag') zetIn($('#dagster'), dagBinnen()); if (b === 'sterren') toonLijst(); }
  addEventListener('pkbewaar', e => { if (e.detail === 'sterren') { mij = null; setTimeout(vers); } }); addEventListener('pkvers', () => { mij = null; vers(); }); addEventListener('storage', e => { if (/^pk\.sterren(groep)?$/.test(e.key)) { mij = null; gr = undefined; vers(); } });
  G.naar.push(gelijk); addEventListener('online', gelijk); setTimeout(gelijk, 5000);

  return { blok, bij, klein, deur, boete, route, optie, wens: id => voorWens(van(id)), DOE: {
    sterzet: (id, n) => { const q = zet(+id, (q, t) => metCijfer(q, +n, t)); inBeeld(id); if (q.c && kan() && keus().aan == null && !haal('stervroeg', 0)) { bewaar('stervroeg', 1); melding('Wil je dat je groep je sterren ziet?', 'Deel', () => DOE_deel(1), 9000); } }, sterom: (id, k) => zet(+id, (q, t) => metReden(q, k, t)), sterover: id => zet(+id, metOver),
    sterren: () => { const b = String(bladOp()); if (b === 'dag') S.terug = { naam: 'Mijn dag', doe: () => x.toonDag() }; else if (/^p\d+$/.test(b)) { const id = +b.slice(1), t = S.terug; S.terug = { naam: pnaam(D.pd.pistes[id]), doe: () => { if (t && !t.blijf) S.terug = { ...t, id: null }; x.toonPiste(id); } }; } else if (b === 'open') S.terug = { tab: 'open' }; toonLijst(); }, sterlijst: toonLijst,
    steropen: id => { const t = S.terug; S.terug = { naam: 'Sterren', doe: () => { if (t) S.terug = { ...t, id: null }; toonLijst(); } }; x.tabAan('kaart'); x.toonPiste(+id, true); }, sterdag: () => { dagAlles = true; vers(); }, sterdeel: v => DOE_deel(+v),
  } };
  function DOE_deel(v) { if (!kan()) return; zetKeus({ aan: v ? 1 : 0, klaar: null }); if (!navigator.onLine) melding(v ? 'Je groep ziet je sterren zodra je weer internet hebt.' : 'Je sterren gaan bij je groep weg zodra je weer internet hebt.'); vers(); gelijk(); }
}
