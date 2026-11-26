import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8771'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 800, height: 450 } }), errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 500))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('http://127.0.0.1:8771/index.html?gl&q=fine'); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
const r = await p.evaluate(() => {
  if (!window.__cp2) return ['FAIL boot: ' + document.getElementById('load').textContent];
  const c = __cp2, S = c.ride, T = c.traffic, out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')); c.renderer.setAnimationLoop(null); document.getElementById('go').click(); { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); }
  const roads = c.D.r.filter(q => q.c <= 2), sd = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0; return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  const offRoad = v => { let m = 1e9; for (const q of roads) for (let i = 0; i + 3 < q.p.length; i += 2) m = Math.min(m, sd(v.x, v.z, q.p[i], q.p[i + 1], q.p[i + 2], q.p[i + 3]) - q.w / 2); return m; };
  const f = { x: S.x, z: S.z, fx: Math.sin(S.a), fz: Math.cos(S.a) }; let worstOff = -9, inBuilding = 0, overlaps = 0, samples = 0, speed = 0, nanSeen = 0, pedIn = 0, pedPav = 0, pedN = 0;
  for (let i = 0; i < 60 * 60; i++) { T.update(1 / 60, f, S);
    if (i % 120 === 119) { const on = T.veh.filter(v => v.on); for (const v of on) { if (!isFinite(v.x + v.z + v.a + v.v)) nanSeen++; worstOff = Math.max(worstOff, offRoad(v)); if (Math.max(Math.abs(v.x), Math.abs(v.z)) < c.D.R + 10 && c.world.hit(v.x, v.z, 0.1)) inBuilding++; speed += v.v; samples++; for (const o of on) if (o !== v && Math.hypot(o.x - v.x, o.z - v.z) < 1.4) overlaps++; }
      for (const q of T.peds) if (q.on) { pedN++; if (c.world.hit(q.x, q.z, 0.1)) pedIn++; if (c.world.kerb(q.x, q.z)) pedPav++; } } }
  const on = T.veh.filter(v => v.on);
  ok('vehicles on the road', on.length >= T.veh.length * 0.8, on.length + ' of ' + T.veh.length + ' (' + [...new Set(on.map(v => v.type.k))].join(', ') + ')');
  ok('no broken numbers', nanSeen === 0); ok('they stay on the carriageway', worstOff < 2.5, 'worst ' + worstOff.toFixed(1) + ' m outside a street');
  ok('none inside a building', inBuilding === 0, inBuilding + ' samples'); ok('traffic flows', speed / samples > 3, (speed / samples * 3.6).toFixed(0) + ' km/h on average');
  ok('few vehicles overlapping', overlaps / samples < 0.03, (overlaps / 2) + ' pairs over ' + samples + ' samples');
  ok('parked cars near the rider', T.parked.length > 15, T.parked.length + ' drawn of ' + T.slots.length + ' slots'); ok('parked cars are off the pavement and out of buildings', T.slots.every(s => !c.world.kerb(s.x, s.z) && !c.world.hit(s.x, s.z, 0.8)));
  ok('pedestrians walking', pedN / 30 > T.peds.length * 0.5, (pedN / 30).toFixed(0) + ' on average of ' + T.peds.length); ok('pedestrians never inside a building', pedIn === 0, pedIn + ''); ok('pedestrians mostly on the pavement', pedPav / pedN > 0.8, Math.round(pedPav / pedN * 100) + ' %');
  // the rider cannot ride through a parked car
  const s = T.parked[0]; S.x = s.x - Math.sin(s.a) * 7; S.z = s.z - Math.cos(s.a) * 7; S.a = s.a; S.v = 0; for (let i = 0; i < 240; i++) { S.in.thr = 1; S.step(1 / 60); T.update(1 / 60, { x: S.x, z: S.z, fx: 0, fz: 0 }, S); }
  const dd = Math.hypot(S.x - s.x, S.z - s.z); ok('a parked car stops the bike', dd > s.len / 2 - 0.1 && S.v < 1, 'stopped ' + dd.toFixed(1) + ' m from its centre'); S.in.thr = 0;
  // a car behind the rider waits
  const v = T.veh.find(q => q.on && !q.big && !q.moto && q.L - q.t > 40 && !c.D.r[q.r].j) || T.veh.find(q => q.on && q.L - q.t > 25); S.x = v.tx + v.ux * 10; S.z = v.tz + v.uz * 10; S.v = 0; v.v = 8; for (let i = 0; i < 180; i++) T.update(1 / 60, { x: S.x, z: S.z, fx: 0, fz: 0 }, S);
  ok('traffic brakes behind the stopped bike', v.v < 0.5 && Math.hypot(v.x - S.x, v.z - S.z) > 2, 'car at ' + Math.hypot(v.x - S.x, v.z - S.z).toFixed(1) + ' m, ' + v.v.toFixed(1) + ' m/s');
  S.x = c.start ? c.start.x : 180; c.setView('ride'); c.frame(performance.now()); const i1 = c.renderer.info.render; out.push('info rider view: ' + i1.triangles + ' triangles, ' + i1.drawCalls + ' draw calls');
  c.setView('drone'); c.frame(performance.now()); const i2 = c.renderer.info.render; out.push('info drone view: ' + i2.triangles + ' triangles, ' + i2.drawCalls + ' draw calls');
  return out;
});
console.log(r.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill();
