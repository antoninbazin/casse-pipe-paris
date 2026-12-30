// The buildings. A footprint of the map becomes a front with real openings: near the player every window is set back in the wall, with its
// crown and its sill, shops have a timber front, a sign, a window one can look into, and the attics have dormers. Two levels of detail for the
// same drawing (2: around the player, 1: the streets beyond); the far city is made of stand-ins (stream.js).
// Walls that touch the building next door are not drawn; where a building rises above its neighbour, its flank is bare plaster.
// A cell of the map is built in slices of a few milliseconds (startCell → step), so riding across town never waits for it.
import * as THREE from 'three/webgpu';
import { rng } from './tex.js';
import { area, inside, ring, simplify } from './city.js';
import { DOOR, TRADES, WIN } from './fronttex.js';

const GROUND_H = 4.2, FLOOR_H = 3.1, ROOF_H = 3.3, BAY = 3.0, WHITE = [1, 1, 1], UP = [0, 1, 0], DOWN = [0, -1, 0];
export const rgb = hex => new THREE.Color(hex).toArray();

// quads into typed arrays: position, normal, uv, colour, and an index (a third of the memory of the old triangle lists)
class Buf {
  constructor(n = 512) { this.nv = this.ni = 0; this.P = new Float32Array(n * 3); this.N = new Int8Array(n * 4); this.U = new Float32Array(n * 2); this.C = new Uint8Array(n * 4); this.I = new Uint32Array(n * 2); }
  room(v, i) { if (this.nv + v > this.P.length / 3) { const n = Math.max(this.P.length / 3 * 2, this.nv + v), up = (T, a, k) => { const b = new T(n * k); b.set(a); return b; }; this.P = up(Float32Array, this.P, 3); this.N = up(Int8Array, this.N, 4); this.U = up(Float32Array, this.U, 2); this.C = up(Uint8Array, this.C, 4); } if (this.ni + i > this.I.length) { const b = new Uint32Array(Math.max(this.I.length * 2, this.ni + i)); b.set(this.I); this.I = b; } }
  v(x, y, z, n, u, v, c) { const k = this.nv++, P = this.P, N = this.N, C = this.C; P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; N[k * 4] = n[0] * 127; N[k * 4 + 1] = n[1] * 127; N[k * 4 + 2] = n[2] * 127; this.U[k * 2] = u; this.U[k * 2 + 1] = v; C[k * 4] = Math.min(255, c[0] * 255); C[k * 4 + 1] = Math.min(255, c[1] * 255); C[k * 4 + 2] = Math.min(255, c[2] * 255); C[k * 4 + 3] = 255; return k; }
  // a, b along the bottom, c above b, d above a
  quad(a, b, c, d, n, u0, v0, u1, v1, col) {
    this.room(4, 6); const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2], k = this.v(a[0], a[1], a[2], n, u0, v0, col); this.v(b[0], b[1], b[2], n, u1, v0, col); this.v(c[0], c[1], c[2], n, u1, v1, col); this.v(d[0], d[1], d[2], n, u0, v1, col);
    const I = this.I; let i = this.ni; if ((ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2] < 0) { I[i++] = k; I[i++] = k + 2; I[i++] = k + 1; I[i++] = k; I[i++] = k + 3; I[i++] = k + 2; } else { I[i++] = k; I[i++] = k + 1; I[i++] = k + 2; I[i++] = k; I[i++] = k + 2; I[i++] = k + 3; } this.ni = i;
  }
  tri(a, b, c, n, ua, ub, uc, col) {
    this.room(3, 3); const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2], k = this.v(a[0], a[1], a[2], n, ua[0], ua[1], col); this.v(b[0], b[1], b[2], n, ub[0], ub[1], col); this.v(c[0], c[1], c[2], n, uc[0], uc[1], col);
    const I = this.I, s = (ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2] < 0; I[this.ni++] = k; I[this.ni++] = s ? k + 2 : k + 1; I[this.ni++] = s ? k + 1 : k + 2;
  }
  box(cx, y0, cz, ux, uz, L, H, W, col, k = 0.5) {
    const vx = -uz, vz = ux, P = (a, b, y) => [cx + ux * a * L / 2 + vx * b * W / 2, y, cz + uz * a * L / 2 + vz * b * W / 2], y1 = y0 + H;
    this.quad(P(-1, -1, y0), P(1, -1, y0), P(1, -1, y1), P(-1, -1, y1), [-vx, 0, -vz], 0, 0, L * k, H * k, col); this.quad(P(-1, 1, y0), P(1, 1, y0), P(1, 1, y1), P(-1, 1, y1), [vx, 0, vz], 0, 0, L * k, H * k, col);
    this.quad(P(-1, -1, y0), P(-1, 1, y0), P(-1, 1, y1), P(-1, -1, y1), [-ux, 0, -uz], 0, 0, W * k, H * k, col); this.quad(P(1, -1, y0), P(1, 1, y0), P(1, 1, y1), P(1, -1, y1), [ux, 0, uz], 0, 0, W * k, H * k, col);
    this.quad(P(-1, -1, y1), P(1, -1, y1), P(1, 1, y1), P(-1, 1, y1), UP, 0, 0, L * k, W * k, col);
  }
  mesh(mat, cast) {
    if (!this.ni) return null; const g = new THREE.BufferGeometry(), n = this.nv; g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(this.U.slice(0, n * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(this.C.slice(0, n * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.I.slice(0, this.ni) : new Uint16Array(this.I.subarray(0, this.ni)), 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); return m;
  }
}
function cap(buf, outer, holes, y, n, col, tile) {
  const v2 = r => r.map(p => new THREE.Vector2(p[0], p[1])), all = outer.concat(...holes), faces = THREE.ShapeUtils.triangulateShape(v2(outer), holes.map(v2));
  for (const f of faces) { const a = all[f[0]], b = all[f[1]], c = all[f[2]]; buf.tri([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], n, [a[0] / tile, a[1] / tile], [b[0] / tile, b[1] / tile], [c[0] / tile, c[1] / tile], col); }
}
// consecutive edges that turn gently form one "front": windows are spread over the whole front, round corners included
function fronts(r, sign, hid) {
  const n = r.length, E = [];
  for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz); if (len > 0.05) E.push({ a, b, len, n: [sign * dz / len, -sign * dx / len], d: [dx / len, dz / len], i, hid: hid ? hid(a, b, len, sign * dz / len, -sign * dx / len) : 0 }); }
  if (E.length < 3) return [];
  const sharp = k => { const p = E[(k + E.length - 1) % E.length], q = E[k]; return p.d[0] * q.d[0] + p.d[1] * q.d[1] < 0.88 || (p.hid > 0) !== (q.hid > 0); };
  let s = 0; while (s < E.length && !sharp(s)) s++; if (s === E.length) s = 0;
  const out = []; let cur = null; for (let k = 0; k < E.length; k++) { const j = (s + k) % E.length; if (!cur || sharp(j)) out.push(cur = { e: [], L: 0, flip: sign > 0, hid: E[j].hid }); E[j].s = cur.L; cur.e.push(E[j]); cur.L += E[j].len; cur.hid = Math.min(cur.hid, E[j].hid); }
  return out;
}
// roof line pulled back from the street for the slope of the attic (d metres on the open sides, none against a neighbour); null when the outline is too awkward
function inset(r, sign, dOf) {
  const n = r.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = r[(i + n - 1) % n], c = r[i], q = r[(i + 1) % n], ax = c[0] - p[0], az = c[1] - p[1], bx = q[0] - c[0], bz = q[1] - c[1], la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1, d1 = dOf((i + n - 1) % n), d2 = dOf(i);
    const n1x = sign * az / la, n1z = -sign * ax / la, n2x = sign * bz / lb, n2z = -sign * bx / lb, det = n1x * n2z - n1z * n2x;
    if (Math.abs(det) < 0.3) { const d = Math.max(d1, d2), k = Math.max(0.35, 1 + n1x * n2x + n1z * n2z); out.push([c[0] - d * (n1x + n2x) / k, c[1] - d * (n1z + n2z) / k]); } else out.push([c[0] + (-d1 * n2z + d2 * n1z) / det, c[1] + (-d2 * n1x + d1 * n2x) / det]);
  }
  const a0 = area(r), a1 = area(out); if (a0 * a1 <= 0 || Math.abs(a1) < Math.abs(a0) * 0.42) return null;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((r[j][0] - r[i][0]) * (out[j][0] - out[i][0]) + (r[j][1] - r[i][1]) * (out[j][1] - out[i][1]) < 0) return null; if (Math.hypot(out[i][0] - r[i][0], out[i][1] - r[i][1]) > 4) return null; }
  return out;
}

