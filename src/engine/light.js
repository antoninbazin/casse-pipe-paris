// The light of the game: sky, sun or moon, the light that comes down between the buildings, the haze, and the shadows.
//
//  · Shadows: two maps instead of one. A close one (a couple of centimetres per texel: the spokes of a wheel, the slats of a bench) drawn
//    every frame around the camera; a wide one for the buildings and the trees, drawn again only every few frames. Together they cost less
//    than the single map they replace, and they are ten times finer where the player looks.
//  · The street map of light: one picture of the whole city seen from above, made at the start. For every spot it says how much of the sky
//    is seen between the buildings (narrow streets and courtyards are darker than avenues), how much light the street lamps and the shop
//    fronts throw there at night, and from which side. Everything that is lit reads it (one texture look-up): walls, cars, people, trees.
//  · The haze takes the colour of the sun when one looks towards it, and lies thicker near the ground.
import * as THREE from 'three/webgpu';
import { Fn, If, abs, cameraPosition, color as tcolor, dot, exp, float, fog, max, mix, normalWorld, normalize, positionWorld, pow, saturate, shadow, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';

// ---------- the city seen from above: sky, lamps, shops ----------
// R lamps, G shop fronts, B sky seen (0..1), and in a second picture the side the light comes from
export function cityLight(D, touch) {
  const N = touch ? 1024 : 2048, half = D.R + 120, k = N / (2 * half), P = v => (v + half) * k, cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // how built-up a place is: footprints in white, then blurred at two sizes by shrinking the picture and stretching it back
  const a = cv(N), g = a.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = '#fff';
  for (const b of D.b) { if ((b.m || 0) > 6) continue; const p = b.p; g.beginPath(); g.moveTo(P(p[0]), P(p[1])); for (let i = 2; i < p.length; i += 2) g.lineTo(P(p[i]), P(p[i + 1])); g.closePath(); if (b.o) for (const h of b.o) { g.moveTo(P(h[0]), P(h[1])); for (let i = 2; i < h.length; i += 2) g.lineTo(P(h[i]), P(h[i + 1])); g.closePath(); } g.fill('evenodd'); }
  const blur = (f, src = a) => { const n = Math.round(N / f), s = cv(n), q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, n, n); const o = cv(N), r = o.getContext('2d', { willReadFrequently: true }); r.imageSmoothingQuality = 'high'; r.drawImage(s, 0, 0, N, N); return r.getImageData(0, 0, N, N).data; };
  const near = blur(touch ? 2 : 3), wide = blur(touch ? 7 : 13), out = new Uint8Array(N * N * 4), dir = new Float32Array(N * N * 2), lum = new Float32Array(N * N);
  // the roadway itself, lit from end to end by the tall lamps of the avenues: brighter where the street is wide
  const rc = cv(N), rg = rc.getContext('2d'); rg.fillStyle = '#000'; rg.fillRect(0, 0, N, N); rg.lineCap = rg.lineJoin = 'round'; for (const rd of D.r) { if (rd.c > 3 || !rd.n) continue; const v = rd.c === 1 ? 118 : rd.c === 2 ? 92 : 62; rg.strokeStyle = `rgb(${v},${v},${v})`; rg.lineWidth = (rd.w + 3) * k; rg.beginPath(); rg.moveTo(P(rd.p[0]), P(rd.p[1])); for (let i = 2; i < rd.p.length; i += 2) rg.lineTo(P(rd.p[i]), P(rd.p[i + 1])); rg.stroke(); } const road = blur(touch ? 2 : 3, rc);
  const R = 13 * k, Ri = Math.ceil(R);
  for (let i = 0; i < D.l.length; i += 2) { const cx = P(D.l[i]), cz = P(D.l[i + 1]), x0 = Math.round(cx), z0 = Math.round(cz); for (let dz = -Ri; dz <= Ri; dz++) for (let dx = -Ri; dx <= Ri; dx++) { const x = x0 + dx, z = z0 + dz; if (x < 0 || z < 0 || x >= N || z >= N) continue; const ux = (cx - x) / k, uz = (cz - z) / k, d2 = ux * ux + uz * uz; if (d2 > 169) continue; const e = 1 - d2 / 169, w = e * e * 30 / (30 + d2), q = z * N + x; lum[q] += w; dir[q * 2] += w * ux; dir[q * 2 + 1] += w * uz; } }
  for (let q = 0; q < N * N; q++) { const o = q * 4, n = near[o] / 255, v = wide[o] / 255, sky = Math.max(0.2, 1 - 0.55 * Math.pow(v, 0.8) - 0.32 * n), l = Math.min(1, lum[q] * 0.68 + road[o] / 255 * 0.62), dl = Math.hypot(dir[q * 2], dir[q * 2 + 1]) || 1, m = Math.min(1, dl / (lum[q] * 5 + 0.01));
    out[o] = l * 255; out[o + 1] = Math.max(0, Math.min(1, n * (1 - n) * 4 - 0.12)) * 255; out[o + 2] = sky * 255; out[o + 3] = 255; lum[q] = m; dir[q * 2] /= dl; dir[q * 2 + 1] /= dl; }
  const mk = data => { const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };
  const D2 = N / 2, dd = new Uint8Array(D2 * D2 * 4); for (let z = 0; z < D2; z++) for (let x = 0; x < D2; x++) { const q = (z * 2 + 1) * N + x * 2 + 1, o = (z * D2 + x) * 4; dd[o] = (dir[q * 2] * lum[q] * 0.5 + 0.5) * 255; dd[o + 1] = (dir[q * 2 + 1] * lum[q] * 0.5 + 0.5) * 255; dd[o + 3] = 255; }
  const td = new THREE.DataTexture(dd, D2, D2, THREE.RGBAFormat); td.minFilter = td.magFilter = THREE.LinearFilter; td.needsUpdate = true;
  return { map: mk(out), side: td, half };
}

