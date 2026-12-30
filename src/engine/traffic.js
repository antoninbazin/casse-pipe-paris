// Life in the streets: cars, vans, buses and motorcycles driving on the real street network, cars parked along
// the kerbs, people walking on the pavements. Every model is generic (no make, no logo) and drawn with instancing.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft, box as boxR } from './shape.js';
import { segDist, segIndex, pointIndex } from './city.js';
import { rng } from './tex.js';
import { buildBike } from './bike.js';
import { CARS, buildCar, carGlow } from './cars.js';

const std = o => new THREE.MeshStandardNodeMaterial(o), glow = (r, g, b) => new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(r, g, b) });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// a group of ordinary meshes -> one instanced mesh per material
function bake(group, cap, shadow) {
  group.updateMatrixWorld(true); const by = new Map();
  group.traverse(o => {
    if (!o.isMesh || !o.visible) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv' && k !== 'color') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(g.attributes.position.count * 2, 2));
    if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g);
  });
  const out = [];
  for (const [mat, list] of by) { const im = new THREE.InstancedMesh(mergeGeometries(list), mat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = shadow ? shadow(mat) : true; im.receiveShadow = true; if (mat.userData.tint) im.layers.enable(1); out.push(im); }
  return out;
}

// ---------- generic vehicles ----------
const cvs = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const rimT = cvs(512, 256, g => {                                       // five wheels in one picture: twin spokes, steel with its cover, ten spokes, forged with a red caliper, chromed hubcap
  const cell = (i, f) => { g.save(); g.translate((i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 64); g.beginPath(); g.arc(0, 0, 63.5, 0, 7); g.clip(); g.fillStyle = '#0b0b0c'; g.fillRect(-64, -64, 128, 128); f(); g.restore(); }, disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }, ring = (r, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }, brake = c => { disc(42, '#5b5f63'); ring(36, 1, '#43474b'); ring(30, 1, '#43474b'); disc(20, '#1a1b1d'); g.fillStyle = c; g.beginPath(); g.arc(0, 0, 45, -0.7, 0.5); g.arc(0, 0, 27, 0.5, -0.7, true); g.fill(); }, spokes = (n, w0, w1, c, d, off = 0) => { for (let k = 0; k < n; k++) { g.save(); g.rotate(k / n * 6.2832 + off); g.fillStyle = d; g.beginPath(); g.moveTo(-w0 - 1.5, -8); g.lineTo(-w1 - 1.5, -60); g.lineTo(w1 + 1.5, -60); g.lineTo(w0 + 1.5, -8); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(-w0, -8); g.lineTo(-w1, -60); g.lineTo(w1, -60); g.lineTo(w0, -8); g.fill(); g.restore(); } }, hub = (c, n = 5) => { disc(13, c); for (let k = 0; k < n; k++) { g.fillStyle = '#33363a'; g.beginPath(); g.arc(Math.cos(k / n * 6.2832) * 9, Math.sin(k / n * 6.2832) * 9, 1.7, 0, 7); g.fill(); } disc(5, '#2a2c2f'); };
  cell(0, () => { brake('#3a3c3f'); spokes(5, 4, 3, '#c4c8cd', '#6d7175', -0.13); spokes(5, 4, 3, '#b4b9be', '#6d7175', 0.13); ring(59, 7, '#c9cdd2'); hub('#a8adb2'); });
  cell(1, () => { disc(60, '#a9adb1'); ring(59, 6, '#c3c7cb'); for (let k = 0; k < 10; k++) { g.save(); g.rotate(k * 0.6283); g.fillStyle = '#26282a'; g.beginPath(); g.ellipse(0, -40, 5.5, 11, 0, 0, 7); g.fill(); g.restore(); } disc(22, '#bcc0c4'); ring(22, 1.5, '#85898d'); disc(8, '#8d9195'); });
  cell(2, () => { brake('#54585c'); spokes(10, 3.4, 2.6, '#9da2a8', '#4e5256'); ring(59, 7, '#b3b8bd'); ring(54, 1.2, '#6c7074'); hub('#8d9297'); });
  cell(3, () => { brake('#c01c14'); spokes(5, 6, 9, '#2b2d30', '#0c0c0d'); for (let k = 0; k < 5; k++) { g.save(); g.rotate(k * 1.25664); g.fillStyle = '#0c0c0d'; g.beginPath(); g.moveTo(0, -30); g.lineTo(-5.5, -61); g.lineTo(5.5, -61); g.fill(); g.restore(); } ring(59, 6, '#3a3d41'); ring(62, 1.5, '#d8b04a'); hub('#26282b'); });
  cell(4, () => { disc(63, '#efe6d2'); disc(48, '#d6dadd'); ring(48, 2, '#8a8e92'); const q = g.createRadialGradient(-8, -10, 2, 0, 0, 40); q.addColorStop(0, '#ffffff'); q.addColorStop(0.5, '#aeb3b8'); q.addColorStop(1, '#e8ebed'); disc(36, q); ring(24, 1.5, '#7c8084'); disc(9, '#b3202a'); });
});
const blobT = cvs(64, 64, g => { const r = g.createRadialGradient(32, 32, 3, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.9)'); r.addColorStop(0.62, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const spokeT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.translate(64, 64); g.strokeStyle = '#fff'; g.lineWidth = 1.6; for (let i = 0; i < 14; i++) { g.rotate(Math.PI / 7); g.beginPath(); g.moveTo(-62, 0); g.lineTo(62, 0); g.stroke(); } g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); return new THREE.CanvasTexture(c); })();
const tinted = m => { m.userData.tint = true; return m; };                                   // this material takes the colour of each instance
const VM = {
  paint: tinted(new THREE.MeshPhysicalNodeMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 })), glass: std({ color: 0x11161b, roughness: 0.05, metalness: 0.92 }), rubber: std({ color: 0x0e0e0f, roughness: 0.88, metalness: 0 }),
  alloy: std({ color: 0xc2c6cb, roughness: 0.28, metalness: 1 }), trim: std({ color: 0x151618, roughness: 0.62, metalness: 0.1 }), rim: std({ map: rimT, roughness: 0.32, metalness: 0.6 }),
  blob: new THREE.MeshBasicNodeMaterial({ map: blobT, transparent: true, depthWrite: false, fog: false, opacity: 0.62 }), head: glow(1.7, 1.65, 1.5), tail: glow(1.35, 0.08, 0.05), amber: glow(1.7, 0.75, 0.05),
  cloth: tinted(std({ color: 0xffffff, roughness: 0.86, metalness: 0 })), skin: std({ color: 0xd6a07c, roughness: 0.8, metalness: 0 }), dark: std({ color: 0x1b1e24, roughness: 0.85, metalness: 0 }), frame: std({ color: 0x2c3036, roughness: 0.4, metalness: 0.7 }), shell: std({ color: 0xe9e9e4, roughness: 0.35, metalness: 0 }),
  flash: glow(0.2, 0.5, 3.2),
  spoke: std({ color: 0xaeb3b9, roughness: 0.4, metalness: 0.8, alphaMap: spokeT, alphaTest: 0.5, side: THREE.DoubleSide }),
};
// a commuter bicycle and its rider
function velo() {
  const g = new THREE.Group(), V = (x, y, z) => new THREE.Vector3(x, y, z), Yv = V(0, 1, 0), add = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
  const rod = (a, b, r, mat, cap) => { const d = b.clone().sub(a), o = add(cap ? new THREE.CapsuleGeometry(r, d.length(), 3, 8) : new THREE.CylinderGeometry(r, r, d.length(), 6), mat); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(Yv, d.normalize()); };
  for (const z of [-0.52, 0.52]) { add(new THREE.TorusGeometry(0.33, 0.018, 5, 20).rotateY(Math.PI / 2), VM.rubber, 0, 0.35, z); add(new THREE.CircleGeometry(0.325, 16).rotateY(Math.PI / 2), VM.spoke, 0, 0.35, z); }
  const bb = V(0, 0.3, -0.03), st = V(0, 0.9, -0.2), ht = V(0, 0.96, 0.36), hb = V(0, 0.72, 0.41), ra = V(0, 0.35, -0.52), fa = V(0, 0.35, 0.52), F = VM.frame;
  rod(bb, st, 0.017, F); rod(V(0, 0.86, -0.19), ht, 0.016, F); rod(bb, hb, 0.02, F); rod(bb, ra, 0.012, F); rod(V(0, 0.84, -0.18), ra, 0.011, F); rod(hb, fa, 0.014, F); rod(hb, V(0, 1.05, 0.34), 0.014, F); rod(V(-0.25, 1.05, 0.34), V(0.25, 1.05, 0.34), 0.012, F); rod(V(-0.1, 0.44, 0.03), V(0.1, 0.16, -0.09), 0.01, F);
  add(new THREE.BoxGeometry(0.13, 0.05, 0.27), VM.trim, 0, 0.95, -0.22); add(new THREE.BoxGeometry(0.02, 0.012, 0.5), VM.trim, 0, 0.71, -0.5); add(new THREE.PlaneGeometry(1.1, 2.2).rotateX(-Math.PI / 2), VM.blob, 0, 0.03, 0);
  rod(V(0, 1.0, -0.2), V(0, 1.4, 0.08), 0.135, VM.cloth, true); g.children[g.children.length - 1].scale.x = 1.2; add(new THREE.SphereGeometry(0.1, 10, 8), VM.skin, 0, 1.6, 0.17); add(new THREE.SphereGeometry(0.118, 10, 6, 0, 6.2832, 0, 1.75).rotateX(0.25), VM.shell, 0, 1.615, 0.165);
  for (const s of [-1, 1]) { rod(V(s * 0.17, 1.4, 0.07), V(s * 0.23, 1.08, 0.34), 0.042, VM.cloth, true); add(new THREE.SphereGeometry(0.045, 6, 5), VM.skin, s * 0.23, 1.07, 0.35); }
  rod(V(0.09, 0.98, -0.18), V(0.1, 0.62, 0.1), 0.065, VM.dark, true); rod(V(0.1, 0.62, 0.1), V(0.1, 0.19, -0.08), 0.045, VM.skin, true); rod(V(-0.09, 0.98, -0.18), V(-0.1, 0.78, 0.2), 0.065, VM.dark, true); rod(V(-0.1, 0.78, 0.2), V(-0.1, 0.47, 0.04), 0.045, VM.skin, true);
  for (const p of [[0.1, 0.15, -0.05], [-0.1, 0.43, 0.07]]) add(new THREE.BoxGeometry(0.09, 0.06, 0.24), VM.trim, p[0], p[1], p[2]);
  return g;
}
const CAR_COLS = [0xe9e9e5, 0xe9e9e5, 0x0e0f11, 0x15171a, 0x5d6166, 0x8f9397, 0xa9adb1, 0x2a2d31, 0x16294a, 0x7a1418, 0x21402f, 0xa59d8b, 0x2f5588, 0xa3231c, 0x4b5a45].map(h => new THREE.Color(h));
const BUS_COLS = [0x1f8f78, 0x1f8f78, 0x187a68].map(h => new THREE.Color(h)), MOTO_COLS = [0x2b3138, 0x16171a, 0x7a1420, 0x1c2f4d, 0xd9d9d6, 0x2e4a39].map(h => new THREE.Color(h));
const JACKET = new THREE.Color(0x1c1f24), JEANS = new THREE.Color(0x1f2a3d), SHELL = new THREE.Color(0xeeeeea), HELMS = [0xeeeeea, 0x16171a, 0xa8322b, 0x1c2f4d, 0xd9b23a, 0xeeeeea].map(h => new THREE.Color(h));

