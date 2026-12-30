/* Drivers. A mission puts vehicles in the street that really drive (they follow the streets, brake for the bends, bump and get dented like the rest):
     P.add('suv', { x, z, a }, { mode, col, v, armor })
   mode  flee: gets away from the player, street after street   ram: comes at the player and shoves him   attack: the same, at `target`
         go: drives to `to` ({ x, z }) at a steady pace   race: the same, flat out   wait: stands there
   v: its top speed (m/s)   armor: how well it takes the shocks   e.out: it will not move again */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function makePilots(X) {
  const { world, nav, crash, traffic, me, foot } = X, P = { list: [] };
  P.add = (type, at, o = {}) => { const e = X.vehicle(type, at.x, at.z, at.a || 0, o.col); Object.assign(e, { solid: true, foe: true, v: 0, armor: o.armor || 1, d: { mode: 'wait', v: 16, rt: 0, k: 1, pts: null, jam: 0, cool: 0, ...o } }); P.list.push(e); X.actors.push(e); traffic.hard.push(e); return e; };
  P.drop = e => { for (const l of [P.list, X.actors, traffic.hard]) { const i = l.indexOf(e); if (i >= 0) l.splice(i, 1); } };
  P.clear = () => { for (const e of P.list.slice()) P.drop(e); };
  // a place on the street between r0 and r1 metres from somebody, out of the walls; ahead: in front of him
  P.spot = (c, r0, r1, ahead) => { for (let n = 0; n < 60; n++) { const a = (c.a || 0) + (ahead ? (Math.random() - 0.5) * 1.2 : Math.random() * 6.28), d = r0 + Math.random() * (r1 - r0), q = nav.nodes[nav.nearest(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d)]; if (!q) continue; const l = Math.hypot(q[0] - c.x, q[1] - c.z); if (l < r0 * 0.7 || l > r1 * 1.5 || world.hit(q[0], q[1], 1.5) || traffic.hit(q[0], q[1], 2)) continue; return { x: q[0], z: q[1], a: Math.atan2(c.x - q[0], c.z - q[1]) }; } return { x: c.x - Math.sin(c.a || 0) * r0, z: c.z - Math.cos(c.a || 0) * r0, a: c.a || 0 }; };
  const sees = (e, g) => { const dx = g.x - e.x, dz = g.z - e.z, d = Math.hypot(dx, dz); if (d > 60) return false; for (let t = 4; t < d - 2; t += 4) if (world.hit(e.x + dx / d * t, e.z + dz / d * t, 0.6)) return false; return true; };
  // somewhere far to run to, away from the player
  const away = e => { let best = null; for (let i = 0; i < 9; i++) { const q = nav.spare.concat(nav.far)[Math.floor(Math.random() * (nav.spare.length + nav.far.length))], d = Math.hypot(q.x - e.x, q.z - e.z), m = Math.hypot(q.x - me.x, q.z - me.z), s = Math.min(d, 900) + Math.min(m, 900) * 0.6 - Math.max(0, d - 1500); if (d > 220 && (!best || s > best.s)) best = { s, q }; } return best ? best.q : X.PL.concorde; };
  const steer = (e, dt) => {
    const d = e.d, T = d.mode === 'attack' && d.target ? d.target : me, gap = Math.hypot(T.x - e.x, T.z - e.z), hunt = d.mode === 'ram' || d.mode === 'attack'; d.gap = gap; if (d.cool > 0) d.cool -= dt; d.rt -= dt; d.jam = Math.max(0, d.jam - dt * 0.4);
    if (d.mode === 'wait') { e.v = Math.max(0, e.v - 8 * dt); if (e.v > 0) crash.move(e, dt); return; }
    let tx, tz, vk = 99, far = 1e9; const direct = hunt && gap < 34 && sees(e, T) && d.cool <= 0;
    if (direct) { const lead = Math.min(1.2, gap / 24), v = T.v || 0; tx = T.x + Math.sin(T.a) * v * lead; tz = T.z + Math.cos(T.a) * v * lead; d.pts = null; }
    else { const goal = hunt ? T : d.mode === 'flee' ? d.goal || (d.goal = away(e)) : d.to; if (!d.pts || (d.rt <= 0 && (hunt || d.jam > 1))) { d.rt = 1.8 + Math.random(); const r = nav.route(e.x, e.z, goal.x, goal.z); d.pts = r && r.pts.length > 1 ? r.pts : [[e.x, e.z], [goal.x, goal.z]]; d.k = 1; }
      while (d.k < d.pts.length - 1 && Math.hypot(d.pts[d.k][0] - e.x, d.pts[d.k][1] - e.z) < 5 + e.v * 0.3) d.k++;
      const A = d.pts[Math.max(0, d.k - 1)], B = d.pts[d.k], ux = B[0] - A[0], uz = B[1] - A[1], l = Math.hypot(ux, uz) || 1, at = Math.min(1, Math.max(0, ((e.x - A[0]) * ux + (e.z - A[1]) * uz) / l + 7 + e.v * 0.4) / l); tx = A[0] + ux * at - uz / l * 1.7; tz = A[1] + uz * at + ux / l * 1.7; far = Math.hypot(d.pts[d.pts.length - 1][0] - e.x, d.pts[d.pts.length - 1][1] - e.z);
      if (d.k < d.pts.length - 1) { const q = d.pts[d.k + 1], t = Math.abs(wrap(Math.atan2(q[0] - B[0], q[1] - B[1]) - Math.atan2(B[0] - e.x, B[1] - e.z))), v = 27 - 18.5 * Math.min(1, t / 1.2); vk = Math.sqrt(v * v + 20 * Math.max(0, Math.hypot(B[0] - e.x, B[1] - e.z) - 5)); }
      if (far < 12) { if (d.mode === 'flee') { d.goal = null; d.pts = null; } else if (!hunt) { d.there = true; d.mode = 'wait'; return; } } }
    // traffic in the way: round it, not through it
    if (!direct) { const s = Math.sin(e.a), c = Math.cos(e.a), look = 6 + e.v * 0.7; let side = 0; for (const o of traffic.veh) { if (!o.on || o === e) continue; const dx = o.x - e.x, dz = o.z - e.z, f = dx * s + dz * c, r = dx * c - dz * s; if (f > 1 && f < look && Math.abs(r) < 2.1) { side += (r > 0 ? -1 : 1) * (1 - f / look); if (d.mode === 'go') vk = Math.min(vk, Math.max(3, o.v + (f - 6) * 0.6)); } } if (side) { tx += c * side * 6; tz -= s * side * 6; } }
    const want = Math.atan2(tx - e.x, tz - e.z), da = wrap(want - e.a), hurt = e.dm ? 0.55 + 0.45 * e.dm.hp : 1; let top = d.v * hurt * (e.bumped > 0 ? 0.5 : 1);
    if (d.mode === 'flee') top *= gap > 170 ? 0.18 : gap > 110 ? 0.42 : gap > 60 ? 0.75 : gap < 16 ? 1.08 : 1;          /* it thinks it is safe, and slows down: nobody is left behind for good */
    else if (hunt) top *= gap > 90 ? 1.3 : 1; if (d.mode === 'race') top *= clamp(1 + (d.lead || 0), 0.75, 1.15);
    const vt = Math.min(top, vk, direct && gap < 9 ? Math.max((T.v || 0) + 4.5, 7) : 99) * (Math.abs(da) > 1.1 ? 0.3 : Math.abs(da) > 0.5 ? 0.62 : 1); e.a += clamp(da, -1, 1) * Math.min(1, dt * (4.4 - Math.min(2.8, e.v * 0.08))); e.v += clamp(vt - e.v, -13 * dt, (hunt ? 8 : 6.8) * dt); if (d.cool > 0 && hunt) e.v *= 1 - Math.min(1, dt * 2);
    const h = crash.move(e, dt); if (h) { if (h.kind === 'me') { d.cool = 1.1 + Math.random(); d.rams = (d.rams || 0) + 1; } if (h.kind === 'wall' || h.kind === 'tree') { d.jam += 0.5; const t = Math.atan2(-h.nz, h.nx), q = Math.abs(wrap(t - e.a)) > 1.57 ? t + Math.PI : t; e.a += wrap(q - e.a) * Math.min(1, dt * 7); } }
    if (e.v < 1.2) d.jam += dt * 0.9; /* one of ours that is held up: it is set back on its road a few metres further on, whoever is watching */ if (d.jam > 3.4 && d.mode === 'go' && d.pts) { const B = d.pts[Math.min(d.k, d.pts.length - 1)], A = d.pts[Math.max(0, d.k - 1)], l = Math.hypot(B[0] - e.x, B[1] - e.z) || 1; for (let m = 7; m <= 24; m += 2.5) { const k = Math.min(1, m / l), x = e.x + (B[0] - e.x) * k, z = e.z + (B[1] - e.z) * k, c = crash.probe(x, z, 1.5); if (!world.hit(x, z, 1.4) && (!c || c.o === e || c.kind === 'ped')) { Object.assign(e, { x, z, a: Math.atan2(B[0] - A[0], B[1] - A[1]), v: 5 }); break; } if (k >= 1) break; } d.jam = 0; d.rt = 0; d.pts = null; return; }
    if (d.jam > 3.2 && gap > 25) { const p = P.spot(d.mode === 'attack' ? T : me, 55, 95); Object.assign(e, { x: p.x, z: p.z, a: p.a, v: 6 }); d.jam = 0; d.pts = null; }
  };
  P.tick = dt => { for (const e of P.list) { if (e.bumped > 0) e.bumped -= dt; if (!e.out && e.dm && e.dm.hp <= 0.02) { e.out = true; e.v = 0; X.bus.emit('wrecked', { e, by: 1 }); if (Math.random() < 0.75) { const n = X.person('thief', e.x + Math.cos(e.a) * 1.6, e.z - Math.sin(e.a) * 1.6, e.a + 2); n.run = 7; P.runners.push(n); } } if (e.phys) { e.bumped = 0.9; e.v = 0; if (e.d) e.d.pts = null; continue; } if (e.out) continue; steer(e, dt); }
    for (let i = P.runners.length - 1; i >= 0; i--) { const n = P.runners[i]; n.run -= dt; const a = Math.atan2(n.x - me.x, n.z - me.z); n.a += wrap(a - n.a) * Math.min(1, dt * 5); const nx = n.x + Math.sin(n.a) * 4.6 * dt, nz = n.z + Math.cos(n.a) * 4.6 * dt; if (!world.hit(nx, nz, 0.35)) { n.x = nx; n.z = nz; } else n.a += 2.4 * dt * (i % 2 ? 1 : -1) * 3; n.ph += dt * 17; n.y = world.kerb(n.x, n.z); if (n.run <= 0) P.runners.splice(i, 1); } };
  P.runners = []; P.people = out => { for (const n of P.runners) out.push(n); }; P.dots = out => { for (const e of P.list) if (!e.out) out.push({ x: e.x, z: e.z, col: e.friend ? '#49c8ff' : '#ff3d5a', r: 5 }); };
  return P;
}
