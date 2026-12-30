// What makes a pavement of Paris recognisable: newspaper kiosks, bus shelters, rows of hire bikes, green drinking fountains, metro entrances,
// telecom cabinets, and the paint of the roadway (arrows, bus lanes, covers). Everything is modelled here (no brand, no operator's design);
// streetExtras() walks along the avenues and puts each thing where the pavement is wide enough for it.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), std = o => new THREE.MeshStandardNodeMaterial(o), KERB = 0.15;
const cnv = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const paint = (g, c) => { const o = g.index ? g.toNonIndexed() : g, n = o.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o; };
const box = (w, h, d, x, y, z, c, ry = 0, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); return paint(g.translate(x, y + h / 2, z), c); };
const rod = (a, b, r, c, n = 5) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), n, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); return paint(g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), c); };
const turn = (pts, c, n = 10) => paint(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n), c), merge = l => mergeGeometries(l);
// one face of a picture: w x h, centred at (x, y, z), turned by ry; u0..u1 of the texture
const face = (w, h, x, y, z, ry = 0, u0 = 0, u1 = 1, v0 = 0, v1 = 1) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0)); return g.rotateY(ry).translate(x, y, z).toNonIndexed(); };

// front of every model: +z (towards the roadway)
function models(M, glowing) {
  const P = {}, iron = std({ vertexColors: true, roughness: 0.42, metalness: 0.25 }), GREEN = 0x17402c, DARK = 0x16201c, GLASS = M.shelterGlass = std({ color: 0xcfdde2, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const lit = (map, day, night) => { const m = std({ map, roughness: 0.35, metalness: 0, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: day }); glowing.push((k, n) => { m.emissiveIntensity = day + n * night; }); return m; };
  // four bills of the display panels, invented
  const ads = lit(cnv(1024, 384, g => {
    const bill = (i, a, b, f) => { const x = i * 256, q = g.createLinearGradient(x, 0, x + 120, 384); q.addColorStop(0, a); q.addColorStop(1, b); g.save(); g.beginPath(); g.rect(x, 0, 256, 384); g.clip(); g.fillStyle = q; g.fillRect(x, 0, 256, 384); g.translate(x, 0); g.textAlign = 'center'; f(); g.restore(); };
    bill(0, '#ff7a3c', '#c2185b', () => { g.fillStyle = '#ffe9c9'; g.beginPath(); g.arc(128, 150, 74, 0, 7); g.fill(); g.fillStyle = '#4a0f35'; for (let i = 0; i < 5; i++) g.fillRect(30 + i * 42, 200 - i % 2 * 34, 34, 110 + i % 2 * 34); g.fillStyle = '#fff'; g.font = '800 34px Arial'; g.fillText('NUITS DE', 128, 338); g.fillText('SEINE', 128, 370); });
    bill(1, '#0f2a4a', '#1f6f8f', () => { g.strokeStyle = '#ffd36a'; g.lineWidth = 9; g.beginPath(); g.arc(76, 210, 40, 0, 7); g.moveTo(220, 210); g.arc(180, 210, 40, 0, 7); g.moveTo(76, 210); g.lineTo(112, 150); g.lineTo(166, 150); g.lineTo(180, 210); g.stroke(); g.fillStyle = '#fff'; g.font = '800 30px Arial'; g.fillText('ROULEZ', 128, 60); g.fillText('DOUCEMENT', 128, 94); g.font = '500 17px Arial'; g.fillText('Paris vous dit merci', 128, 330); });
    bill(2, '#f2ead8', '#e3cfa3', () => { g.fillStyle = '#7a3b1e'; g.beginPath(); g.ellipse(128, 176, 92, 40, -0.35, 0, 7); g.fill(); g.strokeStyle = '#d99a5b'; g.lineWidth = 9; for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(110 + i * 30, 150 - i * 11); g.lineTo(138 + i * 30, 196 - i * 11); g.stroke(); } g.fillStyle = '#2b1a10'; g.font = 'italic 700 40px Georgia'; g.fillText('La vraie', 128, 290); g.fillText('baguette', 128, 332); });
    bill(3, '#111317', '#3a1020', () => { g.fillStyle = '#e8322a'; g.beginPath(); g.moveTo(40, 250); g.lineTo(128, 70); g.lineTo(216, 250); g.fill(); g.fillStyle = '#fff'; g.font = '900 38px Arial'; g.fillText('LE CASSE', 128, 304); g.font = '600 18px Arial'; g.fillText('au cinéma ce mercredi', 128, 340); });
  }), 0.1, 0.5);
  // magazines and postcards of a kiosk
  const press = lit(cnv(512, 256, g => { g.fillStyle = '#2a2320'; g.fillRect(0, 0, 512, 256); const cols = ['#c5262b', '#f2c230', '#2d6fb0', '#efe8da', '#1f8a5b', '#7a3fa0', '#e3762a', '#23272e']; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let y = 0; y < 4; y++) for (let x = 0; x < 14; x++) { const c = cols[Math.floor(r() * 8)], X = x * 36 + 6, Y = y * 63 + 5; g.fillStyle = c; g.fillRect(X, Y, 31, 53); g.fillStyle = c === '#efe8da' || c === '#f2c230' ? '#1a1a1a' : '#fff'; g.fillRect(X + 3, Y + 4, 25, 7); g.globalAlpha = 0.55; g.beginPath(); g.arc(X + 15 + r() * 4, Y + 27, 7 + r() * 3, 0, 7); g.fill(); g.globalAlpha = 1; g.fillRect(X + 3, Y + 42, 14 + r() * 10, 3); } }), 0.14, 0.42);
  // a hire bike and its post: five in a row
  const wheel = (z, y, r2) => [paint(new THREE.TorusGeometry(r2, 0.021, 5, 16).rotateY(Math.PI / 2).translate(0, y, z), 0x17181a), paint(new THREE.TorusGeometry(r2 - 0.026, 0.009, 4, 16).rotateY(Math.PI / 2).translate(0, y, z), 0xa9aeb2), ...[0, 1, 2].map(i => rod(V(0, y + Math.sin(i * 1.047) * r2, z + Math.cos(i * 1.047) * r2), V(0, y - Math.sin(i * 1.047) * r2, z - Math.cos(i * 1.047) * r2), 0.0035, 0xb8bcc0, 3)), rod(V(-0.05, y, z), V(0.05, y, z), 0.022, 0x55595d, 6)];
  const cycle = c => { const R = 0.33, a = V(0, R, -0.52), f = V(0, R, 0.55), bb = V(0, 0.29, -0.06), st = V(0, 0.78, -0.24), hd = V(0, 0.86, 0.36); return [...wheel(-0.52, R, R), ...wheel(0.55, R, R), rod(bb, V(0, 0.72, 0.4), 0.026, c, 6), rod(bb, st, 0.02, c), rod(bb, a, 0.014, c), rod(st, a, 0.012, c), rod(hd, f, 0.017, c), rod(hd, V(0, 1.03, 0.32), 0.014, 0x2a2c2e), rod(V(-0.28, 1.05, 0.26), V(0.28, 1.05, 0.26), 0.014, 0x2a2c2e), box(0.13, 0.055, 0.24, 0, 0.83, -0.27, 0x1b1b1c), rod(st, V(0, 0.84, -0.26), 0.014, 0x9aa0a5), box(0.3, 0.2, 0.22, 0, 0.8, 0.56, 0x3a3f42), box(0.05, 0.035, 0.42, 0, 0.67, -0.55, c), box(0.05, 0.02, 0.36, 0, 0.68, 0.55, c), box(0.012, 0.09, 0.1, 0.05, 0.24, -0.06, 0x7b8084)]; };
  { const l = [box(3.7, 0.03, 0.34, 0, 0, 0.72, 0x3c4144)]; for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.72; if (i !== 3) for (const g of cycle(i % 2 ? 0x2f8f86 : 0xd9dcd6)) l.push(g.translate(x, 0, 0)); l.push(box(0.16, 0.62, 0.12, x, 0, 0.98, 0x3c4144), box(0.17, 0.06, 0.13, x, 0.6, 0.98, 0x2f8f86)); } l.push(box(0.5, 1.7, 0.16, -2.3, 0, 0.9, 0x2b3033), box(0.36, 0.5, 0.02, -2.3, 1.05, 0.99, 0x9fd6cf)); P.velos = [{ geo: merge(l), mat: iron }]; }
  // a bus shelter: glass on three sides, a lit panel at the end, a bench
  { const l = [box(4.1, 0.1, 1.55, 0, 2.42, 0, 0x2b3236), box(4.2, 0.05, 1.65, 0, 2.52, 0, 0x4a5257), box(3.0, 0.06, 0.34, -0.35, 0.44, -0.38, 0x8a5e38), box(0.05, 0.44, 0.3, -1.5, 0, -0.38, 0x2b3236), box(0.05, 0.44, 0.3, 0.8, 0, -0.38, 0x2b3236), box(0.16, 2.1, 1.24, 1.92, 0.25, 0, 0x2b3236), box(1.7, 0.22, 0.03, -0.9, 2.16, 0.74, 0x1f5fa8)]; for (const x of [-1.98, -0.68, 0.62]) l.push(box(0.06, 2.42, 0.06, x, 0, -0.68, 0x2b3236)); l.push(box(0.06, 2.42, 0.06, -1.98, 0, 0.62, 0x2b3236));
    P.shelter = [{ geo: merge(l), mat: iron }, { geo: merge([face(3.8, 1.9, -0.05, 1.3, -0.68), face(1.24, 1.9, -1.98, 1.3, -0.03, Math.PI / 2)]), mat: GLASS, nocast: true }, { geo: merge([face(1.14, 1.72, 2.005, 1.3, 0, Math.PI / 2, 0, 0.25), face(1.14, 1.72, 1.835, 1.3, 0, -Math.PI / 2, 0.25, 0.5)]), mat: ads }]; }
  // a newspaper kiosk: green panels, a dome of scales, shelves of magazines under the awning
  { const l = [box(2.7, 0.14, 1.9, 0, 0, 0, DARK), box(2.6, 2.3, 0.08, 0, 0.14, -0.86, GREEN), box(0.08, 2.3, 1.7, -1.27, 0.14, 0, GREEN), box(0.08, 2.3, 1.7, 1.27, 0.14, 0, GREEN), box(3.1, 0.2, 2.3, 0, 2.44, 0, GREEN), box(3.2, 0.06, 2.4, 0, 2.62, 0, 0x2c6147), box(2.6, 0.75, 0.5, 0, 0.14, 0.62, GREEN), box(2.75, 0.06, 0.66, 0, 0.89, 0.66, 0x3a2a1e), box(0.14, 2.3, 0.14, -1.24, 0.14, 0.84, 0x215a3f), box(0.14, 2.3, 0.14, 1.24, 0.14, 0.84, 0x215a3f), box(3.0, 0.03, 0.8, 0, 2.3, 1.36, 0x215a3f, 0, 0.3)]; for (const s of [-1, 1]) for (const z of [-0.5, 0, 0.5]) l.push(box(0.02, 1.9, 0.05, s * 1.315, 0.35, z, 0x2c6147));
    const dome = new THREE.SphereGeometry(1, 12, 5, 0, 6.2832, 0, 1.5708).scale(1.15, 0.62, 0.86).translate(0, 2.67, 0); l.push(paint(dome, 0x24513a), paint(new THREE.ConeGeometry(0.1, 0.42, 6).translate(0, 3.46, 0), 0x2c6147), paint(new THREE.SphereGeometry(0.08, 6, 5).translate(0, 3.3, 0), 0xc9a24a));
    P.kiosk = [{ geo: merge(l), mat: iron }, { geo: merge([face(2.4, 1.32, 0, 1.6, -0.8), face(1.5, 1.3, -1.21, 1.6, 0, Math.PI / 2, 0, 0.6), face(1.5, 1.3, 1.21, 1.6, 0, -Math.PI / 2, 0.4, 1), face(2.5, 0.62, 0, 0.55, 0.885, 0, 0, 1, 0, 0.5)]), mat: press }, { geo: merge([face(1.2, 1.75, 1.33, 1.35, 0, Math.PI / 2, 0.5, 0.75), face(1.2, 1.75, -1.33, 1.35, 0, -Math.PI / 2, 0.75, 1)]), mat: ads }]; }
  // a drinking fountain: a base, four figures holding up a dome
  { const c = 0x1c4b34, l = [turn([[0, 0], [0.42, 0], [0.42, 0.1], [0.34, 0.16], [0.32, 0.72], [0.38, 0.8], [0.36, 0.9], [0.3, 0.94], [0, 0.94]], c, 8), turn([[0.34, 1.92], [0.4, 1.96], [0.38, 2.04], [0.33, 2.16], [0.24, 2.32], [0.1, 2.42], [0.07, 2.5], [0.1, 2.58], [0.02, 2.74], [0, 2.78]], c, 12)]; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; l.push(turn([[0.075, 0.92], [0.09, 1.0], [0.065, 1.28], [0.045, 1.42], [0.07, 1.52], [0.075, 1.66], [0.03, 1.72], [0.05, 1.8], [0.045, 1.88], [0.02, 1.95]], c, 7).translate(Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24)); } l.push(rod(V(0, 0.94, 0), V(0, 1.92, 0), 0.008, 0xbfd6dc, 4)); P.fountain = [{ geo: merge(l), mat: iron }]; }
  // a metro entrance: a stone kerb, railings on three sides, steps going down into the dark, the mast with its globe
  { const st = [], l = [], L = 4.6, W = 2.5, stone = 0xb9b2a2, down = cnv(64, 256, g => { for (let i = 0; i < 14; i++) { const k = 1 - i / 13, q = Math.round(26 + 150 * k * k); g.fillStyle = `rgb(${q},${Math.round(q * 0.97)},${Math.round(q * 0.9)})`; g.fillRect(0, 256 - (i + 1) * 18.3, 64, 18.3); g.fillStyle = `rgba(0,0,0,${0.35 + 0.3 * (1 - k)})`; g.fillRect(0, 256 - (i + 1) * 18.3, 64, 5); } });
    for (const s of [-1, 1]) { st.push(box(L, 0.42, 0.22, 0, 0, s * W / 2, stone)); l.push(rod(V(-L / 2, 1.12, s * W / 2), V(L / 2, 1.12, s * W / 2), 0.03, GREEN, 6), rod(V(-L / 2, 0.55, s * W / 2), V(L / 2, 0.55, s * W / 2), 0.018, GREEN)); for (let i = 0; i <= 14; i++) l.push(rod(V(-L / 2 + i * L / 14, 0.42, s * W / 2), V(-L / 2 + i * L / 14, 1.12, s * W / 2), i % 7 ? 0.011 : 0.035, GREEN, i % 7 ? 4 : 6)); for (let i = 0; i < 4; i++) l.push(paint(new THREE.TorusGeometry(0.17, 0.014, 4, 12).translate(-L / 2 + L / 14 * (1.75 + i * 3.5), 0.83, s * W / 2), GREEN)); }
    st.push(box(0.22, 0.42, W, -L / 2, 0, 0, stone)); l.push(rod(V(-L / 2, 1.12, -W / 2), V(-L / 2, 1.12, W / 2), 0.03, GREEN, 6)); for (let i = 1; i < 8; i++) l.push(rod(V(-L / 2, 0.42, -W / 2 + i * W / 8), V(-L / 2, 1.12, -W / 2 + i * W / 8), 0.011, GREEN, 4));
    const x = L / 2 + 0.05; for (const s of [-1, 1]) l.push(rod(V(x, 0, s * W / 2), V(x, 3.2, s * W / 2), 0.05, GREEN, 7)); l.push(box(0.1, 0.62, W + 0.3, x, 3.05, 0, 0x7d1420), box(0.14, 0.05, W + 0.4, x, 3.67, 0, GREEN), box(0.14, 0.05, W + 0.4, x, 3.02, 0, GREEN));
    const word = cnv(256, 64, g => { g.fillStyle = '#8d1722'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#fff3d8'; g.font = '700 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MÉTRO', 128, 34); }), globe = std({ color: 0xfff6e2, emissive: 0xffe3ae, emissiveIntensity: 0.25, roughness: 0.2 }); glowing.push((k, n) => { globe.emissiveIntensity = 0.25 + n * 5; });
    const ramp = new THREE.PlaneGeometry(W - 0.2, L - 0.2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0.02, 0).toNonIndexed();
    P.metro = [{ geo: merge([...st, ...l]), mat: iron }, { geo: ramp, mat: std({ map: down, roughness: 0.9 }), nocast: true }, { geo: merge([face(W, 0.55, x + 0.06, 3.36, 0, Math.PI / 2), face(W, 0.55, x - 0.06, 3.36, 0, -Math.PI / 2)]), mat: lit(word, 0.1, 0.9) }, { geo: merge([-1, 1].map(s => new THREE.SphereGeometry(0.17, 10, 8).translate(x, 3.9, s * W / 2).toNonIndexed())), mat: globe }]; }
  return P;
}

// ---------- paint and iron on the roadway: 4 x 2 pictures ----------
function texMarks() {
  return cnv(1024, 512, g => {
    const at = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * 256, Math.floor(i / 4) * 256, 256, 256); g.clip(); g.translate((i % 4) * 256 + 128, Math.floor(i / 4) * 256 + 128); f(); g.restore(); }, W = 'rgba(232,232,226,.94)';
    const arrow = parts => { g.fillStyle = g.strokeStyle = W; g.lineWidth = 17; if (parts.includes('s')) { g.fillRect(-8.5, -60, 17, 172); g.beginPath(); g.moveTo(-34, -52); g.lineTo(0, -120); g.lineTo(34, -52); g.fill(); } for (const [k, s] of [['r', 1], ['l', -1]]) if (parts.includes(k)) { if (!parts.includes('s')) g.fillRect(-8.5, 10, 17, 102); g.beginPath(); g.moveTo(0, 40); g.quadraticCurveTo(0, -10, s * 50, -14); g.stroke(); g.beginPath(); g.moveTo(s * 46, -52); g.lineTo(s * 100, -14); g.lineTo(s * 46, 24); g.fill(); } };
    at(0, () => arrow('s')); at(1, () => arrow('sr')); at(2, () => arrow('sl'));
    at(3, () => { g.fillStyle = W; g.textAlign = 'center'; g.textBaseline = 'middle'; g.scale(1, 1.9); g.font = '700 98px Arial, sans-serif'; g.fillText('BUS', 0, 5); });
    at(4, () => { g.strokeStyle = W; g.lineWidth = 11; g.beginPath(); g.arc(-52, 40, 44, 0, 7); g.moveTo(96, 40); g.arc(52, 40, 44, 0, 7); g.moveTo(-52, 40); g.lineTo(-24, -36); g.lineTo(34, -36); g.lineTo(-4, 40); g.lineTo(-52, 40); g.moveTo(-4, 40); g.lineTo(-32, -58); g.moveTo(-50, -58); g.lineTo(-16, -58); g.moveTo(52, 40); g.lineTo(26, -70); g.lineTo(56, -74); g.stroke(); });
    at(5, () => { g.strokeStyle = W; g.lineWidth = 15; g.beginPath(); g.ellipse(0, 0, 78, 116, 0, 0, 7); g.stroke(); g.fillStyle = W; g.textAlign = 'center'; g.textBaseline = 'middle'; g.scale(1, 1.7); g.font = '700 82px Arial, sans-serif'; g.fillText('30', 0, 4); });
    at(6, () => { const q = g.createRadialGradient(-20, -30, 10, 0, 0, 124); q.addColorStop(0, '#5b5c5c'); q.addColorStop(1, '#3b3c3d'); g.fillStyle = '#242526'; g.beginPath(); g.arc(0, 0, 124, 0, 7); g.fill(); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 110, 0, 7); g.fill(); g.strokeStyle = '#28292a'; g.lineWidth = 5; for (const r of [38, 66, 92]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.beginPath(); g.moveTo(38, 0); g.lineTo(106, 0); g.stroke(); } g.fillStyle = '#6c6d6d'; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill(); });
    at(7, () => { g.fillStyle = '#2b2c2d'; g.fillRect(-116, -76, 232, 152); g.fillStyle = '#5a5b5b'; g.fillRect(-108, -68, 216, 136); g.fillStyle = '#121313'; for (let i = 0; i < 9; i++) g.fillRect(-98 + i * 23, -56, 12, 112); });
  });
}

