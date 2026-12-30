// Plain geometry of the map, without three.js: outlines, lookups, and the buffers the town is written into. Used on the page and in the workers.
import { Vector2 } from 'three/src/math/Vector2.js';
import { ShapeUtils } from 'three/src/extras/ShapeUtils.js';

export const KERB = 0.15;
export const ring = flat => { const r = []; for (let i = 0; i < flat.length; i += 2) r.push([flat[i], flat[i + 1]]); return r; };
export const area = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
export const inside = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
// Lookups on a map of several kilometres: street segments ([ax, az, bx, bz, …]) and points are filed in a coarse grid once,
// then a question about a place only looks at what lies around it.
export function segIndex(segs, cell = 80, pad = 0) {
  const g = new Map(), none = [];
  for (const s of segs) for (let i = Math.floor((Math.min(s[0], s[2]) - pad) / cell); i <= Math.floor((Math.max(s[0], s[2]) + pad) / cell); i++) for (let j = Math.floor((Math.min(s[1], s[3]) - pad) / cell); j <= Math.floor((Math.max(s[1], s[3]) + pad) / cell); j++) { const k = i * 8192 + j; let l = g.get(k); if (!l) g.set(k, l = []); l.push(s); }
  // the segments filed around (x, z): every segment closer than `pad` to it is among them (a segment may come up once per cell it crosses)
  return { at: (x, z) => g.get(Math.floor(x / cell) * 8192 + Math.floor(z / cell)) || none };
}
export function pointIndex(flat, step, cell = 40) {
  const g = new Map(); for (let k = 0; k < flat.length; k += step) { const key = Math.floor(flat[k] / cell) * 8192 + Math.floor(flat[k + 1] / cell); let l = g.get(key); if (!l) g.set(key, l = []); l.push(k); }
  // is there a point closer than r (r <= cell) to (x, z) ?
  return { near(x, z, r) { const ci = Math.floor(x / cell), cj = Math.floor(z / cell); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const l = g.get(i * 8192 + j); if (l) for (const k of l) if (Math.hypot(flat[k] - x, flat[k + 1] - z) < r) return true; } return false; } };
}
export const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0; return Math.hypot(x - ax - dx * t, z - az - dz * t); };

// drop the 15-20 cm pilaster steps some footprints are mapped with: windows are laid out on clean fronts
export function simplify(r, tol) {
  if (r.length < 5) return r; let a = 0, b = 0, best = 0;
  for (let i = 0; i < r.length; i++) { const d = Math.hypot(r[i][0] - r[0][0], r[i][1] - r[0][1]); if (d > best) { best = d; a = i; } } best = 0;
  for (let i = 0; i < r.length; i++) { const d = Math.hypot(r[i][0] - r[a][0], r[i][1] - r[a][1]); if (d > best) { best = d; b = i; } }
  const dp = pts => { if (pts.length < 3) return pts; let k = 0, m = 0; const A = pts[0], B = pts[pts.length - 1]; for (let i = 1; i < pts.length - 1; i++) { const d = segDist(pts[i][0], pts[i][1], A[0], A[1], B[0], B[1]); if (d > m) { m = d; k = i; } } return m <= tol ? [A, B] : dp(pts.slice(0, k + 1)).slice(0, -1).concat(dp(pts.slice(k))); };
  const lo = Math.min(a, b), hi = Math.max(a, b), h1 = dp(r.slice(lo, hi + 1)), h2 = dp(r.slice(hi).concat(r.slice(0, lo + 1))), out = h1.slice(0, -1).concat(h2.slice(0, -1));
  return out.length >= 3 && Math.abs(area(out)) > Math.abs(area(r)) * 0.9 ? out : r;
}


export const WHITE = [1, 1, 1], UP = [0, 1, 0], DOWN = [0, -1, 0];
/* What the town is made of: one buffer per mesh, whatever the matter. Each vertex says which picture of the array it reads (lay), how rough and
   how metallic it is when that does not come from the picture, and how it shines at night (kind), so a whole block is a single draw call. */
