/* The people of the streets. Ten bodies with real proportions, clothes and faces (MakeHuman, public domain; tools/people), moved by the graphics
   card: the skeleton of every pose of every body is worked out once, kept in a texture, and each vertex reads the bones it hangs from.
   A person is then a few numbers: where he stands, which pose, how far into the next one, what colours he wears. */
import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, cos, float, floor, int, ivec2, max, mix, mod, normalize, round, select, sin, step, abs, texture, textureLoad, uv, varying, vec3, vec4 } from 'three/tsl';
import { BODY } from '../content/people.js';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import { Pool, arrayTexture, colour } from './uber.js';

const BONES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'clavL', 'uarmL', 'larmL', 'handL', 'clavR', 'uarmR', 'larmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'], UPB = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17], NB = BONES.length, COLS = 4;
// ---------- poses ----------
const T2 = Math.PI * 2, curve = pts => t => { t -= Math.floor(t); for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const a = pts[i - 1], b = pts[i], k = (t - a[0]) / (b[0] - a[0]), s = k * k * (3 - 2 * k); return a[1] + (b[1] - a[1]) * s; } return pts[0][1]; };
const GAIT = {
  walk: { hip: curve([[0, 0.5], [0.12, 0.42], [0.32, 0.08], [0.5, -0.2], [0.6, -0.12], [0.75, 0.34], [0.88, 0.56], [1, 0.5]]), knee: curve([[0, 0.06], [0.13, 0.3], [0.4, 0.06], [0.5, 0.18], [0.62, 0.72], [0.72, 1.06], [0.87, 0.4], [0.97, 0.03], [1, 0.06]]), foot: curve([[0, 0.02], [0.08, -0.14], [0.4, 0.18], [0.5, 0.06], [0.62, -0.36], [0.73, -0.14], [0.86, 0.02], [1, 0.02]]), lean: 0.04, arm: 0.42, elbow: 0.3, yaw: 0.09 },
  run: { hip: curve([[0, 0.62], [0.15, 0.36], [0.36, -0.34], [0.5, -0.22], [0.7, 0.66], [0.85, 1.02], [1, 0.62]]), knee: curve([[0, 0.32], [0.14, 0.72], [0.35, 0.26], [0.5, 1.05], [0.65, 1.95], [0.8, 1.35], [1, 0.32]]), foot: curve([[0, 0.05], [0.18, 0.3], [0.36, -0.42], [0.55, -0.5], [0.8, 0], [1, 0.05]]), lean: 0.2, arm: 0.8, elbow: 1.45, yaw: 0.16 },
};
// a pose: { bone: [rx, ry, rz] } (radians; rx > 0 bends backwards), y / z: shift of the hips, free: the feet do not have to touch the ground
const gait = (G, t) => { const c = Math.cos(t * T2), P = {}, leg = (s, p) => { P['thigh' + s] = [-G.hip(p), 0, 0]; P['shin' + s] = [G.knee(p), 0, 0]; P['foot' + s] = [-G.foot(p), 0, 0]; }; leg('L', t); leg('R', t + 0.5); P.pelvis = [G.lean, -G.yaw * c, 0.035 * Math.sin(t * T2)]; P.spine = [G.lean * 0.4, G.yaw * 0.9 * c, -0.02 * Math.sin(t * T2)]; P.chest = [0, G.yaw * 0.9 * c, -0.02 * Math.sin(t * T2)]; P.neck = [-G.lean * 0.6, -G.yaw * 0.6 * c, 0]; P.head = [-G.lean * 0.6, -G.yaw * 0.4 * c, 0]; P.uarmL = [G.arm * c, 0, 0.06]; P.uarmR = [-G.arm * c, 0, -0.06]; P.larmL = [-G.elbow - 0.22 * Math.max(0, -c), 0, 0]; P.larmR = [-G.elbow - 0.22 * Math.max(0, c), 0, 0]; return P; };
const rest = () => ({ uarmL: [0.03, 0, 0.05], uarmR: [0.03, 0, -0.05], larmL: [-0.28, -0.1, 0], larmR: [-0.28, 0.1, 0], thighL: [0, 0.12, 0.05], thighR: [0, -0.12, -0.05] }), W = (t, n = 1, o = 0) => Math.sin((t * n + o) * T2);
const CLIPS = {
  idle: [72, 14, t => { const s = W(t), P = rest(); P.pelvis = [0, 0.03 * s, 0.035 * s]; P.x = 0.02 * s; P.spine = [0.01 * W(t, 4), 0, -0.03 * s]; P.chest = [-0.015 * W(t, 4), 0.04 * W(t, 1, 0.2), -0.02 * s]; P.head = [0.03 + 0.03 * W(t, 2), 0.35 * W(t, 1, 0.3) * Math.abs(W(t, 0.5)), 0]; P.shinL = [0.06 + 0.06 * Math.max(0, -s), 0, 0]; P.shinR = [0.06 + 0.06 * Math.max(0, s), 0, 0]; P.thighL[0] = -0.05 - 0.05 * Math.max(0, -s); P.thighR[0] = -0.05 - 0.05 * Math.max(0, s); return P; }],
  walk: [32, 0, t => gait(GAIT.walk, t)], run: [24, 0, t => gait(GAIT.run, t)],
  sit: [48, 10, t => ({ thighL: [-1.5, 0.1, 0], thighR: [-1.5, -0.12, 0], shinL: [1.46, 0, 0], shinR: [1.5, 0, 0], spine: [0.05, 0, 0], chest: [0.1 + 0.015 * W(t, 3), 0.05 * W(t), 0], head: [0.02, 0.3 * W(t, 1, 0.2), 0], uarmL: [-0.45, 0, 0.12], uarmR: [-0.5 - 0.1 * W(t), 0, -0.1], larmL: [-0.95, 0, 0], larmR: [-1.05 - 0.2 * Math.max(0, W(t)), 0, 0] })],
  talk: [96, 24, t => { const P = CLIPS.idle[2](t); P.uarmR = [-0.25 - 0.25 * Math.max(0, W(t, 2)), 0, -0.12]; P.larmR = [-1.25 - 0.35 * W(t, 4), 0.35 + 0.2 * W(t, 3), 0]; P.uarmL = [-0.15 - 0.2 * Math.max(0, W(t, 2, 0.4)), 0, 0.1]; P.larmL = [-1.0 - 0.3 * W(t, 3, 0.2), -0.45, 0]; P.head = [0.05 * W(t, 5), 0.12 * W(t, 2), 0.05 * W(t, 3)]; return P; }],
  phone: [64, 12, t => { const P = CLIPS.idle[2](t); P.uarmR = [-0.4, 0, -0.04]; P.larmR = [-1.65, 0.5, 0]; P.head = [0.42, -0.08, 0]; P.neck = [0.2, 0, 0]; return P; }],
  call: [64, 12, t => { const P = CLIPS.idle[2](t); P.uarmR = [-0.75, 0, -0.35]; P.larmR = [-2.3, 0.45, 0]; P.head = [0.06, 0.25 * W(t), -0.12]; return P; }],
  punch: [14, 0, t => { const k = t < 0.35 ? t / 0.35 : Math.max(0, 1 - (t - 0.45) / 0.55), g = Math.min(1, k); return { pelvis: [0.05, 0.35 * g, 0], chest: [0.05, 0.45 * g, 0], thighL: [-0.45, 0, 0.05], shinL: [0.5, 0, 0], thighR: [0.25, 0, -0.05], shinR: [0.35, 0, 0], uarmL: [-0.8, 0.2, 0.1], larmL: [-1.9, 0, 0], uarmR: [-0.5 - 1.05 * g, -0.1, -0.1], larmR: [-1.9 + 1.8 * g, 0, 0], head: [0, -0.5 * g, 0] }; }],
  fall: [16, 0, t => { const k = t * t * (3 - 2 * t); return { pelvis: [-1.5 * k, 0, 0.05 * k], free: k, y: -0.86 * k, z: -0.25 * k, spine: [0.12 * k, 0, 0], head: [0.3 * Math.sin(k * 3), 0.4 * k, 0], thighL: [-0.5 * Math.sin(k * 3) - 0.1, 0, 0.12 * k], shinL: [0.6 * Math.sin(k * 3) + 0.25 * k, 0, 0], thighR: [-0.7 * Math.sin(k * 3), 0, -0.14 * k], shinR: [0.4 * Math.sin(k * 3), 0, 0], uarmL: [-0.4 * k, 0, 0.9 * k + 0.05], uarmR: [-0.2 * k, 0, -0.75 * k - 0.05], larmL: [-0.4, 0, 0], larmR: [-0.6 * k - 0.2, 0, 0] }; }],
  up: [32, 12, t => ({ ...rest(), uarmL: [0, 0, 2.5], uarmR: [0, 0, -2.5], larmL: [-0.3 - 0.05 * W(t), 0, 0.35], larmR: [-0.3, 0, -0.35], chest: [-0.05, 0, 0], head: [-0.05, 0.12 * W(t), 0], shinL: [0.1, 0, 0], shinR: [0.1, 0, 0], thighL: [-0.06, 0, 0.05], thighR: [-0.06, 0, -0.05] })],
  dance: [64, 30, t => { const b = W(t, 4), h = W(t, 2); return { pelvis: [0.04, 0.25 * h, 0.12 * h], x: 0.05 * h, spine: [0, -0.12 * h, -0.1 * h], chest: [0.05 * b, -0.2 * h, -0.05 * h], head: [0.12 * b, 0.1 * h, 0], thighL: [-0.3 - 0.2 * Math.max(0, h), 0.2, 0.05], shinL: [0.5 + 0.35 * Math.max(0, h), 0, 0], thighR: [-0.3 - 0.2 * Math.max(0, -h), -0.2, -0.05], shinR: [0.5 + 0.35 * Math.max(0, -h), 0, 0], uarmL: [-1.1 - 0.5 * h, 0, 0.6 + 0.3 * b], larmL: [-1.4 - 0.3 * b, 0, 0], uarmR: [-1.1 + 0.5 * h, 0, -0.6 - 0.3 * b], larmR: [-1.4 + 0.3 * b, 0, 0] }; }],
  aim: [24, 8, t => ({ pelvis: [0, -0.35, 0], chest: [0, -0.25, 0], head: [0.04, 0.5, 0], thighL: [-0.25, 0, 0.1], shinL: [0.25, 0, 0], thighR: [0.15, 0, -0.1], shinR: [0.15, 0, 0], uarmR: [-1.5 + 0.01 * W(t), 0.45, 0], larmR: [-0.08, 0, 0], uarmL: [-1.25, -0.35, 0.1], larmL: [-0.75, 0, 0] })],
  carry: [32, 0, t => { const P = gait({ ...GAIT.walk, arm: 0.03 }, t); P.uarmL = [-0.65, -0.1, 0.12]; P.uarmR = [-0.65, 0.1, -0.12]; P.larmL = [-1.15, -0.2, 0]; P.larmR = [-1.15, 0.2, 0]; return P; }],
  jump: [12, 0, t => ({ thighL: [-0.8, 0, 0.05], shinL: [1.1, 0, 0], thighR: [-0.2, 0, -0.05], shinR: [0.8, 0, 0], footL: [0.3, 0, 0], footR: [0.4, 0, 0], uarmL: [-0.8, 0, 0.7], uarmR: [-0.6, 0, -0.7], larmL: [-0.6, 0, 0], larmR: [-0.6, 0, 0], free: 1, y: 0.02 * W(t) })],
  fly: [24, 10, t => ({ pelvis: [1.25, 0, 0.04 * W(t)], free: 1, spine: [-0.15, 0, 0], chest: [-0.2, 0, 0], head: [-0.7, 0, 0], thighL: [0.1, 0, 0.35], thighR: [0.1, 0, -0.35], shinL: [0.6 + 0.08 * W(t, 2), 0, 0], shinR: [0.6 - 0.08 * W(t, 2), 0, 0], uarmL: [0, 0, 1.6 + 0.05 * W(t, 2)], uarmR: [0, 0, -1.6 + 0.05 * W(t, 2)], larmL: [-0.5, 0, 0], larmR: [-0.5, 0, 0] })],
  chute: [32, 8, t => ({ free: 1, pelvis: [-0.1 + 0.03 * W(t), 0, 0.03 * W(t)], thighL: [-0.55, 0, 0.1], thighR: [-0.45, 0, -0.1], shinL: [0.5, 0, 0], shinR: [0.6, 0, 0], uarmL: [0, 0, 2.5], uarmR: [0, 0, -2.5], larmL: [-0.5, 0, 0.3], larmR: [-0.5, 0, -0.3], head: [0.25, 0, 0] })],
  swim: [32, 14, t => ({ free: 1, pelvis: [1.15, 0, 0.08 * W(t)], head: [-0.8, 0, 0], thighL: [-0.2 + 0.35 * W(t, 2), 0, 0.1], thighR: [-0.2 - 0.35 * W(t, 2), 0, -0.1], shinL: [0.35, 0, 0], shinR: [0.35, 0, 0], uarmL: [-1.6 - 1.2 * W(t), 0, 0.5], uarmR: [-1.6 + 1.2 * W(t), 0, -0.5], larmL: [-0.5, 0, 0], larmR: [-0.5, 0, 0] })],
};
const START = {}; let ROWS = 0; for (const k in CLIPS) { START[k] = ROWS; ROWS += CLIPS[k][0]; }
const STRIDE = { walk: 1.32, run: 2.5, carry: 1.2 };

