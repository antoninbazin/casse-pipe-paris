// Life in the streets: cars, vans, buses and motorcycles driving on the real street network, cars parked along
// the kerbs, people walking on the pavements. Every model is generic (no make, no logo) and drawn with instancing.
import * as THREE from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { segDist, segIndex, pointIndex } from './city.js';
import { rng } from './tex.js';
import { buildBike } from './bike.js';
import { CARS, buildCar } from './cars.js';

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
  for (const [mat, list] of by) { const im = new THREE.InstancedMesh(mergeGeometries(list), mat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = shadow ? shadow(mat) : true; im.receiveShadow = true; out.push(im); }
  return out;
}

// ---------- generic vehicles ----------
const cvs = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const plateT = cvs(256, 64, g => { g.fillStyle = '#f3f3ee'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1a3f9c'; g.fillRect(0, 0, 24, 64); g.fillStyle = '#14161a'; g.font = '700 42px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GK-482-TR', 140, 34); });
const rimT = cvs(128, 128, g => { g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, 128, 128); g.translate(64, 64); g.fillStyle = '#17181a'; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.fill(); g.fillStyle = '#b9bdc3'; for (let i = 0; i < 5; i++) { g.rotate(Math.PI * 0.4); g.beginPath(); g.moveTo(-10, -8); g.lineTo(-6, -56); g.lineTo(6, -56); g.lineTo(10, -8); g.fill(); } g.strokeStyle = '#c9cdd2'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 57, 0, 7); g.stroke(); g.fillStyle = '#9da2a8'; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.fillStyle = '#2a2b2e'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); });
const blobT = cvs(64, 64, g => { const r = g.createRadialGradient(32, 32, 3, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.9)'); r.addColorStop(0.62, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const busT = cvs(256, 48, g => { g.fillStyle = '#080808'; g.fillRect(0, 0, 256, 48); g.fillStyle = '#ffb000'; g.textBaseline = 'middle'; g.font = '700 32px Arial, sans-serif'; g.fillText('52', 10, 26); g.font = '700 22px Arial, sans-serif'; g.fillText('ÉTOILE · OPÉRA', 64, 26); });
const spokeT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.translate(64, 64); g.strokeStyle = '#fff'; g.lineWidth = 1.6; for (let i = 0; i < 14; i++) { g.rotate(Math.PI / 7); g.beginPath(); g.moveTo(-62, 0); g.lineTo(62, 0); g.stroke(); } g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); return new THREE.CanvasTexture(c); })();
const tinted = m => { m.userData.tint = true; return m; };                                   // this material takes the colour of each instance
const VM = {
  paint: tinted(new THREE.MeshPhysicalNodeMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 })), glass: std({ color: 0x11161b, roughness: 0.05, metalness: 0.92 }), rubber: std({ color: 0x0d0d0e, roughness: 0.9, metalness: 0 }),
  alloy: std({ color: 0xc2c6cb, roughness: 0.28, metalness: 1 }), trim: std({ color: 0x151618, roughness: 0.62, metalness: 0.1 }), plate: std({ map: plateT, roughness: 0.45, metalness: 0 }), rim: std({ map: rimT, roughness: 0.34, metalness: 0.65 }),
  blob: new THREE.MeshBasicNodeMaterial({ map: blobT, transparent: true, depthWrite: false, fog: false, opacity: 0.62 }), head: glow(1.7, 1.65, 1.5), tail: glow(1.35, 0.08, 0.05), amber: glow(1.7, 0.75, 0.05), sign: new THREE.MeshBasicNodeMaterial({ map: busT }),
  cloth: tinted(std({ color: 0xffffff, roughness: 0.86, metalness: 0 })), skin: std({ color: 0xd6a07c, roughness: 0.8, metalness: 0 }), dark: std({ color: 0x1b1e24, roughness: 0.85, metalness: 0 }), frame: std({ color: 0x2c3036, roughness: 0.4, metalness: 0.7 }), shell: std({ color: 0xe9e9e4, roughness: 0.35, metalness: 0 }),
  flash: glow(0.2, 0.5, 3.2), livery: std({ color: 0x1c3f9c, roughness: 0.4, metalness: 0.2 }),
  spoke: std({ color: 0xaeb3b9, roughness: 0.4, metalness: 0.8, alphaMap: spokeT, alphaTest: 0.5, side: THREE.DoubleSide }),
};
const chaikin = P => { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; o.push([a[0] * 0.78 + b[0] * 0.22, a[1] * 0.78 + b[1] * 0.22], [a[0] * 0.22 + b[0] * 0.78, a[1] * 0.22 + b[1] * 0.78]); } return o; };
const clipP = (poly, f) => { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = f(a), db = f(b); if (da >= 0) out.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out; };
// the glazing is cut out of the body outline itself, so it follows every curve of it
function glassOf(prof, S) { const top = S.gTop || S.H - 0.05, bot = S.gBot || S.belt + 0.045; let g = clipP(clipP(prof, p => p[1] - bot), p => top - p[1]); if (S.gz0 != null) g = clipP(g, p => p[0] - S.gz0); let c = 0; for (const p of g) c += p[0] / g.length; return g.map(p => [c + (p[0] - c) * 1.012, p[1]]); }
// side profile (z forward, y up) pushed across the width, then pinched towards the roof and the two ends
function shell(profile, W, S) {
  const bev = S.bevel || 0.1, d = W - 2 * bev, g = new THREE.ExtrudeGeometry(new THREE.Shape(profile.map(p => new THREE.Vector2(p[0], p[1]))), { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelOffset: -bev * 0.8, bevelSegments: 2, curveSegments: 3 });
  g.translate(0, 0, -d / 2); g.rotateY(-Math.PI / 2); const p = g.attributes.position, L2 = S.L / 2;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = Math.abs(p.getZ(i)), e = clamp((z - (L2 - 1)) / 1, 0, 1); p.setX(i, p.getX(i) * (1 - S.tumble * clamp((y - S.belt) / (S.H - S.belt), 0, 1)) * (1 - S.taper * e * e)); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); const m = mergeVertices(g, 1e-3); m.computeVertexNormals(); return m;
}
function vehicle(S) {
  const g = new THREE.Group(), add = (geo, mat, x = 0, y = 0, z = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(0, ry, rz); g.add(o); return o; }, B = (a, b, c) => new THREE.BoxGeometry(a, b, c), W = S.W, L2 = S.L / 2, prof = chaikin(chaikin(S.prof)), gt = S.gTop || S.H - 0.05, lean = Math.atan(W / 2 * S.tumble / (S.H - S.belt)), t = 1 - S.taper;
  add(shell(prof, W, S), VM.paint); add(shell(glassOf(prof, S), W + 0.016, S), VM.glass); add(new THREE.PlaneGeometry(W + 1, S.L + 0.9).rotateX(-Math.PI / 2), VM.blob, 0, 0.035, 0);
  for (const z of S.axles) for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(S.wr, S.wr, 0.22, 14).rotateZ(Math.PI / 2), VM.rubber, s * (W / 2 - 0.095), S.wr, z); add(new THREE.CircleGeometry(S.wr * 0.74, 14).rotateY(s * Math.PI / 2), VM.rim, s * (W / 2 + 0.018), S.wr, z);
    add(new THREE.CircleGeometry(S.wr + 0.055, 14).rotateY(s * Math.PI / 2), VM.trim, s * (W / 2 + 0.004), S.wr + 0.05, z);
  }
  const zs = (S.axles[0] + S.axles[S.axles.length - 1]) / 2, ls = S.axles[0] - S.axles[S.axles.length - 1] - 2 * S.wr - 0.2;
  for (const s of [-1, 1]) {
    add(B(0.035, 0.12, ls), VM.trim, s * (W / 2 + 0.004), S.wr - 0.05, zs);                                                        // sill
    for (const z of S.pillars || []) add(B(0.028, gt - S.belt + 0.03, S.pw || 0.085), VM.paint, s * (W / 2 * (1 - S.tumble * 0.47) + 0.013), (S.belt + gt) / 2, z, 0, s * lean);
    for (const z of S.doors || []) { add(B(0.008, S.belt - 0.42, 0.014), VM.trim, s * (W / 2 + 0.005), (S.belt + 0.42) / 2, z); add(B(0.014, 0.026, 0.15), VM.alloy, s * (W / 2 + 0.008), S.belt - 0.09, z - 0.2); }
    add(B(0.34, 0.1, 0.09), VM.head, s * (W / 2 - 0.36) * t, S.lamp, L2 - 0.1, -s * 0.38); add(B(0.1, 0.05, 0.06), VM.amber, s * (W / 2 - 0.2) * t, S.lamp - 0.09, L2 - 0.15, -s * 0.6);
    add(B(0.3, 0.1, 0.08), VM.tail, s * (W / 2 - 0.33) * t, S.lampR, -L2 + 0.08, s * 0.35); add(new THREE.SphereGeometry(1, 7, 4).scale(0.06, 0.05, 0.1), VM.paint, s * (W / 2 + 0.05), S.belt + 0.06, S.mirror);
  }
  add(B(W * 0.5, 0.15, 0.05), VM.trim, 0, S.lamp - 0.26, L2 - 0.03); add(B(W * 0.5, 0.018, 0.055), VM.alloy, 0, S.lamp - 0.17, L2 - 0.03); add(B(W * 0.84, 0.1, 0.1), VM.trim, 0, S.wr - 0.04, L2 - 0.08); add(B(W * 0.84, 0.1, 0.1), VM.trim, 0, S.wr - 0.02, -L2 + 0.08);
  add(new THREE.PlaneGeometry(0.5, 0.11), VM.plate, 0, S.lamp - 0.27, L2 + 0.004); add(new THREE.PlaneGeometry(0.5, 0.11).rotateY(Math.PI), VM.plate, 0, S.lampR - 0.2, -L2 - 0.004);
  if (S.rails) for (const s of [-1, 1]) add(B(0.03, 0.03, 1.9), VM.alloy, s * (W / 2 * (1 - S.tumble) - 0.12), S.H + 0.03, -0.45);
  if (S.sign) { add(new THREE.PlaneGeometry(1.7, 0.32), VM.sign, 0, 2.72, L2 + 0.02); add(B(1.7, 0.2, 2.8), VM.trim, 0, S.H + 0.08, -1.2); add(B(W + 0.02, 0.3, S.L - 0.5), VM.trim, 0, 0.5, 0); for (const z of [4.35, -0.6]) add(B(0.03, 2.05, 1.25), VM.glass, -(W / 2 + 0.014), 1.42, z); }
  return g;
}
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
const SPECS = {
  hatch: { L: 4.05, W: 1.76, H: 1.46, belt: 0.98, tumble: 0.2, taper: 0.14, wr: 0.31, axles: [1.3, -1.25], lamp: 0.72, lampR: 0.88, mirror: 0.72, pillars: [-0.28, -1.52], doors: [0.62, -0.36],
    prof: [[-1.98, 0.3], [-2.02, 0.55], [-1.99, 0.9], [-1.9, 1.02], [-1.5, 1.42], [-0.9, 1.46], [0, 1.44], [0.78, 1.02], [1.55, 0.86], [1.9, 0.72], [2.02, 0.52], [1.99, 0.3], [1.7, 0.2], [-1.7, 0.2]] },
  saloon: { L: 4.6, W: 1.8, H: 1.44, belt: 0.98, tumble: 0.2, taper: 0.14, wr: 0.32, axles: [1.42, -1.33], lamp: 0.7, lampR: 0.88, mirror: 0.95, pillars: [-0.08, -1.02], doors: [0.86, -0.18, -1.12],
    prof: [[-2.26, 0.32], [-2.3, 0.58], [-2.26, 0.94], [-2.1, 1], [-1.5, 1.02], [-0.95, 1.4], [-0.3, 1.44], [0.25, 1.42], [1.02, 1], [1.85, 0.84], [2.2, 0.7], [2.3, 0.5], [2.27, 0.3], [1.9, 0.2], [-1.9, 0.2]] },
  suv: { L: 4.45, W: 1.86, H: 1.68, belt: 1.12, tumble: 0.16, taper: 0.12, wr: 0.36, axles: [1.36, -1.32], lamp: 0.9, lampR: 1.05, mirror: 0.8, pillars: [-0.2, -1.2, -1.95], doors: [0.72, -0.3, -1.3], rails: 1,
    prof: [[-2.18, 0.38], [-2.22, 0.7], [-2.2, 1.1], [-2.08, 1.2], [-1.85, 1.62], [-1, 1.68], [0.05, 1.66], [0.85, 1.14], [1.7, 1], [2.1, 0.86], [2.22, 0.6], [2.18, 0.38], [1.85, 0.27], [-1.85, 0.27]] },
  van: { L: 4.95, W: 1.9, H: 1.98, belt: 1.15, tumble: 0.07, taper: 0.09, wr: 0.34, axles: [1.6, -1.5], lamp: 0.9, lampR: 1.2, mirror: 1.5, gz0: 0.55, gTop: 1.86, gBot: 1.2, doors: [1.72, 0.5, -0.9],
    prof: [[-2.45, 0.35], [-2.47, 1.9], [-2.35, 1.98], [0.9, 1.98], [1.25, 1.9], [1.75, 1.2], [2.3, 1.02], [2.46, 0.8], [2.47, 0.4], [2.2, 0.25], [-2.2, 0.25]] },
  bus: { L: 12, W: 2.5, H: 3.05, belt: 1.2, tumble: 0.03, taper: 0.05, bevel: 0.16, wr: 0.48, axles: [3.7, -3.3], lamp: 0.75, lampR: 0.95, mirror: 5.6, sign: 1, gz0: -5.7, gTop: 2.5, gBot: 1.3, pw: 0.14, pillars: [-4.4, -3, -1.6, -0.2, 1.2, 2.6, 4],
    prof: [[-5.95, 0.4], [-6, 2.9], [-5.8, 3.05], [5.55, 3.05], [5.95, 2.85], [6, 0.45], [5.8, 0.32], [-5.8, 0.32]] },
};
const CAR_COLS = [0xf1f1ee, 0xf1f1ee, 0x0e0f11, 0x0e0f11, 0x5d6166, 0x9a9da1, 0x9a9da1, 0x2a2d31, 0x1c2f4d, 0x6d1418, 0x2e4a39, 0xb9b3a4, 0x3b5d86].map(h => new THREE.Color(h));
const BUS_COLS = [0x1c6b62, 0x1c6b62, 0xe2e4e0].map(h => new THREE.Color(h)), MOTO_COLS = [0x2b3138, 0x16171a, 0x7a1420, 0x1c2f4d, 0xd9d9d6, 0x2e4a39].map(h => new THREE.Color(h));
const JACKET = new THREE.Color(0x1c1f24), JEANS = new THREE.Color(0x1f2a3d), SHELL = new THREE.Color(0xeeeeea), HELMS = [0xeeeeea, 0x16171a, 0xa8322b, 0x1c2f4d, 0xd9b23a, 0xeeeeea].map(h => new THREE.Color(h));

