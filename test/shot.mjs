// usage: node test/shot.mjs <gl|gpu> <outPrefix> [views...]
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const mode = process.argv[2] || 'gl', out = process.argv[3] || '/tmp/cp2', views = process.argv.slice(4);
const srv = spawn('node', ['test/serve.mjs', 'public', '8765'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const args = mode === 'gpu' ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
const b = await chromium.launch({ args }), p = await b.newPage({ viewport: { width: +process.env.W || 1120, height: +process.env.H || 630 } }), logs = [];
p.on('console', m => { const t = m.text(); if (!/GPU stall|Automatic fallback/.test(t)) logs.push(m.type() + ': ' + t.slice(0, 400)); }); p.on('pageerror', e => logs.push('PAGEERROR: ' + String(e.stack || e).slice(0, 900)));
try {
  await p.goto('http://127.0.0.1:8765/index.html' + (mode === 'gl' ? '?gl&q=fine' : '?q=fine'));
  await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
  const info = await p.evaluate(() => window.__cp2 ? { gpu: __cp2.gpu, badge: document.getElementById('badge').textContent, tris: __cp2.renderer.info.render.triangles, calls: __cp2.renderer.info.render.drawCalls, start: [__cp2.ride.x, __cp2.ride.z, __cp2.ride.a] } : { fail: document.getElementById('load').textContent });
  console.log(JSON.stringify(info));
  if (!info.fail) for (const v of views.length ? views : ['intro']) {
    await p.evaluate(v => { const c = __cp2, [kind, ...a] = v.split(':'), n = a.map(Number); c.renderer.setAnimationLoop(null);
      if (kind === 'intro') { c.orbit = n[0] || 0.9; }
      else if (kind === 'drone') { document.getElementById('go').click(); c.setView('drone'); c.orbit = n[0] || 0.9; }
      else { document.getElementById('go').click(); c.setView(kind === 'chase' ? 'chase' : 'ride'); if (a.length >= 3) { c.ride.x = n[0]; c.ride.z = n[1]; c.ride.a = n[2]; } c.ride.v = n[3] || 0; c.ride.lean = n[4] || 0; }
      { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); }
      const f = kind === 'ride' || kind === 'chase' ? { x: c.ride.x, z: c.ride.z, fx: Math.sin(c.ride.a), fz: Math.cos(c.ride.a) } : { x: 0, z: 0, fx: 0, fz: 0 }; for (let i = 0; i < 900; i++) c.traffic.update(1 / 30, f, kind === 'intro' ? null : c.ride);
      c.frame(performance.now()); c.frame(performance.now() + 1); }, v);
    await p.waitForTimeout(1500); await p.evaluate(() => __cp2.frame(performance.now())); await p.waitForTimeout(800);
    await p.screenshot({ path: `${out}-${v.replace(/[:.,-]/g, '_')}.png` }); console.log('shot', v);
  }
} catch (e) { console.log('ERR', String(e).slice(0, 500)); }
console.log(logs.slice(0, 25).join('\n')); await b.close(); srv.kill();
