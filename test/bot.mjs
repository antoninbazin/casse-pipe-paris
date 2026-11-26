// The scripted player shared by the tests that play missions from start to end (first written for test/career.mjs, which keeps its
// own copy). Run in the page: `await page.evaluate(BOT)` defines window.__bot(); see test/grand.mjs for its use.
// play(id, { ms, keep }) starts a mission and plays every step the way a player would have to (riding steps: placed at the target,
// steps on foot: on foot at the target, dialogues answered, shops entered…) and returns 'won', 'LOST' or what blocked it.
export const BOT = () => { window.__bot = () => {
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, W = c.world, $ = id => document.getElementById(id);
  const go = () => { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); }, tick = (dt = 1 / 20) => { c.traffic.update(dt, { x: g.me.x, z: g.me.z, fx: 0, fz: 0 }, S, F.on ? F : null); g.tick(dt, 'chase'); };
  const walkable = (ax, az, bx, bz) => { const seen = new Set(), q = [[Math.round(ax), Math.round(az)]]; seen.add(q[0][0] * 4096 + q[0][1]); for (let h = 0; h < q.length && h < 40000; h++) { const [x, z] = q[h]; if (Math.hypot(x - bx, z - bz) < 1.2) return true; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz, k = nx * 4096 + nz; if (seen.has(k) || Math.hypot(nx - ax, nz - az) > 70 || W.hit(nx, nz, 0.4)) continue; seen.add(k); q.push([nx, nz]); } } return false; };
  const unreach = [], kinds = new Set(), medals = {}, log = [];
  const play = (id, opt = {}) => { const before = G.done[id] || 0; g.start(id); if (!g.M) return 'did not start'; let n = 0, hk = 0, li = -1; console.log('# play ' + id);
    const w0 = performance.now(); while (g.M && n++ < 20 * 500) { const M = g.M, st = M.st, T = M.T; if (performance.now() - w0 > (opt.ms || 20000)) return 'too slow (step ' + M.i + ': ' + st.text + ', n=' + n + ')';
      if (g.modal) { kinds.add(g.modal.kind); if (g.modal.kind === 'shop' && M.want) { const sh = g.roam.shopOf(M.want.shop), it = sh.menu.find(q => q.item === M.want.item), bt = [...document.querySelectorAll('#modalC .mbtn')].find(q => q.textContent.startsWith(it.label)); if (!bt) return 'item not on the menu'; bt.click(); } else if (g.modal.right) g.modal.right(); else if (g.modal.hit) g.modal.hit(true); else go(); tick(); continue; }
      if (F.sit && !st.sit) g.toggleFoot();
      for (const k of ['buy', 'sit', 'shadow', 'canvass', 'smash', 'fight', 'foot', 'door', 'search', 'talk', 'photo', 'runner', 'quiet', 'carry', 'chase', 'tail', 'collect', 'lead', 'race', 'honk', 'pax', 'fragile', 'hidden', 'maxv', 'timed', 'pass', 'wing', 'qte', 'veh', 'stunt', 'flash']) if (st[k] != null) kinds.add(k);
      if (st.foot) {
        if (!F.on) { S.v = 0; g.toggleFoot(); if (!F.on) return 'could not dismount'; }
        if (li !== M.i) { li = M.i; console.log('#   foot step ' + M.i + ' ' + st.text); const from = c.nav.places[st.to]; if (!walkable(from.x, from.z, T.x, T.z)) unreach.push(id + ' step ' + M.i + ' target'); if (M.items) M.items.forEach((it, k) => { if (!walkable(T.x, T.z, it[0], it[1])) unreach.push(id + ' step ' + M.i + ' item ' + k); }); }
        F.v = 0; F.slow = !!st.quiet;
        if (st.buy) { if (!F.inside) { const sh = g.roam.shopOf(st.buy.shop); F.x = sh.door.x; F.z = sh.door.z; tick(); g.action(); if (!F.inside) return 'could not enter the shop'; } }
        else if (st.sit) { if (!F.sit) { const t = g.roam.terraces.slice().sort((a, b) => Math.hypot(a.x - T.x, a.z - T.z) - Math.hypot(b.x - T.x, b.z - T.z))[0], ch = t && t.chairs.find(q => !q.taken); if (!ch) return 'no free chair near'; F.x = ch.x; F.z = ch.z; F.v = 0; tick(); g.action(); if (!F.sit) return 'could not sit'; if (Math.hypot(F.x - T.x, F.z - T.z) > 16) return 'terrace too far from the step target (' + Math.hypot(F.x - T.x, F.z - T.z).toFixed(0) + ' m)'; } }
        else if (st.shadow) { const q = M.run.g; F.x = q.x - Math.sin(q.a) * 12; F.z = q.z - Math.cos(q.a) * 12; }
        else if (st.canvass) { const pd = c.traffic.peds.filter(q => q.on && q.asked !== M.key && !(q.down > 0)).sort((a, b) => Math.hypot(a.x - F.x, a.z - F.z) - Math.hypot(b.x - F.x, b.z - F.z))[0]; if (pd) { F.x = pd.x + 0.8; F.z = pd.z; tick(); if (g.M === M) g.action(); } }
        else if (st.smash) { const sc = M.scoots.find(q => !q.down); if (sc) { F.x = sc.x; F.z = sc.z - 0.9; F.a = 0; g.punch(); for (let k = 0; k < 6; k++) tick(); } }
        else if (st.fight) { const q = M.foe.g; if (M.foe.hp > 0) { F.x = q.x; F.z = q.z - 0.9; F.a = 0; g.punch(); for (let k = 0; k < 3 && g.M === M; k++) tick(); } }
        else if (st.search) { const it = M.items.find(q => q); if (it) { F.x = it[0]; F.z = it[1]; } }
        else if (st.runner) { const R = M.run; if (!R.go) { F.x = R.g.x + 10; F.z = R.g.z; } else if (R.s > 12) { F.x = R.g.x; F.z = R.g.z; } }
        else if (st.photo) { F.x = T.x; F.z = T.z; F.a = Math.atan2(-F.x, -F.z); tick(); if (g.M === M && M.aim) { g.action(); continue; } }
        else { F.x = T.x; F.z = T.z; }
      } else {
        if (F.inside) g.roam.leave(); if (F.on) { for (let w = 0; F.down > 0 && w < 120; w++) tick();      /* knocked over by a car while he ran after somebody: he gets up first, as a player would */ F.x = S.x + 1; F.z = S.z; g.toggleFoot(); if (F.on) return 'could not mount (step ' + M.i + ', down ' + (+F.down).toFixed(1) + ', card ' + (g.modal ? g.modal.kind : '-') + ', carrying ' + (g.X.carrying() || '-') + ', bike down ' + !!S.down + ')'; }
        S.v = 0;
        if (st.veh && !(g.drive.cur && g.drive.cur.job)) return 'not at the wheel of the lent ' + st.veh + ' (step ' + M.i + ')';
        if (st.stunt) { for (const k in st.stunt) { const need = st.stunt[k]; if (k === 'score') g.style.trick('speed', 'test', need, 1); else if (k === 'near') for (let q = 0; q < need; q++) g.style.trick('near', 'test', 10, 1); else if (k === 'ramps') for (let q = 0; q < need; q++) g.bus.emit('trick', { k: 'ramp', i: q, v: 10, pts: 0 }); else g.style.trick(k, 'test', 10, need + 1); } }
        else if (st.flash) { const rs = g.spots.radars, r = st.flash.radar != null ? rs[st.flash.radar] : rs.find(q => !M.fl[q.i]); if (r) { S.x = r.px; S.z = r.pz; S.v = (st.flash.kmh + 15) / 3.6; r.t = 0; } }
        else if (st.catch) { S.x = M.npc.x - 2; S.z = M.npc.z; }
        else if (st.chase) { S.x = Math.max(-300, Math.min(300, M.npc.x + (M.npc.x > 0 ? -140 : 140))); S.z = M.npc.z; }
        else if (st.tail) { if (M.tg) { S.x = M.tg.x - Math.sin(M.tg.a) * 25; S.z = M.tg.z - Math.cos(M.tg.a) * 25; } }
        else if (st.collect) { const it = M.items.find(q => q); if (it) { S.x = it[0]; S.z = it[1]; } }
        else if (st.lead && Math.hypot(M.npc.x - T.x, M.npc.z - T.z) > 8) { S.x = M.npc.x - Math.sin(M.npc.a) * 9; S.z = M.npc.z - Math.cos(M.npc.a) * 9; S.v = 8; }
        else { S.x = T.x; S.z = T.z; if (st.honk && ++hk % 8 === 0) g.horn(); }
      }
      tick(); }
    const res = g.modal && g.modal.kind === 'result' ? $('modalC').textContent : ''; if (res) { kinds.add('result'); medals[id] = (/médaille (Or|Argent|Bronze)/.exec(res) || [])[1]; if (!opt.keep) go(); }
    return (G.done[id] || 0) > before ? 'won' : g.M ? 'never finished (step ' + g.M.i + ': ' + g.M.st.text + ')' : 'LOST'; };
  return { play, walkable, go, tick, unreach, kinds, medals, log };
}; };
