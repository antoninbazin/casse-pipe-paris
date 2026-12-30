// Procedural PBR textures: every surface is painted three times at once (colour, relief, roughness/metal),
// the relief is then turned into a normal map. No image files to download.
import * as THREE from 'three/webgpu';

export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const cv = (w, h) => { if (typeof document === 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const grey = v => { const g = Math.max(0, Math.min(255, Math.round(v * 255))); return `rgb(${g},${g},${g})`; };
const orm = (r, m) => `rgb(0,${Math.round(Math.max(0, Math.min(1, r)) * 255)},${Math.round(Math.max(0, Math.min(1, m)) * 255)})`;

// the photographed grain: brightness around its own average, -1..1
let GRAIN = null;
export function setGrain(img) { try { const S = 512, c = cv(S, S), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, S, S); const p = g.getImageData(0, 0, S, S).data, d = new Float32Array(S * S); let m = 0; for (let i = 0; i < d.length; i++) { d[i] = (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3; m += d[i] / d.length; } for (let i = 0; i < d.length; i++) d[i] = (d[i] - m) / m; GRAIN = { d, s: S }; } catch (e) { GRAIN = null; } }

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
    const w = this.w, h = this.h, src = this.H.getImageData(0, 0, w, h).data, out = cv(w, h), g = out.getContext('2d'), id = g.createImageData(w, h), d = new Uint32Array(id.data.buffer), H = new Float32Array(w * h), k = strength / 1020;
    for (let i = 0; i < H.length; i++) H[i] = src[i * 4];
    for (let y = 0; y < h; y++) {
      const y0 = (y ? y - 1 : wrapY ? h - 1 : 0) * w, y1 = y * w, y2 = (y < h - 1 ? y + 1 : wrapY ? 0 : h - 1) * w;
      for (let x = 0; x < w; x++) {
        const l = x ? x - 1 : w - 1, r = x < w - 1 ? x + 1 : 0, a = H[y0 + l], b = H[y0 + r], c = H[y2 + l], e = H[y2 + r], nx = (a + 2 * H[y1 + l] + c - b - 2 * H[y1 + r] - e) * k, ny = (c + 2 * H[y2 + x] + e - a - 2 * H[y0 + x] - b) * k, q = 127.5 / Math.sqrt(nx * nx + ny * ny + 1);
        d[y1 + x] = 0xff000000 | (q + 127.5) << 16 | (ny * q + 127.5) << 8 | (nx * q + 127.5);
      }
    }
    g.putImageData(id, 0, 0); return out;
  }
  // the grain of a photographed stone laid over the painting: colour and relief (setGrain gives the photograph; without it, nothing changes)
  grain(amount = 0.8, relief = 0.05, k = 1) {
    if (!GRAIN) return; const { w, h } = this, id = this.C.getImageData(0, 0, w, h), d = id.data, hd = this.H.getImageData(0, 0, w, h), e = hd.data, G = GRAIN.d, S = GRAIN.s;
    for (let y = 0; y < h; y++) { const gy = (Math.floor(y * k) % S) * S; for (let x = 0; x < w; x++) { const v = G[gy + Math.floor(x * k) % S], i = (y * w + x) * 4, m = 1 + v * amount; d[i] *= m; d[i + 1] *= m; d[i + 2] *= m; e[i] = e[i] + v * relief * 255; } }
    this.C.putImageData(id, 0, 0); this.H.putImageData(hd, 0, 0);
  }
  // -> { map, normalMap, roughnessMap (also the metalness map) }
  maps(o = {}) {
    const mk = (canvas, srgb) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = o.clampY ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = o.aniso || 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
    return { map: mk(this.C.canvas, true), normalMap: mk(this.normalCanvas(o.bump || 2.2, !o.clampY), false), roughnessMap: mk(this.R.canvas, false) };
  }
}

const STONE = '#d9cdb5', STONE_L = '#e6dcc8', STONE_D = '#bfb298', IRON = '#15171a', WOODW = '#ece8de';
const BAY = 256;                                                       // pixels per 3 m bay; four bays per texture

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
  P.blotch(40, 120, 0.05, 15, '70,60,44'); P.noise(0.03, 0.004, 17); P.grain(0.9, 0.06); return P.maps({ bump: 1.3 });
}

// plain rendered wall for small or low buildings
export function texPlaster() {                                         // 9 m tile
  const P = new Painter(512, 512), r = rng(29); P.rect(0, 0, 512, 512, { c: '#d6cebd', h: 0.5, r: 0.93, m: 0 });
  for (let i = 0; i < 26; i++) P.rect(r() * 512, r() * 512, 20 + r() * 150, 12 + r() * 90, { c: `rgba(${r() < 0.5 ? '96,86,68' : '244,238,224'},${0.02 + r() * 0.045})` });      // patches of a newer coat
  for (let i = 0; i < 60; i++) { const x = r() * 512, h = 60 + r() * 300; P.rect(x, r() * 512, 1 + r() * 5, h, { c: `rgba(58,52,42,${0.015 + r() * 0.03})` }); }                          // what the rain leaves
  for (let y = 0; y < 512; y += 170.6) P.rect(0, y, 512, 1.4, { c: 'rgba(70,62,48,.28)', h: 0.42 });
  P.noise(0.035, 0.008, 25); P.grain(0.8, 0.06); return P.maps({ bump: 1.1 });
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
