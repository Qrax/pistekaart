// De webcams van het skigebied: op de kaart, in de lijst bij Weer, en bij de piste, lift of route waar ze staan.
// Het beeld zelf openen we op de site van de webcam. Skaping wil dat je het eerst vraagt als je zijn beelden op je eigen site zet, dus dat doen we bij geen enkele.
import { esc, meters, dag, nuSec, bewaar, haal, getal } from './hulp.js';
import { GB } from './gebied.js';
import { DRUKTE } from './config.js';
import { fc } from './kaart.js';
import { leesDrukte, leesRijcam, rijStand, stand, kort, uur, rond, bij, NIVEAU } from './drukte.js';
import { liftSleutel } from './rijen.js';

const KLEUR = ['var(--open)', 'var(--label2)', 'var(--let)'], VERS = 5 * 60e3, NAAST = [21, -21], uitHost = u => new URL(u).hostname.replace(/^(?:www|app|m)\./, '');
export function maakCams(x) {
  const { S, F, map, toon, toonFilter, toonPiste, toonLift, weer, toonRoute, schakel, icoon, tip, bladOp } = x, C = GB.cams || [], van = id => C.find(c => c.id === id);
  let D = C.some(c => c.tel) ? leesDrukte(haal('drukte', null)) : null, R = D && leesRijcam(haal('drukte', null)), gehaald = 0, bezig = null, open_ = null;
  const nu = c => D?.[c.id] ? stand(D[c.id], dag(new Date()), Math.floor(nuSec() / 60)) : null, aan = () => F.cams !== false;

  // ---------- de tellingen: alleen ophalen als er iets van te zien is
  function haalDrukte() {
    if (!C.some(c => c.tel) || bezig || Date.now() - gehaald < VERS || !navigator.onLine) return; gehaald = Date.now();
    bezig = fetch(DRUKTE, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(d => { const n = leesDrukte(d); if (n) { D = n; R = leesRijcam(d); bewaar('drukte', d); vers(); } }).catch(() => {}).finally(() => { bezig = null; });
  }
  // staat er een blad open waar een telling in hoort, dan komt die er zo in, zonder dat het blad verspringt
  function vers() { for (const e of document.querySelectorAll('[data-cams]')) { const [w, id] = e.dataset.cams.split('/'), h = w === 'sneeuw' ? sneeuwIn() : w === 'zicht' ? zichtIn() : w === 'cam' ? telBlok(van(id)) : w === 'druk' ? geteldIn() : null; if (h == null || e.h_ === h) continue; const op = [...e.querySelectorAll('details')].map(d => d.open); e.h_ = h; e.innerHTML = h; e.querySelectorAll('details').forEach((d, i) => { d.open = !!op[i]; }); } for (const e of document.querySelectorAll('[data-camkort]')) { const c = van(e.dataset.camkort), k = kort(nu(c)); if (k) e.textContent = k; } }

  // ---------- een camera
  const kleurpunt = s => s?.vers && s.niveau != null && s.z !== 0 ? `<i class="cpunt" style="--k:${KLEUR[s.niveau]}"></i>` : '';
  function telBlok(c) {
    const s = nu(c), l = (D?.[c.id]?.[dag(new Date())] || []).filter(q => q[1] != null); if (!s) return c.tel ? tip('Van vandaag is er nog geen telling. Die komt er tussen 9 en 17 uur elk half uur bij, als je internet hebt.', 'kalm', 'klok') : ''; let h = '';
    if (s.z === 0) h = `<b class="cgroot">Mist of weinig zicht</b><p>Op de foto van ${uur(s.m)} is weinig te zien. ${c.tel ? 'Mensen tellen lukt dan niet.' : 'Reken hier op weinig zicht.'}</p>`;
    else if (s.n != null) h = `<b class="cgroot">${kleurpunt(s)}${s.vers && s.niveau != null ? NIVEAU[s.niveau] + ' voor deze plek' : `${s.n < 20 ? s.n || 'Geen' : 'Rond ' + rond(s.n)} ${s.n === 1 ? 'mens' : 'mensen'}`}</b><p>${s.vers && s.niveau != null ? `${s.n < 20 ? s.n || 'Geen' : 'Rond ' + rond(s.n)} ${s.n === 1 ? 'mens' : 'mensen'} op de foto van ${uur(s.m)}.` : `Op de foto van ${uur(s.m)}${s.vers ? '' : ', dat is al even geleden'}.`}${s.gewoon != null ? ` Andere dagen rond deze tijd: ${s.gewoon < 20 ? s.gewoon : 'rond ' + rond(s.gewoon)}.` : ''}${s.z === 1 ? ' Het zicht was matig.' : ''}</p>`;
    else if (s.z != null) h = `<b class="cgroot">${s.z === 1 ? 'Matig zicht' : 'Geen mist'}</b><p>Op de foto van ${uur(s.m)}.</p>`;
    if (l.length > 2) { const top = Math.max(20, ...l.map(q => q[1])), n = l.at(-1); h += `<div class="cdag" role="img" aria-label="Mensen op de camera vandaag: ${l.map(q => `${uur(q[0])} ${rond(q[1])}`).join(', ')}">${l.map(q => `<span${q === n ? ' class="nu"' : ''}><em>${q === n || q[1] === Math.max(...l.map(y => y[1])) ? rond(q[1]) : ''}</em><i style="height:${Math.max(2, q[1] / top * 56).toFixed(0)}px"></i></span>`).join('')}</div><div class="cas"><span>${uur(l[0][0])}</span><span>vandaag</span><span>${uur(n[0])}</span></div>`; }
    return `<div class="groep pad ctel">${h}</div>${c.tel ? `<p class="bij na">Een computer telt wie er in beeld staat, niet hoe lang de rij bij de lift is. In een proef met 13 foto's zat hij er hooguit 15 procent naast, en bij weinig mensen hooguit twee.</p>` : ''}`;
  }
  function terug() {
    const v = bladOp(), t = S.terug; if (v === 'cam' || t && !t.id) return;
    const id = +(/^[pl](\d+)$/.exec(v || '')?.[1] ?? -1); S.terug = v === 'plan' ? { naam: 'Je plan', blijf: true, lijn: S.res, doe: () => x.samen().toonPlan(false) } : v === 'route' && !S.onder ? { naam: 'Route', blijf: true, route: true, doe: () => toonRoute(false, false) }
      : id >= 0 ? { naam: esc(document.querySelector('#inhoud h2')?.textContent || 'Terug'), doe: () => (v[0] === 'p' ? toonPiste : toonLift)(id) } : v === 'weer' ? weer().terug() : v === 'filter' ? { naam: 'Kaartlagen', doe: toonFilter } : null;
  }
  function open(id, stil) { // stil: je tikte hem op de kaart aan
    const c = van(id); if (!c) return; terug(); if (!S.terug) x.klein(); x.tabAan('kaart'); open_ = id; if (!S.terug?.lijn && !S.terug?.route) x.merk([]); const afst = S.gps && S.binnen && c.ll ? bij([c], [[S.gps.ll]], 1e6)[0]?.d : null;
    toon(`<div class="kop"><span class="bord vk" style="--k:#33425c">${icoon('camera')}</span><div><h2>${esc(c.n)}</h2><p>Webcam · ${esc(c.st)}${c.h ? ` · ${getal(c.h)} m` : ''}${afst != null ? ` · ${meters(afst)} hemelsbreed` : ''}</p></div></div>
      ${c.w ? `<p class="bij na">${esc(c.w)}</p>` : ''}
      <div class="kn"><a class="k hoofd" href="${esc(c.u)}" target="_blank" rel="noopener">Bekijk het beeld van nu</a></div>
      <div data-cams="cam/${c.id}">${telBlok(c)}</div>
      ${c.ca ? tip('De plek op de kaart is ongeveer, de camera staat hier in de buurt.', 'kalm', 'info') : ''}
      <p class="bij na">Het beeld is van ${esc(c.b)}, opent op ${esc(uitHost(c.u))} en heeft internet nodig. Kijk er ook op hoe de sneeuw erbij ligt: dat ziet de kaart zelf niet.</p>`, { id: 'cam' });
    if (c.ll) { x.merk([{ ll: c.ll, n: c.n, k: '#33425c' }]); const onder = map.project(c.ll).y > innerHeight - x.ruimte().bottom; /* het blad schuift nog, dus niet meten waar het nu staat */ if (stil !== true || onder) { x.volgUit(); map.easeTo({ center: c.ll, zoom: stil === true ? map.getZoom() : Math.max(14, map.getZoom()), offset: x.midden(), duration: 700 }); } }
    haalDrukte();
  }

  // ---------- rijen in andere bladen
  const rijtje = (c, d, kaal) => { const s = nu(c), k = kort(s); return `<button class="rij pijl" data-do="cam:${c.id}"><span class="bord vk" style="--k:#33425c">${icoon('camera')}</span><span class="m"><b>${kaal ? '' : 'Webcam '}${esc(c.n)}</b>${kaal ? '' : `<small>${d == null ? esc(c.st) : d < 60 ? 'Staat hier' : `${meters(d)} hiervandaan`}</small>`}${k || c.tel ? `<small class="ck">${kleurpunt(s)}<span data-camkort="${c.id}">${k}</span></small>` : ''}</span></button>`; };
  // bij een piste of lift: hoogstens twee, en alleen als je er wat aan hebt
  function vlakbij(lijnen, max = 700) { const l = bij(C, lijnen, max).slice(0, 2); if (!l.length) return ''; if (l.some(q => q.c.tel)) haalDrukte(); return `<div class="groep">${l.map(q => rijtje(q.c, q.d)).join('')}</div>`; }
  function route(r) { const l = r?.stappen ? bij(C, r.stappen.filter(s => s.c?.length > 1 && !s.bus).map(s => s.c), 350).map(q => q.c) : []; if (!l.length) return ''; if (l.some(c => c.tel)) haalDrukte(); return `<div class="groep"><details><summary class="rij"><span class="bord vk" style="--k:#33425c">${icoon('camera')}</span><span class="m"><b>${l.length === 1 ? 'Een webcam' : l.length + ' webcams'} op je route</b><small>${l.map(c => esc(c.n)).slice(0, 3).join(', ')}${l.length > 3 ? ' en meer' : ''}</small></span></summary>${l.map(c => rijtje(c)).join('')}</details></div>`; }
  // in Weer: eerst hoe druk het is, dan alle camera's per dorp
  function sneeuwIn() {
    const t = C.filter(c => c.tel).map(c => ({ c, s: nu(c) })).filter(q => q.s?.vers), per = new Map(); for (const c of C) { if (!per.has(c.st)) per.set(c.st, []); per.get(c.st).push(c); }
    return `${t.length ? `<h3 class="kopje">Hoe druk is het</h3><p class="bij">Geteld op de webcams, met de tijd van de foto.</p><div class="groep">${t.sort((a, b) => (b.s.niveau ?? -1) - (a.s.niveau ?? -1)).map(({ c }) => rijtje(c)).join('')}</div>` : ''}<h3 class="kopje">Webcams</h3><p class="bij">Alleen met internet.</p><div class="groep">${[...per].map(([st, l]) => `<details><summary class="rij"><span class="m"><b>${esc(st)}</b><small>${l.map(c => esc(c.n)).join(', ')}</small></span></summary>${l.map(c => rijtje(c, null, true)).join('')}</details>`).join('')}</div>`;
  }
  // op het blad Drukte: dezelfde tellingen. Alle camera's die tellen staan boven aan een lift, dus dit is geen rij
  function geteldIn() { const t = C.filter(c => c.tel).map(c => ({ c, s: nu(c) })).filter(q => q.s?.vers).sort((a, b) => (b.s.niveau ?? -1) - (a.s.niveau ?? -1)); return t.length ? `<h3 class="kopje">Druk boven</h3><p class="bij">Geteld op de webcams. Die staan boven aan de lift, dus dit is niet de rij beneden.</p><div class="groep">${t.map(({ c }) => rijtje(c)).join('')}</div>` : ''; }
  function geteld() { if (!C.some(c => c.tel)) return ''; haalDrukte(); return `<div data-cams="druk">${geteldIn()}</div>`; }
  function sneeuw() { if (!C.length) return ''; haalDrukte(); return `<div data-cams="sneeuw">${sneeuwIn()}</div>`; }
  // onder Zicht en mist: wat de camera's zelf zagen. De verwachting ernaast is een som, dit is een foto
  function zichtIn() { const l = C.map(c => ({ c, s: nu(c) })).filter(q => q.s?.vers && q.s.z != null), en = a => a.map(q => `${esc(q.c.n)} (${uur(q.s.m)})`).join(', '), m = l.filter(q => q.s.z === 0), g = l.filter(q => q.s.z > 0); return l.length ? `<p class="bij na">Op de webcams: ${[m.length && `mist of weinig zicht bij ${en(m)}`, g.length && `geen mist bij ${en(g)}`].filter(Boolean).join('; ')}.</p>` : ''; }
  const zicht = () => C.length ? `<div data-cams="zicht">${zichtIn()}</div>` : '';

  // ---------- op de kaart
  function laag() {
    if (!C.length) return; const p = aan() ? C.filter(c => c.ll).map(c => ({ type: 'Feature', properties: { id: c.id, n: c.n }, geometry: { type: 'Point', coordinates: c.ll } })) : [];
    if (map.getSource('cams')) return map.getSource('cams').setData(fc(p)); if (!p.length) return; map.addSource('cams', { type: 'geojson', data: fc(p) });
    // een camera hangt bijna altijd aan het gebouwtje van een lift. Hij staat er daarom schuin boven, anders verdwijnt hij achter het liftteken
    map.addLayer({ id: 'n-cam', type: 'symbol', source: 'cams', minzoom: 12, layout: { 'icon-image': 'p-camera', 'icon-size': ['interpolate', ['linear'], ['zoom'], 12, .62, 15, .92], 'icon-offset': NAAST, 'icon-allow-overlap': true, 'icon-padding': 0 } }, map.getLayer('n-plek') ? 'n-plek' : undefined);
  }
  // wie het dichtst bij je vinger staat wint: de camera of de lift of plek (q) eronder
  function raak(pt, q) {
    if (!map.getLayer('n-cam')) return null; const maat = .62 + (Math.max(12, Math.min(15, map.getZoom())) - 12) * .1, ver = (c, o = [0, 0]) => { const a = map.project(c); return Math.hypot(a.x + o[0] * maat - pt.x, a.y + o[1] * maat - pt.y); };
    const f = map.queryRenderedFeatures([[pt.x - 12, pt.y - 12], [pt.x + 12, pt.y + 12]], { layers: ['n-cam'] }).map(f => ({ id: f.properties.id, d: ver(f.geometry.coordinates, NAAST) })).sort((a, b) => a.d - b.d)[0];
    return f && (q?.geometry?.type !== 'Point' || f.d < ver(q.geometry.coordinates)) ? { doe: () => open(f.id, true) } : null;
  }
  addEventListener('online', () => { gehaald = 0; if (['cam', 'weer'].includes(bladOp())) haalDrukte(); }); setInterval(() => { if (!document.hidden && ['cam', 'weer'].includes(bladOp())) { haalDrukte(); vers(); } }, 60e3);
  return { laag, raak, vlakbij, route, sneeuw, geteld, zicht, nu: id => nu(van(id)), rij: (l, t) => R ? rijStand(R[liftSleutel(l)], t) : null, haalDrukte, open: () => open_, laagRij: () => C.length ? schakel('camlaag', aan(), 'Webcams', { uitleg: 'Tik op een camera voor het beeld van nu' }) : '', DOE: { cam: open, camlaag: () => { F.cams = !aan(); bewaar('filter', F); laag(); toonFilter(); } } };
}
