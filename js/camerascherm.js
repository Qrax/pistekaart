// Het scherm "Foto's van je camera": rechtstreeks koppelen in de Android-app (GoPro, Insta360, Theta), en anders de korte weg via de app van de camera.
import { esc, klok, haal, bewaar } from './hulp.js';
import { APP } from './config.js';
import { leesPunten } from './dag.js';
import { haalVandaag, CameraFout, HOOGST } from './camera.js';

// welke camera's rechtstreeks kunnen staat in de documentatie van de makers, nagekeken op 29 december 2026
const SOORT = {
  gopro: { naam: 'GoPro', kleur: '#0a84ff', welke: 'HERO9 en nieuwer, of MAX 2', app: 'Quik', stappen: ['Zet je GoPro aan en hou hem bij je telefoon.', 'Eerste keer? Kies op de camera <b>Connections</b>, dan <b>Connect Device</b> en <b>Quik App</b>.', 'Tik hieronder op Koppel en zeg ja als Android iets vraagt.'], via: ['Open Quik en verbind je camera.', 'Kies je foto\'s en tik op <b>Download</b>. Zet ze dan met het pijltje en <b>Save to phone</b> in je galerij.'] },
  insta360: { naam: 'Insta360', kleur: '#e8590c', welke: 'ONE X, ONE R, ONE RS en de X-serie', app: 'Insta360', wifi: true, stappen: ['Zet je camera aan. Bij de instellingen staat onder <b>Wi-Fi Settings</b> het wachtwoord van zijn wifi.', 'Typ dat hieronder en tik op Koppel.', 'Android laat je camera zien. Tik hem aan.'], via: ['Open de Insta360-app en verbind je camera.', 'Exporteer je foto\'s naar je telefoon.'] },
  theta: { naam: 'Ricoh Theta', kleur: '#1f9d4d', welke: 'V, Z1, X, SC2 en A1', app: 'Theta', wifi: true, stappen: ['Zet je Theta aan en zet zijn wifi aan.', 'Typ het wachtwoord van zijn wifi. Bij oudere camera\'s zijn dat de 8 cijfers van het serienummer onderop, nieuwere laten het op hun scherm zien.', 'Tik op Koppel. Android laat je camera zien, tik hem aan.'], via: ['Open de app van Ricoh en verbind je camera.', 'Zet je foto\'s over naar je telefoon.'] },
  dji: { naam: 'DJI', kleur: '#33425c', welke: 'Osmo 360 en Osmo Action', app: 'DJI Mimo', via: ['Open DJI Mimo en verbind je camera.', 'Open <b>Album</b>, kies je foto\'s met <b>Select</b> en download ze.'] },
  ander: { naam: 'Een andere camera', kleur: '#8e8e93', welke: 'Alles met een eigen app of een geheugenkaart', app: 'de app van de camera', via: ['Zet je foto\'s met de app van je camera op je telefoon.'] },
};
const MIS = { // reden: [kop, uitleg, knop, wat de knop doet]
  oud: ['Hiervoor is Android 10 nodig', 'Je telefoon heeft een oudere Android. Via de app van je camera lukt het wel.'], geenbt: ['Geen bluetooth', 'Zonder bluetooth kan je telefoon geen GoPro vinden.'],
  recht: ['Dat mocht niet van Android', 'Om je camera te vinden heeft de kaart toestemming nodig. Hij gebruikt die alleen als jij op Koppel tikt.', 'Open instellingen', 'app'], btuit: ['Bluetooth staat uit', 'Zet bluetooth aan en probeer het opnieuw.', 'Open bluetooth', 'bt'], wifiuit: ['Wifi staat uit', 'Je camera praat via zijn eigen wifi met je telefoon. Mobiel internet blijft gewoon werken.', 'Zet wifi aan', 'wifi'], plekuit: ['Locatie staat uit', 'Op deze telefoon vindt bluetooth alleen iets als locatie aanstaat.', 'Zet locatie aan', 'plek'],
  nietgevonden: ['Geen GoPro gevonden', 'Staat hij aan en ligt hij dichtbij? Is het de eerste keer, zet hem dan in de koppelstand. Sluit ook Quik even af.'], koppelstand: ['Koppelen ging niet door', 'Kies op de camera Connections, dan Connect Device en Quik App. Zeg daarna ja op je telefoon.'],
  bluetooth: ['De verbinding viel weg', 'Hou je camera dichtbij en probeer het opnieuw. Helpt dat niet, zet hem dan uit en weer aan.'], camera: ['Je camera deed niet mee', 'Is hij aan het filmen? Stop dat even en probeer het opnieuw.'], traag: ['Het duurde te lang', 'Hou je camera dichtbij en probeer het opnieuw.'],
  wifi: ['Geen verbinding met de camera', 'Zeg ja als Android vraagt of de kaart verbinding mag maken. Klopt het wachtwoord, en is de camera nog wakker?'], wachtwoord: ['Dat wachtwoord klopt niet', 'Het heeft minstens 8 tekens. Kijk op je camera.'], weg: ['De camera is weg', 'De verbinding viel weg. Wat er al binnen was blijft staan. Probeer het nog een keer.'], lijst: ['Geen lijst gekregen', 'Je camera gaf geen antwoord op de vraag wat erop staat. Zet hem uit en weer aan.'],
};

