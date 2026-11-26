import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8781'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1120, height: 630 } }), logs = [];
p.on('pageerror', e => logs.push('PAGEERROR: ' + String(e.stack || e).slice(0, 600)));
await p.goto('http://127.0.0.1:8781/index.html?gl&q=fine'); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
const views = process.argv.slice(2).map(v => v.split(',').map(Number));
await p.evaluate(() => { const c = __cp2; c.renderer.setAnimationLoop(null); document.getElementById('intro').hidden = true; });
let i = 0; for (const [x, y, z, tx, ty, tz] of views) { await p.evaluate(([x, y, z, tx, ty, tz]) => { const c = __cp2; c.frame(performance.now()); c.camera.position.set(x, y, z); c.camera.lookAt(tx, ty, tz); c.camera.updateMatrixWorld(); c.pipe.render(); }, [x, y, z, tx, ty, tz]); await p.waitForTimeout(900); await p.evaluate(([x, y, z, tx, ty, tz]) => { const c = __cp2; c.camera.position.set(x, y, z); c.camera.lookAt(tx, ty, tz); c.camera.updateMatrixWorld(); c.pipe.render(); }, [x, y, z, tx, ty, tz]); await p.screenshot({ path: `/tmp/arc-${i++}.png` }); }
console.log(logs.join('\n') || 'ok'); await b.close(); srv.kill();
