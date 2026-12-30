// The mission runner: what is on offer and where, starting a mission, walking through its steps, medals and pay.
// The steps themselves (goals and modifiers) live in steps.js; the missions are data in src/content.
import { GOALS, MODS, goalOf, modsOf } from './steps.js';
import { ACTS } from '../content/activities.js';

const KIND_COL = ['#ffb23f', '#49c8ff', '#6fe08a', '#c58bff', '#3fd6c0', '#ffffff', '#ff7a59', '#ff3d5a'];        // story, side job, generated job, time trial, activity, something that just happened in the street, long job of the large map
export const MED = ['', 'Bronze', 'Argent', 'Or'];

export function makeMissions(X, C) {
  const { G, PL, nav, mk, me, foot, ride, world } = X, { STORY, CHAPTERS, sides, genDef, TRIALS } = C;
  let M = null, offers = [], seq = 0; const extra = [];                    // extra: offers added from outside (game/events.js), each { def, kind: 5, p, until }
  const halos = Array.from({ length: 36 }, () => mk.beacon('#ffb23f')), goal = mk.beacon('#ffd24a', 7);
  // an activity at one of its five levels, as a mission
  const actDef = (a, lv) => { const k = a.make(lv); return { id: 'act:' + a.id + ':' + lv, act: a.id, lv, title: a.title + ' · niveau ' + (lv + 1), from: a.from, reward: k.reward, brief: k.brief, tod: k.tod, wx: k.wx, win: lv < 4 ? 'Niveau ' + (lv + 1) + ' validé. Le suivant t’attend au même endroit, et il paie mieux.' : 'Niveau maximum. Tu peux revenir battre ton temps.', build: ctx => k.steps(ctx) }; };
  const actLevel = id => Math.min(4, (G.act && G.act[id]) || 0);
  const trials = TRIALS.map(t => ({ id: t.id, title: t.title, from: 'ste', reward: 60, brief: t.brief, win: 'Chrono enregistré. Reviens le battre quand tu veux.', trial: 1, pace: t.pace, at: t.at, build: () => t.via.map((v, i) => ({ to: Array.isArray(v) ? null : v, at: Array.isArray(v) ? v : null, name: i === t.via.length - 1 ? 'Arrivée' : 'Passage ' + (i + 1), text: i === t.via.length - 1 ? 'Dernière ligne droite : l’arrivée' : 'Point de passage ' + (i + 1) + ' sur ' + t.via.length, pass: true })) }));
  const defOf = id => (String(id).startsWith('act:') ? actDef(ACTS.find(a => a.id === id.split(':')[1]), +id.split(':')[2] || 0) : String(id).startsWith('gen:') ? genDef(parseInt(id.slice(4), 10) || 1) : STORY.find(m => m.id === id) || trials.find(m => m.id === id) || (C.GRAND || []).find(m => m.id === id) || (C.AFFAIR || []).find(m => m.id === id) || C.all.find(m => m.id === id));
  const xpOf = def => (def.aff ? 45 + def.n * 15 : def.story ? 30 + def.chap * 15 : def.grand ? 90 : def.trial ? 20 : def.act ? 30 + def.lv * 12 : def.event ? 20 : C.xp[def.id] || 25);
  const nextStory = () => STORY.find(m => m.chap === G.chap && !G.done[m.id]) || null;
  // the story of its own (content/story-5.js): one mission after the other, once the very first job is done
  const nextAffair = () => (C.AFFAIR && (G.chap > 0 || Object.keys(G.done).length) ? C.AFFAIR.find(m => !G.done[m.id]) || null : null);
  const spots = nav.spare.concat(['opera', 'chatelet', 'republique', 'oberkampf', 'bastille', 'nation', 'pigalle', 'montmartre', 'trocadero', 'invalides', 'montparnasse', 'denfert', 'italie', 'bercy', 'belleville', 'batignolles', 'javel', 'alesia', 'stmichel'].map(k => PL[k]));
  // a save from an earlier version may sit on a finished chapter: move on to the first unfinished one
  const normalize = () => { while (G.chap < CHAPTERS.length - 1 && STORY.filter(m => m.chap === G.chap).every(m => G.done[m.id])) G.chap++; };

  // ---------- what is on offer, and where ----------
  function refresh() {
    const next = nextStory(), list = [], used = [];
    if (next) list.push({ def: next, kind: 0 }); { const a = nextAffair(); if (a && PL[a.at]) list.push({ def: a, kind: 7, p: PL[a.at] }); }
    { const missed = STORY.find(m => m.coup && m.chap < G.chap && !G.done[m.id]); if (missed) list.push({ def: missed, kind: 0 }); }        // a coup added to a chapter already finished (an older save) stays on offer
    if (G.chap >= 1 || !next) { const pool = sides.map(m => [X.hash(m.id + G.gn), m]).sort((a, b) => a[0] - b[0]).slice(0, 2).map(q => q[1]); list.push({ def: pool[0], kind: 1 }, { def: pool[1], kind: 1 }, { def: genDef(G.gn), kind: 2 }); for (const t of trials) list.push({ def: t, kind: 3, p: PL[t.at] }); for (const a of ACTS) if (G.chap >= a.chap && PL[a.at]) list.push({ def: actDef(a, actLevel(a.id)), kind: 4, p: PL[a.at], icon: a.icon });
      for (const g of C.GRAND || []) if (!G.done[g.id] && PL[g.at]) list.push({ def: g, kind: 6, p: PL[g.at] }); }                   // the long jobs of the large map: each at its own place, until it is done
    for (let i = extra.length - 1; i >= 0; i--) if (X.clock() > extra[i].until) extra.splice(i, 1); for (const o of extra) list.push(o);
    offers = list.map(o => {
      if (o.p) return o; let k = X.hash(o.def.id) % spots.length;
      if (!o.kind) { let bd = 1e9; spots.forEach((s, i) => { const d = Math.hypot(s.x - me.x, s.z - me.z); if (d > 45 && d < bd) { bd = d; k = i; } }); } else { let bd = 1e9; const h = X.hash(o.def.id + G.gn); spots.forEach((s, i) => { const d = Math.hypot(s.x - me.x, s.z - me.z), sc = Math.abs(d - 220 - (h + i * 37) % 260); if (d > 60 && sc < bd && !used.includes(i)) { bd = sc; k = i; } }); }      // side jobs: a few hundred metres away, not across the whole map
      while (used.includes(k) || list.some(q => q.kind === 7 && Math.hypot(spots[k].x - q.p.x, spots[k].z - q.p.z) < 14) || Math.hypot(spots[k].x - me.x, spots[k].z - me.z) < 30) k = (k + 1) % spots.length; used.push(k); o.p = spots[k]; return o;
    });
    halos.forEach((h, i) => { const o = offers[i]; h.visible = !!o && !M; if (!o) return; mk.put(h, o.p.x, o.p.z); mk.tint(h, KIND_COL[o.kind]); mk.write(h.userData.lb, (o.kind ? o.kind === 3 ? '⏱ ' : o.kind === 4 ? o.icon + ' ' : o.kind === 5 ? '! ' : o.kind === 6 ? '✪ ' : o.kind === 7 ? '◆ ' : '' : '★ ') + o.def.title, KIND_COL[o.kind]); });
  }

  // ---------- running a mission ----------
  const STEP0 = () => ({ view: false, seen: false, aim: false, stepT: 0, hold: 0, said: 0, over: 0, under: 0, armed: 0, pax: 0, hits: 0, honk: 0, okT: 0, sus: 0, lost: 0, got: 0, d2: 0, items: null, path: null, s: 0, run: null, busy: 0, tg: null, wing: null, npc: null, rivals: null, foe: null, scoots: null, want: null, pos: 0 });
  // from: a checkpoint of the save ({ key, i, flags, t, cr, par }) — the same mission, taken up again at the step where the player left it
  function start(def, from) {
    if (M || !def) return; const key = from && from.key ? String(from.key) : def.id + '.' + (++seq) + '.' + Date.now().toString(36), rg = X.rng(X.hash(key)); { const i = extra.findIndex(o => o.def === def); if (i >= 0) extra.splice(i, 1); }
    M = { def, key, steps: def.build({ rng: rg, pick: a => a[Math.floor(rg() * a.length)] }), i: -1, crashes: from ? from.cr | 0 : 0, t0: X.clock() - (from ? +from.t || 0 : 0), par: from ? +from.par || 0 : 0, goal: null, mods: [], flags: from ? Object.assign({}, from.flags) : {} };
    halos.forEach(h => (h.visible = false)); X.ui.offer(null); X.ui.mission = { title: def.title, brief: def.brief, from: def.from }; X.say(def.from, def.brief, 9000, { brief: true });
    X.bus.emit('mission:start', { def, resumed: !!from }); if (def.tod || def.wx != null) X.bus.emit('tod', { to: def.tod, wx: def.wx || 0 });
    const i0 = from ? Math.max(0, Math.min(from.i | 0, M.steps.length - 1)) : 0; step(i0); if (from && M) X.say(null, 'Partie reprise : « ' + def.title + ' », étape ' + (M.i + 1) + ' sur ' + M.steps.length + '.', 5200);
  }
  // what the automatic save can take up again: the missions of the game (not a race between friends, a time trial or something that just happened in the street)
  const savable = def => !!def && !def.party && !def.trial && !def.event && !!defOf(def.id);
  const resume = cp => { const def = cp && defOf(cp.id); if (M || !savable(def)) return false; start(def, cp); return !!M; };
  function leave() { if (!M || !M.goal) return; X.pilots.clear(); if (M.goal.leave) M.goal.leave(X, M, M.st); for (const k of M.mods) if (MODS[k].leave) MODS[k].leave(X, M, M.st); }
  function step(i) {
    leave(); X.clearActors(); while (i < M.steps.length && ((M.steps[i].if && !X.has(M.steps[i].if)) || (M.steps[i].unless && X.has(M.steps[i].unless)))) i++;          // steps that depend on an answer
    if (i >= M.steps.length) return end(true);
    const par0 = M.par, st = M.steps[i], p = st.at ? { x: st.at[0], z: st.at[1], a: 0, name: st.name || 'Passage' } : st.scene || (!st.to && (st.stunt || st.flash || st.tail || st.wreck || st.hunted || st.runner)) ? { x: me.x, z: me.z, a: me.a, name: st.name || '' } : PL[st.to] || PL.qg, T = { x: p.x, z: p.z, a: p.a || 0, name: st.name || p.name };
    if (st.foot) { const q = (st.sit && X.roam.terraceAt(st.to)) || X.standAt(p, st.door); T.x = q.x; T.z = q.z; T.a = q.a; }
    Object.assign(M, STEP0(), { i, st, T, goal: GOALS[goalOf(st)], mods: modsOf(st), ease: fails[M.def.id + ':' + i] || 0 });
    X.crash.plot = st.wreck || st.guard || st.rush || st.hunted ? 0.5 : 1; X.traffic.calm = st.minv ? 0.6 : 0;          /* a step that forbids slowing down finds the streets half empty */
    if (st.scene) { /* a scene changes nothing to who sits where */ } else if (st.veh) { X.drive.job(st.veh, st.wreck && st.wreck.at ? PL[st.wreck.at] : st.to && !st.chase ? T : null); const e = X.drive.cur; if (e && e.dm) { e.dm.hp = Math.max(0.7, e.dm.hp); e.fuse = 0; } } else X.drive.endJob(!st.foot);                    // a vehicle lent for this step; given back when the next one is not at its wheel
    const R = nav.route(me.x, me.z, T.x, T.z);
    M.limit = (st.limit ? st.limit + (st.stunt || st.flash ? 0 : Math.max(0, R.len - 400) / 9) : st.timed ? 14 + R.len / 8.2 * st.timed : st.fuelTight || st.fuel ? 30 + R.len / 6 : 0) * (st.stunt || st.flash ? 1 : X.diff.time);          // a fixed limit is meant from the place: the ride to it, when it is far, is added
    M.par += M.def.trial ? R.len / M.def.pace : st.foot ? 22 + (st.search || 0) * 9 + (st.sit || 0) + (st.canvass || 0) * 7 + (st.smash || 0) * 4 + (st.fight ? 20 : 0) + (st.shadow ? 100 : 0) : st.tail ? st.tail + 18 : st.chase ? 28 : st.collect ? (st.limit || 150) * 0.6 : st.stunt || st.flash || st.catch ? (st.limit || 120) * 0.5 : R.len / 8.6 * (st.veh === 'velo' ? 1.6 : 1) * X.diff.par + 7 + (st.hold || 0);
    goal.visible = !st.hidden && !M.goal.noGoal; mk.put(goal, T.x, T.z, !!st.foot); mk.write(goal.userData.lb, T.name, '#ffd24a');
    M.hint = st.hidden ? ' Indice : ' + nav.compass(T.x, T.z) + ' de l’Arc de Triomphe, du côté de « ' + p.name + ' ».' : '';
    for (const k of M.mods) if (MODS[k].enter) MODS[k].enter(X, M, st); if (M.goal.enter) M.goal.enter(X, M, st);
    X.ui.mission.step = st.text + M.hint; X.ui.mission.n = (i + 1) + '/' + M.steps.length; M.i = i; if (i > 0 || st.hidden) X.say(null, st.text + M.hint, 6000, { quiet: i > 0 && !st.hidden });
    X.bus.emit('mission:step', { def: M.def, st, i });
    // every step is a checkpoint: the save keeps the mission, its step and the answers given so far, and where the player stands
    G.cp = savable(M.def) ? { id: M.def.id, key: M.key, i, flags: Object.assign({}, M.flags), t: Math.round(X.clock() - M.t0), cr: M.crashes, par: Math.round(par0) } : null; X.keep(!!G.cp);
  }
  function done() { if (!M) return; const st = M.st; if (st.give && st.give.skill && !G.skill[st.give.skill]) { G.skill[st.give.skill] = 1; G.gift = (G.gift | 0) + 1; G.focus = 100; X.tune(); X.audio.play('level'); X.ui.alert('Nouvelle compétence', 'Sang-froid', X.touch ? 'Le bouton SANG-FROID ralentit le temps quelques secondes.' : 'La touche C ralentit le temps quelques secondes.', 'Offert par Vera'); } if (st.boom) X.wreck.stage(st.boom, me.x, me.z, me.a); X.audio.play('pick'); if (st.done) X.say(M.def.from, st.done, 6000); step(M.i + 1); }
  // A failure does not send the player back to the first step: the card that follows offers the step again from where it began
  // (the checkpoint written when it started), and from the second failure at the same step, a way round it. quit: the player gave up.
  const fails = {};
  function end(ok, why, quit) { X.traffic.calm = 0; X.crash.plot = 1;
    leave(); const def = M.def, t = X.clock() - M.t0, crashes = M.crashes, par = M.par, cp0 = !ok && !quit && G.cp && G.cp.id === def.id ? Object.assign({}, G.cp) : null, at0 = G.at ? JSON.parse(JSON.stringify(G.at)) : null, nSteps = M.steps.length, goal0 = goalOf(M.st); X.clearActors(); goal.visible = false; M = null; X.ui.mission = null; X.drive.endJob(false);
    X.bus.emit('mission:end', { def, ok }); if (def.tod || def.wx != null) X.bus.emit('tod', { to: null }); G.cp = null;
    if (def.party) { X.keep(); return refresh(); }                   // a race between friends: the party module does the counting
    if (!ok) { X.audio.play('fail');
      if (!cp0) { X.say(def.from, why || 'Mission ratée.', 7000); X.say(null, quit ? 'Mission abandonnée. Le halo reste là : tu peux la reprendre.' : 'Mission ratée. Le halo reste là : tu peux la retenter.', 5000, { quiet: true }); X.keep(); return refresh(); }
      const k = def.id + ':' + cp0.i, tries = fails[k] = (fails[k] || 0) + 1, again = (cp, back) => { if (M) return; G.cp = null; if (back && at0) X.putBack(at0); start(def, cp); };
      /* while the card is up the save still holds the step and the place where it began: a page closed (or thrown out by the phone) at
         that moment comes back to the step, not to the start of the mission */
      G.cp = cp0; if (at0) G.at = at0; X.save(); refresh();
      return X.screens.failed({ def, why: why || 'Mission ratée.', i: cp0.i, n: nSteps, tries, chase: goal0 === 'chase', retry: () => again(cp0, true), skip: tries >= 2 && cp0.i < nSteps - 1 ? () => again(Object.assign({}, cp0, { i: cp0.i + 1, cr: (cp0.cr | 0) + 2 }), false) : null, quit: () => { G.cp = null; X.keep(); } }); }
    gift(def);
    const again = !!G.done[def.id], medal = def.trial ? (t <= par ? 3 : t <= par * 1.25 ? 2 : 1) : crashes === 0 && t <= par ? 3 : t <= par * 1.4 && crashes <= 1 ? 2 : 1, clean = G.clean > 0 ? 1.1 : 1, best = G.best[def.id], record = def.trial && (!best || t < best);
    const pay = Math.round((1 + 0.06 * X.sk('bag')) * Math.max(def.reward * 0.2, def.reward * (again ? 0.5 : 1) * (1 + (medal - 1) * 0.125) * clean - crashes * 15)), xp = again ? Math.round(xpOf(def) / 3) : xpOf(def), lv0 = X.level();
    const slate = def.debt && !again ? Math.min(G.debt || 0, def.debt) : 0; if (slate) G.debt -= slate;
    G.money += pay; G.xp += xp; G.done[def.id] = (G.done[def.id] || 0) + 1; G.medal[def.id] = Math.max(G.medal[def.id] || 0, medal); if (record) G.best[def.id] = Math.round(t * 10) / 10; if (G.clean > 0) G.clean--; if (def.gen) G.gn += 2; else if (def.act) { G.act = G.act || {}; G.act[def.act] = Math.max(G.act[def.act] || 0, def.lv + 1); } else if (def.event) G.stat.events = (G.stat.events || 0) + 1; else if (!def.story && !def.trial) G.gn++; G.stat.streak = crashes ? 0 : (G.stat.streak || 0) + 1;
    let up = false, fin = null; if (def.story && !again && def.chap === G.chap && STORY.filter(m => m.chap === G.chap).every(m => G.done[m.id])) { fin = C.ENDINGS[G.chap] || null; if (G.chap < CHAPTERS.length - 1) { G.chap++; up = true; normalize(); } }
    if (def.end && !again) fin = C.ENDING5(X.has); X.audio.play('ok'); X.bus.emit('mission:won', { def, medal, pay, x: me.x, z: me.z }); X.keep(true); refresh();
    X.screens.result({ def, medal, t, par, crashes, pay, xp, again, record, best, slate, debt: G.debt, clean: clean > 1, rank: X.level() !== lv0 ? X.level() : '', next: () => { if (fin) X.screens.ending(fin, () => { if (def.end) X.screens.credits(); if (up) X.screens.story(G.chap); }); else if (up) X.screens.story(G.chap); } });
  }
  // what a mission of the story gives the first time, on top of its pay
  const gift = def => { const g = def.gives; if (!g || G.done[def.id]) return; if (g.bonus) G.bonus = (G.bonus | 0) + g.bonus; if (g.money) G.money += g.money; if (g.car) X.progress.add(g.car[0], g.car[1]); };
  const lose = why => { if (M) end(false, why); }, fail = why => { if (M) end(false, why, true); };          // lose: a step went wrong (the card offers it again); fail: the player gives up
  // a mission won in a friend's crew (game/coop.js): the same pay as a first time, and it counts in this career too.
  // An activity only moves on when its level was the one in reach; a generated job leaves the player's own list alone.
  function credit(id, medal) {
    const def = defOf(id); if (!savable(def)) return null; const again = !!G.done[def.id], pay = Math.round(def.reward * (again ? 0.5 : 1)), xp = again ? Math.round(xpOf(def) / 3) : xpOf(def), lv0 = X.level();
    const slate = def.debt && !again ? Math.min(G.debt || 0, def.debt) : 0; if (slate) G.debt -= slate;
    gift(def); G.money += pay; G.xp += xp; G.done[def.id] = (G.done[def.id] || 0) + 1; G.medal[def.id] = Math.max(G.medal[def.id] || 0, Math.max(1, Math.min(3, medal | 0))); if (def.act && def.lv <= actLevel(def.act)) { G.act = G.act || {}; G.act[def.act] = Math.max(G.act[def.act] || 0, def.lv + 1); }
    let up = false, fin = null; if (def.story && !again && def.chap === G.chap && STORY.filter(m => m.chap === G.chap).every(m => G.done[m.id])) { fin = C.ENDINGS[G.chap] || null; if (G.chap < CHAPTERS.length - 1) { G.chap++; up = true; normalize(); } }
    if (def.end && !again) fin = C.ENDING5(X.has);
    X.keep(true); if (!M) refresh(); return { def, pay, xp, again, slate, rank: X.level() !== lv0 ? X.level() : '', next: () => { if (fin) X.screens.ending(fin, () => { if (def.end) X.screens.credits(); if (up) X.screens.story(G.chap); }); else if (up) X.screens.story(G.chap); } };
  }

  function tick(dt, bang) {
    const st = M.st; M.stepT += dt; M.bang = bang;
    if (M.limit && M.stepT > M.limit) return lose(M.def.late || C.LATE[M.def.id] || (st.fuelTight || st.fuel ? 'Panne sèche. Tu pousses.' : 'Trop tard.'));
    M.needVeh = !!st.veh && !(X.drive.cur && X.drive.cur.job); if (st.veh) { const e = X.drive.cur && X.drive.cur.job ? X.drive.cur : X.drive.jobAt(); if (e && e.dm && (e.dm.burnt || (M.needVeh && e.dm.hp <= 0))) return lose('Ton véhicule est une épave. On n’ira plus loin avec ça.'); } if (M.needVeh) return;                 // the step is done at the wheel of the lent vehicle: nothing counts until the player is back in it
    for (const k of M.mods) { const r = MODS[k].tick && MODS[k].tick(X, M, st, dt); if (typeof r === 'string') return lose(r); if (!M || M.st !== st) return; }
    const r = M.goal.tick && M.goal.tick(X, M, st, dt); if (typeof r === 'string') return lose(r); if (r === true && M && M.st === st) done();
  }
  // what the objective card shows under the title
  function bits() {
    const st = M.st, out = []; if (M.limit) out.push('⏱ ' + X.fmt(Math.max(0, M.limit - M.stepT))); if (M.def.trial) out.push('chrono ' + X.fmt(X.clock() - M.t0));
    if (M.goal.bits) M.goal.bits(X, M, st, out); for (const k of M.mods) if (MODS[k].bits) MODS[k].bits(X, M, st, out); return out;
  }
  const people = () => (M && M.goal.people ? M.goal.people(X, M) : []);
  // events of the world that a step may be waiting for (a punch, a passer-by spoken to, the horn, the action key)
  const on = (ev, d) => { if (!M) return; if (M.goal.on) M.goal.on(X, M, M.st, ev, d); };
  for (const ev of ['punch', 'ped:talk', 'trick', 'flash']) X.bus.on(ev, d => on(ev, d));
  const horn = () => { if (M && M.goal.horn) M.goal.horn(X, M); }, action = () => !!(M && M.goal.action && M.goal.action(X, M));
  const gpsTarget = () => { if (!M) return null; const st = M.st; if (M.needVeh) return X.drive.jobAt(); if (M.goal.gps) return M.goal.gps(X, M); if (st.hidden || M.goal.noGps) return null; return !st.foot && foot.on && !st.veh ? ride : M.T; };
  const stop = () => { G.cp = null; if (M) { leave(); X.clearActors(); M = null; goal.visible = false; X.ui.mission = null; X.drive.endJob(false); } };

  normalize(); refresh();
  return { act: def => (def.aff && C.ACTS5 ? C.ACTS5[def.act] : null), affair: C.AFFAIR || [], get M() { return M; }, get offers() { return offers; }, extra, actLevel, halos, goal, trials, defOf, nextStory, nextAffair, refresh, start, resume, savable, credit, done, fail, lose, tick, bits, people, horn, action, gpsTarget, stop, normalize, KIND_COL };
}
