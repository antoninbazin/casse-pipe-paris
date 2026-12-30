// The title screen with real clicks (a computer) and real taps (a phone): a card opened from the menu never leaves the menu dead.
// Each card that can be left has a cross that stays in sight; another button of the menu takes over; Escape and a click beside the card leave it.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { spawn } from 'child_process';
const srv = spawn('node', ['test/serve.mjs', 'public', '8802'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), out = [], errs = [], ok = (n, v, x) => out.push((v ? 'ok   ' : 'FAIL ') + n + (x !== undefined ? ' -> ' + x : ''));
for (const [W, H, touch, name] of [[1512, 760, false, 'computer'], [390, 844, true, 'phone']]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + String(e.stack || e).slice(0, 400)));
  await p.goto('http://127.0.0.1:8802/index.html?gl&q=fast&badge'); await p.waitForFunction(() => window.__cp2, null, { timeout: 180000 });
  await p.evaluate(() => { const c = __cp2; c.renderer.setAnimationLoop(null); c.game.ui.instant = true; c.pipe.render = () => { }; setInterval(() => c.frame(performance.now()), 50); });      /* the game's own frame function keeps running (it is what puts the camera back when a card is left); only the drawing is skipped */
  const at = sel => p.evaluate(sel => { const e = typeof sel === 'string' ? document.querySelector(sel) : null; if (!e || e.hidden || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); return { x, y, hit: !!t && (t === e || e.contains(t)), top: t ? (t.id || t.className || t.tagName) : '-', inView: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth, vis: getComputedStyle(e).visibility }; }, sel);
  const press = async q => { if (touch) await p.touchscreen.tap(q.x, q.y); else await p.mouse.click(q.x, q.y); await p.waitForTimeout(160); }, st = () => p.evaluate(() => ({ kind: __cp2.game.modal ? __cp2.game.modal.kind : null, h2: (document.querySelector('#modalC h2') || {}).textContent || '', intro: !document.getElementById('intro').hidden, showing: document.body.classList.contains('showing'), hudVis: document.getElementById('hud').style.visibility }));
  // 1. « Pilote & moto »: the cross is in sight although the card is longer than the screen
  await press(await at('#bLook')); let s = await st(), x = await at('#modalC .x'), end = await p.evaluate(() => { const bs = [...document.querySelectorAll('#modalC .mbtn')], r = bs[bs.length - 1].getBoundingClientRect(), c = document.getElementById('modalC'); return { text: bs[bs.length - 1].textContent, below: r.top > c.getBoundingClientRect().bottom, long: c.scrollHeight > c.clientHeight + 40 }; });
  ok(name + ': « Pilote & moto » opens the workshop', s.kind === 'studio' && s.showing, s.h2);
  ok(name + ': its « Terminé » is far down a long card, but a cross is in sight at the top right', end.long && end.below && !!x && x.hit && x.inView, 'card scrolls: ' + end.long + ', cross under the pointer: ' + (x && x.hit));
  await p.evaluate(() => { document.getElementById('modalC').scrollTop = 600; }); await p.waitForTimeout(80); x = await at('#modalC .x'); ok(name + ': the cross stays there when the card is scrolled', !!x && x.hit && x.inView, x && Math.round(x.y));
  if (!touch) { const t = await at('#intro h1'); ok(name + ': the big title steps aside while the bike is shown; the menu stays', t && t.vis === 'hidden' && (await at('#menu #bOpt')) !== null, t && t.vis); }
  // 2. another button of the menu while the card is open (what was reported: nothing happened)
  if (!touch) {
    await press(await at('#bOpt')); s = await st(); ok(name + ': with the workshop open, « Options » opens the options', s.kind === 'options' && !s.showing && s.hudVis !== 'hidden', s.kind + ' · ' + s.h2);
    await press(await at('#bNet')); s = await st(); ok(name + ': with the options open, « Multijoueur » opens the room card', s.kind === 'net', s.kind + ' · ' + s.h2);
    await press(await at('#bLook')); s = await st(); ok(name + ': and « Pilote & moto » again from there', s.kind === 'studio' && s.showing, s.kind);
    await p.mouse.click(W * 0.45, H * 0.3); await p.waitForTimeout(120); ok(name + ': a click on the bike beside the workshop does not close it', (await st()).kind === 'studio');
    await p.keyboard.press('Escape'); await p.waitForTimeout(160); s = await st(); ok(name + ': Escape leaves the card; the title is back as it was', s.kind === null && !s.showing && s.intro && (await at('#intro h1')).vis === 'visible', JSON.stringify(s));
    await press(await at('#bOpt')); await p.mouse.click(W * 0.08, H * 0.12); await p.waitForTimeout(120); ok(name + ': a click beside the options closes them', (await st()).kind === null);
  } else {
    await press(await at('#modalC .x')); s = await st(); ok(name + ': tapping the cross leaves the workshop; the title is back', s.kind === null && !s.showing && s.intro, JSON.stringify(s));
  }
  // 3. every card of the menu has its cross, and it works
  for (const [id, kind] of [['#bOpt', 'options'], ['#bNet', 'net'], ['#bLook', 'studio']]) { const q = await at(id); ok(name + ': ' + id + ' is under the pointer again', q && q.hit, q && q.top); await press(q); const k = (await st()).kind; x = await at('#modalC .x'); const good = k === kind && !!x && x.hit; if (x) { await press(x); for (let w = 0; w < 20 && (await st()).kind !== null; w++) await p.waitForTimeout(80); } ok(name + ': ' + kind + ' — opens, cross in sight, cross closes it', good && (await st()).kind === null, k); }
  // 4. and the game still starts
  await press(await at('#go')); s = await st(); ok(name + ': « Nouvelle partie » then starts the game', !s.intro && s.kind === 'story', JSON.stringify(s));
  ok(name + ': the first card (pseudo, difficulty) has no cross: it must be answered', (await at('#modalC .x')) === null);
  await p.evaluate(() => document.querySelector('#modalC .mbtn.go').click()); await p.waitForTimeout(120); await p.evaluate(() => __cp2.game.pause()); x = await at('#modalC .x');
  ok(name + ': in the game, the pause card has its cross too', (await st()).kind === 'pause' && !!x && x.hit); if (x) await press(x); ok(name + ': …which resumes', (await st()).kind === null);
  if (!touch) { await p.keyboard.press('Escape'); await p.waitForTimeout(120); const a = (await st()).kind; await p.keyboard.press('Escape'); await p.waitForTimeout(120); ok(name + ': Escape still opens and closes the pause', a === 'pause' && (await st()).kind === null, a); }
  await ctx.close();
}
console.log(out.join('\n')); console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 6).join('\n') : 'no page errors'); await b.close(); srv.kill();
