// The ground of the town, without three.js: what the page needs to know about it (groundIndex) and its geometry (groundMeshes, made in a worker).
import { rng } from './tex.js';
import { KERB, ring, area, segIndex, pointIndex, segDist, Buf, Pen, WHITE, UP } from './geo.js';
import { GLAY } from './layers.js';

const GM = { asphalt: { l: GLAY.asphalt }, cobble: { l: GLAY.cobble }, paving: { l: GLAY.paving }, kerb: { l: GLAY.kerb }, grass: { l: GLAY.grass, r: 235 }, quay: { l: GLAY.st }, paint: { l: GLAY.flat, r: 150 }, water: { l: 0 } }, TILE = { asphalt: 2.1, paving: 1.8 }, CS = 300;
class Tiles {
  constructor() { this.m = new Map(); }
  get(mat, x, z) { const w = mat === 'water' ? 'w' : 'g', k = Math.floor(x / CS) + '|' + Math.floor(z / CS); let t = this.m.get(k); if (!t) this.m.set(k, t = { g: new Buf(2048), w: new Buf(64), pens: {} }); return t.pens[mat] || (t.pens[mat] = new Pen(t[w], GM[mat])); }
  out() { return [...this.m.values()].map(t => ({ g: t.g.out(), w: t.w.out() })); }
}

/* blocks: the pavements { r, h, x0, x1, z0, z1 }   segs: the axes of the streets [ax, az, bx, bz, half width, street, name, class]
   waters: rivers and basins, which stop the wheels   rIn, rOut: the paved ring of the Étoile */
const box = r => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of r) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; } return { x0, x1, z0, z1 }; };
export function groundIndex(D) {
  const jr = D.r.filter(x => x.j && Math.hypot(x.p[0], x.p[1]) < 160); let rIn = 46, rOut = 90;        // the Étoile itself; other roundabouts of the map are ordinary streets here
  if (jr.length) { let a = 1e9, b = 0; for (const x of jr) for (let i = 0; i < x.p.length; i += 2) { const d = Math.hypot(x.p[i], x.p[i + 1]); a = Math.min(a, d - x.w / 2); b = Math.max(b, d + x.w / 2); } rIn = a - 3; rOut = b + 1.5; }
  const blocks = D.s.map(s => { const r = ring(s.p); return { r, h: (s.o || []).map(ring), ...box(r) }; }), waters = (D.w || []).map(w => { const r = ring(w.p); return { r, ...box(r), water: true }; }), segs = [];
  D.r.forEach((rd, ri) => { if (rd.c < 4) for (let i = 0; i + 3 < rd.p.length; i += 2) segs.push([rd.p[i], rd.p[i + 1], rd.p[i + 2], rd.p[i + 3], rd.w / 2, ri, rd.n, rd.c]); });
  return { blocks, segs, rIn, rOut, segNear: segIndex(segs, 80, 26), crossNear: pointIndex(D.x, 4), waters };
}
// the walls: every real building that stands on the ground, but for the Arc (which one rides through)
export const isArc = b => b.k === 1 && Math.hypot(b.p[0], b.p[1]) < 45;
export const walls = D => D.b.filter(b => !isArc(b) && (b.m || 0) < 2.5).map(b => { const r = ring(b.p); return { r, ...box(r) }; });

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

export function groundMeshes(D, idx) {
  const S = D.R + 900, wet = D.w || [], deep = wet.filter(w => w.d), DEPTH = -3.4, { rIn, rOut, segNear, crossNear } = idx, sheet = new Buf(4096), GC = new Tiles();
  // the road bed: one sheet of asphalt under the whole map, with the river cut out of it (its water lies lower, between quay walls)
  new Pen(sheet, GM.asphalt).cap([[-S, S], [S, S], [S, -S], [-S, -S]], deep.map(w => ring(w.p)), 0, UP, WHITE, TILE.asphalt);
  // the roundabout of the Étoile is paved with granite setts
  const cob = new Pen(sheet, GM.cobble), N = 96; for (let i = 0; i < N; i++) { const a0 = i / N * 6.2832, a1 = (i + 1) / N * 6.2832, P = (rad, a) => [Math.cos(a) * rad, 0.012, Math.sin(a) * rad], p0 = P(rIn, a0), p1 = P(rIn, a1), p2 = P(rOut, a1), p3 = P(rOut, a0), uv = p => [p[0] / 2, p[2] / 2]; cob.tri(p0, p1, p2, UP, uv(p0), uv(p1), uv(p2), WHITE); cob.tri(p0, p2, p3, UP, uv(p0), uv(p2), uv(p3), WHITE); }
  // pavements with granite kerbs
  for (const s of D.s) {
    const outer = ring(s.p), holes = (s.o || []).map(ring); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of outer) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const pav = GC.get('paving', (x0 + x1) / 2, (z0 + z1) / 2), kerb = GC.get('kerb', (x0 + x1) / 2, (z0 + z1) / 2); pav.cap(outer, holes, KERB, UP, WHITE, TILE.paving);
    [[outer, Math.sign(area(outer)) || 1]].concat(holes.map(h => [h, -(Math.sign(area(h)) || 1)])).forEach(([rg, sg]) => {
      let s0 = 0; for (let i = 0; i < rg.length; i++) {
        const a = rg[i], b = rg[(i + 1) % rg.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 0.02) continue; const n = [sg * dz / l, -sg * dx / l], W = 0.28;
        if (Math.max(Math.abs(a[0]), Math.abs(a[1]), Math.abs(b[0]), Math.abs(b[1])) > D.R + 58) { s0 += l; continue; }
        kerb.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], KERB + 0.004, b[1]], [a[0], KERB + 0.004, a[1]], [n[0], 0, n[1]], s0, 0, s0 + l, 0.4, WHITE);
        kerb.quad([a[0], KERB + 0.004, a[1]], [b[0], KERB + 0.004, b[1]], [b[0] - n[0] * W, KERB + 0.004, b[1] - n[1] * W], [a[0] - n[0] * W, KERB + 0.004, a[1] - n[1] * W], UP, s0, 0, s0 + l, 1, WHITE); s0 += l;
      }
    });
  }
  for (const f of D.g) { const r0 = ring(f); GC.get('grass', r0[0][0], r0[0][1]).cap(r0, [], KERB + 0.02, UP, WHITE, 2); }
  // water. The river: its surface a few metres down, a stone wall from the water up to a parapet. A pond or a basin: level with the ground, a stone rim.
  for (const w of wet) {
    const outer = ring(w.p), holes = (w.o || []).map(ring), y = w.d ? DEPTH : KERB + 0.05, sg0 = Math.sign(area(outer)) || 1; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of outer) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    GC.get('water', outer[0][0], outer[0][1]).cap(outer, holes, y, UP, WHITE, 6);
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
  const r = rng(9), Y = 0.022;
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
  return { sheet: sheet.out(), tiles: GC.out() };
}
