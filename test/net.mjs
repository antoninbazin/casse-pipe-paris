// three players in the same room through a local MQTT relay (one of the two relays listed is down): they see each other on the bike and on foot, share horn and mission rewards
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const ps = spawn('node', ['test/broker.mjs', '9001'], { stdio: 'ignore' });        // the second relay of the list (port 9002) is deliberately absent
const srv = spawn('node', ['test/serve.mjs', 'public', '8783'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1500));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')), errs = [];
const open = async name => { const ctx = await b.newContext({ viewport: { width: 320, height: 200 } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + String(e.stack || e).slice(0, 400)));
  await p.goto('http://127.0.0.1:8783/index.html?gl&q=fast&peer=local&salon=test42'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
  await p.evaluate(name => { const c = __cp2; c.renderer.setAnimationLoop(null); c.game.ui.instant = true; c.game.G.name = name; document.getElementById('go').click(); const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); setInterval(() => c.game.tick(0.05, 'chase'), 50); }, name); return p; };       // the game runs without drawing: three software-rendered pages would starve the network
const wait = (p, fn, arg, t = 30000) => p.waitForFunction(fn, arg, { timeout: t }).then(() => true, () => false);
try {
  const A = await open('Anto'); ok('first player is on line with one relay down', await wait(A, () => __cp2.net.status === 'on' && __cp2.net.relays === '1/2'), await A.evaluate(() => __cp2.net.status + ' ' + __cp2.net.code + ' relays ' + __cp2.net.relays));
  ok('its own signal comes back through the relay, and the screen says so', await wait(A, () => __cp2.net.checked === 1, null, 8000) && await A.evaluate(() => { __cp2.game.netScreen(); const t = document.getElementById('modalC').textContent; __cp2.game.close(); return /relais joints : 1\/2, aller-retour vérifié/.test(t); }), await A.evaluate(() => 'checked ' + __cp2.net.checked + ', log ' + __cp2.net.log.map(l => l[1]).join(' ')));
  const B = await open('Yoni'); ok('second player joins the same room', await wait(B, () => __cp2.net.status === 'on'), await B.evaluate(() => __cp2.net.status));
  ok('each sees the other', await wait(A, () => __cp2.net.count === 1) && await wait(B, () => __cp2.net.count === 1), await B.evaluate(() => [...__cp2.net.peers.values()].map(p => p.n).join()) + ' / ' + await A.evaluate(() => [...__cp2.net.peers.values()].map(p => p.n).join()));
  ok('HUD shows the room button with the head count', await wait(A, () => !document.getElementById('bCrew').hidden && /2/.test(document.getElementById('bCrew').textContent), null, 5000), await A.evaluate(() => document.getElementById('bCrew').textContent));
  const posA = await A.evaluate(() => { const S = __cp2.ride; S.x = 120; S.z = 60; S.v = 0; return [S.x, S.z]; });
  ok('positions follow', await wait(B, ([x, z]) => { const p = [...__cp2.net.peers.values()][0]; return p && Math.hypot(p.x - x, p.z - z) < 1.5; }, posA), await B.evaluate(() => { const p = [...__cp2.net.peers.values()][0]; return p.x.toFixed(1) + ',' + p.z.toFixed(1); }));
  ok('the friend is drawn as a bike with a name tag', await wait(B, () => __cp2.traffic.peersB.length === 1 && __cp2.scene.children.some(o => o.visible && o.userData && o.userData.text && o.userData.text.startsWith('Anto'))));
  await A.evaluate(() => { __cp2.ride.v = 0; __cp2.game.toggleFoot(); });
  ok('a friend on foot is drawn as a walker', await wait(B, () => { const p = [...__cp2.net.peers.values()][0]; return p && p.f === 1 && p.w && __cp2.traffic.guests.includes(p.w) && __cp2.traffic.peersB.length === 0; }));
  await A.evaluate(() => { const g = __cp2.game; g.foot.x = __cp2.ride.x + 1; g.foot.z = __cp2.ride.z; g.toggleFoot(); });
  // mission events: the friend nearby gets a share
  await B.evaluate(() => { const S = __cp2.ride; S.x = 130; S.z = 60; S.v = 0; window.__m0 = __cp2.game.G.money; });
  await A.evaluate(() => { const c = __cp2, g = c.game; g.start('c1_qg'); });
  ok('the friend riding beside him is in the mission at once, and told so', await wait(B, () => !!__cp2.game.coop.host && __cp2.game.ui.log.some(l => /avec Anto/.test(l.text))), await B.evaluate(() => (__cp2.game.ui.log.find(l => /avec Anto/.test(l.text)) || {}).text));
  await A.evaluate(async () => { const c = __cp2, g = c.game, S = c.ride, F = g.foot; for (let n = 0; n < 600 && g.M; n++) { const M = g.M; if (g.modal) { if (g.modal.right) g.modal.right(); else document.querySelector('#modalC .mbtn.go').click(); } else if (M.st.foot) { if (!F.on) { S.v = 0; g.toggleFoot(); } F.x = M.T.x; F.z = M.T.z; F.v = 0; } else { S.x = M.T.x; S.z = M.T.z; S.v = 0; } await new Promise(r => setTimeout(r, 60)); } });
  const posA2 = await A.evaluate(() => [__cp2.game.me.x, __cp2.game.me.z, !!__cp2.game.G.done.c1_qg]); await B.evaluate(([x, z]) => { const S = __cp2.ride; S.x = x + 20; S.z = z; S.v = 0; }, posA2);
  ok('host finished the mission', posA2[2]);
  await A.evaluate(() => { const g = __cp2.game; if (g.modal) document.querySelector('#modalC .mbtn.go').click(); if (g.modal) document.querySelector('#modalC .mbtn.go').click(); g.G.done = {}; g.G.chap = 0; g.refresh(); g.start('c1_qg'); });
  await B.evaluate(() => { window.__m0 = __cp2.game.G.money; });
  await A.evaluate(async () => { const c = __cp2, g = c.game, S = c.ride, F = g.foot; for (let n = 0; n < 600 && g.M; n++) { const M = g.M; if (g.modal) { if (g.modal.right) g.modal.right(); else document.querySelector('#modalC .mbtn.go').click(); } else if (M.st.foot) { if (!F.on) { S.v = 0; g.toggleFoot(); } F.x = M.T.x; F.z = M.T.z; F.v = 0; } else { if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } S.x = M.T.x; S.z = M.T.z; S.v = 0; } await new Promise(r => setTimeout(r, 60)); } });
  ok('the friend nearby does the mission with him: same pay, and it counts for him too', await wait(B, () => __cp2.game.G.money > window.__m0 && __cp2.game.G.done.c1_qg >= 1, null, 15000), await B.evaluate(() => '+' + (__cp2.game.G.money - window.__m0) + ' €'));
  await B.evaluate(() => { window.__h = 0; const a = __cp2.audio, pl = a.play; a.play = k => { if (k === 'horn') window.__h++; return pl(k); }; });
  await A.evaluate(() => { const g = __cp2.game; if (g.modal) document.querySelector('#modalC .mbtn.go').click(); if (g.foot.on) { g.foot.x = __cp2.ride.x + 1; g.foot.z = __cp2.ride.z; g.toggleFoot(); } g.horn(); });
  ok('a horn is heard by the friend', await wait(B, () => window.__h > 0, null, 10000));
  await B.evaluate(() => __cp2.net.leave()); ok('leaving empties the room for the other', await wait(A, () => __cp2.net.count === 0, null, 15000), await A.evaluate(() => __cp2.net.count));
  await B.evaluate(() => __cp2.net.join('TEST42')); ok('rejoining works', await wait(B, () => __cp2.net.status === 'on' && __cp2.net.count === 1, null, 20000) && await wait(A, () => __cp2.net.count === 1, null, 20000));
  const C = await open('Ste'); ok('a third player sees both others', await wait(C, () => __cp2.net.count === 2, null, 30000) && await wait(B, () => __cp2.net.count === 2, null, 20000), await C.evaluate(() => [...__cp2.net.peers.values()].map(p => p.n).join()));
} catch (e) { out.push('EXCEPTION ' + String(e.stack || e).slice(0, 500)); }
console.log(out.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill(); ps.kill();
