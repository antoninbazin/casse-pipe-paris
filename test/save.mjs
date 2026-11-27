// The automatic save: a pseudo is chosen, the game is written at every step of a mission, when a mission ends and while roaming,
// and « Continuer » after a reload puts the player back at the same place, in the same mission, at the same step. The career can be started over.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8794'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 900, height: 500 } }), p = await ctx.newPage(), out = [], errs = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : ''));
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 500)));
// every launch of the game: the page is loaded, the loop is stopped, helpers are installed
const load = async () => { await p.goto('http://127.0.0.1:8794/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
  await p.evaluate(() => { const c = __cp2, g = c.game, S = c.ride, F = g.foot; c.renderer.setAnimationLoop(null); g.ui.instant = true;
    window.T = { go: () => { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); }, tick: (n = 1, dt = 1 / 20) => { for (let i = 0; i < n; i++) { c.traffic.update(dt, { x: g.me.x, z: g.me.z, fx: 0, fz: 0 }, S, F.on ? F : null); g.tick(dt, document.getElementById('intro').hidden ? 'chase' : 'intro'); } },
      // plays the mission in hand up to a step (answers the cards, puts the player on each target)
      skip: upto => { let n = 0; while (g.M && g.M.i < upto && n++ < 4000) { const M = g.M; if (g.modal) { if (g.modal.right) g.modal.right(); else if (g.modal.hit) g.modal.hit(true); else T.go(); } else if (M.st.foot) { if (!F.on) { S.v = 0; g.toggleFoot(); } const it = M.items && M.items.find(q => q); F.x = it ? it[0] : M.T.x; F.z = it ? it[1] : M.T.z; F.v = 0; } else { if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } S.x = M.T.x; S.z = M.T.z; S.v = 0; } T.tick(1); } },
      saved: () => JSON.parse(localStorage.getItem('cp2-save2') || 'null'), txt: id => document.getElementById(id).textContent }; }); };
const ev = (fn, a) => p.evaluate(fn, a);

// ---- 1. a new game: the pseudo is asked on the first card ----
await load();
ok('a first launch offers a new game', await ev(() => T.txt('go') === 'Nouvelle partie' && document.getElementById('bNew').hidden && T.saved() === null));
await ev(() => document.getElementById('go').click());
ok('the first card asks for a pseudo and says the game saves itself', await ev(() => !!document.getElementById('pseudo') && /s’enregistre toute seule/.test(T.txt('modalC'))), await ev(() => T.txt('modalC').slice(0, 60)));
await p.fill('#pseudo', 'Anto'); await ev(() => T.go());
ok('the pseudo typed is the name of the game', await ev(() => { const s = T.saved(); return !__cp2.game.modal && s && s.name === 'Anto' && s.named === 1 && __cp2.game.G.name === 'Anto'; }), await ev(() => JSON.stringify({ n: T.saved().name, named: T.saved().named })));
// ---- 2. roaming: the place is written every few seconds ----
const roam = await ev(() => { const c = __cp2, S = c.ride, P = c.nav.places.ternes; S.x = P.x; S.z = P.z; S.a = P.a || 0; S.v = 0; T.tick(20 * 10); const s = T.saved(); return { x: P.x, z: P.z, at: s.at, d: s.at ? Math.hypot(s.at.x - P.x, s.at.z - P.z) : -1, street: c.world.street(P.x, P.z) }; });
ok('roaming: the save holds where the bike is, within seconds', roam.at && roam.d < 3 && roam.at.f === null, JSON.stringify(roam.at) + ' · ' + roam.street);
await load();
ok('after a reload the title says whose game it is and where it resumes', await ev(() => T.txt('go') === 'Continuer' && /Partie de Anto/.test(T.txt('sav')) && /tu reprends en balade/.test(T.txt('sav')) && !document.getElementById('bNew').hidden && T.txt('bNew') === 'Recommencer la carrière'), await ev(() => T.txt('sav')));
ok('…and the bike already stands there, behind the title', await ev(([x, z]) => Math.hypot(__cp2.ride.x - x, __cp2.ride.z - z) < 3, [roam.x, roam.z]) && (roam.street ? await ev(s => T.txt('sav').includes(s), roam.street) : true), roam.street);
await ev(() => { document.getElementById('go').click(); T.tick(20); });
ok('« Continuer » starts there, with no card in the way', await ev(([x, z]) => !__cp2.game.modal && !__cp2.game.M && Math.hypot(__cp2.game.me.x - x, __cp2.game.me.z - z) < 3 && !document.getElementById('hud').hidden, [roam.x, roam.z]));
// ---- 3. a mission: every step is a checkpoint ----
const m1 = await ev(() => { const g = __cp2.game, S = __cp2.ride, P = __cp2.nav.places.ternes; g.start('k1_ardoise'); T.skip(2); const M = g.M, cp = T.saved().cp, at = T.saved().at, here = { x: g.me.x, z: g.me.z };
  const shown = document.getElementById('saved').classList.contains('on'); S.x = P.x; S.z = P.z; S.v = 0; T.tick(20 * 12); const s2 = T.saved();       /* twelve seconds somewhere else: the checkpoint must not move */
  return { i: M && M.i, key: M && M.key, flags: M && Object.keys(M.flags), cp, at, here, shown, still: s2.cp && s2.cp.i === cp.i && s2.at.x === at.x && s2.at.z === at.z, text: M && M.st.text, steps: M && M.steps.length, money: g.G.money }; });
