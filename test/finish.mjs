// The systems added to "finish" the game: gearbox, wheelies, stoppies, burnouts, slides, jumps from a ramp, style combos,
// wear and repair, speed cameras, wanted stars, activities and their levels, street events, lent vehicles, the phone, bikes, difficulty, night and rain.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8793'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1000, height: 560 } }), errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('http://127.0.0.1:8793/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
const r = await p.evaluate(() => {
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, W = c.world, TR = c.traffic, $ = id => document.getElementById(id), out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')); c.renderer.setAnimationLoop(null); g.ui.instant = true;
  try {
  $('go').click(); const card = $('modalC').textContent, nb = document.querySelectorAll('#modalC .mbtn').length; [...document.querySelectorAll('#modalC .mbtn')].find(q => /^Balade/.test(q.textContent)).click();
  ok('a new game asks for the difficulty on the first chapter card', /Difficulté/.test(card) && nb === 3 && G.diff === 0 && G.diffSet === 1 && !g.modal, 'chose ' + g.X.diff.name);
  c.setView('chase'); const dyn = W.dyn, quiet = () => { W.dyn = null; }, busy = () => { W.dyn = dyn; };
  const step = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); S.step(1 / 30); TR.update(1 / 30, { x: g.me.x, z: g.me.z, fx: 0, fz: 0 }, S, F.on ? F : null); g.tick(1 / 30, 'chase'); } }, pure = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); S.step(1 / 30); } };
  // a long straight with nothing on it
  const straight = need => { for (let d = 0; d < 500; d += 8) for (let q = 0; q < 6.3; q += 0.3) { const x = Math.sin(q) * d, z = Math.cos(q) * d; if (W.hit(x, z, 2) || W.kerb(x, z)) continue; for (let a = 0; a < 6.3; a += 0.15) { let free = true; for (let k = 0; k < need && free; k += 2) if (W.hit(x + Math.sin(a) * k, z + Math.cos(a) * k, 1.6) || W.kerb(x + Math.sin(a) * k, z + Math.cos(a) * k)) free = false; if (free) return { x, z, a }; } } return null; };
  const L = straight(330), put = (v = 0) => { Object.assign(S, L, { dir: L.a, v, lean: 0, tilt: 0, steer: 0, wh: 0, sto: 0, gear: 0, down: null, air: false, burn: 0, boost: 0 }); S.in.thr = S.in.brk = S.in.steer = S.in.pull = S.in.rear = 0; S.ev.length = 0; };
  ok('a clear straight of 330 m exists to test on', !!L, L && Math.round(L.x) + ',' + Math.round(L.z));
  quiet();
  // ---- gearbox ----
  put(); let gears = [], t100 = 0; pure(30 * 14, i => { S.in.thr = 1; if (!gears.includes(S.gear)) gears.push(S.gear); if (!t100 && S.v >= 27.78) t100 = i / 30; if (S.v > 44) S.in.thr = 0; });
  ok('the bike runs through its six gears, 0 to 100 km/h in about five seconds', gears.join('') === '012345' && t100 > 3.6 && t100 < 6.5 && S.rpm > 0 && S.rpm <= 1.05, 'gears ' + gears.map(q => q + 1).join(' ') + ', 0-100 in ' + t100.toFixed(1) + ' s');
  put(40); S.gear = 5; pure(60, () => { S.in.brk = 1; }); ok('braking from 144 km/h changes down', S.gear < 3 && S.v < 20, 'gear ' + (S.gear + 1) + ' at ' + Math.round(S.v * 3.6) + ' km/h');
  // ---- lean and steering ----
  put(20); let l5 = 0, l15 = 0; pure(30, i => { S.in.steer = 1; if (i === 4) l5 = S.lean; if (i === 14) l15 = S.lean; }); const a0 = L.a - S.a;
  ok('a turn builds up: the bike tips in before it turns', l5 > 0.05 && l5 < 0.45 && l15 > 0.55 && l15 < 0.72 && a0 > 0.15, 'lean ' + l5.toFixed(2) + ' after 0.17 s, ' + l15.toFixed(2) + ' after 0.5 s, turned ' + a0.toFixed(2) + ' rad in 1 s');
  // ---- wheelie ----
  put(10); let top = 0; pure(22, () => { S.in.thr = 1; S.in.pull = 1; top = Math.max(top, S.wh); }); const up = S.wh; S.in.pull = 0; pure(20); ok('throttle + pull lifts the front wheel, letting go drops it', up > 0.5 && up < 1.2 && S.wh === 0 && !S.down && S.ev.some(e => e.k === 'drop'), 'up to ' + up.toFixed(2) + ' rad');
  put(10); pure(90, () => { S.in.thr = 1; S.in.pull = 1; }); ok('held too long, it goes over backwards', !!S.down && S.down.why === 'wheelie');
  // ---- stoppie ----
  put(18); S.down = null; let st = 0; pure(14, () => { S.in.brk = 1; S.in.pull = 1; st = Math.max(st, S.sto); }); S.in.pull = 0; pure(10); ok('brake + pull lifts the rear wheel', st > 0.3 && st < 0.82 && !S.down, st.toFixed(2) + ' rad');
  // ---- burnout ----
  put(); pure(75, () => { S.in.thr = 1; S.in.brk = 1; }); const burn = S.burn, still = S.v === 0; S.in.brk = 0; pure(2); const boost = S.boost > 0; ok('brake + throttle at a standstill: a burnout, then a sharper start', burn > 2 && still && boost, burn.toFixed(1) + ' s');
  // ---- rear brake slide ----
  put(16); let sl = 0; pure(40, i => { S.in.steer = 1; S.in.rear = i > 8 ? 1 : 0; sl = Math.max(sl, S.slide); }); ok('the rear brake in a turn lets the tail slide', sl > 0.25 && !S.down, 'slide ' + sl.toFixed(2));
  // ---- rain ----
  put(20); S.wet = 0; pure(40, () => { S.in.steer = 1; }); const dry = Math.abs(S.lean); put(20); S.wet = 1; pure(40, () => { S.in.steer = 1; }); const wet = Math.abs(S.lean); S.wet = 0; ok('a wet road allows less lean', wet < dry - 0.08, 'dry ' + dry.toFixed(2) + ', wet ' + wet.toFixed(2));
  // ---- a ramp ----
  const rp = g.spots.ramps; ok('six ramps stand in the parking lanes, clear before and after', rp.length === 6 && rp.every(q => !W.hit(q.x, q.z, 1)) && rp.every(q => !TR.slots.some(s => { const dx = s.x - q.x, dz = s.z - q.z, f = dx * Math.sin(q.a) + dz * Math.cos(q.a), l = dx * Math.cos(q.a) - dz * Math.sin(q.a); return Math.abs(l) < 1.8 && f > -30 && f < 40; })), rp.map(q => Math.round(q.x) + ',' + Math.round(q.z)).join(' '));
  const jump = (v, i = 0) => { const q = rp[i], sx = Math.sin(q.a), sz = Math.cos(q.a); Object.assign(S, { x: q.x - sx * 14, z: q.z - sz * 14, a: q.a, dir: q.a, v, lean: 0, tilt: 0, down: null, air: false, y: 0, yk: 0, rh: 0, rv: 0, wh: 0 }); S.in.thr = S.in.brk = S.in.steer = S.in.pull = 0; S.ev.length = 0; let hi = 0, land = null; for (let k = 0; k < 300 && !land; k++) { S.step(1 / 60); hi = Math.max(hi, S.y); land = S.ev.find(e => e.k === 'land') || null; if (S.down) break; } return { hi, land, down: S.down && S.down.why }; };
  const j1 = jump(20); ok('at 72 km/h the ramp throws the bike about 18 m', !!j1.land && j1.land.d > 12 && j1.land.d < 26 && j1.hi > 1.6 && !j1.down, j1.land ? j1.land.d.toFixed(1) + ' m, ' + j1.hi.toFixed(1) + ' m high, ' + j1.land.t.toFixed(2) + ' s' : 'no landing, ' + j1.down);
  const j2 = jump(8); ok('slowly, it is a small hop', !!j2.land && j2.land.d < 7 && !j2.down, j2.land ? j2.land.d.toFixed(1) + ' m' : 'none');
  { const q = rp[0], sx = Math.sin(q.a), sz = Math.cos(q.a); Object.assign(S, { x: q.x + sx * 3 + sz * 4, z: q.z + sz * 3 - sx * 4, a: q.a - Math.PI / 2, dir: q.a - Math.PI / 2, v: 4, down: null, air: false, y: 0, rh: 0 }); S.ev.length = 0; pure(40, () => { S.in.thr = 0.4; }); ok('from the side the ramp is a wall', S.ev.some(e => e.k === 'hit') && W.ramp(S.x, S.z) < 0.5, 'ramp height under the bike ' + W.ramp(S.x, S.z).toFixed(2)); }
  busy();
  // ---- style ----
  g.style.bank(); const T = g.style, m0 = G.money; put(12); quiet(); step(40, () => { S.in.thr = 1; S.in.pull = S.wh < 0.8 ? 1 : 0; }); S.in.pull = 0; step(12); const c1 = T.chain;
  ok('a wheelie scores, and shows on the combo card', c1 > 20 && !$('combo').hidden && /Roue arrière/.test($('comboT').textContent) && G.stat.whl > 8, c1 + ' points, "' + $('comboT').textContent + '"');
  const j = jump(20, 1); S.ev.length = 0; if (j.land) { S.ev.push(j.land); S.ax = rp[1].tx; S.az = rp[1].tz; } step(1); ok('a jump from a ramp scores, multiplied, and the ramp is ticked off', T.chain > c1 + 80 && /Saut/.test($('comboT').textContent) && /×1.5/.test($('comboT').textContent) && G.jumps[1] > 10, T.chain + ' points, "' + $('comboT').textContent + '", ramp record ' + G.jumps[1] + ' m');
  put(0); step(30 * 5 + 5); ok('the chain is banked after a few seconds: money and XP', T.chain === 0 && $('combo').hidden && G.money > m0 + 40 && G.stat.combo > 100, '+' + (G.money - m0) + ' € (incl. 40 € for the first jump), best combo ' + G.stat.combo);
  // a near miss: a car overtaken an arm's length away
  { put(18); busy(); const v = TR.veh.find(q => q.on && !q.big && !q.velo) || TR.veh[0]; Object.assign(v, { on: true, x: L.x + Math.sin(L.a) * 14 + Math.cos(L.a) * 1.9, z: L.z + Math.cos(L.a) * 14 - Math.sin(L.a) * 1.9, a: L.a, v: 3, hitT: 0 }); const n0 = G.stat.near; quiet(); for (let i = 0; i < 45; i++) { v.x += Math.sin(L.a) * 0.1; v.z += Math.cos(L.a) * 0.1; S.step(1 / 30); g.tick(1 / 30, 'chase'); } ok('passing a moving car closely is a near miss', G.stat.near === n0 + 1 && /Frôlé/.test($('comboT').textContent), $('comboT').textContent); busy(); }
  put(15); S.fall('test'); step(2); ok('a fall loses the chain', T.chain === 0); step(30 * 8);
  // ---- wear ----
  const hp0 = G.hp; ok('falls wear the bike, and it shows on the status line', hp0 < 100 && /moto \d+ %/.test($('stS').textContent), Math.round(hp0) + ' % · ' + $('stS').textContent);
  G.hp = 30; g.X.tune(); const weak = S.kDmg; G.hp = 0; g.X.tune(); put(20); quiet(); step(60, () => { S.in.thr = 1; }); busy(); ok('a worn bike pulls less and smokes; a dead one limps at 40 km/h', weak < 0.9 && g.smoke > 0.9 && S.v < 12.5, 'engine x' + weak.toFixed(2) + ', ' + Math.round(S.v * 3.6) + ' km/h');
  G.money = 1000; const cost = g.wear.cost(); ok('repairing costs money and restores it', g.wear.repair(0) === 'done' && G.hp === 100 && G.money === 1000 - cost && S.kDmg === 1, cost + ' €');
  // ---- speed cameras ----
  const rd = g.spots.radars; put(0); Object.assign(S, { x: rd[2].px, z: rd[2].pz, v: 30 }); G.money = 500; const fl0 = G.stat.flash; g.tick(1 / 30, 'chase'); ok('six speed cameras; passing one at 108 km/h: a flash and a 90 € fine on Balade (x0.6)', rd.length === 6 && G.stat.flash === fl0 + 1 && G.money === 500 - Math.round(90 * 0.6) && G.radar[2] === 30, (500 - G.money) + ' €');
  S.v = 12; rd[3].t = 0; Object.assign(S, { x: rd[3].px, z: rd[3].pz }); g.tick(1 / 30, 'chase'); ok('at 43 km/h nothing happens', G.stat.flash === fl0 + 1);
  // ---- wanted stars ----
  g.roam.addHeat(2.2); step(3); ok('heat shows as stars and brings a patrol', g.roam.stars() === 2 && /★★/.test($('stS').textContent) && !!g.roam.patrol, $('stS').textContent); g.roam.calm(); g.roam.heat = 0;
  // ---- difficulty ----
  G.chap = 2; g.refresh(); g.start('c1_croissants'); const lim0 = g.M.limit; g.fail('t'); step(2); G.diff = 2; g.start('c1_croissants'); const lim2 = g.M.limit; g.fail('t'); step(2); G.diff = 0; ok('Casse-pipe leaves a third less time than Balade', lim2 < lim0 * 0.7 && lim2 > lim0 * 0.6, Math.round(lim0) + ' s -> ' + Math.round(lim2) + ' s');
  // ---- activities ----
  const acts = g.offers.filter(o => o.kind === 4); ok('five activities are open in chapter 3, at level 1', acts.length === 5 && acts.every(o => /niveau 1/.test(o.def.title)), acts.map(o => o.def.id).join(' '));
  g.start('act:coursier:0'); const n1 = g.M.steps.length; let guard = 0; while (g.M && guard++ < 4000) { if (g.modal) { document.querySelector('#modalC .mbtn.go').click(); continue; } S.x = g.M.T.x; S.z = g.M.T.z; S.v = 0; g.tick(1 / 20, 'chase'); } if (g.modal) document.querySelector('#modalC .mbtn.go').click(); g.refresh();
  ok('winning a level opens the next, harder one', n1 === 3 && G.act.coursier === 1 && g.offers.some(o => o.def.id === 'act:coursier:1') && g.defOf('act:coursier:1').build({ rng: Math.random, pick: a => a[Math.floor(Math.random() * a.length)] }).length === 4, 'level 1: ' + n1 + ' drops; now ' + g.offers.find(o => o.def.act === 'coursier').def.title);
  // ---- a lent vehicle ----
  put(0); const bikeAt = { x: S.x, z: S.z }; g.start('act:demenage:0'); step(2); const d = g.driving, hud1 = $('objT').textContent;
  ok('a van job puts the player at the wheel; the bike waits beside', !!d && d.kind === 'van' && g.drive.cur.job && !F.on && g.bikePose && Math.hypot(g.bikePose.x - bikeAt.x, g.bikePose.z - bikeAt.z) < 4 && Math.hypot(g.bikePose.x - S.x, g.bikePose.z - S.z) > 1.5, 'van at the bike’s place, bike ' + Math.hypot(g.bikePose.x - S.x, g.bikePose.z - S.z).toFixed(1) + ' m aside');
  S.v = 0; g.toggleFoot(); step(3); const need = g.M.needVeh, hud2 = $('objT').textContent, chips = $('ctx').textContent; g.toggleFoot(); step(2);
  ok('getting out pauses the step until the player is back in', F.on === false && need && /Remonte dans la camionnette/.test(hud2) && /Remonter dans la camionnette/.test(chips) && !!g.driving, hud2);
  g.fail('test'); step(3); ok('when the job ends the van goes and the player is back by his bike', !g.driving && !g.drive.hasJob() && Math.hypot(S.x - g.me.x, S.z - g.me.z) < 6, 'bike ' + Math.hypot(S.x - g.me.x, S.z - g.me.z).toFixed(1) + ' m away'); if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); }
  // ---- street events ----
  put(0); const e0 = g.offers.length; ok('an event appears as a white halo ahead', g.events.force() && g.offers.length === e0 + 1 && g.offers.some(o => o.kind === 5), (g.offers.find(o => o.kind === 5) || { def: {} }).def.title);
  const ev = g.offers.find(o => o.kind === 5); g.start(ev.def.id.startsWith('ev:') ? ev.def.id : ''); if (!g.M) g.missions.start(ev.def); ok('it starts like a mission and leaves the list', !!g.M && g.M.def.event && !g.missions.extra.length, g.M && g.M.st.text); g.fail('t'); step(2);
  // ---- the phone ----
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM' })); const cv = document.querySelector('#modalC canvas.bigmap'), tabs = [...document.querySelectorAll('#modalC .tab')].map(q => q.textContent).join(' ');
  ok('M opens the phone on the map', g.modal && g.modal.kind === 'phone' && !!cv && cv.width === 720 && /Carte Activités Trophées Chiffres Contacts/.test(tabs), tabs);
  const rc = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: rc.left + rc.width * 0.75, clientY: rc.top + rc.height * 0.3, bubbles: true })); const pin = g.phone.pin; g.close(); for (let i = 0; i < 40; i++) g.tick(1 / 20, 'chase');
  ok('touching the map sets a waypoint the GPS leads to', !!pin && pin.x > 100 && pin.z < -100, pin && Math.round(pin.x) + ',' + Math.round(pin.z));
  g.phone.open('tro'); const tro = document.querySelectorAll('#modalC p.tro').length; g.phone.open('acts'); const al = [...document.querySelectorAll('#modalC .mbtn')].filter(q => /●|○/.test(q.textContent)).length; g.phone.open('stat'); const rows = document.querySelectorAll('#modalC p.row').length; g.close();
  ok('trophies, activities and figures are listed', tro === 69 && al === 7 && rows >= 12, tro + ' trophies, ' + al + ' activities, ' + rows + ' figures');
  G.stat.km = 60; for (let i = 0; i < 100; i++) g.tick(1 / 20, 'chase'); ok('a trophy is given when its condition is met', G.tro.km50 === 1 && G.tro.air === 1 && !G.tro.sud, Object.keys(G.tro).join(' ')); ok('completion is a percentage', g.phone.done() > 0 && g.phone.done() < 20, g.phone.done() + ' %');
  // ---- bikes ----
  G.money = 6000; g.screens.dealer(); { const see = [...document.querySelectorAll('#modalC .mbtn')].filter(q => /La voir/.test(q.textContent)); see[5].click(); ok('the dealer shows a bike before it is bought: eighteen on sale (six of them collector pieces), the Sportive looked at', see.length === 17 && c.bike.spec.model === 'sport' && G.bike === 'gt' && /en vitrine/.test($('modalC').textContent), c.bike.spec.model + ' in the window, riding ' + G.bike); }
  [...document.querySelectorAll('#modalC .mbtn')].find(q => /Acheter · 5\s?200/.test(q.textContent)).click(); [...document.querySelectorAll('#modalC .mbtn.go')].pop().click();
  ok('the Sportive is bought: it changes how the bike goes, and the bike drawn is the sport model', G.bikes.includes('sport') && G.bike === 'sport' && G.money === 800 && S.own.top === 67 && S.own.acc === 10.4 && c.bike.spec.model === 'sport' && !g.modal, 'top ' + Math.round(S.own.top * 3.6) + ' km/h');
  put(); quiet(); let ts = 0; pure(30 * 8, i => { S.in.thr = 1; if (!ts && S.v >= 27.78) ts = i / 30; }); busy(); ok('and it reaches 100 km/h a second and a half sooner', ts > 2 && ts < t100 - 1, ts.toFixed(1) + ' s against ' + t100.toFixed(1) + ' s');
  G.bike = 'gt'; g.X.tune(); ok('back on the first bike from the stable', S.own.top === 50);
  // ---- night and rain ----
  c.setDay('night', false, 1); g.tick(1 / 30, 'chase'); c.frame(performance.now()); ok('night and rain: lamps, wet road, headlamp', c.hours.night === 1 && c.hours.wet === 1 && S.wet === 1 && c.beam.intensity > 100 && c.fx.count > 5, 'beam ' + Math.round(c.beam.intensity) + ', ' + c.fx.count + ' particles'); c.setDay('day', false, 0);
  g.bus.emit('time:skip'); for (let i = 0; i < 20 * 16; i++) c.frame(performance.now() + i * 50); ok('time passing glides to the next hour', c.day === 'gold');
  } catch (e) { out.push('EXCEPTION ' + (e.stack || e).slice(0, 700)); }
  return out;
});
console.log(r.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill();
