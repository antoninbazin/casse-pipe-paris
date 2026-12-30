// The rider: a body with real proportions whose hands stay on the grips and feet on the pegs (two-bone IK), dressed from a "look":
// helmet (integral / jet / cross), jacket (cuir / textile / hoodie / gilet), pack (none / sac / cube), build and height.
// Colours live in the materials passed in (jacket, jeans, helmet, visor, skin, glove, boot, pack, hivis, trim), so one model takes any outfit.
import * as THREE from 'three/webgpu';
import { V, loft, box as boxR, boxLow, ell as ellR, rod, makeBag } from './shape.js';

export const HELMETS = ['integral', 'jet', 'cross'], JACKETS = ['cuir', 'textile', 'hoodie', 'gilet'], PACKS = ['none', 'sac', 'cube'], BUILDS = { fin: 0.88, moyen: 1, costaud: 1.15 };
const UP = V(0, 1, 0), tmp = V(0, 0, 0), dir = V(0, 0, 0), perp = V(0, 0, 0);
// where the middle joint of a two-segment limb goes, from a to b, bending towards `bend`
const ik = (a, b, l1, l2, bend, out) => { dir.copy(b).sub(a); const L = Math.min(dir.length(), (l1 + l2) * 0.998); dir.normalize(); const k = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)); perp.copy(bend).addScaledVector(dir, -bend.dot(dir)).normalize(); return out.copy(a).addScaledVector(dir, k).addScaledVector(perp, h); };
const aim = (mesh, a, b) => { mesh.position.copy(a); mesh.quaternion.setFromUnitVectors(UP, tmp.copy(b).sub(a).normalize()); };

