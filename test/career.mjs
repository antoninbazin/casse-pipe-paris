// plays the whole career from a new save with a scripted player: riding steps, steps on foot, dialogues, medals, chapters, ending
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8776'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 500 } }), errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600))); if (process.env.TRACE) p.on('console', m => { if (/^#/.test(m.text())) console.log(m.text().slice(0, 200)); }); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('http://127.0.0.1:8776/index.html?gl&q=fine'); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
const r = await p.evaluate(() => {
  if (!window.__cp2) return ['FAIL boot: ' + document.getElementById('load').textContent];
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, W = c.world, $ = id => document.getElementById(id), out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')); c.renderer.setAnimationLoop(null); g.ui.instant = true;
  const go = () => { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); }, tick = (dt = 1 / 20) => { c.traffic.update(dt, { x: g.me.x, z: g.me.z, fx: 0, fz: 0 }, S, F.on ? F : null); g.tick(dt, 'chase'); };
  try {
  console.log('# start');
  // ---- title screen, new game ----
  ok('title offers a new game', $('go').textContent === 'Nouvelle partie' && $('bNew').hidden && !$('intro').hidden, $('sav').textContent);
  $('go').click(); ok('chapter 1 card opens the game', g.modal && g.modal.kind === 'story' && /Le Bleu/.test($('modalC').textContent) && $('intro').hidden && !$('hud').hidden, $('modalC').querySelector('h2').textContent); go();
  ok('chapter 1 offers only the story mission', g.offers.length === 1 && g.offers[0].def.id === 'c1_qg' && g.offers[0].kind === 0, g.offers.map(o => o.def.id).join(' '));
  ok('62 story missions in 12 chapters', g.STORY.length === 62 && g.CHAPTERS.length === 12 && g.CHAPTERS.every((ch, i) => g.STORY.filter(m => m.chap === i).length === ch.need), g.CHAPTERS.map((ch, i) => g.STORY.filter(m => m.chap === i).length).join('+'));
  // ---- on foot ----
  const x0 = S.x, z0 = S.z; S.v = 8; g.toggleFoot(); ok('no dismount while moving', !F.on); S.v = 0; g.toggleFoot(); ok('dismount puts the rider beside the bike', F.on && S.lock && Math.abs(Math.hypot(F.x - S.x, F.z - S.z) - 1.15) < 0.1 && !c.bike.rider.visible);
  S.in.thr = 1; for (let i = 0; i < 40; i++) tick(); const f1 = G.forme, run = Math.abs(F.v), d1 = Math.hypot(F.x - x0, F.z - z0); ok('running on foot moves the player, not the bike', d1 > 6 && run > 4.5 && Math.hypot(S.x - x0, S.z - z0) < 0.01, d1.toFixed(1) + ' m at ' + run.toFixed(1) + ' m/s');
  g.horn(); for (let i = 0; i < 30; i++) tick(); ok('walk mode slows to a stroll', F.slow && Math.abs(F.v) < 2.2, Math.abs(F.v).toFixed(1) + ' m/s'); g.horn(); S.in.thr = 0; ok('running costs stamina', f1 < 100, 'forme ' + f1.toFixed(0));
  g.toggleFoot(); ok('cannot mount from far away', F.on); let wall = null; for (let a = 0; a < 6.3 && !wall; a += 0.2) for (let d = 3; d < 60; d += 0.5) { const x = F.x + Math.sin(a) * d, z = F.z + Math.cos(a) * d; if (W.hit(x, z, 0.35)) { if (d > 4) wall = { a, d }; break; } }
  F.a = wall.a; S.in.thr = 1; for (let i = 0; i < 20 * 20; i++) tick(); S.in.thr = 0; ok('buildings stop the walker', !W.hit(F.x, F.z, 0.3) && c.traffic.guests.includes(F), 'stopped after ' + Math.hypot(F.x - x0, F.z - z0).toFixed(1) + ' m');
  F.x = S.x + 1; F.z = S.z; g.toggleFoot(); ok('mounting again near the bike', !F.on && !S.lock && c.bike.rider.visible);
  console.log('# foot tests done');
  // ---- reachability: every spot of a step on foot can be walked to from the road ----
  const walkable = (ax, az, bx, bz) => { const seen = new Set(), q = [[Math.round(ax), Math.round(az)]]; seen.add(q[0][0] * 4096 + q[0][1]); for (let h = 0; h < q.length && h < 40000; h++) { const [x, z] = q[h]; if (Math.hypot(x - bx, z - bz) < 1.2) return true; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz, k = nx * 4096 + nz; if (seen.has(k) || Math.hypot(nx - ax, nz - az) > 70 || W.hit(nx, nz, 0.4)) continue; seen.add(k); q.push([nx, nz]); } } return false; };
  const unreach = [], kinds = new Set(), medals = {}, log = [];
  const play = (id, opt = {}) => { const before = G.done[id] || 0; g.start(id); if (!g.M) return 'did not start'; let n = 0, hk = 0, li = -1; console.log('# play ' + id);
    const w0 = performance.now(); while (g.M && n++ < 20 * 500) { const M = g.M, st = M.st, T = M.T; if (performance.now() - w0 > 20000) return 'too slow (step ' + M.i + ': ' + st.text + ', n=' + n + ')';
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
  // ---- the career, in order, through the real flow ----
  const bad = [], cards = []; let m0 = G.money;
  for (let guard = 0; guard < 70; guard++) { const o = g.offers.find(q => q.kind === 0); if (!o) break; const id = o.def.id, ch = G.chap, v = play(id); log.push(id); if (v !== 'won') { bad.push(id + ': ' + v); if (g.M) g.fail('test'); break; }
    while (g.modal && g.modal.kind === 'story') { cards.push($('modalC').querySelector('h2').textContent); go(); } if (F.sit) g.toggleFoot(); if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } if (G.chap !== ch) ok('chapter ' + (ch + 1) + ' done -> chapter ' + (G.chap + 1), G.chap === ch + 1 && g.offers.length === 22 + (G.chap >= 1 ? 3 : 0) + (G.chap >= 2 ? 2 : 0) + (G.chap >= 3 ? 2 : 0) && g.offers.filter(q => q.def.grand).length === 10          /* (the ten long jobs stay on offer until they are done: test/grand.mjs plays them) */, g.offers.map(q => q.def.id).join(' ')); }
  ok('the 62 story missions are won in order', !bad.length && log.length === 62, bad.length ? bad.join(' | ') : log.join(' '));
  ok('every step on foot is reachable from the road', !unreach.length, unreach.join(' | ') || 'checked by flood fill');
  ok('mechanics met along the way', ['buy', 'sit', 'shadow', 'canvass', 'smash', 'fight', 'shop', 'foot', 'door', 'search', 'talk', 'photo', 'runner', 'quiet', 'carry', 'chase', 'tail', 'collect', 'lead', 'race', 'honk', 'pax', 'fragile', 'hidden', 'maxv', 'timed', 'wing', 'qte', 'result', 'veh', 'stunt', 'flash'].every(k => kinds.has(k)), [...kinds].join(' '));
  ok('chapter cards and the three endings shown', cards.length === 14 && cards.includes('Plus de Bleu ici') && cards.includes('Le bar reste ouvert') && cards[13] === 'Plein sud', cards.join(' / '));
  ok('money, rank and medals recorded', G.money > m0 + 9000 && Object.keys(G.medal).length === 62 && G.chap === 11 && G.name !== 'Le Bleu' && G.inv.blouson === 1, G.money + ' €, ' + G.xp + ' xp, medals ' + Object.values(medals).join(','));
  ok('after the ending: side jobs, time trials, the seven activities and the ten long jobs', g.offers.length === 28 && g.offers.filter(o => o.kind === 7).length === 1 && g.offers.every(o => o.kind > 0) && g.offers.filter(o => o.kind === 4).length === 7 && g.offers.filter(o => o.kind === 6).length === 10, g.offers.map(o => o.def.id).join(' '));
  // ---- replay from the career screen pays half ----
  g.career(); const rows = [...document.querySelectorAll('#modalC .mbtn')]; ok('career screen lists every mission as done', rows.filter(q => /✔/.test(q.textContent)).length === 62, rows.length + ' rows'); g.style.bank(); const m1 = G.money; rows.find(q => /Premier soir/.test(q.textContent)).click();        /* the points of style still pending are paid before the count */
  ok('replay starts from the career screen', g.M && g.M.def.id === 'c1_qg'); g.fail('test'); play('c1_qg'); ok('a replay pays half', G.money - m1 > 0 && G.money - m1 <= 40, '+' + (G.money - m1) + ' €');
  // ---- failing ----
  const lose = (id, upto, fn, max = 20 * 200) => { g.start(id); let n = 0; while (g.M && n++ < max) { const M = g.M; if (g.modal) { if (g.modal.right) g.modal.right(); else if (g.modal.hit) g.modal.hit(true); else go(); tick(); continue; } if (M.i < upto) { if (M.st.foot) { if (!F.on) { S.v = 0; g.toggleFoot(); } F.x = M.T.x; F.z = M.T.z; F.v = 0; } else { if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } S.x = M.T.x; S.z = M.T.z; S.v = 0; } } else fn(M); tick(); } const card = !!g.modal && g.modal.kind === 'failed', lost = !g.M && (card || !g.modal); if (card) g.modal.x();          /* (the card « Mission ratée » offers the step again: the test leaves the mission) */ if (g.M) g.fail('test'); if (g.modal) go(); if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } return lost; };
  let dbg = ''; ok('the thief escapes if you stand still', lose('c3_bougie', 1, M => { if (!F.on) { S.v = 0; g.toggleFoot(); } if (M.run) dbg = 'step ' + M.i + ' go ' + M.run.go + ' s ' + M.run.s.toFixed(0) + '/' + M.run.len.toFixed(0) + ' gap ' + Math.hypot(M.run.g.x - F.x, M.run.g.z - F.z).toFixed(1); }, 20 * 120), dbg);
  ok('running near the Scootards fails the infiltration', lose('c4_infiltration', 1, M => { if (!F.on) { S.v = 0; g.toggleFoot(); let best = 0, da = 0; for (let k = 0; k < 24; k++) { let d = 0; while (d < 9 && !__cp2.crash.probe(F.x + Math.sin(k * 0.262) * d, F.z + Math.cos(k * 0.262) * d, 0.5) && !__cp2.world.hit(F.x + Math.sin(k * 0.262) * d, F.z + Math.cos(k * 0.262) * d, 0.5)) d += 0.4; if (d > best) best = d, da = k * 0.262; } F.a = da;          /* the way with the most room to run */ } F.slow = false; S.in.thr = 1; })); S.in.thr = 0;
  ok('waiting loses a timed mission', lose('c1_croissants', 0, () => { S.v = 0; }, 20 * 200));
  ok('racing too slowly loses to the rival', lose('c3_defi', 1, () => { S.v = 0; }, 20 * 120));
  // ---- garage: upgrades change the bike, paint applies; pause menu; save ----
  G.money = 2000; g.screens.garage(); let bt = [...document.querySelectorAll('#modalC .mbtn')].find(q => /Freins/.test(q.textContent)); bt.click(); bt = [...document.querySelectorAll('#modalC .mbtn')].find(q => /Moteur/.test(q.textContent)); bt.click();
  ok('upgrades are bought and applied to the bike', G.up.b === 1 && G.up.a === 1 && S.kBrk > 1.1 && S.kAcc > 1.1 && G.money === 2000 - 220 - 260, 'brakes x' + S.kBrk.toFixed(2) + ', engine x' + S.kAcc.toFixed(2));
  [...document.querySelectorAll('#modalC .mbtn')].find(q => /Peinture, finition/.test(q.textContent)).click(); const sw0 = [...document.querySelectorAll('#modalC .sw')][0], cols = [...sw0.children].map(q => q.style.background); sw0.children[4].click();
  ok('the studio opens from the garage; a colour is applied to the bike at once', g.modal.kind === 'studio' && G.cust.bikes.gt.paint === 0xb3261e && c.bike.spec.paint === 0xb3261e && c.bike.mats.paint.color.getHex() === 0xb3261e, 'paint #' + c.bike.mats.paint.color.getHexString()); ok('the golden paint unlocks after the Ronde', cols.length === 19, cols.length + ' colours');
  { const m2 = G.money, opt = () => [...document.querySelectorAll('#modalC .opt')]; opt().find(q => /^Mat/.test(q.textContent)).click(); ok('a finish is paid once', G.money === m2 - 150 && G.cust.bikes.gt.finish === 'mat' && c.bike.mats.paint.roughness > 0.6, (m2 - G.money) + ' €'); opt().find(q => /^Brillant/.test(q.textContent)).click(); opt().find(q => /^Mat/.test(q.textContent)).click(); ok('…and not twice', G.money === m2 - 150);
    const t0 = c.bike.tris; let hd = [...document.querySelectorAll('#modalC h2')].find(q => /Top-case/.test(q.textContent)); hd.nextElementSibling.children[1].click(); ok('an accessory is bought and bolted on', G.cust.bikes.gt.parts.top === 1 && G.cust.bikes.gt.own.includes('top') && G.money === m2 - 150 - 120 && c.bike.tris > t0, 'triangles ' + t0 + ' -> ' + c.bike.tris);
    [...document.querySelectorAll('#modalC .tab')].find(q => /Tenue/.test(q.textContent)).click(); opt().find(q => /^Jet/.test(q.textContent)).click(); ok('a helmet is bought and worn', G.cust.rider.helmet === 'jet' && G.cust.own.includes('h:jet') && c.bike.spec.rider.helmet === 'jet');
    [...document.querySelectorAll('#modalC .tab')].find(q => /Pilote/.test(q.textContent)).click(); opt().find(q => /^Costaud/.test(q.textContent)).click(); ok('the rider’s build changes', G.cust.rider.build === 'costaud' && c.bike.spec.rider.build === 'costaud');
    const pk = g.custom.pack(), un = g.custom.unpack(pk); ok('the look survives the trip to the other players', un.model === 'gt' && un.paint === 0xb3261e && un.finish === 'mat' && un.parts.top === 1 && un.rider.helmet === 'jet' && un.rider.build === 'costaud' && pk.every(v => Number.isFinite(v)), pk.length + ' numbers'); }
  [...document.querySelectorAll('#modalC .mbtn.go')].pop().click(); ok('« Retour au comptoir » comes back to the garage', g.modal && g.modal.kind === 'garage'); go();
  dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); const pz = g.modal && g.modal.kind === 'pause' && S.lock; dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); ok('Escape opens and closes the pause menu', pz && !g.modal && !S.lock);
  g.options(); ok('options: quality and sound', /Qualité/.test($('modalC').textContent) && /Bruitages/.test($('modalC').textContent) && /Musique/.test($('modalC').textContent)); go(); g.netScreen(); ok('multiplayer screen opens', /Multijoueur/.test($('modalC').textContent), $('modalC').querySelector('h2').textContent); ok('…with a room to make or to join, and nothing joined yet', /Créer un salon/.test($('modalC').textContent) && /Rejoindre ce salon/.test($('modalC').textContent) && (!c.net || c.net.status === 'off')); [...document.querySelectorAll('#modalC .mbtn')].find(q => q.textContent === 'Fermer').click();
  let saved = null; try { saved = JSON.parse(localStorage.getItem('cp2-save2')); } catch (e) { } ok('progress is saved', saved && saved.chap === 11 && saved.up.b === 1 && saved.cust.bikes.gt.paint === 0xb3261e && saved.done.c5_ronde >= 1 && saved.debt === 0 && Object.keys(saved.flags).length >= 8);
  // ---- back to the title: continue is offered ----
  g.pause(); [...document.querySelectorAll('#modalC .mbtn')].find(q => /Écran titre/.test(q.textContent)).click(); ok('title screen offers to continue', !$('intro').hidden && $('hud').hidden && $('go').textContent === 'Continuer' && !$('bNew').hidden, $('sav').textContent);
  $('bNew').click(); const sure = g.modal && g.modal.kind === 'career' && /Recommencer depuis le début/.test($('modalC').textContent) && G.chap === 11; [...document.querySelectorAll('#modalC .mbtn')].find(q => /Oui, recommencer/.test(q.textContent)).click(); ok('new game asks on a card, then resets', sure && G.chap === 0 && !Object.keys(G.done).length && G.money === 80 && g.modal && g.modal.kind === 'story'); go();
  c.frame(performance.now()); ok('a frame renders with the game HUD', !$('mm').hidden && !$('hud').hidden);
  } catch (e) { out.push('EXCEPTION ' + (e.stack || e).slice(0, 500)); }
  return out;
});
console.log(r.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill();
