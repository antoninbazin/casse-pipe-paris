// Turns the OpenStreetMap extract (metres, x east / z south) into meshes.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './tex.js';

const KERB = 0.15;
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

// growing triangle soup with position / normal / uv / colour
class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  tri(a, b, c, n, ua, ub, uc, col) {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2];
    if ((ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2] < 0) { const t = b; b = c; c = t; const s = ub; ub = uc; uc = s; }
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); this.u.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
    for (let i = 0; i < 3; i++) { this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]); }
  }
  // a, b along the bottom, c above b, d above a
  quad(a, b, c, d, n, u0, v0, u1, v1, col) { this.tri(a, b, c, n, [u0, v0], [u1, v0], [u1, v1], col); this.tri(a, c, d, n, [u0, v0], [u1, v1], [u0, v1], col); }
  mesh(mat, o = {}) {
    if (!this.p.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = o.cast !== false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); return m;
  }
  // box standing on y0, long side along the unit vector (ux, uz)
  box(cx, y0, cz, ux, uz, L, H, Wd, col) {
    const vx = -uz, vz = ux, P = (a, b, y) => [cx + ux * a * L / 2 + vx * b * Wd / 2, y, cz + uz * a * L / 2 + vz * b * Wd / 2], y1 = y0 + H;
    this.quad(P(-1, -1, y0), P(1, -1, y0), P(1, -1, y1), P(-1, -1, y1), [-vx, 0, -vz], 0, 0, L / 2, H / 2, col); this.quad(P(-1, 1, y0), P(1, 1, y0), P(1, 1, y1), P(-1, 1, y1), [vx, 0, vz], 0, 0, L / 2, H / 2, col);
    this.quad(P(-1, -1, y0), P(-1, 1, y0), P(-1, 1, y1), P(-1, -1, y1), [-ux, 0, -uz], 0, 0, Wd / 2, H / 2, col); this.quad(P(1, -1, y0), P(1, 1, y0), P(1, 1, y1), P(1, -1, y1), [ux, 0, uz], 0, 0, Wd / 2, H / 2, col);
    this.quad(P(-1, -1, y1), P(1, -1, y1), P(1, 1, y1), P(-1, 1, y1), [0, 1, 0], 0, 0, L / 2, Wd / 2, col);
  }
}
const CS = 150;
export class Chunks {
  constructor() { this.m = new Map(); }
  get(mat, x, z) { const k = mat + '|' + Math.floor(x / CS) + '|' + Math.floor(z / CS); let b = this.m.get(k); if (!b) { b = new Buf(); b.mat = mat; this.m.set(k, b); } return b; }
  into(group, M, noCast = {}) { for (const b of this.m.values()) { const m = b.mesh(M[b.mat], { cast: !noCast[b.mat] }); if (m) group.add(m); } return group; }
}
const WHITE = [1, 1, 1], UP = [0, 1, 0], DOWN = [0, -1, 0];
function cap(buf, outer, holes, y, n, col, tile) {
  const v2 = r => r.map(p => new THREE.Vector2(p[0], p[1])), all = outer.concat(...holes), faces = THREE.ShapeUtils.triangulateShape(v2(outer), holes.map(v2));
  for (const f of faces) { const a = all[f[0]], b = all[f[1]], c = all[f[2]]; buf.tri([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], n, [a[0] / tile, a[1] / tile], [b[0] / tile, b[1] / tile], [c[0] / tile, c[1] / tile], col); }
}
// a believable skyline beyond the mapped square, so avenues do not end in emptiness
export function backdrop(D) {
  const out = [], r = rng(77), E = D.R + 62, CELL = 78, segs = [];
  const edge = D.R - 120; for (const rd of D.r) if (rd.c < 3) for (let i = 0; i + 3 < rd.p.length; i += 2) if (Math.max(Math.abs(rd.p[i]), Math.abs(rd.p[i + 1]), Math.abs(rd.p[i + 2]), Math.abs(rd.p[i + 3])) > edge) segs.push([rd.p[i], rd.p[i + 1], rd.p[i + 2], rd.p[i + 3], rd.w]);
  for (const rd of D.r) if (rd.c === 1 && !rd.j) for (const end of [0, rd.p.length - 2]) {                 // prolong the avenues that leave the square
    const x = rd.p[end], z = rd.p[end + 1], k = end ? end - 2 : 2, dx = x - rd.p[k], dz = z - rd.p[k + 1], l = Math.hypot(dx, dz);
    if (l > 1 && Math.max(Math.abs(x), Math.abs(z)) > D.R - 30) segs.push([x, z, x + dx / l * 700, z + dz / l * 700, rd.w + 8]);
  }
  const near = segIndex(segs, 120, 70);
  for (let cx = -E - CELL * 3; cx < E + CELL * 3; cx += CELL) for (let cz = -E - CELL * 3; cz < E + CELL * 3; cz += CELL) {
    const x0 = cx + 8, x1 = cx + CELL - 8, z0 = cz + 8, z1 = cz + CELL - 8; if (x0 < E && x1 > -E && z0 < E && z1 > -E) continue;
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; if (near.at(mx, mz).some(s => segDist(mx, mz, s[0], s[1], s[2], s[3]) < s[4] / 2 + 46)) continue;
    out.push({ p: [x0, z0, x1, z0, x1, z1, x0, z1], h: 19 + Math.round(r() * 3) * 3.1, ghost: true });
  }
  return out;
}

