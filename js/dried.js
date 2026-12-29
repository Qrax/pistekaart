// 3D blijft aan tot je hem zelf uitzet, ook als je de kaart opnieuw opent. F.d3 is je keuze en staat bij de andere instellingen (pk.filter)
export const HOOG = 1.2, KANTEL = 62, PLAT = 20; // zoveel hoger tekent hij de bergen, zo schuin kijk je, en daaronder lijkt de kaart plat

export function maakDrieD({ map, F, knop, haal, bewaar, leesbaar, bezet = () => false, melding = () => {} }) {
  let klok = 0, kijkt = false, weg = null;
  const staat = () => !!map.getTerrain(), teken = () => knop.setAttribute('aria-pressed', String(!!F.d3 && staat()));
  const goed = () => { if (haal('d3t', 0)) bewaar('d3t', 0); };
  const hoek = () => { const h = haal('zicht', {}).h; return h >= PLAT ? h : KANTEL; };
  // ging hij plat terwijl hij aan staat, dan alsnog schuin. Beweegt de kaart net naar een plek of route, dan pas daarna: anders komt hij daar niet aan
  const kantel = ms => {
    if (!F.d3 || !staat() || bezet() || map.getPitch() >= PLAT) return; if (weg) { map.off('moveend', weg); weg = null; }
    if (map.isMoving()) { weg = () => { map.off('moveend', weg); weg = null; kantel(600); }; return map.on('moveend', weg); }
    if (ms) map.easeTo({ pitch: hoek(), duration: ms }); else map.jumpTo({ pitch: hoek() });
  };
  const op = () => { clearTimeout(klok); klok = 0; if (!staat()) map.setTerrain({ source: 'terrein', exaggeration: HOOG }); teken(); };
  const zet = aan => {
    F.d3 = aan; bewaar('filter', F); goed();
    if (aan) { op(); map.easeTo({ pitch: hoek(), duration: 900 }); } else { map.easeTo({ pitch: 0, duration: 600 }); clearTimeout(klok); klok = setTimeout(() => { klok = 0; if (!F.d3) { map.setTerrain(null); teken(); } }, 620); knop.setAttribute('aria-pressed', 'false'); }
  };
  // de knop. Staat 3D aan maar heb je de kaart met twee vingers plat gelegd, dan zet hij hem weer schuin
  const tik = () => zet(!F.d3 || !staat() || map.getPitch() < PLAT);
  // staan de hoogtes niet op de telefoon en is er geen internet, dan blijft de kaart plat zonder iets te zeggen; app.js probeert het zo weer
  async function probeer(ms = 600, lees = leesbaar('terrein')) {
    if (!F.d3 || staat() || kijkt || bezet()) return; kijkt = true; const t = Date.now(), ok = await Promise.resolve(lees).catch(() => false); kijkt = false;
    if (ok && F.d3 && !staat() && !bezet()) { op(); kantel(ms || (Date.now() - t > 400 ? 600 : 0)); }
  }
  // een telefoon die op 3D vastloopt mag niet elke keer bij het openen vastlopen: na twee keer op rij gaat hij uit. Netjes sluiten telt niet mee
  async function start(lees, begin = null) {
    teken(); if (!F.d3) return; const n = haal('d3t', 0); if (n > 1) { F.d3 = false; bewaar('filter', F); goed(); await begin; /* pas als de kaart in beeld staat, anders lees je het niet */ return melding('3D staat uit. De kaart liep er twee keer op vast.'); }
    bewaar('d3t', n + 1);
    globalThis.addEventListener?.('pagehide', goed); globalThis.document?.addEventListener('visibilitychange', () => document.hidden && goed());
    await probeer(0, lees); map.once('idle', goed); setTimeout(goed, 8000);
  }
  map.on('webglcontextrestored', () => { if (F.d3 && !staat() && !klok) { op(); kantel(0); } teken(); }); // de telefoon gooide de kaart weg in de achtergrond
  return { start, probeer: () => F.d3 && !staat() && probeer(), DOE: { '3d': tik } };
}