// a hemisphere light that knows the city: the part of the sky one sees from there, the lamps and the windows at night
class StreetLight extends THREE.HemisphereLight { constructor(...a) { super(...a); this.isStreetLight = true; } }
class StreetLightNode extends THREE.HemisphereLightNode {
  static get type() { return 'StreetLightNode'; }
  setup(builder) {
    const S = this.light.userData.city; if (!S) return super.setup(builder); const up = normalWorld.y.mul(0.5).add(0.5), at = positionWorld.xz.div(S.half.mul(2)).add(0.5), c = S.map.sample(at), sd = S.side.sample(at), y = positionWorld.y;
    const sky = mix(c.b, float(1), saturate(y.sub(3).div(24))).toVar(), lift = saturate(y.div(24));
    builder.context.ambientOcclusion.mulAssign(sky.mul(0.8).add(0.2));
    const from = normalize(vec3(sd.r.mul(2).sub(1).mul(1.6), max(float(0.12), float(5.4).sub(y).mul(0.26)), sd.g.mul(2).sub(1).mul(1.6))), face = saturate(dot(normalWorld, from).mul(0.62).add(0.38)), fall = float(1).div(y.sub(5.2).max(0).mul(0.42).add(1).pow(2));
    const lamps = vec3(1, 0.66, 0.34).mul(c.r).mul(face).mul(fall).mul(S.uLamp), shops = vec3(1, 0.8, 0.55).mul(c.g).mul(saturate(float(1).sub(y.div(6.5)))).mul(S.uLamp).mul(0.55);
    builder.context.irradiance.addAssign(mix(this.groundColorNode.mul(mix(float(0.55), float(1), lift)), this.colorNode, up).add(lamps.add(shops).div(sky.mul(0.8).add(0.2))));
  }
}
StreetLight.registerNode ? StreetLight.registerNode(StreetLightNode) : 0;

// ---------- two shadow maps ----------
class Caster extends THREE.Object3D { constructor(sh) { super(); this.target = new THREE.Object3D(); this.castShadow = true; this.shadow = sh; } }
class TwoShadows extends THREE.ShadowBaseNode {
  static get type() { return 'TwoShadows'; }
  constructor(light, near, far, U) { super(light); this.nodes = [shadow(near, near.shadow), shadow(far, far.shadow)]; this.U = U; }
  setup(builder) {
    const [n, f] = this.nodes, U = this.U;
    return Fn(() => {
      this.setupShadowPosition(builder); const d = positionWorld.sub(U.at), m = smoothstep(float(0.8), float(0.96), max(abs(dot(d, U.right)), abs(dot(d, U.up))).div(U.half)).toVar(), s = float(1).toVar();
      If(m.lessThan(0.999), () => { s.assign(n); }); If(m.greaterThan(0.001), () => { s.assign(mix(s, f, m)); }); return s;
    })();
  }
}

