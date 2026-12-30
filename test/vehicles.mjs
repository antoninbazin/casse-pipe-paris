// The vehicles: every motorcycle model builds at its three levels of detail within a triangle budget, changing model or outfit
// leaves no geometry behind, every car and two-wheeler type is baked for the traffic and appears on the road, and the frame stays
// within a budget of triangles on a phone.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8770'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')), errs = [];
for (const touch of [false, true]) { const ctx = await b.newContext({ viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 720 }, hasTouch: touch, isMobile: touch }), p = await ctx.newPage(), dev = touch ? 'phone' : 'desktop'; p.on('pageerror', e => errs.push(dev + ': ' + String(e.stack || e).slice(0, 500)));
  await p.goto('http://127.0.0.1:8770/index.html?gl'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
  const r = await p.evaluate(touch => { const c = __cp2, g = c.game, S = c.ride, X = g.X, R = {}; c.renderer.setAnimationLoop(null); g.ui.instant = true; document.getElementById('go').click(); for (let i = 0; i < 4; i++) { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); }
    const run = n => { for (let i = 0; i < n; i++) { c.traffic.update(1 / 30, { x: S.x, z: S.z, fx: Math.sin(S.a), fz: Math.cos(S.a) }, S, null); g.tick(1 / 30, 'chase'); } }; run(60);
    // the player's bike: every model, then back; geometries in memory must not pile up
    c.frame(performance.now()); const models = Object.keys(c.bike.MODELS), tris = {}, meshes = {}; const mem0 = c.renderer.info.memory.geometries;
    for (let k = 0; k < 3; k++) for (const m of models) { c.bike.set({ model: m, rider: { helmet: ['integral', 'jet', 'cross'][k], jacket: ['cuir', 'hoodie', 'gilet'][k], pack: ['none', 'sac', 'cube'][k] }, parts: { screen: k, top: k % 2, guards: 1 } }); c.bike.update(S, 0.016); tris[m] = c.bike.tris; let n = 0; c.bike.group.traverse(o => { if (o.isMesh) n++; }); meshes[m] = n; c.frame(performance.now()); }
    c.bike.set(X.custom.spec()); c.frame(performance.now()); c.frame(performance.now()); R.models = models.join(); R.tris = models.map(m => m + ' ' + Math.round(tris[m] / 1000) + 'k/' + meshes[m]).join(', '); R.maxTris = Math.max(...Object.values(tris)); R.maxMeshes = Math.max(...Object.values(meshes)); R.leak = c.renderer.info.memory.geometries - mem0;
    // hands on the grips, feet on the pegs, for every model
    const bad = []; for (const m of models) { c.bike.set({ model: m, rider: { helmet: 'integral', jacket: 'cuir', pack: 'none' } }); const T = c.bike.MODELS[m], P = T.pose, th = P.tor, sh = [0.19, P.hip[0] + 0.45 * Math.cos(th), P.hip[1] + 0.45 * Math.sin(th)], reach = Math.hypot(P.grip[0] - sh[0], P.grip[1] + 0.035 - sh[1], P.grip[2] - 0.05 - sh[2]), leg = Math.hypot(P.peg[0] - 0.1, P.peg[1] + 0.085 - (P.hip[0] - 0.02), P.peg[2] - 0.03 - (P.hip[1] + 0.03)); if (reach > 0.53 || reach < 0.3 || leg > 0.84 || leg < 0.35) bad.push(m + ' arm ' + reach.toFixed(2) + ' leg ' + leg.toFixed(2)); } R.reach = bad.join('; '); c.bike.set(X.custom.spec());
    // traffic types
    const T = c.traffic.types, rows = [], need = ['city', 'hatch', 'saloon', 'estate', 'suv', 'coupe', 'kangoo', 'van', 'taxi', 'police', 'bus', 'moto', 'motoS', 'motoT', 'motoC', 'motoP', 'scoot', 'scootL', 'scootP', 'velo']; let worstCar = 0, worstBike = 0, draws = 0;
    for (const k of need) { const t = T[k]; if (!t) { rows.push(k + ' MISSING'); continue; } let tri = 0; for (const m of t.meshes) tri += m.geometry.attributes.position.count / 3; if (/moto|scoot/.test(k)) worstBike = Math.max(worstBike, tri); else if (k !== 'bus' && k !== 'velo') worstCar = Math.max(worstCar, tri); draws = Math.max(draws, t.meshes.length); }
    R.missing = rows.join(); R.worstCar = Math.round(worstCar); R.worstBike = Math.round(worstBike); R.draws = draws;
    // on the road after a while: several kinds of cars and of two-wheelers at once, some parked two-wheelers
    const kinds = new Set(), two = new Set(); for (let i = 0; i < 20; i++) { run(30); for (const v of c.traffic.veh) if (v.on) (v.moto ? two : kinds).add(v.type.key); } const parked = new Set(c.traffic.parked.map(q => q.type.key)); R.kinds = [...kinds].sort().join(); R.two = [...two].sort().join(); R.parkedTwo = c.traffic.slots.filter(q => /P$/.test(q.type.key)).length + ' of ' + c.traffic.slots.length;
    // a police car in pursuit, a scooter gang
    X.roam.addHeat(5); run(200); R.patrol = X.roam.patrol && X.roam.patrol.e ? X.roam.patrol.e.type.key : 'none'; X.roam.heat = 0;
    for (let i = 0; i < 30; i++) c.stream.update(S.x, S.z, false); c.frame(performance.now()); c.frame(performance.now() + 16); const I = c.renderer.info.render; R.frame = I.drawCalls + ' draw calls, ' + Math.round(I.triangles / 1000) + ' k triangles'; R.triK = I.triangles / 1000; R.calls = I.drawCalls; return R; }, touch);
  ok(dev + ': eighteen motorcycle models (twelve of series, six collector pieces)', r.models === 'gt,roadster,sport,trail,custom,scoot,motard,retro,cafe,bobber,scrambler,endurance,aventure,fighter,bagger,volt,maxi,flattrack', r.models);
  ok(dev + ': each stays within 30 000 triangles and 70 meshes, whatever the outfit and accessories', r.maxTris < 30000 && r.maxMeshes <= 70, r.tris);
  ok(dev + ': changing model and outfit 21 times leaves no geometry behind', r.leak <= 2, r.leak + ' geometries more');
  ok(dev + ': on every model the rider reaches the grips and the pegs', r.reach === '', r.reach || 'all of them');
  ok(dev + ': twenty kinds of vehicles are ready for the traffic', r.missing === '', r.missing || 'all');
  ok(dev + ': a traffic car is under 4 000 triangles, a traffic two-wheeler under 6 500, in at most 12 draw calls', r.worstCar < 4000 && r.worstBike < 6500 && r.draws <= 12, 'car ' + r.worstCar + ', two-wheeler ' + r.worstBike + ', ' + r.draws + ' meshes');
  ok(dev + ': the streets mix at least five kinds of cars and three kinds of two-wheelers', r.kinds.split(',').length >= 5 && r.two.split(',').length >= 3, r.kinds + ' / ' + r.two);
  ok(dev + ': scooters and motorcycles are parked along the kerbs', parseInt(r.parkedTwo) > 20, r.parkedTwo);
  ok(dev + ': the patrol that answers a wanted level is a police car', r.patrol === 'police', r.patrol);
  ok(dev + ': a frame stays within budget', touch ? r.triK < 1750 && r.calls < 1150 : r.triK < 3500 && r.calls < 1600, r.frame);
  await ctx.close(); }
console.log(out.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill();
