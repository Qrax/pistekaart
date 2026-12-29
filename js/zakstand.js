// Mijn dag in de browser. De browser stopt met gps zodra het scherm uitgaat of de kaart uit beeld is, dus daar hoort bij: het scherm aanhouden,
// zeggen hoeveel minuten er gemist zijn, en de zakstand: een zwart scherm dat niet op aanraken reageert, zodat de telefoon met het scherm aan in je zak kan.
// In de Android-app is dit er niet: die meet zelf door met het scherm uit.
import { klok } from './hulp.js';

export const STIL = 90; // seconden zonder meting voor het telt als gemist. De kaart vraagt na 45 seconden stilte opnieuw om je plek (gpsWek), dus stilstaan alleen is geen gat
export const VAST = 1500, RUIM = 70; // zo lang vasthouden (ms), en zoveel punten mag je vinger intussen schuiven

// wanneer er geen meting binnenkwam, en of de kaart toen uit beeld was. Tijden in milliseconden
export class Gaten {
  constructor(t) { this.laatst = t; this.lijst = []; this.weg = []; this.sinds = null; }
  meting(t) { if (t <= this.laatst) return; if (t - this.laatst > STIL * 1000) this.lijst.push([this.laatst, t]); this.laatst = t; }
  beeld(uit, t) { if (uit) this.sinds ??= t; else if (this.sinds != null) { this.weg.push([this.sinds, t]); this.sinds = null; } }
  stop(t) { this.eind = t; }
  // minuten tussen twee momenten: totaal, gemist, en hoeveel daarvan met de kaart uit beeld. Het gat dat nu nog open staat telt mee
  tussen(van, tot) {
    tot = Math.min(tot, this.eind ?? tot); const l = tot - this.laatst > STIL * 1000 ? [...this.lijst, [this.laatst, tot]] : this.lijst, w = this.sinds == null ? this.weg : [...this.weg, [this.sinds, tot]];
    const deel = ([a, b], c, d) => Math.max(0, Math.min(b, d, tot) - Math.max(a, c, van)), min = ms => Math.round(ms / 60000), som = (q, f) => q.reduce((n, x) => n + f(x), 0);
    return { duur: min(Math.max(0, tot - van)), gemist: min(som(l, g => deel(g, -Infinity, Infinity))), weg: min(som(l, g => som(w, u => deel(g, ...u)))) };
  }
}
export const minuten = n => n === 1 ? '1 minuut' : n < 60 ? `${n} minuten` : `${Math.floor(n / 60)} uur${n % 60 ? ` en ${minuten(n % 60)}` : ''}`;
const waarom = ({ gemist, weg }) => weg && weg >= gemist - 1 /* na terugkomst duurt het even voor er weer gps is */ ? 'Het scherm was toen uit, of de kaart was uit beeld.' : weg ? 'Een deel daarvan was de kaart uit beeld, de rest van de tijd kwam er geen gps binnen.' : 'Er kwam toen geen gps binnen.';
export const gemistTekst = s => s.gemist ? `Mijn dag miste ${minuten(s.gemist)}. ${waarom(s)}` : '';
export const rapport = (s, gestopt) => (gestopt ? `Mijn dag is gestopt om ${gestopt}. ` : '') + (gemistTekst(s) || (s.duur ? `Niets gemist: Mijn dag liep ${minuten(s.duur)} door.` : gestopt ? '' : 'Mijn dag loopt door.'));

// ontgrendelen: een vinger, op de knop, lang genoeg en op zijn plek. Een tweede vinger (of je been door de stof) breekt het af
export class Houd {
  constructor() { this.vingers = new Set(); this.nr = null; this.t = null; }
  neer(nr, x, y, t, knop, eerste = true) { if (eerste) this.vingers.clear(); /* de telefoon vergat een vinger los te melden: anders kom je er nooit meer uit */ this.vingers.add(nr); this.t = null; if (knop && this.vingers.size === 1) Object.assign(this, { nr, x, y, t }); }
  schuif(nr, x, y) { if (nr === this.nr && Math.hypot(x - this.x, y - this.y) > RUIM) this.t = null; }
  los(nr) { this.vingers.delete(nr); if (nr === this.nr) this.t = null; }
  deel(t) { return this.t == null ? 0 : Math.min(1, (t - this.t) / VAST); }
}

