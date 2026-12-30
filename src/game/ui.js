// Everything written on the screen: messages, the objective card and its drop-down journal, the action card, modal screens.
// On a phone only ONE message shows at a time (the others wait their turn), long texts go to the journal,
// which opens by touching the objective card. On a desktop up to three messages stack on the left.
export function makeUI({ $, touch, audio, WHO }) {
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const compact = () => touch || innerWidth < 760 || innerHeight < 480;
  const ui = { el, compact, mission: null, modal: null };

  // ---------- messages ----------
  const log = [], queue = []; let cur = null, jour = false;
  // a desktop message leaves by fading and folding away: its height goes to the CSS (--h) so the ones below slide up instead of jumping
  const leave = t => { if (!t.isConnected || t.classList.contains('out')) return; if (ui.instant) return t.remove(); t.style.setProperty('--h', t.offsetHeight + 'px'); t.classList.add('out'); setTimeout(() => t.remove(), 460); };
  const live = () => [...$('toasts').children].filter(c => !c.classList.contains('out'));
  const cap = () => (innerHeight < 700 ? 2 : 3);                // a short window has less room above the column of key hints
  ui.say = (who, text, ms = 5200, opt = {}) => {
    if (!text) return; if (!opt.brief) { log.push({ who, text }); if (log.length > 16) log.shift(); } if (jour) renderJournal();
    if (!compact()) { const t = el('div', 'toast card'); if (who) t.append(el('b', null, (WHO[who] || who) + ' ')); t.append(text); $('toasts').prepend(t); for (let l = live(); l.length > cap(); l = live()) leave(l[l.length - 1]); setTimeout(() => leave(t), ms); return; }
    if (opt.quiet || opt.brief) { if (opt.brief) $('obj').classList.add('new'); return; }                // small screen: kept for the journal only
    queue.push({ who, text, ms: Math.max(2200, Math.min(5200, 1300 + text.length * 40)) }); if (queue.length > 3) queue.splice(0, queue.length - 3);
  };
  // the one-line message of a small screen: each one slides in, and the last one fades out before the box goes away
  let subOut = 0;
  const showSub = m => { cur = m; const s = $('sub'); clearTimeout(subOut);
    if (!m) { if (s.hidden || ui.instant) { s.hidden = true; return; } s.classList.remove('in'); s.classList.add('out'); subOut = setTimeout(() => { s.hidden = true; s.classList.remove('out'); }, 320); return; }
    s.classList.remove('out', 'in'); s.hidden = false; void s.offsetWidth; s.classList.add('in'); s.replaceChildren(); if (m.who) s.append(el('b', null, (WHO[m.who] || m.who) + ' ')); s.append(m.text); m.t = m.ms / 1000; };
  ui.tick = dt => { if (cur) { cur.t -= dt; if (cur.t <= 0 || (queue.length && cur.t < cur.ms / 1000 - 1.8)) showSub(queue.shift() || null); } else if (queue.length) showSub(queue.shift()); if (ui.modal && ui.modal.tick) ui.modal.tick(dt); };

  // ---------- journal: the drop-down under the objective card ----------
  function renderJournal() {
    const j = $('jour'); j.replaceChildren(); const m = ui.mission;
    if (m) { j.append(el('small', null, 'Mission en cours' + (m.n ? ' · étape ' + m.n : '')), el('h3', null, m.title)); if (m.step) j.append(el('p', 'now', m.step)); j.append(el('p', null, (WHO[m.from] ? WHO[m.from] + ' : ' : '') + m.brief)); }
    else j.append(el('small', null, 'Balade libre'), el('p', null, ui.freeText || 'Va voir les halos de la carte, ou balade-toi : boutiques, terrasses, défis.'));
    if (log.length) { j.append(el('small', null, 'Derniers messages')); for (const l of log.slice(-6).reverse()) { const p = el('p', 'line'); if (l.who) p.append(el('b', null, (WHO[l.who] || l.who) + ' ')); p.append(l.text); j.append(p); } }
    if (m && ui.onAbort) { const b = el('button', 'mbtn', m.quit || 'Abandonner la mission'); b.type = 'button'; b.onclick = () => { ui.journal(false); ui.onAbort(); }; j.append(b); }
  }
  ui.journal = on => { jour = on === undefined ? !jour : on; $('jour').hidden = !jour; $('obj').classList.toggle('open', jour); $('obj').classList.remove('new'); if (jour) renderJournal(); };
  $('obj').onclick = () => ui.journal(); $('sub').onclick = () => ui.journal(true);
  ui.objective = (title, detail, show) => { if ($('objT').textContent !== title) $('objT').textContent = title; if ($('objD').textContent !== detail) $('objD').textContent = detail; $('obj').hidden = !show; if (!show && jour) ui.journal(false); };

  // ---------- the action card (bottom): one thing the player can do here ----------
  let offerId = '';
  ui.offer = o => { const a = $('act'); if (!o) { if (!a.hidden) a.hidden = true; offerId = ''; return; } if (offerId !== o.id) { offerId = o.id; $('actT').textContent = o.title; $('actB').textContent = o.body || ''; $('actGo').textContent = o.go; a.classList.remove('open'); a.classList.toggle('more', !!o.body); } ui.onOffer = o.fn; a.hidden = false; };
  $('actGo').onclick = () => { if (ui.onOffer) { audio.play('ui'); ui.onOffer(); } }; $('actT').onclick = () => $('act').classList.toggle('open');

  // ---------- the context bar: what can be done right now, with its key on a desktop, as buttons on a phone ----------
  // list: [{ key: 'F', label: 'Descendre de moto', fn, go: true (highlighted), hint: true (a reminder, not a button) }]
  let ctxSig = '';
  ui.context = list => { const sig = list.map(a => a.key + a.label + (a.go ? 1 : 0)).join('|'); if (sig === ctxSig) { list.forEach((a, i) => { ctxFn[i] = a.fn; }); return; } ctxSig = sig; ctxFn = list.map(a => a.fn); const c = $('ctx'); c.replaceChildren(); c.hidden = !list.length;
    list.forEach((a, i) => { if (touch && a.hint) return; const b = el('button', 'chip card' + (a.go ? ' go' : '') + (a.hint ? ' hint' : '')); b.type = 'button'; if (!touch && a.key) b.append(el('kbd', null, a.key)); b.append(a.label); if (!a.hint) b.addEventListener('pointerdown', e => { e.preventDefault(); if (ctxFn[i]) { audio.play('ui'); ctxFn[i](); } }); c.append(b); }); };
  let ctxFn = [];

  // ---------- modal screens ----------
  ui.close = () => { ui.modal = null; $('modal').hidden = true; if (ui.onModal) ui.onModal(); };
  // A card that can simply be left says how (its builder sets m.x): it then gets a cross that stays in sight however long the card is,
  // Escape leaves it, and so does a click beside it when the card dims the game.
  ui.open = (kind, build) => { const m = ui.modal = { kind }, c = $('modalC'); if (kind !== 'talk') $('alert').hidden = true; c.replaceChildren(); c.className = 'card k-' + kind; $('modal').dataset.kind = kind; build(c, m);
    if (m.x) { const w = el('div', 'xw'), b = el('button', 'x', '✕'); b.type = 'button'; b.setAttribute('aria-label', 'Fermer'); b.onclick = () => { audio.play('ui'); if (ui.modal === m) m.x(); }; w.append(b); c.prepend(w); c.classList.add('hasx'); }
    $('modal').hidden = false; c.scrollTop = 0; if (jour) ui.journal(false); if (ui.onModal) ui.onModal(); return ui.modal; };
  // a click on the layer around the card: on the title screen a button of the menu under it takes over (the card gives way, the menu never
  // goes dead); otherwise it leaves a card that dims the game. The workshop and the dealer show the bike there: a click on it does nothing.
  // (only a press that BEGAN on that layer counts: the press that opened the card, on the small map for one, ends there too)
  let pressed = false; $('modal').addEventListener('pointerdown', e => { pressed = e.target === $('modal'); });
  $('modal').addEventListener('click', e => { const m = ui.modal, L = $('modal'), mine = pressed; pressed = false; if (e.target === L && mine && m && m.kind === 'talk' && document.body.classList.contains('cine')) { const g = $('modalC').querySelector('.mbtn.go'); if (g) g.click(); return; }          /* a scene goes on with a touch anywhere */ if (e.target !== L || !mine || !m || !m.x) return; const under = document.elementsFromPoint(e.clientX, e.clientY).map(q => (q.closest ? q.closest('#menu button') : null)).find(Boolean);
    if (under) { m.x(); if (!ui.modal) under.click(); } else if (L.dataset.kind !== 'shop') { audio.play('ui'); m.x(); } });
  ui.btn = (c, text, fn, cls) => { const b = el('button', cls || 'mbtn', text); b.type = 'button'; b.onclick = () => { audio.play('ui'); fn(); }; c.append(b); return b; };
  ui.head = (c, small, h2, p) => { c.append(el('small', null, small), el('h2', null, h2)); if (p) c.append(el('p', null, p)); };
  ui.primary = () => { const q = $('modalC').querySelector('.mbtn.go'); if (q) q.click(); };

  // ---------- effects ----------
  const pulse = (cls, ms) => { document.body.classList.add(cls); setTimeout(() => document.body.classList.remove(cls), ms); };
  ui.flash = () => pulse('flash', 350); ui.shake = () => pulse('crash', 700);
  ui.fade = fn => { if (ui.instant) return fn(); const f = $('fade'); f.classList.add('on'); setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 120); }, 230); };
  // the small « partie enregistrée » label: shown a couple of seconds each time the automatic save writes a checkpoint
  ui.saved = () => { const e = $('saved'); if (!e) return; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); };
  // a big message for the moments that matter (the police taking a vehicle, a fine): centred, it pops in, stays a few seconds and fades. It is kept in the journal too.
  let alertT = 0, alertOut = 0;
  // the title of an act, over black, before its first scene
  let ttT = 0; ui.title = (small, big) => { const t = $('actTitle'); clearTimeout(ttT); t.replaceChildren(el('small', null, small), el('b', null, big)); t.hidden = false; t.className = ''; void t.offsetWidth; t.className = 'in'; audio.play('blast', 0.35); ttT = setTimeout(() => { t.hidden = true; }, ui.instant ? 0 : 3400); };
  ui.alert = (kicker, title, text, big, ms = 6200) => {
    const a = $('alert'); if (!a) return; clearTimeout(alertT); clearTimeout(alertOut);
    if (text) { log.push({ who: null, text: title + ' ' + text }); if (log.length > 16) log.shift(); if (jour) renderJournal(); }
    a.replaceChildren(el('small', null, kicker), el('b', null, title)); if (big) a.append(el('strong', null, big)); if (text) a.append(el('p', null, text));
    a.classList.remove('out', 'in'); a.hidden = false; void a.offsetWidth; a.classList.add('in');
    alertT = setTimeout(() => { if (ui.instant) { a.hidden = true; return; } a.classList.remove('in'); a.classList.add('out'); alertOut = setTimeout(() => { a.hidden = true; a.classList.remove('out'); }, 520); }, ms);
  };
  ui.log = log;
  return ui;
}
