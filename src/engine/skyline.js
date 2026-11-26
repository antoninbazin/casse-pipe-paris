// The landmarks seen from afar: the Eiffel Tower (on the map, at its real place), the towers of La Défense at the end of the Grande Armée,
// the Montparnasse tower, the white domes on the hill of Montmartre, and the stars at night.
// They are silhouettes: no fog on them, their colour is mixed with the sky by setTone() so that they sit in the distance.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The Eiffel Tower stands at its real place, which the map now reaches: one can ride under it. Its square base is turned 45°
// (a foot to each point of the compass, near enough), wide of 124 m; the four feet are obstacles.
const HALF = y => 2.2 + 60 * Math.exp(-y / 78), Y1 = 57, LEGW = y => 25 - 9 * Math.min(1, y / Y1), ROT = Math.PI / 4;      // half-width of the tower at height y; height of the first platform; width of a leg
export const TOWER = D => { const c = (D && D.c) || [48.87378, 2.29504]; return { x: (2.29448 - c[1]) * Math.cos(c[0] * Math.PI / 180) * 111320, z: -(48.85837 - c[0]) * 110574 }; };
export function towerSolids(D) {
  const { x, z } = TOWER(D), out = [], c = HALF(0) - LEGW(0) / 2, hw = LEGW(0) / 2 + 2, co = Math.cos(ROT), si = Math.sin(ROT), Q4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const s of Q4) { const r = Q4.map(q => { const lx = s[0] * c + q[0] * hw, lz = s[1] * c + q[1] * hw; return [x + lx * co + lz * si, z - lx * si + lz * co]; }); out.push({ r, x0: Math.min(...r.map(p => p[0])), x1: Math.max(...r.map(p => p[0])), z0: Math.min(...r.map(p => p[1])), z1: Math.max(...r.map(p => p[1])) }); }
  return out;
}

