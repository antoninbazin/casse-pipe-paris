/* Collisions. Every vehicle is a box with a mass; a contact is an impulse at a point, so that what is hit is pushed, turned and thrown according to its
   weight, and what hits keeps the rest of its speed. The traffic drives on rails (traffic.js) until something touches it: it is then a free body
   (o.phys) that slides and spins on its tyres, may hit others in turn, and goes back to its lane, or stays there as a wreck.
   Street furniture gives way when hit hard enough. Damage: o.dm = { hp, f, b, l, r, burnt } (health, how far each side is pushed in). */
import { Scatter } from './scatter.js';

const MASS = { city: 1000, hatch: 1250, saloon: 1500, estate: 1550, suv: 1950, coupe: 1400, kangoo: 1450, van: 2100, taxi: 1550, police: 1700, sport: 1450, cabrio: 1200, retro: 650, micro: 500, ev: 2000, limo: 2150, pickup: 2200, truck: 5600, ambul: 2900, poste: 1600, benne: 9500, bus: 12000, velo: 95 };
const TOUGH = { bus: 3.4, benne: 3.4, truck: 2.2, suv: 1.25, pickup: 1.3, limo: 1.2, police: 1.35, ambul: 1.4, van: 1.2 };
export const massOf = o => (o.type && (MASS[o.type.k] || (o.type.two ? 230 : 1400))) || 1400, toughOf = o => (o.armor || 1) * ((o.type && TOUGH[o.type.k]) || 1);
/* What stands on the pavements. r: radius   m: mass   hold: the momentum (kg.m/s) it resists   pole: it falls over about its foot; the others fly
   soft: hardly felt   hx, hz: half sizes of a long thing (a box along its own axes) */
