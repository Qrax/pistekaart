// Verbinding met de groepsserver: inloggen, wie waar is, plannen en dagtotalen. Geen scherm. Alles wat je zelf maakt staat eerst op je telefoon.
import { GROEP, APP } from './config.js';
import { bewaar, haal, dag, nuSec } from './hulp.js';
import { afstand } from './route.js';

const SYNC = ['gereden', 'favoriet', 'dagsom', 'plannen']; // wat er in je account wordt bewaard; je thuis en je gps-lijnen niet
export const G = { ...{ sleutel: null, ik: null, code: null, groep: null, deel: false, totalen: false, wegplan: [], wis: [] }, ...haal('groep', {}), stand: haal('groepstand', null), fout: null, naar: [] };
const slaop = () => bewaar('groep', { sleutel: G.sleutel, ik: G.ik, code: G.code, groep: G.groep, deel: G.deel, totalen: G.totalen, wegplan: G.wegplan, wis: G.wis });
const meld = () => G.naar.forEach(f => f());
// 'kopienog' = net ingelogd en nog niet bevestigd wie je bent: tot dan gaat er niets van deze telefoon naar de server
const wachtNog = () => !!haal('kopienog', null);
let mut = 0, onderweg = 0; // wijzigingen aan plannen: een stand die intussen is opgevraagd kan nog de oude zijn, die gooien we weg

async function vraagServer(m, pad, d) {
  const telt = m !== 'GET' && pad.startsWith('/plan'); if (telt) { mut++; onderweg++; } const c = new AbortController(), tm = setTimeout(() => c.abort(), 12000);
  try {
    const r = await fetch(GROEP + pad, { method: m, cache: 'no-store', signal: c.signal, headers: { ...(d ? { 'content-type': 'application/json' } : {}), ...(G.sleutel ? { authorization: 'Bearer ' + G.sleutel } : {}) }, body: d ? JSON.stringify(d) : undefined }), j = await r.json().catch(() => ({}));
    if (r.status === 401 && G.sleutel) { G.sleutel = null; G.eruit = G.groep?.naam || 'je groep'; slaop(); app(); meld(); } if (!r.ok) throw Object.assign(new Error(j.fout || 'antwoord ' + r.status), { code: r.status }); return j;
  } finally { clearTimeout(tm); if (telt) { mut++; onderweg--; } }
}
// de Android-app stuurt je plek zelf door zolang Mijn dag loopt, ook met het scherm uit
const app = () => { if (APP) window.PistekaartApp.groepZet?.(GROEP + '/plek', G.sleutel || '', !!(G.sleutel && G.deel)); };
app();

export const namen = code => vraagServer('POST', '/in', { code }); // { groep, leden }
const netjes = c => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
// wie: het nummer van een naam uit de lijst, of { naam, bord } voor een nieuwe
export async function login(code, wie) { const r = await vraagServer('POST', '/in', typeof wie === 'object' ? { code, nieuw: wie } : { code, lid: wie }); await parkeer(); erin({ ...r, code: netjes(code) }); return r.kopie; }
export async function maak(naam, ik) { const r = await vraagServer('POST', '/groep', { naam, ik }); await parkeer(); erin(r); }
function erin(r) { Object.assign(G, { sleutel: r.sleutel, ik: r.ik, code: r.code || null, groep: r.groep || null, deel: !!r.deel, totalen: !!r.totalen, wegplan: r.wegplan || [], wis: r.wis || [], stand: null, fout: null, eruit: null }); bewaar('groepen', anders().filter(q => q.ik.id !== r.ik.id)); slaop(); bewaar('groepstand', null); app(); }

