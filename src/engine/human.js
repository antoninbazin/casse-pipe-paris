// The rider: a body with real proportions whose hands stay on the grips and feet on the pegs (two-bone IK), dressed from a "look":
// helmet (integral / jet / cross), jacket (cuir / textile / hoodie / gilet), pack (none / sac / cube), build and height.
// Colours live in the materials passed in (jacket, jeans, helmet, visor, skin, glove, boot, pack, hivis, trim), so one model takes any outfit.
import * as THREE from 'three/webgpu';
import { abs, attribute, cameraViewMatrix, dot, float, floor, int, max, min, mix, normalize, positionLocal, round, select, smoothstep, step, texture, uniform, uniformArray, uv, varying, vec3, vec4, modelWorldMatrix } from 'three/tsl';
import { bodyGeometry, rows } from './people.js';
import { V, loft, box as boxR, boxLow, ell as ellR, rod, makeBag } from './shape.js';

export const HELMETS = ['integral', 'jet', 'cross'], JACKETS = ['cuir', 'textile', 'hoodie', 'gilet'], PACKS = ['none', 'sac', 'cube'], BUILDS = { fin: 0.88, moyen: 1, costaud: 1.15 };
const tmp = V(0, 0, 0), dir = V(0, 0, 0), perp = V(0, 0, 0);
// where the middle joint of a two-segment limb goes, from a to b, bending towards `bend`
const ik = (a, b, l1, l2, bend, out) => { dir.copy(b).sub(a); const L = Math.min(dir.length(), (l1 + l2) * 0.998); dir.normalize(); const k = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)); perp.copy(bend).addScaledVector(dir, -bend.dot(dir)).normalize(); return out.copy(a).addScaledVector(dir, k).addScaledVector(perp, h); };

/* The body under the clothes: one of the two riders of people.bin (r1, r2), a skin on nineteen bones. bodies() is called once, when the file is there.
   The player's own rider is one mesh whose bones are worked out here at every frame; riders of the traffic are posed once and become plain geometry. */