ok('a mission step writes a checkpoint: mission, step, answers given', m1.cp && m1.cp.id === 'k1_ardoise' && m1.cp.i === m1.i && m1.i === 2 && m1.cp.key === m1.key && Object.keys(m1.cp.flags).length > 0, JSON.stringify(m1.cp));
ok('…with the place where the step began, and the « Partie enregistrée » label', m1.at && Math.hypot(m1.at.x - m1.here.x, m1.at.z - m1.here.z) < 4 && m1.shown, JSON.stringify(m1.at));
ok('riding on does not move the checkpoint', m1.still === true);
await load();
ok('the title announces the mission and its step', await ev(() => /tu reprends la mission « L’ardoise » à l’étape 3/.test(T.txt('sav'))), await ev(() => T.txt('sav').slice(-90)));
const r1 = await ev(() => { const g = __cp2.game; document.getElementById('go').click(); T.tick(30); const M = g.M; return { id: M && M.def.id, i: M && M.i, key: M && M.key, flags: M && Object.keys(M.flags), text: M && M.st.text, x: g.me.x, z: g.me.z, foot: g.foot.on, obj: T.txt('objT'), cr: M && M.crashes, t: M && Math.round(g.X.clock() - M.t0), mark: !!M && __cp2.game.missions.goal.visible, npc: g.X.npcs.length }; });
ok('« Continuer » resumes the same mission at the same step', r1.id === 'k1_ardoise' && r1.i === 2 && r1.key === m1.key && r1.text === m1.text, 'step ' + (r1.i + 1) + ' · ' + r1.text);
ok('…with the same answers, at the place of the checkpoint, the step set up again', JSON.stringify(r1.flags) === JSON.stringify(m1.flags) && Math.hypot(r1.x - m1.at.x, r1.z - m1.at.z) < 4 && r1.npc > 0 && r1.mark && r1.obj.includes(m1.text.slice(0, 12)), JSON.stringify({ flags: r1.flags, d: Math.hypot(r1.x - m1.at.x, r1.z - m1.at.z).toFixed(1), obj: r1.obj }));
ok('…and the time already spent still counts', r1.t >= m1.cp.t && r1.t < m1.cp.t + 5, r1.t + ' s for ' + m1.cp.t + ' s saved');
// a mission given up or failed: no checkpoint left
const ab = await ev(() => { const g = __cp2.game, had = !!T.saved().cp; g.fail('Abandon.'); T.tick(3); return { had, cp: T.saved().cp, M: !!g.M }; });
ok('a mission given up leaves no checkpoint', ab.had && ab.cp === null && !ab.M, JSON.stringify(ab));
// a step that begins on foot: the rider comes back on foot, beside his bike
const m2 = await ev(() => { const g = __cp2.game; g.start('c1_cles'); T.skip(2); const M = g.M, s = T.saved(); return { i: M && M.i, foot: g.foot.on, st: M && M.st.text, at: s.at, cp: s.cp }; });
ok('a step that begins on foot saves the rider on foot', m2.i === 2 && m2.foot && m2.at && Array.isArray(m2.at.f) && m2.cp.i === 2, JSON.stringify(m2.at) + ' · ' + m2.st);
await load();
const r2 = await ev(() => { const g = __cp2.game; document.getElementById('go').click(); T.tick(30); const M = g.M; return { i: M && M.i, foot: g.foot.on, fx: g.foot.x, fz: g.foot.z, bx: __cp2.ride.x, bz: __cp2.ride.z, rider: __cp2.bike.rider.visible, obj: T.txt('objT') }; });
ok('…and « Continuer » puts him back on foot beside the bike, in the same step', r2.i === 2 && r2.foot && !r2.rider && Math.hypot(r2.fx - m2.at.f[0], r2.fz - m2.at.f[1]) < 0.5 && Math.hypot(r2.bx - m2.at.x, r2.bz - m2.at.z) < 0.5 && /Remonte sur ta moto/.test(r2.obj), JSON.stringify(r2));
// ---- 4. the end of the mission clears the checkpoint and keeps the result ----
const fin = await ev(() => { const g = __cp2.game; T.skip(99); const res = g.modal && g.modal.kind; T.go(); T.go(); T.tick(5); const s = T.saved(); return { res, done: s.done.c1_cles, cp: s.cp, money: s.money, xp: s.xp, at: s.at, M: !!g.M }; });
ok('the mission won is saved at once, and the checkpoint is gone', fin.res === 'result' && fin.done === 1 && fin.cp === null && fin.money > 80 && !fin.M, JSON.stringify({ done: fin.done, cp: fin.cp, money: fin.money }));
await load();
ok('after a reload: mission done, money as it was, back to roaming where the mission ended', await ev(f => { const G = __cp2.game.G; return G.done.c1_cles === 1 && G.money === f.money && G.xp >= f.xp && /1 mission\(s\) réussie\(s\)/.test(T.txt('sav')) && /tu reprends en balade/.test(T.txt('sav')) && Math.hypot(__cp2.ride.x - f.at.x, __cp2.ride.z - f.at.z) < 1; }, fin), await ev(f => JSON.stringify({ money: [__cp2.game.G.money, f.money], xp: [__cp2.game.G.xp, f.xp], d: Math.hypot(__cp2.ride.x - f.at.x, __cp2.ride.z - f.at.z).toFixed(1), at: f.at, r: [__cp2.ride.x, __cp2.ride.z] }) + T.txt('sav').slice(-60), fin));
await ev(() => { document.getElementById('go').click(); T.tick(10); });
// a time trial is not resumed half-way (the clock would make no sense)
const tr = await ev(() => { const g = __cp2.game, id = g.missions.trials[0].id; g.start(id); T.tick(5); const cp = T.saved().cp, on = !!g.M; g.fail('stop'); return { cp, on }; });
ok('a time trial writes no checkpoint', tr.on && tr.cp === null, JSON.stringify(tr));
// a step done at the wheel of a lent vehicle: back in it, the bike beside, the same stops
const van = await ev(() => { const g = __cp2.game, F = g.foot; if (F.on) { F.x = __cp2.ride.x + 1; F.z = __cp2.ride.z; g.toggleFoot(); } const P = __cp2.nav.places.courcelles; Object.assign(__cp2.ride, { x: P.x, z: P.z, a: P.a || 0, v: 0 }); T.tick(3); g.start('act:demenage:0'); T.tick(3); T.skip(1); const M = g.M, s = T.saved(); return { i: M && M.i, to: M && M.st.to, veh: M && M.st.veh, job: !!(g.drive.cur && g.drive.cur.job), cp: s.cp, at: s.at, here: [__cp2.ride.x, __cp2.ride.z], steps: M && M.steps.map(q => q.to).join() }; });
ok('a step in a lent van is a checkpoint too, saved where the van stands', van.i === 1 && van.veh === 'van' && van.job && van.cp && van.cp.id === 'act:demenage:0' && van.cp.i === 1 && Math.hypot(van.at.x - van.here[0], van.at.z - van.here[1]) < 2 && van.at.f === null, JSON.stringify(van.cp) + ' · stops ' + van.steps);
await load();
const van2 = await ev(() => { const g = __cp2.game; document.getElementById('go').click(); T.tick(30); const M = g.M, d = g.drive; return { i: M && M.i, to: M && M.st.to, job: !!(d.cur && d.cur.job), kind: d.cur && d.cur.kind, steps: M && M.steps.map(q => q.to).join(), bike: d.pose ? Math.hypot(d.pose.x - __cp2.ride.x, d.pose.z - __cp2.ride.z) : -1, need: M && M.needVeh, obj: T.txt('objT') }; });
ok('« Continuer » puts him back at the wheel, his bike beside the van, the same stops ahead', van2.i === 1 && van2.job && van2.kind === 'van' && van2.steps === van.steps && van2.to === van.to && van2.bike > 0 && van2.bike < 8, JSON.stringify(van2));
await ev(() => { __cp2.game.fail('stop'); T.tick(5); });
// ---- 5. on foot while roaming, and a save that points into a wall ----
const ft = await ev(() => { const g = __cp2.game, S = __cp2.ride, F = g.foot; S.v = 0; if (!F.on) g.toggleFoot(); F.a += 1.2; __cp2.ride.in.thr = 1; T.tick(20 * 3); __cp2.ride.in.thr = 0; T.tick(20 * 9); const s = T.saved(); return { f: s.at.f, fx: F.x, fz: F.z, bx: S.x, bz: S.z, at: s.at }; });
ok('walking away from the bike is saved too', ft.f && Math.hypot(ft.f[0] - ft.fx, ft.f[1] - ft.fz) < 6.5 && Math.hypot(ft.at.x - ft.bx, ft.at.z - ft.bz) < 0.5, JSON.stringify(ft.at));
// (the save is spoilt as the next page opens: leaving this one writes a good save again)
await p.addInitScript(() => { if (sessionStorage.getItem('spoilt')) return; sessionStorage.setItem('spoilt', '1'); const s = JSON.parse(localStorage.getItem('cp2-save2')); s.at = { x: 99999, z: 5, a: 0, f: null }; s.cp = { id: 'nope', key: 'x', i: 2, flags: {} }; localStorage.setItem('cp2-save2', JSON.stringify(s)); });
await load();
ok('(the save read at this launch points outside the map, to a mission that does not exist)', await ev(() => /en balade\.$/.test(T.txt('sav'))), await ev(() => T.txt('sav').slice(-60)));
ok('a save that points nowhere is not followed: the bike starts from the Arc, no mission is invented', await ev(() => { document.getElementById('go').click(); T.tick(30); const g = __cp2.game; return !g.M && !__cp2.world.hit(__cp2.ride.x, __cp2.ride.z, 0.4) && Math.hypot(__cp2.ride.x, __cp2.ride.z) < 400 && T.saved().cp === null; }), await ev(() => Math.round(__cp2.ride.x) + ',' + Math.round(__cp2.ride.z)));
// ---- 6. starting the career over: from the Career card, and from the title ----
const rs = await ev(() => { const g = __cp2.game, G = g.G; g.career(); const b = [...document.querySelectorAll('#modalC .mbtn')].find(q => /Recommencer la carrière/.test(q.textContent)); if (!b) return { no: 1 }; b.click(); const ask = T.txt('modalC'); const kept = G.done.c1_cles; T.go(); const stay = kept === 1 && G.done.c1_cles === kept && !g.modal;      /* « Non » is the main button */
  g.career(); [...document.querySelectorAll('#modalC .mbtn')].find(q => /Recommencer la carrière/.test(q.textContent)).click(); [...document.querySelectorAll('#modalC .mbtn')].find(q => /^Oui/.test(q.textContent)).click();
  const card = g.modal && g.modal.kind, inp = document.getElementById('pseudo'); return { ask: /repartent de zéro/.test(ask), stay, card, pre: inp && inp.value, done: Object.keys(G.done).length, money: G.money, debt: G.debt, chap: G.chap, name: G.name, x: Math.round(__cp2.ride.x), z: Math.round(__cp2.ride.z), saved: T.saved().done }; });
