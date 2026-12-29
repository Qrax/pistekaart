// Lettergrootte. Het script in index.html zet de maat voor het eerste beeld (--g); hier staat de keuze zelf, en de namen op de kaart die een beetje meegroeien.
import { bewaar, haal } from './hulp.js';

export const LETTERS = [['auto', 'Automatisch'], ['gewoon', 'Gewoon'], ['groot', 'Groot'], ['extra', 'Extra groot']];
export const letterKeuze = () => LETTERS.some(([k]) => k === haal('letters', null)) ? haal('letters', null) : 'auto';
export function kiesLetters(k) { bewaar('letters', k); window.zetLetters(k); }
export const letterRij = () => `<div class="wk twee">${LETTERS.map(([k, n]) => `<button class="opt" data-do="letters:${k}" aria-pressed="${letterKeuze() === k}">${n}</button>`).join('')}</div>`;

// namen op de kaart: hoogstens 1,2 keer zo groot, anders passen er te weinig. Zoom moet in een uitdrukking bovenaan blijven staan, dus dan gaan de uitkomsten keer f
export const keer = (m, f) => typeof m === 'number' ? +(m * f).toFixed(2) : m?.[0] === 'interpolate' ? m.map((v, i) => i > 3 && i % 2 === 0 ? keer(v, f) : v) : m;
export function volgLetters(map) {
  const was = map.letters_ = {}; let vorig = 1; // was: de maten zoals ze waren, ook voor de beelden om te delen (deeldag.js)
  const zet = () => {
    const f = Math.min(1.2, Math.max(1, +document.documentElement.style.getPropertyValue('--g') || 1)); if (f === vorig) return; vorig = f; // de kaart legt hierna alle namen opnieuw neer
    for (const l of map.getStyle().layers) if (/^n-/.test(l.id) && l.layout?.['text-size']) map.setLayoutProperty(l.id, 'text-size', keer(was[l.id] ??= l.layout['text-size'], f));
  };
  zet(); addEventListener('letters', zet);
}
