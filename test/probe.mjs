import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8768'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1120, height: 630 } });
p.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 300)));
await p.goto('http://127.0.0.1:8768/index.html?gl'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
const out = await p.evaluate(async () => { const c = __cp2; c.renderer.setAnimationLoop(null); document.getElementById('go').click(); c.setView('ride'); c.ride.x = -30; c.ride.z = 140; c.ride.a = 3.6; const res = [], names = [];
  c.scene.children.forEach((o, i) => names.push(i + ':' + o.type + (o.children ? '[' + o.children.map(k => k.material ? (k.isInstancedMesh ? 'I' : 'M') + k.geometry.attributes.position.count : '?').join(',') + ']' : '')));
  return names; });
console.log(out.join('\n'));
for (const hide of process.argv.slice(2)) { await p.evaluate(h => { const c = __cp2; c.scene.children.forEach((o, i) => { o.visible = true; if (o.children) o.children.forEach(k => k.visible = true); }); const [i, j] = h.split('.').map(Number); if (j >= 0) c.scene.children[i].children[j].visible = false; else if (i >= 0) c.scene.children[i].visible = false; c.frame(performance.now()); }, hide); await p.waitForTimeout(2500); await p.screenshot({ path: `/tmp/probe-${hide.replace('.', '_')}.png`, clip: { x: 0, y: 0, width: 420, height: 380 } }); console.log('shot', hide); }
await b.close(); srv.kill();