// ---------- people ----------
// A walker is put together from instanced parts: chest, head, hair (short, long, a cap), sometimes the skirts of a coat, and limbs that bend at the
// knee and at the elbow. Each part takes a colour per person.
function people(cap, q) {
  const mats = { cloth: std({ color: 0xffffff, roughness: 0.88, metalness: 0 }), vc: std({ color: 0xffffff, roughness: 0.72, metalness: 0, vertexColors: true }), hair: std({ color: 0xffffff, roughness: 0.6, metalness: 0 }) }, W = [1, 1, 1];
  const tint = (g, c) => { const o = g.index ? g.toNonIndexed() : g, n = o.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); o.setAttribute('color', new THREE.BufferAttribute(a, 3)); for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) o.deleteAttribute(k); return o; };
  const up = (secs, n = q ? 14 : 9, sub = q ? 3 : 2) => loft(secs, { n, sub }).rotateX(-Math.PI / 2), sph = (rx, ry, rz, x, y, z, ws = 14, hs = 10, ...r) => new THREE.SphereGeometry(1, q ? ws : 9, q ? hs : 7, ...r).scale(rx, ry, rz).translate(x, y, z);
  // sections of a body part, from the ground up: [height, backward, width, depth, squareness]
  const torso = up([[0.765, 0, 0.335, 0.215, 2.7], [0.8, 0, 0.345, 0.222, 2.7], [0.92, 0, 0.335, 0.215, 2.5], [1.05, 0, 0.3, 0.195, 2.4], [1.2, 0.006, 0.345, 0.22, 2.5], [1.34, 0.004, 0.4, 0.225, 2.7], [1.425, -0.004, 0.41, 0.18, 2.9], [1.475, -0.004, 0.23, 0.14, 2.2], [1.52, 0, 0.12, 0.115, 2]]);
  const coat = up([[0.46, -0.005, 0.44, 0.3, 2.6], [0.7, -0.004, 0.4, 0.27, 2.6], [0.95, 0, 0.345, 0.225, 2.5], [1.08, 0, 0.31, 0.205, 2.4]]);
  // a face: skull, jaw, nose, ears, eyes and brows, mouth
  const parts = [tint(sph(0.078, 0.1, 0.094, 0, 1.665, 0, 16, 12), W), tint(sph(0.062, 0.062, 0.066, 0, 1.6, 0.024), W), tint(sph(0.013, 0.024, 0.02, 0, 1.64, 0.096, 7, 6), [0.96, 0.9, 0.87]), tint(new THREE.CylinderGeometry(0.05, 0.062, 0.13, 9).translate(0, 1.53, -0.008), [0.94, 0.92, 0.9])];
  for (const d of [-1, 1]) parts.push(tint(sph(0.011, 0.024, 0.016, d * 0.08, 1.648, -0.002, 6, 5), [0.95, 0.85, 0.8]), tint(sph(0.0125, 0.0075, 0.006, d * 0.03, 1.662, 0.0885, 7, 5), [1.25, 1.35, 1.45]), tint(sph(0.0058, 0.0066, 0.005, d * 0.03, 1.662, 0.0935, 6, 5), [0.08, 0.07, 0.06]), tint(new THREE.BoxGeometry(0.032, 0.0065, 0.01).rotateZ(d * -0.12).translate(d * 0.031, 1.682, 0.0885), [0.2, 0.15, 0.12])); parts.push(tint(new THREE.BoxGeometry(0.036, 0.008, 0.008).translate(0, 1.603, 0.0885), [0.72, 0.36, 0.33]));
  const hairS = mergeGeometries([tint(sph(0.0855, 0.1, 0.1, 0, 1.677, -0.01, 14, 7, 0, 6.2832, 0, 1.5).rotateX(0), W), tint(sph(0.08, 0.075, 0.05, 0, 1.655, -0.058), W)]), hairL = mergeGeometries([tint(sph(0.09, 0.104, 0.104, 0, 1.678, -0.008, 14, 8, 0, 6.2832, 0, 1.45), W), tint(up([[1.4, 0.082, 0.14, 0.045, 2.4], [1.5, 0.07, 0.178, 0.07, 2.4], [1.62, 0.046, 0.182, 0.12, 2.3], [1.7, 0.03, 0.16, 0.12, 2.2]], 10, 2), W)]), cap2 = mergeGeometries([tint(sph(0.092, 0.075, 0.105, 0, 1.7, -0.004, 14, 6, 0, 6.2832, 0, 1.57), W), tint(new THREE.CylinderGeometry(0.075, 0.075, 0.008, 12, 1, false, -1.3, 2.6).scale(1, 1, 1.1).translate(0, 1.702, 0.075), W)]);
  const thigh = up([[-0.44, 0.006, 0.112, 0.118, 2.1], [-0.3, 0.006, 0.128, 0.138, 2.2], [-0.1, 0, 0.158, 0.172, 2.3], [0.02, 0, 0.16, 0.17, 2.2]], q ? 10 : 7, 2), shin = mergeGeometries([tint(up([[-0.4, -0.006, 0.088, 0.1, 2.2], [-0.24, -0.012, 0.106, 0.118, 2.2], [-0.08, -0.004, 0.112, 0.12, 2.2], [0.03, 0.004, 0.11, 0.114, 2]], q ? 10 : 7, 2), W), tint(loft([[-0.075, -0.385, 0.076, 0.07, 2.6], [-0.02, -0.38, 0.086, 0.088, 2.6], [0.07, -0.395, 0.092, 0.06, 2.8], [0.15, -0.405, 0.074, 0.04, 2.6]], { n: q ? 10 : 7, sub: 2 }), [0.16, 0.13, 0.12])]);
  const arm = up([[-0.29, 0, 0.078, 0.086, 2.1], [-0.12, 0, 0.096, 0.104, 2.2], [0.0, 0, 0.108, 0.12, 2.2], [0.035, 0, 0.07, 0.09, 2]], q ? 9 : 6, 2), fore = up([[-0.25, 0.004, 0.066, 0.07, 2.1], [-0.12, 0.003, 0.078, 0.084, 2.1], [0.02, 0, 0.078, 0.086, 2]], q ? 9 : 6, 2), hand = mergeGeometries([sph(0.02, 0.046, 0.032, 0, -0.3, 0.008, 8, 6), sph(0.01, 0.026, 0.011, 0, -0.29, 0.036, 6, 5)]), bag = mergeGeometries([boxR(0.27, 0.37, 0.13, 0.04).translate(0, 1.2, -0.18), boxR(0.2, 0.16, 0.05, 0.02).translate(0, 1.12, -0.26)]);
  const mk = (g, m, n, big) => { const im = new THREE.InstancedMesh(g, m, n); im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; for (let i = 0; i < n; i++) im.setColorAt(i, CAR_COLS[0]); return im; };
  return { torso: mk(torso, mats.cloth, cap), coat: mk(coat, mats.cloth, cap), head: mk(mergeGeometries(parts), mats.vc, cap), hairS: mk(hairS, mats.vc, cap), hairL: mk(hairL, mats.vc, cap), hat: mk(cap2, mats.vc, cap), leg: mk(thigh, mats.cloth, cap * 2), shin: mk(shin, mats.vc, cap * 2), arm: mk(arm, mats.cloth, cap * 2), fore: mk(fore, mats.cloth, cap * 2), hand: mk(hand, std({ color: 0xffffff, roughness: 0.75, metalness: 0 }), cap * 2), bag: mk(bag, mats.cloth, cap) };
}
const HAIRS = [0x15110e, 0x2a1c12, 0x4a3020, 0x7a5a34, 0xb08a4e, 0x8c8882, 0x5a2a16].map(h => new THREE.Color(h));
const TOPS = [0x1d2a44, 0x16171a, 0x6b6f75, 0xc9b79a, 0x4a5a3a, 0x6e1f24, 0xc79a2e, 0xe7e5df, 0x3f628f, 0xa8322b, 0x2b2b2e, 0x8c5a3c].map(h => new THREE.Color(h));
const LEGS = [0x1f2a3d, 0x141518, 0x4b4f55, 0xb7a488, 0x3a2c22, 0x2a3550].map(h => new THREE.Color(h)), SKIN = [0xe0ae8c, 0xd6a07c, 0xb9805a, 0x8e5a3a, 0x5f3a26].map(h => new THREE.Color(h)), PALE = new THREE.Color(0xe0ae8c), TONE = new THREE.Color();

