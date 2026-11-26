// every motorcycle model, from the side and three-quarter: node test/models.mjs <outPrefix> [models] [views]
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const out = process.argv[2] || '/tmp/model', want = (process.argv[3] || '').split(',').filter(Boolean), views = (process.argv[4] || 'side,front').split(',');
const srv = spawn('node', ['test/serve.mjs', 'public', '8777'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 900, height: 560 }, deviceScaleFactor: 1 }), p = await ctx.newPage();
p.on('pageerror', e => console.log('PAGEERROR', String(e.stack || e).slice(0, 700)));
await p.goto('http://127.0.0.1:8777/index.html?gl&q=fine'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
await p.evaluate(() => { const c = __cp2, g = c.game; c.renderer.setAnimationLoop(null); g.ui.instant = true; document.getElementById('go').click(); for (let i = 0; i < 4; i++) { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); } c.setView('chase'); const S = c.ride; S.v = 0; for (let i = 0; i < 40; i++) { c.traffic.update(1 / 30, { x: S.x, z: S.z, fx: Math.sin(S.a), fz: Math.cos(S.a) }, S, null); g.tick(1 / 30, 'chase'); } for (let i = 0; i < 30; i++) c.stream.update(S.x, S.z, false); c.frame(performance.now()); document.getElementById('hud').style.display = 'none'; });
const models = await p.evaluate(() => Object.keys(__cp2.bike.MODELS || {}));
for (const mdl of (want.length ? want : models)) for (const v of views) {
  const info = await p.evaluate(([mdl, v]) => { const c = __cp2, S = c.ride, [name, extra] = mdl.split('+'); c.bike.set(Object.assign({ model: name }, extra ? JSON.parse(decodeURIComponent(extra)) : {})); c.bike.update(S, 0.016); c.bike.group.updateMatrixWorld(true);
    const a = v === 'side' ? S.a + Math.PI / 2 : v === 'left' ? S.a - Math.PI / 2 : v === 'rear' ? S.a + Math.PI - 0.55 : v === 'top' ? S.a : S.a + 0.62, d = v === 'top' ? 0.01 : 3.0, h = v === 'side' || v === 'left' ? 0.95 : v === 'top' ? 3.6 : 1.3;
    c.camera.fov = 38; c.camera.updateProjectionMatrix(); c.camera.position.set(S.x + Math.sin(a) * d, h, S.z + Math.cos(a) * d); c.camera.lookAt(S.x, 0.72, S.z); c.camera.updateMatrixWorld(); c.pipe.render(); return c.bike.tris; }, [mdl, v]);
  await p.waitForTimeout(700); await p.evaluate(() => __cp2.pipe.render()); await p.waitForTimeout(400); await p.screenshot({ path: `${out}-${mdl.split('+')[0]}-${v}.png` }); console.log('shot', mdl.split('+')[0], v, 'tris', info); }
await b.close(); srv.kill();
