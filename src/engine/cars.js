// Cars and vans (generic shapes, no brand): a smooth lower body and a glazed cabin, both lofted through a few sections, then wheels in
// dark arches, lamps, bumpers, mirrors and plates. A model is a line of data in CARS; traffic.js bakes each one into instanced meshes.
// Frame: +z forward, +y up, origin on the ground at the middle of the car.
import * as THREE from 'three/webgpu';
import { loft, boxLow as box, ell, lathe } from './shape.js';

/* low: the top line of the body, front to back [z, y, width factor]   cab: the roof line of the glazed cabin [z, y, width factor]
   belt: where the glass starts   pil: z of the painted pillars   roof: which cab points carry the painted roof (from, to)
   box: a van's cargo body [z front, z back, height]   extra: 'rails' | 'taxi' | 'police' | 'ladder' */
export const CARS = {
  city: { L: 3.62, W: 1.66, H: 1.5, wr: 0.29, ax: [1.18, -1.12], gc: 0.19, belt: 0.9, lamp: 0.72, lampR: 0.86, pil: [-0.15, -1.2],
    low: [[1.81, 0.6, 0.8], [1.6, 0.8, 0.96], [1.05, 0.92, 1], [0, 0.95, 1], [-1.2, 0.98, 1], [-1.7, 0.95, 0.96], [-1.81, 0.7, 0.85]], cab: [[1.02, 0.94, 0.86], [0.45, 1.46, 0.8], [-0.9, 1.5, 0.8], [-1.55, 1.25, 0.84], [-1.72, 0.96, 0.86]] },
  hatch: { L: 4.2, W: 1.78, H: 1.46, wr: 0.31, ax: [1.36, -1.3], gc: 0.19, belt: 0.9, lamp: 0.7, lampR: 0.86, pil: [-0.05, -1.25],
    low: [[2.1, 0.58, 0.8], [1.85, 0.76, 0.96], [1.2, 0.9, 1], [0, 0.95, 1], [-1.4, 0.98, 1], [-1.98, 0.94, 0.95], [-2.1, 0.68, 0.84]], cab: [[1.12, 0.92, 0.86], [0.35, 1.42, 0.8], [-1.0, 1.46, 0.8], [-1.7, 1.28, 0.82], [-2.0, 0.96, 0.86]] },
  saloon: { L: 4.7, W: 1.82, H: 1.44, wr: 0.32, ax: [1.5, -1.4], gc: 0.18, belt: 0.9, lamp: 0.68, lampR: 0.86, pil: [0.0, -0.95],
    low: [[2.35, 0.56, 0.8], [2.1, 0.74, 0.96], [1.3, 0.88, 1], [0, 0.94, 1], [-1.3, 0.98, 1], [-2.2, 0.98, 0.96], [-2.35, 0.7, 0.84]], cab: [[1.22, 0.9, 0.86], [0.4, 1.4, 0.8], [-0.7, 1.44, 0.8], [-1.5, 1.02, 0.84], [-1.64, 0.94, 0.84]] },
  estate: { L: 4.75, W: 1.82, H: 1.48, wr: 0.32, ax: [1.52, -1.42], gc: 0.18, belt: 0.9, lamp: 0.68, lampR: 0.9, pil: [0.0, -0.95, -1.85], extra: 'rails',
    low: [[2.37, 0.56, 0.8], [2.12, 0.74, 0.96], [1.3, 0.88, 1], [0, 0.94, 1], [-1.4, 0.98, 1], [-2.24, 0.96, 0.96], [-2.37, 0.7, 0.84]], cab: [[1.22, 0.9, 0.86], [0.4, 1.42, 0.8], [-1.75, 1.46, 0.8], [-2.2, 1.2, 0.82], [-2.33, 0.96, 0.86]] },
  suv: { L: 4.5, W: 1.88, H: 1.68, wr: 0.36, ax: [1.38, -1.34], gc: 0.26, belt: 1.05, lamp: 0.88, lampR: 1.02, pil: [-0.08, -1.1, -1.85], extra: 'rails',
    low: [[2.25, 0.72, 0.82], [2.0, 0.95, 0.97], [1.3, 1.07, 1], [0, 1.1, 1], [-1.5, 1.12, 1], [-2.12, 1.08, 0.96], [-2.25, 0.8, 0.86]], cab: [[1.15, 1.08, 0.86], [0.45, 1.62, 0.8], [-1.3, 1.68, 0.8], [-2.0, 1.4, 0.82], [-2.18, 1.1, 0.86]] },
  coupe: { L: 4.4, W: 1.84, H: 1.3, wr: 0.33, ax: [1.38, -1.32], gc: 0.15, belt: 0.83, lamp: 0.6, lampR: 0.8, pil: [-0.5],
    low: [[2.2, 0.5, 0.8], [1.95, 0.68, 0.96], [1.2, 0.8, 1], [0, 0.86, 1], [-1.3, 0.92, 1], [-2.08, 0.92, 0.95], [-2.2, 0.66, 0.84]], cab: [[0.92, 0.82, 0.84], [0.1, 1.27, 0.76], [-0.5, 1.3, 0.76], [-1.5, 0.98, 0.82], [-1.72, 0.88, 0.84]] },
  kangoo: { L: 4.3, W: 1.82, H: 1.82, wr: 0.32, ax: [1.4, -1.34], gc: 0.21, belt: 1.0, lamp: 0.78, lampR: 1.1, pil: [0.05, -1.0, -1.9],
    low: [[2.15, 0.66, 0.82], [1.92, 0.88, 0.97], [1.35, 1.0, 1], [0, 1.04, 1], [-1.5, 1.06, 1], [-2.05, 1.04, 0.97], [-2.15, 0.8, 0.9]], cab: [[1.28, 1.0, 0.88], [0.6, 1.72, 0.83], [-1.6, 1.8, 0.83], [-2.02, 1.62, 0.85], [-2.1, 1.04, 0.88]] },
  van: { L: 4.95, W: 1.94, H: 2.0, wr: 0.34, ax: [1.6, -1.5], gc: 0.25, belt: 1.12, lamp: 0.86, lampR: 1.2, pil: [], roof: [1, 2], box: [0.62, -2.45, 1.98],
    low: [[2.47, 0.7, 0.84], [2.3, 0.95, 0.97], [1.75, 1.14, 1], [1.2, 1.18, 1], [-2.3, 1.18, 1], [-2.47, 0.9, 0.96]], cab: [[1.72, 1.14, 0.9], [1.15, 1.9, 0.86], [0.6, 1.96, 0.86], [0.5, 1.5, 0.86]] },
};
CARS.taxi = { ...CARS.saloon, extra: 'taxi' }; CARS.police = { ...CARS.estate, extra: 'police' };

