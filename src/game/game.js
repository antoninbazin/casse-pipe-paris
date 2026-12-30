// The game layer: builds the shared context X and wires the systems together (missions, life in the street, on-foot play,
// screens, multiplayer). Each system lives in its own file of this folder; the content they play is data in src/content.
import * as THREE from 'three/webgpu';
import { makeBus } from '../core/bus.js';
import { makeSave } from '../core/save.js';
import { IMPACT } from '../engine/ride.js';
import { MISSIONS as SIDE, CAREER as SIDEC, QUIZ, LATE, genDef, mulberry32, hashStr } from '../content/v1.js';
import { STORY1 } from '../content/story-1.js';
import { STORY2 } from '../content/story-2.js';
import { STORY3 } from '../content/story-3.js';
import { STORY4 } from '../content/story-4.js';
import { STORY5, ACTS5, ENDING5 } from '../content/story-5.js';
import { CHAPTERS, ENDINGS } from '../content/chapters.js';
import { TRIALS } from '../content/world.js';
import { longCourse } from '../content/activities.js';
import { UPGRADES, PAINTS, LEVELS, DIFFS } from '../content/items.js';
import { WHO, LOOK } from '../content/people.js';
import { makeUI } from './ui.js';
import { makeMarkers } from './markers.js';
import { makeFoot } from './foot.js';
import { makeMissions } from './missions.js';
import { goalOf } from './steps.js';
import { makeRoam } from './roam.js';
import { makeScreens } from './screens.js';
import { makeSocial } from './social.js';
import { makeTalkie } from './talkie.js';
import { makeDrive, WORDS } from './drive.js';
import { makeMoves } from './moves.js';
import { makeGear } from './gear.js';
import { makeRares } from './rares.js';
import { makeStreet } from './street.js';
import { GRAND } from '../content/grand.js';
import { makeStyle } from './style.js';
import { makeWear } from './wear.js';
import { makeCustom } from './custom.js';
import { makeParty } from './party.js';
import { makeCoop } from './coop.js';
import { makeSpots } from './spots.js';
import { makeEvents } from './events.js';
import { makePhone } from './phone.js';
import { makeLaw } from './law.js';
import { makeSky } from './sky.js';
import { makeJobs } from './jobs.js';
import { makeBiz } from './biz.js';
import { makeRadio } from './radio.js';
import { makeWreck } from './wreck.js';
import { makeProgress } from './progress.js';
import { makeCine } from './cine.js';
import { makePilots } from './pilot.js';

const SAVE_KEY = 'cp2-save2', OFF_MAP = ['depart', 'periph', 'campagne', 'souterrain', 'boutique', 'bri'];          // side jobs of the first game that tell of places outside this map
const BLANK = () => ({ v: 3, money: 80, xp: 0, chap: 0, done: {}, medal: {}, best: {}, paint: 0, own: [0], gear: ['j0', 'h0'], look: { top: 0x23262b, helmet: 0xe9e9e4, leg: 0x1f2a3d }, char: 'bleu', tone: 0, inv: {}, stickers: {}, sights: {}, wheels: {}, rare: {}, street: { met: {}, f: {}, n: {}, inv: {}, cash: {}, pop: {}, at: {} }, seen: -1, gn: 1, up: { b: 0, a: 0, g: 0, c: 0 }, skill: {}, cars: [], vie: 100, focus: 100, bonus: 0, name: 'Le Bleu', snd: 1, amb: 1, mus: 1, forme: 100, clean: 0, plan: 0, diff: 1, hp: 100, bikes: ['gt'], bike: 'gt', act: {}, stat: {}, tro: {}, radar: {}, jumps: {}, style: 0, flags: {}, debt: 12000, steer: 0, at: null, cp: null, named: 0, room: '' });

