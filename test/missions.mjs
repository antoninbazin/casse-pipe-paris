// plays every side job (the missions of the first game and a batch of generated ones) to the end with a scripted rider
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8774'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 500 } }), errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('http://127.0.0.1:8774/index.html?gl&q=fine'); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
const r = await p.evaluate(() => {
  if (!window.__cp2) return ['FAIL boot: ' + document.getElementById('load').textContent];
  const c = __cp2, S = c.ride, g = c.game, G = g.G, out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')); c.renderer.setAnimationLoop(null); g.ui.instant = true; document.getElementById('go').click();
  const go = () => { const q = document.querySelector('#modalC .mbtn.go'); if (g.modal && q) q.click(); }, closeStory = go; closeStory();
  ok('story intro shown then closed', !g.modal); G.chap = 1; g.refresh(); ok('a coup left behind in a finished chapter (an older save) stays on offer beside the story mission', g.offers.filter(o => o.kind === 0).map(o => o.def.id).join() === 'c2_vase,k1_ardoise', g.offers.filter(o => o.kind === 0).map(o => o.def.id).join()); G.done.k1_ardoise = 1; g.refresh(); ok('from chapter 2: the story mission, three side jobs, seven time trials (four of them long, out on the large map), the first three activities, the ten long jobs and the story of Valmont', g.offers.length === 25 && g.offers.filter(o => o.kind === 0).length === 1 && g.offers.some(o => o.kind === 2) && g.offers.filter(o => o.kind === 3).length === 7 && g.offers.filter(o => o.kind === 4).length === 3 && g.offers.filter(o => o.kind === 6).length === 10, g.offers.map(o => o.def.id).join(' '));
  ok('halos are reachable spots', g.offers.every(o => !c.world.hit(o.p.x, o.p.z, 1) && Math.max(Math.abs(o.p.x), Math.abs(o.p.z)) < c.D.R));
  const places = Object.values(c.nav.places); ok('all mission places are on the map and clear', places.every(q => q && !c.world.hit(q.x, q.z, 1.2) && Math.max(Math.abs(q.x), Math.abs(q.z)) < c.D.R), places.length + ' places');
  const tick = (dt = 1 / 20) => { c.traffic.update(dt, { x: S.x, z: S.z, fx: 0, fz: 0 }, S); g.tick(dt, 'ride'); };
  // start from a halo with the action button
  const o0 = g.offers[0]; S.x = o0.p.x; S.z = o0.p.z; S.v = 0; tick(); ok('action card appears on a halo', !document.getElementById('act').hidden, document.getElementById('actT').textContent); g.action(); ok('action starts the mission', g.M && g.M.def.id === o0.def.id); g.fail('test'); ok('abandon returns to free ride', !g.M);
  const play = id => { G.money = 5000; const before = G.done[id] || 0; g.start(id); if (!g.M) return 'did not start'; let n = 0, hk = 0, kinds = new Set();
    while (g.M && n++ < 20 * 400) { const M = g.M, st = M.st, T = M.T; if (g.modal) { kinds.add(g.modal.kind); if (g.modal.right) g.modal.right(); else if (g.modal.hit) g.modal.hit(true); else go(); tick(); continue; }
      for (const k of ['chase', 'tail', 'collect', 'lead', 'race', 'honk', 'pax', 'fragile', 'hidden', 'maxv', 'minv', 'timed', 'pass', 'wing']) if (st[k] != null) kinds.add(k);
      S.v = 0;
      if (st.chase) { S.x = Math.max(-300, Math.min(300, M.npc.x + (M.npc.x > 0 ? -140 : 140))); S.z = M.npc.z; }
      else if (st.tail) { if (M.tg) { S.x = M.tg.x - Math.sin(M.tg.a) * 25; S.z = M.tg.z - Math.cos(M.tg.a) * 25; } }
      else if (st.collect) { const it = M.items.find(q => q); if (it) { S.x = it[0]; S.z = it[1]; } }
      else if (st.lead && Math.hypot(M.npc.x - T.x, M.npc.z - T.z) > 8) { S.x = M.npc.x - Math.sin(M.npc.a) * 9; S.z = M.npc.z - Math.cos(M.npc.a) * 9; S.v = 8; }
      else { S.x = T.x; S.z = T.z; if (st.minv) S.v = 10; if (st.honk && ++hk % 8 === 0) g.horn(); }
      tick(); }
    closeStory(); return (G.done[id] || 0) > before ? 'won ' + [...kinds].join(',') : g.M ? 'never finished (step ' + g.M.i + ': ' + g.M.st.text + ')' : 'LOST'; };
  G.chap = 4; const ids = ['lbc', 'cles', 'verre', 'plein', 'karcher', 'chantier', 'perpi', 'reunion', 'pervenche', 'kebab', 'ct', 'plateau', 'periph', 'bri', 'lele', 'mart', 'boutique', 'crevaison', 'cyclistes', 'client', 'souterrain', 'flics', 'campagne', 'colis', 'brico', 'pages', 'duel', 'filature', 'depart'], res = {}, bad = [];
  for (const id of ids) { const v = play(id); res[id] = v; if (!v.startsWith('won')) bad.push(id + ': ' + v); if (g.M) g.fail('test'); }
  ok('the 29 missions of the first game can be won as side jobs', !bad.length, bad.length ? bad.join(' | ') : Object.entries(res).map(([k, v]) => k + '[' + v.slice(4) + ']').join(' '));
  const gb = [], gk = new Set(); for (let s = 1; s <= 24; s++) { const id = 'gen:' + s, v = play(id); if (!v.startsWith('won')) gb.push(id + ' ' + g.defOf(id).title + ': ' + v); else v.slice(4).split(',').forEach(k => gk.add(k)); if (g.M) g.fail('test'); }
  ok('24 generated jobs can be won', !gb.length, gb.length ? gb.join(' | ') : 'mechanics seen: ' + [...gk].join(' '));
  const tb = []; for (const id of ['t_etoile', 't_foch', 't_tour']) { const v = play(id); if (!v.startsWith('won')) tb.push(id + ': ' + v); } ok('the three time trials can be finished, best times kept', !tb.length && G.best.t_etoile > 0 && G.best.t_tour > 0, tb.join(' | ') || Object.entries(G.best).map(e => e.join(' ')).join(', '));
  // failing works too: a timed mission lost by waiting, a speed limit broken
  G.money = 500; g.start('pervenche'); const m0 = G.money; let n = 0; S.x = 0; S.z = 75; while (g.M && n++ < 20 * 300) { S.v = 0; if (g.modal) closeStory(); tick(); } ok('waiting loses a timed mission, and the card offers the step again', !g.M && !(G.done.pervenche > 1) && g.modal && g.modal.kind === 'failed' && /Reprendre à cette étape/.test(document.getElementById('modalC').textContent), 'after ' + Math.round(n / 20) + ' s'); g.close();
  g.start('ct'); n = 0; while (g.M && n++ < 200) { S.v = 25; S.x = 0; S.z = 75; tick(); } ok('speeding loses the 50 km/h mission', !g.M && g.modal && g.modal.kind === 'failed'); g.close();
  c.setView('ride'); c.frame(performance.now()); ok('a frame renders with the game HUD', !document.getElementById('mm').hidden);
  return out;
});
console.log(r.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill();
