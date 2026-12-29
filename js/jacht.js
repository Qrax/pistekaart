// Jouw pistes: wat telt als een piste, hoeveel je er al reed, welke prestaties dat oplevert en wat de groep reed.
// Alleen rekenwerk, zonder scherm, dus te testen in node. Het scherm en de kaartlaag staan in jachtscherm.js.
import { getal, meters, norm } from './hulp.js';
import { EERSTE } from './gebied.js';

export const TELT = ['groen', 'blauw', 'rood', 'zwart'], KORT = 150; // korter dan 150 meter is een stukje, geen piste
// namen van verbindingen, en van parken, crossbanen en wedstrijdpistes: die staan los van het gewone net of zijn vaak afgezet
const VERBIND = /^(?:jonction|liaison|raccordo?|collegamento|verbindung|skiweg|acces|access|sellaronda)\b/, BAAN = /\b(?:stade|(?:snow|ski|board|boarder) ?cross|snow ?park|(?:bk|pinguin|yeti|natural) park|champ de ski)\b/;
export const REGEL = `Een piste telt een keer, ook als hij uit meer delen bestaat: een deel gereden is genoeg. Pistes zonder naam, verbindingen, parken, wedstrijdbanen, freeride en stukjes onder de ${KORT} meter tellen niet mee.`;
const telt = p => p.naam && !p.weg && p.soort === 'piste' && TELT.includes(p.kleur) && !VERBIND.test(norm(p.naam)) && !BAAN.test(norm(p.naam));

/* De pistes die tellen: dezelfde naam in hetzelfde station is er een. Dezelfde naam in een ander station is een andere piste.
   { l: [{ i, id, naam, kleur, station, m, ids }], van: nummer op de kaart -> i, st: [{ naam, l, m }] }; id en kleur zijn van het langste deel */
const bewaard = new WeakMap();
export function pistesVan(pd) {
  let u = bewaard.get(pd); if (u) return u; const per = new Map(); for (const p of pd.pistes) if (telt(p)) { const k = p.station + '|' + norm(p.naam), l = per.get(k); l ? l.push(p) : per.set(k, [p]); }
  const l = [], van = new Map(), st = new Map(); for (const d of per.values()) {
    const m = d.reduce((a, p) => a + p.len, 0); if (m < KORT) continue; const p = d.reduce((a, b) => b.len > a.len ? b : a), q = { i: l.length, id: p.id, naam: p.naam, kleur: p.kleur, station: p.station, m, ids: d.map(x => x.id) };
    l.push(q); for (const id of q.ids) van.set(id, q.i); let s = st.get(p.station); if (!s) st.set(p.station, s = { naam: p.station, l: [], m: 0 }); s.l.push(q.i); s.m += m; }
  bewaard.set(pd, u = { l, van, st: [...st.values()] }); return u;
}
const naarPiste = (L, ids) => { const s = new Set(); for (const id of ids || []) { const i = L.van.get(+id); if (i != null) s.add(i); } return s; };

// hoe ver je bent: heel het gebied, per kleur en per station
export function voortgang(pd, gereden) {
  const L = pistesVan(pd), heb = naarPiste(L, gereden), tel = l => { const u = { n: 0, tot: l.length, m: 0, mTot: 0, kleur: {}, mist: [] }; for (const i of l) { const p = L.l[i], k = u.kleur[p.kleur] ||= { n: 0, tot: 0 }; k.tot++; u.mTot += p.m; if (heb.has(i)) { u.n++; k.n++; u.m += p.m; } else u.mist.push(i); } return u; };
  return { ...tel(L.l.map(p => p.i)), heb, los: [...gereden].filter(id => pd.pistes[id]?.naam && !L.van.has(+id)).length, st: L.st.map(s => ({ naam: s.naam, ...tel(s.l) })) };
}
// alle delen van pistes die je nog niet had, als nummers op de kaart: voor zoekWens en Plan mijn dag
export const mistNog = (pd, gereden) => { const L = pistesVan(pd), heb = naarPiste(L, gereden); return new Set(L.l.filter(p => !heb.has(p.i)).flatMap(p => p.ids)); };

