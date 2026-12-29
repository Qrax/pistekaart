// Verbinding met de groepsserver: inloggen, wie waar is, plannen en dagtotalen. Geen scherm. Alles wat je zelf maakt staat eerst op je telefoon.
import { isAfspraak } from './afspreken.js';
import { GROEP, APP } from './config.js';
import { bewaar, haal, dag, nuSec } from './hulp.js';
import { afstand } from './route.js';
import { voeg as voegSter } from './sterren.js';
import { kopieVan, kopieTerug, planHier, GEBIEDEN, GB, EERSTE } from './gebied.js';

const SYNC = ['weg', 'gereden', 'favoriet', 'dagsom', 'daggebied', 'plannen', 'sterren']; // wat er in je account wordt bewaard; je thuis en je gps-lijnen niet
export const G = { ...{ sleutel: null, ik: null, code: null, groep: null, deel: false, totalen: false, wegplan: [], wis: [], nog: [], kopieT: 0, wacht: 0 }, ...haal('groep', {}), stand: haal('groepstand', null), fout: null, naar: [] };
const slaop = () => bewaar('groep', { sleutel: G.sleutel, ik: G.ik, code: G.code, groep: G.groep, deel: G.deel, totalen: G.totalen, wegplan: G.wegplan, wis: G.wis, nog: G.nog, kopieT: G.kopieT, wacht: G.wacht });
const meld = () => G.naar.forEach(f => f());
// 'kopienog' = net ingelogd en nog niet bevestigd wie je bent: tot dan gaat er niets van deze telefoon naar de server
const wachtNog = () => !!haal('kopienog', null);
let mut = 0, onderweg = 0; // wijzigingen aan plannen: een stand die intussen is opgevraagd kan nog de oude zijn, die gooien we weg

async function vraagServer(m, pad, d, met = G.sleutel) { // met: de sleutel, soms nog die van een groep waar je al uit bent
  const telt = m !== 'GET' && pad.startsWith('/plan'); if (telt) { mut++; onderweg++; } const c = new AbortController(), tm = setTimeout(() => c.abort(), 12000);
  try {
    const r = await fetch(GROEP + pad, { method: m, cache: 'no-store', signal: c.signal, headers: { ...(d ? { 'content-type': 'application/json' } : {}), ...(met ? { authorization: 'Bearer ' + met } : {}) }, body: d ? JSON.stringify(d) : undefined }), j = await r.json().catch(e => { if (r.ok) throw e; return {}; });
    if (r.status === 401 && G.sleutel && met === G.sleutel) { G.sleutel = null; G.eruit = G.groep?.naam || 'je groep'; elkPlan(l => los(l, G.ik?.id)); slaop(); app(); meld(); } if (!r.ok) throw Object.assign(new Error(j.fout || 'antwoord ' + r.status), { code: r.status, j }); return j;
  } catch (e) { if (e.name === 'AbortError') throw new Error('geen antwoord'); throw e; // een DOMException heeft zelf ook een code, en die is niet van de server
  } finally { clearTimeout(tm); if (telt) { mut++; onderweg--; } }
}
// de Android-app stuurt je plek zelf door zolang Mijn dag loopt, ook met het scherm uit
const app = () => { if (APP) { const t = haal('thuis', null)?.ll; window.PistekaartApp.thuisZet?.(t ? t[1] : 0, t ? t[0] : 0); window.PistekaartApp.groepZet?.(GROEP + '/plek', G.sleutel || '', !!(G.sleutel && G.deel)); } };
globalThis.addEventListener?.('pkbewaar', e => { if (e.detail === 'thuis') app(); }); // de app zelf stuurt bij Thuis ook geen plek
app();