// x.fotos(): wat het fotodeel van de kaart kan, of niets: { neemFotos(bestanden), kies(), toon(), leesFoto, gpsUitGpmf }
// Een voorbeeld gaat erin als een gewoon jpg-bestand met het moment als datum. In `weet` staat wat de camera erbij vertelde; dat gaat voor wat er in het bestandje zelf staat.
const bestand = ({ blob, ...f }) => Object.assign(new File([blob], f.naam.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg', lastModified: f.u * 1000 }), { weet: { ...f, t: 'zone' } });
export function maakCamera(x) {
  const { toon, melding, icoon, tip, tabAan, spoorTekst, bladOp } = x, brug = APP && window.PistekaartApp?.cameraKan ? window.PistekaartApp : null, kan = brug ? brug.cameraKan() : 'nee';
  let nu = null, bezig = 0, urls = []; const elders = () => !/^camera/.test(bladOp() || ''); // je keek intussen ergens anders: dan niet weer in beeld springen
  const recht = k => !!SOORT[k].stappen && (kan === 'ja' || kan === 'geenbt' && k !== 'gopro');
  const vk = (k, i = 'camera') => `<span class="bord vk" style="--k:${SOORT[k].kleur}">${icoon(i)}</span>`, stap = l => `<ol class="hoe los">${l.map(s => `<li>${s}</li>`).join('')}</ol>`, knop = (t, doe, hoofd) => `<button class="k ${hoofd ? 'hoofd' : ''}" data-do="${doe}">${t}</button>`;
  const teken = (id, h, vol) => { const oud = urls.filter(u => !h.includes(u)); urls = urls.filter(u => h.includes(u)); setTimeout(() => oud.forEach(u => URL.revokeObjectURL(u)), 3000); tabAan('dag'); toon(h, { id, vol }); }, uitleg = 'Je krijgt kleine voorbeelden met tijd en plek. De grote bestanden blijven op je camera.';

  function toonCamera() {
    breek(); teken('camera', `<h2>Foto's van je camera</h2><p class="bij na0">${kan === 'ja' || kan === 'geenbt' ? 'Haal de foto\'s en filmpjes van vandaag op. ' + uitleg : 'Zet je foto\'s op de kaart, op de piste waar je ze maakte. Kies je camera.'}</p>
      <div class="groep">${Object.entries(SOORT).map(([k, s]) => `<button class="rij pijl" data-do="camera1:${k}">${vk(k)}<span class="m"><b>${s.naam}</b><small>${s.welke}</small></span></button>`).join('')}</div>`, true);
  }
  function via(k, eerst) { // de weg die altijd werkt
    const s = SOORT[k], f = x.fotos(); return `${eerst ? '' : `<h3 class="kopje">Of via ${s.app}</h3>`}${stap([...s.via, 'Tik hieronder op Kies foto\'s en kies ze uit je galerij.'])}<div class="kn">${knop('Kies foto\'s', 'camerakies', eerst)}</div>${f?.delen && APP ? '<p class="bij na">Je kunt ze ook vanuit je galerij met Pistekaart delen.</p>' : ''}`;
  }
  function toonSoort(k, fout) {
    if (!SOORT[k]) return; breek(); const s = SOORT[k], r = recht(k), f = fout && MIS[fout], bewaard = s.wifi && brug?.cameraWeet?.(k);
    teken('camera-' + k, `<h2>${f ? f[0] : s.naam}</h2><p class="bij na0">${f ? f[1] : r ? uitleg : k === 'ander' ? 'Kies je foto\'s uit je galerij, dan zet de kaart ze op hun plek.' : s.stappen && kan !== 'geenbt' ? `Rechtstreeks koppelen kan ${kan === 'oud' ? 'vanaf Android 10' : APP ? 'pas in de nieuwste versie van de app' : 'alleen in de Android-app'}. Zo komen je foto's ook op de kaart.` : `${s.naam} geeft foto's alleen aan zijn eigen app. Zo komen ze toch op de kaart.`}</p>
      ${f?.[2] ? `<div class="kn">${knop(f[2], 'camerainstel:' + f[3], true)}</div>` : ''}
      ${r ? `${f?.[2] ? '' : stap(s.stappen)}${s.wifi ? `<label class="groep pad cwacht"><span>Wachtwoord van de camera</span><input id="camwacht" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="63" placeholder="${bewaard ? 'Bewaard van de vorige keer' : 'Staat op je camera'}"></label>` : ''}<div class="kn">${knop(f ? 'Probeer opnieuw' : 'Koppel', 'camerakoppel:' + k, !f?.[2])}</div><p class="bij na">Mobiel internet en Mijn dag lopen door. Zit je op een andere wifi, dan gaat die er zolang af.</p>` : ''}
      ${via(k, !r)}`, true);
  }

  // ---------- koppelen
  function koppel(k) {
    if (!recht(k)) return toonSoort(k); const w = document.querySelector('#camwacht')?.value.trim() || ''; if (SOORT[k].wifi && w.length < 8 && !(w === '' && brug.cameraWeet?.(k))) return toonSoort(k, 'wachtwoord');
    nu = { k, ik: ++bezig, naam: SOORT[k].naam }; toonBezig('Even wachten', k === 'gopro' ? 'Android kan om toestemming vragen.' : 'Android zoekt je camera.'); if (k === 'gopro') brug.cameraZoek(); else brug.camera360(k, w);
  }
  function toonBezig(kop, sub, deel) {
    if (elders()) return;
    const e = document.querySelector('#cambezig'); if (e && bladOp() === 'camerabezig') { e.querySelector('b').textContent = kop; e.querySelector('span').textContent = sub; const i = e.querySelector('i'); i.hidden = deel == null; i.style.setProperty('--d', deel || 0); return; }
    teken('camerabezig', `<h2>${esc(nu.naam)}</h2><div class="leegte" id="cambezig" role="status">${icoon('camera')}<b>${esc(kop)}</b><span>${esc(sub)}</span><i class="cambalk" ${deel == null ? 'hidden' : ''} style="--d:${deel || 0}"></i></div><div class="kn">${knop('Stop', 'camerastop')}</div>`);
  }
  const breek = () => { if (!nu) return; nu = null; bezig++; brug?.cameraStop(); };
  window.appCamera = (fase, wat) => {
    if (!nu) { if (fase === 'klaar') brug?.cameraStop(); return; } if (fase === 'zoek') return toonBezig('Camera zoeken', 'Leg je GoPro aan bij je telefoon.');
    if (fase === 'koppel' || fase === 'verbind') { nu.naam = wat || nu.naam; return toonBezig(fase === 'koppel' ? 'Koppelen' : 'Verbinden', fase === 'koppel' ? `Zeg ja als Android vraagt om ${nu.naam} te koppelen.` : nu.naam); }
    if (fase === 'wifi') return toonBezig('Naar de wifi van je camera', 'Zeg ja als Android het vraagt.'); if (fase === 'klaar') return haalOp(); if (nu.haalt && (fase === 'dicht' || fase === 'mis')) return; // dat merkt haalOp zelf, en die houdt wat er al is
    if (fase === 'kies') return teken('camerakeus', `<h2>Welke is van jou?</h2><p class="bij na0">Er liggen er meer in de buurt.</p><div class="groep">${wat.map(([a, n, b]) => `<button class="rij pijl" data-do="cameranr:${esc(a)}">${vk('gopro')}<span class="m"><b>${esc(n)}</b>${b ? '<small>Al gekoppeld</small>' : ''}</span></button>`).join('')}</div>`);
    if (fase === 'mis') { const k = nu.k; nu = null; bezig++; mislukt(k, MIS[wat] ? wat : 'bluetooth'); }
  };
  const mislukt = (k, wat) => elders() ? melding(MIS[wat][0] + '.', 'Bekijk', () => toonSoort(k, wat)) : toonSoort(k, wat);
  async function haalOp() {
    const n = nu, ik = n.ik, f = x.fotos() || {}, sleutel = n.k === 'gopro' ? n.naam : n.k, alles = haal('camera', {}), binnen = []; n.haalt = true; toonBezig('Kijken wat er vandaag bij kwam', n.naam);
    const vandaag = leesPunten(spoorTekst()).map(p => p[0]); let r, fout = null;
    try {
      r = await haalVandaag({ soort: n.k, naam: n.naam, haal: p => fetch('camera/' + p, { cache: 'no-store' }), geheugen: n.opnieuw ? { ...alles[sleutel], gehad: {} } : alles[sleutel], spoor: vandaag, lees: f, stop: () => ik !== bezig, zeg: z => { if (ik !== bezig) return; if (z.laatst) binnen.push(z.laatst); if (z.fase === 'haal' && z.van) toonBezig('Voorbeelden ophalen', `${z.n} van de ${z.van}`, z.n / z.van); } });
    } catch (e) { if (!(e instanceof CameraFout)) console.error(e); fout = e.soort || 'lijst'; }
    if (ik !== bezig) return; brug.cameraStop(); nu = null; bezig++; // meteen loslaten: dat spaart de batterij van je telefoon en van de camera
    if (fout && !binnen.length) return mislukt(n.k, MIS[fout] ? fout : 'weg'); const l = r ? r.fotos : [...new Map(binnen.map(b => [b.naam, b])).values()].sort((a, b) => a.u - b.u);
    let gezet = null; if (l.length && f.neemFotos) try { gezet = await f.neemFotos(l.map(bestand)) || false; if (gezet.vol && !gezet.nieuw?.length) gezet = false; } catch (e) { console.error(e); gezet = false; }
    if (r && gezet) bewaar('camera', { ...alles, [sleutel]: r.geheugen }); else if (r?.klok?.ok) bewaar('camera', { ...alles, [sleutel]: { ...r.geheugen, gehad: alles[sleutel]?.gehad || {} } });
    if (ik !== bezig - 1) return; // intussen alweer aan het koppelen
    if (elders()) return melding(l.length ? `${l.length} ${l.length === 1 ? 'opname' : 'opnames'} van je camera binnen.${r?.klok ? ` De klok van je camera liep ${tijd(r.klok.af)} ${r.klok.af > 0 ? 'voor' : 'achter'}, dat is rechtgezet.` : ''}` : 'Er stond niets nieuws op je camera.', l.length ? 'Bekijk' : null, () => toonUitslag(n, l, r, fout, gezet)); toonUitslag(n, l, r, fout, gezet);
  }
  const tijd = s => { const m = Math.round(Math.abs(s) / 60), u = Math.floor(m / 60), d = Math.floor(u / 24); return d ? `${d} ${d === 1 ? 'dag' : 'dagen'}` : m < 1 ? `${Math.abs(s)} seconden` : [u && `${u} uur`, m % 60 && `${m % 60} min`].filter(Boolean).join(' en '); };
  function toonUitslag(n, l, r, fout, gezet) {
    const fo = l.filter(f => f.soort === 'foto').length, fi = l.length - fo, kop = [fo && `${fo} ${fo === 1 ? 'foto' : 'foto\'s'}`, fi && `${fi} ${fi === 1 ? 'filmpje' : 'filmpjes'}`].filter(Boolean).join(' en '), k = r?.klok, f = x.fotos();
    teken('camerauit', `<h2>${kop ? kop + ' binnen' : r?.al ? 'Je hebt alles al' : 'Vandaag nog niets'}</h2><p class="bij na0">${kop ? gezet === false ? 'Bewaren op je telefoon lukte niet. Is er nog ruimte?' : gezet ? 'Ze staan op de kaart waar je ze maakte, als Mijn dag toen liep of als de camera gps had.' : `Van ${esc(n.naam)}.` : r?.al ? `Er kwam niets nieuws bij op ${esc(n.naam)}.` : `Op ${esc(n.naam)} staat nog niets van vandaag.`}</p>
      ${fout ? tip('De verbinding viel halverwege weg. Haal de rest zo nog een keer op.') : ''}${k ? tip(`De klok van je camera liep ${tijd(k.af)} ${k.af > 0 ? 'voor' : 'achter'}. Voor deze foto's is dat al rechtgezet.${k.ok ? ' De camera zelf staat nu ook gelijk.' : ' Zet hem op je camera zelf ook goed.'}`, 'kalm', 'klok') : ''}${gezet?.zonder ? tip(`Van ${gezet.zonder} ${gezet.zonder === 1 ? 'opname' : 'opnames'} weten we de plek niet. Mijn dag liep toen niet, en de camera had geen gps.`, 'kalm', 'gps') : ''}${gezet?.vol ? tip('Niet alles paste op je telefoon.') : ''}${r?.mis ? tip(`Van ${r.mis} ${r.mis === 1 ? 'opname' : 'opnames'} gaf de camera geen voorbeeld.`, 'kalm', 'info') : ''}
      <div class="kn">${r?.meer ? knop(`Haal de volgende ${Math.min(HOOGST, r.meer)}`, 'camerakoppel:' + n.k, true) : ''}${l.length && gezet && f?.toon ? knop('Laat zien op de kaart', 'cameraopen', !r?.meer) : ''}${!l.length && r?.al ? knop('Haal alles opnieuw', 'cameraopnieuw:' + n.k) : ''}</div>
      ${l.length ? `<div class="camgrid">${l.slice(-60).reverse().map(q => { const u = URL.createObjectURL(q.blob); return `<figure><img src="${(urls.push(u), u)}" alt="${q.soort === 'film' ? 'Filmpje' : 'Foto'} van ${klok(new Date(q.u * 1000))}"><figcaption class="cijfer">${klok(new Date(q.u * 1000))}${q.rond ? ' 360' : ''}${q.soort === 'film' ? icoon('speel') : ''}</figcaption></figure>`; }).join('')}</div>` : ''}`, l.length > 3);
  }

  function kies() {
    const f = x.fotos(); if (f?.kies) return f.kies(); const i = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: 'image/*,video/*' }); i.onchange = () => { if (i.files.length) f?.neemFotos ? f.neemFotos([...i.files]) : melding('Foto\'s op de kaart zetten kan in deze versie nog niet.'); }; i.click();
  }
  return { DOE: { camera: toonCamera, camera1: k => toonSoort(k), camerakoppel: koppel, camerakies: kies, camerastop: () => { const k = nu?.k; breek(); k ? toonSoort(k) : toonCamera(); }, cameranr: (...a) => { if (nu) { toonBezig('Verbinden', ''); brug?.cameraKies(a.join(':')); } }, camerainstel: w => brug?.cameraInstel(w), cameraopnieuw: k => { koppel(k); if (nu) nu.opnieuw = true; }, cameraopen: () => x.fotos()?.toon?.() },
    rij: () => `<div class="groep"><button class="rij pijl" data-do="camera">${vk('gopro')}<span class="m"><b>Foto's van je camera</b><small>GoPro, Insta360, Ricoh Theta of DJI</small></span></button></div>` };
}
