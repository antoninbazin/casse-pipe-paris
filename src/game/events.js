// Things that happen in the street while the player rides around: a bag snatcher, parcels fallen from a van, a lost tourist,
// a rider who wants a sprint. One shows up from time to time as a white halo not far ahead; riding to it starts a short mission.
// What can happen is data: EVENTS in src/content/activities.js.
import { EVENTS } from '../content/activities.js';

export function makeEvents(X) {
  const { G, nav, me } = X; let wait = 60 + Math.random() * 40, n = 0, last = '';
  const ctx = { rng: Math.random, pick: a => a[Math.floor(Math.random() * a.length)] };
  const spawn = () => {
    const sx = Math.sin(me.a), sz = Math.cos(me.a), c = nav.spare.concat(nav.far).filter(p => { const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz); return d > 110 && d < 260 && (dx * sx + dz * sz) / d > -0.2 && !X.missions.offers.some(o => Math.hypot(o.p.x - p.x, o.p.z - p.z) < 40); }); if (!c.length) return false;
    const p = ctx.pick(c), pool = EVENTS.filter(e => e.id !== last), E = ctx.pick(pool), k = E.make(ctx); last = E.id;
    const def = { id: 'ev:' + E.id + ':' + (++n), event: E.id, title: E.title, from: E.from, reward: k.reward, brief: k.brief, win: 'Affaire réglée. Le quartier te doit un café.', p0: p, build: c2 => k.steps(c2) };
    X.missions.extra.push({ def, kind: 5, p, until: X.clock() + 80 }); X.missions.refresh(); if (E.fx === 'shots' && X.street) X.street.shots(p.x, p.z); else X.audio.play('pick'); X.say(null, 'Imprévu : ' + E.title + ' Halo blanc à ' + X.km(Math.hypot(p.x - me.x, p.z - me.z)) + '.', 4600); return true;
  };
  return {
    // free: riding around with no mission, not in a shop
    tick(dt, free) {
      if (!free || (G.chap < 1 && !Object.keys(G.done).length)) return;          /* (from the first mission done) */ const ex = X.missions.extra;
      if (ex.length) { if (X.clock() > ex[0].until) { ex.length = 0; X.missions.refresh(); } return; }
      if ((wait -= dt) <= 0) wait = spawn() ? 90 + Math.random() * 70 : 20;
    },
    force: () => spawn(),
  };
}