ok('the Career card asks before starting over, and « Non » keeps the game', rs.ask && rs.stay, JSON.stringify({ ask: rs.ask, stay: rs.stay }));
ok('« Oui » starts the career again: nothing done, 80 €, the whole slate, the pseudo kept and offered again', rs.card === 'story' && rs.pre === 'Anto' && rs.done === 0 && rs.money === 80 && rs.debt === 12000 && rs.chap === 0 && rs.name === 'Anto' && Object.keys(rs.saved).length === 0, JSON.stringify(rs));
await ev(() => { T.go(); T.tick(5); __cp2.game.start('c1_qg'); T.skip(99); T.go(); T.go(); T.tick(3); });
await load();
// two quick taps on the title button used to wipe the career: it now asks on a card whose default is « non », and what it wipes is kept aside
const rt = await ev(() => { const g = __cp2.game, b = document.getElementById('bNew'), had = g.G.done.c1_qg; b.click(); const card = g.modal && g.modal.kind, txt = document.getElementById('modalC').textContent; b.click(); const still = g.G.done.c1_qg, def = document.querySelector('#modalC .mbtn.go').textContent; T.go(); const kept = g.G.done.c1_qg, closed = !g.modal;
  b.click(); [...document.querySelectorAll('#modalC .mbtn')].find(q => /Oui, recommencer/.test(q.textContent)).click(); return { had, card, ask: /Recommencer depuis le début/.test(txt), still, def, kept, closed, done: Object.keys(g.G.done).length, after: g.modal && g.modal.kind, intro: document.getElementById('intro').hidden, bak: !!localStorage.getItem('cp2-save2.bak') }; });
