// Foto's en video's op de kaart, op de piste waar ze gemaakt zijn. Kiezen, inlezen, de klok van je camera gelijkzetten, op de kaart, bij een piste, in Mijn dag en groot bekijken.
// Lezen: fotolees.js. Rekenen: fotoreken.js. Bewaren: fotoopslag.js. Rondkijken: bolkijker.js. Een ander onderdeel (zoals een camera via wifi) geeft zijn bestanden aan neemFotos(bestanden).
import { esc, klok as uurmin, dag as dagVan, bewaar, haal, ROND_THUIS } from './hulp.js';
import { afstand } from './route.js';
import { leesFoto } from './fotolees.js';
import { bundel, keurFoto, klokVoorstel, moment, naarLokaal, naarUtc, plaats, reeksVan, telling, uitAanwijzen, verschilTekst } from './fotoreken.js';
import { Beeld, ruimte, verkleinFilm, verkleinFoto } from './fotoopslag.js';
import { kanBol, maakBol } from './bolkijker.js';
import { leesPunten, schoon, verwerkStap } from './dag.js';
import { inStukjes } from './plan.js';
import { dagHier } from './gebied.js';

const MB = 1048576, KOPIE_MAX = 3 * MB, b64 = b => { const u = new Uint8Array(b); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t); };
const uitB64 = s => { try { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u[0] === 0xff && u[1] === 0xd8 && u.length < 60000 ? u.buffer : null; } catch { return null; } };
const merkId = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return 'f' + (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36); };
const kleinB = s => s.charAt(0).toLowerCase() + s.slice(1), even = () => new Promise(ok => setTimeout(ok)), tijdInvoer = u => new Date(naarLokaal(u) * 1000).toISOString().slice(0, 19);
const NIET = { vis: 'Dit is het ruwe bestand van je 360-camera: twee ronde beelden naast elkaar. Bewaar de foto in de app van je camera als 360-foto (jpg), dan kan je hier rondkijken.', eac: 'Dit is het ruwe 360-bestand van je GoPro. Afspelen lukt hier niet, de plek en de tijd kloppen wel.' };

