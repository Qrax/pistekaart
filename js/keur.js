// Wat van buiten je telefoon komt (de kopie uit je account, een reservekopie) past hier in de vorm die de app verwacht, of het doet niet mee.
// Wie jullie groepscode heeft kan iets in een kopie zetten, dus dit is de deur: hierna mogen nummers, dagen en soorten zo in de pagina. Vrije tekst (TEKST) gaat op het scherm altijd door esc().
const TEKST = new Set(['n', 'naam', 'waar', 'wat', 'red', 'zegt', 'begin']), DAG = /^20\d\d-\d\d-\d\d$/, PLAN = /^[a-z0-9]{8,24}$/, SLEUTEL = /^[\w.:,+>-]{1,60}$/, WOORD = /^(?:[\p{L}\p{N} .,:+>_-]|(?<=\p{L})['’](?=\p{L})){0,80}$/u /* een apostrof mag alleen midden in een woord: Saint-Jean-d'Aulps */, SLUG = /^[a-z0-9-]{2,30}$/, PISTE = /^-?\d{1,3}\.\d{4},-?\d{1,2}\.\d{4}>-?\d{1,3}\.\d{4},-?\d{1,2}\.\d{4}$/, REDEN = /^[a-z]{3,12}$/;
const past = (r, t) => typeof t === 'string' && r.test(t); // test() leest undefined als het woord undefined
const ding = v => !!v && typeof v === 'object' && !Array.isArray(v), num = (v, lo = -1e15, hi = 1e15) => typeof v === 'number' && v >= lo && v <= hi, nr = v => Number.isInteger(v) && v >= 0 && v < 1e6;
const plek = l => Array.isArray(l) && l.length >= 2 && num(l[0], -180, 180) && num(l[1], -90, 90) && l.slice(2).every(h => h === null || num(h, -500, 9000));
// alles erin nalopen: alleen getallen, ja en nee, woorden zonder leestekens, en tekst waar tekst hoort. undefined = weg
function schoon(v, tekst = false, diep = 0) {
  if (v === null || typeof v === 'boolean') return v; if (typeof v === 'number') return Number.isFinite(v) ? v : undefined; if (typeof v === 'string') return tekst ? v.slice(0, 600) : WOORD.test(v) ? v : undefined;
  if (typeof v !== 'object' || diep > 9) return undefined; if (Array.isArray(v)) return v.slice(0, 20000).map(x => schoon(x, tekst, diep + 1) ?? null);
  return Object.fromEntries(Object.entries(v).slice(0, 20000).filter(([k]) => SLEUTEL.test(k) && k !== '__proto__').map(([k, x]) => [k, schoon(x, tekst || TEKST.has(k), diep + 1)]).filter(x => x[1] !== undefined));
}
const lijst = f => v => Array.isArray(v) ? v.filter(f) : undefined, perDag = f => v => ding(v) ? Object.fromEntries(Object.entries(v).filter(([d, x]) => DAG.test(d) && f(x))) : undefined, los = v => ding(v) ? v : undefined;
const soort = t => ['p', 'l', 'lb', 'q', 'x'].includes(t), fav = f => ding(f) && soort(f.t) && nr(f.id) && typeof (f.n ?? '') === 'string', stop = s => ding(s) && num(s.pauze ?? 0, 0, 1440) && (s.thuis ? true : plek(s.ll) && soort(s.t) && (s.id == null || nr(s.id)) && typeof (s.n ?? '') === 'string');
const CIJFERS = ['n', 'af', 'liften', 'daal', 'm', 'top', 'sec', 'hoog', 'lang', 'val'], som = d => ding(d) && num(d.daal) && CIJFERS.every(k => d[k] == null || num(d[k])) && ['p', 'tp', 'w'].every(k => d[k] == null || Array.isArray(d[k]) && d[k].every(x => k === 'p' ? nr(x) : x === null || num(x))) && (d.g == null || past(SLUG, d.g));
const VELD = {
  gereden: lijst(nr), favoriet: lijst(f => fav(f) && plek(f.ll)), recent: lijst(fav), punten: lijst(p => ding(p) && typeof p.naam === 'string' && plek(p.ll)), thuis: v => ding(v) && plek(v.ll) ? v : undefined,
  dagsom: perDag(som), daggebied: perDag(g => past(SLUG, g)), dagook: perDag(l => Array.isArray(l) && l.length < 9 && l.every(g => past(SLUG, g))), lifttijd: perDag(l => Array.isArray(l) && l.length <= 2 && l.every(x => num(x, 0, 1440))), dagbron: perDag(ding), vallen: perDag(ding), weg: v => ding(v) ? Object.fromEntries(Object.entries(v).filter(x => num(x[1]))) : undefined,
  plannen: lijst(p => ding(p) && past(PLAN, p.id) && past(DAG, p.dag) && typeof p.naam === 'string' && num(p.start, 0, 1440) && num(p.max, 0, 3) && Array.isArray(p.stops) && p.stops.length < 40 && p.stops.every(stop)),
  route: v => { if (!ding(v)) return undefined; const { van, naar, ...r } = v; return { ...r, ...(ding(van) && (plek(van.ll) || van.t === 'gps' && van.ll == null /* je eigen plek, nog zonder gps */) ? { van } : {}), ...(ding(naar) && plek(naar.ll) ? { naar } : {}) }; }, filter: los, valkeuze: los, letters: v => ['auto', 'gewoon', 'groot', 'extra'].includes(v) ? v : undefined,
  sterren: v => ding(v) ? Object.fromEntries(Object.entries(v).filter(([k, q]) => PISTE.test(k) && ding(q) && [0, 1, 2, 3, 4, 5].includes(q.c) && num(q.t, 0, Date.now() + 864e5) && Array.isArray(q.r) && q.r.every(r => past(REDEN, r))).map(([k, q]) => [k, { c: q.c, r: q.r.slice(0, 6), x: q.x ? 1 : 0, t: q.t }])) : undefined,
  dagnotitie: v => ding(v) ? Object.fromEntries(Object.entries(v).filter(([d, t]) => DAG.test(d) && typeof t === 'string').map(([d, t]) => [d, t.slice(0, 2000)])) : undefined,
};
export const keur = (n, v) => { const f = Object.hasOwn(VELD, n) && VELD[n]; if (!f) return undefined; return n === 'dagnotitie' ? f(v) : f(schoon(v)); };
