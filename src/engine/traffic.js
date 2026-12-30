// Life in the streets: cars, vans, buses and motorcycles driving on the real street network, cars parked along
// the kerbs, people walking on the pavements. Every model is generic (no make, no logo) and drawn with instancing.
import * as THREE from 'three/webgpu';
import { attribute, cos, sin, texture, uv, varying, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft, box as boxR } from './shape.js';
import { segDist, segIndex, pointIndex } from './geo.js';
import { rng } from './tex.js';
import { buildBike } from './bike.js';
import { CARS, buildCar } from './cars.js';
import { Pool, bakeModel, colour, fleetMaterial } from './uber.js';

const std = o => new THREE.MeshStandardNodeMaterial(o), glow = (r, g, b) => new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(r, g, b) });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- generic vehicles ----------
const cvs = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const blobT = cvs(64, 64, g => { const r = g.createRadialGradient(32, 32, 3, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.9)'); r.addColorStop(0.62, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const tinted = (m, n = 1) => { m.userData.tint = n; return m; };                                   // this material takes the colour of each instance
const VM = {
  paint: tinted(new THREE.MeshPhysicalNodeMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 })), glass: std({ color: 0x11161b, roughness: 0.05, metalness: 0.92 }), rubber: std({ color: 0x0e0e0f, roughness: 0.88, metalness: 0 }),
  alloy: std({ color: 0xc2c6cb, roughness: 0.28, metalness: 1 }), trim: std({ color: 0x151618, roughness: 0.62, metalness: 0.1 }), rim: Object.assign(std({ roughness: 0.32, metalness: 0.6 }), { userData: { rim: true } }),
  blob: new THREE.MeshBasicNodeMaterial({ map: blobT, transparent: true, depthWrite: false, fog: false, opacity: 0.62 }), head: glow(1.7, 1.65, 1.5), tail: glow(1.35, 0.08, 0.05), amber: glow(1.7, 0.75, 0.05),
  cloth: tinted(std({ color: 0xffffff, roughness: 0.86, metalness: 0 })), skin: std({ color: 0xd6a07c, roughness: 0.8, metalness: 0 }), dark: std({ color: 0x1b1e24, roughness: 0.85, metalness: 0 }), frame: std({ color: 0x2c3036, roughness: 0.4, metalness: 0.7 }), shell: std({ color: 0xe9e9e4, roughness: 0.35, metalness: 0 }),
  flash: glow(0.2, 0.5, 3.2),
};
// a commuter bicycle and its rider
function velo() {
  const g = new THREE.Group(), V = (x, y, z) => new THREE.Vector3(x, y, z), Yv = V(0, 1, 0), add = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
  const rod = (a, b, r, mat, cap) => { const d = b.clone().sub(a), o = add(cap ? new THREE.CapsuleGeometry(r, d.length(), 3, 8) : new THREE.CylinderGeometry(r, r, d.length(), 6), mat); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(Yv, d.normalize()); };
  for (const z of [-0.52, 0.52]) { add(new THREE.TorusGeometry(0.33, 0.018, 5, 20).rotateY(Math.PI / 2), VM.rubber, 0, 0.35, z); for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.004, 0.64, 0.004).rotateX(k * Math.PI / 6), VM.alloy, 0, 0.35, z); }
  const bb = V(0, 0.3, -0.03), st = V(0, 0.9, -0.2), ht = V(0, 0.96, 0.36), hb = V(0, 0.72, 0.41), ra = V(0, 0.35, -0.52), fa = V(0, 0.35, 0.52), F = VM.frame;
  rod(bb, st, 0.017, F); rod(V(0, 0.86, -0.19), ht, 0.016, F); rod(bb, hb, 0.02, F); rod(bb, ra, 0.012, F); rod(V(0, 0.84, -0.18), ra, 0.011, F); rod(hb, fa, 0.014, F); rod(hb, V(0, 1.05, 0.34), 0.014, F); rod(V(-0.25, 1.05, 0.34), V(0.25, 1.05, 0.34), 0.012, F); rod(V(-0.1, 0.44, 0.03), V(0.1, 0.16, -0.09), 0.01, F);
  add(new THREE.BoxGeometry(0.13, 0.05, 0.27), VM.trim, 0, 0.95, -0.22); add(new THREE.BoxGeometry(0.02, 0.012, 0.5), VM.trim, 0, 0.71, -0.5); add(new THREE.PlaneGeometry(1.1, 2.2).rotateX(-Math.PI / 2), VM.blob, 0, 0.03, 0);
  rod(V(0, 1.0, -0.2), V(0, 1.4, 0.08), 0.135, VM.cloth, true); g.children[g.children.length - 1].scale.x = 1.2; add(new THREE.SphereGeometry(0.1, 10, 8), VM.skin, 0, 1.6, 0.17); add(new THREE.SphereGeometry(0.118, 10, 6, 0, 6.2832, 0, 1.75).rotateX(0.25), VM.shell, 0, 1.615, 0.165);
  for (const s of [-1, 1]) { rod(V(s * 0.17, 1.4, 0.07), V(s * 0.23, 1.08, 0.34), 0.042, VM.cloth, true); add(new THREE.SphereGeometry(0.045, 6, 5), VM.skin, s * 0.23, 1.07, 0.35); }
  rod(V(0.09, 0.98, -0.18), V(0.1, 0.62, 0.1), 0.065, VM.dark, true); rod(V(0.1, 0.62, 0.1), V(0.1, 0.19, -0.08), 0.045, VM.skin, true); rod(V(-0.09, 0.98, -0.18), V(-0.1, 0.78, 0.2), 0.065, VM.dark, true); rod(V(-0.1, 0.78, 0.2), V(-0.1, 0.47, 0.04), 0.045, VM.skin, true);
  for (const p of [[0.1, 0.15, -0.05], [-0.1, 0.43, 0.07]]) add(new THREE.BoxGeometry(0.09, 0.06, 0.24), VM.trim, p[0], p[1], p[2]);
  return g;
}
const CAR_COLS = [0xe9e9e5, 0xe9e9e5, 0x0e0f11, 0x15171a, 0x5d6166, 0x8f9397, 0xa9adb1, 0x2a2d31, 0x16294a, 0x7a1418, 0x21402f, 0xa59d8b, 0x2f5588, 0xa3231c, 0x4b5a45].map(h => new THREE.Color(h));
const BUS_COLS = [0x1f8f78, 0x1f8f78, 0x187a68].map(h => new THREE.Color(h)), MOTO_COLS = [0x2b3138, 0x16171a, 0x7a1420, 0x1c2f4d, 0xd9d9d6, 0x2e4a39].map(h => new THREE.Color(h));
const SOOT = new THREE.Color(0x0b0a09), JACKET = new THREE.Color(0x1c1f24), JEANS = new THREE.Color(0x1f2a3d), SHELL = new THREE.Color(0xeeeeea), HELMS = [0xeeeeea, 0x16171a, 0xa8322b, 0x1c2f4d, 0xd9b23a, 0xeeeeea].map(h => new THREE.Color(h));