export function makeTraffic(D, world, scene, segs, opt = {}) {
  const R = rng(4242), roads = D.r, drive = rd => rd.c <= 2, nodes = new Map(), key = (x, z) => x + ',' + z, lim = D.R + 42;
  // A street to appear on is drawn among those around the place looked at (the map is several kilometres wide, life is only kept near the player):
  // the streets are filed by 150 m cell, and the draw, weighted by length, is made in the 5 x 5 cells around.
  const RC = 150, rcell = new Map(), rlen = []; let pool = [], cum = [], total = 0, pk = null;
  roads.forEach((rd, ri) => { rd.n2 = rd.p.length / 2; if (!drive(rd)) return; let len = 0; const mine = new Set(); for (let i = 0; i < rd.n2; i++) { const k = key(rd.p[i * 2], rd.p[i * 2 + 1]); if (!nodes.has(k)) nodes.set(k, []); nodes.get(k).push([ri, i]); if (i) len += Math.hypot(rd.p[i * 2] - rd.p[i * 2 - 2], rd.p[i * 2 + 1] - rd.p[i * 2 - 1]); mine.add(Math.floor(rd.p[i * 2] / RC) * 8192 + Math.floor(rd.p[i * 2 + 1] / RC)); } rlen[ri] = len; for (const c of mine) { let l = rcell.get(c); if (!l) rcell.set(c, l = []); l.push(ri); } });
  const pickRoad = f => { const ci = Math.floor(f.x / RC), cj = Math.floor(f.z / RC), k = ci * 8192 + cj; if (k !== pk) { pk = k; pool = []; cum = []; total = 0; const seen = new Set(); for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) for (const ri of rcell.get(i * 8192 + j) || []) if (!seen.has(ri)) { seen.add(ri); total += rlen[ri]; pool.push(ri); cum.push(total); } } if (!pool.length) return -1; const v = R() * total; let i = 0; while (cum[i] < v) i++; return pool[i]; };
  // lateral offset (to the right of the direction of travel) of a random lane; big vehicles keep to the right-hand lane
  const lane = (rd, big, velo) => {
    if (velo) { if (rd.j) return 14.6; if (rd.c === 1) { const lw = Math.min(3.3, (rd.w - 4.2) / rd.l); return (rd.o ? rd.l / 2 : Math.max(1, Math.floor(rd.l / 2))) * lw - 0.3; } return rd.o && rd.l <= 1 ? 0.75 : rd.w / 4 + 1.2; }
    if (rd.j) return (Math.floor(R() * (big ? 2 : 6)) + (big ? 4 : 0) - 2.5) * 5.2;
    if (rd.c === 1) { const lw = Math.min(3.3, (rd.w - 4.2) / rd.l); if (rd.o) { const k = big ? rd.l - 1 : Math.floor(R() * rd.l); return (k - (rd.l - 1) / 2) * lw; } const n = Math.max(1, Math.floor(rd.l / 2)), k = big ? n - 1 : Math.floor(R() * n); return (k + 0.5) * lw; }
    return rd.o ? (rd.l > 1 ? (Math.floor(R() * rd.l) - (rd.l - 1) / 2) * 3 : -0.8) : rd.w / 4;
  };

  // ---------- models ----------
  const TYPES = {}, def = (k, group, len, wid, cap, cols) => { const meshes = bake(group, cap, m => !!m.userData.tint || /^(moto|scoot)/.test(k) || (k === 'velo' && m !== VM.blob)), paint = meshes.find(m => m.material.userData.tint) || null; if (paint) for (let i = 0; i < cap; i++) paint.setColorAt(i, cols[0]); for (const m of meshes) scene.add(m); TYPES[k] = { k, meshes, paint, len, wid, cap, cols, n: 0 }; };
  const CAPS = { city: 34, hatch: 38, saloon: 30, estate: 22, suv: 30, coupe: 14, kangoo: 20, van: 24, taxi: 10, police: 6, sport: 6, cabrio: 8, retro: 12, micro: 14, ev: 18, limo: 8, pickup: 8, truck: 8, ambul: 4, poste: 6, benne: 3, bus: 6 }, cols = (...l) => l.map(h => new THREE.Color(h)), SPECIAL = { taxi: cols(0x0e0f11, 0x0e0f11, 0x2a2d31, 0x9a9da1), police: cols(0xf1f1ee), ambul: cols(0xf4f4f0), poste: cols(0xf2c81e), benne: cols(0x3f9a4c), bus: BUS_COLS, truck: cols(0xe9e9e5, 0x1d3f6f, 0xb3261e), sport: cols(0xd01c12, 0xe8a30c, 0x1257c8, 0x101113, 0x8fc31f), cabrio: cols(0x9a1d1a, 0x16294a, 0xe9e4d2, 0x1f4a37, 0x5a7f9c), retro: cols(0x86b5b0, 0xd9c9a3, 0xb8452e, 0x9dbfd0, 0x3f5f4a), micro: cols(0xa9b3b8, 0xf0a81c, 0x2f5588, 0xe9e9e5, 0x5f9a4a), limo: cols(0x0e0f11, 0x15171a, 0x3a3d42, 0x16294a), ev: cols(0xe9e9e5, 0x3b5d86, 0x15171a, 0x8f9397, 0x7a1418) };
  for (const k in CARS) def(k, buildCar(CARS[k], VM, opt.touch ? 0 : 1, opt.lite ? 512 : 1024), CARS[k].L, CARS[k].W, CAPS[k] || 16, SPECIAL[k] || CAR_COLS);
  // Two-wheelers built from the game's own bike: the paint and the rider's jacket, trousers and helmet take a colour per instance,
  // so the friends of a multiplayer room (and the traffic) do not all look alike. 'motoP' is the same machine parked, nobody on it.
  const bikeType = (k, cap, empty, model = 'roadster', look = {}) => {
    const b = buildBike({ model, paint: 0xffffff, rider: look }, 1), mm = b.mats; if (empty) b.rider.removeFromParent(); for (const m of [mm.jacket, mm.helmet, mm.jeans]) m.color.set(0xffffff); b.update({ x: 0, y: 0, z: 0, a: 0, v: 0 }, 0.016); b.group.position.set(0, 0, 0); b.group.rotation.set(0, 0, 0); def(k, b.group, 2.2, 0.8, cap, MOTO_COLS);
    const T = TYPES[k]; T.two = 1; for (const q of T.meshes) q.castShadow = [mm.paint, mm.black, mm.jacket, mm.jeans].includes(q.material);          /* the silhouette is enough for a shadow */
    T.tints = [[mm.paint, 'col', MOTO_COLS[0]], [mm.paintD, 'col', MOTO_COLS[0]], [mm.jacket, 'top', JACKET], [mm.jeans, 'leg', JEANS], [mm.helmet, 'helm', SHELL]].map(([mat, key, dflt]) => [T.meshes.find(q => q.material === mat), key, dflt]).filter(t => t[0]);
    for (const t of T.tints) for (let i = 0; i < cap; i++) t[0].setColorAt(i, t[2]);
  };
  bikeType('moto', 14); bikeType('motoP', 12, true); bikeType('motoS', 8, false, 'sport'); bikeType('motoT', 6, false, 'trail'); bikeType('motoC', 6, false, 'custom');
  bikeType('scoot', 14, false, 'scoot', { helmet: 'jet' }); bikeType('scootL', 8, false, 'scoot', { helmet: 'jet', jacket: 'hoodie', pack: 'cube' }); bikeType('scootP', 12, true, 'scoot'); bikeType('motoA', 6, false, 'aventure'); bikeType('motoF', 6, false, 'fighter'); bikeType('motoM', 6, false, 'maxi'); bikeType('motoG', 4, false, 'bagger'); bikeType('motoV', 5, true, 'volt'); bikeType('motoAP', 6, true, 'aventure');
  def('velo', velo(), 1.8, 0.6, 12, TOPS); for (const k in TYPES) TYPES[k].key = k;
  const P = people((opt.peds || 60) + 28, !opt.touch); for (const k in P) scene.add(P[k]);

  // ---------- moving vehicles ----------
  const veh = [], mix = opt.touch ? { city: 3, hatch: 3, saloon: 2, estate: 1, suv: 2, ev: 2, retro: 1, micro: 1, cabrio: 1, sport: 1, kangoo: 1, van: 1, truck: 1, taxi: 2, bus: 2, moto: 1, motoS: 1, motoA: 1, motoM: 1, scoot: 2, scootL: 2, velo: 5 } : { city: 5, hatch: 6, saloon: 4, estate: 2, suv: 4, ev: 3, coupe: 2, sport: 1, cabrio: 1, retro: 1, micro: 2, limo: 1, pickup: 1, kangoo: 2, poste: 1, van: 3, truck: 2, ambul: 1, benne: 1, taxi: 3, bus: 4, moto: 2, motoS: 2, motoT: 1, motoC: 1, motoA: 1, motoF: 1, motoM: 2, motoG: 1, scoot: 3, scootL: 3, velo: 9 };
  for (const k in mix) for (let i = 0; i < mix[k]; i++) veh.push({ type: TYPES[k], big: /^(bus|truck|benne)$/.test(k), moto: !!TYPES[k].two, velo: k === 'velo', len: TYPES[k].len, wid: TYPES[k].wid, col: TYPES[k].cols[Math.floor(R() * TYPES[k].cols.length)], vmax: (/^(bus|truck|benne)$/.test(k) ? 9.5 : k === 'sport' ? 13.5 : /^moto/.test(k) ? 14 : /^scoot/.test(k) ? 11.5 : k === 'velo' ? 5.3 : 11.5) * (0.88 + R() * 0.26), top: TYPES[k].two ? TOPS[(i * 5 + veh.length) % TOPS.length] : null, helm: TYPES[k].two ? HELMS[(i + veh.length) % HELMS.length] : null, on: false, x: 0, z: 0, a: 0, v: 0, stuck: 0, free: 0 });
  const place = v => { const rd = roads[v.r], i = v.i, j = i + v.dir, ax = rd.p[i * 2], az = rd.p[i * 2 + 1], dx = rd.p[j * 2] - ax, dz = rd.p[j * 2 + 1] - az, L = Math.hypot(dx, dz) || 1e-6, ux = dx / L, uz = dz / L; v.L = L; v.ux = ux; v.uz = uz; v.tx = ax + ux * v.t - uz * v.off; v.tz = az + uz * v.t + ux * v.off; };
  const turn = v => {                                                   // at a junction: carry on, or take one of the streets that leave it
    const rd = roads[v.r], j = v.i + v.dir, x = rd.p[j * 2], z = rd.p[j * 2 + 1], opts = []; if (Math.abs(x) > lim || Math.abs(z) > lim) return false;
    const push = (r2, i2, d2, w) => { const q = roads[r2], k = i2 + d2; if (k < 0 || k >= q.n2) return; const ex = q.p[k * 2] - x, ez = q.p[k * 2 + 1] - z, l = Math.hypot(ex, ez) || 1; if ((ex * v.ux + ez * v.uz) / l < -0.3) return; if (v.big && q.c > 1) w *= 0.03; opts.push([r2, i2, d2, w]); };
    push(v.r, j, v.dir, rd.j ? 2.2 : 5);
    for (const [r2, i2] of nodes.get(key(x, z)) || []) { if (r2 === v.r) continue; const q = roads[r2]; push(r2, i2, 1, q.j ? 3 : 1); if (!q.o) push(r2, i2, -1, 1); }
    if (!opts.length) return false; let s = 0; for (const o of opts) s += o[3]; let pick = R() * s, c = opts[0]; for (const o of opts) { if ((pick -= o[3]) <= 0) { c = o; break; } }
    const q = roads[c[0]]; if (c[0] !== v.r && !(q.n === rd.n && q.o === rd.o && q.l === rd.l)) v.off = lane(q, v.big, v.velo) + (v.moto ? 1.5 : 0); v.r = c[0]; v.i = c[1]; v.dir = c[2]; return true;
  };
  const spawn = (v, f, init) => {
    for (let n = 0; n < 30; n++) {
      const ri = pickRoad(f); if (ri < 0) break; const rd = roads[ri]; if (v.big && rd.c > 1) continue; const i = Math.floor(R() * (rd.n2 - 1)), dir = rd.o || R() < 0.5 ? 1 : -1;
      v.r = ri; v.dir = dir; v.i = dir > 0 ? i : i + 1; v.t = 0; v.off = lane(rd, v.big, v.velo) + (v.moto ? 1.5 : 0); place(v); v.t = R() * v.L; place(v);
      const dx = v.tx - f.x, dz = v.tz - f.z, d = Math.hypot(dx, dz); if (d < (init ? 40 : 95) || d > 300 || Math.abs(v.tx) > lim - 10 || Math.abs(v.tz) > lim - 10) continue;
      if (!init && d < 210 && (dx * f.fx + dz * f.fz) / d > 0.45) continue;                                    // never pop up in front of the camera
      if (veh.some(o => o !== v && o.on && Math.hypot(o.x - v.tx, o.z - v.tz) < 15)) continue;
      v.x = v.tx; v.z = v.tz; v.a = Math.atan2(v.ux, v.uz); v.v = init ? v.vmax * 0.6 : 0; v.on = true; v.stuck = 0; return;
    }
    v.on = false;
  };

  // ---------- parked cars: slots along the kerbs, only the nearest ones are drawn ----------
  const segNear = segIndex(segs, 80, 30), crossNear = pointIndex(D.x, 4);
  const slots = [], kinds = ['city', 'city', 'hatch', 'hatch', 'hatch', 'saloon', 'saloon', 'estate', 'suv', 'suv', 'ev', 'ev', 'coupe', 'cabrio', 'retro', 'micro', 'micro', 'limo', 'pickup', 'sport', 'kangoo', 'kangoo', 'van', 'van', 'scootP', 'scootP', 'motoP', 'motoAP', 'motoV'];
  roads.forEach((rd, ri) => {
    if (!drive(rd) || rd.j || /Champs|Grande Arm/.test(rd.n)) return; const sides = rd.c === 1 ? [1, -1] : rd.o && rd.l <= 1 ? [1] : []; let s0 = 0;
    for (let i = 0; i + 1 < rd.n2; i++) {
      const ax = rd.p[i * 2], az = rd.p[i * 2 + 1], dx = rd.p[i * 2 + 2] - ax, dz = rd.p[i * 2 + 3] - az, L = Math.hypot(dx, dz); if (L < 0.1) continue; const ux = dx / L, uz = dz / L;
      for (let d = 5.8 - (s0 % 5.8); d < L; d += 5.8) for (const sd of sides) {
        if (R() > 0.6) continue; const o = sd * (rd.w / 2 - 1.08), x = ax + ux * d - uz * o, z = az + uz * d + ux * o; if (Math.abs(x) > D.R + 25 || Math.abs(z) > D.R + 25) continue;
        if (segNear.at(x, z).some(q => q[5] !== ri && q[7] < 4 && q[6] !== rd.n && segDist(x, z, q[0], q[1], q[2], q[3]) < q[4] + 5)) continue;
        if (crossNear.near(x, z, 6.5) || world.kerb(x, z) || world.hit(x, z, 1)) continue;
        const t = TYPES[kinds[Math.floor(R() * kinds.length)]]; slots.push({ x, z, a: Math.atan2(ux, uz) + (sd < 0 && !rd.o ? Math.PI : 0) + (R() - 0.5) * 0.05, type: t, len: t.len, wid: t.wid, col: CAR_COLS[Math.floor(R() * CAR_COLS.length)] });
      }
      s0 += L;
    }
  });
  let parked = [], pT = 0;

  // ---------- pedestrians: they follow the pavement on either side of a street ----------
  const peds = []; for (let i = 0; i < (opt.peds || 60); i++) peds.push({ on: false, x: 0, z: 0, a: 0, ph: R() * 6, sp: 1.05 + R() * 0.55, s: 0.93 + R() * 0.14, top: TOPS[Math.floor(R() * TOPS.length)], leg: LEGS[Math.floor(R() * LEGS.length)], skin: SKIN[Math.floor(R() * SKIN.length)], y: 0.15, bad: 0, bag: R() < 0.45 });
  const pedSpawn = (p, f, init) => {
    for (let n = 0; n < 24; n++) {
      const ri = pickRoad(f); if (ri < 0) break; const rd = roads[ri]; if (rd.j) continue; const i = Math.floor(R() * (rd.n2 - 1)); p.r = ri; p.dir = R() < 0.5 ? 1 : -1; p.i = p.dir > 0 ? i : i + 1; p.off = (R() < 0.5 ? 1 : -1) * (rd.w / 2 + 1.3 + R() * 1.7); p.t = 0; place(p); p.t = R() * p.L; place(p);
      const d = Math.hypot(p.tx - f.x, p.tz - f.z); if (d < (init ? 6 : 22) || d > 135 || !world.kerb(p.tx, p.tz) || world.hit(p.tx, p.tz, 0.5)) continue;
      p.x = p.tx; p.z = p.tz; p.a = Math.atan2(p.ux, p.uz); p.on = true; p.bad = 0; p.down = p.hold = p.flee = p.lie = p.ox = p.oz = p.jx = p.jz = 0; return;
    }
    p.on = false;
  };

  const M4 = new THREE.Matrix4(), Mr = new THREE.Matrix4(), Ml = new THREE.Matrix4(), Zax = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Qz = new THREE.Quaternion(), V = new THREE.Vector3(), Pv = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), Yax = new THREE.Vector3(0, 1, 0), Xax = new THREE.Vector3(1, 0, 0);
  const obb = (o, x, z, rad) => { const dx = x - o.x, dz = z - o.z, s = Math.sin(o.a), c = Math.cos(o.a); return Math.abs(dx * s + dz * c) < o.len / 2 + rad && Math.abs(dx * c - dz * s) < o.wid / 2 + rad; };
  let first = true, tick = 0; const extras = [], guests = [], peersB = [], fixed = [], ev = [];                       // mission actors (escort, rival, patrol car...) drawn with the same models

  return {
    veh, peds, slots, extras, guests, peersB, fixed, ev, types: TYPES,
    // night: 0..1, headlamps and tail lamps shine harder in the dark
    glow(night) { VM.head.color.setRGB(1.7 + night * 6, 1.65 + night * 5.6, 1.5 + night * 4.4); VM.tail.color.setRGB(1.35 + night * 4.5, 0.08 + night * 0.2, 0.05 + night * 0.1); carGlow.value = 1.1 + night * 7; },
    // nearest contact with a vehicle, a parked car or a pedestrian: { nx, nz, kind, o }, the normal points towards (x, z)
    probe(x, z, rad) {
      let best = null, bd = -1;
      const box = (o, kind) => { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) > 9 || Math.abs(dz) > 9) return; const s = Math.sin(o.a), c = Math.cos(o.a), lf = dx * s + dz * c, ls = dx * c - dz * s, pf = o.len / 2 + rad - Math.abs(lf), ps = o.wid / 2 + rad - Math.abs(ls); if (pf <= 0 || ps <= 0) return; const d = Math.min(pf, ps); if (d <= bd) return; bd = d; const g = pf < ps ? Math.sign(lf) || 1 : Math.sign(ls) || 1; best = pf < ps ? { nx: s * g, nz: c * g, kind, o } : { nx: c * g, nz: -s * g, kind, o }; };
      for (const v of veh) if (v.on && !v.roll) box(v, 'veh'); for (const s of parked) box(s, 'parked'); for (const e of fixed) box(e, 'parked');
      for (const p of peds) if (p.on && !(p.down > 0)) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), pen = rad + 0.3 - d; if (pen > 0 && pen > bd) { bd = pen; best = { nx: dx / (d || 1), nz: dz / (d || 1), kind: 'ped', o: p }; } }
      return best;
    },
    // the nearest vehicle that could be taken from where (x, z) stands: a parked car, or one stopped in the traffic (not a bus)
    nearVehicle(x, z, rad) { let best = null, bd = 1e9; const test = (o, src) => { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) > 8 || Math.abs(dz) > 8) return; const s = Math.sin(o.a), c = Math.cos(o.a), pf = o.len / 2 + rad - Math.abs(dx * s + dz * c), ps = o.wid / 2 + rad - Math.abs(dx * c - dz * s), d = Math.hypot(dx, dz); if (pf > 0 && ps > 0 && d < bd) { bd = d; best = { o, src }; } }; for (const v of veh) if (v.on && !v.big && v.v < 1.5) test(v, 'traffic'); for (const q of parked) test(q, 'parked'); return best; },
    // remove it from the street for good (the caller draws and drives it from now on)
    take(o) { const i = slots.indexOf(o); if (i >= 0) { slots.splice(i, 1); parked = parked.filter(q => q !== o); } else if (veh.includes(o)) { if (!o.on) return null; o.on = false; o.hitT = 0; o.roll = 0; } else return null; return { key: o.type.key, type: o.type, col: o.col, x: o.x, z: o.z, a: o.a, len: o.len, wid: o.wid }; },
    pedNear(x, z, r) { let best = null, bd = r; for (const p of peds) if (p.on && !(p.down > 0)) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return best; },
    parkedNear(x, z, r) { let best = null, bd = r; for (const s of parked) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } } return best; }, get parked() { return parked; },
    hit(x, z, rad) { for (const v of veh) if (v.on && obb(v, x, z, rad)) return true; for (const s of parked) if (obb(s, x, z, rad)) return true; for (const p of peds) if (p.on && !(p.down > 0) && Math.hypot(p.x - x, p.z - z) < rad + 0.3) return true; return false; },
    // f: { x, z, fx, fz } what the life gathers around (the rider, or the centre of the drone view); me: the player's bike
    update(dt, f, me, walker) {
      tick++;
      for (const v of veh) {
        if (!v.on) { if (first || (tick + veh.indexOf(v)) % 45 === 0) spawn(v, f, first); continue; }
        if (Math.hypot(v.x - f.x, v.z - f.z) > 335) { spawn(v, f, false); continue; }
        const rd = roads[v.r], fx = Math.sin(v.a), fz = Math.cos(v.a); let vt = v.vmax * (rd.j ? 0.72 : rd.c === 1 ? 1 : 0.6), gap = 1e9, mine = 1e9;
        const see = (ox, oz, half, ow) => { const dx = ox - v.x, dz = oz - v.z, fw = dx * fx + dz * fz; if (fw <= 0 || fw > 34 || Math.abs(dx * fz - dz * fx) > (v.wid + ow) / 2 + (ow < 0.7 || v.wid < 0.7 ? 0 : 0.15)) return 1e9; return fw - v.len / 2 - half; };
        for (const o of veh) if (o !== v && o.on) gap = Math.min(gap, see(o.x, o.z, o.len / 2, o.wid));
        if (me) mine = see(me.x, me.z, 1.1, 0.9); if (walker) mine = Math.min(mine, see(walker.x, walker.z, 0.3, 0.6));
        if (v.hitT > 0) { v.hitT -= dt; vt = 0; if (v.moto || v.velo) { v.roll = (v.roll || 0) + (1.42 * (v.side || 1) - (v.roll || 0)) * Math.min(1, dt * 7); if (v.hitT <= 0) { v.roll = 0; spawn(v, f, false); continue; } } }
        if (mine < 5 && v.v < 0.4 && !(v.hitT > 0)) { v.wait = (v.wait || 0) + dt; if (me && me.parked && v.wait > 3) { v.free = 2.5; v.wait = 0; }        /* a bike left at the kerb: drivers go round it */ else if (v.wait > 4) { v.wait = -6 - R() * 6; v.honks = (v.honks || 0) + 1; if (v.honks < 4) ev.push({ k: 'honk', x: v.x, z: v.z, big: v.big }); } } else if (v.wait > 0) { v.wait = 0; v.honks = 0; } else if (v.wait < 0) v.wait += dt;
        if (v.v < 0.3 && gap < 3 && mine > 3) { v.stuck += dt; if (v.stuck > 5) { v.free = 1.8; v.stuck = 0; } } else v.stuck = 0;       // two drivers waiting for each other: one of them goes
        if (v.free > 0) { v.free -= dt; gap = 1e9; }
        gap = Math.min(gap, mine); if (gap < 1e9) vt = Math.min(vt, Math.max(0, (gap - 2) * 0.8));
        v.v += clamp(vt - v.v, -7.5 * dt, 2.4 * dt); v.t += v.v * dt; let alive = true;
        while (v.t >= v.L) { v.t -= v.L; if (!turn(v)) { alive = false; break; } place(v); }
        if (!alive) { spawn(v, f, false); continue; }
        place(v); const k = Math.min(1, dt * (v.v / 2.4 + 0.4)), mx = v.tx - v.x, mz = v.tz - v.z; if (mx * mx + mz * mz > 0.2) v.a += wrap(Math.atan2(mx, mz) - v.a) * Math.min(1, dt * 5); v.x += mx * k; v.z += mz * k;
      }
      first = false;
      if ((pT -= dt) <= 0) { pT = 0.4; parked = slots.filter(s => (s.d = Math.hypot(s.x - f.x, s.z - f.z)) < 150).sort((a, b) => a.d - b.d).slice(0, opt.touch ? 40 : 64); }
      { const t = performance.now() % 560; VM.flash.color.setRGB(t < 140 || (t > 280 && t < 420) ? 0.25 : 0.03, t < 140 || (t > 280 && t < 420) ? 0.7 : 0.08, t < 140 || (t > 280 && t < 420) ? 4 : 0.5); }      // blue lights
      for (const k in TYPES) TYPES[k].n = 0;
      const put = o => { const T = o.type; if (T.n >= T.cap) return; Q.setFromAxisAngle(Yax, o.a); if (o.roll) Q.multiply(Q2.setFromAxisAngle(Zax, o.roll)); M4.compose(V.set(o.x, 0, o.z), Q, S1); for (const m of T.meshes) m.setMatrixAt(T.n, M4); if (T.paint) T.paint.setColorAt(T.n, o.col); if (T.tints) for (const t of T.tints) t[0].setColorAt(T.n, o[t[1]] || t[2]); T.n++; };
      for (const v of veh) if (v.on) put(v); for (const e of extras) put(e); for (const e of peersB) if (!e.hide) put(e); for (const e of fixed) put(e); for (const s of parked) put(s);
      for (const k in TYPES) { const T = TYPES[k]; for (const m of T.meshes) { m.count = T.n; m.instanceMatrix.needsUpdate = true; } if (T.paint && T.paint.instanceColor) T.paint.instanceColor.needsUpdate = true; if (T.tints) for (const t of T.tints) if (t[0].instanceColor) t[0].instanceColor.needsUpdate = true; }
      // people
      let n = 0, nb = 0;
      let nc = 0; const nh = [0, 0, 0], HAIR = [P.hairS, P.hairL, P.hat];
      const drawPed = p => {
        const s = p.s, lie = p.lie || 0, sit = p.sit ? 1 : 0, still = lie || sit, sw = still ? 0 : Math.sin(p.ph) * (p.glide ? 0.3 : 1), run = Math.min(1, Math.max(0, (p.flee || 0))); Q.setFromAxisAngle(Yax, p.a); if (lie) Q.multiply(Q2.setFromAxisAngle(Xax, -1.5 * lie));
        // looks that a plain actor of the story does not carry: worked out once from what he wears
        if (p.hs === undefined) { const h = p.skin.r > 0.98 && p.skin.g > 0.98 ? Math.round((p.top.r * 7 + p.leg.g * 13 + p.top.b * 29) * 97) : Math.floor(R() * 1000); p.hs = h % 10 < 5 ? 0 : h % 10 < 8 ? 1 : 2; p.hc = p.hs === 2 ? p.leg : HAIRS[h % HAIRS.length]; p.ct = h % 7 < 2; } const skin = SKIN.includes(p.skin) ? p.skin : TONE.copy(PALE).multiply(p.skin);        // (the pilots of the story carry a tone, applied to the palest skin)
        Mr.compose(Pv.set(p.x, p.y + (lie ? 0.2 * lie : Math.abs(sw) * 0.025 - 0.012) - sit * 0.4 * s, p.z), Q, V.set(s, s, s)); P.torso.setMatrixAt(n, Mr); P.head.setMatrixAt(n, Mr); P.torso.setColorAt(n, p.top); P.head.setColorAt(n, skin); if (p.bag) { P.bag.setMatrixAt(nb, Mr); P.bag.setColorAt(nb++, p.leg); } if (p.ct && !sit) { P.coat.setMatrixAt(nc, Mr); P.coat.setColorAt(nc++, p.top); } { const H = HAIR[p.hs], k = nh[p.hs]++; H.setMatrixAt(k, Mr); H.setColorAt(k, p.hc); }
        for (const sd of [-1, 1]) { const i2 = n * 2 + (sd > 0 ? 1 : 0), st = sw * sd, th = sit ? -1.45 : st * (0.5 + run * 0.2), kn = sit ? 1.45 : lie ? 0.25 : (p.glide ? 0.2 : Math.max(0, Math.cos(p.ph) * sd) * (0.75 + run * 0.5) + 0.06);
          Ml.compose(Pv.set(0.085 * sd, 0.87, 0), Q2.setFromAxisAngle(Xax, th), S1); M4.multiplyMatrices(Mr, Ml); P.leg.setMatrixAt(i2, M4); P.leg.setColorAt(i2, p.leg); Ml.compose(Pv.set(0, -0.43, 0.006), Q2.setFromAxisAngle(Xax, kn), S1); M4.multiply(Ml); P.shin.setMatrixAt(i2, M4); P.shin.setColorAt(i2, p.leg);
          const pu = p.punch && sd > 0 ? p.punch : 0; Q2.setFromAxisAngle(Xax, pu ? -1.5 * pu : sit ? -0.5 : -st * 0.42 + 0.06); Q2.multiply(Qz.setFromAxisAngle(Zax, sd * 0.09)); Ml.compose(Pv.set(0.2 * sd, 1.41, -0.004), Q2, S1); M4.multiplyMatrices(Mr, Ml); P.arm.setMatrixAt(i2, M4); P.arm.setColorAt(i2, p.top); Ml.compose(Pv.set(0, -0.275, 0), Q2.setFromAxisAngle(Xax, pu ? -0.15 : sit ? -0.85 : -0.28 - run * 0.9 - Math.max(0, -st) * 0.2), S1); M4.multiply(Ml); P.fore.setMatrixAt(i2, M4); P.fore.setColorAt(i2, p.top); P.hand.setMatrixAt(i2, M4); P.hand.setColorAt(i2, skin); }
        n++;
      };
      for (const p of peds) {
        if (!p.on) { if (tick % 20 === 0 || tick < 3) pedSpawn(p, f, tick < 3); continue; }
        if (Math.hypot(p.x - f.x, p.z - f.z) > 150 || p.bad > 8) { pedSpawn(p, f, false); continue; }
        if (p.down > 0) { p.down -= dt; p.lie = p.down > 0.5 ? Math.min(1, (p.lie || 0) + dt * 5) : Math.max(0, p.down * 2); if (p.down <= 0) { p.lie = 0; p.flee = 5; } drawPed(p); continue; }      // knocked over: lies there, then gets up and hurries off
        if (p.hold > 0) { p.hold -= dt; drawPed(p); continue; }                                    // stopped to talk
        const run = p.flee > 0 ? 2.7 : 1; if (p.flee > 0) p.flee -= dt;
        if (me && me.v > 4) { const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz), fx = Math.sin(me.a), fz = Math.cos(me.a), fw = dx * fx + dz * fz, sd = dx * fz - dz * fx; if (d < 9 && fw > 0 && Math.abs(sd) < 1.5) { const g = Math.sign(sd) || 1; p.jx = fz * g * 1.9; p.jz = -fx * g * 1.9; p.flee = Math.max(p.flee || 0, 1.5); } }       // a bike is coming straight at them: jump aside
        const kx = (p.jx || 0) - (p.ox || 0), kz = (p.jz || 0) - (p.oz || 0), kl = Math.hypot(kx, kz); if (kl > 0.01) { const st = Math.min(kl, 5 * dt), ox = (p.ox || 0) + kx / kl * st, oz = (p.oz || 0) + kz / kl * st; if (!world.hit(p.x - (p.ox || 0) + ox, p.z - (p.oz || 0) + oz, 0.3)) { p.ox = ox; p.oz = oz; } else { p.jx = p.ox; p.jz = p.oz; } } p.jx = (p.jx || 0) * (1 - Math.min(1, dt * 0.9)); p.jz = (p.jz || 0) * (1 - Math.min(1, dt * 0.9));
        p.t += p.sp * run * dt; if (p.t >= p.L) { p.t -= p.L; const j = p.i + p.dir, k = j + p.dir; p.i = j; if (k < 0 || k >= roads[p.r].n2) { p.dir = -p.dir; p.off = -p.off; } }
        place(p); const nx = p.tx, nz = p.tz;
        if (world.hit(nx, nz, 0.35)) { p.i += p.dir; p.dir = -p.dir; p.off = -p.off; p.t = Math.max(0, p.L - p.t); p.bad += 2; place(p); } else { const ax = nx + (p.ox || 0), az = nz + (p.oz || 0); if (Math.hypot(ax - p.x, az - p.z) > 0.004) p.a += wrap(Math.atan2(ax - p.x, az - p.z) - p.a) * Math.min(1, dt * 6); p.x = ax; p.z = az; }
        const kb = world.kerb(p.x, p.z); p.bad = kb ? Math.max(0, p.bad - dt) : p.bad + dt; p.y += (kb - p.y) * Math.min(1, dt * 10); p.ph += p.sp * run * dt * 4.4;
        drawPed(p);
      }
      for (const q of guests) drawPed(q);                              // the player on foot, friends on foot, mission characters
      P.torso.count = P.head.count = n; P.leg.count = P.shin.count = P.arm.count = P.fore.count = P.hand.count = n * 2; P.bag.count = nb; P.coat.count = nc; HAIR.forEach((h, i) => { h.count = nh[i]; }); for (const k in P) { P[k].instanceMatrix.needsUpdate = true; if (P[k].instanceColor) P[k].instanceColor.needsUpdate = true; }
    },
  };
}
