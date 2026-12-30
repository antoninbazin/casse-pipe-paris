// The plane trees of the avenues, at their real places. A crown is a few dozen boughs (a photograph of leaves on a card, cut out), denser and
// darker inside, lighter where the light comes through; the trunk forks into limbs. Two crowns are drawn per 150 m cell: the full one near
// the player, a lighter one beyond. The leaves move a little in the wind.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, dot, float, hash, instanceIndex, materialColor, mix, normalize, positionLocal, positionWorld, pow, saturate, sin, time, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './tex.js';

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
export function buildTrees(D, M, touch) {
  const r = rng(21), full = [crown(touch ? 46 : 74, 5, 0.4), crown(touch ? 46 : 74, 9, 0.42)], light = crown(touch ? 18 : 26, 7, 0.66), logs = [trunk(3), trunk(8)], stick = new THREE.CylinderGeometry(0.12, 0.24, 1, 6, 1, true).translate(0, 0.5, 0), cells = new Map(), g = new THREE.Group(), lod = []; g.userData.lod = lod;
  for (let i = 0; i < D.t.length; i += 3) { const k = Math.floor(D.t[i] / CS) * 8192 + Math.floor(D.t[i + 1] / CS); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(i); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(); let n = 0;
  for (const ids of cells.values()) {
    const v = n++ % 2, mk = (geo, mat) => { const o = new THREE.InstancedMesh(geo, mat, ids.length); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, near = mk(full[v], M.leaves), far = mk(light, M.leaves), log = mk(logs[v], M.bark), pole = mk(stick, M.bark); let cx = 0, cz = 0;
    ids.forEach((i, k) => {
      const x = D.t[i], z = D.t[i + 1], H = Math.max(7, Math.min(20, D.t[i + 2] || 10.5 + r() * 5)), R = H * (0.29 + r() * 0.06), th = H - R * 1.6; cx += x / ids.length; cz += z / ids.length;
      q.setFromAxisAngle(Y, r() * 6.28); m.compose(p.set(x, th + R * 0.76, z), q, s.set(R, R * (1.02 + r() * 0.16), R)); near.setMatrixAt(k, m); far.setMatrixAt(k, m); m.compose(p.set(x, KERB - 0.05, z), q, s.set(1 + H * 0.045, th + R * 0.55, 1 + H * 0.045)); log.setMatrixAt(k, m); pole.setMatrixAt(k, m);
      const t = r(); col.setRGB(0.9 + t * 0.35, 0.95 + r() * 0.2, 0.75 + t * 0.2); near.setColorAt(k, col); far.setColorAt(k, col);
    });
    for (const o of [near, far, log, pole]) { o.computeBoundingSphere(); o.layers.enable(1); } lod.push({ near, far, log, pole, x: cx, z: cz });
  }
  return g;
}
// which crown each cell shows, from where the camera is
export function treeLod(g, cam, max, near) { for (const c of g.userData.lod) { const d = Math.hypot(c.x - cam.x, c.z - cam.z), on = d < max + 90; c.near.visible = on && d < near; c.far.visible = on && !c.near.visible; c.log.visible = c.near.visible; c.pole.visible = c.far.visible; } }
// the leaves: moved by the wind, darker inside the crown, glowing when the sun stands behind them
export function treeWind(mat, L) {
  const ph = hash(instanceIndex).mul(6.28), sway = sin(time.mul(1.1).add(ph).add(positionLocal.x.mul(3))).mul(0.012).add(sin(time.mul(2.7).add(positionLocal.z.mul(9)).add(ph)).mul(0.006)); mat.side = THREE.DoubleSide;
  mat.positionNode = positionLocal.add(vec3(sway, sway.mul(0.4), sway.mul(0.8))); const deep = attribute('aD', 'float'); mat.colorNode = vec4(materialColor.rgb.mul(deep.mul(1.25)), materialColor.a);
  const see = normalize(positionWorld.sub(cameraPosition)), back = pow(saturate(dot(see, L.uFog.sun)), 3); mat.emissiveNode = materialColor.rgb.mul(vec3(1.5, 1.35, 0.5)).mul(back).mul(L.uFog.g).mul(L.uFog.k).mul(deep.mul(0.5)); 
}
