import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8780'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
await p.goto('http://127.0.0.1:8780/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
console.log(await p.evaluate(() => { const c = __cp2, P = c.nav.places; return Object.keys(P).map(k => k + '=' + P[k].name.replace('Avenue', 'Av.').replace('Rue', 'R.') + '(' + Math.round(P[k].x) + ',' + Math.round(P[k].z) + ')').join(' | ') + ' || spare ' + c.nav.spare.length + ' || start ' + Math.round(c.ride.x) + ',' + Math.round(c.ride.z); }));
await b.close(); srv.kill();
