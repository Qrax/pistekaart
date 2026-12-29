// De officiele stand: open of dicht, lifttijden, sneeuw. Werkt met de laatst bekende stand als er geen net is.
import { STAND } from './config.js';
import { bewaar, haal, dag, nuSec } from './hulp.js';
import { GB } from './gebied.js';
import { adres, zetOm } from './odh.js';

const min = t => t ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : null;

// sneeuw en lawinegevaar van de stations; dezelfde plek staat soms onder twee stations
export function sneeuwPlekken(d) {
  const uit = [], gezien = new Set(); for (const v of Object.values(d?.s || {})) for (const w of v.w || []) { const k = w.zone + w.hoogte; if (!(w.sneeuw && w.sneeuw !== '0 cm') && !(w.lawine && +w.lawine) || gezien.has(k)) continue; gezien.add(k); uit.push({ ...w, station: v.n.split(' - ')[0], t: v.t }); } return uit;
}
export const plekNaam = w => /ch[aâ]tel - s(omm|t)/i.test(w.zone) ? (/sommet/i.test(w.zone) ? 'Châtel, boven' : 'Châtel, dorp') : w.zone === 'Sommet du domaine' ? 'Avoriaz, boven' : /^haut/i.test(w.zone) ? w.station + ', boven' : /^bas/i.test(w.zone) ? w.station + ', dorp' : w.zone;
// het hoogste cijfer dat een station meldt, met de zin die er altijd bij hoort; null = niemand meldt iets
export function lawine(zones) {
  const n = Math.max(0, ...zones.map(w => +w.lawine || 0)); if (!n) return null; const l = zones.filter(w => +w.lawine === n).slice(0, 2);
  return { n, zin: `Lawinegevaar ${n} van 5 (${['', 'gering', 'matig', 'aanzienlijk', 'groot', 'zeer groot'][n]}) bij ${l.map(plekNaam).join(' en ')}. Dat gaat over buiten de pistes; blijf daar weg zonder kennis en spullen.` };
}

export class Stand {
  constructor(koppeling) { this.kop = koppeling; this.data = null; this.fout = null; this.p = new Map(); this.l = new Map(); this.zet(haal('stand', null)); }

  zet(d) {
    if (!d || !d.s) return false; for (const v of Object.values(d.s)) for (const i of v.i) for (const k of [5, 6]) if (i[k] && !/^\d\d:\d\d$/.test(i[k])) i[k] = null; // een tijd is uu:mm of niets
    this.data = d; this.p.clear(); this.l.clear();
    for (const [st, v] of Object.entries(d.s)) for (const i of v.i) {
      const [key, naam, kleur, soort, s, van, tot] = i, k = this.kop[key];
      if (!k) continue;
      for (const id of k.p || []) { if (!this.p.has(id)) this.p.set(id, []); this.p.get(id).push({ naam, s, t: v.t, st }); }
      for (const id of k.l || []) this.l.set(id, { s, van: min(van), tot: min(tot), t: v.t, st, naam });
    }
    // de laatste dag dat het gebied draaide: wat was er toen open
    this.dp = new Map(); this.dl = new Map(); const was = new Set(d.d?.k || []);
    if (was.size) for (const v of Object.values(d.s)) for (const i of v.i) {
      const k = this.kop[i[0]]; if (!k) continue;
      for (const id of k.p || []) { if (!this.dp.has(id)) this.dp.set(id, []); this.dp.get(id).push(was.has(i[0])); }
      for (const id of k.l || []) this.dl.set(id, was.has(i[0]));
    }
    return true;
  }
  get draaidag() { return this.dl?.size ? this.data.d.dag : null; }
  dagPiste(id) { const l = this.dp.get(id); return !l ? null : l.every(Boolean) ? 'o' : l.some(Boolean) ? 'm' : 'd'; }
  dagLift(id) { const w = this.dl.get(id); if (w == null) return null; const l = this.l.get(id); return { ...l, s: w ? 'o' : 'd' }; }

  async ververs() {
    for (const u of GB.stand?.odh ? [adres()] : GB.stand ? STAND : []) { // zonder live stand voor dit gebied blijft alles onbekend
      try {
        const c = new AbortController(), tm = setTimeout(() => c.abort(), 12000);
        const r = await fetch(u + (u.includes('?') ? '&' : '?') + 'n=' + Math.floor(Date.now() / 60000), { cache: 'no-store', referrerPolicy: 'no-referrer', signal: c.signal });
        clearTimeout(tm);
        if (!r.ok) throw new Error('antwoord ' + r.status);
        let d = await r.json(); if (GB.stand.odh) { d = zetOm(d, this.kop); if (!d) throw new Error('leeg antwoord'); }
        if (!this.data || d.t >= this.data.t) { if (!this.zet(d)) throw new Error('leeg antwoord'); bewaar('stand', d); }
        this.fout = null; this.gecheckt = Date.now(); return true;
      } catch (e) { this.fout = e.name === 'AbortError' ? 'geen antwoord' : e.message; }
    }
    return false;
  }

  // telt een regel uit de stand als open? laat = na sluitingstijd of voor openingstijd: dan geldt de laatste skidag. Van verbindingen bewaart de stand dat niet
  isOpen(i, laat) { return laat && i[3] !== 'v' ? this.data.d.k.includes(i[0]) : i[4] === 'o'; }
  tel(soort, laat) { const l = Object.values(this.data.s).flatMap(v => v.i).filter(i => i[3] === soort); return [l.filter(i => this.isOpen(i, laat)).length, l.length]; } // [open, alles]

  get tijd() { return this.data ? new Date(this.data.t) : null; }
  get vanVandaag() { // per seconde onthouden: de routeplanner vraagt dit duizenden keren
    const n = Math.floor(Date.now() / 1000), v = this.vv; if (v && v.n === n && v.d === this.data) return v.uit;
    const uit = !!this.data && dag(new Date(this.data.t)) === dag(new Date()); this.vv = { n, d: this.data, uit }; return uit;
  }
  get leeftijd() { return this.data ? (Date.now() - new Date(this.data.t)) / 60000 : Infinity; }

  // een bron die per dag zegt wat open is: buiten de lifttijden is dat dicht, en telt het als wat er vandaag open was
  get nacht() { if (!this.data?.dagstand) return false; const n = nuSec(); return n < 8.5 * 3600 || n >= 17 * 3600; }

  // 'o' open, 'd' dicht, 'm' deels open, null onbekend. Een stand van een andere dag telt niet.
  piste(id) {
    const l = this.p.get(id); if (!l || !this.vanVandaag) return null; if (this.nacht) return 'd';
    const o = l.filter(x => x.s === 'o').length;
    return o === l.length ? 'o' : o === 0 ? 'd' : 'm';
  }
  pisteDelen(id) { return this.p.get(id) || []; }

  lift(id) {
    const l = this.l.get(id); if (!l) return null;
    if (!this.vanVandaag) return { ...l, s: null, oud: true };
    if (this.nacht) return { ...l, s: 'd', reden: null }; const n = nuSec() / 60;
    let s = l.s, reden = null;
    if (s === 'o' && l.tot != null && n > l.tot) { s = 'd'; reden = 'na'; }
    if (s === 'o' && l.van != null && n < l.van) { reden = 'voor'; }
    return { ...l, s, reden };
  }
}
