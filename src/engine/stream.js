// The city is built cell by cell around the camera and dropped again when far away, so the map can grow without the
// scene growing with it. Far cells show a light stand-in (plain volumes with a zinc top) until their turn comes.
import * as THREE from 'three/webgpu';
import { ring, area, simplify } from './city.js';

export function makeStream(list, startCell, scene, opt = {}) {
  // near / far: where a cell gets its detailed fronts, and where it loses them. see: how far a cell shows at all (its stand-in is made
  // when the camera comes that close, and thrown away a little further: on a map of several kilometres only the surroundings are in memory).
  const CS = opt.cell || 150, NEAR = opt.near || 330, FAR = opt.far || 520, SEE = opt.see || 1000, GONE = SEE + 250, HERO = opt.hero || 60, SLICE = opt.slice || 3, cells = new Map(); let job = null;
  for (const b of list) { const i = Math.floor(b.p[0] / CS), j = Math.floor(b.p[1] / CS), k = i + ',' + j; if (!cells.has(k)) cells.set(k, { i, j, x: (i + 0.5) * CS, z: (j + 0.5) * CS, list: [], group: null, lod: null }); cells.get(k).list.push(b); }
  // the stand-in of a cell: the same stone and rows of windows as the real fronts, but flat: per wall one band for the shops, one for all
  // the floors (the texture repeats upwards) and one of zinc for the attic. Seen from afar it reads like the detailed version.
  const mat = opt.mat || new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }), GROUND = 4.2, FLOOR = 3.1, ROOF = 3.3, PU = 0.03, PV = 0.4, UP = [0, 1, 0];
  const stand = c => {
    const pos = [], col = [], nor = [], uvs = [], idx = []; let nv = 0;
    const vert = (x, y, z, n, k, u, v) => { pos.push(x, y, z); nor.push(n[0], n[1], n[2]); col.push(k[0], k[1], k[2]); uvs.push(u, v); return nv++; };
    const quad = (a, q, y0, y1, n, k, u0, u1, v0, v1) => { const i = vert(a[0], y0, a[1], n, k, u0, v0); vert(q[0], y0, q[1], n, k, u1, v0); vert(q[0], y1, q[1], n, k, u1, v1); vert(a[0], y1, a[1], n, k, u0, v1); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    c.list.forEach((b, bi) => {
      const r = b.k ? ring(b.p) : simplify(ring(b.p), 0.6), base = b.m || 0, h = b.h, sg = Math.sign(area(r)) || 1, t = 0.84 + ((bi * 37) % 19) / 100, wall = [t, t * 0.985, t * 0.95], shop = [0.3, 0.29, 0.28], zinc = [0.36, 0.4, 0.46], tall = h - base >= 13 && !b.k;
      const top = tall ? h - ROOF : h, g = Math.min(GROUND, (top - base) * 0.5), floors = Math.max(1, Math.round((top - base - g) / FLOOR)); let s0 = 0;
      for (let n = 0, m = r.length - 1; n < r.length; m = n++) { const a = r[m], q = r[n], dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz) || 1, N = [dz / l * sg, 0, -dx / l * sg], s1 = s0 + l;
        if (!tall) quad(a, q, base, h, N, wall, PU, PU, PV, PV);
        else { quad(a, q, base, base + g, N, shop, PU, PU, PV, PV); quad(a, q, base + g, top, N, wall, s0 / 12, s1 / 12, 0, floors); quad(a, q, top, h, N, zinc, PU, PU, PV, PV); }
        s0 = s1; }
      const i0 = nv, cc = tall ? zinc : wall; for (const p of r) vert(p[0], h, p[1], UP, cc, PU, PV); for (const f of THREE.ShapeUtils.triangulateShape(r.map(p => new THREE.Vector2(p[0], p[1])), [])) idx.push(i0 + f[0], i0 + f[1], i0 + f[2]);
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
    c.lod = new THREE.Mesh(g, mat); c.lod.matrixAutoUpdate = false; c.lod.visible = !c.group; scene.add(c.lod);
  };
  /* The renderer keeps what it prepared for a mesh until the mesh itself says it is gone (freeing the geometry is not enough when the material
     is shared): without the 'dispose' event every block ever shown would stay in memory, and the map is now large enough for that to count. */
  const free = o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) { if (!o.userData.shared) o.geometry.dispose(); o.dispatchEvent({ type: 'dispose' }); } };
  const drop = c => { c.group.traverse(free); scene.remove(c.group); c.group = null; if (c.lod) c.lod.visible = true; };
  const seedOf = c => c.i * 131 + c.j * 17 + 3, show = (c, J) => { const old = c.group; c.group = J.group; c.lvl = J.lvl; scene.add(c.group); if (old) { old.traverse(free); scene.remove(old); } if (c.lod) c.lod.visible = false; };
  const make = (c, lvl) => { const J = startCell(c.list, seedOf(c), lvl); J.step(); show(c, J); };
  return {
    cells,
    // (x, z): where the camera is. all: build everything in range now (loading screen); otherwise a few milliseconds of work per call, nearest cell
    // first: a flat front for the streets around (level 1), real openings close by (level 2), and two stand-ins at most.
    update(x, z, all, range = NEAR) {
      let best = null, bd = 1e9, bl = 0, built = 0, stood = 0;
      for (const c of cells.values()) {
        const d = Math.hypot(Math.max(Math.abs(c.x - x) - CS / 2, 0), Math.max(Math.abs(c.z - z) - CS / 2, 0));
        if (c.lod) { if (d > GONE) { free(c.lod); scene.remove(c.lod); c.lod = null; } } else if (d < SEE && (all || stood < 2)) { stand(c); stood++; }
        if (c.group && d > FAR) { drop(c); continue; } const want = d < HERO ? 2 : c.group && c.lvl === 2 && d < HERO + 45 ? 2 : d < range || c.group ? 1 : 0;
        if (want && (!c.group || c.lvl !== want)) { if (all) { make(c, want); built++; } else { const p = d + (c.group ? (want === 1 ? 400 : 60) : 0); if (p < bd) { bd = p; best = c; bl = want; } } }
      }
      if (all) { job = null; return built; }
      if (!job && best) job = { c: best, J: startCell(best.list, seedOf(best), bl) };
      if (job && job.J.step(SLICE)) { const d = Math.hypot(Math.max(Math.abs(job.c.x - x) - CS / 2, 0), Math.max(Math.abs(job.c.z - z) - CS / 2, 0)); if (d < FAR) { show(job.c, job.J); built++; } else job.J.group.traverse(free); job = null; }
      return built;
    },
    get busy() { return !!job; },
    get loaded() { let n = 0; for (const c of cells.values()) if (c.group) n++; return n; },
    get stands() { let n = 0; for (const c of cells.values()) if (c.lod) n++; return n; },
  };
}

// hide the children of a group that are further than `max` metres from the camera (trees, ground tiles)
export function distanceCull(group, cam, max) {
  const m2 = max * max;
  for (const o of group.children) { let c = o.userData.cullC; if (!c) { if (o.isInstancedMesh) { o.computeBoundingSphere(); c = o.boundingSphere.center.clone(); } else if (o.geometry) { o.geometry.computeBoundingSphere(); c = o.geometry.boundingSphere.center.clone(); } else continue; c.r = (o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere).radius; o.userData.cullC = c; } const d = Math.hypot(c.x - cam.x, c.z - cam.z) - c.r; o.visible = d * d < m2 || d < 0; }
}
