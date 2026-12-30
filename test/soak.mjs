// Half a minute on a phone-sized screen with the game's own loop running (nobody steps it by hand; only the drawing is skipped): real touches hold the
// throttle and an arrow, the automatic save writes by itself, and after a reload « Continuer » is back at the same place. No page error allowed.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const ps = spawn('node', ['test/broker.mjs', '9001'], { stdio: 'ignore' }), srv = spawn('node', ['test/serve.mjs', 'public', '8798'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1500));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p), out = [], errs = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : ''));
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 500))); p.on('console', m => { if (m.type() === 'error' && !/9002|ERR_CONNECTION_REFUSED/.test(m.text())) errs.push('console: ' + m.text().slice(0, 300)); });
const boot = async () => { await p.goto('http://127.0.0.1:8798/index.html?gl&q=fast&badge&peer=local&salon=SOAK'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 }); await p.evaluate(() => { __cp2.game.ui.instant = true; __cp2.pipe.render = () => { }; }); };      /* the picture itself is not drawn: software rendering would slow the loop to a crawl; everything else runs as on a phone */
const centre = sel => p.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel), nap = ms => new Promise(r => setTimeout(r, ms));
try {
  await boot(); let q = await centre('#go'); await p.touchscreen.tap(q.x, q.y); await nap(300); await p.fill('#pseudo', 'Anto'); q = await centre('#modalC .mbtn.go'); await p.touchscreen.tap(q.x, q.y); await nap(500);
  ok('the game runs on its own loop after two taps', await p.evaluate(() => !__cp2.game.modal && !document.getElementById('hud').hidden && __cp2.game.G.name === 'Anto'));
  const s0 = await p.evaluate(() => ({ x: __cp2.ride.x, z: __cp2.ride.z, a: __cp2.ride.a })), gas = await centre('#gas'), right = await centre('#dirR'), left = await centre('#dirL'), brk = await centre('#brk');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: gas.x, y: gas.y, id: 1 }] }); await nap(1500);
  const s1 = await p.evaluate(() => ({ x: __cp2.ride.x, z: __cp2.ride.z, a: __cp2.ride.a, v: __cp2.ride.v }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: gas.x, y: gas.y, id: 1 }, { x: right.x, y: right.y, id: 2 }] }); await nap(800);
  const s2 = await p.evaluate(() => ({ a: __cp2.ride.a, lean: __cp2.ride.lean, steer: __cp2.ride.in.steer }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: gas.x, y: gas.y, id: 1 }, { x: left.x, y: left.y, id: 2 }] }); await nap(1300);          /* (all of it before the end of the street: there are lamp posts) */
  const s3 = await p.evaluate(() => ({ a: __cp2.ride.a, steer: __cp2.ride.in.steer }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: brk.x, y: brk.y, id: 3 }] }); await nap(2500); const s4 = await p.evaluate(() => ({ v: __cp2.ride.v, brk: __cp2.ride.in.brk })); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  ok('thumb on GAZ: the bike pulls away', Math.hypot(s1.x - s0.x, s1.z - s0.z) > 4 && s1.v > 3, Math.hypot(s1.x - s0.x, s1.z - s0.z).toFixed(1) + ' m, ' + (s1.v * 3.6).toFixed(0) + ' km/h');
  ok('second thumb on the right arrow: it turns right; slid to the left arrow: it comes back left', s2.steer === 1 && Math.abs(turn(s1.a, s2.a)) > 0.05 && s3.steer === -1 && Math.sign(turn(s2.a, s3.a)) === -Math.sign(turn(s1.a, s2.a)), 'heading ' + turn(s1.a, s2.a).toFixed(2) + ' rad then ' + turn(s2.a, s3.a).toFixed(2) + ' rad');
  ok('thumb on FREIN (above GAZ): it stops', s4.brk === 1 && s4.v < 1.5, (s4.v * 3.6).toFixed(0) + ' km/h');
  await nap(9500); const sv = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('cp2-save2')), g = __cp2.game; return { at: s.at, d: s.at ? Math.hypot(s.at.x - g.me.x, s.at.z - g.me.z) : -1, name: s.name, room: s.room, net: __cp2.net.status, crew: document.getElementById('bCrew').textContent, x: g.me.x, z: g.me.z }; });
  ok('ten seconds later the save holds the place, by itself', sv.at && sv.d < 12 && sv.name === 'Anto', JSON.stringify(sv.at) + ' · ' + sv.d.toFixed(1) + ' m from the bike');
  ok('the link’s room is joined and remembered, the HUD button shows it', sv.net === 'on' && sv.room === 'SOAK' && /1/.test(sv.crew), sv.net + ' · ' + sv.crew);
  await boot(); ok('after a reload the title offers to continue that game', await p.evaluate(() => document.getElementById('go').textContent === 'Continuer' && /Partie de Anto/.test(document.getElementById('sav').textContent)), await p.evaluate(() => document.getElementById('sav').textContent.slice(0, 80)));
  q = await centre('#go'); await p.touchscreen.tap(q.x, q.y); await nap(1500);
  const back = await p.evaluate(() => ({ x: __cp2.game.me.x, z: __cp2.game.me.z, modal: !!__cp2.game.modal })); ok('« Continuer »: same place, straight into the game', !back.modal && Math.hypot(back.x - sv.x, back.z - sv.z) < 14, Math.hypot(back.x - sv.x, back.z - sv.z).toFixed(1) + ' m from where the game was left');
  const fps = await p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(), f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else r(n / 3); }; requestAnimationFrame(f); })); ok('the loop keeps turning (physics, traffic, game, network: everything but the drawing)', fps > 20, fps.toFixed(0) + ' turns of the loop per second');
} catch (e) { out.push('EXCEPTION ' + String(e.stack || e).slice(0, 600)); }
console.log(out.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 8).join('\n') : 'no page errors'); await b.close(); srv.kill(); ps.kill();
