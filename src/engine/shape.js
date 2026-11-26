// Small modelling kit shared by the motorcycles, the rider and the cars: smooth lofted bodies, tubes, rods, and a "bag" that merges
// everything built into one mesh per material (a machine made of two hundred parts is then a dozen draw calls).
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), spow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
const cr = (a, b, c, d, t) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

/* A body swept along z through cross-sections [z, y, w, h, e, x, lift]: centre (x, y), width, height, e the squareness of the section
   (2 = ellipse, 4+ = box with round corners), lift moves the widest line up or down (-1..1). Sections are joined by a smooth curve.
   opt.arc = [from, to] keeps part of the section only (an open shell: a mudguard, a fairing panel), in turns (0 = right side, .25 = top). */
export function loft(secs, opt = {}) {
  const n = opt.n || 14, sub = opt.sub || 3, arc = opt.arc, open = !!arc, a0 = arc ? arc[0] : 0, a1 = arc ? arc[1] : 1, rings = [], S = secs.map(s => [s[0], s[1], s[2], s[3], s[4] || opt.e || 2.3, s[5] || 0, s[6] || 0]);
  for (let i = 0; i < S.length - 1; i++) { const p0 = S[Math.max(0, i - 1)], p1 = S[i], p2 = S[i + 1], p3 = S[Math.min(S.length - 1, i + 2)]; for (let k = 0; k < sub; k++) { const t = k / sub; rings.push(p1.map((v, j) => (j === 4 ? v + (p2[j] - v) * t : cr(p0[j], v, p2[j], p3[j], t)))); } }
  rings.push(S[S.length - 1]);
  if (opt.range) { const cut = rings.slice(opt.range[0] * sub, opt.range[1] * sub + 1); rings.length = 0; rings.push(...cut); }           // part of the same curve only (a roof over a cabin)
  const pos = [], idx = [], uv = [], cols = open ? n + 1 : n, flip = S[S.length - 1][0] < S[0][0];             // sections given back to front: the faces are turned so they still look outwards
  rings.forEach((r, i) => { for (let k = 0; k < cols; k++) { const t = (a0 + (a1 - a0) * k / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), p = 2 / r[4], sy = spow(s, p); pos.push(r[5] + Math.max(0, r[2]) / 2 * spow(c, p), r[1] + Math.max(0, r[3]) / 2 * (sy + r[6] * (1 - sy * sy)), r[0]); uv.push(k / n, i / (rings.length - 1)); } });
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) { const a = i * cols + k, b = i * cols + (k + 1) % cols, c = a + cols, d = b + cols; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  if (!open) for (const end of [0, rings.length - 1]) { if (opt.caps === false) break; const r = rings[end], ci = pos.length / 3; pos.push(r[5], r[1] + r[3] / 2 * r[6], r[0]); uv.push(0.5, end ? 1 : 0); for (let k = 0; k < n; k++) { const a = end * cols + k, b = end * cols + (k + 1) % n; if (!!end !== flip) idx.push(a, b, ci); else idx.push(a, ci, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* A strip that wraps round a wheel: radius R about the axle (0, cy, cz), from angle a0 to a1 (0 = straight ahead, + = towards the top
   and the back), w wide, with a curved section (crown) and an optional lip that widens at the end. */
export function fender(cy, cz, R, a0, a1, w, opt = {}) {
  const n = opt.n || 12, m = 6, crown = opt.crown ?? 0.035, pos = [], idx = [], uv = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + (a1 - a0) * t, ww = w * (1 + (opt.flare || 0) * t) * (opt.taper ? 1 - opt.taper * Math.abs(t - 0.5) * 2 : 1); for (let k = 0; k <= m; k++) { const s = k / m * 2 - 1, r = R - crown * s * s * (1 + (opt.skirt || 0)); pos.push(s * ww / 2, cy + Math.sin(a) * r, cz + Math.cos(a) * r); uv.push(k / m, t); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k, b = a + 1, c = a + m + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const box = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, Math.max(0.001, Math.min(r, w / 2 - 0.0005, h / 2 - 0.0005, d / 2 - 0.0005)));
export const boxLow = (w, h, d) => new THREE.BoxGeometry(w, h, d);                 // for copies seen from afar: twelve triangles instead of three hundred
export const ell = (rx, ry, rz, seg = 14) => new THREE.SphereGeometry(1, seg, Math.max(6, Math.round(seg * 0.6))).scale(rx, ry, rz);
export const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
// a rod from a to b (radius r at a, r2 at b); round = closed with half spheres (a limb)
export function rod(a, b, r, r2 = r, seg = 8, round = false) {
  const d = b.clone().sub(a), len = d.length(); let g;
  if (round) { const pts = [], k = 5; for (let i = 0; i <= k; i++) { const t = i / k * Math.PI / 2; pts.push([Math.sin(t) * r, -Math.cos(t) * r]); } for (let i = 0; i <= k; i++) { const t = i / k * Math.PI / 2; pts.push([Math.cos(t) * r2, len + Math.sin(t) * r2]); } g = lathe(pts, seg).translate(0, -len / 2, 0); }
  else g = new THREE.CylinderGeometry(r2, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); g.translate(a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2); return g;
}
export const tube = (pts, r, seg = 6, steps) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps || Math.max(8, pts.length * 5), r, seg);
// a flat ring facing x (a brake disc, a bezel)
export const ringX = (r0, r1, seg = 24) => new THREE.RingGeometry(r0, r1, seg).rotateY(Math.PI / 2);

/* Collects geometry per group and per material, then leaves one mesh per pair. */
export function makeBag() {
  const lists = new Map();
  const norm = g => { let o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') o.deleteAttribute(k); if (!o.attributes.uv) o.setAttribute('uv', new THREE.Float32BufferAttribute(o.attributes.position.count * 2, 2)); if (!o.attributes.normal) o.computeVertexNormals(); return o; };
  return {
    // put a geometry (already in the group's frame, or moved by pos / rot) into a group with a material
    add(group, mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { if (rx || ry || rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); if (x || y || z) geo.translate(x, y, z); let m = lists.get(group); if (!m) lists.set(group, m = new Map()); if (!m.has(mat)) m.set(mat, []); m.get(mat).push(norm(geo)); return geo; },
    // both sides at once: f(s) builds the part for the side s = -1 / 1
    both(f) { f(-1); f(1); },
    flush(shadowless = new Set()) { let tris = 0; for (const [group, m] of lists) for (const [mat, gs] of m) { const g = gs.length > 1 ? mergeGeometries(gs, false) : gs[0]; for (const o of gs) if (o !== g) o.dispose(); const mesh = new THREE.Mesh(g, mat); mesh.castShadow = !shadowless.has(mat); mesh.receiveShadow = true; group.add(mesh); tris += g.attributes.position.count / 3; } lists.clear(); return tris; },
  };
}
export const disposeTree = root => root.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
