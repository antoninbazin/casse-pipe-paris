// The paintings of the fronts: one storey of four bays per picture (3 m a bay), the street level, the wrought iron, the signs of the shops
// and what one sees behind their windows. engine/fronts.js cuts them up: the openings of the walls are real, set back in the stone.
import * as THREE from 'three/webgpu';
import { Painter, cv, rng } from './tex.js';

const B = 256, STONE = '#d6cab1', STONE_L = '#e4dac6', STONE_X = '#eee5d3', WOOD = '#ece8de';
const glassS = c => ({ c, h: 0.2, r: 0.06, m: 0.85 });
// where the opening of a bay lies in the picture of a storey: x from, x to, y from the top (in 256ths), y to
export const WIN = { stone: [74, 182, 50, 249], brick: [80, 176, 52, 236], plain: [38, 218, 72, 210], glass: null };

function courses(P, y0, y1, step, seed, deep) {                         // courses of cut stone, staggered joints, no two blocks quite the same
  const r = rng(seed); let row = 0;
  for (let y = y1; y > y0; y -= step, row++) {
    const top = Math.max(y0, y - step); for (let x = (row % 2 ? -step * 1.2 : 0); x < P.w; x += step * 2.4) { const t = r(); P.rect(x, top, step * 2.4, y - top, { c: `rgba(${t < 0.5 ? '96,78,50' : '255,248,230'},${r() * 0.075})` }); P.rect(x, top, deep ? 2 : 1.2, y - top, { c: 'rgba(84,72,50,.34)', h: deep ? 0.4 : 0.45 }); }
    P.rect(0, top, P.w, deep ? 3.2 : 1.6, { c: 'rgba(80,68,46,.5)', h: deep ? 0.3 : 0.42, r: 0.97 });
  }
}
const iron = { c: '#15171a', h: 0.86, r: 0.42, m: 0.55 };

