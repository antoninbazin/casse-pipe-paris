// what the new interface brought (merged with the large map): the big police message, the speed in the saddle, the helmet camera in a
// wheelie and a stoppie, the small map that zooms with the speed, the bike's own badge on the maps, the stoppie by a thumb sliding DOWN
// on FREIN, the score pill, the messages that fade.  node test/interface.mjs
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const port = 8761, srv = spawn('node', ['test/serve.mjs', 'public', '' + port], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), out = [], errs = [];
const open = async (W, H, touch) => { const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto('http://127.0.0.1:' + port + '/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2, null, { timeout: 240000 });
  await p.evaluate(() => { const c = __cp2, g = c.game, S = c.ride; c.renderer.setAnimationLoop(null); g.ui.instant = true; document.getElementById('go').click(); for (let i = 0; i < 4; i++) { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); } c.setView('chase');
    window.T = { $: id => document.getElementById(id), step: n => { for (let i = 0; i < n; i++) { c.traffic.update(1 / 30, { x: g.me.x, z: g.me.z, fx: Math.sin(g.me.a), fz: Math.cos(g.me.a) }, S, null); g.tick(1 / 30, c.view || 'chase'); } }, frames: n => { let t = performance.now() + (window.__T = (window.__T || 0) + 5000); for (let i = 0; i < n; i++) c.frame(t += 33); }, clear: () => { for (const v of c.traffic.veh) v.on = false; } }; T.step(10); });
  return p; };