// voor iOS 18.4 zegt een kaart op het beginscherm dat het scherm aanblijft, en gaat het toch uit (WebKit-bug 254545). In Safari zelf werkt het wel
export function oudeIphone(ua, los) { const m = /iPhone OS (\d+)_(\d+)/.exec(ua); return !!los && !!m && +m[1] * 100 + +m[2] < 1804; }

const UA = () => navigator.userAgent, ANDROID = () => /Android/.test(UA());
const REDEN = { kanniet: 'Deze browser kan het scherm niet vanzelf aanhouden.', magniet: 'Je telefoon houdt het scherm nu niet vanzelf aan.', weg: 'Je telefoon houdt het scherm niet meer vanzelf aan.', oud: 'Met deze versie van iOS kan een kaart op je beginscherm het scherm niet aanhouden.' };
export const schermTekst = (stand, ua) => REDEN[stand] ? `${REDEN[stand]} Gaat het uit, dan stopt de meting.${/iPhone/.test(ua) ? ' Zet bij Instellingen, Beeldscherm en helderheid, Automatisch slot op Nooit.' : /Android/.test(ua) ? ' De Android-app meet wel door met het scherm uit.' : ''}` : '';
export const uitleg = ua => `In de browser meet Mijn dag alleen met het scherm aan en de kaart in beeld; met de zakstand kan dat in je zak. Telefoon liever op slot? ${/Android/.test(ua) ? 'Gebruik de Android-app, of neem' : 'Neem'} je dag op met Slopes en lees hem hier later in.`;

// houdt het scherm aan zolang nodig() waar is, en zegt eerlijk of dat lukt: 'aan', 'kanniet', 'magniet', 'weg' of 'oud'
export function maakWakker({ nodig, bij }) {
  let slot = null, bezig = null, laatst = 0; const W = { stand: null, vraag, los };
  const zet = s => { if (W.stand === s) return; W.stand = s; bij(s); };
  async function doe() {
    laatst = Date.now(); if (!navigator.wakeLock) return zet('kanniet');
    try {
      const s = await navigator.wakeLock.request('screen'); if (!nodig()) { s.release(); return zet(null); }
      slot = s; s.addEventListener('release', () => { // de telefoon laat hem los: altijd als de kaart uit beeld gaat, soms ook zomaar
        if (slot !== s) return; slot = null; if (!nodig() || document.hidden) return; zet('weg'); if (Date.now() - laatst > 5000) vraag(); });
      zet(oudeIphone(UA(), navigator.standalone) ? 'oud' : 'aan');
    } catch { if (!document.hidden) zet(W.stand === 'weg' ? 'weg' : 'magniet'); }
  }
  function vraag() { if (!nodig() || document.hidden || slot && !slot.released) return Promise.resolve(); return bezig ||= doe().finally(() => { bezig = null; }); }
  function los() { const s = slot; slot = null; s?.release?.(); W.stand = null; }
  return W;
}

