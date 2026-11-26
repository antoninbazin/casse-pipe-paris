// WebGPU canvases are not captured by headless screenshots: copy the frame to a 2D canvas inside the page instead.
// usage: node test/grab.mjs <gl|gpu> <outPrefix> [views...]
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process'; import fs from 'fs';
const mode = process.argv[2] || 'gpu', out = process.argv[3] || '/tmp/grab', views = process.argv.slice(4);
const srv = spawn('node', ['test/serve.mjs', 'public', '8766'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const args = mode === 'gpu' ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
const b = await chromium.launch({ args }), p = await b.newPage({ viewport: { width: +process.env.W || 1120, height: +process.env.H || 630 } }), logs = [];
p.on('console', m => { const t = m.text(); if (!/GPU stall|Automatic fallback/.test(t)) logs.push(m.type() + ': ' + t.slice(0, 500)); }); p.on('pageerror', e => logs.push('PAGEERROR: ' + String(e.stack || e).slice(0, 900)));
try {
  await p.goto('http://127.0.0.1:8766/index.html' + (mode === 'gl' ? '?gl&q=fine' : '?q=fine'));
  await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
  console.log(await p.evaluate(() => window.__cp2 ? 'backend ' + (__cp2.gpu ? 'WebGPU' : 'WebGL2') : document.getElementById('load').textContent));
  for (const v of views) {
    await p.evaluate(v => { const c = __cp2, [kind, ...a] = v.split(':'), n = a.map(Number); c.renderer.setAnimationLoop(null);
      if (kind === 'intro') c.orbit = n[0] || 0.9; else if (kind === 'foot') { const g = c.game, S = c.ride, F = g.foot, P = c.nav.places; document.getElementById('go').click(); let q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); c.setView('chase'); g.start('c1_qg'); S.x = g.M.T.x; S.z = g.M.T.z; S.a = P.qg.a; S.v = 0; for (let i = 0; i < 60 && g.M.i < 1; i++) g.tick(0.05, 'chase'); g.toggleFoot(); const T = g.M.T; F.x = T.x + Math.sin(T.a) * 4.5; F.z = T.z + Math.cos(T.a) * 4.5; F.a = T.a + Math.PI; for (let i = 0; i < 40; i++) { c.traffic.update(0.03, { x: F.x, z: F.z, fx: 0, fz: 0 }, S, F); g.tick(0.03, 'chase'); } }
      else if (kind === 'drone') { c.setView('drone'); c.orbit = n[0] || 0.9; } else { c.setView('ride'); if (a.length >= 3) { c.ride.x = n[0]; c.ride.z = n[1]; c.ride.a = n[2]; } c.ride.v = 0; c.ride.lean = n[3] || 0; }
      c.frame(performance.now()); }, v);
    await p.waitForTimeout(1200); await p.evaluate(() => __cp2.frame(performance.now())); await p.waitForTimeout(1200);
    console.log('state', JSON.stringify(await p.evaluate(() => ({ view: __cp2.view, dpr: __cp2.dpr, cw: document.getElementById('c').width, x: Math.round(__cp2.ride.x), veh: __cp2.traffic.veh.filter(v => v.on).length, intro: document.getElementById('intro').hidden }))));
    const r = await p.evaluate(async () => { const c = __cp2, T = c.T, s = document.getElementById('c'), w = s.width, h = s.height;
      c.rt = c.rt || new T.RenderTarget(w, h, { type: T.UnsignedByteType }); c.renderer.setRenderTarget(c.rt); c.frame(performance.now()); c.renderer.setRenderTarget(null);
      const px = await c.renderer.readRenderTargetPixelsAsync(c.rt, 0, 0, w, h), k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d'), id = g.createImageData(w, h), row = px.length / h;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = y * row + x * 4; id.data[i] = px[j]; id.data[i + 1] = px[j + 1]; id.data[i + 2] = px[j + 2]; id.data[i + 3] = 255; }
      g.putImageData(id, 0, 0); const d = id.data; let m = 0, mn = 255, mx = 0; for (let i = 0; i < d.length; i += 4 * 97) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; m += l; mn = Math.min(mn, l); mx = Math.max(mx, l); } return { url: k.toDataURL('image/jpeg', 0.9), mean: m / (d.length / (4 * 97)), mn, mx, w, h, row }; });
    fs.writeFileSync(`${out}-${v.replace(/[:.,-]/g, '_')}.jpg`, Buffer.from(r.url.split(',')[1], 'base64')); console.log('grab', v, r.w + 'x' + r.h, 'mean', r.mean.toFixed(1), 'min', r.mn.toFixed(0), 'max', r.mx.toFixed(0));
  }
} catch (e) { console.log('ERR', String(e).slice(0, 600)); }
console.log(logs.slice(0, 25).join('\n')); await b.close(); srv.kill();