export function buildRider(m, look = {}, lod = 0, pose0 = null) {
  const P0 = lod ? pose0 : null;                                          // a copy posed once and for all
  const box = lod ? boxLow : boxR, ell = lod ? (a, b2, c) => ellR(a, b2, c, 7) : ellR;
  const b = BUILDS[look.build] || 1, k = Math.max(0.92, Math.min(1.08, look.height || 1)), seg = lod ? 7 : 12, bag = makeBag();
  const root = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group(), hips = new THREE.Group(); root.add(torso, hips); torso.add(head);
  const TOR = 0.47 * k, NECK = TOR + 0.07 * k, SH = 0.19 * b, HIPW = 0.1 * b, L = { ua: 0.28 * k, fa: 0.25 * k, th: 0.42 * k, sh: 0.42 * k };
  const up = g => g.rotateX(-Math.PI / 2);                                 // a loft is built along z; a body part goes up
  // ---- torso (its frame: origin at the hips, y along the spine, +z the chest side) ----
  const T = (s = 1, d = 1) => [[-0.04, 0, 0.33 * b * s, 0.21 * b * d, 2.6], [0.1 * k, 0.005, 0.31 * b * s, 0.2 * b * d, 2.5], [0.25 * k, 0, 0.36 * b * s, 0.23 * b * d, 2.5], [0.38 * k, -0.005, 0.41 * b * s, 0.25 * b * d, 2.6], [TOR - 0.01, 0.005, 0.43 * b * s, 0.21 * b * d, 2.8], [TOR + 0.045 * k, 0.01, 0.2 * s, 0.16 * d, 2.2], [NECK + 0.03, 0.01, 0.115, 0.115, 2]];
  bag.add(torso, m.jacket, up(loft(T(), { n: seg, sub: lod ? 1 : 3 })));
  bag.add(hips, m.jeans, ell(0.175 * b, 0.115, 0.15, seg));                                                                       // hips (the root's frame is the bike's, the pose puts them on the seat)
  const jk = look.jacket || 'cuir';
  if (!lod) {
    bag.add(torso, m.black, new THREE.TorusGeometry(0.066, 0.02, 6, 14).rotateX(Math.PI / 2), 0, NECK - 0.005, 0.008);                // collar
    if (jk !== 'hoodie') bag.add(torso, m.black, box(0.012, TOR * 0.8, 0.012, 0.004), 0, TOR * 0.52, 0.125 * b);                    // zip
    if (jk === 'cuir' || jk === 'textile') for (const s of [-1, 1]) bag.add(torso, m.jacket, ell(0.066 * b, 0.04, 0.078 * b, 10), s * (SH + 0.004), TOR - 0.008, 0);         // shoulder armour
    if (jk === 'cuir') bag.add(torso, m.black, up(loft([[0.2 * k, 0.085 * b, 0.2 * b, 0.07, 3], [0.36 * k, 0.105 * b, 0.24 * b, 0.07, 3], [TOR - 0.03, 0.085 * b, 0.2 * b, 0.05, 3]], { n: 8, sub: 2 })));      // back protector
  }
  if (jk === 'textile') for (const y of [0.3 * k, 0.07 * k]) bag.add(torso, m.trim, up(loft([[y - 0.014, 0, 0.375 * b, 0.243 * b, 2.5], [y + 0.014, 0, 0.385 * b, 0.248 * b, 2.5]], { n: seg, sub: 1, caps: false })));
  if (jk === 'hoodie') { bag.add(torso, m.jacket, ell(0.115, 0.085, 0.1, 10), 0, NECK - 0.03, -0.085); if (!lod) bag.add(torso, m.jacket, box(0.2 * b, 0.1, 0.03, 0.012), 0, 0.14 * k, 0.1 * b); }
  if (jk === 'gilet') { bag.add(torso, m.hivis, up(loft(T(1.035, 1.05).slice(0, 5).map((s, i) => (i === 0 ? [0.03, s[1], s[2], s[3], s[4]] : s)), { n: seg, sub: lod ? 1 : 2, caps: false }))); for (const y of [0.16 * k, 0.3 * k]) bag.add(torso, m.trim, up(loft([[y - 0.018, 0, 0.385 * b, 0.25 * b, 2.5], [y + 0.018, 0, 0.395 * b, 0.257 * b, 2.5]], { n: seg, sub: 1, caps: false }))); }
  const pack = look.pack || 'none';
  if (pack === 'sac') { bag.add(torso, m.pack, box(0.27, 0.36, 0.14, 0.05), 0, 0.27 * k, -0.19 * b); if (!lod) for (const s of [-1, 1]) bag.add(torso, m.black, box(0.035, 0.3, 0.02, 0.008), s * 0.1, 0.33 * k, 0.118 * b, -0.08); }
  if (pack === 'cube') { bag.add(torso, m.pack, box(0.4, 0.42, 0.36, 0.03), 0, 0.3 * k, -0.31 * b); bag.add(torso, m.black, box(0.405, 0.03, 0.365, 0.01), 0, 0.3 * k + 0.16, -0.31 * b); if (!lod) for (const s of [-1, 1]) bag.add(torso, m.black, box(0.04, 0.3, 0.02, 0.008), s * 0.1, 0.33 * k, 0.118 * b, -0.08); }
  // ---- head and helmet (its frame: origin at the base of the neck) ----
  const hy = 0.138, hz = 0.02, type = look.helmet || 'integral', sph = (rx, ry, rz, p0, pl, t0, tl, ws = 20, hs = 12) => new THREE.SphereGeometry(1, lod ? 10 : ws, lod ? 7 : hs, p0, pl, t0, tl).scale(rx, ry, rz);
  bag.add(head, m.black, rod(V(0, -0.02, 0), V(0, 0.07, 0.005), 0.052, 0.05, 8));                                                  // neck
  if (type === 'jet') {
    bag.add(head, m.skin, ell(0.092, 0.112, 0.102, 12), 0, hy - 0.005, hz + 0.008); bag.add(head, m.helmet, sph(0.125, 0.136, 0.145, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, hy + 0.005, hz - 0.005);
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
  // ---- limbs: one piece per segment, aimed by the pose (two-bone IK). Copies for the traffic and the other players are posed once
  //      and merged with the rest; the player's own rider keeps separate pieces that follow his movements. ----
  const Q = new THREE.Quaternion(), seat = (geo, a, b2, mat) => { Q.setFromUnitVectors(UP, tmp.copy(b2).sub(a).normalize()); bag.add(root, mat, geo.applyQuaternion(Q).translate(a.x, a.y, a.z)); };
  const part = (geo, mat) => { if (P0) return { geo, mat }; const o = new THREE.Mesh(geo, mat); o.castShadow = true; o.receiveShadow = true; root.add(o); return o; }, limb = (len, r1, r2, mat) => part(rod(V(0, 0, 0), V(0, len, 0), r1, r2, lod ? 6 : 10, true), mat);
  const arms = [-1, 1].map(s => ({ s, up: limb(L.ua, 0.056 * b, 0.046 * b, m.jacket), fore: limb(L.fa, 0.045 * b, 0.036 * b, m.jacket), hand: part(box(0.075, 0.085, 0.1, 0.03), m.glove), sh: V(0, 0, 0), el: V(0, 0, 0), wr: V(0, 0, 0) }));
  const legs = [-1, 1].map(s => ({ s, th: limb(L.th, 0.088 * b, 0.064 * b, m.jeans), shin: limb(L.sh, 0.062 * b, 0.046 * b, m.jeans), boot: part(loft([[-0.09, 0.035, 0.085, 0.07, 3], [-0.03, 0.06, 0.09, 0.12, 2.6], [0.06, 0.04, 0.095, 0.08, 2.8], [0.17, 0.028, 0.085, 0.055, 2.6]], { n: lod ? 6 : 10, sub: 2 }), m.boot), hip: V(0, 0, 0), kn: V(0, 0, 0), an: V(0, 0, 0) }));
  const eye = V(0, 1.5, 0), hipC = V(0, 0, 0), bendA = V(0, 0, 0), bendL = V(0, 0, 0), E = new THREE.Euler(); let P = null;
  /* P = { hip: [y, z], tor, grip: [x, y, z], peg: [x, y, z] } in the bike's frame; tuck leans the chest further, lean / yaw turn the head */
  function pose(next, tuck = 0, lean = 0, yaw = 0) {
    if (next) P = next; if (!P) return; const th = P.tor + tuck, c = Math.cos(th), sn = Math.sin(th); hipC.set(0, P.hip[0], P.hip[1]);
    torso.position.copy(hipC); torso.rotation.x = th; head.position.set(0, NECK, 0); head.rotation.set(-th * 0.86 + (P.look || 0), yaw, lean); hips.position.copy(hipC);
    for (const a of arms) { a.sh.set(a.s * SH, hipC.y + (TOR - 0.02) * c, hipC.z + (TOR - 0.02) * sn); a.wr.set(a.s * P.grip[0], P.grip[1] + 0.035, P.grip[2] - 0.05); ik(a.sh, a.wr, L.ua, L.fa, bendA.set(a.s * 0.6, -0.72, -0.34), a.el); if (P0) continue; aim(a.up, a.sh, a.el); aim(a.fore, a.el, a.wr); a.hand.position.set(a.s * P.grip[0], P.grip[1] + 0.012, P.grip[2] - 0.012); a.hand.rotation.set(-0.5, 0, 0); }
    for (const l of legs) { l.hip.set(l.s * HIPW, hipC.y - 0.02, hipC.z + 0.03); l.an.set(l.s * P.peg[0], P.peg[1] + 0.085, P.peg[2] - 0.03); ik(l.hip, l.an, L.th, L.sh, bendL.set(l.s * (P.splay ?? 0.42), 0.55, 0.75), l.kn); if (P0) continue; aim(l.th, l.hip, l.kn); aim(l.shin, l.kn, l.an); l.boot.position.set(l.s * P.peg[0], P.peg[1] - 0.012, P.peg[2] - 0.03); l.boot.rotation.set(0, -l.s * (P.toe ?? 0.12), 0); }
    eye.set(0, hipC.y + NECK * c + 0.14, hipC.z + NECK * sn + 0.1);
  }
  if (P0) { pose(P0);
    for (const a of arms) { seat(a.up.geo, a.sh, a.el, m.jacket); seat(a.fore.geo, a.el, a.wr, m.jacket); bag.add(root, m.glove, a.hand.geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(E.set(-0.5, 0, 0))), a.s * P.grip[0], P.grip[1] + 0.012, P.grip[2] - 0.012); }
    for (const l of legs) { seat(l.th.geo, l.hip, l.kn, m.jeans); seat(l.shin.geo, l.kn, l.an, m.jeans); bag.add(root, m.boot, l.boot.geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(E.set(0, -l.s * (P.toe ?? 0.12), 0))), l.s * P.peg[0], P.peg[1] - 0.012, P.peg[2] - 0.03); } }
  bag.flush();
  return { group: root, head, torso, pose, eye, reach: L.ua + L.fa };
}
