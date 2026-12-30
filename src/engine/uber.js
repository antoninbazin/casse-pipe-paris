/* The few materials everything is drawn with. A block of houses, the ground, the traffic, the street furniture: each is one mesh with one
   material, whatever it is made of. The pictures sit in texture arrays; every vertex says which one it reads (and how rough, how metallic
   it is, whether it shines at night). That is what keeps the number of draw calls low: the cost of a frame in a browser is mostly there. */
import * as THREE from 'three/webgpu';
import { abs, attribute, cameraViewMatrix, cos, float, floor, fract, mix, mod, normalMap, normalize, positionLocal, positionWorld, round, select, sin, smoothstep, step, texture, time, uniform, uniformArray, uv, varying, vec2, vec3, vec4, dot, max, vertexStage } from 'three/tsl';
import { GLAY, LAY, ROCK, SIZE, TOWN } from './layers.js';

// free: once on the graphics card, the copy in memory is let go (they weigh tens of megabytes)
export function arrayTexture(data, w, h, n, srgb, aniso = 8, free = false) {
  const t = new THREE.DataArrayTexture(data, w, h, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.needsUpdate = true; if (free) t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t;
}
// arrays as they come from the worker -> a mesh
export function meshOf(o, mat, cast) {
  if (!o) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(o.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(o.N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(o.U, 2)); g.setAttribute('aC', new THREE.BufferAttribute(o.C, 4, true)); g.setAttribute('aL', new THREE.BufferAttribute(o.L, 4, true));
  g.setIndex(new THREE.BufferAttribute(o.I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(o.s[0], o.s[1], o.s[2]), o.s[3]); const m = new THREE.Mesh(g, mat); m.castShadow = !!cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.userData.still = true; return m;
}

// ---------- the walls ----------
const L4 = () => attribute('aL', 'vec4'), byte = n => round(n.mul(255));
/* T: { a, b } the two arrays (colour + mask; normal, roughness, metal), detail: a small picture of stone seen from close by, uNight: 0 by day */
export function townMaterials(T, uNight) {
  const make = cut => {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 1, side: cut ? THREE.DoubleSide : THREE.FrontSide }), l = L4(), layer = varying(byte(l.x)), kind = varying(byte(l.w)), own = varying(step(0.002, l.y)), lr = varying(l.y), lm = varying(l.z), P = uv(), A = texture(T.a, P).depth(round(layer)), B = texture(T.b, P).depth(round(layer)), tint = attribute('aC', 'vec4').rgb;
    const size = uniformArray(TOWN.map(k => new THREE.Vector3(SIZE[k][0], SIZE[k][1], ROCK[k] || 0)), 'vec3').element(byte(l.x).toInt()), vs = varying(size), far = positionWorld.sub(T.eye).length(), near = smoothstep(float(26), float(4), far).mul(vs.z), D = texture(T.detail, P.mul(vs.xy).mul(0.83)), g = D.r.sub(0.5);
    // glass stays flat whatever the stone around it does; the stone of Paris is a pale grey cream, darker where the rain runs and at the foot of the walls
    const pane = cut ? float(0) : smoothstep(float(0.36), float(0.2), B.b).mul(float(1).sub(own)), stone = varying(step(0.01, size.z)).mul(float(1).sub(pane)), lum = dot(A.rgb, vec3(0.3, 0.59, 0.11)), pale = mix(A.rgb, vec3(lum.mul(1.04), lum, lum.mul(0.93)), 0.5), soot = texture(T.detail, vec2(positionWorld.x.add(positionWorld.z).mul(0.043), positionWorld.y.mul(0.011))).r.sub(0.5).mul(0.55).add(smoothstep(float(1.4), float(0), positionWorld.y).mul(-0.16)).add(1);
    m.colorNode = vec4(mix(A.rgb, pale.mul(soot), stone).mul(tint).mul(g.mul(near).mul(0.7).mul(float(1).sub(pane)).add(1)), cut ? A.a : 1);
    m.roughnessNode = mix(B.b, lr, own); m.metalnessNode = mix(B.a, lm, own); m.normalNode = normalMap(vec3(mix(B.rg.add(D.gb.sub(0.5).mul(near).mul(0.7)), vec2(0.5).add(B.rg.sub(0.5).mul(0.12)), pane), 0.93), vec2(1.15, 1.15));
    // the windows light up one bay at a time, by a hash of the bay, the floor and the street
    const fx = fract(P.x.mul(4)), fy = fract(P.y), c = vec3(floor(P.x.mul(4)), floor(positionWorld.x.mul(0.09)).add(floor(P.y).mul(7)), floor(positionWorld.z.mul(0.09))), h = fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))).mul(43758.5453)), h2 = fract(h.mul(17.31)), h3 = fract(h.mul(53.7));
    // behind the glass: a lamp somewhere in the room, curtains more or less drawn, a television here and there
    const lamp = smoothstep(float(0.42), float(0.02), vec2(fx.sub(h2.mul(0.3).add(0.35)), fy.sub(0.62).mul(0.8)).length()), veil = smoothstep(float(0.1).add(h3.mul(0.16)), float(0.02).add(h3.mul(0.16)), abs(abs(fx.sub(0.5)).sub(0.2))), room = mix(vec3(1.05, 0.62, 0.27), vec3(0.95, 0.85, 0.68), h2).mul(lamp.mul(1.15).add(0.16)).add(mix(vec3(0.62, 0.4, 0.2), vec3(0.5, 0.46, 0.4), h2).mul(veil).mul(0.35)), tv = vec3(0.16, 0.26, 0.5).mul(sin(time.mul(3).add(h.mul(90))).mul(0.25).add(0.75)), win = step(0.52, h).mul(A.a).mul(mix(room, tv, step(0.93, h3))), k1 = step(abs(kind.sub(1)), 0.5), k2 = step(abs(kind.sub(2)), 0.5), k3 = step(abs(kind.sub(3)), 0.5), shine = A.rgb.mul(tint).mul(uNight.mul(cut ? 2.4 : 1.5).add(cut ? 0.35 : 0));
    m.emissiveNode = win.mul(k1).mul(uNight).add(shine.mul(k2)).add(vec3(6.4, 4.9, 3).mul(uNight).add(0.5).mul(k3)); if (cut) { m.alphaTest = 0.42; if (T.a2c) m.alphaToCoverage = true; } return m;
  };
  return { solid: make(false), cut: make(true) };
}

