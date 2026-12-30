// Things put down all over the map (trees, lamps, benches, kiosks…), filed by square, so that those around the camera are found at once.
import * as THREE from 'three/webgpu';
import { Pool, bakeModel, fleetMaterial, arrayTexture } from './uber.js';

const Q = 60;
export class Scatter {
  constructor(n) { this.k = n; this.m = new Map(); this.size = 0; }
  key(x, z) { return Math.floor(x / Q) * 8192 + Math.floor(z / Q); }
  add(...v) { const k = this.key(v[0], v[1]); let l = this.m.get(k); if (!l) this.m.set(k, l = []); for (const q of v) l.push(q); this.size++; }
  // f(list, index of the first number, squared distance) for each thing closer than r
  around(x, z, r, f) { const r2 = r * r, n = this.k; for (let i = Math.floor((x - r) / Q); i <= Math.floor((x + r) / Q); i++) for (let j = Math.floor((z - r) / Q); j <= Math.floor((z + r) / Q); j++) { const l = this.m.get(i * 8192 + j); if (l) for (let k = 0; k < l.length; k += n) { const d = (l[k] - x) ** 2 + (l[k + 1] - z) ** 2; if (d < r2) f(l, k, d); } } }
}

/* The pictures of the props, gathered from their materials into one pair of arrays. */
class Album {
  constructor(size) { this.s = size; this.ids = new Map(); this.list = []; }
  layer(mat) { const t = mat.map; if (!t || !t.image) return null; if (!this.ids.has(t)) { this.ids.set(t, this.list.length); this.list.push(mat); } return this.ids.get(t); }
  build() {
    const s = this.s, n = Math.max(1, this.list.length), A = new Uint8Array(s * s * 4 * n), B = new Uint8Array(s * s * 4 * n), c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d', { willReadFrequently: true }), read = t => { if (!t || !t.image) return null; g.clearRect(0, 0, s, s); g.drawImage(t.image, 0, 0, s, s); return [g.getImageData(0, 0, s, s).data, t.flipY]; };
    this.list.forEach((m, i) => { const a = read(m.map), q = read(m.roughnessMap); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const o = (i * s * s + y * s + x) * 4, k = ((a[1] ? s - 1 - y : y) * s + x) * 4, d = a[0]; A[o] = d[k]; A[o + 1] = d[k + 1]; A[o + 2] = d[k + 2]; A[o + 3] = m.alphaTest ? d[k + 3] : 255; const k2 = q && ((q[1] ? s - 1 - y : y) * s + x) * 4; B[o] = q ? q[0][k2 + 1] : (m.roughness ?? 0.7) * 255; B[o + 1] = q ? q[0][k2 + 2] : (m.metalness ?? 0) * 255; B[o + 3] = 255; } });
    return { a: arrayTexture(A, s, s, n, true, 4), b: arrayTexture(B, s, s, n, false, 4), n };
  }
}
/* The street furniture. models: { kind: [{ geo, mat }] }; opts: { kind: { r: metres it is seen from, cap, cast, scale } }.
   lamp(mat) says how a material shines (see GLOW in lights of the fleet). */
export function makeProps(scene, models, opts, glow, size, lampOf) {
  const album = new Album(size), P = {}, glassParts = {};
  const base = {}; for (const k in models) { const g = new THREE.Group(); for (const part of models[k]) { if (part.mat.transparent) { (glassParts[k] || (glassParts[k] = [])).push(part); continue; } g.add(new THREE.Mesh(part.geo, part.mat)); } base[k] = bakeModel(g, m => ({ layer: album.layer(m), lamp: lampOf(m), rough: m.map ? undefined : m.roughness })); }
  const mat = fleetMaterial({ ...album.build(), glow }, { still: true, cut: true }), clear = fleetMaterial({ a: null, glow }, { still: true, clear: true });
  for (const k in base) { const o = opts[k] || {}, S = new Scatter(5), pool = new Pool(base[k], mat, o.cap || 64, { iA: 4, iB: 4 }, { cast: o.cast !== false, also: o.cast === false ? null : 1 }); scene.add(pool.mesh); P[k] = { S, pool, r: o.r || 120, extra: new Map() }; if (glassParts[k]) { const g = new THREE.Group(); for (const q of glassParts[k]) g.add(new THREE.Mesh(q.geo, q.mat)); const gp = new Pool(bakeModel(g), clear, o.cap || 64, { iA: 4, iB: 4 }, {}); gp.mesh.renderOrder = 2; scene.add(gp.mesh); P[k].glass = gp; } }
  const put = (pool, x, y, z, a, s, lean = 0, to = 0) => { if (!s || pool.n >= pool.cap) return; const i = pool.n++ * 4, A = pool.a.iA, B = pool.a.iB; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = a; B[i] = s; B[i + 1] = lean; B[i + 2] = to; };
  const cam0 = { x: 1e9, z: 1e9, k: 1 };
  const one = n => { const q = P[n], cam = cam0, r = q.r * cam.k, pool = q.pool; pool.n = 0; q.S.around(cam.x, cam.z, r, (l, i) => put(pool, l[i], l[i + 4], l[i + 1], l[i + 2], l[i + 3])); for (const l of q.extra.values()) for (const s of l) if ((s[1] - cam.x) ** 2 + (s[2] - cam.z) ** 2 < r * r) put(pool, s[1], 0.15, s[2], s[3], s[4]);
    if (q.glass) { const g = q.glass; g.n = 0; for (let i = 0; i < pool.n; i++) { const A = pool.a.iA, B = pool.a.iB, k = i * 4; if (!broken.size || !broken.has(Math.round(A[k] * 10) + ',' + Math.round(A[k + 2] * 10))) put(g, A[k], A[k + 1], A[k + 2], A[k + 3], B[k]); } g.flush(); }
    for (const o of q.loose) if ((o.x - cam.x) ** 2 + (o.z - cam.z) ** 2 < r * r) put(pool, o.x, o.y, o.z, o.a, o.s, o.lean, o.to); pool.flush(); };
  const broken = new Set();          // the shelters whose panes are gone: "x,z" in tenths of a metre
  for (const k in P) P[k].loose = [];
  return {
    P, broken, add(k, x, z, a = 0, s = 1, y = 0.15) { if (P[k]) P[k].S.add(x, z, a, s, y); },
    // what comes and goes with a block of houses (terraces, crates, planters): list of [kind, x, z, angle, scale], or null when the block goes
    set(id, list) { for (const k in P) P[k].extra.delete(id); if (list) for (const s of list) { const q = P[s[0]]; if (!q) continue; let l = q.extra.get(id); if (!l) q.extra.set(id, l = []); l.push(s); } },
    /* the things of kind n standing within r of (x, z): f(x, z, angle, size, height, hide) ; hide() takes the thing off its place and returns how to put it back */
    near(n, x, z, r, f) { const q = P[n]; if (!q) return; q.S.around(x, z, r, (l, i) => { if (l[i + 3]) f(l[i], l[i + 1], l[i + 2], l[i + 3], l[i + 4], () => { const s = l[i + 3]; l[i + 3] = 0; return () => { l[i + 3] = s; }; }); }); for (const l of q.extra.values()) for (const s of l) if (s[4] && (s[1] - x) ** 2 + (s[2] - z) ** 2 < r * r) f(s[1], s[2], s[3], s[4], 0.15, () => { const k = s[4]; s[4] = 0; return () => { s[4] = k; }; }); },
    redraw: one,
    update(cam, k = 1) { cam0.x = cam.x; cam0.z = cam.z; cam0.k = k; for (const n in P) one(n); },
  };
}
