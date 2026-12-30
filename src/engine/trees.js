// The plane trees of the avenues, at their real places. A crown is a few dozen boughs (a photograph of leaves on a card, cut out), denser and
// darker inside, lighter where the light comes through; the trunk forks into limbs. The full crown is
// drawn near the player, a lighter one beyond: four draw calls for all the trees in sight. The leaves move a little in the wind.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, cos, dot, normalMap, normalize, positionWorld, pow, saturate, sin, texture, time, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './tex.js';
import { Pool } from './uber.js';
import { Scatter } from './scatter.js';

const CS = 150, KERB = 0.15;
// n boughs on a ball that is wider than high, each card facing its own way, with normals that point outwards so the crown is lit as one mass
function crown(n, seed, size) {
  const r = rng(seed), P = [], N = [], U = [], A = [], I = [], v = new THREE.Vector3(), e = new THREE.Euler(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const inner = i < n * 0.28, th = i * 2.39996 + r() * 0.5, cy = 1 - 2 * (i + 0.5) / n, y = inner ? (r() - 0.5) * 0.9 : cy * 0.92 + 0.02, rad = inner ? r() * 0.55 : Math.sqrt(Math.max(0, 1 - y * y)) * (0.74 + r() * 0.24), lump = 1 + 0.16 * Math.sin(th * 3 + y * 5), c = [Math.cos(th) * rad * lump, y * 0.86, Math.sin(th) * rad * lump], s = size * (0.8 + r() * 0.5) * (inner ? 1.2 : 1);
    e.set(r() * 6.28, r() * 6.28, r() * 6.28); q.setFromEuler(e); const k0 = P.length / 3, deep = inner ? 0.42 : 0.62 + 0.38 * Math.min(1, Math.hypot(c[0], c[1], c[2])) * (0.75 + 0.25 * (c[1] + 0.9) / 1.8);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(a * s, b * s, 0).applyQuaternion(q); const x = c[0] + v.x, yy = c[1] + v.y, z = c[2] + v.z; P.push(x, yy, z); U.push(a * 0.5 + 0.5, b * 0.5 + 0.5); A.push(deep * (0.9 + r() * 0.2)); v.set(c[0] * 1.2 + v.x * 0.5, c[1] + 0.35 + v.y * 0.4, c[2] * 1.2 + v.z * 0.5).normalize(); N.push(v.x, v.y, v.z); }
    I.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aD', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); return g;
}
function trunk(seed) {
  const r = rng(seed), parts = [], add = (a, b, r0, r1, seg) => { const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, seg, 2, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2, u.getY(i) * l * 6); parts.push(g); }, V = (x, y, z) => new THREE.Vector3(x, y, z);
  // the bole: rings that stay level (the piece is stretched to the height of the tree: a tilted ring would leave the ground)
  { const n = 10, H = [[0, 0.37, 0, 0], [0.018, 0.29, 0, 0], [0.05, 0.235, 0.005, 0], [0.18, 0.205, 0.03, 0.015], [0.4, 0.185, 0.035, -0.01], [0.64, 0.16, 0.02, -0.03]], P = [], U = [], I = [], ph = r() * 6; H.forEach(([y, q, x, z], j) => { for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, w = 1 + (j < 3 ? 0.16 / (j + 1) : 0.03) * Math.sin(a * 4 + ph) + 0.03 * Math.sin(a * 3 + j * 2 + ph); P.push(x + Math.cos(a) * q * w, y, z + Math.sin(a) * q * w); U.push(i / n * 2, y * 6); if (j && i) { const k = j * (n + 1) + i; I.push(k, k - n - 1, k - n - 2, k, k - n - 2, k - 1); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal, p = g.attributes.position; if (N.getX(3) * p.getX(3) + N.getZ(3) * p.getZ(3) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); } g.setAttribute('normal', g.attributes.normal); parts.push(g); } for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(), m = V(Math.cos(a) * 0.5, 0.8 + r() * 0.06, Math.sin(a) * 0.5); add(V(0.02, 0.58 + r() * 0.05, -0.03), m, 0.13, 0.085, 6); add(m, V(Math.cos(a) * 1.05, 1.02 + r() * 0.1, Math.sin(a) * 1.05), 0.085, 0.04, 5); }
  return mergeGeometries(parts);
}
/* Instance: iA (x, y, z, heading), iB (width, height, hue, 0). wind: how much the leaves move. */
const turned = (v, B, A, wide) => { const q = wide ? v.mul(vec3(B.x, B.y, B.x)) : v.div(vec3(B.x, B.y, B.x)), c = cos(A.w), s = sin(A.w); return vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s))); };
const stand = (m, move) => { const A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'); let p = turned(attribute('position', 'vec3'), B, A, true).add(A.xyz); if (move) p = p.add(move(p, A)); m.positionNode = p; const n = varying(turned(attribute('normal', 'vec3'), B, A, false)); m.normalNode = normalize(cameraViewMatrix.mul(vec4(normalize(n), 0)).xyz); return { A, B, n }; };
export function leafMaterial(map, L) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.78, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.36 }), { B } = stand(m, (p, A) => { const ph = A.x.mul(1.7).add(A.z), a = sin(time.mul(1.1).add(ph).add(p.y.mul(0.6))).mul(0.05), b = sin(time.mul(2.9).add(p.x.mul(2.3)).add(p.z.mul(1.9))).mul(0.022); return vec3(a.add(b), b.mul(0.5), a.mul(0.7).sub(b)); });
  const deep = varying(attribute('aD', 'float')), hue = varying(B.z), t = texture(map, uv()), c = t.rgb.mul(vec3(hue.mul(0.35).add(0.9), hue.mul(0.12).add(0.97), hue.mul(0.16).add(0.76)));
  m.colorNode = vec4(c.mul(deep.mul(1.25)), t.a); const see = normalize(positionWorld.sub(cameraPosition)), back = pow(saturate(dot(see, L.uFog.sun)), 3); m.emissiveNode = c.mul(vec3(1.5, 1.35, 0.5)).mul(back).mul(L.uFog.g).mul(L.uFog.k).mul(deep.mul(0.5)); return m;
}
export function barkMaterial(map, nor) { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 }), { n } = stand(m); m.colorNode = texture(map, uv()); if (nor) { m.normalNode = null; m.normalNode = normalize(cameraViewMatrix.mul(vec4(normalize(n), 0)).xyz.add(texture(nor, uv()).xyz.sub(0.5).mul(vec3(1.1, 1.1, 0)))); } return m; }