export function buildGround(D, M) {
  const g = new THREE.Group(), S = D.R + 900, add = m => { if (m) g.add(m); return m; }, wet = D.w || [], deep = wet.filter(w => w.d), DEPTH = -3.4;
  // the road bed: one sheet of asphalt under the whole map, with the river cut out of it (its water lies lower, between quay walls)
  const road = new Buf(); cap(road, [[-S, S], [S, S], [S, -S], [-S, -S]], deep.map(w => ring(w.p)), 0, UP, WHITE, M.tile.asphalt); { const m = add(road.mesh(M.asphalt, { cast: false })); if (m) m.userData.always = true; }
  // the roundabout of the Étoile is paved with granite setts
  const jr = D.r.filter(x => x.j && Math.hypot(x.p[0], x.p[1]) < 160); let rIn = 46, rOut = 90;        // the Étoile itself; other roundabouts of the map are ordinary streets here
  if (jr.length) { let a = 1e9, b = 0; for (const x of jr) for (let i = 0; i < x.p.length; i += 2) { const d = Math.hypot(x.p[i], x.p[i + 1]); a = Math.min(a, d - x.w / 2); b = Math.max(b, d + x.w / 2); } rIn = a - 3; rOut = b + 1.5; }
  const cob = new Buf(), N = 96; for (let i = 0; i < N; i++) { const a0 = i / N * 6.2832, a1 = (i + 1) / N * 6.2832, P = (rad, a) => [Math.cos(a) * rad, 0.012, Math.sin(a) * rad], p0 = P(rIn, a0), p1 = P(rIn, a1), p2 = P(rOut, a1), p3 = P(rOut, a0), uv = p => [p[0] / 2, p[2] / 2]; cob.tri(p0, p1, p2, UP, uv(p0), uv(p1), uv(p2), WHITE); cob.tri(p0, p2, p3, UP, uv(p0), uv(p2), uv(p3), WHITE); }
  add(cob.mesh(M.cobble, { cast: false }));
  // pavements with granite kerbs
  const GC = new Chunks(), blocks = [];
  for (const s of D.s) {
    const outer = ring(s.p), holes = (s.o || []).map(ring); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of outer) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    blocks.push({ r: outer, h: holes, x0, x1, z0, z1 }); const pav = GC.get('paving', (x0 + x1) / 2, (z0 + z1) / 2), kerb = GC.get('kerb', (x0 + x1) / 2, (z0 + z1) / 2); cap(pav, outer, holes, KERB, UP, WHITE, M.tile.paving);
    [[outer, Math.sign(area(outer)) || 1]].concat(holes.map(h => [h, -(Math.sign(area(h)) || 1)])).forEach(([rg, sg]) => {
      let s0 = 0; for (let i = 0; i < rg.length; i++) {
        const a = rg[i], b = rg[(i + 1) % rg.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.02) continue; const n = [sg * dz / l, -sg * dx / l], W = 0.28;
        if (Math.max(Math.abs(a[0]), Math.abs(a[1]), Math.abs(b[0]), Math.abs(b[1])) > D.R + 58) { s0 += l; continue; }
        kerb.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], KERB + 0.004, b[1]], [a[0], KERB + 0.004, a[1]], [n[0], 0, n[1]], s0, 0, s0 + l, 0.4, WHITE);
        kerb.quad([a[0], KERB + 0.004, a[1]], [b[0], KERB + 0.004, b[1]], [b[0] - n[0] * W, KERB + 0.004, b[1] - n[1] * W], [a[0] - n[0] * W, KERB + 0.004, a[1] - n[1] * W], UP, s0, 0, s0 + l, 1, WHITE); s0 += l;
      }
    });
  }
  for (const f of D.g) { const r0 = ring(f); cap(GC.get('grass', r0[0][0], r0[0][1]), r0, [], KERB + 0.02, UP, WHITE, 2); }
  // water. The river: its surface a few metres down, a stone wall from the water up to a parapet. A pond or a basin: level with the ground, a stone rim.
  const waters = [];
  for (const w of wet) {
    const outer = ring(w.p), holes = (w.o || []).map(ring), y = w.d ? DEPTH : KERB + 0.05, sg0 = Math.sign(area(outer)) || 1; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of outer) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    waters.push({ r: outer, x0, x1, z0, z1, water: true }); cap(GC.get('water', outer[0][0], outer[0][1]), outer, holes, y, UP, WHITE, 6);
    const top = w.d ? 0.95 : KERB + 0.42, T = w.d ? 0.42 : 0.3;
    [[outer, sg0]].concat(holes.map(h => [h, -(Math.sign(area(h)) || 1)])).forEach(([rg, sg]) => {
      let s0 = 0; for (let i = 0; i < rg.length; i++) {
        const a = rg[i], b = rg[(i + 1) % rg.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.05) continue; const nx = sg * dz / l, nz = -sg * dx / l;      // (nx, nz): from the water towards the land
        if (Math.max(Math.abs(a[0]), Math.abs(a[1]), Math.abs(b[0]), Math.abs(b[1])) > D.R + 58) { s0 += l; continue; }
        const st = GC.get('quay', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), A = [a[0], y - 0.3, a[1]], B = [b[0], y - 0.3, b[1]], A1 = [a[0], top, a[1]], B1 = [b[0], top, b[1]], Ao = [a[0] + nx * T, top, a[1] + nz * T], Bo = [b[0] + nx * T, top, b[1] + nz * T];
        st.quad(A, B, B1, A1, [-nx, 0, -nz], s0 / 3, (y - 0.3) / 3, (s0 + l) / 3, top / 3, WHITE); st.quad(A1, B1, Bo, Ao, UP, s0 / 3, 0, (s0 + l) / 3, T / 3, WHITE);
        st.quad([a[0] + nx * T, 0, a[1] + nz * T], [b[0] + nx * T, 0, b[1] + nz * T], Bo, Ao, [nx, 0, nz], s0 / 3, 0, (s0 + l) / 3, top / 3, WHITE); s0 += l;
      }
    });
  }
  // paint: lane dashes on the avenues, zebra crossings
  const segs = [], r = rng(9), Y = 0.022;
  D.r.forEach((rd, ri) => { if (rd.c < 4) for (let i = 0; i + 3 < rd.p.length; i += 2) segs.push([rd.p[i], rd.p[i + 1], rd.p[i + 2], rd.p[i + 3], rd.w / 2, ri, rd.n, rd.c]); });
  const segNear = segIndex(segs, 80, 26), crossNear = pointIndex(D.x, 4);
  const bar = (x, z, dx, dz, len, wid) => { const hx = dx * len / 2, hz = dz * len / 2, px = -dz * wid / 2, pz = dx * wid / 2, t = 0.82 + r() * 0.16, c = [t, t, t * 0.97]; GC.get('paint', x, z).quad([x - hx - px, Y, z - hz - pz], [x + hx - px, Y, z + hz - pz], [x + hx + px, Y, z + hz + pz], [x - hx + px, Y, z - hz + pz], UP, 0, 0, 1, 1, c); };
  const lim = D.R + 55;
  D.r.forEach((rd, ri) => {
    if (rd.c !== 1 || rd.j || rd.l < 2) return; const lanes = rd.l, lw = Math.min(3.3, (rd.w - 4.2) / lanes); let s = 0;
    for (let i = 0; i + 3 < rd.p.length; i += 2) {
      const ax = rd.p[i], az = rd.p[i + 1], bx = rd.p[i + 2], bz = rd.p[i + 3], l = Math.hypot(bx - ax, bz - az); if (l < 0.1) continue; const dx = (bx - ax) / l, dz = (bz - az) / l;
      for (let d = 9 - (s % 9); d < l; d += 9) {
        const cx = ax + dx * d, cz = az + dz * d; if (Math.abs(cx) > lim || Math.abs(cz) > lim || Math.hypot(cx, cz) < rOut + 4) continue;
        if (segNear.at(cx, cz).some(q => q[5] !== ri && q[6] !== rd.n && q[7] < 3 && segDist(cx, cz, q[0], q[1], q[2], q[3]) < q[4] + 2.5)) continue;
        if (crossNear.near(cx, cz, 6)) continue;
        if (rd.w > 11) for (const sd of [-1, 1]) { const o = sd * (rd.w / 2 - 2.15); bar(cx - dz * o, cz + dx * o, dx, dz, 4.5, 0.11); }
        for (let k = 1; k < lanes; k++) { const o = (k - lanes / 2) * lw, solidLine = !rd.o && k * 2 === lanes; bar(cx - dz * o, cz + dx * o, dx, dz, solidLine ? 9.05 : 3, solidLine ? 0.2 : 0.14); }
      }
      s += l;
    }
  });
  for (let k = 0; k < D.x.length; k += 4) { const x = D.x[k], z = D.x[k + 1], a = D.x[k + 2], w = D.x[k + 3] - 0.5, dx = Math.sin(a), dz = Math.cos(a), n = Math.floor(w); if (Math.abs(x) > lim || Math.abs(z) > lim) continue; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * (w / n); bar(x - dz * o, z + dx * o, dx, dz, 3.6, 0.5); } }
  GC.into(g, M, { paving: 1, kerb: 1, paint: 1, grass: 1, water: 1 });
  return { group: g, blocks, segs, rOut, segNear, crossNear, waters };
}

