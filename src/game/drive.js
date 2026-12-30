// Taking a vehicle that is not yours: a parked car, or a car, a scooter or a bicycle stopped in the traffic.
// While one is driven, `ride` (the physics) belongs to it and the player's own bike waits where it was left (drive.home).
// A theft makes the player wanted for a while: patrols keep coming until they are lost long enough, or until the fine.
import { PROFILE } from '../engine/ride.js';

const KIND = { city: 'car', hatch: 'car', saloon: 'car', estate: 'car', suv: 'car', coupe: 'car', kangoo: 'car', taxi: 'car', van: 'van', sport: 'sport', cabrio: 'car', retro: 'car', micro: 'car', ev: 'car', limo: 'car', pickup: 'car', poste: 'car', ambul: 'van', police: 'patrol', bus: 'bus', truck: 'truck', benne: 'truck', moto: 'moto', velo: 'velo' , motoP: 'moto', scootP: 'moto', scoot: 'moto', scootL: 'moto', motoS: 'moto', motoT: 'moto', motoC: 'moto', motoA: 'moto', motoF: 'moto', motoM: 'moto', motoG: 'moto', motoV: 'moto', motoAP: 'moto' };
const RIDDEN = { motoP: 'moto', scootP: 'scoot', moto: 'moto', scoot: 'scoot', motoAP: 'motoA', motoA: 'motoA', motoF: 'motoF', motoM: 'motoM', motoG: 'motoG', motoS: 'motoS', motoT: 'motoT', motoC: 'motoC' }, EMPTY = { moto: 'motoP', scoot: 'scootP', motoA: 'motoAP' };          // a two-wheeler with somebody on it / left at the kerb
// what each kind is called on screen, and the fine when caught with it
export const WORDS = { car: ['la voiture', 'cette voiture', 250], sport: ['la supercar', 'cette supercar', 600], van: ['la camionnette', 'cette camionnette', 250], bus: ['le bus', 'ce bus', 700], truck: ['le camion', 'ce camion', 450], patrol: ['la voiture de police', 'cette voiture de police', 900], moto: ['le deux-roues', 'ce deux-roues', 150], scoot: ['le scooter', 'ce scooter', 150], velo: ['le vélo', 'ce vélo', 60] };
const WANTED = 150;                                                        // seconds of police attention after a theft