let H = null, PICS = null; export const bodies = (list, pics) => { H = list; PICS = pics; };
const NB = 19, UPB = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17], SPINE = [0.4, 0.8, 1.04, 0.78];
const vs = [...Array(14)].map(() => V(0, 0, 0)), Mb = new THREE.Matrix4(), Mc = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), Ex = new THREE.Euler();
// the turn that brings the direction d0 (with its side n0) onto d1 (with its side n1)
const frame = (d, n, M) => { const c = vs[12].crossVectors(d, n).normalize(), m = vs[13].crossVectors(c, d); return M.makeBasis(d, m, c); };
const onto = (d0, n0, d1, n1, out) => { frame(d0, n0, Mb); frame(d1, n1, Mc); return out.setFromRotationMatrix(Mc.multiply(Mb.transpose())); };
export function makeSkeleton(body, k = 1) {
  const J = body.joints, R = J.map(j => V(j[0] * k, j[1] * k, j[2] * k)), Qs = J.map(() => new THREE.Quaternion()), X = J.map(() => V(0, 0, 0)), out = new Float32Array(NB * 12), hip = V(0, (R[13].y + R[16].y) / 2, (R[13].z + R[16].z) / 2), S = V(0, 0, 0), W = V(0, 0, 0), E2 = V(0, 0, 0), bend = V(0, 0, 0), d0 = V(0, 0, 0), d1 = V(0, 0, 0), n0 = V(0, 0, 0), n1 = V(0, 0, 0), a0 = V(0, 0, 0), a1 = V(0, 0, 0);
  const next = b => X[b].copy(R[b]).sub(R[UPB[b]]).applyQuaternion(Qs[UPB[b]]).add(X[UPB[b]]);
  return { out, X, Q: Qs, R,
    /* P: hip [y, z], tor (lean of the back), grip, peg [x, y, z], turn (steering), all in the frame of the bike */
    ride(P, tuck, lean, yaw) {
      const th = P.tor + tuck; Qs[0].setFromEuler(Ex.set(th * SPINE[0] - 0.16, 0, 0)); X[0].copy(R[0]).sub(hip).applyQuaternion(Qs[0]).add(vs[0].set(0, P.hip[0] + 0.035, P.hip[1] + 0.02)); for (let b = 1; b < 4; b++) { Qs[b].setFromEuler(Ex.set(th * SPINE[b], 0, 0)); next(b); }
      next(4); Qs[4].setFromEuler(Ex.set(th * 0.14 + (P.look || 0), 0, 0)).multiply(qa.setFromEuler(Ex.set(0, yaw, lean)));
      const tc = Math.cos(P.turn || 0), ts = Math.sin(P.turn || 0), hz = P.hz || 0;
      for (const [b, s] of [[5, 1], [9, -1]]) {
        Qs[b].setFromEuler(Ex.set(0, -s * 0.16, s * 0.05)).premultiply(Qs[2]); next(b); next(b + 1); S.copy(X[b + 1]); { const gx = s * P.grip[0], gz = P.grip[2] - hz; W.set(gx * tc + gz * ts, P.grip[1] + 0.045, gz * tc - gx * ts + hz).add(vs[1].set(s * 0.012, 0.012, -0.088)); }
        const l1 = R[b + 1].distanceTo(R[b + 2]), l2 = R[b + 2].distanceTo(R[b + 3]); ik(S, W, l1, l2, bend.set(s * 0.75, -0.6, -0.3), E2); X[b + 2].copy(E2); X[b + 3].copy(W);
        // upper arm and forearm: the elbow is a hinge; the forearm also rolls over so that the palm lies on the grip
        d0.copy(R[b + 2]).sub(R[b + 1]).normalize(); d1.copy(R[b + 3]).sub(R[b + 2]).normalize(); n0.crossVectors(d0, d1).normalize(); a0.copy(E2).sub(S).normalize(); a1.copy(W).sub(E2).normalize(); n1.crossVectors(a0, a1); if (n1.lengthSq() < 1e-4) n1.set(-s, 0, 0); n1.normalize();
        onto(d0, n0, a0, n1, Qs[b + 1]); onto(d1, n0, a1, n1, Qs[b + 2]); onto(d1, n0, vs[2].set(-s * 0.1, -0.3, 0.95).normalize(), vs[3].set(-s * 0.25, -0.95, -0.3), Qs[b + 3]); Qs[b + 2].slerp(qb.copy(Qs[b + 3]), 0.45);
        // (rolling must not move the direction of the forearm)
        vs[4].copy(d1).applyQuaternion(Qs[b + 2]); Qs[b + 2].premultiply(qa.setFromUnitVectors(vs[4], a1));
      }
      for (const [b, s] of [[13, 1], [16, -1]]) {
        next(b); S.copy(X[b]); const h = R[b + 2].y; W.set(s * P.peg[0], P.peg[1] + h - 0.005, P.peg[2] - 0.085); const l1 = R[b].distanceTo(R[b + 1]), l2 = R[b + 1].distanceTo(R[b + 2]); ik(S, W, l1, l2, bend.set(s * (P.splay ?? 0.42), 0.55, 0.75), E2); X[b + 1].copy(E2); X[b + 2].copy(W);
        d0.copy(R[b + 1]).sub(R[b]).normalize(); d1.copy(R[b + 2]).sub(R[b + 1]).normalize(); n0.set(1, 0, 0); a0.copy(E2).sub(S).normalize(); a1.copy(W).sub(E2).normalize(); n1.crossVectors(a0, a1); if (n1.lengthSq() < 1e-4) n1.set(1, 0, 0); n1.normalize();
        onto(d0, n0, a0, n1, Qs[b]); onto(d1, n0, a1, n1, Qs[b + 1]); Qs[b + 2].setFromEuler(Ex.set(-0.06, -s * ((P.toe ?? 0.12) + 0.12), 0, 'YXZ'));
      }
      for (let b = 0; b < NB; b++) rows(Qs[b], X[b], [R[b].x, R[b].y, R[b].z], out, b * 12); return this;
    } };
}
// the head of a body: where its middle is, seen from the base of the skull (to put a helmet on)
const headOf = (body, k) => { const L = body.lods[0], j = body.joints[4]; let x0 = [9, 9, 9], x1 = [-9, -9, -9]; for (let i = 0; i < L.v; i++) { if (L.bi[i * 4] !== 4 || L.bi[i * 4 + 3] !== 0) continue; for (let q = 0; q < 3; q++) { const v = L.pos[i * 4 + q] / 32767 * 2.2; x0[q] = Math.min(x0[q], v); x1[q] = Math.max(x1[q], v); } } return V(0, ((x0[1] + x1[1]) / 2 - j[1]) * k, ((x0[2] + x1[2]) / 2 - j[2]) * k); };

