// What a mission step can be. A step is a plain object written in src/content; it has ONE goal (how it is completed)
// and any number of modifiers (constraints that can make it fail, or companions that ride along).
//
// Common fields     to: place key   name: label of the target   text: objective line   done: line said when completed
//                   foot: true (must be done on foot)   door: true (target at the building front)   hidden: true (no GPS)
//                   timed: factor (time allowed, from the route length) or limit: seconds
// Goals             (default) reach the target; hold: seconds to stay stopped there, then optionally quiz / qte / talk
//                   pass: true      ride through without stopping            honk: n          sound the horn n times at the target
//                   collect: n      ride over n things spread around         search: n        find n things on foot
//                   tail: seconds   shadow a car of the traffic              chase: true|'gang'  lose a pursuer
//                   runner: {to}    catch someone who runs away, on foot     photo: true      frame the Arc in the viewfinder
//                   buy: {shop,item} walk into a shop and take the item      sit: seconds     sit on the terrace of the place
//                   shadow: {to}    follow someone on foot, unseen           canvass: n       talk to n passers-by
//                   smash: n        tip over n scooters with a punch         fight: {who,hp}  win a fist fight
//                   stunt: {…}      figures to pull off: wheelie / sto / air (metres), near / ramps (count), slide / burn (seconds), score (style points)
//                   flash: {kmh, n, radar}  be caught by n speed cameras above that speed (radar: index of one camera in particular; noFine: true)
//                   catch: {v}      catch up with a scooter that flees and stay on its tail
//                   scene: [[who, line]…] (+ ask: [question, [[answer, flag, reply, {money, debt}]…]])   a dialogue; the answer chosen sets a flag
//                   wreck: {type, n, v, armor, escort, mode, col}   ram vehicles that really drive until they stop for good (game/pilot.js)
//                   guard: {type, v, armor, waves, every, max}  a vehicle of ours drives to `to`; keep the attackers off it
//                   hunted: stars   get rid of that many stars (the def needs law: 1)      steal: {type, col}  take the car that waits at `to`
//                   rush: {type, n, v}   a race against cars that push back                fly: {r}  reach `to` in a helicopter   drop: {r, tower}  land there by parachute
// Conditions        if: 'flag' / unless: 'flag'   the step only exists when that answer was (not) given, in this mission or an earlier one
// Vehicle           veh: 'van' | 'car' | 'velo' | 'moto'   the step is done at the wheel of a vehicle lent for the job (the player is put in it)
// Modifiers         maxv / minv (+maxvFail, minvFail)   pax: {who, warn, fail}   fragile: hits allowed (+fragName, fragFail)
//                   quiet: walking speed limit (+quietFail)   carry: 'thing' (no riding while carrying)
//                   wing: true (two bikes follow)   lead: true|'van' (+via)   race: n rivals   actor / npc / suv: who waits at the target
// To add a kind of step: add a goal (or a modifier) below, name its field in goalOf, and use it in a mission.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// A pursuit is lost by distance (SHAKE metres for 2.5 s) or by time: a police patrol gives up after CHASE seconds without a catch
// (the same in free roaming: game/roam.js), a gang or hired men after GANG seconds. Each failure at the same step slows them (M.ease).
const CHASE = 20, GANG = 30, SHAKE = 70, cop = st => st.chase === true && !st.chaser, keep = st => (cop(st) ? CHASE : GANG);
export const goalOf = st => (st.scene ? 'scene' : st.wreck ? 'wreck' : st.guard ? 'guard' : st.hunted ? 'hunted' : st.fly ? 'fly' : st.drop ? 'drop' : st.steal ? 'steal' : st.rush ? 'rush' : st.stunt ? 'stunt' : st.flash ? 'flash' : st.catch ? 'catch' : st.fight ? 'fight' : st.smash ? 'smash' : st.buy ? 'buy' : st.sit ? 'sit' : st.shadow ? 'shadow' : st.canvass ? 'canvass' : st.chase ? 'chase' : st.tail ? 'tail' : st.collect || st.search ? 'gather' : st.honk ? 'honk' : st.runner ? 'runner' : st.photo ? 'photo' : 'reach');

