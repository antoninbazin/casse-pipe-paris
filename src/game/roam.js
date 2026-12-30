// Life outside the missions: shops to walk into, café terraces, passers-by to talk to (or to shove), the club's stickers to find,
// and the police that comes looking when the player goes too far. All of it is driven by the data of src/content/world.js.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHOPS, TERRACES, TERRACE_MENU, SIGNS, CHATTER, GOSSIP, NEWS, BANDE, SIGHTS } from '../content/world.js';
import { makeInteriors } from './interiors.js';

const pick = a => a[Math.floor(Math.random() * a.length)];

const CHASE = 20, SHAKE = 70;          // a patrol is lost after CHASE seconds without a catch, or SHAKE metres ahead of it for 2.5 s          // seconds a patrol keeps after the player before it gives up
export function makeRoam(X, scene) {
  const { G, PL, world, traffic, nav, mk, foot, ride, me } = X;
  const interiors = makeInteriors(scene, { x: world.lim + 700, z: 0 });
  const roam = { heat: 0, patrol: null, actors: [], cam: null, shops: [], terraces: [], stickers: [], locals: [], sights: [] };
  const along = (q, d, off) => [q.x + Math.cos(q.a) * d + Math.sin(q.a) * off, q.z - Math.sin(q.a) * d + Math.cos(q.a) * off];      // d along the building front, off towards the street

  // ---------- shops: a sign, a door, an interior ----------
  /* the door of a shop: at the building front beside its place, or a little further along the street when there is no front right there
     (a garden, a gateway: Lélé's garage had lost its door that way when the map grew) */
  const doorOf = p => { let q = X.side(p, true); for (let k = 1; !q && k <= 8; k++) for (const sg of [1, -1]) if (!q) q = X.side({ x: p.x + Math.sin(p.a || 0) * k * 5 * sg, z: p.z + Math.cos(p.a || 0) * k * 5 * sg, a: p.a }, true); return q; };
  for (const s of SHOPS) { const p = PL[s.place], q = p && doorOf(p); if (!q) continue; mk.sign(q, s.sign[0], s.sign[1], s.sign[2]); roam.shops.push(Object.assign({ door: q }, s)); }
  for (const [place, text, bg, fg] of SIGNS) { const q = PL[place] && X.side(PL[place], true); if (q) mk.sign(q, text, bg, fg); }
  let inside = null, keeper = null, camT = 0, back = null;
  const menuOf = shop => { const l = shop.menu.filter(it => !it.mission || X.wanted(shop.id, it.item)); if (shop.kind === 'garage' && X.law && (X.law.on || X.drive.wanted > 0 || roam.heat >= 1)) l.unshift({ id: 'spray', label: 'Peinture express : la police ne te reconnaît plus', price: 150, run: spray }); if (X.biz && X.biz.canRob(shop)) l.push({ id: 'rob', label: 'Vider la caisse (et filer)', run: (s, out) => X.biz.rob(s, out) }); return l; };
  // a new colour while the police circles outside: they were looking for the other one
  const spray = (shop, out, list) => { if (G.money < 150) return X.say(shop.keeper, 'La discrétion, c’est 150 €. D’avance.', 2600); G.money -= 150; X.audio.play('cash'); const c = [0x9c2228, 0x1f4f8f, 0x2d6b46, 0x23262b, 0xd8a21e, 0xe7e5df, 0x5a2d6e][Math.floor(Math.random() * 7)]; X.custom.of(G.bike).paint = c; X.custom.apply(); X.drive.wanted = 0; roam.heat = 0; if (roam.patrol) roam.calm(); X.law.clear('Nouvelle couleur, nouvelle vie : les patrouilles cherchent une autre moto.'); X.say(shop.keeper, 'Ça sèche en trois minutes. Ne t’appuie pas dessus.', 3200); X.save(); list(); };
  function buy(shop, it, list) {
    if (it.once && G.inv[it.id]) return X.say(null, 'Tu l’as déjà.', 1800); const price = it.mission ? 0 : it.price || 0; if (G.money < price) return X.say(shop.keeper, 'Il te manque ' + (price - G.money) + ' €. Les missions paient.', 2600);
    if (it.run) return it.run(shop, leave, list);
    if (it.repair) { const r = X.wear.repair(0); X.say(shop.keeper, r === 'ok' ? 'Elle n’a rien, ta moto. Reviens quand tu l’auras abîmée.' : r === 'money' ? 'Il te manque ' + (X.wear.cost() - G.money) + ' €. Je ne fais pas crédit, j’ai essayé une fois.' : 'Voilà, comme neuve. Les traces sur le carénage, je les ai laissées : ça fait du vécu.', 3800); return list(); }
    G.money -= price; if (price) X.audio.play('cash'); if (it.xp) G.xp += it.xp; if (it.hour) { X.bus.emit('time:set', { to: it.hour }); X.say(null, it.hour === 'night' ? 'Les heures passent. Dehors, il fait nuit.' : 'Tu te réveilles avec la marque de la banquette sur la joue. Il fait jour.', 3600); } if (it.forme) G.forme = Math.min(100, G.forme + it.forme); if (it.item) G.inv[it.item] = (G.inv[it.item] || 0) + 1; if (it.once) G.inv[it.id] = 1; if (it.set) Object.assign(G, it.set); if (it.wear) { G.look[it.wear[0]] = it.wear[1]; if (!G.gear.includes(it.wear[2])) G.gear.push(it.wear[2]); X.tune(); }
    if (it.news) X.say(null, pick(NEWS), 5200); if (it.talk === 'bande') { const l = pick(BANDE); X.say(l[0], l[1], 5200); } if (it.watch) { X.bus.emit('time:skip', { h: 1 }); G.forme = Math.min(100, G.forme + 15); X.say(null, pick(GOSSIP), 5600); }
    X.bus.emit('shop:buy', { shop: shop.id, it }); X.save();
    if (it.play === 'flipper') return X.screens.qte({ title: 'Flipper', steps: ['Lancer la bille', 'Rampe', 'Sauver la bille', 'Cible', 'Extra-balle'] }, () => { G.money += 30; X.audio.play('ok'); X.say(null, 'Extra-balle et 30 € : la machine t’adore.', 3200); X.save(); list(); });
    if (it.open) return X.screens[it.open](list);
    if (it.item && it.mission) return leave();
    list();
  }
  const menu = (shop, items, title, bye, onBye) => { const list = () => X.ui.open('shop', c => { X.ui.head(c, title + ' · ' + X.euro(G.money), shop.name, X.WHO[shop.keeper] ? X.WHO[shop.keeper] + ' : « ' + shop.hello + ' »' : ''); for (const it of items()) X.ui.btn(c, it.label + (it.price ? ' · ' + X.euro(it.price) : '') + (it.repair ? ' · ' + (G.hp >= 100 ? 'elle est en parfait état' : 'état ' + Math.round(G.hp) + ' % · ' + X.euro(X.wear.cost())) : ''), () => buy(shop, it, list)); X.ui.btn(c, bye, onBye, 'mbtn go'); }); list(); };
  function enter(shop) {
    if (inside || foot.inside) return; back = { x: foot.x, z: foot.z, a: foot.a };
    X.ui.fade(() => { inside = shop; interiors.show(shop.kind); const s = interiors.spots; Object.assign(foot, { inside: shop.id, x: s.me.x, z: s.me.z, a: s.me.a, v: 0, y: 0 }); keeper = X.person(shop.keeper, s.keeper.x, s.keeper.z, s.keeper.a); keeper.y = 0; camT = 0; X.audio.play('bell'); X.bus.emit('shop', { on: true, shop }); menu(shop, () => menuOf(shop), 'Boutique', 'Sortir', leave); });
  }
  function leave() {
    if (!inside) return; if (X.ui.modal) X.ui.close();
    X.ui.fade(() => { interiors.hide(); Object.assign(foot, { inside: null, x: back.x, z: back.z, a: back.a + Math.PI, y: world.kerb(back.x, back.z) }); const shop = inside; inside = null; keeper = null; roam.cam = null; X.audio.play('bell'); X.bus.emit('shop', { on: false, shop }); });
  }

  // ---------- café terraces: tables on the pavement, people sitting, a chair for the player ----------
  const tmat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25 });
  const spotsOf = [...TERRACES, ...roam.shops.filter(s => s.terrace).map(s => ({ id: 't_' + s.id, place: s.place, name: 'Terrasse · ' + s.name, door: s.door }))];
  for (const t of spotsOf) {
    const q = t.door || (PL[t.place] && X.side(PL[t.place], true)); if (!q) continue; if (t.sign) mk.sign(q, t.sign[0], t.sign[1], t.sign[2]);
    const parts = [], chairs = [], add = (g, c) => { g = g.toNonIndexed(); const n = g.attributes.position.count, col = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); parts.push(g); };
    for (const d of [2.7, 4.9, 7.1, -2.7, -4.9]) { const [x, z] = along(q, d, 0.15); if (world.hit(x, z, 0.9) || !world.kerb(x, z)) continue; const y = 0.15;
      add(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 16).translate(x, y + 0.73, z), 0xe9e4d6); add(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8).translate(x, y + 0.36, z), 0x1b1d20); add(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 12).translate(x, y + 0.02, z), 0x1b1d20);
      for (const sd of [-1, 1]) { const [cx, cz] = along(q, d + sd * 0.78, 0.15), a = q.a - sd * Math.PI / 2; if (world.hit(cx, cz, 0.4)) continue;
        add(new THREE.BoxGeometry(0.4, 0.04, 0.4).rotateY(a).translate(cx, y + 0.45, cz), 0x8a2a22); add(new THREE.BoxGeometry(0.4, 0.42, 0.04).translate(0, 0.25, -0.2).rotateY(a).translate(cx, y + 0.45, cz), 0x8a2a22); for (const [lx, lz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) add(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 6).translate(lx, 0.225, lz).rotateY(a).translate(cx, y, cz), 0xc0c4c8);
        chairs.push({ x: cx, z: cz, a, taken: null }); } }
    if (!parts.length) continue; const m = new THREE.Mesh(mergeGeometries(parts), tmat); m.castShadow = m.receiveShadow = true; scene.add(m);
    chairs.forEach((c, i) => { if ((X.hash(t.id) + i * 7) % 5 < 2) { c.taken = X.person(pick(['gege', 'comt', 'vendeur', 'serveur', 'adj', 'mart']), c.x, c.z, c.a); c.taken.sit = 1; c.taken.y = 0.15; } });
    roam.terraces.push({ id: t.id, place: t.place, name: t.name, x: q.x, z: q.z, a: q.a, chairs, keeper: 'serveur', hello: 'Je vous écoute.' });
  }
  const freeChair = () => { let best = null, bd = 1.7; for (const t of roam.terraces) { if (Math.hypot(t.x - foot.x, t.z - foot.z) > 14) continue; for (const c of t.chairs) { if (c.taken) continue; const d = Math.hypot(c.x - foot.x, c.z - foot.z); if (d < bd) { bd = d; best = { t, c }; } } } return best; };
  let seat = null;
  const sit = s => { seat = s; foot.sitAt(s.c.x, s.c.z, s.c.a); foot.y = 0.15; }, order = () => seat && menu(seat.t, () => TERRACE_MENU, 'En terrasse', 'Refermer la carte', X.ui.close);

  // ---------- the band in front of the bar: three of them, and their bikes on the pavement ----------
  { const bar = roam.shops.find(s => s.id === 'bar'), gar = roam.shops.find(s => s.id === 'garage'), T = traffic.types.motoP;       // the band's bikes at the kerb, nobody on them
    if (bar) { [[-9.4, 'yoni'], [-10.5, 'ste'], [9.6, 'mart']].forEach(([d, w], k) => { const [x, z] = along(bar.door, d, -0.5); if (!world.hit(x, z, 0.5)) roam.locals.push(X.person(w, x, z, bar.door.a + (k - 1) * 0.5)); }); [11.2, 12.4, 13.6, 14.8].forEach((d, k) => { const [x, z] = along(bar.door, d, 0.6); if (!world.hit(x, z, 1.1) && world.kerb(x, z)) traffic.fixed.push({ type: T, x, z, a: bar.door.a + 0.5, len: T.len, wid: T.wid, col: T.cols[k % T.cols.length] }); }); }
    if (gar) { const [x, z] = along(gar.door, 2.8, -0.4); if (!world.hit(x, z, 0.5)) roam.locals.push(X.person('lele', x, z, gar.door.a)); } }

  // ---------- the club's stickers, hidden on the pavements of the quarter around the Étoile (the map has grown since; they stayed findable) ----------
  { const r = X.rng(4242), N = nav.nodes; for (let n = 0; roam.stickers.length < 24 && n < 6000; n++) { const p = N[Math.floor(r() * N.length)], a = r() * 6.283, d = 6 + r() * 12, x = p[0] + Math.sin(a) * d, z = p[1] + Math.cos(a) * d; if (!nav.core(x, z) || Math.hypot(x, z) < 110 || !world.kerb(x, z) || world.hit(x, z, 1) || roam.stickers.some(s => Math.hypot(s.x - x, s.z - z) < 150)) continue; roam.stickers.push({ x, z, i: roam.stickers.length }); } }
  const gold = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 8, 20), mk.flat('#ffd24a', { opacity: 0.95 })); m.visible = false; scene.add(m); return m; });
  const left = () => roam.stickers.filter(s => !G.stickers[s.i]);
  // ---------- places of Paris to come across: riding or walking up to one is enough ----------
  for (const [id, name, x, z, r, tag] of SIGHTS) { const n = nav.nodes[nav.nearest(x, z)], near = n && Math.hypot(n[0] - x, n[1] - z) < 260; roam.sights.push({ id, name, tag, x, z, r, nx: near ? n[0] : x, nz: near ? n[1] : z }); }
  let sightT = 0;
  const sights = dt => { if ((sightT -= dt) > 0) return; sightT = 0.5; G.sights = G.sights || {};
    for (const s of roam.sights) { if (G.sights[s.id] || Math.min(Math.hypot(s.x - me.x, s.z - me.z), Math.hypot(s.nx - me.x, s.nz - me.z)) > s.r) continue;
      G.sights[s.id] = 1; const n = Object.keys(G.sights).length, all = n >= roam.sights.length; let pay = 40, msg = 'Lieu découvert : ' + s.name + ' (' + n + '/' + roam.sights.length + ') : +40 €'; if (all) { pay += 600; msg += '. Tout Paris y est passé : bonus 600 €.'; }
      G.money += pay; G.xp += 15; X.audio.play('ok'); X.say(null, msg, 4600); X.save(); return; } };

  // ---------- the police: comes when the heat is up and no mission is running ----------
  const addHeat = (n, why) => { roam.heat = Math.min(3, roam.heat + n); if (why && roam.heat >= 2 && !roam.patrol) X.say(null, why, 2600, { quiet: true }); };
  let cool = 0;
  function patrolTick(dt, busy) {
    roam.heat = Math.max(0, roam.heat - dt / 32); if (X.law && X.law.on) { roam.heat = 0; if (roam.patrol) roam.calm(); return; } const p = roam.patrol, hot = X.drive && X.drive.wanted > 0; if (cool > 0) cool -= dt;
    if (!p) { if (roam.heat >= 2 && !busy && !inside && cool <= 0) { const e = X.vehicle('police', me.x - Math.sin(me.a) * 45, me.z - Math.cos(me.a) * 45, me.a, 0xf1f1ee);          /* 45 m behind: 25 more and it is lost */ roam.actors.push(e); roam.patrol = { e, k: Math.max(0, X.trail.length - 22), t: 0, ok: 0, sus: 0, hide: 0 }; X.say('flic', 'Vous, là ! Arrêtez-vous !', 3200); X.bus.emit('chase', { on: true }); } return; }
    const e = p.e, gap = Math.hypot(e.x - me.x, e.z - me.z), trail = X.trail; p.t += dt; p.k = Math.min(trail.length - 1, p.k + (ride.down && gap < 12 ? 0 : dt * ((hot ? 14.2 : 12.4) + X.diff.police + (roam.heat >= 2.9 ? 1 : 0)) / 3));          /* (slower than any bike ridden with a little nerve; it waits for a rider who has fallen) */ const a = trail[Math.floor(p.k)] || [e.x, e.z]; if (Math.hypot(a[0] - e.x, a[1] - e.z) > 0.5) e.a = Math.atan2(a[0] - e.x, a[1] - e.z); e.x += (a[0] - e.x) * Math.min(1, dt * 4); e.z += (a[1] - e.z) * Math.min(1, dt * 4);
    const end = (msg, fine) => { roam.actors.splice(roam.actors.indexOf(e), 1); roam.patrol = null; roam.heat = 0; cool = fine ? 0 : 25; let seized = false; if (fine) { const b = (X.drive && X.drive.busted()) || (X.rares && X.rares.busted()); if (b) { fine = b[0]; msg = b[1]; seized = true; } G.money = Math.max(0, G.money - fine); X.audio.play('fail'); } else if (X.rares) X.rares.cleared();
      if (msg) { if (fine) X.ui.alert('Police', seized ? 'Interpellé !' : 'Amende !', msg, '− ' + fine + ' €'); else X.say(null, msg, 4200); }            // an arrest is announced big, centred
      X.bus.emit('chase', { on: false }); X.save(); };
    roam.calm = () => { if (roam.patrol) end('', 0); cool = 0; };
    if (busy) return end('La patrouille a mieux à faire.', 0);
    if (inside || foot.sit) { p.hide += dt; if (p.hide > 5) return end('Planqué. La patrouille est passée sans te voir.', 0); } else p.hide = 0;
    if (gap > SHAKE && me.v > 2) { p.ok += dt;          /* (standing still shakes nobody off) */ if (p.ok > 2.5) { G.stat.lost = (G.stat.lost || 0) + 1; if (X.drive) X.drive.wanted = 0; return end('Semé : ' + SHAKE + ' mètres d’avance, ils ne te voient plus. Tu es tranquille.', 0); } } else p.ok = 0;
    /* twenty seconds of chase without a catch: they give up for good, and whatever they were after (a stolen car too) is forgotten */
    if (p.t > CHASE && !(p.sus > 0)) { G.stat.lost = (G.stat.lost || 0) + 1; if (X.drive) X.drive.wanted = 0; return end('Vingt secondes qu’ils te courent après : la patrouille abandonne. Tu es tranquille.', 0); }
    if (gap < 6 && p.t > 7 && !inside && !foot.sit) { p.sus += dt; if (p.sus > 2.2) { const big = roam.heat >= 2.9, fine = Math.round((big ? 260 : 120) * X.diff.fine); G.stat.fines = (G.stat.fines || 0) + fine; return end((big ? 'Mise en danger d’autrui : ' : 'Trouble à l’ordre public : ') + fine + ' € d’amende. Circulez.', fine); } } else p.sus = 0;
  }

  // ---------- people in the street ----------
  X.bus.on('punch', d => {
    if (d.handled) return; const p = traffic.pedNear(d.x, d.z, 1.25);
    if (p) { p.down = 2.8; p.ox = (p.ox || 0); X.audio.play('hit'); addHeat(1, 'Des passants appellent la police…'); X.say('passant', pick(['Hé ! Ça va pas, non ?', 'Au secours !', 'Mais il est fou !', 'Ma mallette !']), 2400); return; }
    const c = traffic.parkedNear(d.x, d.z, 2.1); if (c) { X.audio.play('thud'); X.bus.emit('alarm', { x: c.x, z: c.z }); addHeat(0.5, 'L’alarme ameute le quartier…'); }
  });
  function talk() {
    const p = traffic.pedNear(foot.x, foot.z, 1.9); if (!p) return false; p.hold = 2.8; p.a = Math.atan2(foot.x - p.x, foot.z - p.z); const d = { ped: p, handled: false }; X.bus.emit('ped:talk', d); if (!d.handled) X.say('passant', pick(CHATTER), 3800); return true;
  }

  // ---------- what the player can do here (shown on the action card) ----------
  roam.offer = canvass => {
    if (!foot.on || inside || foot.down > 0) return null;
    if (foot.sit) return seat && !X.sitting() ? { id: 'order', label: 'Voir la carte', fn: order } : null;
    for (const s of roam.shops) if (Math.hypot(s.door.x - foot.x, s.door.z - foot.z) < 2.6) return { id: 'shop:' + s.id, label: 'Entrer · ' + s.name, fn: () => enter(s) };
    const ch = freeChair(); if (ch) return { id: 'sit:' + ch.t.id, label: 'S’asseoir · ' + ch.t.name, fn: () => sit(ch) };
    if ((canvass || Math.abs(foot.v) < 0.7) && traffic.pedNear(foot.x, foot.z, 1.9)) return { id: 'talk', label: 'Parler au passant', fn: talk };
    return null;
  };
  // how wanted the player is, as stars (0 to 3)
  roam.chaseLeft = () => (roam.patrol ? Math.max(0, CHASE - roam.patrol.t) : 0);
  roam.stars = () => (roam.patrol ? Math.max(1, Math.min(3, Math.floor(roam.heat))) : roam.heat >= 1 ? Math.min(3, Math.floor(roam.heat)) : 0);
  roam.tick = (dt, busy, playing) => {
    if (playing && !busy && !foot.on && ride.v > 9 && world.kerb(ride.x, ride.z)) { const h0 = roam.heat; addHeat(dt * 0.16); if (h0 < 1 && roam.heat >= 1) X.say(null, 'Rouler sur le trottoir : on commence à te regarder de travers…', 3000, { quiet: true }); }       // riding on the pavement gets noticed
    if (inside) { camT += dt; roam.cam = interiors.camera(camT); }
    if (playing) patrolTick(dt, busy);
    if (playing && !inside) sights(dt);
    // stickers: the three nearest spin in view; riding or walking over one picks it up
    const near = left().map(s => [Math.hypot(s.x - me.x, s.z - me.z), s]).filter(q => q[0] < 60).sort((a, b) => a[0] - b[0]);
    gold.forEach((m, i) => { const q = near[i]; m.visible = !!q && !inside; if (q) { m.position.set(q[1].x, 1.15 + Math.sin(X.clock() * 2 + i) * 0.12, q[1].z); m.rotation.y += dt * 2.4; } });
    if (near[0] && near[0][0] < 2.4 && playing) { const s = near[0][1]; G.stickers[s.i] = 1; const n = Object.keys(G.stickers).length; let pay = 30, msg = 'Autocollant du club ' + n + '/' + roam.stickers.length + ' : +30 €'; if (n === 12) { pay += 300; msg += '. La moitié ! Bonus 300 €.'; } if (n === roam.stickers.length) { pay += 1000; msg += '. Tous trouvés : 1 000 € et le respect éternel de Mart.'; } G.money += pay; G.xp += 10; X.audio.play('ok'); X.say(null, msg, 4200); X.save(); }
  };
  // extra figures to draw: shopkeeper, terrace customers and the band, when near
  roam.people = out => { if (inside) { if (keeper) out.push(keeper); return; } for (const n of roam.locals) if (Math.hypot(n.x - me.x, n.z - me.z) < 90) out.push(n); for (const t of roam.terraces) if (Math.hypot(t.x - me.x, t.z - me.z) < 80) for (const c of t.chairs) if (c.taken) out.push(c.taken); };
  roam.dots = out => { for (const s of roam.shops) out.push({ x: s.door.x, z: s.door.z, col: '#f2efe8', r: 3, near: true }); for (const t of roam.terraces) out.push({ x: t.x, z: t.z, col: '#e9c46a', r: 2.6, near: true }); if (G.plan) for (const s of left()) out.push({ x: s.x, z: s.z, col: '#ffd24a', r: 2.6, near: true }); if (roam.patrol) out.push({ x: roam.patrol.e.x, z: roam.patrol.e.z, col: '#2a6bff', r: 5 }); };
  roam.calm = roam.calm || (() => { cool = 0; });
  Object.defineProperties(roam, { inside: { get: () => inside }, seat: { get: () => seat } });
  Object.assign(roam, { enter, leave, buy, talk, addHeat, freeChair, sit, order, left, shopOf: id => roam.shops.find(s => s.id === id), terraceAt: key => roam.terraces.find(t => t.place === key) });
  X.bus.on('sit', d => { if (!d.on) seat = null; });
  return roam;
}
