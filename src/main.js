// Casse-Pipe Paris: boot and main loop. WebGPU renderer (automatic WebGL 2 fallback), real streets from OpenStreetMap.
// This file assembles the engine (src/engine), starts the game layer (src/game) and runs the frame loop; see docs/ARCHITECTURE.md.
import * as THREE from 'three/webgpu';
import { uv, vec4, vec3, uniform, texture, positionWorld, floor, fract, sin, dot, step, materialColor } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as T from './engine/tex.js';
import { buildTrees, treeLod, treeWind } from './engine/trees.js';
import { buildGround, buildFurniture, backdrop, ring, pointIndex, Chunks } from './engine/city.js';
import { streetExtras } from './engine/extras.js';
import { makeFronts } from './engine/fronts.js';
import { frontMaterials, plaques } from './engine/frontmat.js';
import { streetProps } from './engine/props.js';
import { makeStream, distanceCull } from './engine/stream.js';
import { buildArc, arcSolids } from './engine/arc.js';
import { makeWorld, makeRide, bindInput } from './engine/ride.js';
import { buildBike } from './engine/bike.js';
import { makeTraffic } from './engine/traffic.js';
import { makeNav } from './engine/nav.js';
import { makeGame } from './game/game.js';
import { makeAudio } from './audio/audio.js';
import { makeNet } from './net/net.js';
import { makeFx } from './engine/fx.js';
import { buildSkyline, towerSolids } from './engine/skyline.js';
import { guardZoom } from './core/zoom.js';
import { load as loadMap } from './core/pack.js';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import { makeLight, hourOf, DAYS } from './engine/light.js';
import { makePost } from './engine/post.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window, lite = touch || Q.get('q') === 'fast';        // lite: smaller pictures and shadow maps
const say = t => { $('loadT').textContent = t; }, progress = v => { $('loadB').style.transform = 'scaleX(' + Math.max(0.02, Math.min(1, v)) + ')'; }, tick = () => new Promise(r => setTimeout(r, 0)), T0 = performance.now(), lap = n => { if (Q.has('t')) console.log('[t] ' + n + ' ' + Math.round(performance.now() - T0) + ' ms'); };
async function boot() {
  // everything the game downloads is asked for at once; the fronts are painted while the map arrives
  const TL = new THREE.TextureLoader(), PICS = ['stone_d', 'asphalt_d', 'asphalt_n', 'asphalt_r', 'cobble_d', 'cobble_n', 'cobble_r', 'paving_d', 'paving_n', 'paving_r', 'leaves', 'bark_n'], pics = {}, quiet = q => { q.catch(() => {}); return q; };
  const mapP = quiet(loadMap('paris.bin', q => progress(q * 0.35), async u => gunzipSync(u))), propsP = quiet(new GLTFLoader().loadAsync('props.glb')); for (const n of PICS) pics[n] = quiet(TL.loadAsync('tex/' + n + '.webp'));
  say('Démarrage du moteur graphique…'); await tick();
  const canvas = $('c'), renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: Q.has('gl'), powerPreference: 'high-performance' });
  await renderer.init();
  const gpu = !!renderer.backend.isWebGPUBackend, native = devicePixelRatio || 1; let mode = ['fine', 'fast'].includes(Q.get('q')) ? Q.get('q') : 'auto', dpr = mode === 'fine' ? Math.min(native, 2) : mode === 'fast' ? Math.min(native, 0.85) : Math.min(native, 1.5), warm = 5;
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  $('badge').textContent = gpu ? 'WEBGPU' : 'WEBGL 2';
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.2, 3800); camera.rotation.order = 'YXZ';

  // ---- sky, sun, haze and shadows (engine/light.js); setDay() moves the whole lighting to another hour ----
  const L = makeLight({ renderer, scene, camera, touch: lite }), { sun, sky, light, glowing, FOG } = L, setDay = L.set, applySky = L.apply; lap('light');

  // ---- materials ----
  say('Peinture des façades…'); await tick(); try { T.setGrain((await pics.stone_d).image); } catch (e) { console.warn('stone picture not loaded'); }
  const aniso = Math.min(8, renderer.getMaxAnisotropy ? renderer.getMaxAnisotropy() : 4);
  const pbr = (maps, o = {}) => { for (const k in maps) if (maps[k].isTexture) maps[k].anisotropy = Math.min(maps[k].anisotropy, aniso * 2); return new THREE.MeshStandardNodeMaterial({ map: maps.map, normalMap: maps.normalMap, roughnessMap: maps.roughnessMap, metalnessMap: maps.roughnessMap, roughness: 1, metalness: 1, vertexColors: true, ...o }); };
  const M = {
    rf: pbr(T.texRoof()), st: pbr(T.texStone()), pl: pbr(T.texPlaster()), zn: pbr(T.texZinc()),
    asphalt: pbr(T.texAsphalt()), cobble: pbr(T.texCobble()), paving: pbr(T.texPaving()), kerb: pbr(T.texKerb()), grass: pbr(T.texGrass()),
    rail: new THREE.MeshStandardNodeMaterial({ color: 0x15171a, roughness: 0.45, metalness: 0.6, alphaMap: T.texRail(), alphaTest: 0.5, side: THREE.DoubleSide }),
    awn: new THREE.MeshStandardNodeMaterial({ map: T.texStripes(), vertexColors: true, roughness: 0.86, metalness: 0, side: THREE.DoubleSide }),
    paint: new THREE.MeshStandardNodeMaterial({ color: 0xe9e7df, roughness: 0.62, metalness: 0, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    bark: pbr(T.texBark(), { vertexColors: false }),
    leaves: new THREE.MeshStandardNodeMaterial({ color: 0xffffff, alphaTest: 0.42, roughness: 0.72, metalness: 0 }),
    grate: new THREE.MeshStandardNodeMaterial({ map: T.texGrate(), roughness: 0.6, metalness: 0.5 }), bench: new THREE.MeshStandardNodeMaterial({ color: 0x24392c, roughness: 0.55, metalness: 0.2 }),
    bin: new THREE.MeshStandardNodeMaterial({ color: 0x6f7a6c, roughness: 0.6, metalness: 0.2 }), poster: new THREE.MeshStandardNodeMaterial({ map: T.texPosters(), roughness: 0.7, metalness: 0 }),
    iron: new THREE.MeshStandardNodeMaterial({ color: 0x1b2420, roughness: 0.48, metalness: 0.65 }),
    lantern: new THREE.MeshStandardNodeMaterial({ color: 0xfff3d6, roughness: 0.2, metalness: 0, emissive: 0xffe2a8, emissiveIntensity: 0.35 }),
    red: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(9, 0.5, 0.3) }), green: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0.3, 7, 2.2) }),
  };
  M.quay = M.st;                                                    // the walls of the quays and the rims of the basins: the stone of the monuments
  M.water = new THREE.MeshStandardNodeMaterial({ color: 0x2f4d4c, roughness: 0.32, metalness: 0.25 });         // the Seine: dark green, the sky in it
  glowing.push(k => { M.lantern.emissiveIntensity = k; });
  // at night: windows lit behind the upper floors (each one on or off by a hash of its bay and its floor), shop fronts glowing on the pavement
  const uNight = uniform(0); frontMaterials(M, pbr, uNight, glowing); const litTex = M.glow;
  glowing.push((k, night) => { uNight.value = Math.max(0, night - 0.3) * 2.1; });
  const dry = {}; glowing.push((k, night, wet) => { for (const n of ['asphalt', 'cobble', 'paving']) { const m = M[n]; if (!dry[n]) dry[n] = m.color.clone(); m.roughness = 1 - (n === 'asphalt' ? 0.4 : 0.26) * wet; m.color.copy(dry[n]).multiplyScalar(1 - 0.45 * wet); } });        // rain: the road darkens and shines
  // photographed ground materials (Poly Haven, public domain); the painted ones stay as a fallback if a file is missing
  M.tile = { asphalt: 8, paving: 3 };
  try {
    const get = async (n, srgb) => { const t = await pics[n]; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso * 2; return t; };
    const set = async n => new THREE.MeshStandardNodeMaterial({ ...(([map, normalMap, roughnessMap]) => ({ map, normalMap, roughnessMap }))(await Promise.all([get(n + '_d', true), get(n + '_n'), get(n + '_r')])), roughness: 1, metalness: 0, vertexColors: true });
    const [a, c, p] = await Promise.all([set('asphalt'), set('cobble'), set('paving')]); M.asphalt = a; M.cobble = c; M.paving = p; M.tile = { asphalt: 2.1, paving: 1.8 };
  } catch (e) { console.warn('ground photos not loaded, using painted textures', e); }
  /* the road seen from a distance: patches, cracks, stains and covers laid over the grain in world space (41 m and 13 m, so the two never line up) */
  { const wear = M.wear = T.texRoadWear(lite ? 512 : 1024), w1 = texture(wear, positionWorld.xz.mul(1 / 41)).r, w2 = texture(wear, positionWorld.zx.mul(1 / 13.3).add(0.37)).r; M.asphalt.colorNode = materialColor.mul(vec4(vec3(w1.mul(1.9).add(0.45).mul(w2.mul(0.5).add(0.75))), 1)); M.cobble.colorNode = materialColor.mul(vec4(vec3(w1.mul(0.7).add(0.65)), 1)); }
  try { const t = await pics.leaves; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; M.leaves.map = t; } catch (e) { Object.assign(M.leaves, T.texLeaves()); }
  try { const t = await pics.bark_n; t.wrapS = t.wrapT = THREE.RepeatWrapping; M.bark.normalMap = t; M.bark.normalScale = new THREE.Vector2(1.6, 1.6); } catch (e) { /* the painted relief stays */ }
  treeWind(M.leaves, L); lap('materials'); progress(0.5); const D = await mapP; L.city(D); lap('map');

  // ---- the city: ground at once, buildings streamed in around the camera ----
  say('Tracé des rues…'); progress(0.58); await tick();
  const isArc = b => b.k === 1 && Math.hypot(b.p[0], b.p[1]) < 45, real = D.b.filter(b => !isArc(b)), ghosts = backdrop(D); lap('backdrop'); const ground = buildGround(D, M); lap('ground');
  // footprints that block the way: every real building at ground level, and the Arc
  const solid = arcSolids(); for (const b of real) { if ((b.m || 0) >= 2.5) continue; const r = ring(b.p); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of r) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } solid.push({ r, x0, x1, z0, z1 }); }
  for (const w of ground.waters) solid.push(w); for (const t of towerSolids()) solid.push(t);                       // nobody rides into the Seine, nor through a foot of the tower
  lap('solids');
  // far cells are stand-ins: on them one quad carries all the floors of a wall, so their copy of the façade texture repeats upwards
  const standMat = Object.assign(M.s0.clone(), { side: THREE.DoubleSide }); for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (standMat[k]) { const t = standMat[k].clone(); t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; standMat[k] = t; }
  { const litR = litTex.clone(); litR.wrapT = THREE.RepeatWrapping; litR.needsUpdate = true; const cell = vec3(floor(uv().x.mul(4)).add(floor(uv().y).mul(7)), floor(positionWorld.x.mul(0.09)), floor(positionWorld.z.mul(0.09))), h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))).mul(43758.5453)); standMat.emissiveNode = texture(litR, uv()).rgb.mul(step(0.6, h)).mul(uNight); }
  const props = {}; let world = null, trunks = null; const fronts = makeFronts(real.concat(ghosts), M, { props, plaque: plaques(M), street: (x, z) => (world ? world.street(x, z) : ''), free: (x, z, r) => !!world && world.kerb(x, z) > 0.02 && world.kerb(x + r, z) > 0.02 && world.kerb(x - r, z) > 0.02 && world.kerb(x, z + r) > 0.02 && world.kerb(x, z - r) > 0.02 && !world.hit(x, z, r) && !trunks.near(x, z, r + 0.7) });
  const stream = makeStream(real.concat(ghosts), fronts, scene, { near: touch ? 240 : 330, far: touch ? 400 : 520, see: touch ? 820 : 1050, hero: touch ? 28 : 75, slice: touch ? 2.5 : 3.5, mat: standMat });
  lap('stream (stand-ins)'); const arcMat = Object.assign(M.st.clone(), { normalScale: new THREE.Vector2(0.35, 0.35) }); arcMat.emissiveNode = texture(arcMat.map, uv()).rgb.mul(vec3(1, 0.78, 0.5)).mul(uNight.mul(0.2)); scene.add(ground.group, buildArc(arcMat));       // the Arc is floodlit at night
  say('Plantation des platanes…'); progress(0.68); await tick();
  // street furniture scanned from real objects (Poly Haven, public domain); the modelled versions remain as a fallback
  try { const gl = await propsP; gl.scene.updateMatrixWorld(true);
    for (const top of gl.scene.children) { const parts = []; top.traverse(o => { if (!o.isMesh) return; let mat = o.material; if (/glass/.test(mat.name)) mat = new THREE.MeshStandardNodeMaterial({ color: 0xdce8ef, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, depthWrite: false }); else if (/bulb/.test(mat.name)) { mat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(2.2, 1.8, 1.2) }); const bulb = mat; glowing.push(k2 => bulb.color.setRGB(1.2 + k2 * 2.6, 1 + k2 * 2.1, 0.7 + k2 * 1.3)); } else for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) if (t) t.anisotropy = 4; const geo = o.geometry.clone(); for (const k in geo.attributes) { const at = geo.attributes[k]; if (at.array instanceof Float32Array && !at.isInterleavedBufferAttribute) continue; const n = at.itemSize, f = new Float32Array(at.count * n); for (let i = 0; i < at.count; i++) for (let j = 0; j < n; j++) f[i * n + j] = at.getComponent(i, j); geo.setAttribute(k, new THREE.BufferAttribute(f, n)); } parts.push({ geo: geo.applyMatrix4(o.matrixWorld), mat }); }); if (parts.length) props[top.name] = parts; } }
  catch (e) { console.warn('street props not loaded, using modelled ones', e); }
  Object.assign(props, streetProps(M.leaves.map)); if (props.planter && props.bush) props.planter.push(...props.bush);
  lap('props'); const trees = buildTrees(D, M, touch); lap('trees'); const furniture = buildFurniture(D, M, ground.segs, props), lod = furniture.userData.lod, lodAt = { x: 1e9, z: 1e9 }; let lodT = 0;
  scene.add(trees, furniture); lap('trees and furniture');
  const fx = makeFx(scene, camera, { touch }), skyline = buildSkyline(scene, D); fx.lamps(Array.from({ length: D.l.length / 2 }, (_, i) => [D.l[i * 2], D.l[i * 2 + 1], 0.15]));
  const beam = new THREE.SpotLight(0xfff0d8, 0, 70, 0.52, 0.7, 1.6); beam.castShadow = false; scene.add(beam, beam.target);
  glowing.push((k, night, wet, o) => { fx.night(Math.max(0, night - 0.25) / 0.75); fx.rain(wet); skyline.setTone(o.fog, night, sun); });
  applySky(L.now, false);

  // ---- the ride ----
  lap('fx, skyline'); world = makeWorld(D, solid, ground.blocks, ground.segs); trunks = pointIndex(D.t.filter((_, i) => i % 3 < 2).concat(D.l), 2); lap('world');
  const extras = streetExtras(D, M, world, trunks, ground.crossNear, Chunks, props, glowing); scene.add(extras.group); ground.group.add(...extras.marks); lod.push(...extras.lod); lap('kiosks, shelters, road paint');
  const ce = D.r.filter(r => /Champs/.test(r.n)); let start = { x: 190, z: 95, a: 0 };
  if (ce.length) { let best = null; for (const r of ce) for (let i = 0; i < r.p.length; i += 2) { const d = Math.abs(Math.hypot(r.p[i], r.p[i + 1]) - 235); if (!best || d < best.d) best = { d, x: r.p[i], z: r.p[i + 1] }; } const l = Math.hypot(best.x, best.z), ux = -best.x / l, uz = -best.z / l; start = { x: best.x - uz * 4.6, z: best.z + ux * 4.6, a: Math.atan2(ux, uz) }; }
  lap('start');
  const ride = makeRide(world, start), bike = buildBike(); scene.add(bike.group);
  say('Mise en route de la circulation…'); progress(0.78); await tick();
  const traffic = makeTraffic(D, world, scene, ground.segs, { touch, lite, peds: touch ? 36 : 60 }), focus = { x: 0, z: 0, fx: 0, fz: 0 }; world.dyn = traffic.probe; lap('traffic');
  const nav = makeNav(D, world, ground.rOut); lap('nav'); const audio = makeAudio(), canNet = Q.has('peer') || Q.has('salon') || (self === top && !/claude|anthropic/.test(location.hostname)), net = canNet ? makeNet(Q.get('peer') === 'local' ? { relays: ['ws://127.0.0.1:9001', 'ws://127.0.0.1:9002'] } : {}) : null;
  let shake = 0;
  const E = { D, world, ride, traffic, nav, scene, camera, bike, $, audio, net, touch, fx,
    // sky.set('night', true, 0.8): the hour (glides there when the second argument is true) and the rain (0..1)
    sky: { set: setDay, get hour() { return L.day; }, get rain() { return L.now.rain; }, get wet() { return L.now.wet; }, get night() { return L.now.night; }, hours: Object.keys(DAYS) }, kick: n => { shake = Math.min(1.6, shake + n); }, oldMic: Q.has('oldmic'), salon: (Q.get('salon') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) }, game = makeGame(E), F = game.foot; lap('game');
  audio.listen(game.bus); traffic.glow && glowing.push((k, night) => traffic.glow(night)); applySky(L.now, false);
  say('Construction des immeubles…'); progress(0.86); await tick(); stream.update(ride.x, ride.z, true, 300); lap('buildings around the player');
  // ---- views ----
  let introR = innerHeight > innerWidth ? 9.5 : 6.2, last = 'ride', view = 'intro', orbit = Math.atan2(start.x, start.z) + 0.5, t0 = performance.now(), shown = '', camA = start.a, camD = 3.4, camY = 0, fov = 64, fovBase = 64, smokeA = 0, sprayA = 0, sparkA = 0, puffA = 0, sndT = 0, snd = { traffic: 0, crowd: 0 };
  const NEXT = { ride: 'chase', chase: 'drone', drone: 'ride' }, LABEL = { ride: 'Vue pilote', chase: 'Vue arrière', drone: 'Vue drone' }, eye = new THREE.Vector3();
  const setView = v => { view = v; document.body.classList.toggle('fpv', v === 'ride'); if (v !== 'intro') last = v; L.fogBase(v === 'drone' ? FOG * 0.5 : FOG); bike.head.visible = v !== 'ride'; camA = F.on ? F.a : ride.a; warm = 3; $('speed').hidden = F.on; /* the speed shows in the saddle too: the bike's own screen is half hidden behind the fairing */ $('bView').textContent = touch ? 'Vue' : LABEL[NEXT[v] || 'chase']; };
  const input = bindInput(ride, { gas: $('gas'), brk: $('brk'), steer: $('steer'), hint: $('hint'), dir: $('dir') }, () => view !== 'intro' && setView(NEXT[view]));
  // how a phone steers: 0 the two arrows, 1 a thumb slid across the left half of the screen, 2 the arrows plus the phone tilted. Resolves to false when the tilt sensor is refused.
  E.steer = mode => { document.body.classList.toggle('slide', mode === 1); return input.tilt(mode === 2); }; E.steer(game.G.steer | 0);
  $('bView').onclick = () => setView(NEXT[view] || 'ride');
  // image resolution follows the frame rate: it drops when the machine struggles and climbs back when there is room
  const setDpr = v => { dpr = Math.round(v * 20) / 20; renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); };
  const MODES = { auto: 'Qualité : auto', fine: 'Qualité : fine', fast: 'Qualité : rapide' }; let fT = 0, fN = 0, ceil = 9, ceilT = 0, rpmShown = -1, post = null;
  // the effects come in four levels (engine/post.js). auto: what the machine should bear, then lower if the pictures come too slowly.
  const LV0 = Q.has('lv') ? +Q.get('lv') : mode === 'fast' ? 0 : mode === 'fine' ? (touch ? 2 : 3) : touch ? 1 : gpu ? 3 : 2, setLevel = n => { post.level(Math.max(0, Math.min(3, n))); warm = Math.max(warm, 2); };
  E.quality = next => { if (next) { mode = mode === 'auto' ? 'fine' : mode === 'fine' ? 'fast' : 'auto'; setDpr(mode === 'fine' ? Math.min(native, 2) : mode === 'fast' ? Math.min(native, 0.85) : Math.min(native, 1.25)); setLevel(mode === 'fast' ? 0 : mode === 'fine' ? (touch ? 2 : 3) : touch ? 1 : gpu ? 3 : 2); ceil = 9; } return MODES[mode]; };
  E.onFoot = on => { camA = on ? F.a : ride.a; $('speed').hidden = on; };
  const pace = raw => { if (warm > 0) { warm -= raw; return; } fT += raw; fN++;        /* the first seconds of a view compile shaders: not representative */ if (fT < 1) return; const fps = fN / fT; fT = 0; fN = 0; ceilT -= 1; if (mode !== 'auto' || document.hidden) return;
    const floorLv = touch ? 0 : 1; if (fps < 46 && post.at > floorLv && (dpr <= 1.01 || fps < 32)) { setLevel(post.at - 1); return; }
    if (fps < 46 && dpr > 0.7) { ceil = dpr; ceilT = 25; setDpr(Math.max(0.7, dpr - (fps < 30 ? 0.3 : 0.15))); } else if (fps > 56 && dpr < Math.min(native, 1.5) && (dpr + 0.1 < ceil || ceilT < 0)) setDpr(Math.min(native, 1.5, dpr + 0.1)); };

  // ---- title screen ----
  const title = () => { const has = game.hasSave, G = game.G, R = game.resume; $('go').textContent = has ? 'Continuer' : 'Nouvelle partie'; $('bNew').hidden = !has; $('bNew').textContent = 'Recommencer la carrière'; { const sp = game.spare; $('bBack').hidden = !sp; if (sp) $('bBack').textContent = 'Récupérer la partie effacée (' + sp.text + ')'; }
    $('sav').textContent = has ? 'Partie de ' + R.name + ' · chapitre ' + (G.chap + 1) + ' sur ' + game.CHAPTERS.length + ' · ' + Object.keys(G.done).length + ' mission(s) réussie(s) · ' + game.phone.done() + ' % du jeu. Sauvegarde automatique : tu reprends ' + (R.mission ? 'la mission « ' + R.mission + ' » à l’étape ' + R.step : 'en balade') + (R.street ? ', ' + R.street : '') + '.' : 'Douze chapitres, soixante missions, des coups en plusieurs phases pour effacer l’ardoise du bar, dix-huit motos à personnaliser, vingt autres cachées dans les rues, et jusqu’à six potes dans les mêmes rues, missions comprises. La partie s’enregistre toute seule.'; };
  const play = () => { $('intro').hidden = true; $('hud').hidden = false; setView(last); if ((game.G.steer | 0) === 2) E.steer(2); /* the tilt sensor only answers to a tap */ game.begin(); };
  // the career from the very beginning again: asked twice on the title screen, and from the Career card in the game
  E.play = () => play();
  E.restart = () => { game.reset(); Object.assign(ride, { x: start.x, z: start.z, a: start.a, dir: start.a, v: 0, lean: 0 }); play(); };
  $('go').onclick = play; $('bNew').onclick = () => game.screens.restart();          /* (asked on a card of its own, « non » first: two quick taps on this button used to wipe the career) */ $('bBack').onclick = () => { if (game.recover()) location.reload(); };
  $('bNet').onclick = () => { audio.start(); game.netScreen(); }; $('bOpt').onclick = () => { audio.start(); game.options(); }; $('bLook').onclick = () => { audio.start(); game.studio('tenue'); };
  const show = { on: false, a: 0, rider: true }; E.show = on => { if (on === show.on) return; show.on = on; if (on) { show.a = ride.a + 2.3; show.rider = bike.rider.visible; show.head = bike.head.visible; bike.rider.visible = true; bike.head.visible = true; } else { bike.rider.visible = show.rider; bike.head.visible = show.head; } $('hud').style.visibility = on ? 'hidden' : ''; document.body.classList.toggle('showing', on); /* on the title screen the big title steps aside: the bike is what one came to look at */ warm = 3; };
  E.toTitle = () => { if (F.on) F.mount(); view = 'intro'; L.fogBase(FOG); bike.head.visible = true; $('hud').hidden = true; $('intro').hidden = false; title(); };
  addEventListener('pagehide', () => { if (net) net.leave(); });
  guardZoom(); if (touch) document.body.classList.add('touch'); if (/netlify\.app$/.test(location.hostname) || Q.has('badge')) document.body.classList.add('badge');        // the host pins a badge bottom right: the pads sit above it
  addEventListener('pointerup', () => { const a = document.activeElement; if (a && a.tagName === 'BUTTON') a.blur(); });       // a clicked button must not swallow the next Space or Enter

  // ---- what happens to the picture afterwards (engine/post.js): glow, ambient occlusion, sun shafts, reflections in the wet road, grading ----
  post = makePost({ renderer, scene, camera, sun, noise: M.wear }); setLevel(LV0);
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; fovBase = fov = camera.fov = camera.aspect < 0.7 ? 90 : camera.aspect < 1 ? 82 : 64;      /* a phone held upright sees little to the sides: the view opens up */ camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  const aim = L.aim; let blur = 0;

  let limShown = '';
  function frame(now) {
    const raw = (now - t0) / 1000 || 0.016, dt = Math.max(0, Math.min(0.05, raw)); t0 = now; if (raw < 0.5) pace(raw); const moving = view === 'ride' || view === 'chase', me = game.me;
    if (moving) ride.step(dt);
    const drv = game.driving; bike.update(game.bikePose || ride, moving && !drv ? dt : 0); bike.group.updateMatrixWorld(true);
    { const hide = F.on; if ($('speed').hidden !== hide) $('speed').hidden = hide; }
    { const z = game.shot && moving ? 1.9 : 1; if (camera.zoom !== z) { camera.zoom = z; camera.updateProjectionMatrix(); } }
    const cam = game.cam, body = game.fallen, riding = moving && !F.on, sp = riding ? Math.min(1, ride.v / 46) : 0, wob = shake + sp * sp * 0.7, jx = Math.sin(now * 0.047) * wob * 0.02, jy = Math.sin(now * 0.061 + 1) * wob * 0.016; shake = Math.max(0, shake - dt * 2.6);
    { const want = fovBase + (riding && !cam ? sp * 11 + (ride.boost > 0 ? 2.5 : 0) + (ride.air ? 3 : 0) : 0); fov += (want - fov) * Math.min(1, dt * 3.2); if (Math.abs(camera.fov - fov) > 0.04) { camera.fov = fov; camera.updateProjectionMatrix(); } blur += ((riding && view !== 'drone' ? Math.max(0, sp - 0.45) * 1.8 : 0) - blur) * Math.min(1, dt * 4); if (blur < 0.002) blur = 0; }
    if (show.on && !(game.modal && (game.modal.kind === 'studio' || game.modal.kind === 'dealer'))) { E.show(false); if (game.custom) game.custom.apply(); }      // the card was closed some other way: the camera and the player's own bike come back
    if (show.on) { show.a += dt * 0.28; const b = bike.group.position, asp = innerWidth / innerHeight, tall = asp < 1, tn = Math.tan(21 * Math.PI / 180), d = Math.max(3.5, 1.38 / (tn * asp)); camera.position.set(b.x + Math.sin(show.a) * d, b.y + 1.3 + (tall ? d * 0.06 : 0), b.z + Math.cos(show.a) * d); { const k = tall ? 0 : 0.42 * d * tn * asp; camera.lookAt(b.x + Math.cos(show.a) * k, b.y + (tall ? 0.8 - d * tn * 0.46 : 0.55), b.z - Math.sin(show.a) * k); }      /* the bike sits in the part of the screen the card leaves free */ aim(b.x, b.z); if (Math.abs(camera.fov - 42) > 0.04) { camera.fov = 42; camera.updateProjectionMatrix(); } }      // the studio: round the bike, which sits above the card
    else     if (cam) { camera.position.set(cam.pos[0], cam.pos[1], cam.pos[2]); camera.lookAt(cam.look[0], cam.look[1], cam.look[2]); aim(cam.look[0], cam.look[2]); }      // inside a shop
    else if (body && moving) {                                          // thrown off: the camera stays back and watches the slide
      const sx = Math.sin(camA), sz = Math.cos(camA), mx = (body.x + ride.x) / 2, mz = (body.z + ride.z) / 2; camera.position.lerp(eye.set(mx - sx * 6.5, 2.6, mz - sz * 6.5), Math.min(1, dt * 4)); camera.lookAt(mx, 0.6, mz); camera.rotation.z += Math.sin(now * 0.05) * 0.02 * Math.max(0, 1 - ride.down.t); aim(mx, mz);
    } else if (F.on && moving) {                                        // on foot: over the shoulder, pulled in when a wall is behind
      let d = F.a - camA; d = Math.atan2(Math.sin(d), Math.cos(d)); camA += d * Math.min(1, dt * 5); const sx = Math.sin(camA), sz = Math.cos(camA); let back = 3.4;
      for (let q = 0.6; q <= 3.4; q += 0.4) if (world.hit(F.x - sx * q, F.z - sz * q, 0.3)) { back = Math.max(0.45, q - 0.55); break; }
      camD += (back - camD) * Math.min(1, dt * 8); camera.position.set(F.x - sx * camD, 2.1 + F.y + (3.4 - camD) * 0.22 - (F.sit ? 0.35 : 0), F.z - sz * camD); camera.lookAt(F.x + sx * 1.6, 1.45 + F.y - (F.sit ? 0.3 : 0), F.z + sz * 1.6); aim(F.x + sx * 40, F.z + sz * 40);
      if (game.shot) { camA = F.a; camera.position.set(F.x, 1.64 + F.y, F.z); camera.lookAt(F.x + Math.sin(F.a) * 30, 5.2, F.z + Math.cos(F.a) * 30); }                 // through the viewfinder
    } else if (drv && moving) {                                         // at the wheel of something else: from behind, further back for a car
      let d = ride.a - camA; d = Math.atan2(Math.sin(d), Math.cos(d)); camA += d * Math.min(1, dt * 4); camY += (ride.y - camY) * Math.min(1, dt * 6); const back = (drv.two ? 4.7 : 3.4 + drv.len) + sp * 1.2, up = (drv.two ? 1.8 : 2.9) - sp * 0.2;
      camera.position.set(ride.x - Math.sin(camA) * back + Math.cos(camA) * jx, up + camY + jy, ride.z - Math.cos(camA) * back - Math.sin(camA) * jx); camera.lookAt(ride.x + Math.sin(ride.a) * (3 + sp * 4), 1.1 + camY, ride.z + Math.cos(ride.a) * (3 + sp * 4)); camera.rotation.z -= ride.lean * (drv.two ? 0.2 : 0.6); aim(ride.x + Math.sin(ride.a) * 45, ride.z + Math.cos(ride.a) * 45);
    } else if (view === 'ride') {                                       // helmet camera: the cockpit leans with the bike, the head less, and it looks into the corner
      camera.position.copy(eye.copy(bike.eye).applyMatrix4(bike.group.matrixWorld));
      // a wheelie or a stoppie: the bike tips about one of its axles, so the head goes up and back (wheelie) or forward and down (stoppie) with it: the camera follows the rider's real
      // head, not the spot where it was. Without this the bike's front end swung up into the lens in a wheelie, and in a stoppie the rider's own back and arms came over it (a black screen).
      // Blended in by the size of the tilt, so level riding keeps the plain camera.
      { const wk = Math.max(0, Math.min(1, Math.abs((ride.wh || 0) - (ride.sto || 0)) * 8)); if (wk > 0) camera.position.lerp(eye.copy(bike.eye).applyMatrix4(bike.rider.matrixWorld), wk); }
      camera.position.y += Math.sin(now * 0.021) * 0.003 * Math.min(1, ride.v / 12) + jy * 0.5;
      camera.rotation.set(-0.17 + ride.pitch + (ride.wh || 0) * 0.5 - (ride.sto || 0) * 0.75, ride.a + Math.PI - ride.lean * 0.2 + jx * 0.02, -ride.lean * 0.8); aim(ride.x + Math.sin(ride.a) * 55, ride.z + Math.cos(ride.a) * 55); camA = ride.a; camY = ride.y;
    } else if (view === 'chase') {                                      // follows behind: further back and lower as the speed climbs, looking further ahead, late in the turns and over the jumps
      let d = ride.a - camA; d = Math.atan2(Math.sin(d), Math.cos(d)); camA += d * Math.min(1, dt * (5 - sp * 1.3)); camY += ((ride.air ? (ride.yk || 0) + (ride.y - (ride.yk || 0)) * 0.45 : ride.y) - camY) * Math.min(1, dt * 5); const back = 4.5 + sp * 1.4 + (ride.wh || 0) * 0.5, ahead = 2.2 + sp * 5;
      camera.position.set(ride.x - Math.sin(camA) * back + Math.cos(camA) * jx, 1.84 - sp * 0.24 + camY + jy, ride.z - Math.cos(camA) * back - Math.sin(camA) * jx); camera.lookAt(ride.x + Math.sin(ride.a) * ahead, 1.0 + camY + (ride.y - camY) * 0.75, ride.z + Math.cos(ride.a) * ahead); camera.rotation.z -= ride.lean * 0.22;
      aim(ride.x + Math.sin(ride.a) * 45, ride.z + Math.cos(ride.a) * 45);
    } else {
      if (view === 'intro') {                       // the title: a slow turn round the player's own bike, low, the avenue behind
        orbit += dt * 0.06; const b = bike.group.position, tall = innerHeight > innerWidth; let want = tall ? 9.5 : 6.2; while (want > 2.8 && world.hit(b.x + Math.sin(orbit) * want, b.z + Math.cos(orbit) * want, 0.9)) want -= 0.5;      /* a saved game may have left the bike against a wall: the camera stays on the street side of it */
        introR += (want - introR) * Math.min(1, dt * 2.5); const R = introR; camera.position.set(b.x + Math.sin(orbit) * R, 1.25 + (tall ? 0.5 : 0), b.z + Math.cos(orbit) * R); camera.lookAt(b.x, tall ? -0.9 : 0.35, b.z); aim(b.x, b.z);
      } else { orbit += dt * 0.07; const R = 215, H = 150, cx = me.x * 0.6, cz = me.z * 0.6; camera.position.set(cx + Math.sin(orbit) * R, H, cz + Math.cos(orbit) * R); camera.lookAt(cx, 10, cz); aim(cx + Math.sin(orbit) * R * 0.25, cz + Math.cos(orbit) * R * 0.25); }
    }
    // what is near is detailed, what is far is simple or hidden (on the title screen the whole place is in view)
    if ((lodT -= dt) <= 0) { lodT = 0.2; const cp = cam ? me : camera.position, jump = Math.hypot(cp.x - lodAt.x, cp.z - lodAt.z) > 220; lodAt.x = cp.x; lodAt.z = cp.z;
      for (const l of lod) { const r = moving ? l.r || 150 : l.R || 420; l.m.visible = (l.x - cp.x) ** 2 + (l.z - cp.z) ** 2 < r * r; }
      stream.update(cp.x, cp.z, jump, jump ? 300 : undefined);             /* after a leap across town (a save taken up, a friend joined) the surroundings are built at once, not cell by cell */
      treeLod(trees, cp, moving ? (touch ? 330 : 430) : (touch ? 520 : 700), touch ? 95 : 150); distanceCull(ground.group, cp, 760); }
    else if (stream.busy) { const cp = cam ? me : camera.position; stream.update(cp.x, cp.z, false); }
    L.tick(dt); const sk = L.now;
    // ---- what the tyres, the exhaust and the rain throw up ----
    if (riding && view !== 'intro') {
      const S = ride, two = !drv || drv.two, half = drv && !drv.two ? drv.len * 0.3 : 0.76, sx = Math.sin(S.a), sz = Math.cos(S.a), bx = S.x - sx * half, bz = S.z - sz * half, wet = sk.wet, gy = S.yk || 0, velo = drv && drv.kind === 'velo';
      const hard = !S.air && S.squeal > 0.7 && S.v > 11 ? 1 : 0, mark = S.air || velo ? 0 : Math.max(S.burn > 0.15 ? 0.9 : 0, S.slide > 0.25 ? S.slide : 0, hard * 0.6);
      smokeA += dt * (S.burn > 0.15 ? 46 : S.slide > 0.3 ? S.slide * 32 : hard * 10) * (velo ? 0 : 1); while (smokeA >= 1) { smokeA--; fx.emit(wet > 0.4 ? 'spray' : 'smoke', bx + (Math.random() - 0.5) * 0.4, gy + 0.12, bz + (Math.random() - 0.5) * 0.4, -sx * 1.6 + (Math.random() - 0.5), 0.5, -sz * 1.6 + (Math.random() - 0.5)); }
      if (two) fx.skid('r', bx, gy, bz, 0.15, mark); else { const cx = Math.cos(S.a) * 0.72, cz = -Math.sin(S.a) * 0.72; fx.skid('rl', bx - cx, gy, bz - cz, 0.2, mark); fx.skid('rr', bx + cx, gy, bz + cz, 0.2, mark); }
      if (wet > 0.3 && S.v > 7 && !S.air) { sprayA += dt * S.v * 0.8 * wet; while (sprayA >= 1) { sprayA--; fx.emit('spray', bx + (Math.random() - 0.5) * (two ? 0.2 : 1.4), gy + 0.1, bz, -sx * S.v * 0.12 + (Math.random() - 0.5), 1.4 + Math.random(), -sz * S.v * 0.12 + (Math.random() - 0.5)); } }
      if (S.scrape > 2.5 || (S.down && S.scrape > 1.5)) { sparkA += dt * Math.min(40, S.scrape * 4); while (sparkA >= 1) { sparkA--; fx.emit('spark', S.x + (Math.random() - 0.5) * 0.6, gy + 0.15 + Math.random() * 0.3, S.z + (Math.random() - 0.5) * 0.6, -sx * S.scrape * 0.3 + (Math.random() - 0.5) * 4, 1 + Math.random() * 3, -sz * S.scrape * 0.3 + (Math.random() - 0.5) * 4); } }
      if (!velo && !S.down) { puffA += dt * (1.5 + S.in.thr * 9 + (game.smoke || 0) * 14); while (puffA >= 1) { puffA--; const dmg = (game.smoke || 0) > Math.random(); fx.emit(dmg ? 'dark' : 'puff', bx - Math.cos(S.a) * 0.2 + sx * (dmg ? 0.8 : -0.25), gy + (dmg ? 0.7 : 0.42), bz + Math.sin(S.a) * 0.2 + sz * (dmg ? 0.8 : -0.25), -sx * (1 + S.in.thr * 2), 0.3, -sz * (1 + S.in.thr * 2)); } }
    }
    // ---- at night: the headlamp, and a pool of light in front of every vehicle around ----
    { const n = Math.max(0, sk.night - 0.25) / 0.75, on = n > 0.05 && riding && !ride.down; beam.intensity = on ? n * 420 : 0;
      if (on) { const sx = Math.sin(ride.a), sz = Math.cos(ride.a); beam.position.set(ride.x + sx * 0.9, 0.95 + ride.y, ride.z + sz * 0.9); beam.target.position.set(ride.x + sx * 24, 0.2, ride.z + sz * 24); beam.target.updateMatrixWorld(); fx.pool(ride.x + sx * 8.5, ride.z + sz * 8.5, ride.a, 15, 6, 1, 0.94, 0.8, 0.3 * n, 0.05 + (ride.yk || 0)); }
      if (n > 0.05 && view !== 'intro') { let c = 0; for (const v of traffic.veh) { if (!v.on || v.velo || c > 30) continue; const dx = v.x - me.x, dz = v.z - me.z; if (dx * dx + dz * dz > 110 * 110) continue; c++; const sx = Math.sin(v.a), sz = Math.cos(v.a), h = v.len / 2; fx.pool(v.x + sx * (h + 4.2), v.z + sz * (h + 4.2), v.a, 10, v.moto ? 3 : 4.6, 1, 0.93, 0.78, 0.2 * n); fx.pool(v.x - sx * (h + 1.2), v.z - sz * (h + 1.2), v.a, 3.2, v.moto ? 1.6 : 2.6, 1, 0.08, 0.04, 0.16 * n); } } }
    fx.update(dt, 0);
    if (!$('hud').hidden) {
      const k = String(Math.round(ride.v * 3.6)); if ($('kmh').textContent !== k) $('kmh').textContent = k;
      { const sp = game.X.spots, A = sp && sp.ahead, tag = A ? 'RADAR ' + Math.max(10, Math.round(A.d / 10) * 10) + ' m' : game.G.lim ? 'LIM 50' : '', cls = A ? (ride.v > sp.FAST && !ride.limit ? 'hot' : 'on') : ''; if (limShown !== tag + cls) { limShown = tag + cls; const e = $('lim'); e.hidden = !tag; e.textContent = tag; e.className = cls; } }
      { const g = ride.down ? '–' : ride.rev ? 'R' : ride.v < 0.3 && !ride.in.thr ? 'N' : String(ride.gear + 1), r = Math.round(Math.min(1, ride.eng === undefined ? ride.rpm : ride.eng) * 25) * 4; if ($('gear').textContent !== g) $('gear').textContent = g; if (r !== rpmShown) { rpmShown = r; $('rpmB').style.width = r + '%'; $('rpmB').className = r > 88 ? 'red' : r > 70 ? 'hot' : ''; } }
      const n = world.street(me.x, me.z) || (world.kerb(me.x, me.z) ? 'Sur le trottoir' : ''); if (n && n !== shown) { shown = n; $('stN').textContent = n; }
    }
    if (moving) { focus.x = me.x; focus.z = me.z; focus.fx = Math.sin(me.a); focus.fz = Math.cos(me.a); } else { focus.x = view === 'intro' ? 0 : me.x * 0.6; focus.z = view === 'intro' ? 0 : me.z * 0.6; focus.fx = focus.fz = 0; }
    ride.parked = F.on; traffic.update(dt, focus, view === 'intro' ? null : ride, F.on && !F.inside ? F : null); game.tick(dt, view);
    // sound: how busy the street is around the listener, a few times per second
    if ((sndT -= dt) <= 0) { sndT = 0.15; let t = 0, c = 0; for (const v of traffic.veh) if (v.on) { const d = Math.hypot(v.x - me.x, v.z - me.z); if (d < 80) t += Math.min(1, 0.25 + v.v / 12) / (1 + (d / 13) ** 2); } for (const p of traffic.peds) if (p.on && Math.hypot(p.x - me.x, p.z - me.z) < 22) c++; snd.traffic = Math.min(1, t * 0.55); snd.crowd = Math.min(1, c / 7 + (F.sit ? 0.5 : 0)); const pa = game.roam.patrol, M = game.M; snd.siren = pa ? Math.hypot(pa.e.x - me.x, pa.e.z - me.z) : M && M.st.chase && M.npc ? Math.hypot(M.npc.x - me.x, M.npc.z - me.z) : -1; }
    audio.frame({ dt, kind: drv ? drv.kind : 'bike', rpm: ride.eng === undefined ? ride.rpm : ride.eng, flare: ride.flare || 0, gear: ride.gear, rain: sk.wet, burn: ride.burn > 0.1 ? 1 : 0, v: ride.v, thr: ride.lock || ride.down ? 0 : ride.in.thr, riding: !F.on && view !== 'intro' && !ride.down, far: view === 'intro' ? 400 : drv ? 0 : Math.hypot(F.x - ride.x, F.z - ride.z), squeal: ride.squeal, scrape: ride.scrape, x: me.x, z: me.z, traffic: view === 'intro' ? 0.3 : snd.traffic, crowd: snd.crowd, inside: !!game.roam.inside, siren: snd.siren });
    post.update(sk, blur); post.render();
  }
  window.__cp2 = { extras, M, game, nav, traffic, audio, net, stream, setDay, fx, hours: E.sky, skyline, beam, L, post, get level() { return post.at; }, setLevel, get day() { return L.day; }, get dpr() { return dpr; }, bike, T: { Raycaster: THREE.Raycaster, Frustum: THREE.Frustum, Matrix4: THREE.Matrix4, RenderTarget: THREE.RenderTarget, UnsignedByteType: THREE.UnsignedByteType }, ride, world, renderer, scene, camera, frame, gpu, setView, D, light, sky, glow: post.glow, pipe: post.pipe, get view() { return view; }, set orbit(v) { orbit = v; } };
  { const s0 = L.now; applySky(hourOf('night', 1), false); frame(performance.now()); applySky(s0, false); fx.rain(0); lap('night and rain warmed'); }          // what the first dusk and the first shower need (lamps, stars, rain) is compiled now, not in the middle of a ride
  title(); frame(performance.now()); lap('first frame'); progress(1); $('load').classList.add('out'); setTimeout(() => { $('load').hidden = true; }, 720); $('intro').hidden = false; if (net && E.salon) { net.join(E.salon); game.G.room = net.code; }
  if (Q.has('ride')) $('go').click();
  renderer.setAnimationLoop(frame);
}
boot().catch(e => { console.error(e); say('Le moteur n’a pas pu démarrer : ' + (e && e.message || e)); });
