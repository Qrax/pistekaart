/* "Wijs het aan" bij je feedback: je tikt in de app op wat niet klopt, en krijgt daar een plaatje van met een rondje erop.
   Een website kan op een telefoon geen echte schermafdruk maken. Daarom tekenen we het scherm na: eerst de kaart zelf, daaroverheen de knoppen en het blad. Dat gaat op je telefoon en zonder internet.
   Wat waar je bent of slaapt laat zien, komt er niet op:
   - van de kaart alleen de lagen in BRON. Dus geen Thuis, eigen punten, route, plan of gereden lijn. De stippen van jou en je groep, foto's en vallen zijn losse elementen en die tekenen we nooit.
   - volgt de kaart jou, of staat er een blad open dat over jou gaat, dan blijft de kaart weg. Behalve als je de kaart zelf aanwijst.
   - alleen op de bladen in OPENBAAR staat de tekst er echt. Verder wordt elke tekst een grijze balk, op de knoppen na. De letters zelf zijn dan al weg voor er getekend wordt.
   - in een lijst die bij jouw plek begint (NABIJ) blijft alleen de regel leesbaar die je aanwijst, zonder de afstand.
   - ook op een openbaar blad worden regels grijs die over je plek gaan, en waar de naam van iemand uit je groep in staat. Wat je typte, foto's en camerabeeld komen er nooit op. */
import { G } from './groep.js';
import { afstand } from './route.js';
import { icoon } from './iconen.js';
import { klein } from './fbbeeld.js';

const BRON = new Set(['relief', 'sat15', 'sat16', 'rand', 'basis', 'terrein', 'zacht', 'pistes', 'liften', 'liftpunt', 'namen', 'nauw', 'vlak', 'vlakken', 'plekken', 'keuze', 'cams', 'sneeuw', 'baan', 'busnet', 'busnethalte']);
const OPENBAAR = new Set(['open', 'weer', 'sneeuw', 'filter', 'cam', 'gebieden', 'nieuw', 'over']), NABIJ = new Set(['eten', 'wens', 'rondjes', 'rondje', 'druk']); // NABIJ: een lijst vanaf jouw plek. Zonder gps begint hij in het midden van de kaart, dan mag hij er gewoon op
const VAST = '.seg,.terugknop,.kn,#balk,#knoppen', REGEL = '.rij,.maten > *,.acties > *,p,small,h2,h3,li,summary,td,th,.k,.opt,.tip,.chip', NOOIT = ['kaart', 'fbbalk', 'fbkijk', 'melding', 'begin', 'vraag', 'valalarm', 'noodbalk', 'zakstand', 'tour'];
const PLEK = /hiervandaan|hemelsbreed|vandaan|vlakbij|dichtbij|dichtstbij|thuis|naar huis|slaap|\bjij\b|\bjou\b|bij je\b|je plek|jouw plek|je bent|je was|waar je|gereden|gevallen/i, VER = /^\s*[\d.,]+\s*k?m\s*$/;
const STIP = { ik: 'De stip van jezelf', lid: 'De stip van iemand uit je groep', noodstip: 'De stip van iemand die viel', fpunt: 'Een foto op de kaart', valpunt: 'Een val op de kaart' };
const BOVEN = { zoekknop: 'Zoeken', khulp: 'Hulp', eetchip: 'Eten dichtbij', tabgroep: 'Groep', standchip: 'Vandaag', weerchip: 'Weer', huischip: 'Naar huis', volgchip: 'Volgen', laadchip: 'Laden', plekbalk: 'Je plek', bron: 'Bronnen', greep: 'Blad groter of kleiner', bladhulp: 'Hulp', kpraat: 'Praten met de kaart' };
const RED = '#ff3b30', wacht = ms => new Promise(ok => setTimeout(ok, ms)), tijdig = (p, ms) => Promise.race([p, wacht(ms).then(() => { throw new Error('traag'); })]), kort = (t, n = 48) => { const s = [...String(t || '').replace(/\s+/g, ' ').trim()]; return s.length > n ? s.slice(0, n - 3).join('').trim() + '...' : s.join(''); };

