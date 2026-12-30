/* The town around the player, made of cells of 150 m. Two workers build them (src/worker.js); here they are asked for in order of distance,
   put on screen one per frame, and thrown away when far. Three looks: level 2 close by (real openings, shops one can look into, things on the
   pavement), level 1 in the streets around, and beyond, tiles of nine cells made of plain volumes, one draw call each. */
import * as THREE from 'three/webgpu';
import { meshOf } from './uber.js';

const CS = 150, TS = 3;
export function makeWorkers(url, base, onError) {
  const W = [0, 1].map(() => ({ w: new Worker(url), busy: 0 })), on = new Map(), kept = [], emit = m => { const l = on.get(m.t); if (l) l(m); else kept.push(m); };       // a message nobody waits for yet is kept until somebody does
  for (const q of W) { q.w.onmessage = e => { const m = e.data; if (m.t === 'error') { console.error('worker', m.of, m.text); if (onError) onError(m); } if (m.id != null) q.busy--; emit(m); }; q.w.onerror = e => { console.error('worker', e.message); if (onError) onError(e); }; }
  return { on(t, f) { on.set(t, f); for (let i = 0; i < kept.length; i++) if (kept[i].t === t) f(kept.splice(i--, 1)[0]); }, need: t => new Promise(r => { const f = m => { on.delete(t); r(m); }, i = kept.findIndex(m => m.t === t); if (i >= 0) r(kept.splice(i, 1)[0]); else on.set(t, f); }), post: (i, m, own) => W[i].w.postMessage({ base, ...m }, own || []), job(m) { const q = W[0].busy <= W[1].busy ? W[0] : W[1]; q.busy++; q.w.postMessage({ base, ...m }); }, idle: n => W.reduce((s, q) => s + Math.max(0, n - q.busy), 0) };
}

