// Cars, vans and lorries (generic shapes, no brand). A model is a line of data in CARS (carskin.js): its outline, its wheels, its glass, its face.
// From that: one smooth shell cut out around the wheels, whose skin is a picture painted from four sides. Frame: +z forward, +y up, origin on
// the ground at the middle of the car.
import * as THREE from 'three/webgpu';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { ell, lathe } from './shape.js';
import { CARS, clamp, sm, outline, beltOf, planOf, layout, DECAL, decalAt, SW } from './carskin.js';
export { CARS };

// ---------- the shell ----------
function shell(S, q) {
  const line = outline(S), L0 = S.L / 2, top = q ? z => { const e = Math.min(0.11, L0 - Math.abs(z)); return e < 0.02 ? line(z) : (line(z - e) + line(z - e / 2) * 1.5 + line(z) * 2 + line(z + e / 2) * 1.5 + line(z + e)) / 7; } : line /* (sheet metal has no corners: the outline is rounded over a hand's breadth) */, belt = beltOf(S), plan = planOf(S), L2 = S.L / 2, R = S.wr + 0.05, zs = new Set(), add = z => zs.add(Math.round(clamp(z, -L2, L2) * 1000) / 1000), Y = layout(S);
  for (const d of q ? [0, 0.03, 0.08, 0.17, 0.3, 0.46, 0.65] : [0, 0.05, 0.17, 0.42]) { add(L2 - d); add(-L2 + d); } for (const z of S.ax) for (let k = 0; k <= (q ? 14 : 8); k++) add(z + R * 1.001 * Math.cos(k / (q ? 14 : 8) * Math.PI)); for (const p of [...S.hood, S.hdr, ...S.roof, S.rh, S.deck, ...S.tail]) if (p) { add(p[0]); if (q) { add(p[0] + 0.05); add(p[0] - 0.05); add(p[0] + 0.11); add(p[0] - 0.11); } } for (let z = -L2; z < L2; z += q ? 0.17 : 0.6) add(z);
  const Z = [...zs].sort((a, b) => b - a).filter((z, i, a) => !i || a[i - 1] - z > (q ? 0.03 : 0.06) || i === a.length - 1), rows = [];
  for (const z of Z) {
    const w = plan(z), dz = L2 - Math.abs(z), T = top(z), b = Math.min(belt(z), T - 0.03), nose = Math.max(0, 1 - dz / 0.24); let yb = S.gc + 0.1 * nose * nose; for (const a of S.ax) if (Math.abs(z - a) < R) yb = Math.max(yb, S.wr + Math.sqrt(R * R - (z - a) ** 2)); yb = Math.min(yb, b - 0.1); const gh = T - b, k = sm(clamp((gh - 0.05) / 0.22, 0, 1)), h = b - yb, r = Math.min(S.W / 2 * S.rw, w * 0.95), ro = S.rw > 0.85 ? 0.07 : 0.1, m = (a, c) => a + (c - a) * k;
    rows.push([[w * 0.94, yb], [w * 0.985, yb + h * 0.16], [w, yb + h * 0.5], [w * 0.988, yb + h * 0.84], [w * 0.955, b], [m(w * 0.9, w * 0.93), m(b + gh * 0.45, b + 0.02)], [m(w * 0.8, (w * 0.93 + r) / 2 + 0.014), m(b + gh * 0.72, b + gh * 0.5)], [m(w * 0.62, r), m(b + gh * 0.88, T - Math.min(ro, gh * 0.3))], [m(w * 0.42, r * 0.93), m(b + gh * 0.955, T - 0.026)], [m(w * 0.2, r * 0.6), T - 0.004], [0, T]].map(p => [p[0], p[1], z]));
  }
  // between the eleven points of a section, a curve
  if (q) for (let i = 0; i < rows.length; i++) { const r = rows[i], o = []; for (let j = 0; j + 1 < r.length; j++) { const a = r[Math.max(0, j - 1)], b = r[j], c = r[j + 1], d = j + 2 < r.length ? r[j + 2] : [-r[r.length - 2][0], r[r.length - 2][1], b[2]], f = (k, t) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); o.push(b); for (const t of j === 4 ? [] : [0.5]) o.push([f(0, t), f(1, t), b[2]]); } o.push(r[r.length - 1]); rows[i] = o; }
  const P = [], J = [], v = (p, s) => [p[0] * s, p[1], p[2]], tri = (a, b, c, j) => { P.push(...a, ...b, ...c); J.push(j); }, quad = (a, b, c, d, j) => { tri(a, b, c, j); tri(a, c, d, j); };
  for (const s of [1, -1]) for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) { const a = v(rows[i][j], s), b = v(rows[i][j + 1], s), c = v(rows[i + 1][j + 1], s), d = v(rows[i + 1][j], s); if (s > 0) quad(a, d, c, b, j); else quad(a, b, c, d, j); }
  for (const [i, f] of [[0, 1], [rows.length - 1, -1]]) for (let j = 0; j + 1 < rows[i].length; j++) { const a = v(rows[i][j], 1), b = v(rows[i][j + 1], 1), c = v(rows[i][j + 1], -1), d = v(rows[i][j], -1); if (f > 0) quad(a, b, c, d, -1); else quad(a, d, c, b, -1); }
  const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); let g = toCreasedNormals(g0, q ? 0.8 : 0.7);
  return glaze(S, Y, g, J, q ? 8 : 4, q ? 13 : 7);
}
/* The skin of the shell. Around the cabin the picture is chosen by the place on the section (flank below the gutter, top above it), not face by face, and
   the windscreen and the rear window are cut out of the mesh along the very line where their picture is painted: the edge of the glass is one clean line. */
