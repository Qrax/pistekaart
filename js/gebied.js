// Welk skigebied de kaart laat zien. Er is er altijd een actief; wisselen is een andere keuze opslaan en opnieuw laden.
// Portes du Soleil is het eerste gebied: dat zit in de schil en houdt zijn oude sleutels, zodat er niets van iemand kwijtraakt.
import { keur } from './keur.js';
import { GEBIEDEN } from './pakket.js';
import { APP, SITE, BASIS } from './config.js';
export { GEBIEDEN };
export const EERSTE = 'portes-du-soleil', OPSLAG = 'pistekaart-pakken';
const ls = globalThis.localStorage, ken = id => GEBIEDEN.some(g => g.id === id);

// een link kan zeggen bij welk gebied hij hoort: #gebied=trois-vallees&plan=...
function uitLink() {
  const m = /^#gebied=([a-z0-9-]+)(?:&(.*))?$/.exec(globalThis.location?.hash || ''); if (!m || !ken(m[1])) return null;
  history.replaceState(history.state, '', location.pathname + location.search + (m[2] ? '#' + m[2] : '')); return m[1];
}
const gekozen = () => { try { return JSON.parse(ls.getItem('pk.gebied')); } catch { return null; } }, onthoud = id => { try { ls.setItem('pk.gebied', JSON.stringify(id)); } catch { /* geen opslag */ } };
const link = uitLink(); if (link) onthoud(link);
const nu = link || gekozen();
export const GB = GEBIEDEN.find(g => g.id === nu) || GEBIEDEN[0];
globalThis.addEventListener?.('hashchange', e => { const id = uitLink(); if (!id) return; e.stopImmediatePropagation(); if (id === GB.id) return dispatchEvent(new HashChangeEvent('hashchange')); onthoud(id); location.reload(); });

// andere gebieden zitten niet in de Android-app; die haalt hij van de site
const adres = (g, s) => s && (APP && !g.schil ? { ...s, u: SITE + s.u } : s);
export const pakkenVan = g => Object.fromEntries(Object.entries(g.pakken).map(([n, p]) => [n, adres(g, p)])), fotoVan = g => adres(g, g.satelliet), winterVan = g => adres(g, g.winterfoto), dataVan = g => Object.fromEntries(Object.entries(g.json || {}).map(([n, p]) => [n, adres(g, p)]));
export const PAKKEN = pakkenVan(GB), SATELLIET = fotoVan(GB) || { u: '', b: 0 }, WINTERFOTO = winterVan(GB) || { u: '', b: 0 };
if (APP) globalThis.PistekaartApp?.gebiedZet?.(GB.binnen.join()); // het bijhouden met het scherm uit deelt je plek alleen binnen dit gebied
export const VAST = APP && GB.schil; // dit gebied zit in de Android-app zelf
export const LINK = BASIS + '#' + (GB.id === EERSTE ? '' : `gebied=${GB.id}&`); // begin van een link die je deelt

// ---------- wat per gebied apart op de telefoon staat. De rest, zoals je dagen en je groep, is voor alle gebieden samen
const PER = new Set(['gereden', 'prijzen', 'punten', 'favoriet', 'recent', 'thuis', 'plannen', 'loop', 'stand', 'zicht', 'weer', 'mist', 'route', 'onder', 'dagdeel']);
export const sleutel = (k, id = GB.id) => 'pk.' + (id === EERSTE || !PER.has(k) ? '' : id + '.') + k;
export const inKader = (ll, k = GB.binnen) => ll[0] > k[0] && ll[0] < k[2] && ll[1] > k[1] && ll[1] < k[3];
export const gebiedVan = ll => GEBIEDEN.find(g => inKader(ll, g.binnen));
// een plan zonder plekken (alleen thuis) telt mee in elk gebied
export const planHier = p => p.stops.every(s => !s.ll || inKader(s.ll, GB.server));

const lees = (k, id) => { try { const v = ls.getItem(sleutel(k, id)); return v == null ? null : JSON.parse(v); } catch { return null; } };
// in welk gebied een bijgehouden dag was; niets bekend = Portes du Soleil, want meer was er toen niet
export const dagHier = d => (lees('daggebied')?.[d] || EERSTE) === GB.id;
// deze dag heeft al afdalingen in een ander gebied: dan blijft hij daar staan, want een dag hoort bij een gebied
export const dagElders = d => dagHier(d) || !lees('dagsom')?.[d] && !lees('dagbron')?.[d] ? null : GEBIEDEN.find(g => g.id === (lees('daggebied')?.[d] || EERSTE)) || null;
export const dagMerk = (d, bewaar, id = GB.id) => { const m = lees('daggebied') || {}; if ((m[d] || EERSTE) !== id) bewaar('daggebied', { ...m, [d]: id }); };
// reed je die dag ook in een ander gebied, dan staat dat in dagook. Alle punten van een dag zitten in dezelfde lijn; elk gebied laat zijn eigen stuk zien, en de dagtotalen (dagsom) zijn van het eerste
export const dagGebieden = d => { const l = lees('dagook')?.[d]; return [...new Set([lees('daggebied')?.[d] || EERSTE, ...(Array.isArray(l) ? l : [])])].map(id => GEBIEDEN.find(g => g.id === id)).filter(Boolean); };
export const dagInGebied = d => dagGebieden(d).some(g => g.id === GB.id);
export const dagErbij = (d, bewaar, id = GB.id) => { if (dagGebieden(d).some(g => g.id === id)) return; const m = lees('dagook') || {}; bewaar('dagook', { ...m, [d]: [...(m[d] || []), id] }); };