// ---------- people ----------
function people(cap) {
  const mats = { cloth: std({ color: 0xffffff, roughness: 0.86, metalness: 0 }), vc: std({ color: 0xffffff, roughness: 0.8, metalness: 0, vertexColors: true }) };
  const tint = (g, r, gr, b) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = gr; a[i * 3 + 2] = b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
  const lathe = (pts, seg = 9) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
  const torso = lathe([[0.001, 0.8], [0.15, 0.83], [0.168, 0.93], [0.145, 1.06], [0.172, 1.27], [0.196, 1.4], [0.16, 1.46], [0.06, 1.5], [0.001, 1.5]], 10).scale(1.08, 1, 0.62);
  const head = mergeGeometries([tint(new THREE.SphereGeometry(1, 12, 9).scale(0.092, 0.115, 0.102).translate(0, 1.64, 0.005), 0.86, 0.64, 0.5), tint(new THREE.SphereGeometry(1, 12, 6, 0, 6.2832, 0, 1.55).scale(0.099, 0.122, 0.11).rotateX(-0.38).translate(0, 1.645, -0.006), 0.13, 0.1, 0.08), tint(new THREE.CylinderGeometry(0.042, 0.05, 0.1, 8).translate(0, 1.51, 0), 0.82, 0.6, 0.47)]);
  const leg = mergeGeometries([tint(lathe([[0.001, 0.02], [0.088, 0], [0.082, -0.2], [0.062, -0.42], [0.058, -0.6], [0.046, -0.8], [0.001, -0.81]], 8).toNonIndexed(), 1, 1, 1), tint(new THREE.SphereGeometry(1, 8, 6).scale(0.052, 0.045, 0.125).translate(0, -0.825, 0.055), 0.12, 0.1, 0.09)]);
  const arm = lathe([[0.001, 0.03], [0.058, 0], [0.05, -0.27], [0.038, -0.55], [0.001, -0.56]], 7), hand = new THREE.SphereGeometry(1, 6, 5).scale(0.036, 0.05, 0.04).translate(0, -0.6, 0);
  const bag = new THREE.BoxGeometry(0.27, 0.36, 0.13).translate(0, 1.2, -0.17);
  const mk = (g, m, n) => { const im = new THREE.InstancedMesh(g, m, n); im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; for (let i = 0; i < n; i++) im.setColorAt(i, CAR_COLS[0]); return im; };
  return { torso: mk(torso, mats.cloth, cap), head: mk(head, mats.vc, cap), leg: mk(leg, mats.vc, cap * 2), arm: mk(arm, mats.cloth, cap * 2), hand: mk(hand, std({ color: 0xd9a27e, roughness: 0.8, metalness: 0 }), cap * 2), bag: mk(bag, mats.cloth, cap) };
}
const TOPS = [0x1d2a44, 0x16171a, 0x6b6f75, 0xc9b79a, 0x4a5a3a, 0x6e1f24, 0xc79a2e, 0xe7e5df, 0x3f628f, 0xa8322b, 0x2b2b2e, 0x8c5a3c].map(h => new THREE.Color(h));
const LEGS = [0x1f2a3d, 0x141518, 0x4b4f55, 0xb7a488, 0x3a2c22, 0x2a3550].map(h => new THREE.Color(h)), SKIN = [[1, 1, 1], [0.95, 0.9, 0.86], [0.8, 0.68, 0.58], [0.62, 0.48, 0.4], [0.45, 0.34, 0.28]].map(c => new THREE.Color(c[0], c[1], c[2]));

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
  const CAPS = { city: 40, hatch: 44, saloon: 36, estate: 26, suv: 34, coupe: 14, kangoo: 26, van: 30, taxi: 10, police: 6 }, SPECIAL = { taxi: [0x0e0f11, 0x0e0f11, 0x2a2d31, 0x9a9da1].map(h => new THREE.Color(h)), police: [new THREE.Color(0xf1f1ee)] };
  for (const k in CARS) def(k, buildCar(CARS[k], VM, opt.touch ? 0 : 1), CARS[k].L, CARS[k].W, CAPS[k] || 24, SPECIAL[k] || CAR_COLS);
  def('bus', vehicle(SPECS.bus), SPECS.bus.L, SPECS.bus.W, 6, BUS_COLS);
  // Two-wheelers built from the game's own bike: the paint and the rider's jacket, trousers and helmet take a colour per instance,
  // so the friends of a multiplayer room (and the traffic) do not all look alike. 'motoP' is the same machine parked, nobody on it.
  const bikeType = (k, cap, empty, model = 'roadster', look = {}) => {
    const b = buildBike({ model, paint: 0xffffff, rider: look }, 1), mm = b.mats; if (empty) b.rider.removeFromParent(); for (const m of [mm.jacket, mm.helmet, mm.jeans]) m.color.set(0xffffff); b.update({ x: 0, y: 0, z: 0, a: 0, v: 0 }, 0.016); b.group.position.set(0, 0, 0); b.group.rotation.set(0, 0, 0); def(k, b.group, 2.2, 0.8, cap, MOTO_COLS);
    const T = TYPES[k]; T.two = 1; for (const q of T.meshes) q.castShadow = [mm.paint, mm.black, mm.jacket, mm.jeans].includes(q.material);          /* the silhouette is enough for a shadow */
    T.tints = [[mm.paint, 'col', MOTO_COLS[0]], [mm.paintD, 'col', MOTO_COLS[0]], [mm.jacket, 'top', JACKET], [mm.jeans, 'leg', JEANS], [mm.helmet, 'helm', SHELL]].map(([mat, key, dflt]) => [T.meshes.find(q => q.material === mat), key, dflt]).filter(t => t[0]);
    for (const t of T.tints) for (let i = 0; i < cap; i++) t[0].setColorAt(i, t[2]);
  };
  bikeType('moto', 14); bikeType('motoP', 12, true); bikeType('motoS', 8, false, 'sport'); bikeType('motoT', 6, false, 'trail'); bikeType('motoC', 6, false, 'custom');
  bikeType('scoot', 14, false, 'scoot', { helmet: 'jet' }); bikeType('scootL', 8, false, 'scoot', { helmet: 'jet', jacket: 'hoodie', pack: 'cube' }); bikeType('scootP', 12, true, 'scoot');
  def('velo', velo(), 1.8, 0.6, 12, TOPS); for (const k in TYPES) TYPES[k].key = k;
  const P = people((opt.peds || 60) + 28); for (const k in P) scene.add(P[k]);

  // ---------- moving vehicles ----------
  const veh = [], mix = opt.touch ? { city: 4, hatch: 4, saloon: 3, estate: 1, suv: 3, kangoo: 2, van: 2, taxi: 2, bus: 2, moto: 2, motoS: 1, scoot: 3, scootL: 2, velo: 5 } : { city: 6, hatch: 7, saloon: 5, estate: 3, suv: 5, coupe: 2, kangoo: 3, van: 4, taxi: 3, bus: 4, moto: 3, motoS: 2, motoT: 1, motoC: 1, scoot: 4, scootL: 3, velo: 9 };
  for (const k in mix) for (let i = 0; i < mix[k]; i++) veh.push({ type: TYPES[k], big: k === 'bus', moto: !!TYPES[k].two, velo: k === 'velo', len: TYPES[k].len, wid: TYPES[k].wid, col: TYPES[k].cols[Math.floor(R() * TYPES[k].cols.length)], vmax: (k === 'bus' ? 9.5 : /^moto/.test(k) ? 14 : /^scoot/.test(k) ? 11.5 : k === 'velo' ? 5.3 : 11.5) * (0.88 + R() * 0.26), top: TYPES[k].two ? TOPS[(i * 5 + veh.length) % TOPS.length] : null, helm: TYPES[k].two ? HELMS[(i + veh.length) % HELMS.length] : null, on: false, x: 0, z: 0, a: 0, v: 0, stuck: 0, free: 0 });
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
  const slots = [], kinds = ['city', 'city', 'hatch', 'hatch', 'hatch', 'saloon', 'saloon', 'estate', 'suv', 'suv', 'coupe', 'kangoo', 'kangoo', 'van', 'scootP', 'scootP', 'motoP'];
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

  const M4 = new THREE.Matrix4(), Mr = new THREE.Matrix4(), Ml = new THREE.Matrix4(), Zax = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), Pv = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), Yax = new THREE.Vector3(0, 1, 0), Xax = new THREE.Vector3(1, 0, 0);
  const obb = (o, x, z, rad) => { const dx = x - o.x, dz = z - o.z, s = Math.sin(o.a), c = Math.cos(o.a); return Math.abs(dx * s + dz * c) < o.len / 2 + rad && Math.abs(dx * c - dz * s) < o.wid / 2 + rad; };
  let first = true, tick = 0; const extras = [], guests = [], peersB = [], fixed = [], ev = [];                       // mission actors (escort, rival, patrol car...) drawn with the same models

  return {
    veh, peds, slots, extras, guests, peersB, fixed, ev, types: TYPES,
    // night: 0..1, headlamps and tail lamps shine harder in the dark
    glow(night) { VM.head.color.setRGB(1.7 + night * 6, 1.65 + night * 5.6, 1.5 + night * 4.4); VM.tail.color.setRGB(1.35 + night * 4.5, 0.08 + night * 0.2, 0.05 + night * 0.1); },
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
      const drawPed = p => {
        const s = p.s, lie = p.lie || 0, sit = p.sit ? 1 : 0, sw = lie || sit ? 0 : Math.sin(p.ph) * (p.glide ? 0.3 : 1); Q.setFromAxisAngle(Yax, p.a); if (lie) Q.multiply(Q2.setFromAxisAngle(Xax, -1.5 * lie));
        Mr.compose(Pv.set(p.x, p.y + (lie ? 0.2 * lie : Math.abs(sw) * 0.02) - sit * 0.4 * s, p.z), Q, V.set(s, s, s)); P.torso.setMatrixAt(n, Mr); P.head.setMatrixAt(n, Mr); P.torso.setColorAt(n, p.top); P.head.setColorAt(n, p.skin); if (p.bag) { P.bag.setMatrixAt(nb, Mr); P.bag.setColorAt(nb++, p.leg); }
        for (const sd of [-1, 1]) { const i2 = n * 2 + (sd > 0 ? 1 : 0);
          Ml.compose(Pv.set(0.085 * sd, 0.87, 0), Q2.setFromAxisAngle(Xax, sit ? -1.45 : sw * 0.55 * sd), S1); M4.multiplyMatrices(Mr, Ml); P.leg.setMatrixAt(i2, M4); P.leg.setColorAt(i2, p.leg);
          Ml.compose(Pv.set(0.215 * sd, 1.43, 0), Q2.setFromAxisAngle(Xax, p.punch && sd > 0 ? -1.5 * p.punch : sit ? -0.5 : -sw * 0.42 * sd), S1); M4.multiplyMatrices(Mr, Ml); P.arm.setMatrixAt(i2, M4); P.arm.setColorAt(i2, p.top); P.hand.setMatrixAt(i2, M4); P.hand.setColorAt(i2, p.skin); }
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
      P.torso.count = P.head.count = n; P.leg.count = P.arm.count = P.hand.count = n * 2; P.bag.count = nb; for (const k in P) { P[k].instanceMatrix.needsUpdate = true; if (P[k].instanceColor) P[k].instanceColor.needsUpdate = true; }
    },
  };
}
