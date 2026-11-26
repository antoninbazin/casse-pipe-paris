// The Arc de Triomphe, modelled from its real proportions (45 x 22 x 50 m, great arch 14.6 x 29.2 m, side arches 8.4 x 18.7 m).
// Local frame: x along the long faces, z along the axis of the Champs-Élysées, origin at the centre of the monument.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ARC_ROT = 1.1175;                                               // the long faces look down the Champs-Élysées (bearing 116 degrees)
const HW = 22.5, HD = 11, MR = 7.3, MS = 21.9, SR = 4.2, SS = 14.5, ENT = 38.6;

// footprints that block the way, in world coordinates: the four piers and the pedestals of the sculpted groups
export function arcSolids() {
  const c = Math.cos(ARC_ROT), s = Math.sin(ARC_ROT), out = [], rect = (x0, x1, z0, z1) => { const r = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x * c + z * s, -x * s + z * c]); out.push({ r, x0: Math.min(...r.map(p => p[0])), x1: Math.max(...r.map(p => p[0])), z0: Math.min(...r.map(p => p[1])), z1: Math.max(...r.map(p => p[1])) }); };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { rect(Math.min(sx * MR, sx * HW), Math.max(sx * MR, sx * HW), Math.min(sz * SR, sz * HD), Math.max(sz * SR, sz * HD)); rect(sx * 14.9 - 3.9, sx * 14.9 + 3.9, Math.min(sz * HD, sz * 13.9), Math.max(sz * HD, sz * 13.9)); }
  return out;
}