// street lamps (real positions) and traffic lights (placed at the kerb of the road they belong to)
export function buildFurniture(D, M, segs, props = {}) {
  const g = new THREE.Group(), m = new THREE.Matrix4(), V = (x, y, z) => new THREE.Vector3(x, y, z), I = new THREE.Quaternion(), ONE = V(1, 1, 1);
  const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 6);
  const post = mergeGeometries([lathe([[0.2, 0], [0.2, 0.12], [0.13, 0.3], [0.1, 0.9], [0.075, 1.05], [0.06, 5.6], [0.085, 5.7], [0.03, 5.78]]), new THREE.TorusGeometry(0.2, 0.018, 4, 8).rotateX(Math.PI / 2).translate(0, 6.42, 0), new THREE.ConeGeometry(0.3, 0.26, 6).translate(0, 6.55, 0), new THREE.CylinderGeometry(0.018, 0.018, 0.7, 5).translate(0.19, 6.1, 0), new THREE.CylinderGeometry(0.018, 0.018, 0.7, 5).translate(-0.19, 6.1, 0), new THREE.SphereGeometry(0.05, 4, 3).translate(0, 6.72, 0)]);
  const glass = new THREE.CylinderGeometry(0.2, 0.12, 0.62, 8).translate(0, 6.1, 0), nl = D.l.length / 2;
  const posts = new THREE.InstancedMesh(post, M.iron, nl), lights = new THREE.InstancedMesh(glass, M.lantern, nl);
  for (let i = 0; i < nl; i++) { m.compose(V(D.l[i * 2], KERB, D.l[i * 2 + 1]), I, ONE); posts.setMatrixAt(i, m); lights.setMatrixAt(i, m); }
  posts.castShadow = true; posts.frustumCulled = lights.frustumCulled = false; g.add(posts, lights);
  // traffic lights
  const pole = mergeGeometries([new THREE.CylinderGeometry(0.055, 0.07, 3.1, 8).translate(0, 1.55, 0), new THREE.BoxGeometry(0.3, 0.9, 0.26).translate(0, 3.25, 0), new THREE.BoxGeometry(0.36, 0.05, 0.34).translate(0, 3.72, 0), new THREE.BoxGeometry(0.22, 0.3, 0.2).translate(0, 1.6, 0.02)]);
  const lamp = new THREE.CircleGeometry(0.085, 12).translate(0, 0, 0.135), sig = [], Yax = V(0, 1, 0), sgi = segIndex(segs, 80, 26), q = new THREE.Quaternion();
  // Small things by the thousand: one instanced mesh per 150 m cell, shown only around the camera (g.userData.lod: { m, x, z, r, R },
  // r metres when riding, R when standing still; main.js switches them on and off).
  const lod = []; g.userData.lod = lod;
  const inst = (geo, mat, list, cast, r = 130, R = 300) => { const by = new Map(); for (const p of list) { const k = Math.floor(p[0] / 150) + '|' + Math.floor(p[1] / 150); let l = by.get(k); if (!l) by.set(k, l = []); l.push(p); }
    for (const l of by.values()) { let cx = 0, cz = 0; for (const p of l) { cx += p[0] / l.length; cz += p[1] / l.length; } const im = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((p, i) => { q.setFromAxisAngle(Yax, p[2] || 0); m.compose(V(p[0], p[3] == null ? KERB : p[3], p[1]), q, ONE); im.setMatrixAt(i, m); }); im.castShadow = !!cast; im.receiveShadow = true; im.computeBoundingSphere(); im.visible = false; g.add(im); lod.push({ m: im, x: cx, z: cz, r, R }); } };
  for (let i = 0; i < D.f.length; i += 2) {
    const x = D.f[i], z = D.f[i + 1]; let best = null, bd = 6; for (const s of sgi.at(x, z)) { const d = segDist(x, z, s[0], s[1], s[2], s[3]); if (d < bd) { bd = d; best = s; } } if (!best) continue;
    const dx = best[2] - best[0], dz = best[3] - best[1], l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, rd = D.r[best[5]]; if (rd.j) continue;
    for (const dir of rd.o ? [1] : [1, -1]) sig.push([x - uz * dir * (best[4] + 0.45), z + ux * dir * (best[4] + 0.45), Math.atan2(-ux * dir, -uz * dir), (i / 2 + (dir > 0 ? 0 : 1)) % 3 === 0]);
  }
  inst(pole, M.iron, sig.map(s => [s[0], s[1], s[2]]), true, 240, 420); inst(lamp, M.red, sig.filter(s => s[3]).map(s => [s[0], s[1], s[2], KERB + 3.53]), false, 320, 520); inst(lamp, M.green, sig.filter(s => !s[3]).map(s => [s[0], s[1], s[2], KERB + 2.97]), false, 320, 520);
  // ---- small street furniture: bollards at the crossings, tree grates, benches, bins, Morris columns ----
  const near = (x, z, max) => { let best = null, bd = max; for (const s of sgi.at(x, z)) { if (s[7] > 2) continue; const d = segDist(x, z, s[0], s[1], s[2], s[3]); if (d < bd) { bd = d; best = s; } } return best && Math.atan2(best[2] - best[0], best[3] - best[1]); };
  // photographed props (Poly Haven): drawn per 75 m cell, and only the cells near the camera are shown
  const cells = (parts, list, scale, cast) => { const by = new Map(); for (const p of list) { const k = Math.floor(p[0] / 75) + '|' + Math.floor(p[1] / 75); if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
    for (const l of by.values()) { let cx = 0, cz = 0; for (const p of l) { cx += p[0] / l.length; cz += p[1] / l.length; } for (const part of parts) { const im = new THREE.InstancedMesh(part.geo, part.mat, l.length); l.forEach((p, i) => { q.setFromAxisAngle(Yax, p[2] || 0); m.compose(V(p[0], KERB, p[1]), q, V(scale, scale, scale)); im.setMatrixAt(i, m); }); im.castShadow = cast && !part.mat.transparent; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); lod.push({ m: im, x: cx, z: cz }); } } };
  if (props.lamp) { posts.visible = lights.visible = false; cells(props.lamp, Array.from({ length: nl }, (_, i) => [D.l[i * 2], D.l[i * 2 + 1], near(D.l[i * 2], D.l[i * 2 + 1], 25) || 0]), 1.55, true); }
  const bol = [], lim = D.R + 40; for (let k = 0; k < D.x.length; k += 4) { const x = D.x[k], z = D.x[k + 1], a = D.x[k + 2], w = D.x[k + 3] / 2 + 0.4, dx = Math.sin(a), dz = Math.cos(a); if (Math.abs(x) > lim || Math.abs(z) > lim) continue; for (const sd of [-1, 1]) for (const al of [-2.7, 2.7]) bol.push([x - dz * w * sd + dx * al, z + dx * w * sd + dz * al]); }
  inst(mergeGeometries([new THREE.CylinderGeometry(0.045, 0.052, 0.92, 5).translate(0, 0.46, 0), new THREE.SphereGeometry(0.068, 5, 3).translate(0, 0.96, 0)]), M.iron, bol, false);
  // a street tree (a street runs within 13 m) stands in an iron grate; the trees of the parks and of the woods stand in the grass
  const trees = [], benches = [], cols = []; for (let i = 0; i < D.t.length; i += 3) { const x = D.t[i], z = D.t[i + 1], a = near(x, z, 13); if (a == null) continue; trees.push([x, z, 0, KERB + 0.014]); if ((i / 3) % 6 === 2 || (i / 3) % 97 === 40) ((i / 3) % 97 === 40 ? cols : benches).push([x + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4, a + Math.PI / 2]); }
  inst(new THREE.CircleGeometry(0.95, 12).rotateX(-Math.PI / 2), M.grate, trees, false);
  if (props.bench) cells(props.bench, benches.filter((_, i) => i % 2 === 0), 1, true); else inst(mergeGeometries([new THREE.BoxGeometry(1.7, 0.05, 0.42).translate(0, 0.46, 0), new THREE.BoxGeometry(1.7, 0.36, 0.05).translate(0, 0.74, -0.2), new THREE.BoxGeometry(0.06, 0.46, 0.4).translate(-0.72, 0.23, 0), new THREE.BoxGeometry(0.06, 0.46, 0.4).translate(0.72, 0.23, 0)]), M.bench, benches, true);
  if (props.bin) cells(props.bin, Array.from({ length: Math.floor(nl / 3) }, (_, i) => [D.l[i * 6] + 0.6, D.l[i * 6 + 1] + 0.3, i * 1.7]), 0.9, false); else inst(new THREE.CylinderGeometry(0.2, 0.16, 0.72, 8).translate(0.55, 0.5, 0.25), M.bin, Array.from({ length: Math.floor(nl / 3) }, (_, i) => [D.l[i * 6], D.l[i * 6 + 1]]), false);
  inst(new THREE.CylinderGeometry(0.72, 0.72, 2.9, 16, 1, true).translate(0, 1.75, 0), M.poster, cols, true, 220, 380);
  inst(mergeGeometries([new THREE.CylinderGeometry(0.8, 0.86, 0.3, 16).translate(0, 0.15, 0), new THREE.CylinderGeometry(0.9, 0.8, 0.22, 16).translate(0, 3.3, 0), new THREE.SphereGeometry(0.82, 16, 6, 0, 6.2832, 0, 1.5708).scale(1, 0.75, 1).translate(0, 3.4, 0), new THREE.ConeGeometry(0.12, 0.5, 6).translate(0, 4.2, 0)]), M.bench, cols, true, 220, 380);
  return g;
}
