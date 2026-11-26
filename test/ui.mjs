// screenshots of the game's screens: node test/ui.mjs <outPrefix> <scenario[@WxH[t]]>...   (t = touch device)
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const out = process.argv[2] || '/tmp/ui', list = process.argv.slice(3);
const srv = spawn('node', ['test/serve.mjs', 'public', '8779'], { stdio: 'ignore' }), relay = list.some(q => /^(radio|room)/.test(q)) ? spawn('node', ['test/broker.mjs', '9001'], { stdio: 'ignore' }) : null; await new Promise(r => setTimeout(r, relay ? 1500 : 400));       // the talkie only shows in a multiplayer room: those shots join one on a local relay
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
for (const item of list) {
  const [full, vp] = item.split('@'), [name, sky] = full.split('~'), m = /(\d+)x(\d+)(t?)/.exec(vp || '1120x630'), ctx = await b.newContext({ viewport: { width: +m[1], height: +m[2] }, hasTouch: !!m[3], isMobile: !!m[3], deviceScaleFactor: m[3] ? 2 : 1 }), p = await ctx.newPage(), logs = [];
  p.on('pageerror', e => logs.push('PAGEERROR: ' + String(e.stack || e).slice(0, 600))); p.on('console', m => { if (/FELL|Error|error/.test(m.text())) logs.push(m.text().slice(0, 300)); });
  await p.goto('http://127.0.0.1:8779/index.html?gl&q=fine&badge' + (/^(radio|room)/.test(name) ? '&peer=local&salon=shot' : '')); await p.addStyleTag({ content: 'body::after{content:"Powered by Netlify";position:fixed;right:12px;bottom:17px;width:176px;height:35px;border-radius:18px;background:#0e1e25;color:#fff;font:600 13px system-ui;display:grid;place-items:center;z-index:99}' });        // stands in for the host's badge
  await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
  await p.evaluate(name => { const c = __cp2, g = c.game, S = c.ride, F = g.foot, P = c.nav.places, go = () => { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); }; c.renderer.setAnimationLoop(null); g.ui.instant = true;
    const tick = (n = 1, v = 'chase') => { for (let i = 0; i < n; i++) { c.traffic.update(1 / 30, { x: g.me.x, z: g.me.z, fx: Math.sin(g.me.a), fz: Math.cos(g.me.a) }, S, F.on ? F : null); g.tick(1 / 30, v); } };
    const skip = upto => { let n = 0; while (g.M && g.M.i < upto && n++ < 4000) { const M = g.M; if (g.modal) { if (g.modal.right) g.modal.right(); else if (g.modal.hit) g.modal.hit(true); else go(); } else if (M.st.foot) { if (!F.on) { S.v = 0; g.toggleFoot(); } F.x = M.T.x; F.z = M.T.z; F.v = 0; } else { if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } S.x = M.T.x; S.z = M.T.z; S.v = 0; } tick(1); } };
    if (name === 'title') { c.orbit = 0.9; return; }
    if (name === 'titlesave') { document.getElementById('go').click(); const i = document.getElementById('pseudo'); i.value = 'Anto'; go(); const P2 = c.nav.places.ternes; S.x = P2.x; S.z = P2.z; S.a = P2.a || 0; tick(5); g.start('k1_ardoise'); skip(2); g.X.E.toTitle(); c.orbit = 0.9; for (let i = 0; i < 30; i++) c.stream.update(S.x, S.z, false); return; }
    if (name === 'titlelook' || name === 'titleopt') { c.orbit = 0.9; document.getElementById(name === 'titlelook' ? 'bLook' : 'bOpt').click(); for (let i = 0; i < 20; i++) c.frame(performance.now() + i * 50); return; }
    if (name === 'newgame') { document.getElementById('go').click(); return; }
    if (name === 'whatsnew') { document.getElementById('go').click(); go(); tick(5); g.G.named = 0; g.screens.guide(true); return; }
    document.getElementById('go').click(); if (name === 'story') return; go();
    if (name === 'hud') { c.setView('ride'); S.v = 9; tick(300, 'ride'); }
    else if (name === 'chase') { c.setView('chase'); S.v = 9; tick(300); }
    else if (name === 'halo') { c.setView('chase'); const o = g.offers[0]; S.x = o.p.x - Math.sin(S.a) * 7; S.z = o.p.z - Math.cos(S.a) * 7; S.v = 0; tick(200); }
    else if (name === 'bar') { c.setView('chase'); g.start('c1_qg'); skip(1); S.x = P.qg.x; S.z = P.qg.z; S.a = P.qg.a; S.v = 0; tick(2); g.toggleFoot(); const T = g.M.T; F.x = T.x + Math.sin(T.a) * 4.5; F.z = T.z + Math.cos(T.a) * 4.5; F.a = T.a + Math.PI; tick(200); }
    else if (name === 'talk') { c.setView('chase'); g.start('c1_qg'); skip(1); S.x = P.qg.x; S.z = P.qg.z; S.a = P.qg.a; g.toggleFoot(); const T = g.M.T; F.x = T.x; F.z = T.z; F.a = T.a + Math.PI; tick(60); }
    else if (name === 'search') { c.setView('chase'); g.start('c1_cles'); skip(1); tick(2); g.toggleFoot(); const it = g.M.items[0]; F.x = it[0] + 4; F.z = it[1] + 1; F.a = Math.atan2(it[0] - F.x, it[1] - F.z); tick(120); }
    else if (name === 'photo') { c.setView('chase'); g.start('c1_photo'); skip(1); tick(2); g.toggleFoot(); const T = g.M.T; F.x = T.x; F.z = T.z; F.a = Math.atan2(-F.x, -F.z); tick(120); }
    else if (name === 'runner') { c.setView('chase'); g.start('c3_bougie'); skip(1); tick(2); g.toggleFoot(); tick(60); const R = g.M.run; F.x = R.g.x - Math.sin(R.g.a) * 5; F.z = R.g.z - Math.cos(R.g.a) * 5; F.a = R.g.a; tick(3); }
    else if (name === 'result') { c.setView('chase'); g.start('c1_qg'); skip(99); }
    else if (name === 'career') { g.G.chap = 2; ['c1_qg', 'c1_cles', 'c1_croissants', 'c1_photo', 'c2_vase', 'c2_mart', 'c2_filature', 'c2_essence', 'c2_pervenche', 'c3_defi'].forEach((k, i) => { g.G.done[k] = 1; g.G.medal[k] = 1 + i % 3; }); g.refresh(); c.setView('chase'); tick(30); g.career(); }
    else if (name === 'garage') { g.G.money = 900; c.setView('chase'); tick(30); g.garage(); }
    else if (name === 'pause') { c.setView('chase'); tick(30); g.pause(); }
    else if (name === 'net') { c.setView('chase'); tick(30); g.netScreen(); }
    else if (name === 'pilot') { c.setView('chase'); tick(30); g.netScreen(); document.querySelector('#modalC .pilot').click(); }
    else if (name.startsWith('radio')) { c.setView('chase'); S.v = name === 'radio' ? 9 : 0; tick(30); }
    else if (name.startsWith('room')) { c.setView('chase'); S.v = 0; tick(30); }
    else if (name.startsWith('shop:')) { c.setView('chase'); const sh = g.roam.shopOf(name.slice(5)); S.x = c.nav.places[sh.place].x; S.z = c.nav.places[sh.place].z; S.v = 0; tick(2); g.toggleFoot(); F.x = sh.door.x; F.z = sh.door.z; tick(2); g.action(); tick(40); }
    else if (name.startsWith('door:')) { c.setView('chase'); const sh = g.roam.shopOf(name.slice(5)); S.x = c.nav.places[sh.place].x; S.z = c.nav.places[sh.place].z; S.a = c.nav.places[sh.place].a; S.v = 0; tick(2); g.toggleFoot(); F.x = sh.door.x + Math.sin(sh.door.a) * 6; F.z = sh.door.z + Math.cos(sh.door.a) * 6; F.a = sh.door.a + Math.PI; tick(160); }
    else if (name.startsWith('terrace')) { c.setView('chase'); const t = g.roam.terraces.find(q => q.id === (name.split(':')[1] || 'george')), ch = t.chairs.find(q => !q.taken); S.x = t.x + Math.sin(t.a) * 7; S.z = t.z + Math.cos(t.a) * 7; S.v = 0; tick(2); g.toggleFoot(); if (name.includes('sit')) { F.x = ch.x; F.z = ch.z; tick(2); g.action(); tick(60); } else { F.x = t.x + Math.sin(t.a) * 5 + Math.cos(t.a) * 4; F.z = t.z + Math.cos(t.a) * 5 - Math.sin(t.a) * 4; F.a = t.a + Math.PI + 0.3; tick(200); } }
    else if (name === 'fall') { c.setView('chase'); S.v = 15; tick(40); c.frame(performance.now()); S.fall('wall', -Math.sin(S.a) * 0.3, -Math.cos(S.a) * 0.3); for (let i = 0; i < 26; i++) { c.frame(performance.now() + i * 33); } }
    else if (['night', 'rain', 'nightrain', 'nightride'].includes(name)) { c.setDay(/night/.test(name) ? 'night' : 'day', false, /rain/.test(name) ? 1 : 0); c.setView(name === 'nightride' ? 'ride' : 'chase'); S.v = 14; let t = performance.now(); for (let i = 0; i < 90; i++) { S.in.thr = S.v < 15 ? 1 : 0; tick(1, 'chase'); c.frame(t += 33); if (S.down && !window.__why) { window.__why = S.down.why + ' at frame ' + i; console.log('FELL', window.__why); } } }
    else if (name === 'wheelie' || name === 'burn' || name === 'slide') { c.setView('chase'); let t = performance.now(); S.v = name === 'burn' ? 0 : 12; for (let i = 0; i < 40; i++) { S.in.thr = 1; S.in.pull = name === 'wheelie' && i > 22 ? 1 : 0; S.in.brk = name === 'burn' ? 1 : 0; S.in.rear = name === 'slide' && i > 12 ? 1 : 0; S.in.steer = name === 'slide' && i > 12 ? 1 : 0; tick(1, 'chase'); c.frame(t += 33); } }
    else if (name === 'ramp') { const q = g.spots.ramps[0]; c.setView('chase'); Object.assign(S, { x: q.x - Math.sin(q.a) * 11, z: q.z - Math.cos(q.a) * 11, a: q.a, dir: q.a, v: 0 }); let t = performance.now(); for (let i = 0; i < 30; i++) { tick(1, 'chase'); c.frame(t += 33); } }
    else if (name === 'jump') { const q = g.spots.ramps[0]; c.setView('chase'); Object.assign(S, { x: q.x - Math.sin(q.a) * 20, z: q.z - Math.cos(q.a) * 20, a: q.a, dir: q.a, v: 19 }); let t = performance.now(); for (let i = 0; i < 48; i++) { tick(1, 'chase'); c.frame(t += 33); } }
    else if (name === 'radar') { const q = g.spots.radars[1]; c.setView('chase'); Object.assign(S, { x: q.x - Math.sin(q.a || 0) * 2, z: q.z + 9, a: Math.atan2(q.px - q.x, q.pz - (q.z + 9)) , v: 0 }); S.dir = S.a; let t = performance.now(); for (let i = 0; i < 30; i++) { tick(1, 'chase'); c.frame(t += 33); } }
    else if (name === 'phone' || name === 'acts' || name === 'tro') { c.setView('chase'); g.G.chap = 3; g.refresh(); tick(30); g.phone.open(name === 'phone' ? 'map' : name); }
    else if (name === 'dealer') { c.setView('chase'); tick(30); g.screens.dealer(); }
    else if (name === 'combo') { c.setView('chase'); S.v = 16; tick(10); g.style.trick('near', 'Frôlé !', 48, 1); g.style.trick('wheelie', 'Roue arrière 42 m', 92, 42); g.G.hp = 62; g.roam.heat = 1.2; let t = performance.now(); for (let i = 0; i < 20; i++) { tick(1, 'chase'); c.frame(t += 33); } }
    else if (name === 'van') { c.setView('chase'); g.G.chap = 3; g.refresh(); tick(10); g.start('act:demenage:0'); let t = performance.now(); for (let i = 0; i < 50; i++) { S.in.thr = S.v < 9 ? 1 : 0; tick(1, 'chase'); c.frame(t += 33); } }
    else if (name === 'dusk' || name === 'gold') { c.setDay(name); c.setView(name === 'dusk' ? 'chase' : 'ride'); S.v = 9; tick(300, name === 'dusk' ? 'chase' : 'ride'); }
    else if (name === 'journal') { g.G.chap = 1; c.setView('chase'); g.start('c2_vase'); tick(30); g.ui.journal(true); }
    else if (name === 'mission') { g.G.chap = 1; c.setView('ride'); g.start('c2_vase'); S.v = 8; tick(60, 'ride'); }
    else if (name === 'drone') { c.setView('drone'); tick(60, 'drone'); }
    else if (name === 'far') { c.setView('chase'); const P2 = c.nav.places.maillot; S.x = P2.x; S.z = P2.z; S.a = P2.a; S.v = 10; for (let i = 0; i < 40; i++) { c.stream.update(S.x, S.z, true); } tick(200); }
    else if (name === 'steal' || name === 'car') { c.setView('chase'); S.v = 0; tick(30); const st = { x: S.x, z: S.z, a: S.a }; g.toggleFoot(); const pk = c.traffic.parked.filter(q => q.type.key !== 'van')[0]; F.x = pk.x + Math.cos(pk.a) * (pk.wid / 2 + 0.8); F.z = pk.z - Math.sin(pk.a) * (pk.wid / 2 + 0.8); F.a = pk.a; tick(20); if (name === 'car') { g.toggleFoot(); tick(2); Object.assign(S, st); S.in.thr = 1; let t = performance.now(); for (let i = 0; i < 60; i++) { tick(1); c.frame(t += 33); } S.in.thr = 0; } }     // out of the parking space, then down the avenue with the camera settled
    else if (name === 'race') { g.G.chap = 2; c.setView('ride'); g.start('c3_defi'); skip(1); S.v = 12; tick(90, 'ride'); }
    if (!g.cam) for (let i = 0; i < 30; i++) c.stream.update(g.me.x, g.me.z, false);
    c.frame(performance.now()); c.frame(performance.now() + 1);
  }, name);
  if (name.startsWith('room')) { await p.waitForFunction(() => { __cp2.game.tick(0.05, 'chase'); return __cp2.net.status === 'on'; }, null, { timeout: 20000 });
    await p.evaluate(name => { const c = __cp2, g = c.game, S = c.ride, far = performance.now() + 1e9, mk = (id, n, dx, dz, f, o) => c.net.peers.set(id, { id, n, x: S.x + dx, z: S.z + dz, a: S.a, tx: S.x + dx, tz: S.z + dz, ta: S.a, l: 0, v: 0, f, c: 0, k: 0, o, m: null, j: '', q: 1, seen: far });
      if (name !== 'room0') { mk('p1', 'Yoni', Math.sin(S.a) * 9 + 2, Math.cos(S.a) * 9, 0, null); mk('p2', 'Ste', -240, 310, 0, null); mk('p3', 'Bri', 30, -620, 1, null); g.coop.open.set('p2', { id: 'c2_vase', t: 'Le vase de Mamie', n: 'Ste', i: 1, of: 4, s: 'Livrer le vase rue de Courcelles sans le casser', tn: 'Rue de Courcelles', x: S.x - 300, z: S.z + 200, hid: 0, ft: 0, g: 'reach', r: 9, hd: 1, it: null, hk: null, at: 1e9 }); }
      for (let i = 0; i < 6; i++) g.tick(0.05, 'chase'); if (name === 'roomcrew') { g.coop.join('p2'); g.coop.cur.at = 1e9; for (let i = 0; i < 30; i++) g.tick(0.05, 'chase'); } else if (name === 'roommap') g.phone.open('map'); else if (name !== 'roomhud') g.netScreen(); }, name); }
  if (name.startsWith('radio')) { await p.waitForFunction(() => { __cp2.game.tick(0.05, 'chase'); return __cp2.net.status === 'on'; }, null, { timeout: 20000 });
    await p.evaluate(name => { const g = __cp2.game, b = document.getElementById('talk'), l = document.getElementById('talkL'); g.tick(0.05, 'chase'); if (name === 'radiorec') { b.dataset.s = 'rec'; b.style.setProperty('--p', 0.4); l.textContent = 'Parle…'; } else if (name === 'radiorx') { b.dataset.s = 'rx'; l.textContent = 'Yoni'; } else if (name === 'radionet') g.netScreen(); }, name); }
  if (sky) await p.evaluate(sky => { const h = ['night', 'dusk', 'gold'].find(q => sky.includes(q)) || 'day'; __cp2.setDay(h, false, sky.includes('rain') ? 1 : 0); }, sky);
  await p.waitForTimeout(1500); await p.evaluate(() => __cp2.frame(performance.now())); await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}-${full.replace('~', '_')}-${m[1]}x${m[2]}.png` }); console.log('shot', item, logs.join(' | ')); await ctx.close();
}
if (relay) relay.kill();
await b.close(); srv.kill();
