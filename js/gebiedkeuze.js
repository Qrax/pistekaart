// Het scherm Skigebied: kiezen, vooraf op je telefoon zetten en weer wissen. Krijgt de bouwstenen van app.js mee als x.
import { esc, getal } from './hulp.js';
import { APP } from './config.js';
import { GB, GEBIEDEN, kast, pakkenVan, dataVan, fotoVan, gebiedVan, kies } from './gebied.js';

export function maakGebieden(x) {
  const { S, toon, melding, vraag, icoon, haalPak } = x; let bezig = null, deel = 0, wijst = false;
  const mb = b => Math.max(1, Math.round(b / 1e6)) + ' MB', grootte = l => l.reduce((a, p) => a + p.b, 0), stukken = g => [...Object.values(dataVan(g)), ...Object.values(pakkenVan(g))], vast = g => APP && g.schil;
  async function staat(g) {
    if (vast(g)) return { klaar: true, vast: true, mist: [], foto: true }; const c = await kast(), l = stukken(g), er = c ? await Promise.all(l.map(p => c.match(p.u))) : [], f = fotoVan(g);
    return { mist: l.filter((_, i) => !er[i]), klaar: !!c && er.every(Boolean), foto: !!(c && f && await c.match(f.u)), iets: er.some(Boolean) };
  }
  const tekst = (g, s) => bezig === g.id ? `Opslaan ${deel}%` : s.vast ? 'Zit in de app' : s.klaar ? 'Op je telefoon' : mb(grootte(s.mist));
  async function toonGebieden() {
    const st = await Promise.all(GEBIEDEN.map(staat));
    toon(`<h2>Skigebied</h2><p class="bij na0">Elk gebied heeft zijn eigen pistes, favorieten, plannen en dagen. Wisselen kan altijd, er raakt niets kwijt.</p>
      <div class="groep">${GEBIEDEN.map((g, i) => `<button class="rij pijl" data-do="gebied:${g.id}"><span class="bord vk" style="--k:${g.id === GB.id ? '#0071e3' : '#7d6b5d'}">${icoon(g.id === GB.id ? 'vink' : 'berg')}</span><span class="m"><b>${esc(g.naam)}</b><small>${esc(g.land)} · ${getal(g.tel.km)} km piste</small></span><span class="r">${tekst(g, st[i])}</span></button>`).join('')}</div>
      <p class="bij na">Mis je een gebied? Laat het weten aan degene van wie je deze kaart kreeg.</p>`, { id: 'gebieden' });
  }
  async function toonGebied(id) {
    const g = GEBIEDEN.find(q => q.id === id); if (!g) return; const s = await staat(g), hier = g.id === GB.id, laadt = bezig === g.id;
    toon(`<div class="kop"><span class="bord vk" style="--k:#7d6b5d">${icoon('berg')}</span><div><h2>${esc(g.naam)}</h2><p>${esc(g.land)}</p></div></div>
      <div class="maten"><div><span>Pistes</span><b>${getal(g.tel.km)} km</b></div><div><span>Liften</span><b>${getal(g.tel.liften)}</b></div><div><span>Hoogste punt</span><b>${getal(g.tel.hoog)} m</b></div><div><span>Laagste punt</span><b>${getal(g.tel.laag)} m</b></div></div>
      ${x.tip(g.stand ? 'Met live stand: je ziet welke pistes en liften open zijn, met de tijd erbij.' : '<b>Geen live stand.</b> De kaart weet hier niet wat er open of dicht is. Kijk op de borden of op de officiële site.', g.stand ? 'kalm' : '', g.stand ? 'info' : 'let')}
      <div class="kn">${hier ? '<button class="k" disabled>Deze kaart staat open</button>' : `<button class="k hoofd" data-do="gebiedopen:${g.id}" ${laadt ? 'disabled' : ''}>${laadt ? `Opslaan ${deel}%` : 'Open deze kaart'}</button>`}</div>
      ${s.vast ? '<p class="bij na">Dit gebied zit in de app en werkt altijd zonder internet.</p>' : hier ? `<p class="bij na">${s.klaar ? 'Staat op je telefoon en werkt zonder internet.' : 'Wordt nu op je telefoon gezet. Hou de kaart open met internet.'} Wissen kan als je een ander gebied hebt geopend.</p>` : `<div class="groep">${s.klaar ? `<div class="rij stil"><span class="bord vk" style="--k:#2a9d4a">${icoon('vink')}</span><span class="m"><b>Staat op je telefoon</b><small>${mb(grootte(stukken(g)) + (s.foto ? g.satelliet.b : 0))}, werkt zonder internet</small></span></div>` : `<button class="rij" data-do="gebiedhaal:${g.id}"><span class="bord vk" style="--k:#0071e3">${icoon('offline')}</span><span class="m"><b>${laadt ? `Opslaan ${deel}%` : 'Bewaar op je telefoon'}</b><small>${mb(grootte(s.mist))}, dan werkt hij straks ook zonder internet</small></span></button>`}</div>${s.iets || s.foto ? `<div class="kn"><button class="k stop" data-do="gebiedwis:${g.id}">Wis van je telefoon</button></div>` : ''}`}`, { id: 'gebied-' + g.id });
  }
  const opnieuw = id => { if (x.bladOp() === 'gebied-' + id) toonGebied(id); else if (x.bladOp() === 'gebieden') toonGebieden(); };
  // haalt wat er nog mist; geeft true als alles er staat
  async function haal(id, alleenData) {
    const g = GEBIEDEN.find(q => q.id === id); if (bezig) { melding('Er wordt al een gebied opgeslagen. Wacht daar even op.'); return false; }
    const c = await kast(), s = await staat(g), l = alleenData ? s.mist.filter(p => Object.values(dataVan(g)).some(q => q.u === p.u)) : s.mist; if (!l.length) return true;
    if (!c) { if (!APP) return true; melding('Deze telefoon kan het gebied niet opslaan.'); return false; }
    if (!navigator.onLine) { melding(`${g.naam} staat nog niet op je telefoon. Daar is een keer internet voor nodig.`); return false; }
    bezig = id; deel = 0; opnieuw(id); let klaar = 0, vorig = 0; const tot = grootte(l);
    try {
      for (const p of l) { const b = await haalPak(p, n => { deel = Math.min(99, Math.round((klaar + n) / tot * 100)); if (deel >= vorig + 5) { vorig = deel; opnieuw(id); } }); await c.put(p.u, new Response(b, { headers: { 'content-type': p.u.includes('.json') ? 'application/json' : 'application/octet-stream', 'content-length': String(p.b) } })); klaar += p.b; }
      return true;
    } catch (e) { console.warn('gebied', e); melding('Opslaan lukte niet. Probeer het met beter internet nog eens.'); return false; } finally { bezig = null; opnieuw(id); }
  }
  // in de browser volgt de rest van de kaart na het openen; in de app moet alles er eerst zijn
  async function open(id) { if (id === GB.id || !await haal(id, !APP)) return; if (x.spoorAan() && !await vraag('Mijn dag loopt nog', `Stop met bijhouden en open ${GEBIEDEN.find(g => g.id === id).naam}?`, { ok: 'Stop en open' })) return; if (x.spoorAan()) await x.spoorStop(); kies(id); }
  async function wis(id) {
    const g = GEBIEDEN.find(q => q.id === id); if (id === GB.id || bezig === id || !await vraag(`${g.naam} wissen?`, 'De kaart gaat van je telefoon. Je favorieten, gereden pistes, plannen en dagen blijven staan.', { ok: 'Wis', gevaar: true })) return;
    const c = await kast(), weg = new Set([...stukken(g), fotoVan(g)].filter(Boolean).map(p => new URL(p.u, location.href).pathname)); for (const q of await c.keys()) if (weg.has(new URL(q.url).pathname)) await c.delete(q); melding(`${g.naam} staat niet meer op je telefoon.`); opnieuw(id);
  }
  // eerste gps van deze keer: sta je in een ander gebied dat we hebben, dan stelt de kaart dat voor
  function buiten(ll) { const g = gebiedVan(ll); if (!g || g.id === GB.id) return false; if (!wijst) { wijst = true; melding(`Je bent in ${g.naam}.`, 'Open die kaart', () => toonGebied(g.id), 15000); } return true; }
  return { DOE: { gebieden: toonGebieden, gebied: toonGebied, gebiedopen: open, gebiedhaal: async id => { if (await haal(id)) melding(`${GEBIEDEN.find(g => g.id === id).naam} staat op je telefoon.`); }, gebiedwis: wis }, buiten, rij: () => GEBIEDEN.length < 2 ? '' : `<button class="rij pijl" data-do="gebieden"><span class="bord vk" style="--k:#7d6b5d">${icoon('berg')}</span><span class="m"><b>Skigebied</b><small>${esc(GB.naam)}</small></span></button>` };
}
