// Shop interiors: a small cut-away room per kind of shop, built the first time one walks in. The room stands far outside the map;
// the camera looks into it from the open side while the menu is on screen.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const STYLE = {                       // floor: [colour A, colour B] chequered when two differ; wall, counter colours
  bar: { floor: [0x1b1b1d, 0xd9d4c7], wall: 0x6e2a22, counter: 0x3b2416, top: 0xb8894a },
  bakery: { floor: [0xd9cdb4, 0xb9a988], wall: 0xf1e7cf, counter: 0xe9dcc0, top: 0xf7f1e3 },
  garage: { floor: [0x6d6f72, 0x6d6f72], wall: 0x9aa0a6, counter: 0x2a4a7a, top: 0x1b1d20 },
  gear: { floor: [0x8a6a44, 0x7a5c3a], wall: 0x1f2226, counter: 0x16171a, top: 0xffb23f },
  kiosk: { floor: [0x9a8f80, 0x8c8172], wall: 0xe4d8bd, counter: 0x7a1420, top: 0x2b2320 },
  station: { floor: [0xcfd3d6, 0xe9ecee], wall: 0xf2f4f5, counter: 0x1c2b3a, top: 0xdfe3e6 },
};

export function makeInteriors(scene, ORIGIN) {
  const cache = new Map(), mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02 }), glow = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(2.4, 2.1, 1.6) });
  const voidBox = new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicNodeMaterial({ color: 0x07080b, side: THREE.BackSide, fog: false })); voidBox.position.set(ORIGIN.x, 10, ORIGIN.z); voidBox.visible = false; scene.add(voidBox);
  function build(kind) {
    const S = STYLE[kind] || STYLE.bakery, parts = [], lights = [], rnd = (() => { let s = kind.length * 7919 + 13; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    const add = (g, c, list = parts) => { if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count, col = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); list.push(g); };
    const box = (w, h, d, x, y, z, c, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); add(g, c); };
    const cyl = (r, h, x, y, z, c, r2 = r) => add(new THREE.CylinderGeometry(r2, r, h, 14).translate(x, y + h / 2, z), c);
    const ball = (r, x, y, z, c, sy = 1) => add(new THREE.SphereGeometry(r, 14, 10).scale(1, sy, 1).translate(x, y, z), c);
    // room: 9 x 7 m, three walls, the fourth side is open towards the camera
    for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) box(1, 0.1, 1, -4 + i, -0.1, -3 + j, S.floor[(i + j) % 2]);
    box(9, 3.3, 0.2, 0, 0, -3.6, S.wall); box(0.2, 3.3, 7, -4.6, 0, 0, S.wall); box(0.2, 3.3, 7, 4.6, 0, 0, S.wall); box(9, 0.12, 0.08, 0, 0.9, -3.48, 0xffffff); box(9.4, 0.25, 0.3, 0, 3.3, -3.6, 0x2a2a2a);
    box(3.6, 1.0, 0.7, 0.4, 0, -0.9, S.counter); box(3.8, 0.06, 0.86, 0.4, 1.0, -0.9, S.top);                         // the counter
    for (const x of [-2.6, 0, 2.6]) { cyl(0.02, 0.9, x, 2.4, 0.4, 0x222222); add(new THREE.SphereGeometry(0.16, 12, 8).translate(x, 2.3, 0.4), 0xffffff, lights); }       // hanging lamps
    const shelf = (x, y, w) => box(w, 0.05, 0.34, x, y, -3.32, 0x4a3524);
    if (kind === 'bar') {
      for (const y of [1.3, 1.75, 2.2]) { shelf(0.4, y, 4.2); for (let x = -1.5; x < 2.4; x += 0.22) cyl(0.045, 0.24 + rnd() * 0.1, x, y + 0.05, -3.32, [0x2f5d3a, 0x8a5a1c, 0xd9d4c7, 0x6b1f1f, 0x1f3a5a][Math.floor(rnd() * 5)], 0.02); }
      for (const x of [-0.4, 0.4, 1.2]) { cyl(0.03, 0.34, x, 1.06, -0.9, 0xc9a24a); ball(0.05, x, 1.42, -0.86, 0x1b1b1d); }                                              // beer taps
      for (const x of [-0.8, 0.2, 1.2, 2.0]) { cyl(0.17, 0.05, x, 0.72, -0.2, 0x6e2a22); cyl(0.03, 0.72, x, 0, -0.2, 0x8c8f93); }                                  // stools
      box(0.8, 1.0, 1.5, -3.6, 0, -1.6, 0x16233f); box(0.76, 0.06, 1.4, -3.6, 1.0, -1.6, 0x2f6fd9); box(0.8, 0.9, 0.1, -3.6, 1.0, -2.35, 0xd9a01c); ball(0.03, -3.5, 1.1, -1.3, 0xe9e9e4);     // the pinball table
      for (const [x, z] of [[2.9, 1.2], [-2.4, 1.6]]) { cyl(0.36, 0.04, x, 0.72, z, 0x3b2416); cyl(0.04, 0.72, x, 0, z, 0x1b1b1d); box(0.36, 0.04, 0.36, x + 0.6, 0.45, z, 0x6e2a22); box(0.36, 0.04, 0.36, x - 0.6, 0.45, z, 0x6e2a22); }
    } else if (kind === 'bakery') {
      box(3.4, 0.5, 0.5, 0.4, 1.06, -0.95, 0xdff1f6); for (let x = -1; x < 1.9; x += 0.3) ball(0.1, x, 1.2, -0.95, [0xc98a3c, 0xe2b25a, 0x8a4a2a, 0xf1d9a0][Math.floor(rnd() * 4)], 0.6);     // glass case with pastries
      for (const y of [1.2, 1.7, 2.2]) { shelf(0, y, 5.4); for (let x = -2.5; x < 2.6; x += 0.2) { const g = new THREE.CylinderGeometry(0.035, 0.035, 0.6, 8).rotateX(0.5 + rnd() * 0.2).translate(x, y + 0.3, -3.3); add(g, 0xd8a45a); } }
      for (const x of [-3.4, 3.6]) { box(1.2, 0.8, 0.6, x, 0, -2.8, 0xa9793e); for (let k = 0; k < 5; k++) ball(0.16, x - 0.4 + k * 0.2, 0.92, -2.8, 0xb8762c, 0.7); }
    } else if (kind === 'garage') {
      box(2.2, 0.25, 0.9, -2.6, 0, -1.4, 0xc23a1c); box(0.2, 0.5, 0.2, -3.3, 0.25, -1.4, 0x8c8f93); cyl(0.33, 0.14, -3.3, 0.5, -1.4, 0x111111); cyl(0.33, 0.14, -1.9, 0.5, -1.4, 0x111111); box(1.5, 0.5, 0.35, -2.6, 0.62, -1.4, 0x7a1420); box(0.5, 0.25, 0.3, -2.9, 1.1, -1.4, 0x16171a);      // a bike on the lift
      box(3.2, 1.6, 0.06, 2.4, 1.1, -3.46, 0x8a5a2c); for (let i = 0; i < 16; i++) box(0.06 + rnd() * 0.3, 0.3 + rnd() * 0.3, 0.05, 1 + (i % 8) * 0.38, 1.3 + Math.floor(i / 8) * 0.7, -3.4, [0xc0c4c8, 0xa8150f, 0x1b1d20][i % 3]);
      for (let k = 0; k < 4; k++) add(new THREE.TorusGeometry(0.3, 0.11, 8, 18).rotateX(Math.PI / 2).translate(3.7, 0.12 + k * 0.23, 1.6), 0x111111); cyl(0.3, 0.9, 3.6, 0, -2.6, 0x1f4fa8); box(1.2, 0.9, 0.6, -3.8, 0, 1.5, 0xa8150f);
    } else if (kind === 'gear') {
      for (const y of [1.2, 1.8, 2.4]) { shelf(0.2, y, 6); for (let x = -2.5; x < 3; x += 0.62) ball(0.21, x, y + 0.26, -3.3, [0xe9e9e4, 0x16171a, 0xa8150f, 0xb8922e, 0x1f4fa8, 0xc8d82a][Math.floor(rnd() * 6)], 1.05); }
      for (let k = 0; k < 7; k++) box(0.5, 0.8, 0.12, -4.1 + 0.0, 1.0, -2.6 + k * 0.6, [0x23262b, 0x7a1420, 0x8a5a2c, 0x5c6470, 0xc8d82a, 0x1d2a44][k % 6], 0); box(0.06, 0.06, 4.2, -4.1, 1.86, -0.8, 0xc0c4c8);
      cyl(0.16, 1.5, 3.4, 0, 1.4, 0xd9d4c7, 0.1); ball(0.2, 3.4, 1.72, 1.4, 0xb8922e, 1.05); box(0.6, 0.7, 0.3, 3.4, 0.75, 1.4, 0x7a1420); for (let k = 0; k < 4; k++) box(0.34, 0.14, 0.3, 3.2 + (k % 2) * 0.5, 0.0, -2.2 + Math.floor(k / 2) * 0.5, 0x16171a);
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
    camera: t => ({ pos: [ORIGIN.x + 1.2 + Math.sin(t * 0.25) * 0.5, 3.1, ORIGIN.z + 6.6], look: [ORIGIN.x, 1.15, ORIGIN.z - 1.2] }),
  };
}
