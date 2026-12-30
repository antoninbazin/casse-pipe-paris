// Surfaces with a material of their own: the shop windows with a room behind the glass, the street names, the signs painted on the road, the water.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, cross, dot, float, floor, fract, log2, max, min, mix, mod, normalWorld, normalize, positionWorld, saturate, select, sin, cos, smoothstep, step, texture, time, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as F from './fronttex.js';
import { texMarks } from './extras.js';

// the street names: see fronttex.js texPlaques()
export function plaques(M) { const q = F.texPlaques(); M.plaque = new THREE.MeshStandardNodeMaterial({ map: q.t, roughness: 0.25, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); return q; }

export function marksMaterial() { const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.75, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), t = texture(texMarks(), uv()); m.colorNode = vec4(t.rgb.mul(attribute('aC', 'vec4').rgb), t.a); return m; }

// the Seine and the ponds: dark green water, a chop that runs with the wind, the sky and the sun in it
export function waterMaterial(L, uNight) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0.1 }), p = positionWorld.xz, w = (dx, dz, k, sp, a) => { const f = p.x.mul(dx).add(p.y.mul(dz)).mul(k).add(time.mul(sp)), c = cos(f).mul(a); return vec2(c.mul(dx), c.mul(dz)); }, n = w(0.8, 0.6, 1.1, 1.3, 0.05).add(w(-0.5, 0.86, 2.3, 1.9, 0.045)).add(w(0.97, -0.24, 4.7, 2.7, 0.04)).add(w(0.2, 0.98, 9.1, 3.9, 0.03)).add(w(-0.9, -0.43, 14.3, 5.1, 0.022)), far = positionWorld.sub(cameraPosition).length(), calm = smoothstep(float(260), float(20), far);
  const nw = normalize(vec3(n.x.mul(calm).negate(), 1, n.y.mul(calm).negate())); m.normalNode = normalize(cameraViewMatrix.mul(vec4(nw, 0)).xyz); const see = normalize(cameraPosition.sub(positionWorld)), fres = float(1).sub(saturate(dot(see, nw))).pow(4); m.colorNode = vec4(mix(vec3(0.028, 0.058, 0.052), vec3(0.09, 0.12, 0.12), fres), 1); m.roughnessNode = mix(float(0.22), float(0.09), calm); return m;
}

export function shopMaterial(uNight) {
  const M = {};
  // ---- a shop window: the line of sight goes on into a room 3.2 m high and 4 m deep, past what stands in the window ----
  const rooms = F.texRooms(), A = attribute('aC', 'vec4'), kind = floor(A.r.mul(8)), wid = max(A.b.mul(12), 1), N = normalWorld, T = normalize(cross(vec3(0, 1, 0), N)), see = positionWorld.sub(cameraPosition), far = see.length(), V = see.div(far), d = vec3(dot(V, T), V.y, max(dot(V, N).negate(), 0.04)), P = uv();
  const inv = vec2(float(1).div(select(d.x.abs().lessThan(0.0005), float(0.0005), d.x)), float(1).div(select(d.y.abs().lessThan(0.0005), float(0.0005), d.y))), tx = select(d.x.greaterThan(0), wid.sub(P.x), P.x.negate()).mul(inv.x), ty = select(d.y.greaterThan(0), float(3.2).sub(P.y), P.y.negate()).mul(inv.y), tz = float(4).div(d.z), t = min(min(tx, ty), tz), at = vec3(P.x, P.y, 0).add(d.mul(t));
  const lod = log2(max(far.mul(0.11), 1)), tile = vec2(mod(kind, 4), floor(kind.div(4))), pic = (q, row) => texture(rooms, vec2(tile.x.add(saturate(q.x).mul(0.98).add(0.01)).mul(0.25), float(1).sub(tile.y.add(row).add(float(1).sub(saturate(q.y).mul(0.98).add(0.01))).mul(0.25)))).level(lod);
  const onBack = step(tz.sub(0.001), t), onSide = step(tx.sub(0.001), t).mul(float(1).sub(onBack)), across = mix(at.z, at.x, onBack), wall = pic(vec2(fract(across.div(3.2)), at.y.div(3.2)), 0).rgb, tiles = mod(floor(at.x.mul(2.5)).add(floor(at.z.mul(2.5))), 2), ground = mix(vec3(0.34, 0.27, 0.2), vec3(0.5, 0.43, 0.34), tiles), spots = smoothstep(float(0.2), float(0.08), vec2(fract(at.x.mul(0.8)).sub(0.5), fract(at.z.mul(0.8)).sub(0.5)).length()), roof = vec3(0.5, 0.48, 0.44).add(spots.mul(vec3(3.4, 2.9, 2.1)));
  const flat = mix(roof, ground, step(at.y, 1.6)), room = mix(flat, wall.mul(mix(float(0.72), float(1), onBack)), max(onBack, onSide)).mul(mix(float(0.55), float(1.1), saturate(at.y.div(3)))).mul(float(1).sub(at.z.mul(0.1)));
  const g = vec3(P.x, P.y, 0).add(d.mul(float(0.5).div(d.z))), gx = fract(g.x.div(2.3)), gy = g.y.sub(0.42).div(2.3), goods = pic(vec2(gx, gy), 2), in2 = goods.a.mul(step(0, gy)).mul(step(gy, 1)).mul(step(0, g.x)).mul(step(g.x, wid)), open = step(A.g, 0.86);
  const inside = mix(room, goods.rgb.mul(1.12), in2);
  M.shop = new THREE.MeshStandardNodeMaterial({ color: 0x4a5056, roughness: 0.05, metalness: 0.32 }); M.shop.emissiveNode = inside.mul(vec3(1.04, 0.98, 0.88).mul(mix(float(0.2), mix(float(0.05), float(0.72), open), saturate(uNight))));
  return M.shop;
}