// ---------- the ground ----------
// wear: patches, cracks and stains of the asphalt in world space; uWet: 0 dry, 1 streaming
export function groundMaterial(T, wear, uWet) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 }), l = L4(), layer = varying(byte(l.x)), own = varying(step(0.002, l.y)), lr = varying(l.y), P = uv(), k = round(layer), A = texture(T.a, P).depth(k), B = texture(T.b, P).depth(k), w1 = texture(wear, positionWorld.xz.mul(1 / 41)).r, w2 = texture(wear, positionWorld.zx.mul(1 / 13.3).add(0.37)).r;
  const road = step(k, 1.5), tar = step(k, 0.5), soil = step(abs(k.sub(GLAY.grass)), 0.5), worn = mix(float(1), mix(w1.mul(0.7).add(0.65), w1.mul(1.9).add(0.45).mul(w2.mul(0.5).add(0.75)), tar), road), slab = step(abs(k.sub(GLAY.paving)), 0.5), dirt = mix(float(1), w1.mul(0.9).add(0.55), slab), hard = float(1).sub(soil), rain = uWet.mul(hard);
  // puddles gather where the road has sunk
  const pool = smoothstep(float(0.52), float(0.43), w1.mul(0.6).add(w2.mul(0.4))).mul(rain).mul(road.add(slab).min(1));
  const gl = dot(A.rgb, vec3(0.3, 0.59, 0.11)), base = mix(A.rgb, mix(vec3(gl), A.rgb, 0.62).mul(vec3(0.86, 0.8, 0.72)).mul(w1.mul(0.5).add(0.72)), soil);          // lawns: a tired green, not a carpet
  m.colorNode = vec4(base.mul(attribute('aC', 'vec4').rgb).mul(worn).mul(dirt).mul(float(1).sub(rain.mul(0.42))).mul(float(1).sub(pool.mul(0.35))), 1); m.roughnessNode = mix(mix(B.b, lr, own).mul(float(1).sub(rain.mul(0.38))), float(0.05), pool); m.normalNode = normalMap(vec3(mix(B.rg, vec2(0.5), pool.mul(0.9)), 0.95), vec2(1, 1)); return m;
}

// ---------- things put down by the hundred: vehicles, street furniture ----------
/* Geometry attributes: position, normal, uv, aC (colour, square-rooted; w unused), aM (roughness, metal, picture or 255, tint + 8 x lamp), aW (centre and
   radius of the wheel a vertex belongs to). Instance: iA (x, y, z, heading), iB (roll, steering, metres rolled, brake), i0 to i3 (colours).
   A tint t reads the colour i(t-1). A lamp k shines with glow[k]. */