export function makeDrive(X) {
  const { ride, traffic, foot, world, bike, G } = X, D = { cur: null, home: null, left: [], actors: [], wanted: 0 };
  // what could be taken from where the player stands: { o, src } from the street, or { e } for a vehicle left earlier
  D.target = () => {
    if (!foot.on || foot.fly || foot.inside || foot.sit || foot.down > 0) return null;
    for (const e of D.left) if ((e.job || !X.missions.M) && Math.hypot(e.x - foot.x, e.z - foot.z) < e.len / 2 + 1.6) return { e, kind: e.kind }; if (X.missions.M) return null;
    const t = traffic.nearVehicle(foot.x, foot.z, 1.2); if (!t || !KIND[t.o.type.key]) return null; t.kind = KIND[t.o.type.key]; return t;
  };
  D.take = t => {
    if (!t || D.cur) return; let e = t.e;
    if (!e) { const i = traffic.take(t.o); if (!i) return; e = X.vehicle(i.key, i.x, i.z, i.a); e.col = i.col; e.kind = KIND[i.key]; D.actors.push(e); D.wanted = WANTED; X.roam.addHeat(3); if (i.key === 'police') { D.wanted = 0; X.law.crime(3, 'Tu viens de voler une voiture de police. Avec le café du brigadier encore chaud dedans.'); } else X.say(null, 'Tu prends ' + WORDS[e.kind][0] + '. Quelqu’un a vu, la police est prévenue : tiens vingt secondes sans te faire rattraper et elle laisse tomber, ou abandonne le véhicule.', 6500); X.bus.emit('alarm', { x: e.x, z: e.z }); }
    else D.left.splice(D.left.indexOf(e), 1);
    D.home = { x: ride.x, z: ride.z, a: ride.a, y: world.kerb(ride.x, ride.z), v: 0, lean: 0, steer: 0, pitch: 0, bump: 0 };
    Object.assign(ride, { x: e.x, z: e.z, a: e.a, v: 0, lean: 0, steer: 0, down: null, prof: PROFILE[e.kind] }); ride.ev.length = 0;
    if (e.kind === 'moto') { const k = RIDDEN[e.type.key] || 'moto'; e.two = k; Object.assign(e, { type: traffic.types[k], top: foot.top, leg: foot.leg, helm: X.color(G.look.helmet) }); } else if (e.kind === 'velo') e.col = foot.top;                  // the player is on it now, in his own colours
    D.cur = e; foot.on = false; foot.sit = 0; bike.rider.visible = false; X.audio.play('thud'); X.bus.emit('foot', { on: false }); X.bus.emit('drive', { on: true, kind: e.kind });
  };
  // get out: the vehicle stays where it is and can be taken again while it is near
  D.leave = force => {
    const e = D.cur; if (!e) return false; if (ride.v > 1.5 && !force) { X.say(null, 'Arrête-toi d’abord.', 1800, { quiet: true }); return false; }
    Object.assign(e, { x: ride.x, z: ride.z, a: ride.a, roll: 0, t: X.clock() }); D.left.push(e); if (e.kind === 'moto') e.type = traffic.types[EMPTY[e.two] || 'motoP'];       // nobody on it any more
    let sx = Math.cos(ride.a) * (e.wid / 2 + 0.75), sz = -Math.sin(ride.a) * (e.wid / 2 + 0.75); if (world.hit(ride.x + sx, ride.z + sz, 0.35)) { sx = -sx; sz = -sz; }
    Object.assign(foot, { on: true, x: ride.x + sx, z: ride.z + sz, a: ride.a, v: 0, slow: false, y: world.kerb(ride.x + sx, ride.z + sz) });
    Object.assign(ride, { x: D.home.x, z: D.home.z, a: D.home.a, v: 0, lean: 0, steer: 0, down: null, prof: null }); ride.ev.length = 0;
    D.cur = null; D.home = null; X.audio.play('thud'); X.bus.emit('foot', { on: true }); X.bus.emit('drive', { on: false }); return true;
  };
  // caught by the police with a stolen vehicle: it is taken away; returns [fine, words] for the officer
  D.busted = () => {
    const e = D.cur || D.left.find(q => Math.hypot(q.x - X.me.x, q.z - X.me.z) < 30); if (!e || !D.wanted) return null; if (D.cur) D.leave(true);
    D.left.splice(D.left.indexOf(e), 1); D.actors.splice(D.actors.indexOf(e), 1); D.wanted = 0; return [WORDS[e.kind][2], 'Vol de véhicule : ' + WORDS[e.kind][2] + ' € d’amende, et on reprend ' + WORDS[e.kind][0] + '.'];
  };
  // a car brought to the nearest street, keys in it: nobody is looking for this one
  D.bring = () => { const nav = X.nav; let best = null; for (let k = 0; k < 40 && !best; k++) { const a = k * 2.4, d = 5 + k * 1.3, n = nav.nodes[nav.nearest(foot.x + Math.sin(a) * d, foot.z + Math.cos(a) * d)]; if (n && Math.hypot(n[0] - foot.x, n[1] - foot.z) < 70 && Math.hypot(n[0] - foot.x, n[1] - foot.z) > 3 && !world.hit(n[0], n[1], 1.3) && !traffic.hit(n[0], n[1], 1.6) && !(world.kerb(n[0], n[1]) > 0.02)) best = n; } if (!best) return null;
    const e = X.vehicle(['cabrio', 'suv', 'coupe', 'saloon', 'ev'][Math.floor(Math.random() * 5)], best[0], best[1], Math.atan2(foot.x - best[0], foot.z - best[1]) + 1.57); e.col = e.type.cols[Math.floor(Math.random() * e.type.cols.length)]; e.kind = KIND[e.type.key]; e.t = X.clock(); D.actors.push(e); D.left.push(e); return e; };
  // the player's own bike brought next to them (Lélé's van, for a fee)
  D.fetch = () => { const me = X.me; let p = null; for (const [dx, dz] of [[2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4], [3.4, 3.4], [-3.4, -3.4]]) if (!world.hit(me.x + dx, me.z + dz, 0.9) && !traffic.hit(me.x + dx, me.z + dz, 0.9)) { p = { x: me.x + dx, z: me.z + dz, a: me.a }; break; } if (!p) return false; if (D.cur) Object.assign(D.home, p, { y: world.kerb(p.x, p.z) }); else Object.assign(ride, p, { v: 0, lean: 0 }); return true; };
  D.tick = (dt, playing) => {
    const e = D.cur, me = X.me; if (e) { e.x = ride.x; e.z = ride.z; e.a = ride.a; e.roll = ride.prof && ride.prof.two ? ride.lean : 0; }
    for (let i = D.left.length - 1; i >= 0; i--) { const q = D.left[i]; if (!q.job && (Math.hypot(q.x - me.x, q.z - me.z) > 120 || X.clock() - q.t > 240)) { D.left.splice(i, 1); D.actors.splice(D.actors.indexOf(q), 1); } }
    if (D.wanted > 0 && playing) {
      const near = e || D.left.some(q => Math.hypot(q.x - me.x, q.z - me.z) < 60); D.wanted -= dt * (near ? 1 : 6);                       // walking away from it cools things down fast
      if (near) X.roam.heat = Math.max(X.roam.heat, 2.2);
      if (D.wanted <= 0) { D.wanted = 0; X.roam.heat = 0; X.roam.calm(); X.say(null, near ? 'Les recherches sont abandonnées. Tu peux souffler.' : 'Véhicule abandonné : la police a d’autres chats à fouetter.', 4200); }
    }
  };
  // ---- a vehicle lent for a mission step: the player is put at its wheel, his own bike is pushed to the side and waits ----
  const JOB = { van: ['van', 0xe9e7df], car: ['saloon', 0x1c2f4d], velo: ['velo', 0xd96a1c], moto: ['moto', 0x9c2228], scoot: ['scoot', 0xa6d21f] };
  D.job = kind => {
    if (D.cur && D.cur.job) { if (D.cur.jobKind === kind) return; D.endJob(true); } const old = D.left.find(q => q.job); if (old) { if (old.jobKind === kind) return; D.endJob(true); } if (D.cur) D.leave(true);
    const near = Math.hypot(foot.x - ride.x, foot.z - ride.z) < 60, at = !foot.on || near ? { x: ride.x, z: ride.z, a: ride.a } : { x: foot.x, z: foot.z, a: foot.a }, T = traffic.types[JOB[kind][0]];
    // the lent vehicle takes the place of the bike on the road; the bike goes to the nearest free spot beside it
    if (!foot.on || near) { let p = null; const cx = Math.cos(at.a), cz = -Math.sin(at.a); for (const [l, f] of [[T.wid / 2 + 1.1, 0], [-T.wid / 2 - 1.1, 0], [T.wid / 2 + 1.1, -3], [-T.wid / 2 - 1.1, -3], [0, -T.len / 2 - 1.6], [0, T.len / 2 + 1.6]]) { const x = at.x + cx * l + Math.sin(at.a) * f, z = at.z + cz * l + Math.cos(at.a) * f; if (!world.hit(x, z, 0.6)) { p = { x, z }; break; } } if (p) Object.assign(ride, p); }
    const e = X.vehicle(JOB[kind][0], at.x, at.z, at.a, JOB[kind][1]); e.kind = kind === 'scoot' ? 'moto' : kind; e.jobKind = kind; e.job = true; e.t = X.clock(); D.actors.push(e); D.left.push(e); D.take({ e });
    X.say(null, 'Tu prends ' + WORDS[kind][0] + ' pour cette étape. Ta moto t’attend ici' + (X.touch ? '.' : ' ; F pour descendre.'), 4200, { quiet: true });
  };
  // the job is over: the vehicle goes back to its owner and the player's bike is brought to him (mount: he is put back in the saddle)
  D.endJob = mount => {
    const j = D.cur && D.cur.job ? D.cur : D.left.find(q => q.job); if (!j) return; if (D.cur === j) D.leave(true); D.left.splice(D.left.indexOf(j), 1); D.actors.splice(D.actors.indexOf(j), 1);
    if (Math.hypot(ride.x - foot.x, ride.z - foot.z) > 6) D.fetch(); if (mount && foot.on && !foot.inside) foot.mount();
  };
  D.jobAt = () => D.left.find(q => q.job) || null; D.hasJob = () => !!(D.cur && D.cur.job) || !!D.jobAt();
  // the own bike while another vehicle is driven (drawn by main.js)
  Object.defineProperty(D, 'pose', { get: () => (D.cur ? D.home : null) });
  D.reset = () => { if (D.cur) D.leave(true); D.left.length = 0; D.actors.length = 0; D.wanted = 0; };
  return D;
}
