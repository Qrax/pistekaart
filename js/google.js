// Inloggen met Google zonder hun script: heen naar accounts.google.com en terug op google.html met een token achter de #. De server controleert het.
// Google weigert inloggen in een app-venster. De Android-app opent daarom de gewone browser en komt terug met een app-link.
import { APP, SITE, GOOGLE_ID, GOOGLE_AUTH } from './config.js';
import { bewaar, haal } from './hulp.js';
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), gok = n => hex(crypto.getRandomValues(new Uint8Array(n)));
export const kan = !!GOOGLE_ID && (APP || location.origin + '/' === SITE || location.hostname === '127.0.0.1');
// doel: 'in' = inloggen, 'koppel' = aan de naam hangen die je nu hebt
export async function begin(doel) {
  const geheim = gok(32), staat = (APP ? 'a' : 'w') + gok(16), nonce = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(geheim))); bewaar('google', { geheim, staat, doel, t: Date.now() });
  location.href = GOOGLE_AUTH + '?' + new URLSearchParams({ client_id: GOOGLE_ID, response_type: 'id_token', scope: 'openid email', redirect_uri: (APP ? SITE : location.origin + '/') + 'google.html', nonce, state: staat, prompt: 'select_account', hl: 'nl' });
}
// het antwoord: null als deze link er niet over gaat
export function antwoord(h) {
  if (!/^#(?:[a-z_]+=[^&]*&)*(id_token|error)=/.test(h)) return null; const p = new URLSearchParams(h.slice(1)), w = haal('google', null);
  if (!w || w.staat !== p.get('state') || Date.now() - w.t > 1800e3) return { fout: 'Deze login begon ergens anders of te lang geleden. Probeer het hier nog eens.' };
  bewaar('google', null); if (!p.get('id_token')) return { fout: p.get('error') === 'access_denied' ? 'Niet ingelogd met Google.' : 'Inloggen met Google lukte niet. Probeer het nog eens.' }; return { doel: w.doel, token: p.get('id_token'), geheim: w.geheim };
}
