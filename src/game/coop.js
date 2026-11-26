// Missions done together. In a room, the player who starts a mission leads it and the others can join his crew.
// A crew member has the same objective, the same GPS and the same pay, and the mission counts in his own career.
// The mission itself stays the leader's (he alone runs its steps), but a member validates a plain « ride there » step by getting
// there first, picks up the things a step asks to collect, and his horn counts where a step wants one.
// Everything travels on the room's event channel (net.event); the vehicles of the mission ride in the leader's state (net.js, field m).
//   m1 { id, t, n, i, of, s, tn, x, z, hid, ft, g, r, hd, it, hk }   the leader's mission and its current step: at each step, and every few seconds
//   m2 { id, ok, medal, x, z }                                       the mission is over
//   mj { to } / ml { to }                                            somebody joins / leaves the crew of « to »
//   mh { to, i, k, n }                                               a member did something for step i: k = 'reach' | 'pick' (thing n) | 'honk'
import { goalOf, modsOf } from './steps.js';

export function makeCoop(X, net) {
  const { G, me, mk, ui, foot } = X, clean = (s, n = 24) => String(s == null ? '' : s).slice(0, n), num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const C = { host: null, cur: null, crew: new Map(), open: new Map(), ask: null };
  if (!net) return Object.assign(C, { tick() { }, chips() { }, dots() { }, join: () => false, leave() { }, accept() { }, target: () => null, objective: () => null });
  const goal = mk.beacon('#49c8ff', 7), seen = new Map(); let annT = 0, did = 0, sent = -1, sentT = 0, packT = 0, live = false;
  const nameOf = id => { const p = net.peers.get(id); return clean(p && p.n, 14) || 'Un pote'; };
  // what a crew member can do for a step: 'reach' (a plain ride to the target: no talk, no passenger, nothing fragile), 'pick', 'honk', or nothing
  const kind = st => { const g = goalOf(st); return g === 'reach' && !st.foot && !st.veh && !st.quiz && !st.talk && !st.qte && !modsOf(st).length ? 'reach' : g === 'gather' && st.collect ? 'pick' : g === 'honk' ? 'honk' : ''; };
  const shared = def => X.missions.savable(def);

  // ---------- the leader ----------
  const pack = () => { const M = X.missions.M, st = M.st, T = M.T, k = kind(st); return { id: M.def.id, t: clean(M.def.title, 60), n: clean(G.name, 14), i: M.i, of: M.steps.length, s: clean(st.text, 120), tn: clean(T.name, 40), x: Math.round(T.x), z: Math.round(T.z), hid: st.hidden || M.goal.noGoal ? 1 : 0, ft: st.foot ? 1 : 0, g: k, r: st.pass ? 16 : 9, hd: st.hold ? 1 : 0, it: k === 'pick' && M.items ? M.items.map(q => (q ? [Math.round(q[0]), Math.round(q[1])] : 0)) : undefined, hk: k === 'honk' ? [M.honk | 0, st.honk | 0] : undefined }; };
  const announce = () => { const M = X.missions.M; annT = 2.5; if (net.status === 'on' && M && M.st && shared(M.def)) net.event('m1', pack()); };
  X.bus.on('mission:start', () => { C.crew.clear(); if (C.host) C.leave(); }); X.bus.on('mission:step', announce);
  X.bus.on('mission:end', e => { if (!e.ok && shared(e.def)) net.event('m2', { id: e.def.id, ok: 0, x: Math.round(me.x), z: Math.round(me.z) }); if (!e.ok) C.crew.clear(); });
  X.bus.on('mission:won', e => { if (shared(e.def)) net.event('m2', { id: e.def.id, ok: 1, medal: e.medal, x: Math.round(me.x), z: Math.round(me.z) }); if (C.crew.size) X.say(null, 'Mission réussie à ' + (C.crew.size + 1) + ' : ' + [...C.crew.values()].join(', ') + ' touche' + (C.crew.size > 1 ? 'nt' : '') + ' la même prime.', 5200); C.crew.clear(); });
  const help = (from, d) => {
    const M = X.missions.M; if (!M || !M.st || !C.crew.has(from) || (d.i | 0) !== M.i || M.busy || ui.modal) return; const st = M.st, k = kind(st), nm = C.crew.get(from), n = d.n | 0;
    if (d.k === 'reach' && k === 'reach') { X.say(null, nm + ' y est le premier : étape validée pour l’équipe.', 3400); X.done(); }
    else if (d.k === 'pick' && k === 'pick' && M.items && M.items[n]) { M.items[n] = null; X.unmark(n); M.got++; X.audio.play('pick'); X.say(null, nm + ' : ' + (st.item || 'objet') + ' ' + M.got + '/' + M.items.length, 1800, { quiet: true }); announce(); }
    else if (d.k === 'honk' && k === 'honk') { M.honk++; X.say(null, 'Pouêt ' + M.honk + '/' + st.honk + ' (' + nm + ')', 1500, { quiet: true }); announce(); }
  };

  // ---------- a member ----------
  const norm = d => { if (!d || typeof d.id !== 'string' || d.id.length > 40) return null; const g = ['reach', 'pick', 'honk'].includes(d.g) ? d.g : ''; return { id: d.id, t: clean(d.t, 60) || 'Mission', n: clean(d.n, 14) || 'Un pote', i: d.i | 0, of: Math.max(1, d.of | 0), s: clean(d.s, 120), tn: clean(d.tn, 40), x: num(d.x), z: num(d.z), hid: d.hid ? 1 : 0, ft: d.ft ? 1 : 0, g, r: Math.max(6, Math.min(20, num(d.r, 9))), hd: d.hd ? 1 : 0, it: g === 'pick' && Array.isArray(d.it) ? d.it.slice(0, 12).map(q => (Array.isArray(q) ? [num(q[0]), num(q[1])] : 0)) : null, hk: Array.isArray(d.hk) ? [d.hk[0] | 0, d.hk[1] | 0] : null, at: X.clock() }; };
  const reset = () => { C.host = null; C.cur = null; did = 0; sent = -1; goal.visible = false; mk.clearMarks(); if (!X.missions.M) ui.mission = null; };
  const follow = (p, first) => {
    const step = !C.cur || C.cur.i !== p.i; if (!step && sent === p.i && X.clock() - sentT > 3) sent = -1;                         // the leader did not hear us (a card was open on his screen): say it again
    C.cur = p; ui.mission = { title: p.t + ' · avec ' + p.n, brief: 'Mission menée par ' + p.n + '. Reste avec lui : même objectif, même GPS, même prime, et elle compte dans ta carrière.', from: null, step: p.s, n: (p.i + 1) + '/' + p.of, quit: 'Quitter la mission de ' + p.n };
    if (!step) return; sent = -1; mk.clearMarks(); mk.put(goal, p.x, p.z, !!p.ft); mk.write(goal.userData.lb, p.tn || 'Objectif', '#49c8ff'); if (!first) { X.audio.play('pick'); X.say(null, p.s, 5000); }
  };
  C.join = from => {
    const p = C.open.get(from); if (!p || !net.peers.has(from)) return false; if (X.missions.M) { X.say(null, 'Finis d’abord ta mission.', 2400); return false; }
    if (C.host) C.leave(); C.host = from; C.ask = null; did = 0; follow(p, true); net.event('mj', { to: from }); X.audio.play('ok'); X.say(null, 'Tu fais « ' + p.t + ' » avec ' + p.n + ' : même objectif, même prime.', 5200); return true;
  };
  C.leave = tell => { if (!C.host) return; const n = C.cur ? C.cur.n : 'ton pote'; net.event('ml', { to: C.host }); reset(); if (tell) X.say(null, 'Tu quittes la mission de ' + n + '.', 2600); };
  C.accept = () => (C.ask ? C.join(C.ask.from) : false);
  const finish = d => {
    const cur = C.cur, helped = did, far = Math.hypot(num(d.x) - me.x, num(d.z) - me.z); reset(); if (!cur) return;
    if (!d.ok) { X.audio.play('fail'); return X.say(null, 'Mission ratée avec ' + cur.n + '. S’il la relance, tu pourras la refaire avec lui.', 5200); }
    if (far > 400 && !helped) return X.say(null, cur.n + ' a fini « ' + cur.t + ' », mais tu étais trop loin (' + X.km(far) + ') pour toucher la prime.', 5600);
    const r = X.missions.credit(cur.id, d.medal | 0); if (!r) return X.say(null, cur.n + ' a réussi « ' + cur.t + ' ».', 4000);
    X.audio.play('ok'); X.E.fx.burst('confetti', 46, me.x, 2.4, me.z, 0, 3.5, 0, 6);
    X.say(null, 'Mission réussie avec ' + cur.n + ' : +' + X.euro(r.pay) + (r.slate ? ', ardoise −' + X.euro(r.slate) : '') + (r.again ? '.' : '. Elle compte dans ta carrière.') + (r.rank ? ' Te voilà ' + r.rank + '.' : ''), 7000); r.next();
  };
  net.on((k, d, from) => {
    if (!d || !/^m[12jlh]$/.test(k)) return; const mine = d.to === net.id;
    if (k === 'm1') {
      const p = norm(d); if (!p) return; C.open.set(from, p); if (C.host === from) return follow(p);
      if (C.host || X.missions.M || !live || seen.get(from) === p.id) return; seen.set(from, p.id);                                           // offered once per mission; after that it stays in the list of the room
      const q = net.peers.get(from); if (q && Math.hypot(q.x - me.x, q.z - me.z) < 60 && !foot.inside) return void C.join(from);     // riding side by side: no question asked
      C.ask = { from, id: p.id, n: p.n, t: p.t, until: X.clock() + 25 }; X.audio.play('pick'); X.say(null, p.n + ' lance « ' + p.t + ' ». ' + (X.touch ? 'Touche « Faire la mission avec ' + p.n + ' »' : 'Touche Y') + ' pour en être.', 6000);
    } else if (k === 'm2') { C.open.delete(from); seen.delete(from); if (C.ask && C.ask.from === from) C.ask = null; if (C.host === from) finish(d); else if (!X.missions.M) X.say(null, nameOf(from) + (d.ok ? ' a réussi sa mission.' : ' a raté sa mission.'), 3200, { quiet: true }); }
    else if (k === 'mj' && mine) { if (!X.missions.M || !shared(X.missions.M.def)) return; C.crew.set(from, nameOf(from)); X.audio.play('pick'); X.say(null, nameOf(from) + ' fait la mission avec toi.', 3600); announce(); }
    else if (k === 'ml' && mine) { if (C.crew.delete(from)) X.say(null, nameOf(from) + ' quitte ta mission.', 2600, { quiet: true }); }
    else if (k === 'mh' && mine) help(from, d);
  });
  X.bus.on('horn', () => { const cur = C.cur; if (C.host && cur && cur.g === 'honk' && !foot.on && Math.hypot(me.x - cur.x, me.z - cur.z) < 26) { did = 1; net.event('mh', { to: C.host, i: cur.i, k: 'honk' }); } });

  C.tick = (dt, playing) => {
    const M = X.missions.M, clock = X.clock(); live = playing;
    if (M && M.st && shared(M.def)) { if ((annT -= dt) <= 0) announce(); for (const id of C.crew.keys()) if (!net.peers.has(id)) C.crew.delete(id); } else if (C.crew.size) C.crew.clear();
    for (const [id, p] of C.open) if (!net.peers.has(id) || clock - p.at > 12) { C.open.delete(id); seen.delete(id); }
    if (C.ask && (clock > C.ask.until || !C.open.has(C.ask.from) || M)) C.ask = null;
    // riding in a pack pays a little
    if (playing && !foot.on && me.v > 5 && !ui.modal) { let near = false; for (const p of net.peers.values()) if (!p.f && p.v > 4 && Math.hypot(p.x - me.x, p.z - me.z) < 35) near = true; if (near && (packT += dt) > 45) { packT = 0; G.money += 5; G.stat.pack = (G.stat.pack || 0) + 1; X.say(null, 'Roulage en bande : +5 €.', 2200); } }
    const cur = C.cur; if (!C.host || !cur) return;
    if (!net.peers.has(C.host) || net.status !== 'on' || clock - cur.at > 12) { X.say(null, cur.n + ' n’est plus là : sa mission continue sans toi.', 4200); return reset(); }
    goal.visible = playing && !cur.hid; if (!playing || ui.modal) return;
    if (cur.g === 'reach' && sent !== cur.i && !foot.on && Math.hypot(me.x - cur.x, me.z - cur.z) < cur.r && (!cur.hd || me.v < 1.5)) { sent = cur.i; sentT = clock; did = 1; net.event('mh', { to: C.host, i: cur.i, k: 'reach' }); X.audio.play('pick'); X.say(null, 'Tu y es : objectif atteint pour l’équipe.', 2800); }
    if (cur.g === 'pick' && cur.it) cur.it.forEach((it, k) => { if (!it) return X.unmark(k); X.mark(k, it[0], 1.3 + Math.sin(clock * 3 + k) * 0.2, it[1], '#ffffff', 0.6); if (!foot.on && Math.hypot(it[0] - me.x, it[1] - me.z) < 4.5) { cur.it[k] = 0; X.unmark(k); did = 1; net.event('mh', { to: C.host, i: cur.i, k: 'pick', n: k }); X.audio.play('pick'); } });
  };
  // where the GPS leads a member: the target of the step, or the leader himself when the step has none (a chase, a tail…)
  C.target = () => { const cur = C.cur; if (!C.host || !cur) return null; const p = net.peers.get(C.host); return cur.hid ? (p ? { x: p.x, z: p.z } : null) : { x: cur.x, z: cur.z }; };
  C.objective = () => { const cur = C.cur, t = C.target(); return C.host && cur ? [cur.s || cur.t, 'Avec ' + cur.n + ' · étape ' + (cur.i + 1) + '/' + cur.of + (t ? ' · ' + X.km(Math.hypot(t.x - me.x, t.z - me.z)) : '') + (cur.g === 'pick' && cur.it ? ' · ' + cur.it.filter(q => !q).length + '/' + cur.it.length : '') + (cur.hk ? ' · klaxon ' + cur.hk[0] + '/' + cur.hk[1] : '')] : null; };
  C.dots = out => { const cur = C.cur; if (!C.host || !cur) return; if (!cur.hid) out.push({ x: cur.x, z: cur.z, col: '#ffd24a', r: 6 }); if (cur.it) for (const it of cur.it) if (it) out.push({ x: it[0], z: it[1], col: '#fff', r: 3.5 }); };
  // the button offered for a few seconds when a friend starts a mission
  C.chips = add => { const a = C.ask; if (a && !C.host && !X.missions.M) add('Y', 'Faire la mission avec ' + a.n, () => C.join(a.from), true); };
  return C;
}