const ZWAAR = p => TELT.indexOf(p.kleur);
/* Wat het dichtst bij klaar is: een heel station, of alle pistes van een kleur daar. max = de moeilijkste kleur die je rijdt, open(p) = false als hij dicht is.
   Een doel waarvoor je moeilijker zou moeten dan je kleur noemen we niet: dat moet niemand hier vandaan halen */
export function doelen(pd, v, { max = 3, open = () => true, aantal = 3 } = {}) {
  const L = pistesVan(pd), uit = []; for (const s of v.st) {
    if (!s.n) continue; const doel = (kleur, mist, tot) => { if (mist.length && tot >= 3 && mist.length < tot && mist.every(i => ZWAAR(L.l[i]) <= max)) uit.push({ st: s.naam, kleur, mist, tot, dicht: mist.filter(i => !open(L.l[i])).length }); };
    doel(null, s.mist, s.tot); for (const k of TELT) if (s.kleur[k] && s.kleur[k].tot < s.tot) doel(k, s.mist.filter(i => L.l[i].kleur === k), s.kleur[k].tot);
  }
  const w = d => d.mist.length + d.dicht * 2 - (d.kleur ? 0 : 1.5) - d.tot * .02, gehad = new Set(); // een heel station weegt iets zwaarder dan een kleur, en wat vandaag dicht is komt later
  return uit.sort((a, b) => w(a) - w(b)).filter(d => !gehad.has(d.st) && gehad.add(d.st)).slice(0, aantal);
}

// ---------- prestaties. Alles komt uit wat de kaart al weet: je pistes, en per dag de cijfers van Mijn dag.
// Bewust niets met snelheid, vallen, dichte pistes of buiten de piste.
const CH = ['Champéry', 'Les Crosets - Champoussin', 'Morgins', 'Torgon'];
const GEBIED = {
  [EERSTE]: { land: s => CH.includes(s) ? 'Zwitserland' : 'Frankrijk', ronde: ['De hele ronde', 'Châtel, Morgins, Les Crosets en Avoriaz op een dag', [['Châtel'], ['Morgins'], ['Les Crosets - Champoussin'], ['Avoriaz']]], naam: ['De Swiss Wall', /mur suisse/i] },
  'trois-vallees': { ronde: ['Drie valleien', 'Courchevel, Méribel en Les Menuires of Val Thorens op een dag', [['Courchevel'], ['Méribel'], ['Les Menuires', 'Val Thorens']]], naam: ['La Face', /^face$/i] },
  'sella-ronda': { ronde: ['De Sellaronda', 'Alta Badia, Arabba, Canazei en Val Gardena op een dag', [['Alta Badia'], ['Arabba'], ['Canazei - Campitello'], ['Val Gardena']]], naam: ['De Saslong', /^saslong$/i] },
};
const en = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' en ' + l.at(-1), kortNaam = s => s.split(' - ')[0], stuks = (n, een, meer) => `${getal(n)} ${n === 1 ? een : meer}`;
const dagNr = d => Math.round(Date.parse(d + 'T12:00Z') / 864e5), uurTekst = m => `${Math.floor(m / 60)}:${String(Math.round(m) % 60).padStart(2, '0')}`;
export const VROEG = 9 * 60 + 15, LAAT = 16 * 60; // eerste lift voor kwart over negen, en na vieren nog een

/* dagen: [{ dag, p, daal, m, van, tot }] van dit gebied; van en tot zijn de minuut waarop je eerste en laatste lift vertrok. Geeft per prestatie
   { k, naam, regel, nu, doel, klaar, dag: wanneer, nog: wat er nog nodig is, mist: [pistes], zwaar: moeilijkste kleur die er nog voor nodig is }.
   Op een dag telt de beste dag, en vandaag staat er apart bij zolang het nog kan */
