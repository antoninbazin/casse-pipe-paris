// Playing together in a room: races between friends (anyone launches one, everybody not busy lines up), a call to gather where
// somebody is, and a GPS that follows a friend. Everything rides on the room's event channel (net.event); positions come from net.peers.
// A race is an ordinary one-step mission built on the fly, so the GPS, the finish column and the objective card all work as usual.
export function makeParty(X, net) {
  const { G, me } = X, P = { follow: null, race: null }, clean = s => String(s || '').slice(0, 24), num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  if (!net) return Object.assign(P, { tick() { }, start() { return false; }, rally() { return false; }, peers: () => [], goto() { }, join: () => false, chips() { } });
  const fmt = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') + '.' + Math.floor(t * 10 % 10);
  const PRIZES = [120, 70, 40], rank = () => (P.race ? P.race.fin.slice().sort((a, b) => a.t - b.t) : []);
  P.peers = () => [...net.peers].map(([id, p]) => ({ id, name: clean(p.n) || 'Pilote', d: Math.hypot(p.x - me.x, p.z - me.z), x: p.x, z: p.z, foot: !!p.f })).sort((a, b) => a.d - b.d);
  // GPS towards a friend, kept on him while he moves
  P.goto = id => { P.follow = id; const p = net.peers.get(id); if (p) { X.phone.pin = { x: p.x, z: p.z }; X.say(null, 'GPS réglé sur ' + (clean(p.n) || 'ton pote') + '. Il le suit tant que tu n’es pas arrivé.', 3600, { quiet: true }); } };
  // beside a friend at once: the bike is put on a free spot next to him (not in the middle of one's own mission, nor at the wheel of something borrowed)
  let joinT = -1e9;
  P.join = id => {
    const q = net.peers.get(id), nm = clean(q && q.n) || 'ton pote'; if (!q) return false; const p = { x: q.tx == null ? q.x : q.tx, z: q.tz == null ? q.z : q.tz, a: q.ta == null ? q.a : q.ta };      /* where he really is (the last position received), not where his picture has got to */ if (X.missions.M) { X.say(null, 'Finis d’abord ta mission : après, tu le rejoins d’un coup.', 3000); return false; }
    if (X.drive.cur || X.foot.inside || X.ride.down) { X.say(null, X.drive.cur ? 'Rends d’abord ce véhicule.' : 'Pas maintenant.', 2400); return false; } if (performance.now() - joinT < 1500) { X.say(null, 'Une seconde, tu viens d’arriver.', 2000); return false; }
    const W = X.world, T = X.traffic, sx = Math.sin(p.a), sz = Math.cos(p.a), cx = Math.cos(p.a), cz = -Math.sin(p.a), free = (x, z) => !W.hit(x, z, 0.9) && !T.hit(x, z, 0.9) && Math.max(Math.abs(x), Math.abs(z)) < W.lim - 4; let at = null;
    for (const [b, l] of [[-4, 0], [-3, 2.2], [-3, -2.2], [0, 2.6], [0, -2.6], [-7, 0], [4, 0], [-10, 0], [-6, 3], [-6, -3], [7, 0]]) { const x = p.x + sx * b + cx * l, z = p.z + sz * b + cz * l; if (free(x, z)) { at = { x, z }; break; } }
    for (let r = 4; r <= 26 && !at; r += 2.5) for (let k = 0; k < 12 && !at; k++) { const a = p.a + Math.PI + k * Math.PI / 6, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (free(x, z)) at = { x, z }; }      /* he stands in a doorway or between parked cars: the nearest clear spot around */
    if (!at) { X.say(null, 'Pas de place à côté de ' + nm + ' : suis le GPS.', 3000); P.goto(id); return false; }
    joinT = performance.now(); X.ui.fade(() => { if (X.foot.on) X.foot.mount(); Object.assign(X.ride, { x: at.x, z: at.z, a: p.a, dir: p.a, v: 0, lean: 0, steer: 0 }); X.missions.refresh(); }); P.ask = null; if (P.follow === id) { P.follow = null; X.phone.pin = null; }
    net.event('here', { to: id }); X.audio.play('pick'); X.say(null, 'Te voilà à côté de ' + nm + '.', 3000); return true;
  };
  // the button offered for a while when somebody calls everyone
  P.chips = add => { const a = P.ask; if (a && X.clock() < a.until && net.peers.has(a.id) && !X.missions.M) add('', 'Rejoindre ' + a.n, () => P.join(a.id), true); };
  // "everybody here": the others get a waypoint on the caller
  P.rally = () => { if (net.status !== 'on') return false; net.event('rally', { n: G.name, x: Math.round(me.x), z: Math.round(me.z) }); X.say(null, 'Appel lancé : tes potes ont un repère sur toi.', 3200, { quiet: true }); return true; };
  // a race to a point: the waypoint of the phone if there is one, else a place of the quarter at a fair distance
  P.start = () => {
    if (net.status !== 'on' || P.race || X.missions.M) return false; let to = X.phone.pin ? { x: X.phone.pin.x, z: X.phone.pin.z, name: 'Ton repère' } : null;
    if (!to) { const far = Object.values(X.PL).filter(p => { const d = Math.hypot(p.x - me.x, p.z - me.z); return d > 450 && d < 950; }); const p = far[Math.floor(Math.random() * far.length)] || X.PL.qg; to = { x: p.x, z: p.z, name: p.name }; }
    const r = { id: Math.random().toString(36).slice(2, 8), n: G.name, x: Math.round(to.x), z: Math.round(to.z), to: clean(to.name), wait: 10 }; net.event('race', r); begin(r, true); return true;
  };
  const begin = (r, mine) => {
    if (P.race) return; P.race = { id: r.id, by: clean(r.n), x: num(r.x), z: num(r.z), name: clean(r.to) || 'Arrivée', wait: Math.max(3, Math.min(20, num(r.wait, 10))), t: 0, on: false, fin: [], done: false, shown: 0 };
    X.audio.play('ok'); X.say(null, (mine ? 'Course lancée' : P.race.by + ' lance une course') + ' jusqu’à « ' + P.race.name + ' ». Départ dans ' + P.race.wait + ' secondes' + (X.missions.M ? ' (finis ta mission pour en être).' : ' : en selle !'), 7000);
  };
  const def = R => ({ id: 'party:' + R.id, title: 'Course entre potes', from: 'ste', reward: 0, party: 1, brief: 'Premier à « ' + R.name + ' ». Tous les coups de klaxon sont permis.', win: 'Arrivée franchie.', build: () => [{ at: [R.x, R.z], name: 'Arrivée', text: 'Course entre potes : fonce jusqu’à « ' + R.name + ' »', pass: true }] });
  net.on((k, d, from) => {
    if (!d) return;
    if (k === 'race') begin(d, false);
    else if (k === 'fin' && P.race && d.id === P.race.id) { P.race.fin.push({ n: clean(d.n), t: num(d.t, 999) }); const r = rank(), i = r.findIndex(q => q.n === clean(d.n)); X.say(null, clean(d.n) + ' arrive ' + (i === 0 ? 'premier' : (i + 1) + 'e') + ' en ' + fmt(num(d.t)) + '.', 4200); }
    else if (k === 'rally') { if (!X.missions.M) { X.phone.pin = { x: num(d.x), z: num(d.z) }; P.follow = null; P.ask = { id: from, n: clean(d.n, 14), until: X.clock() + 40 }; } X.audio.play('pick'); X.say(null, clean(d.n) + ' rassemble tout le monde : ' + (X.missions.M ? 'après ta mission, rejoins-le depuis le bouton 👥.' : 'le GPS t’y conduit, ou touche « Rejoindre ' + clean(d.n, 14) + ' ».'), 5200); }
  });
  X.bus.on('mission:end', e => {
    const R = P.race; if (!R || !e.def.party) return;
    if (e.ok) { const t = Math.round(R.t * 10) / 10; R.fin.push({ n: G.name, t, me: 1 }); net.event('fin', { id: R.id, n: G.name, t }); const place = rank().findIndex(q => q.me), prize = PRIZES[place] || 20; G.money += prize; X.save(); X.say(null, 'Tu finis ' + (place === 0 ? 'premier' : (place + 1) + 'e') + ' en ' + fmt(t) + ' : +' + X.euro(prize) + '.', 6000); } else R.gave = 1;
    R.done = true; R.left = 25;
  });
  P.tick = dt => {
    if (P.follow) { const p = net.peers.get(P.follow); if (!p || !X.phone.pin) P.follow = null; else { X.phone.pin.x = p.x; X.phone.pin.z = p.z; } }
    const R = P.race; if (!R) return;
    if (!R.on) { R.wait -= dt; const s = Math.ceil(R.wait); if (s !== R.shown && s <= 3 && s > 0) { R.shown = s; X.audio.play('pick'); X.say(null, s + '…', 900, { quiet: true }); } if (R.wait <= 0) { R.on = true; if (X.missions.M || X.foot.inside) { X.say(null, 'La course est partie sans toi.', 3000, { quiet: true }); R.done = true; R.left = 60; } else { X.audio.play('horn'); X.missions.start(def(R)); } } return; }
    if (!R.done) { R.t += dt; if (!X.missions.M) { R.done = true; R.left = 25; } return; }
    R.left -= dt; if (R.left <= 0) { const r = rank(); if (r.length > 1) X.say(null, 'Classement : ' + r.slice(0, 6).map((q, i) => (i + 1) + '. ' + q.n + ' ' + fmt(q.t)).join(' · '), 9000); P.race = null; }
  };
  return P;
}
