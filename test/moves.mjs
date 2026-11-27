// Getting around without the bike: the metro, the taxi, the friend who brings the bike, the three things on wheels hidden in the
// streets; and the patrol that gives up after twenty seconds (free roaming and missions).
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const PORT = 8813, srv = spawn('node', ['test/serve.mjs', 'public', '' + PORT], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 900, height: 500 } }), p = await ctx.newPage(), out = [], errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
const load = async () => { await p.goto('http://127.0.0.1:' + PORT + '/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
  await p.evaluate(() => { const c = __cp2, g = c.game, S = c.ride, F = g.foot; c.renderer.setAnimationLoop(null); g.ui.instant = true;
    window.T = { out: [], ok: (n, v, x) => T.out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')), go: () => { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); },
      tick: (n = 1, dt = 1 / 20) => { for (let i = 0; i < n; i++) { c.traffic.update(dt, { x: g.me.x, z: g.me.z, fx: 0, fz: 0 }, S, F.on ? F : null); g.tick(dt, 'chase'); } },
      chips: () => [...document.querySelectorAll('#ctx .chip')].map(q => q.textContent).join(' | '), said: () => document.getElementById('sub').textContent + ' ' + document.getElementById('toasts').textContent,
      btn: re => [...document.querySelectorAll('#modalC .mbtn')].find(q => re.test(q.textContent) && !q.hidden), saved: () => JSON.parse(localStorage.getItem('cp2-save2') || 'null') }; }); };
await load();
out.push(...await p.evaluate(() => {
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, X = g.X, W = c.world, PL = c.nav.places, V = X.moves, $ = id => document.getElementById(id), { ok, tick, chips, said, btn } = T, d2 = (a, q) => Math.hypot(a.x - q.x, a.z - q.z);
  try {
  $('go').click(); T.go(); tick(10); const home = { x: S.x, z: S.z }; G.money = 300;
  // ---------- the metro ----------
  const st = V.stations, by = id => st.find(s => s.id === id);
  ok('26 stations, each entrance on a pavement, clear of the walls and inside the map', st.length === 26 && st.every(s => W.kerb(s.x, s.z) > 0.02 && !W.hit(s.x, s.z, 1) && Math.max(Math.abs(s.x), Math.abs(s.z)) < W.lim - 8), st.length + ' stations');
  ok('they stand where the real ones are', d2(by('concorde'), PL.concorde) < 150 && d2(by('trocadero'), PL.trocaPl) < 150 && d2(by('etoile'), { x: 0, z: 0 }) < 160 && d2(by('madeleine'), PL.madeleine) < 150 && d2(by('monceau'), PL.monceau) < 150 && d2(by('ternes'), PL.ternesPl) < 80, ['concorde', 'trocadero', 'etoile', 'madeleine', 'monceau', 'ternes'].map((k, i) => Math.round(d2(by(k), [PL.concorde, PL.trocaPl, { x: 0, z: 0 }, PL.madeleine, PL.monceau, PL.ternesPl][i]))).join(' ') + ' m');
  ok('and are spread over the whole map', Math.min(...st.flatMap((a, i) => st.slice(i + 1).map(q => d2(a, q)))) > 120 && st.filter(s => Math.hypot(s.x, s.z) > 1000).length >= 12, st.filter(s => Math.hypot(s.x, s.z) > 1000).length + ' beyond 1 km from the Étoile');
  const A = by('etoile'), B = by('concorde'); S.x = A.x + 3; S.z = A.z; S.v = 0; tick(3);
  ok('in the saddle the entrance offers nothing', !V.offer() && !/métro/i.test(chips()), chips());
  g.toggleFoot(); F.x = A.x + 1.5; F.z = A.z + 1; F.v = 0; tick(3); const bikeAt = { x: S.x, z: S.z };
  ok('on foot at the entrance: « Prendre le métro »', /Prendre le métro · Charles de Gaulle/.test(chips()), chips());
  g.action(); const rows = [...document.querySelectorAll('#modalC .mbtn')].map(q => q.textContent);
  ok('the card lists the 25 other stations, the nearest first, and the price', g.modal && g.modal.kind === 'metro' && rows.length === 26 && /George V|Argentine|Ternes/.test(rows[0]) && /ticket 2 €/.test($('modalC').textContent) && /Rester en surface/.test(rows[25]), rows.slice(0, 3).join(' / '));
  const mA = G.money; btn(/^Concorde/).click(); const paid = mA - G.money; tick(3);
  ok('a trip costs 2 € and comes out at the chosen station, on foot', !g.modal && paid === 2 && F.on && d2(F, B) < 3 && !W.hit(F.x, F.z, 0.35) && G.stat.metro === 1, 'at ' + d2(F, B).toFixed(1) + ' m from the entrance, paid ' + paid + ' €');
  ok('the bike stays where it was left; the message says so', d2(S, bikeAt) < 0.1 && /Station Concorde/.test(said()) && /moto est restée/.test(said()), said().slice(0, 120));
  G.money = 1; F.x = B.x + 1.2; F.z = B.z + 1; tick(2); ok('no money, no ticket', V.go(B, A) === false && G.money === 1 && d2(F, B) < 3, said().slice(0, 60)); G.money = 300;
  // ---------- the friend who brings the bike ----------
  ok('far from the bike, the phone offers to have it brought', V.canFetch() && d2(F, S) > 1500); X.phone.open('map'); const fb = btn(/Faire venir ma moto ici · 20 €/); ok('…with its price on the button', !!fb, [...document.querySelectorAll('#modalC .mbtn')].map(q => q.textContent).join(' / ').slice(0, 200));
  const mF = G.money; fb.click(); const paidF = mF - G.money; if (g.modal) g.close(); tick(2); ok('20 € later it stands on the road nearby', paidF === 20 && d2(F, S) < 95 && !W.hit(S.x, S.z, 0.6) && !(W.kerb(S.x, S.z) > 0.02), Math.round(d2(F, S)) + ' m away');
  F.x = S.x + 1; F.z = S.z; g.toggleFoot(); tick(2); ok('and it can be ridden at once', !F.on && !V.canFetch());
  // ---------- the taxi ----------
  const to = PL.tourEiffel, f = V.fare(to.x, to.z), route = c.nav.route(g.me.x, g.me.z, to.x, to.z).len;
  ok('the fare: 6 € and 1,20 € per 100 m of road', f.price === Math.round(6 + 1.2 * f.len / 100) && Math.abs(f.len - route) < 1 && f.len > d2(g.me, to) && f.price > 20 && f.price < 80, f.price + ' € for ' + Math.round(f.len) + ' m');
  X.phone.pin = null; X.phone.open('map'); ok('no waypoint on the map: no taxi button', !btn(/taxi/i)); g.close();
  X.phone.pin = { x: to.x, z: to.z }; X.phone.open('map'); const tb = btn(/Y aller en taxi · \d+ €/); ok('a waypoint set on the phone’s map: « Y aller en taxi » and its price', !!tb && tb.textContent.includes(f.price + ' €'), tb && tb.textContent);
  const m0 = G.money, at0 = { x: S.x, z: S.z }; tb.click(); tick(3);
  ok('the taxi takes the money and drops the player on a pavement at the waypoint', !g.modal && G.money === m0 - f.price && F.on && d2(F, to) < 95 && W.kerb(F.x, F.z) > 0.02 && !W.hit(F.x, F.z, 0.5) && G.stat.taxi === 1 && !X.phone.pin, 'paid ' + (m0 - G.money) + ' €, dropped ' + Math.round(d2(F, to)) + ' m from the waypoint');
  ok('the bike did not fit in the boot', d2(S, at0) < 0.1 && /chauffeur|Voilà/.test(said()), said().slice(0, 110));
  ok('a ride of less than 150 m is refused', V.taxi(F.x + 60, F.z) === false && G.money === m0 - f.price, said().slice(0, 60)); const m1 = G.money; G.money = 3;
  ok('and so is a ride that cannot be paid', V.taxi(PL.concorde.x, PL.concorde.z) === false && G.money === 3, said().slice(0, 70)); G.money = m1;
  // ---------- rollers, skate, kick scooter ----------
  const gear = X.gear, sp = gear.spots, near = { roller: PL.trocaPl, skate: PL.tourEiffel, trott: PL.monceau };
  ok('three things on wheels hidden on the pavements, near the Trocadéro, the tower and the parc Monceau', sp.length === 3 && sp.every(s => W.kerb(s.x, s.z) > 0.02 && !W.hit(s.x, s.z, 0.7) && d2(s, near[s.g.id]) < 320), sp.map(s => s.g.id + ' ' + Math.round(d2(s, near[s.g.id])) + ' m').join(', '));
  ok('none owned at first: no chip, B does nothing', !gear.owned().length && !/B\s/.test(chips()) && (gear.next(), !F.gear));
  const run = secs => { F.v = 0; S.in.thr = 1; tick(secs * 20); const v = Math.abs(F.v); S.in.thr = 0; return v; }, clearRun = () => { for (let a = 0; a < 6.3; a += 0.3) { let free = true; for (let d = 1; d < 60 && free; d += 1) if (W.hit(F.x + Math.sin(a) * d, F.z + Math.cos(a) * d, 0.6)) free = false; if (free) return a; } return 0; };
  const sk = sp.find(s => s.g.id === 'skate'), mk = G.money, xk = G.xp; F.x = sk.x + 0.5; F.z = sk.z; F.v = 0; tick(3);
  ok('walking onto the skate picks it up: 30 €, 20 XP, kept for good', G.wheels.skate === 1 && G.money === mk + 30 && G.xp === xk + 20 && /Trouvé : le skate \(1\/3\)/.test(said()), said().slice(0, 90));
  F.a = clearRun(); G.forme = 100; const vRun = run(3), fRun = G.forme; tick(40);
  ok('on foot the bar now offers it under B', /B\s*Monter sur le skate/.test(chips()), chips());
  gear.next(); tick(1); G.forme = 100; F.a = clearRun(); const vSk = run(4), fSk = G.forme;
  ok('on the skate: faster than running, and it costs no breath', F.gear === 'skate' && vSk > vRun + 1.2 && vSk <= 7.4 + 0.2 && fSk >= 99.9 && fRun < 99.9, 'skate ' + vSk.toFixed(1) + ' m/s, running ' + vRun.toFixed(1) + ' m/s; forme ' + fSk.toFixed(0) + ' vs ' + fRun.toFixed(0));
  tick(20); const vGlide = Math.abs(F.v); ok('it rolls on by itself when the throttle is let go', vGlide > vSk * 0.6 && F.glide, vGlide.toFixed(1) + ' m/s after one second');
  S.in.brk = 1; tick(10); const vB = F.v; tick(30); S.in.brk = 0; ok('FREIN stops it in a second (held on, it rolls back slowly)', vB < vGlide - 3.5 && F.v <= 0 && F.v > -1.3, vB.toFixed(1) + ' m/s after half a second, then ' + F.v.toFixed(1) + ' m/s'); F.v = 0;
  ok('B again puts it away', (gear.next(), tick(1), !F.gear) && /B\s*Monter sur le skate/.test(chips()));
  const others = sp.filter(s => s.g.id !== 'skate'); for (const s of others) { F.x = s.x + 0.4; F.z = s.z; F.v = 0; tick(3); }
  ok('the three found: B goes from one to the next, then back to walking', gear.owned().length === 3 && /\(3\/3\)/.test(said()) && (gear.next(), F.gear === 'roller') && (gear.next(), F.gear === 'skate') && (gear.next(), F.gear === 'trott') && (gear.next(), !F.gear), Object.keys(G.wheels).join(' '));
  gear.next(); F.a = clearRun(); const vRo = run(4); ok('rollers are the fastest of the three', F.gear === 'roller' && vRo > vSk && vRo <= 8.8, vRo.toFixed(1) + ' m/s'); F.v = 0;
  for (let i = 0; i < 4; i++) X.phone.tick(4); ok('trophy « Glisse urbaine »', !!(G.tro && G.tro.wheels), Object.keys(G.tro || {}).join(' '));
  // they come off on the bike
  X.phone.open('map'); btn(/Faire venir ma moto/).click(); if (g.modal) g.close(); tick(2); F.x = S.x + 1; F.z = S.z; F.v = 0; g.toggleFoot(); tick(2); ok('getting on the bike takes them off', !F.on && !F.gear && !gear.cur());
  T.keep = { fx: 0, bikes: G.bikes.slice() };
  } catch (e) { T.out.push('FAIL exception ' + (e.stack || e).slice(0, 700)); }
  return T.out.splice(0);
}));
// ---------- the patrol gives up after twenty seconds ----------
out.push(...await p.evaluate(() => {
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, X = g.X, PL = c.nav.places, R = g.roam, $ = id => document.getElementById(id), { ok, tick, said } = T;
  try {
  // the player rides straight on at 45 km/h: the patrol follows his trail and never closes the gap
  const FV = 12.5, flee = (secs, until) => { let t = 0; while (t < secs && !until()) { S.x += Math.sin(S.a) * FV / 20; S.z += Math.cos(S.a) * FV / 20; S.v = FV; tick(1); t += 1 / 20; } S.v = 0; return t; };          // (45 km/h: about the speed of a patrol, so that the gap neither closes nor opens)
  S.x = PL.etoile ? PL.etoile.x : 0; S.z = -300; S.a = Math.PI / 2; S.v = 0; tick(5); R.calm(); flee(8, () => false);          /* (a fresh trail for the patrol to follow) */ G.money = 500; const lost0 = G.stat.lost || 0;
  R.addHeat(3); tick(20); ok('too much noise brings a patrol', !!R.patrol && Math.abs(R.chaseLeft() - 19) < 1.2, R.patrol ? R.chaseLeft().toFixed(1) + ' s left' : 'no patrol');
  flee(5, () => !R.patrol); ok('the objective counts the seconds down', /Police aux trousses · tiens 1[3-5] s/.test($('objT').textContent) && /vingt secondes/.test($('objD').textContent), $('objT').textContent + ' / ' + $('objD').textContent);
  const t1 = 6 + flee(30, () => !R.patrol);
  ok('twenty seconds without a catch: the patrol gives up and vanishes', !R.patrol && Math.abs(t1 - 20) < 1.5 && !R.actors.some(e => e.kind === 'police') && /abandonne/.test(said()), t1.toFixed(1) + ' s · ' + said().slice(0, 80));
  ok('no fine, no more stars, counted as an escape', G.money === 500 && R.heat === 0 && R.stars() === 0 && G.stat.lost === lost0 + 1);
  flee(8, () => !!R.patrol); ok('and nobody comes back', !R.patrol);
  // a stolen vehicle: the same twenty seconds clear the alert
  R.calm(); g.drive.wanted = 150; R.addHeat(3); tick(20); const had = !!R.patrol;          /* (calm: the quiet half-minute that follows an escape is cut short for the test) */ flee(6, () => !R.patrol); const o = $('objT').textContent; const t2 = 7 + flee(30, () => !R.patrol);
  ok('wanted for a theft: the same twenty seconds, and the alert is lifted', had && /Recherché par la police · tiens \d+ s/.test(o) && !R.patrol && g.drive.wanted === 0 && Math.abs(t2 - 20) < 1.6, o + ' → ' + t2.toFixed(1) + ' s, wanted ' + g.drive.wanted);
  // standing still: caught well before that
  R.calm(); tick(5); const m0 = G.money; R.addHeat(3); let n = 0; S.v = 0; tick(20); while (R.patrol && n++ < 20 * 30) tick(1);
  ok('standing still, the patrol catches the player well before', !R.patrol && G.money < m0 && n / 20 < 14, 'caught after ' + (1 + n / 20).toFixed(1) + ' s, fine ' + (m0 - G.money) + ' €'); if (g.modal) T.go(); tick(5);
  // in a mission: a police chase ends the same way; a gang's does not
  const upto = test => { let k = 0; while (g.M && !test(g.M) && k++ < 6000) { const M = g.M; if (g.modal) { if (g.modal.right) g.modal.right(); else if (g.modal.hit) g.modal.hit(true); else T.go(); } else if (M.st.foot) { if (!F.on) { S.v = 0; g.toggleFoot(); } const it = M.items && M.items.find(q => q); F.x = it ? it[0] : M.T.x; F.z = it ? it[1] : M.T.z; F.v = 0; if (M.st.shadow && M.run) { const q = M.run.g; F.x = q.x - Math.sin(q.a) * 12; F.z = q.z - Math.cos(q.a) * 12; } if (M.st.runner && M.run) { const q = M.run; if (!q.go) { F.x = q.g.x + 10; F.z = q.g.z; } else if (q.s > 12) { F.x = q.g.x; F.z = q.g.z; } } }
      else { if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } const M2 = g.M; if (M2.st.flash) { const r = X.spots.radars.find(q => !M2.fl[q.i]); if (r) { S.x = r.px; S.z = r.pz; S.v = (M2.st.flash.kmh + 15) / 3.6; r.t = 0; } } else if (M2.st.tail && M2.tg) { S.x = M2.tg.x - Math.sin(M2.tg.a) * 25; S.z = M2.tg.z - Math.cos(M2.tg.a) * 25; S.v = 0; } else { S.x = M2.T.x; S.z = M2.T.z; S.v = 0; } } tick(1); } return !!(g.M && test(g.M)); };
  G.chap = 1; g.refresh(); g.start('g8_radars'); const at = upto(M => M.st.chase === true); const i0 = g.M && g.M.i; if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } S.a = Math.PI / 2; tick(2); const bits = $('objD').textContent; const t3 = flee(30, () => !g.M || g.M.i !== i0);
  ok('mission: a police chase is won after twenty seconds without a catch', at && g.M && g.M.i === i0 + 1 && Math.abs(t3 - 20) < 1.5 && /tiens \d+ s/.test(bits), bits + ' → ' + t3.toFixed(1) + ' s'); g.fail('test'); if (g.modal) T.go(); tick(5);
  g.start('g3_quais'); const at2 = upto(M => M.st.chase === 'gang'); const i1 = g.M && g.M.i; if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } S.a = Math.PI / 2; tick(2); const bits2 = $('objD').textContent; const t4 = flee(40, () => !g.M || g.M.i !== i1);
  ok('mission: a gang gives up too, after thirty seconds', at2 && g.M && g.M.i === i1 + 1 && Math.abs(t4 - 30) < 1.5 && /tiens \d+ s/.test(bits2), bits2 + ' → ' + t4.toFixed(1) + ' s'); g.fail('test'); if (g.modal) T.go(); tick(5); R.calm();
  // back on foot at a station far from the bike, for the reload below
  const B = X.moves.stations.find(s => s.id === 'passy'), A = X.moves.stations.find(s => s.id === 'etoile'); S.x = A.x + 3; S.z = A.z; S.v = 0; tick(2); g.toggleFoot(); F.x = A.x + 1; F.z = A.z + 1; tick(2); X.moves.go(A, B); tick(20 * 8); T.keep = { fx: F.x, fz: F.z, sx: S.x, sz: S.z, money: G.money };
  } catch (e) { T.out.push('FAIL exception ' + (e.stack || e).slice(0, 700)); }
  return T.out.splice(0).concat([JSON.stringify(T.keep)]);
}));
const keep = JSON.parse(out.pop());
// ---------- after a reload: on foot where the metro left the player, the wheels still owned ----------
await load();
out.push(...await p.evaluate(k => {
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, { ok, tick } = T; try {
  document.getElementById('go').click(); tick(20); if (g.modal) T.go(); tick(5);
  ok('after a reload the player is on foot at the station, far from the bike', F.on && Math.hypot(F.x - k.fx, F.z - k.fz) < 2 && Math.hypot(S.x - k.sx, S.z - k.sz) < 2 && Math.hypot(F.x - S.x, F.z - S.z) > 800, Math.round(Math.hypot(F.x - S.x, F.z - S.z)) + ' m from the bike');
  ok('the save kept the wheels, the trips and the money', Object.keys(G.wheels).length === 3 && G.stat.metro >= 2 && G.stat.taxi === 1 && G.money === k.money, JSON.stringify(G.wheels) + ' ' + G.money + ' €');
  ok('and the phone still offers to have the bike brought', g.X.moves.canFetch());
  } catch (e) { T.out.push('FAIL exception ' + (e.stack || e).slice(0, 700)); }
  return T.out.splice(0);
}, keep));
for (const l of out) console.log(l); for (const e of errs) console.log('FAIL page error: ' + e);
const bad = out.some(l => l.startsWith('FAIL')) || errs.length; console.log(bad ? 'moves: FAILED' : 'moves: ok (' + out.length + ' checks)');
await b.close(); srv.kill(); process.exit(bad ? 1 : 0);
