// Je tijden: per piste en per stuk je beste, wanneer je een PR reed, en alle keren onder elkaar. Alles komt uit je eigen lijn en blijft op je telefoon.
import { bewaar, dag, esc, haal, klok, KLEURNAAM, meters } from './hulp.js';
import { GB } from './gebied.js';
import { maakLijnen, records, REGEL, tijd, tijdenVan } from './tijden.js';

export function maakTijden(x) {
  const { $, D, map, toon, bord, kop, icoon, kleurVan, pnaam, dagNaam, zetKeuze, pas, leegte, bladOp, Spoor, S, toonDag } = x;
  // verandert de kaart of de telling, dan kloppen de nummers en de poortjes niet meer: alles opnieuw uit de lijnen
  const VERSIE = REGEL + '.' + D.pd.pistes.length + '.' + D.pd.wegen.length + '.' + D.pd.pistes.reduce((a, p) => (a * 31 + p.len) % 1e9, 7);
  const lijnen = maakLijnen(D.pd, D.liften); let memo = null, open = null;
  const vak = () => { const v = haal('tijden', {})[GB.id]; return v?.v === VERSIE ? v.d : {}; };
  const schrijf = d => { bewaar('tijden', { ...haal('tijden', {}), [GB.id]: { v: VERSIE, d } }); memo = null; };
  const R = () => memo ||= records(Object.entries(vak()).flatMap(([d, q]) => q.l.map(([id, t0, t, s]) => ({ id, t0, t, d: s, dag: d }))));
  // na elke keer rekenen van een dag; alleen opschrijven als er iets veranderde
  function na({ d, n, p, u }) {
    if (!n) { if (!haal('dagsom', {})[d]) wis(d); return; } // geen lijn meer, maar de dag bestaat nog: de tijden die we hadden blijven
    const l = u.delen.filter(q => q.soort === 'af').flatMap(q => tijdenVan(p, q, lijnen)).map(q => [q.id, q.t0, q.t, q.d]), v = vak(); if (v[d]?.n === n && JSON.stringify(v[d].l) === JSON.stringify(l)) return; schrijf({ ...v, [d]: { n, l } });
  }
  const mist = (d, n) => vak()[d]?.n !== n;
  const wis = d => { const v = { ...vak() }; if (!v[d]) return; delete v[d]; schrijf(v); };

  const keren = f => [...R().values()].flatMap(q => q.keer.filter(f)), vanDag = d => keren(k => k.dag === d), prStuk = k => Object.keys(k.pr.d || {}).length, piste = id => D.pd.pistes[id];
  const vanDeel = (d, s) => vanDag(d).filter(k => k.t0 >= s.t0 - 15 && k.t0 <= s.t1 + 15).sort((a, b) => a.t0 - b.t0);
  const PR = (t = 'PR') => `<span class="pr">${t}</span>`, wanneer = k => `${k.dag === dag(new Date()) ? 'vandaag' : dagNaam(k.dag, { weekday: 'short', day: 'numeric' }).toLowerCase()} om ${klok(new Date(k.t0 * 1000))}`;
  const stukNaam = (i, n) => n === 2 ? ['Bovenste stuk', 'Onderste stuk'][i] : n === 3 ? ['Bovenste stuk', 'Middelste stuk', 'Onderste stuk'][i] : `Stuk ${i + 1} van ${n}`;
  const stukUit = (id, i) => { const g = lijnen(id).g, van = g[i].n, tot = g[i + 1].n; return meters(g[i + 1].s - g[i].s) + (tot ? `, tot bij ${esc(tot)}` : van ? `, vanaf ${esc(van)}` : ''); };
  const verschil = (k, q) => k.pr.t ? `PR, ${k.pr.t} s sneller` : k === q.keer.find(e => e.t != null) || q.keer.filter(e => e.t != null).length < 2 ? 'Je eerste tijd hier' : Math.floor(k.t) === Math.floor(q.best.t) ? 'Je beste tijd' : `${Math.floor(k.t) - Math.floor(q.best.t)} s boven je beste`;
  // een keer die je niet helemaal reed: wel de tijd van de stukken die je had
  const deels = k => { const n = k.d.length, l = k.d.flatMap((t, i) => t == null ? [] : [`${stukNaam(i, n).toLowerCase()} ${tijd(t)}`]); return l.length > 2 ? `${l.length} van de ${n} stukken` : l.join(', ').replace(/^./, c => c.toUpperCase()); };

  // ---------- in Mijn dag
  const merk = (d, s) => { const l = vanDeel(d, s); return l.some(k => k.pr.t) ? PR() : l.some(prStuk) ? PR('PR op een stuk') : ''; };
  function regel(d) {
    if (!R().size) return ''; const l = vanDag(d), pr = [...new Set(l.filter(k => k.pr.t).map(k => pnaam(piste(k.id))))], st = l.filter(k => !k.pr.t && prStuk(k)).length, n = new Set(l.map(k => k.id)).size;
    return `<div class="groep"><button class="rij pijl" data-do="tijden"><span class="bord vk" style="--k:#e0a100">${icoon('klok')}</span><span class="m"><b>Je tijden en PR's</b><small>${pr.length ? `${pr.length === 1 ? 'Een PR' : pr.length + " PR's"} op deze dag: ${esc(pr.slice(0, 2).join(' en '))}${pr.length > 2 ? ` en ${pr.length - 2} meer` : ''}` : st ? `${st === 1 ? 'Een PR' : st + " PR's"} op een stuk van een piste` : n ? `Een tijd op ${n} ${n === 1 ? 'piste' : 'pistes'} deze dag` : 'Per piste en per stuk'}</small></span></button></div>`;
  }
  // tik op een afdaling: de tijd van elke piste die erin zat
  function onder(i) {
    const b = $(`#inhoud [data-do="dagstuk:${i}"]`), s = Spoor.klaar?.u.delen[i]; $('#inhoud .tijdblok')?.remove(); $('#inhoud .tijdruim')?.remove(); if (!b || s?.soort !== 'af' || open === i + Spoor.klaar.d) { open = null; return; } open = i + Spoor.klaar.d;
    const l = vanDeel(Spoor.klaar.d, s); b.insertAdjacentHTML('afterend', `<div class="tijdblok">${l.length ? l.map(k => { const q = R().get(k.id); return `<button data-do="tijd:${k.id}"><span><b>${esc(pnaam(piste(k.id)))}</b><small>${k.t != null ? verschil(k, q) : 'Niet helemaal gereden'}</small></span><b class="cijfer">${k.t != null ? tijd(k.t) : ''}</b></button>${k.d.length > 1 ? `<ul>${k.d.map((t, j) => t == null ? '' : `<li><span>${stukNaam(j, k.d.length)}</span>${k.pr.d?.[j] ? PR() : ''}<span class="cijfer">${tijd(t)}</span></li>`).join('')}</ul>` : ''}`; }).join('') : '<p>Geen tijd: hier reed je geen piste of stuk van begin tot eind.</p>'}</div>`); setTimeout(() => { // de rij bovenaan het halve blad, dan zie je ook de kaart. Bij de laatste rij is er te weinig om te schuiven: dan komt er wat ruimte onder
      const v = $('#inhoud'), e = $('#inhoud .tijdblok'); if (!b.isConnected || !e) return; const te = () => b.getBoundingClientRect().top - $('#blad').getBoundingClientRect().top - 64;
      v.scrollTop += te(); if (te() > 4 && e.getBoundingClientRect().bottom > innerHeight - 90) { v.insertAdjacentHTML('beforeend', `<div class="tijdruim" style="height:${Math.round(te())}px"></div>`); v.scrollTop += te(); }
    }, 350);
  }

  // ---------- op het blad van een piste
  function blok(id) {
    const q = R().get(id); if (!q) return ''; const l = q.keer.at(-1), heel = q.keer.filter(k => k.t != null).length;
    return `<div class="groep"><button class="rij pijl" data-do="tijd:${id}"><span class="bord vk" style="--k:#e0a100">${icoon('klok')}</span><span class="m"><b>${q.best ? 'Jouw beste tijd' : 'Jouw tijden'}</b><small>${q.best ? `${heel} keer gemeten, ${l.t != null ? `laatst ${tijd(l.t)}` : `laatst ${wanneer(l)}`}` : 'Nog niet van boven tot onder gereden'}</small></span>${q.best ? `<span class="r cijfer"><b>${tijd(q.best.t)}</b></span>` : ''}</button></div>`;
  }

  // ---------- alle pistes met een tijd
  function lijst() {
    const l = [...R().values()].sort((a, b) => b.keer.at(-1).t0 - a.keer.at(-1).t0), nu = dag(new Date()), pr = vanDag(nu).reduce((a, k) => a + !!k.pr.t, 0), al = keren(k => k.pr.t).length;
    toon(`<h2>Je tijden</h2>${l.length ? `<div class="tegels"><div style="--k:#e0a100"><span>${pr ? "PR's vandaag" : "PR's"}</span><b>${pr || al}</b></div><div style="--k:var(--tint)"><span>Pistes met een tijd</span><b>${l.filter(q => q.best).length}</b></div></div>
      <div class="groep">${l.map(q => { const k = q.keer.at(-1), heel = q.keer.filter(e => e.t != null).length; return `<button class="rij" data-do="tijd:${q.id}">${bord(kleurVan(piste(q.id)))}<span class="m"><b>${esc(pnaam(piste(q.id)))}${k.pr.t ? ' ' + PR() : ''}</b><small>${q.best ? `${heel} keer, laatst ${wanneer(k)}` : `Alleen een stuk, ${wanneer(k)}`}</small></span><span class="r cijfer"><b>${q.best ? tijd(q.best.t) : ''}</b></span></button>`; }).join('')}</div>`
      : leegte('klok', 'Nog geen tijden', 'Zet Mijn dag aan, of lees een dag in uit een andere app. Rijd je een piste van boven tot onder, dan staat je tijd hier.')}
      ${l.length ? UITLEG : ''}`, { id: 'tijden' });
  }
  const UITLEG = `<p class="bij na">De klok loopt van iets onder het begin tot iets voor het eind van de piste. Stilstaan telt mee. Het komt uit gps, dus reken op een paar seconden speling.</p><p class="bij na">Rijd nooit harder dan je aankunt voor een tijd, en rustig waar het druk is.</p>`;

  // ---------- een piste: beste, per stuk en alle keren
  const lijnStuk = (L, van, tot) => { const uit = []; L.c.forEach((c, i) => { if (i && L.s[i - 1] < van && L.s[i] > van) uit.push(punt(L, i, van)); if (L.s[i] >= van && L.s[i] <= tot) uit.push([c[0], c[1]]); if (i && L.s[i - 1] < tot && L.s[i] > tot) uit.push(punt(L, i, tot)); }); return uit; };
  const punt = (L, i, s) => { const f = (s - L.s[i - 1]) / Math.max(.01, L.s[i] - L.s[i - 1]), a = L.c[i - 1], b = L.c[i]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
  function licht(id, i = null) { const { L, g } = lijnen(id), c = i == null ? lijnStuk(L, 0, L.len) : lijnStuk(L, g[i].s, g[i + 1].s); zetKeuze(map, [{ type: 'Feature', properties: { k: kleurVan(piste(id)) }, geometry: { type: 'LineString', coordinates: c } }]); pas(c, i == null ? 15.4 : 16.4); }
  let kies = null;
  function een(id, stuk = null) {
    const p = piste(id), q = R().get(id); if (!q || !lijnen(id)) return lijst(); const n = lijnen(id).g.length - 1, k = kleurVan(p), som = n > 1 && q.stuk.filter(Boolean).length === n ? q.stuk.reduce((a, s) => a + Math.floor(s.t), 0) : null, laatst = q.keer.findLast(e => e.t != null); kies = stuk;
    toon(`${kop(bord(k), esc(pnaam(p)), `${k === 'geen' ? 'Verbinding' : KLEURNAAM[k]} · ${esc(p.station)}`)}
      ${q.best ? `<div class="tegels"><div style="--k:#e0a100"><span>Beste tijd</span><b>${tijd(q.best.t)}</b></div><div style="--k:var(--tint)"><span>Laatste keer</span><b>${tijd(laatst.t)}</b></div></div><p class="bij na">Je beste reed je ${wanneer(q.best)}.${som != null && som < Math.floor(q.best.t) - 1 ? ` Al je beste stukken samen: <b>${tijd(som)}</b>.` : ''}</p>` : `<p class="bij na">Je reed hem nog niet van boven tot onder, wel een stuk.</p>`}
      ${n > 1 ? `<h3 class="kopje">Per stuk</h3><div class="groep">${Array.from({ length: n }, (_, i) => `<button class="rij" data-do="tijdstuk:${id}:${i}" aria-pressed="${stuk === i}"><span class="stuknr">${i + 1}</span><span class="m"><b>${stukNaam(i, n)}</b><small>${stukUit(id, i)}</small></span><span class="r cijfer"><b>${q.stuk[i] ? tijd(q.stuk[i].t) : '-'}</b></span></button>`).join('')}</div>` : ''}
      <h3 class="kopje">Alle keren</h3><div class="groep">${[...q.keer].reverse().slice(0, 40).map(e => `<div class="rij stil"><span class="m"><b>${wanneer(e).replace(/^./, c => c.toUpperCase())}${e.pr.t ? ' ' + PR() : prStuk(e) ? ' ' + PR('PR op een stuk') : ''}</b><small>${e.t != null ? (n > 1 ? `${e.d.map(tijd).join(' + ')}` : verschil(e, q)) : deels(e)}</small></span><span class="r cijfer"><b>${e.t != null ? tijd(e.t) : ''}</b></span></div>`).join('')}</div>
      ${UITLEG}<div class="kn"><button class="k" data-do="tijden">Alle tijden</button><button class="k" data-do="open:p:${id}">Naar de piste</button></div>`, { id: 'tijd' }); licht(id, stuk);
  }
  // terug gaat naar waar je vandaan kwam: Mijn dag, de lijst of de piste
  function vanaf() { const van = bladOp(), was = S.terug, doe = van === 'dag' ? ['Mijn dag', () => toonDag()] : van === 'tijden' ? ['Je tijden', () => { S.terug = was ? { ...was, id: null } : null; DOE.tijden(1); }] : /^p\d+$/.test(van || '') ? ['De piste', () => x.open('p', +van.slice(1))] : null; if (doe) S.terug = { naam: doe[0], doe: doe[1] }; }
  const DOE = { tijden: stil => { if (!stil && bladOp() === 'dag') vanaf(); zetKeuze(map, []); lijst(); }, tijd: id => { vanaf(); een(+id); }, tijdstuk: (id, i) => een(+id, kies === +i ? null : +i) };
  return { na, mist, wis, merk, regel, onder, blok, DOE, lijst, R, nieuw: () => { open = null; }, bij: () => { if (bladOp() === 'tijden') lijst(); } };
}