function glaze(S, Y, g, J, jBelt, jRoof) {
  const pos = g.attributes.position.array, nor = g.attributes.normal.array, W2 = S.W / 2, hw = W2 * S.rw, cowl = S.hood[S.hood.length - 1], plan = planOf(S), P = [], N = [], U = [], panes = [], steep = (a, b) => Math.abs(a[1] - b[1]) / Math.hypot(a[0] - b[0], a[1] - b[1]);
  // a pane: between two heights of z, with its half-width along z ('top') or along y ('front', 'rear')
  const pane = (z0, z1, k, ax, a, b) => panes.push({ z0, z1, k, w: (y, z) => { const v = ax ? y : z; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]); } });
  if (S.hdr) { const h = S.hdr; if (cowl[0] - h[0] < 0.75 && steep(cowl, h) > 0.7) pane(h[0], cowl[0], 'front', 1, [cowl[1] - 0.02, W2 * 0.92], [h[1] + 0.02, hw * 0.97]); else pane(h[0], cowl[0], 'top', 0, [cowl[0], plan(cowl[0]) * 0.886], [h[0] + 0.05, hw * 0.958]); }
  if (S.rh && !S.box) { const h = S.rh, d = S.deck; if (!(S.tail.length > 1 && S.hdr) && steep(h, d) > 0.6) pane(d[0], h[0], 'rear', 1, [d[1], W2 * 0.86], [h[1] - 0.03, hw * 0.95]); else pane(d[0], h[0], 'top', 0, [d[0] + 0.02, plan(d[0]) * 0.87], [h[0] - 0.03, hw * 0.91]); }
  const cab = S.hdr && S.rh ? [S.box ? S.rh[0] : S.deck[0], cowl[0]] : null, put = (vs, k) => { for (let i = 1; i + 1 < vs.length; i++) for (const o of [vs[0], vs[i], vs[i + 1]]) { const q = k === 'side' ? Y.side(o[2], o[1]) : k === 'top' ? Y.top(o[2], o[0]) : k === 'front' ? Y.front(o[0], o[1]) : Y.rear(o[0], o[1]), l = Math.hypot(o[3], o[4], o[5]) || 1; P.push(o[0], o[1], o[2]); N.push(o[3] / l, o[4] / l, o[5] / l); U.push(q[0], 1 - q[1]); } };
  for (let t = 0; t < J.length; t++) { const vs = [0, 1, 2].map(k => { const i = t * 9 + k * 3; return [pos[i], pos[i + 1], pos[i + 2], nor[i], nor[i + 1], nor[i + 2]]; }), z = (vs[0][2] + vs[1][2] + vs[2][2]) / 3, j = J[t];
    if (!cab || j < jBelt || z < cab[0] || z > cab[1]) { put(vs, faceOf(S, vs)); continue; }
    const out = j < jRoof ? 'side' : 'top', p = panes.find(q => z > q.z0 && z < q.z1); if (!p) { put(vs, out); continue; }
    const d = vs.map(o => p.w(o[1], o[2]) - Math.abs(o[0])), A = [], B = []; for (let k = 0; k < 3; k++) { const a = vs[k], b = vs[(k + 1) % 3], da = d[k], db = d[(k + 1) % 3]; (da >= 0 ? A : B).push(a); if (da * db < 0) { const u = da / (da - db), m = a.map((v, i) => v + (b[i] - v) * u); A.push(m); B.push(m); } }
    if (A.length > 2) put(A, p.k); if (B.length > 2) put(B, out); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return o;
}
// which of the four pictures a triangle reads, from the way it faces
function faceOf(S, [a, b, c]) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const z = (a[2] + b[2] + c[2]) / 3; return Math.abs(nz) > 0.72 && Math.abs(nz) > Math.abs(ny) && (S.L / 2 - Math.abs(z) < 1.05 || S.rw > 0.85) ? (nz > 0 ? 'front' : 'rear') : ny > 0.6 ? 'top' : Math.abs(nx) > 0.34 || ny < 0.2 ? 'side' : 'top'; }
function faceUv(S, Y, pos, nor, i) {
  const at = k => ({ x: pos.getX(k), y: pos.getY(k), z: pos.getZ(k) }), a = at(i), b = at(i + 1), c = at(i + 2), out = [], k = faceOf(S, [a, b, c].map(p => [p.x, p.y, p.z]));
  for (const p of [a, b, c]) { const q = k === 'side' ? Y.side(p.z, p.y) : k === 'top' ? Y.top(p.z, p.x) : k === 'front' ? Y.front(p.x, p.y) : Y.rear(p.x, p.y); out.push(q[0], 1 - q[1]); } return out;
}
const planar = (S, Y, geo) => { const g = geo.index ? geo.toNonIndexed() : geo, U = []; for (let i = 0; i < g.attributes.position.count; i += 3) U.push(...faceUv(S, Y, g.attributes.position, null, i)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g; };
const plain = (Y, geo, name) => { const g = geo.index ? geo.toNonIndexed() : geo, [x, y] = Y.sw(SW[name]), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, x, 1 - y); return g; };