export const namen = code => vraagServer('POST', '/in', { code }); // { groep, leden }
const netjes = c => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
// ---------- wat de server nog moet horen van een groep waar je al uit bent. Zonder verbinding blijft het staan en gaat het mee zodra het kan (ververs), met de sleutel van toen
const laterWeg = (s, l) => bewaar('laterweg', [...haal('laterweg', []), { s, l, t: Date.now(), d: G.stand?.scheef || 0 }].slice(-12));
export const nogWeg = () => haal('laterweg', []).length > 0;
let ruimt = null;
const ruimOp = () => ruimt ||= (async () => {
  await null; for (let n = 0, q; n < 60 && (q = haal('laterweg', [])[0]); n++) {
    // later pas: dan alleen de plek van toen, niet een nieuwere van je andere telefoon. Drie minuten speling, want de klok van de server loopt niet gelijk
    const [m, p] = q.l[0], laat = p === '/plek' && Date.now() - q.t > 180e3 ? '?t=' + Math.round(q.t - q.d + 180e3) : '', c = await vraagServer(m, p + laat, m === 'POST' ? {} : null, q.s).then(() => 200, e => e.code || 0);
    if (!c || c === 429 || c >= 500) return; bewaar('laterweg', haal('laterweg', []).flatMap(x => x.s !== q.s || x.t !== q.t ? [x] : c === 401 || q.l.length < 2 ? [] : [{ ...x, l: q.l.slice(1) }])); // 401: die sleutel is al weg
  }
})().finally(() => { ruimt = null; });
/* De sleutel voor deze telefoon maken we hier, en we bewaren hem tot het antwoord er is. Valt dat weg, dan herkent de server je bij de volgende poging. Doe je daarna iets anders,
   dan ruimen we de eerste poging op: de groep die niemand kent, of de naam die je toch niet koos. Tik je die naam nu zelf aan in de lijst, dan blijft hij natuurlijk staan. */