// ------------------------------------------------------------------ goals
// enter(X, M, st)   tick(X, M, st, dt) -> true when done, a string to fail      on(X, M, st, event, data)   bits(X, M, st, out)
// flags: noGoal (no light column), noGps (no route)
// a chase by the police that lasts: they give up in the end, sooner at each new try
const lastOut = M => Math.max(35, 75 - 15 * (M.ease | 0));
export const GOALS = {
  // a scene between the characters, wherever the player is: lines [who, text], then possibly a question whose answers set flags
  scene: { noGoal: true, noGps: true, enter(X, M, st) { M.busy = 1; if (st.title) { const a = X.missions.act(M.def); if (a) X.ui.title(a[0], a[1]); } X.talk({ who: st.scene[0][0], say: st.scene, ask: st.ask }, () => { M.busy = 0; X.done(); }); }, tick() { } },
  reach: {
    enter(X, M, st) {
      const T = M.T; if (st.actor) { X.ext('motoP', T.x + 2.6, T.z + 1.2, 1.2); X.npc(st.actor, T.x + 3.4, T.z + 2.4, 2.4); } if (st.suv) X.ext('suv', T.x + 3, T.z + 1, 0.4, 0x101114);
      if (st.talk || st.npc) X.npc(st.talk ? st.talk.who : st.npc, T.x + Math.sin(T.a + 2.6) * 1.1, T.z + Math.cos(T.a + 2.6) * 1.1, T.a + Math.PI);
    },
    tick(X, M, st, dt) {
      const d = dist(X.me, M.T), walking = X.foot.on, after = () => { if (st.quiz && X.QUIZ[st.quiz]) return (M.busy = 1, X.quiz(st.quiz, () => { M.busy = 0; X.done(); })); if (st.talk) return (M.busy = 1, X.talk(st.talk, () => { M.busy = 0; X.done(); })); if (st.qte) return (M.busy = 1, X.qte(st.qte, () => { M.busy = 0; X.done(); })); return true; };
      if (!!st.foot !== walking) return; if (M.busy) return;
      if (st.foot) { if (d < 2.6 && Math.abs(X.foot.v) < 0.8) { if (!M.hold && st.holdText) X.say(M.def.from, st.holdText, 4200); M.hold += dt; if (M.hold >= Math.min(st.hold || 0.4, 3)) return after(); } else if (d >= 2.6) M.hold = 0; return; }
      if (d < (st.pass || st.minv ? 16 : 9)) { if (st.pass || st.minv || !st.hold) return true; if (X.me.v < 1.5) { if (!M.hold && st.holdText) X.say(M.def.from, st.holdText, 4200); M.hold += dt; if (M.hold >= Math.min(st.hold, 4)) return after(); } } else M.hold = 0;
    },
    bits(X, M, st, out) { if (!st.hidden) out.push(X.km(dist(X.me, M.T))); },
  },
  honk: { tick: (X, M, st) => M.honk >= st.honk, horn(X, M) { if (!X.foot.on && dist(X.me, M.T) < 26) { M.honk++; X.say(null, 'Pouêt ' + M.honk + '/' + M.st.honk, 1500, { quiet: true }); } }, bits(X, M, st, out) { out.push(X.km(dist(X.me, M.T)), 'klaxon ' + M.honk + '/' + st.honk); } },
  gather: {
    noGoal: true, noGps: true,
    enter(X, M, st) {
      const T = M.T; M.items = [];
      if (st.search) { const c = X.reach(T.x, T.z, 26).filter(q => Math.hypot(q[0] - T.x, q[1] - T.z) > 5 && X.world.kerb(q[0], q[1]) && !X.world.hit(q[0], q[1], 0.8)); for (let n = 0; M.items.length < st.search && c.length && n < 600; n++) { const q = c[Math.floor(Math.random() * c.length)]; if (!M.items.some(o => Math.hypot(o[0] - q[0], o[1] - q[1]) < 6)) M.items.push(q); } while (M.items.length < st.search) M.items.push([T.x + Math.sin(T.a) * (M.items.length + 1) * 1.5, T.z + Math.cos(T.a) * (M.items.length + 1) * 1.5]); }
      else { const c = X.nav.nodes.filter(n => { const d = Math.hypot(n[0] - T.x, n[1] - T.z); return d > 25 && d < 170 && Math.max(Math.abs(n[0]), Math.abs(n[1])) < X.world.lim - 40; }); for (let k = 0; k < st.collect && c.length; k++) M.items.push(c.splice(Math.floor(Math.random() * c.length), 1)[0]); }
    },
    tick(X, M, st) {
      const rad = st.search ? 1.9 : 4.5; M.items.forEach((it, k) => { if (!it) return; X.mark(k, it[0], (st.search ? 0.9 : 1.3) + Math.sin(X.clock() * 3 + k) * 0.2, it[1], '#ffffff', st.search ? 0.35 : 0.6); if ((!st.search || X.foot.on) && Math.hypot(it[0] - X.me.x, it[1] - X.me.z) < rad) { M.items[k] = null; X.unmark(k); M.got++; X.audio.play('pick'); X.say(null, (st.item || 'Objet') + ' ' + M.got + '/' + M.items.length, 1500, { quiet: true }); } });
      return M.got >= M.items.length;
    },
    bits(X, M, st, out) { out.push(M.got + '/' + M.items.length); },
  },
  tail: {
    noGoal: true, noGps: true,
    tick(X, M, st, dt) {
      const me = X.me; if (!M.tg || !M.tg.on) M.tg = X.traffic.veh.filter(q => q.on && !q.big && !q.moto && !q.velo).sort((a, b) => dist(a, me) - dist(b, me))[0]; if (!M.tg) return;
      const g = dist(M.tg, me); X.mark(0, M.tg.x, 2.6, M.tg.z, '#ff8a2a', 0.8); M.d2 = g;
      if (g < 9) { M.sus += dt; if (M.sus > 5) return 'Il t’a repéré dans son rétro. Une moto de 250 kilos, ça se voit.'; } else if (g > 78) { M.lost += dt; if (M.lost > 9) return 'Tu l’as perdu de vue.'; } else { M.lost = 0; M.okT += dt; if (M.okT >= st.tail) return true; }
    },
    bits(X, M, st, out) { out.push('filature ' + Math.round(M.okT) + '/' + st.tail + ' s' + (M.d2 < 9 ? ' · trop près !' : M.d2 > 78 ? ' · trop loin !' : '')); },
  },
  chase: {
    noGoal: true, noGps: true,
    enter(X, M, st) { const me = X.me, gang = st.chase === 'gang', back = X.foot.on ? 30 : 16; M.npc = X.ext(st.chaser || (gang ? 'scoot' : 'police'), me.x - Math.sin(me.a) * back, me.z - Math.cos(me.a) * back, me.a, st.chaser ? 0x101114 : gang ? 0xa6d21f : 0xf1f1ee); M.k = Math.max(0, X.trail.length - 6); M.grace = X.foot.on ? 10 : 4; X.say(null, st.chaser ? 'Ils démarrent derrière toi. File !' : gang ? 'Les Scootards démarrent. Remonte et file !' : 'Gyrophare dans le rétro. File !', 3500); X.bus.emit('chase', { on: true, gang }); },
    leave(X) { X.bus.emit('chase', { on: false }); },
    tick(X, M, st, dt) {
      const n = M.npc, me = X.me, trail = X.trail, gap = dist(n, me); if (n.bump > 2) { n.bump = 0; M.k = Math.max(0, M.k - 3); M.grace = Math.max(M.grace, M.stepT + 1.6); M.sus = 0; }          /* shoved: it loses ground */ if (X.ride.down) M.grace = Math.max(M.grace, M.stepT + 3.5);          /* a fall: they circle, they do not pounce */ const hold = gap < 11 && M.stepT < M.grace; M.k = Math.min(trail.length - 1, M.k + (hold ? 0 : dt * (12.4 + (M.def.chap || 0) * 0.2 + X.diff.chase) * (1 - 0.08 * Math.min(3, M.ease || 0)) / 3)); const a = trail[Math.floor(M.k)] || [n.x, n.z]; if (Math.hypot(a[0] - n.x, a[1] - n.z) > 0.5) n.a = Math.atan2(a[0] - n.x, a[1] - n.z); n.x += (a[0] - n.x) * Math.min(1, dt * 4); n.z += (a[1] - n.z) * Math.min(1, dt * 4);
      X.mark(0, n.x, 2.1, n.z, st.chase === 'gang' ? '#c8f03a' : Math.floor(X.clock() * 6) % 2 ? '#2a6bff' : '#ff2a2a', 0.45); if (gap > SHAKE) { M.okT += dt; if (M.okT > 2.5) return true; } else M.okT = 0;
      /* nobody keeps it up for ever: twenty seconds without a catch for a patrol, thirty for a gang */
      if (M.stepT > keep(st) && !(M.sus > 0)) { X.say(null, cop(st) ? 'Vingt secondes sans te rattraper : la patrouille abandonne.' : st.chaser ? 'Trente secondes que tu les promènes : ils décrochent.' : 'Trente secondes que tu les promènes : les Scootards lâchent l’affaire.', 3200, { quiet: true }); return true; }
      if (gap < 6 && M.stepT > M.grace) { M.sus += dt; if (M.sus > 2) { if (st.chase === 'gang') return 'Rattrapé par les Scootards. Ils gardent ton rétroviseur en souvenir.'; X.G.money = Math.max(0, X.G.money - 90); return 'Rattrapé. 90 € d’amende et un sermon sur le bruit.'; } } else M.sus = 0;
    },
    bits(X, M, st, out) { out.push('sème-les : ' + Math.min(SHAKE, Math.round(dist(M.npc, X.me))) + '/' + SHAKE + ' m · ou tiens ' + Math.max(0, Math.ceil(keep(st) - M.stepT)) + ' s'); },
  },
  // vehicles to put out of action: they drive for real, they push back, and each shock counts
  wreck: {
    noGoal: true, noGps: true,
    enter(X, M, st) { const w = st.wreck, me = X.me, P = X.pilots, at = w.at ? X.PL[w.at] : null; M.foes = []; M.mates = []; for (let i = 0; i < (w.n || 1); i++) { const p = at ? { x: at.x + (i % 2 ? 3.2 : 0), z: at.z + i * 6.5, a: at.a || 0 } : P.spot(me, 26 + i * 16, 48 + i * 22, i < 2); const e = P.add(w.type || 'suv', p, { mode: w.mode || 'flee', v: w.v || 15, col: w.col == null ? 0x101114 : w.col, armor: (w.armor || 1) * (1 + 0.15 * (X.diff.rival || 0) / 1.6) / (1 + 0.12 * Math.min(4, M.ease || 0)) }); if (w.mode !== 'wait') e.a = p.a + (w.mode === 'ram' ? 0 : Math.PI); M.foes.push(e); } for (let i = 0; i < (w.escort || 0); i++) M.mates.push(P.add('suv', P.spot(M.foes[0], 14, 40), { mode: 'ram', v: 19, col: 0x101114, armor: 1.1 })); X.bus.emit('race', { on: true }); if (st.say) X.say(st.say[0], st.say[1], 4600); },
    leave(X, M) { X.bus.emit('race', { on: false }); },
    tick(X, M, st, dt) { let near = 1e9, left = 0; M.foes.forEach((e, i) => { if (e.out) return X.unmark(i); left++; const d = dist(e, X.me); near = Math.min(near, d); X.mark(i, e.x, 2.7, e.z, '#ff3d5a', 0.7); }); M.mates.forEach((e, i) => { if (!e.out) X.mark(8 + i, e.x, 2.5, e.z, '#ff8a2a', 0.45); else X.unmark(8 + i); }); M.got = M.foes.length - left; if (!left) return true; if (near > 380 && st.wreck.mode !== 'wait') { M.lost += dt; if (M.lost > 14) return 'Il a disparu dans la circulation.'; } else M.lost = 0; },
    gps: (X, M) => { let b = null, bd = 1e9; for (const e of M.foes) if (!e.out) { const d = dist(e, X.me); if (d < bd) { bd = d; b = e; } } return b; },
    bits(X, M, st, out) { const l = M.foes.filter(e => !e.out).sort((a, b) => dist(a, X.me) - dist(b, X.me)); if (!l.length) return; const hp = Math.max(0, Math.min(1, l[0].dm ? l[0].dm.hp : 1)), n = Math.ceil(hp * 8); out.push((M.foes.length > 1 ? M.got + '/' + M.foes.length + ' · ' : '') + X.km(dist(l[0], X.me)), 'cible ' + '▮'.repeat(n) + '▯'.repeat(8 - n)); },
  },
  // one of ours on its way, others who want to stop it
  guard: {
    enter(X, M, st) { const g = st.guard, me = X.me, P = X.pilots, p = P.spot(me, 14, 30, true), e = M.van = P.add(g.type || 'van', p, { mode: 'go', to: { x: M.T.x, z: M.T.z }, v: g.v || 11, col: g.col == null ? 0xe9e7df : g.col, armor: (g.armor || 3) * (1 + 0.25 * Math.min(4, M.ease || 0)) }); e.friend = true; e.foe = false; M.foes = []; M.waves = g.waves || 3; M.next = 7; X.bus.emit('race', { on: true }); },
    leave(X) { X.bus.emit('race', { on: false }); },
    tick(X, M, st, dt) { const g = st.guard, v = M.van, P = X.pilots; X.mark(0, v.x, 3.3, v.z, '#49c8ff', 0.8); if (v.out) return st.guardFail || 'Le fourgon est hors d’usage. Et ce qu’il y avait dedans aussi.'; M.foes.forEach((e, i) => { if (!e.out) X.mark(1 + i, e.x, 2.6, e.z, '#ff3d5a', 0.6); else X.unmark(1 + i); }); if ((v.d.there && dist(v, M.T) < 26) || dist(v, M.T) < 20) return true; if (v.d.mode === 'wait' && !v.d.there) v.d.mode = 'go';
      const alive = M.foes.filter(e => !e.out).length; if (M.waves > 0 && alive < (g.max || 2) && (M.next -= dt) <= 0) { M.next = g.every || 11; M.waves--; const e = P.add('suv', P.spot(v, 50, 85), { mode: 'attack', target: v, v: 18, col: 0x101114, armor: 0.9 }); e.d.v = 18; M.foes.push(e); X.say(null, 'Un 4x4 arrive sur le fourgon. Pousse-le !', 2600, { quiet: true }); } if (dist(v, X.me) > 190) { M.lost += dt; if (M.lost > 10) return 'Tu as laissé le fourgon tout seul. Ils n’en demandaient pas tant.'; } else M.lost = 0; },
    gps: (X, M) => M.van, bits(X, M, st, out) { const n = Math.ceil(Math.max(0, M.van.dm ? M.van.dm.hp : 1) * 8); out.push('fourgon ' + '▮'.repeat(n) + '▯'.repeat(8 - n), X.km(dist(M.van, M.T)) + ' avant l’arrivée'); },
  },
  hunted: {
    noGoal: true, noGps: true, enter(X, M, st) { M.lv = Math.max(2, st.hunted - (M.ease | 0)); X.law.crime(M.lv, st.why || 'Toute la brigade est après toi.'); M.on = 0; },          // one star less at each new try
    tick(X, M, st, dt) { if (X.law.on) { M.on += dt; if (M.on > lastOut(M)) X.law.clear('Ils lâchent l’affaire. Tu as été plus têtu qu’eux.'); } else if (M.on > 1) return true; else if (M.stepT > 3) X.law.crime(M.lv, ''); }, bits(X, M, st, out) { const o = X.law.objective(); if (o) out.push(o[0].split(' ')[0], o[1] + (X.law.hidden > 0.4 ? '' : ' · ou tiens ' + Math.max(0, Math.ceil(lastOut(M) - M.on)) + ' s')); },
  },
  // a car that waits somewhere: take it. The next steps (veh: 'steal') are done at its wheel
  steal: {
    enter(X, M, st) { X.drive.endJob(false); const p = M.T, e = X.vehicle(st.steal.type, p.x, p.z, p.a, st.steal.col); X.drive.lendAt(e); M.car = e; }, tick: (X, M) => X.drive.cur === M.car, bits(X, M, st, out) { out.push(X.km(dist(X.me, M.T)), X.foot.on ? (X.touch ? 'monte dedans' : 'F près de la portière') : 'gare-toi à côté'); },
  },
  rush: {
    enter(X, M, st) { const r = st.rush, me = X.me, P = X.pilots, R = X.nav.route(me.x, me.z, M.T.x, M.T.z), sx = Math.sin(me.a), sz = Math.cos(me.a); M.riv = []; M.len0 = R.len; for (let i = 0; i < (r.n || 3); i++) { const l = [3.4, -3.4, 0, 3.4, -3.4][i], b = [1, 1, -7, -8, -8][i], x = me.x + sx * b + sz * l, z = me.z + sz * b - sx * l, ok = !X.world.hit(x, z, 1.4); const e = P.add(r.type || 'sport', ok ? { x, z, a: me.a } : P.spot(me, 12, 26), { mode: 'race', to: { x: M.T.x, z: M.T.z }, v: (r.v || 21) + X.diff.rival * 0.7 - i * 0.7 - 1.1 * Math.min(3, M.ease || 0), col: [0xd01c12, 0xe8a30c, 0x1257c8, 0xe9e9e5, 0x8fc31f][i], armor: 1.4 }); M.riv.push(e); } X.bus.emit('race', { on: true }); X.say(null, 'Trois, deux, un… Tous les coups sont permis.', 3000); },
    leave(X) { X.bus.emit('race', { on: false }); },
    tick(X, M, st) { const d = dist(X.me, M.T); let pos = 1; for (const [i, e] of M.riv.entries()) { if (e.out) { X.unmark(i); continue; } const q = dist(e, M.T); if (q < d) pos++; e.d.lead = Math.max(-0.24, Math.min(0.12, (q - d) / 170)); X.mark(i, e.x, 2.2, e.z, '#ff5fa2', 0.5); if (e.d.there && d > 20) return 'Il a passé la ligne avant toi. Valmont n’applaudit pas les deuxièmes.'; } M.pos = pos; return d < 15; },
    bits(X, M, st, out) { out.push(X.km(dist(X.me, M.T)), 'position ' + (M.pos || 1) + '/' + (M.riv.filter(e => !e.out).length + 1)); },
  },
  fly: {
    enter(X, M, st) { if (X.sky.mode !== 'heli') X.sky.lend(); M.gone = 0; }, gps: (X, M) => M.T,
    tick(X, M, st, dt) { const S = X.sky; if (S.mode !== 'heli') { if (S.mode !== 'out') M.gone += dt; if (M.gone > 5) return 'L’hélicoptère est rentré sans toi. La surprise aussi.'; return; } M.gone = 0; return Math.hypot(S.x - M.T.x, S.z - M.T.z) < (st.fly.r || 34); }, bits(X, M, st, out) { out.push(X.km(Math.hypot(X.me.x - M.T.x, X.me.z - M.T.z)) + ' à vol d’oiseau'); },
  },
  drop: {
    enter(X, M, st) { if (st.drop.tower && !X.sky.mode) X.sky.climb(false, true); M.air = X.sky.mode ? 1 : 0; }, gps: (X, M) => M.T,
    tick(X, M, st, dt) { const S = X.sky; if (S.mode === 'fall' || S.mode === 'chute') M.air = 2; if (S.mode || M.air < 2) { if (!S.mode && M.stepT > 6) return 'Tu devais sauter, pas redescendre par l’escalier.'; return; } if (X.ui.modal) return; return Math.hypot(X.me.x - M.T.x, X.me.z - M.T.z) < (st.drop.r || 40) ? true : 'Posé trop loin : ils t’ont vu arriver à pied.'; }, bits(X, M, st, out) { out.push('cible à ' + X.km(Math.hypot(X.me.x - M.T.x, X.me.z - M.T.z)), 'pose-toi à moins de ' + (st.drop.r || 40) + ' m'); },
  },
  runner: {
    noGoal: true, noGps: true,
    enter(X, M, st) { const T = M.T, q = X.PL[st.runner.to] || X.PL.qg, r = X.nav.route(T.x, T.z, q.x, q.z), s0 = Math.min(11, r.len * 0.1), q0 = X.along(r.pts, s0), g = X.person('thief', q0[0], q0[1], q0[2] + Math.PI); g.y = X.world.kerb(g.x, g.z); M.run = { g, path: r.pts, len: r.len, s: s0, go: false }; },
    tick(X, M, st, dt) {
      const r = M.run, g = r.g, walking = X.foot.on, gd = dist(g, X.me); if (!r.go && gd < (walking ? 15 : 30)) { r.go = true; X.say(null, walking ? 'Il t’a vu. Il détale !' : 'Il a entendu ta moto. Il détale ! Descends et cours.', 3200); }
      if (r.go) { r.s += dt * (3.6 + Math.min(4, M.def.chap || 0) * 0.1); const q = X.along(r.path, r.s); g.x = q[0]; g.z = q[1]; g.a = q[2]; g.ph += dt * 17; g.y = X.world.kerb(g.x, g.z); if (r.s >= r.len - 1) return 'Il a sauté dans un bus. Envolé.'; }
      X.mark(0, g.x, 2.3, g.z, '#ff5fa2', 0.4); if (walking && gd < 1.8) { X.say(null, 'Attrapé ! Il rend tout sans discuter.', 3000); return true; }
    },
    people: (X, M) => [M.run.g],
    bits(X, M, st, out) { out.push('rattrape-le'); },
  },
  photo: {
    tick(X, M, st) { const f = X.foot; if (!f.on) { M.view = M.aim = false; return; } M.view = dist(f, M.T) < 14; M.seen = M.view && X.sight(f.x, f.z); M.aim = M.seen && Math.abs(wrap(Math.atan2(-f.x, -f.z) - f.a)) < 0.16; },
    action(X, M) { if (!M.aim) return false; X.ui.flash(); X.audio.play('flash'); X.say(null, 'Clic. Bien cadré.', 2000); X.done(); return true; },
    bits(X, M, st, out) { if (X.foot.on) out.push(M.aim ? 'déclenche !' : !M.view ? 'approche-toi du halo' : !M.seen ? 'un immeuble cache l’Arc : déplace-toi' : 'tourne-toi pour centrer l’Arc'); },
  },
  buy: {
    enter(X, M, st) { M.inv0 = X.G.inv[st.buy.item] || 0; M.want = st.buy; },
    tick: (X, M, st) => (X.G.inv[st.buy.item] || 0) > M.inv0,
    bits(X, M, st, out) { out.push(X.foot.inside ? 'demande au comptoir' : 'entre par la porte'); },
  },
  sit: {
    tick(X, M, st, dt) { const f = X.foot; if (f.on && f.sit && dist(f, M.T) < 16) { M.hold += dt; if (M.hold >= st.sit) return true; } },
    bits(X, M, st, out) { out.push(X.foot.sit ? 'patience… ' + Math.max(0, Math.ceil(st.sit - M.hold)) + ' s' : 'prends une chaise en terrasse'); },
  },
  shadow: {
    noGoal: true, noGps: true,
    enter(X, M, st) { const T = M.T, q = X.PL[st.shadow.to] || X.PL.qg, r = X.nav.kerbPath(X.nav.route(T.x, T.z, q.x, q.z).pts); let len = 0; for (let i = 1; i < r.length; i++) len += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); const g = X.person('adj', r[0][0], r[0][1], 0); M.run = { g, path: r, len: Math.min(len, 170), s: 0 }; },
    tick(X, M, st, dt) {
      const r = M.run, g = r.g, gd = dist(g, X.me); if (M.stepT > 1.5) r.s += dt * 1.55; const q = X.along(r.path, r.s); g.x = q[0]; g.z = q[1]; g.a = q[2]; g.ph += dt * 6.8; g.y = X.world.kerb(g.x, g.z); M.d2 = gd; X.mark(0, g.x, 2.3, g.z, '#ff8a2a', 0.35);
      if (gd < (X.foot.on ? 5 : 14)) { M.sus += dt; if (M.sus > (X.foot.on ? 2.6 : 1.2)) return X.foot.on ? 'Il s’est retourné et t’a reconnu. Raté.' : 'Une moto qui suit un piéton au pas : il a compris.'; } else M.sus = Math.max(0, M.sus - dt);
      if (gd > 34) { M.lost += dt; if (M.lost > 7) return 'Tu l’as perdu dans la foule.'; } else M.lost = 0; return r.s >= r.len;
    },
    people: (X, M) => [M.run.g],
    bits(X, M, st, out) { out.push(M.d2 < 5 ? 'trop près !' : M.d2 > 34 ? 'trop loin !' : 'bonne distance'); },
  },
  canvass: {
    noGoal: true, noGps: true,
    on(X, M, st, ev, d) { if (ev !== 'ped:talk' || d.ped.asked === M.key) return; d.ped.asked = M.key; d.handled = true; M.got++; X.audio.play('pick'); X.say('passant', (st.lines || ['D’accord.'])[(M.got - 1) % (st.lines || [1]).length], 3600); },
    tick: (X, M, st) => M.got >= st.canvass,
    bits(X, M, st, out) { out.push(M.got + '/' + st.canvass, 'approche un passant, puis ' + X.keys.act); },
  },
  smash: {
    noGoal: true,
    enter(X, M, st) { const T = M.T, list = X.reach(T.x, T.z, 14).filter(q => Math.hypot(q[0] - T.x, q[1] - T.z) > 2.5 && !X.world.hit(q[0], q[1], 1.2)); M.scoots = []; for (let n = 0; M.scoots.length < st.smash && n < 500 && list.length; n++) { const q = list[Math.floor(Math.random() * list.length)]; if (!M.scoots.some(o => Math.hypot(o.x - q[0], o.z - q[1]) < 2.4)) M.scoots.push(X.ext('motoP', q[0], q[1], Math.random() * 6.28, 0xa6d21f)); } },
    on(X, M, st, ev, d) { if (ev !== 'punch') return; const s = M.scoots.filter(o => !o.down).sort((a, b) => Math.hypot(a.x - d.x, a.z - d.z) - Math.hypot(b.x - d.x, b.z - d.z))[0]; if (s && Math.hypot(s.x - d.x, s.z - d.z) < 1.7) { s.down = 1; s.side = Math.random() < 0.5 ? -1 : 1; M.got++; d.handled = true; X.audio.play('crash'); } },
    tick(X, M, st, dt) { M.scoots.forEach((s, k) => { if (s.down) { s.roll = (s.roll || 0) + (1.42 * s.side - (s.roll || 0)) * Math.min(1, dt * 8); X.unmark(k); } else X.mark(k, s.x, 1.9, s.z, '#c8f03a', 0.3); }); return M.got >= M.scoots.length; },
    bits(X, M, st, out) { out.push(M.got + '/' + M.scoots.length, X.keys.punch + ' près d’un scooter'); },
  },
  // figures: the tallies come from the style system (game/style.js) through the 'trick' events, plus what is in progress right now
  stunt: {
    noGoal: true, noGps: true,
    enter(X, M) { M.tr = { wheelie: 0, sto: 0, near: 0, air: 0, score: 0, slide: 0, burn: 0, ramps: 0, seen: {} }; },
    on(X, M, st, ev, d) { if (ev !== 'trick') return; const t = M.tr; if (d.k === 'near' || d.k === 'inter') t.near++; else if (d.k === 'ramp') { if (!t.seen[d.i]) { t.seen[d.i] = 1; t.ramps++; } } else if (t[d.k] !== undefined) t[d.k] = Math.max(t[d.k], d.v || 0); t.score += d.pts || 0; },
    val: (X, M, k) => Math.max(M.tr[k] || 0, k === 'score' ? M.tr.score + X.style.chain * 0 : X.style.live[k] || 0),
    tick(X, M, st) { for (const k in st.stunt) if (GOALS.stunt.val(X, M, k) < st.stunt[k]) return; return true; },
    bits(X, M, st, out) { const L = { wheelie: ['roue arrière', ' m'], sto: ['stoppie', ' m'], air: ['saut', ' m'], near: ['frôlés', ''], ramps: ['tremplins', ''], slide: ['glisse', ' s'], burn: ['burn', ' s'], score: ['style', ' pts'] }; for (const k in st.stunt) out.push(L[k][0] + ' ' + Math.floor(Math.min(st.stunt[k], GOALS.stunt.val(X, M, k)) * (k === 'slide' || k === 'burn' ? 10 : 1)) / (k === 'slide' || k === 'burn' ? 10 : 1) + '/' + st.stunt[k] + L[k][1]); },
  },
  // speed cameras: the 'flash' events come from game/spots.js
  flash: {
    enter(X, M, st) { M.fl = {}; const r = st.flash.radar != null && X.spots.radars[st.flash.radar], g = X.missions.goal; if (r) { Object.assign(M.T, { x: r.x, z: r.z, name: 'Radar · ' + r.name }); X.mk.put(g, r.x, r.z); X.mk.write(g.userData.lb, M.T.name, '#ffd24a'); } else g.visible = false; },
    on(X, M, st, ev, d) { if (ev !== 'flash' || d.v * 3.6 < st.flash.kmh || M.fl[d.i] || (st.flash.radar != null && d.i !== st.flash.radar)) return; M.fl[d.i] = 1; M.got++; X.audio.play('pick'); },
    gps: (X, M) => { if (M.st.flash.radar != null) return M.T; let best = null, bd = 1e9; X.spots.radars.forEach((r, i) => { const d = Math.hypot(r.x - X.me.x, r.z - X.me.z); if (!M.fl[i] && d < bd) { bd = d; best = r; } }); return best; },
    tick: (X, M, st) => M.got >= (st.flash.n || 1),
    bits(X, M, st, out) { out.push('flash ' + M.got + '/' + (st.flash.n || 1), 'à plus de ' + st.flash.kmh + ' km/h'); },
  },
  // a thief on a scooter: he follows a route across the quarter; stay within a few metres long enough and he gives up
  catch: {
    noGoal: true, noGps: true,
    enter(X, M, st) { const me = X.me, p0 = M.def.p0 || { x: me.x + Math.sin(me.a) * 30, z: me.z + Math.cos(me.a) * 30 }, far = X.nav.spare.concat(X.nav.far).sort((a, b) => Math.abs(Math.hypot(a.x - p0.x, a.z - p0.z) - 620) - Math.abs(Math.hypot(b.x - p0.x, b.z - p0.z) - 620))[Math.floor(Math.random() * 4)], r = X.nav.route(p0.x, p0.z, far.x, far.z); M.path = r.pts; M.len = r.len; M.s = 0; M.npc = X.ext('scoot', p0.x, p0.z, 0, 0x16171a); M.npc.top = X.color(0x16171a); M.npc.helm = X.color(0x16171a); X.bus.emit('race', { on: true }); },
    leave(X) { X.bus.emit('race', { on: false }); },
    tick(X, M, st, dt) {
      const n = M.npc, gap = dist(n, X.me); M.s += dt * (st.catch.v + X.diff.rival * 0.5) * (gap > 80 ? 0.5 : gap > 40 ? 0.82 : 1); const p = X.along(M.path, M.s); n.x = p[0] + Math.cos(p[2]) * 1.4; n.z = p[1] - Math.sin(p[2]) * 1.4; n.a = p[2]; n.roll = Math.sin(X.clock() * 2.3) * 0.12; X.mark(0, n.x, 2.3, n.z, '#ff5fa2', 0.5);
      if (gap < 6.5 && !X.foot.on) { M.hold += dt; if (M.hold > 2.6) { X.say(null, 'Il jette le sac et disparaît. Bien joué.', 3200); return true; } } else M.hold = Math.max(0, M.hold - dt * 0.4);
      if (M.s >= M.len - 3) return 'Il a filé par la porte Maillot. Envolé.'; if (gap > 160) { M.lost += dt; if (M.lost > 7) return 'Tu l’as perdu de vue.'; } else M.lost = 0;
    },
    bits(X, M, st, out) { out.push(X.km(dist(M.npc, X.me)), 'colle-lui au train ' + '▮'.repeat(Math.round(Math.min(1, M.hold / 2.6) * 5)) + '▯'.repeat(5 - Math.round(Math.min(1, M.hold / 2.6) * 5))); },
  },
  fight: {
    noGoal: true,
    enter(X, M, st) { const T = M.T, g = X.person(st.fight.who, T.x + Math.sin(T.a) * 5, T.z + Math.cos(T.a) * 5, T.a + Math.PI); M.foe = { g, hp: st.fight.hp, t: 2.2, wind: 0, stun: 0 }; M.hp = 4; X.bus.emit('fight', { on: true }); },
    leave(X) { X.bus.emit('fight', { on: false }); },
    on(X, M, st, ev, d) { const f = M.foe; if (ev !== 'punch' || f.hp <= 0) return; if (Math.hypot(f.g.x - d.x, f.g.z - d.z) < 1.25) { const two = Math.random() < 0.18 * X.sk('force'); f.hp -= two ? 2 : 1; f.stun = two ? 1 : 0.7; if (two) { X.ui.shake(); X.say(null, 'Coup double !', 900, { quiet: true }); } f.wind = 0; f.g.punch = 0; d.handled = true; X.audio.play('hit'); const a = X.foot.a, nx = f.g.x + Math.sin(a) * 0.9, nz = f.g.z + Math.cos(a) * 0.9; if (!X.world.hit(nx, nz, 0.4)) { f.g.x = nx; f.g.z = nz; } } },
    tick(X, M, st, dt) {
      const f = M.foe, g = f.g, me = X.foot; if (!me.on) return; if (f.hp <= 0) { g.lie = Math.min(1, (g.lie || 0) + dt * 4); return g.lie >= 1; }
      const dx = me.x - g.x, dz = me.z - g.z, d = Math.hypot(dx, dz); g.a += wrap(Math.atan2(dx, dz) - g.a) * Math.min(1, dt * 8); g.y = X.world.kerb(g.x, g.z);
      if (f.stun > 0) { f.stun -= dt; return; }
      if (f.wind > 0) { f.wind -= dt; g.punch = Math.min(1, 1 - f.wind / 0.6); if (f.wind <= 0) { g.punch = 0; f.t = 1.3 + Math.random() * 0.9; if (d < 1.55 && !me.down) { M.hp--; X.audio.play('hit'); X.ui.shake(); me.stun = 0.35; const px = me.x + dx / (d || 1) * 1.1, pz = me.z + dz / (d || 1) * 1.1; if (!X.world.hit(px, pz, 0.4)) { me.x = px; me.z = pz; } if (M.hp <= 0) return 'Tu t’es réveillé sur le trottoir. Il a gardé ta dignité en souvenir.'; } } return; }
      if (d > 1.15) { const sp = 3.1 * dt, nx = g.x + dx / d * sp, nz = g.z + dz / d * sp; if (!X.world.hit(nx, nz, 0.4)) { g.x = nx; g.z = nz; g.ph += dt * 12; } }
      f.t -= dt; if (f.t <= 0 && d < 1.7) f.wind = 0.6;                                           // he winds up: step back, or hit first
    },
    people: (X, M) => [M.foe.g],
    bits(X, M, st, out) { out.push('toi ' + '♥'.repeat(Math.max(0, M.hp)) + ' · lui ' + '♥'.repeat(Math.max(0, M.foe.hp)), X.keys.punch + ' ; recule quand il arme'); },
  },
};

