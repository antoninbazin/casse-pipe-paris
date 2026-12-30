// The pictures of the town, of the ground and of the cars, painted at start in a worker and packed two by two: colour + mask, and normal + roughness + metal.
import * as T from './tex.js';
import * as F from './fronttex.js';
import { TOWN, GROUND } from './layers.js';
import { CARS, skin } from './carskin.js';

const cv = T.cv, ctx = c => c.getContext('2d', { willReadFrequently: true });
const read = (src, w, h, box) => { const c = cv(w, h), g = ctx(c); g.imageSmoothingQuality = 'high'; if (box) g.drawImage(src, box[0], box[1], box[2], box[3], 0, 0, w, h); else g.drawImage(src, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
// writes one picture into the arrays, bottom row first. col: canvas; nor, rgh: canvas or null; mask: canvas (its brightness, or its opacity)
function pack(A, B, i, w, h, { col, nor, rgh, mask, alpha, r = 0.8, m = 0, tint }) {
  const c = read(col, w, h), n = nor && read(nor, w, h), q = rgh && read(rgh, w, h), k = mask && read(mask, w, h), o0 = i * w * h * 4;
  for (let y = 0; y < h; y++) { let o = o0 + (h - 1 - y) * w * 4, s = y * w * 4; for (let x = 0; x < w; x++, o += 4, s += 4) { A[o] = c[s]; A[o + 1] = c[s + 1]; A[o + 2] = c[s + 2]; A[o + 3] = k ? Math.max(k[s], k[s + 1], k[s + 2]) : alpha ? c[s + 3] : 255; if (tint) { A[o] = tint[0]; A[o + 1] = tint[1]; A[o + 2] = tint[2]; } if (n) { B[o] = n[s]; B[o + 1] = n[s + 1]; } else { B[o] = B[o + 1] = 128; } if (q) { B[o + 2] = q[s + 1]; B[o + 3] = q[s + 2]; } else { B[o + 2] = r * 255; B[o + 3] = m * 255; } } }
}
const maps = t => ({ col: t.map.image, nor: t.normalMap.image, rgh: t.roughnessMap.image });

export function paintTown(w, h) {
  const n = TOWN.length, A = new Uint8Array(w * h * 4 * n), B = new Uint8Array(w * h * 4 * n), rooms = F.texRooms().image, signs = F.texSigns().image;
  const P = {
    s0: () => ({ ...maps(F.texStorey('stone', false, 11)), mask: F.texGlow('stone').image }), s1: () => ({ ...maps(F.texStorey('stone', true, 12)), mask: F.texGlow('stone').image }), k0: () => ({ ...maps(F.texStorey('brick', false, 13)), mask: F.texGlow('brick').image }), p0: () => ({ ...maps(F.texStorey('plain', false, 14)), mask: F.texGlow('plain').image }), w0: () => ({ ...maps(F.texStorey('glass', false, 15)), mask: F.texGlow('glass').image }), w1: () => ({ ...maps(F.texStorey('glass', true, 16)), mask: F.texGlow('glass').image }),
    gA: () => maps(F.texStreet(0)), gB: () => maps(F.texStreet(1)), gC: () => maps(F.texStreet(2)), gD: () => maps(F.texStreet(3)), st: () => maps(T.texStone()), pl: () => maps(T.texPlaster()), zn: () => maps(T.texZinc()), rf: () => maps(T.texRoof()),
    sign: () => ({ col: half(signs, 0) }), sign2: () => ({ col: half(signs, 1) }), awn: () => ({ col: T.texStripes().image }), flat: () => { const c = cv(8, 8), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 8); return { col: c, r: 0.9 }; },
    // the eight kinds of shops seen from the street, one above the other: the back of the room, and the goods in front
    far: () => { const c = cv(1024, 512), g = c.getContext('2d'); for (let k = 0; k < 8; k++) for (let j = 0; j < 3; j++) { const X = (k % 4) * 256, Y = Math.floor(k / 4) * 256, x = j * 341.4, y = k * 64; g.drawImage(rooms, X, Y + 11, 256, 211, x, y, 341.4, 64); g.drawImage(rooms, X, Y + 512, 256, 256, x, y + 8, 341.4, 56); } g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, 1024, 512); return { col: c, r: 0.2, m: 0.1 }; },
    rail: () => ({ col: T.texRail().image, mask: T.texRail().image, tint: [40, 44, 50] }), rails: () => ({ col: F.texRails().image, mask: F.texRails().image, tint: [40, 44, 50] }), flag: () => ({ col: F.texFlags().image, alpha: true }),
  };
  TOWN.forEach((k, i) => pack(A, B, i, w, h, P[k]())); return { A, B, w, h, n };
}
const half = (c, k) => { const o = cv(c.width, c.height / 2), g = o.getContext('2d'); g.drawImage(c, 0, k * c.height / 2, c.width, c.height / 2, 0, 0, c.width, c.height / 2); return o; };