/* makeFronts(list, M, env): list every building of the map, M the materials, env what the builder may ask about the street
   { free(x, z, r): a spot of pavement with nothing on it, props: the photographed objects by name }. */
export function makeFronts(list, M, env = {}) {
  const GC = 40, grid = new Map(); for (const b of list) { if (b.ghost) continue; const p = b.p; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); } const q = { b, x0, x1, z0, z1, r: null }; for (let i = Math.floor(x0 / GC); i <= Math.floor(x1 / GC); i++) for (let j = Math.floor(z0 / GC); j <= Math.floor(z1 / GC); j++) { const k = i * 8192 + j; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(q); } }
  // how high the neighbours stand against (x, z); 0: open air
  const against = (x, z, self) => { const l = grid.get(Math.floor(x / GC) * 8192 + Math.floor(z / GC)); let h = 0; if (l) for (const q of l) if (q.b !== self && q.b.h > h && (q.b.m || 0) < 4 && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && inside(x, z, q.r || (q.r = ring(q.b.p)))) h = q.b.h; return h; };

  function building(b, C, r, lvl, spots) {
    const outer = b.k ? ring(b.p) : simplify(ring(b.p), 0.32), holes = (b.o || []).map(ring), base = b.m || 0, h = b.h, sg = Math.sign(area(outer)) || 1, at = k => { let q = C.get(k); if (!q) C.set(k, q = new Buf()); return q; }, hero = lvl > 1 && !b.ghost;
    const hid = (a, q, len, nx, nz) => { let m = 1e9; for (const t of len > 3.5 ? [0.12, 0.5, 0.88] : [0.5]) { m = Math.min(m, against(a[0] + (q[0] - a[0]) * t + nx * 0.4, a[1] + (q[1] - a[1]) * t + nz * 0.4, b)); if (!m) return 0; } return m; }, rings = [[outer, sg]].concat(holes.map(hh => [hh, -(Math.sign(area(hh)) || 1)]));
    if (b.k || h - base < 5.5) {                                           // monument stone, or a low plain building
      const PT = b.k ? 4 : 9, buf = at(b.k ? 'st' : 'pl'), t = 0.9 + r() * 0.14, col = b.k ? WHITE : [t, t * 0.985, t * 0.95];
      for (const [rg, s] of rings) for (const f of fronts(rg, s, b.k ? null : hid)) for (const e of f.e) { const y0 = Math.max(base, e.hid); if (y0 >= h - 0.05) continue; buf.quad([e.a[0], y0, e.a[1]], [e.b[0], y0, e.b[1]], [e.b[0], h, e.b[1]], [e.a[0], h, e.a[1]], [e.n[0], 0, e.n[1]], e.s / PT, y0 / PT, (e.s + e.len) / PT, h / PT, col); }
      cap(at(b.k ? 'st' : 'zn'), outer, holes, h, UP, b.k ? WHITE : [0.6, 0.6, 0.6], 4); if (base > 0.5) cap(buf, outer, holes, base, DOWN, [0.72, 0.7, 0.66], 4); return;
    }
    const t = 0.86 + r() * 0.18, w = r(), v2 = r(), gv = Math.floor(r() * 4), kind = b.y === 1 ? 'glass' : b.y === 2 ? 'plain' : v2 < 0.1 && h > 14 ? 'brick' : 'stone', col = kind === 'glass' ? [t, t, t] : kind === 'plain' ? [t * (1.02 - w * 0.12), t, t * (0.96 - w * 0.06)] : kind === 'brick' ? [t * 1.05, t, t] : [t * (1 + w * 0.03), t, t * (0.985 - w * 0.1)];
    const K = { stone: ['s0', 's1'], brick: ['k0', 'k1'], plain: ['p0', 'p0'], glass: ['w0', 'w1'] }[kind], win = WIN[kind], mans = h >= 13 && b.y !== 1 && b.y !== 2 && base < 2.5, low = base < 2.5, top = mans ? h - ROOF_H : h, g = low ? Math.min(kind === 'glass' ? 4.6 : GROUND_H, top * 0.5) : 0, y0 = low ? 0 : base, floors = Math.max(1, Math.round((top - y0 - g) / FLOOR_H)), fh = (top - y0 - g) / floors, busy = r() < 0.66, seedS = Math.floor(r() * 1e6);
    const hideOf = []; for (const f of fronts(outer, sg, hid)) for (const e of f.e) hideOf[e.i] = e.hid; const lift = mans ? inset(outer, sg, i => (hideOf[i] > h - 4 ? 0 : 0.95)) : null, gnd = at(kind === 'glass' ? 'w1' : 'g' + 'ABCD'[gv]), hue = i => { const q = Math.sin(seedS + i * 77.7) * 43758.5; return q - Math.floor(q); };
    // a point of an edge: s metres along the front, o metres out of the wall
    const pt = (e, s, o, y) => [e.a[0] + e.d[0] * (s - e.s) + e.n[0] * o, y, e.a[1] + e.d[1] * (s - e.s) + e.n[1] * o];
    const slab = (buf, e, s0, s1, y, T, D, c, back = 0, ends = hero) => { const n = [e.n[0], 0, e.n[1]], l = (s1 - s0) / 4, d = [c[0] * 0.62, c[1] * 0.62, c[2] * 0.62]; buf.quad(pt(e, s0, D, y), pt(e, s1, D, y), pt(e, s1, D, y + T), pt(e, s0, D, y + T), n, 0, 0, l, 0.03, c); buf.quad(pt(e, s0, back, y + T), pt(e, s1, back, y + T), pt(e, s1, D, y + T), pt(e, s0, D, y + T), UP, 0, 0, l, 0.03, c); buf.quad(pt(e, s0, back, y), pt(e, s1, back, y), pt(e, s1, D, y), pt(e, s0, D, y), DOWN, 0, 0, l, 0.03, d); if (ends) for (const [s, k] of [[s0, -1], [s1, 1]]) buf.quad(pt(e, s, back, y), pt(e, s, D, y), pt(e, s, D, y + T), pt(e, s, back, y + T), [e.d[0] * k, 0, e.d[1] * k], 0, 0, 0.03, 0.03, c); };
    const running = (f, y, D, T, rail) => { const st = at('st'), c1 = [col[0] * 1.04, col[1] * 1.04, col[2] * 1.04]; for (const e of f.e) { const x = Math.min(0.3, e.len); if (e.hid > y) continue; slab(st, e, e.s - x, e.s + e.len + x, y - T, T, D, c1); if (rail) at('rail').quad(pt(e, e.s - x, D * 0.93, y), pt(e, e.s + e.len + x, D * 0.93, y), pt(e, e.s + e.len + x, D * 0.93, y + 0.98), pt(e, e.s - x, D * 0.93, y + 0.98), [e.n[0], 0, e.n[1]], e.s, 0, e.s + e.len + 2 * x, 1, WHITE); } };

    // one storey of a front, four bays per picture
    const storey = (buf, f, Y0, Y1, n4, off, c, W, rails) => {
      const bw = f.L / Math.max(1, n4), H = Y1 - Y0, uOf = s => { const u = n4 ? (off + s / f.L * n4) / 4 : off / 4 + (s / f.L - 0.5) * Math.min(f.L, 1.4) / 12; return f.flip ? -u : u; };
      for (const e of f.e) {
        if (e.hid >= Y1 - 0.3) continue; const n = [e.n[0], 0, e.n[1]], full = (s0, s1) => { if (s1 - s0 > 0.01) buf.quad(pt(e, s0, 0, Y0), pt(e, s1, 0, Y0), pt(e, s1, 0, Y1), pt(e, s0, 0, Y1), n, uOf(s0), 0, uOf(s1), 1, c); };
        if (!hero || !W || !n4 || bw < 2.1) { full(e.s, e.s + e.len); } else {
          let cur = e.s; const D = 0.2, st = at('st'), fa = f.flip ? 1 - W[1] / 256 : W[0] / 256, fb = f.flip ? 1 - W[0] / 256 : W[1] / 256, yt = Y1 - W[2] / 256 * H, yb = Y1 - W[3] / 256 * H, vt = 1 - W[2] / 256, vb = 1 - W[3] / 256, c1 = [c[0] * 1.06, c[1] * 1.06, c[2] * 1.05], cr = [c[0] * 0.8, c[1] * 0.79, c[2] * 0.77];
          for (let j = Math.max(0, Math.floor(e.s / bw)); j < n4 && j * bw < e.s + e.len; j++) {
            const s0 = (j + fa) * bw, s1 = (j + fb) * bw; if (s0 < e.s + 0.12 || s1 > e.s + e.len - 0.12) continue; full(cur, s0); cur = s1; const ua = uOf(s0), ub = uOf(s1), um = uOf(s0 - 0.12), un = uOf(s0 - 0.02);
            buf.quad(pt(e, s0, 0, yt), pt(e, s1, 0, yt), pt(e, s1, 0, Y1), pt(e, s0, 0, Y1), n, ua, vt, ub, 1, c); if (yb > Y0 + 0.01) buf.quad(pt(e, s0, 0, Y0), pt(e, s1, 0, Y0), pt(e, s1, 0, yb), pt(e, s0, 0, yb), n, ua, 0, ub, vb, c);
            buf.quad(pt(e, s0, -D, yb), pt(e, s1, -D, yb), pt(e, s1, -D, yt), pt(e, s0, -D, yt), n, ua, vb, ub, vt, WHITE);
            buf.quad(pt(e, s0, -D, yb), pt(e, s0, 0, yb), pt(e, s0, 0, yt), pt(e, s0, -D, yt), [e.d[0], 0, e.d[1]], um, vb, un, vt, cr); buf.quad(pt(e, s1, -D, yb), pt(e, s1, 0, yb), pt(e, s1, 0, yt), pt(e, s1, -D, yt), [-e.d[0], 0, -e.d[1]], um, vb, un, vt, cr); buf.quad(pt(e, s0, -D, yt), pt(e, s1, -D, yt), pt(e, s1, 0, yt), pt(e, s0, 0, yt), DOWN, um, 0.9, un, 0.95, cr); buf.quad(pt(e, s0, -D, yb), pt(e, s1, -D, yb), pt(e, s1, 0, yb), pt(e, s0, 0, yb), UP, um, 0.9, un, 0.95, c1);
            if (kind !== 'plain') { slab(st, e, s0 - 0.2, s1 + 0.2, yt + 0.13, 0.1, 0.11, c1, 0, false); if (rails) slab(st, e, s0 - 0.16, s1 + 0.16, yb - 0.09, 0.09, 0.09, c1, 0, false); } else slab(st, e, s0 - 0.1, s1 + 0.1, yb - 0.09, 0.08, 0.07, c1, 0, false);
          }
          full(cur, e.s + e.len);
        }
        if (rails && n4) at('rails').quad(pt(e, e.s, 0.06, Y0 + 0.06), pt(e, e.s + e.len, 0.06, Y0 + 0.06), pt(e, e.s + e.len, 0.06, Y0 + 1.02), pt(e, e.s, 0.06, Y0 + 1.02), n, uOf(e.s), 0, uOf(e.s + e.len), 1, WHITE);
      }
    };

    // the shops of a front: runs of one to three bays between the doors. Same choice at both levels of detail.
    const street = (f, n4, off, fi) => {
      const bw = f.L / n4, isDoor = j => { const m = (off + j) % 4; return (f.flip ? 3 - m : m) === DOOR[gv]; }, runs = []; if (!busy || bw < 2.3 || g < 3.7 || kind === 'glass') return runs;
      for (let j = 0; j < n4;) { if (isDoor(j)) { j++; continue; } let q = j; while (q + 1 < n4 && !isDoor(q + 1) && q - j < 2) q++; const s0 = j * bw + 0.16, s1 = (q + 1) * bw - 0.16, e = f.e.find(k => s0 >= k.s - 0.01 && s1 <= k.s + k.len + 0.01); if (e && !e.hid) runs.push({ j, q, s0, s1, e, tr: Math.floor(hue(fi * 13 + j) * TRADES.length) }); j = q + 1; }
      return runs;
    };
    const shop = (R, bw) => {
      const { e, s0, s1 } = R, T = TRADES[R.tr], n = [e.n[0], 0, e.n[1]], wd = at('wood'), c = rgb(T[1]), cl = [c[0] * 1.35 + 0.02, c[1] * 1.35 + 0.02, c[2] * 1.35 + 0.02], yB = Math.min(3.06, g - 1.0), yT = yB + 0.6, D = hero ? 0.12 : 0.02, sill = 0.42, flat = (buf, a, b2, y1, y2, o, cc) => buf.quad(pt(e, a, o, y1), pt(e, b2, o, y1), pt(e, b2, o, y2), pt(e, a, o, y2), n, 0, 0, (b2 - a) / 2, (y2 - y1) / 2, cc);
      if (hero) slab(wd, e, s0, s1, yB, yT - yB, D, c, 0); else flat(wd, s0, s1, yB, yT, D, c); if (hero) { slab(wd, e, s0 - 0.04, s1 + 0.04, yT, 0.07, D + 0.09, cl, 0); slab(wd, e, s0 - 0.02, s1 + 0.02, 0, sill, 0.05, c, -0.1); } else flat(wd, s0, s1, 0, sill, 0.015, c);
      { const wS = Math.min(2.7, s1 - s0 - 0.3), hS = wS / 5.02, m = (s0 + s1) / 2, i = R.tr, u0 = (i % 2) * 0.5, v1 = 1 - Math.floor(i / 2) * 0.1; at('sign').quad(pt(e, m - wS / 2, D + 0.012, (yB + yT) / 2 - hS / 2), pt(e, m + wS / 2, D + 0.012, (yB + yT) / 2 - hS / 2), pt(e, m + wS / 2, D + 0.012, (yB + yT) / 2 + hS / 2), pt(e, m - wS / 2, D + 0.012, (yB + yT) / 2 + hS / 2), n, sgn(e) ? u0 : u0 + 0.5, v1 - 0.1, sgn(e) ? u0 + 0.5 : u0, v1, WHITE); }
      const deep = hero ? -0.1 : 0.01, nb = R.q - R.j + 1, seed = hue(R.j * 31 + R.tr);
      // the panes: uv in metres from the left of the room, colour = kind of room, chance, lit
      at('shop').quad(pt(e, s0, deep, sill * 0.98), pt(e, s1, deep, sill * 0.98), pt(e, s1, deep, yB), pt(e, s0, deep, yB), n, sgn(e) ? 0 : s1 - s0, sill, sgn(e) ? s1 - s0 : 0, yB, [(T[4] + 0.5) / 8, seed, (s1 - s0) / 12]);
      if (hero) {
        for (let k = 0; k <= nb; k++) { const s = s0 + (s1 - s0) * k / nb, a = Math.max(s0, s - 0.09), b2 = Math.min(s1, s + 0.09); slab(wd, e, a, b2, sill, yB - sill, k === 0 || k === nb ? 0.07 : 0.02, c, -0.1); }
        const dk = Math.floor(seed * nb), dl = s0 + (s1 - s0) * dk / nb + 0.14 + (bw - 1.5) * 0.5, dr = dl + 0.96; for (const s of [dl, dr]) slab(wd, e, s - 0.035, s + 0.035, 0.03, yB - 0.03, 0.0, cl, -0.1); slab(wd, e, dl, dr, 2.2, 0.07, 0.0, cl, -0.1); flat(wd, dl, dr, 0.03, 0.4, 0.056, cl); slab(at('brass'), e, dl + 0.1, dl + 0.13, 0.95, 0.5, 0.05, [1, 0.86, 0.5], 0.0);
        for (const q of [0.3, 0.7]) { const s = s0 + (s1 - s0) * q; slab(at('brass'), e, s - 0.02, s + 0.02, yT + 0.1, 0.03, 0.5, [0.16, 0.15, 0.14], 0.05); at('lampS').quad(pt(e, s - 0.07, 0.42, yT + 0.06), pt(e, s + 0.07, 0.42, yT + 0.06), pt(e, s + 0.07, 0.56, yT + 0.06), pt(e, s - 0.07, 0.56, yT + 0.06), DOWN, 0, 0, 1, 1, WHITE); }
      }
      if (T[3]) { const aw = at('awn'), cA = rgb(T[3]), y1 = yB + 0.02, y2 = y1 - 0.5, O = 1.15, a = s0 + 0.05, b2 = s1 - 0.05, nn = [e.n[0] * 0.45, 0.9, e.n[1] * 0.45]; aw.quad(pt(e, a, 0.06, y1), pt(e, b2, 0.06, y1), pt(e, b2, O, y2), pt(e, a, O, y2), nn, 0, 0, (b2 - a) / 0.4, 1, cA); aw.quad(pt(e, a, O, y2 - 0.22), pt(e, b2, O, y2 - 0.22), pt(e, b2, O, y2), pt(e, a, O, y2), n, 0, 0, (b2 - a) / 0.4, 0.2, cA); for (const [s, k] of [[a, -1], [b2, 1]]) aw.tri(pt(e, s, 0.06, y1), pt(e, s, O, y2), pt(e, s, 0.06, y2), [e.d[0] * k, 0, e.d[1] * k], [0, 0], [0.5, 0], [0, 0.5], cA); }
      if (T[5]) { const s = s1 - 0.1, y = yT + 0.12, u = T[5] === 'cross' ? 0 : 0.5, fl = at('flag'); fl.quad(pt(e, s, 0.18, y), pt(e, s, 0.98, y), pt(e, s, 0.98, y + 0.8), pt(e, s, 0.18, y + 0.8), [e.d[0], 0, e.d[1]], u, 0, u + 0.5, 1, WHITE); slab(at('brass'), e, s - 0.02, s + 0.02, y + 0.38, 0.04, 0.2, [0.12, 0.12, 0.12]); }
      // what stands on the pavement in front of it
      if (spots && !b.ghost) { const face = Math.atan2(e.n[0], e.n[1]), P = (s, o) => pt(e, s, o, 0), put = (k, s, o, a = 0, sc = 1) => { const p = P(s, o); if (env.free(p[0], p[2], k === 'terrace' ? 0.85 : 0.4)) { spots.push([k, p[0], p[2], face + a, sc]); return true; } return false; };
        if (T[4] === 0) { for (let s = s0 + 0.7; s < s1 - 0.5; s += 1.75) put('terrace', s, 1.25, (hue(s) - 0.5) * 0.5); put('board', s0 + 0.1, 2.5, 0.4); if (seed < 0.6) { put('planter', s0 - 0.05, 0.75, Math.PI / 2); put('planter', s1 + 0.05, 0.75, Math.PI / 2); } } else if (T[4] === 5 && seed < 0.8) for (let s = s0 + 0.35, i = 0; s < s1 - 0.3 && i < 4; s += 0.52, i++) put('crate', s, 0.55); else if (T[4] === 2) { put('planter', s0 + 0.5, 0.65); put('planter', s1 - 0.5, 0.65); } else if (seed < 0.25) put('board', (s0 + s1) / 2, 1.3, 0.3); else if (seed > 0.9) { put('carton', s1 - 0.4, 0.55, seed * 9); put('trash', s1 - 0.95, 0.6, seed * 5); } }
    };
    const sgn = e => e.d[0] * -e.n[1] + e.d[1] * e.n[0] < 0;                // is "along the front" the reader's left to right?

    // does the block end here? (nothing stands against the wall just past this end of the edge)
    const open2 = (e, k) => { const s = k ? e.s + e.len + 1.6 : e.s - 1.6, p = pt(e, s, -1.2, 0); return !against(p[0], p[2], b); };
    rings.forEach(([rg, s], ri) => {
      let fi = 0; for (const f of fronts(rg, s, hid)) {
        fi++; if (f.hid >= h - 0.3) continue;
        if (f.hid > 0.5) { const pl = at('pl'), q = 0.8 + hue(fi) * 0.16, cc = [q, q * 0.97, q * 0.9]; for (const e of f.e) { const yy = Math.min(top, e.hid); pl.quad(pt(e, e.s, 0, yy), pt(e, e.s + e.len, 0, yy), pt(e, e.s + e.len, 0, h), pt(e, e.s, 0, h), [e.n[0], 0, e.n[1]], e.s / 9, yy / 9, (e.s + e.len) / 9, h / 9, cc); } continue; }          // a bare flank above the neighbour
        const n4 = f.L < 1.7 ? 0 : Math.max(1, Math.round(f.L / BAY)), o = () => Math.floor(r() * 4), og = o(), bw = f.L / Math.max(1, n4);
        if (g) {
          const runs = ri || b.ghost || !n4 ? [] : street(f, n4, og, fi), taken = j => runs.some(R => j >= R.j && j <= R.q);
          if (!runs.length) storey(gnd, f, 0, g, n4, og, col, null);
          else for (const e of f.e) { const n = [e.n[0], 0, e.n[1]], u = q => (f.flip ? -1 : 1) * (og + q / bw) / 4, wall = (a, b2, y1, y2) => { if (b2 - a > 0.01) gnd.quad(pt(e, a, 0, y1), pt(e, b2, 0, y1), pt(e, b2, 0, y2), pt(e, a, 0, y2), n, u(a), y1 / g, u(b2), y2 / g, col); }; let cur = e.s; const yB = Math.min(3.06, g - 1.0); for (const R of runs) { if (R.e !== e) continue; wall(cur, R.s0, 0, g); wall(R.s0, R.s1, hero ? yB : yB, g); cur = R.s1; shop(R, bw); } wall(cur, e.s + e.len, 0, g); }
          if (!ri && !b.ghost) running(f, g + 0.03, kind === 'glass' ? 0.5 : 0.16, 0.2, false);
        }
        if (!ri && !b.ghost && mans) running(f, top + 0.07, 0.36, 0.25, false);
        for (let k = 0; k < floors; k++) { const Y = y0 + g + k * fh, bal = kind === 'plain' ? (k * 3 + seedS) % 4 === 1 : (k === 1 && floors >= 3) || (k === floors - 1 && floors >= 5); storey(at(K[bal && kind !== 'plain' ? 1 : 0]), f, Y, Y + fh, n4, o() + 4 * ((k * 7 + Math.floor(w * 61)) % 61), col, ri && lvl < 2 ? null : win, !bal && kind !== 'glass' && kind !== 'plain'); /* whole textures further along: same picture, another set of lit windows at night */ if (bal && !ri && !b.ghost && kind !== 'glass') running(f, Y + 0.1, 0.55, 0.14, true); }
        // the name of the street, near each corner of the block
        if (hero && !ri && g && f.L > 5 && env.plaque) { const E0 = f.e[0], E1 = f.e[f.e.length - 1], yP = kind === 'glass' || g < 3.95 ? g + 0.32 : g - 0.42; for (const [e, s, k] of [[E0, E0.s + 0.95, 0], [E1, E1.s + E1.len - 0.95, 1]]) { if (e.len < 2.2 || !open2(e, k)) continue; const p = pt(e, s, 4, 0), nm = env.street(p[0], p[2]); if (!nm) continue; const [u, v] = env.plaque.plate(nm), l = sgn(e) ? u : u + env.plaque.w, q = sgn(e) ? u + env.plaque.w : u; at('plaque').quad(pt(e, s - 0.5, 0.05, yP - 0.17), pt(e, s + 0.5, 0.05, yP - 0.17), pt(e, s + 0.5, 0.05, yP + 0.17), pt(e, s - 0.5, 0.05, yP + 0.17), [e.n[0], 0, e.n[1]], l, v, q, v + env.plaque.h, WHITE); } }
        if (mans) attic(f, ri, n4, o());
        if (hero && !ri && f.L > 4) { const e = f.e[0]; slab(at('pl'), e, e.s + 0.1, e.s + 0.22, 0.2, top - 0.4, 0.13, [0.46, 0.5, 0.52]); }          // a rainwater pipe down the end of the front
      }
    });
    function attic(f, ri, n4, off) {
      const rf = at('rf'), bw = f.L / Math.max(1, n4), uOf = s => { const u = n4 ? (off + s / f.L * n4) / 4 : off / 4 + (s / f.L - 0.5) * Math.min(f.L, 1.7) / 12; return f.flip ? -u : u; };
      for (const e of f.e) {
        const up = ri === 0 ? lift : null, A = pt(e, e.s, 0, top), Bp = pt(e, e.s + e.len, 0, top); if (up) { const q = up[(e.i + 1) % up.length], p = up[e.i]; rf.quad(A, Bp, [q[0], h, q[1]], [p[0], h, p[1]], [e.n[0] * 0.93, 0.36, e.n[1] * 0.93], uOf(e.s), 0, uOf(e.s + e.len), 1, WHITE); } else rf.quad(A, Bp, pt(e, e.s + e.len, 0, h), pt(e, e.s, 0, h), [e.n[0], 0, e.n[1]], uOf(e.s), 0, uOf(e.s + e.len), 1, WHITE);
        if (hero && up && n4) for (let j = 0; j < n4; j++) { const m = (j + 0.5) * bw, hw = 0.62; if (m - hw < e.s + 0.5 || m + hw > e.s + e.len - 0.5) continue; const Y1 = top + 0.42, Y2 = Y1 + 1.95, o1 = -0.1, o2 = -0.95, zc = [0.62, 0.67, 0.74], zn = at('zn'), nn = [e.n[0], 0, e.n[1]], a = 74 / 256, b2 = 182 / 256; rf.quad(pt(e, m - hw, o1, Y1), pt(e, m + hw, o1, Y1), pt(e, m + hw, o1, Y2), pt(e, m - hw, o1, Y2), nn, uOf((j + a) * bw), 0.12, uOf((j + b2) * bw), 0.77, WHITE); for (const s of [-1, 1]) zn.quad(pt(e, m + s * hw, o1, Y1), pt(e, m + s * hw, o2, Y1), pt(e, m + s * hw, o2, Y2), pt(e, m + s * hw, o1, Y2), [e.d[0] * s, 0, e.d[1] * s], 0, 0, 0.25, 0.5, zc); zn.quad(pt(e, m - hw - 0.08, 0.02, Y2), pt(e, m, 0.02, Y2 + 0.42), pt(e, m, o2 - 0.2, Y2 + 0.42), pt(e, m - hw - 0.08, o2 - 0.2, Y2), [-e.d[0] * 0.5, 0.86, -e.d[1] * 0.5], 0, 0, 0.2, 0.3, zc); zn.quad(pt(e, m + hw + 0.08, 0.02, Y2), pt(e, m, 0.02, Y2 + 0.42), pt(e, m, o2 - 0.2, Y2 + 0.42), pt(e, m + hw + 0.08, o2 - 0.2, Y2), [e.d[0] * 0.5, 0.86, e.d[1] * 0.5], 0, 0, 0.2, 0.3, zc); at('st').tri(pt(e, m - hw - 0.06, 0.01, Y2), pt(e, m + hw + 0.06, 0.01, Y2), pt(e, m, 0.01, Y2 + 0.4), nn, [0, 0], [0.3, 0], [0.15, 0.1], [0.94, 0.92, 0.86]); }
      }
    }
    cap(at('zn'), lift || outer, holes, h, UP, mans ? [0.5, 0.55, 0.61] : [0.56, 0.55, 0.53], 4); if (!low) cap(at('st'), outer, holes, base, DOWN, [0.7, 0.68, 0.64], 4);
    if (b.ghost) return; const pl = at('pl'), rl = lift || outer;
    // chimney walls: a long stack over each wall shared with a neighbour, a row of clay pots on top
    const stack = (x, z, ux, uz, L, H, y) => { const q = 0.78 + r() * 0.16; pl.box(x, y - 0.4, z, ux, uz, L, H + 0.4, 0.52, [q, q * 0.93, q * 0.82]); pl.box(x, y + H, z, ux, uz, L + 0.14, 0.1, 0.62, [q * 0.8, q * 0.78, q * 0.74]); for (let k = 0, n = Math.round(L / 0.42); k < n; k++) { const o = (k - (n - 1) / 2) * 0.4, u = hue(k + L * 10); pl.box(x + ux * o, y + H + 0.1, z + uz * o, ux, uz, 0.18, 0.3 + u * 0.16, 0.18, u < 0.8 ? [0.72, 0.38, 0.25] : [0.5, 0.5, 0.52]); } };
    if (mans) { let q = 0; for (let i = 0; i < outer.length && q < 3; i++) { if (!(hideOf[i] > 3)) continue; const A = rl[i], Z = rl[(i + 1) % rl.length], dx = Z[0] - A[0], dz = Z[1] - A[1], l = Math.hypot(dx, dz); if (l < 5) continue; const L = Math.min(l * 0.55, 2 + r() * 3), t2 = 0.3 + r() * 0.35; q++; stack(A[0] + dx * t2, A[1] + dz * t2, dx / l, dz / l, L, 1.3 + r() * 1.2, h); } if (!q && lift) { const i = Math.floor(r() * lift.length), A = lift[i], Z = lift[(i + 1) % lift.length], dx = Z[0] - A[0], dz = Z[1] - A[1], l = Math.hypot(dx, dz); if (l > 3.5) { const ux = dx / l, uz = dz / l, px = A[0] + dx * 0.4 - sg * uz * 1.5, pz = A[1] + dz * 0.4 + sg * ux * 1.5; if (inside(px, pz, lift)) stack(px, pz, ux, uz, 1.3 + r(), 1 + r() * 0.9, h); } } }
    else if (!lift) { let x = 0, z = 0; for (const p of outer) { x += p[0] / outer.length; z += p[1] / outer.length; } if (inside(x, z, outer) && !holes.some(q => inside(x, z, q)) && Math.abs(area(outer)) > 120) { const d = fronts(outer, sg)[0]; const u = d ? d.e[0].d : [1, 0]; pl.box(x, h, z, u[0], u[1], 4.5, 2.6, 3.2, [0.7, 0.7, 0.68]); pl.box(x + u[0] * 4.2, h, z + u[1] * 4.2, u[0], u[1], 1.8, 1.2, 1.4, [0.62, 0.64, 0.66]); } for (const f of fronts(outer, sg)) for (const e of f.e) if (e.len > 1) { at('st').quad(pt(e, e.s, 0, h), pt(e, e.s + e.len, 0, h), pt(e, e.s + e.len, 0, h + 0.7), pt(e, e.s, 0, h + 0.7), [e.n[0], 0, e.n[1]], 0, 0, e.len / 4, 0.17, col); at('st').quad(pt(e, e.s, -0.2, h), pt(e, e.s + e.len, -0.2, h), pt(e, e.s + e.len, -0.2, h + 0.7), pt(e, e.s, -0.2, h + 0.7), [-e.n[0], 0, -e.n[1]], 0, 0, e.len / 4, 0.17, col); } }
  }

  const NOCAST = { plaque: 1, rail: 1, rails: 1, shop: 1, sign: 1, lampS: 1 }, BIG = { s0: 1, s1: 1, k0: 1, p0: 1, w0: 1, w1: 1, gA: 1, gB: 1, gC: 1, gD: 1, st: 1, pl: 1, rf: 1, zn: 1, awn: 1 };        // (BIG: also drawn in the wide shadow map, layer 1)
  // a cell of the map: step(ms) works for so long and answers true when group is ready
  return function startCell(cell, seed, lvl) {
    const C = new Map(), r = rng(seed), spots = lvl > 1 && env.free ? [] : null, J = { group: null, lvl, i: 0 };
    J.step = (ms = 1e9) => {
      const t0 = performance.now(); while (J.i < cell.length) { building(cell[J.i++], C, r, lvl, spots); if (performance.now() - t0 > ms) return false; }
      if (!J.group) { J.parts = [...C]; J.group = new THREE.Group(); }
      while (J.parts.length) { const [k, buf] = J.parts.pop(), m = buf.mesh(M[k], !NOCAST[k]); if (m) { if (BIG[k]) m.layers.enable(1); J.group.add(m); } if (performance.now() - t0 > ms && J.parts.length) return false; }
      if (spots && spots.length) { const by = new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s3 = new THREE.Vector3(); for (const s of spots) { let l = by.get(s[0]); if (!l) by.set(s[0], l = []); l.push(s); } for (const [k, l] of by) for (const part of env.props[k] || []) { const im = new THREE.InstancedMesh(part.geo, part.mat, l.length); l.forEach((s, i) => im.setMatrixAt(i, m4.compose(v.set(s[1], 0.15, s[2]), q.setFromAxisAngle(Y, s[3]), s3.setScalar(s[4])))); im.userData.shared = true; im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); J.group.add(im); } }
      return true;
    };
    return J;
  };
}
