// The street furniture: what each thing looks like, and where it stands. Everything is drawn by pools (scatter.js), one draw call per kind.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { segIndex, segDist } from './geo.js';
import { streetProps } from './props.js';
import { streetModels } from './extras.js';
import { texGrate, texPosters } from './tex.js';
import { makeProps } from './scatter.js';

const std = o => new THREE.MeshStandardNodeMaterial(o), KERB = 0.15;
// gl: the photographed objects (public/props.glb), leaves: the picture of foliage, extras: the lists worked out by placing.js
export function buildFurniture(scene, D, segs, gl, leaves, extras, glow, { touch, lite }) {
  const models = {}, lampOf = new Map(), lit = (m, k) => { lampOf.set(m, k); return m; };
  if (gl) { gl.scene.updateMatrixWorld(true); for (const top of gl.scene.children) { const parts = []; top.traverse(o => { if (!o.isMesh || /glass/.test(o.material.name)) return; const geo = o.geometry.clone(); for (const k in geo.attributes) { const at = geo.attributes[k]; if (at.array instanceof Float32Array && !at.isInterleavedBufferAttribute) continue; const n = at.itemSize, f = new Float32Array(at.count * n); for (let i = 0; i < at.count; i++) for (let j = 0; j < n; j++) f[i * n + j] = at.getComponent(i, j); geo.setAttribute(k, new THREE.BufferAttribute(f, n)); } geo.applyMatrix4(o.matrixWorld); if (/bulb/.test(o.material.name)) lit(o.material, 5); parts.push({ geo, mat: o.material }); }); models[top.name] = parts; } }
  Object.assign(models, streetProps(leaves)); if (models.planter && models.bush) { models.planter.push(...models.bush); delete models.bush; }
  { const P = streetModels({}, []); for (const k in P) { models[k] = P[k]; for (const q of P[k]) if (q.mat.emissiveMap) lit(q.mat, 6); else if (q.mat.emissive && q.mat.emissive.r > 0.5) lit(q.mat, 9); } }
  const iron = std({ color: 0x1b2420, roughness: 0.48, metalness: 0.65 }), green = std({ color: 0x24392c, roughness: 0.55, metalness: 0.2 }), dot = new THREE.CircleGeometry(0.085, 12).translate(0, 0, 0.135), pole =   mergeGeometries([new THREE.CylinderGeometry(0.055, 0.07, 3.1, 8).translate(0, 1.55, 0), new THREE.BoxGeometry(0.3, 0.9, 0.26).translate(0, 3.25, 0), new THREE.BoxGeometry(0.36, 0.05, 0.34).translate(0, 3.72, 0), new THREE.BoxGeometry(0.22, 0.3, 0.2).translate(0, 1.6, 0.02)]);
  /* the traffic lights: two kinds that take turns, one for the streets that run one way, one for those that cross them. The three lamps of each have a
     glow of their own (main.js moves it, traffic.js keeps the time), so that a change of light costs nothing. */
  for (const [k, r0, g0, o0] of [['sigA', 7, 8, 10], ['sigB', 11, 12, 13]]) models[k] = [{ geo: pole, mat: iron }, { geo: dot.clone().translate(0, 3.53, 0), mat: lit(std({ color: 0xff2a18 }), r0) }, { geo: dot.clone().translate(0, 3.25, 0), mat: lit(std({ color: 0xffa51e }), o0) }, { geo: dot.clone().translate(0, 2.97, 0), mat: lit(std({ color: 0x2aff8a }), g0) }];
  models.bollard = [{ geo: mergeGeometries([new THREE.CylinderGeometry(0.045, 0.052, 0.92, 5).translate(0, 0.46, 0), new THREE.SphereGeometry(0.068, 5, 3).translate(0, 0.96, 0)]), mat: iron }]; models.grate = [{ geo: new THREE.CircleGeometry(0.95, 12).rotateX(-Math.PI / 2), mat: std({ map: texGrate(), roughness: 0.6, metalness: 0.5 }) }];
  models.column = [{ geo: new THREE.CylinderGeometry(0.72, 0.72, 2.9, 16, 1, true).translate(0, 1.75, 0), mat: std({ map: texPosters(), roughness: 0.7, metalness: 0 }) }, { geo: mergeGeometries([new THREE.CylinderGeometry(0.8, 0.86, 0.3, 16).translate(0, 0.15, 0), new THREE.CylinderGeometry(0.9, 0.8, 0.22, 16).translate(0, 3.3, 0), new THREE.SphereGeometry(0.82, 16, 6, 0, 6.2832, 0, 1.5708).scale(1, 0.75, 1).translate(0, 3.4, 0), new THREE.ConeGeometry(0.12, 0.5, 6).translate(0, 4.2, 0)]), mat: green }];
  const k = touch ? 0.7 : 1, opts = { lamp: { r: 230 * k, cap: 110, scale: 1.55 }, bench: { r: 110 * k, cap: 60 }, bin: { r: 90 * k, cap: 60, cast: false }, sigA: { r: 230 * k, cap: 110 }, sigB: { r: 230 * k, cap: 110 }, bollard: { r: 85 * k, cap: 260, cast: false }, grate: { r: 80 * k, cap: 200, cast: false }, column: { r: 260 * k, cap: 24 }, kiosk: { r: 300 * k, cap: 24 }, shelter: { r: 260 * k, cap: 40 }, metro: { r: 260 * k, cap: 16 }, fountain: { r: 170 * k, cap: 16 }, velos: { r: 170 * k, cap: 40 }, cabinet: { r: 90 * k, cap: 50 }, terrace: { r: 80 * k, cap: 160 }, crate: { r: 60 * k, cap: 60 }, board: { r: 60 * k, cap: 40 }, planter: { r: 80 * k, cap: 60 }, carton: { r: 60, cap: 20 }, trash: { r: 60, cap: 20 }, covered: { r: 90, cap: 12 }, barrier: { r: 90, cap: 24 } };
  const F = makeProps(scene, models, opts, glow, lite ? 256 : 512, m => lampOf.get(m) || 0), sgi = segIndex(segs, 80, 26), sig = [];
  for (let i = 0; i < D.f.length; i += 2) {
    const x = D.f[i], z = D.f[i + 1]; let best = null, bd = 6; for (const s of sgi.at(x, z)) { const d = segDist(x, z, s[0], s[1], s[2], s[3]); if (d < bd) { bd = d; best = s; } } if (!best) continue;
    const dx = best[2] - best[0], dz = best[3] - best[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, rd = D.r[best[5]]; if (rd.j) continue;
    for (const dir of rd.o ? [1] : [1, -1]) sig.push([x - uz * dir * (best[4] + 0.45), z + ux * dir * (best[4] + 0.45), Math.atan2(-ux * dir, -uz * dir), Math.abs(ux) > Math.abs(uz)]);
  }
  for (const s of sig) F.add(s[3] ? 'sigA' : 'sigB', s[0], s[1], s[2]);
  const near = (x, z, max) => { let best = null, bd = max; for (const s of sgi.at(x, z)) { if (s[7] > 2) continue; const d = segDist(x, z, s[0], s[1], s[2], s[3]); if (d < bd) { bd = d; best = s; } } return best && Math.atan2(best[2] - best[0], best[3] - best[1]); };
  for (let i = 0; i < D.l.length; i += 2) { F.add('lamp', D.l[i], D.l[i + 1], near(D.l[i], D.l[i + 1], 25) || 0, opts.lamp.scale); if (i % 6 === 0) F.add('bin', D.l[i] + 0.6, D.l[i + 1] + 0.3, i * 0.85, 0.9); }
  const bol = [], lim = D.R + 40; for (let k = 0; k < D.x.length; k += 4) { const x = D.x[k], z = D.x[k + 1], a = D.x[k + 2], w = D.x[k + 3] / 2 + 0.4, dx = Math.sin(a), dz = Math.cos(a); if (Math.abs(x) > lim || Math.abs(z) > lim) continue; for (const sd of [-1, 1]) for (const al of [-2.7, 2.7]) bol.push([x - dz * w * sd + dx * al, z + dx * w * sd + dz * al]); }
  for (const b of bol) F.add('bollard', b[0], b[1]);
  const trees = [], benches = [], cols = []; for (let i = 0; i < D.t.length; i += 3) { const x = D.t[i], z = D.t[i + 1], a = near(x, z, 13); if (a == null) continue; trees.push([x, z, 0, KERB + 0.014]); if ((i / 3) % 6 === 2 || (i / 3) % 97 === 40) ((i / 3) % 97 === 40 ? cols : benches).push([x + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4, a + Math.PI / 2]); }
  for (const t of trees) F.add('grate', t[0], t[1], 0, 1, KERB + 0.014); benches.forEach((b, i) => { if (i % 2 === 0) F.add('bench', b[0], b[1], b[2]); }); for (const q of cols) F.add('column', q[0], q[1], q[2]);
  for (const kind in extras) for (const q of extras[kind]) F.add(kind, q[0], q[1], q[2]);
  return F;
}