export function maakFotos(x) {
  const { $, D, S, F, Spoor, map, ml, zoekers, toon, melding, vraag, icoon, tip, leegte, schakel, sluit, dagNaam, deelDag, bladOp, geschiedenis, spoorTekst, hoogte, tekenDag, dagModus, spoorDagen, wijsAan, openDag, tabAan } = x;
  let L = [], K = {}, op = null, stuk = false, bezig = null, uitslag = null, Q = {}, kijk = null, R_ = '', nr = 0, aanwijs = null, aanbod = null;
  const Url = new Map(), levend = new Map(), dagen = {}, foto = id => L.find(f => f.id === id), gebruikt = () => L.reduce((a, f) => a + (f.b || 0), 0);
  const metPlek = l => l.filter(f => f.w?.ll), opTijd = l => [...l].sort((a, b) => (a.w?.t ?? 0) - (b.w?.t ?? 0) || (a.naam < b.naam ? -1 : 1)), pisteNaam = i => D.pd.pistes[i]?.naam, waar = f => !f.w ? '' : f.w.piste != null ? pisteNaam(f.w.piste) || 'Verbindingsstuk' : f.w.lift != null ? D.liften[f.w.lift]?.naam || 'In de lift' : '';
  const laad = () => op ||= Beeld.alles().then(q => { L = q.fotos.filter(f => f?.id); K = q.klok; }).catch(e => { console.warn('foto-opslag', e); stuk = true; });

  // ---------- waar en wanneer
  const cache = new Map(); // per dag { n, p, h, u, delen }: delen (afdalingen en liften) pas als het nodig is, want dat duurt langer
  async function dagData(d, heel) {
    const tekst = spoorTekst(d) || ''; let q = cache.get(d); if (!tekst) { cache.delete(d); return null; } if (q?.n !== tekst.length) cache.set(d, q = { n: tekst.length, p: schoon(leesPunten(tekst)) }); if (!heel || q.delen || !dagHier(d) || q.p.length < 2) return q;
    const k = Spoor.klaar; if (k?.d === d && k.n === q.n) return Object.assign(q, { p: k.p, h: k.h, u: k.u, delen: k.u.delen });
    return q.bezig ||= (async () => { const h = []; let t = performance.now(); for (const a of q.p) { h.push(await hoogte([a[1], a[2]]) ?? (a[5] || null)); if (performance.now() - t > 20) { await even(); t = performance.now(); } } const u = await inStukjes(verwerkStap(q.p, h, D, ...zoekers())); Object.assign(q, { h, u, delen: u.delen }); delete q.bezig; return q; })();
  }
  const dagLijn = d => dagData(d, true).then(q => { if (q?.u && bladOp() === 'fotoklok') { tekenDag(q); dagModus(true); } }).catch(() => {});
  async function haalDagen(l) { for (const d of new Set(l)) { if (!d) continue; const q = await dagData(d, false); if (q) dagen[d] = q; else delete dagen[d]; } }
  const alleSpoor = () => haalDagen(spoorDagen());
  const bij = { bijPiste: (ll, max, uit) => { const [P] = zoekers(), m = P.bij(ll, max); let b = null; for (const [id, q] of m) { const k = q.d - (uit?.includes(id) ? 40 : 0) + (pisteNaam(id) ? 0 : 12); if (!b || k < b.k) b = { id, k }; } return b?.id ?? null; }, bijLift: (ll, max) => { let b = null; for (const [id, q] of zoekers()[1].bij(ll, max)) if (!b || q.d < b.d) b = { id, d: q.d }; return b?.id ?? null; } };
  const reken = l => { for (const f of l) f.w = plaats(f, K, dagen, bij); };
  const bewaarL = l => stuk ? null : Beeld.gegevens(l).catch(e => console.warn('foto', e));
  // de afdalingen en liften van een dag uitrekenen duurt langer; daarna weten we het zekerder
  async function precies(ds) { for (const d of ds) { const q = d && await dagData(d, true).catch(() => null); if (!q?.delen) continue; dagen[d] = q; const l = L.filter(f => f.w?.d === d); reken(l); await bewaarL(l); await even(); } teken(true); }

  // ---------- toevoegen
  function kies() { // zonder 'accept': alleen dan mag je op elk toestel ook .insv en .360 kiezen
    const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true, hidden: true }); i.onchange = () => { const l = [...i.files]; i.remove(); if (l.length) neemFotos(l); }; i.oncancel = () => i.remove(); document.body.append(i); i.click();
  }
  async function neemFotos(bestanden) { // geeft { nieuw, al, mis, vol, zonder } als alles binnen is
    const lijst = [...(bestanden || [])]; if (!lijst.length) return null; if (bezig) { bezig.rij.push(...lijst); bezig.van += lijst.length; voortgang(); return bezig.klaar; }
    await laad(); if (stuk) { melding('Je browser bewaart hier niets. Open de kaart buiten een privévenster.'); return null; } navigator.storage?.persist?.().catch(() => {});
    const b = bezig = { rij: lijst, van: lijst.length, n: 0, stop: false }, r = { nieuw: [], al: 0, mis: [], klein: 0, vol: false }; b.klaar = (async () => {
      voortgang(true); while (b.rij.length && !b.stop) { const f = b.rij.shift(); try { await neem(f, r); } catch (e) { console.warn('foto', f.name, e); if (e?.name === 'QuotaExceededError') { r.vol = true; break; } r.mis.push(f.name); } b.n++; voortgang(); await even(); }
      const reeksen = [...new Set(r.nieuw.map(f => f.reeks))]; await alleSpoor(); r.klok = []; for (const q of reeksen) await zoekKlok(q, r); const om = L.filter(f => reeksen.includes(f.reeks)); reken(om); await bewaarL(om); return r;
    })().catch(e => { console.error(e); return r; }); const uit = await b.klaar; bezig = null; r.zonder = r.nieuw.filter(f => !f.w?.ll).length; uitslag = r; if (r.nieuw.length) { F.fotos = true; bewaar('filter', F); } teken(true);
    if (bladOp() === 'fotoin') toonFotos(); else melding(r.nieuw.length ? `${telling(r.nieuw)} ingelezen.` : 'Er kwam niets nieuws bij.', 'Bekijk', toonFotos, 9000);
    precies([...new Set(r.nieuw.map(f => f.w?.d))]); return uit;
  }
  async function neem(b, r) {
    if (/\.(lrv|thm|gpr|dng|json|xmp|aae)$/i.test(b.name) || /^LRV_/i.test(b.name) || /_10_\d+\.insv$/i.test(b.name)) return void r.al++; // hulpbestanden naast de echte foto
    const id = merkId(`${b.name}|${b.size}`); if (foto(id)) { levend.set(id, b); r.al++; return; }
    const q = await leesFoto(b); if (!q) return void r.mis.push(b.name); if (b.weet) Object.assign(q, b.weet); /* van de gekoppelde camera: tijd en plek zijn al bekend */ const v = q.voorbeeld, f = { id, naam: b.name.slice(0, 120), ...q }; delete f.voorbeeld; delete f.draai; delete f.na; delete f.half; f.reeks = reeksVan(f);
    const film = f.soort === 'film', plaatsje = await ruimte(gebruikt()); if (!plaatsje.klein) { r.vol = true; const e = new Error('vol'); e.name = 'QuotaExceededError'; throw e; }
    const bol = f.bol && f.bol !== 'vis' && f.bol !== 'eac', groot = plaatsje.groot > (bol ? 3 : 1) * MB; let m = null; try { m = await (film ? verkleinFilm : verkleinFoto)(b, { bol, groot }); } catch { if (v) m = await verkleinFoto(new Blob([v], { type: 'image/jpeg' }), { groot }).catch(() => null); }
    if (m) { f.verh = m.verh; f.b = m.mini.byteLength + (m.groot?.byteLength || 0); if (m.groot) f.g = 1; else r.klein++; } f.m = m ? 1 : 0;
    try { await Beeld.zet(f, m?.mini, m?.groot); } catch (e) { if (!m?.groot || e?.name !== 'QuotaExceededError') throw e; delete f.g; f.b = m.mini.byteLength; r.klein++; await Beeld.zet(f, m.mini); } // te weinig ruimte: dan alleen klein
    L.push(f); levend.set(id, b); r.nieuw.push(f);
  }
  async function zoekKlok(q, r) { if (K[q]?.hoe === 'hand') return; const v = klokVoorstel(L.filter(f => f.reeks === q), Object.fromEntries(Object.entries(dagen).map(([d, y]) => [d, y.p]))); if (!v) return; if (v.hoe === 'uur') { r.klok.push({ q, ...v }); return; } await zetKlok(q, { s: v.s, hoe: v.hoe }); if (Math.abs(v.s) >= 60) r.klok.push({ q, ...v }); }
  async function zetKlok(q, v) { if (v) K[q] = v; else delete K[q]; if (!stuk) await Beeld.klok(q, v).catch(() => {}); }
  function voortgang(open) {
    if (!bezig || !open && bladOp() !== 'fotoin') return; const { n, van } = bezig, h = `${n} van ${van}`; if (!open && $('#fototeller')) { $('#fototeller').textContent = h; $('#fotobalk i').style.width = n / van * 100 + '%'; return; }
    toon(`<h2>Foto's inlezen</h2><p class="bij" role="status"><span class="cijfer" id="fototeller">${h}</span></p><div id="fotobalk" class="fbalk"><i style="width:${n / van * 100}%"></i></div><p class="bij na">Je kan de kaart gewoon gebruiken. We bewaren alleen verkleinde kopieën op deze telefoon; je originelen blijven staan waar ze staan.</p><div class="kn"><button class="k" data-do="fotostop">Stop</button></div>`, { id: 'fotoin' });
  }

  // ---------- kleine beelden: pas ophalen als ze in beeld moeten
  async function beeldjes(ids) { const mis = [...new Set(ids)].filter(i => !Url.has(i) && foto(i)?.m); if (!mis.length) return; const b = await Beeld.mini(mis).catch(() => []); mis.forEach((i, k) => { if (b[k] && !Url.has(i)) Url.set(i, URL.createObjectURL(new Blob([b[k]], { type: 'image/jpeg' }))); }); }
  const label = f => `${f.soort === 'film' ? 'Video' : f.bol ? '360-foto' : 'Foto'}${f.w?.t != null ? ' van ' + uurmin(new Date(f.w.t * 1000)) : ''}${waar(f) ? ', ' + waar(f) : ''}`;
  const duurT = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`, teken_ = f => f.bol ? '<em>360</em>' : f.soort === 'film' ? `<em>${f.duur ? duurT(f.duur) : 'Video'}</em>` : '';
  const tegel = (f, k, i) => `<button class="ftegel" data-do="fotokijk:${k}:${i}" aria-label="${esc(label(f))}"><span data-mini="${f.id}">${f.m ? '' : icoon('camera')}</span>${teken_(f)}</button>`;
  const rooster = (l, k, max = 1e9) => { Q[k] = l.map(f => f.id); return `<div class="frooster">${l.slice(0, l.length > max ? max - 1 : max).map((f, i) => tegel(f, k, i)).join('')}${l.length > max ? `<button class="ftegel meer" data-do="fotoalle:${k}">+${l.length - max + 1}<small>Toon alles</small></button>` : ''}</div>`; };
  async function vulMini(r = document) { const e = [...r.querySelectorAll('[data-mini]')].filter(q => !q.firstElementChild || q.firstElementChild.matches('svg')); await beeldjes(e.map(q => q.dataset.mini)); for (const q of e) { const u = Url.get(q.dataset.mini); if (u) q.innerHTML = `<img src="${u}" alt="" draggable="false">`; } }

  // ---------- het scherm Foto's
  const KLOKT = k => !k ? 'Klok niet gecontroleerd' : (k.hoe === 'gps' ? 'Gelijkgezet met de satellieten' : k.hoe === 'spoor' ? 'Gelijkgezet met je spoor' : 'Door jou gezet') + (Math.abs(k.s) >= 60 ? `, ${verschilTekst(k.s)}` : '');
  const reeksen = () => { const m = new Map(); for (const f of L) if (f.u == null) m.set(f.reeks, (m.get(f.reeks) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
  function uitslagTekst() {
    const r = uitslag; if (!r) return ''; const t = []; if (r.vol) t.push(tip('Je telefoon heeft bijna geen ruimte meer. We zijn gestopt, zodat de kaart zonder internet blijft werken.', 'rood')); if (r.klein) t.push(tip(`Van ${r.klein} ${r.klein === 1 ? 'foto' : "foto's"} bewaren we alleen het kleine beeld, want de ruimte is krap.`)); if (r.mis.length) t.push(tip(`${r.mis.length === 1 ? esc(r.mis[0]) + ' is' : r.mis.length + ' bestanden zijn'} geen foto of video die we kennen.`));
    if (r.al && !r.nieuw.length) t.push(tip('Deze bestanden stonden er al.', 'goed', 'vink'));
    for (const k of r.klok || []) t.push(k.hoe === 'uur' ? `<div class="tip">${icoon('klok')}<div>De klok van ${esc(k.q)} ${verschilTekst(k.s)}, denken we. Dan vallen ${k.n} van de ${k.van} foto's binnen je skidagen.<div class="ftipkn"><button class="opt" data-do="fotouur:${nrVan(k.q)}:${k.s}">Zet gelijk</button><button class="opt" data-do="fotoklok:${nrVan(k.q)}">Zelf kiezen</button></div></div></div>` : tip(`De klok van ${esc(k.q)} ${verschilTekst(k.s)}. Dat is hersteld.`, 'goed', 'vink')); return t.join('');
  }
  const nrVan = q => reeksen().findIndex(k => k[0] === q);
  async function toonFotos() {
    await laad(); const met = metPlek(L), zonder = opTijd(L.filter(f => !f.w?.ll)), ds = [...new Set(met.map(f => f.w.d))].sort((a, b) => (a || '') < (b || '') ? 1 : -1), rk = reeksen(); Q = {};
    tabAan('dag'); toon(`<h2>Foto's</h2>${L.length ? `<p class="bij">${telling(L)}, ${met.length === L.length ? 'allemaal' : met.length} op de kaart</p>` : ''}
      <div class="kn"><button class="k hoofd" data-do="fotokies">${icoon('plus')}Voeg foto's en video's toe</button></div>
      ${L.length ? '' : leegte('camera', "Je foto's op de piste waar je ze maakte", "Kies foto's van je telefoon, je GoPro of je 360-camera. We lezen de tijd en de plek uit het bestand. Staat er geen plek in, dan kijken we waar je toen reed volgens Mijn dag.") + "<p class=\"bij na\">Alles blijft op deze telefoon. We bewaren alleen verkleinde kopieën.</p>"}
      ${uitslagTekst()}
      ${zonder.length ? `<h3 class="kopje">Zonder plek</h3><p class="bij">Er staat geen plek in het bestand, en Mijn dag liep toen niet. Klopt de klok van je camera niet, zet hem dan hieronder gelijk. Of open een foto en wijs de plek aan.</p>${rooster(zonder, 'zonder', 8)}` : ''}
      ${ds.map(d => { const l = opTijd(met.filter(f => f.w.d === d)); return `<h3 class="kopje">${d ? dagNaam(d) : 'Zonder tijd'}</h3><p class="bij">${telling(l)}</p>${rooster(l, 'd' + (d || ''), 12)}`; }).join('')}
      ${rk.length ? `<h3 class="kopje">Klok van je camera</h3><p class="bij">Loopt hij scheef, dan staan je foto's op de verkeerde plek.</p><div class="groep">${rk.map(([q, n], i) => `<button class="rij pijl" data-do="fotoklok:${i}"><span class="bord vk" style="--k:#5e5ce6">${icoon('klok')}</span><span class="m"><b>${esc(q)}</b><small>${n} ${n === 1 ? 'bestand' : 'bestanden'}. ${KLOKT(K[q])}</small></span></button>`).join('')}</div>` : ''}
      ${L.length ? `<h3 class="kopje">Opslag</h3><p class="bij">Samen ${Math.max(.1, gebruikt() / MB).toFixed(1).replace('.', ',')} MB aan verkleinde kopieën op deze telefoon. Er gaat niets naar internet.</p><div class="kn"><button class="k stop" data-do="fotoleeg">Wis alle foto's uit de kaart</button></div>` : ''}`, { id: 'fotos', vol: true }); vulMini();
  }
  function toonGroep(ids, titel) { const l = opTijd(ids.map(foto).filter(Boolean)); if (!l.length) return sluit(); const n = [...new Set(l.map(waar).filter(Boolean))], d = [...new Set(l.map(f => f.w?.d).filter(Boolean))]; toonGroep.t = () => toonGroep(ids, titel);
    toon(`<h2>${esc(titel || telling(l))}</h2><p class="bij">${esc([titel ? telling(l) : n.slice(0, 2).join(' en ') + (n.length > 2 ? ` en ${n.length - 2} meer` : ''), d.length === 1 ? kleinB(dagNaam(d[0])) : d.length ? `${d.length} dagen` : ''].filter(Boolean).join(', '))}</p>${rooster(l, 'groep')}`, { id: 'fotogroep' }); vulMini(); }
  const opnieuw = () => { const b = bladOp(); if (b === 'fotos') toonFotos(); else if (b === 'fotogroep') toonGroep.t?.(); else if (b === 'dag') openDag(); };

  // ---------- de klok gelijkzetten: alles wat je hier doet geldt meteen voor de hele reeks
  const vanReeks = () => opTijd(L.filter(f => f.reeks === R_ && f.u == null));
  async function toonKlok(q, id) {
    if (q != null) R_ = q; await alleSpoor(); const l = vanReeks(); if (!l.length) return toonFotos(); if (id) nr = Math.max(0, l.findIndex(f => f.id === id)); nr = Math.min(nr, l.length - 1); const f = l[nr], t = f.w?.t, s = K[R_]?.s || 0, knop = (v, n, u) => `<button data-do="fotostap:${v}" aria-label="${u}">${n}</button>`;
    toon(`<h2>Klok gelijkzetten</h2><p class="bij">${esc(R_)}, ${telling(l)}</p>
      <div class="fklok"><button class="fpijl" data-do="fotobij:-1" aria-label="Vorige foto" ${nr ? '' : 'disabled'}>${icoon('terug')}</button><span class="ftegel groot"><span data-mini="${f.id}">${f.m ? '' : icoon('camera')}</span>${teken_(f)}</span><div><b class="cijfer">${t == null ? 'Geen tijd' : uurmin(new Date(t * 1000))}</b><span>${t == null ? '' : dagNaam(dagVan(new Date(t * 1000)))}</span><span class="fwaar">${f.w?.ll ? esc(waar(f) || 'Op de kaart') : 'Buiten je skidagen'}</span></div><button class="fpijl om" data-do="fotobij:1" aria-label="Volgende foto" ${nr < l.length - 1 ? '' : 'disabled'}>${icoon('terug')}</button></div>
      ${aanbod?.id === f.id && aanbod.l.length > 1 ? `<p class="bij na">Je kwam daar ${aanbod.l.length} keer langs. Welke keer was het?</p><div class="dagen">${aanbod.l.slice(0, 8).map(q => `<button class="opt" data-do="fotokeer:${q.s}" aria-pressed="${Math.abs(q.s - s) < 2}">${new Set(aanbod.l.map(k => k.d)).size > 1 ? dagNaam(q.d).split(' ').slice(0, 2).join(' ') + ' ' : ''}${uurmin(new Date(q.t * 1000))}</button>`).join('')}</div>` : ''}
      <div class="fstap">${knop(-3600, '−1 uur', 'Een uur eerder')}${knop(-60, '−1 min', 'Een minuut eerder')}${knop(60, '+1 min', 'Een minuut later')}${knop(3600, '+1 uur', 'Een uur later')}</div>
      <p class="bij mid" role="status">De klok ${verschilTekst(s)}.${s && l.length > 1 ? ` Alle ${l.length} schuiven mee.` : ''}</p>
      <div class="kn"><button class="k hoofd" data-do="fotowijs:${f.id}">${icoon('punt')}Wijs aan op de kaart</button></div>
      <div class="kn twee"><button class="k" data-do="fotoklokweg" ${K[R_] ? '' : 'disabled'}>Zoals de camera zei</button><button class="k" data-do="fotoklaar">Klaar</button></div>
      <label class="fdatum"><b>Of kies zelf wanneer deze foto gemaakt is</b><input type="datetime-local" step="1" id="fototijd" value="${t == null ? '' : tijdInvoer(t)}"></label>`, { id: 'fotoklok' });
    $('#fototijd').onchange = e => { const u = Date.parse(e.target.value + (e.target.value.length < 17 ? ':00Z' : 'Z')) / 1000; if (Number.isFinite(u) && f.l != null) verzet(naarUtc(u) - naarUtc(f.l)); }; vulMini(); uitgelicht = f.id; teken(true); if (f.w?.d && dagen[f.w.d]) dagLijn(f.w.d); if (f.w?.ll) zicht(f.w.ll);
  }
  const zicht = ll => { const p = map.project(ll), w = map.getCanvas().clientWidth, h = map.getCanvas().clientHeight; if (p.x < 50 || p.y < 130 || p.x > w - 60 || p.y > h * .42 || map.getZoom() < 13) map.easeTo({ center: ll, zoom: Math.max(14, map.getZoom()), offset: matchMedia('(max-width: 599px)').matches ? [0, -h * .24] : [150, 0], duration: 500 }); };
  let bewaarT = 0; async function verzet(s, hoe = 'hand') { await zetKlok(R_, { s: Math.round(s), hoe }); const l = L.filter(f => f.reeks === R_); await alleSpoor(); reken(l); clearTimeout(bewaarT); bewaarT = setTimeout(() => bewaarL(l), 400); if (uitslag) uitslag.klok = (uitslag.klok || []).filter(k => k.q !== R_); const f = vanReeks()[nr]; return toonKlok(null, f?.id); }
  function klokKlaar() { uitgelicht = null; clearTimeout(bewaarT); const l = L.filter(f => f.reeks === R_); bewaarL(l); precies([...new Set(l.map(f => f.w?.d))]); } // het blad ging dicht of er kwam een ander
  async function gekozen(p) { // je wees de plek van een foto aan
    const f = foto(aanwijs); if (!f) return; const ll = p.ll.slice(0, 2); await alleSpoor(); const o = f.u == null ? uitAanwijzen(f, ll, Object.fromEntries(Object.entries(dagen).map(([d, q]) => [d, q.p])), K[f.reeks]?.s || 0) : [];
    if (!o.length || !o.some(q => Math.abs(q.s - (K[f.reeks]?.s || 0)) >= 60) || L.filter(q => q.reeks === f.reeks).length < 2) { f.hand = ll; reken([f]); await bewaarL([f]); uitgelicht = f.id; teken(true); melding(o.length || f.u != null ? 'De foto staat op deze plek.' : 'De foto staat op deze plek. Je kwam hier niet langs volgens Mijn dag, dus de rest blijft staan.', 'Bekijk', () => kijkNaar([f.id], 0), 9000); return; }
    delete f.hand; aanbod = { id: f.id, l: o }; R_ = f.reeks; nr = 0; await verzet(o[0].s); const l = vanReeks(); nr = Math.max(0, l.findIndex(q => q.id === f.id)); toonKlok(null, f.id);
  }

  // ---------- op de kaart
  let uitgelicht = null; const punten = new Map(); let laatst = '', bz = null, bl = [];
  function teken(nieuw) {
    if (nieuw) bz = null; const b = bladOp(), klokOp = b === 'fotoklok', d = b === 'dag' ? Spoor.dag : null, aan = (F.fotos !== false || klokOp || b === 'dag') && !document.body.classList.contains('vliegt'), z = Math.round(map.getZoom() * 2) / 2, sl = `${z}|${klokOp ? 'k' + R_ + uitgelicht : d || ''}`;
    if (!aan || !L.length) { for (const m of punten.values()) m.remove(); punten.clear(); bz = null; return; }
    if (bz !== sl) { bz = sl; const l = metPlek(L).filter(f => klokOp ? f.reeks === R_ && f.id !== uitgelicht : !d || f.w.d === d); bl = bundel(l.map(f => ({ id: f.id, ll: f.w.ll, t: f.w.t ?? 0 })), z); if (klokOp) { const f = foto(uitgelicht); if (f?.w?.ll) bl.push({ ll: f.w.ll, l: [{ id: f.id }], n: 1, id: f.id, licht: true }); } }
    const r = map.getBounds(), w = (r.getEast() - r.getWest()) * .15, h = (r.getNorth() - r.getSouth()) * .15, in_ = q => q.ll[0] > r.getWest() - w && q.ll[0] < r.getEast() + w && q.ll[1] > r.getSouth() - h && q.ll[1] < r.getNorth() + h, wil = new Map(bl.filter(in_).map(q => [`${q.id}|${q.n}|${q.licht ? 1 : 0}|${q.ll}`, q]));
    for (const [k, m] of punten) if (!wil.has(k)) { m.remove(); punten.delete(k); }
    for (const [k, q] of wil) if (!punten.has(k)) { const f = foto(q.id), e = document.createElement('button'); e.className = 'fpunt' + (q.licht ? ' licht' : ''); e.dataset.do = 'fotobundel:' + q.id; e.setAttribute('aria-label', q.n > 1 ? `${q.n} foto's${waar(f) ? ' bij ' + waar(f) : ''}` : label(f)); e.innerHTML = `<span data-mini="${q.id}">${f.m ? '' : icoon('camera')}</span>${q.n > 1 ? `<b>${q.n}</b>` : f.bol ? '<b>360</b>' : ''}`; punten.set(k, new ml.Marker({ element: e, anchor: 'bottom' }).setLngLat(q.ll).addTo(map)); }
    vulMini(map.getContainer());
  }
  map.on('moveend', () => teken()); map.on('zoom', () => { if (`${Math.round(map.getZoom() * 2) / 2}` !== laatst) { laatst = `${Math.round(map.getZoom() * 2) / 2}`; teken(); } });
  new MutationObserver(() => { const b = bladOp(), k = b + '|' + document.body.classList.contains('vliegt'); if (k !== teken.k) { if (teken.k?.startsWith('fotoklok|') && b !== 'fotoklok') klokKlaar(); teken.k = k; if (L.length) teken(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // ---------- groot bekijken: vegen, dubbel tikken om in te zoomen
  async function kijkNaar(ids, i = 0) {
    kijkDicht(); const l = ids.filter(foto); if (!l.length) return; const e = document.createElement('div'); e.id = 'fotokijk'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', "Foto's");
    e.innerHTML = `<div class="fkrol">${l.map(id => `<div class="fkblad" data-id="${id}"></div>`).join('')}</div><div class="fkboven"><button data-do="fotodicht" aria-label="Sluit">${icoon('sluit')}</button><div><b></b><span></span></div><i class="cijfer"></i></div><div class="fkonder"></div>`; document.body.append(e);
    const rol = $('.fkrol', e); kijk = { e, l, i: Math.min(i, l.length - 1), rol, url: new Map(), vorig: document.activeElement }; document.body.classList.add('fotoop'); rol.scrollLeft = kijk.i * rol.clientWidth; geschiedenis(); toonBlad();
    let t = 0; rol.onscroll = () => { if (!kijk || kijk.maat) return; const n = Math.max(0, Math.min(kijk.l.length - 1, Math.round(rol.scrollLeft / rol.clientWidth))); if (n !== kijk.i) { kijk.i = n; clearTimeout(t); t = setTimeout(toonBlad, 60); } };
    kijk.kijkt = new ResizeObserver(() => { if (!kijk) return; kijk.maat = true; rol.scrollLeft = kijk.i * rol.clientWidth; requestAnimationFrame(() => { if (kijk) kijk.maat = false; }); }); kijk.kijkt.observe(rol);
    e.onkeydown = q => { if (kijk?.bol) { if (q.key === 'Escape') { q.stopPropagation(); bolDicht(); } return; } if (q.key === 'Escape') { q.stopPropagation(); kijkDicht(); } if (q.key === 'ArrowRight' || q.key === 'ArrowLeft') rol.scrollTo({ left: (kijk.i + (q.key === 'ArrowRight' ? 1 : -1)) * rol.clientWidth, behavior: 'smooth' }); };
    let tik = 0, tx = 0; rol.onclick = q => { const b = q.target.closest('.fkblad'), im = q.target.closest('.fkblad > img'); if (!im || !b) return; const nu = q.timeStamp; if (nu - tik < 320 && Math.abs(q.clientX - tx) < 40) { tik = 0; const r = im.getBoundingClientRect(), fx = (q.clientX - r.left) / r.width, fy = (q.clientY - r.top) / r.height, aan = b.classList.toggle('in'); rol.classList.toggle('vast', aan); if (aan) { b.scrollLeft = fx * b.scrollWidth - b.clientWidth / 2; b.scrollTop = fy * b.scrollHeight - b.clientHeight / 2; } } else { tik = nu; tx = q.clientX; } };
    $('.fkboven button', e).focus({ preventScroll: true });
  }
  async function toonBlad() {
    if (!kijk) return; const { e, l, i, rol, url } = kijk, f = foto(l[i]); if (!f) return kijkDicht(); const w = waar(f), t = f.w?.t; $('.fkboven b', e).textContent = w || (f.w?.ll ? 'Op de kaart' : 'Zonder plek'); $('.fkboven span', e).textContent = [t != null && `${dagNaam(f.w.d)}, ${uurmin(new Date(t * 1000))}`, f.w?.ruw && 'plek ongeveer', f.cam].filter(Boolean).join(' · '); $('.fkboven i', e).textContent = l.length > 1 ? `${i + 1} van ${l.length}` : '';
    const kn = (d, ic, n) => `<button data-do="${d}">${icoon(ic)}<span>${n}</span></button>`; $('.fkonder', e).innerHTML = `${f.w?.ll ? kn('fotokaart:' + f.id, 'kaart', 'Op de kaart') : ''}${kn('fotowijs:' + f.id, 'punt', f.w?.ll ? 'Andere plek' : 'Wijs aan')}${f.g && f.w?.d && f.soort === 'foto' && !NIET[f.bol] ? kn('fotodag:' + f.id, 'ster', 'Van de dag') : ''}${kn('fotoweg:' + f.id, 'sluit', 'Wis')}`;
    rol.classList.remove('vast'); const bl_ = [...rol.children]; for (const [k, b] of bl_.entries()) { if (Math.abs(k - i) > 2) { if (b.firstChild) { b.replaceChildren(); const u = url.get(b.dataset.id); if (u) { URL.revokeObjectURL(u); url.delete(b.dataset.id); } } } else if (k !== i) { b.classList.remove('in'); $('video', b)?.pause(); } }
    for (const k of [i, i + 1, i - 1]) if (bl_[k] && !bl_[k].firstChild) await vulBlad(bl_[k]);
  }
  async function vulBlad(b) {
    const id = b.dataset.id, f = foto(id); if (!f) return; b.innerHTML = '<span class="fkwacht"></span>'; let u = null; if (f.g) { const g = await Beeld.groot(id).catch(() => null); if (g) u = URL.createObjectURL(new Blob([g], { type: 'image/jpeg' })); } if (!kijk || !b.isConnected) return u && URL.revokeObjectURL(u); if (u) kijk.url.set(id, u); else { await beeldjes([id]); u = Url.get(id); }
    const film = f.soort === 'film', bron = film && f.bol !== 'eac' && levend.get(id), uitleg = !u ? 'Deze browser kan dit bestand niet tonen. De plek en de tijd kloppen wel.' : NIET[f.bol] || (film && !bron ? 'De video zelf bewaren we niet. Voeg hem nog eens toe om hem hier af te spelen.' : '');
    b.innerHTML = `${bron ? '' : u ? `<img src="${u}" alt="${esc(label(f))}" draggable="false" ${f.verh ? `style="--v:${f.verh}"` : ''}>` : `<div class="fkleeg">${icoon('camera')}</div>`}${uitleg ? `<p class="fkuitleg">${uitleg}</p>` : ''}${f.bol && !NIET[f.bol] && f.g && !film && kanBol() ? `<button class="k hoofd fkbol" data-do="fotobol:${id}">${icoon('web')}Rondkijken</button>` : ''}`;
    if (bron) { let v = kijk.url.get('v' + id); if (!v) kijk.url.set('v' + id, v = URL.createObjectURL(bron)); const q = Object.assign(document.createElement('video'), { src: v, controls: true, playsInline: true, poster: u || '', preload: 'metadata' }); q.onerror = () => { b.innerHTML = `${u ? `<img src="${u}" alt="" draggable="false">` : ''}<p class="fkuitleg">Deze browser kan deze video niet afspelen. De plek en de tijd kloppen wel.</p>`; }; b.append(q); }
  }
  function kijkDicht() { if (!kijk) return false; bolDicht(); const k = kijk; kijk = null; k.kijkt?.disconnect(); for (const u of k.url.values()) URL.revokeObjectURL(u); k.e.remove(); document.body.classList.remove('fotoop'); if (k.vorig?.isConnected) k.vorig.focus({ preventScroll: true }); return true; }
  async function rondkijken(id) {
    const f = foto(id), g = f && await Beeld.groot(id).catch(() => null); if (!g || !kijk || kijk.bol) return; const v = document.createElement('div'); v.className = 'fkrond'; v.innerHTML = `<div class="fkboven"><button data-do="fotoboldicht" aria-label="Klaar met rondkijken">${icoon('terug')}</button><div><b>${esc(waar(f) || '360-foto')}</b><span>Sleep om rond te kijken</span></div></div>${'DeviceOrientationEvent' in window && 'ontouchstart' in window ? `<div class="fkonder"><button data-do="fotogyro" aria-pressed="false">${icoon('web')}<span>Draai je telefoon</span></button></div>` : ''}`; kijk.e.append(v);
    try { const b = await maakBol(v, g, { deel: f.deel, opStuk: bolDicht }); if (!kijk) return b.dicht(); kijk.bol = b; kijk.bolvak = v; b.focus(); } catch (e) { console.warn('bol', e); v.remove(); melding('Rondkijken lukt niet op dit toestel.'); }
  }
  function bolDicht() { if (!kijk?.bol) return false; kijk.bol.dicht(); kijk.bolvak.remove(); kijk.bol = kijk.bolvak = null; return true; }

  // ---------- bij een piste, een lift en in Mijn dag
  const regel = (l, doe, wat) => { if (!l.length) return ''; setTimeout(vulMini); return `<div class="groep"><button class="rij pijl fregel" data-do="${doe}"><span class="fstapel">${l.slice(0, 3).map(f => `<span data-mini="${f.id}">${f.m ? '' : icoon('camera')}</span>`).join('')}</span><span class="m"><b>${telling(l)}</b><small>${wat}</small></span></button></div>`; };
  const opPiste = id => opTijd(L.filter(f => f.w?.piste === id)), opLift = id => opTijd(L.filter(f => f.w?.lift === id));
  async function bijDag(d) { // onder elk stuk van Verloop de foto's van toen
    await laad(); const r = $('#dagfotos'); if (!r || Spoor.dag !== d) return; const q = await dagData(d, true).catch(() => null); if (!r.isConnected) return; let l = L.filter(f => moment(f, K) != null && dagVan(new Date(moment(f, K) * 1000)) === d);
    if (q && l.length) { dagen[d] = q; const was = JSON.stringify(l.map(f => f.w)); reken(l); if (JSON.stringify(l.map(f => f.w)) !== was) { bewaarL(l); teken(true); } } l = opTijd(l);
    r.innerHTML = l.length ? `<h3 class="kopje">Foto's</h3><p class="bij">${telling(l)}${l.some(f => !f.w?.ll) ? `, ${l.filter(f => !f.w?.ll).length} zonder plek` : ''}</p>${rooster(l, 'dag', 8)}<div class="groep"><button class="rij pijl" data-do="fotos"><span class="bord vk" style="--k:#e0457b">${icoon('camera')}</span><span class="m"><b>Alle foto's</b><small>Toevoegen, klok gelijkzetten en wissen</small></span></button></div>` : `<div class="groep"><button class="rij pijl" data-do="fotos"><span class="bord vk" style="--k:#e0457b">${icoon('camera')}</span><span class="m"><b>Foto's op de piste</b><small>Van je telefoon, GoPro of 360-camera, op de plek waar je ze maakte</small></span></button></div>`;
    const delen = q?.delen || []; for (const b of document.querySelectorAll('#inhoud [data-do^="dagstuk:"]')) { const i = +b.dataset.do.split(':')[1], s = delen[i]; if (!s) continue; const v = delen[i + 1]?.t0 ?? s.t1 + 1, m = l.filter(f => f.w?.t >= s.t0 && f.w.t < v); if (!m.length) continue; const k = 's' + i; Q[k] = m.map(f => f.id); b.insertAdjacentHTML('afterend', `<div class="fstrook">${m.slice(0, 24).map((f, j) => tegel(f, k, j)).join('')}</div>`); } vulMini();
  }
  // voor het filmpje: hoogstens zes foto's van die dag, verdeeld over de tijd en niet bij Thuis
  const kiekjes = d => { const h = S.thuis?.ll, l = opTijd(L.filter(f => f.w?.d === d && f.w.ll && f.m && f.soort === 'foto' && !NIET[f.bol] && !(h && afstand(f.w.ll, h) < ROND_THUIS))), n = Math.min(6, l.length); return Array.from({ length: n }, (_, i) => l[Math.round(n > 1 ? i * (l.length - 1) / (n - 1) : 0)]).map(f => ({ id: f.id, t: f.w.t })); };
  async function beeldVan(id) { const f = foto(id), g = f?.g ? await Beeld.groot(id).catch(() => null) : null, b = g || (await Beeld.mini([id]).catch(() => []))[0]; if (!b) return null; const u = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })), i = new Image(); i.src = u; try { await i.decode(); return i; } catch { return null; } finally { URL.revokeObjectURL(u); } }

  // ---------- wissen, en meegaan in een kopie
  async function wis(ids) { const w = new Set(ids); if (!w.size) return; if (!stuk) await Beeld.weg([...w]); L = L.filter(f => !w.has(f.id)); for (const i of w) { const u = Url.get(i); if (u) URL.revokeObjectURL(u); Url.delete(i); levend.delete(i); } for (const q of Object.keys(K)) if (!L.some(f => f.reeks === q)) await zetKlok(q, null); teken(true); }
  async function wisDag(d) { await laad(); await wis(L.filter(f => f.w?.d === d).map(f => f.id)); }
  async function kopie() { await laad(); if (!L.length) return undefined; const uit = { l: [], k: Object.fromEntries(Object.entries(K).map(([q, v]) => [q, v])), m: {} }; let n = 0; const l = opTijd(L), b = await Beeld.mini(l.map(f => f.id)).catch(() => []); l.forEach((f, i) => { const { g, b: _, w, ...r } = f; uit.l.push({ ...r }); n += 400; const s = b[i] ? b64(b[i]) : ''; if (s && n + s.length < KOPIE_MAX) { uit.m[f.id] = s; n += s.length; } }); return uit; }
  async function terugzet(k) { if (!Array.isArray(k?.l)) return 0; await laad(); if (stuk) return 0; let n = 0; for (const [q, v] of Object.entries(k.k || {}).slice(0, 40)) if (!K[q] && Number.isFinite(v?.s) && Math.abs(v.s) < 2e9 && ['gps', 'spoor', 'hand', 'uur'].includes(v.hoe)) await zetKlok(String(q).slice(0, 60), { s: v.s, hoe: v.hoe }); for (const r of k.l.slice(0, 5000)) { const f = keurFoto(r); if (!f || foto(f.id)) continue; const m = typeof k.m?.[f.id] === 'string' ? uitB64(k.m[f.id]) : null; f.m = m ? 1 : 0; f.b = m?.byteLength || 0; try { await Beeld.zet(f, m); } catch { break; } L.push(f); n++; } await alleSpoor(); reken(L); await bewaarL(L); return n; }

  const DOE = {
    fotos: () => { uitslag = null; return toonFotos(); }, fotokies: kies, fotostop: () => { if (bezig) bezig.stop = true; }, fotokijk: (k, i) => kijkNaar(Q[k] || [], +i), fotoalle: k => toonGroep(Q[k] || []), fotodicht: kijkDicht, fotobol: rondkijken, fotoboldicht: bolDicht,
    fotogyro: async () => { const b = kijk?.bol, e = kijk?.bolvak && $('[data-do=fotogyro]', kijk.bolvak); if (!b || !e) return; const aan = e.getAttribute('aria-pressed') !== 'true', r = await b.gyro(aan); e.setAttribute('aria-pressed', String(r === 'aan')); if (r === 'nee') melding('Je telefoon geeft de beweging niet door. Slepen werkt wel. Toestaan kan bij de instellingen van je browser.'); if (r === 'geen') melding('Dit toestel meet geen beweging. Slepen werkt wel.'); },
    fotobundel: i => { const b = bl.find(q => q.id === i); if (!b) return; if (S.wijs === 'foto') { S.wijs = null; $('#melding').hidden = true; return gekozen({ ll: b.ll }); } /* je wees de plek van een andere foto aan */ if (bladOp() === 'fotoklok') return toonKlok(null, b.id); if (b.n === 1) return kijkNaar([i]); toonGroep(b.l.map(q => q.id)); }, fotopiste: id => toonGroep(opPiste(+id).map(f => f.id), pisteNaam(+id) || 'Verbindingsstuk'), fotolift: id => toonGroep(opLift(+id).map(f => f.id), D.liften[+id]?.naam || 'Lift'),
    fotolaag: () => { F.fotos = F.fotos === false; bewaar('filter', F); teken(true); x.toonFilter(); }, fotokaart: id => { const f = foto(id); if (!f?.w?.ll) return; kijkDicht(); sluit(); F.fotos = true; bewaar('filter', F); teken(true); map.easeTo({ center: f.w.ll, zoom: Math.max(16, map.getZoom()), duration: 700 }); },
    fotodag: async id => { const f = foto(id), g = await Beeld.groot(id).catch(() => null); if (!g) return; const wel = await deelDag.fotoVan(f.w.d).catch(() => null); if (wel && !await vraag('Foto van de dag vervangen?', `Bij ${kleinB(dagNaam(f.w.d))} hoort al een foto.`, { ok: 'Vervang' })) return; try { await deelDag.zet(f.w.d, new Blob([g], { type: 'image/jpeg' })); melding(`Dit is nu de foto van ${kleinB(dagNaam(f.w.d))}. Hij komt op je plaatje en in je filmpje.`); if (bladOp() === 'dag') openDag(); } catch { melding('Dat lukte niet. Is de opslag vol?'); } },
    fotowijs: id => { aanwijs = id; kijkDicht(); wijsAan('foto'); }, fotoklok: i => { const q = reeksen()[+i]?.[0]; if (!q) return; nr = 0; aanbod = null; toonKlok(q); }, fotobij: v => { nr += +v; aanbod = null; toonKlok(null); }, fotostap: v => verzet((K[R_]?.s || 0) + +v), fotokeer: s => verzet(+s), fotouur: (i, s) => { const q = reeksen()[+i]?.[0]; if (!q) return; R_ = q; nr = 0; return verzet(+s); },
    fotoklokweg: async () => { await zetKlok(R_, null); const l = L.filter(f => f.reeks === R_); reken(l); await bewaarL(l); toonKlok(null); }, fotoklaar: toonFotos,
    fotoweg: async id => { if (!await vraag('Uit de kaart halen?', 'Het origineel in je fotoalbum of op je camera blijft staan.', { ok: 'Haal weg', gevaar: true })) return; const k = kijk; await wis([id]); if (k && kijk === k) { const i = k.i, l = k.l.filter(q => q !== id); kijkDicht(); if (l.length) kijkNaar(l, Math.min(i, l.length - 1)); } opnieuw(); },
    fotoleeg: async () => { if (!await vraag("Alle foto's uit de kaart halen?", 'De verkleinde kopieën verdwijnen van deze telefoon. Je originelen blijven staan.', { ok: 'Wis alles', gevaar: true })) return; for (const u of Url.values()) URL.revokeObjectURL(u); Url.clear(); levend.clear(); L = []; K = {}; uitslag = null; await Beeld.leeg().catch(() => {}); teken(true); toonFotos(); },
  };
  setTimeout(() => laad().then(() => { if (L.length) teken(true); }), 1800); // na het eerste kaartbeeld
  return { DOE, neemFotos, bij: bijDag, wis: wisDag, kopie, terugzet, kiekjes, beeldVan, gekozen, wijsUit: () => { const f = foto(aanwijs); if (f && f.reeks === R_ && uitgelicht) toonKlok(null, f.id); else toonFotos(); }, open: () => !!kijk, bezet: () => !!kijk || !!bezig, terug: () => bolDicht() || kijkDicht(), piste: id => regel(opPiste(id), 'fotopiste:' + id, pisteNaam(id) ? `Op ${esc(pisteNaam(id))}` : 'Op dit stuk'), lift: id => regel(opLift(id), 'fotolift:' + id, 'Vanuit de lift'),
    laagRij: () => L.length ? schakel('fotolaag', F.fotos !== false, "Foto's op de kaart", { uitleg: telling(metPlek(L)) }) : '', deur: () => `<div class="groep"><button class="rij pijl" data-do="fotos"><span class="bord vk" style="--k:#e0457b">${icoon('camera')}</span><span class="m"><b>Foto's</b><small>${L.length ? telling(L) : 'Op de piste waar je ze maakte'}</small></span></button></div>`, stand: () => ({ L, K, bl, punten, uitslag, kijk, bezig, gebruikt: gebruikt() }) };
}
