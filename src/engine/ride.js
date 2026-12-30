// Riding: inputs, a small motorcycle model (speed, lean, grip limit), contacts with walls and traffic, and falls.
import { inside } from './geo.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// closest point of segment a-b to p; returns [x, z, distance]
function nearest(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0, x = ax + dx * t, z = az + dz * t;
  return [x, z, Math.hypot(px - x, pz - z)];
}

// The static world: building footprints in a grid, pavements, street names.
export function makeWorld(D, solid, blocks, segs) {
  const CELL = 40, grid = new Map(), key = (i, j) => i * 4096 + j;
  solid.forEach(s => { for (let i = Math.floor(s.x0 / CELL); i <= Math.floor(s.x1 / CELL); i++) for (let j = Math.floor(s.z0 / CELL); j <= Math.floor(s.z1 / CELL); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); } });
  // pavements and street segments are looked up through coarse grids too: the map is large
  const BC = 60, bgrid = new Map(), sgrid = new Map(), push = (g, k, v) => { if (!g.has(k)) g.set(k, []); g.get(k).push(v); };
  blocks.forEach(b => { for (let i = Math.floor(b.x0 / BC); i <= Math.floor(b.x1 / BC); i++) for (let j = Math.floor(b.z0 / BC); j <= Math.floor(b.z1 / BC); j++) push(bgrid, key(i, j), b); });
  segs.forEach(s => { if (!s[6]) return; const m = s[4] + 6; for (let i = Math.floor((Math.min(s[0], s[2]) - m) / BC); i <= Math.floor((Math.max(s[0], s[2]) + m) / BC); i++) for (let j = Math.floor((Math.min(s[1], s[3]) - m) / BC); j <= Math.floor((Math.max(s[1], s[3]) + m) / BC); j++) push(sgrid, key(i, j), s); });
  const lim = D.R + 18;
  return {
    lim,
    // one more obstacle: the outline [[x, z], …] of something standing on the pavement
    block(r) { const s = { r, x0: Math.min(...r.map(p => p[0])), x1: Math.max(...r.map(p => p[0])), z0: Math.min(...r.map(p => p[1])), z1: Math.max(...r.map(p => p[1])) }; for (let i = Math.floor(s.x0 / CELL); i <= Math.floor(s.x1 / CELL); i++) for (let j = Math.floor(s.z0 / CELL); j <= Math.floor(s.z1 / CELL); j++) push(grid, key(i, j), s); return s; },
    // Ramps to jump from: { x, z (the low end, centred), a (which way it climbs), len, rise (length of the slope), wid, h }.
    // ramp(x, z) is the height of the deck above the street at that point.
    ramps: [],
    ramp(x, z) { let h = 0; for (const r of this.ramps) { const dx = x - r.x, dz = z - r.z; if (Math.abs(dx) > r.len + 1 || Math.abs(dz) > r.len + 1) continue; const s = Math.sin(r.a), c = Math.cos(r.a), f = dx * s + dz * c, l = dx * c - dz * s; if (f >= 0 && f <= r.len && Math.abs(l) <= r.wid / 2) h = Math.max(h, r.h * Math.min(1, f / r.rise)); } return h; },
    hit(x, z, rad) {
      if (Math.abs(x) > lim || Math.abs(z) > lim) return true;
      const c = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!c) return false;
      for (const s of c) {
        if (s.off || x < s.x0 - rad || x > s.x1 + rad || z < s.z0 - rad || z > s.z1 + rad) continue; if (inside(x, z, s.r)) return true;
        for (let i = 0, j = s.r.length - 1; i < s.r.length; j = i++) if (nearest(x, z, s.r[j][0], s.r[j][1], s.r[i][0], s.r[i][1])[2] < rad) return true;
      }
      return false;
    },
    // like hit, but tells which way the wall faces: { nx, nz } points from the wall towards (x, z)
    probe(x, z, rad) {
      if (Math.abs(x) > lim) return { nx: -Math.sign(x), nz: 0, kind: 'wall', pen: Math.abs(x) - lim }; if (Math.abs(z) > lim) return { nx: 0, nz: -Math.sign(z), kind: 'wall', pen: Math.abs(z) - lim };
      const c = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!c) return null; let best = null, bd = 1e9, flip = false, bs = null;
      for (const s of c) {
        if (s.off || x < s.x0 - rad || x > s.x1 + rad || z < s.z0 - rad || z > s.z1 + rad) continue; const inn = inside(x, z, s.r);
        for (let i = 0, j = s.r.length - 1; i < s.r.length; j = i++) { const q = nearest(x, z, s.r[j][0], s.r[j][1], s.r[i][0], s.r[i][1]); if ((inn || q[2] < rad) && q[2] < bd) { bd = q[2]; best = q; flip = inn; bs = s; } }
      }
      if (!best) return null; const k = bd || 1e-6, g = flip ? -1 : 1; return { nx: (x - best[0]) / k * g, nz: (z - best[1]) / k * g, kind: 'wall', pen: flip ? rad + bd : rad - bd, s: bs };
    },
    kerb(x, z) { const c = bgrid.get(key(Math.floor(x / BC), Math.floor(z / BC))); if (c) for (const b of c) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && inside(x, z, b.r) && !b.h.some(h => inside(x, z, h))) return 0.15; return 0; },
    street(x, z) { const c = sgrid.get(key(Math.floor(x / BC), Math.floor(z / BC))); let best = '', bd = 1e9; if (c) for (const s of c) { const d = nearest(x, z, s[0], s[1], s[2], s[3])[2] - s[4]; if (d < bd) { bd = d; best = s[6]; } } return bd < 5 ? best : ''; },
  };
}