/* The skin of the player's rider. Regions (people/make.py): 0 face, 1 jacket, 2 trousers, 3 shoes, 4 hair, 5 eyes, 6 scalp, 7 hands */
function skinMaterial(m, look, bones, head, layer, k, b) {
  const q = new THREE.MeshPhysicalNodeMaterial({ metalness: 0 }), bi = attribute('bi', 'vec4').mul(255), bw = attribute('bw', 'vec4'), reg = round(bi.w), is = n => step(abs(reg.sub(n)), 0.5), n0 = attribute('normal', 'vec3'), rest = attribute('position', 'vec3').mul(2.2), at = (i, r) => bones.element(int(round(i)).mul(3).add(r)), jk = look.jacket || 'cuir';
  const isHead = min(is(0).add(is(4)).add(is(5)).add(is(6)), 1), isTop = is(1), fat = is(1).mul(0.013 + (b - 1) * 0.05).add(is(2).mul(0.005 + (b - 1) * 0.03)).add(is(7).mul(0.004)), p = vec4(rest.add(n0.mul(fat)).mul(k), 1), M = [0, 1, 2].map(r => at(bi.x, r).mul(bw.x).add(at(bi.y, r).mul(bw.y)).add(at(bi.z, r).mul(bw.z)).toVar()), out = vec3(M[0].dot(p), M[1].dot(p), M[2].dot(p));
  // under a full helmet the head is folded away; an open one hides the hair
  const gone = min(isHead.mul(head.x).add(is(4).add(is(6)).mul(head.y)), 1).mul(step(0.5, abs(bi.x.sub(4)).lessThan(0.5).toFloat())); q.positionNode = mix(out, vec3(0, -2, 0), step(0.5, gone));
  const nn = vec4(n0, 0), nw = varying(modelWorldMatrix.mul(vec4(M[0].dot(nn), M[1].dot(nn), M[2].dot(nn), 0)).xyz); q.normalNode = normalize(cameraViewMatrix.mul(vec4(normalize(nw), 0)).xyz);
  const T = texture(PICS, uv()).depth(layer), g = dot(T.rgb, vec3(0.33)), cloth = T.rgb.mul(4.4), y = varying(rest.y), trunk = varying(step(bi.x, 2.5).mul(isTop)), top = varying(isTop), leg = varying(is(2)), hand = varying(is(7)), shoe = varying(is(3)), c = k2 => uniform(m[k2].color), band = (a, w) => step(abs(y.sub(a)), w);
  let coat = cloth.mul(c('jacket')), shine = float(0); if (jk === 'textile') { shine = band(1.33, 0.013).add(band(1.08, 0.013)).min(1); coat = mix(coat, vec3(0.6, 0.62, 0.66), shine); } if (jk === 'gilet') { shine = band(1.3, 0.02).add(band(1.12, 0.02)).min(1).mul(trunk); coat = mix(coat, mix(c('hivis').mul(g.mul(4).min(1.6)), vec3(0.72, 0.74, 0.78), shine), trunk); }
  q.colorNode = vec4(mix(mix(mix(mix(T.rgb, coat, top), cloth.mul(c('jeans')), leg), c('glove').mul(g.mul(1.6).add(0.4)), hand), c('boot').mul(g.mul(9).add(0.3)), shoe), 1); const hide = jk === 'cuir' ? 0.56 : 0.86; q.roughnessNode = mix(mix(mix(mix(float(0.55), float(hide), top), float(0.88), leg), float(0.6), hand), float(0.45), shoe).sub(shine.mul(0.35)); q.clearcoatNode = jk === 'cuir' ? top.mul(0.25) : float(0); q.clearcoatRoughnessNode = float(0.35); q.clearcoatNormalNode = q.normalNode; return q;
}
// a body posed once and for all, cut up by material (traffic)
function posed(body, m, look, P, k, b, fine) {
  const sk = makeSkeleton(body, k).ride(P, 0, 0, 0), L = body.lods[fine ? 0 : 1], N = L.v, O = sk.out, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), g = new THREE.Group(), jk = look.jacket;
  for (let i = 0; i < N; i++) { const r = L.bi[i * 4 + 3], fat = r === 1 ? 0.014 + (b - 1) * 0.05 : r === 2 ? 0.006 : 0, n = [0, 1, 2].map(q => L.nor[i * 4 + q] / 127), p = [0, 1, 2].map(q => (L.pos[i * 4 + q] / 32767 * 2.2 + n[q] * fat) * k); for (let w = 0; w < 3; w++) { const bw = L.bw[i * 4 + w] / 255; if (!bw) continue; const o = L.bi[i * 4 + w] * 12; for (let q = 0; q < 3; q++) { const e = o + q * 4; pos[i * 3 + q] += bw * (O[e] * p[0] + O[e + 1] * p[1] + O[e + 2] * p[2] + O[e + 3]); nor[i * 3 + q] += bw * (O[e] * n[0] + O[e + 1] * n[1] + O[e + 2] * n[2]); } } const s = r === 1 || r === 2 ? Math.min(1, Math.pow(L.nor[i * 4 + 3] / 63.5, 2.2) * 0.85) : 1; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = s; }
  const at = (a, n) => new THREE.BufferAttribute(a, n), full = (look.helmet || 'integral') !== 'jet', of = [m.skin, m.jacket, m.jeans, m.boot, null, null, null, m.glove], lists = new Map(); for (let t = 0; t < L.i; t += 3) { const v = L.ix[t], r = L.bi[v * 4 + 3]; if (r === 0 && L.bi[v * 4] === 4 && full) continue; let mat = of[r]; if (!mat) continue; if (jk === 'gilet' && r === 1 && L.bi[v * 4] < 3) mat = m.hivis; if (!lists.has(mat)) lists.set(mat, []); lists.get(mat).push(L.ix[t], L.ix[t + 1], L.ix[t + 2]); }
  for (const [mat, ix] of lists) { const q = new THREE.BufferGeometry(); q.setAttribute('position', at(pos, 3)); q.setAttribute('normal', at(nor, 3)); q.setAttribute('uv', at(new Float32Array(N * 2), 2)); q.setAttribute('color', at(col, 3)); q.setIndex(ix); g.add(new THREE.Mesh(q, mat)); } return { group: g, sk };
}

