// Procedural PBR textures: every surface is painted three times at once (colour, relief, roughness/metal),
// the relief is then turned into a normal map. No image files to download.
import * as THREE from 'three/webgpu';

export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const grey = v => { const g = Math.max(0, Math.min(255, Math.round(v * 255))); return `rgb(${g},${g},${g})`; };
const orm = (r, m) => `rgb(0,${Math.round(Math.max(0, Math.min(1, r)) * 255)},${Math.round(Math.max(0, Math.min(1, m)) * 255)})`;

export class Painter {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.C = cv(w, h).getContext('2d'); this.H = cv(w, h).getContext('2d', { willReadFrequently: true }); this.R = cv(w, h).getContext('2d');
    this.all = [this.C, this.H, this.R];
  }
  // one shape, three layers. s = { c: colour, h: relief 0..1, r: roughness, m: metalness }; a missing key leaves that layer untouched
  put(s, draw) {
    if (s.c != null) { this.C.fillStyle = this.C.strokeStyle = s.c; draw(this.C); }
    if (s.h != null) { this.H.fillStyle = this.H.strokeStyle = grey(s.h); draw(this.H); }
    if (s.r != null) { this.R.fillStyle = this.R.strokeStyle = orm(s.r, s.m || 0); draw(this.R); }
  }
  rect(x, y, w, h, s) { this.put(s, g => g.fillRect(x, y, w, h)); }
  poly(pts, s) { this.put(s, g => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); }); }
  disc(x, y, r, s) { this.put(s, g => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); }
  line(x0, y0, x1, y1, lw, s) { this.put(s, g => { g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }); }
  // soft shading on the colour layer only (grime, contact shadows)
  shade(x, y, w, h, c0, c1, vertical = true) { const g = this.C, gr = vertical ? g.createLinearGradient(0, y, 0, y + h) : g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fillRect(x, y, w, h); }
  // fine grain on colour and relief
  noise(amount, relief, seed, tile = true) {
    const r = rng(seed), g = this.C, w = this.w, h = this.h, id = g.getImageData(0, 0, w, h), d = id.data, hd = this.H.getImageData(0, 0, w, h), e = hd.data;
    for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 2, k = 1 + n * amount; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; if (relief) { const v = e[i] + n * relief * 255; e[i] = e[i + 1] = e[i + 2] = v; } }
    g.putImageData(id, 0, 0); if (relief) this.H.putImageData(hd, 0, 0);
  }
  // large soft blotches (weathering) on the colour layer
  blotch(n, rad, alpha, seed, dark = '0,0,0', light = '255,255,255') {
    const r = rng(seed), g = this.C;
    for (let i = 0; i < n; i++) { const x = r() * this.w, y = r() * this.h, q = rad * (0.4 + r()), c = r() < 0.55 ? dark : light; for (const ox of [-this.w, 0, this.w]) for (const oy of [-this.h, 0, this.h]) { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); gr.addColorStop(0, `rgba(${c},${alpha})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x + ox - q, y + oy - q, q * 2, q * 2); } }
  }
  normalCanvas(strength, wrapY) {
    const w = this.w, h = this.h, src = this.H.getImageData(0, 0, w, h).data, out = cv(w, h), g = out.getContext('2d'), id = g.createImageData(w, h), d = id.data;
    const at = (x, y) => { x = (x + w) % w; y = wrapY ? (y + h) % h : Math.max(0, Math.min(h - 1, y)); return src[(y * w + x) * 4]; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) / 1020,
        dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) / 1020;
      let nx = -dx * strength, ny = dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz), i = (y * w + x) * 4;
      d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (nz / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    g.putImageData(id, 0, 0); return out;
  }
  // -> { map, normalMap, roughnessMap (also the metalness map) }
  maps(o = {}) {
    const mk = (canvas, srgb) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = o.clampY ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = o.aniso || 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
    return { map: mk(this.C.canvas, true), normalMap: mk(this.normalCanvas(o.bump || 2.2, !o.clampY), false), roughnessMap: mk(this.R.canvas, false) };
  }
}

const STONE = '#d9cdb5', STONE_L = '#e6dcc8', STONE_D = '#bfb298', IRON = '#15171a', WOODW = '#ece8de';
const BAY = 256;                                                       // pixels per 3 m bay; four bays per texture

function ashlar(P, x0, x1, y0, y1, course, seed, deep) {               // horizontal stone courses with staggered joints
  const r = rng(seed); let row = 0;
  for (let y = y1; y > y0; y -= course, row++) {
    P.rect(x0, Math.max(y0, y - 1.5), x1 - x0, deep ? 3 : 1.5, { c: 'rgba(92,80,58,.5)', h: deep ? 0.32 : 0.43, r: 0.97 });
    if (!deep) for (let x = x0 + (row % 2 ? course * 1.1 : course * 0.2) + r() * 6; x < x1; x += course * 2.2) P.rect(x, Math.max(y0, y - course), 1.2, Math.min(course, y - y0), { c: 'rgba(92,80,58,.3)', h: 0.45 });
  }
}

function railing(P, x, y, w, h, fancy) {                               // wrought-iron guard rail
  const s = { c: IRON, h: 0.86, r: 0.42, m: 0.55 };
  P.rect(x, y, w, 3.2, s); P.rect(x, y + h - 2.6, w, 2.6, s); P.rect(x, y + 12, w, 1.6, s); P.rect(x, y + h - 13, w, 1.6, s);
  for (let i = 0; i <= Math.round(w / 8); i++) P.rect(x + i * (w - 1.6) / Math.round(w / 8), y, 1.6, h, s);
  if (fancy) for (let i = 0; i < Math.round(w / 16); i++) { const cx = x + (i + 0.5) * w / Math.round(w / 16); P.put(s, g => { g.lineWidth = 1.5; g.beginPath(); g.arc(cx, y + 7.5, 4, 0, 7); g.stroke(); g.beginPath(); g.ellipse(cx, y + h * 0.56, 5, h * 0.2, 0, 0, 7); g.stroke(); }); }
}

function frenchWindow(P, x, y, w, h, r, lit) {                         // stone surround, reveal, two glazed leaves
  P.rect(x - 13, y - 13, w + 26, h + 13, { c: STONE_L, h: 0.64, r: 0.88 });
  P.rect(x - 16, y - 19, w + 32, 7, { c: '#efe6d3', h: 0.74, r: 0.86 });
  P.poly([[x + w / 2 - 9, y - 13], [x + w / 2 + 9, y - 13], [x + w / 2 + 6, y + 1], [x + w / 2 - 6, y + 1]], { c: '#efe6d3', h: 0.72 });
  P.rect(x, y, w, h, { c: '#3a352c', h: 0.14, r: 0.9, m: 0 });
  P.rect(x + 3, y + 3, w - 6, h - 3, { c: WOODW, h: 0.24, r: 0.5, m: 0 });
  const lw = (w - 6 - 12) / 2, glass = { c: lit ? '#4b4a42' : '#27323c', h: 0.18, r: 0.07, m: 0.9 };
  for (let k = 0; k < 2; k++) { const gx = x + 3 + 3.5 + k * (lw + 5), ph = (h - 3 - 12) / 3; for (let j = 0; j < 3; j++) P.rect(gx, y + 3 + 3.5 + j * (ph + 2), lw, ph, glass); }
  const g = P.C, v = r();                                              // what you glimpse behind the glass
  if (v < 0.45) { g.fillStyle = 'rgba(238,232,214,.34)'; g.fillRect(x + 6, y + 6, lw * 0.62, h - 10); g.fillRect(x + w - 6 - lw * 0.62, y + 6, lw * 0.62, h - 10); }
  else if (v < 0.62) { g.fillStyle = 'rgba(232,226,210,.5)'; g.fillRect(x + 6, y + 6, w - 12, (h - 10) * (0.3 + r() * 0.5)); }
  else if (v < 0.72) { g.fillStyle = 'rgba(255,196,120,.16)'; g.fillRect(x + 6, y + 6, w - 12, h - 10); }
  P.shade(x, y, w, 16, 'rgba(0,0,0,.34)', 'rgba(0,0,0,0)');
}

// one upper storey, four bays. balcony = continuous balcony running across the whole front
export function texFloor(balcony, seed) {
  const P = new Painter(BAY * 4, 256), r = rng(seed), H = 256;
  P.rect(0, 0, P.w, H, { c: STONE, h: 0.5, r: 0.9, m: 0 }); ashlar(P, 0, P.w, 0, H, 36, seed + 3);
  for (let b = 0; b < 4; b++) frenchWindow(P, b * BAY + 76, 52, 104, H - 52 - (balcony ? 14 : 8), r);
  if (balcony) {
    P.rect(0, H - 9, P.w, 9, { c: STONE_L, h: 0.7, r: 0.88 }); P.shade(0, H - 42, P.w, 34, 'rgba(40,30,15,0)', 'rgba(40,30,15,.22)');
  } else {
    P.rect(0, H - 8, P.w, 8, { c: STONE_L, h: 0.68, r: 0.88 });
    for (let b = 0; b < 4; b++) railing(P, b * BAY + 70, H - 8 - 78, 116, 78, false);
  }
  P.rect(0, 0, P.w, 5, { c: STONE_L, h: 0.6 }); P.shade(0, 5, P.w, 20, 'rgba(40,30,15,.28)', 'rgba(40,30,15,0)');
  P.blotch(30, 150, 0.05, seed + 7, '70,58,40'); P.noise(0.05, 0.004, seed + 9);
  return P.maps({ clampY: true, bump: 2.6 });
}

// which bay of each shop-front variant is the carriage door, and the awning cloth of every bay (the 3D awnings read this too)
const rot = (arr, k) => arr.map((_, i) => arr[(i + k) % arr.length]);
export const SHOP = { door: [1, 2, 3, 0], cloth: v => rot(['#1f4a37', '#b8322a', '#e9e3d3', '#283a5e', '#a52a23', '#3c5a3a'], v * 2) };

// street level: shop fronts and a carriage door (the awnings are real geometry)
export function texGround(variant) {
  const P = new Painter(BAY * 4, 352), r = rng(40 + variant), H = 352, top = 44, base = 30;
  P.rect(0, 0, P.w, H, { c: '#cfc3a9', h: 0.5, r: 0.9, m: 0 }); ashlar(P, 0, P.w, top, H - base, 31, 60 + variant, true);
  P.rect(0, 0, P.w, top, { c: STONE_L, h: 0.62, r: 0.88 }); P.rect(0, top - 9, P.w, 9, { c: '#efe6d3', h: 0.8 }); P.rect(0, 0, P.w, 6, { c: '#efe6d3', h: 0.74 });
  P.shade(0, top, P.w, 16, 'rgba(30,22,10,.4)', 'rgba(30,22,10,0)');
  P.rect(0, H - base, P.w, base, { c: '#a79c88', h: 0.58, r: 0.8 });
  const doorBay = SHOP.door[variant];
  const paints = rot(['#27402f', '#1d2a44', '#7a2420', '#2b2b2b', '#20323f', '#5a2a1c'], variant),
    words = [['CAFÉ', '', '', ''], ['', '', '', 'FLEURS'], ['', 'TABAC', '', ''], ['', '', 'LIBRAIRIE', '']][variant];
  for (let b = 0; b < 4; b++) {
    const x = b * BAY + 22, w = BAY - 44, y = top + 10, h = H - y - 3, door = b === doorBay;
    if (door) {                                                        // porte cochère: tall double door under a round arch
      const dw = 150, dx = b * BAY + (BAY - dw) / 2, col = ['#27432f', '#1e3350', '#3a2a22', '#2c3440'][variant];
      P.put({ c: STONE_L, h: 0.66, r: 0.88 }, g => { g.beginPath(); g.moveTo(dx - 14, H - 3); g.lineTo(dx - 14, y + 70); g.arc(dx + dw / 2, y + 86, dw / 2 + 14, Math.PI, 0); g.lineTo(dx + dw + 14, H - 3); g.fill(); });
      P.put({ c: col, h: 0.3, r: 0.38, m: 0 }, g => { g.beginPath(); g.moveTo(dx, H - 3); g.lineTo(dx, y + 86); g.arc(dx + dw / 2, y + 86, dw / 2, Math.PI, 0); g.lineTo(dx + dw, H - 3); g.fill(); });
      P.rect(dx + dw / 2 - 1.5, y + 14, 3, H - y - 17, { c: '#10161c', h: 0.2 });
      for (let k = 0; k < 2; k++) for (let j = 0; j < 3; j++) P.put({ c: 'rgba(255,255,255,.07)', h: 0.36 }, g => g.fillRect(dx + 10 + k * (dw / 2), y + 92 + j * 62, dw / 2 - 20, 50));
      P.disc(dx + dw / 2 - 9, H - 120, 3.2, { c: '#c9a24a', h: 0.5, r: 0.25, m: 1 }); P.disc(dx + dw / 2 + 9, H - 120, 3.2, { c: '#c9a24a', h: 0.5, r: 0.25, m: 1 });
      P.shade(dx, y + 12, dw, 40, 'rgba(0,0,0,.4)', 'rgba(0,0,0,0)');
      continue;
    }
    const pc = paints[b], sign = 40;
    P.rect(x - 6, y, w + 12, h, { c: pc, h: 0.6, r: 0.42, m: 0 });                                                   // painted timber front
    P.rect(x + 4, y + sign + 6, w - 8, h - sign - 6 - 34, { c: '#1f262b', h: 0.2, r: 0.05, m: 0.92 });               // plate glass
    P.shade(x + 4, y + sign + 6 + (h - sign - 40) * 0.45, w - 8, (h - sign - 40) * 0.55, 'rgba(255,190,120,0)', 'rgba(255,190,120,.2)');
    const dW = 58, dX = x + (r() < 0.5 ? 10 : w - dW - 10);                                                           // glazed door
    P.rect(dX - 4, y + sign + 6, dW + 8, h - sign - 6, { c: pc, h: 0.56, r: 0.42 }); P.rect(dX + 3, y + sign + 14, dW - 6, h - sign - 60, { c: '#222a30', h: 0.24, r: 0.05, m: 0.92 });
    P.rect(dX + dW - 10, y + sign + 130, 3, 26, { c: '#c9a24a', h: 0.66, r: 0.25, m: 1 });
    P.rect(x - 6, y, w + 12, sign, { c: pc, h: 0.68, r: 0.4 }); P.rect(x - 6, y + sign, w + 12, 3, { c: 'rgba(0,0,0,.45)', h: 0.5 });
    if (words[b]) { const g = P.C; g.font = '600 25px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d9b867'; g.fillText(words[b].split('').join(' '), x + w / 2, y + sign / 2 + 1); }
    else { P.rect(x + 30, y + 12, w - 60, 2, { c: '#d9b867' }); P.rect(x + 30, y + sign - 14, w - 60, 2, { c: '#d9b867' }); }
    if ((b + variant) % 4 !== 3) P.rect(x - 8, y + sign + 3, w + 16, 7, { c: '#2a2b2d', h: 0.8, r: 0.5 });                                     // cassette of the awning
    P.rect(x - 6, H - 37, w + 12, 34, { c: pc, h: 0.62, r: 0.45 });
  }
  P.shade(0, H - 60, P.w, 60, 'rgba(40,34,24,0)', 'rgba(40,34,24,.34)'); P.blotch(26, 150, 0.05, 80 + variant, '60,50,36'); P.noise(0.045, 0.004, 90 + variant);
  return P.maps({ clampY: true, bump: 2.6 });
}

// zinc mansard with one dormer per bay and the stone cornice below it
export function texRoof() {
  const P = new Painter(BAY * 4, 272), r = rng(7), H = 272, cor = 30;
  P.rect(0, 0, P.w, H, { c: '#7c8791', h: 0.5, r: 0.44, m: 0.62 });
  for (let x = 0; x < P.w; x += 42.67) { const t = r(); P.rect(x, 0, 42.67, H, { c: `rgba(${t < 0.5 ? '20,28,40' : '210,220,232'},${0.04 + r() * 0.1})` }); P.rect(x, 0, 3, H, { c: '#99a3ad', h: 0.72, r: 0.4, m: 0.62 }); P.rect(x + 3, 0, 1.5, H, { c: '#515a64', h: 0.4 }); }
  for (let y = 70; y < H - cor; y += 82) P.rect(0, y, P.w, 1.5, { c: 'rgba(40,48,58,.5)', h: 0.44 });
  P.rect(0, 0, P.w, 9, { c: '#8f99a3', h: 0.8, r: 0.4, m: 0.62 });
  for (let b = 0; b < 4; b++) {
    const w = 84, x = b * BAY + (BAY - w) / 2, y = 62, h = H - cor - y;
    P.poly([[x - 16, y + 4], [x + w / 2, y - 26], [x + w + 16, y + 4]], { c: '#8e98a2', h: 0.9, r: 0.42, m: 0.62 });
    P.rect(x - 12, y, w + 24, h, { c: '#dfd5c0', h: 0.84, r: 0.88, m: 0 });
    P.rect(x, y + 10, w, h - 10, { c: '#3a352c', h: 0.3, r: 0.9, m: 0 }); P.rect(x + 3, y + 13, w - 6, h - 13, { c: WOODW, h: 0.36, r: 0.5, m: 0 });
    for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) P.rect(x + 7 + k * ((w - 14) / 2 + 1), y + 17 + j * ((h - 20) / 2), (w - 14) / 2 - 3, (h - 20) / 2 - 4, { c: '#2a343e', h: 0.3, r: 0.07, m: 0.9 });
    P.shade(x - 12, y + h, w + 24, 0, 'rgba(0,0,0,0)', 'rgba(0,0,0,0)');
  }
  P.rect(0, H - cor, P.w, cor, { c: '#e6dcc8', h: 0.86, r: 0.88, m: 0 }); P.rect(0, H - cor, P.w, 5, { c: '#f1e9d8', h: 0.98 });
  for (let x = 6; x < P.w; x += 21.33) P.rect(x, H - 15, 11, 9, { c: '#f1e9d8', h: 0.96 });
  P.shade(0, H - 8, P.w, 8, 'rgba(40,30,15,0)', 'rgba(40,30,15,.4)'); P.noise(0.04, 0.01, 12);
  return P.maps({ clampY: true, bump: 2.4 });
}

// dressed limestone for monuments (4 m tile) -- the Arc de Triomphe is built from this
export function texStone() {
  const P = new Painter(512, 512); P.rect(0, 0, 512, 512, { c: '#dcd1b9', h: 0.5, r: 0.9, m: 0 }); const r = rng(5);
  for (let row = 0; row < 8; row++) { const y = row * 64; P.rect(0, y, 512, 2, { c: 'rgba(96,84,60,.55)', h: 0.34 }); for (let x = (row % 2) * 64 + r() * 10; x < 512; x += 128) P.rect(x, y, 2, 64, { c: 'rgba(96,84,60,.45)', h: 0.36 }); for (let k = 0; k < 4; k++) P.rect(k * 128 + (row % 2) * 64, y + 2, 126, 62, { c: `rgba(${r() < 0.5 ? '60,48,30' : '255,250,235'},${r() * 0.035})` }); }
  P.blotch(40, 120, 0.05, 15, '70,60,44'); P.noise(0.05, 0.008, 17); return P.maps({ bump: 1.3 });
}

// plain rendered wall for small or low buildings
export function texPlaster() {
  const P = new Painter(256, 256); P.rect(0, 0, 256, 256, { c: '#d8d0c0', h: 0.5, r: 0.93, m: 0 }); P.blotch(30, 90, 0.05, 23, '60,54,44'); P.noise(0.05, 0.02, 25); return P.maps({ bump: 1.6 });
}

export function texAsphalt() {                                          // 8 m tile
  const P = new Painter(1024, 1024), r = rng(31); P.rect(0, 0, 1024, 1024, { c: '#3d3e41', h: 0.5, r: 0.86, m: 0 });
  for (let i = 0; i < 9000; i++) { const x = r() * 1024, y = r() * 1024, s = 0.6 + r() * 1.5, v = r(); P.disc(x, y, s, { c: v < 0.5 ? 'rgba(18,18,20,.5)' : 'rgba(150,150,150,.4)', h: v < 0.5 ? 0.4 : 0.62 }); }
  P.blotch(60, 240, 0.09, 33, '8,8,10', '120,120,124');
  for (let i = 0; i < 7; i++) { let x = r() * 1024, y = r() * 1024; P.put({ c: 'rgba(14,14,16,.38)', h: 0.42 }, g => { g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); let px = x, py = y; for (let k = 0; k < 9; k++) { px += (r() - 0.5) * 120; py += (r() - 0.3) * 80; g.lineTo(px, py); } g.stroke(); }); }
  P.noise(0.1, 0.03, 35); return P.maps({ bump: 1.5, aniso: 16 });
}

export function texCobble() {                                           // 2 m tile of granite setts
  const P = new Painter(512, 512), r = rng(41); P.rect(0, 0, 512, 512, { c: '#34332f', h: 0.2, r: 0.9, m: 0 });
  const rows = 14, rh = 512 / rows;
  for (let j = 0; j < rows; j++) { let x = -r() * 30; while (x < 512) { const w = 26 + r() * 20, t = 86 + r() * 46 | 0, c = `rgb(${t + 6},${t + 3},${t - 4})`, s = { c, h: 0.62 + r() * 0.2, r: 0.5 + r() * 0.25 }; for (const ox of [0, 512]) P.put(s, g => { g.beginPath(); g.roundRect(x + 2 - ox, j * rh + 2, w - 4, rh - 4, 5); g.fill(); }); x += w; } }
  P.blotch(24, 120, 0.1, 43, '10,10,10', '190,184,170'); P.noise(0.07, 0.02, 45); return P.maps({ bump: 3.2, aniso: 16 });
}

export function texPaving() {                                           // 3 m tile of pavement slabs
  const P = new Painter(512, 512), r = rng(51); P.rect(0, 0, 512, 512, { c: '#8d8b86', h: 0.5, r: 0.84, m: 0 });
  for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { const x = i * 128 + (j % 2) * 64, y = j * 85.33, t = 128 + r() * 26 | 0; for (const ox of [0, 512]) P.rect(x - ox + 1, y + 1, 126, 83.3, { c: `rgb(${t + 3},${t + 1},${t - 3})`, h: 0.56 + r() * 0.05 }); }
  for (let j = 0; j < 6; j++) { P.rect(0, j * 85.33, 512, 1.6, { c: '#5d5b57', h: 0.36 }); for (let i = 0; i < 4; i++) P.rect((i * 128 + (j % 2) * 64) % 512, j * 85.33, 1.6, 85.33, { c: '#5d5b57', h: 0.36 }); }
  P.blotch(40, 110, 0.07, 53, '30,28,24', '220,216,206'); for (let i = 0; i < 26; i++) P.disc(r() * 512, r() * 512, 2 + r() * 4, { c: 'rgba(40,38,34,.35)' });
  P.noise(0.06, 0.02, 55); return P.maps({ bump: 1.6, aniso: 16 });
}

export function texKerb() {
  const P = new Painter(256, 64), r = rng(61); P.rect(0, 0, 256, 64, { c: '#b3b0a8', h: 0.5, r: 0.7, m: 0 }); for (let x = 0; x < 256; x += 128) P.rect(x, 0, 2, 64, { c: '#5f5d58', h: 0.3 });
  for (let i = 0; i < 500; i++) P.disc(r() * 256, r() * 64, 0.8, { c: r() < 0.5 ? 'rgba(40,40,40,.4)' : 'rgba(255,255,255,.4)' }); P.noise(0.06, 0.02, 63); return P.maps({ bump: 1.4 });
}

export function texGrass() {
  const P = new Painter(256, 256), r = rng(71); P.rect(0, 0, 256, 256, { c: '#4d6b2c', h: 0.5, r: 0.95, m: 0 });
  for (let i = 0; i < 5000; i++) { const x = r() * 256, y = r() * 256, t = r(); P.line(x, y, x + (r() - 0.5) * 3, y - 2 - r() * 4, 1, { c: `rgba(${60 + t * 70 | 0},${100 + t * 70 | 0},${30 + t * 30 | 0},.7)`, h: 0.4 + t * 0.4 }); }
  P.blotch(14, 80, 0.09, 73, '20,30,8', '170,190,90'); return P.maps({ bump: 1.8 });
}

export function texZinc() {                                             // flat roof tops, 4 m tile
  const P = new Painter(256, 256), r = rng(81); P.rect(0, 0, 256, 256, { c: '#868d94', h: 0.5, r: 0.55, m: 0.3 });
  for (let x = 0; x < 256; x += 32) { P.rect(x, 0, 2.5, 256, { c: '#98a2ac', h: 0.75 }); P.rect(x + 2.5, 0, 29.5, 256, { c: `rgba(${r() < 0.5 ? '20,28,40' : '210,220,232'},${r() * 0.1})` }); }
  P.blotch(12, 80, 0.07, 83, '20,24,30', '200,210,220'); P.noise(0.04, 0.01, 85); return P.maps({ bump: 2 });
}

export function texBark() {
  const P = new Painter(128, 256), r = rng(91); P.rect(0, 0, 128, 256, { c: '#8f8a78', h: 0.5, r: 0.92, m: 0 });
  for (let i = 0; i < 70; i++) { const x = r() * 128, y = r() * 256, w = 8 + r() * 22, h = 12 + r() * 34, t = r(); for (const ox of [0, 128]) P.put({ c: t < 0.4 ? '#b9b49c' : t < 0.7 ? '#6f6a58' : '#a39a7c', h: 0.4 + t * 0.3 }, g => { g.beginPath(); g.ellipse(x - ox, y, w / 2, h / 2, r() * 0.6, 0, 7); g.fill(); }); }
  P.noise(0.08, 0.03, 93); return P.maps({ bump: 2 });
}

// a cluster of leaves; colour and cut-out mask are separate so the edges never turn dark
export function texLeaves() {
  const N = 512, c = cv(N, N), g = c.getContext('2d'), m = cv(N, N), k = m.getContext('2d'), r = rng(101);
  g.fillStyle = '#44702a'; g.fillRect(0, 0, N, N); k.fillStyle = '#000'; k.fillRect(0, 0, N, N); k.fillStyle = '#fff';
  for (let i = 0; i < 1050; i++) {
    const a = r() * 6.283, d = Math.pow(r(), 0.6) * 232, x = N / 2 + Math.cos(a) * d, y = N / 2 + Math.sin(a) * d * 0.95, s = 8 + r() * 8, t = r(), rot = r() * 6.283;
    for (const q of [g, k]) {
      q.save(); q.translate(x, y); q.rotate(rot); if (q === g) q.fillStyle = `rgb(${44 + t * 62 | 0},${78 + t * 68 | 0},${22 + t * 30 | 0})`;
      q.beginPath(); q.moveTo(0, -s); q.quadraticCurveTo(s * 0.9, -s * 0.3, s * 0.5, s * 0.5); q.lineTo(0, s * 0.8); q.lineTo(-s * 0.5, s * 0.5); q.quadraticCurveTo(-s * 0.9, -s * 0.3, 0, -s); q.fill();
      if (q === g) { q.strokeStyle = 'rgba(200,220,140,.28)'; q.lineWidth = 0.8; q.beginPath(); q.moveTo(0, -s * 0.8); q.lineTo(0, s * 0.7); q.stroke(); } q.restore();
    }
  }
  const mk = (canvas, srgb) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; };
  return { map: mk(c, true), alphaMap: mk(m, false) };
}

// one metre of wrought-iron railing as a cut-out mask (bars, top rail, a scroll in each panel)
export function texRail() {
  const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.fillStyle = g.strokeStyle = '#fff';
  g.fillRect(0, 0, 256, 12); g.fillRect(0, 34, 256, 6); g.fillRect(0, 216, 256, 6); g.fillRect(0, 246, 256, 10);
  for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 13, 0, 6, 256);
  g.lineWidth = 5; for (let i = 0; i < 4; i++) { const x = i * 64 + 32; g.beginPath(); g.arc(x, 23, 8, 0, 7); g.stroke(); g.beginPath(); g.ellipse(x, 128, 13, 62, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(x, 128, 9, 0, 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
export function texStripes() {                                         // awning cloth: 40 cm repeat
  const c = cv(64, 64), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, 32, 64); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, 64, 5);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function texGrate() {                                           // cast-iron grate around the foot of a tree
  const c = cv(128, 128), g = c.getContext('2d'); g.fillStyle = '#34322d'; g.fillRect(0, 0, 128, 128); g.translate(64, 64); g.strokeStyle = '#0d0d0c'; g.lineWidth = 3;
  for (let i = 0; i < 28; i++) { g.rotate(Math.PI / 14); for (const r of [26, 40, 52]) { g.beginPath(); g.moveTo(r, -2); g.lineTo(r + 9, -2); g.stroke(); } }
  g.fillStyle = '#4a4033'; g.beginPath(); g.arc(0, 0, 20, 0, 7); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function texPosters() {                                         // the bills pasted round a Morris column
  const c = cv(512, 256), g = c.getContext('2d'), r = rng(131), cols = ['#b3202a', '#e8c23a', '#1f4f8f', '#e9e4d6', '#2c6b4a', '#111316', '#d86a1f'];
  g.fillStyle = '#23352b'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 6; i++) { const x = i * 85.3 + 5, col = cols[Math.floor(r() * cols.length)]; g.fillStyle = col; g.fillRect(x, 14, 76, 228); g.fillStyle = col === '#e9e4d6' || col === '#e8c23a' ? '#16181b' : '#f3efe4'; g.fillRect(x + 8, 28 + r() * 30, 60, 10 + r() * 18); g.fillRect(x + 8, 150 + r() * 40, 40 + r() * 20, 6); g.fillRect(x + 8, 205, 60, 4); g.globalAlpha = 0.35; g.beginPath(); g.arc(x + 38, 110, 22 + r() * 10, 0, 7); g.fill(); g.globalAlpha = 1; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// What glows at night on an upper floor: the four windows of texFloor, lit from inside (curtains, a lamp, a ceiling).
// main.js switches each window of each floor on or off with a hash, so no two buildings show the same pattern.
export function texLit() {
  const c = document.createElement('canvas'); c.width = BAY * 4; c.height = 256; const g = c.getContext('2d'), r = rng(77); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, 256);
  for (let b = 0; b < 4; b++) { const x = b * BAY + 76 + 5, y = 52 + 5, w = 104 - 10, h = 256 - 52 - 14 - 8, warm = ['#ffd9a0', '#ffe7c4', '#ffc98a', '#f6e2c8'][b];
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, warm); gr.addColorStop(1, '#8a5a2c'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(60,30,10,.55)'; if (b % 2) { g.fillRect(x, y, w * 0.24, h); g.fillRect(x + w * 0.76, y, w * 0.24, h); } else g.fillRect(x, y + h * 0.55, w, h * 0.45);       // curtains, or a balcony rail in front
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x + w / 2 - 3, y, 6, h); for (let k = 1; k < 3; k++) g.fillRect(x, y + h * k / 3 - 1.5, w, 3); if (r() < 0.5) { g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x + w * (0.3 + r() * 0.4), y + h * 0.3, 7, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t;
}

/* What a road looks like from ten metres: lighter and darker stretches, repair patches edged with tar, cracks, oil where cars wait,
   manhole covers. One grey map (128 = unchanged) laid over the photo of the asphalt in world space, so the grain no longer reads as a flat tint. */
export function texRoadWear(size = 1024) {
  const c = cv(size, size), g = c.getContext('2d'), r = rng(977), S = size, wrap = draw => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.save(); g.translate(ox, oy); draw(); g.restore(); } };
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) { const x = r() * S, y = r() * S, rad = 60 + r() * 190, v = r() < 0.5 ? 60 : 200, a = 0.1 + r() * 0.12; wrap(() => { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${v},${v},${v},${a})`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }); }
  for (let i = 0; i < 16; i++) { const x = r() * S, y = r() * S, w = 30 + r() * 110, h = 20 + r() * 70, a = r() * Math.PI, v = 86 + r() * 26; wrap(() => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = 'rgba(52,52,52,.9)'; g.lineWidth = 2.2; g.strokeRect(-w / 2, -h / 2, w, h); g.restore(); }); }
  for (let i = 0; i < 46; i++) { let x = r() * S, y = r() * S, a = r() * Math.PI * 2; const n = 10 + Math.floor(r() * 22), pts = [[x, y]]; for (let k = 0; k < n; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * (8 + r() * 14); y += Math.sin(a) * (8 + r() * 14); pts.push([x, y]); } wrap(() => { g.strokeStyle = `rgba(48,48,48,${0.45 + r() * 0.4})`; g.lineWidth = 0.9 + r() * 1.3; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.stroke(); }); }
  for (let i = 0; i < 26; i++) { const x = r() * S, y = r() * S, rx = 8 + r() * 26, ry = 6 + r() * 14, a = r() * Math.PI; wrap(() => { g.save(); g.translate(x, y); g.rotate(a); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, 'rgba(40,40,44,.5)'); gr.addColorStop(1, 'rgba(40,40,44,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore(); }); }
  for (let i = 0; i < 5; i++) { const x = r() * S, y = r() * S; wrap(() => { g.fillStyle = 'rgb(74,74,76)'; g.beginPath(); g.arc(x, y, 8.5, 0, 7); g.fill(); g.strokeStyle = 'rgb(40,40,42)'; g.lineWidth = 1.6; g.stroke(); g.strokeStyle = 'rgba(150,150,150,.5)'; g.lineWidth = 0.8; g.beginPath(); g.arc(x, y, 5, 0, 7); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.moveTo(x, y - 7); g.lineTo(x, y + 7); g.stroke(); }); }
  const d = g.getImageData(0, 0, S, S), p = d.data; for (let i = 0; i < p.length; i += 4) { const n = (r() - 0.5) * 9; p[i] += n; p[i + 1] += n; p[i + 2] += n; } g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t;
}