// How a vehicle handles. The player's own bike uses `S.own` (the model bought, see content/bikes.js) or `bike`, with its upgrades;
// a vehicle that was taken uses the others.
//   acc: m/s² at standstill   top: m/s   grip: lateral grip (the lean a two-wheeler can hold is atan(grip / g))   yaw: turn rate at low speed
//   rad: body radius   nose: where the front sits (four wheels)   two: it leans and can fall   roll: how fast it tips into a corner (rad/s)
//   gears: number of speeds   wheelie: the front wheel can be lifted
export const PROFILE = {
  bike: { acc: 7.2, top: 50, grip: 7.4, yaw: 1.25, rad: 0.5, nose: 0, two: true, back: 1.2, roll: 3, gears: 6, wheelie: 1 },
  car: { acc: 5.0, top: 46, grip: 6.0, yaw: 0.8, rad: 0.92, nose: 1.3, two: false, back: 3, gears: 5 },
  sport: { acc: 9.6, top: 74, grip: 8.4, yaw: 0.86, rad: 0.95, nose: 1.3, two: false, back: 3, gears: 6 },
  van: { acc: 3.8, top: 38, grip: 5.2, yaw: 0.64, rad: 1.0, nose: 1.7, two: false, back: 2.6, gears: 5 },
  moto: { acc: 6.4, top: 46, grip: 7.2, yaw: 1.2, rad: 0.5, nose: 0, two: true, back: 1.2, roll: 3, gears: 5, wheelie: 1 },
  bus: { acc: 2.7, top: 26, grip: 4.4, yaw: 0.42, rad: 1.25, nose: 3.6, two: false, back: 2.2, gears: 5 },
  truck: { acc: 3.1, top: 30, grip: 4.7, yaw: 0.52, rad: 1.15, nose: 2.6, two: false, back: 2.4, gears: 5 },
  patrol: { acc: 7.4, top: 58, grip: 7.6, yaw: 0.86, rad: 0.92, nose: 1.3, two: false, back: 3, gears: 6 },
  velo: { acc: 2.6, top: 9.5, grip: 8, yaw: 1.5, rad: 0.4, nose: 0, two: true, back: 1, roll: 3.4, gears: 1 },
};
// Thresholds, in m/s of closing speed along the contact normal.
export const IMPACT = { bump: 2.2, fall: 7, ped: 8 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), LOCK = { thr: 0, brk: 1, steer: 0, pull: 0, rear: 0 };
const BLIP = 0.17;                                                  // seconds of throttle, at a standstill, before the clutch bites
// the road speed at which gear k (of n) runs out, as a share of the top speed
export const gearTop = (k, n) => 1.02 * Math.pow((k + 1) / n, 0.85);