async function poging(...w) {
  const k = JSON.stringify(w); let was = haal('poging', null); if (was && [G, ...anders()].some(a => a.sleutel === was.s)) was = null; // in een ander tabblad gelukt
  let nu = was; if (was?.k !== k) { if (was) { const [soort, code] = JSON.parse(was.k); laterWeg(was.s, [soort === 'groep' ? ['DELETE', '/groep'] : soort === 'nieuw' && !(w[0] === 'lid' && w[1] === code) ? ['DELETE', '/ik'] : ['POST', '/uit']]); } nu = { k, s: [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('') }; bewaar('poging', nu); }
  await ruimOp(); return nu.s; // eerst weg wat nog weg moest: anders wacht je op een ja van de telefoon waarop je net uitlogde, en dat is deze
}
// wie: het nummer van een naam uit de lijst, of { naam, bord } voor een nieuwe
export async function login(code, wie) { const nw = typeof wie === 'object', c = netjes(code), sleutel = await poging(...(nw ? ['nieuw', c, wie.naam, !!wie.bord] : ['lid', c, wie])), r = await vraagServer('POST', '/in', nw ? { code, nieuw: wie, sleutel } : { code, lid: wie, sleutel }); if (!G.sleutel) eigenWeg(); await parkeer(); erin({ ...r, code: c }); return r.kopie; }
// een telefoon die onder jouw naam binnenkwam: 'dat ben ik' (true) of 'haal weg' (false)
export async function telefoon(id, goed) { await vraagServer(goed ? 'PUT' : 'DELETE', '/telefoon/' + id, goed ? {} : null); if (G.stand) G.stand.telefoons = G.stand.telefoons?.filter(t => t.id !== id); meld(); }
export async function maak(naam, ik) { const r = await vraagServer('POST', '/groep', { naam, ik, sleutel: await poging('groep', naam, ik.naam, !!ik.bord) }); await parkeer(); erin(r); }
function erin(r) { Object.assign(G, { sleutel: r.sleutel, ik: r.ik, code: r.code || null, groep: r.groep || null, deel: !!r.deel, totalen: !!r.totalen, wegplan: r.wegplan || [], wis: r.wis || [], nog: r.nog || [], kopieT: r.kopieT || 0, wacht: r.wacht || 0, stand: null, fout: null, eruit: null }); bewaar('poging', null); bewaar('kopienog', null); bewaar('groepen', anders().filter(q => q.ik.id !== r.ik.id)); slaop(); bewaar('groepstand', null); app(); }

// ---------- meer dan een groep: er is er steeds een actief, de rest staat klaar op je telefoon
export const anders = () => haal('groepen', []);
const los = (l, id) => l.map(p => p.groep ? { ...p, groep: false, was: id } : p);
// je plannen staan per skigebied apart; van groep wisselen geldt voor allemaal, anders gaan ze later naar de verkeerde groep
const elkPlan = f => { for (const g of GEBIEDEN) { const l = haal('plannen', null, g.id), n = l && f(l); if (n && JSON.stringify(n) !== JSON.stringify(l)) bewaar('plannen', n, g.id); } };
const losKopie = (k, id) => ({ ...k, ...(k.plannen ? { plannen: los(k.plannen, id) } : {}), ...(k.gebied ? { gebied: Object.fromEntries(Object.entries(k.gebied).map(([g, v]) => [g, losKopie(v, id)])) } : {}) });
const kopieBij = (k, n) => { for (const q of SYNC) if (n[q] != null) k[q] = k[q] ? samenvoegen[q](k[q], n[q]) : n[q]; for (const g of Object.keys(n.gebied || {})) (k.gebied ||= {})[g] = kopieBij(k.gebied[g] || {}, n.gebied[g]); return k; };
async function parkeer() {
  if (!G.sleutel) return; await stuurPlannen(); if (!G.sleutel) return; laterWeg(G.sleutel, [['DELETE', '/plek']]); await ruimOp(); if (!G.sleutel) return; const { sleutel, ik, code, groep, deel, totalen, wegplan, wis, nog, kopieT, wacht: w } = G;
  bewaar('groepen', [{ sleutel, ik, code, groep, deel, totalen, wegplan, wis, nog, kopieT, wacht: w }, ...anders().filter(q => q.ik.id !== ik.id)]); elkPlan(l => los(l, ik.id)); G.sleutel = null;
}
export async function wissel(id) { const r = anders().find(q => q.ik.id === id); if (!r) return; await parkeer(); erin(r); herdeel(); meld(); await ververs(); }
export const vergeet = id => bewaar('groepen', anders().filter(q => q.ik.id !== id));
// beheer, alleen voor wie de groep maakte
export async function lidWeg(id) { const r = await vraagServer('DELETE', '/lid/' + id); G.code = r.code; slaop(); await ververs(); }
export async function groepWeg() { await vraagServer('DELETE', '/groep'); await loguit(false, true); }
// Google: terug in al je groepen. De eerste wordt actief; geeft de kopie terug, of null als dit account nergens bij hoort
export async function googleIn(token, geheim) {
  const l = (await vraagServer('POST', '/google/in', { token, geheim })).in; if (!l.length) return null; if (!G.sleutel) eigenWeg(); await parkeer(); const k = {}; for (const r of l) if (r.kopie) kopieBij(k, losKopie(r.kopie, r.ik.id));
  erin(l[0]); bewaar('groepen', [...l.slice(1).map(({ kopie, ...r }) => r), ...anders().filter(q => !l.some(r => r.ik.id === q.ik.id))]); return k;
}
export async function googleKoppel(token, geheim) { await vraagServer('POST', '/google/koppel', { token, geheim }); if (G.groep) G.groep.google = 1; slaop(); }
export async function googleLos() { await vraagServer('DELETE', '/google'); if (G.groep) G.groep.google = 0; slaop(); }
export async function loguit(alles, klaar) { const wie = G.ik?.id, nieuw = wachtNog(); if (alles && !klaar) try { await vraagServer('DELETE', '/ik'); } catch (e) { if (e.code !== 401) throw e; }
  if (!alles && !klaar) { // wat je al wiste of uitzette gaat ook nog mee; stond je nog bij 'ben jij dit?', dan is die plek niet van jou
    await stuurPlannen(); G.deel = false; app(); if (G.sleutel) { laterWeg(G.sleutel, [...G.wis.filter(k => k !== 'deel').map(k => ['DELETE', wisPad(k)]), ...G.wegplan.map(id => ['DELETE', '/plan/' + id]), ...(nieuw ? [] : [['DELETE', '/plek']]), ['POST', '/uit']]); await ruimOp(); }
  }
  Object.assign(G, { sleutel: null, ik: null, groep: null, eruit: null, deel: false, totalen: false, stand: null, wegplan: [], wis: [], nog: [], kopieT: 0, wacht: 0 }); slaop(); bewaar('groepstand', null); bewaar('weg', {});
  // je plannen blijven op de telefoon; 'was' = van wie ze gedeeld waren, zodat ze bij opnieuw inloggen weer meedoen
  bewaar('kopienog', null); if (!nieuw) elkPlan(l => l.map(p => p.groep ? { ...p, groep: false, vuil: !alles && p.vuil, was: alles ? undefined : wie } : p)); app(); meld(); }
export async function zetDeel(k, aan) { G[k] = aan; if (k === 'totalen' && G.ik) zetPistes(aan); G.wis = G.wis.filter(w => w !== k && (aan || k !== 'totalen' || !/^(dag|zelf):/.test(w))); if (!aan) { G.wis.push(k); if (k === 'totalen') G.nog = []; } slaop(); app(); meld(); if (!aan) await wisNog().catch(() => {}); }
// uitgezet zonder internet: dan wissen we het op de server zodra het weer kan
let wist = null; const wisPad = k => k === 'deel' ? '/plek' : k === 'totalen' ? '/dagen' : '/dag/' + k.slice(-10);
// een telefoon op proef mag niet alle dagen van dit account wissen: die haalt alleen weg wat hij er zelf neerzette, de laatste tien dagen (deelalles in samen.js)
const hierVan = () => Object.keys(haal('dagsom', {})).filter(d => Date.parse(dag(new Date())) - Date.parse(d) < 10 * 864e5).map(d => 'zelf:' + d);
// en een losse dag die je andere telefoon er neerzette wist hij pas na het ja (404 met wacht): die blijft tot dan staan, de rest gaat gewoon door
const naJa = new Set(), wisNog = () => wist ||= (async () => { await null; const sl = G.sleutel; for (let k; (k = G.wis.find(w => !(G.wacht && naJa.has(sl + w)))) && G.sleutel === sl;) { let dan = []; await vraagServer('DELETE', wisPad(k)).catch(e => { if (e.code === 403 && k === 'totalen') dan = hierVan(); else if (e.code === 404 && e.j?.wacht && k.startsWith('dag:')) { G.wacht = 1; naJa.add(sl + k); dan = [k]; } else if (![400, 404].includes(e.code)) throw e; }); if (G.sleutel !== sl) return; G.wis = [...new Set([...G.wis.filter(w => w !== k), ...dan])]; slaop(); } })().finally(() => { wist = null; });
export const zetIk = d => vraagServer('PUT', '/ik', d).then(() => { if (d.bord != null) { G.ik.bord = d.bord ? 1 : 0; slaop(); } }).catch(() => {});

export const deelTijd = () => { const n = nuSec(); return n >= 8 * 3600 && n < 19 * 3600; };
// binnen 200 meter van Thuis gaat er geen plek mee, en een los punt daar wordt in een gedeeld plan gewoon 'Thuis'
export const bijThuis = ll => { const t = haal('thuis', null)?.ll; return !!t && afstand(t, ll) < 200; };
let laatst = 0, laatstLl = null;
export const plekGestuurd = () => laatst;
export function plek(p, binnen, nu) { // hoogstens elke 40 seconden, en elke 4 minuten als je stilstaat; alleen overdag en alleen in het gebied
  if (!G.sleutel || !G.deel || wachtNog() || !binnen || !navigator.onLine || !deelTijd() || bijThuis(p.ll) || !nu && Math.abs(Date.now() - laatst) < (laatstLl && afstand(laatstLl, p.ll) < 30 ? 240000 : 40000)) return; laatst = Date.now(); laatstLl = p.ll;
  vraagServer('PUT', '/plek', { ll: [+p.ll[0].toFixed(5), +p.ll[1].toFixed(5)], acc: Math.round(p.acc || 0), v: p.v > 0 ? +p.v.toFixed(1) : 0, t: Math.min(p.t, Date.now()) - (G.stand?.scheef || 0) }).catch(() => { laatst = 0; });
}
export const nood = d => vraagServer(d ? 'PUT' : 'DELETE', '/nood', d && { ...d, t: d.t - (G.stand?.scheef || 0) }); // misschien hard gevallen: { ll, acc, t }, of null als het goed gaat
// welke pistes je reed en hoe vaak je viel gaat pas mee als je dat zelf aanzette: wie dagtotalen al deelde voordat dit bestond, deelt alleen de cijfers
export const deeltPistes = () => !!G.ik && G.totalen && haal('pistdeel', []).includes(G.ik.id);
export function zetPistes(aan) { const l = haal('pistdeel', []).filter(i => i !== G.ik.id); bewaar('pistdeel', aan ? [...l, G.ik.id] : l); }
// 'nog' = dagtotalen die nog weg moeten. Zonder internet blijven ze staan en gaan ze mee met de volgende keer verversen
export function totaal(d) { if (!G.sleutel || !G.totalen) return; if (!G.nog.includes(d)) { G.nog.push(d); slaop(); } return stuurDagen(); }
let stuurt = null;
function stuurDagen() {
  if (!G.sleutel || !G.totalen || !G.nog.length || !navigator.onLine || wachtNog()) return Promise.resolve(); return stuurt ||= (async () => {
    await null; const sl = G.sleutel, lees = d => haal('dagsom', {})[d];
    try {
      await wisNog();
      for (let d; (d = G.nog[0]) && G.totalen && G.sleutel === sl;) {
        const som = lees(d), { p, val, ...cijfers } = som || {}; if (som) await vraagServer('PUT', '/dag/' + d, deeltPistes() ? som : cijfers).catch(e => { if (![400, 404, 413].includes(e.code)) throw e; }); // die neemt de server nooit aan: niet blijven proberen
        if (G.sleutel === sl && JSON.stringify(lees(d)) === JSON.stringify(som)) { G.nog = G.nog.filter(x => x !== d); if (som) G.wis = G.wis.filter(w => w !== 'dag:' + d); /* gewist, maar hij is er weer */ slaop(); }
      }
    } catch { /* later nog eens */ } finally { stuurt = null; }
  })();
}
// een dag die je wist gaat ook bij de groep weg, in elke groep waar je op deze telefoon in zit
export async function dagWeg(d) {
  const zet = g => ({ ...g, nog: (g.nog || []).filter(x => x !== d), wis: g.sleutel && g.totalen ? [...new Set([...(g.wis || []), 'dag:' + d])] : g.wis || [] });
  bewaar('groepen', anders().map(zet)); if (!G.sleutel) return; const { nog, wis } = zet(G); Object.assign(G, { nog, wis }); slaop(); await stuurt; if (navigator.onLine && !wachtNog()) await wisNog().catch(() => {});
}

// ---------- plannen: eigen plannen staan in 'plannen' op de telefoon; 'groep' = gedeeld, 'vuil' = nog niet verstuurd
export const eigen = () => haal('plannen', []);
export const zetEigen = l => bewaar('plannen', l);
export const herdeel = () => elkPlan(l => l.map(p => { const { was, ...q } = p; return was && was === G.ik.id ? { ...q, groep: true } : was && anders().some(a => a.ik.id === was) ? p : q; }));
const vanAnder = id => !!G.sleutel && !!G.stand?.plannen.some(q => q.id === id && q.van !== G.ik.id);
export const alle = () => [...eigen().filter(p => !vanAnder(p.id)).map(p => ({ ...p, mijn: true, mee: G.stand?.plannen.find(q => q.id === p.id)?.mee || (G.ik && p.groep ? [G.ik.id] : []), nee: G.stand?.plannen.find(q => q.id === p.id)?.nee })), ...(G.sleutel && G.stand ? G.stand.plannen.filter(p => p.van !== G.ik.id && planHier(p)) : [])];
export function planOp(p) { markeer('plan', p.id, false); const { mijn, mee, nee, los, ...q } = p, l = eigen(), i = l.findIndex(x => x.id === p.id); q.vuil = !!(q.groep || q.was); if (i < 0) l.push(q); else l[i] = q; zetEigen(l); clearTimeout(planOp.t); planOp.t = setTimeout(stuurPlannen, 1200); }
// weet de groep het als je dit plan wist? 'uit' = je bent daar uitgelogd, dan blijft het bij hen staan
export const bijGroep = p => p.groep ? 'ja' : !p.was ? 'nee' : anders().some(a => a.ik.id === p.was) ? 'ja' : 'uit';
export function planWeg(id) { markeer('plan', id); const p = eigen().find(x => x.id === id); zetEigen(eigen().filter(x => x.id !== id)); if (p?.groep) { G.wegplan.push(id); slaop(); stuurPlannen(); } else if (p?.was) bewaar('groepen', anders().map(a => a.ik.id === p.was ? { ...a, wegplan: [...(a.wegplan || []), id] } : a)); }
export function uitGroep(id) { G.wegplan.push(id); slaop(); stuurPlannen(); }
export async function mee(id, aan) { const q = G.stand?.plannen.find(x => x.id === id); const was = q?.mee; if (q) { q.mee = aan ? [...new Set([...q.mee, G.ik.id])] : q.mee.filter(i => i !== G.ik.id); if (aan && q.nee) q.nee = q.nee.filter(i => i !== G.ik.id); } try { await vraagServer(aan ? 'PUT' : 'DELETE', `/plan/${id}/mee`, aan ? {} : null); } catch (e) { if (q) q.mee = was; throw e; } }
// 'lukt niet' bij een afspraak. Een server van voor 1.3 kent dat niet en zegt 400: dan ga je er alleen af
export async function nee(id) { try { await vraagServer('PUT', `/plan/${id}/nee`, {}); } catch (e) { if (e.code !== 400) throw e; return mee(id, false); } const q = G.stand?.plannen.find(x => x.id === id); if (q) { q.mee = q.mee.filter(i => i !== G.ik.id); q.nee = [...new Set([...(q.nee || []), G.ik.id])]; } }
let bezig = null;
export function stuurPlannen() {
  if (!G.sleutel || !navigator.onLine || wachtNog()) return Promise.resolve(); return bezig ||= (async () => {
    await null; // anders is dit al klaar voor bezig is gezet, en gaat er nooit meer iets weg
    try {
      const proef = e => e.code === 403 && e.j?.wacht; // op proef: een plan van je andere telefoon verandert pas na het ja, dus dit blijft klaarstaan
      for (const id of [...G.wegplan]) { if (await vraagServer('DELETE', '/plan/' + id).then(() => 0, e => { if (proef(e)) return 1; throw e; })) continue; G.wegplan = G.wegplan.filter(x => x !== id); slaop(); }
      for (const p of eigen().filter(p => p.groep && p.vuil && p.stops.length > 1)) { const was = JSON.stringify(p); let ok = true, later = false; await vraagServer('PUT', '/plan/' + p.id, { naam: p.naam, dag: p.dag, start: p.start, max: p.max, stops: p.stops.map(s => s.thuis || s.t === 'x' && bijThuis(s.ll) ? { thuis: 1, pauze: s.pauze } : s) }).catch(e => { if (proef(e)) { later = true; return; } if (e.code !== 400 && e.code !== 403) throw e; ok = false; }); if (later) continue; const l = eigen(), q = l.find(x => x.id === p.id); if (q && JSON.stringify(q) === was) { q.vuil = false; if (!ok) q.groep = false; zetEigen(l); } }
    } catch { /* later nog eens */ } finally { bezig = null; }
  })();
}
export { vraagServer };
let haalt = null;
export function ververs() { if (navigator.onLine && nogWeg()) ruimOp(); if (!G.sleutel || !navigator.onLine || wachtNog()) return Promise.resolve(false); return haalt ||= haalStand().finally(() => { haalt = null; }); }
async function haalStand() {
  const sl = G.sleutel;
  try { // de tijden van de server gaan hier naar de klok van deze telefoon (scheef)
    await wisNog(); await stuurPlannen(); await stuurDagen(); if (kopieVuil) stuurKopie(); let s, v, n = 0; do { while (onderweg) await new Promise(r => setTimeout(r, 150)); v = mut; s = await vraagServer('GET', '/stand'); } while (v !== mut && ++n < 4); if (v !== mut || G.sleutel !== sl) return false; s.t = Date.now(); s.scheef = s.t - s.nu; { const was = G.wacht; G.wacht = s.wacht ? 1 : 0; if (was && !G.wacht) { eigenWeg(); G.kopieT = 0; kopieVuil = true; } } /* bevestigd: nu mag de kopie erbij */ for (const m of s.leden) { if (m.plek) m.plek.t += s.scheef; if (m.nood) m.nood.t += s.scheef; } G.stand = s; G.fout = null; bewaar('groepstand', s); if (s.groep) { const { code, ...g } = s.groep; G.groep = g; if (code) G.code = code; slaop(); }
    // je eigen gedeelde plannen gelijk houden met je andere telefoon
    const l = eigen(), hier = s.plannen.filter(p => p.van === G.ik.id && planHier(p)), nu = dag(new Date()), uit = l.filter(p => !(p.dag >= nu && isAfspraak(p) && p.groep && !p.vuil && p.t && !hier.some(x => x.id === p.id))).map(p => { const q = hier.find(x => x.id === p.id); if (!q && p.groep && !p.vuil && p.dag >= nu) return { ...p, groep: false }; /* wat voorbij is stuurt de server niet meer mee */ // een afspraak die de server al kende en nu niet meer: op je andere telefoon gewist
      return q && p.groep && !p.vuil && q.t > (p.t || 0) ? { ...p, ...zonder(q) } : p; });
    for (const q of hier) if (!uit.some(p => p.id === q.id) && !G.wegplan.includes(q.id)) uit.push(zonder(q)); if (JSON.stringify(uit) !== JSON.stringify(l)) zetEigen(uit); if (kopieVuil) stuurKopie(); meld(); return true;
  } catch (e) { if (G.sleutel === sl) { G.fout = e.message; meld(); } return false; }
}
const zonder = ({ van, mee, nee, ...q }) => ({ ...q, groep: true, vuil: false });

// ---------- je account: afgevinkte pistes, favorieten, dagtotalen en plannen
let wacht = null, kopieVuil = !!haal('kopievuil', 0); // vuil = de laatste kopie is nog niet aangekomen. Dat staat ook in de opslag: zonder internet iets veranderd en de app gesloten, dan gaat het de volgende keer mee
const vuil = v => { if (!!haal('kopievuil', 0) !== v) bewaar('kopievuil', +v); };
globalThis.addEventListener?.('pkbewaar', e => { if (G.sleutel && SYNC.includes(e.detail)) { clearTimeout(wacht); kopieVuil = true; vuil(true); wacht = setTimeout(stuurKopie, 6000); } });
const voorKopie = (k, v) => k === 'dagsom' && v ? Object.fromEntries(Object.entries(v).map(([d, { p, val, ...q }]) => [d, q])) : v; // welke pistes je per dag reed en hoe vaak je viel gaat alleen mee met gedeelde dagtotalen
// zette je andere telefoon er intussen iets bij, dan komt dat eerst hier bij en gaat alles samen terug: niemand vervangt een ander
let stuurtK = null;
export function stuurKopie() {
  if (!G.sleutel || !navigator.onLine || wachtNog()) return; if (G.wacht) { kopieVuil = true; return; } if (stuurtK) { kopieVuil = true; return stuurtK; } kopieVuil = false; const sl = G.sleutel;
  return stuurtK = (async () => {
    for (let n = 0; n < 4; n++) try { const r = await vraagServer('PUT', '/kopie?t=' + (G.kopieT || 0), kopieVan(SYNC, voorKopie)); if (G.sleutel === sl) { G.kopieT = r.t || 0; slaop(); vuil(kopieVuil); } return; }
    catch (e) { if (e.code === 409 && G.sleutel === sl && e.j?.kopie) { voegIn(e.j.kopie); G.kopieT = e.j.t; slaop(); clearTimeout(wacht); dispatchEvent(new Event('pkvers')); continue; } if (!e.code || e.code >= 500 || e.code === 429) kopieVuil = true; return; }
  })().finally(() => { stuurtK = null; if (kopieVuil && navigator.onLine) { clearTimeout(wacht); wacht = setTimeout(stuurKopie, 20000); } });
}
export const samenvoegen = {
  weg: (a, b) => { const u = { ...a }; for (const [k, t] of Object.entries(b)) if (Math.abs(t) > Math.abs(u[k] || 0)) u[k] = t; return kort(u); },
  sterren: voegSter,
  daggebied: (a, b) => ({ ...b, ...a }), dagook: (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(d => [d, [...new Set([...(a[d] || []), ...(b[d] || [])])]])), dagbron: (a, b) => ({ ...b, ...a }), dagnotitie: (a, b) => ({ ...b, ...a }), lifttijd: (a, b) => ({ ...b, ...a }), gereden: (a, b) => [...new Set([...a, ...b])], dagsom: (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(d => [d, (a[d]?.daal || 0) >= (b[d]?.daal || 0) ? a[d] || b[d] : b[d]])),
  punten: (a, b) => [...a, ...b.filter(p => !a.some(q => q.naam === p.naam && Math.abs(q.ll[0] - p.ll[0]) + Math.abs(q.ll[1] - p.ll[1]) < 1e-4))], favoriet: (a, b) => [...a, ...b.filter(p => !a.some(q => q.t === p.t && q.id === p.id))], plannen: (a, b) => [...a, ...b.filter(p => !a.some(q => q.id === p.id))],
};
// een ander tabblad logde in, wisselde of maakte een groep: neem dat over in plaats van het later te overschrijven
globalThis.addEventListener?.('storage', e => { if (e.key !== 'pk.groep') return; const n = haal('groep', null); if (!n || n.sleutel === G.sleutel) { if (n) Object.assign(G, { kopieT: n.kopieT || 0, deel: n.deel, totalen: n.totalen }); return; } Object.assign(G, n, { stand: haal('groepstand', null), fout: null, eruit: null }); app(); meld(); });
export function voegIn(k) { if (!k) return; kopieTerug(k, SYNC, samenvoegen, bewaar); ruimWeg(); }

// ---------- wat je wiste, met het tijdstip: anders zet je andere telefoon het via je account weer terug. Onder nul = daarna toch weer erbij gezet; de laatste wint
// ook wat je erbij zet krijgt een tijdstip: je andere telefoon wiste het misschien eerder, en dat weet deze nog niet. Van allebei bewaren we de laatste 400
const kort = w => Object.fromEntries([1, -1].flatMap(s => Object.entries(w).filter(q => q[1] * s > 0).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 400))), hoe = (s, id, g = GB.id) => (['dag', 'plan'].includes(s) || g === EERSTE ? '' : g + '.') + s + ':' + id;
export const favMerk = f => f.t + f.ll.map(x => (+x).toFixed(4)).join(); // op plek, want de nummers schuiven met een nieuwe kaart
export const gewistOp = (s, id, g) => Math.max(0, haal('weg', {})[hoe(s, id, g)] || 0);
// t = wanneer: voor wat uit een opgenomen dag komt is dat het eind van die dag, niet het moment waarop we hem uitrekenen
export function markeer(s, id, weg = true, g, t = Date.now()) { const w = haal('weg', {}), k = hoe(s, id, g); if (weg || Math.abs(w[k] || 0) < t) bewaar('weg', kort({ ...w, [k]: weg ? t : -t })); }
// wat je wiste voordat je account op deze telefoon stond ging alleen over deze telefoon: je andere telefoon raakt daardoor niets kwijt. Hoort hier al een andere groep bij, dan blijft het staan voor die
const eigenWeg = () => { if (!anders().length) bewaar('weg', Object.fromEntries(Object.entries(haal('weg', {})).filter(q => q[1] < 0))); };
const LIJST = [['favoriet', 'fav', favMerk], ['gereden', 'ger', i => i], ['plannen', 'plan', p => p.id]];
const metLijn = d => { const l = globalThis.PistekaartApp?.spoorDagen?.(); return l != null ? l.split(',').includes(d) : !!localStorage.getItem('pk.spoor.' + d); };
function ruimWeg() {
  const w = haal('weg', {}); if (!Object.values(w).some(t => t > 0)) return;
  for (const { id: g } of GEBIEDEN) for (const [n, s, merk] of LIJST) { const l = haal(n, null, g), m = l?.filter(x => !(w[hoe(s, merk(x), g)] > 0)); if (m && m.length < l.length) bewaar(n, m, g); }
  const som = haal('dagsom', {}), uit = Object.keys(som).filter(d => w['dag:' + d] > 0), l = uit.filter(d => !metLijn(d)); if (l.length) { l.forEach(d => delete som[d]); bewaar('dagsom', som); } // heeft deze telefoon zelf de lijn nog, dan blijft de dag hier staan
}
// je zette een reservekopie terug: wat daarin zat en nu weer hier staat, is niet meer gewist
export function tochNiet(k) {
  const w = haal('weg', {}), nu = -Date.now(), los = q => { if (w[q] > 0) w[q] = nu; }; for (const { id: g } of GEBIEDEN) { const q = g === EERSTE ? k : k.gebied?.[g]; for (const [n, s, merk] of LIJST) for (const x of q?.[n] || []) los(hoe(s, merk(x), g)); }
  for (const d of Object.keys(k.dagsom || {})) los('dag:' + d); if (Object.values(w).includes(nu)) bewaar('weg', w);
}