export function prestaties(pd, gereden, dagen, { gebied = EERSTE, vandaag = '' } = {}) {
  const L = pistesVan(pd), v = voortgang(pd, gereden), X = GEBIED[gebied] || {}, uit = [], D = [...dagen].sort((a, b) => a.dag < b.dag ? -1 : 1).map(d => ({ ...d, s: naarPiste(L, d.p) }));
  { const al = new Set(); for (const d of D) { d.nieuw = [...d.s].filter(i => !al.has(i)).length; for (const i of d.s) al.add(i); } } // nieuw = nog op geen eerdere dag
  const zet = (k, naam, regel, nu, doel, nog, x = {}) => uit.push({ k, naam, regel, nu: Math.min(nu, doel), doel, klaar: nu >= doel, dag: null, nog: nu >= doel ? '' : nog, mist: [], zwaar: 0, ...x });
  // sinds wanneer: de dag waarop de teller het doel haalde, als dat uit je dagen blijkt en niet uit een vinkje
  const sinds = goed => { const s = new Set(); for (const d of D) { for (const i of d.s) s.add(i); if (goed(s)) return d.dag; } return null; };
  const verzamel = (k, naam, regel, doel) => zet(k, naam, regel, v.n, doel, `Nog ${stuks(doel - v.n, 'piste', 'pistes')}`, { dag: v.n >= doel ? sinds(s => s.size >= doel) : null });
  verzamel('tien', 'De eerste tien', '10 verschillende pistes gereden', 10); verzamel('vijftig', 'Halve honderd', '50 verschillende pistes gereden', 50); verzamel('honderd', 'De honderd', '100 verschillende pistes gereden', 100);
  verzamel('helft', 'Over de helft', `De helft van alle pistes gereden, dat zijn er ${Math.ceil(v.tot / 2)}`, Math.ceil(v.tot / 2));
  { const mis = v.st.filter(s => !s.n); zet('overal', 'Overal geweest', `Een piste gereden in alle ${v.st.length} stations`, v.st.length - mis.length, v.st.length, `Nog ${mis.length > 4 ? stuks(mis.length, 'station', 'stations') : 'een piste in ' + en(mis.map(s => kortNaam(s.naam)))}`, { dag: mis.length ? null : sinds(s => new Set([...s].map(i => L.l[i].station)).size === v.st.length) }); }
  // het station waar je het verst bent, gemeten in wat er nog ontbreekt
  const heel = (k, naam, regel, kies) => { const l = v.st.map(s => ({ s, ...kies(s) })).filter(q => q.tot >= 3).sort((a, b) => a.mist.length - b.mist.length || b.tot - a.tot), b = l.find(q => !q.mist.length) || l.find(q => q.n) || l[0]; if (!b) return;
    zet(k, naam, regel, b.n, b.tot, `Nog ${stuks(b.mist.length, 'piste', 'pistes')} in ${kortNaam(b.s.naam)}`, { waar: b.s.naam, mist: b.mist, zwaar: Math.max(0, ...b.mist.map(i => ZWAAR(L.l[i]))) }); };
  heel('groen', 'Alle groene', 'Alle groene pistes van een station gereden, waar er minstens 3 zijn', s => ({ n: s.kleur.groen?.n || 0, tot: s.kleur.groen?.tot || 0, mist: s.mist.filter(i => L.l[i].kleur === 'groen') }));
  heel('station', 'Een heel station', 'Alle pistes van een station gereden', s => s);

  /* iets wat op een dag moet: tel(d) geeft hoever die dag kwam. Haal je het niet, dan tellen we wat er op je beste dag ontbrak, en vandaag gaat voor als hij net zo ver is */
  const opDag = (k, naam, regel, doel, tel, nog, x) => { let b = null, n = 0; for (const d of D) { const q = tel(d); if (q > n || q && q === n && n < doel && d.dag === vandaag) { n = q; b = d; } if (n >= doel) break; } zet(k, naam, regel, n, doel, nog(n, b), { dag: n >= doel ? b.dag : null, best: b?.dag || null, ...x?.(b) }); };
  const K = TELT.filter(k => v.kleur[k]?.tot >= 3), KZIN = en(K), kleuren = d => K.filter(k => d && [...d.s].some(i => L.l[i].kleur === k)), stations = d => new Set(d ? [...d.s].map(i => L.l[i].station) : []);
  opDag('kleuren', 'Alle kleuren', `${KZIN[0].toUpperCase() + KZIN.slice(1)} op een dag`, K.length, d => kleuren(d).length, (n, d) => n ? `Alleen ${en(K.filter(k => !kleuren(d).includes(k)))} nog, op dezelfde dag` : 'Nog geen dag met pistes', d => ({ zwaar: Math.max(...K.map(k => kleuren(d).includes(k) ? 0 : TELT.indexOf(k))) }));
  opDag('drie', 'Drie stations', 'In drie stations een piste gereden op een dag', 3, d => stations(d).size, n => `Je beste dag telt er ${n}`);
  if (X.land) opDag('grens', 'De grens over', 'Op een dag een piste in Frankrijk en een in Zwitserland', 2, d => new Set([...stations(d)].map(X.land)).size, (n, d) => n ? `Alleen ${en(['Frankrijk', 'Zwitserland'].filter(q => ![...stations(d)].map(X.land).includes(q)))} nog, op dezelfde dag` : 'Nog geen dag met pistes');
  if (X.ronde) { const [naam, regel, st] = X.ronde, haalt = d => st.filter(l => l.some(s => stations(d).has(s))); opDag('ronde', naam, regel, st.length, d => haalt(d).length, (n, d) => n ? `Op je beste dag miste je ${en(st.filter(l => !haalt(d).includes(l)).map(l => l.map(kortNaam).join(' of ')))}` : 'Nog geen dag met pistes'); }
  opDag('vijftien', 'Vijftien op een dag', '15 verschillende pistes op een dag', 15, d => d.s.size, n => `Je beste dag telt er ${n}`);
  opDag('nieuw', 'Tien nieuwe', '10 pistes op een dag die je nog niet had', 10, d => d.nieuw, n => `Je beste dag telt er ${n}`);
  opDag('lang', 'Lange dag', '30 kilometer piste op een dag', 30000, d => d.m || 0, n => `Je beste dag was ${meters(n)}`, () => ({ eenheid: 'km' }));
  { // zeven dagen achter elkaar, steeds eindigend op een skidag
    let n = 0, b = null; for (const d of D) { const s = D.filter(q => dagNr(q.dag) <= dagNr(d.dag) && dagNr(q.dag) > dagNr(d.dag) - 7).reduce((a, q) => a + (q.daal || 0), 0); if (s > n) { n = s; b = d.dag; } if (n >= 10000) break; }
    zet('week', 'Tien kilometer omlaag', '10.000 meter omlaag in zeven dagen', n, 10000, `Nog ${getal(10000 - n)} meter omlaag`, { dag: n >= 10000 ? b : null, eenheid: 'm' }); }
  opDag('vroeg', 'Eerste lift', `Voor ${uurTekst(VROEG)} al in de lift`, 1, d => d.van != null && d.van <= VROEG ? 1 : 0, () => { const l = D.filter(d => d.van != null).map(d => d.van); return l.length ? `Je vroegste lift was om ${uurTekst(Math.min(...l))}` : 'Zet Mijn dag aan bij je eerste lift'; });
  opDag('heledag', 'Van begin tot eind', `Voor ${uurTekst(VROEG)} in je eerste lift en na ${uurTekst(LAAT)} nog in een, op een dag`, 2, d => (d.van != null && d.van <= VROEG) + (d.tot != null && d.tot >= LAAT), n => n ? 'De ene helft heb je, nu nog allebei op een dag' : 'Zet Mijn dag aan bij je eerste lift');
  zet('vijf', 'Vijf skidagen', 'Vijf dagen Mijn dag bijgehouden', D.length, 5, `Nog ${stuks(5 - D.length, 'dag', 'dagen')}`, { dag: D[4]?.dag || null });
  const een = (k, naam, regel, p) => p && zet(k, naam, regel, v.heb.has(p.i) ? 1 : 0, 1, `${p.naam} in ${kortNaam(p.station)}`, { dag: v.heb.has(p.i) ? sinds(s => s.has(p.i)) : null, mist: v.heb.has(p.i) ? [] : [p.i], zwaar: ZWAAR(p) });
  { const p = L.l.reduce((a, b) => !a || b.m > a.m ? b : a, null); een('langste', 'De langste', p && `${p.naam} gereden, met ${meters(p.m)} de langste van het gebied`, p); }
  if (X.naam) { const p = L.l.find(q => X.naam[1].test(q.naam)); een('beroemd', X.naam[0], p && `${p.naam} gereden. Alleen als hij open is en jij er klaar voor bent`, p); }
  return uit;
}
// wat bijna gehaald is: minstens halverwege, en niet iets waarvoor je moeilijker moet dan je kleur
export const bijna = (l, max = 3, aantal = 3) => l.filter(q => !q.klaar && q.doel > 1 && q.zwaar <= max && q.nu / q.doel >= .5).sort((a, b) => b.nu / b.doel - a.nu / a.doel).slice(0, aantal);