const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), e0 = new THREE.Euler(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), rot = r => (r ? new THREE.Quaternion().setFromEuler(e0.set(r[0], r[1], r[2], 'YXZ')) : new THREE.Quaternion());
/* The bodies were modelled standing with arms and legs apart. HANG: for each bone, the turn that lets it hang straight; a pose is counted from there.
   J: where the joints are at rest. */
const arc = (a, b, x, y, z) => new THREE.Quaternion().setFromUnitVectors(v0.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), v1.set(x, y, z).normalize()), ID = new THREE.Quaternion();
export const hang = J => { const D = BONES.map(() => ID); for (const [k, s] of [[5, 1], [9, -1]]) { D[k + 1] = arc(J[k + 1], J[k + 2], s * 0.12, -1, -0.02); D[k + 2] = D[k + 3] = arc(J[k + 2], J[k + 3], s * 0.02, -1, 0.02); } for (const [k, s] of [[13, 1], [16, -1]]) { D[k] = D[k + 1] = arc(J[k], J[k + 2], s * 0.015, -1, (J[k + 2][2] - J[k][2]) / (J[k][1] - J[k + 2][1])); D[k + 2] = new THREE.Quaternion().setFromAxisAngle(v0.set(0, 1, 0), -s * 0.12); } return D; };
// rotation q and position x of a joint -> three rows of the matrix that moves the skin
export const rows = (q, X, j, out, i, dy = 0, k = 1) => { const x = q.x, y = q.y, z = q.z, w = q.w, R = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], t = [X.x, X.y + dy, X.z]; for (let r = 0; r < 3; r++) { const o = i + r * 4, a = R[r * 3] * k, b = R[r * 3 + 1] * k, c = R[r * 3 + 2] * k; out[o] = a; out[o + 1] = b; out[o + 2] = c; out[o + 3] = t[r] - (a * j[0] + b * j[1] + c * j[2]); } };
function solve(J, D, P, out, o) {
  const G = [], F = [], X = []; for (let b = 0; b < NB; b++) { const n = BONES[b], up = UPB[b], r = rot(P[n]); G[b] = up < 0 ? r : G[up].clone().multiply(r); F[b] = G[b].clone().multiply(D[b]); X[b] = up < 0 ? new THREE.Vector3(J[0][0] + (P.x || 0), J[0][1] + (P.y || 0), J[0][2] + (P.z || 0)) : v0.set(J[b][0] - J[up][0], J[b][1] - J[up][1], J[b][2] - J[up][2]).applyQuaternion(F[up]).add(X[up]).clone(); }
  // the lower foot stands on the ground
  let dy = 0; if (!P.free || P.free < 1) { let lo = 1e9; for (const f of [15, 18]) { const h = J[f][1]; lo = Math.min(lo, v0.set(0, -h, 0.15).applyQuaternion(G[f]).add(X[f]).y, v1.set(0, -h, -0.05).applyQuaternion(G[f]).add(X[f]).y); } dy = -lo * (1 - (P.free || 0)); }
  for (let b = 0; b < NB; b++) rows(F[b], X[b], J[b], out, o + b * 12, dy);
}

