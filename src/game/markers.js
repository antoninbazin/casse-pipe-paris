// Things drawn in the 3D world by the game layer: light columns over targets, floating labels, small markers, shop signs.
import * as THREE from 'three/webgpu';

export function makeMarkers(scene, camera) {
  const flat = (c, o) => new THREE.MeshBasicNodeMaterial(Object.assign({ color: new THREE.Color(c).multiplyScalar(2), transparent: true, depthWrite: false, fog: false }, o));
  function label(w, h) { const c = document.createElement('canvas'); c.width = 512; c.height = 112; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicNodeMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); m.renderOrder = 5; m.userData = { c, t, text: '' }; return m; }
  const write = (lb, text, col = '#ffb23f') => { if (lb.userData.text === text + col) return; lb.userData.text = text + col; const g = lb.userData.c.getContext('2d'); g.clearRect(0, 0, 512, 112); g.fillStyle = 'rgba(10,12,17,.95)'; g.beginPath(); g.roundRect(4, 14, 504, 84, 18); g.fill(); g.strokeStyle = col; g.lineWidth = 4; g.stroke(); let s = 46; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; do { g.font = '700 ' + s + 'px system-ui, Arial, sans-serif'; s -= 2; } while (g.measureText(text).width > 470 && s > 18); g.fillText(text, 256, 58); lb.userData.t.needsUpdate = true; };
  // a column of light with a ring on the ground and a label above
  const beacons = [];
  function beacon(col, r = 6) {
    const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 30, 28, 1, true).translate(0, 15, 0), flat(col, { opacity: 0.1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })), new THREE.Mesh(new THREE.RingGeometry(r * 0.84, r, 40).rotateX(-Math.PI / 2).translate(0, 0.22, 0), flat(col, { opacity: 0.9 })));
    const lb = label(10, 2.19); lb.visible = false; g.userData = { lb }; g.visible = false; scene.add(g, lb); beacons.push(g); return g;
  }
  const put = (b, x, z, small) => { b.position.set(x, 0, z); b.scale.set(small ? 0.3 : 1, 1, small ? 0.3 : 1); b.userData.lb.position.set(x, small ? 3.5 : 9.5, z); b.userData.lb.scale.setScalar(small ? 0.42 : 1); };
  const tint = (b, col) => { b.children[0].material.color.set(col).multiplyScalar(2); b.children[1].material.color.set(col).multiplyScalar(2); };
  // small spinning markers (things to pick up, people to follow)
  const marks = []; for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), flat('#ff8a2a', { opacity: 0.95 })); m.visible = false; scene.add(m); marks.push(m); }
  const mark = (i, x, y, z, col, s = 1) => { const m = marks[i]; if (!m) return; m.visible = true; m.position.set(x, y, z); m.scale.setScalar(s); m.material.color.set(col).multiplyScalar(2); };
  const unmark = i => { if (marks[i]) marks[i].visible = false; }, clearMarks = () => marks.forEach(m => (m.visible = false));
  // name tags over friends
  const tags = []; for (let i = 0; i < 6; i++) { const t = label(3.2, 0.7); t.visible = false; scene.add(t); tags.push(t); }
  // a painted sign fixed on a building front; q = { x, z, a } is a spot 1.2 m in front of the wall, facing the street
  function sign(q, text, bg, fg) {
    const c = document.createElement('canvas'); c.width = 768; c.height = 144; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 768, 144); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(9, 9, 750, 126); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let sz = 82; do { g.font = '700 ' + sz + 'px Georgia, "Times New Roman", serif'; sz -= 3; } while (g.measureText(text).width > 700); g.fillText(text, 384, 76);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.68, 0.07), new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.55, metalness: 0.1, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.22 })); m.position.set(q.x - Math.sin(q.a) * 0.98, 3.25, q.z - Math.cos(q.a) * 0.98); m.rotation.y = q.a; m.castShadow = true; scene.add(m); return m;
  }
  function tick(dt, clock) { for (const h of beacons) { h.userData.lb.visible = h.visible && !h.userData.noLabel; if (h.visible) { h.userData.lb.quaternion.copy(camera.quaternion); h.children[0].material.opacity = 0.1 + Math.sin(clock * 3) * 0.03; } } for (const m of marks) if (m.visible) m.rotation.y += dt * 2; for (const t of tags) if (t.visible) t.quaternion.copy(camera.quaternion); }
  return { beacon, put, tint, write, label, mark, unmark, clearMarks, marks, tags, sign, tick, flat };
}