const POST = {
  lamp: { r: 0.17, m: 170, hold: 9000, pole: 1 }, sigA: { r: 0.13, m: 90, hold: 5200, pole: 1 }, sigB: { r: 0.13, m: 90, hold: 5200, pole: 1 }, bollard: { r: 0.12, m: 45, hold: 6800, pole: 1 },
  bin: { r: 0.3, m: 22, hold: 150, soft: 1 }, bench: { r: 0.55, m: 85, hold: 1300 }, column: { r: 0.9, m: 9e9, hold: 9e9 }, cabinet: { r: 0.42, m: 130, hold: 4200 }, terrace: { r: 0.55, m: 26, hold: 120, soft: 1 }, crate: { r: 0.36, m: 14, hold: 60, soft: 1 }, board: { r: 0.32, m: 12, hold: 50, soft: 1 },
  planter: { r: 0.42, m: 110, hold: 1100 }, carton: { r: 0.4, m: 8, hold: 30, soft: 1 }, trash: { r: 0.45, m: 20, hold: 80, soft: 1 }, covered: { r: 0.45, m: 150, hold: 500 }, barrier: { r: 0.6, m: 28, hold: 120, soft: 1 },
}, KINDS = Object.keys(POST), BLOCK = { shelter: { hold: 13000, m: 480 }, velos: { hold: 5200, m: 420 }, kiosk: { hold: 60000, m: 2600 } };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function makeCrash({ world, traffic, furniture, trees, touch }) {
  const C = { ev: [], bodies: [], loose: [], ride: null, extra: () => [], rails: () => [] /* vehicles that follow a path of their own whatever happens: they are felt, not pushed */, wet: 0, dirty: false, railSet: new Set() }, T = traffic, trunk = new Scatter(2); for (let i = 0; i + 2 < trees.length; i += 3) trunk.add(trees[i], trees[i + 1]);
  C.plot = 1;          // how much of a shock the vehicle of the player takes: less in the steps of a mission where one has to run into others
  const emit = e => { if (C.ev.length < 60) C.ev.push(e); };

  // ---------- damage ----------
  const dmOf = C.dm = o => o.dm || (o.dm = { hp: 1, f: 0, b: 0, l: 0, r: 0 });
  // dv: how much speed the shock took from it (m/s), at the point (px, pz)
  C.hurt = (o, px, pz, dv, at = o) => {
    if (!o || dv < 0.9 || !o.type) return 0; const d = dmOf(o), s = Math.sin(at.a), c = Math.cos(at.a), dx = px - at.x, dz = pz - at.z, lf = (dx * s + dz * c) / (o.len / 2), ls = (dx * c - dz * s) / (o.wid / 2), k = Math.min(0.42, (dv - 0.6) * 0.036) / Math.sqrt(toughOf(o)), side = Math.abs(ls) > Math.abs(lf) + 0.12;
    /* leaning on something, rubbing along it: scratches, and no more. Holding the throttle against a wall must not wear a car out */ if (dv < 2.2) { const q = side ? (ls > 0 ? 'r' : 'l') : lf > 0 ? 'f' : 'b'; if (d[q] < 0.22) d[q] += k * 0.25; if (o.foe) d.hp = Math.max(0, d.hp - 0.0045); return 0; }          /* (one that is pushed along in a mission does wear out) */
   
    if (side) { const q = ls > 0 ? 'r' : 'l'; d[q] = Math.min(0.95, d[q] + k * 1.5); } else { const q = lf > 0 ? 'f' : 'b'; d[q] = Math.min(0.78, d[q] + k); if (Math.abs(ls) > 0.45) { const w = ls > 0 ? 'r' : 'l'; d[w] = Math.min(0.95, d[w] + k * 0.45); } }
    const loss = Math.pow(dv / 21, 1.45) / toughOf(o) * (o.foe ? 1.8 : 1), was = d.hp, mineIs = C.ride && C.ride.ref === o; d.hp = Math.max(0, d.hp - (mineIs ? Math.min(0.45, loss * C.plot) : loss)); /* what the player drives survives at least two walls */ return was - d.hp;
  };

  // ---------- free bodies ----------
  C.wake = o => { if (!o.phys) { o.phys = { vx: Math.sin(o.a) * (o.v || 0), vz: Math.cos(o.a) * (o.v || 0), w: 0, t: 0, rest: 0 }; C.bodies.push(o); } o.phys.rest = 0; return o.phys; };
  const wrapB = o => { const p = o.phys, m = massOf(o), rail = C.railSet.has(o), v = p ? 0 : o.v || (rail && o.vv) || 0; return { rail, v0x: Math.sin(o.a) * v, v0z: Math.cos(o.a) * v, o, x: o.x, z: o.z, a: o.a, vx: p ? p.vx : Math.sin(o.a) * v, vz: p ? p.vz : Math.cos(o.a) * v, w: p ? p.w : 0, m, I: m * (o.len * o.len + o.wid * o.wid) / 12, len: o.len, wid: o.wid }; };
  const store = B => { const o = B.o; if (B.me) return; if (B.rail) { o.bump = Math.max(o.bump || 0, Math.hypot(B.vx - B.v0x, B.vz - B.v0z)); return; } const p = C.wake(o); p.vx = B.vx; p.vz = B.vz; p.w = B.w; o.x = B.x; o.z = B.z; };
  /* impulse at p along n (pointing from B to A; B null: something that does not move). Returns { into, dA, dB }: closing speed, speed taken from each */
  const solve = (A, B, nx, nz, px, pz, e, mu) => {
    const ax = px - A.x, az = pz - A.z, bx = B ? px - B.x : 0, bz = B ? pz - B.z : 0, rvx = A.vx + A.w * az - (B ? B.vx + B.w * bz : 0), rvz = A.vz - A.w * ax - (B ? B.vz - B.w * bx : 0), vn = rvx * nx + rvz * nz; if (vn >= 0) return null;
    const ca = az * nx - ax * nz, cb = B ? bz * nx - bx * nz : 0, k = 1 / A.m + ca * ca / A.I + (B ? 1 / B.m + cb * cb / B.I : 0), j = -(1 + e) * vn / k, tx = -nz, tz = nx, vt = rvx * tx + rvz * tz, ta = az * tx - ax * tz, tb = B ? bz * tx - bx * tz : 0, kt = 1 / A.m + ta * ta / A.I + (B ? 1 / B.m + tb * tb / B.I : 0), jt = clamp(-vt / kt, -mu * j, mu * j), fx = nx * j + tx * jt, fz = nz * j + tz * jt;
    A.vx += fx / A.m; A.vz += fz / A.m; A.w += (az * fx - ax * fz) / A.I; if (B) { B.vx -= fx / B.m; B.vz -= fz / B.m; B.w -= (bz * fx - bx * fz) / B.I; } const f = Math.hypot(fx, fz); return { into: -vn, slip: Math.abs(vt), dA: f / A.m, dB: B ? f / B.m : 0, j: f };
  };
  // two boxes: the axis of least overlap; { nx, nz } from B to A, how deep, and where they touch
  const corners = B => { const s = Math.sin(B.a), c = Math.cos(B.a), l = B.len / 2, w = B.wid / 2; return [[l, w], [l, -w], [-l, -w], [-l, w]].map(([f, r]) => [B.x + s * f + c * r, B.z + c * f - s * r]); };
  const inBox = (B, x, z, pad = 0.02) => { const dx = x - B.x, dz = z - B.z, s = Math.sin(B.a), c = Math.cos(B.a); return Math.abs(dx * s + dz * c) <= B.len / 2 + pad && Math.abs(dx * c - dz * s) <= B.wid / 2 + pad; };
  const boxes = (A, B) => {
    const dx = A.x - B.x, dz = A.z - B.z, R = (A.len + A.wid + B.len + B.wid) / 2; if (dx * dx + dz * dz > R * R) return null; const pa = corners(A), pb = corners(B); let best = null;
    for (const q of [A, B]) { const s = Math.sin(q.a), c = Math.cos(q.a); for (const [ux, uz] of [[s, c], [c, -s]]) { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of pa) { const d = p[0] * ux + p[1] * uz; if (d < a0) a0 = d; if (d > a1) a1 = d; } for (const p of pb) { const d = p[0] * ux + p[1] * uz; if (d < b0) b0 = d; if (d > b1) b1 = d; } const o1 = a1 - b0, o2 = b1 - a0; if (o1 <= 0 || o2 <= 0) return null; const pen = Math.min(o1, o2), g = o2 < o1 ? 1 : -1; if (!best || pen < best.pen) best = { pen, nx: ux * g, nz: uz * g }; } }
    let n = 0, px = 0, pz = 0; for (const p of pa) if (inBox(B, p[0], p[1])) { px += p[0]; pz += p[1]; n++; } for (const p of pb) if (inBox(A, p[0], p[1])) { px += p[0]; pz += p[1]; n++; } if (n) { best.px = px / n; best.pz = pz / n; } else { best.px = (A.x + B.x) / 2; best.pz = (A.z + B.z) / 2; } return best;
  };
  // the vehicles that could be touched from (x, z)
  const around = (x, z, R, self) => { const out = [], test = o => { if (o !== self && Math.abs(o.x - x) < R + 6 && Math.abs(o.z - z) < R + 6 && (o.x - x) ** 2 + (o.z - z) ** 2 < (R + o.len / 2) ** 2 && !(o.y > 1.2)) out.push(o); }; for (const v of T.veh) if (v.on && !(v.type.two && v.roll > 0.5)) test(v); for (const s of T.parked) test(s); for (const e of T.hard) test(e); for (const e of T.fixed) test(e); for (const e of C.extra()) test(e); for (const e of C.rails()) if (e.type && !e.solid && !e.phys) test(e); return out; };

  // ---------- street furniture ----------
  // what stands near a body is looked up again only once it has moved a little
  const posts = (own, x, z, R) => { const q = own.stood; if (q && (q.x - x) ** 2 + (q.z - z) ** 2 < 2.2) return q.l; const l = []; for (const k of KINDS) furniture.near(k, x, z, R + 1.6, (px, pz, a, s, y, hide) => l.push({ k, P: POST[k], x: px, z: pz, a, s, y, hide, r: POST[k].r * (k === 'lamp' ? 1 : s) })); trunk.around(x, z, R + 1.6, (t, i) => l.push({ k: 'tree', P: { m: 9e9, hold: 9e9 }, x: t[i], z: t[i + 1], r: 0.27 })); own.stood = { x, z, l }; return l; };
  const MAXL = touch ? 26 : 60;
  /* a thing leaves its foot (a post falls the way it was pushed) or flies off. It is put back once nobody is near, or when too many lie around */
  const topple = C.topple = (p, vx, vz, k = 1) => {
    if (p.gone) return; p.gone = true; const back = p.hide(), v = Math.hypot(vx, vz), to = Math.atan2(vx, vz), o = { k: p.k, x: p.x, y: p.y, z: p.z, a: p.a, s: p.s, lean: 0.02, to, vl: p.P.pole ? 0.6 + v * 0.1 : 2.5 + v * 0.35, vx: vx * (p.P.pole ? 0.12 : 0.85 * k), vz: vz * (p.P.pole ? 0.12 : 0.85 * k), vy: p.P.pole ? 0 : 1.3 + v * 0.16, w: p.P.pole ? 0 : (Math.random() - 0.5) * 7, pole: p.P.pole, t: 0, back, y0: p.y };
    furniture.P[p.k].loose.push(o); C.loose.push(o); if (C.loose.length > MAXL) restore(C.loose[0]); C.dirty = true;
  };
  const restore = o => { o.back(); const l = furniture.P[o.k].loose, i = l.indexOf(o); if (i >= 0) l.splice(i, 1); C.loose.splice(C.loose.indexOf(o), 1); if (o.done) o.done(); furniture.redraw(o.k); C.dirty = true; };
  // a bus shelter (a piece of the static world, tagged by main.js): its panes first, then the whole thing
  const panes = s => { const q = s.prop; if (q.glass || q.k !== 'shelter') return; q.glass = 1; furniture.broken.add(Math.round(q.x * 10) + ',' + Math.round(q.z * 10)); furniture.redraw(q.k); emit({ k: 'glass', x: q.x, y: 1.2, z: q.z, n: 46 }); C.dirty = true; };
  const raze = (s, vx, vz) => { const q = s.prop; if (s.off) return; s.off = true; panes(s); furniture.near(q.k, q.x, q.z, 0.6, (x, z, a, sc, y, hide) => topple({ k: q.k, P: { m: BLOCK[q.k].m, pole: 1 }, x, z, a, s: sc, y, hide }, vx * 0.8, vz * 0.8)); const o = C.loose[C.loose.length - 1]; if (o) { o.max = 1.35; o.done = () => { s.off = false; q.glass = 0; furniture.broken.delete(Math.round(q.x * 10) + ',' + Math.round(q.z * 10)); }; } emit({ k: 'raze', kind: q.k, x: q.x, z: q.z }); };

  // ---------- one body against everything ----------
  /* A: { x, z, a, vx, vz, w, m, I, len, wid, o, me }. Moves it out of what it is in, applies the impulses, reports. Returns the hardest contact, or null */
  const collide = A => {
    let hard = null; const note = (kind, r, o, nx, nz, px, pz) => { if (!hard || r.into > hard.into) hard = { kind, into: r.into, o, nx, nz, px, pz, slip: r.slip, dv: r.dA }; if (r.dA > 0.9 && A.o) C.hurt(A.o, px, pz, r.dA, A); if (r.into > 1.4 || r.slip > 5) emit({ k: 'crash', kind, x: px, z: pz, nx, nz, into: r.into, dv: r.dA, slip: r.slip, a: A.o, b: o, me: !!A.me }); };
    // walls: circles along the body
    const rad = A.wid / 2, n = A.len > 7 ? 5 : 3, s0 = Math.sin(A.a), c0 = Math.cos(A.a);
    for (let i = 0; i < n; i++) { const f = (A.len / 2 - rad) * (1 - 2 * i / (n - 1)), x = A.x + s0 * f, z = A.z + c0 * f, w = world.probe(x, z, rad); if (!w) continue; const px = x - w.nx * rad, pz = z - w.nz * rad;
      if (w.s && w.s.prop) { const q = w.s.prop, vn = -(A.vx * w.nx + A.vz * w.nz), B = BLOCK[q.k]; if (vn > 2.6) panes(w.s); if (B && vn * A.m > B.hold) { const k = 1 - Math.min(0.55, B.m / A.m * 1.3); note('prop', { into: vn, slip: 0, dA: vn * (1 - k) }, null, w.nx, w.nz, px, pz); raze(w.s, A.vx, A.vz); A.vx *= k; A.vz *= k; continue; } }
      A.x += w.nx * (w.pen + 0.005); A.z += w.nz * (w.pen + 0.005); const r = solve(A, null, w.nx, w.nz, px, pz, 0.16, 0.3); if (r) note('wall', r, null, w.nx, w.nz, px, pz); }
    // posts, bins, trees
    for (const p of posts(A.o || A, A.x, A.z, A.len / 2)) { if (p.gone) continue; const dx = p.x - A.x, dz = p.z - A.z, s = Math.sin(A.a), c = Math.cos(A.a), lf = dx * s + dz * c, ls = dx * c - dz * s, qf = clamp(lf, -A.len / 2, A.len / 2), qs = clamp(ls, -A.wid / 2, A.wid / 2), ex = lf - qf, es = ls - qs, d = Math.hypot(ex, es); if (d > p.r) continue;
      let nf, ns; if (d > 1e-4) { nf = -ex / d; ns = -es / d; } else if (A.len / 2 - Math.abs(lf) < A.wid / 2 - Math.abs(ls)) { nf = -Math.sign(lf); ns = 0; } else { nf = 0; ns = -Math.sign(ls); } const nx = s * nf + c * ns, nz = c * nf - s * ns, px = A.x + s * qf + c * qs, pz = A.z + c * qf - s * qs, vn = -((A.vx + A.w * (pz - A.z)) * nx + (A.vz - A.w * (px - A.x)) * nz);
      if (vn > 0.4 && vn * A.m > p.P.hold) { const loss = Math.min(0.5, p.P.hold / (A.m * vn) * 0.42 + p.P.m / A.m * 0.5), dv = vn * loss; A.vx += nx * dv; A.vz += nz * dv; A.w += ((pz - A.z) * nx - (px - A.x) * nz) * dv * A.m / A.I * 0.6; note('post', { into: vn, slip: 0, dA: p.P.soft ? 0 : dv * 1.5 }, p, nx, nz, px, pz); topple(p, A.vx * 1.1 - nx, A.vz * 1.1 - nz); continue; }
      A.x += nx * (p.r - d + 0.005); A.z += nz * (p.r - d + 0.005); const r = solve(A, null, nx, nz, px, pz, 0.12, 0.25); if (r) note(p.k === 'tree' ? 'tree' : 'post', r, p, nx, nz, px, pz); }
    // other vehicles
    for (const o of around(A.x, A.z, A.len / 2 + 1, A.o)) { const B = wrapB(o), h = boxes(A, B); if (!h) continue; if (B.rail) { A.x += h.nx * h.pen; A.z += h.nz * h.pen; const r = solve(A, B, h.nx, h.nz, h.px, h.pz, 0.2, 0.3); if (r) { store(B); C.hurt(o, h.px, h.pz, r.dB); note('veh', r, o, h.nx, h.nz, h.px, h.pz); } continue; } const all = A.m + B.m, awake = !!o.phys; A.x += h.nx * h.pen * (awake || A.me ? B.m / all : 1); A.z += h.nz * h.pen * (awake || A.me ? B.m / all : 1);
      if (awake || A.me) { B.x -= h.nx * h.pen * A.m / all; B.z -= h.nz * h.pen * A.m / all; if (world.hit(B.x, B.z, 0.4)) { B.x = o.x; B.z = o.z; } } const r = solve(A, B, h.nx, h.nz, h.px, h.pz, 0.14 + 0.16 * Math.exp(-Math.hypot(A.vx - B.vx, A.vz - B.vz) / 6), 0.32); if (!r) { if (awake || A.me) { o.x = B.x; o.z = B.z; } continue; }
      store(B); if (o.phys) o.phys.by = A.me ? 1 : A.o && A.o.phys ? A.o.phys.by : 0; C.hurt(o, h.px, h.pz, r.dB); note(o.type.two ? 'two' : T.parked.includes(o) ? 'parked' : 'veh', r, o, h.nx, h.nz, h.px, h.pz); if (o.type.two && r.dB > 2) tip(o, B.vx, B.vz); }
    // the player, when it is not he who moves
    if (!A.me && C.ride) { const S = C.ride, on = !S.parked || S.prof; if (on && !S.down && !(S.y - S.yk > 1.2) && (S.x - A.x) ** 2 + (S.z - A.z) ** 2 < 60) { const B = C.mine(S), h = boxes(A, B); if (h) { A.x += h.nx * h.pen * 0.7; A.z += h.nz * h.pen * 0.7; const r = solve(A, B, h.nx, h.nz, h.px, h.pz, 0.18, 0.3); if (r) { note('me', r, null, h.nx, h.nz, h.px, h.pz); if (S.ref) C.hurt(S.ref, h.px, h.pz, r.dB, B); C.give(S, B, r, h); } } } }
    // people
    const v = Math.hypot(A.vx, A.vz); if (v > 1.2) { const s = Math.sin(A.a), c = Math.cos(A.a), l = A.len / 2 + 0.28, wd = A.wid / 2 + 0.24, run = p => { const dx = p.x - A.x, dz = p.z - A.z; if (dx > 9 || dx < -9 || dz > 9 || dz < -9 || p.air || p.y > 1.4) return; const lf = dx * s + dz * c, ls = dx * c - dz * s; if (Math.abs(lf) > l || Math.abs(ls) > wd) return; C.throw(p, A.vx, A.vz, ls * 0.8, s, c); const kick = Math.min(0.12, 75 / A.m); A.vx *= 1 - kick; A.vz *= 1 - kick; emit({ k: 'ped', x: p.x, z: p.z, v, p, me: !!A.me, by: A.o && A.o.phys ? A.o.phys.by : 0 }); }; for (const p of T.peds) if (p.on && !(p.down > 0)) run(p); }
    return hard;
  };
  // somebody is hit: off the ground, over the bonnet when it is fast, and a long slide
  C.throw = (p, vx, vz, side = 0, s = 0, c = 1) => { const v = Math.hypot(vx, vz), q = 0.55 + Math.random() * 0.25; p.air = { vx: vx * q + c * side * 1.6, vz: vz * q - s * side * 1.6, vy: Math.min(5.6, 0.9 + v * 0.24), w: (Math.random() - 0.5) * 9 }; p.down = 3 + Math.min(9, v * 0.42); p.hurtV = v; };
  C.struck = (p, vx, vz) => { if (p.air) return; const v = Math.hypot(vx, vz); C.throw(p, vx, vz); emit({ k: 'ped', x: p.x, z: p.z, v, p, me: true }); };
  // a two-wheeler goes over; whoever rode it is thrown
  const tip = (o, vx, vz) => { if (o.roll) return; o.roll = 0.05; o.side = Math.random() < 0.5 ? -1 : 1; o.tip = 1; if (o.type.two && !o.type.empty && T.types.motoP && T.veh.includes(o)) { o.type0 = o.type0 || o.type; const p = T.peds.find(q => !q.on) || T.peds.reduce((a, b) => (Math.hypot(a.x - o.x, a.z - o.z) > Math.hypot(b.x - o.x, b.z - o.z) ? a : b)); if (p) { T.seat(p, o); C.throw(p, vx, vz); p.top = o.top || p.top; } o.type = /scoot/.test(o.type.k) ? T.types.scootP : T.types.motoP; } emit({ k: 'tip', x: o.x, z: o.z }); }; C.tip = tip;

  // ---------- the player ----------
  // his vehicle as a body (his own bike with him on it, or what he drives)
  C.mine = S => { const e = S.ref, two = !e || e.type.two, len = e ? e.len : 2.15, wid = e ? e.wid : 0.72, m = e ? massOf(e) + 75 : 300, v = S.rev ? -S.rev : S.v; return { me: true, o: e || null, x: S.x, z: S.z, a: S.a, vx: Math.sin(S.dir) * v + (S.kx || 0), vz: Math.cos(S.dir) * v + (S.kz || 0), w: S.kw || 0, m, I: m * (len * len + wid * wid) / 12 * (two ? 1.6 : 1), len, wid }; };
  // and back: what is left along the bonnet is speed, the rest is a slide that the tyres wear out
  const back = (S, B) => { const s = Math.sin(S.a), c = Math.cos(S.a), f = B.vx * s + B.vz * c, r = f < 0 && S.rev > 0 ? Math.min(S.rev, -f) : 0; S.v = Math.max(0, f); S.rev = r; S.kx = B.vx - s * (S.v - r); S.kz = B.vz - c * (S.v - r); S.kw = clamp(B.w, -5.5, 5.5); S.dir = S.a; };          /* (backing into something keeps what is left of the push) */
  // four wheels: everything he does goes through here (ride.js calls it instead of its own contacts)
  C.drive = (S, P, dt) => {
    const A = C.mine(S), sp = Math.hypot(A.vx, A.vz), n = Math.max(1, Math.min(14, Math.ceil((sp + Math.abs(A.w) * A.len / 2) * dt / 0.32))), h = dt / n; let worst = null; const high = S.air && S.y - S.yk > 1.15;
    for (let i = 0; i < n; i++) { const x0 = A.x, z0 = A.z; A.x += A.vx * h; A.z += A.vz * h; A.a += A.w * h; if (world.ramps.length && !S.air) { const fx = A.x + Math.sin(A.a) * A.len / 2, fz = A.z + Math.cos(A.a) * A.len / 2; if (world.ramp(fx, fz) - (S.y - S.yk) > 0.62) { A.x = x0; A.z = z0; const r = solve(A, null, -Math.sin(A.a), -Math.cos(A.a), fx, fz, 0.1, 0.3); if (r) worst = { kind: 'wall', into: r.into, nx: -Math.sin(A.a), nz: -Math.cos(A.a), dv: r.dA, px: fx, pz: fz }; } } if (high) continue; const q = collide(A); if (q && (!worst || q.into > worst.into)) worst = q; }
    S.x = A.x; S.z = A.z; S.a = A.a; if (worst) { back(S, A); S.scrape = worst.kind === 'wall' && worst.slip > 3 ? worst.slip : 0; } else S.scrape = 0;
    // the tyres: a slide dies out, a spin too
    const k = Math.hypot(S.kx || 0, S.kz || 0), g = (P.grip || 6) * 1.35 * (1 - 0.3 * C.wet) * dt; if (k > 0) { const q = Math.max(0, k - g) / k; S.kx *= q; S.kz *= q; S.squeal = Math.max(S.squeal || 0, Math.min(1, k / 6)); S.slide = Math.max(S.slide || 0, Math.min(1, k / 5)); } S.kw = (S.kw || 0) * Math.max(0, 1 - 2.6 * dt); if (Math.abs(S.kw) < 0.02) S.kw = 0; return worst;
  };
  /* a vehicle with a driver of its own (game/pilot.js): it goes where it points, at o.v, and takes the shocks; a hard one makes it a free body for a while */
  C.move = (o, dt) => { const A = wrapB(o), n = Math.max(1, Math.min(10, Math.ceil(o.v * dt / 0.36))), h = dt / n; let worst = null; for (let i = 0; i < n; i++) { A.x += A.vx * h; A.z += A.vz * h; const q = collide(A); if (q && (!worst || q.dv > worst.dv)) worst = q; } o.x = A.x; o.z = A.z; if (!worst) return null; if (worst.dv > 2 || Math.abs(A.w) > 0.9) { const p = C.wake(o); p.vx = A.vx; p.vz = A.vz; p.w = clamp(A.w, -5, 5); } else { o.v = Math.max(0, A.vx * Math.sin(o.a) + A.vz * Math.cos(o.a)); o.a += A.w * dt; } return worst; };
  // two wheels, or hit by somebody else while driving
  C.give = (S, B, r, h) => { S.x += -h.nx * h.pen * 0.3; S.z += -h.nz * h.pen * 0.3; if (S.ref && !S.ref.type.two) { back(S, B); S.ev.push({ k: 'hit', kind: 'veh', into: r.into, v: S.v, nx: -h.nx, nz: -h.nz, o: null, dv: r.dB, by: 1 }); } else { S.ev.push({ k: 'hit', kind: 'veh', into: r.into, v: S.v, nx: -h.nx, nz: -h.nz, o: null, dv: r.dB, by: 1 }); if (r.dB > 4.2) { S.dir = Math.atan2(B.vx, B.vz); S.v = Math.hypot(B.vx, B.vz); S.fall('veh'); } else { S.v = Math.max(0, B.vx * Math.sin(S.a) + B.vz * Math.cos(S.a)); S.wob = 1; S.kw = 0; } } };
  // his bike against a vehicle or a post: c is the contact (probe below), v his velocity. The other one takes the impulse; returns what it costs him
  C.touch = (S, c, vx, vz) => {
    const o = c.o, B = o && o.type ? wrapB(o) : null, A = C.mine(S); A.vx = vx; A.vz = vz; const px = S.x - c.nx * 0.45, pz = S.z - c.nz * 0.45;
    if (B) { const r = solve(A, B, c.nx, c.nz, px, pz, 0.2, 0.3); if (!r) return null; if (r.into > 1) { store(B); if (o.phys) o.phys.by = 1; } C.hurt(o, px, pz, Math.max(r.dB * 1.5, r.into * 0.24)); if (S.ref) C.hurt(S.ref, px, pz, r.dA * 0.6, A); if (o.type.two && r.into > 2) tip(o, B.vx, B.vz); emit({ k: 'crash', kind: T.parked.includes(o) ? 'parked' : 'veh', x: px, z: pz, nx: c.nx, nz: c.nz, into: r.into, dv: r.dA, slip: r.slip, a: S.ref, b: o, me: true }); return r; }
    if (c.post) { const p = c.post, into = -(vx * c.nx + vz * c.nz); emit({ k: 'crash', kind: p.k === 'tree' ? 'tree' : 'post', x: px, z: pz, nx: c.nx, nz: c.nz, into, dv: into, slip: 0, b: p, me: true }); if (into * A.m > p.P.hold) { topple(p, vx, vz); return { through: 1, keep: 1 - Math.min(0.6, p.P.m / A.m + 0.06) }; } } return null;
  };
  // the nearest contact for a two-wheeler: the traffic's own answer, or a post (no effect: only looks)
  const own = {}; C.probe = (x, z, rad) => { const a = T.probe(x, z, rad); if (a && a.kind !== 'ped') return a; let best = null, bd = 1e9; for (const p of posts(own, x, z, 3)) { if (p.gone) continue; const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < p.r + Math.max(0.12, rad * 0.55) && d < bd) { bd = d; best = { nx: dx / (d || 1), nz: dz / (d || 1), kind: 'post', post: p }; } } return best || a; };

  // ---------- every frame ----------
  C.step = (dt, f) => {
    C.railSet.clear(); for (const e of C.rails()) if (!e.solid) C.railSet.add(e);
    if (dt <= 0) return;
    for (let i = C.bodies.length - 1; i >= 0; i--) { const o = C.bodies[i], p = o.phys; if (!p) { C.bodies.splice(i, 1); continue; } const gone = Math.hypot(o.x - f.x, o.z - f.z) > 260; p.t += dt; if (gone) { o.phys = null; o.v = 0; C.bodies.splice(i, 1); continue; }
      const s = Math.sin(o.a), c = Math.cos(o.a), wet = 1 - 0.3 * C.wet, two = o.type.two; let vf = p.vx * s + p.vz * c, vs = p.vx * c - p.vz * s; const df = (o.free ? 0.6 : two ? 6 : 4.6) * wet * dt, ds = (two ? 6 : 8.2) * wet * dt; vf -= clamp(vf, -df, df); vs -= clamp(vs, -ds, ds); p.vx = s * vf + c * vs; p.vz = c * vf - s * vs; p.w -= clamp(p.w, -2.4 * dt, 2.4 * dt); p.w *= 1 - Math.min(1, 1.5 * dt); if (Math.abs(p.w) > 7) p.w = Math.sign(p.w) * 7;
      const sp = Math.hypot(p.vx, p.vz), n = Math.max(1, Math.min(10, Math.ceil((sp + Math.abs(p.w) * o.len / 2) * dt / 0.36))), h = dt / n, A = wrapB(o); for (let q = 0; q < n; q++) { A.x += A.vx * h; A.z += A.vz * h; A.a += A.w * h; if (sp > 0.25 || Math.abs(p.w) > 0.15) collide(A); } if (o.phys) { p.vx = A.vx; p.vz = A.vz; p.w = A.w; } o.x = A.x; o.z = A.z; o.a = A.a; o.v = 0;
      if (o.tip) o.roll += (1.42 * o.side - o.roll) * Math.min(1, dt * 7);
      if (Math.hypot(p.vx, p.vz) < 0.2 && Math.abs(p.w) < 0.12) { p.rest += dt; if (p.rest > 0.35) { o.phys = null; o.v = 0; C.bodies.splice(i, 1); if (o.settled) o.settled(); else T.settle(o); } } else p.rest = 0; }
    // furniture on its way down
    const dirty = new Set(); for (let i = C.loose.length - 1; i >= 0; i--) { const o = C.loose[i]; if (o.still) { if ((o.t += dt) > 40 && Math.hypot(o.x - f.x, o.z - f.z) > 130) restore(o); continue; } dirty.add(o.k); const lim = o.max || 1.52; o.vl += (o.pole ? 5.5 * Math.sin(o.lean) + 0.4 : 0) * dt; o.lean += o.vl * dt; if (o.lean > lim) { o.lean = lim; o.vl *= -0.22; if (Math.abs(o.vl) < 0.4) o.vl = 0; if (o.pole && !o.rang) { o.rang = 1; emit({ k: 'clang', x: o.x + Math.sin(o.to) * 2, z: o.z + Math.cos(o.to) * 2, big: o.k === 'lamp' || o.k === 'shelter' }); } }
      o.a += o.w * dt; o.vy -= 9.8 * dt; o.y += o.vy * dt; const g = world.kerb(o.x, o.z) + (o.pole ? 0 : 0.12 * o.lean); if (o.y < g) { o.y = g; if (o.vy < -1.5) o.vy *= -0.3; else o.vy = 0; const q = Math.max(0, 1 - (o.pole ? 6 : 2.2) * dt); o.vx *= q; o.vz *= q; o.w *= q; } const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt; if (!world.hit(nx, nz, 0.25)) { o.x = nx; o.z = nz; } else { o.vx *= -0.3; o.vz *= -0.3; } o.t += dt; if (Math.hypot(o.vx, o.vz) < 0.15 && Math.abs(o.vl) < 0.05 && !o.vy && (o.lean > lim - 0.02)) { o.still = 1; o.t = 0; } if (o.t > 6) { o.still = 1; o.t = 0; } }
    for (const k of dirty) furniture.redraw(k); if (dirty.size && (C.sh = (C.sh || 0) - dt) <= 0) { C.sh = 0.25; C.dirty = true; }
  };
  // a blast at (x, z): pushes, wrecks and knocks over what is around
  C.blast = (x, z, R, power, self) => { for (const o of around(x, z, R, self)) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1, k = Math.max(0, 1 - d / (R + 2)), dv = power * k * 1500 / massOf(o); const p = C.wake(o); p.vx += dx / d * dv; p.vz += dz / d * dv; p.w += (Math.random() - 0.5) * dv * 0.6; p.by = 1; C.hurt(o, x, z, 5 + 14 * k); if (o.type.two) tip(o, p.vx, p.vz); } for (const p of T.peds) if (p.on && !p.air) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; if (d < R) C.throw(p, dx / d * power * (1 - d / R) * 1.3, dz / d * power * (1 - d / R) * 1.3); } for (const p of posts({}, x, z, R * 0.7)) if (p.hide && !p.gone && p.P.m < 400 && Math.hypot(p.x - x, p.z - z) < R * 0.7) topple(p, (p.x - x) * 1.4, (p.z - z) * 1.4); };
  C.massOf = massOf; C.solve = solve; C.around = around; C.boxes = boxes; return C;
}