// ---------- people ----------
const TOPS = [0x1d2a44, 0x16171a, 0x6b6f75, 0xc9b79a, 0x4a5a3a, 0x6e1f24, 0xc79a2e, 0xe7e5df, 0x3f628f, 0xa8322b, 0x2b2b2e, 0x8c5a3c].map(h => new THREE.Color(h));
const LEGS = [0x1f2a3d, 0x141518, 0x4b4f55, 0xb7a488, 0x3a2c22, 0x2a3550].map(h => new THREE.Color(h)), SKIN = [0xe0ae8c, 0xd6a07c, 0xb9805a, 0x8e5a3a, 0x5f3a26].map(h => new THREE.Color(h)), PALE = new THREE.Color(0xe0ae8c), TONE = new THREE.Color();

// the dark patch a vehicle leaves under itself: iB = width, length, strength
function blobMaterial(map) { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), A = attribute('iA', 'vec4'), B = attribute('iB', 'vec4'), p = attribute('position', 'vec3'), x = p.x.mul(B.x), z = p.z.mul(B.y), c = cos(A.w), s = sin(A.w); m.positionNode = vec3(x.mul(c).add(z.mul(s)).add(A.x), p.y.add(A.y), z.mul(c).sub(x.mul(s)).add(A.z)); m.colorNode = vec4(0, 0, 0, 1); m.opacityNode = texture(map, uv()).a.mul(varying(B.z)).mul(0.62); return m; }