// ---------------------------------------------------------------- a computer
{ const p = await open(1120, 630, false);
  out.push(...await p.evaluate(async () => { const c = __cp2, g = c.game, X = g.X, G = g.G, S = c.ride, F = g.foot, { $, step, frames, clear } = T, out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')), wait = ms => new Promise(r => setTimeout(r, ms));
    // the page
    const res = performance.getEntriesByType('resource').map(r => new URL(r.name).host), away = [...new Set(res.filter(h => h !== location.host))];
    ok('the page loads nothing from another site', away.length === 0 && res.length >= 4, res.length + ' files, all from ' + location.host + (away.length ? ' EXCEPT ' + away.join(', ') : ''));
    ok('the new pieces of the page are there', !!$('alert') && !!$('fx') && document.querySelectorAll('#combo .fl i').length === 7 && !!document.querySelector('#saved .st') && getComputedStyle(document.documentElement).getPropertyValue('--sun').trim() === '#ffc43d', 'alert, speed edges, 7 flames, short save label, colour tokens');
    // the speed stays in the saddle (helmet view), on the right on a computer; it goes away on foot
    clear(); c.setView('ride'); step(2); frames(2); const sp = $('speed'), r = sp.getBoundingClientRect();
    ok('helmet view: the speed is shown, at the bottom right', !sp.hidden && document.body.classList.contains('fpv') && r.right > innerWidth - 40 && r.width > 80, Math.round(r.left) + '..' + Math.round(r.right) + ' of ' + innerWidth);
    // the helmet camera follows the rider's head when the bike tips
    const head = () => c.camera.position.clone().copy(c.bike.eye).applyMatrix4(c.bike.rider.matrixWorld), flat = () => c.camera.position.clone().copy(c.bike.eye).applyMatrix4(c.bike.group.matrixWorld);
    S.v = 12; S.wh = 0; S.sto = 0; frames(2); const d0 = c.camera.position.distanceTo(flat()), px0 = c.camera.rotation.x;
    S.wh = 0.85; frames(1); S.wh = 0.85; frames(1); const dw = c.camera.position.distanceTo(head()), gap = head().distanceTo(flat()), pw = c.camera.rotation.x;
    ok('level riding keeps the plain camera', d0 < 0.12, d0.toFixed(2) + ' m from the usual spot');
    ok('wheelie: the camera is on the rider’s head, not where the head was', dw < 0.25 && gap > 0.5 && pw > px0, dw.toFixed(2) + ' m from the head (the old spot is ' + gap.toFixed(2) + ' m away), looking up by ' + (pw - px0).toFixed(2) + ' rad');
    S.wh = 0; S.sto = 0.6; frames(1); S.wh = 0; S.sto = 0.6; frames(1); const ds = c.camera.position.distanceTo(head()), ps = c.camera.rotation.x;
    ok('stoppie: the camera dives with the bike', ds < 0.25 && ps < px0 - 0.2, ds.toFixed(2) + ' m from the head, looking down by ' + (px0 - ps).toFixed(2) + ' rad'); S.wh = 0; S.sto = 0; S.v = 0; c.setView('chase'); step(2);
    // the small map zooms with the speed: a point 200 m ahead is off the map at a walk, on it flat out
    const cv = document.createElement('canvas'); cv.width = cv.height = 180; const q = cv.getContext('2d', { willReadFrequently: true }), me = { x: S.x, z: S.z, a: S.a, v: 0 }, dot = [{ x: S.x + Math.sin(S.a) * 200, z: S.z + Math.cos(S.a) * 200, col: '#ff00ff', r: 6, near: true }];
    const seen = v => { me.v = v; q.clearRect(0, 0, 180, 180); c.nav.draw(q, 180, me, { dots: dot }); const d = q.getImageData(0, 0, 180, 180).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 220 && d[i + 1] < 60 && d[i + 2] > 220) n++; return n; };
    await wait(1100); const slow = seen(0); await wait(1100); const fast = seen(40);
    ok('the small map shows further at speed', slow === 0 && fast > 20, 'a point 200 m ahead: ' + slow + ' px at a standstill, ' + fast + ' px at 144 km/h');
    // a fine is announced big, and kept in the journal
    S.v = 0; G.money = 1000; const m0 = G.money; g.roam.heat = 2.4; step(4); let n = 0; while (g.roam.patrol && n++ < 30 * 45) step(1); const a = $('alert');
    ok('a fine is announced in big letters with its amount', G.money < m0 && !a.hidden && /Amende|Interpellé/.test(a.textContent) && a.textContent.includes('− ' + (m0 - G.money) + ' €'), a.textContent.slice(0, 90) + ' (money ' + m0 + ' -> ' + G.money + ')');
    g.ui.journal && g.ui.journal(true); ok('and is kept in the journal', /Amende !/.test($('jour').textContent), ($('jour').textContent.match(/Amende ![^.]*\./) || [''])[0].slice(0, 70)); g.ui.journal && g.ui.journal(false);
    // the score pill says how it ended
    X.style.trick('air', 'Saut 9 m', 300, 9); const shown = !$('combo').hidden; X.style.bank(); const e1 = $('combo').dataset.end; X.style.trick('air', 'Saut 9 m', 300, 9); X.style.lose(); const e2 = $('combo').dataset.end;
    ok('the score pill is marked cashed in or lost when it goes', shown && e1 === 'bank' && e2 === 'lose' && $('combo').hidden, e1 + ' / ' + e2);
    // messages fade out instead of vanishing
    g.ui.instant = false; g.ui.say(null, 'Message d’essai', 60); const t = $('toasts').firstElementChild; await wait(200); const leaving = t && t.classList.contains('out'); await wait(700); ok('a message fades and folds away', !!t && leaving && !t.isConnected, 'class out after 0.2 s, gone after 0.9 s'); g.ui.instant = true;
    // on foot: no speed, and the bike has its badge on the small map
    F.toggle(); step(12); const n1 = c.nav.nodes[c.nav.nearest(F.x + 60, F.z + 40)]; F.x = n1[0]; F.z = n1[1]; step(12);
    const mm = $('mm').getContext('2d').getImageData(0, 0, $('mm').width, $('mm').height).data; let blue = 0; for (let i = 0; i < mm.length; i += 4) if (Math.abs(mm[i] - 143) < 14 && Math.abs(mm[i + 1] - 208) < 14 && mm[i + 2] > 235) blue++;
    ok('on foot the speed goes away', F.on && $('speed').hidden); ok('on foot the bike has its badge on the small map', typeof c.nav.motoMark === 'function' && blue > 60, blue + ' light-blue pixels');
    X.phone.open('map'); const big = document.querySelector('canvas.bigmap'), at = X.phone.px(X.bikeAt().x, X.bikeAt().z), d = big.getContext('2d').getImageData(Math.round(at[0]) - 14, Math.round(at[1]) - 14, 28, 28).data; let b2 = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 143) < 14 && Math.abs(d[i + 1] - 208) < 14 && d[i + 2] > 235) b2++;
    ok('and on the phone’s map, with the legend saying so', b2 > 40 && /pastille bleue : ta moto/.test($('modalC').textContent) && /Voir tout Paris/.test($('modalC').textContent), b2 + ' light-blue pixels at the bike; both the badge line and the « Voir tout Paris » button are there');
    [...document.querySelectorAll('#modalC .mbtn')].find(x => /tout Paris/.test(x.textContent)).click(); const big2 = document.querySelector('canvas.bigmap'), at2 = X.phone.px(X.bikeAt().x, X.bikeAt().z), dd = big2.getContext('2d').getImageData(Math.round(at2[0]) - 12, Math.round(at2[1]) - 12, 24, 24).data; let b3 = 0; for (let i = 0; i < dd.length; i += 4) if (Math.abs(dd[i] - 143) < 14 && Math.abs(dd[i + 1] - 208) < 14 && dd[i + 2] > 235) b3++;
    ok('the badge is on the map of all Paris too', b3 > 25, b3 + ' light-blue pixels');
    return out; })); await p.close(); }