/* Puts them in place. crossNear: the zebra crossings, from buildGround; world: kerb, hit, block; trunks: trees and lamps.
   Returns { group, lod } like the other street furniture, and the painted meshes (marks) that go with the ground. */
export function streetExtras(D, M, world, trunks, crossNear, Chunks, props, glowing) {
  const P = models(M, glowing), g = new THREE.Group(), lod = [], lists = { velos: [], shelter: [], kiosk: [], fountain: [], metro: [], cabinet: [] }, lim = D.R + 10, blocks = [];
  let seed = 4711; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const SIZE = { velos: [2.3, 1.0], shelter: [2.1, 0.85], kiosk: [1.6, 1.2], fountain: [0.45, 0.45], metro: [2.5, 1.45], cabinet: [0.5, 0.3] }, taken = new Map(), far = { metro: 330, kiosk: 150, fountain: 260, shelter: 130, velos: 120, cabinet: 24 };
  // what is already there: the big things by kind (few of them), everything in a grid of 24 m
  const cellOf = (x, z) => Math.floor(x / 24) * 8192 + Math.floor(z / 24), grid = new Map(), around = (x, z, d, k) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = grid.get(cellOf(x + i * 24, z + j * 24)); if (l) for (const q of l) if ((!k || q[2] === k) && (q[0] - x) ** 2 + (q[1] - z) ** 2 < d * d) return true; } return false; };
  const clash = (k, x, z, d) => (k === 'cabinet' ? around(x, z, d, k) : (taken.get(k) || []).some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < d * d));
  // is there room at (x, z) for a thing of kind k whose long side runs along (ux, uz)?
  const room = (k, x, z, ux, uz) => { const [a, b] = SIZE[k]; if (crossNear.near(x, z, a + 5)) return false; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const px = x + ux * a * i - uz * (b + 0.25) * j, pz = z + uz * a * i + ux * (b + 0.25) * j; if (world.kerb(px, pz) < 0.02 || world.hit(px, pz, 0.7) || trunks.near(px, pz, 0.75)) return false; } return true; };
  const put = (k, x, z, ux, uz, side) => { lists[k].push([x, z, Math.atan2(-side * -uz, -side * ux)]); if (k !== 'cabinet') (taken.get(k) || taken.set(k, []).get(k)).push([x, z]); const c0 = cellOf(x, z); (grid.get(c0) || grid.set(c0, []).get(c0)).push([x, z, k]); if (k !== 'cabinet') { const [a, b] = SIZE[k], c = (i, j) => [x + ux * a * i - uz * b * j, z + uz * a * i + ux * b * j]; blocks.push([c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)]); } };
  for (const rd of D.r) {
    if (rd.c > 3 || rd.j || rd.w < 6) continue; let next = 14 + r() * 20, s = 0;
    for (let i = 0; i + 3 < rd.p.length; i += 2) {
      const ax = rd.p[i], az = rd.p[i + 1], dx = rd.p[i + 2] - ax, dz = rd.p[i + 3] - az, l = Math.hypot(dx, dz); if (l < 0.5) continue; const ux = dx / l, uz = dz / l;
      for (; next < s + l; next += 21 + r() * 17) {
        const cx = ax + ux * (next - s), cz = az + uz * (next - s); if (Math.abs(cx) > lim || Math.abs(cz) > lim || Math.hypot(cx, cz) < 150) continue;
        for (const side of r() < 0.5 ? [1, -1] : [-1, 1]) {
          const at = o => [cx - uz * side * o, cz + ux * side * o]; let e = 0; for (let o = rd.w / 2 - 1; o < rd.w / 2 + 4.5; o += 0.7) { const p = at(o); if (world.kerb(p[0], p[1]) > 0.02) { e = o; break; } } if (!e) continue;
          const wide = [6.4, 4.4].map(q => { const p = at(e + q); return world.kerb(p[0], p[1]) > 0.02 && !world.hit(p[0], p[1], 0.5); }), big = rd.c === 1, q = r(), order = wide[0] ? (q < 0.12 ? ['metro', 'kiosk'] : q < 0.36 ? ['kiosk', 'velos'] : q < 0.5 ? ['fountain', 'velos'] : q < 0.76 ? ['shelter', 'velos'] : ['velos', 'shelter']) : wide[1] ? (q < 0.5 ? ['shelter', 'velos'] : ['velos', 'fountain']) : ['cabinet']; let done = false;
          for (const k of order) { if ((k === 'shelter' || k === 'metro') && !big && rd.w < 11) continue; const [a, b] = SIZE[k], p = at(e + (k === 'shelter' ? 1.0 + b : k === 'cabinet' ? 0.75 : 3.1 + b)); if (clash(k, p[0], p[1], far[k]) || around(p[0], p[1], 8) || !room(k, p[0], p[1], ux, uz)) continue; put(k, p[0], p[1], ux, uz, side); done = true; break; }
          if (done) break;
        }
      }
      s += l;
    }
  }
  for (const b of blocks) world.block(b);
  if (props.cabinet) P.cabinet = props.cabinet;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V(0, 1, 0), one = V(1, 1, 1);
  for (const k in lists) { if (!P[k]) continue; const by = new Map(); for (const p of lists[k]) { const c = Math.floor(p[0] / 110) + '|' + Math.floor(p[1] / 110); let l = by.get(c); if (!l) by.set(c, l = []); l.push(p); }
    for (const l of by.values()) { let cx = 0, cz = 0; for (const p of l) { cx += p[0] / l.length; cz += p[1] / l.length; } for (const part of P[k]) { const im = new THREE.InstancedMesh(part.geo, part.mat, l.length); l.forEach((p, i) => im.setMatrixAt(i, m.compose(V(p[0], KERB, p[1]), q.setFromAxisAngle(Y, p[2]), one))); im.castShadow = !part.nocast && !part.mat.transparent; im.receiveShadow = true; im.computeBoundingSphere(); im.visible = false; g.add(im); lod.push({ m: im, x: cx, z: cz, r: k === 'cabinet' || k === 'velos' ? 120 : 210, R: 420 }); } } }

  // the roadway: arrows before the crossings, bus lanes, cycle signs, covers and gully grates
  M.marks = std({ map: texMarks(), transparent: true, depthWrite: false, roughness: 0.75, metalness: 0, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const C = new Chunks(), UP = [0, 1, 0], decal = (i, x, z, ux, uz, L, W, t, y = 0.03) => { const hx = ux * L / 2, hz = uz * L / 2, px = -uz * W / 2, pz = ux * W / 2, u = (i % 4) / 4, v = 1 - Math.floor(i / 4) / 2 - 0.5; C.get('marks', x, z).quad([x - hx - px, y, z - hz - pz], [x - hx + px, y, z - hz + pz], [x + hx + px, y, z + hz + pz], [x + hx - px, y, z + hz - pz], UP, u + 0.004, v + 0.008, u + 0.246, v + 0.492, [t, t, t]); };
  for (const rd of D.r) {
    if (rd.c > 3 || rd.j || rd.w < 5) continue; const lanes = Math.max(1, rd.l || 1), lw = Math.min(3.3, (rd.w - 4.2) / lanes), one = !!rd.o; let s = 0, cover = 6 + r() * 20, word = 30 + r() * 30;
    for (let i = 0; i + 3 < rd.p.length; i += 2) {
      const ax = rd.p[i], az = rd.p[i + 1], dx = rd.p[i + 2] - ax, dz = rd.p[i + 3] - az, l = Math.hypot(dx, dz); if (l < 0.5) continue; const ux = dx / l, uz = dz / l, P2 = (d, o) => [ax + ux * d - uz * o, az + uz * d + ux * o], ok = (x, z, c) => Math.abs(x) < lim && Math.abs(z) < lim && Math.hypot(x, z) > 100 && world.kerb(x, z) < 0.02 && !crossNear.near(x, z, c);
      for (; cover < s + l; cover += 16 + r() * 34) { const d = cover - s, o = (r() - 0.5) * (rd.w - 5), p = P2(d, o), gx = rd.w / 2 - 0.3, e = P2(d + 3, gx * (r() < 0.5 ? 1 : -1)); if (ok(p[0], p[1], 3)) decal(6, p[0], p[1], ux, uz, 0.72, 0.72, 0.85); if (ok(e[0], e[1], 3)) decal(7, e[0], e[1], uz, -ux, 0.46, 0.7, 0.8); }
      if (lanes >= 2 && lw > 2) for (let d = 2; d < l; d += 2.5) for (const dir of one ? [1] : [1, -1]) { const x = ax + ux * d, z = az + uz * d; if (!crossNear.near(x + ux * dir * 11, z + uz * dir * 11, 1.4) || crossNear.near(x, z, 7)) continue; const n = one ? lanes : Math.floor(lanes / 2); for (let k = 0; k < n; k++) { const o = one ? (k + 0.5 - lanes / 2) * lw : dir * (k + 0.5) * lw, p = P2(d, o); if (!ok(p[0], p[1], 5)) continue; const right = one ? k === n - 1 : k === n - 1, left = k === 0 && n > 1; decal(right ? 1 : left ? 2 : 0, p[0], p[1], ux * dir, uz * dir, 4.2, 2.2, 0.95); } break; }
      for (; word < s + l; word += 62 + r() * 40) { const d = word - s; if (rd.c === 1 && lanes >= 3 && lw > 2.6) { const p = P2(d, (lanes / 2 - 0.5) * lw); if (ok(p[0], p[1], 9)) decal(3, p[0], p[1], ux, uz, 4.4, 2.5, 0.95); } else if (lanes < 2) { const p = P2(d, 0); if (ok(p[0], p[1], 9)) decal(rd.c === 3 && r() < 0.5 ? 5 : 4, p[0], p[1], ux, uz, 2.4, 1.6, 0.9); } }
      s += l;
    }
  }
  const marks = C.into(new THREE.Group(), M, { marks: 1 }).children.slice(); for (const o of marks) o.renderOrder = 1;
  return { group: g, lod, lists, marks };
}
