// The life of the streets outside the missions (data: content/street.js).
//   odd people   standing on the pavements: on foot, « Parler » opens their card; some are crooks, some give true hints or a short job
//   bills        banknotes hidden on the pavements (walk or ride over them); now and then an armoured van loses a bagful on the road
//   balloons     tied here and there: ride or walk through them, or punch them
//   crates       mystery crates: ridden into, punched or opened on foot; they come back after a while
//   booths       phone booths that ring when the player passes: the voice sets a challenge (a short mission)
//   pianos, photo booths; at night a saucer that takes the curious away, and fireworks
// What is found is kept in the save (G.street). Nothing here runs during a mission except picking up what lies about.
import * as THREE from 'three/webgpu';
import { ODD, BOOTHS, DARES, DARE_TO, PIANOS, PHOTOS, TUNES, LOOT, COUNT } from '../content/street.js';

export function makeStreet(X, scene) {
  const { G, world, foot, ride, me, mk, nav, traffic } = X, C = X.color, S = { odd: [], bills: [], balloons: [], crates: [], booths: [], pianos: [], photos: [], ufo: null, calmT: 0, COUNT };
  const st = () => (G.street = G.street || {}), bag = k => (st()[k] = st()[k] || {}), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = Math.random, pick = a => a[Math.floor(rnd() * a.length)];
  const night = () => X.E.sky.night > 0.5, cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // ---------- where things stand: a free piece of pavement, clear of the walls and of whatever already stands there ----------
  const taken = []; for (const s of X.moves.stations) taken.push([s.x, s.z]); for (const s of X.gear.spots) taken.push([s.x, s.z]); for (const r of X.rares.list) taken.push([r.x, r.z]); for (const s of X.roam.shops) taken.push([s.door.x, s.door.z]);
  const stand = (x, z, R = 80, clear = 0.9, gap = 6) => { const p = X.moves.pave(x, z, R, clear, (px, pz) => !taken.some(t => Math.hypot(t[0] - px, t[1] - pz) < gap)); if (p) taken.push([p.x, p.z]); return p; };
  // the heading that faces the roadway from a spot on the pavement
  const faceRoad = (x, z) => { for (let d = 1; d < 9; d += 0.5) for (let k = 0; k < 16; k++) { const a = k / 16 * 6.2832; if (!(world.kerb(x + Math.sin(a) * d, z + Math.cos(a) * d) > 0.02) && !world.hit(x + Math.sin(a) * d, z + Math.cos(a) * d, 0.3)) return a; } return 0; };

  // ---------- small models ----------
  const mats = {}, mat = c => mats[c] || (mats[c] = new THREE.MeshStandardNodeMaterial({ color: c, roughness: 0.7, metalness: 0.05 }));
  const B = (w, h, d, x, y, z, c) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); q.position.set(x, y, z); return q; };
  const Cy = (r1, r2, h, x, y, z, c, seg = 10) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat(c)); q.position.set(x, y, z); return q; };
  const Sp = (r, x, y, z, c) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat(c)); q.position.set(x, y, z); return q; };
  const grp = (parts, x, z, a) => { const g = new THREE.Group(); for (const p of parts) if (p) { p.castShadow = true; g.add(p); } g.position.set(x, world.kerb(x, z), z); g.rotation.y = a; g.visible = false; scene.add(g); return g; };
  // what stands beside an odd person (x to their right, z in front of them)
  const PROPS = {
    cups: () => [B(0.55, 0.62, 0.42, 0, 0.31, 0.62, 0xb08a58), Cy(0.05, 0.04, 0.1, -0.17, 0.67, 0.62, 0xb3261e), Cy(0.05, 0.04, 0.1, 0, 0.67, 0.62, 0xb3261e), Cy(0.05, 0.04, 0.1, 0.17, 0.67, 0.62, 0xb3261e)],
    board: () => [B(0.26, 0.34, 0.02, 0.2, 1.18, 0.3, 0x8a5a2c), B(0.22, 0.28, 0.01, 0.2, 1.18, 0.315, 0xf1f1ee)],
    ring: () => [Sp(0.045, 0.24, 1.12, 0.32, 0xd9a514)],
    cone: () => [Cy(0.04, 0.17, 0.5, 0.65, 0.25, 0.3, 0xe5701c), B(0.4, 0.03, 0.4, 0.65, 0.015, 0.3, 0xe5701c)],
    case: () => [B(0.6, 0.06, 0.4, 0, 0.72, 0.6, 0x2a1c12), B(0.04, 0.72, 0.04, -0.22, 0.36, 0.6, 0x3a3d42), B(0.04, 0.72, 0.04, 0.22, 0.36, 0.6, 0x3a3d42), B(0.5, 0.02, 0.3, 0, 0.76, 0.6, 0xd9a514)],
    ringOfKeys: () => [Cy(0.02, 0.07, 0.2, 0.26, 1.02, 0.3, 0x8a8f96, 4), Cy(0.02, 0.07, 0.2, 0.36, 0.98, 0.26, 0xd9a514, 4), Cy(0.03, 0.1, 0.3, 0.3, 0.15, 0.6, 0x8a8f96, 4), Cy(0.03, 0.1, 0.3, 0.5, 0.15, 0.55, 0xd9a514, 4), Cy(0.03, 0.1, 0.3, 0.1, 0.15, 0.58, 0xb3261e, 4)],
    antenna: () => [Cy(0.012, 0.012, 0.36, 0, 1.96, 0, 0xb9bcc0), Sp(0.04, 0, 2.15, 0, 0xb3261e), Cy(0.2, 0.2, 0.03, 0, 1.03, 0.02, 0x3a3d42)],
    sign: () => [Cy(0.02, 0.02, 2.3, 0.3, 1.15, 0.12, 0x8a5a2c), B(0.9, 0.55, 0.03, 0.3, 2.3, 0.12, 0xf1f1ee), B(0.7, 0.07, 0.035, 0.3, 2.4, 0.12, 0x16171a), B(0.5, 0.07, 0.035, 0.3, 2.22, 0.12, 0xb3261e)],
    lobster: () => [B(0.12, 0.07, 0.3, 0.55, 0.05, 0.75, 0xc0271b), B(0.05, 0.05, 0.14, 0.47, 0.05, 0.95, 0xc0271b), B(0.05, 0.05, 0.14, 0.63, 0.05, 0.95, 0xc0271b), (() => { const r = B(0.012, 0.012, 1.2, 0.4, 0.5, 0.45, 0x1b4fd6); r.rotation.x = -0.9; r.rotation.z = 0.25; return r; })()],
    bouquet: () => [Sp(0.09, 0.22, 1.16, 0.26, 0xd8427a), Sp(0.07, 0.3, 1.2, 0.24, 0xf1f1ee), Sp(0.07, 0.16, 1.22, 0.3, 0xb3261e), Cy(0.03, 0.02, 0.2, 0.22, 1.02, 0.26, 0x3fa34d)],
    balloon: () => [Sp(0.2, 0.3, 2.35, 0.05, 0xd0211c), Cy(0.004, 0.004, 1.1, 0.3, 1.7, 0.05, 0xf1f1ee, 4)],
    birds: () => [B(0.09, 0.08, 0.14, 0.2, 1.52, 0, 0x8a8f96), B(0.09, 0.08, 0.14, -0.2, 1.52, 0.02, 0x6b6f75), B(0.09, 0.08, 0.14, 0, 1.86, 0, 0xb9bcc0), B(0.09, 0.08, 0.14, 0.5, 0.05, 0.4, 0x6b6f75), B(0.09, 0.08, 0.14, -0.4, 0.05, 0.6, 0x8a8f96), B(0.09, 0.08, 0.14, 0.1, 0.05, 0.9, 0xb9bcc0)],
    crystal: () => [B(0.62, 0.04, 0.42, 0, 0.72, 0.6, 0x5a2d6e), B(0.04, 0.7, 0.04, -0.24, 0.35, 0.6, 0x2a1c12), B(0.04, 0.7, 0.04, 0.24, 0.35, 0.6, 0x2a1c12), Sp(0.13, 0, 0.88, 0.6, 0x9d7bff), B(0.2, 0.1, 0.14, 0.22, 0.79, 0.62, 0x16171a)],
    hat: () => [Cy(0.16, 0.13, 0.12, 0, 0.06, 0.75, 0x16171a), Cy(0.24, 0.24, 0.015, 0, 0.12, 0.75, 0x16171a)],
    flyers: () => [B(0.16, 0.1, 0.22, 0.24, 1.1, 0.28, 0xe9b90f), Cy(0.07, 0.02, 0.16, 0, 1.92, 0.06, 0xd0211c, 6)],
    lantern: () => [B(0.12, 0.2, 0.12, 0.26, 0.95, 0.2, 0x3a3d42), B(0.08, 0.12, 0.08, 0.26, 0.95, 0.2, 0xdfe6ee)],
    fins: () => [B(0.16, 0.03, 0.5, -0.1, 0.02, 0.28, 0xd9a514), B(0.16, 0.03, 0.5, 0.1, 0.02, 0.28, 0xd9a514), B(0.2, 0.08, 0.06, 0, 1.78, 0.1, 0x1b4fd6)],
    rod: () => [(() => { const r = Cy(0.012, 0.02, 3, 0.22, 1.9, 1.15, 0x2a1c12, 6); r.rotation.x = 0.95; return r; })(), Cy(0.16, 0.13, 0.3, -0.45, 0.15, 0.35, 0x1b4fd6), Sp(0.03, -0.45, 0.31, 0.35, 0xd9a514)],
    bubble: () => [(() => { const q = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), new THREE.MeshStandardNodeMaterial({ color: 0xcfe9ff, transparent: true, opacity: 0.32, roughness: 0.1 })); q.position.set(0, 1.72, 0.02); return q; })(), Cy(0.01, 0.01, 0.2, 0.06, 1.98, 0, 0x3fa34d), Cy(0.01, 0.01, 0.2, -0.06, 1.98, 0, 0x3fa34d)],
    plinth: () => [B(0.56, 0.32, 0.56, 0, 0.16, 0, 0x8a5a2c), B(0.18, 0.12, 0.18, 0.5, 0.06, 0.4, 0x16171a)],
    easel: () => [B(0.36, 0.5, 0.36, 0, 0.25, 0.6, 0x3a2c22), B(0.34, 0.12, 0.3, 0, 0.56, 0.6, 0x16171a), B(0.3, 0.2, 0.01, 0, 0.72, 0.5, 0xf1f1ee)],
    zzz: () => [B(0.5, 0.02, 0.34, 0, 0.42, 0.7, 0xb08a58), B(1.9, 0.03, 0.7, 0, 0.02, 0.85, 0x8a7a5a)],
    stool: () => [B(0.34, 0.04, 0.34, -0.5, 0.45, 0.2, 0x7a1420), B(0.03, 0.45, 0.03, -0.62, 0.22, 0.1, 0x3a3d42), B(0.03, 0.45, 0.03, -0.38, 0.22, 0.3, 0x3a3d42), B(0.14, 0.03, 0.08, 0.22, 1.1, 0.28, 0x55683f)],
    veil: () => [], twin: () => [],
  };
  const body = (look, x, z, a, y = 0) => ({ x, z, a, ph: 0, sp: 0, s: 1, y: world.kerb(x, z) + y, top: C(look[0]), leg: C(look[1]), skin: C(0xffffff), bag: false });
  const placeOdd = q => { const o = q.o, at = bag('at')[o.id] || o.at, p = stand(at[0], at[1], 90, 0.9, 8); if (!p) return false; const a = faceRoad(p.x, p.z); q.x = p.x; q.z = p.z; q.a = a;
    q.g = body(o.look, p.x, p.z, a, o.prop === 'plinth' ? 0.32 : 0); if (o.prop === 'zzz') q.g.lie = 1; q.twin = o.prop === 'twin' ? body(o.look, p.x + Math.cos(a) * 0.62, p.z - Math.sin(a) * 0.62, a) : null;
    if (q.prop) { scene.remove(q.prop); q.prop = null; } q.prop = grp((PROPS[o.prop] || PROPS.veil)(), p.x, p.z, a); return true; };
  for (const o of ODD) { const q = { o, away: 0, hailed: false, prop: null }; if (placeOdd(q)) S.odd.push(q); }
  S.missing = ODD.filter(o => !S.odd.some(q => q.o === o)).map(o => o.id);
  const here = q => !(q.o.night && !night()) && !(q.o.day && night()) && X.clock() >= q.away;

  // phone booths, pianos, photo booths
  const glass = new THREE.MeshStandardNodeMaterial({ color: 0xbfe0ea, transparent: true, opacity: 0.28, roughness: 0.1 });
  for (const [x, z] of BOOTHS) { const p = stand(x, z, 90, 1.2, 8); if (!p) continue; const a = faceRoad(p.x, p.z), panes = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.75, 0.9), glass); panes.position.set(0, 1.12, 0);
    const g = grp([B(1, 0.2, 1, 0, 2.1, 0, 0x1f5f4a), B(1, 0.24, 1, 0, 0.12, 0, 0x1f5f4a), B(0.06, 1.8, 0.06, -0.47, 1.1, -0.47, 0x1f5f4a), B(0.06, 1.8, 0.06, 0.47, 1.1, -0.47, 0x1f5f4a), B(0.06, 1.8, 0.06, -0.47, 1.1, 0.47, 0x1f5f4a), B(0.06, 1.8, 0.06, 0.47, 1.1, 0.47, 0x1f5f4a), B(0.3, 0.42, 0.14, 0, 1.25, -0.36, 0x16171a), B(0.08, 0.26, 0.07, -0.08, 1.3, -0.27, 0xb3261e), panes], p.x, p.z, a);
    const bell = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 8, 26), mk.flat('#ffffff', { opacity: 0.95 })); bell.rotation.x = Math.PI / 2; bell.position.y = 2.7; bell.visible = false; g.add(bell); S.booths.push({ x: p.x, z: p.z, a, g, bell, ring: 0, wait: 20 + rnd() * 40, beep: 0 }); }
  for (const [x, z] of PIANOS) { const p = stand(x, z, 90, 1.2, 8); if (!p) continue; const a = faceRoad(p.x, p.z); S.pianos.push({ x: p.x, z: p.z, a, t: 0, g: grp([B(1.45, 1.05, 0.55, 0, 0.6, 0, 0x2a1c12), B(1.3, 0.06, 0.28, 0, 0.78, 0.36, 0xf1f1ee), B(1.3, 0.03, 0.12, 0, 0.82, 0.3, 0x16171a), B(0.5, 0.06, 0.3, 0, 0.45, 0.85, 0x7a1420), B(0.05, 0.45, 0.05, -0.2, 0.22, 0.85, 0x16171a), B(0.05, 0.45, 0.05, 0.2, 0.22, 0.85, 0x16171a), B(0.8, 0.3, 0.02, 0, 1.3, 0.2, 0xe9b90f)], p.x, p.z, a) }); }
  for (const [x, z] of PHOTOS) { const p = stand(x, z, 90, 1.3, 8); if (!p) continue; const a = faceRoad(p.x, p.z); S.photos.push({ x: p.x, z: p.z, a, g: grp([B(1.5, 2.05, 0.9, 0, 1.03, -0.2, 0xd8d4c8), B(1.5, 0.3, 0.95, 0, 2.2, -0.2, 0xb3261e), B(0.62, 1.3, 0.04, 0.38, 1.25, 0.27, 0x1b4fd6), B(0.5, 0.36, 0.03, -0.42, 1.5, 0.27, 0x16171a), B(0.5, 0.5, 0.03, -0.42, 0.9, 0.27, 0xf1f1ee)], p.x, p.z, a) }); }

  // ---------- bills, balloons, crates: instanced, scattered over the whole map (placed a few per frame after the start) ----------
  const DYN = 12, NB = COUNT.bills + DYN, lim = world.lim - 90;
  const inst = (geo, material, n) => { const m = new THREE.InstancedMesh(geo, material, n); m.frustumCulled = false; m.castShadow = true; m.count = n; const z0 = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) m.setMatrixAt(i, z0); scene.add(m); return m; };
  const M4 = new THREE.Matrix4(), Qt = new THREE.Quaternion(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3(), Eu = new THREE.Euler();
  const setI = (im, i, x, y, z, ry, s, rx = 0) => { Qt.setFromEuler(Eu.set(rx, ry, 0, 'YXZ')); M4.compose(Pv.set(x, y, z), Qt, Sv.set(s, s, s)); im.setMatrixAt(i, M4); im.instanceMatrix.needsUpdate = true; };
  const billM = inst(new THREE.BoxGeometry(0.42, 0.21, 0.012), new THREE.MeshStandardNodeMaterial({ roughness: 0.8 }), NB), VAL = [[5, 0x8f9c8a], [10, 0xc96a5a], [20, 0x5a86c9], [50, 0xd99a3c]];
  const balM = inst(new THREE.SphereGeometry(0.24, 14, 10).scale(1, 1.18, 1), new THREE.MeshStandardNodeMaterial({ roughness: 0.25 }), COUNT.balloons), strM = inst(new THREE.CylinderGeometry(0.006, 0.006, 1.5, 4), mat(0xe8e8e8), COUNT.balloons), BCOL = [0xd0211c, 0x1b4fd6, 0xe9b90f, 0x3fa34d, 0xd8427a, 0xf1f1ee];
  const crateTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#a9773f'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#6f4a22'; c.lineWidth = 5; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(0, i * 32); c.lineTo(128, i * 32); c.stroke(); } c.strokeRect(3, 3, 122, 122); c.fillStyle = '#fff3c4'; c.font = '900 84px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 64, 70); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const crateM = inst(new THREE.BoxGeometry(0.85, 0.85, 0.85), new THREE.MeshStandardNodeMaterial({ map: crateTex, roughness: 0.85 }), COUNT.crates);
  const rng = X.rng(X.hash('casse-pipe street life')), todo = [];
  const scatter = (clear, gap) => { for (let k = 0; k < 8; k++) { const p = stand((rng() * 2 - 1) * lim, (rng() * 2 - 1) * lim, 90, clear, gap); if (p) return p; } return null; };
  for (let i = 0; i < COUNT.bills; i++) todo.push(() => { const v = rng(), p = scatter(0.5, 4); if (!p) return; const k = v < 0.5 ? 0 : v < 0.8 ? 1 : v < 0.95 ? 2 : 3, b = { i, x: p.x, z: p.z, y: world.kerb(p.x, p.z), v: VAL[k][0], ph: rng() * 6 }; billM.setColorAt(i, C(VAL[k][1])); if (billM.instanceColor) billM.instanceColor.needsUpdate = true; S.bills.push(b); });
  for (let i = 0; i < COUNT.balloons; i++) todo.push(() => { const p = scatter(0.6, 5); if (!p) return; const col = BCOL[i % BCOL.length]; balM.setColorAt(i, C(col)); if (balM.instanceColor) balM.instanceColor.needsUpdate = true; S.balloons.push({ i, x: p.x, z: p.z, y: world.kerb(p.x, p.z), ph: rng() * 6 }); });
  for (let i = 0; i < COUNT.crates; i++) todo.push(() => { const p = scatter(1, 7); if (!p) return; const c = { i, x: p.x, z: p.z, y: world.kerb(p.x, p.z), a: rng() * 6, back: 0 }; S.crates.push(c); setI(crateM, i, c.x, c.y + 0.43, c.z, c.a, 1); });
  S.ready = () => !todo.length;
  S.settle = () => { while (todo.length) todo.shift()(); };          // (tests: everything placed at once)

  // ---------- a true hint about something not found yet ----------
  const where = p => { const n = world.street(p.x, p.z); return n ? 'du côté de « ' + n + ' »' : 'quelque part où tu ne passes jamais'; };
  const hint = () => { const out = [], r = X.rares.left(); if (r.length) out.push('une moto pas comme les autres dort ' + pick(r).b.where); for (const s of X.gear.spots) if (!G.wheels[s.g.id]) out.push(s.g.hint);
    const b = S.bills.filter(q => !q.dyn && !bag('cash')[q.i]); if (b.length) out.push('un billet traîne sur un trottoir, ' + where(pick(b))); const l = S.balloons.filter(q => !bag('pop')[q.i]); if (l.length) out.push('un ballon attend qu’on l’éclate, ' + where(pick(l)));
    const c = S.crates.filter(q => X.clock() >= q.back); if (c.length) out.push('une caisse marquée d’un point d’interrogation est posée ' + where(pick(c))); const o = S.odd.filter(q => !bag('met')[q.o.id] && !q.o.night); if (o.length) out.push('quelqu’un de bizarre fait le pied de grue ' + where(pick(o)));
    return out.length ? cap(pick(out)) + '.' : 'Tu as tout trouvé. Il ne te reste que la route.'; };
  S.hint = hint;

  // ---------- talking to an odd person ----------
  let seq = 0;
  const card = (q, text, opts) => X.ui.open('odd', (c, m) => { m.x = X.ui.close; X.ui.head(c, 'Sur le trottoir · ' + X.euro(G.money), q.o.name, text); const list = opts.filter(Boolean), quiet = list.find(o => !o[1]) || list[list.length - 1];
    for (const o of list) X.ui.btn(c, o[0], () => { if (o[1]) { o[1](); X.save(); } else X.ui.close(); }, o === quiet ? 'mbtn go' : 'mbtn'); });
  const ctxOf = q => { const o = q.o, c = { G, get night() { return night(); }, r: rnd, close: () => X.ui.close(), hint,
    tell: (text, ms = 7500) => { X.ui.close(); X.say(o.name, text, ms); }, ask: (text, opts) => card(q, text, opts), again: () => o.talk(c),
    pay: n => { if (G.money < n) { X.ui.close(); X.say(null, 'Il te manque ' + X.euro(n - G.money) + '.', 2600); return false; } G.money -= n; X.audio.play('cash'); return true; }, earn: n => { G.money += n; X.audio.play('cash'); }, xp: n => { G.xp += n; }, heat: n => X.roam.addHeat(n),
    f: k => !!bag('f')[k], set: (k, v = 1) => { bag('f')[k] = v; }, n: k => (bag('n')[k] = (bag('n')[k] || 0) + 1), inv: k => bag('inv')[k] || 0, give: k => { bag('inv')[k] = (bag('inv')[k] || 0) + 1; }, take: k => { if (bag('inv')[k] > 0) bag('inv')[k]--; },
    foil: () => { st().foil = (st().foil || 0) + 1; }, fooled: () => { st().fooled = (st().fooled || 0) + 1; }, leave: sec => { q.away = X.clock() + sec; }, skip: () => X.bus.emit('time:skip'), clap: () => X.audio.play('clap'),
    calm: sec => { S.calmT = sec; X.roam.calm(); }, lucky: n => { st().lucky = (st().lucky || 0) + n; },
    job: d => { X.ui.close(); if (X.missions.M) return X.say(null, 'Finis d’abord ce que tu as commencé.', 2400); X.missions.start({ id: 'ev:street:' + o.id + ':' + (++seq), event: 'street', title: d.title, from: d.from || o.name, reward: d.reward, brief: d.brief, win: d.win || 'Affaire réglée.', build: d.steps }); },
    move: (x, z) => { bag('at')[o.id] = [x, z]; const i = taken.findIndex(t => t[0] === q.x && t[1] === q.z); if (i >= 0) taken.splice(i, 1); if (placeOdd(q)) X.phone.pin = { x: q.x, z: q.z }; },
  }; return c; };
  const talk = q => { if (!bag('met')[q.o.id]) { bag('met')[q.o.id] = 1; G.xp += 10; } q.g.a = Math.atan2(foot.x - q.x, foot.z - q.z); if (q.twin) q.twin.a = q.g.a; X.audio.play('ui'); q.o.talk(ctxOf(q)); X.save(); };
  S.talk = id => { const q = S.odd.find(o => o.o.id === id); if (q) talk(q); return !!q; };

  // ---------- booths, pianos, photo booths, crates ----------
  const answer = b => { b.ring = 0; b.bell.visible = false; b.wait = 240 + rnd() * 120; const far = DARE_TO.map(([key, name]) => ({ key, name, p: X.PL[key] })).filter(f => f.p && Math.hypot(f.p.x - b.x, f.p.z - b.z) > 500), d = pick(DARES)(pick(far.length ? far : [{ key: 'qg', name: 'au bar' }]));
    X.ui.open('odd', (c, m) => { m.x = X.ui.close; X.ui.head(c, 'Cabine téléphonique', d.title, '« ' + d.brief + ' » La voix est déformée. ' + X.euro(d.reward) + ' si tu réussis ; rien si tu échoues.');
      X.ui.btn(c, 'Relever le défi', () => { X.ui.close(); if (X.missions.M) return; st().dares = (st().dares || 0) + 1; X.missions.start({ id: 'ev:street:booth:' + (++seq), event: 'street', title: d.title, from: 'La voix', reward: d.reward, brief: d.brief, win: 'Le téléphone de la cabine sonne une fois, tout seul. Sous la tablette, une enveloppe.', build: d.steps }); }); X.ui.btn(c, 'Raccrocher', X.ui.close, 'mbtn go'); }); };
  const play = p => { X.audio.play('piano', pick(TUNES)); for (const q of traffic.peds) if (q.on && Math.hypot(q.x - p.x, q.z - p.z) < 12) { q.hold = 3.2; q.a = Math.atan2(p.x - q.x, p.z - q.z); } const first = X.clock() - p.t > 60 || !p.t; p.t = X.clock();
    if (first) { G.xp += 5; bag('n').piano = (bag('n').piano || 0) + 1; setTimeout(() => X.audio.play('clap'), 1700); X.say(null, pick(['Trois passants s’arrêtent. L’un d’eux filme.', 'Une fenêtre s’ouvre au deuxième. Quelqu’un applaudit.', 'Tu ne sais pas jouer. Personne ne te le dit.']), 3200, { quiet: true }); } };
  const LOOKS = [[0xb3261e, 0x16171a], [0x1b4fd6, 0xc9b79a], [0xe9b90f, 0x2b2f3a], [0x3fa34d, 0x16171a], [0xd8427a, 0xf1f1ee], [0x5a2d6e, 0x8a8f96], [0xeeeeea, 0x1f2a3d], [0xd2560c, 0x3a2c22], [0x16171a, 0xb3261e]];
  const photo = () => { if (G.money < 4) return X.say(null, 'Il te manque ' + X.euro(4 - G.money) + ' pour le photomaton.', 2400); G.money -= 4; const l = pick(LOOKS.filter(q => q[0] !== G.look.top)); G.look.top = l[0]; G.look.leg = l[1]; foot.dress(); X.tune(); bag('n').photo = (bag('n').photo || 0) + 1; X.audio.play('flash'); X.ui.flash && X.ui.flash(); X.save();
    X.say(null, pick(['Quatre flashs. Tu ressors, et tu ne portes plus du tout la même chose. La machine a des idées.', 'Sur les photos, tu fermes les yeux quatre fois. En revanche, la nouvelle tenue te va bien.', 'La machine crache quatre photos de quelqu’un d’autre, et te rend habillé autrement.']), 4200); };
  const open = c => { if (X.clock() < c.back) return; c.back = X.clock() + 420 + rnd() * 240; setI(crateM, c.i, c.x, c.y, c.z, 0, 0); st().crates = (st().crates || 0) + 1; const fx = X.E.fx; fx.burst('dust', 10, c.x, c.y + 0.4, c.z, 0, 1.2, 0, 2.4, 1.6); X.audio.play('crunch');
    let w = rnd() * LOOT.reduce((s, l) => s + l[0], 0), L = LOOT[0]; for (const l of LOOT) { if ((w -= l[0]) <= 0) { L = l; break; } } const lucky = st().lucky > 0 && L[1] === 'cash'; let n = Math.round(L[2] + rnd() * (L[3] - L[2])); if (lucky) { n *= 2; st().lucky--; }
    if (L[1] === 'cash' || L[1] === 'party') { G.money += n; X.audio.play('cash'); } if (L[1] === 'xp') G.xp += n; if (L[1] === 'party') fx.burst('confetti', 30, c.x, c.y + 1, c.z, 0, 3.5, 0, 3, 1); if (L[1] === 'boost') ride.boost = 9; if (L[1] === 'birds') fx.burst('puff', 8, c.x, c.y + 0.8, c.z, 0, 3, 0, 2.5, 1.2);
    X.say(null, 'Caisse mystère : ' + L[4] + (L[1] === 'cash' ? ' +' + X.euro(n) + (lucky ? ' (doublé : la voyante avait raison)' : '') : L[1] === 'xp' ? ' +' + n + ' XP' : ''), 4200); X.save(); };
  X.bus.on('punch', d => { for (const c of S.crates) if (X.clock() >= c.back && Math.hypot(c.x - d.x, c.z - d.z) < 1.5) { d.handled = true; return open(c); } for (const b of S.balloons) if (!bag('pop')[b.i] && Math.hypot(b.x - d.x, b.z - d.z) < 1.5) { d.handled = true; return pop(b); } });
  const pop = b => { bag('pop')[b.i] = 1; setI(balM, b.i, 0, 0, 0, 0, 0); setI(strM, b.i, 0, 0, 0, 0, 0); X.audio.play('pop'); X.E.fx.burst('confetti', 12, b.x, b.y + 2, b.z, 0, 1.5, 0, 2.2, 0.8); G.money += 3; const n = Object.keys(bag('pop')).length; X.say(null, 'Ballon éclaté : ' + n + '/' + S.balloons.length + '. +3 €' + (n === S.balloons.length ? ' — il n’en reste plus un seul dans Paris !' : ''), 2200, { quiet: n % 5 !== 0 && n !== 1 }); X.save(); };
  const grab = b => { b.gone = 1; setI(billM, b.i, 0, 0, 0, 0, 0); G.money += b.v; X.audio.play('cash'); if (b.dyn) return X.say(null, '+' + X.euro(b.v), 1200, { quiet: true }); bag('cash')[b.i] = 1; const n = Object.keys(bag('cash')).length; X.say(null, 'Billet de ' + b.v + ' € trouvé (' + n + '/' + S.bills.filter(q => !q.dyn).length + ').', 2400, { quiet: n % 5 !== 0 && n !== 1 }); X.save(); };

  // ---------- what the walker can do here ----------
  S.offer = () => { if (!foot.on || foot.inside || X.missions.M) return null; let best = null, bd = 2.7; const near = (p, r, o) => { const d = Math.hypot(p.x - foot.x, p.z - foot.z); if (d < Math.min(bd, r)) { bd = d; best = o; } };
    for (const q of S.odd) if (here(q)) near(q, 2.7, { label: 'Parler · ' + q.o.name, fn: () => talk(q) }); for (const b of S.booths) if (b.ring > 0) near(b, 2.4, { label: 'Décrocher', fn: () => answer(b) });
    for (const p of S.pianos) near(p, 2.2, { label: 'Jouer du piano', fn: () => play(p) }); for (const p of S.photos) near(p, 2.4, { label: 'Photomaton · 4 €', fn: photo }); for (const c of S.crates) if (X.clock() >= c.back) near(c, 1.9, { label: 'Ouvrir la caisse', fn: () => open(c) });
    return best; };

  // ---------- things that happen ----------
  // gunshots somewhere near (a hold-up starting: game/events.js): the sound, the flashes, people running
  S.shots = (x, z) => { const fx = X.E.fx; [0, 320, 470, 1150, 1300].forEach((ms, k) => setTimeout(() => { X.audio.play('shot'); fx.emit('flash', x + (rnd() - 0.5) * 3, 1.4, z + (rnd() - 0.5) * 3, 0, 0, 0, 0.5); }, ms)); setTimeout(() => X.audio.play('alarm'), 1700); for (const p of traffic.peds) if (p.on && Math.hypot(p.x - x, p.z - z) < 70) p.flee = 6; };
  // an armoured van has lost a bag: banknotes on the roadway ahead, for half a minute
  const road = (x, z) => !(world.kerb(x, z) > 0.02) && !world.hit(x, z, 0.8) && Math.max(Math.abs(x), Math.abs(z)) < world.lim - 20;
  const cashRain = () => { if (S.bills.some(b => b.dyn)) return false; const sx = Math.sin(me.a), sz = Math.cos(me.a); let c = null; for (let d = 70; d <= 130 && !c; d += 12) for (const off of [0, -8, 8, -18, 18]) { const x = me.x + sx * d + sz * off, z = me.z + sz * d - sx * off; if (road(x, z)) { c = { x, z }; break; } } if (!c) return false;
    let n = 0; for (let k = 0; k < 60 && n < DYN; k++) { const x = c.x + (rnd() - 0.5) * 20, z = c.z + (rnd() - 0.5) * 20; if (!road(x, z)) continue; const i = COUNT.bills + n, v = pick([5, 10, 10, 20]), col = VAL.find(q => q[0] === v)[1]; billM.setColorAt(i, C(col)); if (billM.instanceColor) billM.instanceColor.needsUpdate = true; S.bills.push({ i, x, z, y: 0, v, ph: rnd() * 6, dyn: 1, until: X.clock() + 38 }); n++; }
    if (!n) return false; X.audio.play('cash'); X.say(null, 'Un fourgon blindé vient de perdre un sac : des billets volent sur la chaussée, droit devant ! (' + world.street(c.x, c.z) + ')', 5200); S.rain = { x: c.x, z: c.z, until: X.clock() + 38 }; return true; };
  // a saucer, at night: whoever goes under it wakes up somewhere else
  const saucer = (() => { const g = new THREE.Group(), hull = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 5.2, 1.1, 24), new THREE.MeshStandardNodeMaterial({ color: 0x8f98a6, roughness: 0.3, metalness: 0.8 })), dome = new THREE.Mesh(new THREE.SphereGeometry(1.7, 16, 10, 0, 6.2832, 0, 1.5708), new THREE.MeshStandardNodeMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.6, roughness: 0.1 }));
    dome.position.y = 0.5; const glow = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.22, 8, 30), mk.flat('#9dfcff', { opacity: 0.95 })); glow.rotation.x = Math.PI / 2; glow.position.y = -0.45; const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 6.5, 1, 20, 1, true), mk.flat('#9dfcff', { opacity: 0.13, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); beam.name = 'beam';
    g.add(hull, dome, glow, beam); g.visible = false; scene.add(g); return g; })();
  const ufoStart = () => { const sx = Math.sin(me.a), sz = Math.cos(me.a); let c = null; for (let d = 170; d >= 90 && !c; d -= 20) for (const off of [0, -25, 25]) { const x = me.x + sx * d + sz * off, z = me.z + sz * d - sx * off; if (road(x, z)) { c = { x, z }; break; } } if (!c) return false;
    S.ufo = { x: c.x, z: c.z, y: 46, until: X.clock() + 75 }; X.audio.play('ufo'); X.say(null, 'Une lumière ronde, immobile au-dessus de « ' + (world.street(c.x, c.z) || 'la ville') + ' ». Elle ne clignote pas comme un avion.', 5200); return true; };
  const abduct = () => { const u = S.ufo; S.ufo = null; st().ufo = (st().ufo || 0) + 1; G.xp += 80; X.audio.play('ufo'); const spots = nav.far.filter(p => Math.hypot(p.x - u.x, p.z - u.z) > 900), p = pick(spots.length ? spots : nav.far);
    X.ui.fade(() => { saucer.visible = false; if (foot.on) { const q = X.moves.pave(p.x, p.z, 60, 0.6) || p; foot.x = q.x; foot.z = q.z; foot.y = world.kerb(q.x, q.z); foot.v = 0; } else Object.assign(ride, { x: p.x, z: p.z, a: p.a || 0, dir: p.a || 0, v: 0, lean: 0 }); X.trail.length = 0; if (X.ui.flash) X.ui.flash();
      X.say(null, 'Un blanc. Tu te réveilles ' + (world.street(p.x, p.z) ? '« ' + world.street(p.x, p.z) + ' »' : 'ailleurs') + ', un goût de métal dans la bouche. Il te manque dix minutes' + (foot.on ? ', et ta moto est restée là-bas.' : '.') + ' +80 XP', 8000); X.save(); }); };
  const fireworks = () => { const sx = Math.sin(me.a), sz = Math.cos(me.a); S.fire = { x: me.x + sx * 130, z: me.z + sz * 130, until: X.clock() + 16, t: 0 }; if (!st().fire) { st().fire = 1; G.xp += 10; } X.say(null, 'Un feu d’artifice part des toits, droit devant. Personne ne sait ce qu’on fête.', 4200, { quiet: true }); return true; };
  S.wait = sec => { incT = sec; };          // (tests: nothing happens on its own for that long)
  S.happen = k => (k === 'cash' ? cashRain() : k === 'ufo' ? ufoStart() : k === 'fire' ? fireworks() : false);

  // ---------- every frame ----------
  let t = 0, slow = 0, incT = 45 + rnd() * 30, ufoNight = false;
  S.tick = (dt, playing, free) => { t += dt; for (let k = 0; k < 3 && todo.length; k++) todo.shift()(); if (!playing) return; const clock = X.clock(), v = foot.on ? Math.abs(foot.v || 0) : ride.v;
    if (S.calmT > 0) { S.calmT -= dt; X.roam.heat = 0; }
    if (!foot.inside) {
      for (let k = S.bills.length - 1; k >= 0; k--) { const b = S.bills[k]; if (b.gone || (!b.dyn && bag('cash')[b.i])) { if (b.dyn) S.bills.splice(k, 1); continue; } if (b.dyn && clock > b.until) { setI(billM, b.i, 0, 0, 0, 0, 0); S.bills.splice(k, 1); continue; } const d = Math.hypot(b.x - me.x, b.z - me.z); if (d < 1.6) { grab(b); if (b.dyn) S.bills.splice(k, 1); } else if (d < 110) setI(billM, b.i, b.x, b.y + 0.55 + Math.sin(t * 2 + b.ph) * 0.08, b.z, t * 1.6 + b.ph, 1, 0.5); else if (!b.far) { b.far = 1; setI(billM, b.i, b.x, b.y + 0.55, b.z, b.ph, 1, 0.5); } if (d < 110) b.far = 0; }
      for (const b of S.balloons) { if (bag('pop')[b.i]) continue; const d = Math.hypot(b.x - me.x, b.z - me.z); if (d < 1.5) pop(b); else if (d < 110 || !b.set) { b.set = 1; const sw = Math.sin(t * 1.3 + b.ph) * 0.12; setI(balM, b.i, b.x + sw, b.y + 2.25, b.z, 0, 1); setI(strM, b.i, b.x + sw * 0.5, b.y + 1.5, b.z, 0, 1); } }
      for (const c of S.crates) { if (clock < c.back) continue; if (c.back) { c.back = 0; setI(crateM, c.i, c.x, c.y + 0.43, c.z, c.a, 1); } if (!foot.on && ride.v > 4 && Math.hypot(c.x - ride.x, c.z - ride.z) < 1.5) { ride.v *= 0.75; open(c); } }
    }
    if ((slow -= dt) <= 0) { slow = 0.4;
      for (const q of S.odd) { const on = here(q), d = on ? Math.hypot(q.x - me.x, q.z - me.z) : 1e9; q.prop.visible = d < 130; q.near = d < 80; if (on && d < 12 && v < 6 && !q.hailed && !X.missions.M && q.o.hail) { q.hailed = true; X.say(q.o.name, q.o.hail, 3400); } if (d > 45) q.hailed = false; }
      for (const b of S.booths) { const d = Math.hypot(b.x - me.x, b.z - me.z); b.g.visible = d < 220; if (b.ring > 0) { b.ring -= 0.4; if (b.ring <= 0 || d > 90) { b.ring = 0; b.bell.visible = false; b.wait = 90 + rnd() * 60; } } else if (free && d < 45 && (b.wait -= 0.4) <= 0 && !S.booths.some(o => o.ring > 0)) { b.ring = 45; b.beep = 0; X.say(null, 'Une cabine téléphonique sonne, tout près. Personne ne décroche.', 3600, { quiet: true }); } }
      for (const p of S.pianos) p.g.visible = Math.hypot(p.x - me.x, p.z - me.z) < 200; for (const p of S.photos) p.g.visible = Math.hypot(p.x - me.x, p.z - me.z) < 200;
    }
    for (const b of S.booths) if (b.ring > 0) { b.bell.visible = true; b.bell.scale.setScalar(1 + 0.25 * Math.abs(Math.sin(t * 9))); if ((b.beep -= dt) <= 0 && Math.hypot(b.x - me.x, b.z - me.z) < 60) { b.beep = 2.2; X.audio.play('ring'); } }
    // the saucer
    if (S.ufo) { const u = S.ufo, d = Math.hypot(u.x - me.x, u.z - me.z); u.y += ((d < 70 ? 13 : 46) - u.y) * Math.min(1, dt * 0.8); saucer.visible = true; saucer.position.set(u.x, u.y, u.z); saucer.rotation.y = t * 0.8; const beam = saucer.getObjectByName('beam'); beam.scale.set(1, u.y, 1); beam.position.y = -u.y / 2;
      if (d < 7 && u.y < 16) abduct(); else if (clock > u.until || d > 420) { S.ufo = null; saucer.visible = false; X.say(null, 'La lumière s’éteint d’un coup. Tu n’as rien vu.', 3000, { quiet: true }); } } else if (saucer.visible) saucer.visible = false;
    if (S.fire) { const f = S.fire; if (clock > f.until) S.fire = null; else if ((f.t -= dt) <= 0) { f.t = 0.7 + rnd() * 0.5; X.audio.play('boom'); const fx = X.E.fx, x = f.x + (rnd() - 0.5) * 50, y = 34 + rnd() * 22, z = f.z + (rnd() - 0.5) * 50; fx.emit('flash', x, y, z, 0, 0, 0, 5); for (let i = 0; i < 34; i++) { const a = rnd() * 6.283, e = rnd() * 3.14 - 1.57, s = 9 + rnd() * 6; fx.emit('confetti', x, y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + 3, Math.sin(a) * Math.cos(e) * s, 24); } } }          /* (seen from a hundred metres: each spark is drawn two metres wide) */
    // now and then, something
    if (!night()) ufoNight = false;
    if (free && !X.roam.patrol && (incT -= dt) <= 0) { incT = 70 + rnd() * 60; const k = night() ? pick(ufoNight ? ['fire', 'cash'] : ['ufo', 'ufo', 'fire', 'cash']) : rnd() < 0.7 ? 'cash' : ''; if (k && S.happen(k) && k === 'ufo') ufoNight = true; }
  };
  S.people = out => { let n = 0; for (const q of S.odd) if (q.near && here(q) && n < 6) { out.push(q.g); if (q.twin) out.push(q.twin); n++; } };
  S.dots = out => { for (const q of S.odd) if (here(q)) out.push({ x: q.x, z: q.z, col: bag('met')[q.o.id] ? '#8f7bd6' : '#c9a6ff', r: 3, near: true }); for (const b of S.booths) if (b.ring > 0) out.push({ x: b.x, z: b.z, col: '#ffffff', r: 3.6 });
    for (const c of S.crates) if (X.clock() >= c.back) out.push({ x: c.x, z: c.z, col: '#c98d4b', r: 2.4, near: true }); if (S.ufo) out.push({ x: S.ufo.x, z: S.ufo.z, col: '#9dfcff', r: 4.4 }); if (S.rain && X.clock() < S.rain.until) out.push({ x: S.rain.x, z: S.rain.z, col: '#7bd88f', r: 4 }); };
  S.stats = () => ({ met: Object.keys(bag('met')).length, odd: S.odd.length, cash: Object.keys(bag('cash')).length, bills: S.bills.filter(b => !b.dyn).length, pop: Object.keys(bag('pop')).length, balloons: S.balloons.length, foil: st().foil || 0, crates: st().crates || 0 });
  // a new career: everybody back in place, everything back on the pavements
  S.reset = () => { S.ufo = null; S.fire = null; S.rain = null; S.calmT = 0; for (const q of S.odd) { q.away = 0; q.hailed = false; const i = taken.findIndex(t => t[0] === q.x && t[1] === q.z); if (i >= 0) taken.splice(i, 1); placeOdd(q); } for (const c of S.crates) c.back = 0.001; for (const b of S.balloons) b.set = 0; for (let k = S.bills.length - 1; k >= 0; k--) { const b = S.bills[k]; if (b.dyn) { setI(billM, b.i, 0, 0, 0, 0, 0); S.bills.splice(k, 1); } else { b.gone = 0; b.far = 0; } } };
  return S;
}
