/* Scenes shot in the street: the characters of a dialogue stand around the player, the camera goes from one to the next, two black bands close the
   picture and the words come at its foot. screens.talk() drives it: open(people), line(who) at each line, close(). Nothing here decides anything:
   without it a dialogue is the plain card it used to be (inside a shop, in the air). */
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function makeCine(X) {
  const { me, foot, ride, world, traffic } = X, C = { on: false, cam: null, cast: [], n: 0 }; let shot = null, t = 0;
  const post = (x, z, r) => { const c = X.crash.probe(x, z, r); return !!c && c.kind !== 'ped'; }, free = (x, z) => !world.hit(x, z, 0.45) && !post(x, z, 0.4), clear = (x, z) => !world.hit(x, z, 0.35) && !post(x, z, 0.35);
  C.can = () => !foot.inside && !(X.sky && X.sky.mode) && !X.roam.cam;
  // who: the characters who speak (and 'bleu', the player, who is already there); given: those the mission already put in the street
  C.open = (who, given) => {
    if (C.on || !C.can()) return; C.on = true; C.n = 0; t = 0; document.body.classList.add('cine'); C.cast = []; C.own = []; const names = [...new Set(who)].filter(w => w && w !== 'bleu').slice(0, 6), have = given || [];
    /* the stage: the nearest bit of pavement with room for everybody (the street if there is none). The player's bike stays where it is; he stands with the others */
    let best = null; const open = (x, z, r) => { for (let k = 0; k < 8; k++) if (!free(x + Math.sin(k * 0.785) * r, z + Math.cos(k * 0.785) * r)) return false; return free(x, z); };
    for (let d = 0; d < 34 && !best; d += 1.5) for (let k = 0, n = d ? Math.ceil(d * 2.2) : 1; k < n; k++) { const a = me.a + k / n * 6.283, x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d, walk = world.kerb(x, z) > 0.02 && world.kerb(x + 1, z) > 0.02 && world.kerb(x - 1, z) > 0.02; if ((walk || d > 24) && open(x, z, names.length > 3 ? 1.9 : 1.5)) { best = { x, z }; break; } }
    if (!best) best = { x: me.x + Math.sin(me.a) * 1.6, z: me.z + Math.cos(me.a) * 1.6 }; const given1 = names.map(w => have.find(n => n.who === w)).find(Boolean), A = Math.random() * 6.28; if (given1) { best = { x: (given1.x + me.x) / 2, z: (given1.z + me.z) / 2 }; if (Math.hypot(given1.x - me.x, given1.z - me.z) > 6) best = { x: given1.x + Math.sin(given1.a) * 0.8, z: given1.z + Math.cos(given1.a) * 0.8 }; } C.at = { x: best.x, z: best.z, a: A };
    const m = names.length + 1, r = m > 4 ? 1.55 : m > 2 ? 1.3 : 0.85; names.forEach((w, i) => { let p = have.find(n => n.who === w); if (!p) { const b = A + (i + 1) / m * 6.283; p = X.person(w, best.x + Math.sin(b) * r, best.z + Math.cos(b) * r, b + Math.PI); C.own.push(p); } C.cast.push(p); });
    const b = given1 ? Math.atan2(best.x - given1.x, best.z - given1.z) : A; C.me = Object.assign(X.person('bleu', best.x + Math.sin(b) * r, best.z + Math.cos(b) * r, b + Math.PI), { top: foot.top, leg: foot.leg, skin: foot.skin, me: true }); C.own.push(C.me); C.rid = X.bike.rider.visible; X.bike.rider.visible = false;
  };
  const head = p => [p.x, (p.y || 0) + 1.56, p.z];
  // one shot: where the camera starts, where it drifts to, what it looks at
  const pick = who => {
    const s = C.cast.find(p => p.who === who) || (who === 'bleu' || !who ? C.me : C.cast[0]) || C.me, others = C.cast.concat(C.me).filter(p => p !== s), o = others[C.n % Math.max(1, others.length)] || C.me, k = C.n++, H = head(s), out = [], sees = (x, z) => { const dx = H[0] - x, dz = H[2] - z, l = Math.hypot(dx, dz); /* nothing in the way, and nothing near the lens either: a trunk half a metre away hides the whole picture */ for (let q = 0.3; q < l; q += 0.3) { const px = x + dx / l * q, pz = z + dz / l * q, r = Math.min(0.55, 0.12 + q * 0.16); if (world.hit(px, pz, 0.15) || post(px, pz, r)) return false; } return clear(x, z); };
    const add = (x, y, z, look, fov, dx, dz) => { if (sees(x, z)) out.push({ x, y, z, look, fov, dx, dz }); }, f = Math.atan2(C.at.x - s.x, C.at.z - s.z), g = [1, -1][k % 2];
    const wide = () => { for (const r of [5.4, 4.2, 3.2]) for (const q of [0.9, -0.9, 2.2, -2.2, 3.1, 0.35, -0.35, 1.5, -1.5]) { const b = C.at.a + Math.PI + q * g; add(C.at.x + Math.sin(b) * r, 1.35, C.at.z + Math.cos(b) * r, [C.at.x, 1.15, C.at.z], 46, Math.cos(b) * 0.35, -Math.sin(b) * 0.35); } };
    const close = r => { for (const q of [0.42, -0.42, 0.75, -0.75, 0, 1.15, -1.15]) { const b = f + q * g; add(s.x + Math.sin(b) * r, H[1] + 0.02, s.z + Math.cos(b) * r, [H[0], H[1] - 0.06, H[2]], 34, -Math.sin(b) * 0.09, -Math.cos(b) * 0.09); } };
    const over = () => { const dx = o.x - s.x, dz = o.z - s.z, l = Math.hypot(dx, dz) || 1; for (const w of [0.62, -0.62]) add(o.x + dx / l * 1.15 + dz / l * w * g, H[1] + 0.1, o.z + dz / l * 1.15 - dx / l * w * g, [H[0], H[1] - 0.12, H[2]], 34, -dx / l * 0.06, -dz / l * 0.06); };
    if (k === 0 || k % 5 === 4) wide(); if (!out.length && k % 3 === 1) over(); if (!out.length) close(k % 2 ? 1.5 : 1.9); if (!out.length) over(); if (!out.length) wide(); return out[0] || { x: me.x - Math.sin(me.a) * 3.5, y: 2, z: me.z - Math.cos(me.a) * 3.5, look: H, fov: 50, dx: 0, dz: 0 };
  };
  C.line = (who, text) => { if (!C.on) return; C.say = who; shot = pick(who); t = 0; C.cut = true; if (text) X.audio.play('voice', { who, n: Math.min(20, Math.round(text.length / 5)) }); };
  C.close = () => { if (!C.on) return; C.on = false; C.cam = null; shot = null; if (C.rid && !foot.on && !(X.drive && X.drive.cur)) X.bike.rider.visible = true; C.own = []; C.cast = []; document.body.classList.remove('cine'); };
  C.tick = dt => { if (!C.on || !shot) return; t += dt; const sp = C.cast.find(p => p.who === C.say) || C.me; for (const p of C.cast) { p.clip = p === sp ? 'talk' : undefined; const T = p === sp ? C.me : sp, a = Math.atan2(T.x - p.x, T.z - p.z); p.a += wrap(a - p.a) * Math.min(1, dt * 5); } { const q = C.me, a = Math.atan2(sp.x - q.x, sp.z - q.z); if (sp !== q) q.a += wrap(a - q.a) * Math.min(1, dt * 4); q.clip = sp === q ? 'talk' : undefined; } C.cam = { pos: [shot.x + shot.dx * t, shot.y, shot.z + shot.dz * t], look: shot.look, fov: shot.fov, cut: C.cut }; C.cut = false; };
  C.people = out => { for (const p of C.own || []) out.push(p); };
  return C;
}
