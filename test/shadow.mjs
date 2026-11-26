import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8770'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 800, height: 450 } });
p.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 300)));
await p.goto('http://127.0.0.1:8770/index.html?gl'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
const r = await p.evaluate(async () => { const c = __cp2, S = c.ride; c.renderer.setAnimationLoop(null); document.getElementById('go').click(); c.setView('chase');
  const grab = () => { c.frame(performance.now()); const s = document.getElementById('c'), k = document.createElement('canvas'); k.width = s.width; k.height = s.height; const g = k.getContext('2d'); g.drawImage(s, 0, 0); return g.getImageData(0, 0, k.width, k.height).data; };
  const out = [];
  for (const [x, z, a] of [[-62, 28, 0.4], [150, 68, -2.02], [-150, -60, 1.2]]) { S.x = x; S.z = z; S.a = a; S.v = 0; c.setView('chase'); grab(); await new Promise(r => setTimeout(r, 300));
    const A = grab(); c.bike.group.traverse(o => { if (o.isMesh) { o.userData.cs = o.castShadow; o.castShadow = false; } }); grab(); await new Promise(r => setTimeout(r, 300)); const B = grab(); c.bike.group.traverse(o => { if (o.isMesh) o.castShadow = o.userData.cs; });
    let n = 0, sum = 0; for (let i = 0; i < A.length; i += 4) { const d = (B[i] + B[i + 1] + B[i + 2]) - (A[i] + A[i + 1] + A[i + 2]); if (d > 24) { n++; sum += d; } } out.push(`at ${x},${z}: ${n} pixels darker with the bike's shadow on (mean ${(n ? sum / n / 3 : 0).toFixed(0)} levels)`); }
  return out; });
console.log(r.join('\n')); await b.close(); srv.kill();
