// Haalt van een gekoppelde camera de lijst van vandaag en kleine voorbeelden met tijd en plek. De grote bestanden blijven op de camera.
// Zonder scherm; test: node test/camera.test.mjs. `haal(pad)` geeft een Response: in de Android-app gaat dat via Camera.java over de wifi van de camera.
// GoPro: https://gopro.github.io/OpenGoPro/docs/. Theta en Insta360: de open OSC-standaard (camera.listFiles).
import { dag } from './hulp.js';
export const HOOGST = 200; // zoveel per keer, de nieuwste eerst
const TEGELIJK = 2, VER = 90000; // ms: zo dicht bij een meting van Mijn dag is de plek uit het bestand niet nodig
export class CameraFout extends Error { constructor(soort) { super(soort); this.soort = soort; } }

// ---------- klokken. Een camera geeft tijd zonder tijdzone: ook `cre` van GoPro is de stand van zijn klok, geteld alsof het UTC is (github.com/gopro/OpenGoPro/issues/585).
// Daarom vragen we hoe laat de camera het nu vindt. Dat min het echte moment is `scheef`: zijn tijdzone en zijn afwijking in een getal.
export const goproKlok = a => { const d = /^(\d{4})_(\d\d)_(\d\d)$/.exec(a?.date), t = /^(\d\d)_(\d\d)_(\d\d)$/.exec(a?.time); return d && t ? Date.UTC(+d[1], d[2] - 1, +d[3], +t[1], +t[2], +t[3]) : null; };
export const oscKlok = s => { const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(s || ''); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null; };
const zone = t => -new Date(t).getTimezoneOffset(), twee = n => String(n).padStart(2, '0'); // minuten voor op UTC, volgens de telefoon
const delen = t => { const d = new Date(t); return { d: [d.getFullYear(), twee(d.getMonth() + 1), twee(d.getDate())], t: [twee(d.getHours()), twee(d.getMinutes()), twee(d.getSeconds())] }; };
const zomer = t => { const j = new Date(t).getFullYear(); return zone(t) > Math.min(zone(Date.UTC(j, 0, 1)), zone(Date.UTC(j, 6, 1))); };

// ---------- de lijst van een GoPro: { media: [{ d: map, fs: [{ n: naam, cre, g, b, l, ... }] }] }, alles als tekst
export function goproLijst(j) {
  const uit = [], eerste = new Set();
  for (const m of j?.media || []) for (const f of m.fs || []) {
    const s = /^([A-Za-z0-9_]{1,40})\.(jpg|mp4|360)$/i.exec(f.n || ''); if (!s || !/^\d{3}\w{5}$/.test(m.d || '') || !(+f.cre > 0)) continue; const film = !/jpg/i.test(s[2]), h = film && /^(G[A-Z])(\d\d)(\d{4})$/.exec(s[1]); // een lange film knipt GoPro in stukken: GX01, GX02 met hetzelfde nummer
    if (h && h[2] === '01') eerste.add(m.d + h[1] + h[3]); uit.push({ naam: f.n, pad: m.d + '/' + f.n, klok: +f.cre * 1000, film, rond: /360/.test(s[2]) || /^GS/.test(s[1]), stuk: h && h[2] !== '01' ? m.d + h[1] + h[3] : null });
  }
  return uit.filter(f => !f.stuk || !eerste.has(f.stuk));
}
export const oscLijst = l => (l || []).filter(f => f?.name && !/\.(dng|lrv|insprj)$/i.test(f.name)).map(f => {
  const film = /\.(mp4|insv|mov)$/i.test(f.name), k = oscKlok(f.dateTimeZone || f.dateTime), z = /([+-])(\d\d):(\d\d)$/.exec(f.dateTimeZone || ''), la = +f.lat, lo = +f.lng; // bij een film is dit het einde van de opname
  return { naam: f.name, klok: k == null ? null : k - (film && f._recordTime > 0 ? f._recordTime * 1000 : 0), zone: z ? (z[1] === '-' ? -1 : 1) * (+z[2] * 60 + +z[3]) : null, film, rond: f.width > 0 && f.height > 0 ? +f.width === 2 * f.height : true, beeld: f.thumbnail || '', ...(f._recordTime > 0 && { duur: f._recordTime }), ...(Math.abs(la) <= 90 && Math.abs(lo) <= 180 && (la || lo) && f.lat != null && f.lng != null && { ll: [lo, la] }) };
}).filter(f => f.klok != null);