// ------------------------------------------------------------------ modifiers
// active when their field is present on the step; tick returns a string to fail the mission
// the speed not to fall under: a little lower at each new try
const floorOf = (M, st) => st.minv - Math.min(2.5, (M.ease | 0) * 1.1);
export const MODS = {
  maxv: { tick(X, M, st, dt) { if (X.foot.on) return; if (X.me.v > st.maxv + 0.6) { M.over += dt; if (M.over > 2.2) return st.maxvFail || 'Trop vite.'; } else M.over = Math.max(0, M.over - dt * 2); }, bits(X, M, st, out) { out.push('max ' + Math.round(st.maxv * 3.6) + ' km/h'); } },
  minv: { tick(X, M, st, dt) { if (X.foot.on || dist(X.me, M.T) <= 14) return; const lo = floorOf(M, st); if (X.me.v > lo + 2) M.armed = 1; if (M.armed && X.me.v < lo) { M.under += dt; if (M.under > (st.minvT || 2.6) + (M.ease | 0)) return st.minvFail || 'Trop lent.'; } else M.under = Math.max(0, M.under - dt * 2); }, bits(X, M, st, out) { out.push('min ' + Math.round(floorOf(M, st) * 3.6) + ' km/h'); } },
  pax: {
    tick(X, M, st, dt) { if (X.foot.on) return; const r = X.ride, lean = r.prof && !r.prof.two ? Math.abs(r.lean) / 0.045 * 0.66 : Math.abs(r.lean);       /* in a car or a van what counts is how hard it corners */ M.pax = Math.max(0, M.pax + dt * (Math.max(0, lean - 0.4) * 3.2 + Math.max(0, Math.abs(r.pitch) - 0.03) * 16 + (r.wh > 0.2 || r.air ? 1.2 : 0) - 0.16) + (M.bang ? 0.5 : 0)); if (M.pax > 0.55 && !M.said) { M.said = 1; X.say(null, st.pax.warn, 2600); } if (M.pax < 0.3) M.said = 0; if (M.pax >= 1) return st.pax.fail; },
    bits(X, M, st, out) { const n = Math.round((1 - Math.min(1, M.pax)) * 5); out.push((st.pax.who || 'Passager') + ' ' + '▮'.repeat(n) + '▯'.repeat(5 - n)); },
  },
  fragile: { tick(X, M, st) { if (!M.bang) return; M.hits++; if (M.hits > st.fragile) return st.fragFail || 'Cassé.'; X.say(null, (st.fragName || 'Colis') + ' : choc ' + M.hits + '/' + st.fragile + ' toléré', 2400); }, bits(X, M, st, out) { out.push((st.fragName || 'Colis') + ' ' + (st.fragile - M.hits + 1) + ' vie(s)'); } },
  quiet: { tick(X, M, st, dt) { const f = X.foot; if (!f.on || dist(f, M.T) > 34) return; if (Math.abs(f.v) > st.quiet) { M.over += dt; if (M.over > 0.7) return st.quietFail || 'Trop de bruit.'; } else M.over = 0; }, bits(X, M, st, out) { out.push(X.foot.slow ? 'au pas ✓' : 'passe au pas : ' + X.keys.slow); } },
  carry: { bits(X, M, st, out) { out.push('tu portes : ' + st.carry); } },
  wing: {
    enter(X, M) { const me = X.me; M.wing = [X.ext('moto', me.x, me.z, me.a), X.ext('moto', me.x, me.z, me.a)]; },
    tick(X, M, st, dt) { const r = X.ride, trail = X.trail; M.wing.forEach((w, k) => { const p = trail[Math.max(0, trail.length - 4 - k * 3)] || [r.x, r.z]; w.a = Math.atan2(p[0] - w.x, p[1] - w.z) || r.a; w.x += (p[0] + (k ? 1.4 : -1.4) - w.x) * Math.min(1, dt * 3); w.z += (p[1] - w.z) * Math.min(1, dt * 3); }); },
  },
  lead: {
    enter(X, M, st) { const me = X.me; let pts = [[me.x, me.z]]; for (const k of (st.via || []).concat([st.to])) { const q = X.PL[k] || X.PL.qg, r = X.nav.route(pts[pts.length - 1][0], pts[pts.length - 1][1], q.x, q.z); pts = pts.concat(r.pts.slice(1)); } M.path = pts; M.s = 14; M.npc = X.ext(X.traffic.types[st.lead] ? st.lead : 'moto', me.x, me.z, me.a); },
    tick(X, M, st, dt) { const n = M.npc, gap = dist(n, X.me); M.s += dt * (gap > 42 ? 2.5 : 10.5); const p = X.along(M.path, M.s); n.x = p[0]; n.z = p[1]; n.a = p[2]; X.mark(0, n.x, 3.1, n.z, '#49c8ff', 0.7); if (gap > 95) { M.lost += dt; if (M.lost > 7) return 'Tu as perdu le guide. Il ne répond pas au téléphone en roulant.'; } else M.lost = 0; },
  },
  race: {
    enter(X, M, st) { const me = X.me, n = st.race === true ? 1 : st.race, r = X.nav.route(me.x, me.z, M.T.x, M.T.z); M.path = r.pts; M.rivals = []; for (let k = 0; k < n; k++) M.rivals.push({ e: X.ext(st.rival || 'moto', me.x, me.z, me.a, [null, 0xc0c4c8, 0x8a8f96][k]), s: 4 + k * 5, v: (st.pace || 10.4 + Math.min(8, M.def.chap || 0) * 0.22) + X.diff.rival * (st.rival === 'velo' ? 0.25 : 1) - k * 0.55 }); M.npc = M.rivals[0].e; X.say(['rival', 'tonio'].includes(M.def.from) ? M.def.from : null, n > 1 ? 'Trois, deux, un…' : 'Tu vois le feu ? Moi je ne vois plus le tien.', 3000); X.bus.emit('race', { on: true }); },
    leave(X) { X.bus.emit('race', { on: false }); },
    tick(X, M, st, dt) { const d = dist(X.me, M.T); let ahead = 0; for (const [k, q] of M.rivals.entries()) { q.s += dt * q.v; const p = X.along(M.path, q.s), e = q.e; e.x = p[0] + (k ? Math.cos(p[2]) * (k === 1 ? 1.6 : -1.6) : 0); e.z = p[1] - (k ? Math.sin(p[2]) * (k === 1 ? 1.6 : -1.6) : 0); e.a = p[2]; X.mark(k, e.x, 3.1, e.z, '#ff5fa2', 0.6); const rd = Math.hypot(e.x - M.T.x, e.z - M.T.z); if (rd < d) ahead++; if (rd < 6 && d > 12) return M.rivals.length > 1 ? 'Un rival a coupé la ligne avant toi.' : 'Il est arrivé avant toi. Il a déjà posté la vidéo.'; } M.pos = ahead + 1; },
    bits(X, M, st, out) { out.push('position ' + (M.pos || 1) + '/' + (M.rivals.length + 1)); },
  },
};
export const modsOf = st => Object.keys(MODS).filter(k => st[k] != null && st[k] !== false);
