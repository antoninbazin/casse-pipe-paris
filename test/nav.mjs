// The GPS: every pair of named places has a route that follows the streets (never through a building), from anywhere on the map.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8799'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 500 } }), errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
await p.goto('http://127.0.0.1:8799/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
const r = await p.evaluate(() => {
  const c = __cp2, nav = c.nav, W = c.world, P = nav.places, out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')); c.renderer.setAnimationLoop(null);
  try {
  const keys = Object.keys(P), walls = R => { let n = 0; for (let i = 1; i < R.pts.length; i++) { const a = R.pts[i - 1], q = R.pts[i], l = Math.hypot(q[0] - a[0], q[1] - a[1]); for (let s = 0; s <= l; s += 3) if (W.hit(a[0] + (q[0] - a[0]) * s / (l || 1), a[1] + (q[1] - a[1]) * s / (l || 1), 0.2)) n++; } return n; };
  let pairs = 0, none = 0, through = 0, short = 0, ratio = 0, worst = 0, wname = '', t0 = performance.now(); const bad = [];
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) { const a = P[keys[i]], q = P[keys[j]], R = nav.route(a.x, a.z, q.x, q.z), d = Math.hypot(a.x - q.x, a.z - q.z); pairs++; if (R.pts.length <= 2) none++; const w = walls(R); if (w) { through++; if (bad.length < 6) bad.push(keys[i] + '>' + keys[j] + ' (' + w + ')'); } if (R.len < d - 0.5) short++; const k = R.len / Math.max(30, d); ratio += k; if (k > worst) worst = k, wname = keys[i] + '>' + keys[j]; }
  const ms = (performance.now() - t0) / pairs;
  ok('every pair of places has a route along the streets', none === 0, pairs + ' pairs, ' + none + ' without');
  ok('no route goes through a building', through === 0, through + ' do' + (bad.length ? ': ' + bad.join(', ') : ''));
  ok('a route is never shorter than the straight line', short === 0, short);
  ok('routes are reasonable detours', ratio / pairs < 1.5 && worst < 6, 'on average ' + (ratio / pairs).toFixed(2) + ' x the straight line, at worst ' + worst.toFixed(2) + ' (' + wname + ')');
  ok('finding a route is quick', ms < 4, ms.toFixed(2) + ' ms each');
  // from anywhere: 400 random points of the streets and pavements to the bar
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let n = 0, thru = 0, far = 0;
  for (let k = 0; k < 4000 && n < 400; k++) { const x = (rnd() * 2 - 1) * (W.lim - 30), z = (rnd() * 2 - 1) * (W.lim - 30); if (W.hit(x, z, 1.2)) continue; n++; const R = nav.route(x, z, P.qg.x, P.qg.z); if (R.pts.length <= 2) far++; let w = 0; for (let i = 2; i < R.pts.length; i++) { const a = R.pts[i - 1], q = R.pts[i], l = Math.hypot(q[0] - a[0], q[1] - a[1]); for (let s = 0; s <= l; s += 3) if (W.hit(a[0] + (q[0] - a[0]) * s / (l || 1), a[1] + (q[1] - a[1]) * s / (l || 1), 0.2)) w++; } if (w) thru++; }
  ok('from 400 open points of the map, the route to the bar stays in the streets once it has joined one', thru === 0 && far === 0, n + ' points, ' + thru + ' through a building, ' + far + ' without a route');
  // the same stretch of street: a short direct line
  const q = P.qg, R1 = nav.route(q.x, q.z, q.x + Math.sin(q.a) * 12, q.z + Math.cos(q.a) * 12); ok('two points of the same street: a direct line', R1.len < 20, R1.len.toFixed(1) + ' m, ' + R1.pts.length + ' points');
  } catch (e) { out.push('EXCEPTION ' + (e.stack || e).slice(0, 700)); }
  return out;
});
console.log(r.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill();