ok('the title screen asks before starting over: two taps on the button wipe nothing, « non » is the default', rt.had === 1 && rt.card === 'career' && rt.ask && rt.still === 1 && /Non, je garde/.test(rt.def) && rt.kept === 1 && rt.closed, JSON.stringify(rt));
ok('« oui » starts over, and the career wiped is kept aside', rt.done === 0 && rt.after === 'story' && rt.intro && rt.bak, JSON.stringify(rt));
await load();
const rb = await ev(() => { const b = document.getElementById('bBack'); return { shown: !b.hidden, text: b.textContent, done: Object.keys(__cp2.game.G.done).length }; });
ok('back on the title screen: « Récupérer la partie effacée » says what it holds', rb.shown && /Récupérer la partie effacée \(chapitre 1, 1 mission\)/.test(rb.text) && rb.done === 0, JSON.stringify(rb));
await Promise.all([p.waitForNavigation({ timeout: 60000 }).catch(() => {}), ev(() => { document.getElementById('bBack').click(); })]); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
const rc = await p.evaluate(() => ({ done: __cp2.game.G.done.c1_qg, back: document.getElementById('bBack').hidden, go: document.getElementById('go').textContent, bak: localStorage.getItem('cp2-save2.bak') }));
ok('one tap brings the wiped career back', rc.done === 1 && rc.back && rc.go === 'Continuer' && rc.bak === null, JSON.stringify(rc));
console.log(out.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill();