/* people.bin: the bodies (tools/people/pack.mjs). -> [{ n, joints, lods: [{ v, i, pos, nor, uv, bi, bw, ix }] }] with typed arrays */
export async function peopleData() {
  const r = await fetch('people/people.bin'); if (!r.ok) throw new Error('people.bin : ' + r.status); const raw = new Uint8Array(await r.arrayBuffer()), U = raw[0] === 0x1f ? gunzipSync(raw) : raw, dv = new DataView(U.buffer, U.byteOffset), hl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(U.subarray(8, 8 + hl))), base = U.byteOffset + 8 + hl, arr = (T, o, n) => new T(U.buffer.slice(base + o, base + o + n * T.BYTES_PER_ELEMENT));
  for (const m of H) for (const L of m.lods) Object.assign(L, { pos: arr(Int16Array, L.pos, L.v * 4), nor: arr(Int8Array, L.nor, L.v * 4), uv: arr(Uint16Array, L.uv, L.v * 2), bi: arr(Uint8Array, L.bi, L.v * 4), bw: arr(Uint8Array, L.bw, L.v * 4), ix: arr(Uint16Array, L.ix, L.i) }); return H;
}
export const bodyGeometry = L => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(L.pos, 4, true)); g.setAttribute('normal', new THREE.BufferAttribute(L.nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(L.uv, 2, true)); g.setAttribute('bi', new THREE.BufferAttribute(L.bi, 4, true)); g.setAttribute('bw', new THREE.BufferAttribute(L.bw, 4, true)); g.setIndex(new THREE.BufferAttribute(L.ix, 1)); return g; };

