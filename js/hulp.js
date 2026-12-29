import { sleutel } from './gebied.js';
export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
const nf = new Intl.NumberFormat('nl-NL');
export const getal = n => nf.format(Math.round(n));
export const meters = m => m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1).replace('.', ',') + ' km' : getal(m < 100 ? m : Math.round(m / 10) * 10) + ' m';
export const duur = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' u ' + String(m % 60).padStart(2, '0'); };
const TZ = 'Europe/Paris';
// een DateTimeFormat maken is duur (0,1 ms en meer) en dit wordt per lift en piste gevraagd: dus een keer maken en bewaren
const vormen = new Map(), vorm = (taal, o) => { const k = taal + JSON.stringify(o); let f = vormen.get(k); if (!f) vormen.set(k, f = new Intl.DateTimeFormat(taal, { timeZone: TZ, ...o })); return f; };
const UREN = { hour: '2-digit', minute: '2-digit', second: '2-digit' };
const deel = (d, o) => vorm('nl-NL', o).format(d);
export const klok = d => deel(d, { hour: '2-digit', minute: '2-digit' });
export const dag = d => vorm('en-CA', {}).format(d);
export const datum = d => deel(d, { weekday: 'long', day: 'numeric', month: 'long' });
export const nuSec = (d = new Date()) => { const [h, m, s] = vorm('en-GB', UREN).format(d).split(':').map(Number); return h * 3600 + m * 60 + s; };
// hoeveel seconden de klok in het skigebied voorloopt op UTC. Alle gebieden, ook Sella Ronda, hebben dezelfde klok als Parijs
export const zone = s => { const v = nuSec(new Date(s * 1000)) - (s % 86400 + 86400) % 86400; return Math.round(((v + 129600) % 86400 - 43200) / 900) * 900; };
export const minNaarTijd = m => { m = Math.round(m); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
export const bewaar = (k, v, gebied) => { let ok = true; try { localStorage.setItem(sleutel(k, gebied), JSON.stringify(v)); } catch { ok = false; globalThis.dispatchEvent?.(new CustomEvent('pkvol', { detail: k })); } globalThis.dispatchEvent?.(new CustomEvent('pkbewaar', { detail: k })); return ok; };
export const haal = (k, d, gebied) => { try { const v = localStorage.getItem(sleutel(k, gebied)); if (v == null) return d; const w = JSON.parse(v); return d && typeof d === 'object' && (!w || typeof w !== 'object' || Array.isArray(w) !== Array.isArray(d)) ? d : w; /* een beschadigd veld telt als leeg, anders start de kaart niet */ } catch { return d; } };
// waarom er niet met nu gerekend wordt terwijl er wel een stand van vandaag is
export const stilTekst = () => { const n = nuSec(); return n >= 8.5 * 3600 && n < 10 * 3600 ? 'De liften gaan nu een voor een open.' : 'De liften staan nu stil.'; };
// weercode van het weerbericht: [icoon, naam]
export const WC = c => c === 0 ? ['zon', 'Zon'] : c <= 2 ? ['zonwolk', 'Half bewolkt'] : c === 3 ? ['wolk', 'Bewolkt'] : c <= 48 ? ['mist', 'Mist'] : c <= 67 || (c >= 80 && c <= 82) ? ['regen', 'Regen'] : c <= 77 || c === 85 || c === 86 ? ['vlok', 'Sneeuw'] : ['regen', 'Onweer'];
export const KLEUR = { groen: '#1f9d4d', blauw: '#0a6ae0', rood: '#e02432', zwart: '#1c1c1e', vrij: '#e07800', geen: '#7a8597' };
export const BUSKLEUR = '#007c89'; // blauwgroen: geen pistekleur, niet het paars van je spoor en niet het geel van de route
export const KLEURNAAM = { groen: 'Groen', blauw: 'Blauw', rood: 'Rood', zwart: 'Zwart', vrij: 'Freeride', geen: 'Verbinding' };
// de hoofdlijn van een piste van boven naar beneden, als losse stukken; oudere kaartgegevens hebben alleen `pad` of `w`
export const hoofdlijn = (pd, p) => p.lijn ? p.lijn.map(([i, a, b]) => pd.wegen[i].c.slice(a, b + 1)) : (p.pad || p.w).map(i => pd.wegen[i].c);
export const ROND_THUIS = 250; // meter rond Thuis die niet op een gedeeld beeld komt
// tekst over meer regels, hoogstens max; past(s) zegt of een regel past, en wat niet past eindigt op puntjes
export function regels(s, past, max) {
  const uit = []; let r = '';
  for (let w of s.trim().split(/\s+/).filter(Boolean)) {
    if (past(r ? r + ' ' + w : w)) { r = r ? r + ' ' + w : w; continue; } if (r) uit.push(r);
    while (w.length > 1 && !past(w)) { let n = w.length - 1; while (n > 1 && !past(w.slice(0, n))) n--; uit.push(w.slice(0, n)); w = w.slice(n); } r = w; // een woord dat zelf te lang is
  }
  if (r) uit.push(r); if (uit.length <= max) return uit; let l = uit[max - 1]; while (l.length > 1 && !past(l + '…')) l = l.slice(0, -1); return [...uit.slice(0, max - 1), l.trimEnd() + '…'];
}