const plan0 = (S, z) => planOf(S)(z);
/* VM: shared materials (tyre and dark parts, rims, shadow, blue lights). Returns a group of plain meshes, one per part; traffic.js merges them. */
export function buildCar(S, VM, q = 1, skin = 0) {
  const g = new THREE.Group(), Y = layout(S), parts = [shell(S, q)], mesh = (geo, mat) => { const o = new THREE.Mesh(geo, mat); g.add(o); return o; }, bx = (w, h, d, x, y, z, name, rx = 0) => { const b = new THREE.BoxGeometry(w, h, d); if (rx) b.rotateX(rx); parts.push(plain(Y, b.translate(x, y, z), name)); }, W2 = S.W / 2, L2 = S.L / 2, belt = beltOf(S), cowl = S.hood[S.hood.length - 1];
  if (S.box) { const [z0, z1, y0, y1] = S.box; parts.push(planar(S, Y, new THREE.BoxGeometry(S.W, y1 - y0, z0 - z1).translate(0, (y0 + y1) / 2, (z0 + z1) / 2))); }
  // mirrors, rails, wipers, wing, seats
  const mz = (S.hdr ? cowl[0] - 0.24 : cowl[0] - 0.02), my = belt(mz) + 0.08, big = S.L > 5.6; for (const s of [-1, 1]) { if (big) { bx(0.06, 0.42, 0.16, s * (W2 + 0.16), my + 0.45, L2 - 0.25, 'trim'); bx(0.2, 0.03, 0.03, s * (W2 + 0.05), my + 0.66, L2 - 0.27, 'trim'); } else { parts.push(plain(Y, ell(0.1, 0.062, 0.07, q ? 8 : 6).translate(s * (plan0(S, mz) + 0.12), my, mz), S.livery === 'bus' ? 'trim' : 'paint')); bx(0.12, 0.02, 0.04, s * (plan0(S, mz) + 0.04), my - 0.04, mz, 'trim'); } }
  if (S.rails) for (const s of [-1, 1]) { const z0 = S.hdr[0] - 0.15, z1 = S.rh[0] + 0.12; bx(0.03, 0.03, z0 - z1, s * (W2 * S.rw - 0.08), S.H + 0.03, (z0 + z1) / 2, 'chrome'); }
  if (S.wing) { bx(S.W * 0.8, 0.03, 0.26, 0, S.wing[1], S.wing[0], 'trim', 0.1); for (const s of [-1, 1]) bx(0.03, S.wing[1] - 0.86, 0.1, s * W2 * 0.55, (S.wing[1] + 0.86) / 2, S.wing[0] + 0.04, 'trim'); }
  if (S.open) { const [z0, z1] = S.open, fr = new THREE.PlaneGeometry(S.W * 0.74, 0.44).rotateX(-0.95).translate(0, 1.0, z0 + 0.0); parts.push(plain(Y, fr, 'glass'), plain(Y, fr.clone().scale(1, 1, 1).toNonIndexed(), 'glass')); { const p = parts[parts.length - 1].attributes, n = p.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); const a = p.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } } bx(S.W * 0.76, 0.03, 0.035, 0, 1.18, z0 - 0.26, 'trim'); for (const s of [-1, 1]) { bx(0.46, 0.4, 0.13, s * 0.36, 0.86, z1 + 0.16, 'seat', -0.18); bx(0.26, 0.17, 0.1, s * 0.36, 1.12, z1 + 0.1, 'seat', -0.18); } }
  if (DECAL[S.livery]) { const [, , , z, y, w, hh] = DECAL[S.livery], [u, t, uw, uh] = decalAt(S); for (const s of [-1, 1]) { const x = s * ((S.box ? S.W / 2 : plan0(S, z)) * (S.livery === 'ambul' || S.livery === 'poste' ? 0.965 : S.livery === 'bus' ? 0.985 : 1) + 0.012), q2 = new THREE.PlaneGeometry(w, hh).rotateY(s * Math.PI / 2).translate(x, y, z), a = q2.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u + a.getX(i) * uw, 1 - t - (1 - a.getY(i)) * uh); parts.push(q2.toNonIndexed()); } }
  const top = S.H, rz = S.hdr && S.rh ? (S.hdr[0] + S.rh[0]) / 2 : 0;
  if (S.extra === 'taxi') { bx(0.36, 0.12, 0.15, 0, top + 0.06, rz + 0.3, 'white'); bx(0.38, 0.025, 0.17, 0, top, rz + 0.3, 'trim'); }
  if (S.extra === 'police' || S.extra === 'blue') { const z = S.extra === 'blue' ? S.hdr[0] - 0.25 : rz + 0.45; bx(1.0, 0.04, 0.24, 0, top + 0.02, z, 'trim'); for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.36, 0.09, 0.2).translate(s * 0.27, top + 0.085, z), VM.flash); } if (S.extra === 'amber') for (const s of [-1, 1]) bx(0.14, 0.12, 0.14, s * 0.8, top + 0.06, S.hdr[0] - 0.6, 'amber');
  const body = mergeGeometries(parts.map(p => { const o = p.index ? p.toNonIndexed() : p; for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k); return o; })); { const m = new THREE.MeshStandardNodeMaterial(); m.userData.skin = skin; mesh(body, m); }
  // wheels: tyre, rim, brake; and the dark floor that closes the arches
  const tw = S.L > 7 ? 0.3 : 0.23, R = S.wr, rr = R * (S.rim === 4 ? 0.6 : 0.7), prof = [[rr * 0.98, -tw / 2 + 0.01], [R * 0.95, -tw / 2], [R, -tw * 0.32], [R, tw * 0.32], [R * 0.95, tw / 2], [rr * 0.98, tw / 2 - 0.01]], n = q ? 22 : 13, uvRim = (geo, id) => { const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, ((id % 4) + u.getX(i)) / 4, (1 - Math.floor(id / 4) + u.getY(i)) / 2); return geo; };
  for (const z of S.ax) for (const s of [-1, 1]) { const x = s * (Math.min(W2, plan0(S, z)) - tw / 2 - 0.012); const hub = { x, y: R, z }; mesh(lathe(prof, n).rotateZ(Math.PI / 2).translate(x, R, z), VM.rubber).userData.wheel = hub; const f = new THREE.CircleGeometry(rr, n); f.attributes.position.setZ(0, -0.04); f.computeVertexNormals(); mesh(uvRim(f, S.rim || 0).rotateY(s * Math.PI / 2).translate(x + s * (tw / 2 - 0.02), R, z), VM.rim).userData.wheel = hub; }
  { const T = outline(S), hi = Math.min(S.belt[0], 1.1, T(L2 - 0.3), T(-L2 + 0.3)) - 0.07, lo = S.gc + 0.03; mesh(new THREE.BoxGeometry(S.W - 2 * tw - 0.12, hi - lo, S.L - 0.62).translate(0, (hi + lo) / 2, 0), VM.rubber); }
  return g;
}