// ---------- de groep. Alleen wie zijn dagtotalen met pistes deelt, en van iedereen uit dezelfde bron: de gereden dagen, niet de vinkjes met de hand
/* dagen: [{ lid, dag, p, g }]. alles = al je eigen pistes, ook met de hand afgevinkt: wat je al had noemen we niet als iets dat je mist.
   { l: [{ lid, n, m, vandaag, heb }], samen: aantal, alleen: [pistes], zonder: [{ i, n }] van de meeste mensen naar de minste } */
export function vergelijk(pd, dagen, ik, { gebied = EERSTE, vandaag = '', alles = [] } = {}) {
  const L = pistesVan(pd), per = new Map(); for (const d of [...dagen].sort((a, b) => a.dag < b.dag ? -1 : 1)) {
    if (!Array.isArray(d.p) || (d.g || EERSTE) !== gebied) continue; let q = per.get(d.lid); if (!q) per.set(d.lid, q = { lid: d.lid, heb: new Set(), vandaag: 0 });
    for (const i of naarPiste(L, d.p)) if (!q.heb.has(i)) { q.heb.add(i); if (d.dag === vandaag) q.vandaag++; } }
  const l = [...per.values()].filter(q => q.heb.size).map(q => ({ ...q, n: q.heb.size, m: [...q.heb].reduce((a, i) => a + L.l[i].m, 0) })).sort((a, b) => b.n - a.n || b.m - a.m), tel = new Map(), mijn = per.get(ik)?.heb || new Set(), al = naarPiste(L, alles);
  const ander = l.filter(q => q.lid !== ik); for (const q of ander) for (const i of q.heb) tel.set(i, (tel.get(i) || 0) + 1); const lang = (a, b) => L.l[b].m - L.l[a].m;
  return { l, anderen: ander.length, samen: new Set(l.flatMap(q => [...q.heb])).size, tot: L.l.length, alleen: ander.length ? [...mijn].filter(i => !tel.has(i)).sort(lang) : [], zonder: [...tel].filter(([i]) => !mijn.has(i) && !al.has(i)).map(([i, n]) => ({ i, n })).sort((a, b) => b.n - a.n || lang(a.i, b.i)) };
}
