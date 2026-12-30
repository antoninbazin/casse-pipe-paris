// the large map (Batignolles to the Eiffel Tower, Neuilly and the Bois to the Concorde): node test/bigmap.mjs
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const port = 8760, srv = spawn('node', ['test/serve.mjs', 'public', '' + port], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc'] }), ctx = await b.newContext({ viewport: { width: 800, height: 450 } }), p = await ctx.newPage(), errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 400))); p.on('console', m => { if (m.type() === 'error' || /places without/.test(m.text())) errs.push(m.text().slice(0, 300)); });
const t0 = Date.now(); await p.goto('http://127.0.0.1:' + port + '/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 }); const boot = Date.now() - t0;
const first = await p.evaluate(async boot => {
  const c = __cp2, g = c.game, X = g.X, G = g.G, S = c.ride, W = c.world, D = c.D, nav = c.nav, P = nav.places, out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')); c.renderer.setAnimationLoop(null); g.ui.instant = true;
  document.getElementById('go').click(); for (let i = 0; i < 4; i++) { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); } c.setView('chase');
  const tick = (n = 1) => { for (let i = 0; i < n; i++) { c.traffic.update(1 / 30, { x: g.me.x, z: g.me.z, fx: Math.sin(g.me.a), fz: Math.cos(g.me.a) }, S, null); g.tick(1 / 30, 'chase'); } };
  const go = (x, z, a) => { const n = nav.nodes[nav.nearest(x, z)]; Object.assign(S, { x: n[0], z: n[1], v: 0 }); if (a !== undefined) S.a = S.dir = a; tick(3); }, frames = n => { let T = performance.now() + (window.__T = (window.__T || 0) + 9000); for (let i = 0; i < n; i++) c.frame(T += 250); };
  const run = (sec, inp) => { Object.assign(S.in, { thr: 0, brk: 0, steer: 0 }, inp); for (let i = 0; i < sec * 60; i++) S.step(1 / 60); Object.assign(S.in, { thr: 0, brk: 0, steer: 0 }); };
  // ---- the data ----
  ok('the map is the large one', D.R >= 2000, 'half side ' + D.R + ' m, ' + D.b.length + ' buildings, ' + D.r.length + ' streets'); ok('it loads in reasonable time', boot < 45000, (boot / 1000).toFixed(1) + ' s to the first frame (software rendering)');
  ok('it holds the Seine', (D.w || []).filter(w => w.d).length >= 5, (D.w || []).length + ' pieces of water, ' + (D.w || []).filter(w => w.d).length + ' of river');
  ok('every named place found its street', nav.missing.length === 0, nav.missing.join(', ') || 'none missing'); ok('the story stays in the first quarter', ['qg', 'boutique', 'ternes', 'maillot', 'georgeV', 'fochW', 'champsE', 'hoche'].every(k => nav.core(P[k].x, P[k].z)));
  ok('the player starts where he used to', /Champs/.test(W.street(S.x, S.z)) && nav.core(S.x, S.z), W.street(S.x, S.z));
  // ---- the GPS crosses the river on a bridge ----
  const far = ['concorde', 'madeleine', 'tourEiffel', 'bouvard', 'orsay', 'passy', 'lannes', 'neuilly', 'levallois', 'legendre', 'rome', 'trocaPl'];
  const routes = far.map(k => [k, nav.route(P.qg.x, P.qg.z, P[k].x, P[k].z)]), bad = routes.filter(q => !(q[1].len > 800 && q[1].len < 4200)); ok('the GPS reaches the far places', !bad.length, routes.map(q => q[0] + ' ' + (q[1].len / 1000).toFixed(1) + ' km').join(', '));
  { const R = nav.route(P.qg.x, P.qg.z, P.tourEiffel.x, P.tourEiffel.z).pts; let hit = 0, n = 0; for (let i = 1; i < R.length; i++) { const L = Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]), m = Math.max(1, Math.ceil(L / 3)); for (let j = 0; j <= m; j++) { n++; if (W.hit(R[i - 1][0] + (R[i][0] - R[i - 1][0]) * j / m, R[i - 1][1] + (R[i][1] - R[i - 1][1]) * j / m, 0.3)) hit++; } } ok('the way to the tower crosses the Seine on a bridge, never through water or walls', hit <= 2, hit + ' blocked points out of ' + n); }
  // ---- water is an obstacle ----
  { const w = D.w.filter(q => q.d).sort((a, b) => b.p.length - a.p.length)[0]; let cx = 0, cz = 0; for (let i = 0; i < w.p.length; i += 2) { cx += w.p[i]; cz += w.p[i + 1]; } cx /= w.p.length / 2; cz /= w.p.length / 2; let inWater = 0, tot = 0; for (const q of D.w) if (q.d) { for (let i = 0; i < q.p.length; i += 2) { const j = (i + 2) % q.p.length, mx = (q.p[i] + q.p[j]) / 2, mz = (q.p[i + 1] + q.p[j + 1]) / 2; if (Math.max(Math.abs(mx), Math.abs(mz)) > D.R - 5) continue; tot++; } }
    // ride straight at the river from the quay at the Alma: the parapet stops the bike
    go(P.newYork.x, P.newYork.z); let best = null; for (let a = 0; a < 6.28; a += 0.1) { for (let d = 4; d < 60; d += 2) { const x = S.x + Math.sin(a) * d, z = S.z + Math.cos(a) * d; if (W.hit(x, z, 0.2) && D.w.some(q => q.d && inPoly(q.p, x, z))) { if (!best || d < best.d) best = { a, d }; break; } if (W.hit(x, z, 0.2)) break; } }
    function inPoly(p, x, z) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }
    if (best) { S.a = S.dir = best.a; const x0 = S.x, z0 = S.z; run(5, { thr: 1 }); const wet = D.w.some(q => q.d && inPoly(q.p, S.x, S.z)); ok('the Seine cannot be ridden into', !wet, 'water ' + best.d + ' m ahead, stopped after ' + Math.hypot(S.x - x0, S.z - z0).toFixed(0) + ' m'); } else ok('found the river from the quay', false, 'no water seen from avenue de New York'); S.v = 0; if (g.down) g.down = 0; tick(90); }
  // ---- bridges are streets ----
  { const br = D.r.filter(q => q.br && q.c <= 2 && /Pont/.test(q.n || '')); const names = [...new Set(br.map(q => q.n))]; let hit = 0, n = 0; for (const q of br) for (let i = 0; i + 3 < q.p.length; i += 2) { const L = Math.hypot(q.p[i + 2] - q.p[i], q.p[i + 3] - q.p[i + 1]), m = Math.max(1, Math.ceil(L / 4)); for (let j = 0; j <= m; j++) { const x = q.p[i] + (q.p[i + 2] - q.p[i]) * j / m, z = q.p[i + 1] + (q.p[i + 3] - q.p[i + 1]) * j / m; if (Math.max(Math.abs(x), Math.abs(z)) > D.R) continue; n++; if (W.hit(x, z, 0.5)) hit++; } } ok('the bridges can be ridden from end to end', names.length >= 5 && hit === 0, names.slice(0, 8).join(', ') + ' (' + hit + ' blocked points out of ' + n + ')'); }
  // ---- the tower ----
  { const T = c.skyline, t = D.w ? 1 : 0; go(-41, 1640); const n = nav.nodes[nav.nearest(-41, 1704)]; ok('one can ride under the Eiffel Tower', Math.hypot(n[0] + 41, n[1] - 1704) < 140 && !W.hit(-41, 1704, 1), 'nearest street ' + Math.hypot(n[0] + 41, n[1] - 1704).toFixed(0) + ' m from its centre, the centre is free');
    let feet = 0; for (const s of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (W.hit(-41 + s[0] * 67, 1704 + s[1] * 67, 0.5)) feet++; ok('its four feet are solid', feet === 4, feet + ' of 4'); }
  // ---- buildings and traffic follow the player ----
  const blocks = async () => { for (let i = 0; i < 400 && c.town.stands < 40; i++) { c.town.update(S.x, S.z); c.town.tick(3); await new Promise(r => setTimeout(r, 25)); } };          /* the blocks come from the workers */
  const there = async (name, x, z) => { go(x, z); tick(60); frames(16); await c.town.settle(S.x, S.z, 200); await blocks(); tick(90); const veh = c.traffic.veh.filter(v => v.on), near = veh.filter(v => Math.hypot(v.x - S.x, v.z - S.z) < 260).length, moving = veh.filter(v => Math.abs(v.v) > 1).length; return { name, loaded: c.stream.loaded, stands: c.stream.stands, near, moving, peds: c.traffic.peds.filter(q => q.on !== false && Math.hypot(q.x - S.x, q.z - S.z) < 200).length }; };
  const tour = [await there('Batignolles', 1900, -1650), await there('Passy', -1050, 1750), await there('Neuilly', -1650, -850), await there('Concorde', 1890, 890), await there('Champ-de-Mars', 250, 1890)];
  ok('buildings are built around the player wherever he is', tour.every(q => q.loaded >= 6 && q.stands >= 40), tour.map(q => q.name + ' ' + q.loaded + ' detailed, ' + q.stands + ' far').join(' · '));
  ok('there is traffic far from the Étoile', tour.every(q => q.near >= 12 && q.moving >= 6), tour.map(q => q.name + ' ' + q.near + ' vehicles near, ' + q.moving + ' moving').join(' · '));
  ok('there are passers-by far from the Étoile', tour.filter(q => q.peds >= 3).length >= 4, tour.map(q => q.name + ' ' + q.peds).join(' · '));
  // ---- memory does not grow as one travels ----
  { gc(); const h0 = performance.memory.usedJSHeapSize; for (let k = 0; k < 8; k++) { const q = k % 2 ? [-1500, 700] : [1000, -620]; go(q[0], q[1]); frames(14); await c.town.settle(S.x, S.z, 200); } gc(); const h1 = performance.memory.usedJSHeapSize; ok('crossing the map again and again does not pile up memory', h1 - h0 < 90e6, Math.round(h0 / 1048576) + ' MB -> ' + Math.round(h1 / 1048576) + ' MB after 8 crossings'); }
  // ---- places to discover ----
  { G.sights = {}; const m0 = G.money; go(1890, 890); tick(40); ok('riding up to a place discovers it', G.sights.concorde === 1 && G.money === m0 + 40, Object.keys(G.sights).join(', ') + ', +' + (G.money - m0) + ' €'); go(-41, 1640); tick(40); ok('the tower is one of them', !!G.sights.tour, Object.keys(G.sights).length + ' of ' + X.roam.sights.length); }
  // ---- the edge of the map ----
  { go(D.R - 120, 300); const n = nav.nodes[nav.nearest(D.R - 20, 300)]; Object.assign(S, { x: n[0], z: n[1] }); S.a = S.dir = Math.PI / 2; run(8, { thr: 1 }); ok('the map still has an edge one cannot pass', S.x <= W.lim + 1, 'stopped at x = ' + S.x.toFixed(0) + ' (limit ' + W.lim + ')'); S.v = 0; tick(120); }
  // ---- content that uses the large map ----
  { const T = X.missions.trials, long = T.filter(t => /t_(champs|seine|bois|paris)/.test(t.id)); ok('four long time trials are on offer', long.length === 4 && long.every(t => P[t.at]), long.map(t => t.title.replace('Chrono : ', '')).join(' · '));
    G.chap = 2; g.refresh(); const halos = X.missions.offers.filter(o => o.kind === 3 && !nav.core(o.p.x, o.p.z)); ok('their halos are out on the map', halos.length >= 3, halos.map(o => Math.round(o.p.x) + ',' + Math.round(o.p.z)).join(' · '));
    let n = 0, far = 0, ex = ''; for (let s = 1; s <= 60; s++) { const d = X.missions.defOf ? X.missions.defOf('gen:' + s) : null; if (!d) break; n++; if (d.long) { far++; const st = d.build({ rng: Math.random, pick: a => a[0] }); if (!ex) ex = d.title + ' → ' + P[st[1].to].name + ', ' + d.reward + ' €'; if (nav.core(P[st[1].to].x, P[st[1].to].z)) far = -99; } } ok('some generated jobs are long courses across town', n === 60 && far >= 8 && far <= 40, far + ' of ' + n + ' · ' + ex); }
  // ---- a long trial can be started and its first gate is far ----
  { go(P.almaPl.x, P.almaPl.z); tick(5); g.start('t_seine'); tick(5); const M = g.M; ok('the two-banks time trial starts', !!M && M.def.id === 't_seine' && M.steps.length === 4, M ? M.steps.length + ' gates, first at ' + Math.round(Math.hypot(M.T.x - S.x, M.T.z - S.z)) + ' m' : 'not started');
    if (M) { for (let i = 0; i < 4 && g.M; i++) { const T = g.M.T; go(T.x, T.z); Object.assign(S, { x: T.x, z: T.z }); tick(8); } ok('and can be finished', !g.M || g.modal, g.M ? 'still at step ' + g.M.i : 'done'); for (let i = 0; i < 3; i++) { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); } tick(5); } }
  // ---- a save taken far away brings back there ----
  { go(P.legendre.x, P.legendre.z); tick(40); X.keep(false); const at = G.at ? Math.round(G.at.x) + ',' + Math.round(G.at.z) : 'none'; ok('the autosave records a far position', !!G.at && Math.hypot(G.at.x - S.x, G.at.z - S.z) < 30, at + ' (rue Legendre, Batignolles)'); out.at = [G.at.x, G.at.z]; }
  return { out, at: G.at ? [G.at.x, G.at.z] : [0, 0] };
}, boot);
const r = first.out;
// reload: « Continuer » puts the player back in the Batignolles, with the street built around him
await p.reload(); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
r.push(await p.evaluate(at => { const c = __cp2, g = c.game, S = c.ride; c.renderer.setAnimationLoop(null); g.ui.instant = true; document.getElementById('go').click(); for (let i = 0; i < 4; i++) { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); }
  const d = Math.hypot(S.x - at[0], S.z - at[1]), loaded = c.stream.loaded; return (d < 40 && loaded >= 4 && !c.world.hit(S.x, S.z, 0.5) ? 'ok   ' : 'FAIL ') + '« Continuer » resumes in the Batignolles, buildings in place -> ' + d.toFixed(0) + ' m from the saved spot, ' + loaded + ' blocks detailed, street ' + c.world.street(S.x, S.z); }, first.at));
r.push((errs.length ? 'FAIL ' : 'ok   ') + 'no error in the console' + (errs.length ? ' -> ' + errs.slice(0, 3).join(' | ') : ''));
console.log(r.join('\n')); console.log(r.filter(l => l.startsWith('FAIL')).length ? 'SOME CHECKS FAILED' : 'all ' + r.length + ' checks passed');
await b.close(); srv.kill();
