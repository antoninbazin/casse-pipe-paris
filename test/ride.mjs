// functional check of the ride: simulated inputs, no rendering needed between steps
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8769'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 800, height: 450 } }), errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('http://127.0.0.1:8769/index.html?gl&q=fine'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
const r = await p.evaluate(() => {
  const c = __cp2, S = c.ride, out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')); c.renderer.setAnimationLoop(null); document.getElementById('go').click(); { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); }
  const run = (sec, inp) => { Object.assign(S.in, { thr: 0, brk: 0, steer: 0 }, inp); for (let i = 0; i < sec * 60; i++) S.step(1 / 60); };
  const d0 = Math.hypot(S.x, S.z); ok('starts on the Champs-Élysées', /Champs/.test(c.world.street(S.x, S.z)), c.world.street(S.x, S.z)); ok('start is clear of buildings', !c.world.hit(S.x, S.z, 0.6));
  for (const v of c.traffic.veh) v.on = false;          // the test is about the bike: nothing standing in its lane
  run(6, { thr: 1 }); ok('accelerates', S.v > 20, (S.v * 3.6).toFixed(0) + ' km/h after 6 s'); ok('rides towards the Arc', Math.hypot(S.x, S.z) < d0 - 60, (d0 - Math.hypot(S.x, S.z)).toFixed(0) + ' m');
  const v1 = S.v; run(1.5, { brk: 1 }); ok('brakes hard', S.v < v1 - 14, (v1 * 3.6).toFixed(0) + ' -> ' + (S.v * 3.6).toFixed(0) + ' km/h'); run(3, { brk: 1 }); ok('stops', S.v === 0);
  const a0 = S.a; run(1.2, { thr: 1 }); run(1.5, { thr: 0.4, steer: 1 }); ok('right input turns right', S.a < a0 - 0.3, (a0 - S.a).toFixed(2) + ' rad'); ok('leans into the turn', S.lean > 0.1, (S.lean * 57.3).toFixed(0) + ' deg'); ok('lean stays under 40 deg', Math.abs(S.lean) < 0.7);
  // straight into a facade: must stop outside the footprint
  S.x = 100; S.z = 42; S.a = Math.atan2(-100, -42); S.v = 0; run(1, {}); let names = new Set(), hitInside = false;
  for (const ang of [0.6, 1.5, 2.4, 3.3, 4.2, 5.1, 6.0]) { S.x = Math.sin(ang) * 70; S.z = Math.cos(ang) * 70; S.a = ang; S.v = 0; for (let i = 0; i < 40 * 60; i++) { S.in.thr = 1; S.in.steer = 0; S.step(1 / 60); const n = c.world.street(S.x, S.z); if (n) names.add(n); } if (c.D.b.some(bl => !bl.k && !(bl.m > 2.5) && (() => { const q = bl.p; let inn = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if ((q[i + 1] > S.z) !== (q[j + 1] > S.z) && S.x < (q[j] - q[i]) * (S.z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) inn = !inn; return inn; })())) hitInside = true; if (Math.abs(S.x) > c.world.lim + 1 || Math.abs(S.z) > c.world.lim + 1) hitInside = true; }
  ok('never ends inside a building or outside the map', !hitInside); ok('street names change along the way', names.size >= 5, [...names].slice(0, 8).join(', '));
  S.x = 0; S.z = 62; ok('kerb height on the Arc island side', c.world.kerb(0, 30) > 0 && c.world.kerb(0, 68) === 0);
  c.setView('drone'); c.frame(performance.now()); c.setView('ride'); c.frame(performance.now()); ok('view switch renders', true);
  return out;
});
console.log(r.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no page errors'); await b.close(); srv.kill();