/* Times of day. elev / bearing: where the light comes from (the sun, or the moon at night); skyElev: where the sun sits for the colour of the sky;
   lamp: how bright the street lamps are; night: 0..1 (lit windows, lamps, stars); haze: how much the air glows towards the sun. */
export const DAYS = {
  day: { elev: 31, bearing: 236, skyElev: 31, sun: 0xffe6c8, power: 6.2, sky: 0xf0ebe2, ground: 0xc9b190, hemi: 2.15, env: 0.36, exposure: 0.76, fog: 0xc6ccd0, glow: 0xffedd0, haze: 0.13, turbidity: 2.6, rayleigh: 1.35, lamp: 0.2, night: 0, city: 0.62 },
  gold: { elev: 10, bearing: 262, skyElev: 7, sun: 0xffab5e, power: 5.0, sky: 0xe6d8dc, ground: 0xb98a5c, hemi: 1.95, env: 0.6, exposure: 0.92, fog: 0xd6b395, glow: 0xffa552, haze: 0.9, turbidity: 5.2, rayleigh: 2.3, lamp: 1.4, night: 0.12, city: 0.6 },
  dusk: { elev: 3.2, bearing: 272, skyElev: 0.8, sun: 0xff7b46, power: 1.7, sky: 0x9aa6d2, ground: 0x7d6668, hemi: 1.6, env: 1.0, exposure: 1.12, fog: 0x6f6b8c, glow: 0xff8a58, haze: 0.8, turbidity: 7, rayleigh: 3.1, lamp: 4.5, night: 0.6, city: 0.3 },
  night: { elev: 44, bearing: 208, skyElev: -9, sun: 0x9fb6ff, power: 0.75, sky: 0x7c86ac, ground: 0x4a4350, hemi: 1.25, env: 1.25, exposure: 1.5, fog: 0x111930, glow: 0x24304f, haze: 0.2, turbidity: 2.2, rayleigh: 0.7, lamp: 8.5, night: 1, city: 0.06 },
};
const NUM = ['elev', 'bearing', 'skyElev', 'power', 'hemi', 'env', 'exposure', 'turbidity', 'rayleigh', 'lamp', 'night', 'haze', 'city', 'fogK', 'cloud', 'wet'], COL = ['sun', 'sky', 'fog', 'ground', 'glow'], GREY = new THREE.Color(0x8d959c);
// the numbers of an hour, under a rain of strength k (0..1): less sun, a low grey sky, thicker air, a wet road
export function hourOf(name, k = 0) {
  const d = DAYS[name], o = { name, rain: k, fogK: 1 + 0.9 * k, cloud: 0.42 + 0.56 * k, wet: k }; for (const q of NUM) if (d[q] !== undefined) o[q] = d[q]; for (const q of COL) o[q] = new THREE.Color(d[q]);
  if (k) { o.power *= 1 - 0.95 * k; o.hemi *= 1 + 0.45 * k; o.env *= 1 - 0.45 * k;        /* under the clouds the sun is gone: no shadows, no glitter on the wet road */ o.haze *= 1 - 0.9 * k; o.city *= 1 - 0.3 * k; o.turbidity += (10 - o.turbidity) * k; o.rayleigh += (0.9 - o.rayleigh) * k; o.exposure *= 1 - 0.1 * k * (1 - d.night); o.fog.lerp(GREY.clone().multiplyScalar((1 - 0.86 * d.night) * 0.82), 0.8 * k); o.sky.lerp(GREY, 0.6 * k); o.sun.lerp(GREY, 0.6 * k); }
  return o;
}