const at = (pts, z) => { for (let i = 1; i < pts.length; i++) if (z >= pts[i][0]) { const a = pts[i - 1], b = pts[i], t = (z - a[0]) / ((b[0] - a[0]) || 1e-6); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; } return [pts[pts.length - 1][1], pts[pts.length - 1][2]]; };

/* VM: the materials (paint and cloth take a colour per instance). Returns a group of plain meshes, one per part; traffic.js merges them. */
export function buildCar(S, VM, q = 1) {
  const g = new THREE.Group(), add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  const W = S.W, L2 = S.L / 2, n = q ? 16 : 10, sub = q ? 3 : 2, b0 = S.belt - 0.07, cabS = (grow = 0) => S.cab.map(p => [p[0], (b0 + p[1]) / 2 + grow / 2, W * p[2] + grow, Math.max(0.02, p[1] - b0) + grow, 3.2]);
  add(loft(S.low.map((p, i) => [p[0], (S.gc + p[1]) / 2 + (i === 0 || i === S.low.length - 1 ? 0.03 : 0), W * p[2], p[1] - S.gc - (i === 0 || i === S.low.length - 1 ? 0.06 : 0), i === 0 || i === S.low.length - 1 ? 3.6 : 6, 0, -0.35]), { n, sub }), VM.paint);
  add(loft(cabS(), { n: n - 2, sub }), VM.glass);
  const [r0, r1] = S.roof || [1, S.cab.length - 2]; add(loft(cabS(0.014), { n: n - 2, sub, arc: [0.115, 0.385], caps: false, range: [r0, r1] }), VM.paint);
  for (const z of S.pil || []) { const c = at(S.cab, z), s = k => [z + k, (b0 + c[0]) / 2 + 0.006, W * c[1] + 0.014, c[0] - b0 + 0.012, 3.2]; add(loft([s(0.05), s(-0.05)], { n: n - 2, sub: 1, arc: [-0.02, 0.52], caps: false }), VM.paint); }
  if (S.box) { const [z0, z1, h] = S.box; add(loft([[z0, (S.gc + 0.1 + h) / 2, W * 0.985, h - S.gc - 0.1, 7], [z0 - 0.1, (S.gc + h) / 2, W, h - S.gc, 7], [z1 + 0.06, (S.gc + h) / 2, W, h - S.gc, 7], [z1, (S.gc + 0.06 + h) / 2, W * 0.97, h - S.gc - 0.1, 7]], { n, sub: 2 }), VM.paint); add(box(0.01, h - 1.0, 0.012, 0.004), VM.trim, 0, (h + 0.95) / 2, z1 - 0.004); }
  add(new THREE.PlaneGeometry(W + 1, S.L + 0.9).rotateX(-Math.PI / 2), VM.blob, 0, 0.035, 0);
  // wheels: tyre, textured rim, and a dark arch that reads as the wheel well
  const tw = 0.21, prof = [[S.wr * 0.62, -tw / 2], [S.wr * 0.93, -tw / 2], [S.wr, -tw * 0.3], [S.wr, tw * 0.3], [S.wr * 0.93, tw / 2], [S.wr * 0.62, tw / 2]];
  for (const z of S.ax) for (const s of [-1, 1]) { const x = s * (W / 2 - tw / 2 + 0.012); add(lathe(prof, q ? 18 : 12).rotateZ(Math.PI / 2), VM.trim, x, S.wr, z); add(new THREE.CircleGeometry(S.wr * 0.66, q ? 18 : 12).rotateY(s * Math.PI / 2), VM.rim, s * (W / 2 + 0.014), S.wr, z);
    add(new THREE.RingGeometry(S.wr - 0.02, S.wr + 0.055, q ? 16 : 10, 1, 0, Math.PI).rotateY(s * Math.PI / 2), VM.trim, s * (W / 2 + 0.006), S.wr, z); }
  // sills, bumpers, grille, lamps, plates, mirrors, door lines
  const zs = (S.ax[0] + S.ax[1]) / 2, ls = S.ax[0] - S.ax[1] - 2 * S.wr - 0.16, fy = S.lamp, ry = S.lampR, fw = W * S.low[1][2], rw = W * S.low[S.low.length - 2][2];
  for (const s of [-1, 1]) {
    add(box(0.03, 0.1, ls, 0.01), VM.trim, s * (W / 2 + 0.002), S.gc + 0.03, zs);
    add(ell(0.19, 0.05, 0.1, 8), VM.head, s * (fw / 2 - 0.23), S.low[0][1] - 0.015, L2 - 0.11, 0.25, -s * 0.5, 0); add(ell(0.15, 0.05, 0.07, 8), VM.tail, s * (rw / 2 - 0.19), ry, -L2 + 0.11, 0, s * 0.45, 0);
    const mz = S.cab[0][0] - 0.2, my = S.belt + 0.03; add(ell(0.055, 0.045, 0.09, 6), VM.paint, s * (W / 2 + 0.07), my, mz); add(box(0.08, 0.02, 0.03, 0.008), VM.trim, s * (W / 2 + 0.02), my - 0.01, mz);
    for (const z of S.pil || []) { add(box(0.006, S.belt - S.gc - 0.2, 0.012, 0.002), VM.trim, s * (W / 2 + 0.003), (S.belt + S.gc) / 2 + 0.02, z); add(box(0.012, 0.022, 0.13, 0.005), VM.trim, s * (W / 2 + 0.006), S.belt - 0.1, z + 0.2); }
  }
  add(box(fw * 0.46, 0.045, 0.03, 0.012), VM.trim, 0, S.low[0][1] - 0.075, L2 - 0.008); add(box(fw * 0.6, 0.075, 0.03, 0.012), VM.trim, 0, S.gc + 0.115, L2 - 0.008); add(box(rw * 0.66, 0.08, 0.03, 0.012), VM.trim, 0, S.gc + 0.12, -L2 + 0.008);
  add(new THREE.PlaneGeometry(0.5, 0.11), VM.plate, 0, S.gc + 0.225, L2 + 0.006); add(new THREE.PlaneGeometry(0.5, 0.11).rotateY(Math.PI), VM.plate, 0, S.gc + 0.3, -L2 - 0.006);
  const top = Math.max(...S.cab.map(p => p[1])), rz = (S.cab[1][0] + S.cab[S.cab.length - 2][0]) / 2;
  if (S.extra === 'rails') for (const s of [-1, 1]) add(box(0.03, 0.03, 1.7, 0.01), VM.trim, s * (W * 0.8 / 2 - 0.1), top + 0.035, rz);
  if (S.extra === 'taxi') { add(box(0.34, 0.11, 0.14, 0.03), VM.head, 0, top + 0.07, rz + 0.25); add(box(0.36, 0.03, 0.16, 0.01), VM.trim, 0, top + 0.012, rz + 0.25); }
  if (S.extra === 'police') { add(box(0.9, 0.05, 0.22, 0.02), VM.trim, 0, top + 0.035, rz + 0.5); for (const s of [-1, 1]) add(box(0.34, 0.09, 0.2, 0.03), VM.flash, s * 0.25, top + 0.1, rz + 0.5); for (const s of [-1, 1]) add(box(0.012, 0.16, S.L * 0.62, 0.004), VM.livery, s * (W / 2 + 0.004), S.belt - 0.2, zs); add(box(W * 0.6, 0.012, 0.6, 0.004), VM.livery, 0, at(S.low, L2 - 0.75)[0] + 0.006, L2 - 0.75, -0.08); }
  return g;
}
