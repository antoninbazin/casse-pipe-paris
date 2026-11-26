// the synthesised sound is rendered off-line and measured: every effect and every music loop must be audible and must not clip
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8790'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 400, height: 300 } }), errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 500)));
await p.goto('http://127.0.0.1:8790/audio-test.html'); await p.waitForFunction(() => window.__done, null, { timeout: 120000 });
console.log((await p.evaluate(() => window.__out)).join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no page errors'); await b.close(); srv.kill();
