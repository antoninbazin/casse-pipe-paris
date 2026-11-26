// Rollers, a skateboard, a kick scooter: each is hidden somewhere in Paris, and once found it is the player's for good. On foot it is
// put on with B (or its chip): faster than running, it rolls on by itself and costs no breath. It comes off in a shop, on a chair,
// on the bike and with something in the arms.
import * as THREE from 'three/webgpu';
import { GEAR } from '../content/moves.js';

export function makeGear(X, scene) {
  const { G, world, foot, mk } = X, T = { spots: [], list: GEAR }; G.wheels = G.wheels || {};
  const spec = id => GEAR.find(g => g.id === id), owned = () => GEAR.filter(g => G.wheels[g.id]);
  const usable = () => foot.on && !foot.inside && !foot.sit && !(foot.down > 0) && !X.carrying();
  T.cur = () => (foot.gear && usable() ? spec(foot.gear) : null);
  T.off = () => { foot.gear = null; };
  T.next = () => { const o = owned(); if (!o.length || !foot.on) return; if (!usable()) return X.say(null, X.carrying() ? 'Pas avec les bras chargés.' : 'Pas ici.', 1800, { quiet: true }); const i = o.findIndex(g => g.id === foot.gear), n = o[i + 1] || null; foot.gear = n ? n.id : null; foot.slow = false; X.audio.play('ui'); X.say(null, n ? 'Tu roules : ' + n.name + '.' : 'Tu marches.', 1600, { quiet: true }); };
  T.chips = add => { const o = owned(); if (!o.length || !usable()) return; const i = o.findIndex(g => g.id === foot.gear), n = o[i + 1]; add('B', n ? n.on : 'Ranger ' + spec(foot.gear).name, T.next); };
  for (const g of GEAR) { const p = X.moves.pave(g.at[0], g.at[1], 60, 0.8); if (p) T.spots.push({ g, x: p.x, z: p.z }); }

  // one small model per kind: under the walker when it is used, turning above its hiding place until it is found
  const mat = c => new THREE.MeshStandardNodeMaterial({ color: c, roughness: 0.5, metalness: 0.3 });
  const box = (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); return q; }, wheel = (r, x, y, z, m) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 10), m); q.rotation.z = Math.PI / 2; q.position.set(x, y, z); return q; };
  const build = id => { const g = new THREE.Group(), dark = mat(0x1a1c20), col = mat(id === 'skate' ? 0xd9a514 : id === 'trott' ? 0x1f8f8a : 0xb3261e), steel = mat(0xb9bcc0);
    if (id === 'skate') { g.add(box(0.22, 0.025, 0.82, 0, 0.09, 0, col)); for (const z of [-0.28, 0.28]) for (const x of [-0.09, 0.09]) g.add(wheel(0.035, x, 0.035, z, dark)); }
    else if (id === 'trott') { g.add(box(0.14, 0.03, 0.62, 0, 0.08, -0.04, col), wheel(0.07, 0, 0.07, 0.36, dark), wheel(0.07, 0, 0.07, -0.4, dark)); const stem = box(0.035, 1.02, 0.035, 0, 0.57, 0.36, steel); stem.rotation.x = -0.1; g.add(stem, box(0.42, 0.03, 0.03, 0, 1.08, 0.31, dark)); }
    else for (const x of [-0.11, 0.11]) { g.add(box(0.09, 0.09, 0.27, x, 0.085, 0.03, col)); for (const z of [-0.07, 0.03, 0.13]) g.add(wheel(0.035, x, 0.035, z, dark)); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.visible = false; scene.add(g); return g; };
  const worn = {}, shown = {}; for (const g of GEAR) { worn[g.id] = build(g.id); shown[g.id] = build(g.id); shown[g.id].scale.setScalar(1.7); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 28), mk.flat('#3fd6c0', { opacity: 0.9 })); ring.rotation.x = Math.PI / 2; ring.visible = false; scene.add(ring);
  let t = 0;
  T.owned = owned;
  T.tick = (dt, playing) => { t += dt; const me = X.me; let lit = null;
    for (const s of T.spots) { const m = shown[s.g.id], d = G.wheels[s.g.id] ? 1e9 : Math.hypot(s.x - me.x, s.z - me.z); m.visible = d < 140; if (!m.visible) continue;
      const y = world.kerb(s.x, s.z); m.position.set(s.x, y + 0.55 + Math.sin(t * 2.2) * 0.08, s.z); m.rotation.y = t * 1.4; if (!lit || d < lit.d) lit = { s, d, y };
      if (d < 1.9 && playing && !foot.inside) { G.wheels[s.g.id] = 1; G.money += 30; G.xp += 20; X.audio.play('ok'); const n = owned().length; X.say(null, 'Trouvé : ' + s.g.name + ' (' + n + '/' + GEAR.length + ') ! +30 €. À pied, touche B ou la pastille « ' + s.g.on + ' » pour rouler.' + (n === GEAR.length ? ' Tu as tout ce qui roule sans moteur.' : ''), 6500); X.save(); } }
    ring.visible = !!lit; if (lit) ring.position.set(lit.s.x, lit.y + 0.06, lit.s.z);
    if (foot.gear && !usable()) foot.gear = null;
    for (const g of GEAR) { const m = worn[g.id], on = foot.gear === g.id && usable(); m.visible = on; if (on) { m.position.set(foot.x, foot.y - g.lift, foot.z); m.rotation.y = foot.a; } } };
  return T;
}
