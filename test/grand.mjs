// the ten long jobs of the large map (content/grand.js): on offer from chapter 2, each played to the end by the scripted player
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
import { BOT } from './bot.mjs';
const srv = spawn('node', ['test/serve.mjs', 'public', '8811'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 500 } }), errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600))); if (process.env.TRACE) p.on('console', m => { if (/^#/.test(m.text())) console.log(m.text().slice(0, 200)); }); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('http://127.0.0.1:8811/index.html?gl&q=fine'); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
await p.evaluate(BOT);
const r = await p.evaluate(() => {
  if (!window.__cp2) return ['FAIL boot: ' + document.getElementById('load').textContent];
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, X = g.X, PL = c.nav.places, $ = id => document.getElementById(id), out = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')); c.renderer.setAnimationLoop(null); g.ui.instant = true;
  const B = __bot(), { play, go, tick } = B, GR = g.GRAND, d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  try {
  $('go').click(); go();
  ok('nothing of the long jobs in chapter 1', g.offers.every(o => !o.def.grand), g.offers.map(o => o.def.id).join(' '));
  G.chap = 1; G.money = 500; g.refresh(); const off = g.offers.filter(o => o.def.grand);
  ok('ten long jobs on offer from chapter 2, each at its own place', GR.length === 10 && off.length === 10 && off.every(o => o.kind === 6 && PL[o.def.at] && d2(o.p, PL[o.def.at]) < 1), off.map(o => o.def.id).join(' '));
  ok('their halos are spread over the large map', new Set(off.map(o => o.def.at)).size === 10 && off.filter(o => Math.hypot(o.p.x, o.p.z) > 672).length >= 5 && Math.min(...off.flatMap((a, i) => off.slice(i + 1).map(q => d2(a.p, q.p)))) > 150, off.map(o => Math.round(Math.hypot(o.p.x, o.p.z))).join(' ') + ' m from the Étoile');
  // how long each is: steps, places crossed, distance from step to step
  const shape = GR.map(m => { const st = m.build(G), to = st.filter(s => s.to).map(s => s.to); let len = 0; for (let i = 1; i < to.length; i++) len += d2(PL[to[i - 1]], PL[to[i]]); return { id: m.id, n: st.length, places: new Set(to).size, len, bad: to.filter(k => !PL[k]) }; });
  ok('each has eight steps or more and crosses several quarters', shape.every(s => s.n >= 8 && s.places >= 4 && s.len > 1500 && !s.bad.length), shape.map(s => s.n + ' steps/' + (s.len / 1000).toFixed(1) + ' km').join(', '));
  ok('each says who gives it, what it pays and how it ends', GR.every(m => g.X.WHO[m.from] && m.reward >= 650 && m.brief.length > 80 && m.win.length > 40 && m.title), GR.map(m => m.reward).join(' '));
  // the job without the bike: off the bike at once, no vehicle, the metro and the taxi allowed
  { g.start('g6_metro'); let n = 0; while (g.M && g.M.st.scene && n++ < 200) { if (g.modal) { if (g.modal.right) g.modal.right(); else go(); } tick(); } for (let i = 0; i < 4; i++) tick();
    ok('« Sans la moto » puts the rider on foot as soon as it starts', g.M && g.M.def.id === 'g6_metro' && F.on && g.M.st.foot, 'step ' + (g.M && g.M.i) + ', on foot ' + F.on);
    F.x = S.x + 1; F.z = S.z; g.toggleFoot(); tick(); ok('and getting back on the bike is refused', F.on, $('sub').textContent || $('toasts').textContent);
    const from = X.moves.stations.find(s => s.id === 'ternes'), to = X.moves.stations.find(s => s.id === 'concorde'), m0 = G.money; F.x = from.x; F.z = from.z; tick(); const went = X.moves.go(from, to); tick();
    ok('the metro is open during a step on foot: Ternes → Concorde for 2 €', went && G.money === m0 - 2 && Math.hypot(F.x - to.x, F.z - to.z) < 3 && g.M && g.M.def.id === 'g6_metro', 'paid ' + (m0 - G.money) + ' €, ' + Math.round(d2(F, PL.concorde)) + ' m from the step target');
    ok('every hop of that job has a station near its target', ['ternesPl', 'concorde', 'madeleine', 'trocaPl', 'monceau'].every(k => X.moves.stations.some(s => d2(s, PL[k]) < 260)), ['ternesPl', 'concorde', 'madeleine', 'trocaPl', 'monceau'].map(k => Math.round(Math.min(...X.moves.stations.map(s => d2(s, PL[k]))))).join(' ') + ' m');
    g.fail('test'); if (g.modal) go(); F.x = S.x + 1; F.z = S.z; g.toggleFoot(); ok('once it is dropped the bike can be ridden again', !F.on); }
  // a riding step: no metro, no taxi
  { g.start('g1_ponts'); let n = 0; while (g.M && g.M.st.scene && n++ < 200) { if (g.modal) { if (g.modal.right) g.modal.right(); else go(); } tick(); } const m0 = G.money, s = X.moves.stations[0], t = X.moves.stations[5];
    const a = X.moves.go(s, t), bb = X.moves.taxi(PL.concorde.x, PL.concorde.z); ok('no metro and no taxi during a riding step', g.M && !g.M.st.foot && a === false && bb === false && G.money === m0 && !F.on, 'step: ' + (g.M && g.M.st.text)); g.fail('test'); if (g.modal) go(); }
  // ---- the ten, played to the end ----
  const res = {}, pay = {}, steps = {}; let xp0 = G.xp;
  for (const m of GR) { const m0 = G.money; g.style.bank(); const m1 = G.money; const v = play(m.id, { ms: 90000 }); res[m.id] = v; pay[m.id] = G.money - m1; if (v !== 'won' && g.M) g.fail('test'); let n = 0; while (g.modal && n++ < 6) go(); if (F.sit) g.toggleFoot(); if (g.drive.cur) g.toggleFoot(); if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } for (let i = 0; i < 10; i++) tick(); if (g.roam.calm) g.roam.calm(); }
  const lost = GR.filter(m => res[m.id] !== 'won');
  ok('the ten long jobs are won by the scripted player', !lost.length, lost.length ? lost.map(m => m.id + ': ' + res[m.id]).join(' | ') : GR.map(m => m.id).join(' '));
  ok('every step on foot is reachable from the road', !B.unreach.length, B.unreach.join(' | ') || 'checked by flood fill');
  ok('they pay what they say (and more for style)', GR.every(m => pay[m.id] >= m.reward), GR.map(m => pay[m.id]).join(' '));
  ok('mechanics met along the way', ['pax', 'search', 'timed', 'pass', 'maxv', 'veh', 'fragile', 'door', 'tail', 'shadow', 'runner', 'chase', 'honk', 'lead', 'hidden', 'race', 'stunt', 'flash', 'foot', 'canvass', 'quiet', 'carry', 'collect', 'fight', 'result'].filter(k => !B.kinds.has(k)).length === 0, ['pax', 'search', 'timed', 'pass', 'maxv', 'veh', 'fragile', 'door', 'tail', 'shadow', 'runner', 'chase', 'honk', 'lead', 'hidden', 'race', 'stunt', 'flash', 'foot', 'canvass', 'quiet', 'carry', 'collect', 'fight', 'result'].filter(k => !B.kinds.has(k)).join(' ') || [...B.kinds].join(' '));
  g.refresh(); ok('done, they leave the map; rank and medals are kept', g.offers.every(o => !o.def.grand) && GR.every(m => G.done[m.id] === 1 && G.medal[m.id]) && G.xp > xp0 + 800, 'xp +' + (G.xp - xp0) + ', medals ' + GR.map(m => G.medal[m.id]).join(''));
  g.career(); const rows = [...document.querySelectorAll('#modalC .mbtn')].map(q => q.textContent); ok('the career screen lists them for a replay', GR.every(m => rows.some(t => t.includes(m.title))), rows.filter(t => GR.some(m => t.includes(m.title))).length + ' rows'); go();
  for (let i = 0; i < 4; i++) X.phone.tick(4); ok('trophy « Grand voyageur »', !!(G.tro && G.tro.grand), Object.keys(G.tro || {}).join(' '));
  } catch (e) { out.push('FAIL exception ' + (e.stack || e).slice(0, 700)); }
  return out;
});
for (const l of r) console.log(l); for (const e of errs) console.log('FAIL page error: ' + e);
console.log(r.some(l => l.startsWith('FAIL')) || errs.length ? 'grand: FAILED' : 'grand: ok (' + r.length + ' checks)');
await b.close(); srv.kill(); process.exit(r.some(l => l.startsWith('FAIL')) || errs.length ? 1 : 0);