// ---------------------------------------------------------------- a phone, upright
{ const p = await open(390, 844, true);
  out.push(...await p.evaluate(async () => { const c = __cp2, g = c.game, S = c.ride, F = g.foot, { $, step, clear } = T, out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : ''));
    const ev = (el, type, y) => { const r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 + y })); }, cl = el => [...el.classList].filter(k => /hold|lift|up/.test(k)).sort().join(' ');
    const gas = $('gas'), brk = $('brk'); clear();
    // FREIN: the stoppie is a thumb sliding DOWN, and the chevrons only show when a stoppie is possible
    S.v = 0; ev(brk, 'pointerdown', 0); const still = cl(brk); ev(brk, 'pointerup', 0);
    S.v = 12; ev(brk, 'pointerdown', 0); const held = cl(brk), b0 = S.in.brk; ev(brk, 'pointermove', -40); const upP = S.in.pull; ev(brk, 'pointermove', 40); const dnP = S.in.pull, dn = cl(brk); ev(brk, 'pointerup', 0); const after = cl(brk) + '|' + S.in.brk + S.in.pull;
    ok('FREIN at a standstill: no chevrons', still === 'hold', '"' + still + '"'); ok('FREIN at speed: chevrons (a stoppie is possible)', held === 'hold lift' && b0 === 1, '"' + held + '"');
    ok('sliding the thumb UP on FREIN does nothing more', upP === 0); ok('sliding it DOWN asks for the stoppie', dnP === 1 && dn === 'hold lift up', '"' + dn + '"'); ok('letting go clears everything', after === '|00', after);
    // GAZ: up lifts the front wheel, down does not
    S.v = 8; ev(gas, 'pointerdown', 0); const gh = cl(gas); ev(gas, 'pointermove', 40); const gd = S.in.pull; ev(gas, 'pointermove', -40); const gu = S.in.pull, gc = cl(gas); ev(gas, 'pointerup', 0);
    ok('GAZ: thumb up lifts the front wheel, thumb down does not', gh === 'hold lift' && gd === 0 && gu === 1 && gc === 'hold lift up', '"' + gh + '" -> down ' + gd + ', up ' + gu);
    // on the real physics: a stoppie, and no fall
    S.v = 15; S.sto = 0; ev(brk, 'pointerdown', 0); ev(brk, 'pointermove', 40); let peak = 0; for (let i = 0; i < 36; i++) { S.step(1 / 60); peak = Math.max(peak, S.sto); } ev(brk, 'pointerup', 0); for (let i = 0; i < 90; i++) S.step(1 / 60);
    ok('the gesture gives a real stoppie, without a fall', peak > 0.2 && !S.down && S.sto < 0.05, 'rear wheel up to ' + peak.toFixed(2) + ' rad, speed 15 -> ' + S.v.toFixed(0) + ' m/s'); S.v = 0; step(4);
    // the guide says it
    g.X.screens.guide && g.X.screens.guide(); const txt = $('modalC').textContent; ok('the guide explains the new gesture', /vers le bas sur FREIN/.test(txt), (txt.match(/[^.]*vers le bas sur FREIN[^.]*\./) || [''])[0].trim().slice(0, 110)); const x = document.querySelector('#modalC .x') || document.querySelector('#modalC .mbtn.go'); if (x) x.click();
    // the save label is the short one on a phone
    const sd = getComputedStyle(document.querySelector('#saved .sd')).display, st = getComputedStyle(document.querySelector('#saved .st')).display; ok('the save says « Enregistré » on a phone', sd === 'none' && st !== 'none', document.querySelector('#saved .st').textContent);
    // nothing sits on the controls (measured once the pieces have finished sliding in: they do so again each time a card closes)
    step(6); await new Promise(r => setTimeout(r, 1200)); const box = id => { const e = $(id); if (!e || e.hidden || getComputedStyle(e).display === 'none') return null; const r = e.getBoundingClientRect(); return r.width ? { id, l: r.left, t: r.top, r: r.right, b: r.bottom } : null; }, B = ['gas', 'brk', 'hornB', 'dir', 'speed', 'mm', 'street', 'tools', 'obj', 'ctx'].map(box).filter(Boolean), hits = [], outside = B.filter(q => q.l < -1 || q.t < -1 || q.r > innerWidth + 1 || q.b > innerHeight + 1).map(q => q.id);
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j], w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (w > 2 && h > 2) hits.push(a.id + '/' + b.id); }
    ok('controls and cards are all on screen and none covers another', B.length >= 9 && !hits.length && !outside.length, B.length + ' pieces' + (hits.length ? ', overlapping: ' + hits.join(' ') : '') + (outside.length ? ', off screen: ' + outside.join(' ') : ''));
    return out; })); await p.close(); }
out.push((errs.length ? 'FAIL ' : 'ok   ') + 'no error in the console' + (errs.length ? ' -> ' + errs.slice(0, 3).join(' | ') : ''));
console.log(out.join('\n')); console.log(out.filter(l => l.startsWith('FAIL')).length ? 'SOME CHECKS FAILED' : 'all ' + out.length + ' checks passed');
await b.close(); srv.kill();