// M: { leaves, bark } the two materials. Returns { group, update(camera, near, far) }
export function buildTrees(D, M, touch) {
  const r = rng(21), g = new THREE.Group(), F = { iA: 4, iB: 4 }, near = new Pool(crown(touch ? 46 : 78, 5, 0.4), M.leaves, touch ? 90 : 220, F, { cast: true, also: 1 }), far = new Pool(crown(touch ? 15 : 22, 7, 0.7), M.leaves, touch ? 1100 : 2600, F, { cast: true, also: 1 }), log = new Pool(trunk(3), M.bark, touch ? 90 : 220, F, { cast: true, also: 1 }), pole = new Pool(new THREE.CylinderGeometry(0.12, 0.24, 1, 5, 1, true).translate(0, 0.5, 0), M.bark, touch ? 1100 : 2600, F, { cast: true, also: 1 }), S = new Scatter(7);
  for (let i = 0; i < D.t.length; i += 3) { const H = Math.max(7, Math.min(20, D.t[i + 2] || 10.5 + r() * 5)), R = H * (0.29 + r() * 0.06), th = H - R * 1.6; S.add(D.t[i], D.t[i + 1], r() * 6.28, R, R * (1.02 + r() * 0.16), th, r()); }
  g.add(near.mesh, far.mesh, log.mesh, pole.mesh); const put = (P, x, y, z, a, sx, sy, h) => { const i = P.n * 4; if (P.n >= P.cap) return; const A = P.a.iA, B = P.a.iB; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = a; B[i] = sx; B[i + 1] = sy; B[i + 2] = h; P.n++; };
  return { group: g, pools: [near, far, log, pole], update(cam, rn, rf) { near.n = far.n = log.n = pole.n = 0; const n2 = rn * rn; S.around(cam.x, cam.z, rf, (q, i, d2) => { const [x, z, a, R, Ry, th, hue] = [q[i], q[i + 1], q[i + 2], q[i + 3], q[i + 4], q[i + 5], q[i + 6]], full = d2 < n2 && near.n < near.cap; put(full ? near : far, x, th + R * 0.76, z, a, R, Ry, hue); const H = th + R * 1.6; put(full ? log : pole, x, KERB - 0.05, z, a, 1 + H * 0.045, th + R * 0.55, hue); }); for (const p of [near, far, log, pole]) p.flush(); } };
}
