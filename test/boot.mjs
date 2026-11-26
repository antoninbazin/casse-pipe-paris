// boot time and scene size: node test/boot.mjs [query]
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8785'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 500 } }), logs = [];
p.on('console', m => { if (/^\[t\]|error/i.test(m.text())) logs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => logs.push('PAGEERROR ' + String(e.stack || e).slice(0, 500)));
const t0 = Date.now(); await p.goto('http://127.0.0.1:8785/index.html?gl&q=fast' + (process.argv[2] || '')); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 240000 });
console.log('boot', Date.now() - t0, 'ms'); console.log(await p.evaluate(() => { if (!window.__cp2) return document.getElementById('load').textContent; const c = __cp2; let meshes = 0, tris = 0, vis = 0; c.scene.traverse(o => { if (o.isMesh) { meshes++; const g = o.geometry, n = g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0; tris += n / 3 * (o.isInstancedMesh ? o.count : 1); } }); return JSON.stringify({ meshes, tris: Math.round(tris), heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) + ' MB' : '?' }); }));
console.log(logs.join('\n')); await b.close(); srv.kill();
