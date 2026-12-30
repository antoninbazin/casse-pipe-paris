// Effects drawn on top of the world: particles (tyre smoke, sparks, dust, spray, rain, confetti), skid marks left on the road,
// and pools of light on the ground at night (under the street lamps, in front of the vehicles).
// Everything lives in a few meshes whose vertices are rewritten each frame: no object is created while the game runs.
import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';

// what each kind of particle looks like: life (s), size from s0 to s1 (m), colour, opacity, how it moves
//   rise: m/s² upwards   drag: 1/s   grav: m/s²   streak: drawn as a line along its speed (len = seconds of travel)
const KINDS = {
  smoke: { life: [0.8, 1.5], s0: 0.22, s1: 1.5, c: [0.86, 0.86, 0.88], a: 0.34, rise: 0.9, drag: 1.8 },
  dark: { life: [1, 1.8], s0: 0.2, s1: 1.3, c: [0.12, 0.12, 0.13], a: 0.42, rise: 1.3, drag: 1.2 },
  dust: { life: [0.5, 0.9], s0: 0.18, s1: 0.95, c: [0.62, 0.56, 0.47], a: 0.3, rise: 0.3, drag: 2.4 },
  spray: { life: [0.35, 0.6], s0: 0.14, s1: 0.8, c: [0.78, 0.83, 0.88], a: 0.2, rise: 0, drag: 2.2, grav: 3 },
  puff: { life: [0.4, 0.7], s0: 0.06, s1: 0.34, c: [0.7, 0.7, 0.72], a: 0.16, rise: 0.5, drag: 2 },
  spark: { life: [0.25, 0.6], s0: 0.03, s1: 0.012, c: [7, 3.2, 0.7], a: 1, grav: 11, drag: 0.6, streak: 0.045 },
  rain: { life: [0.5, 0.5], s0: 0.016, s1: 0.016, c: [0.86, 0.9, 1], a: 0.34, streak: 0.024 },
  splash: { life: [0.16, 0.26], s0: 0.03, s1: 0.2, c: [0.82, 0.87, 0.93], a: 0.3 },
  glass: { life: [0.7, 1.3], s0: 0.045, s1: 0.03, c: [1.5, 1.75, 1.8], a: 0.85, grav: 9.5, drag: 0.5 },
  shard: { life: [0.7, 1.5], s0: 0.09, s1: 0.07, c: [0.07, 0.07, 0.075], a: 1, grav: 9.8, drag: 0.4 },
  fire: { life: [0.35, 0.75], s0: 0.5, s1: 0.12, c: [6.5, 2.1, 0.35], a: 0.75, rise: 3.4, drag: 1.4 },
  soot: { life: [1.8, 3.4], s0: 0.5, s1: 3.2, c: [0.05, 0.048, 0.045], a: 0.6, rise: 2.4, drag: 0.8 },
  blast: { life: [0.18, 0.42], s0: 1.4, s1: 5.2, c: [9, 4.2, 1.1], a: 0.85, rise: 1.5, drag: 1 },
  confetti: { life: [1.6, 2.6], s0: 0.07, s1: 0.07, c: null, a: 1, grav: 2.6, drag: 1.6 },
  flash: { life: [0.12, 0.2], s0: 1.2, s1: 3.4, c: [6, 6, 6.6], a: 0.9 },
};
const PARTY = [[1, 0.32, 0.25], [1, 0.75, 0.2], [0.3, 0.8, 0.45], [0.3, 0.6, 1], [0.85, 0.4, 0.95], [1, 1, 1]];

