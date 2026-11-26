import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8773'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 800, height: 450 } });
await p.goto('http://127.0.0.1:8773/index.html?gl&q=fine'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
console.log((await p.evaluate(() => { const c = __cp2; c.renderer.setAnimationLoop(null); document.getElementById('go').click(); c.setView('ride'); c.frame(performance.now()); const rows = [], by = {};
  const fr = new c.T.Frustum().setFromProjectionMatrix(new c.T.Matrix4().multiplyMatrices(c.camera.projectionMatrix, c.camera.matrixWorldInverse)); c.scene.traverse(o => { if (!o.isMesh || (o.frustumCulled && !fr.intersectsObject(o))) return; const per = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3, n = per * (o.isInstancedMesh ? o.count : 1); const m = o.material, tag = (o.isInstancedMesh ? 'I ' : 'M ') + (m.map ? 'map' : '') + (m.alphaMap ? '+alpha' : '') + (m.vertexColors ? '+vc' : '') + ' #' + (m.color ? m.color.getHexString() : '') + (o.frustumCulled ? '' : ' nocull'); by[tag] = by[tag] || { tris: 0, meshes: 0, per: 0 }; by[tag].tris += n; by[tag].meshes++; by[tag].per = Math.max(by[tag].per, per); });
  return Object.entries(by).sort((a, b) => b[1].tris - a[1].tris).slice(0, 8).map(([k, v]) => Math.round(v.tris) + ' tris  ' + v.meshes + ' meshes  max ' + Math.round(v.per) + '/inst  ' + k); })).join('\n'));
await b.close(); srv.kill();
