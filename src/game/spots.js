// Fixed things of the street that play back: speed cameras (a flash, a fine, a record) and building-site ramps to jump from.
// Both are placed once from the map, the same for everyone. Cameras tell the rest of the game through the 'flash' event.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const RADARS = [['fochM', 'avenue Foch'], ['briN', 'Champs-Élysées'], ['opera', 'Grande Armée'], ['invalides', 'avenue Kléber'], ['chantier', 'avenue de Wagram'], ['nation', 'avenue de Friedland']];
const LIMIT = 50 / 3.6, TRIGGER = 62 / 3.6, WARN = 200, FAST = 56 / 3.6;          // WARN: metres at which a radar ahead is announced; FAST: above it the announcement is a warning

export function makeSpots(X, scene) {
  const { G, world, traffic, PL, me, ride } = X, S = { radars: [], ramps: [] }; G.radar = G.radar || {}; G.jumps = G.jumps || {};
  const mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1, side: THREE.DoubleSide }), parts = [];
  const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, col = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); parts.push(g); };

  // ---------- speed cameras: a grey box on a post at the kerb, looking down the street ----------
  RADARS.forEach(([key, name], i) => {
    const p = PL[key]; if (!p) return; const q = X.side(p, false) || p, y = world.kerb(q.x, q.z);
    paint(new THREE.CylinderGeometry(0.07, 0.09, 2.3, 8).translate(q.x, y + 1.15, q.z), 0x5d6166); paint(new THREE.BoxGeometry(0.46, 0.7, 0.42).rotateY(p.a || 0).translate(q.x, y + 2.6, q.z), 0x8a8f96);
    paint(new THREE.BoxGeometry(0.3, 0.3, 0.44).rotateY(p.a || 0).translate(q.x, y + 2.68, q.z), 0x0c0d0f); paint(new THREE.BoxGeometry(0.48, 0.12, 0.44).rotateY(p.a || 0).translate(q.x, y + 2.31, q.z), 0xe9b90f);
    S.radars.push({ i, x: p.x, z: p.z, px: q.x, pz: q.z, y, name, t: 0 });
  });

  // ---------- ramps: a wooden wedge in the parking lane, cones in front of it, nothing parked before or after ----------
  { const r = X.rng(9091), L = 5.6, W = 2.1, H = 1.3, slots = traffic.slots, order = slots.map((s, i) => [r(), i]).sort((a, b) => a[0] - b[0]).map(q => slots[q[1]]), taken = [];
    for (const s of order) {
      if (S.ramps.length >= 6) break; const sx = Math.sin(s.a), sz = Math.cos(s.a); if (Math.hypot(s.x, s.z) < 150 || Math.max(Math.abs(s.x), Math.abs(s.z)) > world.lim - 110 || S.ramps.some(q => Math.hypot(q.x - s.x, q.z - s.z) < 240) || S.radars.some(q => Math.hypot(q.x - s.x, q.z - s.z) < 60)) continue;
      let ok = true; for (let d = -34; d <= 62 && ok; d += 2) if (world.hit(s.x + sx * d, s.z + sz * d, 1.3) || world.kerb(s.x + sx * d, s.z + sz * d)) ok = false; if (!ok) continue;                // a clear run-up and a clear landing along the lane
      const x0 = s.x - sx * L / 2, z0 = s.z - sz * L / 2; S.ramps.push({ i: S.ramps.length, x: x0, z: z0, a: s.a, len: L, rise: L, wid: W, h: H, tx: x0 + sx * L, tz: z0 + sz * L }); taken.push(s);
      for (let k = slots.length - 1; k >= 0; k--) { const q = slots[k], dx = q.x - s.x, dz = q.z - s.z, f = dx * sx + dz * sz, l = dx * sz - dz * sx; if (Math.abs(l) < 1.8 && f > -38 && f < 44) slots.splice(k, 1); }
      // the wedge: slope, back and two sides, written in the frame of the ramp then turned to the street
      const P = (f, l, y) => [x0 + sx * f + sz * l, y, z0 + sz * f - sx * l], quad = (a, b, c, d, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); paint(g, col); }, w = W / 2;
      quad(P(0, -w, 0.02), P(0, w, 0.02), P(L, w, H), P(L, -w, H), 0xa07a4a); quad(P(L, -w, 0), P(L, w, 0), P(L, w, H), P(L, -w, H), 0x3a3f47);
      for (const l of [-w, w]) { quad(P(0, l, 0), P(L, l, 0), P(L, l, H), P(0.01, l, 0.01), 0xe9b90f); for (const f of [1.4, 2.8, 4.2]) quad(P(f, l * 1.01, 0), P(f + 0.5, l * 1.01, 0), P(f + 0.5, l * 1.01, H * (f + 0.5) / L), P(f, l * 1.01, H * f / L), 0x16171a); }
      for (const l of [-w - 0.25, w + 0.25]) { const c = P(-1.2, l, 0); paint(new THREE.ConeGeometry(0.16, 0.55, 10).translate(c[0], 0.28, c[2]), 0xe2560c); paint(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 10).translate(c[0], 0.36, c[2]), 0xf2efe8); }
    }
    world.ramps.push(...S.ramps);
  }
  if (parts.length) { const m = new THREE.Mesh(mergeGeometries(parts), mat); m.castShadow = m.receiveShadow = true; scene.add(m); }

  // which ramp a jump started from (the take-off point is the top of its slope)
  S.rampAt = (x, z) => { for (const q of S.ramps) if (Math.hypot(q.tx - x, q.tz - z) < 4.5) return q.i; return null; };
  S.jumped = (i, d) => { const best = G.jumps[i] || 0, first = !best; if (d > best) G.jumps[i] = Math.round(d * 10) / 10; const n = Object.keys(G.jumps).length; if (first) { G.money += 40; G.xp += 15; X.say(null, 'Tremplin ' + n + '/' + S.ramps.length + ' : ' + Math.round(d) + ' m. +40 €' + (n === S.ramps.length ? ' — tous sautés !' : ''), 3600); X.audio.play('ok'); } else if (d > best + 0.5) X.say(null, 'Record sur ce tremplin : ' + Math.round(d) + ' m', 2600, { quiet: true }); X.save(); };

  // the radar ahead on this road, if one is within WARN metres: it is announced once per approach (loudly when the speed is too
  // high), shown beside the speed, and the limiter (G.lim, an option) holds the bike at 50 km/h until it is passed
  S.ahead = null; let lastR = null;
  const aheadOf = () => { const sx = Math.sin(me.a), sz = Math.cos(me.a); let best = null, bd = WARN; for (const r of S.radars) { const dx = r.px - me.x, dz = r.pz - me.z, along = dx * sx + dz * sz, side = Math.abs(dx * sz - dz * sx); if (along > 4 && along < bd && side < 24 + along * 0.12) { bd = along; best = r; } } return best ? { r: best, d: bd } : null; };
  S.tick = (dt, riding) => {
    if (!riding) { S.ahead = null; ride.limit = 0; return; } const v = ride.v, M0 = X.missions.M, wantFlash = !!(M0 && M0.st.flash), A = S.ahead = aheadOf();
    for (const r of S.radars) if (r.warned && (!A || A.r !== r) && Math.hypot(r.px - me.x, r.pz - me.z) > WARN + 40) r.warned = 0;
    if (A) lastR = A.r; else if (lastR && Math.hypot(lastR.px - me.x, lastR.pz - me.z) > 22) lastR = null;          // the limiter holds until the radar is well behind: it photographs within 13 m, both ways
    ride.limit = G.lim && (A || lastR) && !wantFlash ? LIMIT : 0;
    if (A && !A.r.warned && !(A.r.t > 0)) { A.r.warned = 1; const fast = v > FAST;
      if (wantFlash) X.say(null, 'Radar à ' + Math.round(A.d / 10) * 10 + ' m, ' + A.r.name + ' : celui-là, il faut qu’il te voie.', 3000, { quiet: true });
      else if (G.lim) { X.say(null, 'Radar à ' + Math.round(A.d / 10) * 10 + ' m, ' + A.r.name + ' : le limiteur te ramène à 50.', 3200, { quiet: true }); if (fast) X.audio.play('ui'); }
      else if (fast) { X.say(null, 'Radar à ' + Math.round(A.d / 10) * 10 + ' m, ' + A.r.name + ' ! Tu roules à ' + Math.round(v * 3.6) + ' : freine jusqu’à 50.', 3600); X.audio.play('warn'); }
      else X.say(null, 'Radar à ' + Math.round(A.d / 10) * 10 + ' m, ' + A.r.name + ' : reste sous 60.', 2600, { quiet: true }); }
    for (const r of S.radars) {
      if (r.t > 0) { r.t -= dt; continue; } if (v < TRIGGER || Math.hypot(r.px - me.x, r.pz - me.z) > 13) continue; r.t = 7;
      const kmh = Math.round(v * 3.6), over = kmh - 50, M = X.missions.M, free = M && M.st.noFine, stolen = !!X.drive.cur && !X.drive.cur.job, fine = free || stolen ? 0 : Math.round((over < 30 ? 45 : over < 60 ? 90 : 135) * X.diff.fine);
      X.E.fx.emit('flash', r.px, r.y + 2.6, r.pz); X.ui.flash(); X.audio.play('flash'); const st = G.stat; st.flash++; st.flashTop = Math.max(st.flashTop, v); st.fines += fine; G.money = Math.max(0, G.money - fine); const rec = !G.radar[r.i] || v > G.radar[r.i]; if (rec) G.radar[r.i] = Math.round(v * 10) / 10;
      X.say(null, 'Flash ! ' + kmh + ' km/h au lieu de 50, ' + r.name + '. ' + (free ? 'L’amende partira chez Paturel.' : stolen ? 'Ce n’est pas ta plaque : la photo part à la police.' : '−' + fine + ' €.') + (rec && kmh > 80 ? ' Record de ce radar.' : ''), 3800); if (stolen) X.roam.addHeat(0.7);
      X.bus.emit('flash', { i: r.i, v }); X.save();
    }
  };
  S.dots = out => { for (const r of S.radars) out.push({ x: r.px, z: r.pz, col: '#ff5a4a', r: 2.6, near: true }); for (const q of S.ramps) out.push({ x: q.x, z: q.z, col: G.jumps[q.i] ? '#8a8f96' : '#ffd24a', r: 3.2, near: true }); };
  S.LIMIT = LIMIT; S.WARN = WARN; S.FAST = FAST;
  return S;
}