// the leaves of a French window, and what hangs behind the panes
function window2(P, x, y, w, h, r, o = {}) {
  P.rect(x, y, w, h, { c: '#4a4438', h: 0.3, r: 0.9, m: 0 }); P.rect(x + 2, y + 2, w - 4, h - 2, { c: o.frame || WOOD, h: 0.36, r: 0.5, m: 0 });
  const n = o.leaves || 2, rows = o.rows || 3, tr = o.transom ? h * 0.2 : 0, lw = (w - 6 - (n - 1) * 6 - 6) / n, g = P.C;
  for (let k = 0; k < n; k++) { const gx = x + 6 + k * (lw + 6); if (tr) P.rect(gx, y + 6, lw, tr - 5, glassS('#2a3640')); const ph = (h - 9 - tr - (rows - 1) * 3) / rows; for (let j = 0; j < rows; j++) P.rect(gx, y + 6 + tr + j * (ph + 3), lw, ph, glassS(['#25303a', '#2b3742', '#222c35'][Math.floor(r() * 3)])); }
  P.rect(x + w / 2 - 1, y + h * 0.5, 2, 12, { c: '#b9a26a', h: 0.5, r: 0.3, m: 1 });
  g.save(); g.beginPath(); for (let k = 0; k < n; k++) { const gx = x + 6 + k * (lw + 6); g.rect(gx, y + 6, lw, h - 9); } g.clip(); const v = r(), sheer = `rgba(${226 + r() * 20 | 0},${220 + r() * 18 | 0},${202 + r() * 20 | 0},`;
  const drape = (a, b, al) => { for (let q = a; q < b; q += 5) { g.fillStyle = sheer + (al * (0.55 + 0.45 * Math.sin(q * 1.3) ** 2)) + ')'; g.fillRect(q, y + 5, 4.4, h); } };
  if (v < 0.36) { drape(x + 4, x + w * 0.3, 0.62); drape(x + w * 0.7, x + w - 4, 0.62); } else if (v < 0.56) drape(x + 4, x + w - 4, 0.34); else if (v < 0.7) { g.fillStyle = 'rgba(228,220,200,.62)'; g.fillRect(x, y, w, h * (0.25 + r() * 0.45)); } else if (v < 0.82) { g.fillStyle = 'rgba(255,190,110,.16)'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(30,22,16,.6)'; g.fillRect(x + w * 0.2, y + h * 0.62, w * 0.5, h * 0.3); }
  g.restore(); for (let k = 0; k < n; k++) { const gx = x + 6 + k * (lw + 6); P.rect(gx - 1, y + 5, 1, h - 8, { c: 'rgba(0,0,0,.35)' }); }
  P.shade(x, y, w, h * 0.2, 'rgba(0,0,0,.42)', 'rgba(0,0,0,0)');
}

// one upper storey. style: stone (Haussmann), brick (brick and stone, 1900), plain (1930 to 1970), glass (an office block). rich: the floors with a running balcony
export function texStorey(style, rich, seed) {
  const P = new Painter(B * 4, 256), r = rng(seed), H = 256, W = P.w;
  if (style === 'glass') {
    P.rect(0, 0, W, H, { c: '#55606a', h: 0.5, r: 0.3, m: 0.7 });
    for (let k = 0; k < 8; k++) { const x = k * 128, t = r(); P.rect(x + 3, 30, 122, H - 60, { c: `rgb(${34 + t * 20 | 0},${46 + t * 24 | 0},${58 + t * 26 | 0})`, h: 0.46, r: 0.04, m: 0.92 }); if (r() < 0.45) { const g = P.C; g.fillStyle = 'rgba(214,218,220,.42)'; const d = (H - 60) * (0.2 + r() * 0.7); for (let y = 0; y < d; y += 5) g.fillRect(x + 4, 31 + y, 120, 3.4); } P.rect(x + 3, H - 30, 122, 27, { c: rich ? '#8d969d' : '#39434c', h: 0.44, r: 0.22, m: 0.7 }); P.rect(x, 0, 3.4, H, { c: '#aab2b8', h: 0.78, r: 0.32, m: 0.85 }); }
    P.rect(0, 0, W, 5, { c: '#aab2b8', h: 0.72, r: 0.32, m: 0.85 }); P.rect(0, H - 32, W, 3, { c: '#aab2b8', h: 0.72, r: 0.32, m: 0.85 }); P.rect(0, 27, W, 3, { c: '#9aa2a8', h: 0.66, r: 0.32, m: 0.85 }); P.blotch(16, 160, 0.05, seed + 7); return P.maps({ clampY: true, bump: 2 });
  }
  if (style === 'plain') {
    P.rect(0, 0, W, H, { c: '#dcd6c9', h: 0.5, r: 0.92, m: 0 }); P.rect(0, 0, W, 10, { c: '#cfc8b9', h: 0.56 }); P.rect(0, 10, W, 1.5, { c: 'rgba(70,64,52,.4)', h: 0.42 });
    for (let b = 0; b < 4; b++) { const x = b * B + 38, q = r(); P.rect(x - 7, 62, 194, 152, { c: '#c9c2b2', h: 0.56 }); P.rect(x, 72, 180, 138, { c: '#39352e', h: 0.24 }); window2(P, x, 72, 180, 138, r, { leaves: 3, rows: 1, frame: q < 0.5 ? '#e8e6e0' : '#4b5157' }); const s = r(); if (s < 0.4) { const d = 30 + r() * 90; for (let y = 0; y < d; y += 6) P.rect(x + 3, 74 + y, 174, 5, { c: '#c3bcab', h: 0.4, r: 0.7, m: 0 }); } P.rect(x - 9, 210, 198, 8, { c: '#e6e0d3', h: 0.72 }); P.rect(x - 9, 218, 198, 10, { c: 'rgba(60,52,40,.12)' }); }
    P.blotch(34, 140, 0.05, seed + 7, '70,62,48'); for (let i = 0; i < 26; i++) { const x = r() * W; P.C.fillStyle = `rgba(70,60,44,${0.03 + r() * 0.06})`; P.C.fillRect(x, 218, 2 + r() * 6, 38); } P.grain(0.55, 0.05); return P.maps({ clampY: true, bump: 2.2 });
  }
  const brick = style === 'brick'; P.rect(0, 0, W, H, { c: brick ? '#9c5f44' : STONE, h: 0.5, r: 0.9, m: 0 });
  if (brick) for (let y = 0, row = 0; y < H; y += 6.4, row++) for (let x = (row % 2) * -9; x < W; x += 18.3) { const t = r(); P.rect(x + 0.8, y + 0.8, 16.7, 4.9, { c: `rgb(${142 + t * 34 | 0},${80 + t * 26 | 0},${56 + t * 22 | 0})`, h: 0.52 + t * 0.05 }); } else courses(P, 0, H, 32, seed + 3);
  const [x0, x1, y0, y1] = WIN[style], w = x1 - x0;
  for (let b = 0; b < 4; b++) {
    const x = b * B + x0; P.rect(x - 14, y0 - 12, w + 28, y1 - y0 + 12, { c: STONE_L, h: 0.62, r: 0.88 }); if (brick) for (let y = y0; y < y1; y += 22) P.rect(x - 22, y, w + 44, 11, { c: STONE_L, h: 0.6, r: 0.88 });
    P.rect(x - 17, y0 - 20, w + 34, 8, { c: STONE_X, h: 0.76, r: 0.86 }); P.poly([[x + w / 2 - 10, y0 - 13], [x + w / 2 + 10, y0 - 13], [x + w / 2 + 7, y0 + 1], [x + w / 2 - 7, y0 + 1]], { c: STONE_X, h: 0.74 });
    if (rich && !brick) for (const s of [-1, 1]) { P.rect(x + w / 2 + s * (w / 2 + 8) - 5, y0 - 8, 10, 22, { c: STONE_X, h: 0.8 }); P.disc(x + w / 2 + s * (w / 2 + 8), y0 + 4, 5, { c: '#cfc3aa', h: 0.9 }); }
    window2(P, x, y0, w, y1 - y0, r, { transom: rich });
  }
  P.rect(0, H - 7, W, 7, { c: STONE_L, h: 0.7, r: 0.88 }); P.rect(0, 0, W, 5, { c: STONE_L, h: 0.64 }); P.shade(0, 5, W, 24, 'rgba(40,30,15,.3)', 'rgba(40,30,15,0)');
  for (let b = 0; b < 4; b++) for (const s of [0, 1]) { const x = b * B + (s ? x1 + 4 : x0 - 10); P.shade(x, y1, 6, H - y1, 'rgba(50,42,28,.3)', 'rgba(50,42,28,0)'); }
  P.blotch(34, 150, 0.055, seed + 7, '70,56,36'); P.grain(brick ? 0.4 : 0.75, 0.06); return P.maps({ clampY: true, bump: 2.6 });
}

// the street level where there is no shop: big courses, a carriage door in one bay, barred windows in the others
export const DOOR = [1, 2, 3, 0];
export function texStreet(variant) {
  const P = new Painter(B * 4, 352), r = rng(140 + variant), H = 352, top = 44, base = 34, W = P.w;
  P.rect(0, 0, W, H, { c: '#cbbfa6', h: 0.5, r: 0.9, m: 0 }); courses(P, top, H - base, 30, 60 + variant, true);
  P.rect(0, 0, W, top, { c: STONE_L, h: 0.62, r: 0.88 }); P.rect(0, top - 9, W, 9, { c: STONE_X, h: 0.8 }); P.rect(0, 0, W, 6, { c: STONE_X, h: 0.74 }); P.shade(0, top, W, 18, 'rgba(30,22,10,.42)', 'rgba(30,22,10,0)');
  P.rect(0, H - base, W, base, { c: '#a0957f', h: 0.6, r: 0.8 });
  for (let b = 0; b < 4; b++) {
    if (b === DOOR[variant]) {
      const dw = 158, dx = b * B + (B - dw) / 2, y = top + 8, col = ['#22402c', '#1c3350', '#43291c', '#2b323c'][variant], lite = ['#2f5a3e', '#29466c', '#5c3b28', '#3d4652'][variant];
      P.put({ c: STONE_X, h: 0.7, r: 0.88 }, g => { g.beginPath(); g.moveTo(dx - 16, H - 3); g.lineTo(dx - 16, y + 88); g.arc(dx + dw / 2, y + 88, dw / 2 + 16, Math.PI, 0); g.lineTo(dx + dw + 16, H - 3); g.fill(); }); for (let k = 0; k < 9; k++) { const a = Math.PI + (k + 0.5) / 9 * Math.PI; P.line(dx + dw / 2 + Math.cos(a) * dw / 2, y + 88 + Math.sin(a) * dw / 2, dx + dw / 2 + Math.cos(a) * (dw / 2 + 16), y + 88 + Math.sin(a) * (dw / 2 + 16), 1.6, { c: 'rgba(84,70,46,.55)', h: 0.5 }); }
      P.put({ c: col, h: 0.24, r: 0.34, m: 0 }, g => { g.beginPath(); g.moveTo(dx, H - 3); g.lineTo(dx, y + 88); g.arc(dx + dw / 2, y + 88, dw / 2, Math.PI, 0); g.lineTo(dx + dw, H - 3); g.fill(); });
      P.put(glassS('#1b242c'), g => { g.beginPath(); g.arc(dx + dw / 2, y + 86, dw / 2 - 12, Math.PI, 0); g.fill(); }); for (let k = 1; k < 6; k++) { const a = Math.PI + k / 6 * Math.PI; P.line(dx + dw / 2, y + 86, dx + dw / 2 + Math.cos(a) * (dw / 2 - 12), y + 86 + Math.sin(a) * (dw / 2 - 12), 2.4, iron); }
      P.rect(dx, y + 84, dw, 9, { c: lite, h: 0.44, r: 0.34 }); P.rect(dx + dw / 2 - 2, y + 93, 4, H - y - 96, { c: '#0f1418', h: 0.16 });
      for (let k = 0; k < 2; k++) for (const [py, ph] of [[104, 44], [156, 74], [238, 26]]) { const px = dx + 11 + k * (dw / 2), pw = dw / 2 - 22; P.rect(px, y + py, pw, ph, { c: lite, h: 0.36, r: 0.34 }); P.rect(px + 4, y + py + 4, pw - 8, ph - 8, { c: col, h: 0.26, r: 0.34 }); P.rect(px + 9, y + py + 9, pw - 18, ph - 18, { c: lite, h: 0.34, r: 0.34 }); }
      for (const s of [-1, 1]) P.disc(dx + dw / 2 + s * 10, y + 196, 4, { c: '#cfa94e', h: 0.6, r: 0.22, m: 1 }); P.rect(dx + dw + 24, y + 150, 16, 26, { c: '#b9bdc0', h: 0.62, r: 0.3, m: 0.9 }); for (let k = 0; k < 6; k++) P.rect(dx + dw + 28 + (k % 2) * 6, y + 155 + Math.floor(k / 2) * 6, 3.4, 3.4, { c: '#4a5056', h: 0.56 }); P.shade(dx, y + 12, dw, 50, 'rgba(0,0,0,.42)', 'rgba(0,0,0,0)'); continue;
    }
    const x = b * B + 72, y = top + 46, w = 112, h = 176; P.rect(x - 14, y - 14, w + 28, h + 24, { c: STONE_L, h: 0.62, r: 0.88 }); P.rect(x - 18, y - 22, w + 36, 9, { c: STONE_X, h: 0.76 }); window2(P, x, y, w, h, r, { rows: 2 }); for (let q = x + 8; q < x + w; q += 13) P.rect(q, y - 2, 2.6, h + 4, iron); for (const q of [y + 14, y + h - 18]) P.rect(x - 2, q, w + 4, 3, iron);
    P.rect(x - 16, y + h + 6, w + 32, 9, { c: STONE_X, h: 0.76 }); if (r() < 0.5) { P.rect(x + 34, H - base + 8, 44, 16, { c: '#22262a', h: 0.4 }); for (let q = 0; q < 6; q++) P.rect(x + 36 + q * 7, H - base + 9, 2, 14, iron); }
  }
  P.shade(0, H - 70, W, 70, 'rgba(44,36,24,0)', 'rgba(44,36,24,.4)'); P.blotch(30, 150, 0.06, 180 + variant, '60,48,32'); P.grain(0.75, 0.07); return P.maps({ clampY: true, bump: 2.8 });
}

// rails in front of the windows, one per bay, cut out: the iron of a storey is one quad
export function texRails() {
  const c = cv(1024, 128), g = c.getContext('2d'), [x0, x1] = WIN.stone, w = x1 - x0 + 10; g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 128); g.fillStyle = g.strokeStyle = '#fff';
  for (let b = 0; b < 4; b++) { const x = b * 256 + x0 - 5; g.fillRect(x, 0, w, 7); g.fillRect(x, 20, w, 3.4); g.fillRect(x, 102, w, 3.4); g.fillRect(x, 120, w, 6); for (let k = 0; k <= 12; k++) g.fillRect(x + k * (w - 2.8) / 12, 0, 2.8, 126); g.lineWidth = 2.6; for (let k = 0; k < 6; k++) { const cx = x + (k + 0.5) * w / 6; g.beginPath(); g.arc(cx, 13.5, 4.6, 0, 7); g.stroke(); g.beginPath(); g.ellipse(cx, 62, 6.4, 30, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, 62, 5, 0, 7); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// ---------- shops ----------
// What a shop is called (invented, plain trades), the colour of its woodwork, of its letters, its awning, and the kind of room behind the glass:
// 0 café, 1 bakery, 2 flowers, 3 books, 4 clothes, 5 grocer, 6 glasses and jewels, 7 pharmacy. sign: what hangs over the pavement
export const TRADES = [
  ['CAFÉ DES AMIS', '#1f3a2c', '#e2c67c', '#1f4a37', 0], ['BOULANGERIE', '#7a4a22', '#f3e3bd', '#b8772a', 1], ['FLEURS', '#2f5a45', '#f2ead6', '#2f6a4a', 2], ['LIBRAIRIE', '#1c2a4a', '#e2c67c', '#22355e', 3],
  ['PRÊT-À-PORTER', '#17181b', '#f1eee6', null, 4], ['PRIMEURS', '#2f6a34', '#fff4d0', '#2f7a3a', 5], ['OPTICIEN', '#23404f', '#eef4f6', null, 6], ['PHARMACIE', '#e9ece8', '#167a45', null, 7, 'cross'],
  ['TABAC · PRESSE', '#6d1d18', '#f6dfb0', '#8f221c', 3, 'carrot'], ['BRASSERIE', '#5f1a1a', '#f0cf86', '#8d2420', 0], ['FROMAGERIE', '#c79a2e', '#2a2013', '#d8b04a', 5], ['CORDONNERIE', '#3c2a1e', '#e8cf9c', null, 4],
  ['CAVE À VINS', '#4a1a2a', '#e7cf9a', '#5c2236', 5], ['COIFFEUR', '#e6e2d8', '#1d1f23', null, 6], ['PÂTISSIER', '#5b2f45', '#f4dcc0', '#d59aa8', 1], ['BIJOUX', '#101820', '#dcc27a', null, 6],
  ['TRAITEUR', '#20493c', '#f0e2b8', '#235646', 5], ['BISTROT', '#7d2f16', '#f6e2b2', '#9d3c1c', 0], ['CHAUSSURES', '#2b2b31', '#f2f0ea', null, 4], ['ANTIQUITÉS', '#3b3423', '#dcc58c', '#51472e', 3],
];
export function texSigns() {                                           // two columns of ten boards, 512 x 102 each
  const c = cv(1024, 1024), g = c.getContext('2d'), faces = ['600 58px Georgia, "Times New Roman", serif', '700 54px "Helvetica Neue", Arial, sans-serif', 'italic 600 60px Georgia, "Times New Roman", serif', '600 56px "Gill Sans", Futura, "Trebuchet MS", sans-serif'];
  TRADES.forEach(([n, back, ink], i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 102.4; g.fillStyle = back; g.fillRect(x, y, 512, 102.4); const gr = g.createLinearGradient(0, y, 0, y + 102); gr.addColorStop(0, 'rgba(255,255,255,.14)'); gr.addColorStop(0.2, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(x, y, 512, 102.4); g.strokeStyle = ink; g.globalAlpha = 0.55; g.lineWidth = 2.5; if (i % 3 !== 1) g.strokeRect(x + 12, y + 12, 488, 78); g.globalAlpha = 1; g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = faces[i % 4]; const t = i % 4 === 1 ? n : n.split('').join('\u200a'); g.fillText(t, x + 256, y + 54, 440); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/* Behind the glass: eight rooms (their back wall, 256 x 256 each: 4 across, 2 down) and, under them, what stands in the window itself
   (same order, cut out). The shader of main.js walks a line of sight into a box and reads these two pictures. */
export function texRooms() {
  const c = cv(1024, 1024), g = c.getContext('2d'), r = rng(515), R = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); }, C = (x, y, q, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }, pick = a => a[Math.floor(r() * a.length)];
  const walls = ['#7a5c3e', '#a57c4e', '#7c8c78', '#5e4630', '#a39c8f', '#8f764a', '#a8a49c', '#b4bcb8'];
  const shelf = (x, y, w, h, rows, f) => { R(x, y, w, h, 'rgba(40,26,14,.72)'); for (let j = 0; j < rows; j++) { const y1 = y + (j + 1) * h / rows; f(x + 3, y1 - h / rows + 4, w - 6, h / rows - 7); R(x, y1 - 3, w, 3, '#5b4028'); } };
  for (let k = 0; k < 8; k++) {
    const X = (k % 4) * 256, Y = Math.floor(k / 4) * 256; g.save(); g.beginPath(); g.rect(X, Y, 256, 256); g.clip(); R(X, Y, 256, 256, walls[k]); const gr = g.createLinearGradient(0, Y, 0, Y + 256); gr.addColorStop(0, 'rgba(255,230,180,.35)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = gr; g.fillRect(X, Y, 256, 256);
    if (k === 0) { R(X + 20, Y + 40, 216, 96, '#caa765'); R(X + 26, Y + 46, 204, 84, '#56686e'); for (let j = 0; j < 3; j++) { R(X + 26, Y + 70 + j * 28, 204, 3, '#e6d2a4'); for (let q = X + 32; q < X + 224; q += 9) R(q, Y + 70 + j * 28 - 18 - r() * 5, 5.4, 20, pick(['#3b6b3f', '#8a4a1e', '#d6c26a', '#7a1f22', '#c9d6d8', '#2c4a6e'])); } R(X, Y + 172, 256, 84, '#4a2c1a'); R(X, Y + 166, 256, 9, '#c9b48a'); for (let q = 0; q < 4; q++) { R(X + 30 + q * 60, Y + 138, 22, 30, '#b7bcc0'); C(X + 41 + q * 60, Y + 132, 7, '#d8dcdf'); } }
    else if (k === 1) { shelf(X + 14, Y + 40, 228, 120, 3, (x, y, w, h) => { for (let q = x; q < x + w - 12; q += 15) { g.fillStyle = pick(['#c98a42', '#b8752e', '#d9a35c', '#a8652a']); g.beginPath(); g.ellipse(q + 8, y + h * 0.62, 7.4, h * 0.36, 0, 0, 7); g.fill(); } }); R(X, Y + 176, 256, 80, '#e7ddca'); R(X, Y + 170, 256, 8, '#fff7e6'); for (let q = 0; q < 14; q++) C(X + 12 + q * 18, Y + 190, 7, pick(['#e8c0a0', '#c3803a', '#f0e0c0', '#a84a3a', '#6b3a20'])); }
    else if (k === 2) { for (let q = 0; q < 190; q++) { const x = X + r() * 256, y = Y + 60 + r() * 190; C(x, y, 4 + r() * 9, pick(['#2f6b34', '#3f7f3a', '#2a5a30', '#4b8a44'])); } for (let q = 0; q < 120; q++) C(X + r() * 256, Y + 70 + r() * 170, 2.5 + r() * 5, pick(['#e8436a', '#f2c23a', '#f6f1ea', '#c33bd0', '#ff7a4a', '#e02a3a', '#8f7af0'])); }
    else if (k === 3) shelf(X + 8, Y + 20, 240, 230, 6, (x, y, w, h) => { let q = x; while (q < x + w - 4) { const b = 3 + r() * 5, t = h * (0.72 + r() * 0.26); R(q, y + h - t, b, t, pick(['#7a2420', '#24425f', '#d8c69a', '#2f5a3a', '#3a3a40', '#b5762c', '#e6e1d4', '#5a3b6a'])); q += b + 0.6; } });
    else if (k === 4) { R(X + 14, Y + 60, 228, 4, '#b9bdc2'); for (let q = X + 18; q < X + 236; q += 13) { const col = pick(['#1f2430', '#8f2a2c', '#d9d2c2', '#3f5a74', '#6b6b70', '#b98a5a', '#2f4a38']), h = 70 + r() * 30; g.fillStyle = col; g.beginPath(); g.moveTo(q, Y + 68); g.lineTo(q + 11, Y + 68); g.lineTo(q + 13, Y + 68 + h); g.lineTo(q - 2, Y + 68 + h); g.fill(); } for (let j = 0; j < 3; j++) for (let q = 0; q < 6; q++) R(X + 20 + q * 38, Y + 192 + j * 18, 30, 13, pick(['#e8e4da', '#3f5a74', '#8f2a2c', '#26282e', '#cdb38a'])); }
    else if (k === 5) { shelf(X + 10, Y + 24, 236, 120, 4, (x, y, w, h) => { for (let q = x; q < x + w - 5; q += 8) R(q, y + h * 0.16, 6, h * 0.84, pick(['#c23a2c', '#e0b23a', '#3f7a3c', '#efe6d0', '#2f5a7a', '#8a4a22'])); }); for (let j = 0; j < 2; j++) for (let q = 0; q < 6; q++) { const x = X + 8 + q * 41, y = Y + 160 + j * 46, col = pick(['#d23a2a', '#e8a22a', '#7ab03a', '#f0d24a', '#8a3a5a', '#e8742a']); R(x, y + 12, 38, 28, '#7a5630'); for (let z = 0; z < 16; z++) C(x + 4 + r() * 30, y + 6 + r() * 12, 4.6, col); } }
    else if (k === 6) { for (let j = 0; j < 4; j++) { R(X + 20, Y + 50 + j * 40, 216, 26, 'rgba(255,255,255,.22)'); R(X + 20, Y + 76 + j * 40, 216, 3, '#f8f8f6'); for (let q = 0; q < 9; q++) { const x = X + 32 + q * 23, y = Y + 66 + j * 40; g.strokeStyle = pick(['#1b1c20', '#8a5a2a', '#b08a3a', '#3a4a6a']); g.lineWidth = 2; g.beginPath(); g.arc(x, y, 4.4, 0, 7); g.moveTo(x + 14, y); g.arc(x + 10, y, 4.4, 0, 7); g.stroke(); } } R(X, Y + 214, 256, 42, '#c9c4ba'); }
    else { shelf(X + 10, Y + 30, 236, 130, 4, (x, y, w, h) => { for (let q = x; q < x + w - 8; q += 11) R(q, y + h * (0.2 + r() * 0.2), 9, h * 0.8, pick(['#f6f8f7', '#bfe0d0', '#e8eef2', '#9ac8e0', '#f2d8d0', '#6ab08a'])); }); R(X, Y + 178, 256, 78, '#f4f6f4'); R(X, Y + 172, 256, 7, '#2a9a5e'); R(X + 118, Y + 196, 20, 44, '#2a9a5e'); R(X + 106, Y + 208, 44, 20, '#2a9a5e'); }
    g.restore();
    // in the window: x 0..256, the floor of the window at 250
    const y0 = Y + 512, F = y0 + 250; g.save(); g.beginPath(); g.rect(X + 1, y0 + 1, 254, 254); g.clip();
    if (k === 0) { for (const x of [50, 190]) { R(X + x - 2, F - 62, 4, 62, '#23262a'); R(X + x - 26, F - 66, 52, 5, '#d9d2c4'); R(X + x - 18, F, 36, 3, '#23262a'); C(X + x + 8, F - 71, 4.5, '#fff'); for (const s of [-34, 34]) { R(X + x + s - 9, F - 38, 18, 4, '#7a3a1c'); R(X + x + s + (s < 0 ? -9 : 6), F - 74, 3, 74, '#5a2a14'); R(X + x + s - 9, F - 36, 2, 36, '#5a2a14'); R(X + x + s + 7, F - 36, 2, 36, '#5a2a14'); } } g.fillStyle = 'rgba(240,224,180,.75)'; g.font = 'italic 600 22px Georgia, serif'; g.textAlign = 'center'; g.fillText('Plat du jour', X + 128, y0 + 74); }
    else if (k === 1 || k === 5) { for (let j = 0; j < 3; j++) { R(X + 14, F - 24 - j * 32, 228, 4, '#d8c49a'); for (let q = 0; q < 12; q++) { g.fillStyle = k === 1 ? pick(['#d29a50', '#b8742e', '#f2dcc0', '#8a3a2a', '#e8b0b8']) : pick(['#d23a2a', '#e8a22a', '#7ab03a', '#f0d24a', '#6a2a4a']); g.beginPath(); g.ellipse(X + 24 + q * 19, F - 30 - j * 32, 8, 6, 0, 0, 7); g.fill(); } } }
    else if (k === 2) { for (let q = 0; q < 6; q++) { const x = X + 24 + q * 42, h = 40 + r() * 60; g.fillStyle = pick(['#8a8f94', '#b5572e', '#5a6a5a']); g.beginPath(); g.moveTo(x - 13, F - 34); g.lineTo(x + 13, F - 34); g.lineTo(x + 9, F); g.lineTo(x - 9, F); g.fill(); for (let z = 0; z < 26; z++) C(x + (r() - 0.5) * 36, F - 40 - r() * h, 4 + r() * 5, pick(['#2f6b34', '#4b8a44'])); const col = pick(['#e8436a', '#f2c23a', '#f6f1ea', '#e02a3a', '#8f7af0']); for (let z = 0; z < 16; z++) C(x + (r() - 0.5) * 36, F - 46 - r() * h, 3 + r() * 3, col); } }
    else if (k === 3) { for (let q = 0; q < 9; q++) { const x = X + 12 + q * 27, h = 30 + r() * 14; g.save(); g.translate(x, F - 26 - (q % 2) * 34); g.rotate((r() - 0.5) * 0.16); R(0, -h, 22, h, pick(['#a8322b', '#24425f', '#e8dcc0', '#2f5a3a', '#e0a83a', '#26282e'])); R(3, -h + 6, 16, 4, 'rgba(255,255,255,.7)'); g.restore(); } R(X + 6, F - 26, 244, 4, '#6b4a2c'); R(X + 6, F - 60, 244, 3, '#6b4a2c'); }
    else if (k === 4) { for (const x of [58, 128, 198]) { const col = pick(['#8f2a2c', '#26304a', '#d8c7a4', '#2f4a38', '#1b1c20', '#a8703a']), leg = pick(['#1b1c20', '#4a5568', '#c9b48a']); C(X + x, F - 158, 9, '#d9cdbc'); R(X + x - 3, F - 150, 6, 10, '#d9cdbc'); g.fillStyle = col; g.beginPath(); g.moveTo(X + x - 20, F - 140); g.lineTo(X + x + 20, F - 140); g.lineTo(X + x + 15, F - 74); g.lineTo(X + x - 15, F - 74); g.fill(); R(X + x - 25, F - 138, 7, 58, col); R(X + x + 18, F - 138, 7, 58, col); g.fillStyle = leg; g.fillRect(X + x - 13, F - 76, 11, 72); g.fillRect(X + x + 2, F - 76, 11, 72); R(X + x - 16, F - 4, 32, 4, '#c8c8c8'); } }
    else if (k === 6) { for (let q = 0; q < 5; q++) { const x = X + 30 + q * 48, h = 30 + (q % 2) * 26; R(x - 15, F - h, 30, h, '#ece6da'); C(x, F - h - 8, 6, pick(['#dcb84a', '#cfd6dc', '#1b1c20'])); g.strokeStyle = '#c9a23a'; g.lineWidth = 2.4; g.beginPath(); g.arc(x, F - h - 14, 10, 0.3, 2.84); g.stroke(); } }
    else { R(X + 116, F - 128, 24, 74, '#2fae68'); R(X + 91, F - 103, 74, 24, '#2fae68'); for (let q = 0; q < 7; q++) R(X + 14 + q * 34, F - 26 - r() * 18, 24, 46, pick(['#f2f6f4', '#bfe0d0', '#9ac8e0'])); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// what glows at night behind the panes of a storey: the openings of WIN, lit from inside
export function texGlow(style) {
  const c = cv(1024, 256), g = c.getContext('2d'), r = rng(77); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256); const W = WIN[style];
  const pane = (x, y, w, h, warm, k) => { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, warm); gr.addColorStop(1, '#8a5a2c'); g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(70,34,10,.5)'; if (k % 2) { g.fillRect(x, y, w * 0.24, h); g.fillRect(x + w * 0.76, y, w * 0.24, h); } else g.fillRect(x, y + h * 0.6, w, h * 0.4); };
  if (!W) for (let k = 0; k < 8; k++) { pane(k * 128 + 5, 32, 118, 192, ['#eef2f0', '#ffe9c8', '#dfe9f2', '#fff2dc'][k % 4], 0); g.fillStyle = 'rgba(255,255,255,.75)'; for (let q = 0; q < 3; q++) g.fillRect(k * 128 + 14 + q * 38, 40, 24, 4); }
  else for (let b = 0; b < 4; b++) { const x = b * 256 + W[0] + 6, w = W[1] - W[0] - 12, y = W[2] + 6, h = W[3] - W[2] - 9; pane(x, y, w, h, ['#ffd9a0', '#ffe7c4', '#ffc98a', '#f6e2c8'][b], b); g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(x + w / 2 - 3, y, 6, h); for (let k = 1; k < 3; k++) g.fillRect(x, y + h * k / 3 - 1.5, w, 3); if (r() < 0.6) { g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(x + w * (0.3 + r() * 0.4), y + h * 0.26, 7, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t;
}

/* The enamel plates with the names of the streets. One picture of 100 plates, filled as the player rides: plate(name) gives the corner of
   its square in the picture (u, v), painting it first if it is new; the plate not asked for the longest makes room. */
export function texPlaques() {
  const W = 5, H = 20, w = 256, h = 64, c = document.createElement('canvas'); c.width = W * w; c.height = H * h; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c), slot = new Map(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; g.textAlign = 'center'; g.textBaseline = 'middle';
  const draw = (i, name) => { const x = (i % W) * w, y = Math.floor(i / W) * h; g.fillStyle = '#1d6b48'; g.fillRect(x, y, w, h); g.fillStyle = '#eef2f4'; g.fillRect(x + 5, y + 5, w - 10, h - 10); g.fillStyle = '#123a86'; g.fillRect(x + 7, y + 7, w - 14, h - 14); g.fillStyle = '#fff'; const up = name.toUpperCase(), words = up.split(' '), lines = up.length > 17 && words.length > 1 ? (() => { let best = 1, d = 99; for (let k = 1; k < words.length; k++) { const q = Math.abs(words.slice(0, k).join(' ').length - words.slice(k).join(' ').length); if (q < d) { d = q; best = k; } } return [words.slice(0, best).join(' '), words.slice(best).join(' ')]; })() : [up]; let fs = lines.length > 1 ? 21 : 27; do { g.font = `700 ${fs}px "Arial Narrow", Arial, sans-serif`; } while (Math.max(...lines.map(l => g.measureText(l).width)) > w - 26 && --fs > 9); lines.forEach((l, k) => g.fillText(l, x + w / 2, y + h / 2 + 1 + (k - (lines.length - 1) / 2) * (fs + 2))); t.needsUpdate = true; };
  return { t, w: 1 / W, h: 1 / H, plate(name) { let i = slot.get(name); if (i === undefined) { if (slot.size < W * H) i = slot.size; else { const old = slot.keys().next().value; i = slot.get(old); } if (slot.size >= W * H) slot.delete(slot.keys().next().value); draw(i, name); } else slot.delete(name); slot.set(name, i); return [(i % W) / W, 1 - (Math.floor(i / W) + 1) / H]; } };
}

// what hangs over the pavement: the green cross of the chemist, the red lozenge of the tobacconist
export function texFlags() {
  const c = cv(256, 128); const g = c.getContext('2d'); g.fillStyle = '#0b3a20'; g.fillRect(44, 8, 40, 112); g.fillRect(8, 44, 112, 40); g.strokeStyle = '#4dffa0'; g.lineWidth = 6; for (const q of [0, 11]) { g.beginPath(); const a = 47 + q, b = 81 - q, e = 11 + q, f = 117 - q; g.moveTo(a, e); g.lineTo(b, e); g.lineTo(b, a); g.lineTo(f, a); g.lineTo(f, b); g.lineTo(b, b); g.lineTo(b, f); g.lineTo(a, f); g.lineTo(a, b); g.lineTo(e, b); g.lineTo(e, a); g.lineTo(a, a); g.closePath(); g.stroke(); }
    g.fillStyle = '#c21a1a'; g.beginPath(); g.moveTo(192, 4); g.lineTo(226, 64); g.lineTo(192, 124); g.lineTo(158, 64); g.fill(); g.strokeStyle = '#ff6a5a'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#fff'; g.font = '700 19px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('TABAC', 192, 71);
  return new THREE.CanvasTexture(c);
}
