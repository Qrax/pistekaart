// Groepen: zelf een groep maken, uitnodigen met link en QR-code, beheren, wisselen en inloggen met Google. De gewone groepspagina staat in samen.js.
import { $, esc, haal } from './hulp.js';
import { icoon } from './iconen.js';
import { BASIS, MAKEN } from './config.js';
import { qrSvg } from './qr.js';
import * as groep from './groep.js';
import * as google from './google.js';
const { G } = groep;

export function maakGroepen(x, y) { // y: wat samen.js deelt: avatar, toonGroep, toonNamen, welkom, binnen
  const { toon, tabAan, melding, vraag, seg, leegte, S } = x; let bezig = false;
  const vaknaam = (k, i) => `<span class="bord vk" style="--k:${k}">${icoon(i)}</span>`, rij = (doe, k, i, b, u, naam = '') => `<button class="rij pijl" data-do="${doe}">${vaknaam(k, i)}<span class="m"><b>${naam || esc(b)}</b><small>${esc(u)}</small></span></button>`;
  const gknop = (doel, t) => google.kan ? `<button class="k google" data-do="google:${doel}"><img src="iconen/google.png" alt="" width="21" height="21">${t}</button>` : '';
  const mis = (e, anders) => melding(e?.code === 429 ? 'Dat was te vaak achter elkaar. Probeer het later nog eens.' : e?.code >= 400 && e.code < 500 && e.message ? e.message[0].toUpperCase() + e.message.slice(1) + '.' : anders || 'Geen verbinding. Probeer het zo nog eens.');
  const een = async f => { if (bezig) return; bezig = true; try { await f(); } finally { bezig = false; } };
  const andere = () => { const l = groep.anders(); return l.length ? `<h3 class="kopje">${G.sleutel ? 'Je andere groepen' : 'Je groepen'}</h3><div class="groep">${l.map(g => rij('groepwissel:' + g.ik.id, '#5e5ce6', 'groep', g.groep?.naam || 'Groep', 'Je bent daar ' + g.ik.naam)).join('')}</div>` : ''; };

  // nog niet in een groep
  function buiten() {
    toon(`<h2>Groep</h2>${G.eruit ? `<div class="groep rust">Je zit niet meer in ${esc(G.eruit)}. De groep is gewist, of je bent eruit gehaald. Alles op deze telefoon staat er nog.</div>` : leegte('groep', 'Samen op de piste', 'Zie waar iedereen is, maak samen een dagplan en vergelijk jullie dag. Alleen jullie groep kan erin.').replace('class="leegte"', 'class="leegte smal"')}
      <div class="kn">${window.DEMO_CODE ? '<button class="k hoofd" data-do="demogroep">Doe mee met de demogroep</button>' : ''}${MAKEN ? `<button class="k${window.DEMO_CODE ? '' : ' hoofd'}" data-do="groepnieuw">Maak een groep</button>` : ''}<button class="k${MAKEN ? '' : ' hoofd'}" data-do="groepcode">Ik heb een code</button>${gknop('in', 'Inloggen met Google')}</div><p class="bij na mid">Kreeg je een link? Tik daarop, dan ben je er zo.</p>${andere()}
      <p class="bij na mid"><a href="privacy.html" target="_blank" rel="noopener">Wat we bewaren</a></p>`, { id: 'groep' });
  }
  // formulier voor een nieuwe groep of een nieuwe naam
  const bordKeus = () => seg([['nieuwbord:0', 'Ski', !S.nieuwBord], ['nieuwbord:1', 'Snowboard', !!S.nieuwBord]]);
  const veld = (id, t, max, w = '', plek = '') => `<label><span>${t}</span><input id="${id}" maxlength="${max}" value="${esc(w)}" placeholder="${plek}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"></label>`;
  function form(id, kop, uitleg, velden, knop, f) {
    toon(`<h2>${kop}</h2><p class="bij na0">${uitleg}</p><form class="invul" id="${id}"><div class="groep">${velden}</div><div class="groep pad" id="nieuwbord">${bordKeus()}</div><div class="kn"><button class="k hoofd">${knop}</button></div></form>`, { id, vol: true });
    const fo = $('#' + id); fo.onsubmit = e => { e.preventDefault(); const leeg = [...fo.querySelectorAll('input')].find(i => !i.value.trim()); if (leeg) return leeg.focus(); een(async () => { const k = $('.hoofd', fo); k.disabled = true; try { await f(); } catch (e2) { mis(e2); } k.disabled = false; }); }; setTimeout(() => $('input', fo)?.focus({ preventScroll: true }), 350);
  }
  function nieuw() {
    S.nieuwBord = G.ik ? !!G.ik.bord : !!haal('route', {}).bord; form('groepmaak', 'Nieuwe groep', 'Daarna krijg je een link om rond te sturen.', veld('ngroep', 'Naam van de groep', 30, '', 'Bijvoorbeeld Wintersport') + veld('nnaam', 'Je voornaam', 20, G.ik?.naam || ''), 'Maak de groep', async () => { await groep.maak($('#ngroep').value, { naam: $('#nnaam').value, bord: !!S.nieuwBord }); S.netGemaakt = true; y.welkom(null, true); });
  }
  function nieuweNaam() {
    S.nieuwBord = !!haal('route', {}).bord; form('groepnaam', 'Hoe heet je?', 'Zo ziet de groep je op de kaart.', veld('nnaam', 'Je voornaam', 20), 'Doe mee', async () => { const k = await groep.login(S.inlog, { naam: $('#nnaam').value, bord: !!S.nieuwBord }); y.welkom(k, true); });
  }
  const linkVan = () => `${BASIS.replace(/index\.html$/, '')}#groep=${G.code}`;
  function nodig() {
    if (!G.code) return melding('Vraag de link aan iemand anders in de groep.'); tabAan('kaart');
    toon(`<h2>Nodig iemand uit</h2><p class="bij na0">Laat deze code scannen met de camera, of stuur de link.</p><div class="groep qrvak">${qrSvg(linkVan(), 'QR-code met de link van je groep')}<b class="cijfer">${G.code.replace(/^(....)(....)$/, '$1 $2')}</b><small>${esc(G.groep?.naam || 'Jullie groep')}</small></div>
      <div class="kn"><button class="k hoofd" data-do="stuurlink">${icoon('deel')}Stuur de link</button><button class="k" data-do="groep">Klaar</button></div><p class="bij na">Wie de link heeft kan in de groep. Stuur hem dus alleen naar mensen die mee zijn.</p>`, { id: 'groepnodig', vol: true });
  }
  function beheer() {
    const l = (G.stand?.leden || []).filter(m => m.id !== G.ik.id); tabAan('kaart');
    toon(`<h2>Groep beheren</h2><p class="bij na0">${esc(G.groep?.naam || '')}</p>${l.length ? `<div class="groep">${l.map(m => `<div class="rij stil">${y.avatar(m)}<span class="m"><b>${esc(m.naam)}</b><small>${m.bord ? 'Snowboard' : 'Ski'}</small></span><button class="weghaal" data-do="lidweg:${m.id}">Haal weg</button></div>`).join('')}</div>` : '<p class="bij na">Je bent nog alleen. Nodig eerst iemand uit.</p>'}
      <div class="kn"><button class="k" data-do="groep">Klaar</button><button class="k stop" data-do="groepweg">Wis de hele groep</button></div><p class="bij na">${G.groep?.google ? 'Je beheert deze groep op elke telefoon waarop je met Google inlogt.' : 'Alleen deze telefoon kan de groep beheren.' + (google.kan ? ' Koppel Google, dan kan het ook vanaf een nieuwe telefoon.' : '')}</p>`, { id: 'groepbeheer', vol: true });
  }
  // extra regels onderaan de groepspagina
  function onder() {
    const g = G.groep || {}; return `${g.baas ? `<div class="groep">${rij('groepbeheer', '#8e8e93', 'groep', 'Groep beheren', 'Iemand weghalen of de groep wissen')}</div>` : ''}${google.kan ? `<h3 class="kopje">Google</h3>${g.google ? '<p class="bij na0">Gekoppeld. Op een nieuwe telefoon log je in met Google en heb je alles terug. Niemand anders kan jouw naam kiezen.</p><div class="kn"><button class="k" data-do="googlelos">Ontkoppel Google</button></div>' : `<p class="bij na0">Hoeft niet. Koppel je Google, dan heb je op een nieuwe telefoon alles terug en kan niemand anders jouw naam kiezen.</p><div class="kn">${gknop('koppel', 'Doorgaan met Google')}</div>`}` : ''}${andere()}<div class="kn"><button class="k" data-do="groepnieuw">Maak nog een groep</button></div>`;
  }
  async function terug(a) { // terug van Google
    if (a.fout) return melding(a.fout, undefined, undefined, 8000); melding('Even kijken bij Google.', undefined, undefined, 12000);
    try {
      if (a.doel === 'koppel') { await groep.googleKoppel(a.token, a.geheim); melding('Google is gekoppeld.'); return y.toonGroep(); }
      const k = await groep.googleIn(a.token, a.geheim); if (!k) { melding('Dit Google-account zit nog in geen groep. Maak er een, of open de link van je groep en koppel daar Google.', undefined, undefined, 12000); return G.sleutel ? y.toonGroep() : buiten(); }
      const n = 1 + groep.anders().length; melding(n > 1 ? `Welkom terug. Je zit in ${n} groepen.` : 'Welkom terug.'); y.welkom(k, false, true);
    } catch (e) { mis(e); if (G.sleutel) y.toonGroep(); else buiten(); }
  }
  const DOE = {
    groepnieuw: nieuw, groepikniet: nieuweNaam, nieuwbord: v => { S.nieuwBord = v === '1'; $('#nieuwbord').innerHTML = bordKeus(); }, nodiguit: nodig, stuurlink: () => x.deel(`Doe mee op de pistekaart. Tik op de link en kies je naam:\n${linkVan()}`), groepbeheer: beheer,
    groepwissel: id => een(async () => { const t = setTimeout(() => melding('Even wisselen van groep.', undefined, undefined, 12000), 900); try { await groep.wissel(+id); y.knop(); x.S.gps && groep.plek(x.S.gps, x.S.binnen, true); } catch (e) { mis(e); } finally { clearTimeout(t); } y.toonGroep(); }),
    lidweg: async id => { const m = G.stand?.leden.find(q => q.id === +id); if (!m || !await vraag(`${m.naam} weghalen?`, 'Plannen en dagtotalen van diegene verdwijnen uit de groep. De oude link werkt daarna niet meer; je krijgt een nieuwe.', { ok: 'Haal weg', gevaar: true })) return; een(async () => { try { await groep.lidWeg(+id); melding(`${m.naam} is uit de groep.`, 'Nieuwe link', nodig, 9000); beheer(); } catch (e) { mis(e); } }); },
    groepweg: async () => { if (!await vraag('Hele groep wissen?', 'Plekken, plannen en dagtotalen van iedereen in deze groep verdwijnen. Dit kan niet terug.', { ok: 'Wis', gevaar: true })) return; een(async () => { try { await groep.groepWeg(); melding('De groep is gewist.'); y.toonGroep(); } catch (e) { mis(e); } }); },
    google: doel => { if (!navigator.onLine) return melding('Daar is internet voor nodig.'); google.begin(doel); }, googlelos: async () => { if (!await vraag('Google ontkoppelen?', 'Op een nieuwe telefoon log je dan weer in met de link van de groep.', { ok: 'Ontkoppel' })) return; try { await groep.googleLos(); } catch (e) { mis(e); } y.toonGroep(true); },
  };
  return { DOE, buiten, onder, terug, antwoord: google.antwoord, kan: google.kan, nodig };
}