// who is who: the bodies, and what suits them. own: the clothes keep their colours
const HAIR = { m: [0x1b1410, 0x33231a, 0x5a4230, 0x8a6a45, 0x17120f, 0x9a958f], f: [0x2a1a12, 0x5b3a22, 0x9a7040, 0x1a1310, 0x7a2f1c, 0xb8935c] }.m, HAIRF = [0x2a1a12, 0x5b3a22, 0x9a7040, 0x1a1310, 0x7a2f1c, 0xb8935c];
const col = h => new THREE.Color(h), WHITE = col(0xffffff);
export async function loadPeople(scene, H, { size, near, cap = 60, layer, bright, pics }) {
  const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' : ' + r.status); return r; }, NM = H.length;
  // faces and clothes
  const A = pics.image.data, c = document.createElement('canvas'); c.width = c.height = size; const g2 = c.getContext('2d', { willReadFrequently: true });
  await Promise.all(H.map(async (m, i) => { const im = await createImageBitmap(await (await get('people/' + m.n + '.webp')).blob(), { premultiplyAlpha: 'none' }); g2.globalCompositeOperation = 'copy'; g2.imageSmoothingQuality = 'high'; g2.drawImage(im, 0, 0, size, size); A.set(g2.getImageData(0, 0, size, size).data, i * size * size * 4); im.close(); }));
  pics.needsUpdate = true;
  // the poses, a few bodies at a time so that nothing stutters
  const TH = Math.ceil(ROWS * NM / COLS), TW = NB * 3 * COLS, B = new Float32Array(TW * TH * 4), row = new Float32Array(NB * 12);
  for (let m = 0; m < NM; m++) { const J = H[m].joints, D = hang(J); for (const k in CLIPS) { const [n, , f] = CLIPS[k], loop = !['punch', 'fall'].includes(k); for (let i = 0; i < n; i++) { solve(J, D, f(loop ? i / n : i / (n - 1)), row, 0); const r = m * ROWS + START[k] + i; B.set(row, ((r % TH) * TW + Math.floor(r / TH) * NB * 3) * 4); } } await new Promise(r => setTimeout(r)); }
  const bones = new THREE.DataTexture(B, TW, TH, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;

  // ---- the material ----
  const make = shadow => {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0, side: THREE.DoubleSide }), iA = attribute('iA', 'vec4'), iB = attribute('iB', 'vec4'), bi = attribute('bi', 'vec4').mul(255), bw = attribute('bw', 'vec4'), at = (r, b, k) => { const c2 = floor(r.div(TH)); return textureLoad(bones, ivec2(int(c2.mul(NB * 3).add(b.mul(3)).add(k).add(0.5)), int(r.sub(c2.mul(TH)).add(0.5)))); };
    const p = attribute('position', 'vec3').mul(2.2), p4 = vec4(p, 1), n4 = vec4(attribute('normal', 'vec3'), 0), bone = (b, w) => [0, 1, 2].map(k => mix(at(iB.x, b, k), at(iB.y, b, k), iB.z).mul(w)); const M = [0, 1, 2].map(() => null); for (const [b, w] of [[round(bi.x), bw.x], [round(bi.y), bw.y], [round(bi.z), bw.z]]) bone(b, w).forEach((q, k) => { M[k] = M[k] ? M[k].add(q) : q; }); const R = M.map(q => q.toVar());
    const c1 = cos(iA.w), s1 = sin(iA.w), turn = v => vec3(v.x.mul(c1).add(v.z.mul(s1)), v.y, v.z.mul(c1).sub(v.x.mul(s1))); m.positionNode = turn(vec3(R[0].dot(p4), R[1].dot(p4), R[2].dot(p4)).mul(iB.w)).add(iA.xyz);
    if (shadow) { m.colorNode = vec4(0.5, 0.5, 0.5, 1); return m; }
    const nw = varying(turn(vec3(R[0].dot(n4), R[1].dot(n4), R[2].dot(n4)))); m.normalNode = normalize(cameraViewMatrix.mul(vec4(nw, 0)).xyz);
    const reg = round(bi.w), sq = v => v.mul(v), i0 = attribute('i0', 'vec4'), tint = varying(select(abs(reg.sub(1)).lessThan(0.5), sq(i0.rgb).mul(4.4), select(abs(reg.sub(2)).lessThan(0.5), sq(attribute('i1', 'vec4').rgb).mul(4.4), select(abs(reg.sub(4)).lessThan(0.5), sq(attribute('i2', 'vec4').rgb).mul(4.4), select(abs(reg.sub(6)).lessThan(0.5), sq(attribute('i2', 'vec4').rgb).mul(1.1), vec3(1)))))), skin = varying(max(step(reg, 0.5), step(6.5, reg))), hair = varying(step(abs(reg.sub(4)), 0.5)), T = texture(pics, uv()).depth(round(varying(i0.w.mul(255))));
    m.colorNode = vec4(T.rgb.mul(tint), T.a.mul(hair.mul(0.9).add(1))); m.alphaTest = 0.4; m.roughnessNode = mix(float(0.82), float(0.52), skin); if (bright) m.emissiveNode = T.rgb.mul(skin).mul(vec3(0.05, 0.018, 0.01)); return m;
  };
  const mat = make(false), geo = bodyGeometry;
  const F = { iA: 4, iB: 4, i0: '4c', i1: '4c', i2: '4c' }, P = H.map(m => m.lods.map((L, k) => { const p = new Pool(geo(L), mat, k ? cap : 16, F); scene.add(p.mesh); return p; })), dark = new Pool(geo(H[0].lods[1]), make(true), 40, { iA: 4, iB: 4 }, { cast: true, layer }); scene.add(dark.mesh);

  // ---- a helmet, for those who had one when they came off (p.helm: its colour): one shell and its visor, moved with the bone of the head ----
  const HM = 10, shell = (() => { const g = new THREE.SphereGeometry(1, 26, 18).toNonIndexed(), P = g.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i += 3) { const y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, z = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3, x = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, glass = z > 0.3 && Math.abs(x) < 0.86 && y > -0.2 && y < 0.42; C.fill(glass ? 0.015 : y < -0.82 ? 0.03 : 1, i * 3, i * 3 + 9); }
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), chin = Math.max(0, z) * Math.max(0, Math.min(1, (0.05 - y) / 0.6)); P.setXYZ(i, x * 0.126, y * 0.146, z * 0.148 + chin * 0.03); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); return g; })();
  const hats = new THREE.InstancedMesh(shell, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.05 }), HM); hats.frustumCulled = false; hats.count = 0; hats.setColorAt(0, WHITE); scene.add(hats); let hatN = 0; const HA = new THREE.Matrix4(), HB = new THREE.Matrix4(), mid = H.map(m => { const L = m.lods[0], a = [9, 9, 9], b = [-9, -9, -9]; for (let i = 0; i < L.v; i++) if (L.bi[i * 4] === 4 && L.bi[i * 4 + 3] === 0) for (let q = 0; q < 3; q++) { const v = L.pos[i * 4 + q] / 32767 * 2.2; a[q] = Math.min(a[q], v); b[q] = Math.max(b[q], v); } return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.035, (a[2] + b[2]) / 2 - 0.012]; });
  const hat = (p, m, ra, rb, w, s) => { if (hatN >= HM) return; const o = r => ((r % TH) * TW + Math.floor(r / TH) * NB * 3 + 12) * 4, a = o(ra), b = o(rb), e = k => B[a + k] + (B[b + k] - B[a + k]) * w; HB.set(e(0), e(1), e(2), e(3), e(4), e(5), e(6), e(7), e(8), e(9), e(10), e(11), 0, 0, 0, 1); const c1 = Math.cos(p.a) * s, s1 = Math.sin(p.a) * s, [x, y, z] = mid[m]; HA.set(c1, 0, s1, p.x, 0, s, 0, p.y || 0, -s1, 0, c1, p.z, 0, 0, 0, 1).multiply(HB); HB.makeTranslation(x, y, z); hats.setMatrixAt(hatN, HA.multiply(HB)); hats.setColorAt(hatN++, p.helm); };
  // ---- one person ----
  let cx = 0, cz = 0, ux = 0, uz = 1, low = true, dt = 0.016, drawn = 0; const fw = new THREE.Vector3();
  const R1 = H.findIndex(m => m.n === 'r1'), WALK = R1 < 0 ? NM : R1, pick = p => { if (typeof p.body === 'number') return p.body; if (p.who && BODY[p.who] && !p.me) { const i = H.findIndex(m => m.n === BODY[p.who]); if (i >= 0) { p.hue = p.hue ?? i % 6; return (p.body = i); } } const s = p.skin, tone = s && p.guest !== false && s.r <= 1 && !p.walker ? s.r : -1; let h = 0; if (p.walker) h = Math.floor(Math.random() * WALK); else h = !p.me ? Math.abs(Math.round(p.x * 7.3 + p.z * 13.1)) % WALK : tone > 0.75 || tone < 0 ? R1 : R1 + 1; p.body = h; p.hue = Math.floor(((p.x * 13.7 + p.z * 7.3) % 6 + 6) % 6); return h; };
  return {
    clips: Object.keys(CLIPS), names: H.map(m => m.n), get drawn() { return drawn; },
    begin(cam, d) { dt = d; cx = cam.position.x; cz = cam.position.z; cam.getWorldDirection(fw); const l = Math.hypot(fw.x, fw.z); low = l > 0.5; ux = fw.x / (l || 1); uz = fw.z / (l || 1); for (const q of P) for (const k of q) k.n = 0; dark.n = 0; drawn = 0; hatN = 0; },
    /* p: x y z a (heading) s (height), top leg skin (colours), sit, lie, punch, glide; clip: a pose asked for by name */
    put(p) {
      if (p.hide) return;
      const m = pick(p), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), mv = p.lx === undefined ? 0 : Math.hypot(p.x - p.lx, p.z - p.lz), v = mv < 2 ? mv / Math.max(dt, 0.004) : 0; p.lx = p.x; p.lz = p.z; p.vs = (p.vs || 0) + (v - (p.vs || 0)) * Math.min(1, dt * 8); if (d > 170) return;
      let k = p.clip, f; if (p.lie > 0) { k = 'fall'; f = Math.min(1, p.lie) * (CLIPS.fall[0] - 1.01); } else if (p.punch > 0) { k = 'punch'; f = (1 - Math.min(1, p.punch)) * (CLIPS.punch[0] - 1.01); } else if (!k || !CLIPS[k]) k = p.sit ? 'sit' : p.glide ? 'idle' : p.carry ? 'carry' : p.vs > 2.9 ? 'run' : p.vs > 0.25 ? 'walk' : p.still || 'idle';
      if (f === undefined) { const [n, fps] = CLIPS[k]; if (STRIDE[k]) { p.dist = (p.dist || p.ph || 0) + mv; f = (p.dist / STRIDE[k]) % 1 * n; } else { p.tm = (p.tm || (p.ph || 0) * 3) + dt; f = (p.tm * fps) % n; } }
      if (p.k !== k) { p.from = p.row; p.k = k; p.fade = p.row === undefined ? 1 : 0; } if (p.fade < 1) p.fade = Math.min(1, p.fade + dt * 6.5);
      const n = CLIPS[k][0], b0 = m * ROWS + START[k], i0 = Math.floor(f), i1 = STRIDE[k] || !/punch|fall/.test(k) ? (i0 + 1) % n : Math.min(n - 1, i0 + 1); p.row = b0 + i0; const ra = p.fade < 1 ? p.from : b0 + i0, rb = p.fade < 1 ? b0 + i0 : b0 + i1, w = p.fade < 1 ? p.fade : f - i0, s = p.s || 1;
      const set = q => { if (q.n >= q.cap) return -1; const i = q.n++ * 4, X = q.a.iA, Y = q.a.iB; X[i] = p.x; X[i + 1] = p.y || 0; X[i + 2] = p.z; X[i + 3] = p.a; Y[i] = ra; Y[i + 1] = rb; Y[i + 2] = w; Y[i + 3] = s; return i / 4; };
      if (p.helm && d < 60) hat(p, m, ra, rb, w, s); if (d < 26) set(dark); if (low && d > 4 && dx * ux + dz * uz < d * 0.4 - 1.5) return; let q = P[m][d < near ? 0 : 1]; if (q.n >= q.cap) q = P[m][1]; const i = set(q); if (i < 0) return; drawn++; colour(q.a.i0, i, p.top || WHITE); q.a.i0[i * 4 + 3] = m; colour(q.a.i1, i, p.leg || WHITE); if (!p.hc) p.hc = p.hair || col((H[m].n[0] === 'f' ? HAIRF : HAIR)[p.hue || 0]); colour(q.a.i2, i, p.hc);
    },
    end() { if (hatN || hats.count) { hats.count = hatN; hats.visible = hatN > 0; hats.instanceMatrix.needsUpdate = true; hats.instanceColor.needsUpdate = true; } for (const q of P) for (const k of q) k.flush(); dark.flush(); },
  };
}
