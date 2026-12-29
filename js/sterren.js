// Sterren: wat jij en je groep van een piste vinden. Alleen rekenwerk, geen scherm, zodat test/sterren.test.mjs erbij kan.
// Dit blijft staan, anders dan een melding (js/sneeuw.js): die zegt hoe een piste er nu bij ligt en telt na vier uur niet meer.
// Bewaard als { sleutel van de piste: { c: 1 tot 5 of 0 = geen cijfer, r: [redenen], x: 1 = overslaan, t: wanneer } }. Een weggehaalde ster blijft staan als c 0 en x 0,
// anders zet je andere telefoon hem weer terug. De sleutel is de plek van de piste (sleutelVan in sneeuw.js), want nummers schuiven met een nieuwe kaart.
export const MIN = [['druk', 'Te druk'], ['ijzig', 'IJzig'], ['hobbelig', 'Hobbelig'], ['vlak', 'Te vlak'], ['steil', 'Te steil'], ['smal', 'Te smal']], PLUS = [['lekker', 'Loopt lekker'], ['breed', 'Lekker breed'], ['sneeuw', 'Goede sneeuw'], ['rustig', 'Rustig'], ['uitzicht', 'Mooi uitzicht'], ['lang', 'Lekker lang']];
const NAAM = Object.fromEntries([...MIN, ...PLUS]), HOEVEEL = 400;
export const redenen = c => !c ? [] : c <= 3 ? MIN : PLUS, redenTekst = r => (r || []).map(k => NAAM[k]).filter(Boolean).map(t => t.toLowerCase()).join(', ');
export const WOORD = ['', 'Nooit meer', 'Matig', 'Gaat wel', 'Goed', 'Top'];
export const cijfer = c => c.toFixed(1).replace('.', ',').replace(',0', ''), sterTekst = c => `${cijfer(c)} ${c === 1 ? 'ster' : 'sterren'}`;

// van buiten (de groep): alleen wat we kennen, in de goede vorm
export const goed = q => !!q && typeof q === 'object' && Number.isInteger(q.c) && q.c >= 0 && q.c <= 5 && typeof q.t === 'number' && Number.isFinite(q.t);
export const schoon = l => Object.fromEntries(Object.entries(l && typeof l === 'object' && !Array.isArray(l) ? l : {}).filter(([, q]) => goed(q)).map(([k, q]) => [k, { c: q.c, r: Array.isArray(q.r) ? q.r.filter(x => NAAM[x]) : [], x: q.x ? 1 : 0, t: q.t }]));
// twee lijstjes van dezelfde persoon: per piste telt wat je het laatst zei
export function voeg(a, b) {
  const u = { ...a }; for (const [k, q] of Object.entries(b || {})) if (!u[k] || q.t > u[k].t) u[k] = q;
  const l = Object.entries(u); return l.length <= HOEVEEL ? u : Object.fromEntries(l.sort((p, q) => q[1].t - p[1].t).slice(0, HOEVEEL));
}
// een tik: wat verandert er. Nog eens op dezelfde ster haalt hem weg; een reden aan de andere kant van de schaal vervalt
export const metCijfer = (q, n, t) => { const c = q?.c === n ? 0 : n; return { c, r: (q?.r || []).filter(k => redenen(c).some(x => x[0] === k)), x: c > 3 ? 0 : q?.x ? 1 : 0, t }; };
export const metReden = (q, k, t) => ({ c: q?.c || 0, r: q?.r?.includes(k) ? q.r.filter(x => x !== k) : [...(q?.r || []), k], x: q?.x ? 1 : 0, t });
export const metOver = (q, t) => ({ c: q?.c || 0, r: q?.r || [], x: q?.x ? 0 : 1, t });

// alles over een piste bij elkaar. mij = jouw ster, ander = [{ naam, c, r, x }]. Overslaan zonder cijfer telt in het gemiddelde als een ster. Null = niemand zei iets
const telt = q => q && (q.c || q.x), punt = q => q.c || 1;
export function oordeel(mij, ander = []) {
  const l = ander.filter(telt), m = telt(mij) ? mij : null; if (!m && !l.length) return null; const alles = [...(m ? [m] : []), ...l];
  return { c: alles.reduce((a, q) => a + punt(q), 0) / alles.length, n: alles.length, mij: m, ander: l, x: !!m?.x };
}
// Hoeveel seconden een meter over deze piste extra telt voor de route. Jouw cijfer gaat voor, zonder jouw cijfer telt het gemiddelde van je groep.
// Overslaan doe je alleen voor jezelf: vier seconden per meter, dus een halve kilometer is ruim een half uur omrijden waard. Is er geen andere weg, dan gaat de route er toch over
export const extra = o => !o ? 0 : o.x ? 4 : (o.mij?.c || (o.mij ? 1 : o.c)) <= 1.5 ? .3 : (o.mij?.c || o.c) <= 2.5 ? .15 : 0;
// voor Zoek een piste: hoeveel punten erbij of eraf en wat we erover zeggen
export function voorWens(o) {
  if (!o) return null; if (o.x) return { x: true }; const c = o.mij?.c || o.c, wie = o.mij?.c ? 'van jou' : o.n > 1 ? 'gemiddeld van je groep' : `van ${o.ander[0].naam}`, r = redenTekst(o.mij?.c ? o.mij.r : o.ander[0].r);
  return { punten: (c - 3) * 9, soort: c >= 3.5 ? 'goed' : c <= 2.5 ? 'mis' : null, tekst: `${sterTekst(c)} ${wie}${r ? ` (${r})` : ''}` };
}
// een regel met wie wat vond: jij eerst
export const wieWat = o => [...(o.mij ? [{ ...o.mij, naam: 'jij' }] : []), ...o.ander].map(q => `${q.naam} ${q.c || 'overslaan'}${q.c && q.x ? ', overslaan' : ''}`).join(' · ');
// de lijst: beste of slechtste eerst. l = [{ id, o }]
export function volgorde(l, soort) {
  if (soort === 'over') return l.filter(q => q.o.x).sort((a, b) => b.o.mij.t - a.o.mij.t); const op = soort === 'best' ? 1 : -1;
  return l.filter(q => op > 0 ? q.o.c >= 3 : q.o.c < 3).sort((a, b) => op * (b.o.c - a.o.c) || b.o.n - a.o.n);
}
