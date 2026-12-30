// Getting around without riding: the metro (an entrance on the pavement at each station), the taxi (from the phone's map) and the
// friend who brings the bike over. All three move the player on foot; the bike stays where it was left until it is sent for.
import * as THREE from 'three/webgpu';
import { METRO, TICKET, TAXI, FETCH } from '../content/moves.js';
import { pointIndex } from '../engine/geo.js';

export function makeMoves(X, scene) {
  const { G, world, nav, foot, ride, bike, ui } = X, { el, btn } = ui, V = { stations: [], TICKET, FETCH };
  // a free spot of pavement near a point: where an entrance stands, where a taxi drops its fare, where a hidden thing lies
  V.pave = (hx, hz, R = 60, clear = 1.1, ok) => { for (let r = 0; r <= R; r += 3) { const n = Math.max(1, Math.round(r * 0.9)); for (let k = 0; k < n; k++) { const a = k / n * 6.2832, x = hx + Math.sin(a) * r, z = hz + Math.cos(a) * r; if (Math.max(Math.abs(x), Math.abs(z)) < world.lim - 8 && world.kerb(x, z) > 0.02 && !world.hit(x, z, clear) && (!ok || ok(x, z))) return { x, z }; } } return null; };
  const trees = pointIndex(X.D.t, 3), lamps = pointIndex(X.D.l, 2);
  const lawns = X.D.g.map(f => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < f.length; i += 2) { x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]); z0 = Math.min(z0, f[i + 1]); z1 = Math.max(z1, f[i + 1]); } return { f, x0, x1, z0, z1 }; });
  const lawn = (x, z) => { for (const g of lawns) { if (x < g.x0 || x > g.x1 || z < g.z0 || z > g.z1) continue; const f = g.f; let inside = false; for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) if ((f[i + 1] > z) !== (f[j + 1] > z) && x < (f[j] - f[i]) * (z - f[i + 1]) / (f[j + 1] - f[i + 1]) + f[i]) inside = !inside; if (inside) return true; } return false; };
  const open = (x, z) => !trees.near(x, z, 4.4) && !lamps.near(x, z, 2.6) && !lawn(x, z) && !lawn(x + 2, z) && !lawn(x - 2, z) && !lawn(x, z + 2) && !lawn(x, z - 2);          // an entrance is not dug under a tree, round a lamp post or in a lawn
  for (const s of METRO) { const p = V.pave(s.x, s.z, 90, 1.1, open) || V.pave(s.x, s.z); if (!p) continue; const n = nav.nodes[nav.nearest(p.x, p.z)]; V.stations.push({ id: s.id, name: s.name, x: p.x, z: p.z, a: Math.atan2(n[0] - p.x, n[1] - p.z) }); }

  // ---------- the entrances: a stairwell between green railings, a mast and its sign ----------
  { const N = V.stations.length, std = o => new THREE.MeshStandardNodeMaterial(o), green = std({ color: 0x1f4a34, roughness: 0.5, metalness: 0.45 }), dark = std({ color: 0x08090b, roughness: 0.9, metalness: 0 });
    const cv = document.createElement('canvas'); cv.width = 384; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#7a1420'; g.fillRect(0, 0, 384, 128); g.strokeStyle = '#f2efe8'; g.lineWidth = 6; g.strokeRect(8, 8, 368, 112); g.fillStyle = '#f2efe8'; g.font = '700 74px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MÉTRO', 192, 68);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const signM = std({ map: tex, roughness: 0.5, metalness: 0.1, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.45 });
    const part = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
    const rail = part(new THREE.BoxGeometry(0.08, 1.0, 3.4), green, N * 2), back = part(new THREE.BoxGeometry(2.3, 1.0, 0.08), green, N), well = part(new THREE.BoxGeometry(2.14, 0.06, 3.3), dark, N), mast = part(new THREE.CylinderGeometry(0.06, 0.08, 3.5, 8), green, N), sign = part(new THREE.BoxGeometry(1.5, 0.5, 0.08), signM, N);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
    V.stations.forEach((s, i) => { const y = world.kerb(s.x, s.z), ca = Math.cos(s.a), sa = Math.sin(s.a), at = (lx, ly, lz) => P.set(s.x + lx * ca + lz * sa, y + ly, s.z - lx * sa + lz * ca); Q.setFromAxisAngle(Y, s.a);
      rail.setMatrixAt(i * 2, M.compose(at(-1.11, 0.5, -1.7), Q, S1)); rail.setMatrixAt(i * 2 + 1, M.compose(at(1.11, 0.5, -1.7), Q, S1)); back.setMatrixAt(i, M.compose(at(0, 0.5, -3.4), Q, S1)); well.setMatrixAt(i, M.compose(at(0, 0.0, -1.7), Q, S1));
      mast.setMatrixAt(i, M.compose(at(1.3, 1.75, 0.15), Q, S1)); sign.setMatrixAt(i, M.compose(at(1.3, 3.2, 0.15), Q, S1)); });
    for (const m of [rail, back, well, mast, sign]) m.instanceMatrix.needsUpdate = true; }

  // ---------- moving the player on foot ----------
  const blocked = () => { const M = X.missions.M; return foot.fly ? 'Redescends d’abord.' : foot.inside ? 'Sors d’abord de la boutique.' : X.drive.cur ? 'Laisse d’abord ce véhicule.' : ride.down ? 'Relève-toi d’abord.' : M && !M.st.foot ? 'Pas pendant cette étape : la mission se fait en selle.' : ''; };
  const put = (x, z, a) => { if (X.gear) X.gear.off(); const was = foot.on; Object.assign(foot, { on: true, x, z, a, v: 0, slow: false, sit: 0, y: world.kerb(x, z) }); if (!was) { ride.v = 0; bike.rider.visible = false; X.bus.emit('foot', { on: true }); } X.keep(false); };
  const farBike = () => Math.hypot(X.bikeAt().x - foot.x, X.bikeAt().z - foot.z);

  // ---------- the metro ----------
  V.near = () => (foot.on && !foot.inside && !foot.sit ? V.stations.find(s => Math.hypot(s.x - foot.x, s.z - foot.z) < 4.2) : null);
  V.offer = () => { const s = V.near(); return s ? { id: 'metro:' + s.id, label: 'Prendre le métro · ' + s.name, fn: () => V.metro(s) } : null; };
  V.go = (from, to) => { const why = blocked(); if (why) { X.say(null, why, 2600, { quiet: true }); return false; } if (G.money < TICKET) { X.say(null, 'Il te manque ' + X.euro(TICKET - G.money) + ' pour le ticket.', 2400); return false; }
    G.money -= TICKET; G.stat.metro = (G.stat.metro || 0) + 1; X.audio.play('cash'); ui.fade(() => { put(to.x + Math.sin(to.a) * 1.2, to.z + Math.cos(to.a) * 1.2, to.a); X.say(null, 'Station ' + to.name + '. Ticket : ' + X.euro(TICKET) + '.' + (farBike() > 150 && !X.missions.M ? ' Ta moto est restée là-bas : le téléphone peut la faire venir.' : ''), 5200); }); return true; };
  V.metro = s => { const why = blocked(); if (why) return X.say(null, why, 2600, { quiet: true });
    ui.open('metro', (c, m) => { m.x = ui.close; c.append(el('small', null, 'Métro · ticket ' + X.euro(TICKET) + ' · ' + X.euro(G.money) + ' en poche'), el('h2', null, s.name), el('p', null, 'Où descends-tu ? Le trajet prend une minute, quelle que soit la station. Ta moto ne prend pas le métro : elle reste où elle est.'));
      for (const t of V.stations.filter(q => q !== s).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))) btn(c, t.name + ' · ' + (Math.hypot(t.x - s.x, t.z - s.z) / 1000).toFixed(1).replace('.', ',') + ' km', () => { ui.close(); V.go(s, t); });
      btn(c, 'Rester en surface', ui.close, 'mbtn go'); }); };

  // ---------- the taxi: to the waypoint set on the phone's map ----------
  V.fare = (x, z) => { const R = nav.route(X.me.x, X.me.z, x, z), len = R && R.len < 1e8 ? R.len : Math.hypot(x - X.me.x, z - X.me.z) * 1.3; return { len, price: Math.round(TAXI.base + TAXI.per100 * len / 100) }; };
  V.taxi = (x, z) => { const why = blocked(); if (why) { X.say(null, why, 2600, { quiet: true }); return false; } const f = V.fare(x, z), to = V.pave(x, z, 90);
    if (f.len < 150) { X.say(null, 'C’est à deux pas : le chauffeur refuse la course.', 2600); return false; } if (!to) { X.say(null, 'Aucun taxi ne peut s’arrêter là.', 2600); return false; } if (G.money < f.price) { X.say(null, 'La course coûte ' + X.euro(f.price) + ' : il te manque ' + X.euro(f.price - G.money) + '.', 3000); return false; }
    const riding = !foot.on; G.money -= f.price; G.stat.taxi = (G.stat.taxi || 0) + 1; X.audio.play('cash');
    ui.fade(() => { const n = nav.nodes[nav.nearest(to.x, to.z)]; put(to.x, to.z, Math.atan2(n[0] - to.x, n[1] - to.z)); const st = world.street(to.x, to.z); X.say('chauffeur', 'Voilà' + (st ? ', ' + st : '') + '. Ça fera ' + X.euro(f.price) + '.' + (riding || farBike() > 150 ? ' Votre moto ? Elle n’entrait pas dans le coffre.' : ''), 5200); }); return true; };

  // ---------- a friend brings the bike ----------
  V.canFetch = () => foot.on && !foot.inside && !X.drive.cur && !X.missions.M && farBike() > 60;
  V.fetch = () => { if (!V.canFetch()) return false; if (G.money < FETCH) { X.say(null, 'Il te manque ' + X.euro(FETCH - G.money) + ' pour dédommager le pote.', 2600); return false; }
    let best = null; for (let k = 0; k < 40 && !best; k++) { const a = k * 2.4, d = 6 + k * 1.5, i = nav.nearest(foot.x + Math.sin(a) * d, foot.z + Math.cos(a) * d), n = nav.nodes[i]; if (n && Math.hypot(n[0] - foot.x, n[1] - foot.z) < 90 && !world.hit(n[0], n[1], 0.7) && !(world.kerb(n[0], n[1]) > 0.02)) best = n; }
    if (!best) { X.say(null, 'Personne ne peut amener ta moto jusqu’ici.', 2600); return false; }
    G.money -= FETCH; X.audio.play('cash'); Object.assign(ride, { x: best[0], z: best[1], a: Math.atan2(foot.x - best[0], foot.z - best[1]) + Math.PI / 2, v: 0, lean: 0, steer: 0, down: null }); ride.dir = ride.a; ride.ev.length = 0; X.keep(false);
    X.say('yoni', 'Ta moto est là, ' + (world.street(best[0], best[1]) || 'au coin de la rue') + '. Tu me dois ' + X.euro(FETCH) + '. Et un plein.', 4600); return true; };

  V.dots = dots => { for (const s of V.stations) dots.push({ x: s.x, z: s.z, col: '#3b7bff', r: 4.5, near: true }); };
  return V;
}
