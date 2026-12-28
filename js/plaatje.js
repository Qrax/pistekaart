// Tekent de samenvatting van een skidag als plaatje om te delen. Alles gebeurt op de telefoon.
const LETTER = '-apple-system, BlinkMacSystemFont, Inter, sans-serif';
export async function dagPlaatje({ kop, onder, cijfers, delen }) { // delen: [{ c: [[lon, lat]], kleur, breed }]
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  try { await Promise.all([document.fonts.load('700 80px Inter'), document.fonts.load('500 40px Inter')]); } catch { /* dan een andere letter */ }
  let v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, '#0d1f45'); v.addColorStop(.62, '#2c66b8'); v.addColorStop(1, '#5d9be0'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  const berg = (p, k) => { g.fillStyle = k; g.beginPath(); g.moveTo(0, H); p.forEach(([x, y]) => g.lineTo(x * W, y * H)); g.lineTo(W, H); g.fill(); };
  berg([[0, .62], [.16, .5], [.3, .6], [.52, .43], [.7, .58], [.86, .49], [1, .57]], 'rgba(255,255,255,.07)'); berg([[0, .74], [.22, .62], [.42, .72], [.66, .58], [.84, .69], [1, .63]], 'rgba(255,255,255,.08)');
  const t = (s, x, y, f, k = '#fff', al = 'left') => { g.font = `${f} ${LETTER}`; g.fillStyle = k; g.textAlign = al; g.fillText(s, x, y); };
  t(kop, 72, 138, '700 76px'); t(onder, 72, 200, '500 38px', 'rgba(255,255,255,.78)');
  // de route van de dag, passend gemaakt in een vlak
  const al = delen.flatMap(d => d.c), xs = al.map(p => p[0] * .694), ys = al.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), vak = { x: 90, y: 262, w: W - 180, h: 560 }, s = Math.min(vak.w / Math.max(x1 - x0, 1e-5), vak.h / Math.max(y1 - y0, 1e-5));
  const X = p => vak.x + (vak.w - (x1 - x0) * s) / 2 + (p[0] * .694 - x0) * s, Y = p => vak.y + (vak.h - (y1 - y0) * s) / 2 + (y1 - p[1]) * s; g.lineJoin = g.lineCap = 'round';
  for (const d of delen) { if (d.c.length < 2) continue; g.beginPath(); d.c.forEach((p, i) => i ? g.lineTo(X(p), Y(p)) : g.moveTo(X(p), Y(p))); g.strokeStyle = d.kleur; g.lineWidth = d.breed; g.stroke(); }
  cijfers.slice(0, 4).forEach(([n, w], i) => { const x = 72 + (i % 2) * 480, y = 900 + Math.floor(i / 2) * 186; g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.roundRect(x, y, 456, 164, 40); g.fill(); t(n, x + 36, y + 58, '500 32px', 'rgba(255,255,255,.8)'); t(w, x + 36, y + 128, '700 64px'); });
  t('Pistekaart Portes du Soleil', W / 2, H - 46, '500 30px', 'rgba(255,255,255,.75)', 'center');
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
