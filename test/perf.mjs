// draw calls and triangles of a few typical views: node test/perf.mjs [dir]
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const dir = process.argv[2] || 'public', srv = spawn('node', ['test/serve.mjs', dir, '8776'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
for (const [W, H, touch] of [[1280, 720, false], [390, 844, true]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch }), p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERROR', String(e.stack || e).slice(0, 400)));
  await p.goto('http://127.0.0.1:8776/index.html?gl'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
  const r = await p.evaluate(() => { const c = __cp2, g = c.game, S = c.ride, out = []; c.renderer.setAnimationLoop(null); g.ui.instant = true; document.getElementById('go').click(); for (let i = 0; i < 4; i++) { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); } c.setView('chase');
    const look = (name, x, z, a) => { if (x !== undefined) Object.assign(S, { x, z, a, dir: a }); S.v = 8; for (let i = 0; i < 90; i++) { c.traffic.update(1 / 30, { x: S.x, z: S.z, fx: Math.sin(S.a), fz: Math.cos(S.a) }, S, null); g.tick(1 / 30, 'chase'); } for (let i = 0; i < 30; i++) c.stream.update(S.x, S.z, false); c.frame(performance.now()); c.frame(performance.now() + 16); const I = c.renderer.info.render; out.push(name + ': ' + I.drawCalls + ' draw calls, ' + Math.round(I.triangles / 1000) + ' k triangles'); };
    look('start'); const P = c.nav.places; look('étoile', P.pN.x, P.pN.z, P.pN.a); look('maillot', P.maillot.x, P.maillot.z, P.maillot.a); return out; });
  console.log((touch ? 'phone ' : 'desktop ') + r.join(' | ')); await ctx.close(); }
await b.close(); srv.kill();