// The state S of what the player rides or drives. Inputs go in S.in: thr, brk (front brake, both on four wheels), steer (-1..1),
// rear (rear brake on a bike, handbrake in a car: the tail steps out), pull (with the throttle: front wheel up; with the brake: rear wheel up).
// Read back: x, z, a (heading), dir (where it is really going), v, lean, pitch, y, gear, rpm (0..1), wh / sto (wheel in the air, radians),
// slide (0..1), air (off the ground), burn (seconds of burnout), and S.ev, the events of the step (hit, fall, up, kerb, smash, shift, jump, land, drop).
// Set from outside: prof (a taken vehicle), own (the player's bike model), kAcc / kBrk / kGrip (upgrades), kDmg (engine health), wet (0..1), lock.
export function makeRide(world, start) {
  const S = { x: start.x, z: start.z, a: start.a, dir: start.a, v: 0, lean: 0, tilt: 0, steer: 0, y: 0, yk: 0, vy: 0, air: false, pitch: 0, bump: 0, wob: 0, t: 0, squeal: 0, scrape: 0, slip: 0, slide: 0, gear: 0, rpm: 0.12, shiftT: 0, wh: 0, sto: 0, burn: 0, boost: 0, rh: 0, rv: 0, down: null, ev: [], in: { thr: 0, brk: 0, steer: 0, pull: 0, rear: 0 } };
  // world.dyn (set by the traffic) answers probe(x, z, rad) for vehicles, parked cars and pedestrians
  const contact = (x, z, free) => {
    const P = S.prof || S.own || PROFILE.bike, c = world.probe(x, z, P.rad) || (free && world.dyn ? world.dyn(x, z, P.rad - 0.1) : null); if (c) return c;
    if (world.ramps.length && world.ramp(x, z) - (S.y - S.yk) > 0.45) return { nx: -Math.sin(S.dir), nz: -Math.cos(S.dir), kind: 'wall' };        // the side of a ramp, too high to climb
    if (!P.nose) return null; const nx = x + Math.sin(S.a) * P.nose, nz = z + Math.cos(S.a) * P.nose; return world.probe(nx, nz, P.rad * 0.9) || (free && world.dyn ? world.dyn(nx, nz, P.rad * 0.8) : null);
  };

  // The bike goes down: it slides on its side, the rider slides a little further, then both get up.
  S.fall = (why, nx = 0, nz = 0) => {
    if (S.down) return; const vx = Math.sin(S.dir) * S.v, vz = Math.cos(S.dir) * S.v, into = -(vx * nx + vz * nz), tx = vx + nx * into * 1.25, tz = vz + nz * into * 1.25;      // what is left once the obstacle took its share, plus a small bounce
    const side = Math.abs(S.lean) > 0.08 ? Math.sign(S.lean) : (Math.random() < 0.5 ? -1 : 1);
    S.down = { t: 0, why, side, vx: tx * 0.62, vz: tz * 0.62, spin: (Math.random() - 0.5) * 3 + side * 1.2, rest: 0, body: { x: S.x, z: S.z, a: S.a + Math.PI, vx: tx * 0.8 + vx * 0.12, vz: tz * 0.8 + vz * 0.12, lie: 0.45, y: 0.7, vy: why === 'grip' || why === 'slide' ? 0.4 : Math.min(5.2, 0.8 + Math.max(0, into) * 0.3) } };          /* over the bars, or over the bonnet: he flies, then slides */
    S.ev.push({ k: 'fall', why, v: S.v }); S.v = 0; S.steer = 0; S.tilt = 0; S.wh = S.sto = S.burn = S.boost = S.slide = 0; S.air = false; S.vy = 0;
  };
  const slide = (o, dt, rad, drag) => {
    const sp = Math.hypot(o.vx, o.vz); if (sp < 0.05) { o.vx = o.vz = 0; return 0; }
    const k = Math.max(0, sp - drag * dt) / sp; o.vx *= k; o.vz *= k; const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt, c = world.probe(nx, nz, rad);
    if (c) { const d = o.vx * c.nx + o.vz * c.nz; o.vx = (o.vx - 1.5 * d * c.nx) * 0.5; o.vz = (o.vz - 1.5 * d * c.nz) * 0.5; } else { o.x = nx; o.z = nz; }
    return sp;
  };
  const downStep = dt => {
    const d = S.down; d.t += dt; const sp = slide(Object.assign(d, { x: S.x, z: S.z }), dt, 0.55, 8.5); S.x = d.x; S.z = d.z;
    { const b = d.body; b.vy -= 9.8 * dt; b.y += b.vy * dt; if (b.y <= 0) { b.y = 0; b.vy = b.vy < -2.5 ? -b.vy * 0.25 : 0; } slide(b, dt, 0.35, b.y > 0.05 ? 0.4 : 5.5); b.lie = Math.min(1, b.lie + dt * 4); }
    S.a += d.spin * dt * Math.min(1, sp / 6); S.dir = S.a; S.lean += (d.side * 1.46 - S.lean) * Math.min(1, dt * 9); S.pitch *= 1 - Math.min(1, dt * 6); S.scrape = sp > 1.5 ? sp : 0; S.rpm += (0.12 - S.rpm) * Math.min(1, dt * 5); S.eng = S.rpm; S.flare = 0; S.gear = 0;
    if (sp < 0.3 && Math.hypot(d.body.vx, d.body.vz) < 0.3) d.rest += dt;
    if (d.rest > 1.5 || d.t > 7) { S.down = null; S.lean = 0; S.scrape = 0; S.ev.push({ k: 'up' }); }
    const k = world.kerb(S.x, S.z); S.yk += (k - S.yk) * Math.min(1, dt * 14); S.rh = world.ramp(S.x, S.z); S.y = S.yk + S.rh;
  };

  S.step = dt => {
    if (S.down) return downStep(dt);
    const I = S.lock ? LOCK : S.in, P = S.prof || S.own || PROFILE.bike, own = !S.prof, wet = (S.wet || 0) * (P.rain === undefined ? 1 : P.rain), n = P.gears || 1, v0 = S.v;
    const kA = own ? (S.kAcc || 1) * (S.kDmg || 1) : (S.kCar || 1), grip = (own ? S.kGrip || 1 : S.kCarG || 1) * (1 - 0.24 * wet), rear = I.rear || 0, pull = I.pull || 0;
    S.steer += (I.steer - S.steer) * Math.min(1, dt * (I.steer ? 4.5 : 7)); S.t += dt;
    // ---- gearbox: it changes up near the red line, down when the engine would labour; a change cuts the drive for an instant ----
    if (S.gear >= n) S.gear = n - 1;
    if (S.shiftT > 0) S.shiftT -= dt; else if (n > 1 && !S.air) { if (S.gear < n - 1 && S.v > P.top * gearTop(S.gear, n) * (I.thr ? 0.95 : 0.72)) { S.gear++; S.shiftT = 0.13; S.ev.push({ k: 'shift', up: 1 }); } else if (S.gear > 0 && S.v < P.top * gearTop(S.gear - 1, n) * (I.thr ? 0.6 : 0.5)) { S.gear--; S.shiftT = 0.09; S.ev.push({ k: 'shift', up: 0 }); } }
    // brake and throttle held at a standstill: the rear tyre spins and smokes, and the start that follows is sharper
    if (I.brk && I.thr && S.v < 0.6 && n > 1 && !S.lock) S.burn = Math.min(4, S.burn + dt); else { if (S.burn > 0.7 && I.thr) S.boost = 1.3; S.burn = 0; } if (S.boost > 0) S.boost -= dt;
    // ---- the engine under the right hand ----
    // A tap of throttle at a standstill only revs the engine (the clutch is still in: « un coup de gaz »); held a little longer, the
    // clutch bites and slips, which keeps the engine in its torque while the road speed catches up. Each opening of the throttle
    // makes the revs flare for an instant. S.eng is what the engine turns at (the rev counter, the sound); S.rpm what the gear gives.
    const gas = I.thr > 0, still = S.v < 0.25 && !S.air; S.gasT = gas ? (S.gasT || 0) + dt : 0;
    const blip = n > 1 && gas && still && !I.brk && S.gasT < BLIP && !S.burn, road = S.v / (P.top * gearTop(S.gear, n)), slip = n > 1 && gas && S.gear === 0 && !S.air && road < 0.44;
    if (gas && !S.wasGas) S.flare = Math.min(0.5, (S.flare || 0) + (still ? 0.3 : 0.22 * (1 - Math.min(1, S.rpm) * 0.7))); S.wasGas = gas; S.flare = Math.max(0, (S.flare || 0) - dt * (gas ? 0.9 : 3));
    const rT = S.burn > 0 || (S.air && I.thr) ? 0.92 : blip ? 0.62 : Math.max(0.12 + 0.1 * I.thr, road, slip ? 0.44 : 0); S.rpm += (Math.min(1.04, rT) - S.rpm) * Math.min(1, dt * (S.shiftT > 0 ? 22 : blip ? 26 : gas ? 16 : 9));
    S.eng = Math.min(1.06, S.rpm + S.flare * (1 - 0.5 * Math.min(1, S.rpm)));
    // ---- speed ----
    if (S.air) S.v = Math.max(0, S.v - 0.06 * S.v * dt);
    else {
      if (!P.two) { const go = S.nosL > 0 && pull && I.thr && S.v > 3 && S.nos > (S.nosOn ? 0 : 0.12); S.nosOn = go; S.nos = go ? Math.max(0, S.nos - dt / 3) : Math.min(1, (S.nos === undefined ? 1 : S.nos) + dt / 15); } else S.nosOn = false;          /* nitro: three seconds of it, then it fills again */
      const env = Math.max(0, 1 - Math.pow(S.v / (P.top * (S.nosOn ? 1.08 + 0.08 * S.nosL : 1)), 1.6)), tq = n > 1 ? 0.74 + 0.44 * Math.sin(Math.PI * Math.min(1, S.rpm)) : 0.84 + 0.24 * Math.sin(Math.PI * Math.min(1, S.rpm));          // a power band: weak at the bottom, strong in the middle, fading at the red line (a bicycle has no such thing)
      const cap = S.limit > 0 && !S.air ? S.limit : 0, held = blip || (cap && S.v >= cap);                           // the clutch still in, or the limiter holding the speed
      const acc = (held ? 0 : I.thr * P.acc * kA * env * tq * (1 + 0.8 * S.flare) * (S.shiftT > 0 ? 0.2 : 1) * (S.boost > 0 ? 1.22 : 1) * (S.nosOn ? 1.5 + 0.35 * S.nosL : 1)) - (cap && S.v > cap + 0.4 ? Math.min(7, (S.v - cap) * 3) : 0), brk = (I.brk * (P.two ? 12 : 10) * (own ? S.kBrk || 1 : S.kCarB || 1) + rear * (P.two ? 5 : 6.5)) * (1 - 0.2 * wet);
      const drag = 0.35 + 0.012 * S.v + (I.thr || n < 2 ? 0 : 0.9 * S.rpm);                    // rolling, air, and the engine holding the bike back off the throttle
      S.v = Math.max(0, S.v + (acc - brk - (S.v > 0.05 ? drag : 0)) * dt); if ((I.brk || rear) && S.v < 0.3) S.v = 0;
    }
    // ---- direction ----
    let w = 0;
    if (S.air) { /* nothing steers in the air */ }
    else if (P.two) {
      // a two-wheeler turns by leaning: the input asks for a lean, the bike tips into it at its own pace, the lean makes the turn
      const lifted = S.wh > 0.12 || S.sto > 0.12, lim = Math.min(Math.atan(P.grip * grip / 9.81), Math.atan(Math.max(S.v, 0.5) * P.yaw / 9.81)), rr = (P.roll || 3) * (1 - 0.42 * Math.min(1, S.v / 45)) * (lifted ? 0.45 : 1);
      S.tilt += clamp((I.steer * lim * (lifted ? 0.35 : 1) - S.tilt) * 9, -rr, rr) * dt;
      const k = clamp((S.v - 2) / 4.5, 0, 1); w = k * 9.81 * Math.tan(S.tilt) / Math.max(S.v, 2) + (1 - k) * S.steer * P.yaw * Math.min(1, S.v / 1.2);       // walking pace: the handlebar steers
      if (rear && S.v > 3) w *= 1.3;
    } else { w = S.steer * Math.min(P.yaw, P.grip * grip / Math.max(S.v, 1)) * (S.v < 1.2 ? S.v / 1.2 : 1) * (rear && S.v > 6 ? 1.55 : 1) - (S.pull || 0) * Math.min(1, S.v / 9); S.tilt = 0; }          /* (a car with a bent wheel pulls to one side) */
    S.a -= w * dt; S.wob *= Math.max(0, 1 - dt * 3);
    S.lean += ((P.two ? Math.atan(S.v * w / 9.81) : -clamp(S.v * w * 0.0045, -0.045, 0.045)) + Math.sin(S.t * 19) * S.wob * (P.two ? 0.12 : 0.02) - S.lean) * Math.min(1, dt * (P.two ? 14 : 5));
    S.pitch += ((S.v - v0) / Math.max(dt, 1e-3) * 0.0042 - S.pitch) * Math.min(1, dt * 5);      // squat under power, dive under braking
    // where it really goes: the tyres pull the path onto the heading; a locked rear wheel (or a wet road) lets the tail hang out
    let dd = wrap(S.a - S.dir); if (Math.abs(dd) > 1.1 || S.v < 1.5) { S.dir = S.a; dd = 0; }
    S.dir += dd * Math.min(1, dt * (rear && S.v > 5 ? (P.two ? 3 : 1.5) : P.two ? 16 : 9) * (1 - 0.3 * wet)); dd = wrap(S.a - S.dir); S.slide = S.v > 4 ? Math.min(1, Math.abs(dd) / 0.4) : 0;
    if (S.slide > 0.2) S.v = Math.max(0, S.v - S.slide * (P.two ? 5 : 3.5) * dt);
    if (P.two && wet > 0.5 && rear && S.v > 9 && Math.abs(dd) > 0.3) return S.fall('slide');
    // ---- one wheel in the air ----
    if (P.two && P.wheelie) {
      const up = pull && I.thr && !I.brk && S.v > 2.5 && S.v < P.top * 0.7 && !S.air, was = S.wh;
      S.wh = Math.max(0, S.wh + (up ? (S.wh < 0.9 ? 1.7 : 0.38) : -(2.2 + S.wh * 2)) * dt); if (S.wh > 1.32) return S.fall('wheelie');          // held past the balance point: over backwards
      if (was > 0 && S.wh === 0) { S.bump = 0.045; S.ev.push({ k: 'drop' }); if (Math.abs(S.lean) > 0.3) S.wob = 1; }
      const nose = pull && I.brk && !I.thr && S.v > 6 && !S.air; S.sto = Math.max(0, S.sto + (nose ? (S.sto < 0.5 ? 1.5 : 0.45) : -3) * dt); if (S.v < 2.5) S.sto = Math.max(0, S.sto - dt * 4);
      if (S.sto > 0.82) return S.fall('stoppie');                                                                                  // over the handlebar
    } else S.wh = S.sto = 0;
    // braking hard while leaned over at speed: the front lets go (better tyres forgive more)
    S.slip = P.two && I.brk && S.v > 13 && Math.abs(S.lean) > 0.42 * grip ? (S.slip || 0) + dt : 0; if (S.slip > 0.1) S.squeal = 1; if (S.slip > 0.55) return S.fall('grip');
    S.squeal = Math.max(0, (S.squeal || 0) - dt * 3); if ((I.brk || rear) && S.v > 9 && !S.lock) S.squeal = Math.max(S.squeal, Math.min(1, S.v / 30)); if (S.slide > 0.25 || S.burn > 0.15) S.squeal = Math.max(S.squeal, 0.8);
    if (!P.two && world.crash) {          // four wheels: a body with a mass (crash.js); nothing stops it dead
      if (I.brk && !I.thr && S.v < 0.12) S.v = 0; if (I.brk && !I.thr && S.v === 0 && !S.lock && Math.hypot(S.kx || 0, S.kz || 0) < 0.8) { S.revT = (S.revT || 0) + dt; if (S.revT > 0.3) { S.rev = Math.min(P.back * 2.1, (S.rev || 0) + 3.4 * dt); S.a += S.steer * Math.min(0.75, S.rev * 0.4) * dt; S.dir = S.a; } }          /* it gathers speed, and a shock takes it all back: touching a wall while backing up is not a new blow at every frame */ else { S.revT = 0; S.rev = 0; }
      const w = world.crash.drive(S, P, dt); if (w) { S.ev.push({ k: 'hit', kind: w.kind === 'two' ? 'veh' : w.kind, o: w.o, into: w.into, v: S.v, nx: w.nx, nz: w.nz, dv: w.dv }); if (w.dv > 1.5) S.wob = Math.min(1, w.dv / 5); if (w.dv > 7) S.ev.push({ k: 'smash', into: w.into, kind: w.kind }); }
      return rise(dt, P);
    }
    const vx = Math.sin(S.dir) * S.v, vz = Math.cos(S.dir) * S.v, free = (!world.dyn || !world.dyn(S.x, S.z, 0.25)) && !(S.air && S.y - S.yk > 1.15);       // traffic blocks the way, unless it is already on top of us (or far below)
    // holding the brake at a standstill backs away slowly (pushed with the feet on a bike), so a wall is never a trap
    if (I.brk && !I.thr && S.v === 0 && !S.lock) { S.revT = (S.revT || 0) + dt; if (S.revT > 0.4) { S.a += S.steer * 0.9 * dt; S.dir = S.a; const bx = S.x - Math.sin(S.a) * P.back * dt, bz = S.z - Math.cos(S.a) * P.back * dt, tx = bx - Math.sin(S.a) * (P.nose || 0.4), tz = bz - Math.cos(S.a) * (P.nose || 0.4); if (!world.probe(tx, tz, P.rad * 0.9) && !(free && world.dyn && world.dyn(tx, tz, P.rad * 0.8))) { S.x = bx; S.z = bz; S.rev = P.back; } else S.rev = 0; } } else { S.revT = 0; S.rev = 0; }
    /* squeezed inside the margin of a wall or of a vehicle (backed up to it, got up beside it, a car pulled up against it): eased out of it */
    { const c0 = contact(S.x, S.z, free); if (c0 && c0.kind !== 'ped') { const px = S.x + c0.nx * 1.2 * dt, pz = S.z + c0.nz * 1.2 * dt; if (!world.probe(px, pz, P.rad * 0.6)) { S.x = px; S.z = pz; } } }
    S.kx = S.kz = S.kw = 0; const nx = S.x + vx * dt, nz = S.z + vz * dt; let c = S.v > 0.01 ? contact(nx, nz, free) : null; S.scrape = 0;
    /* already against it and moving away: it does not hold the bike (backed up to a wall, got up beside a car, a car pulled up against it).
       Without this, a bike a few centimetres inside the margin of a wall could not ride off in any direction. */
    if (c && vx * c.nx + vz * c.nz > 0 && contact(S.x, S.z, free)) c = null;
    if (!c) { S.x = nx; S.z = nz; }
    else {
      const o = c.o, ovx = o && o.v ? Math.sin(o.a) * o.v : 0, ovz = o && o.v ? Math.cos(o.a) * o.v : 0, into = -((vx - ovx) * c.nx + (vz - ovz) * c.nz);     // closing speed along the normal
      const T = world.crash && (c.post || (o && c.kind !== 'ped')) ? world.crash.touch(S, c, vx, vz) : null; if (T && T.through) { S.x = nx; S.z = nz; S.v *= T.keep; S.wob = 1; S.ev.push({ k: 'hit', kind: 'light', o: c.post, into: 1.6, v: S.v, nx: c.nx, nz: c.nz }); return rise(dt, P); }
      S.ev.push({ k: 'hit', kind: c.kind, o, into, v: S.v, nx: c.nx, nz: c.nz });
      if (c.kind === 'ped' && world.crash && S.v > 2 && S.v <= IMPACT.ped) { if (o) world.crash.struck(o, vx, vz); S.x = nx; S.z = nz; S.v *= 0.72; S.wob = 1; return rise(dt, P); }          /* at town speed the bike shoves him over and wobbles on */
      if (!P.two) {                                                       // four wheels: no fall; people are knocked aside, a hard hit stops the car dead
        if (c.kind === 'ped') { S.x = nx; S.z = nz; S.v *= 0.9; return; }
        if (into > IMPACT.fall) { S.ev.push({ k: 'smash', into, kind: c.kind }); S.v *= 0.12; S.wob = 1; }
      } else if (c.kind === 'ped' ? S.v > IMPACT.ped : into > IMPACT.fall * (S.kFall || 1)) { if (c.kind === 'ped' && o && world.crash) world.crash.struck(o, vx, vz); return S.fall(c.kind, c.nx, c.nz); }
      // glancing or slow: keep what runs along the obstacle, turn the bike that way, lose speed to the scrape
      const tx = -c.nz, tz = c.nx, along = vx * tx + vz * tz, g = Math.sign(along) || 1, keep = Math.abs(along);
      S.v = Math.max(0, keep - Math.min(keep, Math.max(0, into) * 0.5) - 3 * dt); if (into > IMPACT.bump) S.wob = 1;        // the wall takes what went into it, friction a share of the rest
      if (keep > 1 && keep > into) S.a += wrap(Math.atan2(tx * g + c.nx * 0.03, tz * g + c.nz * 0.03) - S.a) * Math.min(1, dt * 26);          /* and a hair away from it, or he would scrape it at every frame */ S.dir = S.a; S.tilt *= 0.5;
      const sx = S.x + tx * g * S.v * dt + c.nx * 0.02, sz = S.z + tz * g * S.v * dt + c.nz * 0.02; if (!contact(sx, sz, free)) { S.x = sx; S.z = sz; S.scrape = c.kind === 'ped' ? 0 : S.v; } else S.v = 0;
      if (P.two && I.thr && !I.brk && c.kind !== 'ped' && S.v < 0.6) { S.a += wrap(Math.atan2(tx * g, tz * g) - S.a) * Math.min(1, dt * 3.4); S.dir = S.a; }      /* nose against it with the throttle on: the bike is walked round until it can go along */
    }
    return rise(dt, P);
  };
  // ---- height: kerbs are climbed, a ramp is followed, and its end is a take-off ----
  const rise = (dt, P) => {
    const k = world.kerb(S.x, S.z), r = world.ramps.length ? world.ramp(S.x, S.z) : 0;
    if (S.air) {
      S.vy -= 13 * dt; S.y += S.vy * dt; S.airT += dt; S.yk = k; S.rh = r;
      if (S.y <= k + r) { const hit = -S.vy; S.y = k + r; S.air = false; S.vy = 0; S.ev.push({ k: 'land', vy: hit, t: S.airT, d: Math.hypot(S.x - S.ax, S.z - S.az) }); S.bump = Math.min(0.09, hit * 0.011); S.pitch = -Math.min(0.14, hit * 0.014); if (P.two && (hit > 11 * (P.land || 1) || Math.abs(S.lean) > 0.55)) return S.fall('land'); if (hit > 5) S.wob = 0.6; }
      return;
    }
    if (Math.abs(k - S.yk) > 0.01 && Math.abs(k - S.yT) > 0.01) { S.bump = Math.min(0.06, S.v * 0.006); if (S.v > 4) S.ev.push({ k: 'kerb', v: S.v }); } S.yT = k;
    S.yk += (k - S.yk) * Math.min(1, dt * 14); S.bump *= Math.max(0, 1 - dt * 7);
    if (S.rh - r > 0.3) { S.air = true; S.vy = Math.max(0, S.rv); S.airT = 0; S.ax = S.x; S.az = S.z; S.y = S.yk + S.rh; S.ev.push({ k: 'jump', v: S.v }); S.rh = r; return; }     // the deck ends: the bike flies on with the climb it had
    if (r > 0 && S.rh > 0) S.rv += ((r - S.rh) / Math.max(dt, 1e-3) - S.rv) * Math.min(1, dt * 12); else S.rv = 0; S.rh = r; S.y = S.yk + r;
  };
  return S;
}

