// A failed step is taken up again where it began (not from the start of the mission), can be skipped after two failures, and comes
// back after a reload; pursuers are slower at each try and give up (a gang after thirty seconds, 70 m ahead is enough to lose them).
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const PORT = 8821, srv = spawn('node', ['test/serve.mjs', 'public', '' + PORT], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 900, height: 500 } }), p = await ctx.newPage(), out = [], errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
const load = async () => { await p.goto('http://127.0.0.1:' + PORT + '/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
  await p.evaluate(() => { const c = __cp2, g = c.game, S = c.ride, F = g.foot, X = g.X; c.renderer.setAnimationLoop(null); g.ui.instant = true; X.street.wait(1e9);
    window.T = { out: [], ok: (n, v, x) => T.out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')), go: () => { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); },
      tick: (n = 1, dt = 1 / 20) => { for (let i = 0; i < n; i++) { c.traffic.update(dt, { x: g.me.x, z: g.me.z, fx: 0, fz: 0 }, S, F.on ? F : null); for (const v of c.traffic.veh) v.on = false; g.tick(dt, 'chase'); } },
      said: () => document.getElementById('sub').textContent + ' ' + document.getElementById('toasts').textContent, btn: re => [...document.querySelectorAll('#modalC .mbtn')].find(q => re.test(q.textContent)), card: () => document.getElementById('modalC').textContent,
      // plays the mission in hand up to the first step that `test` accepts (scenes answered, riding steps reached, steps on foot walked)
      upto: test => { let k = 0; while (g.M && !test(g.M) && k++ < 6000) { const M = g.M; if (g.modal) { if (g.modal.right) g.modal.right(); else if (g.modal.hit) g.modal.hit(true); else T.go(); } else if (M.st.foot) { if (!F.on) { S.v = 0; g.toggleFoot(); } const it = M.items && M.items.find(q => q); F.x = it ? it[0] : M.T.x; F.z = it ? it[1] : M.T.z; F.v = 0; } else { if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } S.x = M.T.x; S.z = M.T.z; S.v = 0; } T.tick(1); } return !!(g.M && test(g.M)); },
      // rides straight on at v m/s for at most `secs` seconds, until `until` says stop
      flee: (v, secs, until) => { let t = 0; while (t < secs && !until()) { S.x += Math.sin(S.a) * v / 20; S.z += Math.cos(S.a) * v / 20; S.v = v; T.tick(1); t += 1 / 20; } S.v = 0; return t; } }; }); };
