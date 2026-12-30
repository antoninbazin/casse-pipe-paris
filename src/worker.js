/* The workshop: everything that takes time and needs no screen is done here, off the main thread, so that riding never waits for it.
   Two of them run. The first paints the pictures; the second reads the map, lays the ground and says where the street furniture stands;
   then both build blocks of houses on request, near ones in detail, far ones as plain volumes.
     in:  { t: 'bytes', bytes } the map, unzipped by the page   { t: 'paint', lite, base }   { t: 'map', base }   { t: 'cell', id, k, lvl }   { t: 'far', id, ks }
     out: { t: 'painted', … }   { t: 'laid', … }   { t: 'cell', id, k, lvl, … }   { t: 'far', id, … } */
import { unpack } from './core/pack.js';
import { pointIndex } from './engine/geo.js';
import { groundIndex, groundMeshes, backdrop, isArc, walls } from './engine/ground.js';
import { placeExtras } from './engine/placing.js';
import { makeFronts, farTile } from './engine/fronts.js';
import { makeWorld } from './engine/ride.js';
import { paintCars, paintDetail, paintGround, paintTown } from './engine/paint.js';
import { setGrain } from './engine/tex.js';
import { cityLight } from './engine/lightmap.js';

const CS = 150, CELLS = new Map(); let map = null, build = null, base = '';
const send = (m, list) => self.postMessage(m, [...new Set(list.map(a => a.buffer))]), arrays = o => (o ? [o.P, o.N, o.U, o.C, o.L, o.I] : []);

let give; const got = new Promise(r => { give = r; });
function open() {
  return map || (map = got.then(U => { const D = unpack(U);
    const idx = groundIndex(D), list = D.b.filter(b => !isArc(b)).concat(backdrop(D)), world = makeWorld(D, walls(D).concat(idx.waters), idx.blocks, idx.segs), trunks = pointIndex(D.t.filter((_, i) => i % 3 < 2).concat(D.l), 2);
    for (const b of list) { const i = Math.floor(b.p[0] / CS), j = Math.floor(b.p[1] / CS), k = i + ',' + j; let c = CELLS.get(k); if (!c) CELLS.set(k, c = { i, j, list: [] }); c.list.push(b); }
    const kerb = (x, z) => world.kerb(x, z) > 0.02; build = makeFronts(list, { street: world.street, free: (x, z, r) => kerb(x, z) && kerb(x + r, z) && kerb(x - r, z) && kerb(x, z + r) && kerb(x, z - r) && !world.hit(x, z, r) && !trunks.near(x, z, r + 0.7) });
    return { D, idx, world, trunks };
  }));
}

self.onmessage = async e => {
  const m = e.data; if (m.base != null) base = m.base;
  try {
    if (m.t === 'bytes') give(m.bytes); else if (m.t === 'paint') {
      const names = ['stone_d', 'asphalt_d', 'asphalt_n', 'asphalt_r', 'cobble_d', 'cobble_n', 'cobble_r', 'paving_d', 'paving_n', 'paving_r'], img = {};
      await Promise.all(names.map(async n => { try { const r = await fetch(base + 'tex/' + n + '.webp'); if (r.ok) img[n] = await createImageBitmap(await r.blob()); } catch (_) { /* the painted version stays */ } }));
      if (img.stone_d) setGrain(img.stone_d); const cars = paintCars(m.lite ? 512 : 768); send({ t: 'cars', cars }, [cars.A, cars.B]);
      const town = paintTown(m.lite ? 512 : 1024, m.lite ? 256 : 512); send({ t: 'town', town }, [town.A, town.B]); const ground = paintGround(m.lite ? 512 : 1024, img), detail = paintDetail(256, img); send({ t: 'ground', ground, detail }, [ground.A, ground.B, detail.A]);
    } else if (m.t === 'map') {
      const { D, idx, world, trunks } = await open(); self.postMessage({ t: 'cells', cells: [...CELLS.values()].map(c => [c.i, c.j, c.list.length]) });
      const g = groundMeshes(D, idx); send({ t: 'laid', sheet: g.sheet, tiles: g.tiles }, [...arrays(g.sheet), ...g.tiles.flatMap(t => [...arrays(t.g), ...arrays(t.w)])]);
      const l = cityLight(D, m.lite); send({ t: 'light', ...l }, [l.map, l.side]);
      const x = placeExtras(D, world, trunks, idx.crossNear); send({ t: 'extras', ...x }, x.marks.flatMap(arrays));
    } else if (m.t === 'cell') {
      await open(); const c = CELLS.get(m.k), o = c ? build(c.list, c.i * 131 + c.j * 17 + 3, m.lvl) : {}; send({ t: 'cell', id: m.id, k: m.k, lvl: m.lvl, ...o }, [...arrays(o.solid), ...arrays(o.cut), ...arrays(o.shop)]);
    } else if (m.t === 'far') { await open(); const o = farTile(m.ks.map(k => CELLS.get(k)).filter(Boolean)); send({ t: 'far', id: m.id, o }, arrays(o)); }
  } catch (err) { self.postMessage({ t: 'error', of: m.t, id: m.id, k: m.k, text: String(err && err.stack || err).slice(0, 500) }); }
};