// keyboard, touch pads and a drag zone for steering; V changes the view
//   up / Z / W: throttle     down / S: brake (held at a standstill: reverse)     Space: rear brake, handbrake     Shift or X: lift a wheel
//   on a phone: slide the thumb up on GAZ to lift the front wheel, down on FREIN to lift the rear one (a stoppie)
export function bindInput(S, el, onView) {
  const K = {}, upd = () => { S.in.thr = K.ArrowUp || K.KeyW || K.KeyZ || K.gas ? 1 : 0; S.in.brk = K.ArrowDown || K.KeyS || K.brk ? 1 : 0; S.in.rear = K.Space ? 1 : 0; S.in.pull = K.ShiftLeft || K.ShiftRight || K.KeyX || K.gasUp || K.brkUp ? 1 : 0; const k = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA || K.KeyQ ? 1 : 0); S.in.steer = k || K.dir || K.drag || K.tilt || 0; };
  addEventListener('keydown', e => { if (/INPUT/.test(e.target.tagName)) return; if (e.code === 'KeyV' && !e.repeat) onView(); K[e.code] = 1; upd(); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); });
  addEventListener('keyup', e => { K[e.code] = 0; upd(); }); addEventListener('blur', () => { for (const k in K) K[k] = 0; upd(); });
  const hold = (node, name) => { let y0 = 0; const on = e => { e.preventDefault(); K[name] = 1; y0 = e.clientY; node.classList.add('hold'); node.classList.toggle('lift', !S.parked && !S.down && !!(S.prof || S.own || PROFILE.bike).wheelie && (name !== 'brk' || S.v > 6));       /* a stoppie needs speed (over 6 m/s): FREIN only says so then */ upd(); try { node.setPointerCapture(e.pointerId); } catch (_) { } }, off = () => { K[name] = 0; K[name + 'Up'] = 0; node.classList.remove('up', 'hold', 'lift'); upd(); }, move = e => { if (!K[name]) return; const u = (name === 'brk' ? e.clientY - y0 : y0 - e.clientY) > 26 ? 1 : 0;       /* GAZ: slide up (front wheel up); FREIN: slide down (nose down, rear wheel up) */ if (u !== (K[name + 'Up'] || 0)) { K[name + 'Up'] = u; node.classList.toggle('up', !!u); upd(); } }; node.addEventListener('pointerdown', on); node.addEventListener('pointermove', move); node.addEventListener('pointerup', off); node.addEventListener('pointercancel', off); node.addEventListener('lostpointercapture', off); };
  hold(el.gas, 'gas'); hold(el.brk, 'brk');
  let x0 = 0, id = null; const st = el.steer;
  st.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; x0 = e.clientX; try { st.setPointerCapture(id); } catch (_) { } el.hint.hidden = true; });
  st.addEventListener('pointermove', e => { if (e.pointerId !== id) return; K.drag = Math.max(-1, Math.min(1, (e.clientX - x0) / 64)); upd(); });
  const end = e => { if (e.pointerId !== id) return; id = null; K.drag = 0; upd(); }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
  // the two arrows of a phone are ONE pad: the thumb goes from one to the other without lifting, and the inner edge of an arrow turns less than the rest of it
  if (el.dir) {
    const d = el.dir, L = d.children[0], R = d.children[1]; let pid = null;
    const set = e => { const r = d.getBoundingClientRect(), u = (e.clientX - r.left - r.width / 2) / (r.width / 2), m = Math.abs(u), s = m < 0.05 ? 0 : Math.sign(u) * (0.55 + 0.45 * Math.min(1, (m - 0.05) / 0.4)); K.dir = s; L.classList.toggle('on', s < 0); R.classList.toggle('on', s > 0); upd(); };
    const off = e => { if (e.pointerId !== pid) return; pid = null; K.dir = 0; L.classList.remove('on'); R.classList.remove('on'); upd(); };
    d.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; try { d.setPointerCapture(pid); } catch (_) { } set(e); });
    d.addEventListener('pointermove', e => { if (e.pointerId === pid) set(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) d.addEventListener(n, off);
  }
  // tilting the phone (an option): the roll of the device, whichever way it is held, on top of the arrows
  let tilt = false, seen = false;
  addEventListener('deviceorientation', e => { if (!tilt || e.gamma == null) return; seen = true; const o = (screen.orientation && screen.orientation.angle) || window.orientation || 0, r = o === 90 ? e.beta : o === 270 || o === -90 ? -e.beta : e.gamma, m = Math.abs(r); K.tilt = m < 4 ? 0 : Math.sign(r) * Math.min(1, (m - 4) / 20); upd(); });
  return {
    get tilted() { return seen; },
    // asks the device for its motion sensor (a tap must have led here: iOS only answers to one); resolves to false where there is none
    tilt(on) { tilt = !!on; if (!on) { K.tilt = 0; upd(); return Promise.resolve(true); } const D = window.DeviceOrientationEvent; if (!D) { tilt = false; return Promise.resolve(false); } if (typeof D.requestPermission !== 'function') return Promise.resolve(true); return D.requestPermission().then(r => { if (r !== 'granted') tilt = false; return r === 'granted'; }).catch(() => { tilt = false; return false; }); },
  };
}