export function makeTraffic(D, world, scene, segs, opt = {}) {
  const R = rng(4242), roads = D.r, drive = rd => rd.c <= 2, nodes = new Map(), key = (x, z) => x + ',' + z, lim = D.R + 42;
  // A street to appear on is drawn among those around the place looked at (the map is several kilometres wide, life is only kept near the player):
  // the streets are filed by 150 m cell, and the draw, weighted by length, is made in the 5 x 5 cells around.
  const RC = 150, rcell = new Map(), rlen = []; let pool = [], cum = [], total = 0, pk = null;
  roads.forEach((rd, ri) => { rd.n2 = rd.p.length / 2; if (!drive(rd)) return; let len = 0; const mine = new Set(); for (let i = 0; i < rd.n2; i++) { const k = key(rd.p[i * 2], rd.p[i * 2 + 1]); if (!nodes.has(k)) nodes.set(k, []); nodes.get(k).push([ri, i]); if (i) len += Math.hypot(rd.p[i * 2] - rd.p[i * 2 - 2], rd.p[i * 2 + 1] - rd.p[i * 2 - 1]); mine.add(Math.floor(rd.p[i * 2] / RC) * 8192 + Math.floor(rd.p[i * 2 + 1] / RC)); } rlen[ri] = len; for (const c of mine) { let l = rcell.get(c); if (!l) rcell.set(c, l = []); l.push(ri); } });
  const pickRoad = f => { const ci = Math.floor(f.x / RC), cj = Math.floor(f.z / RC), k = ci * 8192 + cj; if (k !== pk) { pk = k; pool = []; cum = []; total = 0; const seen = new Set(); for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) for (const ri of rcell.get(i * 8192 + j) || []) if (!seen.has(ri)) { seen.add(ri); total += rlen[ri]; pool.push(ri); cum.push(total); } } if (!pool.length) return -1; const v = R() * total; let i = 0; while (cum[i] < v) i++; return pool[i]; };
  // lateral offset (to the right of the direction of travel) of a random lane; big vehicles keep to the right-hand lane
  const lane = (rd, big, velo) => {
    if (velo) { if (rd.j) return 14.6; if (rd.c === 1) { const lw = Math.min(3.3, (rd.w - 4.2) / rd.l); return (rd.o ? rd.l / 2 : Math.max(1, Math.floor(rd.l / 2))) * lw - 0.3; } return rd.o && rd.l <= 1 ? 0.75 : rd.w / 4 + 1.2; }
    if (rd.j) return (Math.floor(R() * (big ? 2 : 6)) + (big ? 4 : 0) - 2.5) * 5.2;
    if (rd.c === 1) { const lw = Math.min(3.3, (rd.w - 4.2) / rd.l); if (rd.o) { const k = big ? rd.l - 1 : Math.floor(R() * rd.l); return (k - (rd.l - 1) / 2) * lw; } const n = Math.max(1, Math.floor(rd.l / 2)), k = big ? n - 1 : Math.floor(R() * n); return (k + 0.5) * lw; }
    return rd.o ? (rd.l > 1 ? (Math.floor(R() * rd.l) - (rd.l - 1) / 2) * 3 : -0.8) : rd.w / 4;
  };

  // ---------- models ----------
  /* One pool per model, all with the same material (uber.js): the paint, the skins, the lamps and the wheels are in the vertices.
     cast: what stands in for the vehicles in the shadow map around the player (a plain volume is enough). */
  const TYPES = {}, KIDS = Object.keys(CARS), fleet = fleetMaterial({ ...opt.skins, glow: opt.glow, shine: opt.shine }, { phys: !opt.touch }), LAMPS = new Map([[VM.head, 1], [VM.tail, 2], [VM.amber, 3], [VM.flash, 4]]);
  const def = (k, group, len, wid, cap, cols, of) => { const read = m => ({ tint: m.userData.tint || 0, lamp: LAMPS.get(m) || 0, layer: m.userData.skin ?? (m.userData.rim ? KIDS.length : null), skip: m === VM.blob, ...(of ? of(m) : null) }), pool = new Pool(bakeModel(group, read), fleet, cap, { iA: 4, iB: 4, iD: 4, i0: '4c', i1: '4c', i2: '4c', i3: '4c' }); scene.add(pool.mesh); TYPES[k] = { k, pool, len, wid, H: 1.5, cap, cols, n: 0 }; return TYPES[k]; };
  const CAPS = { city: 34, hatch: 38, saloon: 30, estate: 22, suv: 30, coupe: 14, kangoo: 20, van: 24, taxi: 10, police: 14, sport: 6, cabrio: 8, retro: 12, micro: 14, ev: 18, limo: 8, pickup: 8, truck: 8, ambul: 4, poste: 6, benne: 3, bus: 6 }, cols = (...l) => l.map(h => new THREE.Color(h)), SPECIAL = { taxi: cols(0x0e0f11, 0x0e0f11, 0x2a2d31, 0x9a9da1), police: cols(0xf1f1ee), ambul: cols(0xf4f4f0), poste: cols(0xf2c81e), benne: cols(0x3f9a4c), bus: BUS_COLS, truck: cols(0xe9e9e5, 0x1d3f6f, 0xb3261e), sport: cols(0xd01c12, 0xe8a30c, 0x1257c8, 0x101113, 0x8fc31f), cabrio: cols(0x9a1d1a, 0x16294a, 0xe9e4d2, 0x1f4a37, 0x5a7f9c), retro: cols(0x86b5b0, 0xd9c9a3, 0xb8452e, 0x9dbfd0, 0x3f5f4a), micro: cols(0xa9b3b8, 0xf0a81c, 0x2f5588, 0xe9e9e5, 0x5f9a4a), limo: cols(0x0e0f11, 0x15171a, 0x3a3d42, 0x16294a), ev: cols(0xe9e9e5, 0x3b5d86, 0x15171a, 0x8f9397, 0x7a1418) };
  for (const k in CARS) Object.assign(def(k, buildCar(CARS[k], VM, opt.touch ? 0 : 1, KIDS.indexOf(k)), CARS[k].L, CARS[k].W, CAPS[k] || 16, SPECIAL[k] || CAR_COLS), { H: CARS[k].H, box: CARS[k].rw > 0.85, axle: CARS[k].ax[0] - CARS[k].ax[1] });
  // Two-wheelers built from the game's own bike: the paint and the rider's jacket, trousers and helmet take a colour per instance,
  // so the friends of a multiplayer room (and the traffic) do not all look alike. 'motoP' is the same machine parked, nobody on it.
  const bikeType = (k, cap, empty, model = 'roadster', look = {}) => {
    const b = buildBike({ model, paint: 0xffffff, rider: look }, 1), mm = b.mats; if (empty) b.rider.removeFromParent(); for (const m of [mm.paint, mm.paintD, mm.jacket, mm.helmet, mm.jeans]) m.color.set(0xffffff); b.update({ x: 0, y: 0, z: 0, a: 0, v: 0 }, 0.016); b.group.position.set(0, 0, 0); b.group.rotation.set(0, 0, 0);
    const lamp = new Map([[mm.tail, 2], [mm.head, 1]]), tint = new Map([[mm.paint, 1], [mm.paintD, 1], [mm.jacket, 2], [mm.jeans, 3], [mm.helmet, 4]]); Object.assign(def(k, b.group, 2.2, 0.8, cap, MOTO_COLS, m => ({ tint: tint.get(m) || 0, lamp: lamp.get(m) || 0 })), { two: 1, H: empty ? 1.1 : 1.6, empty });
  };
  bikeType('moto', 14); bikeType('motoP', 12, true); bikeType('motoS', 8, false, 'sport'); bikeType('motoT', 6, false, 'trail'); bikeType('motoC', 6, false, 'custom');
  bikeType('scoot', 14, false, 'scoot', { helmet: 'jet' }); bikeType('scootL', 8, false, 'scoot', { helmet: 'jet', jacket: 'hoodie', pack: 'cube' }); bikeType('scootP', 12, true, 'scoot'); bikeType('motoA', 6, false, 'aventure'); bikeType('motoF', 6, false, 'fighter'); bikeType('motoM', 6, false, 'maxi'); bikeType('motoG', 4, false, 'bagger'); bikeType('motoV', 5, true, 'volt'); bikeType('motoAP', 6, true, 'aventure');
  def('velo', velo(), 1.8, 0.6, 12, TOPS); for (const k in TYPES) TYPES[k].key = k;
  // shadows: a car, a box on wheels, a rider and an empty machine stand in for all the others; and a soft dark patch under each
  const unit = (() => { const m = std({}), g = new THREE.Group(), add = (geo, ...at) => { const o = new THREE.Mesh(geo, m); o.position.set(...at); g.add(o); }, taper = (geo, k, front = 0) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (0.72 + front)); } return geo; };
    add(new THREE.BoxGeometry(0.98, 0.44, 0.98), 0, 0.38, 0); add(taper(new THREE.BoxGeometry(0.9, 0.42, 0.62), 0.8), 0, 0.79, -0.06); for (const z of [0.31, -0.3]) add(new THREE.BoxGeometry(0.96, 0.3, 0.13), 0, 0.15, z); const car = bakeModel(g); g.clear(); add(new THREE.BoxGeometry(0.98, 0.86, 0.99), 0, 0.57, 0); for (const z of [0.3, -0.3]) add(new THREE.BoxGeometry(0.96, 0.3, 0.09), 0, 0.15, z); return [car, bakeModel(g)]; })();
  const shade = fleetMaterial({ glow: opt.glow }, { solid: true }), cast = [unit[0], unit[1], TYPES.moto.pool.g, TYPES.motoP.pool.g].map((g, i) => { const geo = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'aC', 'aM']) geo.setAttribute(k, g.attributes[k]); const q = new Pool(geo, shade, 40, { iA: 4, iB: 4 }, { cast: true, layer: 2 }); q.unit = i < 2; scene.add(q.mesh); return q; });
  const blobs = new Pool(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.03, 0), blobMaterial(blobT), 220, { iA: 4, iB: 4 }, { receive: false }); blobs.mesh.renderOrder = 1; scene.add(blobs.mesh);


  // ---------- moving vehicles ----------
  const veh = [], mix = opt.touch ? { city: 3, hatch: 3, saloon: 2, estate: 1, suv: 2, ev: 2, retro: 1, micro: 1, cabrio: 1, sport: 1, kangoo: 1, van: 1, truck: 1, taxi: 2, bus: 2, moto: 1, motoS: 1, motoA: 1, motoM: 1, scoot: 2, scootL: 2, velo: 5 } : { city: 5, hatch: 6, saloon: 4, estate: 2, suv: 4, ev: 3, coupe: 2, sport: 1, cabrio: 1, retro: 1, micro: 2, limo: 1, pickup: 1, kangoo: 2, poste: 1, van: 3, truck: 2, ambul: 1, benne: 1, taxi: 3, bus: 4, moto: 2, motoS: 2, motoT: 1, motoC: 1, motoA: 1, motoF: 1, motoM: 2, motoG: 1, scoot: 3, scootL: 3, velo: 9 };
  for (const k in mix) for (let i = 0; i < mix[k]; i++) veh.push({ type: TYPES[k], big: /^(bus|truck|benne)$/.test(k), moto: !!TYPES[k].two, velo: k === 'velo', len: TYPES[k].len, wid: TYPES[k].wid, col: TYPES[k].cols[Math.floor(R() * TYPES[k].cols.length)], vmax: (/^(bus|truck|benne)$/.test(k) ? 9.5 : k === 'sport' ? 13.5 : /^moto/.test(k) ? 14 : /^scoot/.test(k) ? 11.5 : k === 'velo' ? 5.3 : 11.5) * (0.88 + R() * 0.26), top: TYPES[k].two ? TOPS[(i * 5 + veh.length) % TOPS.length] : null, helm: TYPES[k].two ? HELMS[(i + veh.length) % HELMS.length] : null, on: false, x: 0, z: 0, a: 0, v: 0, stuck: 0, free: 0 });
  const place = v => { const rd = roads[v.r], i = v.i, j = i + v.dir, ax = rd.p[i * 2], az = rd.p[i * 2 + 1], dx = rd.p[j * 2] - ax, dz = rd.p[j * 2 + 1] - az, L = Math.hypot(dx, dz) || 1e-6, ux = dx / L, uz = dz / L; v.L = L; v.ux = ux; v.uz = uz; v.tx = ax + ux * v.t - uz * v.off; v.tz = az + uz * v.t + ux * v.off; };
  const turn = v => {                                                   // at a junction: carry on, or take one of the streets that leave it
    const rd = roads[v.r], j = v.i + v.dir, x = rd.p[j * 2], z = rd.p[j * 2 + 1], opts = []; if (Math.abs(x) > lim || Math.abs(z) > lim) return false;
    const push = (r2, i2, d2, w) => { const q = roads[r2], k = i2 + d2; if (k < 0 || k >= q.n2) return; const ex = q.p[k * 2] - x, ez = q.p[k * 2 + 1] - z, l = Math.hypot(ex, ez) || 1; if ((ex * v.ux + ez * v.uz) / l < -0.3) return; if (v.big && q.c > 1) w *= 0.03; opts.push([r2, i2, d2, w]); };
    push(v.r, j, v.dir, rd.j ? 2.2 : 5);
    for (const [r2, i2] of nodes.get(key(x, z)) || []) { if (r2 === v.r) continue; const q = roads[r2]; push(r2, i2, 1, q.j ? 3 : 1); if (!q.o) push(r2, i2, -1, 1); }
    if (!opts.length) return false; let s = 0; for (const o of opts) s += o[3]; let pick = R() * s, c = opts[0]; for (const o of opts) { if ((pick -= o[3]) <= 0) { c = o; break; } }
    const q = roads[c[0]]; if (c[0] !== v.r && !(q.n === rd.n && q.o === rd.o && q.l === rd.l)) v.off = lane(q, v.big, v.velo) + (v.moto ? 1.5 : 0); v.r = c[0]; v.i = c[1]; v.dir = c[2]; return true;
  };
  let calm = 0; const spawn = (v, f, init) => { if (calm && !init && R() < calm) { v.on = false; return; }
    for (let n = 0; n < 30; n++) {
      const ri = pickRoad(f); if (ri < 0) break; const rd = roads[ri]; if (v.big && rd.c > 1) continue; const i = Math.floor(R() * (rd.n2 - 1)), dir = rd.o || R() < 0.5 ? 1 : -1;
      v.r = ri; v.dir = dir; v.i = dir > 0 ? i : i + 1; v.t = 0; v.off = lane(rd, v.big, v.velo) + (v.moto ? 1.5 : 0); place(v); v.t = R() * v.L; place(v);
      const dx = v.tx - f.x, dz = v.tz - f.z, d = Math.hypot(dx, dz); if (d < (init ? 40 : 95) || d > 300 || Math.abs(v.tx) > lim - 10 || Math.abs(v.tz) > lim - 10) continue;
      if (!init && d < 210 && (dx * f.fx + dz * f.fz) / d > 0.45) continue;                                    // never pop up in front of the camera
      if (veh.some(o => o !== v && o.on && Math.hypot(o.x - v.tx, o.z - v.tz) < 15)) continue;
      if (v.type0) { v.type = v.type0; v.type0 = null; } v.dm = null; v.phys = null; v.dead = v.tip = v.roll = v.hitT = 0; v.x = v.tx; v.z = v.tz; v.a = Math.atan2(v.ux, v.uz); v.v = init ? v.vmax * 0.6 : 0; v.on = true; v.stuck = 0; return;
    }
    v.on = false;
  };

  // ---------- parked cars: slots along the kerbs, only the nearest ones are drawn ----------
  const segNear = segIndex(segs, 80, 30), crossNear = pointIndex(D.x, 4);
  const slots = [], kinds = ['city', 'city', 'hatch', 'hatch', 'hatch', 'saloon', 'saloon', 'estate', 'suv', 'suv', 'ev', 'ev', 'coupe', 'cabrio', 'retro', 'micro', 'micro', 'limo', 'pickup', 'sport', 'kangoo', 'kangoo', 'van', 'van', 'scootP', 'scootP', 'motoP', 'motoAP', 'motoV'];
  roads.forEach((rd, ri) => {
    if (!drive(rd) || rd.j || /Champs|Grande Arm/.test(rd.n)) return; const sides = rd.c === 1 ? [1, -1] : rd.o && rd.l <= 1 ? [1] : []; let s0 = 0;
    for (let i = 0; i + 1 < rd.n2; i++) {
      const ax = rd.p[i * 2], az = rd.p[i * 2 + 1], dx = rd.p[i * 2 + 2] - ax, dz = rd.p[i * 2 + 3] - az, L = Math.hypot(dx, dz); if (L < 0.1) continue; const ux = dx / L, uz = dz / L;
      for (let d = 5.8 - (s0 % 5.8); d < L; d += 5.8) for (const sd of sides) {
        if (R() > 0.6) continue; const o = sd * (rd.w / 2 - 1.08), x = ax + ux * d - uz * o, z = az + uz * d + ux * o; if (Math.abs(x) > D.R + 25 || Math.abs(z) > D.R + 25) continue;
        if (segNear.at(x, z).some(q => q[5] !== ri && q[7] < 4 && q[6] !== rd.n && segDist(x, z, q[0], q[1], q[2], q[3]) < q[4] + 5)) continue;
        if (crossNear.near(x, z, 6.5) || world.kerb(x, z) || world.hit(x, z, 1)) continue;
        const t = TYPES[kinds[Math.floor(R() * kinds.length)]]; slots.push({ x, z, a: Math.atan2(ux, uz) + (sd < 0 && !rd.o ? Math.PI : 0) + (R() - 0.5) * 0.05, type: t, len: t.len, wid: t.wid, col: CAR_COLS[Math.floor(R() * CAR_COLS.length)] });
      }
      s0 += L;
    }
  });
  let parked = [], pT = 0;

  // ---------- traffic lights: the streets that run one way and those that cross them take turns (0 green, 1 amber, 2 red) ----------
  const CYCLE = 26; let sT = 3; const lightOf = ph => { const t = (sT + ph * CYCLE / 2) % CYCLE; return t < 10.5 ? 0 : t < 13 ? 1 : 2; }, stops = new Map();
  for (let i = 0; i < D.f.length; i += 2) { const x = D.f[i], z = D.f[i + 1]; for (const s of segNear.at(x, z)) { if (segDist(x, z, s[0], s[1], s[2], s[3]) > 3.5) continue; const rd = roads[s[5]]; if (!rd || rd.j) continue; const dx = s[2] - s[0], dz = s[3] - s[1], l = Math.hypot(dx, dz) || 1, u = ((x - s[0]) * dx + (z - s[1]) * dz) / l; let k = -1; for (let q = 0; q + 1 < rd.n2; q++) if (rd.p[q * 2] === s[0] && rd.p[q * 2 + 1] === s[1]) { k = q; break; } if (k < 0) continue; if (!stops.has(s[5])) stops.set(s[5], []); stops.get(s[5]).push([k, Math.max(0, Math.min(l, u)), Math.abs(dx) > Math.abs(dz) ? 0 : 1]); } }
  // metres to the next light that is not green on the way of v, or a large number
  const redAhead = v => { const l = stops.get(v.r); if (!l) return 1e9; let best = 1e9; const rd = roads[v.r], len = i => Math.hypot(rd.p[i * 2 + 2] - rd.p[i * 2], rd.p[i * 2 + 3] - rd.p[i * 2 + 1]), at = v.dir > 0 ? v.i : v.i - 1; for (const [k, u, ph] of l) { const n = (k - at) * v.dir; if (n < 0 || n > 3) continue; const s = lightOf(ph); if (!s) continue; let d = v.dir > 0 ? u : len(k) - u; if (n) { for (let q = 0; q < n; q++) d += len(at + q * v.dir); } d -= v.t; if (d > 2.2 && d < best && !(s === 1 && d < v.v * 1.6)) best = d; } return best; };

  // ---------- pedestrians: they follow the pavement on either side of a street ----------
  const peds = []; for (let i = 0; i < (opt.peds || 60); i++) peds.push({ on: false, x: 0, z: 0, a: 0, ph: R() * 6, sp: 1.05 + R() * 0.55, s: 0.93 + R() * 0.14, top: TOPS[Math.floor(R() * TOPS.length)], leg: LEGS[Math.floor(R() * LEGS.length)], skin: SKIN[Math.floor(R() * SKIN.length)], y: 0.15, bad: 0, walker: true, still: ['idle', 'idle', 'phone', 'call'][Math.floor(R() * 4)] });
  const pedSpawn = (p, f, init) => {
    for (let n = 0; n < 24; n++) {
      const ri = pickRoad(f); if (ri < 0) break; const rd = roads[ri]; if (rd.j) continue; const i = Math.floor(R() * (rd.n2 - 1)); p.r = ri; p.dir = R() < 0.5 ? 1 : -1; p.i = p.dir > 0 ? i : i + 1; p.off = (R() < 0.5 ? 1 : -1) * (rd.w / 2 + 1.3 + R() * 1.7); p.t = 0; place(p); p.t = R() * p.L; place(p);
      const d = Math.hypot(p.tx - f.x, p.tz - f.z); if (d < (init ? 6 : 22) || d > 135 || !world.kerb(p.tx, p.tz) || world.hit(p.tx, p.tz, 0.5)) continue;
      p.x = p.tx; p.z = p.tz; p.a = Math.atan2(p.ux, p.uz); p.on = true; p.helm = null; p.bad = 0; p.air = null; p.down = p.hold = p.flee = p.lie = p.ox = p.oz = p.jx = p.jz = 0; return;
    }
    p.on = false;
  };

  const Fw = new THREE.Vector3(); let tally = 0;
  const obb = (o, x, z, rad) => { const dx = x - o.x, dz = z - o.z, s = Math.sin(o.a), c = Math.cos(o.a); return Math.abs(dx * s + dz * c) < o.len / 2 + rad && Math.abs(dx * c - dz * s) < o.wid / 2 + rad; };
  // back to the lane after a shock: from where it stands, to the nearest point of its street
  const rejoin = v => { const rd = roads[v.r], i = v.i, j = i + v.dir, ax = rd.p[i * 2], az = rd.p[i * 2 + 1], dx = rd.p[j * 2] - ax, dz = rd.p[j * 2 + 1] - az, L = Math.hypot(dx, dz) || 1; v.t = Math.max(0, Math.min(L - 0.1, ((v.x - ax) * dx + (v.z - az) * dz) / L + 3)); place(v); };
  let first = true, tick = 0, law = null; const extras = [], hard = [], guests = [], peersB = [], fixed = [], ev = [];                       // mission actors (escort, rival, patrol car...) drawn with the same models

  return {
    // fewer vehicles on the road (0: the usual number, 0.6: more than half of them stay away); those out of sight leave at once
    set calm(k) { if (k === calm) return; calm = k; if (k) veh.forEach((v, i) => { if (v.on && !v.phys && i % 10 < k * 10 && Math.hypot(v.x - (veh.fx || 0), v.z - (veh.fz || 0)) > 75) v.on = false; }); }, get calm() { return calm; },
    fleet, veh, peds, slots, extras, hard, light: lightOf, stops, guests, peersB, fixed, ev, types: TYPES,
    // night: 0..1, headlamps and tail lamps shine harder in the dark
// a rider thrown from his machine becomes a passer-by; a body that has stopped moving goes back to its driver, or stays as a wreck
seat(p, o) { p.r = o.r; p.i = o.i; p.dir = o.dir; p.t = o.t || 0; p.off = (o.off < 0 ? -1 : 1) * (roads[o.r].w / 2 + 1.6); place(p); Object.assign(p, { on: true, helm: o.helm || SHELL, x: o.x, z: o.z, a: o.a, y: 0.6, bad: 0, lie: 0, hold: 0, flee: 0, ox: 0, oz: 0, jx: 0, jz: 0 }); },
settle(o) { if (!veh.includes(o)) return; if (o.type.two) return; const hp = o.dm ? o.dm.hp : 1; if (hp < 0.36 || Math.hypot(o.x - o.tx, o.z - o.tz) > 14) o.dead = 1; else o.hitT = 2.5 + R() * 4; },
get drawn() { return tally; }, set siren(v) { law = v; },
    // nearest contact with a vehicle, a parked car or a pedestrian: { nx, nz, kind, o }, the normal points towards (x, z)
    probe(x, z, rad) {
      let best = null, bd = -1;
      const box = (o, kind) => { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) > 9 || Math.abs(dz) > 9) return; const s = Math.sin(o.a), c = Math.cos(o.a), lf = dx * s + dz * c, ls = dx * c - dz * s, pf = o.len / 2 + rad - Math.abs(lf), ps = o.wid / 2 + rad - Math.abs(ls); if (pf <= 0 || ps <= 0) return; const d = Math.min(pf, ps); if (d <= bd) return; bd = d; const g = pf < ps ? Math.sign(lf) || 1 : Math.sign(ls) || 1; best = pf < ps ? { nx: s * g, nz: c * g, kind, o } : { nx: c * g, nz: -s * g, kind, o }; };
      for (const v of veh) if (v.on && !v.roll) box(v, 'veh'); for (const s of parked) box(s, 'parked'); for (const e of fixed) box(e, 'parked'); for (const e of hard) box(e, 'veh');
      for (const p of peds) if (p.on && !(p.down > 0)) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), pen = rad + 0.3 - d; if (pen > 0 && pen > bd) { bd = pen; best = { nx: dx / (d || 1), nz: dz / (d || 1), kind: 'ped', o: p }; } }
      return best;
    },
    // the nearest vehicle that could be taken from where (x, z) stands: a parked car, or one stopped in the traffic (not a bus)
    nearVehicle(x, z, rad) { let best = null, bd = 1e9; const test = (o, src) => { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) > 8 || Math.abs(dz) > 8) return; const s = Math.sin(o.a), c = Math.cos(o.a), pf = o.len / 2 + rad - Math.abs(dx * s + dz * c), ps = o.wid / 2 + rad - Math.abs(dx * c - dz * s), d = Math.hypot(dx, dz); if (pf > 0 && ps > 0 && d < bd) { bd = d; best = { o, src }; } }; for (const v of veh) if (v.on && v.v < 1.5) test(v, 'traffic'); for (const q of parked) test(q, 'parked'); return best; },
    // remove it from the street for good (the caller draws and drives it from now on)
    take(o) { const i = slots.indexOf(o); if (i >= 0) { slots.splice(i, 1); parked = parked.filter(q => q !== o); } else if (veh.includes(o)) { if (!o.on) return null; o.on = false; o.hitT = 0; o.roll = 0; } else return null; return { key: o.type.key, type: o.type, col: o.col, x: o.x, z: o.z, a: o.a, len: o.len, wid: o.wid }; },
    pedNear(x, z, r) { let best = null, bd = r; for (const p of peds) if (p.on && !(p.down > 0)) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return best; },
    parkedNear(x, z, r) { let best = null, bd = r; for (const s of parked) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } } return best; }, get parked() { return parked; },
    hit(x, z, rad) { for (const v of veh) if (v.on && obb(v, x, z, rad)) return true; for (const s of parked) if (obb(s, x, z, rad)) return true; for (const p of peds) if (p.on && !(p.down > 0) && Math.hypot(p.x - x, p.z - z) < rad + 0.3) return true; return false; },
    // f: { x, z, fx, fz } what the life gathers around (the rider, or the centre of the drone view); me: the player's bike
    update(dt, f, me, walker) {
      tick++; sT += dt; veh.fx = f.x; veh.fz = f.z;
      for (const v of veh) {
        if (!v.on) { if (first || (tick + veh.indexOf(v)) % 45 === 0) spawn(v, f, first); continue; }
        { const far = Math.hypot(v.x - f.x, v.z - f.z); if (far > 335 || (v.dead && far > 170) || (v.tip && !v.phys && (v.gone = (v.gone || 0) + dt) > 45 && far > 60)) { v.gone = 0; spawn(v, f, false); continue; } }
        if (v.phys || v.dead || v.tip) continue;                                                  // knocked off its rails (crash.js moves it), or a wreck that stays where it is
        const rd = roads[v.r], fx = Math.sin(v.a), fz = Math.cos(v.a); let vt = v.vmax * (rd.j ? 0.72 : rd.c === 1 ? 1 : 0.6), gap = 1e9, mine = 1e9;
        const see = (ox, oz, half, ow) => { const dx = ox - v.x, dz = oz - v.z, fw = dx * fx + dz * fz; if (fw <= 0 || fw > 34 || Math.abs(dx * fz - dz * fx) > (v.wid + ow) / 2 + (ow < 0.7 || v.wid < 0.7 ? 0 : 0.15)) return 1e9; return fw - v.len / 2 - half; };
        let queue = false; for (const o of veh) if (o !== v && o.on) { const s = see(o.x, o.z, o.len / 2, o.wid); if (s < gap) { gap = s; queue = !!o.red; } } const stop = v.velo && R() < 0.4 ? 1e9 : redAhead(v); v.red = (stop < 12 || (queue && gap < 8)) && v.v < 2;          // waiting at a light, or behind someone who is
        if (me) mine = see(me.x, me.z, 1.1, 0.9); if (walker) mine = Math.min(mine, see(walker.x, walker.z, 0.3, 0.6));
        if (v.hitT > 0) { v.hitT -= dt; vt = 0; if (v.hitT <= 0) rejoin(v); }
        if (mine < 5 && v.v < 0.4 && !(v.hitT > 0)) { v.wait = (v.wait || 0) + dt; if (me && me.parked && v.wait > 3) { v.free = 2.5; v.wait = 0; }        /* a bike left at the kerb: drivers go round it */ else if (v.wait > 4) { v.wait = -6 - R() * 6; v.honks = (v.honks || 0) + 1; if (v.honks < 4) ev.push({ k: 'honk', x: v.x, z: v.z, big: v.big }); } } else if (v.wait > 0) { v.wait = 0; v.honks = 0; } else if (v.wait < 0) v.wait += dt;
        if (v.v < 0.3 && gap < 3 && mine > 3 && !v.red) { v.stuck += dt; if (v.stuck > 5) { v.free = 1.8; v.stuck = 0; } } else v.stuck = 0;       // two drivers waiting for each other: one of them goes
        if (v.free > 0) { v.free -= dt; gap = 1e9; }
        gap = Math.min(gap, mine); if (gap < 1e9) vt = Math.min(vt, Math.max(0, (gap - 2) * 0.8)); if (stop < 40) vt = Math.min(vt, Math.max(0, (stop - 4) * 0.75)); if (law) { const d = Math.hypot(law.x - v.x, law.z - v.z); if (d < 26 && gap > 6) vt = Math.min(vt, 3); }          /* a siren close by: they slow down */
        v.v += clamp(vt - v.v, -7.5 * dt, 2.4 * dt); v.t += v.v * dt; let alive = true;
        while (v.t >= v.L) { v.t -= v.L; if (!turn(v)) { alive = false; break; } place(v); }
        if (!alive) { spawn(v, f, false); continue; }
        place(v); const k = Math.min(1, dt * (v.v / 2.4 + 0.4)), mx = v.tx - v.x, mz = v.tz - v.z; if (mx * mx + mz * mz > 0.2) v.a += wrap(Math.atan2(mx, mz) - v.a) * Math.min(1, dt * 5); v.x += mx * k; v.z += mz * k;
      }
      first = false;
      if ((pT -= dt) <= 0) { pT = 0.4; parked = slots.filter(s => (s.d = Math.hypot(s.x - f.x, s.z - f.z)) < 150).sort((a, b) => a.d - b.d).slice(0, opt.touch ? 40 : 64); }
      // only what the camera can see is drawn; only what is close casts a shadow
      const cam = opt.camera, cx = cam.position.x, cz = cam.position.z; cam.getWorldDirection(Fw); const fl = Math.hypot(Fw.x, Fw.z), low = fl > 0.5 && cam.position.y < 40, ux = Fw.x / (fl || 1), uz = Fw.z / (fl || 1); for (const k in TYPES) TYPES[k].pool.n = 0; for (const c of cast) c.n = 0; blobs.n = 0; tally = 0;
      const dark = (x, y, z, a, w, l, k) => { if (blobs.n >= blobs.cap) return; const i = blobs.n++ * 4, A = blobs.a.iA, B = blobs.a.iB; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = a; B[i] = w; B[i + 1] = l; B[i + 2] = k; };
      const put = o => {
        const T = o.type, dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz), P = T.pool; T.n++; const y = o.y || 0;
        if (o.px !== undefined) { const mv = (o.x - o.px) * Math.sin(o.a) + (o.z - o.pz) * Math.cos(o.a); if (Math.abs(mv) < 3) { o.roll2 = (o.roll2 || 0) + mv; const da = wrap(o.a - o.pa), want = Math.abs(mv) > 0.002 ? clamp(da * (T.axle || 1.4) / mv, -0.6, 0.6) : (o.st || 0); o.st = (o.st || 0) + (want - (o.st || 0)) * Math.min(1, dt * 7); const v = mv / Math.max(dt, 0.004), slow = v < (o.vv || 0) - 0.02 || (T.two ? false : v < 0.3); o.vv = (o.vv || 0) + (v - (o.vv || 0)) * Math.min(1, dt * 9); o.bk = (o.bk || 0) + ((slow && !o.dead ? 1 : 0) - (o.bk || 0)) * Math.min(1, dt * 10); } else o.roll2 = o.roll2 || 0; } o.px = o.x; o.pz = o.z; o.pa = o.a;
        if (d < 30) { const c = cast[T.two ? (T.empty ? 3 : 2) : T.box ? 1 : 0]; if (T.k !== 'velo' && c.n < c.cap) { const i = c.n++ * 4; c.a.iA[i] = o.x; c.a.iA[i + 1] = y; c.a.iA[i + 2] = o.z; c.a.iA[i + 3] = o.a; c.a.iB[i] = o.roll || 0; c.a.iB[i + 1] = c.unit ? T.wid : 1; c.a.iB[i + 2] = c.unit ? T.H : 1; c.a.iB[i + 3] = c.unit ? T.len : 1; } }
        if (P.n >= P.cap || (low && d > 14 && dx * ux + dz * uz < d * 0.42 - 6)) return; const i = P.n++ * 4, A = P.a.iA, B = P.a.iB; A[i] = o.x; A[i + 1] = y; A[i + 2] = o.z; A[i + 3] = o.a; B[i] = o.roll || 0; B[i + 1] = o.st || 0; B[i + 2] = o.roll2 || 0; B[i + 3] = o.parked ? 0 : o.bk || 0; { const D = P.a.iD, q = o.dm; D[i] = q ? q.f : 0; D[i + 1] = q ? q.b : 0; D[i + 2] = q ? Math.floor(q.r * 63) + Math.min(0.98, q.l) : 0; D[i + 3] = q && q.burnt ? -T.len / 2 : T.len / 2; } colour(P.a.i0, i / 4, o.dm && o.dm.burnt ? SOOT : o.col); tally++;
        if (T.two) { colour(P.a.i1, i / 4, o.top || JACKET); colour(P.a.i2, i / 4, o.leg || JEANS); colour(P.a.i3, i / 4, o.helm || SHELL); }
        if (d < 120) dark(o.x, y, o.z, o.a, T.wid + (T.two ? 0.5 : 0.75), T.len + 0.6, T.two ? 0.55 : 1);
      };
      for (const k in TYPES) TYPES[k].n = 0;
      for (const v of veh) if (v.on) put(v); for (const e of extras) put(e); for (const e of peersB) if (!e.hide) put(e); for (const e of fixed) put(e); for (const s of parked) put(s);
      for (const k in TYPES) TYPES[k].pool.flush(); for (const c of cast) c.flush();
      // people
      const C = opt.crowd && opt.crowd.c, drawPed = p => { if (C) { C.put(p); if (!p.sit && !((p.y || 0) > 1.2) && Math.hypot(p.x - cx, p.z - cz) < 32) dark(p.x, p.y || 0, p.z, p.a, p.lie ? 0.9 : 0.75, p.lie ? 2 : 0.75, 0.5); } }; if (C) C.begin(cam, dt);
      for (const p of peds) {
        if (!p.on) { if (tick % 20 === 0 || tick < 3) pedSpawn(p, f, tick < 3); continue; }
        if (Math.hypot(p.x - f.x, p.z - f.z) > 150 || p.bad > 8) { pedSpawn(p, f, false); continue; }
        if (p.air) { const q = p.air, nx = p.x + q.vx * dt, nz = p.z + q.vz * dt; if (world.hit(nx, nz, 0.25)) { q.vx *= -0.25; q.vz *= -0.25; } else { p.x = nx; p.z = nz; } q.vy -= 9.8 * dt; p.y += q.vy * dt; p.a += q.w * dt; p.lie = Math.min(1, (p.lie || 0) + dt * 6); const g = world.kerb(p.x, p.z); if (p.y <= g) { p.y = g; if (q.vy < -2) { q.vy *= -0.28; q.w *= 0.5; } else q.vy = 0; const k = Math.max(0, 1 - 4.2 * dt); q.vx *= k; q.vz *= k; q.w *= k; if (Math.hypot(q.vx, q.vz) < 0.35 && !q.vy) { p.air = null; p.ox = p.x - p.tx; p.oz = p.z - p.tz; p.jx = p.ox; p.jz = p.oz; } } drawPed(p); continue; }
        if (p.down > 0) { p.down -= dt; p.lie = p.down > 0.5 ? Math.min(1, (p.lie || 0) + dt * 5) : Math.max(0, p.down * 2); if (p.down <= 0) { p.lie = 0; p.flee = 5; } drawPed(p); continue; }      // knocked over: lies there, then gets up and hurries off
        if (p.hold > 0) { p.hold -= dt; drawPed(p); continue; }                                    // stopped to talk
        const run = p.flee > 0 ? 2.7 : 1; if (p.flee > 0) p.flee -= dt;
        if (me && me.v > 4) { const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz), fx = Math.sin(me.a), fz = Math.cos(me.a), fw = dx * fx + dz * fz, sd = dx * fz - dz * fx; if (d < 9 && fw > 0 && Math.abs(sd) < 1.5) { const g = Math.sign(sd) || 1; p.jx = fz * g * 1.9; p.jz = -fx * g * 1.9; p.flee = Math.max(p.flee || 0, 1.5); } }       // a bike is coming straight at them: jump aside
        const kx = (p.jx || 0) - (p.ox || 0), kz = (p.jz || 0) - (p.oz || 0), kl = Math.hypot(kx, kz); if (kl > 0.01) { const st = Math.min(kl, 5 * dt), ox = (p.ox || 0) + kx / kl * st, oz = (p.oz || 0) + kz / kl * st; if (!world.hit(p.x - (p.ox || 0) + ox, p.z - (p.oz || 0) + oz, 0.3)) { p.ox = ox; p.oz = oz; } else { p.jx = p.ox; p.jz = p.oz; } } p.jx = (p.jx || 0) * (1 - Math.min(1, dt * 0.9)); p.jz = (p.jz || 0) * (1 - Math.min(1, dt * 0.9));
        p.t += p.sp * run * dt; if (p.t >= p.L) { p.t -= p.L; const j = p.i + p.dir, k = j + p.dir; p.i = j; if (k < 0 || k >= roads[p.r].n2) { p.dir = -p.dir; p.off = -p.off; } }
        place(p); const nx = p.tx, nz = p.tz;
        if (world.hit(nx, nz, 0.35)) { p.i += p.dir; p.dir = -p.dir; p.off = -p.off; p.t = Math.max(0, p.L - p.t); p.bad += 2; place(p); } else { const ax = nx + (p.ox || 0), az = nz + (p.oz || 0); if (Math.hypot(ax - p.x, az - p.z) > 0.004) p.a += wrap(Math.atan2(ax - p.x, az - p.z) - p.a) * Math.min(1, dt * 6); p.x = ax; p.z = az; }
        const kb = world.kerb(p.x, p.z); p.bad = kb ? Math.max(0, p.bad - dt) : p.bad + dt; p.y += (kb - p.y) * Math.min(1, dt * 10); p.ph += p.sp * run * dt * 4.4;
        drawPed(p);
      }
      for (const q of guests) drawPed(q);                              // the player on foot, friends on foot, mission characters
if (C) C.end(); if (me && !me.hidden) dark(me.x, me.yk || 0, me.z, me.a, 1.15, 2.7, 0.6 / (1 + Math.max(0, (me.y || 0) - (me.yk || 0)) * 2)); blobs.flush();
    },
  };
}
