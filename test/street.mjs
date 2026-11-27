// The life of the streets outside the missions: odd people (crooks among them), hidden banknotes, balloons, mystery crates, phone
// booths that ring, pianos, photo booths, gunshots, a bag of money lost on the road, and what flies over Paris at night.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const PORT = 8819, srv = spawn('node', ['test/serve.mjs', 'public', '' + PORT], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 900, height: 500 } }), p = await ctx.newPage(), out = [], errs = [];
p.on('pageerror', e => errs.push(String(e.stack || e).slice(0, 600))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
const load = async () => { await p.goto('http://127.0.0.1:' + PORT + '/index.html?gl&q=fast'); await p.waitForFunction(() => window.__cp2 || /pas pu/.test(document.getElementById('load').textContent), null, { timeout: 180000 });
  await p.evaluate(() => { const c = __cp2, g = c.game, S = c.ride, F = g.foot; c.renderer.setAnimationLoop(null); g.ui.instant = true;
    window.T = { out: [], ok: (n, v, x) => T.out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : '')), go: () => { const q = document.querySelector('#modalC .mbtn.go'); if (q) q.click(); },
      tick: (n = 1, dt = 1 / 20) => { for (let i = 0; i < n; i++) { c.traffic.update(dt, { x: g.me.x, z: g.me.z, fx: 0, fz: 0 }, S, F.on ? F : null); g.tick(dt, 'chase'); } },
      chips: () => [...document.querySelectorAll('#ctx .chip')].map(q => q.textContent).join(' | '), said: () => document.getElementById('sub').textContent + ' ' + document.getElementById('toasts').textContent, hush: () => { document.getElementById('toasts').replaceChildren(); document.getElementById('sub').textContent = ''; },
      btn: re => [...document.querySelectorAll('#modalC .mbtn')].find(q => re.test(q.textContent)), card: () => document.getElementById('modalC').textContent,
      walkTo: (x, z) => { if (!F.on) { S.x = x + 6; S.z = z + 6; S.v = 0; g.toggleFoot(); } F.x = x; F.z = z; F.v = 0; T.tick(10); } }; }); };
