// taking vehicles: a parked car, a scooter and a bicycle from the traffic; driving them; the police; getting the bike back
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8792'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1000, height: 560 } }), errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
await p.goto('http://127.0.0.1:8792/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
const r = await p.evaluate(() => {
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, W = c.world, TR = c.traffic, D = g.drive, $ = id => document.getElementById(id), out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')); c.renderer.setAnimationLoop(null); g.ui.instant = true;
  try {
  $('go').click(); document.querySelector('#modalC .mbtn.go').click(); c.setView('chase');
  const step = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { S.step(dt); S.parked = F.on; TR.update(dt, { x: g.me.x, z: g.me.z, fx: 0, fz: 0 }, S, F.on ? F : null); g.tick(dt, 'chase'); } };
  const chips = () => [...document.querySelectorAll('#ctx .chip')].map(q => q.textContent).join(' | '), beside = o => { F.x = o.x + Math.cos(o.a) * (o.wid / 2 + 0.8); F.z = o.z - Math.sin(o.a) * (o.wid / 2 + 0.8); F.v = 0; };
  // a straight with nothing on it, to measure how a vehicle pulls away
  const straight = () => { for (let d = 0; d < 260; d += 6) for (let b = 0; b < 6.3; b += 0.4) { const x = home.x + Math.sin(b) * d, z = home.z + Math.cos(b) * d; if (W.hit(x, z, 1.6) || TR.hit(x, z, 2)) continue; for (let a = 0; a < 6.3; a += 0.2) { let free = true; for (let k = 0; k < 75 && free; k += 1.5) if (W.hit(x + Math.sin(a) * k, z + Math.cos(a) * k, 1.5) || TR.hit(x + Math.sin(a) * k, z + Math.cos(a) * k, 1.6) || c.crash.probe(x + Math.sin(a) * k, z + Math.cos(a) * k, 1)) free = false; if (free) return { x, z, a }; } } return null; };
  const launch = secs => { const s = straight(); Object.assign(S, s, { v: 0, lean: 0, steer: 0 }); S.in.thr = 1; let lean = 0; for (let i = 0; i < secs * 30; i++) { S.step(1 / 30); lean = Math.max(lean, Math.abs(S.lean)); } S.in.thr = 0; const v = S.v; S.v = 0; return { v, lean, down: !!S.down }; };
  step(30); const home = { x: S.x, z: S.z };
  ok('in the saddle the bar offers to get off, with its key', /F\s*Descendre de moto/.test(chips()), chips());
  g.toggleFoot(); step(3); ok('on foot beside the bike it offers to get back on', F.on && /F\s*Monter sur ta moto/.test(chips()), chips());
  // a parked car
  const n0 = TR.parked.length, pk = TR.parked.filter(q => ['city', 'hatch', 'saloon', 'estate', 'suv'].includes(q.type.key) && !W.hit(q.x + Math.sin(q.a) * 9, q.z + Math.cos(q.a) * 9, 1.5))[0]; beside(pk); step(3);
  ok('beside a parked car it offers to take it', /F\s*Voler cette voiture/.test(chips()), chips());
  const m0 = G.money; g.toggleFoot(); step(2); const drv = g.driving;
  ok('F takes the car: the player drives it, the bike stays behind', !!drv && drv.kind === 'car' && !F.on && !TR.parked.includes(pk) && Math.hypot(S.x - pk.x, S.z - pk.z) < 0.1 && g.bikePose && Math.hypot(g.bikePose.x - home.x, g.bikePose.z - home.z) < 0.1 && TR.extras.includes(D.cur), 'kind ' + (drv && drv.kind));
  ok('the theft makes the player wanted', D.wanted > 140 && g.roam.heat >= 2, 'wanted ' + D.wanted.toFixed(0) + ' s, heat ' + g.roam.heat.toFixed(1)); step(8);
  ok('a patrol comes, the objective says so', !!g.roam.patrol && /Recherché/.test($('objT').textContent), $('objT').textContent + ' / ' + $('objD').textContent);
  ok('at the wheel the bar offers to get out', /F\s*Sortir de la voiture/.test(chips()), chips());
  // it drives like a car: accelerates, no lean, top speed below the bike's, turns wider
  const boxed = (() => { S.in.thr = 1; for (let i = 0; i < 90; i++) S.step(1 / 30); S.in.thr = 0; return S.v; })(), L = launch(3);
  ok('the car accelerates and does not lean', L.v > 6 && L.v < 16 && L.lean < 0.05, (L.v * 3.6).toFixed(0) + ' km/h after 3 s on a clear road, lean ' + L.lean.toFixed(2) + ' (straight out of its parking space: ' + (boxed * 3.6).toFixed(0) + ' km/h)');
  // straight into a wall: no fall, a dead stop
  let wall = null; for (let a = 0; a < 6.3 && !wall; a += 0.1) for (let d = 4; d < 120; d += 0.5) { const x = home.x + Math.sin(a) * d, z = home.z + Math.cos(a) * d; if (W.hit(x, z, 0.5)) { const pr = W.probe(x, z, 0.5); if (pr && d > 12 && !TR.hit(x - Math.sin(a) * 7, z - Math.cos(a) * 7, 2.5)) wall = { x, z, n: pr }; break; } }
  S.x = wall.x + wall.n.nx * 7; S.z = wall.z + wall.n.nz * 7; S.a = Math.atan2(-wall.n.nx, -wall.n.nz); S.v = 15; S.ev.length = 0; let smash = false; for (let i = 0; i < 30; i++) { S.step(1 / 30); if (S.ev.some(e => e.k === 'smash')) smash = true; } step(1);
  ok('a car hitting a wall stops dead and does not fall', smash && !S.down && S.v < 2, 'speed after ' + S.v.toFixed(1));
  const x1 = S.x, z1 = S.z; S.in.brk = 1; for (let i = 0; i < 60; i++) S.step(1 / 30); S.in.brk = 0; ok('holding the brake backs away from the wall', Math.hypot(S.x - x1, S.z - z1) > 1.5 && S.v === 0, Math.hypot(S.x - x1, S.z - z1).toFixed(1) + ' m back');
  // get out, get back in, then the police
  S.v = 0; g.toggleFoot(); step(3); ok('getting out leaves the car there; the bike is still at home', F.on && !g.driving && D.left.length === 1 && Math.hypot(S.x - home.x, S.z - home.z) < 0.1 && /Reprendre la voiture/.test(chips()), chips());
  g.toggleFoot(); step(2); ok('and it can be taken back without a new alert', !!g.driving && D.left.length === 0);
  let n = 0; S.v = 0; while (D.wanted > 0 && g.roam.patrol && n++ < 30 * 40) step(1); if (!g.roam.patrol && D.wanted > 0) { n = 0; while (!g.roam.patrol && D.wanted > 0 && n++ < 30 * 20) step(1); n = 0; while (g.roam.patrol && n++ < 30 * 40) step(1); }
  ok('caught at a standstill: 250 € fine, the car is taken away, back on foot', G.money === Math.max(0, m0 - 250) && !g.driving && F.on && D.left.length === 0 && D.wanted === 0 && !g.roam.patrol, G.money + ' € (was ' + m0 + '), ' + $('sub').textContent + ($('toasts').textContent || '').slice(0, 80));
  // bring the bike here
  G.money = 100; g.pause(); const bb = [...document.querySelectorAll('#modalC .mbtn')].find(q => /ramener ma moto/.test(q.textContent)); if (bb) bb.click(); step(2); ok('Lélé brings the bike for 25 €', !!bb && G.money === 75 && Math.hypot(S.x - F.x, S.z - F.z) < 6, 'bike ' + Math.hypot(S.x - F.x, S.z - F.z).toFixed(1) + ' m away'); if (g.modal) g.close();
  // a scooter and a bicycle from the traffic
  for (const kind of ['moto', 'velo']) { step(60); const v = TR.veh.filter(q => q.on && q[kind]).sort((a, b) => Math.hypot(a.x - F.x, a.z - F.z) - Math.hypot(b.x - F.x, b.z - F.z))[0]; if (!v) { ok('a ' + kind + ' in the traffic', false, 'none on the road'); continue; } v.v = 0; v.hitT = 6; step(1); beside(v); step(2); const label = chips(), on0 = TR.veh.filter(q => q.on && q[kind]).length; g.toggleFoot(); const gone = on0 - TR.veh.filter(q => q.on && q[kind]).length; step(2); const d2 = g.driving;          /* (gone: the one taken leaves the traffic; it is the nearest one, which may not be v when two stand side by side) */
    const top = launch(5).v; step(1);
    ok('a stopped ' + (kind === 'velo' ? 'bicycle' : 'scooter') + ' can be taken and ridden', !!d2 && d2.kind === kind && d2.two && (!v.on || gone === 1) && (kind === 'velo' ? top < 10 && top > 5 : top > 12), label + ' -> ' + (top * 3.6).toFixed(0) + ' km/h after 5 s');
    g.toggleFoot(); step(2); D.wanted = 0.2; g.roam.calm(); step(30); }
  ok('once the alert is over the police stop coming', D.wanted === 0 && !g.roam.patrol && g.roam.heat < 2, 'heat ' + g.roam.heat.toFixed(1));
  // not during a mission, and not the friends' bikes
  g.start('c1_qg'); const pk2 = TR.parked[0]; beside(pk2); step(3); ok('no theft offered during a mission', !/Voler/.test(chips()), chips()); g.fail('test'); step(2);
  const fb = TR.fixed[0]; if (fb) { F.x = fb.x + 1; F.z = fb.z; step(3); const t = D.target(); ok('the band’s own bikes cannot be taken', !t || !TR.fixed.includes(t.o), t ? 'offer is for a ' + t.kind + ' ' + Math.hypot(t.o.x - fb.x, t.o.z - fb.z).toFixed(1) + ' m from the bike' : 'no offer'); }
  } catch (e) { out.push('EXCEPTION ' + (e.stack || e).slice(0, 600)); }
  return out;
});
console.log(r.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill();