// what the bodywork of a car reflects besides the sky: a ring of buildings, painted once, tinted by the hour
function cityRing() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d'); g.clearRect(0, 0, 1024, 128); let x = 0, s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  while (x < 1024) { const w = 46 + r() * 70, h = 70 + r() * 44, t = 150 + r() * 60 | 0; g.fillStyle = `rgb(${t},${t * 0.95 | 0},${t * 0.86 | 0})`; g.fillRect(x, 128 - h, w, h); g.fillStyle = `rgb(${t * 0.6 | 0},${t * 0.64 | 0},${t * 0.72 | 0})`; g.fillRect(x, 128 - h, w, 12); for (let y = 128 - h + 20; y < 116; y += 15) for (let q = x + 5; q < x + w - 8; q += 12) { const d = 40 + r() * 40 | 0; g.fillStyle = `rgb(${d},${d + 6},${d + 14})`; g.fillRect(q, y, 6, 9); } g.fillStyle = 'rgb(46,42,38)'; g.fillRect(x, 114, w, 14); x += w; if (r() < 0.22) x += 26 + r() * 50; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2; return new THREE.Mesh(new THREE.CylinderGeometry(900, 900, 330, 48, 1, true).translate(0, 158, 0), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.BackSide, fog: false }));
}

export function makeLight({ renderer, scene, camera, touch }) {
  const sun = new THREE.Vector3(), skySun = new THREE.Vector3(), sky = new SkyMesh(), skyEnv = new SkyMesh(), envScene = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(renderer), glowing = []; sky.scale.setScalar(4000); skyEnv.scale.setScalar(4000);
  for (const s of [sky, skyEnv]) { s.mieCoefficient.value = 0.004; s.mieDirectionalG.value = 0.86; if (s.cloudCoverage) { s.cloudCoverage.value = 0.42; s.cloudDensity.value = 0.45; s.cloudElevation.value = 0.55; } }
  // at night the lamps of the city light the sky from below: warm along the roofs, deep blue overhead
  const uGlow = uniform(0), upSky = saturate(normalize(positionWorld.sub(cameraPosition)).y), cityGlow = mix(vec3(0.075, 0.052, 0.05), vec3(0.006, 0.0105, 0.028), pow(upSky, 0.42)).mul(uGlow);
  for (const s of [sky, skyEnv]) { const c = vec4(s.material.colorNode).rgb.toVar(); s.material.colorNode = vec4((s === sky ? c : mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.5)).add(cityGlow), 1); }          // (what the surfaces receive from the sky is less blue than the sky: haze, clouds and stone send their share)
  if (skyEnv.showSunDisc) skyEnv.showSunDisc.value = 0; envScene.add(skyEnv); scene.add(sky);
  const floor0 = new THREE.Mesh(new THREE.CircleGeometry(3800, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8f867a })), town = cityRing(), floorCol = new THREE.Color(0x6e675e); floor0.position.y = -2; envScene.add(floor0, town);

  // ---- the haze ----
  const FOG = 0.0015, uFog = { c: uniform(new THREE.Color(0xbcc4cb)), g: uniform(new THREE.Color(0xffffff)), d: uniform(FOG), sun: uniform(new THREE.Vector3(0, 1, 0)), k: uniform(0) };
  { const v = positionWorld.sub(cameraPosition), dist = v.length(), dir = v.div(dist.max(0.001)), up = saturate(positionWorld.y.div(90)), f = float(1).sub(exp(dist.mul(uFog.d).pow(2).mul(float(1).sub(up.mul(0.55))).negate())), s = pow(saturate(dot(dir, uFog.sun)), 7), c = mix(uFog.c, uFog.g, s.mul(uFog.k)); scene.fogNode = fog(c, f.add(s.mul(uFog.k).mul(smoothstep(float(20), float(260), dist)).mul(0.16)).min(1)); }

  // ---- sun and its two shadow maps ----
  const light = new THREE.DirectionalLight(0xffdfba, 4.1), hemi = new StreetLight(0xf3efe6, 0xcdb593, 0.9); scene.add(light, light.target, hemi);
  const HN = touch ? 17 : 22, HF = touch ? 85 : 125, mk = (h, px, near, bias, nb, rad) => { const s = new THREE.DirectionalLight().shadow; s.mapSize.set(px, px); Object.assign(s.camera, { left: -h, right: h, top: h, bottom: -h, near, far: 1500 }); s.camera.updateProjectionMatrix(); s.bias = bias; s.normalBias = nb; s.radius = rad; const c = new Caster(s); c.half = h; c.px = px; scene.add(c, c.target); return c; };
  const near = mk(HN, touch ? 1024 : 2048, 560, -0.00012, 0.018, 1.7), far = mk(HF, touch ? 1024 : 2048, 1, -0.0004, 0.07, 1.3); far.shadow.camera.layers.set(1);        /* only what stands on layer 1 is drawn in the wide map: walls, trees, bodywork */ far.shadow.autoUpdate = false; far.shadow.needsUpdate = true;
  const U = { at: uniform(new THREE.Vector3()), right: uniform(new THREE.Vector3(1, 0, 0)), up: uniform(new THREE.Vector3(0, 1, 0)), half: uniform(HN) };
  light.castShadow = true; light.shadow.shadowNode = new TwoShadows(light, near, far, U);
  const f0 = new THREE.Vector3(), f1 = new THREE.Vector3(), m4 = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3(); let farN = 0, farX = 1e9, farZ = 1e9;
  const put = (c, x, z, write) => {                                     // the map moves by whole texels, so the edges of the shadows do not shimmer
    m4.lookAt(sun, O, Y); const e = m4.elements, R = f0.set(e[0], e[1], e[2]), V = f1.set(e[4], e[5], e[6]), t = c.half * 2 / c.px, a = Math.round((x * R.x + z * R.z) / t) * t, b = Math.round((x * V.x + z * V.z) / t) * t, dx = a - (x * R.x + z * R.z), dy = b - (x * V.x + z * V.z);
    c.target.position.set(x + R.x * dx + V.x * dy, R.y * dx + V.y * dy, z + R.z * dx + V.z * dy); c.position.copy(sun).multiplyScalar(700).add(c.target.position); c.updateMatrixWorld(); c.target.updateMatrixWorld(); if (write) { U.at.value.copy(c.target.position); U.right.value.copy(R); U.up.value.copy(V); }
  };
  // every frame: (cx, cz) is where the player is heading
  const L = { sun, sky, light, hemi, near, far, glowing, uFog, floor0, FOG, every: touch ? 6 : 4 };
  L.aim = (cx, cz) => {
    sky.position.set(cx, 0, cz); sky.updateMatrixWorld();                 // the sky goes along: its far corners would leave the range of the camera
    camera.getWorldDirection(f0); const h = Math.hypot(f0.x, f0.z) || 1, reach = Math.min(HN * 0.62, Math.max(0, HN * 0.62 * (1 - Math.abs(f0.y) * 0.8))), low = camera.position.y < 40; const nx = low ? camera.position.x + f0.x / h * reach : cx, nz = low ? camera.position.z + f0.z / h * reach : cz; put(near, nx, nz, true);
    light.target.position.copy(near.target.position); light.position.copy(near.position); light.target.updateMatrixWorld(); light.updateMatrixWorld();
    if (++farN >= L.every || Math.hypot(cx - farX, cz - farZ) > 14) { farN = 0; farX = cx; farZ = cz; put(far, cx, cz); far.shadow.needsUpdate = true; }
  };
  // the map of light needs the map of the city: until then every place sees the whole sky
  const one = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; }, city = hemi.userData.city = { map: texture(one(0, 0, 255)), side: texture(one(128, 128, 0)), half: uniform(1), uLamp: uniform(0) };
  L.city = D => { const C = cityLight(D, touch); city.map.value = C.map; city.side.value = C.side; city.half.value = C.half; };

  // ---- the hours ----
  let day = '', sk = null, skA = null, skB = null, skT = 1, fogK = 1, fogBase = FOG;
  const GLIDE = 80, ENV_EVERY = 5, ENV = touch ? 128 : 256; let envRT = null, skDur = GLIDE, envT = 0;
  const lerpSky = (A, B, t) => { const o = { name: B.name, rain: B.rain }, away = Math.abs(A.elev - B.elev) > 20, u = t * t * (3 - 2 * t); for (const k of NUM) o[k] = A[k] + (B[k] - A[k]) * u; for (const k of COL) o[k] = A[k].clone().lerp(B[k], u);
    if (away) { const h = u < 0.5 ? A : B; o.elev = h.elev; o.bearing = h.bearing; o.power *= Math.abs(1 - 2 * u); }        /* the sun hands over to the moon: one light fades out, the other fades in */ return o; };
  L.apply = (o, env) => {
    sk = o; const b = o.bearing * Math.PI / 180, e = o.elev * Math.PI / 180, es = o.skyElev * Math.PI / 180; sun.set(Math.sin(b) * Math.cos(e), Math.sin(e), -Math.cos(b) * Math.cos(e)); skySun.set(Math.sin(b) * Math.cos(es), Math.sin(es), -Math.cos(b) * Math.cos(es));
    for (const s of [sky, skyEnv]) { s.turbidity.value = o.turbidity; s.rayleigh.value = o.rayleigh * (s === skyEnv ? 0.55 : 1);        /* the light of the sky, less blue than the sky itself: the ground sends a good part of it back */ s.sunPosition.value.copy(skySun); if (s.cloudCoverage) { s.cloudCoverage.value = o.cloud; s.cloudDensity.value = 0.45 + (o.cloud - 0.42) * 0.8; } }
    light.color.copy(o.sun); light.intensity = o.power; hemi.color.copy(o.sky); hemi.groundColor.copy(o.ground); hemi.intensity = o.hemi; renderer.toneMappingExposure = o.exposure; fogK = o.fogK; uFog.c.value.copy(o.fog); uFog.g.value.copy(o.glow); uFog.k.value = o.haze; uFog.sun.value.copy(skySun); uFog.d.value = fogBase * fogK; scene.environmentIntensity = o.env;
    floor0.material.color.copy(floorCol).multiplyScalar(Math.max(0.03, o.city * 1.1)).lerp(new THREE.Color(o.city * 0.5, o.city * 0.42, o.city * 0.32), 0.3); town.material.color.copy(o.sun).lerp(o.sky, 0.45).multiplyScalar(o.city * 1.25 + 0.015);
    uGlow.value = o.night * o.night; hemi.userData.city.uLamp.value = Math.max(0, o.night - 0.18) / 0.82 * 3.1; far.shadow.needsUpdate = true;
    if (env) { if (!envRT) { envRT = pmrem.fromScene(envScene, 0, 1, 5000, { size: ENV }); scene.environment = envRT.texture; } else pmrem.fromScene(envScene, 0, 1, 5000, { size: ENV, renderTarget: envRT }); }          // (drawn again into the same texture: nothing is allocated, nothing rebinds)
    for (const g of glowing) g(o.lamp, o.night, o.wet, o);
  };
  // set('dusk') jumps there; set('dusk', true) glides there in GLIDE seconds, set('dusk', 8) in eight. rain: 0..1
  // During a glide the light of the sky (the environment map) is drawn again every ENV_EVERY seconds, small (ENV pixels a face) and
  // into the same texture: each step is too small to see and too cheap to feel. Nothing changes hour in a jump while the player rides.
  L.set = (name, slow, rain = sk ? sk.rain : 0) => {
    if (!DAYS[name] || (name === day && sk && sk.rain === rain && skT >= 1)) return; day = name; const to = hourOf(name, rain);
    if (!slow || !sk) { skT = 1; skB = to; return L.apply(to, true); } skA = sk; skB = to; skT = 0; skDur = slow === true ? GLIDE : Math.max(1, +slow || GLIDE); envT = 0;
  };
  L.tick = dt => { if (skT >= 1) return; skT = Math.min(1, skT + dt / skDur); envT += dt; const env = skT >= 1 || envT >= ENV_EVERY; if (env) envT = 0; L.apply(skT >= 1 ? skB : lerpSky(skA, skB, skT), env); };
  L.fogBase = v => { fogBase = v; uFog.d.value = fogBase * fogK; };
  Object.defineProperties(L, { day: { get: () => day }, now: { get: () => sk } });
  L.set('day'); return L;
}