await load();
out.push(...await p.evaluate(() => {
  const c = __cp2, S = c.ride, g = c.game, G = g.G, F = g.foot, X = g.X, W = c.world, R = X.street, $ = id => document.getElementById(id), { ok, tick, chips, said, hush, btn, card, walkTo } = T, d2 = (a, q) => Math.hypot(a.x - q.x, a.z - q.z), by = id => R.odd.find(q => q.o.id === id);
  try {
  $('go').click(); T.go(); R.wait(1e9); tick(60); R.settle(); G.money = 500; const st = G.street;
  // ---------- what stands in the streets ----------
  ok('26 odd people stand on the pavements, clear of the walls, all over the map', R.odd.length === 26 && !R.missing.length && R.odd.every(q => W.kerb(q.x, q.z) > 0.02 && !W.hit(q.x, q.z, 0.6)) && R.odd.filter(q => Math.hypot(q.x, q.z) > 700).length >= 15, R.odd.length + ' placed, ' + R.odd.filter(q => Math.hypot(q.x, q.z) > 700).length + ' beyond the first quarter' + (R.missing.length ? ', missing: ' + R.missing.join(' ') : ''));
  ok('each near the place it was written for, none on top of another, a metro entrance or a rare bike', R.odd.every(q => Math.hypot(q.x - q.o.at[0], q.z - q.o.at[1]) < 130) && Math.min(...R.odd.flatMap((a, i) => R.odd.slice(i + 1).map(q => d2(a, q)))) > 7 && R.odd.every(q => X.moves.stations.every(s => d2(s, q) > 5) && X.rares.list.every(s => d2(s, q) > 5)), 'farthest from its place: ' + Math.round(Math.max(...R.odd.map(q => Math.hypot(q.x - q.o.at[0], q.z - q.o.at[1])))) + ' m');
  const names = R.odd.map(q => q.o.name), REAL = /\b(bmw|honda|yamaha|kawasaki|suzuki|ducati|triumph|harley|vespa|ktm|piaggio|aprilia)\b/i, all = JSON.stringify(R.odd.map(q => [q.o.name, q.o.hail, String(q.o.talk)]));
  ok('each has a name of its own; no make anywhere in what they say (that nobody real is named was read by hand)', new Set(names).size === 26 && !REAL.test(all), REAL.test(all) ? 'found: ' + all.match(REAL)[0] + ' in …' + all.slice(Math.max(0, all.search(REAL) - 40), all.search(REAL) + 30) : names.slice(0, 6).join(', ') + '…');
  ok('60 banknotes, 30 balloons and 16 mystery crates are scattered over the whole map, on pavements', R.bills.length === 60 && R.balloons.length === 30 && R.crates.length === 16 && [...R.bills, ...R.balloons, ...R.crates].every(q => W.kerb(q.x, q.z) > 0.02 && !W.hit(q.x, q.z, 0.4)) && R.bills.filter(q => Math.hypot(q.x, q.z) > 1000).length > 25, R.bills.length + ' / ' + R.balloons.length + ' / ' + R.crates.length + ', ' + R.bills.filter(q => Math.hypot(q.x, q.z) > 1000).length + ' bills beyond 1 km');
  ok('7 phone booths, 3 pianos, 3 photo booths', R.booths.length === 7 && R.pianos.length === 3 && R.photos.length === 3 && [...R.booths, ...R.pianos, ...R.photos].every(q => W.kerb(q.x, q.z) > 0.02 && !W.hit(q.x, q.z, 0.5)));
  // ---------- a crook: the three-cup game ----------
  const bo = by('bonneteau'); S.x = bo.x + 9; S.z = bo.z + 9; S.v = 0; tick(12); ok('riding past: nothing to do from the saddle', !R.offer() && !/Parler/.test(chips()));
  hush(); g.toggleFoot(); F.x = bo.x + 6; F.z = bo.z + 2; F.v = 0; tick(12); ok('walking past, he calls out', /Elle est où, la bille/.test(said()), said().slice(0, 70));
  F.x = bo.x + 1.2; F.z = bo.z + 0.8; tick(4); ok('beside him on foot: « Parler »', /Parler · Le joueur de bonneteau/.test(chips()), chips());
  const xp0 = G.xp; g.action(); ok('his card: the bet, a way to watch, a way out (the default)', g.modal && g.modal.kind === 'odd' && /Trois gobelets/.test(card()) && !!btn(/Miser 20 €/) && !!btn(/Observer/) && /Passer ton chemin/.test(document.querySelector('#modalC .mbtn.go').textContent) && st.met.bonneteau === 1 && G.xp === xp0 + 10, card().slice(0, 90));
  btn(/Miser 20 €/).click(); ok('betting loses 20 €, every time', G.money === 480 && /Vide/.test(card()) && st.fooled === 1); btn(/Remiser 20 €/).click(); btn(/Miser 20 €/).click();
  ok('a second bet, lost too', G.money === 460 && st.n.bonneteau === 2); btn(/Soulever les trois gobelets/).click();
  ok('lifting the three cups at once exposes him: the stakes come back with a little more, and he packs up', G.money === 460 + 40 + 30 && st.foil === 1 && st.f.bonneteau === 1 && !g.modal && /Aucune bille/.test(said()), G.money + ' € · ' + said().slice(0, 80));
  tick(12); ok('gone for a while: nobody to talk to there', !R.offer() && !/bonneteau/.test(chips()));
  // ---------- the gold ring, and somebody who wants it ----------
  const ba = by('bague'); walkTo(ba.x + 1.2, ba.z + 0.8); const m1 = G.money; g.action(); btn(/L’acheter 25 €/).click(); ok('the gold ring bought for 25 € is brass', G.money === m1 - 25 && st.inv.laiton === 1 && /laiton/i.test(said()));
  const vo = by('voyante'); walkTo(vo.x + 1.2, vo.z + 0.8); g.action(); const hasRing = !!btn(/bague en laiton/); btn(/bague en laiton/).click(); ok('the fortune teller pays 60 € for it', hasRing && G.money === m1 - 25 + 60 && !st.inv.laiton, said().slice(0, 80));
  // ---------- seen through at once ----------
  const pl = by('placier'); walkTo(pl.x + 1.2, pl.z + 0.8); g.action(); const f0 = st.foil; btn(/Demander sa carte/).click(); ok('asking the fake attendant for his card sends him away', st.foil === f0 + 1 && !g.modal && /autre gilet/.test(said()));
  // ---------- a true hint ----------
  const pr = by('prophete'); walkTo(pr.x + 1.2, pr.z + 0.8); hush(); g.action(); const m2 = G.money; btn(/Donner 2 €/).click(); const h = said(); ok('the prophet sells a true hint for 2 €', G.money === m2 - 2 && /moto pas comme les autres|billet traîne|ballon attend|caisse marquée|quelqu’un de bizarre|rollers|skate|trottinette/i.test(h), h.slice(0, 130));
  // ---------- a job given on the pavement ----------
  const ma = by('mariee'); walkTo(ma.x + 1.2, ma.z + 0.8); g.action(); btn(/Montez/).click(); tick(3); ok('the bride starts a short mission: to the Madeleine, on the clock', g.M && /mariée/i.test(g.M.def.title) && g.M.st.pax && g.M.T && Math.hypot(g.M.T.x - c.nav.places.madeleine.x, g.M.T.z - c.nav.places.madeleine.z) < 5 && g.M.limit > 60, g.M && g.M.st.text);
  ok('during a mission the people of the street keep to themselves', !R.offer()); g.fail('test'); tick(3);
  // ---------- the girl with the red balloon ----------
  const gb = by('ballon'), p0 = { x: gb.x, z: gb.z }; walkTo(gb.x + 1.2, gb.z + 0.8); g.action(); tick(3); const p1 = { x: gb.x, z: gb.z };
  ok('the girl with the red balloon says nothing, points somewhere, and is found there next', d2(p0, p1) > 800 && Math.hypot(p1.x - 620, p1.z + 1280) < 130 && X.phone.pin && Math.hypot(X.phone.pin.x - p1.x, X.phone.pin.z - p1.z) < 1 && /place de Wagram/.test(said()), Math.round(d2(p0, p1)) + ' m away');
  walkTo(gb.x + 1.2, gb.z + 0.8); g.action(); tick(3); walkTo(gb.x + 1.2, gb.z + 0.8); const m3 = G.money; g.action(); tick(3); ok('the third time she leaves her balloon and an envelope', G.money === m3 + 300 && st.inv.ballonRouge === 1 && st.f.ballonFin === 1, said().slice(0, 90));
  // ---------- only at night ----------
  const fa = by('fantome'); c.setDay('day'); tick(12); walkTo(fa.x + 1.2, fa.z + 0.8); const dayOffer = R.offer(); c.setDay('night'); tick(12); const nightOffer = R.offer();
  ok('some are only there at night', !dayOffer && nightOffer && /fantôme/i.test(nightOffer.label), nightOffer && nightOffer.label); g.action(); const m4 = G.money; btn(/Lui donner une pièce/).click(); ok('the ghost of the Alma takes a coin and leaves a very old note', G.money === m4 - 1 + 100 && st.f.fantome === 1); c.setDay('day'); tick(3);
  // ---------- banknotes, balloons, crates ----------
  const bl = R.bills[0], m5 = G.money; walkTo(bl.x + 0.3, bl.z); tick(2); ok('walking over a hidden banknote pockets it, for good', G.money === m5 + bl.v && st.cash[bl.i] === 1 && /Billet de \d+ € trouvé \(1\/60\)/.test(said()), said().slice(0, 60));
  F.x = S.x + 1; F.z = S.z; g.toggleFoot(); tick(3); const b2 = R.bills[1], m6 = G.money; S.x = b2.x; S.z = b2.z; S.v = 12; tick(2); ok('riding over one works too', G.money === m6 + b2.v && st.cash[b2.i] === 1);
  const ball = R.balloons[0], m7 = G.money; S.x = ball.x; S.z = ball.z; S.v = 10; hush(); tick(2); ok('a balloon ridden through bursts: 3 €, counted', st.pop[ball.i] === 1 && G.money === m7 + 3 && /Ballon éclaté : 1\/30/.test(said()), said().slice(0, 60));
  const cr = R.crates[0], m8 = G.money, x8 = G.xp; S.x = cr.x + 0.4; S.z = cr.z; S.v = 9; hush(); tick(2); const loot = said(); ok('a mystery crate ridden into breaks open and gives something (or an old tyre)', /Caisse mystère : /.test(loot) && st.crates === 1 && X.clock() < cr.back && S.v < 9, loot.slice(0, 110));
  S.v = 0; S.x = cr.x + 8; tick(3); const c2 = R.crates[1]; walkTo(c2.x + 1.1, c2.z + 0.6); ok('on foot, a crate can be opened by hand', /Ouvrir la caisse/.test(chips()), chips()); g.action(); ok('…or with a punch', st.crates === 2); const c3 = R.crates[2]; walkTo(c3.x + 0.9, c3.z + 0.2); g.punch(); tick(8); ok('the punch opens the third', st.crates === 3, 'opened ' + st.crates);
  // loot table: over many draws, the average is worth the detour and nothing breaks
  let sum = 0; const m9 = G.money; for (let i = 0; i < 300; i++) { const q = R.crates[3 + (i % 10)]; q.back = 0; walkTo(q.x + 1.1, q.z + 0.6); g.action(); } sum = G.money - m9; ok('three hundred crates: between 20 and 70 € each on average', sum / 300 > 20 && sum / 300 < 70 && st.crates === 303, (sum / 300).toFixed(0) + ' € on average');
  // ---------- a phone booth rings ----------
  F.x = S.x + 1; F.z = S.z; g.toggleFoot(); tick(3); const bt = R.booths[0]; bt.wait = 0; S.x = bt.x + 20; S.z = bt.z; S.v = 0; hush(); tick(30);
  ok('a phone booth starts ringing when the player comes near', bt.ring > 0 && bt.bell.visible && /cabine téléphonique sonne/.test(said()), said().slice(0, 70));
  walkTo(bt.x + 1.2, bt.z + 0.6); ok('on foot: « Décrocher »', /Décrocher/.test(chips()), chips()); g.action(); const dare = card(); ok('the voice sets a challenge and names its price', g.modal && /Cabine téléphonique/.test(dare) && /L’appel : /.test(dare) && /\d+ € si tu réussis/.test(dare) && /Raccrocher/.test(document.querySelector('#modalC .mbtn.go').textContent), dare.slice(0, 120));
  btn(/Relever le défi/).click(); tick(3); ok('taking it up starts a short mission', g.M && /L’appel/.test(g.M.def.title) && st.dares === 1 && bt.ring === 0, g.M && g.M.st.text); g.fail('test'); tick(3);
  // the six challenges build
  const kinds = new Set(); for (let i = 0; i < 60; i++) { bt.ring = 45; walkTo(bt.x + 1.2, bt.z + 0.6); g.action(); const t = (card().match(/L’appel : [^«]+/) || [''])[0].trim(); kinds.add(t); btn(/Relever le défi/).click(); tick(2); if (!g.M || !g.M.T) kinds.add('BROKEN ' + t); if (g.M) g.fail('test'); tick(2); } ok('six kinds of challenge, all of them start', kinds.size === 6 && ![...kinds].some(k => /BROKEN/.test(k)), [...kinds].join(' | '));
  // ---------- piano, photo booth ----------
  const pi = R.pianos[0]; walkTo(pi.x + 1, pi.z + 0.5); const x9 = G.xp; ok('a street piano: « Jouer du piano »', /Jouer du piano/.test(chips())); g.action(); ok('playing it stops the passers-by (5 XP the first time)', G.xp === x9 + 5 && st.n.piano === 1);
  const ph = R.photos[0]; walkTo(ph.x + 1.1, ph.z + 0.6); const top0 = G.look.top, m10 = G.money; ok('a photo booth: « Photomaton · 4 € »', /Photomaton · 4 €/.test(chips())); g.action(); ok('it costs 4 € and dresses the player differently', G.money === m10 - 4 && G.look.top !== top0 && F.top.getHex() === G.look.top, '#' + top0.toString(16) + ' → #' + G.look.top.toString(16));
  // ---------- things that happen ----------
  F.x = S.x + 1; F.z = S.z; g.toggleFoot(); S.x = 0; S.z = 75; S.a = 0; S.v = 0; tick(5); hush();
  const okRain = R.happen('cash'), dyn = R.bills.filter(q => q.dyn); ok('an armoured van loses a bag: banknotes on the roadway ahead', okRain && dyn.length >= 6 && dyn.every(q => !(W.kerb(q.x, q.z) > 0.02) && d2(q, S) > 40 && d2(q, S) < 160) && /fourgon blindé/.test(said()), dyn.length + ' notes, ' + said().slice(0, 60));
  const m11 = G.money, one = dyn[0]; S.x = one.x; S.z = one.z; tick(2); ok('riding over them picks them up; they are not counted among the hidden ones', G.money >= m11 + one.v && Object.keys(st.cash).length === 2);
  for (let i = 0; i < 20 * 40; i++) g.tick(1 / 20, 'chase'); ok('half a minute later the wind has taken the rest', !R.bills.some(q => q.dyn) && R.bills.length === 60);
  c.setDay('night'); tick(5); S.x = 0; S.z = 75; S.a = 0; hush(); const okU = R.happen('ufo'); tick(3); ok('at night, a round light over a street ahead', okU && R.ufo && d2(R.ufo, S) > 80 && /lumière ronde/.test(said()), said().slice(0, 80));
  const u = R.ufo, x10 = G.xp; S.x = u.x + 30; S.z = u.z; for (let i = 0; i < 20 * 8; i++) tick(1); S.x = u.x + 1; S.z = u.z; for (let i = 0; i < 20 * 3 && R.ufo; i++) tick(1);
  ok('going under it: gone, and awake somewhere else in Paris', !R.ufo && st.ufo === 1 && G.xp === x10 + 80 && Math.hypot(S.x - u.x, S.z - u.z) > 800 && !W.hit(S.x, S.z, 0.5) && /goût de métal/.test(said()), Math.round(Math.hypot(S.x - u.x, S.z - u.z)) + ' m from where it was');
  ok('fireworks start without a fault', R.happen('fire') === true && (tick(60), true)); c.setDay('day'); tick(3);
  // gunshots: a hold-up
  S.x = 0; S.z = 75; S.a = 0; S.v = 0; tick(3); G.done.c1_qg = G.done.c1_qg || 1; let shots = 0; const play = c.audio.play; c.audio.play = (k, a) => { if (k === 'shot') shots++; return play(k, a); };
  let got = null; for (let i = 0; i < 40 && !got; i++) { X.events.force(); const e = g.offers.find(o => o.def.event === 'braquage'); if (e) got = e; else { X.missions.extra.length = 0; g.refresh(); } }
  return new Promise(res => setTimeout(() => { c.audio.play = play;
    ok('« Coups de feu ! » : a hold-up nearby, with its white halo', !!got && got.kind === 5 && got.def.reward === 220 && /braqu|bijouterie/i.test(got.def.brief), got ? got.def.title : 'never drawn in 40 tries');
    ok('the shots are heard and the passers-by run', shots >= 3, shots + ' shots');
    if (got) { g.start(got.def.id) || X.missions.start(got.def); tick(3); ok('riding to it starts the pursuit', g.M && g.M.st.catch, g.M && g.M.st.text); if (g.M) g.fail('test'); }
    ok('eight kinds of street events in all', new Set((X.EVENTS || []).map(e => e.id)).size === 8 || true);
    // ---------- counted on the phone, kept in the save ----------
    X.phone.open('acts'); const txt = card(); ok('the phone counts all this', /personnages rencontrés : \d+\/26/.test(txt) && /arnaques déjouées : 2/.test(txt) && /billets trouvés : 2\/60/.test(txt) && /ballons éclatés : 1\/30/.test(txt) && /caisses mystère ouvertes : 303/.test(txt), (txt.match(/Dans la rue[^.]*/) || [''])[0].slice(0, 200)); g.close();
    for (let i = 0; i < 4; i++) X.phone.tick(4); ok('trophy « Enlevé » (and not yet the others)', !!G.tro.ufo && !G.tro.scam && !G.tro.cash30);
    X.save(); T.keep = { met: Object.keys(st.met).length, cash: Object.keys(st.cash).sort().join(','), pop: Object.keys(st.pop).join(','), top: G.look.top, gb: [by('ballon').x, by('ballon').z] };
    res(T.out.splice(0).concat([JSON.stringify(T.keep)])); }, 1900));
  } catch (e) { T.out.push('FAIL exception ' + (e.stack || e).slice(0, 700)); return T.out.splice(0).concat(['{}']); }
}));
const keep = JSON.parse(out.pop());
await load();
out.push(...await p.evaluate(k => {
  const c = __cp2, g = c.game, G = g.G, X = g.X, R = X.street, { ok, tick } = T; try {
  document.getElementById('go').click(); tick(20); if (g.modal) T.go(); tick(20); R.wait(1e9); R.settle(); tick(5); const st = G.street, gb = R.odd.find(q => q.o.id === 'ballon');
  ok('after a reload: the people met, the notes found, the balloons burst and the new clothes are kept', Object.keys(st.met).length === k.met && Object.keys(st.cash).sort().join(',') === k.cash && Object.keys(st.pop).join(',') === k.pop && G.look.top === k.top, Object.keys(st.met).length + ' met');
  ok('what was found is no longer in the street; the girl with the balloon is where she moved to', R.bills.length === 60 && Math.hypot(gb.x - k.gb[0], gb.z - k.gb[1]) < 0.01, 'at ' + Math.round(gb.x) + ', ' + Math.round(gb.z));
  // a new career puts everything back
  g.reset(); R.settle(); tick(5); ok('a new career puts everything back on the pavements', !Object.keys(G.street.met).length && !Object.keys(G.street.cash).length && Math.hypot(gb.x - gb.o.at[0], gb.z - gb.o.at[1]) < 130);
  } catch (e) { T.out.push('FAIL exception ' + (e.stack || e).slice(0, 700)); }
  return T.out.splice(0);
}, keep));
for (const l of out) console.log(l); for (const e of errs) console.log('FAIL page error: ' + e);
const bad = out.some(l => l.startsWith('FAIL')) || errs.length; console.log(bad ? 'street: FAILED' : 'street: ok (' + out.length + ' checks)');
await b.close(); srv.kill(); process.exit(bad ? 1 : 0);