export function maakAanwijs({ map, D, S, bladOp, naamPiste, geschiedenis }) {
  // woorden die er niet op mogen: namen uit je groep, en hoe je Thuis en je eigen punten noemde
  function geheim() { const l = [G.ik?.naam, ...(G.stand?.leden || []).map(q => q?.naam), G.groep?.naam, S.thuis?.naam, ...(S.punten || []).map(p => p.naam)].filter(n => typeof n === 'string' && n.trim().length > 1).map(n => n.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); const w = l.length ? new RegExp(`(^|[^\\p{L}\\p{N}])(${l.join('|')})(?![\\p{L}\\p{N}])`, 'iu') : null; return t => PLEK.test(t) || !!w?.test(t); }
  const naamVan = (t, i) => kort(t === 'l' ? 'Lift ' + (D.liften[i]?.naam || '') : t === 'q' ? 'Plek ' + (D.plekken[i]?.n || '') : 'Piste ' + (D.pd.pistes[i] ? naamPiste(D.pd.pistes[i]) : ''), 60);

  // ---------- wat wees je aan?
  function opKaart(x, y, bijJou) {
    const r = map.getContainer().getBoundingClientRect(), p = { x: x - r.left, y: y - r.top }, vk = n => [[p.x - n, p.y - n], [p.x + n, p.y + n]], L = l => l.filter(i => map.getLayer(i)), vind = (n, l) => map.queryRenderedFeatures(vk(n), { layers: L(l) })[0], ll = map.unproject([p.x, p.y]).toArray();
    const q = vind(12, ['n-liftpunt', 'n-plek', 'n-top']) || vind(4, ['n-piste', 'n-lift', 'n-plaats', 'n-plaats2']) || vind(2, ['raak', 'raak-lift']) || vind(6, ['raak', 'raak-lift']) || vind(12, ['raak', 'raak-lift']), v = q?.properties;
    if (q) return ['liften', 'liftpunt'].includes(q.source) ? naamVan('l', v.l) : q.source === 'plekken' ? naamVan('q', v.i) : naamVan('p', v.p ?? D.pd.pistes.findIndex(z => z.naam === v.n));
    return bijJou(ll) ? 'Plek op de kaart' : `Plek op de kaart, ${ll[1].toFixed(4)} ${ll[0].toFixed(4)}`;
  }
  function wat(x, y, prive, nabij, dek) {
    const l = document.elementsFromPoint(x, y).filter(q => !q.closest('#fbbalk')), e = l[0]?.closest('#greep') && l.find(q => q.closest('#inhoud > .bin > *')) || l[0]; if (!e) return { naam: '' };
    const st = Object.keys(STIP).find(k => e.closest('#kaart .' + k)); if (st) return { naam: STIP[st], kaart: true, stil: true }; // alleen wat het is: een rondje zou zeggen waar
    if (e.closest('#kaart')) return { naam: opKaart(x, y, ll => [S.thuis?.ll, S.gps?.ll].some(p => p && afstand(p, ll) < 150)), kaart: true };
    const k = e.closest('[data-do],button,a[href],summary,label,select,input,textarea'), b = k || e.closest('.rij,.maten > *,h2,h3,p,li,td,img,canvas,svg:not(.ic),.groep') || e, soort = k ? k.matches('select,input,textarea') ? 'Veld' : 'Knop' : b.matches('img,canvas') ? 'Beeld' : b.matches('svg') ? 'Tekening' : 'Tekst';
    const bn = BOVEN[b.id] || BOVEN[b.closest('[id]')?.id], doe = k?.dataset.do?.split(':')[0]; if (bn && !b.closest('#inhoud')) return { naam: `Knop ${bn}` };
    const m = /^open:([plq]):(\d+)$/.exec(k?.dataset.do || ''); if (m && b.closest('#inhoud') && (!prive || nabij)) return { naam: naamVan(m[1], +m[2]), rij: nabij ? b.closest('.rij') : null };
    let t = b.closest('#balk') ? b.textContent : b.closest('#knoppen') ? b.getAttribute('aria-label') : prive && !b.closest(VAST) || !b.closest('#inhoud') ? '' : (soort === 'Veld' ? '' : b.querySelector('b,h2,h3')?.textContent || b.textContent) || b.getAttribute('aria-label'); if (t && dek(t)) t = '';
    return { naam: `${soort}${t ? ' ' + kort(t) : doe ? ` (${doe})` : ''}` };
  }

  // ---------- de kaart, zonder de lagen die over jou gaan
  async function kaartBeeld() {
    const uit = map.getLayersOrder().filter(i => { const l = map.getLayer(i); return l && l.source && !BRON.has(l.source) && map.getLayoutProperty(i, 'visibility') !== 'none'; }); uit.forEach(i => map.setLayoutProperty(i, 'visibility', 'none'));
    let f; try { return await tijdig(new Promise(ok => { f = () => { const b = map.getCanvas(), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d').drawImage(b, 0, 0); ok(c); }; map.once('render', f); map.triggerRepaint(); }), 4000); } // alleen in de beurt waarin hij getekend wordt is de kaart te lezen
    finally { map.off('render', f); uit.forEach(i => map.setLayoutProperty(i, 'visibility', 'visible')); }
  }
  // ---------- de knoppen en het blad: een kopie van de pagina, in een svg, met de stijl van de app erin
  const alsPlaat = (w, h, x, k = '', st = '') => { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new TextDecoder().decode(new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="${k}" style="${st}"><foreignObject x="0" y="0" width="${w}" height="${h}">${x}</foreignObject></svg>`))); return tijdig(i.decode(), 9000).then(() => i); };
  // een letter die in het plaatje zelf zit is er de eerste keer niet meteen: wachten tot hij anders tekent dan zonder
  async function letter(f) {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 120; c.height = 30; const maak = async s => { const i = await alsPlaat(120, 30, `<p xmlns="http://www.w3.org/1999/xhtml" style="margin:0;font:600 20px Inter,monospace"><style>${s}</style>Rgaq3km</p>`); return () => { g.clearRect(0, 0, 120, 30); g.drawImage(i, 0, 0); return g.getImageData(0, 0, 120, 30).data.join(); }; };
    try { const zonder = (await maak(''))(), met = await maak(f); for (let n = 0; n < 12; n++) { const d = met(); if (d !== zonder && /[1-9]/.test(d)) return; await wacht(50); } } catch { /* dan met de letter van de telefoon */ }
  }
  let stijl = null; const haalStijl = async () => stijl ||= await (async () => {
    const u = document.querySelector('link[href*="stijl.css"]').href; let t = await (await fetch(u)).text(), f = ''; const inter = !document.fonts || [...document.fonts].some(q => /Inter/.test(q.family) && q.status === 'loaded'); // een iPhone heeft zijn eigen letter
    if (inter) { const b = new Uint8Array(await (await fetch(new URL('fonts/inter.woff2', u))).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); f = `@font-face { font-family: Inter; src: url(data:font/woff2;base64,${btoa(s)}) format('woff2'); font-weight: 100 900; font-display: swap; }`; }
    if (f) await letter(f); return f + t.replace(/@font-face\s*{[^}]*}/g, '') + 'html{background:none!important}#inhoud{scrollbar-width:none}*,*::before,*::after{animation:none!important;transition:none!important}.glas{background:var(--vlak)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}'
      + /* Safari tekent een schaduw naar binnen hier op de verkeerde plek */ (/Safari\//.test(navigator.userAgent) && !/Chrome\//.test(navigator.userAgent) ? '*,*::before,*::after{box-shadow:none!important}.glas{outline:.5px solid var(--sep)}' : '') + '.fbgrijs{color:transparent!important;background:rgba(128,128,136,.42);border-radius:5px;-webkit-text-fill-color:transparent!important}';
  })();
  const vak = (r, k = '') => { const d = document.createElement('div'); d.className = k; d.style.cssText = `flex:none;width:${r.width}px;height:${r.height}px;background:rgba(128,128,136,.42);border-radius:8px;max-width:100%`; return d; };
  // a is het echte element, b de kopie. dicht = tekst wordt een balk. dek(tekst) zegt of een regel over je plek of je groep gaat
  function streep(a, b, dicht, dek, rij) {
    if (a.nodeType === 3) { if (a.data.trim() && (dicht || dek(a.data) || rij === true && VER.test(a.data))) { const s = document.createElement('span'); s.className = 'fbgrijs'; s.textContent = a.data.replace(/\S/g, 'n'); b.replaceWith(s); } return; }
    if (a.nodeType !== 1) return b.remove(); const t = a.tagName.toUpperCase(), r = a.getBoundingClientRect(); if (t === 'SCRIPT' || t === 'STYLE') return b.remove();
    if (['IMG', 'VIDEO', 'CANVAS', 'IFRAME', 'OBJECT'].includes(t) || t === 'SVG' && dicht && !a.classList.contains('ic')) return b.replaceWith(vak(r, a.getAttribute('class') || ''));
    if (a === rij) { dicht = false; rij = true; } if (dicht ? a.matches(VAST) : a.matches(REGEL)) dicht = dek(a.textContent);
    for (const n of [...b.attributes]) if (/^(data-|aria-|title$|href$|alt$|on)/.test(n.name) && !/^(aria-pressed|aria-current|aria-expanded)$/.test(n.name)) b.removeAttribute(n.name); // wat je niet ziet hoeft er ook niet in
    if (t === 'INPUT') return b.removeAttribute('value'); if (t === 'TEXTAREA') { b.textContent = ''; return; } if (t === 'SELECT') { const o = a.selectedOptions[0]?.textContent || ''; b.innerHTML = ''; const n = document.createElement('option'); n.textContent = dicht || dek(o) ? '' : o; b.append(n); return; }
    // wat buiten beeld ligt houdt zijn maat maar niet zijn inhoud: een lijst van honderden regels past anders niet in een plaatje
    if (r.height && (r.bottom < -60 || r.top > innerHeight + 60) && /^(block|flex|grid|list-item)$/.test(getComputedStyle(a).display)) { b.textContent = ''; b.style.cssText += `;height:${r.height}px;min-height:0;box-sizing:border-box`; return; }
    const ka = [...a.childNodes], kb = [...b.childNodes]; ka.forEach((n, i) => streep(n, kb[i], dicht, dek, rij));
    if (a.scrollTop || a.scrollLeft) { b.style.overflow = 'hidden'; for (const n of b.children) n.style.transform = `translate(${-a.scrollLeft}px, ${-a.scrollTop}px)`; }
  }
  const inBeeld = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return !e.hidden && r.width && r.height && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > .05; };
  async function schermBeeld(prive, dek, rij) {
    const css = await haalStijl(), W = innerWidth, H = innerHeight, h = document.documentElement, doc = document.implementation.createHTMLDocument(''), body = doc.body; body.className = document.body.className; body.style.cssText = `${document.body.style.cssText};position:relative;width:${W}px;height:${H}px;overflow:hidden;background:none`;
    for (const e of [...document.body.children].filter(e => !NOOIT.includes(e.id) && !/^(SCRIPT|STYLE)$/.test(e.tagName) && inBeeld(e)).sort((a, b) => (+getComputedStyle(a).zIndex || 0) - (+getComputedStyle(b).zIndex || 0))) {
      const r = e.getBoundingClientRect(), k = e.cloneNode(true), hou = document.createElement('div'); hou.append(k); streep(e, k, e.id === 'blad' ? prive : !['balk', 'knoppen', 'bron'].includes(e.id), dek, rij);
      const n = hou.firstElementChild; if (!n) continue; n.style.cssText += `;position:absolute!important;left:${r.left}px!important;top:${r.top}px!important;width:${r.width}px!important;height:${r.height}px!important;right:auto!important;bottom:auto!important;max-width:none!important;max-height:none!important;margin:0!important;transform:none!important`; body.append(doc.adoptNode(n));
    }
    const st = doc.createElement('style'); st.textContent = css; doc.head.append(st); const x = new XMLSerializer().serializeToString(doc.documentElement).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '');
    return alsPlaat(W, H, x, h.className.replace(/[^\w -]/g, ''), h.style.cssText.replace(/[<>&"]/g, ''));
  }
  // lukt dat niet, dan alleen de vlakken en de regels tekst, op hun plek
  function schetsBeeld(g, prive, dek) {
    for (const e of [...document.body.children].filter(e => !NOOIT.includes(e.id) && inBeeld(e))) {
      const r = e.getBoundingClientRect(); for (const q of [e, ...e.querySelectorAll('.groep,.maten,.acties > *,.k,.tip,.seg,.opt')]) { // de vlakken, van achter naar voren
        const b = q === e ? r : q.getBoundingClientRect(), c = getComputedStyle(q), h = Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top); if (h <= 0 || !b.width || /^rgba\(.*, 0\)$/.test(c.backgroundColor)) continue; g.fillStyle = c.backgroundColor; g.beginPath(); const m = [b.left, Math.max(b.top, r.top), b.width, h]; g.roundRect ? g.roundRect(...m, Math.min(30, h / 2, parseFloat(c.borderRadius) || 0)) : g.rect(...m); g.fill();
      }
      const w = document.createTreeWalker(e, 4), bereik = document.createRange(); for (let n; n = w.nextNode();) { const p = n.parentElement; if (!n.data.trim() || !p.offsetParent || p.closest('textarea,select,script,style')) continue; const dicht = !p.closest(VAST) && (e.id !== 'blad' || prive) || dek(p.closest(REGEL)?.textContent || n.data), s = getComputedStyle(p);
        bereik.selectNodeContents(n); const l = [...bereik.getClientRects()].filter(q => q.bottom > r.top && q.top < Math.min(r.bottom, innerHeight)); if (!l.length) continue; if (dicht || l.length > 1) { g.fillStyle = 'rgba(128,128,136,.42)'; l.forEach(q => g.fillRect(q.left, q.top + 3, q.width, q.height - 6)); } else { g.fillStyle = s.color; g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; g.textBaseline = 'middle'; g.fillText(n.data.trim(), l[0].left, l[0].top + l[0].height / 2, l[0].width + 4); } }
    }
  }
  async function plaatje(x, y, w, prive, dek) {
    const W = innerWidth, H = innerHeight, k = Math.max(1, Math.min(devicePixelRatio || 1, 2.5, 1600 / Math.max(W, H))), c = document.createElement('canvas'), g = c.getContext('2d'), metKaart = w.kaart || !prive && !S.volg; let echt = true;
    const kaart = metKaart ? await kaartBeeld().catch(() => null) : null, r = map.getContainer().getBoundingClientRect(); let blad = null; try { blad = await schermBeeld(prive, dek, w.rij); } catch (e) { console.warn('aanwijs', e); }
    const verf = () => { c.width = Math.round(W * k); c.height = Math.round(H * k); g.scale(k, k); g.fillStyle = kaart ? getComputedStyle(document.body).backgroundColor : document.documentElement.classList.contains('donker') ? '#3a3f4a' : '#c9ced6'; g.fillRect(0, 0, W, H); if (kaart) g.drawImage(kaart, r.left, r.top, r.width, r.height); };
    const rond = () => { if (!w.stil) for (const [d, kl] of [[9, '#fff'], [5, RED]]) { g.beginPath(); g.arc(x, y, 30, 0, 7); g.lineWidth = d; g.strokeStyle = kl; g.stroke(); } };
    try { verf(); if (!blad) throw new Error('geen blad'); g.drawImage(blad, 0, 0, W, H); rond(); return { ...await klein(c, c.width, c.height), echt, kaart: !!kaart }; } catch { echt = false; verf(); schetsBeeld(g, prive, dek); rond(); return { ...await klein(c, c.width, c.height), echt, kaart: !!kaart }; } finally { c.width = c.height = 0; if (kaart) kaart.width = 0; }
  }

  // ---------- het aanwijzen zelf. Slepen en schuiven blijven gewoon werken; alleen een tik vangen we op, ook op een knop die het niet doet
  let nu = null;
  function start(klaar) {
    nu?.stop(); const el = document.createElement('div'); el.id = 'fbbalk'; el.className = 'glas'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Aanwijzen');
    el.innerHTML = `<p role="status"></p><div><button class="k" data-w="loop"></button><button class="k" data-w="stop">Stop</button><button class="rk" data-w="plek" aria-label="Zet deze balk onderaan">${icoon('pijlneer')}</button></div>`; document.body.append(el);
    const $ = s => el.querySelector(s), aan = new AbortController(), o = { signal: aan.signal, capture: true }; let tikT = -1e4, hand = false, loop = false, tik = null, klaar_ = false, bezig = false;
    const kant = l => { el.classList.toggle('laag', l); $('[data-w=plek]').setAttribute('aria-label', l ? 'Zet deze balk bovenaan' : 'Zet deze balk onderaan'); }; // staat het blad helemaal omhoog, dan ligt de balk beter onderaan. Loop je rond, dan heb je de knoppen onderaan juist nodig
    const zet = l => { loop = nu.loop = l; document.body.classList.toggle('fbwijst', !l); $('p').textContent = l ? 'Ga naar het scherm waar het misgaat.' : 'Tik op wat niet klopt.'; $('[data-w=loop]').textContent = l ? 'Aanwijzen' : 'Eerst ergens heen'; $('[data-w=loop]').classList.toggle('hoofd', l); if (!hand) kant(!l && document.body.classList.contains('blad-hoog')); };
    const weg = () => { klaar_ = true; document.body.classList.remove('fbwijst'); el.remove(); setTimeout(() => aan.abort(), Math.max(0, tikT + 450 - performance.now())); nu = S.fbwijs = null; }; // de klik die bij je tik hoort komt nog
    const stop = () => { if (klaar_) return; weg(); klaar(null); }; nu = S.fbwijs = { stop, loop: false, weg };
    async function kies(x, y) {
      if (bezig || klaar_) return; bezig = true; $('p').textContent = 'Even een plaatje maken.'; el.classList.add('bezig'); document.body.classList.remove('fbwijst'); const id = bladOp(), blad = document.querySelector('#blad'), open = !!id && !blad.hidden, dek = geheim(), nabij = open && NABIJ.has(id) && !!S.gps, prive = open && !(/^[plq]\d+$/.test(id) || OPENBAAR.has(id) || NABIJ.has(id)) || nabij || !!S.kijkt || !document.querySelector('#zoeker').hidden;
      const stip = document.createElement('i'); stip.id = 'fbstip'; stip.style.cssText = `left:${x}px;top:${y}px`; const w = wat(x, y, prive, nabij, dek); if (!w.stil) document.body.append(stip); await wacht(30);
      let p = null; try { stip.remove(); p = await plaatje(x, y, w, prive, dek); } catch (e) { console.warn('aanwijs', e); } if (klaar_) return; weg(); klaar({ onderdeel: w.naam, blad: open ? id : null, zoeker: !document.querySelector('#zoeker').hidden, plaat: p && { b: p.b, w: p.w, h: p.h, eigen: true }, echt: p?.echt, grijs: prive, zonderKaart: !!p && !p.kaart, zonderRond: !!w.stil, volgde: !!p?.kaart && !!S.volg });
    }
    const los = e => !loop && !e.target.closest?.('#fbbalk'), slik = e => { e.preventDefault(); e.stopPropagation(); };
    addEventListener('pointerdown', e => { tik = los(e) && e.isPrimary !== false ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; }, o); addEventListener('pointercancel', () => { tik = null; }, o);
    addEventListener('pointerup', e => { const q = tik; tik = null; if (q && los(e) && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 12 && performance.now() - q.t < 900) { tikT = performance.now(); kies(q.x, q.y); } }, o);
    addEventListener('mousedown', e => { if (los(e) && e.target.closest?.('select,input,textarea,label')) slik(e); }, o); // anders springt de keuzelijst of het toetsenbord open
    addEventListener('click', e => { if (!los(e)) return; slik(e); if (!e.detail) { const r = e.target.getBoundingClientRect(); kies(r.left + r.width / 2, r.top + r.height / 2); } }, o); // detail 0: met het toetsenbord of een schermlezer
    $('[data-w=loop]').onclick = () => zet(!loop); $('[data-w=stop]').onclick = stop; $('[data-w=plek]').onclick = () => { hand = true; kant(!el.classList.contains('laag')); }; zet(false); geschiedenis(); return nu;
  }
  return { start, bezig: () => !!nu, stop: () => nu?.stop(), weg: () => nu?.weg() };
}
