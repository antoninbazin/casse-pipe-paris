// Where the kiosks, the shelters, the hire bikes, the fountains, the metro entrances and the cabinets stand, and the paint of the roadway:
// worked out once from the map, in a worker (the models are in extras.js).
import { Buf, Pen } from './geo.js';

/* world: kerb, hit; trunks: trees and lamps; crossNear: the zebra crossings.
   Returns lists (by kind: [x, z, angle]), blocks (outlines that stop the wheels) and marks (buffers of the painted signs). */
export function placeExtras(D, world, trunks, crossNear) {
  const lists = { velos: [], shelter: [], kiosk: [], fountain: [], metro: [], cabinet: [] }, lim = D.R + 10, blocks = [];
  let seed = 4711; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const SIZE = { velos: [2.3, 1.0], shelter: [2.1, 0.85], kiosk: [1.6, 1.2], fountain: [0.45, 0.45], metro: [2.5, 1.45], cabinet: [0.5, 0.3] }, taken = new Map(), far = { metro: 330, kiosk: 150, fountain: 260, shelter: 130, velos: 120, cabinet: 24 };
  // what is already there: the big things by kind (few of them), everything in a grid of 24 m
  const cellOf = (x, z) => Math.floor(x / 24) * 8192 + Math.floor(z / 24), grid = new Map(), around = (x, z, d, k) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = grid.get(cellOf(x + i * 24, z + j * 24)); if (l) for (const q of l) if ((!k || q[2] === k) && (q[0] - x) ** 2 + (q[1] - z) ** 2 < d * d) return true; } return false; };
  const clash = (k, x, z, d) => (k === 'cabinet' ? around(x, z, d, k) : (taken.get(k) || []).some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < d * d));
  // is there room at (x, z) for a thing of kind k whose long side runs along (ux, uz)?
  const room = (k, x, z, ux, uz) => { const [a, b] = SIZE[k]; if (crossNear.near(x, z, a + 5)) return false; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const px = x + ux * a * i - uz * (b + 0.25) * j, pz = z + uz * a * i + ux * (b + 0.25) * j; if (world.kerb(px, pz) < 0.02 || world.hit(px, pz, 0.7) || trunks.near(px, pz, 0.75)) return false; } return true; };
  const put = (k, x, z, ux, uz, side) => { lists[k].push([x, z, Math.atan2(-side * -uz, -side * ux)]); if (k !== 'cabinet') (taken.get(k) || taken.set(k, []).get(k)).push([x, z]); const c0 = cellOf(x, z); (grid.get(c0) || grid.set(c0, []).get(c0)).push([x, z, k]); if (k !== 'cabinet') { const [a, b] = SIZE[k], c = (i, j) => [x + ux * a * i - uz * b * j, z + uz * a * i + ux * b * j]; blocks.push([c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)]); } };
  for (const rd of D.r) {
    if (rd.c > 3 || rd.j || rd.w < 6) continue; let next = 14 + r() * 20, s = 0;
    for (let i = 0; i + 3 < rd.p.length; i += 2) {
      const ax = rd.p[i], az = rd.p[i + 1], dx = rd.p[i + 2] - ax, dz = rd.p[i + 3] - az, l = Math.hypot(dx, dz); if (l < 0.5) continue; const ux = dx / l, uz = dz / l;
      for (; next < s + l; next += 21 + r() * 17) {
        const cx = ax + ux * (next - s), cz = az + uz * (next - s); if (Math.abs(cx) > lim || Math.abs(cz) > lim || Math.hypot(cx, cz) < 150) continue;
        for (const side of r() < 0.5 ? [1, -1] : [-1, 1]) {
          const at = o => [cx - uz * side * o, cz + ux * side * o]; let e = 0; for (let o = rd.w / 2 - 1; o < rd.w / 2 + 4.5; o += 0.7) { const p = at(o); if (world.kerb(p[0], p[1]) > 0.02) { e = o; break; } } if (!e) continue;
          const wide = [6.4, 4.4].map(q => { const p = at(e + q); return world.kerb(p[0], p[1]) > 0.02 && !world.hit(p[0], p[1], 0.5); }), big = rd.c === 1, q = r(), order = wide[0] ? (q < 0.12 ? ['metro', 'kiosk'] : q < 0.36 ? ['kiosk', 'velos'] : q < 0.5 ? ['fountain', 'velos'] : q < 0.76 ? ['shelter', 'velos'] : ['velos', 'shelter']) : wide[1] ? (q < 0.5 ? ['shelter', 'velos'] : ['velos', 'fountain']) : ['cabinet']; let done = false;
          for (const k of order) { if ((k === 'shelter' || k === 'metro') && !big && rd.w < 11) continue; const [a, b] = SIZE[k], p = at(e + (k === 'shelter' ? 1.0 + b : k === 'cabinet' ? 0.75 : 3.1 + b)); if (clash(k, p[0], p[1], far[k]) || around(p[0], p[1], 8) || !room(k, p[0], p[1], ux, uz)) continue; put(k, p[0], p[1], ux, uz, side); done = true; break; }
          if (done) break;
        }
      }
      s += l;
    }
  }

  // the roadway: arrows before the crossings, bus lanes, cycle signs, covers and gully grates
  const tiles = new Map(), UP = [0, 1, 0], at = (x, z) => { const k = Math.floor(x / 220) + '|' + Math.floor(z / 220); let t = tiles.get(k); if (!t) tiles.set(k, t = new Pen(new Buf(512), { l: 0 })); return t; };
  const decal = (i, x, z, ux, uz, L, W, t, y = 0.03) => { const hx = ux * L / 2, hz = uz * L / 2, px = -uz * W / 2, pz = ux * W / 2, u = (i % 4) / 4, v = 1 - Math.floor(i / 4) / 2 - 0.5; at(x, z).quad([x - hx - px, y, z - hz - pz], [x - hx + px, y, z - hz + pz], [x + hx + px, y, z + hz + pz], [x + hx - px, y, z + hz - pz], UP, u + 0.004, v + 0.008, u + 0.246, v + 0.492, [t, t, t]); };
  for (const rd of D.r) {
    if (rd.c > 3 || rd.j || rd.w < 5) continue; const lanes = Math.max(1, rd.l || 1), lw = Math.min(3.3, (rd.w - 4.2) / lanes), one = !!rd.o; let s = 0, cover = 6 + r() * 20, word = 30 + r() * 30;
    for (let i = 0; i + 3 < rd.p.length; i += 2) {
      const ax = rd.p[i], az = rd.p[i + 1], dx = rd.p[i + 2] - ax, dz = rd.p[i + 3] - az, l = Math.hypot(dx, dz); if (l < 0.5) continue; const ux = dx / l, uz = dz / l, P2 = (d, o) => [ax + ux * d - uz * o, az + uz * d + ux * o], ok = (x, z, c) => Math.abs(x) < lim && Math.abs(z) < lim && Math.hypot(x, z) > 100 && world.kerb(x, z) < 0.02 && !crossNear.near(x, z, c);
      for (; cover < s + l; cover += 16 + r() * 34) { const d = cover - s, o = (r() - 0.5) * (rd.w - 5), p = P2(d, o), gx = rd.w / 2 - 0.3, e = P2(d + 3, gx * (r() < 0.5 ? 1 : -1)); if (ok(p[0], p[1], 3)) decal(6, p[0], p[1], ux, uz, 0.72, 0.72, 0.85); if (ok(e[0], e[1], 3)) decal(7, e[0], e[1], uz, -ux, 0.46, 0.7, 0.8); }
      if (lanes >= 2 && lw > 2) for (let d = 2; d < l; d += 2.5) for (const dir of one ? [1] : [1, -1]) { const x = ax + ux * d, z = az + uz * d; if (!crossNear.near(x + ux * dir * 11, z + uz * dir * 11, 1.4) || crossNear.near(x, z, 7)) continue; const n = one ? lanes : Math.floor(lanes / 2); for (let k = 0; k < n; k++) { const o = one ? (k + 0.5 - lanes / 2) * lw : dir * (k + 0.5) * lw, p = P2(d, o); if (!ok(p[0], p[1], 5)) continue; const right = one ? k === n - 1 : k === n - 1, left = k === 0 && n > 1; decal(right ? 1 : left ? 2 : 0, p[0], p[1], ux * dir, uz * dir, 4.2, 2.2, 0.95); } break; }
      for (; word < s + l; word += 62 + r() * 40) { const d = word - s; if (rd.c === 1 && lanes >= 3 && lw > 2.6) { const p = P2(d, (lanes / 2 - 0.5) * lw); if (ok(p[0], p[1], 9)) decal(3, p[0], p[1], ux, uz, 4.4, 2.5, 0.95); } else if (lanes < 2) { const p = P2(d, 0); if (ok(p[0], p[1], 9)) decal(rd.c === 3 && r() < 0.5 ? 5 : 4, p[0], p[1], ux, uz, 2.4, 1.6, 0.9); } }
      s += l;
    }
  }
  return { lists, blocks, marks: [...tiles.values()].map(t => t.b.out()) };
}