// ---------- meer dan een groep: er is er steeds een actief, de rest staat klaar op je telefoon
export const anders = () => haal('groepen', []);
const los = (l, id) => l.map(p => p.groep ? { ...p, groep: false, was: id } : p);
async function parkeer() {
  if (!G.sleutel) return; await stuurPlannen(); await vraagServer('DELETE', '/plek').catch(() => {}); if (!G.sleutel) return; const { sleutel, ik, code, groep, deel, totalen, wegplan, wis } = G;
  bewaar('groepen', [{ sleutel, ik, code, groep, deel, totalen, wegplan, wis }, ...anders().filter(q => q.ik.id !== ik.id)]); zetEigen(los(eigen(), ik.id)); G.sleutel = null;
}
export async function wissel(id) { const r = anders().find(q => q.ik.id === id); if (!r) return; await parkeer(); erin(r); herdeel(); meld(); await ververs(); }
export const vergeet = id => bewaar('groepen', anders().filter(q => q.ik.id !== id));
// beheer, alleen voor wie de groep maakte
export async function lidWeg(id) { const r = await vraagServer('DELETE', '/lid/' + id); G.code = r.code; slaop(); await ververs(); }
export async function groepWeg() { await vraagServer('DELETE', '/groep'); await loguit(false, true); }
// Google: terug in al je groepen. De eerste wordt actief; geeft de kopie terug, of null als dit account nergens bij hoort
export async function googleIn(token, geheim) {
  const l = (await vraagServer('POST', '/google/in', { token, geheim })).in; if (!l.length) return null; await parkeer(); let k = {}; for (const r of l) if (r.kopie) { const n = { ...r.kopie, plannen: los(r.kopie.plannen || [], r.ik.id) }; for (const q of SYNC) if (n[q] != null) k[q] = k[q] ? samenvoegen[q](k[q], n[q]) : n[q]; }
  erin(l[0]); bewaar('groepen', [...l.slice(1).map(({ kopie, ...r }) => r), ...anders().filter(q => !l.some(r => r.ik.id === q.ik.id))]); return k;
}
export async function googleKoppel(token, geheim) { await vraagServer('POST', '/google/koppel', { token, geheim }); if (G.groep) G.groep.google = 1; slaop(); }
export async function googleLos() { await vraagServer('DELETE', '/google'); if (G.groep) G.groep.google = 0; slaop(); }
export async function loguit(alles, klaar) { const wie = G.ik?.id, nieuw = wachtNog(); if (!alles && !klaar) await stuurPlannen(); try { if (klaar) { /* de groep bestaat al niet meer */ } else { if (!alles) await vraagServer('DELETE', '/plek'); await vraagServer(alles ? 'DELETE' : 'POST', alles ? '/ik' : '/uit', alles ? null : {}); } } catch (e) { if (alles && e.code !== 401) throw e; } Object.assign(G, { sleutel: null, ik: null, groep: null, eruit: null, deel: false, totalen: false, stand: null, wegplan: [], wis: [] }); slaop(); bewaar('groepstand', null);
  // je plannen blijven op de telefoon; 'was' = van wie ze gedeeld waren, zodat ze bij opnieuw inloggen weer meedoen
  bewaar('kopienog', null); if (!nieuw) zetEigen(eigen().map(p => p.groep ? { ...p, groep: false, vuil: !alles && p.vuil, was: alles ? undefined : wie } : p)); app(); meld(); }
export async function zetDeel(k, aan) { G[k] = aan; G.wis = G.wis.filter(w => w !== k); if (!aan) G.wis.push(k); slaop(); app(); meld(); if (!aan) await wisNog().catch(() => {}); }
// uitgezet zonder internet: dan wissen we het op de server zodra het weer kan
async function wisNog() { for (const k of [...G.wis]) { await vraagServer('DELETE', k === 'deel' ? '/plek' : '/dagen'); G.wis = G.wis.filter(w => w !== k); slaop(); } }
export const zetIk = d => vraagServer('PUT', '/ik', d).then(() => { if (d.bord != null) { G.ik.bord = d.bord ? 1 : 0; slaop(); } }).catch(() => {});