export function makeFx(scene, camera, opt = {}) {
  const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  // a mesh of `cap` quads whose corners, colours and opacities are written by hand
  const quads = (cap, mat, order) => {
    const pos = new Float32Array(cap * 12), col = new Float32Array(cap * 12).fill(1), alp = new Float32Array(cap * 4), uv = new Float32Array(cap * 8), idx = new Uint16Array(cap * 6);
    for (let i = 0; i < cap; i++) { uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8); idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }
    const g = new THREE.BufferGeometry(), dyn = (a, n) => { const b = new THREE.BufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); return b; }, P = dyn(pos, 3), C = dyn(col, 3), A = dyn(alp, 1);
    g.setAttribute('position', P); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', C); g.setAttribute('aA', A); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setDrawRange(0, 0);
    mat.opacityNode = attribute('aA', 'float'); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; m.castShadow = m.receiveShadow = false; m.visible = false; scene.add(m);
    return { cap, pos, col, alp, P, C, A, g, m, flush(n) { g.setDrawRange(0, n * 6); P.needsUpdate = C.needsUpdate = A.needsUpdate = true; m.visible = n > 0; } };
  };
  const basic = o => new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, ...o });

  // ---------- particles ----------
  const CAP = opt.touch ? 320 : 700, Q = quads(CAP, basic({ map: soft, vertexColors: true, side: THREE.DoubleSide }), 6), live = [], pool = [];
  const rx = new THREE.Vector3(), ux = new THREE.Vector3(), fw = new THREE.Vector3(), tv = new THREE.Vector3(), sv = new THREE.Vector3();
  const F = {
    // one particle of a kind, at a place, with a speed; k scales its size
    emit(kind, x, y, z, vx = 0, vy = 0, vz = 0, k = 1) {
      if (live.length >= CAP) return; const K = KINDS[kind], p = pool.pop() || {}, c = K.c || PARTY[Math.floor(Math.random() * PARTY.length)];
      p.K = K; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.life = K.life[0] + Math.random() * (K.life[1] - K.life[0]); p.k = k; p.r = c[0]; p.g = c[1]; p.b = c[2]; p.spin = Math.random() * 6.28; live.push(p);
    },
    // a handful at once, thrown around a direction
    burst(kind, n, x, y, z, vx, vy, vz, spread, k) { for (let i = 0; i < n; i++) F.emit(kind, x + (Math.random() - 0.5) * 0.3, y + Math.random() * 0.2, z + (Math.random() - 0.5) * 0.3, vx + (Math.random() - 0.5) * spread, vy + Math.random() * spread * 0.6, vz + (Math.random() - 0.5) * spread, k); },
    get count() { return live.length; },
  };

  // ---------- skid marks: flat strips on the road, the oldest are reused ----------
  const SK = opt.touch ? 220 : 420, K2 = quads(SK, basic({ color: 0x060606, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 2), last = {}; let skN = 0, skUsed = 0, fadeT = 0;
  // call every frame for each tyre that slides: id names the tyre, w is the width of the mark, s its strength (0 ends the mark)
  F.skid = (id, x, y, z, w, s) => {
    const l = last[id]; if (s <= 0.05) { last[id] = null; return; } if (!l) { last[id] = { x, z }; return; } const dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); if (d < 0.25) return; if (d > 4) { last[id] = { x, z }; return; }
    const nx = -dz / d * w / 2, nz = dx / d * w / 2, i = skN % SK, o = i * 12, yy = y + 0.035; K2.pos.set([l.x - nx, yy, l.z - nz, l.x + nx, yy, l.z + nz, x + nx, yy, z + nz, x - nx, yy, z - nz], o); K2.alp.fill(Math.min(0.75, s * 0.75), i * 4, i * 4 + 4);
    skN++; skUsed = Math.min(SK, skUsed + 1); l.x = x; l.z = z; K2.flush(skUsed);
  };

  // ---------- light on the ground ----------
  const add = o => basic({ map: soft, blending: THREE.AdditiveBlending, fog: false, ...o });
  const POOLS = 72, L = quads(POOLS, add({ vertexColors: true }), 3); let nPool = 0, lamps = null, night = 0;
  // a patch of light lying on the road: centre, heading, length, width, colour, strength. Cleared every frame.
  F.pool = (x, z, a, len, wid, r, g, b, s, y = 0.05) => {
    if (nPool >= POOLS || s <= 0.01) return; const sx = Math.sin(a) * len / 2, sz = Math.cos(a) * len / 2, cx = Math.cos(a) * wid / 2, cz = -Math.sin(a) * wid / 2, o = nPool * 12;
    L.pos.set([x - sx - cx, y, z - sz - cz, x - sx + cx, y, z - sz + cz, x + sx + cx, y, z + sz + cz, x + sx - cx, y, z + sz - cz], o); for (let k = 0; k < 4; k++) { L.col[o + k * 3] = r; L.col[o + k * 3 + 1] = g; L.col[o + k * 3 + 2] = b; } L.alp.fill(s, nPool * 4, nPool * 4 + 4); nPool++;
  };
  // the street lamps: a fixed pool of warm light under each, lit at night. pts: [x, z, y]
  F.lamps = pts => {
    const n = pts.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), idx = new (n * 4 > 65535 ? Uint32Array : Uint16Array)(n * 6), R = 7.5;
    pts.forEach((p, i) => { const y = (p[2] || 0) + 0.06; pos.set([p[0] - R, y, p[1] - R, p[0] + R, y, p[1] - R, p[0] + R, y, p[1] + R, p[0] - R, y, p[1] + R], i * 12); uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8); idx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2], i * 6); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    lamps = new THREE.Mesh(g, add({ color: new THREE.Color(1, 0.72, 0.38), opacity: 0 })); lamps.renderOrder = 3; lamps.visible = false; scene.add(lamps);
  };
  // how dark it is (0 day .. 1 night): the lamp pools follow
  F.night = k => { night = k; if (lamps) { lamps.material.opacity = 0.34 * k; lamps.visible = k > 0.04; } };

  // ---------- rain: streaks falling around the camera, splashes on the ground ----------
  let rain = 0, rainAcc = 0;
  F.rain = k => { rain = k; };

  F.update = (dt, wind = 0) => {
    camera.updateMatrixWorld(); const e = camera.matrixWorld.elements; rx.set(e[0], e[1], e[2]); ux.set(e[4], e[5], e[6]); fw.set(-e[8], -e[9], -e[10]); const cx = e[12], cy = e[13], cz = e[14];
    if (rain > 0.02) { rainAcc += dt * rain * (opt.touch ? 320 : 760); while (rainAcc >= 1) { rainAcc--; const a = Math.random() * 6.283, d = 3 + Math.random() * 15, x = cx + fw.x * 7 + Math.cos(a) * d, z = cz + fw.z * 7 + Math.sin(a) * d; if (Math.random() < 0.82) F.emit('rain', x, cy + 2 + Math.random() * 7, z, 1.5 + wind, -19 - Math.random() * 5, 0.6); else F.emit('splash', x, 0.07 + (Math.random() < 0.5 ? 0.15 : 0), z); } }
    let n = 0;
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i], K = p.K; p.t += dt; if (p.t >= p.life || (K === KINDS.rain && p.y < 0.1)) { live[i] = live[live.length - 1]; live.pop(); pool.push(p); continue; }
      if (K.drag) { const d = Math.max(0, 1 - K.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; } p.vy += ((K.rise || 0) - (K.grav || 0)) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03 && K.grav) { p.y = 0.03; p.vy *= -0.35; }
      const u = p.t / p.life, s = (K.s0 + (K.s1 - K.s0) * u) * p.k, al = K.a * (K === KINDS.rain ? 1 : Math.min(1, p.t * 14) * (1 - u) * (1 - u * 0.4)), o = n * 12;
      if (K.streak) { tv.set(p.vx, p.vy, p.vz).multiplyScalar(K.streak); sv.crossVectors(tv, fw).normalize().multiplyScalar(s); }                                  // a line along its flight, facing the camera
      else if (K === KINDS.confetti) { const c = Math.cos(p.spin + p.t * 7), sn = Math.sin(p.spin + p.t * 7); sv.copy(rx).multiplyScalar(s * c).addScaledVector(ux, s * sn); tv.copy(ux).multiplyScalar(s * c * 0.6).addScaledVector(rx, -s * sn * 0.6); }
      else { sv.copy(rx).multiplyScalar(s); tv.copy(ux).multiplyScalar(s); }
      const P = Q.pos; P[o] = p.x - sv.x - tv.x; P[o + 1] = p.y - sv.y - tv.y; P[o + 2] = p.z - sv.z - tv.z; P[o + 3] = p.x + sv.x - tv.x; P[o + 4] = p.y + sv.y - tv.y; P[o + 5] = p.z + sv.z - tv.z; P[o + 6] = p.x + sv.x + tv.x; P[o + 7] = p.y + sv.y + tv.y; P[o + 8] = p.z + sv.z + tv.z; P[o + 9] = p.x - sv.x + tv.x; P[o + 10] = p.y - sv.y + tv.y; P[o + 11] = p.z - sv.z + tv.z;
      for (let k = 0; k < 4; k++) { Q.col[o + k * 3] = p.r; Q.col[o + k * 3 + 1] = p.g; Q.col[o + k * 3 + 2] = p.b; Q.alp[n * 4 + k] = al; } n++;
    }
    Q.flush(n);
    if ((fadeT -= dt) <= 0 && skUsed) { fadeT = 0.5; let any = false; for (let i = 0; i < skUsed * 4; i++) if (K2.alp[i] > 0) { K2.alp[i] = Math.max(0, K2.alp[i] - 0.012); any = true; } if (any) K2.A.needsUpdate = true; }    // marks wear off in half a minute
    L.flush(nPool); nPool = 0;
  };
  return F;
}
