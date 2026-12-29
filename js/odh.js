// De open stand van Dolomiti Superski, uit de Open Data Hub Zuid-Tirol (CC0). Maakt er dezelfde vorm van als onze eigen stand.json.
// De bron zegt per dag of iets open is, niet per uur, en noemt geen tijden. Bij elke lift en piste staat wanneer dat voor het laatst veranderde.
import { dag } from './hulp.js';
import { GB } from './gebied.js';

export const adres = () => `https://tourism.api.opendatahub.com/v1/ODHActivityPoi?source=${GB.stand.odh}&active=true&pagesize=2000&referer=pistekaart&fields=Id,IsOpen,LastChange`;
export function zetOm(j, kop) {
  const s = {}, open = []; let t = '';
  for (const i of j?.Items || []) {
    if (i.LastChange > t) t = i.LastChange; const key = String(i.Id).split(`:${GB.stand.odh}:`)[1], k = kop[key]; if (!k || typeof i.IsOpen !== 'boolean') continue;
    const v = s[k.r] ||= { n: GB.stand.streken[k.r] || GB.naam, i: [] }; v.i.push([key, k.n, k.k || null, k.p ? 'p' : 'l', i.IsOpen ? 'o' : 'd', null, null]); if (i.IsOpen) open.push(key);
  }
  if (!t || !Object.keys(s).length) return null; t = new Date(t).toISOString(); for (const v of Object.values(s)) v.t = t;
  return { v: 1, t, s, dagstand: true, d: { dag: dag(new Date(t)), k: open } }; // t is de laatste verandering: is die niet van vandaag, dan zegt de kaart niets over open of dicht
}
