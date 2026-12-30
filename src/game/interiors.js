// Shop interiors: a small cut-away room per kind of shop, built the first time one walks in. The room stands far outside the map;
// the camera looks into it from the open side while the menu is on screen.
import * as THREE from 'three/webgpu';
import { abs, attribute, dot, float, floor, fract, max, mix, normalWorld, positionWorld, select, smoothstep, step, texture, uniform, vec2, vec3 } from 'three/tsl';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* What a surface is made of (attribute aK), drawn by the material below: 0 painted, 1 wood, 2 tiles, 3 plaster, 4 metal, 5 concrete, 6 leather */
const WOOD = 1, TILE = 2, PLASTER = 3, METAL = 4, STONE = 5, SKIN = 6;
const STYLE = {                       // floor: [colour A, colour B] chequered when two differ, and its matter; wall, counter, panelling
  bar: { floor: [0x1b1b1d, 0xcfc9ba], fk: TILE, wall: 0x7a2f26, dado: 0x3a2415, counter: 0x4a2d1a, top: 0xb8894a, ck: WOOD },
  bakery: { floor: [0xc98f63, 0xb87f55], fk: TILE, wall: 0xf1e7cf, dado: 0xd9c7a0, counter: 0xe9dcc0, top: 0xf7f1e3, ck: WOOD },
  garage: { floor: [0x6d6f72, 0x6d6f72], fk: STONE, wall: 0xa7adb2, dado: 0x34506e, counter: 0x2a4a7a, top: 0x8c8f93, ck: METAL },
  gear: { floor: [0x8a6a44, 0x7f603d], fk: WOOD, wall: 0x2a2e33, dado: 0x1a1c1f, counter: 0x24262a, top: 0xb98a4a, ck: WOOD },
  kiosk: { floor: [0x9a8060, 0x8c7456], fk: WOOD, wall: 0xe4d8bd, dado: 0x7a5a3a, counter: 0x7a1420, top: 0x4b3423, ck: WOOD },
  station: { floor: [0xcfd3d6, 0xe3e6e8], fk: TILE, wall: 0xf2f4f5, dado: 0x9fb2c2, counter: 0x1c2b3a, top: 0xdfe3e6, ck: 0 },
};
const LAMPS = [[-2.6, 2.28, 0.4], [0, 2.28, 0.4], [2.6, 2.28, 0.4]];
// one picture of clouds, read at several scales: the grain of the wood, the unevenness of plaster, the stains of concrete
function clouds() { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, L = [8, 16, 32, 64, 128].map(k => ({ k, v: Float32Array.from({ length: k * k }, r) })), at = (l, x, y) => { const k = l.k, u = x / n * k, v = y / n * k, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, f = t => t * t * (3 - 2 * t), q = (p, w) => l.v[((w % k) + k) % k * k + ((p % k) + k) % k]; return (q(i, j) * (1 - f(a)) + q(i + 1, j) * f(a)) * (1 - f(b)) + (q(i, j + 1) * (1 - f(a)) + q(i + 1, j + 1) * f(a)) * f(b); }; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0, w = 0.5; for (const l of L) { v += at(l, x, y) * w; w *= 0.5; } const i = (y * n + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.max(0, Math.min(255, (v - 0.48) * 330 + 128)); d.data[i + 3] = 255; } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
/* The matter and the light of a room. The hanging lamps are worked out in the material itself (three small sums) rather than being lights of the scene:
   one more light there would have every material of the city compiled again on the threshold of a shop. */
function roomMaterial(O) {
  const m = new THREE.MeshStandardNodeMaterial(), N = clouds(), k = attribute('aK', 'float'), p = positionWorld.sub(vec3(O.x, 0, O.z)), n = normalWorld, uvw = select(abs(n.y).greaterThan(0.6), p.xz, select(abs(n.x).greaterThan(0.6), p.zy, p.xy)), is = v => step(abs(k.sub(v)), 0.5), base = attribute('color', 'vec3');
  const grain = texture(N, uvw.mul(vec2(0.35, 2.6))).r, fine = texture(N, uvw.mul(1.7)).r, wide = texture(N, uvw.mul(0.23)).r, plank = fract(uvw.y.mul(6.4)), seam = smoothstep(float(0), float(0.05), plank).mul(smoothstep(float(1), float(0.95), plank)), tone = fract(floor(uvw.y.mul(6.4)).mul(0.618)), t2 = fract(uvw.mul(2)), grout = smoothstep(float(0), float(0.03), t2.x).mul(smoothstep(float(0), float(0.03), t2.y));
  const wood = grain.mul(0.75).add(0.55).mul(tone.mul(0.22).add(0.86)).mul(seam.mul(0.55).add(0.45)), tile = grout.mul(0.62).add(0.38).mul(fine.mul(0.16).add(0.92)), plaster = wide.mul(0.24).add(fine.mul(0.12)).add(0.82), stone = wide.mul(0.75).add(fine.mul(0.3)).add(0.42), hide = fine.mul(0.3).add(0.82);
  const f = float(1).sub(is(1)).sub(is(2)).sub(is(3)).sub(is(5)).sub(is(6)).max(0).add(is(1).mul(wood)).add(is(2).mul(tile)).add(is(3).mul(plaster)).add(is(5).mul(stone)).add(is(6).mul(hide)), corner = smoothstep(float(-0.05), float(0.5), p.y).mul(0.35).add(0.65), col = base.mul(f).mul(mix(float(1), corner, step(p.z, -3.1).max(step(4.1, abs(p.x))))); m.colorNode = col;
  let lamp = vec3(0); for (const [x, y, z] of LAMPS) { const d = vec3(x, y, z).sub(p), l2 = dot(d, d); lamp = lamp.add(vec3(1, 0.74, 0.46).mul(max(dot(n, d.div(l2.sqrt())), 0).mul(0.85).add(0.15)).div(l2.mul(0.55).add(0.5))); } m.emissiveNode = col.mul(lamp).mul(0.95); m.roughnessNode = float(0.62).sub(is(2).mul(0.36)).sub(is(4).mul(0.3)).sub(is(1).mul(0.14)).sub(is(6).mul(0.12)).add(is(3).mul(0.25)).add(is(5).mul(0.1)); m.metalnessNode = is(4).mul(0.75); return m;
}

export function makeInteriors(scene, ORIGIN) {
  const cache = new Map(), mat = roomMaterial(ORIGIN), glow = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(2.4, 2.1, 1.6) });
  const voidBox = new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicNodeMaterial({ color: 0x07080b, side: THREE.BackSide, fog: false })); voidBox.position.set(ORIGIN.x, 10, ORIGIN.z); voidBox.visible = false; scene.add(voidBox);
  function build(kind) {
    const S = STYLE[kind] || STYLE.bakery, parts = [], lights = [], rnd = (() => { let s = kind.length * 7919 + 13; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    let K = 0; const kind0 = v => { K = v; }, add = (g, c, list = parts) => { if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, col = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(n).fill(K), 1)); g.deleteAttribute('uv'); list.push(g); };
    const box = (w, h, d, x, y, z, c, ry = 0) => { const e = Math.min(w, h, d), g = e > 0.09 && Math.max(w, h, d) < 4.2 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(0.03, e * 0.22)) : new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); add(g, c); };
    const cyl = (r, h, x, y, z, c, r2 = r) => add(new THREE.CylinderGeometry(r2, r, h, 14).translate(x, y + h / 2, z), c);
    const ball = (r, x, y, z, c, sy = 1) => add(new THREE.SphereGeometry(r, 14, 10).scale(1, sy, 1).translate(x, y, z), c);
    // room: 9 x 7 m, three walls, the fourth side is open towards the camera
    kind0(S.fk); for (let i = 0; i < 9; i++) for (let j = 0; j < 11; j++) { const g = new THREE.BoxGeometry(1, 0.1, 1); g.translate(-4 + i, -0.05, -3 + j); add(g, S.floor[(i + j) % 2]); }
    kind0(PLASTER); box(9.2, 3.4, 0.2, 0, 0, -3.6, S.wall); box(0.2, 3.4, 11, -4.6, 0, 2, S.wall); box(0.2, 3.4, 11, 4.6, 0, 2, S.wall); box(9.4, 0.16, 11.2, 0, 3.36, 2, 0xe9e4d8);
    kind0(S.ck === METAL || kind === 'station' ? 0 : WOOD); box(9, 0.95, 0.06, 0, 0, -3.48, S.dado); box(0.06, 0.95, 11, -4.48, 0, 2, S.dado); box(0.06, 0.95, 11, 4.48, 0, 2, S.dado); kind0(0); box(9, 0.07, 0.12, 0, 0.95, -3.46, S.top); box(0.12, 0.07, 11, -4.46, 0.95, 2, S.top); box(0.12, 0.07, 11, 4.46, 0.95, 2, S.top); box(9, 0.14, 0.14, 0, 3.2, -3.42, 0xd9d2c2);
    kind0(WOOD); if (kind !== 'station') for (const z of [-2.2, 0.2, 2.6]) box(9.2, 0.18, 0.2, 0, 3.18, z, kind === 'garage' ? 0x4b4f55 : 0x3a2818);          // beams
    kind0(S.ck); box(3.6, 1.0, 0.7, 0.4, 0, -0.9, S.counter); box(3.8, 0.07, 0.9, 0.4, 1.0, -0.9, S.top); kind0(0); box(3.62, 0.08, 0.72, 0.4, 0, -0.88, 0x17181a); kind0(METAL); box(3.5, 0.03, 0.03, 0.4, 0.2, -0.5, 0xc9a24a);                         // the counter, its foot rail
    kind0(METAL); for (const [x, , z] of LAMPS) { cyl(0.012, 0.86, x, 2.46, z, 0x222222); add(new THREE.CylinderGeometry(0.06, 0.24, 0.17, 20, 1, true).translate(x, 2.4, z), 0x26282b); add(new THREE.SphereGeometry(0.09, 12, 8).translate(x, 2.3, z), 0xffffff, lights); }       // hanging lamps
    // the till, a menu board, frames on the side walls
    kind0(METAL); box(0.42, 0.24, 0.36, 1.75, 1.07, -0.95, 0x3a3d42); box(0.3, 0.2, 0.03, 1.75, 1.3, -1.02, 0x0c1216, 0.0); kind0(WOOD); for (const [x, z, w, h, c] of [[-4.47, -1.7, 0.7, 0.9, 0x274b6a], [-4.47, 0.4, 1.0, 0.7, 0x8a3a24], [4.47, -1.2, 0.8, 1.0, 0x2f5d3a], [4.47, 0.9, 1.0, 0.7, 0xc79a3a]]) { box(0.05, h + 0.1, w + 0.1, x, 1.45, z, 0x2a1c12); kind0(PLASTER); box(0.06, h, w, x, 1.5, z, c); kind0(WOOD); }
    const helmet = (x, y, z, c) => { ball(0.185, x, y, z, c, 1.06); add(new THREE.CylinderGeometry(0.15, 0.155, 0.14, 16).translate(x, y - 0.13, z), c); add(new THREE.SphereGeometry(0.19, 16, 8, Math.PI * 0.5 - 0.95 , 1.9, Math.PI * 0.4, Math.PI * 0.2).translate(x, y, z), 0x0c0e12); }; const shelf = (x, y, w) => { const k = K; kind0(WOOD); box(w, 0.05, 0.34, x, y, -3.32, 0x4a3524); kind0(k); }; kind0(0);
    if (kind === 'bar') {
      for (const y of [1.3, 1.75, 2.2]) { shelf(0.4, y, 4.2); for (let x = -1.5; x < 2.4; x += 0.22) cyl(0.045, 0.24 + rnd() * 0.1, x, y + 0.05, -3.32, [0x2f5d3a, 0x8a5a1c, 0xd9d4c7, 0x6b1f1f, 0x1f3a5a][Math.floor(rnd() * 5)], 0.02); }
      for (const x of [-0.4, 0.4, 1.2]) { cyl(0.03, 0.34, x, 1.06, -0.9, 0xc9a24a); ball(0.05, x, 1.42, -0.86, 0x1b1b1d); }                                              // beer taps
      for (const x of [-0.8, 0.2, 1.2, 2.0]) { cyl(0.17, 0.05, x, 0.72, -0.2, 0x6e2a22); cyl(0.03, 0.72, x, 0, -0.2, 0x8c8f93); }                                  // stools
      box(0.8, 1.0, 1.5, -3.6, 0, -1.6, 0x16233f); box(0.76, 0.06, 1.4, -3.6, 1.0, -1.6, 0x2f6fd9); box(0.8, 0.9, 0.1, -3.6, 1.0, -2.35, 0xd9a01c); ball(0.03, -3.5, 1.1, -1.3, 0xe9e9e4);     // the pinball table
      for (const [x, z] of [[2.9, 1.2], [-2.4, 1.6]]) { cyl(0.36, 0.04, x, 0.72, z, 0x3b2416); cyl(0.04, 0.72, x, 0, z, 0x1b1b1d); cyl(0.24, 0.03, x, 0, z, 0x1b1b1d); for (const s of [-1, 1]) { const sx = x + s * 0.66; kind0(SKIN); box(0.38, 0.06, 0.38, sx, 0.44, z, 0x6e2a22); kind0(WOOD); for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(0.035, 0.44, 0.035, sx + i * 0.16, 0, z + j * 0.16, 0x2a1a10); box(0.035, 0.46, 0.34, sx + s * 0.18, 0.5, z, 0x2a1a10); kind0(0); } }
    } else if (kind === 'bakery') {
      kind0(METAL); for (const y of [1.07, 1.36]) box(2.0, 0.02, 0.5, -0.4, y, -0.95, 0xd9dde0); for (const x of [-1.38, 0.58]) for (const z of [-1.18, -0.72]) box(0.025, 0.3, 0.025, x, 1.07, z, 0xc9a24a); kind0(0); for (let x = -1.25; x < 0.55; x += 0.17) for (const [y, z] of [[1.13, -0.84], [1.13, -1.03], [1.42, -0.9]]) ball(0.07, x + rnd() * 0.02, y, z, [0xc98a3c, 0xe2b25a, 0x8a4a2a, 0xf1d9a0, 0xb0303a][Math.floor(rnd() * 5)], 0.62);     // glass case with pastries
      for (const y of [1.2, 1.7, 2.2]) { shelf(0, y, 5.4); for (let x = -2.5; x < 2.6; x += 0.2) { const g = new THREE.CylinderGeometry(0.035, 0.035, 0.6, 8).rotateX(0.5 + rnd() * 0.2).translate(x, y + 0.3, -3.3); add(g, 0xd8a45a); } }
      for (const x of [-3.4, 3.6]) { box(1.2, 0.8, 0.6, x, 0, -2.8, 0xa9793e); for (let k = 0; k < 5; k++) ball(0.16, x - 0.4 + k * 0.2, 0.92, -2.8, 0xb8762c, 0.7); }
    } else if (kind === 'garage') {
      /* a machine on the lift, its fairing off */ kind0(METAL); box(2.5, 0.07, 0.8, -2.7, 0.5, -1.2, 0xc23a1c); for (const x of [-3.5, -1.9]) { box(0.07, 0.5, 0.6, x, 0, -1.2, 0x8c8f93); } box(2.1, 0.06, 0.7, -2.7, 0, -1.2, 0x5c6066);
      for (const x of [-3.42, -2.02]) { kind0(0); add(new THREE.TorusGeometry(0.255, 0.065, 10, 26).translate(x, 0.89, -1.2), 0x141516); kind0(METAL); add(new THREE.TorusGeometry(0.17, 0.014, 6, 24).translate(x, 0.89, -1.2), 0xc0c4c8); for (let k = 0; k < 5; k++) add(new THREE.CylinderGeometry(0.009, 0.009, 0.36, 5).rotateZ(k * 0.628).translate(x, 0.89, -1.2), 0xc0c4c8); }
      box(0.44, 0.34, 0.3, -2.74, 0.84, -1.2, 0x8c8f93); for (const [x, y, l, r] of [[-2.7, 1.2, 0.95, 1.35], [-2.28, 1.02, 0.6, 1.2], [-3.26, 1.12, 0.62, -0.45], [-2.35, 0.9, 0.62, 1.57]]) for (const z of [-1.3, -1.1]) add(new THREE.CylinderGeometry(0.02, 0.02, l, 8).rotateZ(r).translate(x, y, z), 0x3a3d42);
      kind0(0); ball(0.2, -2.86, 1.34, -1.2, 0xa8150f, 0.72); ball(0.17, -2.68, 1.33, -1.2, 0xa8150f, 0.68); kind0(SKIN); box(0.62, 0.09, 0.26, -2.3, 1.28, -1.2, 0x16171a); kind0(METAL); add(new THREE.CylinderGeometry(0.014, 0.014, 0.66, 8).rotateX(1.57).translate(-3.1, 1.46, -1.2), 0x1b1b1d); add(new THREE.CylinderGeometry(0.045, 0.05, 0.6, 12).rotateZ(1.5).translate(-2.2, 0.8, -1.02), 0xc0c4c8); kind0(0); ball(0.09, -3.28, 1.36, -1.2, 0xe9e9e4);
      box(3.2, 1.6, 0.06, 2.4, 1.1, -3.46, 0x8a5a2c); for (let i = 0; i < 16; i++) box(0.06 + rnd() * 0.3, 0.3 + rnd() * 0.3, 0.05, 1 + (i % 8) * 0.38, 1.3 + Math.floor(i / 8) * 0.7, -3.4, [0xc0c4c8, 0xa8150f, 0x1b1d20][i % 3]);
      for (let k = 0; k < 4; k++) add(new THREE.TorusGeometry(0.3, 0.11, 8, 18).rotateX(Math.PI / 2).translate(3.7, 0.12 + k * 0.23, 1.6), 0x111111); kind0(METAL); cyl(0.3, 0.9, 3.6, 0, -2.6, 0x1f4fa8); for (const y of [0.28, 0.6, 0.88]) add(new THREE.TorusGeometry(0.302, 0.012, 6, 24).rotateX(1.57).translate(3.6, y, -2.6), 0x1a4390); box(0.62, 0.86, 1.1, -4.05, 0.1, 1.1, 0xa8150f); box(0.66, 0.04, 1.14, -4.05, 0.96, 1.1, 0x26282b); for (let k = 0; k < 5; k++) { box(0.02, 0.012, 1.02, -3.735, 0.26 + k * 0.15, 1.1, 0x3a0705); box(0.03, 0.02, 0.8, -3.725, 0.19 + k * 0.15, 1.1, 0xc0c4c8); } for (const z of [0.66, 1.54]) cyl(0.05, 0.1, -3.82, 0, z, 0x141516); box(0.2, 0.06, 0.34, -4.0, 1.0, 0.9, 0xc0c4c8); cyl(0.05, 0.16, -4.1, 1.0, 1.4, 0xe9b90f);
    } else if (kind === 'gear') {
      for (const y of [1.2, 1.8, 2.4]) { shelf(0.2, y, 6); for (let x = -2.5; x < 3; x += 0.62) helmet(x, y + 0.2, -3.28, [0xe9e9e4, 0x16171a, 0xa8150f, 0xb8922e, 0x1f4fa8, 0xc8d82a][Math.floor(rnd() * 6)]); }
      kind0(SKIN); for (let k = 0; k < 8; k++) { const z = -2.7 + k * 0.52, c = [0x23262b, 0x7a1420, 0x8a5a2c, 0x5c6470, 0xc8d82a, 0x1d2a44][k % 6]; add(new THREE.CylinderGeometry(0.24, 0.21, 0.66, 14).scale(1, 1, 0.42).translate(-4.12, 1.36, z), c); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.075, 0.06, 0.62, 10).rotateZ(s * 0.2).translate(-4.12 + s * 0.29, 1.34, z), c); cyl(0.012, 0.16, -4.12, 1.72, z, 0xc0c4c8); } kind0(METAL); box(0.06, 0.06, 4.2, -4.1, 1.86, -0.8, 0xc0c4c8);
      cyl(0.2, 0.04, 3.4, 0, -0.6, 0x26282b); cyl(0.025, 0.9, 3.4, 0, -0.6, 0x8c8f93); kind0(SKIN); add(new THREE.CylinderGeometry(0.25, 0.19, 0.62, 16).scale(1, 1, 0.6).translate(3.4, 1.18, -0.6), 0x7a1420); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.08, 0.06, 0.6, 10).rotateZ(s * 0.18).translate(3.4 + s * 0.3, 1.16, -0.6), 0x7a1420); kind0(0); helmet(3.4, 1.66, -0.6, 0xb8922e); for (let k = 0; k < 4; k++) box(0.34, 0.14, 0.3, 3.2 + (k % 2) * 0.5, 0.0, -2.2 + Math.floor(k / 2) * 0.5, 0x16171a);
    } else if (kind === 'kiosk') {
      for (const y of [0.5, 0.95, 1.4, 1.85, 2.3]) { shelf(0, y, 6.6); for (let x = -3.1; x < 3.2; x += 0.27) box(0.2, 0.3, 0.03, x, y + 0.05, -3.3, [0xa8150f, 0x1f4fa8, 0xe9b90f, 0x2f5d3a, 0xe9e9e4, 0xd2560c, 0x5a2d6e][Math.floor(rnd() * 7)]); }
      for (let k = 0; k < 3; k++) box(0.5, 0.25 + k * 0.08, 0.36, -0.6 + k * 0.6, 1.06, -0.9, 0xe7e2d4); cyl(0.3, 1.5, 3.6, 0, 1.6, 0x7a1420); for (let k = 0; k < 10; k++) box(0.16, 0.22, 0.02, 3.6 + Math.sin(k * 0.63) * 0.32, 0.4 + (k % 4) * 0.28, 1.6 + Math.cos(k * 0.63) * 0.32, 0xe9e9e4, k * 0.63);
    } else {
      box(1.6, 2.0, 0.7, -3.4, 0, -3.0, 0xdfe3e6); box(1.4, 1.7, 0.04, -3.4, 0.15, -2.63, 0x9fd3e6); for (const y of [0.5, 1.0, 1.5]) for (let x = -3.9; x < -2.8; x += 0.16) cyl(0.05, 0.2, x, y, -2.9, [0xa8150f, 0x1f4fa8, 0x2f5d3a, 0xe9b90f][Math.floor(rnd() * 4)]);
      for (const z of [-1.5, 0.5]) { box(2.6, 1.4, 0.5, 2.6, 0, z, 0xe9ecee); for (let k = 0; k < 24; k++) box(0.16, 0.2, 0.12, 1.5 + (k % 8) * 0.3, 0.3 + Math.floor(k / 8) * 0.45, z + 0.28, [0xd2560c, 0x1f4fa8, 0xe9b90f, 0x2f5d3a][Math.floor(rnd() * 4)]); }
      for (let k = 0; k < 3; k++) cyl(0.16, 0.4, 0.6 + k * 0.4, 0, -3.1, 0x1c2b3a);
    }
    const g = new THREE.Group(), m = new THREE.Mesh(mergeGeometries(parts), mat); m.castShadow = m.receiveShadow = true; g.add(m, new THREE.Mesh(mergeGeometries(lights), glow)); g.position.set(ORIGIN.x, 0, ORIGIN.z); g.visible = false; scene.add(g); return g;
  }
  let cur = null;
  return {
    show(kind) { if (cur) cur.visible = false; if (!cache.has(kind)) cache.set(kind, build(kind)); cur = cache.get(kind); cur.visible = true; voidBox.visible = true; },
    hide() { if (cur) cur.visible = false; cur = null; voidBox.visible = false; },
    // where people stand, and where the camera sits (t: seconds, for a slow sway)
    spots: { me: { x: ORIGIN.x - 0.5, z: ORIGIN.z + 0.5, a: Math.PI }, keeper: { x: ORIGIN.x + 0.3, z: ORIGIN.z - 1.75, a: 0 } },
    camera: t => ({ pos: [ORIGIN.x + 1.5 + Math.sin(t * 0.25) * 0.4, 2.15, ORIGIN.z + 4.4], look: [ORIGIN.x - 0.1, 1.2, ORIGIN.z - 1.3] }),
  };
}
