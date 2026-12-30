// Casse-Pipe Paris: boot and main loop. WebGPU renderer (automatic WebGL 2 fallback), real streets from OpenStreetMap.
// This file assembles the engine (src/engine), starts the game layer (src/game) and runs the frame loop; see docs/ARCHITECTURE.md.
import * as THREE from 'three/webgpu';
import { uv, vec3, uniform, uniformArray, texture } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as T from './engine/tex.js';
import { buildTrees, leafMaterial, barkMaterial } from './engine/trees.js';
import { pointIndex } from './engine/geo.js';
import { groundIndex, walls } from './engine/ground.js';
import { buildFurniture } from './engine/furniture.js';
import { arrayTexture, groundMaterial, meshOf, townMaterials } from './engine/uber.js';
import { loadPeople, peopleData } from './engine/people.js';
import { bodies } from './engine/human.js';
import { marksMaterial, plaques, shopMaterial, waterMaterial } from './engine/frontmat.js';
import { makeTown, makeWorkers, distanceCull } from './engine/town.js';
import { buildArc, arcSolids } from './engine/arc.js';
import { makeWorld, makeRide, bindInput } from './engine/ride.js';
import { buildBike } from './engine/bike.js';
import { makeCrash } from './engine/crash.js';
import { makeTraffic } from './engine/traffic.js';
import { makeNav } from './engine/nav.js';
import { makeGame } from './game/game.js';
import { makeAudio } from './audio/audio.js';
import { makeNet } from './net/net.js';
import { makeFx } from './engine/fx.js';
import { buildSkyline, towerSolids } from './engine/skyline.js';
import { guardZoom } from './core/zoom.js';
import { bytes as mapBytes, unpack } from './core/pack.js';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import { makeLight, hourOf, DAYS } from './engine/light.js';
import { makePost } from './engine/post.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window, lite = touch || Q.get('q') === 'fast';        // lite: smaller pictures and shadow maps
const say = t => { $('loadT').textContent = t; }, progress = v => { $('loadB').style.transform = 'scaleX(' + Math.max(0.02, Math.min(1, v)) + ')'; }, tick = () => new Promise(r => setTimeout(r, 0)), T0 = performance.now(), lap = n => { if (Q.has('t')) console.log('[t] ' + n + ' ' + Math.round(performance.now() - T0) + ' ms'); };
async function boot() {
  /* Everything the game needs is asked for at once. Two workers do the long work while the renderer starts (src/worker.js): one paints the
     pictures, the other reads the map and builds the town. The page itself only assembles. */
  const quiet = q => { q.catch(() => {}); return q; }, TL = new THREE.TextureLoader(), pics = {}, base = new URL('.', location.href).href;
  let failed = null; const WK = makeWorkers('worker.js', base, m => { failed = m; }); const need = WK.need;
  WK.post(0, { t: 'paint', lite }); WK.post(1, { t: 'map', lite });
  const bodiesP = quiet(peopleData()), mapP = quiet(mapBytes('paris.bin', q => progress(q * 0.35), async u => gunzipSync(u)).then(U => { for (const i of [0, 1]) { const c = U.slice(); WK.post(i, { t: 'bytes', bytes: c }, [c.buffer]); } return unpack(U); })), propsP = quiet(new GLTFLoader().loadAsync('props.glb')); for (const n of ['leaves', 'bark_n']) pics[n] = quiet(TL.loadAsync('tex/' + n + '.webp'));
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

  // ---- the few materials everything is drawn with (engine/uber.js) ----
  /* what shines, and how much by day and by night: 1 headlamps, 2 tail lamps, 3 indicators, 4 blue lights, 5 street lamps, 6 lit pictures (posters, kiosks), 7, 8, 10 and 11, 12, 13 the traffic lights (red, green, amber of the two directions), 9 globes */
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), glowV = [V3(0, 0, 0), V3(1.7, 1.65, 1.5), V3(1.35, 0.08, 0.05), V3(1.7, 0.75, 0.05), V3(0.2, 0.5, 3.2), V3(1, 1, 1), V3(0.1, 0.1, 0.1), V3(9, 0.5, 0.3), V3(0.3, 7, 2.2), V3(0.3, 0.28, 0.2), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0)], glow = uniformArray(glowV, 'vec3'), shine = uniform(1.2), uNight = uniform(0), uWet = uniform(0), uEye = uniform(new THREE.Vector3());
  glowing.push((k, n, wet) => { glowV[1].set(1.7 + n * 6, 1.65 + n * 5.6, 1.5 + n * 4.4); glowV[2].set(1.35 + n * 4.5, 0.08 + n * 0.2, 0.05 + n * 0.1); shine.value = 1.1 + n * 7; glowV[5].set(1.2 + k * 2.6, 1 + k * 2.1, 0.7 + k * 1.3); glowV[6].setScalar(0.12 + n * 0.5); glowV[9].set(0.25 + n * 5, 0.22 + n * 4.4, 0.17 + n * 3.4); uNight.value = Math.max(0, n - 0.3) * 2.1; uWet.value = wet; });
  say('Tracé des rues…'); await tick(); const D = await mapP; lap('map'); progress(0.4);
  const G = groundIndex(D), aniso = Math.min(8, renderer.getMaxAnisotropy ? renderer.getMaxAnisotropy() : 4), arr = (o, n) => ({ a: arrayTexture(o.A, o.w, o.h, o.n, true, aniso, true), b: arrayTexture(o.B, o.wb || o.w, o.wb || o.h, o.n, false, 4, true), n: o.n });
  const solid = arcSolids().concat(walls(D), G.waters, towerSolids(D)), world = makeWorld(D, solid, G.blocks, G.segs); lap('world');       // what stops the wheels: every wall, the river, the Arc and the feet of the tower
  say('Peinture des façades…'); const M = {}; { const m = await need('town'), g = await need('ground'), detail = new THREE.DataTexture(g.detail.A, g.detail.w, g.detail.h, THREE.RGBAFormat); Object.assign(detail, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, needsUpdate: true });
    Object.assign(M, townMaterials({ ...arr(m.town), detail, eye: uEye, a2c: !lite }, uNight)); M.ground = groundMaterial(arr(g.ground), T.texRoadWear(lite ? 512 : 1024), uWet); M.sheet = M.ground.clone(); Object.assign(M.sheet, { polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 }); }
  M.shop = shopMaterial(uNight); M.water = waterMaterial(L, uNight); M.marks = marksMaterial(); const names = plaques(M); L.city(await need('light')); lap('materials'); progress(0.55);
  // ---- the town ----
  const plates = list => { const B = new THREE.BufferGeometry(), P = [], N = [], U = [], I = []; for (const [n, a, b, nn, left] of list) { const [u, v] = names.plate(n), k = P.length / 3, l = left ? u : u + names.w, r = left ? u + names.w : u; P.push(a[0], a[1] - 0.17, a[2], b[0], b[1] - 0.17, b[2], b[0], b[1] + 0.17, b[2], a[0], a[1] + 0.17, a[2]); U.push(l, v, r, v, r, v + names.h, l, v + names.h); for (let i = 0; i < 4; i++) N.push(...nn); I.push(...((b[0] - a[0]) * nn[2] - (b[2] - a[2]) * nn[0] > 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2])); } B.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); B.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); B.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); B.setIndex(I); const m = new THREE.Mesh(B, M.plaque); m.receiveShadow = true; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; return m; };
  let furniture = null, furnish = true, castT = 0; const town = makeTown(scene, WK, M, { near: touch ? 180 : 240, far: touch ? 260 : 330, see: touch ? 820 : 1050, hero: touch ? 30 : 62, plates, spots: (k, l) => { if (furniture) furniture.set(k, l); furnish = true; }, changed: () => { L.stale = true; } });
  const floor = []; { const m = await need('laid'), add = (o, mat) => { const q = meshOf(o, mat, false); if (q) { q.receiveShadow = true; scene.add(q); } return q; }; add(m.sheet, M.sheet); for (const t of m.tiles) { const a = add(t.g, M.ground), b = add(t.w, M.water); if (a) floor.push(a); if (b) floor.push(b); } } lap('ground');
  { const st = T.texStone(), arc = new THREE.MeshStandardNodeMaterial({ map: st.map, normalMap: st.normalMap, roughnessMap: st.roughnessMap, metalness: 0, roughness: 1, vertexColors: true, normalScale: new THREE.Vector2(0.5, 0.5) }); arc.emissiveNode = texture(st.map, uv()).rgb.mul(vec3(1, 0.78, 0.5)).mul(uNight.mul(0.2)); const g = buildArc(arc); g.traverse(o => { if (o.isMesh) { o.layers.enable(1); o.userData.still = true; } o.matrixAutoUpdate = false; }); g.updateMatrixWorld(true); scene.add(g); }       // the Arc is floodlit at night
  say('Plantation des platanes…'); progress(0.68); await tick(); let leaves = null, barkN = null; try { leaves = await pics.leaves; leaves.colorSpace = THREE.SRGBColorSpace; leaves.anisotropy = 4; } catch (e) { leaves = T.texLeaves().map; } try { barkN = await pics.bark_n; barkN.wrapS = barkN.wrapT = THREE.RepeatWrapping; } catch (e) { /* smooth bark */ }
  M.leaves = leafMaterial(leaves, L); M.bark = barkMaterial(T.texBark().map, barkN); const trees = buildTrees(D, M, touch); scene.add(trees.group); lap('trees');
  const X0 = await need('extras'), gl = await propsP.catch(e => { console.warn('street props not loaded', e); return null; }); { const all = []; for (const k in X0.lists) for (const q of X0.lists[k]) all.push([q[0], q[1], k]); for (const b of X0.blocks) { const s = world.block(b), x = (b[0][0] + b[2][0]) / 2, z = (b[0][1] + b[2][1]) / 2, q = all.find(q => Math.abs(q[0] - x) < 0.4 && Math.abs(q[1] - z) < 0.4); if (q && /shelter|velos|kiosk/.test(q[2])) s.prop = { k: q[2], x: q[0], z: q[1] }; } } for (const o of X0.marks) { const q = meshOf(o, M.marks, false); if (q) { q.renderOrder = 1; scene.add(q); floor.push(q); q.userData.near = 230; } }
  furniture = buildFurniture(scene, D, G.segs, gl, leaves, X0.lists, glow, { touch, lite }); const extras = X0; lap('furniture');
  const fx = makeFx(scene, camera, { touch }), skyline = buildSkyline(scene, D), beam = new THREE.SpotLight(0xfff0d8, 0, 70, 0.52, 0.7, 1.6); beam.castShadow = false; scene.add(beam, beam.target); const lodAt = { x: 1e9, z: 1e9 }; let lodT = 0;
  glowing.push((k, night, wet, o) => { fx.night(Math.max(0, night - 0.25) / 0.75); fx.rain(wet); skyline.setTone(o.fog, night, sun); }); applySky(L.now, false); lap('fx, skyline');

  // ---- the ride ----
  const H = await bodiesP, PS = lite ? 512 : 1024, faces = arrayTexture(new Uint8Array(PS * PS * 4 * H.length).fill(127), PS, PS, H.length, true, 4); bodies(H, faces);          // the people: ten passers-by and two riders
  const ce = D.r.filter(r => /Champs/.test(r.n)); let start = { x: 190, z: 95, a: 0 }; const trunks = pointIndex(D.t.filter((_, i) => i % 3 < 2).concat(D.l), 2);
  if (ce.length) { let best = null; for (const r of ce) for (let i = 0; i < r.p.length; i += 2) { const d = Math.abs(Math.hypot(r.p[i], r.p[i + 1]) - 235); if (!best || d < best.d) best = { d, x: r.p[i], z: r.p[i + 1] }; } const l = Math.hypot(best.x, best.z), ux = -best.x / l, uz = -best.z / l; start = { x: best.x - uz * 4.6, z: best.z + ux * 4.6, a: Math.atan2(ux, uz) }; }
  lap('start');
  let crash = null; const ride = makeRide(world, start), bike = buildBike(); scene.add(bike.group);
  say('Mise en route de la circulation…'); progress(0.78); await tick();
  const crowd = { c: null }, cars = await need('cars'), traffic = makeTraffic(D, world, scene, G.segs, { touch, lite, camera, crowd, glow, shine, skins: arr(cars.cars), peds: touch ? 30 : 56 }), focus = { x: 0, z: 0, fx: 0, fz: 0 }; crash = world.crash = makeCrash({ world, traffic, furniture, trees: D.t, touch }); world.dyn = crash.probe; lap('traffic');
  loadPeople(scene, H, { size: PS, pics: faces, near: touch ? 9 : 20, layer: 2, bright: !touch }).then(c => { crowd.c = c; lap('people'); }, e => console.warn('people not loaded', e));
  const nav = makeNav(D, world, G.rOut); lap('nav'); const audio = makeAudio(), canNet = Q.has('peer') || Q.has('salon') || (self === top && !/claude|anthropic/.test(location.hostname)), net = canNet ? makeNet(Q.get('peer') === 'local' ? { relays: ['ws://127.0.0.1:9001', 'ws://127.0.0.1:9002'] } : {}) : null;
  let shake = 0;
  crash.ride = ride; const E = { D, world, ride, crash, traffic, nav, scene, camera, bike, $, audio, net, touch, fx, roof: L.roof,
    // sky.set('night', true, 0.8): the hour (glides there when the second argument is true) and the rain (0..1)
    sky: { set: setDay, get hour() { return L.day; }, get rain() { return L.now.rain; }, get wet() { return L.now.wet; }, get night() { return L.now.night; }, hours: Object.keys(DAYS) }, kick: n => { shake = Math.min(1.6, shake + n); }, oldMic: Q.has('oldmic'), salon: (Q.get('salon') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) }, game = makeGame(E), F = game.foot; lap('game');
  audio.listen(game.bus);
  say('Construction des immeubles…'); progress(0.86); await tick(); trees.update(ride, touch ? 60 : 85, touch ? 260 : 420); await town.settle(ride.x, ride.z, 160); lap('buildings around the player');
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
  const MODES = { auto: 'Qualité : auto', fine: 'Qualité : fine', fast: 'Qualité : rapide' }; let fT = 0, fN = 0, ceil = 9, rpmShown = -1, post = null;
  /* The effects come in four levels (engine/post.js). On « auto » the game starts low and earns the rest: every few seconds of steady pictures it
     takes one step up (finer picture, then one more effect); as soon as they come too slowly it goes down, and does not try that step again
     before the next session. What the machine bore last time is remembered. `slim`: how far the small things are drawn. */
  const TOP = touch ? 2 : 3, BEST = touch ? Math.min(native, 2) : Math.min(native, 1.5), kept = (() => { try { return JSON.parse(localStorage.getItem('cp2q') || 'null'); } catch (e) { return null; } })(), keep = () => { try { localStorage.setItem('cp2q', JSON.stringify({ lv: post.at, dpr, w: innerWidth })); } catch (e) { /* private window */ } };
  const START = { fine: touch ? 2 : 3, fast: 0, auto: kept && kept.lv >= 0 ? Math.min(TOP, kept.lv) : 1 }, LV0 = Q.has('lv') ? +Q.get('lv') : START[mode], setLevel = n => { post.level(Math.max(0, Math.min(3, n))); L.fine(n > 0); warm = Math.max(warm, 1.5); }; if (mode === 'auto') setDpr(kept && kept.w === innerWidth && kept.dpr > 0.5 ? Math.min(native, kept.dpr) : Math.min(native, touch ? 1.35 : 1.2));
  let good = 0, lvCap = TOP, slim = 1;
  E.quality = next => { if (next) { mode = mode === 'auto' ? 'fine' : mode === 'fine' ? 'fast' : 'auto'; setDpr(mode === 'fine' ? BEST : mode === 'fast' ? Math.min(native, 0.85) : Math.min(native, 1.2)); slim = mode === 'fast' ? 0.7 : 1; setLevel(mode === 'auto' ? 1 : START[mode]); ceil = 9; lvCap = TOP; good = 0; } return MODES[mode]; };
  E.onFoot = on => { camA = on ? F.a : ride.a; $('speed').hidden = on; };
  const pace = raw => { if (warm > 0) { warm -= raw; return; } fT += raw; fN++;        /* the first seconds of a view compile shaders: not representative */ if (fT < 1) return; const fps = fN / fT; fT = 0; fN = 0; if (mode !== 'auto' || document.hidden || Q.has('lv')) return;
    if (fps < 50) { good = 0; const bad = fps < 34; if (dpr > 1.01) { ceil = dpr; setDpr(Math.max(1, dpr - (bad ? 0.4 : 0.2))); } else if (post.at > 0) { lvCap = post.at - 1; setLevel(lvCap); } else if (slim > 0.6) { slim = 0.6; furnish = true; } else if (dpr > 0.7) { ceil = dpr; setDpr(Math.max(0.7, dpr - (bad ? 0.2 : 0.1))); } keep(); return; }
    if (fps < 57) { good = 0; return; } if (++good < 4) return; good = 0;
    if (slim < 1) { slim = 1; furnish = true; } else if (dpr < Math.min(1, native)) setDpr(Math.min(1, native, dpr + 0.1)); else if (post.at < Math.min(lvCap, 2)) setLevel(post.at + 1); else if (dpr + 0.1 < Math.min(BEST + 0.01, ceil)) setDpr(Math.min(BEST, dpr + 0.1)); else if (post.at < lvCap && view !== 'intro') setLevel(post.at + 1); else return; keep(); };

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

  let limShown = '', camWas = false;
  function frame(now) {
    const raw = (now - t0) / 1000 || 0.016, dt = Math.max(0, Math.min(0.05, raw)) * game.slow(Math.min(0.05, raw)); t0 = now; if (raw < 0.5) pace(raw); const moving = view === 'ride' || view === 'chase', me = game.me;
    if (moving) ride.step(dt);
    const drv = game.driving; bike.update(game.bikePose || ride, moving && !drv ? dt : 0); bike.group.updateMatrixWorld(true);
    { const hide = F.on; if ($('speed').hidden !== hide) $('speed').hidden = hide; }
    { const z = game.shot && moving ? 1.9 : 1; if (camera.zoom !== z) { camera.zoom = z; camera.updateProjectionMatrix(); } }
    const cam = game.cam, body = game.fallen, riding = moving && !F.on, sp = riding ? Math.min(1, ride.v / 46) : 0, wob = shake + sp * sp * 0.7, jx = Math.sin(now * 0.047) * wob * 0.02, jy = Math.sin(now * 0.061 + 1) * wob * 0.016; shake = Math.max(0, shake - dt * 2.6);
    { const want = cam && cam.fov ? cam.fov * (camera.aspect < 0.8 ? 1.5 : 1) : fovBase + (riding && !cam ? sp * 11 + (ride.boost > 0 ? 2.5 : 0) + (ride.air ? 3 : 0) : 0); if (cam && cam.cut || (camWas && !cam)) fov = want; camWas = !!cam; fov += (want - fov) * Math.min(1, dt * 3.2); if (Math.abs(camera.fov - fov) > 0.04) { camera.fov = fov; camera.updateProjectionMatrix(); } blur += ((riding && view !== 'drone' ? Math.max(0, sp - 0.45) * 1.8 : 0) - blur) * Math.min(1, dt * 4); if (blur < 0.002) blur = 0; }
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
    if ((lodT -= dt) <= 0) { lodT = 0.2; const cp = cam ? me : camera.position, mv = Math.hypot(cp.x - lodAt.x, cp.z - lodAt.z); const high = Math.max(0, Math.min(1, (camera.position.y - 24) / 60)); town.update(cp.x, cp.z, 1 + high * (touch ? 0.2 : 0.5)); distanceCull(floor, cp, (moving ? 520 : 900) + high * 1100);
      if (mv > 11 || lodT === 0.2 && furnish) { furnish = false; lodAt.x = cp.x; lodAt.z = cp.z; const far = (moving ? 1 : 1.5) * slim * (1 + high * 0.9); furniture.update(cp, far); trees.update(cp, touch ? 60 : 85, (touch ? 260 : 420) * far); L.stale = true; } }
    if ((castT -= dt) <= 0) { castT = 1; scene.traverse(o => { if (o.isMesh && o.castShadow && !o.userData.still) o.layers.enable(2); }); }          // whatever the game puts in the street casts its shadow with the things that move
    town.tick(); uEye.value.copy(camera.position); { const t = now % 560, on = t < 140 || (t > 280 && t < 420); glowV[4].set(on ? 0.25 : 0.03, on ? 0.7 : 0.08, on ? 4 : 0.5); }      // blue lights
    for (const [ph, r, g, o] of [[0, 7, 8, 10], [1, 11, 12, 13]]) { const s = traffic.light(ph); glowV[r].set(s === 2 ? 9 : 0.12, s === 2 ? 0.5 : 0.01, s === 2 ? 0.3 : 0.01); glowV[g].set(0.01, s === 0 ? 7 : 0.12, s === 0 ? 2.2 : 0.05); glowV[o].set(s === 1 ? 8 : 0.12, s === 1 ? 3.4 : 0.06, 0.02); }
    L.tick(dt); L.eye(cam ? me.x : camera.position.x, cam ? me.z : camera.position.z, camera.position.y, dt); const sk = L.now;
    // ---- what the tyres, the exhaust and the rain throw up ----
    if (riding && view !== 'intro') {
      const S = ride, two = !drv || drv.two, half = drv && !drv.two ? drv.len * 0.3 : 0.76, sx = Math.sin(S.a), sz = Math.cos(S.a), bx = S.x - sx * half, bz = S.z - sz * half, wet = sk.wet, gy = S.yk || 0, velo = drv && drv.kind === 'velo';
      const hard = !S.air && S.squeal > 0.7 && S.v > 11 ? 1 : 0, mark = S.air || velo ? 0 : Math.max(S.burn > 0.15 ? 0.9 : 0, S.slide > 0.25 ? S.slide : 0, hard * 0.6);
      smokeA += dt * (S.burn > 0.15 ? 46 : S.slide > 0.3 ? S.slide * 32 : hard * 10) * (velo ? 0 : 1); while (smokeA >= 1) { smokeA--; fx.emit(wet > 0.4 ? 'spray' : 'smoke', bx + (Math.random() - 0.5) * 0.4, gy + 0.12, bz + (Math.random() - 0.5) * 0.4, -sx * 1.6 + (Math.random() - 0.5), 0.5, -sz * 1.6 + (Math.random() - 0.5)); }
      if (two) fx.skid('r', bx, gy, bz, 0.15, mark); else { const cx = Math.cos(S.a) * 0.72, cz = -Math.sin(S.a) * 0.72; fx.skid('rl', bx - cx, gy, bz - cz, 0.2, mark); fx.skid('rr', bx + cx, gy, bz + cz, 0.2, mark); }
      if (wet > 0.3 && S.v > 7 && !S.air) { sprayA += dt * S.v * 0.8 * wet; while (sprayA >= 1) { sprayA--; fx.emit('spray', bx + (Math.random() - 0.5) * (two ? 0.2 : 1.4), gy + 0.1, bz, -sx * S.v * 0.12 + (Math.random() - 0.5), 1.4 + Math.random(), -sz * S.v * 0.12 + (Math.random() - 0.5)); } }
      if (S.nosOn) for (const q of [-0.45, 0.45]) fx.emit('fire', S.x - sx * drv.len * 0.52 + Math.cos(S.a) * q, gy + 0.32, S.z - sz * drv.len * 0.52 - Math.sin(S.a) * q, -sx * 5, 0.2, -sz * 5, 0.34);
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
    ride.parked = F.on; traffic.update(dt, focus, view === 'intro' ? null : ride, F.on && !F.inside ? F : null); crash.wet = sk.wet; crash.step(dt, focus); if (crash.dirty) { crash.dirty = false; L.stale = true; } game.tick(dt, view);
    // sound: how busy the street is around the listener, a few times per second
    if ((sndT -= dt) <= 0) { sndT = 0.15; let t = 0, c = 0; for (const v of traffic.veh) if (v.on) { const d = Math.hypot(v.x - me.x, v.z - me.z); if (d < 80) t += Math.min(1, 0.25 + v.v / 12) / (1 + (d / 13) ** 2); } for (const p of traffic.peds) if (p.on && Math.hypot(p.x - me.x, p.z - me.z) < 22) c++; snd.traffic = Math.min(1, t * 0.55); snd.crowd = Math.min(1, c / 7 + (F.sit ? 0.5 : 0)); const pa = game.roam.patrol, M = game.M; snd.siren = game.law.on ? game.law.actors.reduce((m, e) => Math.min(m, Math.hypot(e.x - me.x, e.z - me.z)), 150) : pa ? Math.hypot(pa.e.x - me.x, pa.e.z - me.z) : M && M.st.chase && M.npc ? Math.hypot(M.npc.x - me.x, M.npc.z - me.z) : -1; }
    audio.frame({ dt, kind: drv ? drv.kind : 'bike', rpm: ride.eng === undefined ? ride.rpm : ride.eng, flare: ride.flare || 0, gear: ride.gear, rain: sk.wet, burn: ride.burn > 0.1 ? 1 : 0, v: ride.v, thr: ride.lock || ride.down ? 0 : ride.in.thr, riding: !F.on && view !== 'intro' && !ride.down, far: view === 'intro' ? 400 : drv ? 0 : Math.hypot(F.x - ride.x, F.z - ride.z), squeal: ride.squeal, scrape: ride.scrape, x: me.x, z: me.z, traffic: view === 'intro' ? 0.3 : snd.traffic, crowd: snd.crowd, inside: !!game.roam.inside, siren: snd.siren });
    post.update(sk, blur); post.render();
  }
  window.__cp2 = { crash, extras, M, game, nav, traffic, crowd, audio, net, town, stream: town, trees, furniture, setDay, fx, hours: E.sky, skyline, beam, L, post, get level() { return post.at; }, setLevel, get day() { return L.day; }, get dpr() { return dpr; }, bike, T: { Raycaster: THREE.Raycaster, Frustum: THREE.Frustum, Matrix4: THREE.Matrix4, RenderTarget: THREE.RenderTarget, UnsignedByteType: THREE.UnsignedByteType }, ride, world, renderer, scene, camera, frame, gpu, setView, D, light, sky, glow: post.glow, pipe: post.pipe, get view() { return view; }, set orbit(v) { orbit = v; } };
  { const s0 = L.now; applySky(hourOf('night', 1), false); frame(performance.now()); applySky(s0, false); fx.rain(0); lap('night and rain warmed'); }          // what the first dusk and the first shower need (lamps, stars, rain) is compiled now, not in the middle of a ride
  title(); frame(performance.now()); lap('first frame'); progress(1); $('load').classList.add('out'); setTimeout(() => { $('load').hidden = true; }, 720); $('intro').hidden = false; if (net && E.salon) { net.join(E.salon); game.G.room = net.code; }
  if (Q.has('ride')) $('go').click();
  renderer.setAnimationLoop(frame);
}
boot().catch(e => { console.error(e); say('Le moteur n’a pas pu démarrer : ' + (e && e.message || e)); });
