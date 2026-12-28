// De officiele stand: open of dicht, lifttijden, sneeuw. Werkt met de laatst bekende stand als er geen net is.
import { STAND } from './config.js';
import { bewaar, haal, dag, nuSec } from './hulp.js';

const min = t => t ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : null;

export class Stand {
  constructor(koppeling) { this.kop = koppeling; this.data = null; this.fout = null; this.p = new Map(); this.l = new Map(); this.zet(haal('stand', null)); }

  zet(d) {
    if (!d || !d.s) return false;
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
    for (const u of STAND) {
      try {
        const c = new AbortController(), tm = setTimeout(() => c.abort(), 12000);
        const r = await fetch(u + (u.includes('?') ? '&' : '?') + 'n=' + Math.floor(Date.now() / 60000), { cache: 'no-store', signal: c.signal });
        clearTimeout(tm);
        if (!r.ok) throw new Error('antwoord ' + r.status);
        const d = await r.json();
        if (!this.data || d.t >= this.data.t) { if (!this.zet(d)) throw new Error('leeg antwoord'); bewaar('stand', d); }
        this.fout = null; this.gecheckt = Date.now(); return true;
      } catch (e) { this.fout = e.name === 'AbortError' ? 'geen antwoord' : e.message; }
    }
    return false;
  }

  get tijd() { return this.data ? new Date(this.data.t) : null; }
  get vanVandaag() { // per seconde onthouden: de routeplanner vraagt dit duizenden keren
    const n = Math.floor(Date.now() / 1000), v = this.vv; if (v && v.n === n && v.d === this.data) return v.uit;
    const uit = !!this.data && dag(new Date(this.data.t)) === dag(new Date()); this.vv = { n, d: this.data, uit }; return uit;
  }
  get leeftijd() { return this.data ? (Date.now() - new Date(this.data.t)) / 60000 : Infinity; }

  // 'o' open, 'd' dicht, 'm' deels open, null onbekend. Een stand van een andere dag telt niet.
  piste(id) {
    const l = this.p.get(id); if (!l || !this.vanVandaag) return null;
    const o = l.filter(x => x.s === 'o').length;
    return o === l.length ? 'o' : o === 0 ? 'd' : 'm';
  }
  pisteDelen(id) { return this.p.get(id) || []; }

  lift(id) {
    const l = this.l.get(id); if (!l) return null;
    if (!this.vanVandaag) return { ...l, s: null, oud: true };
    const n = nuSec() / 60;
    let s = l.s, reden = null;
    if (s === 'o' && l.tot != null && n > l.tot) { s = 'd'; reden = 'na'; }
    if (s === 'o' && l.van != null && n < l.van) { reden = 'voor'; }
    return { ...l, s, reden };
  }
}
