import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process'; import fs from 'fs';
const srv = spawn('node', ['test/serve.mjs', 'public', '8767'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }), logs = [];
p.on('console', m => logs.push(m.type() + ': ' + m.text().slice(0, 700))); p.on('pageerror', e => logs.push('PAGEERROR: ' + String(e.stack || e).slice(0, 900)));
try {
  await p.goto('http://127.0.0.1:8767/index.html'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
  const code = process.argv[2];
  const r = await p.evaluate(async code => {
    const c = __cp2; c.renderer.setAnimationLoop(null); c.setView('ride');
    const grab = () => { const s = document.getElementById('c'), k = document.createElement('canvas'); k.width = s.width; k.height = s.height; const g = k.getContext('2d'); g.drawImage(s, 0, 0); const d = g.getImageData(0, 0, k.width, k.height).data; let m = [0, 0, 0], n = 0; for (let i = 0; i < d.length; i += 4 * 53) { m[0] += d[i]; m[1] += d[i + 1]; m[2] += d[i + 2]; n++; } return m.map(v => Math.round(v / n)).join(','); };
    const res = {}; const T = await import('./app.js').catch(e => null);
    await new Function('c', 'grab', 'res', 'return (async()=>{' + code + '})()')(c, grab, res); return res;
  }, code);
  console.log(JSON.stringify(r));
} catch (e) { console.log('ERR', String(e).slice(0, 800)); }
console.log(logs.filter(l => !/GPU stall/.test(l)).slice(0, 20).join('\n')); await b.close(); srv.kill();