// voor de reservekopie en je account: Portes du Soleil bovenaan zoals altijd, de rest onder 'gebied'
export function kopieVan(sleutels, maak = (k, v) => v) {
  const van = id => Object.fromEntries(sleutels.filter(k => id === EERSTE || PER.has(k)).map(k => [k, maak(k, lees(k, id))]).filter(x => x[1] != null)), rest = Object.fromEntries(GEBIEDEN.filter(g => g.id !== EERSTE).map(g => [g.id, van(g.id)]).filter(x => Object.keys(x[1]).length));
  return { ...van(EERSTE), ...(Object.keys(rest).length ? { gebied: rest } : {}) };
}
export function kopieTerug(d, sleutels, voeg, bewaar) { // elk veld eerst langs de keuring: een kopie komt van buiten
  const in_ = (k, id) => { for (const n of sleutels) if (k?.[n] != null && (id === EERSTE || PER.has(n))) { const v = keur(n, k[n]), h = lees(n, id); if (v !== undefined) bewaar(n, voeg[n] && h ? voeg[n](h, v) : v, id); } };
  in_(d, EERSTE); for (const g of GEBIEDEN) if (g.id !== EERSTE) in_(d.gebied?.[g.id], g.id);
}

// ---------- bestanden
export const kast = async () => { try { return 'caches' in globalThis ? await caches.open(OPSLAG) : null; } catch { return null; } };
const pad = u => u.split('?')[0];
// een oudere versie van hetzelfde bestand: beter dan niets zolang er geen internet is
export async function ouder(c, u) { const p = new URL(pad(u), location.href).href, q = (await c.keys()).filter(q => pad(q.url) === p).pop(); return q && c.match(q); }
export async function haalData(n) {
  if (GB.schil) { const r = await fetch(`data/${n}.json`); if (!r.ok) throw new Error(n + ' ' + r.status); return r.json(); }
  const p = dataVan(GB)[n]; if (!p) return {}; const c = await kast(); let r = c && await c.match(p.u);
  if (!r) try { r = await fetch(p.u); if (!r.ok) throw new Error(n + ' ' + r.status); if (c) { await c.put(p.u, r.clone()); const vol = new URL(p.u, location.href).href; for (const q of await c.keys()) if (q.url !== vol && pad(q.url) === pad(vol)) await c.delete(q); } } catch (e) { r = c && await ouder(c, p.u); if (!r) throw e; }
  return r.json();
}
// de bestanden waar de routeplanner op rekent horen bij elkaar: alles nieuw, of alles van de vorige versie
export async function haalSet(namen) {
  if (GB.schil) return Promise.all(namen.map(haalData)); const d = dataVan(GB), c = await kast(), er = namen.filter(n => d[n]); let r;
  try { r = await Promise.all(er.map(async n => { const h = c && await c.match(d[n].u); if (h) return h; const q = await fetch(d[n].u); if (!q.ok) throw new Error(n + ' ' + q.status); return new Response(await q.blob(), { headers: { 'content-type': 'application/json' } }); }));
    if (c) try { // eerst alles erbij, dan pas de oude weg: valt het halverwege stil, dan is de vorige versie er nog helemaal
      for (const [i, n] of er.entries()) await c.put(d[n].u, r[i].clone());
      const nieuw = new Set(er.map(n => new URL(d[n].u, location.href).href)), oud = new Set([...nieuw].map(pad)); for (const q of await c.keys()) if (!nieuw.has(q.url) && oud.has(pad(q.url))) await c.delete(q);
    } catch { /* opslag vol: dan werkt het nu wel, maar zonder internet nog met de vorige versie */ }
  } catch (e) { r = c ? await Promise.all(er.map(n => ouder(c, d[n].u))) : []; if (r.length < er.length || r.some(x => !x)) throw e; }
  const j = await Promise.all(r.map(x => x.json())); return namen.map(n => er.includes(n) ? j[er.indexOf(n)] : {});
}
// mag dit bestand weg? Alleen als het van dit gebied is en verouderd, of van een gebied dat niet meer bestaat
export function overbodig(url) {
  for (const g of GEBIEDEN) for (const p of [...Object.values(pakkenVan(g)), ...Object.values(dataVan(g)), fotoVan(g), winterVan(g)]) if (p && pad(url) === new URL(pad(p.u), location.href).href) return g.id === GB.id && url !== new URL(p.u, location.href).href;
  return true;
}
export function kies(id) {
  const was = lees('route'); if (was && !lees('route', id)) { const { van, naar, ...r } = was; try { ls.setItem(sleutel('route', id), JSON.stringify(r)); } catch { /* vol */ } } // je voorkeuren gaan mee, je route niet
  onthoud(id); location.reload();
}
// laden lukt niet: bied het gebied aan dat er altijd is
export function terugWeg(el) { if (GB.id === EERSTE) return; const b = document.createElement('button'); b.className = 'k hoofd'; b.textContent = 'Terug naar ' + GEBIEDEN[0].naam; b.onclick = () => kies(EERSTE); el.append(b); }