export class Buf {
  constructor(n = 512) { this.nv = this.ni = 0; this.P = new Float32Array(n * 3); this.N = new Int8Array(n * 4); this.U = new Float32Array(n * 2); this.C = new Uint8Array(n * 4); this.L = new Uint8Array(n * 4); this.I = new Uint32Array(n * 2); this.q = null; }
  room(v, i) {
    if (this.nv + v > this.P.length / 3) { const n = Math.max(this.P.length / 3 * 2, this.nv + v), up = (T, a, k) => { const b = new T(n * k); b.set(a); return b; }; this.P = up(Float32Array, this.P, 3); this.N = up(Int8Array, this.N, 4); this.U = up(Float32Array, this.U, 2); this.C = up(Uint8Array, this.C, 4); this.L = up(Uint8Array, this.L, 4); }
    if (this.ni + i > this.I.length) { const b = new Uint32Array(Math.max(this.I.length * 2, this.ni + i)); b.set(this.I); this.I = b; }
  }
  v(x, y, z, n, u, v, c) { const k = this.nv++, P = this.P, N = this.N, C = this.C, L = this.L, q = this.q; P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; N[k * 4] = n[0] * 127; N[k * 4 + 1] = n[1] * 127; N[k * 4 + 2] = n[2] * 127; this.U[k * 2] = u; this.U[k * 2 + 1] = q.clamp ? 0.005 + v * 0.99 : v; C[k * 4] = Math.min(255, c[0] * 255); C[k * 4 + 1] = Math.min(255, c[1] * 255); C[k * 4 + 2] = Math.min(255, c[2] * 255); C[k * 4 + 3] = 255; L[k * 4] = q.l; L[k * 4 + 1] = q.r; L[k * 4 + 2] = q.m; L[k * 4 + 3] = q.k; return k; }
  // what goes to the graphics card, in arrays of the right size
  out() { if (!this.ni) return null; const n = this.nv, P = this.P.slice(0, n * 3); let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } return { P, N: this.N.slice(0, n * 4), U: this.U.slice(0, n * 2), C: this.C.slice(0, n * 4), L: this.L.slice(0, n * 4), I: n > 65535 ? this.I.slice(0, this.ni) : new Uint16Array(this.I.subarray(0, this.ni)), s: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2] }; }
}
// a buffer seen through one matter: q = { l: picture, r: roughness (0: from the picture), m: metal, k: kind of glow, clamp: the picture does not repeat upwards }
export class Pen {
  constructor(buf, q) { this.b = buf; this.q = { r: 0, m: 0, k: 0, clamp: false, ...q }; }
  // a, b along the bottom, c above b, d above a
  quad(a, b, c, d, n, u0, v0, u1, v1, col) {
    const B = this.b; B.q = this.q; B.room(4, 6); const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2], k = B.v(a[0], a[1], a[2], n, u0, v0, col); B.v(b[0], b[1], b[2], n, u1, v0, col); B.v(c[0], c[1], c[2], n, u1, v1, col); B.v(d[0], d[1], d[2], n, u0, v1, col);
    const I = B.I; let i = B.ni; if ((ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2] < 0) { I[i++] = k; I[i++] = k + 2; I[i++] = k + 1; I[i++] = k; I[i++] = k + 3; I[i++] = k + 2; } else { I[i++] = k; I[i++] = k + 1; I[i++] = k + 2; I[i++] = k; I[i++] = k + 2; I[i++] = k + 3; } B.ni = i;
  }
  tri(a, b, c, n, ua, ub, uc, col) {
    const B = this.b; B.q = this.q; B.room(3, 3); const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2], k = B.v(a[0], a[1], a[2], n, ua[0], ua[1], col); B.v(b[0], b[1], b[2], n, ub[0], ub[1], col); B.v(c[0], c[1], c[2], n, uc[0], uc[1], col);
    const I = B.I, s = (ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2] < 0; I[B.ni++] = k; I[B.ni++] = s ? k + 2 : k + 1; I[B.ni++] = s ? k + 1 : k + 2;
  }
  box(cx, y0, cz, ux, uz, L, H, W, col, k = 0.5) {
    const vx = -uz, vz = ux, P = (a, b, y) => [cx + ux * a * L / 2 + vx * b * W / 2, y, cz + uz * a * L / 2 + vz * b * W / 2], y1 = y0 + H;
    this.quad(P(-1, -1, y0), P(1, -1, y0), P(1, -1, y1), P(-1, -1, y1), [-vx, 0, -vz], 0, 0, L * k, H * k, col); this.quad(P(-1, 1, y0), P(1, 1, y0), P(1, 1, y1), P(-1, 1, y1), [vx, 0, vz], 0, 0, L * k, H * k, col);
    this.quad(P(-1, -1, y0), P(-1, 1, y0), P(-1, 1, y1), P(-1, -1, y1), [-ux, 0, -uz], 0, 0, W * k, H * k, col); this.quad(P(1, -1, y0), P(1, 1, y0), P(1, 1, y1), P(1, -1, y1), [ux, 0, uz], 0, 0, W * k, H * k, col);
    this.quad(P(-1, -1, y1), P(1, -1, y1), P(1, 1, y1), P(-1, 1, y1), UP, 0, 0, L * k, W * k, col);
  }
  cap(outer, holes, y, n, col, tile) {
    const v2 = r => r.map(p => new Vector2(p[0], p[1])), all = outer.concat(...holes), faces = ShapeUtils.triangulateShape(v2(outer), holes.map(v2)), B = this.b; if (!faces.length) return; B.q = this.q; B.room(all.length, faces.length * 3); const k = B.nv, I = B.I; for (const p of all) B.v(p[0], y, p[1], n, p[0] / tile, p[1] / tile, col);
    // (x, z) seen from above: anticlockwise in the plan is a face that looks down
    for (const f of faces) { const a = all[f[0]], b = all[f[1]], c = all[f[2]], up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0; I[B.ni++] = k + f[0]; if (up === n[1] > 0) { I[B.ni++] = k + f[1]; I[B.ni++] = k + f[2]; } else { I[B.ni++] = k + f[2]; I[B.ni++] = k + f[1]; } }
  }
}