export function buildArc(mat) {
  const parts = [], BASE = [1, 0.99, 0.96], TRIM = [1.07, 1.06, 1.03], DARK = [0.7, 0.68, 0.65], AGED = [0.84, 0.82, 0.77], CARVED = [0.93, 0.91, 0.86];
  const paint = (g, pick) => { if (g.index) g = g.toNonIndexed(); const P = g.attributes.position, N = g.attributes.normal, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const c = typeof pick === 'function' ? pick(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)) : pick; a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); return g; };
  const box = (w, h, d, x, y, z, c = BASE) => { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv; for (let i = 0; i < 24; i++) { const f = i >> 2; uv.setXY(i, uv.getX(i) * (f < 2 ? d : w) / 4, uv.getY(i) * (f === 2 || f === 3 ? d : h) / 4); } g.translate(x, y + h / 2, z); return paint(g, c); };
  const extrude = (shape, depth) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 28 }), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4); return g; };

  // the two legs: each is pierced by a side arch (profile seen from the short faces, pushed along x)
  const leg = new THREE.Shape(); leg.moveTo(-HD, 0); leg.lineTo(-SR, 0); leg.lineTo(-SR, SS); leg.absarc(0, SS, SR, Math.PI, 0, true); leg.lineTo(SR, 0); leg.lineTo(HD, 0); leg.lineTo(HD, MS); leg.lineTo(-HD, MS); leg.closePath();
  for (const sx of [-1, 1]) { const g = extrude(leg, HW - MR); g.rotateY(Math.PI / 2); g.translate(sx > 0 ? MR : -HW, 0, 0); paint(g, (x, y, z, nx) => (Math.abs(nx) < 0.5 && Math.abs(z) < SR + 0.02 && y < SS + SR + 0.02 ? DARK : BASE)); }
  // the body above, with the great vault cut out of it
  const top = new THREE.Shape(); top.moveTo(-HW, MS); top.lineTo(-MR, MS); top.absarc(0, MS, MR, Math.PI, 0, true); top.lineTo(HW, MS); top.lineTo(HW, ENT); top.lineTo(-HW, ENT); top.closePath();
  { const g = extrude(top, HD * 2); g.translate(0, 0, -HD); paint(g, (x, y, z, nx, ny, nz) => (Math.abs(nz) < 0.5 && Math.abs(x) < MR + 0.02 && y < MS + MR + 0.02 ? DARK : BASE)); }
  // moulded bands around the arches
  const ring = (R, w, y0) => { const s = new THREE.Shape(); s.moveTo(R + w, y0); s.absarc(0, y0, R + w, 0, Math.PI, false); s.lineTo(-R, y0); s.absarc(0, y0, R, Math.PI, 0, true); s.closePath(); return s; };
  for (const sz of [-1, 1]) { const g = extrude(ring(MR, 1.0, MS), 0.3); g.translate(0, 0, sz > 0 ? HD : -HD - 0.3); paint(g, TRIM); }
  for (const sx of [-1, 1]) { const g = extrude(ring(SR, 0.75, SS), 0.3); g.rotateY(Math.PI / 2); g.translate(sx > 0 ? HW : -HW - 0.3, 0, 0); paint(g, TRIM); }

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) { const px = sx * (MR + HW) / 2, pz = sz * (SR + HD) / 2, w = HW - MR, d = HD - SR;
      box(w + 0.7, 2.4, d + 0.7, px, 0, pz, AGED); box(w + 0.36, 0.5, d + 0.36, px, 2.4, pz, TRIM); box(w + 0.5, 0.7, d + 0.5, px, SS - 0.7, pz, TRIM);       // plinth, impost of the side arch
      // the sculpted group on its pedestal, against the pier
      const gz = sz * (HD + 1.45), gx = sx * 14.9; box(7.8, 5.2, 2.9, gx, 0, gz, AGED); box(8.3, 0.55, 3.4, gx, 5.2, gz, TRIM);
      const blob = (rx, ry, rz, x, y, z, tilt = 0) => { const g = new THREE.SphereGeometry(1, 14, 10); g.scale(rx, ry, rz); g.rotateZ(tilt); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), n = 1 + 0.09 * Math.sin(X * 3.1 + Y * 1.7) * Math.cos(Z * 2.9 + Y * 2.3) + 0.05 * Math.sin(Y * 5.3 + X * 4.1); P.setXYZ(i, X * n, Y, Z * n); } g.computeVertexNormals(); g.translate(gx + x * sx, y, gz - sz * 0.5 + z * sz); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rx * 1.5, uv.getY(i) * ry * 0.75); paint(g, CARVED); };
      blob(1.25, 3.6, 0.95, -1.9, 8.9, 0, 0.12); blob(1.2, 3.4, 0.95, 1.9, 8.7, 0, -0.14); blob(1.35, 4.4, 1.0, 0, 9.9, 0.25); blob(1.0, 2.2, 0.9, -3.0, 7.6, 0.2, 0.3); blob(1.0, 2.2, 0.9, 3.0, 7.5, 0.2, -0.3);
      blob(1.15, 2.9, 0.8, 0, 15.6, -0.25); blob(3.3, 0.75, 0.5, -2.2, 16.6, -0.5, -0.45); blob(3.3, 0.75, 0.5, 2.2, 16.6, -0.5, 0.45); blob(0.62, 0.7, 0.6, 0, 18.9, -0.2);      // the winged figure above the others
      box(9.2, 7.6, 0.3, px, 24.4, sz * (HD + 0.1), AGED); box(9.9, 0.4, 0.42, px, 32, sz * (HD + 0.1), TRIM); box(9.9, 0.4, 0.42, px, 24, sz * (HD + 0.1), TRIM);           // the great relief above the group
    }
    box(HW - MR + 0.9, 1.0, HD * 2 + 0.9, sx * (MR + HW) / 2, MS - 0.55, 0, TRIM);                                    // impost of the great arch
    box(0.3, 6.6, 12.5, sx * (HW + 0.1), 24.9, 0, AGED); box(0.42, 0.4, 13.2, sx * (HW + 0.1), 31.5, 0, TRIM); box(0.42, 0.4, 13.2, sx * (HW + 0.1), 24.5, 0, TRIM);
  }
  // entablature: architrave, sculpted frieze, cornice
  box(HW * 2 + 0.5, 0.7, HD * 2 + 0.5, 0, 33.5, 0, TRIM); box(HW * 2 + 0.24, 2.1, HD * 2 + 0.24, 0, 34.2, 0, AGED); box(HW * 2 + 1.1, 0.6, HD * 2 + 1.1, 0, 36.3, 0, TRIM); box(HW * 2 + 2.6, 0.9, HD * 2 + 2.6, 0, 36.9, 0, TRIM); box(HW * 2 + 1.5, 0.8, HD * 2 + 1.5, 0, 37.8, 0, BASE);
  // attic with its pilasters and shields, crowning cornice
  const AW = HW - 0.7, AD = HD - 0.7; box(AW * 2, 9.2, AD * 2, 0, ENT, 0, BASE); box(AW * 2 + 0.3, 0.9, AD * 2 + 0.3, 0, ENT, 0, TRIM);
  for (let i = 0; i <= 10; i++) for (const sz of [-1, 1]) { const x = -AW + 0.6 + i * (AW * 2 - 1.2) / 10; box(0.8, 7.6, 0.3, x, ENT + 0.9, sz * (AD + 0.08), TRIM); if (i < 10) box(1.6, 1.9, 0.26, x + (AW * 2 - 1.2) / 20, ENT + 5.2, sz * (AD + 0.06), CARVED); }
  for (let i = 0; i <= 4; i++) for (const sx of [-1, 1]) { const z = -AD + 0.6 + i * (AD * 2 - 1.2) / 4; box(0.3, 7.6, 0.8, sx * (AW + 0.08), ENT + 0.9, z, TRIM); if (i < 4) box(0.26, 1.9, 1.6, sx * (AW + 0.06), ENT + 5.2, z + (AD * 2 - 1.2) / 8, CARVED); }
  box(AW * 2 + 1.5, 0.7, AD * 2 + 1.5, 0, 47.8, 0, TRIM); box(AW * 2 + 0.6, 0.7, AD * 2 + 0.6, 0, 48.5, 0, BASE); box(AW * 2 - 3, 0.8, AD * 2 - 3, 0, 49.2, 0, AGED);

  const mesh = new THREE.Mesh(mergeGeometries(parts.map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; })), mat);
  mesh.rotation.y = ARC_ROT; mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'arc'; return mesh;
}