export const deelTijd = () => { const n = nuSec(); return n >= 8 * 3600 && n < 19 * 3600; };
let laatst = 0, laatstLl = null;
export const plekGestuurd = () => laatst;
export function plek(p, binnen, nu) { // hoogstens elke 40 seconden, en elke 4 minuten als je stilstaat; alleen overdag en alleen in het gebied
  if (!G.sleutel || !G.deel || wachtNog() || !binnen || !navigator.onLine || !deelTijd() || !nu && Date.now() - laatst < (laatstLl && afstand(laatstLl, p.ll) < 30 ? 240000 : 40000)) return; laatst = Date.now(); laatstLl = p.ll;
  vraagServer('PUT', '/plek', { ll: [+p.ll[0].toFixed(5), +p.ll[1].toFixed(5)], acc: Math.round(p.acc || 0), v: p.v > 0 ? +p.v.toFixed(1) : 0, t: Math.min(p.t, Date.now()) }).catch(() => { laatst = 0; });
}
export function totaal(d, som) { if (G.sleutel && G.totalen && navigator.onLine) vraagServer('PUT', '/dag/' + d, som).catch(() => {}); }

// ---------- plannen: eigen plannen staan in 'plannen' op de telefoon; 'groep' = gedeeld, 'vuil' = nog niet verstuurd
export const eigen = () => haal('plannen', []);
export const zetEigen = l => bewaar('plannen', l);
export const herdeel = () => zetEigen(eigen().map(p => { const { was, ...q } = p; return was && was === G.ik.id ? { ...q, groep: true } : was && anders().some(a => a.ik.id === was) ? p : q; }));
const vanAnder = id => !!G.sleutel && !!G.stand?.plannen.some(q => q.id === id && q.van !== G.ik.id);
export const alle = () => [...eigen().filter(p => !vanAnder(p.id)).map(p => ({ ...p, mijn: true, mee: G.stand?.plannen.find(q => q.id === p.id)?.mee || (G.ik && p.groep ? [G.ik.id] : []) })), ...(G.sleutel && G.stand ? G.stand.plannen.filter(p => p.van !== G.ik.id) : [])];
export function planOp(p) { const { mijn, mee, los, ...q } = p, l = eigen(), i = l.findIndex(x => x.id === p.id); q.vuil = !!(q.groep || q.was); if (i < 0) l.push(q); else l[i] = q; zetEigen(l); clearTimeout(planOp.t); planOp.t = setTimeout(stuurPlannen, 1200); }
export function planWeg(id) { const p = eigen().find(x => x.id === id); zetEigen(eigen().filter(x => x.id !== id)); if (p?.groep) { G.wegplan.push(id); slaop(); stuurPlannen(); } else if (p?.was) bewaar('groepen', anders().map(a => a.ik.id === p.was ? { ...a, wegplan: [...(a.wegplan || []), id] } : a)); }
export function uitGroep(id) { G.wegplan.push(id); slaop(); stuurPlannen(); }
export async function mee(id, aan) { const q = G.stand?.plannen.find(x => x.id === id); const was = q?.mee; if (q) q.mee = aan ? [...new Set([...q.mee, G.ik.id])] : q.mee.filter(i => i !== G.ik.id); try { await vraagServer(aan ? 'PUT' : 'DELETE', `/plan/${id}/mee`, aan ? {} : null); } catch (e) { if (q) q.mee = was; throw e; } }
let bezig = null;
export function stuurPlannen() {
  if (!G.sleutel || !navigator.onLine || wachtNog()) return Promise.resolve(); return bezig ||= (async () => {
    await null; // anders is dit al klaar voor bezig is gezet, en gaat er nooit meer iets weg
    try {
      for (const id of [...G.wegplan]) { await vraagServer('DELETE', '/plan/' + id); G.wegplan = G.wegplan.filter(x => x !== id); slaop(); }
      for (const p of eigen().filter(p => p.groep && p.vuil && p.stops.length > 1)) { const was = JSON.stringify(p); let ok = true; await vraagServer('PUT', '/plan/' + p.id, { naam: p.naam, dag: p.dag, start: p.start, max: p.max, stops: p.stops.map(s => s.thuis ? { thuis: 1, pauze: s.pauze } : s) }).catch(e => { if (e.code !== 400 && e.code !== 403) throw e; ok = false; }); const l = eigen(), q = l.find(x => x.id === p.id); if (q && JSON.stringify(q) === was) { q.vuil = false; if (!ok) q.groep = false; zetEigen(l); } }
    } catch { /* later nog eens */ } finally { bezig = null; }
  })();
}
let haalt = null;
export function ververs() { if (!G.sleutel || !navigator.onLine || wachtNog()) return Promise.resolve(false); return haalt ||= haalStand().finally(() => { haalt = null; }); }
async function haalStand() {
  const sl = G.sleutel;
  try {
    await wisNog(); await stuurPlannen(); let s, v, n = 0; do { while (onderweg) await new Promise(r => setTimeout(r, 150)); v = mut; s = await vraagServer('GET', '/stand'); } while (v !== mut && ++n < 4); if (v !== mut || G.sleutel !== sl) return false; s.t = Date.now(); s.scheef = s.t - s.nu; G.stand = s; G.fout = null; bewaar('groepstand', s); if (s.groep) { const { code, ...g } = s.groep; G.groep = g; if (code) G.code = code; slaop(); }
    // je eigen gedeelde plannen gelijk houden met je andere telefoon
    const l = eigen(), hier = s.plannen.filter(p => p.van === G.ik.id), uit = l.map(p => { const q = hier.find(x => x.id === p.id); if (!q && p.groep && !p.vuil) return { ...p, groep: false }; return q && p.groep && !p.vuil && q.t > (p.t || 0) ? { ...p, ...zonder(q) } : p; });
    for (const q of hier) if (!uit.some(p => p.id === q.id) && !G.wegplan.includes(q.id)) uit.push(zonder(q)); if (JSON.stringify(uit) !== JSON.stringify(l)) zetEigen(uit); meld(); return true;
  } catch (e) { if (G.sleutel === sl) { G.fout = e.message; meld(); } return false; }
}
const zonder = ({ van, mee, ...q }) => ({ ...q, groep: true, vuil: false });

