// The twenty rare machines that sleep in the streets (content/bikes.js, `street`). Each stands on a pavement in its own colours until the
// player walks up and takes it. A theft brings a patrol: caught, the machine goes to the pound (and back to its street); shaken off
// (or after twenty seconds of fruitless chase), it is the player's for good and joins his other bikes in « Pilote & moto ».
import { Pool, bakeModel, colour } from '../engine/uber.js';
import { RARES } from '../content/bikes.js';
import { buildBike } from '../engine/moto.js';

export function makeRares(X, scene) {
  const { G, D, world, foot, ride } = X, R = { list: [], hot: null }; G.rare = G.rare || {};
  // where one stands: on the pavement beside the street nearest to its address, clear of walls
  const park = (hx, hz) => { let best = null; for (const r of D.r) { if (r.c > 3) continue; for (let i = 0; i + 3 < r.p.length; i += 2) { const ax = r.p[i], az = r.p[i + 1], bx = r.p[i + 2], bz = r.p[i + 3], mx = (ax + bx) / 2, mz = (az + bz) / 2, d = Math.hypot(mx - hx, mz - hz); if (d > 170 || (best && d >= best.d)) continue; const L = Math.hypot(bx - ax, bz - az); if (L < 8) continue;
        for (const s of [1, -1]) { const nx = (bz - az) / L * s, nz = -(bx - ax) / L * s; let done = false; for (let o = r.w / 2 + 0.9; o < r.w / 2 + 3.4 && !done; o += 0.4) { const x = mx + nx * o, z = mz + nz * o; if (world.kerb(x, z) > 0.02 && !world.hit(x, z, 1.0)) { best = { x, z, a: Math.atan2(bx - ax, bz - az) + 0.5 * s, d }; done = true; } } if (done) break; } } } return best; };
  for (const b of RARES) { const p = park(b.street[0], b.street[1]); if (p) R.list.push({ id: b.id, b, x: p.x, z: p.z, a: p.a, mesh: null }); }
  const free = r => { const m = r.mesh; if (!m) return; m.g.dispose(); m.mesh.dispatchEvent({ type: 'dispose' }); scene.remove(m.mesh); r.mesh = null; };
  /* a parked machine never moves: it is baked into one mesh with the material of the traffic, so that nothing is compiled when one comes into sight */
  const make = r => { const m = buildBike(X.custom.spec(r.id), 3), white = { r: 1, g: 1, b: 1 }; if (m.rider) m.rider.removeFromParent(); m.update({ x: 0, y: 0, z: 0, a: 0, v: 0 }, 0.016); m.group.position.set(0, 0, 0); m.group.rotation.set(0, 0, 0); const q = m.mats, P = new Pool(bakeModel(m.group, k => (k === q.screen ? { skip: true } : { tint: k === q.paint || k === q.paintD ? 1 : 0, lamp: k === q.head ? 1 : k === q.tail ? 2 : 0, colour: k === q.paint || k === q.paintD ? white : undefined })), X.traffic.fleet, 1, { iA: 4, iB: 4, iD: 4, i0: '4c', i1: '4c', i2: '4c', i3: '4c' }, { cast: true, also: 1 });
    P.a.iA.set([r.x, world.kerb(r.x, r.z), r.z, r.a]); P.a.iB.set([0.13, 0, 0, 0]); P.a.iD.set([0, 0, 0, 1.1]); colour(P.a.i0, 0, q.paint.color); P.n = 1; P.flush(); scene.add(P.mesh); m.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); r.mesh = P; };
  R.left = () => R.list.filter(r => !G.bikes.includes(r.id));
  R.count = () => R.list.filter(r => G.bikes.includes(r.id)).length;
  R.offer = () => { if (!foot.on || foot.inside || foot.sit || X.missions.M || X.drive.cur || R.hot) return null; const r = R.left().find(q => Math.hypot(q.x - foot.x, q.z - foot.z) < 2.8); return r ? { id: 'rare:' + r.id, label: 'Voler « ' + r.b.name + ' »', fn: () => R.steal(r) } : null; };
  R.steal = r => { if (G.bikes.includes(r.id)) return; const prev = G.bike; free(r); if (X.gear) X.gear.off(); G.bikes.push(r.id); G.rare[r.id] = 1; G.bike = r.id; X.tune();
    Object.assign(ride, { x: r.x, z: r.z, a: r.a, v: 0, lean: 0, steer: 0, down: null }); ride.dir = r.a; ride.ev.length = 0; foot.mount(); R.hot = { id: r.id, prev, t: 0 };
    X.roam.addHeat(3); X.bus.emit('alarm', { x: r.x, z: r.z }); X.audio.play('thud'); G.stat.stolen = (G.stat.stolen || 0) + 1;
    X.say(null, 'Tu files sur « ' + r.b.name + ' ». L’alarme a sonné : tiens vingt secondes sans te faire rattraper et elle est à toi. Ton autre moto rentre au garage.', 7000); X.keep(false); };
  // called by the patrol when it ends: caught (returns the fine and the officer's words), or not
  R.busted = () => { const h = R.hot; if (!h) return null; const r = R.list.find(q => q.id === h.id); R.hot = null; G.bikes.splice(G.bikes.indexOf(h.id), 1); delete G.rare[h.id]; G.bike = G.bikes.includes(h.prev) ? h.prev : G.bikes[0] || 'gt'; X.tune();
    return [150, 'Vol de moto : 150 € d’amende, et « ' + r.b.name + ' » repart à la fourrière. Elle retournera dormir ' + r.b.where + '.']; };
  R.cleared = () => { const h = R.hot; if (!h) return; R.hot = null; const r = R.list.find(q => q.id === h.id), n = R.count(); G.xp += 40; X.audio.play('ok');
    X.say(null, '« ' + r.b.name + ' » est à toi (' + n + '/' + R.list.length + ' motos rares). Elle est dans « Pilote & moto » et chez Lélé, avec les autres.' + (n === R.list.length ? ' Tu les as toutes !' : ''), 6500); X.save(); };
  let scan = 0;
  R.tick = dt => { if (R.hot) { R.hot.t += dt; if (R.hot.t > 26 && !X.roam.patrol) R.cleared(); }
    if ((scan -= dt) > 0) return; scan = 0.5; const me = X.me;
    for (const r of R.list) { const d = G.bikes.includes(r.id) ? 1e9 : Math.hypot(r.x - me.x, r.z - me.z); if (!r.mesh && d < 240) make(r); else if (r.mesh && d > 340) free(r); } };
  R.dots = dots => { for (const r of R.left()) dots.push({ x: r.x, z: r.z, col: '#ff7ab8', r: 4, near: true }); };
  return R;
}