export function fleetMaterial(T, o = {}) {
  const m = new (o.phys ? THREE.MeshPhysicalNodeMaterial : THREE.MeshStandardNodeMaterial)({ roughness: 1, metalness: 1, side: o.double || o.cut || o.clear ? THREE.DoubleSide : THREE.FrontSide }), iA = attribute('iA', 'vec4'), iB = attribute('iB', 'vec4'), M = attribute('aM', 'vec4'), code = byte(M.w), tint = mod(code, 8), lamp = varying(floor(code.div(8))), layer = varying(byte(M.z)), pos = attribute('position', 'vec3'), nor = attribute('normal', 'vec3'), sq = v => v.mul(v), rm = varying(M.xy);
  const turnX = (v, a) => vec3(v.x, v.y.mul(cos(a)).sub(v.z.mul(sin(a))), v.y.mul(sin(a)).add(v.z.mul(cos(a)))), turnY = (v, a) => vec3(v.x.mul(cos(a)).add(v.z.mul(sin(a))), v.y, v.z.mul(cos(a)).sub(v.x.mul(sin(a)))), turnZ = (v, a) => vec3(v.x.mul(cos(a)).sub(v.y.mul(sin(a))), v.x.mul(sin(a)).add(v.y.mul(cos(a))), v.z); let place;
  if (o.solid) place = (v, dir) => { const q = turnY(turnZ(v.mul(iB.yzw), iB.x), iA.w); return dir ? q : q.add(iA.xyz); };
  else if (o.still) place = (v, dir) => { const q = turnY(v, iA.w); return dir ? q : q.mul(iB.x).add(iA.xyz); };
  else {                                                                  // the wheels turn (metres rolled over the radius) and the front ones steer
    const W = attribute('aW', 'vec3'), R = W.y, isW = step(0.01, R), spin = iB.z.div(R.max(0.01)).mul(isW), st = iB.y.mul(isW).mul(step(0, W.z));
    place = (v, dir) => { let q = dir ? v : v.sub(W.mul(isW)); q = turnY(turnX(q, spin), st); if (!dir) q = q.add(W.mul(isW)); q = turnY(turnZ(q, iB.x), iA.w); return dir ? q : q.add(iA.xyz); };
  }
  m.positionNode = place(pos, false); const nw = varying(place(nor, true)); m.normalNode = normalize(cameraViewMatrix.mul(vec4(nw, 0)).xyz);
  if (o.solid) { m.colorNode = vec4(sq(attribute('aC', 'vec4').rgb), 1); m.roughnessNode = rm.x; m.metalnessNode = rm.y; return m; }
  if (o.clear) { m.colorNode = vec4(sq(attribute('aC', 'vec4').rgb), 1); m.roughness = 0.05; m.metalness = 0.1; m.transparent = true; m.opacity = 0.22; m.depthWrite = false; return m; }
  const c0 = o.still ? null : attribute('i0', 'vec4').rgb, col = n => attribute(n, 'vec4').rgb, own = o.still ? vec3(1) : select(tint.lessThan(0.5), vec3(1), select(tint.lessThan(1.5), sq(c0), select(tint.lessThan(2.5), sq(col('i1')), select(tint.lessThan(3.5), sq(col('i2')), sq(col('i3'))))));
  const base = varying(sq(attribute('aC', 'vec4').rgb).mul(own)), paint = o.still ? vec3(1) : varying(sq(c0)), P = uv(), k = round(layer).min(T.n - 1), A = texture(T.a, P).depth(k), B = texture(T.b, P).depth(k), pic = step(layer, 250);
  m.colorNode = vec4(mix(base, A.rgb.mul(o.still ? base : mix(vec3(1), paint, A.a.mul(2.2).min(1))  /* (the mask is coarser than the picture: without this, a pale fringe round every window of a dark car) */), pic), o.cut ? mix(float(1), A.a, pic) : 1); if (o.cut) m.alphaTest = 0.4; m.roughnessNode = mix(rm.x, B.r, pic); m.metalnessNode = mix(rm.y, B.g, pic);
  const own2 = T.glow.element(round(lamp).toInt()).mul(step(0.5, lamp)).mul(mix(vec3(1), A.rgb, pic)); if (o.still) m.emissiveNode = own2; else { const red = step(A.g.mul(2.2), A.r), brake = varying(iB.w); m.emissiveNode = A.rgb.mul(B.b).mul(pic).mul(T.shine.mul(red.mul(brake).mul(2.2).add(1))).add(own2.mul(step(abs(lamp.sub(2)), 0.5).mul(brake).mul(1.8).add(1))); }
  if (o.phys) { m.clearcoatNode = mix(varying(step(abs(tint.sub(1)), 0.5)), A.a, pic); m.clearcoatRoughnessNode = float(0.05); m.clearcoatNormalNode = m.normalNode; } return m;
}

/* Collects the meshes of a model into one geometry in that format. of(material) -> { tint, layer, lamp, colour, uv, skip }, all
   optional. A mesh (or a group above it) with userData.wheel = { x, y, z } belongs to a wheel that turns about that point (y: its radius). */
