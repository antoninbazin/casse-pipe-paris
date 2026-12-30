// The bikes: choosing one in « Pilote & moto », the dealer and its collector pieces, paying for finishes and accessories, the garages
// of the map, and the twenty rare machines parked in the streets (taken on foot, kept after twenty seconds, seized when caught).
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const PORT = 8815, srv = spawn('node', ['test/serve.mjs', 'public', '' + PORT], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 900, height: 500 } }), p = await ctx.newPage(), out = [], errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
const load = async () => { await p.goto('http://127.0.0.1:' + PORT + '/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
  await p.evaluate(() => { const c = __cp2, g = c.game, S = c.ride, F = g.foot; c.renderer.setAnimationLoop(null); g.ui.instant = true;
    window.T = { out: [], ok: (n, v, x) => T.out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')), go: () => { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); },
      tick: (n = 1, dt = 1 / 20) => { for (let i = 0; i < n; i++) { c.traffic.update(dt, { x: g.me.x, z: g.me.z, fx: 0, fz: 0 }, S, F.on ? F : null); g.tick(dt, 'chase'); } },
      chips: () => [...document.querySelectorAll('#ctx .chip')].map(q => q.textContent).join(' | '), said: () => document.getElementById('sub').textContent + ' ' + document.getElementById('toasts').textContent,
      btn: re => [...document.querySelectorAll('#modalC .mbtn')].find(q => re.test(q.textContent) && !q.hidden), chip: re => [...document.querySelectorAll('#modalC .chips button, #modalC .chip, #modalC button')].find(q => re.test(q.textContent)) }; }); };
await load();
out.push(...await p.evaluate(() => {
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, X = g.X, W = c.world, PL = c.nav.places, R = g.roam, RA = X.rares, $ = id => document.getElementById(id), { ok, tick, chips, said, btn, chip } = T, d2 = (a, q) => Math.hypot(a.x - q.x, a.z - q.z), txt = () => $('modalC').textContent;
  try {
  $('go').click(); T.go(); tick(10); G.money = 20000;
  // ---------- the catalogue ----------
  g.studio('moto'); btn(/Acheter une autre moto/).click(); const heads = [...document.querySelectorAll('#modalC h2')].map(q => q.textContent.replace(/ ✓.*| · en vitrine/, '')), all = $('modalC').innerHTML;
  ok('« Pilote & moto » leads to the dealer: 18 bikes for sale, 6 of them under « Pièces de collection »', g.modal.kind === 'dealer' && heads.length === 19 && /Pièces de collection/.test(txt()) && ['Le Bourdon 58', 'La Café Racer 69', 'Le Bobber', 'Le Scrambler', 'La Dirt 45', 'La Longue Nuit'].every(n => heads.includes(n)) && all.indexOf('Pièces de collection') > all.indexOf('La Sportive') && all.indexOf('Pièces de collection') < all.indexOf('Le Bourdon 58'), heads.slice(1).join(', '));
  ok('the machines of the streets are not for sale', RA.list.every(r => !heads.includes(r.b.name)));
  const names = RA.list.map(r => r.b.name).concat(heads.slice(1)), BRAND = /bmw|honda|yamaha|kawasaki|suzuki|ducati|triumph|harley|vespa|ktm|piaggio|peugeot|aprilia|guzzi|enfield|indian|agusta|husqvarna|norton|lambretta|solex|mbk|kymco|sym\b/i;
  ok('38 bikes, each with a name of its own and no make', names.length === 38 && new Set(names).size === 38 && !names.some(n => BRAND.test(n)) && !BRAND.test(txt()) && RA.list.every(r => !BRAND.test(r.b.text + r.b.where)), names.length + ' names');
  // every model builds
  const built = []; for (const id of ['retro', 'cafe', 'bobber', 'scrambler', 'endurance'].concat(RA.list.map(r => r.id))) { try { c.bike.set(X.custom.spec(id)); let n = 0; c.bike.group.traverse(o => { if (o.isMesh) n++; }); built.push(n >= 3 && c.bike.tris > 5000 ? '' : id + ' has ' + n + ' meshes, ' + Math.round(c.bike.tris) + ' triangles');          /* (since phase 14 the whole machine is one mesh, plus the screen, the dash and the plate) */ } catch (e) { built.push(id + ': ' + e.message); } } X.custom.apply();
  ok('the five collector models and the twenty liveries all build', built.every(q => !q), built.filter(Boolean).join(' | ') || '25 built');
  const liv = RA.list.map(r => { const s = X.custom.spec(r.id); return s.model + '/' + s.paint + '/' + s.paint2 + '/' + s.finish; }); ok('no two street machines look the same', new Set(liv).size === 20, new Set(RA.list.map(r => r.b.model)).size + ' models used');
  // buying a collector piece
  const cafe = [...document.querySelectorAll('#modalC .mbtn')].filter(q => /^Acheter · /.test(q.textContent)); const m0 = G.money; btn(/^Acheter · 6[\s  ]?800 €/).click();
  ok('a collector piece is bought with money and becomes the bike ridden', cafe.length === 11 && G.money === m0 - 6800 && G.bikes.includes('cafe') && G.bike === 'cafe' && c.bike.kind === 'cafe' || (G.bikes.includes('cafe') && G.bike === 'cafe' && G.money === m0 - 6800), 'paid ' + (m0 - G.money) + ' €, riding ' + G.bike);
  G.money = 100; const before = G.bikes.length; btn(/^Acheter · 12[\s  ]?500 €/).click(); ok('not without the money', G.bikes.length === before && G.money === 100 && /Il vous manque/.test(said()), said().slice(0, 70)); G.money = 20000;
  btn(/Retour au comptoir|Fermer/).click();
  // ---------- changing bike in « Pilote & moto » ----------
  ok('back in the studio: « Ta moto · 2 au garage »', g.modal.kind === 'studio' && /Ta moto · 2 au garage/.test(txt()) && document.querySelector('#modalC h2').textContent === 'La Café Racer 69', document.querySelector('#modalC h2').textContent);
  const top0 = S.own.top; chip(/^La Routière$/).click();
  ok('picking another one there changes the bike ridden, its look and its handling', G.bike === 'gt' && document.querySelector('#modalC h2').textContent === 'La Routière' && S.own.top !== top0 && X.custom.model() === 'gt', 'top ' + (top0 * 3.6).toFixed(0) + ' → ' + (S.own.top * 3.6).toFixed(0) + ' km/h');
  chip(/^La Café Racer 69$/).click(); ok('and back', G.bike === 'cafe' && X.custom.model() === 'cafe');
  // paying for a finish and an accessory
  const m1 = G.money; chip(/^Chromé · 300 €$/).click(); const m2 = G.money; chip(/^Brillant$/).click(); chip(/^Chromé$/).click();
  ok('a finish is paid once, then owned', m1 - m2 === 300 && G.money === m2 && X.custom.spec().finish === 'metal', 'paid ' + (m1 - m2) + ' €');
  const row = [...document.querySelectorAll('#modalC h2')].find(q => /^Pare-carters · 90 €$/.test(q.textContent));
  const avec = row && (() => { let n = row.nextElementSibling; while (n && !n.querySelector) n = n.nextElementSibling; return n && [...n.querySelectorAll('button')].find(q => q.textContent === 'Avec'); })(); if (avec) avec.click();
  ok('an accessory too, for this bike only', !!avec && G.money === m2 - 90 && X.custom.spec('cafe').parts.crash === 1 && !X.custom.of('gt').own.includes('crash') && [...document.querySelectorAll('#modalC h2')].some(q => q.textContent === 'Pare-carters'), 'paid ' + (m2 - G.money) + ' €');
  g.modal.x(); ok('closing the studio keeps it all', !g.modal && G.bike === 'cafe');
  // ---------- garages and bike shops ----------
  const shops = R.shops, gar = shops.filter(s => s.kind === 'garage');
  ok('six garages and bike shops on the map, Lélé’s among them', gar.length === 6 && ['garage', 'dealer', 'garage2', 'garage3', 'garage4', 'garage5'].every(id => gar.some(s => s.id === id)) && gar.some(s => s.name === 'Garage de Lélé'), gar.map(s => s.name).join(', '));
  ok('their doors open on a pavement, clear of the walls', gar.every(s => !W.hit(s.door.x, s.door.z, 0.35) && W.kerb(s.door.x, s.door.z) > 0.02), gar.filter(s => W.hit(s.door.x, s.door.z, 0.35) || !(W.kerb(s.door.x, s.door.z) > 0.02)).map(s => s.id).join(' ') || 'all six');
  ok('four of them are far from the Étoile', gar.filter(s => Math.hypot(s.door.x, s.door.z) > 700).length >= 4, gar.map(s => Math.round(Math.hypot(s.door.x, s.door.z))).join(' ') + ' m');
  ok('each sells paint, finishes and accessories', gar.every(s => s.menu.some(it => it.open === 'paint')), gar.map(s => s.menu.length).join(' '));
  const g2 = R.shopOf('garage2'); S.x = g2.door.x; S.z = g2.door.z; S.v = 0; tick(3); if (!F.on) g.toggleFoot(); F.x = g2.door.x; F.z = g2.door.z; F.v = 0; tick(3); const ch = chips(); g.action(); tick(3);
  ok('walking into one', F.inside === 'garage2' && /Entrer/.test(ch), ch);
  g.action(); tick(2); const menu = [...document.querySelectorAll('#modalC .mbtn')].map(q => q.textContent);
  ok('its counter: repair, workshop, colours and accessories, the catalogue, the player’s bikes', menu.length >= 6 && menu.some(t => /Réparer/.test(t)) && menu.some(t => /Couleurs, finitions, accessoires/.test(t)) && menu.some(t => /catalogue|motos en vente|Acheter une moto/i.test(t)) && menu.some(t => /Changer de moto/.test(t)), menu.join(' / '));
  btn(/Couleurs, finitions, accessoires/).click(); ok('« Couleurs, finitions, accessoires » opens the studio, with the way back to the counter', g.modal.kind === 'studio' && !!btn(/Retour au comptoir/)); btn(/Retour au comptoir/).click();
  btn(/catalogue|motos en vente|Acheter une moto/i).click(); ok('the catalogue sells the collector pieces there too', g.modal.kind === 'dealer' && /Pièces de collection/.test(txt())); btn(/Retour au comptoir/).click(); if (g.modal) g.close(); R.leave(); tick(3);
  // ---------- the rare machines in the streets ----------
  const L = RA.list, FARS = L.filter(r => Math.hypot(r.x, r.z) > 672).length;
  ok('twenty rare machines parked on pavements, clear of the walls', L.length === 20 && L.every(r => W.kerb(r.x, r.z) > 0.02 && !W.hit(r.x, r.z, 0.9)), L.length + ' placed');
  ok('each near its address, all apart, most of them far from the Étoile', L.every(r => Math.hypot(r.x - r.b.street[0], r.z - r.b.street[1]) < 175) && Math.min(...L.flatMap((a, i) => L.slice(i + 1).map(q => d2(a, q)))) > 60 && FARS >= 14, 'nearest pair ' + Math.round(Math.min(...L.flatMap((a, i) => L.slice(i + 1).map(q => d2(a, q))))) + ' m, ' + FARS + ' beyond the first quarter');
  const r1 = L[0], kids = () => c.scene.children.length; S.x = r1.x + 30; S.z = r1.z; S.v = 0; if (F.on) { F.x = S.x + 1; F.z = S.z; g.toggleFoot(); } tick(15); const k1 = kids();
  ok('one is drawn when the player comes near', !!r1.mesh && r1.mesh.group.parent === c.scene && Math.abs(r1.mesh.group.position.x - r1.x) < 0.01, L.filter(r => r.mesh).length + ' drawn');
  S.x = r1.x + 30; tick(3); ok('in the saddle, nothing is offered', !RA.offer() && !/Voler «/.test(chips()));
  g.toggleFoot(); F.x = r1.x + 1.6; F.z = r1.z + 0.6; F.v = 0; tick(3); ok('on foot beside it: « Voler … »', new RegExp('Voler « ' + r1.b.name + ' »').test(chips()), chips());
  g.start('c1_qg'); tick(2); const inM = RA.offer(); g.fail('test'); if (g.modal) T.go(); tick(2); ok('not during a mission', !inM && !!RA.offer());
  const prev = G.bike, xp0 = G.xp, nb = G.bikes.length; g.action(); tick(2);
  ok('taking it: the player rides it away, the alarm brings a patrol', !F.on && G.bike === r1.id && G.bikes.length === nb + 1 && d2(S, r1) < 0.5 && RA.hot && RA.hot.id === r1.id && R.heat >= 2 && !r1.mesh && X.custom.model() === r1.b.model && /vingt secondes/.test(said()), said().slice(0, 110));
  ok('it wears its own colours', X.custom.spec().paint === r1.b.look.paint && X.custom.spec().finish === r1.b.look.finish, '#' + X.custom.spec().paint.toString(16));
  const flee = (secs, until) => { let t = 0; while (t < secs && !until()) { S.x += Math.sin(S.a) * 14 / 20; S.z += Math.cos(S.a) * 14 / 20; S.v = 14; tick(1); t += 1 / 20; } S.v = 0; return t; };
  S.a = Math.PI / 2; let t = flee(4, () => !!R.patrol); const came = !!R.patrol, o = $('objT').textContent + ($('objT').textContent ? '' : ''); t = flee(30, () => !RA.hot);
  ok('twenty seconds without a catch and it is the player’s for good', came && !RA.hot && !R.patrol && G.bikes.includes(r1.id) && G.rare[r1.id] === 1 && G.xp >= xp0 + 40 && /est à toi \(1\/20 motos rares\)/.test(said()) && RA.count() === 1 && RA.left().length === 19, t.toFixed(1) + ' s · ' + said().slice(0, 90));
  tick(20); ok('it no longer stands in its street', !r1.mesh && !RA.left().includes(r1));
  // caught with the second
  const r2 = L[1]; S.x = r2.x - 110; S.z = r2.z + 3; S.a = Math.PI / 2; S.v = 0; tick(15); flee(7, () => false);          /* (he rides up to it: the patrol follows that trail) */ tick(5); g.toggleFoot(); F.x = r2.x + 1.6; F.z = r2.z + 0.6; F.v = 0; tick(3); const m3 = G.money, dbg = 'foot ' + F.on + ', chips ' + chips() + ', hot ' + !!RA.hot + ', patrol ' + !!R.patrol + ', modal ' + (g.modal && g.modal.kind); g.action(); tick(2); const took = G.bike === r2.id; let n = 0; S.v = 0; while ((RA.hot || R.patrol) && n++ < 20 * 40) tick(1);
  ok('caught at a standstill with another: 150 € fine, the machine goes back to its street, the player to his own bike', took && !G.bikes.includes(r2.id) && !G.rare[r2.id] && G.bike === r1.id && G.money === m3 - 150 && RA.left().includes(r2) && /Interpellé/.test($('alert').textContent) && /fourrière/.test($('alert').textContent), 'after ' + (n / 20).toFixed(1) + ' s, ' + (m3 - G.money) + ' € · ' + $('alert').textContent.slice(0, 110) + (took ? '' : ' · ' + dbg)); tick(30);
  ok('and can be taken again later', !!r2.mesh || (tick(20), !!r2.mesh));
  // where the owned ones show
  g.studio('moto'); ok('the stolen machine is among « Ta moto » in « Pilote & moto »', /Ta moto · 3 au garage/.test(txt()) && !!chip(new RegExp('^' + r1.b.name + '$'))); const pc = X.custom.spec(r1.id).paint; X.custom.of(r1.id).paint = 0x123456; ok('it can be repainted like any other', X.custom.spec(r1.id).paint === 0x123456 && pc !== 0x123456); delete X.custom.of(r1.id).paint; g.modal.x();
  X.phone.open('map'); ok('the phone’s map shows the stations and the rare machines left', /métro/i.test(txt()) && /motos? rares?/i.test(txt()) && /1\/20|19/.test(txt()), txt().replace(/\s+/g, ' ').slice(-260)); g.close();
  // trophies
  for (const r of L.slice(2, 6)) { G.bikes.push(r.id); G.rare[r.id] = 1; } for (let i = 0; i < 6; i++) X.phone.tick(4);
  ok('trophies « Emprunteur » and « Pièce de musée »', !!(G.tro.rares5 && G.tro.collector) && !G.tro.rares20, Object.keys(G.tro).join(' '));
  // far away, the meshes are let go
  const far = L.filter(r => !G.bikes.includes(r.id)); S.x = 0; S.z = 0; tick(15); const near0 = far.filter(r => r.mesh).length; S.x = -2000; S.z = -2000; tick(15); S.x = 2000; S.z = 2000; tick(15); S.x = 0; S.z = 0; tick(15);
  ok('machines far away are not kept in memory', far.filter(r => r.mesh).length === near0 && far.filter(r => r.mesh).every(r => Math.hypot(r.x, r.z) < 345), far.filter(r => r.mesh).length + ' drawn at the Étoile');
  X.save(); T.keep = { bikes: G.bikes.slice().sort().join(' '), bike: G.bike, money: G.money };
  } catch (e) { T.out.push('FAIL exception ' + (e.stack || e).slice(0, 700)); }
  return T.out.splice(0).concat([JSON.stringify(T.keep || {})]);
}));
const keep = JSON.parse(out.pop());
await load();
out.push(...await p.evaluate(k => {
  const c = __cp2, g = c.game, G = g.G, X = g.X, { ok, tick } = T; try {
  document.getElementById('go').click(); tick(20); if (g.modal) T.go(); tick(5);
  ok('after a reload: the same bikes, the same one ridden, the finish and the accessory paid', G.bikes.slice().sort().join(' ') === k.bikes && G.bike === k.bike && X.custom.owns('fin:metal') && X.custom.of('cafe').own.includes('crash') && X.custom.spec('cafe').finish === 'metal', G.bikes.join(' '));
  ok('the machines owned are no longer in the streets', X.rares.left().length === 20 - X.rares.count() && X.rares.count() === 5 && X.rares.left().every(r => !G.bikes.includes(r.id)), X.rares.left().length + ' left');
  } catch (e) { T.out.push('FAIL exception ' + (e.stack || e).slice(0, 700)); }
  return T.out.splice(0);
}, keep));
for (const l of out) console.log(l); for (const e of errs) console.log('FAIL page error: ' + e);
const bad = out.some(l => l.startsWith('FAIL')) || errs.length; console.log(bad ? 'garage: FAILED' : 'garage: ok (' + out.length + ' checks)');
await b.close(); srv.kill(); process.exit(bad ? 1 : 0);