await load();
out.push(...await p.evaluate(() => {
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, X = g.X, $ = id => document.getElementById(id), { ok, tick, said, btn, card, upto, flee } = T;
  try {
  $('go').click(); T.go(); tick(10); G.money = 300;
  // ---------- the scooter that follows, in the first chapter ----------
  g.start('k1_ardoise'); const at = upto(M => M.st.chase === 'gang'), i0 = g.M && g.M.i, n0 = g.M && g.M.steps.length, p0 = { fx: F.x, fz: F.z, sx: S.x, sz: S.z, foot: F.on }, cp = JSON.stringify(G.cp);
  ok('« L’ardoise » : its fourth step is a scooter to shake off, and the save has that step', at && i0 >= 2 && G.cp && G.cp.id === 'k1_ardoise' && G.cp.i === i0, 'step ' + (i0 + 1) + ' of ' + n0 + ': ' + (g.M && g.M.st.text));
  ok('the objective says how: 70 m ahead, or thirty seconds without being caught', /sème-les : \d+\/70 m · ou tiens \d+ s/.test($('objD').textContent), $('objD').textContent);
  // caught: standing still on foot until the grace runs out
  let n = 0; while (g.M && n++ < 20 * 40) tick(1);
  ok('caught: the mission stops on a card that names the step and why', !g.M && g.modal && g.modal.kind === 'failed' && /étape 4 sur 8/.test(card()) && /Rattrapé par les Scootards/.test(card()) && /Reprendre à cette étape/.test(document.querySelector('#modalC .mbtn.go').textContent) && !btn(/Passer cette étape/), card().slice(0, 150));
  ok('while the card is up, the save still holds the step and where it began', G.cp && G.cp.i === i0 && JSON.stringify(JSON.parse(localStorage.getItem('cp2-save2')).cp) === cp);
  F.x += 40; S.x += 60; T.go(); tick(2);
  ok('« Reprendre à cette étape » : the same step again, not the first one', g.M && g.M.def.id === 'k1_ardoise' && g.M.i === i0 && g.M.st.chase === 'gang' && !g.modal, 'step ' + (g.M && g.M.i + 1));
  ok('the player and the bike are back where the step began', F.on === p0.foot && Math.hypot(F.x - p0.fx, F.z - p0.fz) < 1.5 && Math.hypot(S.x - p0.sx, S.z - p0.sz) < 1.5, 'walker ' + Math.hypot(F.x - p0.fx, F.z - p0.fz).toFixed(1) + ' m, bike ' + Math.hypot(S.x - p0.sx, S.z - p0.sz).toFixed(1) + ' m from there');
  ok('the scooter starts behind again, slower than the first time', g.M.ease === 1 && g.M.npc && Math.hypot(g.M.npc.x - F.x, g.M.npc.z - F.z) > 12, 'ease ' + g.M.ease);
  // a second failure: a way round
  n = 0; while (g.M && n++ < 20 * 40) tick(1); ok('a second failure offers to skip the step, and says they will be slower', g.modal && g.modal.kind === 'failed' && !!btn(/Passer cette étape/) && /moins vite/.test(card()), card().slice(0, 120));
  btn(/Passer cette étape/).click(); tick(2); ok('« Passer cette étape » : the mission goes on with the next one, the gold medal is gone', g.M && g.M.i === i0 + 1 && g.M.crashes >= 2, 'step ' + (g.M && g.M.i + 1) + ', counted as ' + (g.M && g.M.crashes) + ' falls');
  // leaving it
  g.M && g.fail('test'); tick(3); ok('giving up for good shows no card and clears the checkpoint', !g.M && !g.modal && !G.cp);
  // ---------- how the chase itself goes ----------
  g.start('k1_ardoise'); upto(M => M.st.chase === 'gang'); if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } const i1 = g.M.i; S.a = Math.PI / 2; tick(2);
  const t1 = flee(13, 40, () => !g.M || g.M.i !== i1); ok('kept at a distance for thirty seconds, the gang gives up', g.M && g.M.i === i1 + 1 && Math.abs(t1 - 30) < 1.5 && /lâchent l’affaire/.test(said()), t1.toFixed(1) + ' s · ' + said().slice(0, 70)); g.fail('test'); tick(3);
  g.start('k1_ardoise'); upto(M => M.st.chase === 'gang'); if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } const i2 = g.M.i; S.a = Math.PI / 2; tick(2);
  const t2 = flee(28, 40, () => !g.M || g.M.i !== i2); ok('at 100 km/h they are 70 m behind in a few seconds: lost', g.M && g.M.i === i2 + 1 && t2 < 9, t2.toFixed(1) + ' s'); g.fail('test'); tick(3);
  // their speed, try after try
  const speedOf = () => { const q = g.M.npc, x = q.x, z = q.z; S.a = Math.PI / 2; flee(26, 3, () => !g.M); const q1 = g.M.npc, d = Math.hypot(q1.x - x, q1.z - z); return d / 3; };
  g.start('k1_ardoise'); upto(M => M.st.chase === 'gang'); if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } tick(40); const e0 = g.M.ease, v0 = speedOf(); g.fail('test'); tick(3);
  ok('a scooter of the gang rides at about 45 km/h, slower with each failure at that step (never below three quarters)', e0 === 2 && v0 * 3.6 > 28 && v0 * 3.6 < 46, 'after two failures: ' + (v0 * 3.6).toFixed(0) + ' km/h');
  // a step lost on the clock comes back too
  g.start('pervenche'); upto(M => M.limit > 0); const i3 = g.M.i; n = 0; while (g.M && n++ < 20 * 400) { if (g.modal && g.modal.kind !== 'failed') T.go(); tick(1); }
  ok('a step lost on the clock is offered again the same way', !g.M && g.modal && g.modal.kind === 'failed' && /Reprendre à cette étape/.test(card()), card().slice(0, 100)); T.go(); tick(2); ok('…with its clock at zero', g.M && g.M.i === i3 && g.M.stepT < 1 && g.M.limit > 0); g.fail('test'); tick(3);
  // ---------- the patrol, in free roaming ----------
  S.x = 0; S.z = -300; S.a = Math.PI / 2; S.v = 0; tick(5); X.roam.calm(); flee(14, 8, () => false); G.money = 500; g.drive.wanted = 120; X.roam.addHeat(3); tick(20); const had = !!X.roam.patrol;
  const t3 = flee(30, 20, () => !X.roam.patrol); ok('70 m ahead of the patrol for a moment is enough: lost, and the alert for a stolen vehicle is lifted', had && !X.roam.patrol && t3 < 8 && g.drive.wanted === 0 && G.money === 500 && /Semé : 70 mètres/.test(said()), t3.toFixed(1) + ' s · ' + said().slice(0, 70));
  X.roam.addHeat(3); flee(14, 15, () => !!X.roam.patrol); ok('and no other patrol comes for a good while', !X.roam.patrol);
  // back in the scooter step, on foot, for the reload below
  X.roam.calm(); g.start('k1_ardoise'); upto(M => M.st.chase === 'gang'); n = 0; while (g.M && n++ < 20 * 40) tick(1); T.keep = { card: g.modal && g.modal.kind, i: G.cp && G.cp.i, at: G.at };
  } catch (e) { T.out.push('FAIL exception ' + (e.stack || e).slice(0, 700)); }
  return T.out.splice(0).concat([JSON.stringify(T.keep || {})]);
}));
const keep = JSON.parse(out.pop());
// ---------- the page closed while the card « Mission ratée » is up ----------
await load();
out.push(...await p.evaluate(k => {
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, { ok, tick } = T; try {
  const res = g.resume; document.getElementById('go').click(); tick(40); if (g.modal && g.modal.kind !== 'failed') T.go(); tick(20);
  ok('closed on the card « Mission ratée » and opened again: « Continuer » names the mission and its step', k.card === 'failed' && res && /ardoise/i.test(res.mission) && res.step === k.i + 1, JSON.stringify(res));
  ok('and the game takes the mission up again at that step, where it began', g.M && g.M.def.id === 'k1_ardoise' && g.M.i === k.i && g.M.st.chase === 'gang' && Math.hypot(S.x - k.at.x, S.z - k.at.z) < 1.5, g.M ? 'step ' + (g.M.i + 1) : 'no mission');
  } catch (e) { T.out.push('FAIL exception ' + (e.stack || e).slice(0, 700)); }
  return T.out.splice(0);
}, keep));
for (const l of out) console.log(l); for (const e of errs) console.log('FAIL page error: ' + e);
const bad = out.some(l => l.startsWith('FAIL')) || errs.length; console.log(bad ? 'retry: FAILED' : 'retry: ok (' + out.length + ' checks)');
await b.close(); srv.kill(); process.exit(bad ? 1 : 0);
