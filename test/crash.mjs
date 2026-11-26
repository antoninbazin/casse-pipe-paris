// collisions and falls: walls (head-on, glancing, slow), pedestrians, vehicles, braking on the angle, the walker, punches, the police
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8788'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 500 } }), errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
await p.goto('http://127.0.0.1:8788/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
const r = await p.evaluate(() => {
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, W = c.world, TR = c.traffic, out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')); c.renderer.setAnimationLoop(null); g.ui.instant = true;
  try {
  document.getElementById('go').click(); document.querySelector('#modalC .mbtn.go').click(); c.setView('chase');
  const evs = []; g.bus.on('fall', e => evs.push('fall:' + e.why)); g.bus.on('up', () => evs.push('up')); g.bus.on('alarm', () => evs.push('alarm')); g.bus.on('carhorn', () => evs.push('carhorn')); g.bus.on('chase', d => evs.push('chase:' + d.on));
  const step = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { S.step(dt); TR.update(dt, { x: g.me.x, z: g.me.z, fx: 0, fz: 0 }, S, F.on ? F : null); g.tick(dt, 'chase'); } };
  const reset = () => { S.down = null; S.v = 0; S.lean = 0; S.in.thr = S.in.brk = S.in.steer = 0; evs.length = 0; g.roam.heat = 0; };
  // a wall: walk outwards from the start until one is found, and remember which way it faces
  let wall = null; for (let a = 0; a < 6.3 && !wall; a += 0.1) for (let d = 4; d < 120; d += 0.5) { const x = S.x + Math.sin(a) * d, z = S.z + Math.cos(a) * d; if (W.hit(x, z, 0.5)) { const pr = W.probe(x, z, 0.5); if (pr && d > 12 && !TR.hit(x - Math.sin(a) * 6, z - Math.cos(a) * 6, 2)) wall = { x, z, a, n: pr }; break; } }
  const na = Math.atan2(-wall.n.nx, -wall.n.nz);                                  // heading straight into the wall
  const at = (back, ang, v) => { reset(); S.x = wall.x + wall.n.nx * back; S.z = wall.z + wall.n.nz * back; S.a = na + ang; S.v = v; };
  ok('walls report which way they face', Math.abs(Math.hypot(wall.n.nx, wall.n.nz) - 1) < 0.01 && !W.hit(wall.x + wall.n.nx * 3, wall.z + wall.n.nz * 3, 0.5), wall.n.nx.toFixed(2) + ',' + wall.n.nz.toFixed(2));
  // 1. straight into a wall at 60 km/h
  at(4, 0, 16.7); const m0 = G.money; S.in.thr = 1; step(20); const d1 = S.down, lean1 = S.lean, body = d1 && { ...d1.body }; ok('head-on at 60 km/h: the bike goes down, and is damaged rather than billed', !!d1 && evs.includes('fall:wall') && Math.abs(lean1) > 1 && !c.bike.rider.visible && G.money === m0 && G.hp < 85 && G.hp > 50 && G.stat.falls === 1, 'lean ' + lean1.toFixed(2) + ', bike at ' + Math.round(G.hp) + ' %, ' + evs.join(' '));
  ok('the rider is thrown clear and lies on the road', !!g.fallen && c.traffic.guests.some(q => q.lie > 0.5), body ? 'body ' + Math.hypot(body.x - S.x, body.z - S.z).toFixed(1) + ' m from the bike' : '');
  S.in.thr = 0; step(30 * 7); ok('then gets up: back in the saddle, bike upright', !S.down && evs.includes('up') && c.bike.rider.visible && Math.abs(S.lean) < 0.2 && !W.hit(S.x, S.z, 0.3), 'after the slide, ' + Math.hypot(S.x - wall.x, S.z - wall.z).toFixed(1) + ' m from the wall');
  // 2. glancing contact at 50 km/h: scrape along the wall, no fall
  at(1.2, 1.35, 14); const a0 = S.a; let scr = 0; for (let i = 0; i < 25; i++) { step(1); scr = Math.max(scr, S.scrape || 0); } ok('glancing contact at 50 km/h: scrapes along, stays up', !S.down && scr > 3 && S.v > 5 && S.v < 14 && !evs.includes('fall:wall'), 'scrape ' + scr.toFixed(1) + ', speed ' + (S.v * 3.6).toFixed(0) + ' km/h, turned ' + (S.a - a0).toFixed(2) + ' rad');
  // 3. slow and straight: just stops
  at(2, 0, 2); S.in.thr = 0; step(40); ok('nosing into a wall at walking pace: stops, no fall', !S.down && S.v < 0.5);
  // 4. a pedestrian hit at 35 km/h
  reset(); const pd = TR.peds.filter(q => q.on && !W.hit(q.x - Math.sin(q.a) * 1.6, q.z - Math.cos(q.a) * 1.6, 1.2) && !W.hit(q.x + Math.sin(q.a) * 2, q.z + Math.cos(q.a) * 2, 1.2) && !TR.parkedNear(q.x, q.z, 4)).sort((a, b) => Math.hypot(a.x - S.x, a.z - S.z) - Math.hypot(b.x - S.x, b.z - S.z))[0]; S.x = pd.x - Math.sin(pd.a) * 1.0; S.z = pd.z - Math.cos(pd.a) * 1.0; S.a = pd.a; S.v = 9.7; step(8);      // close behind, so they have no time to jump aside
  ok('hitting someone at 35 km/h: they go down, so does the bike, the heat rises', pd.down > 0 && !!S.down && g.roam.heat >= 1.4, 'ped down ' + (pd.down || 0).toFixed(1) + ' s, heat ' + g.roam.heat.toFixed(1)); step(30 * 4); ok('the pedestrian gets up again', !(pd.down > 0) && !pd.lie);
  // 4b. people jump aside when a bike comes at them
  reset(); const p2 = TR.peds.filter(q => q.on && q !== pd && !W.hit(q.x - 7, q.z, 1.5)).sort((a, b) => Math.hypot(a.x - S.x, a.z - S.z) - Math.hypot(b.x - S.x, b.z - S.z))[0]; S.x = p2.x - 7; S.z = p2.z; S.a = Math.PI / 2; S.v = 6; const o0 = Math.hypot(p2.ox || 0, p2.oz || 0); step(12); ok('a pedestrian jumps aside from a bike coming at them', Math.hypot(p2.ox || 0, p2.oz || 0) > o0 + 0.3 || Math.hypot(p2.jx || 0, p2.jz || 0) > 0.5, 'moved ' + Math.hypot(p2.ox || 0, p2.oz || 0).toFixed(2) + ' m');
  // 5. vehicles: a tap from behind stops the car; a fast hit throws the rider
  const car = () => TR.veh.filter(q => q.on && !q.moto && !q.velo && !q.big && q.v > 2).sort((a, b) => Math.hypot(a.x - S.x, a.z - S.z) - Math.hypot(b.x - S.x, b.z - S.z))[0];
  reset(); step(60); let v = car(); S.down = null; S.x = v.x - Math.sin(v.a) * (v.len / 2 + 1.3); S.z = v.z - Math.cos(v.a) * (v.len / 2 + 1.3); S.a = v.a; S.v = v.v + 3.2; evs.length = 0; step(10); ok('a tap from behind: no fall, the driver stops and honks', !S.down && v.hitT > 0 && evs.includes('carhorn'), 'car stopped for ' + (v.hitT || 0).toFixed(1) + ' s');
  reset(); step(90); v = car(); S.down = null; S.x = v.x + Math.sin(v.a) * (v.len / 2 + 2.2); S.z = v.z + Math.cos(v.a) * (v.len / 2 + 2.2); S.a = v.a + Math.PI; S.v = 12; evs.length = 0; step(8); ok('head-on into a car: the rider goes down', !!S.down && evs.includes('fall:veh'), evs.join(' '));
  const bikeV = TR.veh.find(q => q.on && (q.velo || q.moto)); if (bikeV) { reset(); step(120); S.down = null; S.x = bikeV.x - Math.sin(bikeV.a) * 1.9; S.z = bikeV.z - Math.cos(bikeV.a) * 1.9; S.a = bikeV.a; S.v = bikeV.v + 4; step(6); const fell = bikeV.hitT > 0; step(15); ok('a cyclist or scooter that is hit falls over', fell && Math.abs(bikeV.roll || 0) > 0.8, 'roll ' + (bikeV.roll || 0).toFixed(2)); }
  // 6. braking hard on the angle at 80 km/h
  const dyn = W.dyn; W.dyn = null;                                       // the next two are about grip alone: no traffic in the way
  reset(); S.x = 0; S.z = 77; S.a = Math.PI / 2; S.v = 22; S.in.steer = 1; S.in.thr = 1; for (let i = 0; i < 20; i++) S.step(1 / 30); const lean6 = S.lean; S.in.thr = 0; S.in.brk = 1; let fell6 = false; for (let i = 0; i < 40 && !fell6; i++) { S.step(1 / 30); fell6 = !!S.down; } ok('braking hard while leaned over at speed: the front lets go', fell6 && S.ev.some(e => e.k === 'fall' && e.why === 'grip'), 'lean ' + lean6.toFixed(2) + ' rad'); S.ev.length = 0;
  reset(); S.x = 0; S.z = 77; S.a = Math.PI / 2; S.v = 22; S.in.brk = 1; for (let i = 0; i < 60; i++) S.step(1 / 30); ok('braking hard upright is safe', !S.down && S.v < 5); S.ev.length = 0; W.dyn = dyn;
  // 7. on foot: knocked over by a moving car; punches; the police
  reset(); step(60); S.down = null; S.v = 0; S.x = c.nav.places.qg.x; S.z = c.nav.places.qg.z; step(2); g.toggleFoot(); v = car(); F.x = v.x; F.z = v.z; step(2); ok('a moving car knocks the walker over', F.down > 0 && F.lie > 0, 'down for ' + F.down.toFixed(1) + ' s'); F.x = S.x + 1; F.z = S.z; step(30 * 3); ok('and the walker gets up', !(F.down > 0) && !F.lie);
  const p3 = TR.peds.filter(q => q.on && !(q.down > 0)).sort((a, b) => Math.hypot(a.x - F.x, a.z - F.z) - Math.hypot(b.x - F.x, b.z - F.z))[0]; F.x = p3.x; F.z = p3.z - 0.9; F.a = 0; g.roam.heat = 0; g.punch(); step(8); ok('a punch knocks a passer-by down and raises the heat', p3.down > 0 && g.roam.heat >= 0.9, 'heat ' + g.roam.heat.toFixed(1) + ', target down ' + (p3.down || 0).toFixed(1) + ', others down ' + TR.peds.filter(q => q.down > 0).length + ', punchT ' + F.punchT.toFixed(2) + ', dist ' + Math.hypot(p3.x - F.x, p3.z - F.z).toFixed(2));
  const pk = TR.parked[0]; evs.length = 0; step(20); F.x = pk.x - Math.sin(pk.a + 1.57) * (pk.wid / 2 + 0.7); F.z = pk.z - Math.cos(pk.a + 1.57) * (pk.wid / 2 + 0.7); F.a = pk.a + 1.57; g.punch(); step(8); ok('kicking a parked car sets its alarm off', evs.includes('alarm'), evs.join(' '));
  g.roam.heat = 2.4; evs.length = 0; step(4); const pa = g.roam.patrol; ok('enough trouble brings a patrol car', !!pa && evs.includes('chase:true') && TR.extras.includes(pa.e)); const m7 = G.money; let n = 0; while (g.roam.patrol && n++ < 30 * 40) step(1); ok('standing still: caught and fined 120 €', !g.roam.patrol && G.money === Math.max(0, m7 - 120) && evs.includes('chase:false'), 'after ' + Math.round(n / 30) + ' s');
  g.roam.heat = 2.4; step(4); n = 0; while (g.roam.patrol && n++ < 30 * 30) { F.x += 9; if (F.x > 600) F.x = -600; step(1); } ok('getting far away loses the patrol', !g.roam.patrol && n < 30 * 30, 'after ' + Math.round(n / 30) + ' s');
  } catch (e) { out.push('EXCEPTION ' + (e.stack || e).slice(0, 600)); }
  return out;
});
console.log(r.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill();