// img: the photographs (ImageBitmap by name)
export function paintGround(s, img) {
  const n = GROUND.length, A = new Uint8Array(s * s * 4 * n), B = new Uint8Array(s * s * 4 * n), photo = (k, old) => (img[k + '_d'] && img[k + '_n'] && img[k + '_r'] ? { col: img[k + '_d'], nor: img[k + '_n'], rgh: img[k + '_r'] } : maps(old())), P = { asphalt: () => photo('asphalt', T.texAsphalt), cobble: () => photo('cobble', T.texCobble), paving: () => photo('paving', T.texPaving), kerb: () => maps(T.texKerb()), grass: () => maps(T.texGrass()), st: () => maps(T.texStone()), flat: () => { const c = cv(8, 8), g = c.getContext('2d'); g.fillStyle = '#e9e7df'; g.fillRect(0, 0, 8, 8); return { col: c, r: 0.6 }; } };
  GROUND.forEach((k, i) => pack(A, B, i, s, s, P[k]())); return { A, B, w: s, h: s, n };
}
// the skins, one per model, then the wheels. Colour + how much is bodywork; roughness, metal, lamps
export function paintCars(s) {
  const K = Object.keys(CARS), n = K.length + 1, q = s / 2, A = new Uint8Array(s * s * 4 * n), B = new Uint8Array(q * q * 4 * n);
  K.forEach((k, i) => { const { colour, paint, shine } = skin(CARS[k], s), c = read(colour, s, s), p = read(paint, s, s), a = read(paint, q, q), e = read(shine, q, q); for (let y = 0; y < s; y++) { let o = (i * s * s + (s - 1 - y) * s) * 4, j = y * s * 4; for (let x = 0; x < s; x++, o += 4, j += 4) { A[o] = c[j]; A[o + 1] = c[j + 1]; A[o + 2] = c[j + 2]; A[o + 3] = p[j]; } } for (let y = 0; y < q; y++) { let o = (i * q * q + (q - 1 - y) * q) * 4, j = y * q * 4; for (let x = 0; x < q; x++, o += 4, j += 4) { B[o] = a[j + 1]; B[o + 1] = a[j + 2]; B[o + 2] = e[j]; B[o + 3] = 255; } } });
  const w = read(rims(), s, s), i = K.length; for (let y = 0; y < s; y++) { let o = (i * s * s + (s - 1 - y) * s) * 4, j = y * s * 4; for (let x = 0; x < s; x++, o += 4, j += 4) { A[o] = w[j]; A[o + 1] = w[j + 1]; A[o + 2] = w[j + 2]; A[o + 3] = 0; } } for (let o = i * q * q * 4; o < B.length; o += 4) { B[o] = 82; B[o + 1] = 170; B[o + 2] = 0; B[o + 3] = 255; }
  return { A, B, w: s, h: s, n, wb: q };
}
// stone seen from thirty centimetres: brightness, and the two slopes
export function paintDetail(s, img) {
  const src = img.stone_d ? read(img.stone_d, s, s) : null, H = new Float32Array(s * s), o = new Uint8Array(s * s * 4), r = T.rng(9); let m = 0; for (let i = 0; i < H.length; i++) { H[i] = src ? (src[i * 4] + src[i * 4 + 1] + src[i * 4 + 2]) / 765 : r(); m += H[i] / H.length; }
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const at = (a, b) => H[((b + s) % s) * s + (a + s) % s], i = y * s + x, k = i * 4; o[k] = 127 + (H[i] - m) / m * 210; o[k + 1] = 127 + (at(x - 1, y) - at(x + 1, y)) * 420; o[k + 2] = 127 + (at(x, y + 1) - at(x, y - 1)) * 420; o[k + 3] = 255; for (let q = 0; q < 3; q++) o[k + q] = Math.max(0, Math.min(255, o[k + q])); } return { A: o, w: s, h: s };
}
// five wheels in one picture (4 x 2 squares of 128)
function rims() { const c = cv(512, 256), g = c.getContext('2d'); {                                       // five wheels in one picture: twin spokes, steel with its cover, ten spokes, forged with a red caliper, chromed hubcap
  const cell = (i, f) => { g.save(); g.translate((i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 64); g.beginPath(); g.arc(0, 0, 63.5, 0, 7); g.clip(); g.fillStyle = '#0b0b0c'; g.fillRect(-64, -64, 128, 128); f(); g.restore(); }, disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }, ring = (r, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }, brake = c => { disc(42, '#5b5f63'); ring(36, 1, '#43474b'); ring(30, 1, '#43474b'); disc(20, '#1a1b1d'); g.fillStyle = c; g.beginPath(); g.arc(0, 0, 45, -0.7, 0.5); g.arc(0, 0, 27, 0.5, -0.7, true); g.fill(); }, spokes = (n, w0, w1, c, d, off = 0) => { for (let k = 0; k < n; k++) { g.save(); g.rotate(k / n * 6.2832 + off); g.fillStyle = d; g.beginPath(); g.moveTo(-w0 - 1.5, -8); g.lineTo(-w1 - 1.5, -60); g.lineTo(w1 + 1.5, -60); g.lineTo(w0 + 1.5, -8); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(-w0, -8); g.lineTo(-w1, -60); g.lineTo(w1, -60); g.lineTo(w0, -8); g.fill(); g.restore(); } }, hub = (c, n = 5) => { disc(13, c); for (let k = 0; k < n; k++) { g.fillStyle = '#33363a'; g.beginPath(); g.arc(Math.cos(k / n * 6.2832) * 9, Math.sin(k / n * 6.2832) * 9, 1.7, 0, 7); g.fill(); } disc(5, '#2a2c2f'); };
  cell(0, () => { brake('#3a3c3f'); spokes(5, 4, 3, '#c4c8cd', '#6d7175', -0.13); spokes(5, 4, 3, '#b4b9be', '#6d7175', 0.13); ring(59, 7, '#c9cdd2'); hub('#a8adb2'); });
  cell(1, () => { disc(60, '#a9adb1'); ring(59, 6, '#c3c7cb'); for (let k = 0; k < 10; k++) { g.save(); g.rotate(k * 0.6283); g.fillStyle = '#26282a'; g.beginPath(); g.ellipse(0, -40, 5.5, 11, 0, 0, 7); g.fill(); g.restore(); } disc(22, '#bcc0c4'); ring(22, 1.5, '#85898d'); disc(8, '#8d9195'); });
  cell(2, () => { brake('#54585c'); spokes(10, 3.4, 2.6, '#9da2a8', '#4e5256'); ring(59, 7, '#b3b8bd'); ring(54, 1.2, '#6c7074'); hub('#8d9297'); });
  cell(3, () => { brake('#c01c14'); spokes(5, 6, 9, '#2b2d30', '#0c0c0d'); for (let k = 0; k < 5; k++) { g.save(); g.rotate(k * 1.25664); g.fillStyle = '#0c0c0d'; g.beginPath(); g.moveTo(0, -30); g.lineTo(-5.5, -61); g.lineTo(5.5, -61); g.fill(); g.restore(); } ring(59, 6, '#3a3d41'); ring(62, 1.5, '#d8b04a'); hub('#26282b'); });
  cell(4, () => { disc(63, '#efe6d2'); disc(48, '#d6dadd'); ring(48, 2, '#8a8e92'); const q = g.createRadialGradient(-8, -10, 2, 0, 0, 40); q.addColorStop(0, '#ffffff'); q.addColorStop(0.5, '#aeb3b8'); q.addColorStop(1, '#e8ebed'); disc(36, q); ring(24, 1.5, '#7c8084'); disc(9, '#b3202a'); });
} return c; }