const tmpN = new THREE.Matrix3(), tv = new THREE.Vector3();
export function bakeModel(root, of = () => ({})) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), P = [], N = [], U = [], C = [], M = [], W = [], m4 = new THREE.Matrix4();
  root.traverse(o => {
    if (!o.isMesh || !o.visible) return; const mat = o.material, d = of(mat) || {}; if (d.skip) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, vc = g.attributes.color; m4.multiplyMatrices(inv, o.matrixWorld); tmpN.getNormalMatrix(m4);
    const c = d.colour || mat.color || { r: 1, g: 1, b: 1 }, mx = Math.max(1, c.r, c.g, c.b), code = (d.tint || 0) + 8 * (d.lamp || 0), both = mat.side === THREE.DoubleSide; let w = null; for (let q = o; q && !w; q = q.parent) w = q.userData.wheel || null;
    const put = (i, s) => { tv.fromBufferAttribute(p, i).applyMatrix4(m4); const x = tv.x, y = tv.y, z = tv.z; P.push(x, y, z); if (w) W.push(w.x, w.y, w.z); else W.push(0, 0, 0); tv.fromBufferAttribute(n, i).applyMatrix3(tmpN).normalize().multiplyScalar(s); N.push(tv.x * 127, tv.y * 127, tv.z * 127, 0); if (u) U.push(d.uv ? d.uv[0] + u.getX(i) * d.uv[2] : u.getX(i), d.uv ? d.uv[1] + u.getY(i) * d.uv[3] : u.getY(i)); else U.push(0, 0); const vr = vc ? vc.getX(i) : 1, vg = vc ? vc.getY(i) : 1, vb = vc ? vc.getZ(i) : 1; C.push(Math.sqrt(Math.min(1, c.r / mx * vr)) * 255, Math.sqrt(Math.min(1, c.g / mx * vg)) * 255, Math.sqrt(Math.min(1, c.b / mx * vb)) * 255, 255); M.push(Math.min(1, d.rough ?? mat.roughness ?? 0.6) * 255, Math.min(1, d.metal ?? mat.metalness ?? 0) * 255, d.layer == null ? 255 : d.layer, code); };
    const flip = m4.determinant() < 0; for (let i = 0; i < p.count; i += 3) { const a = i, b = flip ? i + 2 : i + 1, q = flip ? i + 1 : i + 2; put(a, 1); put(b, 1); put(q, 1); if (both) { put(a, -1); put(q, -1); put(b, -1); } }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N), 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(C), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(new Uint8Array(M), 4, true)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 3)); return g;
}

/* A pool: one mesh, as many copies as wanted (up to cap) of one geometry, each described by a few numbers. fields: { iA: 4, i0: '4c' } ('c': bytes, 0..1).
   Write into pool.a[name] and set pool.n, then pool.flush(). */
export class Pool {
  constructor(geo, mat, cap, fields, o = {}) {
    const g = this.g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); if (geo.index) g.setIndex(geo.index); this.a = {}; this.f = []; this.cap = cap; this.n = 0; this.last = 0; let w = 0;
    for (const k in fields) { const f = String(fields[k]), n = parseInt(f, 10), by = f.endsWith('c'), arr = by ? new Uint8Array(cap * n).fill(255) : new Float32Array(cap * n); this.a[k] = arr; this.f.push([k, arr, n, w, by ? 1 / 255 : 1]); w += n; }
    /* on the graphics card the fields of a copy lie side by side in ONE buffer: WebGPU takes eight vertex buffers at most, and the model itself uses up to six */
    this.w = w; this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * w), w, 1); this.buf.setUsage(THREE.DynamicDrawUsage); for (const [k, , n, at] of this.f) g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, n, at));
    g.instanceCount = 0; const m = this.mesh = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = !!o.cast; m.receiveShadow = o.receive !== false; m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.visible = false; m.userData.still = true; if (o.layer != null) m.layers.set(o.layer); if (o.also != null) m.layers.enable(o.also);
  }
  flush(n = this.n) {
    this.n = n; this.g.instanceCount = n; this.mesh.visible = n > 0; if (!n && !this.last) return; this.last = n; const B = this.buf.array, w = this.w; for (const [, arr, c, at, k] of this.f) for (let i = 0, s = 0, d = at; i < n; i++, d += w) for (let q = 0; q < c; q++) B[d + q] = arr[s++] * k;
    this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, Math.max(1, n) * w); this.buf.needsUpdate = true;
  }
}
const S = Math.sqrt; export const colour = (arr, i, c) => { arr[i * 4] = S(c.r) * 255; arr[i * 4 + 1] = S(c.g) * 255; arr[i * 4 + 2] = S(c.b) * 255; };