export function buildRider(m, look = {}, lod = 0, pose0 = null) {
  const P0 = lod ? pose0 : null;                                          // a copy posed once and for all
  const box = lod ? boxLow : boxR, ell = lod ? (a, b2, c) => ellR(a, b2, c, 7) : ellR;
  const b = BUILDS[look.build] || 1, k = Math.max(0.92, Math.min(1.08, look.height || 1)), seg = lod ? 7 : 12, bag = makeBag();
  const root = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group(); root.add(torso);
  const TOR = 0.47 * k, NECK = TOR + 0.07 * k, L = { ua: 0.28 * k, fa: 0.25 * k, th: 0.42 * k, sh: 0.42 * k };
  const tone = look.skin != null ? new THREE.Color(look.skin).r : 1, body = H[H.findIndex(q => q.n === (tone > 0.45 ? 'r1' : 'r2'))], hd = headOf(body, k);
  const pack = look.pack || 'none';
  if (pack === 'sac') { bag.add(torso, m.pack, box(0.27, 0.36, 0.14, 0.05), 0, 0.2, -0.235 * b); if (!lod) for (const s of [-1, 1]) bag.add(torso, m.black, box(0.035, 0.3, 0.02, 0.008), s * 0.11, 0.25, 0.135 * b, -0.12); }
  if (pack === 'cube') { bag.add(torso, m.pack, box(0.4, 0.42, 0.36, 0.03), 0, 0.22, -0.36 * b); bag.add(torso, m.black, box(0.405, 0.03, 0.365, 0.01), 0, 0.38, -0.36 * b); if (!lod) for (const s of [-1, 1]) bag.add(torso, m.black, box(0.04, 0.3, 0.02, 0.008), s * 0.11, 0.25, 0.135 * b, -0.12); }
  // ---- head and helmet (its frame: origin at the base of the neck) ----
  const hy = 0.138, hz = 0.02, type = look.helmet || 'integral', sph = (rx, ry, rz, p0, pl, t0, tl, ws = 20, hs = 12) => new THREE.SphereGeometry(1, lod ? 10 : ws, lod ? 7 : hs, p0, pl, t0, tl).scale(rx, ry, rz);
  if (type === 'jet') {
    bag.add(head, m.helmet, sph(0.125, 0.136, 0.145, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, hy + 0.005, hz - 0.005);
    bag.add(head, m.helmet, sph(0.125, 0.136, 0.145, Math.PI * 0.84, Math.PI * 1.32, Math.PI * 0.49, Math.PI * 0.27), 0, hy + 0.005, hz - 0.005);            // sides and back, the face stays open
    bag.add(head, m.visor, sph(0.098, 0.03, 0.108, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.3, Math.PI * 0.4, 12, 4), 0, hy + 0.012, hz + 0.008);          // sunglasses
    bag.add(head, m.black, box(0.2, 0.012, 0.07, 0.005), 0, hy + 0.055, hz + 0.135, 0.2);                                                                    // peak
  } else {
    // one shell with its chin bar: a ball whose lower front is drawn forward. shellAt(k, …) also gives the pieces that follow its shape (visor, stripe)
    const shellAt = (k, a0, a1, t0, t1, ws, hs) => { const g = new THREE.SphereGeometry(1, ws, hs, a0, a1, t0, t1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const chin = Math.max(0, z) * Math.max(0, Math.min(1, (0.05 - y) / 0.6)), back = Math.max(0, -z) * Math.max(0, -y); p.setXYZ(i, x * (0.122 - 0.012 * Math.max(0, -y)) * k, y * 0.136 * k - 0.012 * chin, z * (0.148 + 0.004 * chin) * k + 0.034 * chin - 0.012 * back); } g.computeVertexNormals(); return g; };
    bag.add(head, m.helmet, shellAt(1, 0, Math.PI * 2, 0, Math.PI * 0.86, lod ? 12 : 26, lod ? 8 : 18), 0, hy, hz);
    if (type === 'cross') {
      bag.add(head, m.helmet, loft([[hz + 0.06, hy - 0.085, 0.17, 0.085, 2.6], [hz + 0.15, hy - 0.092, 0.12, 0.07, 2.6], [hz + 0.2, hy - 0.098, 0.05, 0.045, 2.4]], { n: 8, sub: 2 }));            // long chin guard
      bag.add(head, m.paint2 || m.helmet, loft([[hz + 0.02, hy + 0.118, 0.2, 0.012, 3], [hz + 0.14, hy + 0.128, 0.19, 0.012, 3], [hz + 0.25, hy + 0.118, 0.13, 0.01, 3]], { n: 6, sub: 2 }));         // peak
      bag.add(head, m.black, sph(0.127, 0.139, 0.153, Math.PI * 0.16, Math.PI * 0.68, Math.PI * 0.37, Math.PI * 0.17, 14, 4), 0, hy, hz); bag.add(head, m.visor, sph(0.129, 0.141, 0.156, Math.PI * 0.24, Math.PI * 0.52, Math.PI * 0.39, Math.PI * 0.13, 12, 3), 0, hy, hz);   // goggles
    } else {
      bag.add(head, m.black, shellAt(1.012, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.315, Math.PI * 0.265, lod ? 8 : 18, lod ? 3 : 6), 0, hy, hz); bag.add(head, m.visor, shellAt(1.028, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.33, Math.PI * 0.235, lod ? 8 : 18, lod ? 3 : 6), 0, hy, hz);
      if (!lod) { bag.add(head, m.paint2 || m.black, shellAt(1.008, Math.PI * 0.40, Math.PI * 0.20, 0, Math.PI * 0.3, 6, 7), 0, hy, hz); bag.add(head, m.black, shellAt(1.014, Math.PI * 0.42, Math.PI * 0.16, Math.PI * 0.66, Math.PI * 0.07, 6, 2), 0, hy, hz); }
      if (!lod) { for (const s of [-1, 1]) bag.add(head, m.helmet, new THREE.CylinderGeometry(0.021, 0.024, 0.008, 14).rotateZ(-s * Math.PI / 2), s * 0.121, hy + 0.016, hz + 0.024); bag.add(head, m.paint2 || m.helmet, box(0.05, 0.016, 0.12, 0.007), 0, hy + 0.128, hz - 0.03, -0.12); }
    }
    if (!lod) bag.add(head, m.black, new THREE.TorusGeometry(0.098, 0.017, 6, 16).rotateX(Math.PI / 2).scale(1, 1, 1.12), 0, hy - 0.118, hz + 0.006);         // neck roll
  }
  // ---- the body itself ----
  const eye = V(0, 1.5, 0); let P = null; const place = sk => { head.quaternion.copy(sk.Q[4]); head.position.copy(hd).applyQuaternion(sk.Q[4]).add(sk.X[4]).sub(tmp.set(0, hy + 0.008, hz - 0.006).applyQuaternion(sk.Q[4])); torso.quaternion.copy(sk.Q[2]); torso.position.copy(sk.X[2]); }; root.add(head); bag.flush();
  if (P0) { const o = posed(body, m, look, P0, k, b, lod > 1); root.add(o.group); place(o.sk); return { group: root, head, torso, pose() {}, eye, reach: L.ua + L.fa }; }
  const sk = makeSkeleton(body, k), bones = uniformArray([...Array(NB * 3)].map(() => new THREE.Vector4()), 'vec4'), hide = uniform(new THREE.Vector2(type === 'jet' ? 0 : 1, 1)), skinMesh = new THREE.Mesh(bodyGeometry(body.lods[0]), skinMaterial(m, look, bones, hide, H.indexOf(body), k, b)); skinMesh.frustumCulled = false; skinMesh.castShadow = skinMesh.receiveShadow = true; skinMesh.isSkin = true; root.add(skinMesh);
  skinMesh.onBeforeRender = () => { hide.value.x = type === 'jet' && head.visible ? 0 : 1; };
  function pose(next, tuck = 0, lean = 0, yaw = 0, turn = 0) {
    if (next) P = next; if (!P) return; const th = P.tor + tuck, c = Math.cos(th), sn = Math.sin(th); P.turn = turn; sk.ride(P, tuck, lean, yaw); place(sk); const O = sk.out; bones.array.forEach((v, i) => v.set(O[i * 4], O[i * 4 + 1], O[i * 4 + 2], O[i * 4 + 3])); eye.set(0, P.hip[0] + NECK * c + 0.14, P.hip[1] + NECK * sn + 0.1);
  }
  return { group: root, head, torso, pose, eye, reach: L.ua + L.fa };
}
