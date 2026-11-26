import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8777'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 500 } });
await p.goto('http://127.0.0.1:8777/index.html?gl&q=fine'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
console.log(await p.evaluate(() => { const c = __cp2, P = c.nav.places, L = (a, b) => Math.round(c.nav.route(P[a].x, P[a].z, P[b].x, P[b].z).len); const o = {}; for (const [a, b] of [['javel', 'opera'], ['javel', 'pN'], ['javel', 'chatelet'], ['javel', 'batignolles'], ['pW', 'peage'], ['pW', 'oberkampf'], ['pW', 'bastille'], ['pW', 'montparnasse'], ['etoile', 'bastille'], ['etoile', 'pW'], ['etoile', 'chatelet']]) o[a + '>' + b] = L(a, b); return JSON.stringify(o); }));
await b.close(); srv.kill();