const plaatje = b64 => { const s = atob(b64.replace(/[^A-Za-z0-9+/=]/g, '')); return new Blob([Uint8Array.from(s, c => c.charCodeAt(0))], { type: 'image/jpeg' }); };
const isJpg = async b => { const k = new Uint8Array(await b.slice(0, 3).arrayBuffer()); return b.size > 100 && k[0] === 0xFF && k[1] === 0xD8; };

// ---------- ophalen. geheugen: { gehad: { dag: [namen] }, oud: { dag: { naam: scheef } } }, hoort bij een camera
// Geeft { fotos: [{ naam, soort, blob, cam, u, ll, rond, bol, duur }], al, meer, mis, klok, geheugen }. u: zeker moment in seconden, ll: [lengte, breedte], bol: het voorbeeld zelf is een 360-beeld
export async function haalVandaag({ soort, naam = '', haal, nu = () => Date.now(), geheugen = {}, zeg = () => {}, spoor = [], lees = {}, stop = () => false, wacht = ms => new Promise(r => setTimeout(r, ms)) }) {
  const G = { gehad: geheugen.gehad || {}, oud: geheugen.oud || {} }, vandaag = dag(new Date(nu())), had = new Set(G.gehad[vandaag] || []), oud = G.oud[vandaag] || {};
  const kijk = () => { if (stop()) throw new CameraFout('gestopt'); };
  let stil = 0; async function vraag(pad, vorm = 'json') { kijk(); let r; try { r = await haal(pad); } catch { throw new CameraFout('weg'); } stil = r.status === 504 ? stil + 1 : 0; if (r.status === 503 || stil > 4) throw new CameraFout('weg'); if (!r.ok) return null; try { return vorm === 'json' ? await r.json() : await r.blob(); } catch { return null; } }
  const houvol = async f => { for (let i = 0; ; i++) { const a = await f(); if (a || i > 2) return a; await wacht(800); } }; // net na het verbinden antwoordt een camera soms nog niet
  const osc = (n, p) => vraag('osc/commands/execute?osc=' + encodeURIComponent(JSON.stringify({ name: 'camera.' + n, parameters: p })));

  zeg({ fase: 'lijst' }); let lijst = [], scheef = null; const gopro = soort === 'gopro';
  if (gopro) {
    const j = await houvol(() => vraag('gopro/media/list')); if (!j) throw new CameraFout('lijst'); lijst = goproLijst(j);
    const k = goproKlok(await vraag('gopro/camera/get_date_time')); if (k != null) scheef = k - nu(); // kent hij dit niet, dan gaan we ervan uit dat hij gelijk loopt met je telefoon
  } else {
    const wat = soort === 'theta' ? 'dateTimeZone' : '_dateTime', o = await houvol(() => osc('getOptions', { optionNames: [wat] })), k = oscKlok(o?.results?.options?.[wat]); if (k != null) scheef = k - nu();
    const reeks = async fileType => { // false: de camera kent dit soort niet
      for (let vanaf = 0, laatst = null; vanaf < 400;) {
        const r = await osc('listFiles', { fileType, startPosition: vanaf, entryCount: 20, maxThumbSize: 640, ...(soort === 'theta' && { _detail: true }) }); if (r?.state !== 'done') return vanaf > 0;
        const e = r.results?.entries || [], l = oscLijst(e), q = l.at(-1); if (!e.length || e[0].name === laatst) break; lijst.push(...l); vanaf += e.length; laatst = e[0].name; zeg({ fase: 'lijst', n: lijst.length });
        if (vanaf >= (r.results.totalEntries ?? 0) || q && dag(new Date(q.klok - (scheef ?? zone(nu()) * 6e4))) < vandaag) break; // de nieuwste staan vooraan, dus verder terug hoeft niet
      } return true;
    };
    if (!await reeks('all')) { const a = await reeks('image'), b = await reeks('video'); if (!a && !b) throw new CameraFout('lijst'); }
  }
  const gewoon = zone(nu()) * 6e4, wanneer = f => f.klok - (oud[f.naam] ?? scheef ?? (f.zone != null ? f.zone * 6e4 : gewoon));
  const alle = lijst.map(f => ({ ...f, t: wanneer(f) })).filter(f => dag(new Date(f.t)) === vandaag && f.t < nu() + 300000).sort((a, b) => b.t - a.t), nieuw = alle.filter(f => !had.has(f.naam)), l = nieuw.slice(0, HOOGST);

  const dichtbij = t => { let a = 0, b = spoor.length; while (a < b) { const m = a + b >> 1; if (spoor[m] * 1000 < t) a = m + 1; else b = m; } return [spoor[a - 1], spoor[a]].some(s => s != null && Math.abs(s * 1000 - t) < VER); };
  let klaar = 0, mis = 0, leeg = 0; const uit = [];
  async function een(f) {
    let b = null; if (!gopro) { if (f.beeld) try { b = plaatje(f.beeld); } catch { /* geen plaatje */ } } else { if (!f.film) b = await vraag('gopro/media/screennail?path=' + f.pad, 'blob'); if (!b || !await isJpg(b)) b = await vraag('gopro/media/thumbnail?path=' + f.pad, 'blob'); }
    if (!b || !await isJpg(b)) { mis++; return; }
    // een plek uit het bestand kost extra tijd, dus alleen als Mijn dag toen niet liep. Zit er drie keer niets in, dan heeft deze camera geen gps
    let ll = f.ll || null; if (!ll && gopro && leeg < 3 && !dichtbij(f.t)) {
      if (!f.film && lees.leesFoto && !f.rond) { const k = await vraag('videos/DCIM/' + f.pad, 'blob'); if (k) try { ll = (await lees.leesFoto(k, f.naam))?.ll || null; } catch { /* zonder plek */ } }
      else if (f.film && lees.gpsUitGpmf) { const k = await vraag('gopro/media/gpmf?path=' + f.pad, 'blob'); if (k) try { ll = lees.gpsUitGpmf(new DataView(await k.arrayBuffer()))?.p?.[0]?.slice(0, 2) || null; } catch { /* zonder plek */ } }
      leeg = ll ? 0 : leeg + 1;
    }
    uit.push({ naam: f.naam, soort: f.film ? 'film' : 'foto', blob: b.type === 'image/jpeg' ? b : new Blob([b], { type: 'image/jpeg' }), cam: naam, u: Math.round(f.t / 1000), ...(ll && { ll }), ...(f.rond && { rond: true }), ...(f.rond && !gopro && { bol: 'equi' }), ...(f.duur && { duur: f.duur }) });
  }
  const rij = [...l]; zeg({ fase: 'haal', n: 0, van: l.length });
  await Promise.all(Array.from({ length: TEGELIJK }, async () => { for (let f; (f = rij.shift());) { await een(f); zeg({ fase: 'haal', n: ++klaar, van: l.length, laatst: uit.at(-1) }); } }));

  // de klok gelijkzetten, zodat de volgende foto's meteen kloppen. De foto's van daarvoor onthouden hun oude verschil
  let klok = null; const af = scheef == null ? 0 : scheef - gewoon; if (scheef != null && Math.abs(af) > 20000) {
    const { d, t } = delen(nu()); let ok = false; if (gopro) { const p = `gopro/camera/set_date_time?date=${d.join('_')}&time=${t.join('_')}`; ok = !!await vraag(`${p}&tzone=${zone(nu())}&dst=${zomer(nu()) ? 1 : 0}`, 'blob') || !!await vraag(p, 'blob'); }
    else if (soort === 'theta') { const z = zone(nu()), a = Math.abs(z); ok = (await osc('setOptions', { options: { dateTimeZone: `${d.join(':')} ${t.join(':')}${z < 0 ? '-' : '+'}${twee(Math.floor(a / 60))}:${twee(a % 60)}` } }))?.state === 'done'; }
    klok = { af: Math.round(af / 1000), ok }; if (ok) for (const f of alle) oud[f.naam] ??= scheef;
  }
  uit.sort((a, b) => a.u - b.u); return { fotos: uit, al: alle.length - nieuw.length, meer: nieuw.length - l.length, mis, klok, vandaag, geheugen: { gehad: { [vandaag]: [...had, ...uit.map(f => f.naam)] }, oud: { [vandaag]: oud } } }; // alleen vandaag bewaren
}
