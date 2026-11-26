// A simple rider (follow the GPS line, slow for corners and for what is in the way) plays timed missions for real, with the physics
// and the traffic, at each difficulty. It answers one question: can the countdowns be met by riding sensibly, without teleporting?
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8798'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 500 } }), errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600)));
await p.goto('http://127.0.0.1:8798/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
const r = await p.evaluate(() => {
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, W = c.world, TR = c.traffic, out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')); c.renderer.setAnimationLoop(null); g.ui.instant = true;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), go = () => { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); };
  try {
  document.getElementById('go').click(); go(); c.setView('chase'); const home = { x: S.x, z: S.z, a: S.a };
  const FAN = [0, -0.12, 0.12, -0.26, 0.26, -0.42, 0.42, -0.62, 0.62, -0.9, 0.9, -1.25, 1.25];
  // cruise: the speed the rider aims for on a straight (m/s)
  const ride = (id, diff, cruise) => {
    G.diff = diff; G.hp = 100; g.X.tune(); Object.assign(S, home, { dir: home.a, v: 0, down: null, lean: 0, tilt: 0 }); if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } g.start(id); if (!g.M) return { res: 'did not start' };
    let n = 0, pts = null, rt = 0, falls = 0, top = 0, t = 0, left = 1e9, stuck = 0, ft = 0, pick = 0, room = 99, roomL = 99, back = 0, backs = 0, side = 1; const dt = 1 / 30, lim = [];
    while (g.M && n++ < 30 * 600) {
      const M = g.M, st = M.st, T = M.T; if (g.modal) { if (g.modal.right) g.modal.right(); else if (g.modal.hit) g.modal.hit(true); else go(); g.tick(dt, 'chase'); continue; }
      if (st.foot) { if (!F.on) { S.v = 0; S.in.thr = 0; g.toggleFoot(); } F.x = T.x; F.z = T.z; F.v = 0; g.tick(dt, 'chase'); continue; } if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); }
      if (M.limit && lim[M.i] === undefined) lim[M.i] = M.limit; if (M.limit) left = Math.min(left, M.limit - M.stepT);
      if (S.down) { S.in.thr = S.in.brk = S.in.steer = 0; } else {
        if ((rt -= dt) <= 0 || !pts) { rt = 0.7; pts = c.nav.route(S.x, S.z, T.x, T.z).pts; }
        /* aim at the route some metres ahead (further at speed), starting from the point of the route closest to the bike (the first
           node the GPS gives can be behind); measure how sharp the road bends after that */
        const line = pts.length > 2 ? pts.slice(1) : pts; let bi = 1, bu = 0, bd = 1e9; for (let i = 1; i < line.length && i < 7; i++) { const ax = line[i - 1][0], az = line[i - 1][1], dx = line[i][0] - ax, dz = line[i][1] - az, l2 = dx * dx + dz * dz || 1e-6, u = Math.max(0, Math.min(1, ((S.x - ax) * dx + (S.z - az) * dz) / l2)), d = Math.hypot(ax + dx * u - S.x, az + dz * u - S.z); if (d < bd - 0.01) bd = d, bi = i, bu = u; }
        const at = need => { let left = need; for (let i = bi; i < line.length; i++) { const ax = line[i - 1][0], az = line[i - 1][1], dx = line[i][0] - ax, dz = line[i][1] - az, l = Math.hypot(dx, dz), u0 = i === bi ? bu : 0, rest = l * (1 - u0); if (left <= rest) { const u = u0 + left / (l || 1), k = lane / (l || 1); return [ax + dx * u - dz * k, az + dz * u + dx * k]; } left -= rest; } return line[line.length - 1]; };        /* keeps to its side of the street, like the traffic going the same way */
        const dT0 = Math.hypot(T.x - S.x, T.z - S.z), lane = dT0 > 30 ? 1.7 : 0, look = 8 + S.v * 0.6, aim = at(look), far = at(look + 24);
        const err = wrap(Math.atan2(aim[0] - S.x, aim[1] - S.z) - S.a), bend = Math.abs(wrap(Math.atan2(far[0] - aim[0], far[1] - aim[1]) - Math.atan2(aim[0] - S.x, aim[1] - S.z))), dT = Math.hypot(T.x - S.x, T.z - S.z);
        let want = Math.min(cruise, st.maxv ? st.maxv - 1.5 : 99) / (1 + bend * 1.6 + Math.abs(err) * 1.3); if (dT < 30 && !st.pass) want = Math.min(want, 2 + dT * 0.32); if (dT < 9 && st.hold) want = 0;
        /* pick a heading: among a fan of directions, the one that is clear the furthest and closest to where the route goes (pulls out
           of a parking bay, goes round a van, filters between cars). Checked ten times a second. */
        if ((ft -= dt) <= 0) { ft = 0.1; const L = Math.min(9 + S.v * 1.25, Math.max(4, dT - 1.5)); let best = -1e9; for (const o of FAN) { let free = L; for (let d = 1.3; d < L; d += d < 3 ? 0.9 : 1.7) { const x = S.x + Math.sin(S.a + o) * d, z = S.z + Math.cos(S.a + o) * d; if (TR.hit(x, z, 0.75) || W.hit(x, z, 0.55)) { free = d; break; } } const sc = free - Math.abs(wrap(o - err)) * (5 + L * 0.5) - Math.abs(o) * 1.5; if (sc > best) best = sc, pick = o, room = free, roomL = L; } }
        if (room < roomL) want = Math.min(want, Math.max(room < 2 ? 0 : 1.5, (room - 3.5) * 1.1)); want = want / (1 + Math.abs(pick) * 1.1);
        let steer = Math.max(-1, Math.min(1, -pick * 2.6));
        /* really boxed in: back out for a second, wheel turned the other way */
        if (S.v < 0.8 && (want > 1 || room < 2)) stuck += dt; else stuck = Math.max(0, stuck - dt); if (stuck > 1.2) back = 2.2, stuck = 0, backs++, side = backs % 4 < 2 ? 1 : -1;      /* nose against a car: back away with the bars turned, one side then the other */
        if (back > 0) { back -= dt; S.in.steer = side; S.in.thr = 0; S.in.brk = 1; ft = 0; } else { S.in.steer = steer; S.in.thr = S.v < want - 0.5 ? 1 : 0; S.in.brk = S.v > want + 2 ? 1 : 0; }
      }
      const was = !!S.down; S.step(dt); if (S.down && !was) falls++; top = Math.max(top, S.v); TR.update(dt, { x: S.x, z: S.z, fx: Math.sin(S.a), fz: Math.cos(S.a) }, S, null); g.tick(dt, 'chase'); t += dt;
    }
    const won = !g.M && g.modal && g.modal.kind === 'result'; if (g.modal) go(); if (g.M) g.fail('test'); S.in.thr = S.in.brk = S.in.steer = 0;
    return { res: won ? 'won' : g.M ? 'never finished' : 'lost', t, falls, backs, top, left, lim: lim.filter(x => x).map(Math.round).join('/'), hp: Math.round(G.hp) };
  };
  const show = q => q.res + ' in ' + Math.round(q.t) + ' s, tightest margin ' + (q.left > 1e8 ? '—' : Math.round(q.left) + ' s') + ' (limits ' + q.lim + '), top ' + Math.round(q.top * 3.6) + ' km/h, ' + q.falls + ' fall(s), ' + q.backs + ' reverse(s), bike at ' + q.hp + ' %';
  /* The rider is crude (it can wedge itself between a facade and parked cars), and the traffic differs every time: each case gets three
     attempts, and what counts is whether the countdown can be met at all. The last case is information, not a requirement. */
  const tryN = (id, diff, cruise, n) => { const all = []; for (let i = 0; i < n; i++) { const q = ride(id, diff, cruise); all.push(q); if (q.res === 'won') break; } return all; }, tell = all => all.length + ' attempt(s): ' + all.map(show).join(' || '), won = all => all.some(q => q.res === 'won');
  const a = tryN('c1_croissants', 1, 15, 3); ok('Normal: the croissants are delivered in time by riding at up to 54 km/h', won(a) && a[a.length - 1].left > 3, tell(a));
  const b2 = tryN('c1_croissants', 2, 20, 3); ok('Casse-pipe: in time at up to 72 km/h', won(b2), tell(b2));
  const s0 = ride('c1_croissants', 2, 7); ok('Casse-pipe: lost at a 25 km/h stroll', s0.res === 'lost', show(s0));
  G.chap = 2; g.refresh(); const co = tryN('act:coursier:0', 1, 16, 3); ok('Normal: the first courier round is met at up to 58 km/h', won(co), tell(co));
  const c4 = tryN('act:coursier:4', 1, 22, 3); out.push('info Normal: the fifth and last courier round (7 drops), at up to 80 km/h -> ' + (won(c4) ? 'met; ' : 'not met by this rider; ') + tell(c4));
  } catch (e) { out.push('EXCEPTION ' + (e.stack || e).slice(0, 700)); }
  return out;
});
console.log(r.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill();