export function makeGame(E) {
  const { D, world, ride, traffic, nav, scene, camera, bike, $, audio, net, touch } = E, PL = nav.places, bus = makeBus(), C = c => new THREE.Color(c);
  const store = makeSave(SAVE_KEY, BLANK), G = store.data, STORY = (() => { const base = STORY1.concat(STORY2, STORY3), out = []; for (let c = 0; c < CHAPTERS.length; c++) { const a = base.filter(m => m.chap === c), k = STORY4.filter(m => m.chap === c), last = c === CHAPTERS.length - 1 ? a.pop() : null; out.push(...a, ...k); if (last) out.push(last); } return out; })(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  let clock = 0, gps = null, gpsT = 0, mmT = 0, near = null; const trail = [];

  // ---------- the shared context ----------
  const person = (who, x, z, a) => { const l = LOOK[who] || [0x23262b, 0x1f2a3d]; return { who, x, z, a, ph: 0, sp: 0, s: 1, y: world.kerb(x, z), top: C(l[0]), leg: C(l[1]), skin: C(0xffffff), bag: false }; };
  const vehicle = (type, x, z, a, col) => { const T = traffic.types[type]; return { type: T, x, z, a, len: T.len, wid: T.wid, col: col == null ? T.cols[0] : C(col) }; };
  let diffC = {}; const X = {
    crash: E.crash, E, $, D, world, ride, traffic, nav, PL, bike, audio, bus, G, touch, WHO, QUIZ, scene, trail, actors: [], npcs: [], person, vehicle, STORY,
    V3: (x, y, z) => new THREE.Vector3(x, y, z), arcA: 1.1175,
    get diff() { const d = DIFFS[G.diff] || DIFFS[1], n = X.sk ? X.sk('bag') : 0; if (!n) return d; if (diffC.d !== d || diffC.n !== n) diffC = { d, n, v: { ...d, fine: d.fine * (1 - 0.08 * n) } }; return diffC.v; },                   // the difficulty in force (content/items.js)
    clock: () => clock, save: () => store.save(), wipe: () => store.wipe(), hash: hashStr, rng: mulberry32,
    keys: touch ? { e: '', f: '', act: 'touche le bouton', punch: 'bouton TAPER', slow: 'bouton AU PAS' } : { e: ' (Entrée)', f: ' (F)', act: 'Entrée', punch: 'touche T', slow: 'touche H' },
    euro: n => Math.round(n).toLocaleString('fr-FR') + ' €', fmt: s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), km: d => (d < 950 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km'),
    level: () => { let l = LEVELS[0]; for (const q of LEVELS) if (G.xp >= q[0]) l = q; return l[1]; },
    ext: (type, x, z, a, col) => { const e = vehicle(type, x, z, a, col); X.actors.push(e); return e; },
    npc: (who, x, z, a) => { const n = person(who, x, z, a); X.npcs.push(n); return n; },
    clearActors: () => { X.actors.length = 0; X.npcs.length = 0; mk.clearMarks(); },
    along: (path, s) => { for (let i = 1; i < path.length; i++) { const dx = path[i][0] - path[i - 1][0], dz = path[i][1] - path[i - 1][1], l = Math.hypot(dx, dz); if (s <= l || i === path.length - 1) { const t = l ? Math.min(1, s / l) : 0; return [path[i - 1][0] + dx * t, path[i - 1][1] + dz * t, Math.atan2(dx, dz)]; } s -= l; } return [path[0][0], path[0][1], 0]; },
    // can the Arc (at the origin) be seen from here?
    sight: (x, z) => { const L = Math.hypot(x, z); for (let t = 3; t < L - 46; t += 4) if (world.hit(x - x / L * t, z - z / L * t, 0.4)) return false; return true; },
    // every spot that can be walked to from a point (1 m grid), so that nothing to pick up ends behind a wall
    reach: (x0, z0, R) => { const seen = new Set([0]), q = [[0, 0]], out = []; for (let h = 0; h < q.length; h++) { const [i, j] = q[h]; out.push([x0 + i, z0 + j]); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj, k = a * 1000 + b; if (seen.has(k) || a * a + b * b > R * R || world.hit(x0 + a, z0 + b, 0.45)) continue; seen.add(k); q.push([a, b]); } } return out; },
    // where a person stands beside a place: at the building front (door), or just on the pavement. { x, z, a } faces the street.
    side: (p, door) => { const out = []; for (const s of [1, -1]) { const nx = Math.cos(p.a || 0) * s, nz = -Math.sin(p.a || 0) * s; let k = 0; for (let d = 1.5; d < 36; d += 0.5) { const x = p.x + nx * d, z = p.z + nz * d; if (world.hit(x, z, 0.5)) { if (k && door && d - k > 1.4) out.push({ x: p.x + nx * (d - 1.2), z: p.z + nz * (d - 1.2), d, a: Math.atan2(-nx, -nz) }); break; } if (!k && world.kerb(x, z)) { k = d; if (!door) { let o = 1.6; while (o > 0 && world.hit(p.x + nx * (d + o), p.z + nz * (d + o), 0.45)) o = Math.max(0, o - 0.4);          /* a narrow pavement: nearer the kerb rather than in the wall */ out.push({ x: p.x + nx * (d + o), z: p.z + nz * (d + o), d, a: Math.atan2(-nx, -nz) }); break; } } } } out.sort((a, b) => a.d - b.d); return out[0]; },
    standAt: (p, door) => X.side(p, door) || X.side(p, false) || { x: p.x, z: p.z, a: 0 },
  };
  const ui = X.ui = makeUI({ $, touch, audio, WHO }), mk = X.mk = makeMarkers(scene, camera);
  X.say = ui.say; X.color = C; X.mark = mk.mark; X.unmark = mk.unmark;
  // ---------- the automatic save: where the player stands (his bike, and himself when he is on foot) goes into the save with everything else.
  // It is written at every step of a mission, when a mission ends, every few seconds of free roaming and when the page is left. ----------
  const r2 = v => Math.round(v * 100) / 100; let keepT = 0, restored = false, resumeT = -1, live = false, fresh = false;
  X.keep = show => { const drv = X.drive && X.drive.cur, b = drv ? ride : X.bikeAt ? X.bikeAt() : ride; G.at = { x: r2(b.x), z: r2(b.z), a: r2(b.a), f: foot.on && !drv ? [r2(me.x), r2(me.z), r2(foot.a)] : null }; keepT = 0; store.save(); if (show) ui.saved(); };
  const foot = X.foot = makeFoot(X);
  const me = X.me = { get x() { return foot.inside ? back.x : foot.on ? foot.x : ride.x; }, get z() { return foot.inside ? back.z : foot.on ? foot.z : ride.z; }, get a() { return foot.on ? foot.a : ride.a; }, get v() { return foot.on ? Math.abs(foot.v) : ride.v; } }, back = { x: 0, z: 0 };
  bus.on('shop', d => { if (d.on) { back.x = d.shop.door.x; back.z = d.shop.door.z; } });
  const sides = SIDE.filter(m => !OFF_MAP.includes(m.id)), xp = {}; for (const k in SIDEC) xp[k] = SIDEC[k][2];
  const screens = X.screens = makeScreens(X, { CHAPTERS, STORY });
  const missions = X.missions = makeMissions(X, { STORY, CHAPTERS, ENDINGS, sides, all: SIDE, xp, genDef: seed => longCourse(genDef(seed), hashStr('long' + seed)), TRIALS, LATE, GRAND, AFFAIR: STORY5, ACTS5, ENDING5 });
  const progress = X.progress = makeProgress(X), roam = X.roam = makeRoam(X, scene), drive = X.drive = makeDrive(X), social = X.social = makeSocial(X, net), talkie = X.talkie = makeTalkie(X, net); X.bikeAt = () => drive.pose || ride;
  const moves = X.moves = makeMoves(X, scene), gear = X.gear = makeGear(X, scene), rares = X.rares = makeRares(X, scene), street = X.street = makeStreet(X, scene);          // the metro and the taxi; rollers, skate and kick scooter; the rare machines of the streets
  const spots = X.spots = makeSpots(X, scene), style = X.style = makeStyle(X), wear = X.wear = makeWear(X), custom = X.custom = makeCustom(X), events = X.events = makeEvents(X), phone = X.phone = makePhone(X), party = X.party = makeParty(X, net), coop = X.coop = makeCoop(X, net);
  const law = X.law = makeLaw(X, scene), sky = X.sky = makeSky(X, scene), jobs = X.jobs = makeJobs(X), biz = X.biz = makeBiz(X), radio = X.radio = makeRadio(X), wreck = X.wreck = makeWreck(X, scene), cine = X.cine = makeCine(X), pilots = X.pilots = makePilots(X); { const h = sky.helis[0]; if (h) PL.helipad = { x: h.hx, z: h.hz, a: 0.6, name: 'Héliport' }; }          // the open city: serious police, things that fly, trades, money that works, the radio
  X.unflag = k => { delete G.flags[k]; if (missions.M) delete missions.M.flags[k]; }; X.flag = (k, v = 1) => { if (missions.M) missions.M.flags[k] = v; G.flags[k] = v; }; X.has = k => !!((missions.M && missions.M.flags[k]) || G.flags[k]); X.effect = e => { if (e.money) { G.money += e.money; audio.play('cash'); } if (e.debt) G.debt = Math.max(0, (G.debt || 0) - e.debt); };
  Object.assign(X, { quiz: screens.quiz, talk: screens.talk, qte: screens.qte, done: missions.done, penalty: n => { if (missions.M) missions.M.stepT += n; },
    carrying: () => (missions.M && missions.M.st.carry) || '', wanted: (shop, item) => { const w = missions.M && missions.M.want; return !!w && w.shop === shop && w.item === item; }, sitting: () => !!missions.M && goalOf(missions.M.st) === 'sit' });
  const lock = () => { ride.lock = !!ui.modal || foot.on; }; ui.onModal = lock; ui.onAbort = () => (missions.M ? missions.fail('Abandon. Personne ne dira rien. Enfin, si.') : coop.leave(true));
  // back where the save says: the bike first (at launch, so that the title screen already shows the place), the rider beside it and the mission in hand when the game starts
  const place = () => { const p = G.at; if (!p || !Number.isFinite(p.x + p.z + p.a) || Math.max(Math.abs(p.x), Math.abs(p.z)) > world.lim - 3 || world.hit(p.x, p.z, 0.45)) return false; Object.assign(ride, { x: p.x, z: p.z, a: p.a, dir: p.a, v: 0, lean: 0, steer: 0 }); return true; };
  // back to where a step began (a failed step taken up again): the bike there, the rider on it or on foot beside it as he was
  X.putBack = at => { if (!at || !Number.isFinite(at.x + at.z)) return; if (roam.inside) roam.leave(); if (drive.cur) drive.reset(); foot.mount(); ride.down = null; G.at = at; if (!place()) return; afoot(); trail.length = 0; if (roam.patrol) roam.calm(); };
  const afoot = () => { const f = G.at && G.at.f; if (!f || !Number.isFinite(f[0] + f[1]) || world.hit(f[0], f[1], 0.35) || Math.max(Math.abs(f[0]), Math.abs(f[1])) > world.lim - 3) return;          /* (the metro and the taxi can leave the walker far from the bike) */ Object.assign(foot, { on: true, x: f[0], z: f[1], a: +f[2] || 0, v: 0, slow: false, sit: 0, y: world.kerb(f[0], f[1]) }); bike.rider.visible = false; bus.emit('foot', { on: true }); };
  const tune = X.tune = () => { for (const u of UPGRADES) ride[u[3]] = 1 + u[4] * (G.up[u[0]] || 0); ride.kGrip += 0.04 * X.sk('pil'); ride.kFall = 1 + 0.1 * X.sk('pil'); audio.set({ sfx: G.snd, amb: G.amb, mus: G.mus }); audio.wind(G.wind); wear.apply(); custom.apply(); };
  tune(); bus.on('foot', d => { lock(); E.onFoot(d.on); }); const placed = store.has && place(); if (placed) missions.refresh();
  addEventListener('pagehide', () => { if (live && !missions.M) X.keep(); else if (live) store.save(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && live) { if (missions.M) store.save(); else X.keep(); } });

  // a mission won, a trophy: confetti; after the very first mission, how to use what the game does not show at once
  bus.on('mission:won', () => { E.fx.burst('confetti', 46, me.x, 2.4, me.z, 0, 3.5, 0, 6); if (!G.tip1) { G.tip1 = 1; ui.say('lele', touch ? 'Un conseil : glisse le pouce vers le haut sur GAZ pour lever la roue, touche la petite carte pour ouvrir ton téléphone, et ouvre le Guide dans le menu.' : 'Un conseil : Maj + gaz pour lever la roue, Espace pour faire glisser l’arrière, M pour ton téléphone (carte, activités, trophées). Le Guide du menu dit tout.', 9000); } });
  bus.on('trophy', () => E.fx.burst('confetti', 30, me.x, 2.4, me.z, 0, 3.5, 0, 5));
  // ---------- what the ride reports: contacts, falls ----------
  const faller = person('bleu', 0, 0, 0); let bang = false;
  function rideEvents() {
    bang = false;
    for (const e of ride.ev) {
      if (e.k === 'hit') {
        const o = e.o; if (e.into > (e.kind === 'light' ? 9 : 1.5)) bang = true; if (e.kind !== 'light' && e.into > IMPACT.bump && !drive.cur) { wear.hurt(e.kind === 'ped' ? 1 : (e.dv || e.into) * 1.3); style.lose(); if (e.by) wreck.wound((e.dv - 3) * 1.6, 'Renversé par plus lourd que toi.'); }          // (the noise, the sparks and the bodywork: game/wreck.js)
        if (e.kind === 'veh' || e.kind === 'parked') { if (o) law.rammed(o, e.into); if (e.into > 1.2) jobs.shock(e.dv || e.into); } else if (e.kind !== 'ped' && e.kind !== 'light' && e.into > 1.2) jobs.shock(e.dv || e.into);
      } else if (e.k === 'fall') {
        if (missions.M) missions.M.crashes++; bang = true; bike.rider.visible = false; audio.play('crash'); ui.shake(); E.kick(1.3); style.lose(); G.stat.falls++; wear.hurt(9 + e.v * 0.75); if (e.v > 7) wreck.wound((e.v - 7) * 1.5, 'Une chute à ' + Math.round(e.v * 3.6) + ' km/h. Le bitume a gagné.'); bus.emit('fall', e);
        E.fx.burst('spark', 14, ride.x, 0.3, ride.z, Math.sin(ride.a) * e.v * 0.3, 2, Math.cos(ride.a) * e.v * 0.3, 5); E.fx.burst('dust', 8, ride.x, 0.2, ride.z, 0, 0.6, 0, 3);
        ui.say(null, ({ grip: 'L’avant a décroché : on ne freine pas sur l’angle.', wheelie: 'Retourné ! Relâche avant le point d’équilibre.', stoppie: 'Par-dessus le guidon. Moins de frein, ou moins longtemps.', land: 'Mauvaise réception : atterris droit, et pas trop vite.', slide: 'L’arrière a chassé sur le mouillé.' })[e.why] || 'Chute !' + (drive.cur ? '' : ' La moto a pris cher : ' + Math.round(G.hp) + ' %.'), 3000);
      } else if (e.k === 'up') { bike.rider.visible = !foot.on && !drive.cur; bus.emit('up'); } else if (e.k === 'kerb') audio.play('kerb'); else if (e.k === 'smash') { bang = true; }
      else if (e.k === 'land') { const i = spots.rampAt(ride.ax, ride.az); style.land(e, i); if (i != null && e.d > 3) spots.jumped(i, e.d); audio.play(e.vy > 6 ? 'thud' : 'kerb'); E.kick(Math.min(1, e.vy / 9)); E.fx.burst('dust', 6, ride.x, 0.15, ride.z, 0, 0.4, 0, 3); if (e.vy > 7.5) wear.hurt((e.vy - 7.5) * 2); }
      else if (e.k === 'drop') { audio.play('kerb'); E.kick(0.3); } else if (e.k === 'shift') audio.play('shift');
    }
    ride.ev.length = 0;
    for (const e of traffic.ev) if (e.k === 'honk') bus.emit('carhorn', e); traffic.ev.length = 0;
  }

  // ---------- keys and buttons ----------
  function horn() { if (foot.on) { if (foot.sit || foot.inside) return; foot.slow = !foot.slow; return ui.say(null, foot.slow ? 'Tu marches au pas.' : 'Tu peux courir.', 1500, { quiet: true }); } if (ride.down) return; audio.play('horn'); bus.emit('horn'); missions.horn(); }
  function action() { const m = ui.modal; if (m) { if (m.hit) m.hit(); else if (['story', 'talk', 'result'].includes(m.kind)) ui.primary(); return; } if (sky.mode && sky.act()) return; if (missions.action()) return; if (!$('act').hidden && ui.onOffer) ui.onOffer(); else if (enterFn) enterFn(); }
  // F (or the context button): get in, get out, get on, get off, whatever applies here
  const nearBike = () => Math.hypot(foot.x - ride.x, foot.z - ride.z) <= 3.4;
  const footKey = () => { if (ui.modal) return; if (sky.mode) return sky.key(); if (roam.inside) return roam.leave(); if (drive.cur) return drive.leave(); if (foot.on && !foot.sit && missions.M && missions.M.def.walk) return X.say(null, 'Pas de véhicule pour cette mission : à pied, en métro ou en taxi.', 2600, { quiet: true }); if (foot.on && !foot.sit) { const t = drive.target(); if (t && ((t.e && t.e.job) || !nearBike())) return drive.take(t); } foot.toggle(); };      // a vehicle lent for the job comes before the bike
  let enterFn = null;
  X.limiter = on => { G.lim = on === undefined ? (G.lim ? 0 : 1) : on ? 1 : 0; X.save(); X.say(null, G.lim ? 'Limiteur radar activé : à 200 m d’un radar, la moto revient toute seule à 50 km/h.' : 'Limiteur radar coupé : les radars sont annoncés 200 m avant, à toi de freiner.', 3600, { quiet: true }); };
  $('bMenu').onclick = () => (roam.inside ? roam.leave() : screens.pause()); $('mm').addEventListener('pointerdown', e => { e.preventDefault(); if (!ui.modal) { audio.play('ui'); phone.open('map'); } }); $('hornB').addEventListener('pointerdown', e => { e.preventDefault(); horn(); }); $('focusB').addEventListener('pointerdown', e => { e.preventDefault(); X.focus.toggle(); }); $('punchB').addEventListener('pointerdown', e => { e.preventDefault(); foot.swing(); });
  addEventListener('keydown', e => { if (e.repeat || /INPUT/.test(e.target.tagName)) return; const k = e.code; if (k === 'Escape') { if (ui.modal && ui.modal.x) ui.modal.x(); else if (roam.inside && !ui.modal) roam.leave(); else screens.pause(); } else if (k === 'Enter' || k === 'KeyE') action(); else if (k === 'KeyH' || k === 'KeyK') horn(); else if (k === 'KeyF') footKey(); else if (k === 'KeyT' || k === 'KeyG') foot.swing(); else if (k === 'KeyB') { if (!ui.modal) gear.next(); } else if (k === 'KeyL') { if (!ui.modal) X.limiter(); } else if (k === 'KeyC') { X.focus.toggle(); } else if (k === 'KeyO') { if (!ui.modal) progress.screen(); else if (ui.modal.kind === 'skills') ui.close(); } else if (k === 'KeyN') { if (!ui.modal) radio.next(); } else if (k === 'KeyJ') ui.journal(); else if (k === 'KeyY') coop.accept(); else if (k === 'KeyP') { if (!ui.modal && net && net.status !== 'off') social.screen(); else if (ui.modal && ui.modal.kind === 'net') ui.close(); } else if (k === 'KeyM' || k === 'Tab') { e.preventDefault(); if (!ui.modal) phone.open('map'); else if (ui.modal.kind === 'phone') ui.close(); } else if (k === 'Space' && ui.modal && ui.modal.hit) ui.modal.hit(); });

  // ---------- the hours and the weather: they go by on their own in free roam; a mission that names an hour (def.tod) or a rain (def.wx) holds them while it lasts ----------
  const HOURS = [['day', 1100], ['gold', 320], ['dusk', 280], ['night', 640]]; let hourI = 0, hourT = HOURS[0][1] * 0.6, rain = 0, rainT = 420 + Math.random() * 360, held = null;          // seconds each hour lasts: a whole day in forty minutes; a shower every ten minutes or so, at most
  const skyNow = slow => { if (held) E.sky.set(held.to || HOURS[hourI][0], slow, held.wx || 0); else E.sky.set(HOURS[hourI][0], slow, rain); };          // slow: false = at once, true = the long glide, a number = seconds
  bus.on('tod', d => { const was = held; held = d.to || d.wx != null ? d : null; if (held) skyNow(live && !fresh ? 8 : false); else if (was) skyNow(30); });          /* a mission that wants the night brings it in eight seconds, under its first card, and hands the hour back in thirty */
  bus.on('time:skip', () => { hourI = (hourI + 1) % HOURS.length; hourT = HOURS[hourI][1]; skyNow(true); }); bus.on('time:set', d => { hourI = Math.max(0, HOURS.findIndex(h => h[0] === d.to)); hourT = HOURS[hourI][1]; skyNow(false); });
  const skyTick = dt => { if (held) return; if ((hourT -= dt) <= 0) { hourI = (hourI + 1) % HOURS.length; hourT = HOURS[hourI][1]; skyNow(true); } if ((rainT -= dt) <= 0) { rain = rain ? 0 : Math.random() < 0.35 ? 0.6 + Math.random() * 0.4 : 0; rainT = rain ? 150 + Math.random() * 110 : 480 + Math.random() * 420; skyNow(45); if (rain) ui.say(null, 'Il se met à pleuvoir : la route glisse, freine plus tôt.', 3600, { quiet: true }); } };

  // ---------- HUD ----------
  // what comes next: the two stories first (the nearest of the two), then whatever is close
  const rankOf = o => (o.kind === 7 ? 0 : o.kind), nextOffer = () => { let b = null, bd = 1e9; for (const o of missions.offers) { const d = rankOf(o) * 1e6 + Math.hypot(o.p.x - me.x, o.p.z - me.z); if (d < bd) { bd = d; b = o; } } return b; };
  const onIn = k => (k === 'moto' || k === 'velo' || k === 'scoot' ? 'sur ' : 'dans ') + WORDS[k][0];
  function hud(dt, view) {
    const M = missions.M, riding = view !== 'drone' && view !== 'intro', inside = !!roam.inside, set = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; };
    set('stS', X.euro(G.money) + (ui.compact() && (G.hp < 99.5 || roam.stars() || wreck.state() != null) ? '' : ' · ' + X.level()) + (G.hp < 99.5 ? ' · moto ' + Math.round(G.hp) + ' %' : '') + (wreck.state() != null ? ' · véhicule ' + wreck.state() + ' %' : '') + (law.stars || roam.stars() ? ' · ' + '★'.repeat(law.stars || roam.stars()) : '') + social.status);       // on a small screen the rank gives way to what matters right now
    if (M) { const st = M.st, d = Math.hypot(me.x - M.T.x, me.z - M.T.z), pre = M.needVeh ? 'Remonte ' + onIn(st.veh) + X.keys.f + ' — ' : st.foot && !foot.on ? (d < 30 || M.def.walk ? 'Descends' + (drive.cur ? '' : ' de moto') + X.keys.f + ' — ' : '') : !st.foot && foot.on && !foot.inside ? 'Remonte sur ta moto' + X.keys.f + ' — ' : ''; ui.objective(pre + st.text, (st.hidden || ui.compact() ? '' : M.T.name + ' · ') + missions.bits().concat(coop.crew.size ? ['👥 à ' + (coop.crew.size + 1)] : []).join(' · '), riding && !inside); }
    else if (coop.host && coop.cur) { const o = coop.objective(); ui.objective(o[0], o[1], riding && !inside); }                    // in a friend's crew: his objective
    else if (sky.mode && sky.objective()) { const o = sky.objective(); ui.objective(o[0], o[1], riding); }
    else if (law.on) { const o = law.objective(); ui.objective(o[0], o[1], riding && !inside); }
    else if (jobs.cur) { const o = jobs.objective(); ui.objective(o[0], o[1], riding && !inside); }
    else if (roam.patrol) ui.objective((drive.wanted > 0 || (rares.hot && rares.hot.id) ? 'Recherché par la police' : 'Police aux trousses') + ' · tiens ' + Math.ceil(roam.chaseLeft()) + ' s', 'Ne te laisse pas rattraper : au bout de vingt secondes, ils abandonnent', riding && !inside);
    else if (drive.wanted > 0) ui.objective('Recherché par la police · ' + X.fmt(drive.wanted), drive.cur ? 'Sème les patrouilles, ou abandonne ' + WORDS[drive.cur.kind][0] : 'Éloigne-toi du véhicule volé', riding && !inside);
    else { const o = nextOffer(); ui.objective(o && !rankOf(o) ? (o.kind === 7 ? 'Les nuits de Valmont : ' : 'Prochaine mission : ') + o.def.title : 'Balade libre', o ? 'Halo ' + (o.kind === 7 ? 'rouge' : o.kind ? 'le plus proche' : 'orange') + ' · ' + X.km(Math.hypot(o.p.x - me.x, o.p.z - me.z)) + (roam.patrol ? ' · police aux trousses !' : '') : '', riding && !inside); }
    // the action card: a mission to start, a photo to take, or something to do in the street
    near = null; if (!M && !inside && !sky.mode && !jobs.cur && !law.on) for (const o of missions.offers) if (Math.hypot(o.p.x - me.x, o.p.z - me.z) < 9) near = o;
    let card = null; const shot = !!(M && M.st.photo && M.aim);
    if (shot) card = { id: 'photo', title: 'L’Arc est dans le cadre', body: '', go: 'Photographier' + X.keys.e, fn: () => missions.action() };
    else if (near && me.v < 5 && drive.cur) card = { id: 'nocar', title: near.def.title, body: '', go: 'Reviens avec ta moto', fn: () => ui.say(null, 'Les missions se font avec ta moto, pas avec un véhicule volé.', 3000) };
    else if (near && me.v < 5) { const d = near.def; card = { id: d.id, title: d.title + ' · ' + (d.trial && G.best[d.id] ? 'record ' + X.fmt(G.best[d.id]) : X.euro(d.reward * (G.done[d.id] ? 0.5 : 1))), body: (WHO[d.from] && !d.trial ? WHO[d.from] + ' : ' : '') + d.brief, go: (d.trial ? 'Lancer le chrono' : 'Démarrer la mission') + X.keys.e, fn: () => missions.start(d) }; }
    ui.offer(card && riding && !ui.modal ? card : null);
    // the context bar: every move available here, with its key
    const acts = [], add = (key, label, fn, go) => acts.push({ key, label, fn, go }), tip = (key, label) => acts.push({ key, label, hint: true }); enterFn = null;
    if (riding && !ui.modal) {
      if (!inside) { coop.chips(add); party.chips(add); }                    // a friend's mission to join, a friend who calls everybody
      if (inside) add('F', 'Sortir de la boutique', footKey);
      else if (sky.mode) sky.chips(add, tip);
      else if (drive.cur) { const two = drive.cur.kind === 'moto' || drive.cur.kind === 'velo', w = WORDS[drive.cur.kind][0], fix = wreck.garage(), claim = wreck.offer(), sale = fix || claim || biz.drive(), work = jobs.offer(), papers = progress.papers(); if (papers) add('', papers.label, papers.fn); if (sale) { add('Entrée', sale.label, sale.fn, true); enterFn = sale.fn; } if (work) { add(sale ? '' : 'Entrée', work.label, work.fn, work.go); if (!sale) enterFn = work.fn; } if (ride.v < 2) add('F', (two ? 'Descendre ' : 'Sortir ') + (w.startsWith('le ') ? 'du ' + w.slice(3) : 'de ' + w), footKey); tip('H', 'Klaxon'); tip('S', 'Frein, puis marche arrière'); if (ride.nosL && !two) tip('Maj', 'Nitro'); if (!two) tip('Espace', 'Frein à main'); add('N', radio.label(), () => radio.next()); }
      else if (!foot.on) { const claim = !ride.down && wreck.offer(); if (claim) { add('Entrée', claim.label, claim.fn, true); enterFn = claim.fn; } if (!ride.down) { if (ride.v < 2) add('F', 'Descendre de moto', footKey); tip('Maj', 'Lever la roue'); tip('Espace', 'Frein arrière'); tip('M', 'Carte'); tip('V', 'Vue'); } }
      else if (!(foot.down > 0)) {
        const o = roam.offer(!!M && goalOf(M.st) === 'canvass'), t = !foot.sit && !nearBike() && drive.target();
        const lent = t && t.e && t.e.job, tj = !lent && nearBike() ? drive.target() : null, lent2 = tj && tj.e && tj.e.job ? tj : null;
        if (foot.sit) add('F', 'Se lever', footKey); else if (lent || lent2) add('F', 'Remonter ' + onIn((lent ? t : lent2).kind), footKey, true); else if (nearBike()) add('F', 'Monter sur ta moto', footKey, !o); else if (t) add('F', (t.e ? 'Reprendre ' + WORDS[t.kind][0] : 'Voler ' + WORDS[t.kind][1]), footKey);
        const o2 = !card && !foot.sit ? wreck.offer() || rares.offer() || moves.offer() || street.offer() || sky.offer() || biz.offer() : null, chat = o && o.id === 'talk' && !(M && goalOf(M.st) === 'canvass');          // a rare machine to take, a metro entrance: before a chat with a passer-by (there is always one on a pavement)
        if (o && !card && !(chat && o2)) { add('Entrée', o.label, o.fn, true); enterFn = o.fn; }
        else if (o2) { add('Entrée', o2.label, o2.fn, true); enterFn = o2.fn; }          // a rare machine to take, a metro entrance
        gear.chips(add);
        if (!foot.sit) { tip('T', 'Taper'); tip('H', foot.slow ? 'Courir' : 'Marcher au pas'); }
      }
    }
    if (riding && !ui.modal && net && net.status === 'on') tip('R', 'Talkie (maintenir)');
    ui.context(acts);
    const vf = !!(M && M.st.photo && foot.on && M.view) && riding && !ui.modal; $('vf').hidden = !vf; $('vf').className = M && M.aim ? 'ok' : '';
    // buttons that change with the situation
    set('hornB', foot.on ? (foot.slow ? 'COURIR' : 'AU PAS') : 'KLAXON'); set('gas', foot.on ? 'AVANCER' : 'GAZ'); set('brk', foot.on ? 'RECULER' : 'FREIN');
    $('punchB').hidden = !foot.on || inside || !!foot.sit || !!sky.mode; $('hornB').hidden = !!sky.mode; $('forme').hidden = !foot.on || inside; if (foot.on) $('formeB').style.width = Math.round(G.forme) + '%';
    if ((mmT -= dt) <= 0 && riding && !inside) { mmT = 0.1; const dots = []; roam.dots(dots); biz.dots(dots); sky.dots(dots); jobs.dots(dots); law.dots(dots); pilots.dots(dots); spots.dots(dots); moves.dots(dots); rares.dots(dots); street.dots(dots); if (phone.pin) dots.push({ x: phone.pin.x, z: phone.pin.z, col: '#ff5fa2', r: 5 }); for (const e of drive.left) dots.push({ x: e.x, z: e.z, col: '#ff8a2a', r: 3.5, near: true });
      if (M) { if (missions.goal.visible) dots.push({ x: M.T.x, z: M.T.z, col: '#ffd24a', r: 6 }); for (const e of X.actors) dots.push({ x: e.x, z: e.z, col: '#ff5fa2', r: 4 }); if (M.tg) dots.push({ x: M.tg.x, z: M.tg.z, col: '#ff8a2a', r: 5 }); if (M.run) dots.push({ x: M.run.g.x, z: M.run.g.z, col: '#ff5fa2', r: 4 }); if (M.items) for (const it of M.items) if (it) dots.push({ x: it[0], z: it[1], col: '#fff', r: 3.5 }); }
      else for (const o of missions.offers) dots.push({ x: o.p.x, z: o.p.z, col: missions.KIND_COL[o.kind], r: 5 });
      coop.dots(dots); social.dots(dots); if (foot.on || drive.cur) dots.push({ x: X.bikeAt().x, z: X.bikeAt().z, col: '#8fd0ff', icon: 'moto', s: touch ? 1.7 : 1 }); nav.draw($('mm').getContext('2d'), $('mm').width, me, { route: gps, dots }); }
    $('mm').hidden = !riding || inside; $('sub').style.visibility = inside ? 'hidden' : '';
  }

  return {
    G, WHO, STORY, CHAPTERS, GRAND, foot, me, ui, bus, roam, missions, screens, X,
    get M() { return missions.M; }, get modal() { return ui.modal; }, get offers() { return missions.offers; }, get hasSave() { return store.has; },
    style, wear, spots, events, phone, get smoke() { return wear.smoke(); },
    get shot() { const M = missions.M; return !!(M && M.st.photo && foot.on && M.view); }, get cam() { return cine.cam || roam.cam || sky.cam; }, law, sky, jobs, biz, radio, drive, wreck, progress, slow: raw => X.focus.tick(raw),
    // a vehicle that is not the player's bike is being driven: { kind, two, len }; the bike then waits at bikePose
    get driving() { const e = drive.cur; return e ? { kind: e.kind, two: e.kind === 'moto' || e.kind === 'velo', len: e.len } : null; }, get bikePose() { return drive.pose; },
    // the rider thrown off the bike, while a fall lasts: { x, z }
    get fallen() { return ride.down && !drive.cur ? ride.down.body : null; },
    start: id => missions.start(missions.defOf(id)), fail: why => missions.fail(why), refresh: missions.refresh, defOf: missions.defOf, horn, action, punch: () => foot.swing(), toggleFoot: footKey,
    story: screens.story, garage: () => screens.garage(), pause: screens.pause, career: screens.career, options: screens.options, netScreen: social.screen, studio: (t, back) => screens.studio(t, back), custom, party, coop, talkie, social, close: ui.close,
    // where the game will pick up, for the title screen: { name, street, mission, step, steps } (nothing while there is no save)
    get resume() { if (!store.has) return null; const cp = G.cp, def = cp && missions.defOf(cp.id), p = G.at; return { name: G.name, street: p && placed !== false ? world.street(p.x, p.z) || '' : '', mission: def && missions.savable(def) ? def.title : '', step: cp ? (cp.i | 0) + 1 : 0 }; },
    get spare() { const b = store.spare, d = b && b.data; if (!d || !Object.keys(d.done || {}).length || Object.keys(d.done).length <= Object.keys(G.done).length) return null; return { text: 'chapitre ' + ((d.chap | 0) + 1) + ', ' + Object.keys(d.done).length + ' mission' + (Object.keys(d.done).length > 1 ? 's' : '') }; }, recover: () => store.restore(),
    reset() { store.backup(); store.reset({ name: G.name, nameAuto: G.nameAuto, snd: G.snd, amb: G.amb, mus: G.mus, char: G.char, tone: G.tone, look: G.look, steer: G.steer, room: G.room }); restored = true; resumeT = -1; fresh = true; style.reset(); gear.off(); rares.hot = null; street.reset(); phone.pin = null; held = null; hourI = 0; rain = 0; skyNow(false); missions.stop(); if (roam.inside) roam.leave(); law.clear(); sky.reset(); jobs.stop(''); progress.reset(); radio.set(0, true); drive.reset(); roam.calm(); foot.mount(); roam.heat = 0; ride.down = null; lock(); tune(); store.save(); missions.refresh(); },
    begin() {
      const old = store.has && !fresh; fresh = false; audio.start(); missions.normalize(); if (old && !G.named && G.nameAuto === 0 && G.name && G.name !== 'Le Bleu') G.named = 1;      // a save from before the pseudo was asked: only those who never typed one are asked
      if (!restored) { restored = true; if (old) { afoot(); if (G.cp) resumeT = 0.4; } }                                 // the mission in hand comes back once the cards below are closed
      const news = old && !G.guide15; G.guide15 = G.guide14 = 1; try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* not offered here */ }          /* (asks the browser not to evict the save) */
      if (!store.save()) ui.say(null, 'Attention : ce navigateur refuse d’enregistrer la partie (navigation privée, ou stockage plein). Elle sera perdue à la fermeture de la page.', 9000); if (G.seen < G.chap) screens.story(G.chap); else if (news) screens.guide(true);        // a save from an earlier version is told once what is new
    },
    tick(dt, view) {
      clock += dt; ui.tick(dt); const playing = view !== 'intro', M0 = missions.M; live = playing;
      if (resumeT >= 0 && playing && !ui.modal && (resumeT -= dt) < 0) { resumeT = -1; if (G.cp && !missions.M && !missions.resume(G.cp)) { G.cp = null; store.save(); } }
      if (playing && !ui.modal && !M0 && resumeT < 0 && !ride.down && (keepT += dt) > 8) { const b = X.bikeAt(), p = G.at; if (!p || Math.hypot(p.x - b.x, p.z - b.z) > 10 || !!p.f !== (foot.on && !drive.cur) || (p.f && Math.hypot(p.f[0] - me.x, p.f[1] - me.z) > 6)) X.keep(); else keepT = 0; }
      if (foot.on && playing && (!ui.modal || foot.inside)) foot.step(dt);
      const last = trail[trail.length - 1]; if (!last || Math.hypot(last[0] - me.x, last[1] - me.z) > 3) { trail.push([me.x, me.z]); if (trail.length > 600) { trail.shift(); if (M0 && M0.k) M0.k = Math.max(0, M0.k - 1); if (roam.patrol) roam.patrol.k = Math.max(0, roam.patrol.k - 1); } }
      rideEvents(); ride.wet = E.sky.wet; const riding = playing && !foot.on && !ui.modal && !ride.down;
      style.tick(dt, riding, E.sky); wear.tick(dt); spots.tick(dt, riding); phone.tick(dt); if (playing && !ui.modal) skyTick(dt); events.tick(dt, playing && !ui.modal && !missions.M && !roam.inside && !foot.on && !jobs.cur && !law.on);
      if (phone.pin && Math.hypot(phone.pin.x - me.x, phone.pin.z - me.z) < 16) { phone.pin = null; ui.say(null, 'Tu es arrivé à ton repère.', 2400, { quiet: true }); audio.play('pick'); }
      if (playing && !ui.modal) pilots.tick(dt); if (missions.M && !ui.modal && playing) missions.tick(dt, bang);
      cine.tick(dt); if (cine.on && !ui.modal) cine.close(); wreck.tick(dt, playing && !ui.modal); progress.tick(dt, playing && !ui.modal); law.tick(dt, playing && !ui.modal); sky.tick(dt, playing && !ui.modal); jobs.tick(dt, playing && !ui.modal); biz.tick(dt, playing && !ui.modal); radio.tick(dt, playing);
      roam.tick(dt, !!missions.M, playing && !ui.modal); drive.tick(dt, playing && !ui.modal); gear.tick(dt, playing && !ui.modal); rares.tick(dt); street.tick(dt, playing && !ui.modal, playing && !ui.modal && !missions.M && !roam.inside);
      { const M = missions.M; if (M && M.def.walk && !foot.on && !drive.cur && !ui.modal && !M.st.scene) { ride.v = 0; foot.toggle(); if (foot.on) X.say(null, 'Ta moto reste ici : la suite se fait à pied, en métro ou en taxi.', 4200, { quiet: true }); } }          // a job done without the bike: the rider gets off as soon as it starts
      if ((gpsT -= dt) <= 0) { gpsT = 1.5; const M = missions.M, t = M ? missions.gpsTarget() : coop.target() || (sky.mode ? null : jobs.target()) || phone.pin || (nextOffer() || {}).p; gps = t ? nav.route(me.x, me.z, t.x, t.z).pts : null; }
      social.tick(dt, playing); party.tick(dt); coop.tick(dt, playing); talkie.tick(dt, playing && !ui.modal);
      // who and what is drawn on top of the ordinary traffic
      const ex = traffic.extras; ex.length = 0; for (const e of X.actors) ex.push(e); for (const e of roam.actors) ex.push(e); for (const e of law.actors) ex.push(e); for (const e of drive.actors) ex.push(e); for (const e of wreck.props) ex.push(e); social.actors(ex);
      const gs = traffic.guests; gs.length = 0; const M = missions.M;
      if (foot.on && !cine.on && !(M && M.st.photo && M.view)) gs.push(foot);
      if (ride.down && !drive.cur) { const b = ride.down.body; Object.assign(faller, { me: true, skin: foot.skin, leg: foot.leg, x: b.x, z: b.z, a: b.a, lie: b.lie, y: world.kerb(b.x, b.z) + (b.y || 0), top: foot.top, helm: X.color(G.look.helmet) }); gs.push(faller); }
      for (const n of X.npcs) gs.push(n); for (const n of missions.people()) gs.push(n); roam.people(gs); law.people(gs); wreck.people(gs); cine.people(gs); pilots.people(gs); street.people(gs); social.people(gs); if (gs.length > 30) gs.length = 30;
      mk.tick(dt, clock);
      if (missions.goal.visible) { const dd = M && M.st.foot ? Math.hypot(me.x - M.T.x, me.z - M.T.z) : 99; missions.goal.children[0].visible = dd > 5; missions.goal.userData.noLabel = dd <= 7; }
      hud(dt, view);
    },
  };
}
