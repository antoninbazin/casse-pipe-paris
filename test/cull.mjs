import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8772'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 800, height: 450 } });
p.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 300)));
await p.goto('http://127.0.0.1:8772/index.html?gl&q=fine'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
console.log(JSON.stringify(await p.evaluate(() => { const c = __cp2; c.renderer.setAnimationLoop(null); document.getElementById('go').click(); const res = {};
  for (const v of ['ride', 'chase', 'drone']) { c.setView(v); c.frame(performance.now()); c.frame(performance.now() + 16);
    const fr = new c.T.Frustum().setFromProjectionMatrix(new c.T.Matrix4().multiplyMatrices(c.camera.projectionMatrix, c.camera.matrixWorldInverse)); let all = 0, vis = 0, tri = 0, triVis = 0, culledOff = 0;
    c.scene.traverse(o => { if (!o.isMesh || !o.visible) return; const n = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); all++; tri += n; if (!o.frustumCulled) culledOff++; if (!o.frustumCulled || fr.intersectsObject(o)) { vis++; triVis += n; } });
    const i = c.renderer.info.render; res[v] = { meshes: all, inView: vis, neverCulled: culledOff, sceneTris: Math.round(tri), trisInView: Math.round(triVis), reportedTris: i.triangles, reportedCalls: i.drawCalls }; }
  return res; }), null, 1));
await b.close(); srv.kill();
