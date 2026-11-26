// Personalisation, game side: turns the save into the "spec" the 3D bike is built from, keeps what has been bought, and packs the
// look into a short array for the other players of a room (and unpacks theirs).
import { MODELS } from '../engine/moto.js';
import { BIKES } from '../content/bikes.js';
import { PAINTS } from '../content/items.js';
import { FINISH, HELMS, COATS, PACKS, BUILDS, SKINS, MODEL_IDS, PARTS } from '../content/custom.js';

export function makeCustom(X) {
  const { G, bike } = X, C = {};
  const RIDER = { helmet: 'integral', jacket: 'cuir', pack: 'none', build: 'moyen', height: 1, visor: 0x0b0d10, pack_c: 0x1f8f8a };
  // what a save from before knows nothing about
  const fix = () => { const c = G.cust || (G.cust = {}); c.bikes = c.bikes || {}; c.own = c.own || []; c.plate = c.plate || 'CP-750-PA'; c.rider = c.rider || {}; for (const k in RIDER) if (c.rider[k] === undefined) c.rider[k] = RIDER[k]; if (G.look.leg == null) G.look.leg = 0x1f2a3d; return c; };
  C.model = () => (BIKES.find(b => b.id === G.bike) || BIKES[0]).model;
  C.of = id => { const c = fix(); return c.bikes[id] || (c.bikes[id] = { parts: {}, own: [] }); };
  C.rider = () => fix().rider;
  C.owns = k => fix().own.includes(k);
  C.spec = (id = G.bike) => {
    const c = fix(), b = BIKES.find(q => q.id === id) || BIKES[0], M = MODELS[b.model], o = C.of(b.id), L = b.look || {}, old = b.look ? undefined : PAINTS[G.paint] && PAINTS[G.paint][1], R = c.rider;          // L: the livery a street machine comes with
    return { model: b.model, paint: o.paint ?? L.paint ?? old ?? M.col[0], paint2: o.paint2 ?? L.paint2 ?? M.col[1], finish: o.finish || L.finish || 'brillant', rim: o.rim ?? L.rim ?? 0x2c2f34, seat: o.seat ?? L.seat ?? 0x121214, plate: c.plate, parts: { ...M.opts, ...L.parts, ...o.parts },
      rider: { helmet: R.helmet, jacket: R.jacket, pack: R.pack, build: R.build, height: R.height, jacket_c: G.look.top, jeans_c: G.look.leg, helmet_c: G.look.helmet, visor: R.visor, pack_c: R.pack_c, skin: SKINS[G.tone | 0] || SKINS[0] } };
  };
  C.apply = () => { bike.set(C.spec()); if (X.foot && X.foot.dress) X.foot.dress(); };
  // buying: returns true when owned afterwards
  C.buy = (key, price, scope) => { const list = scope ? C.of(scope).own : fix().own; if (!price || list.includes(key)) return true; if (G.money < price) { X.say(null, 'Il te manque ' + X.euro(price - G.money) + '.', 2200, { quiet: true }); return false; } G.money -= price; list.push(key); X.audio.play('cash'); return true; };
  /* the look sent to the other players: numbers only, in a fixed order (older games send the first four) */
  const idx = (list, v) => Math.max(0, list.findIndex(q => q[0] === v));
  C.pack = () => { const s = C.spec(), r = s.rider, p = s.parts; return [G.look.top, G.look.leg, G.look.helmet, G.tone | 0, Math.max(0, MODEL_IDS.indexOf(s.model)), s.paint, s.paint2, idx(FINISH, s.finish), s.rim, s.seat, idx(HELMS, r.helmet), idx(COATS, r.jacket), idx(PACKS, r.pack), idx(BUILDS, r.build), Math.round(r.height * 100), (p.screen | 0) | (p.cases ? 4 : 0) | (p.top ? 8 : 0) | (p.guards ? 16 : 0) | (p.crash ? 32 : 0) | (p.can ? 64 : 0), r.visor, r.pack_c]; };
  const col = (v, d) => (Number.isFinite(+v) ? Math.max(0, Math.min(0xffffff, +v | 0)) : d), pick = (list, i, d) => (list[i | 0] ? list[i | 0][0] : d);
  C.unpack = o => { o = Array.isArray(o) ? o : []; const model = MODEL_IDS[o[4] | 0] || 'gt', M = MODELS[model], m = o[15] | 0;
    return { model, paint: col(o[5], M.col[0]), paint2: col(o[6], M.col[1]), finish: pick(FINISH, o[7], 'brillant'), rim: col(o[8], 0x2c2f34), seat: col(o[9], 0x121214), plate: '', parts: o.length > 15 ? { screen: m & 3, cases: m & 4 ? 1 : 0, top: m & 8 ? 1 : 0, guards: m & 16 ? 1 : 0, crash: m & 32 ? 1 : 0, can: m & 64 ? 1 : 0 } : { ...M.opts },
      rider: { helmet: pick(HELMS, o[10], 'integral'), jacket: pick(COATS, o[11], 'cuir'), pack: pick(PACKS, o[12], 'none'), build: pick(BUILDS, o[13], 'moyen'), height: Math.max(0.92, Math.min(1.08, (+o[14] || 100) / 100)), jacket_c: col(o[0], 0x23262b), jeans_c: col(o[1], 0x1f2a3d), helmet_c: col(o[2], 0xe9e9e4), visor: col(o[16], 0x0b0d10), pack_c: col(o[17], 0x1f8f8a), skin: SKINS[o[3] | 0] || SKINS[0] } }; };
  C.parts = () => PARTS.filter(p => MODELS[C.model()].has.includes(p[0]));
  fix(); return C;
}
