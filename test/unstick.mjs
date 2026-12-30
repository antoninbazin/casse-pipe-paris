// Never trapped: a bike that ends up a few centimetres inside the margin of a wall or of a car (after backing up, after a fall,
// when a car pulls up against it) can always ride off; and a wall still stops a bike that rides into it.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8793'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 800, height: 450 } }), errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 500)));
await p.goto('http://127.0.0.1:8793/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
const r = await p.evaluate(() => {
  const c = __cp2, S = c.ride, W = c.world, TR = c.traffic, g = c.game, out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')); c.renderer.setAnimationLoop(null); g.ui.instant = true;
  try {
  document.getElementById('go').click(); { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); }
  const P = S.own || { rad: 0.5 }, rad = P.rad, put = (x, z, a) => Object.assign(S, { x, z, a, dir: a, v: 0, lean: 0, tilt: 0, steer: 0, down: null, wh: 0, sto: 0, slide: 0, revT: 0 }), run = (sec, inp) => { Object.assign(S.in, { thr: 0, brk: 0, steer: 0, pull: 0, rear: 0 }, inp); const x0 = S.x, z0 = S.z; for (let i = 0; i < sec * 60; i++) S.step(1 / 60); Object.assign(S.in, { thr: 0, brk: 0, steer: 0 }); return Math.hypot(S.x - x0, S.z - z0); };
  // walls: from points of the streets, walk sideways until a facade, keep the spots where the normal is clean
  const spots = []; let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 6000 && spots.length < 40; k++) { const x = (rnd() * 2 - 1) * 600, z = (rnd() * 2 - 1) * 600, a = rnd() * 6.283; if (W.hit(x, z, 2)) continue; for (let d = 0; d < 30; d += 0.05) { const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, q = W.probe(px, pz, rad - 0.03); if (q) { if (!W.probe(px, pz, rad - 0.08) && !TR.hit(px, pz, 2.5) && !W.probe(px + q.nx * 3, pz + q.nz * 3, 1) && ![1, 2.2, 3.4, 4.6].some(m => c.crash.probe(px + q.nx * m, pz + q.nz * m, 1.2)) /* nor a bollard or a tree in front */) spots.push({ x: px, z: pz, nx: q.nx, nz: q.nz }); break; } } }
  ok('found walls to test against', spots.length >= 20, spots.length + ' spots, the bike 3 to 8 cm inside the margin of a facade');
  let away = 0, along = 0, oblique = 0, into = 0, deep = 0, rev = 0, turned = 0; const moved = [];
  for (const s of spots) {
    const an = Math.atan2(s.nx, s.nz);
    put(s.x, s.z, an); const d1 = run(1.5, { thr: 1 }); if (d1 > 3) away++; moved.push(d1);                               // facing away from the wall
    put(s.x, s.z, an + Math.PI / 2); if (run(2, { thr: 1 }) > 3 && !W.hit(S.x, S.z, rad * 0.5)) along++;                    // parallel to it
    put(s.x, s.z, an + 2.2); if (run(3, { thr: 1, steer: 0 }) > 2 && !W.hit(S.x, S.z, rad * 0.5)) oblique++;                // turned mostly towards it: slides along and leaves
    put(s.x, s.z, an + Math.PI); { let thru = false; Object.assign(S.in, { thr: 1, brk: 0, steer: 0 }); for (let i = 0; i < 300; i++) { S.step(1 / 60); if (W.hit(S.x, S.z, rad * 0.55)) thru = true; } S.in.thr = 0; if (!thru) into++; if (Math.hypot(S.x - s.x, S.z - s.z) > 2) turned++; }      // straight into it: never through it; the bike is walked round and leaves along it
    if (W.hit(S.x, S.z, 0.1)) deep++;
    put(s.x, s.z, an + Math.PI); if (run(3, { brk: 1 }) > 1.5) rev++;                                                       // nose against it: the brake backs away
  }
  const n = spots.length;
  ok('facing away from the wall: rides off', away === n, away + ' / ' + n + ', at least ' + Math.min(...moved).toFixed(1) + ' m in 1.5 s');
  ok('parallel to the wall: rides off', along === n, along + ' / ' + n);
  ok('turned towards the wall: slides along it and gets away', oblique >= n * 0.9, oblique + ' / ' + n);
  ok('straight into the wall with the throttle held: never through it', into === n && deep === 0, into + ' / ' + n + ' stayed outside, ' + deep + ' inside');
  ok('…and the bike is walked round, then leaves along the wall', turned >= n * 0.9, turned + ' / ' + n);
  ok('nose against the wall: holding the brake backs away', rev === n, rev + ' / ' + n);
  // parked cars: the same against the flank of a parked car
  const cars = []; for (const sl of TR.slots) { if (cars.length >= 25) break; if (Math.hypot(sl.x - S.x, sl.z - S.z) > 2000) continue; cars.push(sl); }
  let cAway = 0, cAlong = 0, cInto = 0, cN = 0; const f = { x: 0, z: 0, fx: 0, fz: 1 };
  for (const sl of cars) { f.x = sl.x; f.z = sl.z; TR.update(1 / 30, f, null, null); TR.update(0.5, f, null, null); const s2 = Math.sin(sl.a), c2 = Math.cos(sl.a);
    for (const sd of [1, -1]) { const off = sl.wid / 2 + rad - 0.1 - 0.04, x = sl.x + c2 * off * sd, z = sl.z - s2 * off * sd, q = W.dyn(x, z, rad - 0.1); if (!q || q.o !== sl || W.probe(x, z, rad + 0.3) || W.probe(x + q.nx * 3, z + q.nz * 3, 1) || W.dyn(x + q.nx * 2.5, z + q.nz * 2.5, 1) || [1, 2, 3, 4].some(m => { const h = c.crash.probe(x + s2 * m, z + c2 * m, rad); return h && (h.kind === 'post' || (h.o && h.o !== sl)); })) continue; cN++; const an = Math.atan2(q.nx, q.nz);
      put(x, z, an); if (run(1.5, { thr: 1 }) > 2) cAway++; put(x, z, sl.a); if (run(1.5, { thr: 1 }) > 2) cAlong++; put(x, z, an + Math.PI); { let thru = false; Object.assign(S.in, { thr: 1, brk: 0, steer: 0 }); for (let i = 0; i < 90; i++) { S.step(1 / 60); if (W.dyn(S.x, S.z, 0.2)) thru = true; } S.in.thr = 0; if (!thru) cInto++; } } }
  ok('found parked cars to test against', cN >= 8, cN + ' flanks');
  ok('against a parked car, facing away: rides off', cAway === cN, cAway + ' / ' + cN); ok('against a parked car, parallel: rides off', cAlong === cN, cAlong + ' / ' + cN); ok('into a parked car with the throttle held: never through it', cInto === cN, cInto + ' / ' + cN);
  // a car that pulls up against the stopped bike: the bike is eased aside, then rides off
  let v = null; f.x = S.x; f.z = S.z; for (let i = 0; i < 600 && !v; i++) { TR.update(1 / 30, f, null, null); v = TR.veh.find(o => o.on && !o.moto && !o.velo && o.v > 2 && !W.probe(o.x, o.z, 3)); }
  if (v) { const s2 = Math.sin(v.a), c2 = Math.cos(v.a), x = v.x + c2 * (v.wid / 2 + rad - 0.16), z = v.z - s2 * (v.wid / 2 + rad - 0.16); put(x, z, v.a + 0.2); const q0 = W.dyn(x, z, rad - 0.1); const d = run(1.2, { thr: 1 }); ok('a car right against the bike does not hold it', !!q0 && d > 2, 'in contact ' + !!q0 + ', rode ' + d.toFixed(1) + ' m'); } else ok('found a moving car', false);
  // after a fall against a car, the rider gets up and leaves, every time
  let tries = 0, left = 0, why = [0, 0, 0]; for (const sl of TR.slots) { if (tries >= 8) break; f.x = sl.x; f.z = sl.z; TR.update(0.5, f, null, null); const s2 = Math.sin(sl.a), c2 = Math.cos(sl.a); let sd = 0; for (const k of [1, -1]) { const x = sl.x + c2 * 7 * k, z = sl.z - s2 * 7 * k; if (W.probe(x, z, 1)) { why[0]++; continue; } if (W.dyn(x, z, 1.2)) { why[1]++; continue; } let free = true; for (let d = 2.6; d < 7; d += 0.6) if (W.probe(sl.x + c2 * d * k, sl.z - s2 * d * k, 0.6) || W.dyn(sl.x + c2 * d * k, sl.z - s2 * d * k, 0.5)) free = false; if (free) { sd = k; break; } else why[2]++; } if (!sd) continue; tries++; const x = sl.x + c2 * 7 * sd, z = sl.z - s2 * 7 * sd;
    put(x, z, Math.atan2(-c2 * sd, s2 * sd)); S.v = 16; S.dir = S.a; let fell = false; for (let i = 0; i < 60 * 12; i++) { S.in.thr = S.down ? 0 : 1; S.step(1 / 60); if (S.down) fell = true; if (fell && !S.down) break; } S.ev.length = 0;
    const x1 = S.x, z1 = S.z; let best = 0; for (const turn of [0, 1.57, 3.14, -1.57]) { put(x1, z1, S.a + turn); best = Math.max(best, run(1.5, { thr: 1 })); if (best > 2) break; } if (best < 2) { put(x1, z1, S.a); run(2.5, { brk: 1, steer: 1 }); best = Math.max(best, run(1.5, { thr: 1 })); } if (fell && best > 2) left++; }
  ok('after a fall against a parked car, the rider gets up and rides off', tries >= 4 && left === tries, left + ' / ' + tries + (tries ? '' : ' (no approach: ' + why.join('/') + ' of ' + TR.slots.length + ' slots)'));
  } catch (e) { out.push('EXCEPTION ' + (e.stack || e).slice(0, 700)); }
  return out;
});
console.log(r.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill();