export function maakZak({ $, map, wakker, loopt, gaten, gpsT, naUit, melding }) {
  const Z = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'zakstand', hidden: true })), houd = new Houd(); let aan = false, sinds = 0, gestopt = null, klokje = null, dooft = null, meldt = null, nog = null, thema = '', vol = false;
  Z.setAttribute('role', 'dialog'); Z.setAttribute('aria-modal', 'true'); Z.setAttribute('aria-label', 'Zakstand');
  Z.innerHTML = `<div class="zaktijd"><b class="cijfer"></b><span></span><p class="fout" role="status"></p></div><div class="zakopen"><p>Stop hem zo in je zak. Zet hem niet op slot, want dan stopt de meting.</p><button aria-label="Houd vast om te ontgrendelen"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="36"/><circle class="r" cx="40" cy="40" r="36" pathLength="100"/></svg></button><span>Houd vast om te ontgrendelen</span></div>`;
  const knop = $('button', Z), [uur, zin, fout] = ['b', '.zaktijd span', '.fout'].map(q => $(q, Z)), schrijf = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  function toon() {
    if (!aan) return; const nu = Date.now(); if (!loopt() && !gestopt) gestopt = klok(new Date());
    schrijf(uur, klok(new Date(nu))); schrijf(zin, gestopt ? `Mijn dag is gestopt om ${gestopt}` : nu - Math.max(gpsT(), sinds) > 60000 ? 'Mijn dag loopt, maar wacht op gps' : 'Mijn dag loopt');
    const g = gaten()?.tussen(sinds, nu).gemist; schrijf(fout, gestopt ? '' : [wakker.stand && wakker.stand !== 'aan' && 'Het scherm blijft niet vanzelf aan. Gaat het uit, dan stopt de meting.', g && `${minuten(g)} gemist`].filter(Boolean).join(' '));
  }
  // na een tik staat de uitleg er even helderder bij, met de knop. Daarna alleen heel zwak de tijd
  function tik(ms = 6000) { if (!aan) return; toon(); Z.classList.add('helder'); clearTimeout(dooft); dooft = setTimeout(() => { if (houd.t == null) Z.classList.remove('helder'); else tik(3000); }, ms); }
  function teken() { knop.classList.toggle('vast', houd.t != null); clearTimeout(meldt); if (houd.t != null) meldt = setTimeout(() => { if (houd.deel(performance.now()) >= 1) uit(); }, VAST + 20); }
  const stop = e => { if (e.cancelable) e.preventDefault(); e.stopPropagation(); };
  // de eerste tik maakt alleen wakker: iets dat toevallig op de plek van de knop drukt opent zo niets
  Z.addEventListener('pointerdown', e => { stop(e); houd.neer(e.pointerId, e.clientX, e.clientY, performance.now(), Z.classList.contains('helder') && !!e.target.closest('button'), e.isPrimary); teken(); tik(); });
  Z.addEventListener('pointermove', e => { const had = houd.t; houd.schuif(e.pointerId, e.clientX, e.clientY); if (had !== houd.t) teken(); });
  for (const n of ['pointerup', 'pointercancel']) Z.addEventListener(n, e => { stop(e); houd.los(e.pointerId); teken(); if (loopt() && wakker.stand !== 'aan') wakker.vraag().then(toon); }); // een iPhone geeft het scherm na een herstart pas vrij na een tik
  for (const n of ['touchstart', 'touchmove', 'touchend', 'click', 'contextmenu', 'wheel', 'gesturestart']) Z.addEventListener(n, stop, { passive: false });
  knop.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; stop(e); if (e.repeat) return; houd.neer('toets', 0, 0, performance.now(), Z.classList.contains('helder')); teken(); tik(); });
  knop.addEventListener('keyup', e => { stop(e); houd.los('toets'); teken(); }); knop.addEventListener('blur', () => { houd.los('toets'); teken(); });
  document.addEventListener('visibilitychange', () => { if (!aan) return; houd.neer('weg', 0, 0, 0, false); houd.los('weg'); teken(); if (!document.hidden) tik(10000); });

  function in_() {
    if (aan || !loopt()) return; aan = true; sinds = Date.now(); gestopt = null; nog = null; wakker.vraag().then(toon);
    // de kaart tekent niets zolang hij onzichtbaar is; wat er intussen verandert staat er na het ontgrendelen in een keer
    map.stop(); map.triggerRepaint = () => {}; document.documentElement.classList.add('zak'); const m = $('meta[name=theme-color]'); thema = m?.content; if (m) m.content = '#000000';
    if (ANDROID() && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => { vol = true; if (!aan) uitVol(); }, () => {}); // dan is ook de adresbalk weg
    Z.hidden = false; knop.focus({ preventScroll: true }); tik(10000); klokje = setInterval(() => { toon(); if (loopt() && wakker.stand !== 'aan' && !(++tel % 6)) wakker.vraag(); }, 5000);
  }
  let tel = 0; const uitVol = () => { if (vol && document.fullscreenElement) document.exitFullscreen().catch(() => {}); vol = false; };
  function uit() {
    if (!aan) return; toon(); aan = false; clearInterval(klokje); clearTimeout(dooft); clearTimeout(meldt); houd.los(houd.nr); knop.classList.remove('vast'); Z.classList.remove('helder'); Z.hidden = true; navigator.vibrate?.(40);
    document.documentElement.classList.remove('zak'); const m = $('meta[name=theme-color]'); if (m) m.content = thema; uitVol(); delete map.triggerRepaint; map.triggerRepaint(); naUit();
    melding(rapport(gaten()?.tussen(sinds, Date.now()) || { duur: 0, gemist: 0, weg: 0 }, gestopt), null, null, 9000); if (nog) { const n = nog; setTimeout(() => melding(...n), 9200); }
  }
  return { aan: () => aan, tik: () => tik(), toon, uit, bewaar: a => { nog = a; }, DOE: { zak: in_ } }; // bewaar: een melding die kwam terwijl niemand keek, voor daarna
}