export function makeTown(scene, WK, M, opt = {}) {
  const NEAR = opt.near || 240, FAR = opt.far || 330, SEE = opt.see || 1050, GONE = SEE + 250, HERO = opt.hero || 60, cells = new Map(), tiles = new Map(), arrived = []; let known = false, id = 0, waits = [], here = { x: 0, z: 0 };
  const farM = opt.farMat || M.solid, distTo = (cx, cz, half, x, z) => Math.hypot(Math.max(Math.abs(cx - x) - half, 0), Math.max(Math.abs(cz - z) - half, 0));
  WK.on('cells', m => { for (const [i, j, n] of m.cells) { const c = { i, j, k: i + ',' + j, x: (i + 0.5) * CS, z: (j + 0.5) * CS, n, lvl: 0, ask: 0, parts: null }; cells.set(c.k, c); const ti = Math.floor(i / TS), tj = Math.floor(j / TS), tk = ti + ',' + tj; let t = tiles.get(tk); if (!t) tiles.set(tk, t = { k: tk, x: (ti + 0.5) * CS * TS, z: (tj + 0.5) * CS * TS, cells: [], mesh: null, ask: false }); t.cells.push(c); c.tile = t; } known = true; });
  const free = o => { scene.remove(o); o.geometry.dispose(); o.dispatchEvent({ type: 'dispose' }); };
  // which cells of a far tile are drawn: those without a better version
  const sift = t => { if (!t.mesh) return; const g = t.mesh.geometry, src = t.index, dst = g.index.array; let n = 0; for (const [i, j, i0, len] of t.ranges) { const c = cells.get(i + ',' + j); if (c && c.lvl) continue; dst.set(src.subarray(i0, i0 + len), n); n += len; } g.setDrawRange(0, n); g.index.needsUpdate = true; t.mesh.visible = n > 0; };
  const drop = c => { for (const o of c.parts || []) free(o); c.parts = null; if (c.lvl === 2 && opt.spots) opt.spots(c.k, null); c.lvl = 0; };
  const show = m => {
    if (m.t === 'far') { const t = m.tile; t.ask = false; if (!m.o || t.mesh) return; t.index = m.o.I.slice(); t.ranges = m.o.ranges; t.mesh = meshOf(m.o, farM, true); t.mesh.layers.enable(1); scene.add(t.mesh); sift(t); return; }
    const c = cells.get(m.k); if (c.ask !== m.lvl) return; c.ask = 0; if (distTo(c.x, c.z, CS / 2, here.x, here.z) > FAR + 60) return; drop(c); c.lvl = m.lvl; c.parts = [];
    const put = (o, mat, cast) => { const q = meshOf(o, mat, cast); if (q) { if (cast) q.layers.enable(1); c.parts.push(q); scene.add(q); } }; put(m.solid, M.solid, true); put(m.cut, M.cut, m.lvl === 2); put(m.shop, M.shop, false);
    if (m.plates && m.plates.length && opt.plates) { const q = opt.plates(m.plates); if (q) { c.parts.push(q); scene.add(q); } } if (m.lvl === 2 && opt.spots) opt.spots(c.k, m.spots); sift(c.tile); if (opt.changed) opt.changed(c);
  };
  WK.on('cell', m => arrived.push(m)); const farJobs = new Map(); WK.on('far', m => { m.tile = farJobs.get(m.id); farJobs.delete(m.id); arrived.push(m); });
  const settled = (x, z, r) => { if (!known) return false; for (const c of cells.values()) { const d = distTo(c.x, c.z, CS / 2, x, z); if (d < r && c.lvl < (d < HERO ? 2 : 1)) return false; } return true; };
  const api = {
    cells, tiles,
    /* (x, z): where the camera is; called several times a second. The nearest and most needed pieces are asked for first; each worker has two
       orders at most in hand, so that a change of direction is taken into account at once. */
    update(x, z, k) {
      k = k || 1;
      here.x = x; here.z = z; if (!known) return;
      const want = []; for (const t of tiles.values()) { const d = distTo(t.x, t.z, CS * TS / 2, x, z); if (t.mesh && d > GONE * k) { free(t.mesh); t.mesh = null; t.index = null; } else if (!t.mesh && !t.ask && d < SEE * k) want.push([d < 300 ? d - 500 : d + 60, t, 0]); }
      for (const c of cells.values()) { const d = distTo(c.x, c.z, CS / 2, x, z); if (d > FAR) { if (c.lvl) { drop(c); sift(c.tile); } c.ask = 0; continue; } const w = d < HERO || (c.lvl === 2 && d < HERO + 45) ? 2 : d < NEAR || c.lvl ? 1 : 0; if (w && c.lvl !== w && c.ask !== w) want.push([d + (c.lvl ? (w === 1 ? 420 : 40) : 0), c, w]); }
      if (!want.length) return; let n = WK.idle(2); if (!n) return; want.sort((a, b) => a[0] - b[0]);
      for (const [, o, w] of want) { if (!n--) break; if (w) { o.ask = w; WK.job({ t: 'cell', id: ++id, k: o.k, lvl: w }); } else { o.ask = true; farJobs.set(++id, o); WK.job({ t: 'far', id, ks: o.cells.map(c => c.k) }); } }
    },
    // every frame: one finished piece at a time goes to the graphics card
    tick(n = 1) { while (n-- > 0 && arrived.length) show(arrived.shift()); if (waits.length) waits = waits.filter(w => { if (settled(w.x, w.z, w.r)) { w.ok(); return false; } return true; }); },
    // resolves when everything within r metres of (x, z) is in place
    settle(x, z, r = 200) { r = Math.min(r, NEAR - 8); return new Promise(ok => { waits.push({ x, z, r, ok }); const go = () => { if (!waits.some(w => w.ok === ok)) return; api.update(x, z); api.tick(4); setTimeout(go, 12); }; go(); }); },
    get known() { return known; }, get busy() { return arrived.length > 0 || farJobs.size > 0; },
    get loaded() { let n = 0; for (const c of cells.values()) if (c.lvl) n++; return n; }, get stands() { let n = 0; for (const t of tiles.values()) if (t.mesh) n += t.cells.length; return n; },
  };
  return api;
}

// hides the pieces of the ground that are further than max metres from the camera
export function distanceCull(list, cam, max) { for (const o of list) { const s = o.geometry.boundingSphere; o.visible = Math.hypot(s.center.x - cam.x, s.center.z - cam.z) - s.radius < max; } }
