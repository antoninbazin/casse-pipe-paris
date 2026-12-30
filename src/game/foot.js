// The player on foot: getting off and on the bike, walking and running (with stamina), a punch, sitting down, being knocked over.
import * as THREE from 'three/webgpu';
import { TONES } from '../content/people.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function makeFoot(X) {
  const { world, ride, traffic, bike, G } = X;
  const foot = Object.assign(X.person('bleu', 0, 0, 0), { me: true, on: false, v: 0, slow: false, sit: 0, punch: 0, punchT: 0, down: 0, stun: 0, inside: null });
  foot.dress = () => { const t = TONES[G.tone] || TONES[0]; foot.top = new THREE.Color(G.look.top); foot.leg = new THREE.Color(G.look.leg == null ? 0x1f2a3d : G.look.leg); foot.skin = new THREE.Color(t[0], t[1], t[2]); foot.body = null; };

  foot.toggle = () => {
    if (foot.fly || X.ui.modal || ride.down || foot.inside || foot.down > 0 || (X.drive && X.drive.cur)) return;
    if (foot.sit) return foot.stand();
    if (!foot.on) {
      if (ride.v > 1.5) return X.say(null, 'Arrête-toi d’abord.', 1800, { quiet: true });
      let sx = Math.cos(ride.a) * 1.15, sz = -Math.sin(ride.a) * 1.15; if (world.hit(ride.x + sx, ride.z + sz, 0.35)) { sx = -sx; sz = -sz; }
      Object.assign(foot, { on: true, x: ride.x + sx, z: ride.z + sz, a: ride.a, v: 0, slow: false }); ride.v = 0; bike.rider.visible = false;
    } else {
      const c = X.carrying(); if (c) return X.say(null, 'Pas avec « ' + c + ' » dans les bras.', 2200);
      if (Math.hypot(foot.x - ride.x, foot.z - ride.z) > 3.4) return X.say(null, 'Ta moto est trop loin.', 1800);
      foot.on = false; bike.rider.visible = true;
    }
    X.audio.play('ui'); X.bus.emit('foot', { on: foot.on });
  };
  // forced back in the saddle (new game, title screen)
  foot.mount = () => { foot.on = false; foot.sit = 0; foot.inside = null; foot.down = 0; bike.rider.visible = true; X.bus.emit('foot', { on: false }); };

  foot.swing = () => { if (!foot.on || foot.fly || foot.sit || foot.down > 0 || foot.punchT > 0 || foot.stun > 0 || foot.inside) return; foot.punchT = 0.5; foot.hitDone = false; X.audio.play('swing'); };
  foot.sitAt = (x, z, a) => { Object.assign(foot, { x, z, a, v: 0, sit: 1 }); X.bus.emit('sit', { on: true }); };
  foot.stand = () => { if (!foot.sit) return; foot.sit = 0; const nx = foot.x + Math.sin(foot.a) * 0.7, nz = foot.z + Math.cos(foot.a) * 0.7; if (!world.hit(nx, nz, 0.35)) { foot.x = nx; foot.z = nz; } X.bus.emit('sit', { on: false }); };
  foot.knock = (why) => { if (foot.down > 0) return; foot.down = 2.4; foot.v = 0; foot.sit = 0; X.bus.emit('knocked', { why }); };

  foot.step = dt => {
    if (foot.fly) return;                                                  // in the air: game/sky.js moves him
    if (foot.punchT > 0) { foot.punchT -= dt; const t = 0.5 - foot.punchT; foot.punch = t < 0.12 ? t / 0.12 : Math.max(0, 1 - (t - 0.12) / 0.3); if (!foot.hitDone && t >= 0.12) { foot.hitDone = true; X.bus.emit('punch', { x: foot.x + Math.sin(foot.a) * 0.95, z: foot.z + Math.cos(foot.a) * 0.95, a: foot.a }); } } else foot.punch = 0;
    if (foot.down > 0) { foot.down -= dt; foot.lie = foot.down > 0.5 ? Math.min(1, (foot.lie || 0) + dt * 5) : Math.max(0, foot.down * 2); if (foot.down <= 0) foot.lie = 0; return; }
    if (foot.stun > 0) foot.stun -= dt;
    if (foot.sit || foot.inside) { G.forme = Math.min(100, G.forme + dt * 4); return; }
    const I = ride.in, carry = X.carrying(), tired = G.forme < 4, gr = X.gear ? X.gear.cur() : null, run = !gr && I.thr && !I.brk && !foot.slow && !carry && !tired, sp = foot.stun > 0 ? 0 : gr ? (I.thr && !I.brk ? gr.v : I.brk && foot.v < 0.3 ? -1.2 : 0) : I.thr ? (run ? 4.9 : I.brk || foot.slow ? 2 : carry ? 2.8 : 2.6) : I.brk ? -1.5 : 0;
    /* on rollers, a skateboard or a kick scooter (game/gear.js): faster than running, it rolls on by itself when the thumb lets go, brakes with FREIN, and costs no breath */
    if (gr) { foot.v += clamp(sp - foot.v, -(I.brk ? 9 : I.thr ? 5 : gr.drag) * dt, gr.acc * dt); foot.a -= I.steer * Math.max(1.5, 2.8 - Math.abs(foot.v) * 0.14) * dt; } else { foot.v += clamp(sp - foot.v, -16 * dt, 11 * dt); foot.a -= I.steer * 2.8 * dt; }
    foot.glide = gr ? 1 : 0; G.forme = clamp(G.forme + dt * (run && foot.v > 3 ? -3.2 : 3), 0, 100); foot.tired = tired;
    const dx = Math.sin(foot.a) * foot.v * dt, dz = Math.cos(foot.a) * foot.v * dt, c0 = traffic.probe(foot.x, foot.z, 0.2), hit = (x, z) => world.hit(x, z, 0.35) || (!c0 && traffic.hit(x, z, 0.25));       // a car that stops on top of the walker must not trap them
    if (c0 && c0.kind === 'veh' && c0.o.v > 3) foot.knock('car');
    if (!hit(foot.x + dx, foot.z + dz)) { foot.x += dx; foot.z += dz; } else if (!hit(foot.x + dx, foot.z)) foot.x += dx; else if (!hit(foot.x, foot.z + dz)) foot.z += dz; else foot.v = 0;
    foot.y += (world.kerb(foot.x, foot.z) + (gr ? gr.lift : 0) - foot.y) * Math.min(1, dt * 12); const p0 = foot.ph; foot.ph += Math.abs(foot.v) * dt * (gr ? 0.9 : 4.4); if (!gr && Math.floor(foot.ph / Math.PI) !== Math.floor(p0 / Math.PI) && Math.abs(foot.v) > 1.5) X.audio.play(foot.v > 3 ? 'step' : 'stepSoft');
  };
  return foot;
}