export function buildSkyline(scene, D) {
  const basic = c => new THREE.MeshBasicNodeMaterial({ color: c, fog: false }), g = new THREE.Group(), tone = [], lights = [];
  const part = (geo, base, glow) => { const m = new THREE.Mesh(geo, basic(base)); m.frustumCulled = true; g.add(m); tone.push({ m, base: new THREE.Color(base), glow: glow ? new THREE.Color(glow[0], glow[1], glow[2]) : null }); return m; };
  const at = (bearing, dist) => { const b = bearing * Math.PI / 180; return [Math.sin(b) * dist, -Math.cos(b) * dist]; };
  const box = (w, h, d, x, y, z, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y + h / 2, z);

  // ---- the Eiffel Tower: four legs that lean in, three platforms, the mast ----
  { const { x, z } = TOWER(D), H = 320, geo = [], lat = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.clearRect(0, 0, 64, 64); q.strokeStyle = '#fff'; q.lineWidth = 9; q.strokeRect(0, 0, 64, 64); q.lineWidth = 7; q.beginPath(); q.moveTo(0, 0); q.lineTo(64, 64); q.moveTo(64, 0); q.lineTo(0, 64); q.stroke(); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
    // lattice: strips between two lines of points that climb together
    const pos = [], uv = [], idx = [], Q4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; let nv = 0;
    const band = (A, B) => { const o = nv; for (let i = 0; i < A.length; i++) { const a = A[i], b = B[i], w = Math.hypot(b[0] - a[0], b[2] - a[2]); pos.push(a[0], a[1], a[2], b[0], b[1], b[2]); uv.push(0, a[1] / 7.5, w / 7.5, a[1] / 7.5); nv += 2; } for (let i = 0; i + 1 < A.length; i++) idx.push(o + i * 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2, o + i * 2 + 3, o + i * 2 + 2); };
    // up to the first platform: four square pylons that lean in, the way under the tower left open between them
    for (const s of Q4) { const line = q => Array.from({ length: 8 }, (_, i) => { const y = Y1 * i / 7, c = HALF(y) - LEGW(y) / 2, hw = LEGW(y) / 2; return [s[0] * c + q[0] * hw, y, s[1] * c + q[1] * hw]; }), C = Q4.map(line); for (let f = 0; f < 4; f++) band(C[f], C[(f + 1) % 4]); }
    // above: one shaft, four faces
    for (let f = 0; f < 4; f++) { const A = [], B = [], N = 18; for (let i = 0; i <= N; i++) { const y = Y1 + (H * 0.9 - Y1) * i / N, h = HALF(y); A.push([Q4[f][0] * h, y, Q4[f][1] * h]); B.push([Q4[(f + 1) % 4][0] * h, y, Q4[(f + 1) % 4][1] * h]); } band(A, B); }
    const face = new THREE.BufferGeometry(); face.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); face.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); face.setIndex(idx); face.rotateY(ROT); face.translate(x, 0, z);
    const m = part(face, 0x5c4a3a, [2.6, 1.7, 0.7]); m.material.alphaMap = lat; m.material.alphaTest = 0.45; m.material.side = THREE.DoubleSide;
    for (const y of [Y1, 115, 276]) geo.push(box(HALF(y) * 2 + 8, 5, HALF(y) * 2 + 8, x, y, z, ROT)); geo.push(box(3, 44, 3, x, H * 0.9 - 6, z));
    { const c = HALF(0) - LEGW(0) / 2, co = Math.cos(ROT), si = Math.sin(ROT); for (const s of Q4) geo.push(box(LEGW(0) + 3, 4, LEGW(0) + 3, x + s[0] * c * co + s[1] * c * si, 0, z - s[0] * c * si + s[1] * c * co, ROT)); }          // the masonry feet
    part(mergeGeometries(geo), 0x4a3c30, [3, 2, 0.8]); lights.push({ x, y: H * 0.9 + 40, z, r: 9 });
  }
  // ---- La Défense: a cluster of glass towers and the hollow cube of the Grande Arche ----
  { const [x, z] = at(296, 3300), a = (296 - 180) * Math.PI / 180, ux = Math.cos(a), uz = Math.sin(a), geo = [], r = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    for (let i = 0; i < 16; i++) { const o = (i - 7.5) * 62 + (r() - 0.5) * 30, d = (r() - 0.5) * 260, h = 90 + r() * 170, w = 34 + r() * 26; geo.push(box(w, h, w * (0.7 + r() * 0.5), x + ux * o - uz * d, 0, z + uz * o + ux * d, r() * 0.5)); }
    part(mergeGeometries(geo), 0x6f8194, [0.5, 0.56, 0.7]);
    const A = [], S = 106; for (const s of [-1, 1]) A.push(box(18, S, S, x + ux * s * (S / 2 - 9), 0, z + uz * s * (S / 2 - 9), -a)); A.push(box(S, 16, S, x, S - 16, z, -a)); part(mergeGeometries(A), 0xd8dde2, [0.8, 0.82, 0.9]); }
  // ---- the Montparnasse tower: one dark slab ----
  { const [x, z] = at(150, 3300); part(box(54, 205, 34, x, 0, z, 0.4), 0x3a3f47, [0.45, 0.42, 0.36]); }
  // ---- Montmartre: the hill, the domes of the basilica ----
  { const [x, z] = at(68, 3200), geo = [new THREE.SphereGeometry(1, 16, 8, 0, 6.3, 0, Math.PI / 2).scale(620, 95, 420).translate(x, 0, z)], dome = (r, h, dx, dz) => { geo.push(new THREE.CylinderGeometry(r, r, h, 12).translate(x + dx, 95 + h / 2, z + dz), new THREE.SphereGeometry(r, 12, 8, 0, 6.3, 0, Math.PI / 2).scale(1, 1.7, 1).translate(x + dx, 95 + h, z + dz)); };
    const hill = part(geo[0], 0x5c6a58, null); geo.length = 0; dome(13, 42, 0, 0); dome(6, 26, -17, 12); dome(6, 26, 17, 12); dome(5, 60, 0, -30); geo.push(box(44, 26, 56, x, 95, z)); part(mergeGeometries(geo), 0xe9e4d8, [1.5, 1.35, 1.1]); void hill; }
  scene.add(g);

  // ---- stars: single pixels on a far dome, only at night ----
  const SN = 700, sp = new Float32Array(SN * 3); { let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < SN; i++) { const a = r() * 6.283, e = Math.asin(0.06 + r() * 0.94), d = 3500; sp[i * 3] = Math.cos(a) * Math.cos(e) * d; sp[i * 3 + 1] = Math.sin(e) * d; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * d; } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); const stars = new THREE.Points(sg, new THREE.PointsNodeMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0, depthWrite: false })); stars.frustumCulled = false; stars.visible = false; scene.add(stars);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(46, 24), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(2.6, 2.6, 2.4), fog: false, transparent: true, opacity: 0 })); moon.visible = false; scene.add(moon);

  const tmp = new THREE.Color();
  return {
    group: g, lights,
    // sky: the colour of the horizon haze; night: 0..1; moonDir: where the moon stands
    setTone(sky, night, moonDir) {
      for (const t of tone) { tmp.copy(t.base).lerp(sky, 0.62 - night * 0.2).multiplyScalar(1 - night * 0.86); if (t.glow) tmp.r += t.glow.r * night * 0.16, tmp.g += t.glow.g * night * 0.16, tmp.b += t.glow.b * night * 0.16; t.m.material.color.copy(tmp); }
      stars.material.opacity = night * 0.9; stars.visible = night > 0.3; moon.material.opacity = night; moon.visible = night > 0.3; if (moonDir) { moon.position.copy(moonDir).multiplyScalar(3300); moon.lookAt(0, 0, 0); }
    },
  };
}
