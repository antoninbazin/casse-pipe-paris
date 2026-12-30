// The materials of the fronts: the storeys with their windows that light up at night, the shop windows with a room behind the glass,
// the signs. The pictures come from fronttex.js; the geometry from fronts.js.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cross, dot, float, floor, fract, log2, max, min, mix, mod, normalWorld, normalize, positionWorld, saturate, select, sin, smoothstep, step, texture, uv, vec2, vec3 } from 'three/tsl';
import * as F from './fronttex.js';

// the street names: see fronttex.js texPlaques()
export function plaques(M) { const q = F.texPlaques(); M.plaque = new THREE.MeshStandardNodeMaterial({ map: q.t, roughness: 0.25, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); return q; }

export function frontMaterials(M, pbr, uNight, glowing) {
  const cell = () => { const c = vec3(floor(uv().x.mul(4)), floor(positionWorld.x.mul(0.09)), floor(positionWorld.z.mul(0.09))); return fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))).mul(43758.5453)); };
  const lit = (style, k = 0.6) => { const t = F.texGlow(style); return { t, node: texture(t, uv()).rgb.mul(step(k, cell())).mul(uNight) }; };
  const S = { s0: ['stone', false, 11], s1: ['stone', true, 12], k0: ['brick', false, 13], p0: ['plain', false, 14], w0: ['glass', false, 15], w1: ['glass', true, 16] }, glow = {};
  for (const k in S) { const [st, rich, seed] = S[k]; M[k] = pbr(F.texStorey(st, rich, seed)); const g = glow[st] || (glow[st] = lit(st, st === 'glass' ? 0.5 : 0.6)); M[k].emissiveNode = g.node; }
  M.k1 = M.s1; M.glow = glow.stone.t;
  ['gA', 'gB', 'gC', 'gD'].forEach((k, i) => { M[k] = pbr(F.texStreet(i)); });
  const rails = F.texRails(); M.rails = new THREE.MeshStandardNodeMaterial({ color: 0x15171a, roughness: 0.45, metalness: 0.6, alphaMap: rails, alphaTest: 0.45, side: THREE.DoubleSide });
  M.wood = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.36, metalness: 0 }); M.brass = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.8 }); M.lampS = new THREE.MeshBasicNodeMaterial({ color: 0xffffff, side: THREE.DoubleSide }); glowing.push((k, n) => M.lampS.color.setRGB(0.5 + n * 6, 0.48 + n * 4.6, 0.42 + n * 2.8));
  const sign = F.texSigns(); M.sign = new THREE.MeshStandardNodeMaterial({ map: sign, roughness: 0.4, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); M.sign.emissiveNode = texture(sign, uv()).rgb.mul(uNight.mul(0.55));
  // what hangs over the pavement: the green cross and the red lozenge, both faces
  { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#0b3a20'; g.fillRect(44, 8, 40, 112); g.fillRect(8, 44, 112, 40); g.strokeStyle = '#4dffa0'; g.lineWidth = 6; for (const q of [0, 11]) { g.beginPath(); const a = 47 + q, b = 81 - q, e = 11 + q, f = 117 - q; g.moveTo(a, e); g.lineTo(b, e); g.lineTo(b, a); g.lineTo(f, a); g.lineTo(f, b); g.lineTo(b, b); g.lineTo(b, f); g.lineTo(a, f); g.lineTo(a, b); g.lineTo(e, b); g.lineTo(e, a); g.lineTo(a, a); g.closePath(); g.stroke(); }
    g.fillStyle = '#c21a1a'; g.beginPath(); g.moveTo(192, 4); g.lineTo(226, 64); g.lineTo(192, 124); g.lineTo(158, 64); g.fill(); g.strokeStyle = '#ff6a5a'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#fff'; g.font = '700 19px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('TABAC', 192, 71);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; M.flag = new THREE.MeshStandardNodeMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5 }); M.flag.emissiveNode = texture(t, uv()).rgb.mul(uNight.mul(1.5).add(0.6)); }

  // ---- a shop window: the line of sight goes on into a room 3.2 m high and 4 m deep, past what stands in the window ----
  const rooms = F.texRooms(), A = attribute('color', 'vec4'), kind = floor(A.r.mul(8)), wid = max(A.b.mul(12), 1), N = normalWorld, T = normalize(cross(vec3(0, 1, 0), N)), see = positionWorld.sub(cameraPosition), far = see.length(), V = see.div(far), d = vec3(dot(V, T), V.y, max(dot(V, N).negate(), 0.04)), P = uv();
  const inv = vec2(float(1).div(select(d.x.abs().lessThan(0.0005), float(0.0005), d.x)), float(1).div(select(d.y.abs().lessThan(0.0005), float(0.0005), d.y))), tx = select(d.x.greaterThan(0), wid.sub(P.x), P.x.negate()).mul(inv.x), ty = select(d.y.greaterThan(0), float(3.2).sub(P.y), P.y.negate()).mul(inv.y), tz = float(4).div(d.z), t = min(min(tx, ty), tz), at = vec3(P.x, P.y, 0).add(d.mul(t));
  const lod = log2(max(far.mul(0.11), 1)), tile = vec2(mod(kind, 4), floor(kind.div(4))), pic = (q, row) => texture(rooms, vec2(tile.x.add(saturate(q.x).mul(0.98).add(0.01)).mul(0.25), float(1).sub(tile.y.add(row).add(float(1).sub(saturate(q.y).mul(0.98).add(0.01))).mul(0.25)))).level(lod);
  const onBack = step(tz.sub(0.001), t), onSide = step(tx.sub(0.001), t).mul(float(1).sub(onBack)), across = mix(at.z, at.x, onBack), wall = pic(vec2(fract(across.div(3.2)), at.y.div(3.2)), 0).rgb, tiles = mod(floor(at.x.mul(2.5)).add(floor(at.z.mul(2.5))), 2), ground = mix(vec3(0.34, 0.27, 0.2), vec3(0.5, 0.43, 0.34), tiles), spots = smoothstep(float(0.2), float(0.08), vec2(fract(at.x.mul(0.8)).sub(0.5), fract(at.z.mul(0.8)).sub(0.5)).length()), roof = vec3(0.5, 0.48, 0.44).add(spots.mul(vec3(3.4, 2.9, 2.1)));
  const flat = mix(roof, ground, step(at.y, 1.6)), room = mix(flat, wall.mul(mix(float(0.72), float(1), onBack)), max(onBack, onSide)).mul(mix(float(0.55), float(1.1), saturate(at.y.div(3)))).mul(float(1).sub(at.z.mul(0.1)));
  const g = vec3(P.x, P.y, 0).add(d.mul(float(0.5).div(d.z))), gx = fract(g.x.div(2.3)), gy = g.y.sub(0.42).div(2.3), goods = pic(vec2(gx, gy), 2), in2 = goods.a.mul(step(0, gy)).mul(step(gy, 1)).mul(step(0, g.x)).mul(step(g.x, wid)), open = step(A.g, 0.86);
  const inside = mix(room, goods.rgb.mul(1.12), in2);
  M.shop = new THREE.MeshStandardNodeMaterial({ color: 0x4a5056, roughness: 0.05, metalness: 0.32 }); M.shop.emissiveNode = inside.mul(vec3(1.04, 0.98, 0.88).mul(mix(float(0.2), mix(float(0.05), float(0.72), open), saturate(uNight))));
  return M;
}