// ---------- je account: afgevinkte pistes, favorieten, dagtotalen en plannen
let wacht = null;
globalThis.addEventListener?.('pkbewaar', e => { if (G.sleutel && SYNC.includes(e.detail)) { clearTimeout(wacht); wacht = setTimeout(stuurKopie, 6000); } });
export function stuurKopie() { if (!G.sleutel || !navigator.onLine || wachtNog()) return; vraagServer('PUT', '/kopie', Object.fromEntries(SYNC.map(k => [k, haal(k, null)]).filter(x => x[1] != null))).catch(() => {}); }
export const samenvoegen = {
  gereden: (a, b) => [...new Set([...a, ...b])], dagsom: (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(d => [d, (a[d]?.daal || 0) >= (b[d]?.daal || 0) ? a[d] || b[d] : b[d]])),
  punten: (a, b) => [...a, ...b.filter(p => !a.some(q => q.naam === p.naam && Math.abs(q.ll[0] - p.ll[0]) + Math.abs(q.ll[1] - p.ll[1]) < 1e-4))], favoriet: (a, b) => [...a, ...b.filter(p => !a.some(q => q.t === p.t && q.id === p.id))], plannen: (a, b) => [...a, ...b.filter(p => !a.some(q => q.id === p.id))],
};
export function voegIn(k) { if (!k) return; for (const n of SYNC) if (k[n] != null) { const h = haal(n, null); bewaar(n, h ? samenvoegen[n](h, k[n]) : k[n]); } }
