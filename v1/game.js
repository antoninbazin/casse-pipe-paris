(function(){
'use strict';
// ---- 01-util.js ----
if (typeof THREE === 'undefined') { const e = document.getElementById('err'); e.hidden = false; e.textContent = "Le moteur 3D n'a pas pu se charger. Vérifie ta connexion puis recharge la page."; throw new Error('three.js missing'); }
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const $ = id => document.getElementById(id);
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function angDiff(a, b) { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
const store = {
  get(k, d) { try { const v = localStorage.getItem('cp_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('cp_' + k, JSON.stringify(v)); } catch (e) { /* storage may be unavailable */ } }
};
function fmtDist(m) { return m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m / 10) * 10 + ' m'; }
function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// ---- 02-map.js ----
// ===== Map: a compressed Paris on a grid. x = east, z = south, metres. =====
const NX = 16, NZ = 14, JR = 6, IH = 6, SW = 3.2;
const DXS = [150, 120, 135, 110, 125, 140, 115, 120, 130, 110, 125, 135, 115, 120, 150];
const DZS = [140, 115, 125, 110, 120, 105, 150, 105, 120, 115, 125, 110, 140];
const GK = 1.3, X = [-950 * GK], Z = [-790 * GK];
for (const d of DXS) X.push(Math.round(X[X.length - 1] + d * GK));
for (const d of DZS) Z.push(Math.round(Z[Z.length - 1] + d * GK));
const VB = new Set([3, 6, 9, 12]), HB = new Set([3, 10]);
const XW = X.map((_, i) => (i === 0 || i === NX - 1) ? 11.5 : VB.has(i) ? 9.5 : 5.5);
const ZW = Z.map((_, j) => (j === 0 || j === NZ - 1) ? 11.5 : (j === JR || j === JR + 1) ? 7.5 : HB.has(j) ? 9.5 : 5.5);
const BRIDGES = new Set([0, 3, 5, 6, 8, 9, 11, 12, 15]);
const VNAME = ['Périphérique Ouest', 'Rue de Passy', 'Rue de Longchamp', 'Av. Marceau', 'Rue de Rome', 'Rue Royale', 'Bd Saint-Michel', 'Rue Saint-Jacques', 'Rue Saint-Denis', 'Bd de Strasbourg', 'Rue du Temple', 'Rue de la Roquette', 'Bd Voltaire', 'Rue de Charonne', 'Rue des Pyrénées', 'Périphérique Est'];
const HNAME = ['Périphérique Nord', 'Rue Ordener', 'Rue Marcadet', 'Bd de Clichy', 'Rue La Fayette', 'Rue de Rivoli', 'Quai rive droite', 'Quai rive gauche', 'Rue de Vaugirard', 'Rue de Rennes', 'Bd du Montparnasse', "Rue d'Alésia", 'Rue de Tolbiac', 'Périphérique Sud'];
const CX0 = X[0] - XW[0] - 1.2, CX1 = X[NX - 1] + XW[NX - 1] + 1.2, CZ0 = Z[0] - ZW[0] - 1.2, CZ1 = Z[NZ - 1] + ZW[NZ - 1] + 1.2;
const RIV0 = Z[JR] + ZW[JR] + SW, RIV1 = Z[JR + 1] - ZW[JR + 1] - SW;
const limH = j => ZW[j] > 6 ? 50 : 30, limV = i => XW[i] > 6 ? 50 : 30;

// ---- A6 towards Massy, then the toll ----
const HZ0 = CZ1, RB = 40, HM = HZ0 + 1500, HP = HZ0 + 2350;
const LX1 = X[IH] - RB, LX0 = LX1 - 170;
const WASHX = LX0 + 48, WASHZ = HM - 30, STMX = LX0 + 118, STMZ = HM + 34;
const LOTOBS = [];
function hcx(z) {
  const s = z - HZ0;
  if (s <= 0 || s >= 2350) return X[IH];
  if (s < 1500) { const q = Math.sin(Math.PI * s / 1500); return X[IH] + 110 * q * q; }
  const q = Math.sin(Math.PI * (s - 1500) / 850); return X[IH] - 90 * q * q;
}
function hhw(z) { return z > HP - 70 ? 13.5 + 16.5 * smooth(clamp((z - (HP - 70)) / 40, 0, 1)) : 13.5; }

// ---- cells (the blocks between roads) ----
const CELL = {};
for (let i = 0; i < NX - 1; i++) CELL[i + ',' + JR] = { t: 'water' };
const LM = { eiffel: [2, 7], arc: [2, 3], sacre: [7, 1], louvre: [7, 5], nd: [8, 7], bastille: [11, 5], montp: [5, 10] };
for (const k in LM) CELL[LM[k].join(',')] = { t: 'plaza', lm: k, obs: [] };
for (const p of [[6, 9], [13, 1], [0, 4], [4, 5], [2, 8], [12, 9]]) CELL[p.join(',')] = { t: 'park' };
CELL['10,0'] = { t: 'site' };
CELL['10,11'] = { t: 'plaza', obs: [] };
CELL['3,1'] = { t: 'plaza', obs: [] };
function cellC(i, j) { return { x: (X[i] + X[i + 1]) / 2, z: (Z[j] + Z[j + 1]) / 2 }; }
function cellR(i, j) { return { x0: X[i] + XW[i] + SW, x1: X[i + 1] - XW[i + 1] - SW, z0: Z[j] + ZW[j] + SW, z1: Z[j + 1] - ZW[j + 1] - SW }; }

// ---- collision ----
const LOC = { i: 0, j: 0, vi: -1, hj: -1 };
function locCity(x, z) {
  let i = 0; while (i < NX - 2 && x >= X[i + 1]) i++;
  let j = 0; while (j < NZ - 2 && z >= Z[j + 1]) j++;
  LOC.i = i; LOC.j = j;
  LOC.vi = Math.abs(x - X[i]) <= XW[i] ? i : Math.abs(X[i + 1] - x) <= XW[i + 1] ? i + 1 : -1;
  LOC.hj = Math.abs(z - Z[j]) <= ZW[j] ? j : Math.abs(Z[j + 1] - z) <= ZW[j + 1] ? j + 1 : -1;
  return LOC;
}
function inObs(obs, x, z) {
  for (const o of obs) {
    if (o.r) { const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz < o.r * o.r) return true; }
    else if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) return true;
  }
  return false;
}
// Parked cars: slots along the kerb, filled or not by a fixed hash so every player sees the same cars.
const PSLOT = 5.4, PEND = 9;
function pkHash(a, b, c, d) { let h = Math.imul(a + 7, 374761393) ^ Math.imul(b + 3, 668265263) ^ Math.imul(c + 11, 2246822519) ^ Math.imul(d + 5, 3266489917); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; }
// kind 0 = east-west road j between columns i..i+1, kind 1 = north-south road i between rows j..j+1; side = +1/-1
function pkSides(kind, i, j) { const hw = kind ? XW[i] : ZW[j]; if (hw > 11 || (!kind && (j === JR || j === JR + 1)) || (kind && j === JR)) return null; return hw > 9 ? [-1, 1] : [((i + j) & 1) ? 1 : -1]; }
function pkCount(kind, i, j) { const len = kind ? (Z[j + 1] - ZW[j + 1]) - (Z[j] + ZW[j]) : (X[i + 1] - XW[i + 1]) - (X[i] + XW[i]); return Math.max(0, Math.floor((len - 2 * PEND) / PSLOT)); }
function pkUsed(kind, i, j, side, k) { return pkHash(kind * 2 + (side > 0 ? 1 : 0), i, j, k) % 100 < 58; }
function parkedAt(x, z, L) {
  const kind = L.hj >= 0 ? 0 : 1, i = kind ? L.vi : L.i, j = kind ? L.j : L.hj, sides = pkSides(kind, i, j); if (!sides) return false;
  const hw = kind ? XW[i] : ZW[j], d = kind ? x - X[i] : z - Z[j], side = d > 0 ? 1 : -1, ad = Math.abs(d);
  if (ad < hw - 2.05 || ad > hw - 0.05 || sides.indexOf(side) < 0) return false;
  const s = (kind ? z - (Z[j] + ZW[j]) : x - (X[i] + XW[i])) - PEND, k = Math.floor(s / PSLOT); if (s < 0 || k >= pkCount(kind, i, j)) return false;
  return Math.abs(s - (k + 0.5) * PSLOT) < 2.2 && pkUsed(kind, i, j, side, k);
}
function cityBlocked(x, z) {
  const L = locCity(x, z), i = L.i, j = L.j, vi = L.vi, hj = L.hj;
  if (hj >= 0 && vi >= 0) return false;
  if (hj >= 0) return ((hj === 0 || hj === NZ - 1) && Math.abs(z - Z[hj]) < 0.45) || parkedAt(x, z, L);
  if (vi >= 0) {
    if (j === JR && !BRIDGES.has(vi) && z > RIV0 - 0.4 && z < RIV1 + 0.4) return true;
    return ((vi === 0 || vi === NX - 1) && Math.abs(x - X[vi]) < 0.45) || parkedAt(x, z, L);
  }
  const c = CELL[i + ',' + j];
  if (c && c.t === 'water') return z > RIV0 - 0.4 && z < RIV1 + 0.4;
  if (c && c.t === 'plaza') return inObs(c.obs, x, z);
  return x > X[i] + XW[i] + SW && x < X[i + 1] - XW[i + 1] - SW && z > Z[j] + ZW[j] + SW && z < Z[j + 1] - ZW[j + 1] - SW;
}
function hwyBlocked(x, z) {
  if (z > HP - 9.5) return true;
  if (Math.abs(z - HM) < RB && Math.abs(x - X[IH]) < RB) { const dx = x - X[IH], dz = z - HM; return dx * dx + dz * dz < 144; }
  if (x >= LX0 && x < LX1 + 0.5 && Math.abs(z - HM) < 70) return inObs(LOTOBS, x, z);
  const d = x - hcx(z);
  if (Math.abs(d) >= hhw(z)) return true;
  if (z > HP - 17 && z < HP - 8 && Math.abs(d - Math.round(d / 8) * 8) < 0.9) return true;
  return Math.abs(d) < 0.5 && z > HZ0 + 14 && z < HP - 75 && Math.abs(z - HM) > RB;
}
function blockedAt(x, z) {
  if (x >= CX0 && x <= CX1 && z >= CZ0 && z <= CZ1) return cityBlocked(x, z);
  if (z > CZ1) return hwyBlocked(x, z);
  return true;
}
function hitAt(x, z) { return blockedAt(x + 0.45, z) || blockedAt(x - 0.45, z) || blockedAt(x, z + 0.45) || blockedAt(x, z - 0.45); }
// 0 road, 1 sidewalk, 2 plaza, 4 motorway
function surfAt(x, z) {
  if (z > CZ1) return 4;
  const L = locCity(x, z);
  if (L.hj >= 0 || L.vi >= 0) return 0;
  const c = CELL[L.i + ',' + L.j];
  return c && c.t === 'plaza' ? 2 : 1;
}
const ROAD = { name: '', limit: 50, hwy: false };
function roadAt(x, z) {
  ROAD.hwy = false;
  if (z > CZ1) { ROAD.hwy = true; const rb = Math.abs(z - HM) < RB + 40 || (x < LX1 && Math.abs(z - HM) < 75); ROAD.name = rb ? 'Massy' : z > HM ? 'A6 · direction Lyon' : 'A6'; ROAD.limit = rb ? 50 : z > HP - 120 ? 50 : z > HM ? 130 : 110; return ROAD; }
  const L = locCity(x, z);
  if (L.hj >= 0 && L.vi >= 0) { const h = ZW[L.hj] >= XW[L.vi]; ROAD.name = h ? HNAME[L.hj] : VNAME[L.vi]; ROAD.limit = Math.max(limH(L.hj), limV(L.vi)); }
  else if (L.hj >= 0) { ROAD.name = HNAME[L.hj]; ROAD.limit = limH(L.hj); }
  else if (L.vi >= 0) { ROAD.name = VNAME[L.vi]; ROAD.limit = limV(L.vi); }
  else { ROAD.name = ''; ROAD.limit = 30; }
  return ROAD;
}

// ---- places ----
const PLACES = {};
function PH(key, name, j, i) { PLACES[key] = { key, name, x: (X[i] + X[i + 1]) / 2, z: Z[j], r: Math.max(8.5, ZW[j] + 2.5), road: HNAME[j], ax: 'h', hw: ZW[j] }; }
function PV(key, name, i, j) { PLACES[key] = { key, name, x: X[i], z: (Z[j] + Z[j + 1]) / 2, r: Math.max(8.5, XW[i] + 2.5), road: VNAME[i], ax: 'v', hw: XW[i] }; }
function PP(key, name, x, z, r) { PLACES[key] = { key, name, x, z, r: r || 9, road: '' }; }
PH('qg', 'Le QG', 9, 8); PH('pigalle', 'Pigalle', 3, 7); PH('montmartre', 'Montmartre', 1, 6); PH('batignolles', 'Batignolles', 2, 3);
PV('etoile', 'Étoile', 3, 3); PH('trocadero', 'Trocadéro', 5, 1); PH('opera', 'Opéra', 4, 6); PH('chatelet', 'Châtelet', 5, 8);
PV('republique', 'République', 9, 3); PH('belleville', 'Belleville', 2, 12); PH('oberkampf', 'Oberkampf', 4, 11); PH('bastille', 'Bastille', 5, 11);
PH('nation', 'Nation', 5, 13); PH('bercy', 'Bercy', 8, 12); PH('stmichel', 'Saint-Michel', 8, 6); PH('montparnasse', 'Montparnasse', 10, 5);
PV('denfert', 'Denfert-Rochereau', 6, 10); PH('italie', "Place d'Italie", 11, 9); PH('alesia', 'Alésia', 11, 4); PH('invalides', 'Invalides', 8, 3);
PH('javel', 'Javel', 9, 1); PH('chantier', 'Chantier Porte de la Chapelle', 1, 10);
{ const a = cellC(10, 11), b = cellC(3, 1); PP('stItalie', "Station Porte d'Italie", a.x, a.z + 4, 9); PP('stBatignolles', 'Station Batignolles', b.x, b.z + 4, 9); }
PP('porteOrleans', "Porte d'Orléans", X[IH], CZ1 + 26, 16);
PP('lavage', 'Lavage haute pression de Massy', WASHX, WASHZ, 6.5);
PP('stMassy', 'Station de Massy', STMX, STMZ + 4, 9);
PP('peage', "Péage de l'A6", X[IH] - 12, HP - 26, 8);
const STATIONS = ['stItalie', 'stBatignolles', 'stMassy'];

// ---- routing graph ----
const NODES = [], ADJ = [];
const nid = (i, j) => j * NX + i;
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { NODES.push({ x: X[i], z: Z[j] }); ADJ.push([]); }
function link(a, b, f) { const w = Math.hypot(NODES[a].x - NODES[b].x, NODES[a].z - NODES[b].z) * (f || 1); ADJ[a].push({ n: b, w }); ADJ[b].push({ n: a, w }); }
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  if (i < NX - 1) link(nid(i, j), nid(i + 1, j), ZW[j] > 9 ? 0.85 : ZW[j] > 6 ? 0.92 : 1.1);
  if (j < NZ - 1 && !(j === JR && !BRIDGES.has(i))) link(nid(i, j), nid(i, j + 1), XW[i] > 9 ? 0.85 : 1.1);
}
let N_MASSY = -1, N_LOT = -1;
{
  let prev = nid(IH, NZ - 1);
  for (const s of [60, 250, 450, 650, 850, 1050, 1250, 1400, 1500, 1620, 1780, 1940, 2100, 2240, 2325]) {
    const z = HZ0 + s; NODES.push({ x: hcx(z), z }); ADJ.push([]);
    const n = NODES.length - 1; link(prev, n, 0.6); prev = n; if (s === 1500) N_MASSY = n;
  }
  NODES.push({ x: LX1 - 30, z: HM }); ADJ.push([]); N_LOT = NODES.length - 1; link(N_MASSY, N_LOT);
}
function nearestNode(x, z) {
  let b = 0, bd = 1e12;
  const lot = z > CZ1 && x < LX1;
  if (lot) return N_LOT;
  for (let k = 0; k < NODES.length; k++) { if (k === N_LOT) continue; const dx = NODES[k].x - x, dz = NODES[k].z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = k; } }
  return b;
}
const _dist = new Float32Array(NODES.length), _prev = new Int16Array(NODES.length), _done = new Uint8Array(NODES.length);
function ekey(a, b) { return a < b ? a + '-' + b : b + '-' + a; }
function dijkstra(s, e, avoid) {
  const N = NODES.length; _dist.fill(1e9); _prev.fill(-1); _done.fill(0); _dist[s] = 0;
  for (; ;) {
    let u = -1, b = 1e9; for (let k = 0; k < N; k++) if (!_done[k] && _dist[k] < b) { b = _dist[k]; u = k; }
    if (u < 0 || u === e) break; _done[u] = 1;
    for (const a of ADJ[u]) { let w = a.w; if (avoid && avoid.has(ekey(u, a.n))) w += 4000; if (b + w < _dist[a.n]) { _dist[a.n] = b + w; _prev[a.n] = u; } }
  }
  const p = []; for (let u = e; u >= 0; u = _prev[u]) p.push(u); p.reverse(); return p;
}
// Returns {pts:[{x,z}], nodes:[ids], len}
function routeTo(ax, az, bx, bz, avoid) {
  const s = nearestNode(ax, az), e = nearestNode(bx, bz);
  let nodes = dijkstra(s, e, avoid);
  const d = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), A = { x: ax, z: az }, B = { x: bx, z: bz };
  if (nodes.length >= 2 && d(A, NODES[nodes[1]]) < d(NODES[nodes[0]], NODES[nodes[1]]) + 2) nodes = nodes.slice(1);
  if (nodes.length >= 2 && d(B, NODES[nodes[nodes.length - 2]]) < d(NODES[nodes[nodes.length - 1]], NODES[nodes[nodes.length - 2]]) + 2) nodes = nodes.slice(0, -1);
  const pts = [A]; for (const n of nodes) pts.push(NODES[n]); pts.push(B);
  let len = 0; for (let k = 1; k < pts.length; k++) len += d(pts[k - 1], pts[k]);
  return { pts, nodes, len };
}

// ---- 03-tex.js ----
// ===== Procedural textures (canvas) =====
let ANISO = 1;
function mkC(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function mkTex(c, o) {
  o = o || {}; const t = new THREE.CanvasTexture(c);
  if (o.rep !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t;
}
function grain(g, w, h, amt, rng) { const im = g.getImageData(0, 0, w, h), d = im.data; for (let k = 0; k < d.length; k += 4) { const n = (rng() - 0.5) * amt; d[k] += n; d[k + 1] += n; d[k + 2] += n; } g.putImageData(im, 0, 0); }

// style 0 haussmannien, 1 faubourg, 2 moderne. One tile = one bay x one floor, 4x4 tiles, painted at double resolution.
function paintFacade(style, seed) {
  const rng = mulberry32(seed), S = 512, T = 128, c = mkC(S * 2, S * 2), g = c.getContext('2d'), ce = mkC(S, S), e = ce.getContext('2d'); g.scale(2, 2);
  g.fillStyle = ['#cdbfa5', '#b3ada1', '#474d56'][style]; g.fillRect(0, 0, S, S); e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  for (let k = 0; k < 46; k++) { g.fillStyle = rng() < 0.5 ? 'rgba(255,246,226,.05)' : 'rgba(50,38,24,.05)'; g.fillRect(rng() * S - 40, rng() * S - 30, 30 + rng() * 130, 16 + rng() * 80); }
  if (style < 2) { g.fillStyle = 'rgba(70,52,34,.17)'; for (let y = 0; y < S; y += 16) { g.fillRect(0, y, S, 0.6); for (let x = ((y / 16) % 2) * 16; x < S; x += 32) g.fillRect(x, y, 0.6, 16); } }
  else { for (let x = 0; x < S; x += 64) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x, 0, 1.5, S); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x + 1.5, 0, 1, S); } }
  for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
    const x = q * T, y = r * T; let wx, wy, ww, wh;
    if (style === 2) { wx = x + 8; wy = y + 32; ww = 112; wh = 62; } else if (style === 1) { wx = x + 42; wy = y + 26; ww = 44; wh = 82; } else { wx = x + 38; wy = y + 20; ww = 52; wh = 92; }
    if (style === 0) {
      g.fillStyle = '#dcd2bd'; g.fillRect(wx - 7, wy - 9, ww + 14, wh + 9);
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(wx - 7, wy - 9, 0.8, wh + 9); g.fillStyle = 'rgba(70,52,34,.4)'; g.fillRect(wx + ww + 6.2, wy - 9, 0.8, wh + 9);
      g.fillStyle = '#b8aa8e'; g.fillRect(wx - 10, wy - 13, ww + 20, 4); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(wx - 10, wy - 9, ww + 20, 1.2);
      g.fillStyle = '#c9bca2'; g.beginPath(); g.moveTo(wx + ww / 2 - 5, wy - 13); g.lineTo(wx + ww / 2 + 5, wy - 13); g.lineTo(wx + ww / 2 + 3.5, wy - 3); g.lineTo(wx + ww / 2 - 3.5, wy - 3); g.closePath(); g.fill();
    }
    if (style === 1) { g.fillStyle = '#cdc9bf'; g.fillRect(wx - 12, wy - 2, 11, wh + 2); g.fillRect(wx + ww + 1, wy - 2, 11, wh + 2); g.fillStyle = 'rgba(0,0,0,.16)'; for (let k = 1; k < wh; k += 2.5) { g.fillRect(wx - 12, wy + k, 11, 0.7); g.fillRect(wx + ww + 1, wy + k, 11, 0.7); } g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(wx - 1, wy - 2, 1, wh + 2); g.fillRect(wx + ww + 12, wy - 2, 1, wh + 2); }
    g.fillStyle = style === 2 ? '#0f161e' : '#171e28'; g.fillRect(wx, wy, ww, wh);
    const sky = g.createLinearGradient(0, wy, 0, wy + wh); sky.addColorStop(0, 'rgba(120,150,190,.28)'); sky.addColorStop(0.6, 'rgba(120,150,190,.04)'); sky.addColorStop(1, 'rgba(120,150,190,0)'); g.fillStyle = sky; g.fillRect(wx, wy, ww, wh);
    if (style < 2 && rng() < 0.45) { g.fillStyle = 'rgba(215,210,195,.16)'; g.fillRect(wx, wy, ww * (0.25 + rng() * 0.2), wh); if (rng() < 0.6) g.fillRect(wx + ww * 0.7, wy, ww * 0.3, wh); }
    if (rng() < (style === 2 ? 0.4 : 0.33)) {
      const k = rng(), col = style === 2 ? (k < 0.65 ? [222, 233, 255] : [255, 226, 176]) : (k < 0.8 ? [255, 200, 120] : k < 0.92 ? [255, 228, 190] : [160, 195, 255]);
      const b = 0.55 + rng() * 0.45, gr = e.createLinearGradient(0, wy, 0, wy + wh);
      gr.addColorStop(0, `rgb(${col[0] * b | 0},${col[1] * b | 0},${col[2] * b | 0})`); gr.addColorStop(1, `rgb(${col[0] * b * .6 | 0},${col[1] * b * .55 | 0},${col[2] * b * .5 | 0})`);
      e.fillStyle = gr; e.fillRect(wx, wy, ww, wh);
      if (style < 2 && rng() < 0.6) { e.fillStyle = 'rgba(0,0,0,.4)'; e.fillRect(rng() < 0.5 ? wx : wx + ww * 0.62, wy, ww * 0.38, wh); }
      if (style < 2 && rng() < 0.4) { e.fillStyle = 'rgba(255,240,200,.9)'; e.beginPath(); e.arc(wx + ww * (0.3 + rng() * 0.4), wy + wh * 0.22, 3, 0, TAU); e.fill(); }
      g.fillStyle = 'rgba(255,210,150,.25)'; g.fillRect(wx, wy, ww, wh);
    }
    const sh = g.createLinearGradient(0, wy, 0, wy + 9); sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(wx, wy, ww, 9); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(wx, wy, 2.5, wh);
    for (const cx of [g, e]) {
      cx.fillStyle = cx === g ? (style === 2 ? '#2b3139' : '#e3ddd0') : 'rgba(0,0,0,.78)';
      if (style === 2) { for (let k = 28; k < ww; k += 28) cx.fillRect(wx + k - 1, wy, 2, wh); cx.fillRect(wx, wy + wh * 0.72, ww, 1.5); }
      else { cx.fillRect(wx, wy, 2, wh); cx.fillRect(wx + ww - 2, wy, 2, wh); cx.fillRect(wx, wy, ww, 2); cx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); for (const f of [0.26, 0.52, 0.78]) cx.fillRect(wx, wy + wh * f, ww, 1.2); }
    }
    if (style < 2) {
      for (const cx of [g, e]) { cx.fillStyle = cx.strokeStyle = cx === g ? '#101216' : 'rgba(0,0,0,.6)'; const ry = wy + wh - 24; cx.fillRect(wx - 5, ry, ww + 10, 2.4); cx.fillRect(wx - 5, ry + 21, ww + 10, 2); for (let k = 0; k <= ww + 10; k += 4.4) cx.fillRect(wx - 5 + k, ry, 1, 22); cx.lineWidth = 0.9; for (let k = 6; k < ww + 8; k += 13) { cx.beginPath(); cx.arc(wx - 5 + k, ry + 7, 3.4, 0, TAU); cx.stroke(); } }
      g.fillStyle = '#c3b69a'; g.fillRect(wx - 7, wy + wh, ww + 14, 3); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(wx - 7, wy + wh + 3, ww + 14, 1.2);
      const st = g.createLinearGradient(0, wy + wh + 4, 0, wy + wh + 16); st.addColorStop(0, 'rgba(60,48,34,.16)'); st.addColorStop(1, 'rgba(60,48,34,0)'); g.fillStyle = st; g.fillRect(wx - 4, wy + wh + 4, ww + 8, 12);
    }
    g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, y + T - 3.5, T, 2.2); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, y + T - 1.3, T, 1.3);
  }
  grain(g, S * 2, S * 2, 9, rng);
  return { map: mkTex(c), emi: mkTex(ce) };
}

function paintShops(seed) {
  const rng = mulberry32(seed), W = 1024, H = 128, c = mkC(W * 2, H * 2), g = c.getContext('2d'), ce = mkC(W * 2, H * 2), e = ce.getContext('2d');
  g.scale(2, 2); e.scale(2, 2);
  g.fillStyle = '#a99d88'; g.fillRect(0, 0, W, H); e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  const label = (cx, t, x, y, col, size) => { cx.font = `700 ${size}px Arial, Helvetica, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = col; cx.fillText(t, x, y); };
  const win = (x, y, w, h, col, a) => { g.fillStyle = '#1c1a18'; g.fillRect(x, y, w, h); e.globalAlpha = a; e.fillStyle = col; e.fillRect(x, y, w, h); e.globalAlpha = 1; g.globalAlpha = a * 0.5; g.fillStyle = col; g.fillRect(x, y, w, h); g.globalAlpha = 1; };
  ['cafe', 'porte', 'rideau', 'pharma', 'boul', 'tabac', 'rideau', 'epicerie'].forEach((k, n) => {
    const x = n * 128;
    if (k === 'cafe') {
      win(x + 8, 40, 112, 74, '#ffb866', 0.95); g.fillStyle = '#7d1717'; g.fillRect(x + 2, 14, 124, 26); e.fillStyle = '#3a0a0a'; e.fillRect(x + 2, 14, 124, 26);
      label(g, 'CAFÉ', x + 64, 27, '#f3e6c8', 15); label(e, 'CAFÉ', x + 64, 27, '#f3e6c8', 15);
      e.fillStyle = 'rgba(0,0,0,.6)'; for (let q = 0; q < 4; q++) { e.fillRect(x + 16 + q * 26, 84, 12, 30); e.fillRect(x + 12 + q * 26, 96, 20, 3); } e.fillRect(x + 62, 40, 3, 74);
    } else if (k === 'porte') {
      g.fillStyle = '#c4b8a0'; g.fillRect(x + 22, 8, 84, 112); g.fillStyle = '#1d2f45'; g.fillRect(x + 32, 22, 64, 98); g.fillStyle = '#16263a'; g.fillRect(x + 63, 22, 2, 98);
      g.strokeStyle = '#2a4260'; g.lineWidth = 2; g.strokeRect(x + 38, 30, 20, 36); g.strokeRect(x + 70, 30, 20, 36); g.strokeRect(x + 38, 74, 20, 38); g.strokeRect(x + 70, 74, 20, 38);
      e.fillStyle = '#ffd9a0'; e.fillRect(x + 100, 70, 4, 6);
    } else if (k === 'rideau') {
      g.fillStyle = '#6f7378'; g.fillRect(x + 8, 20, 112, 98); g.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 22; y < 118; y += 6) g.fillRect(x + 8, y, 112, 2);
      const cols = ['#e84a8a', '#4ac0e8', '#f2d13c', '#7be06a', '#ffffff']; g.lineCap = 'round';
      for (let q = 0; q < 3; q++) { g.strokeStyle = cols[(rng() * 5) | 0]; g.lineWidth = 3 + rng() * 3; g.beginPath(); let px = x + 18 + rng() * 80, py = 50 + rng() * 50; g.moveTo(px, py); for (let s = 0; s < 5; s++) { px = clamp(px + (rng() - 0.5) * 50, x + 12, x + 116); py = clamp(py + (rng() - 0.5) * 40, 28, 112); g.lineTo(px, py); } g.stroke(); }
    } else if (k === 'pharma') {
      win(x + 8, 34, 112, 82, '#dff5ea', 0.5); g.fillStyle = '#0e3d24'; g.fillRect(x + 2, 12, 124, 22); label(g, 'PHARMACIE', x + 54, 23, '#eafff2', 12); label(e, 'PHARMACIE', x + 54, 23, '#7dffae', 12);
      for (const cx of [g, e]) { cx.fillStyle = '#2bff78'; cx.fillRect(x + 108, 14, 6, 18); cx.fillRect(x + 102, 20, 18, 6); }
    } else if (k === 'boul') {
      win(x + 8, 40, 112, 74, '#ffd28a', 0.7); g.fillStyle = '#b8862b'; g.fillRect(x + 2, 14, 124, 26); e.fillStyle = '#2e2008'; e.fillRect(x + 2, 14, 124, 26);
      label(g, 'BOULANGERIE', x + 64, 27, '#fff4d6', 13); label(e, 'BOULANGERIE', x + 64, 27, '#ffe9b0', 13); e.fillStyle = 'rgba(60,30,0,.55)'; e.fillRect(x + 12, 92, 104, 6); e.fillRect(x + 12, 74, 104, 4);
    } else if (k === 'tabac') {
      win(x + 8, 40, 112, 74, '#ffc98a', 0.6); g.fillStyle = '#23262b'; g.fillRect(x + 2, 14, 124, 26);
      for (const cx of [g, e]) { cx.fillStyle = '#ff2a1a'; cx.beginPath(); cx.moveTo(x + 18, 14); cx.lineTo(x + 28, 27); cx.lineTo(x + 18, 40); cx.lineTo(x + 8, 27); cx.closePath(); cx.fill(); }
      label(g, 'TABAC', x + 72, 27, '#ffffff', 15); label(e, 'TABAC', x + 72, 27, '#ff5a48', 15);
    } else {
      win(x + 6, 34, 116, 82, '#fff3cf', 1); for (let q = 0; q < 124; q += 16) { g.fillStyle = '#1e6b3a'; g.fillRect(x + 2 + q, 12, 8, 22); g.fillStyle = '#f2f2ea'; g.fillRect(x + 10 + q, 12, 8, 22); }
      g.fillStyle = '#12301c'; g.fillRect(x + 18, 15, 92, 16); label(g, 'ALIMENTATION', x + 64, 23, '#eaffea', 11); label(e, 'ALIMENTATION', x + 64, 23, '#d8ffd0', 11);
      const cc = ['#e2572b', '#f0b429', '#6fbf3a', '#d43d3d']; for (let q = 0; q < 5; q++) { for (const cx of [g, e]) { cx.fillStyle = cc[q % 4]; cx.fillRect(x + 10 + q * 22, 96, 18, 18); } } e.fillStyle = 'rgba(0,0,0,.5)'; e.fillRect(x + 63, 34, 3, 62);
    }
    g.fillStyle = '#5d5548'; g.fillRect(x, 118, 128, 10); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 0, 2, 118);
  });
  g.fillStyle = '#c9bca3'; g.fillRect(0, 0, W, 8); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 8, W, 2);
  grain(g, W * 2, H * 2, 10, rng);
  return { map: mkTex(c), emi: mkTex(ce) };
}

function paintRoof(seed) {
  const rng = mulberry32(seed), W = 512, H = 128, c = mkC(W, H), g = c.getContext('2d'), ce = mkC(W, H), e = ce.getContext('2d');
  g.fillStyle = '#4a535d'; g.fillRect(0, 0, W, H); e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,.16)'; for (let x = 0; x < W; x += 16) g.fillRect(x, 0, 1.5, H);
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, W, 4);
  for (let q = 0; q < 4; q++) {
    const x = q * 128 + 46; g.fillStyle = '#cfc6b3'; g.fillRect(x - 4, 34, 44, 62); g.fillStyle = '#3d454e'; g.beginPath(); g.moveTo(x - 8, 36); g.lineTo(x + 18, 20); g.lineTo(x + 44, 36); g.closePath(); g.fill();
    g.fillStyle = '#161d26'; g.fillRect(x + 2, 42, 32, 50); if (rng() < 0.3) { e.fillStyle = '#e0a860'; e.fillRect(x + 2, 42, 32, 50); }
    g.fillStyle = '#cfc6b3'; g.fillRect(x + 17, 42, 2, 50); e.fillStyle = 'rgba(0,0,0,.7)'; e.fillRect(x + 17, 42, 2, 50);
  }
  g.fillStyle = '#bfb49d'; g.fillRect(0, H - 8, W, 8);
  grain(g, W, H, 10, rng);
  return { map: mkTex(c), emi: mkTex(ce) };
}

function paintFlat(base, seed, amt, extra, S) {
  S = S || 256; const rng = mulberry32(seed), c = mkC(S, S), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, S, S); if (extra) extra(g, S, rng); grain(g, S, S, amt, rng); return mkTex(c);
}
const paintAsphalt = () => paintFlat('#34363a', 11, 15, (g, S, rng) => {
  for (let k = 0; k < 40; k++) { g.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.03)'; g.fillRect(rng() * S - 30, rng() * S - 30, 30 + rng() * 170, 20 + rng() * 110); }
  for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(8,8,10,.14)'; const w = 40 + rng() * 120, h = 26 + rng() * 60; g.fillRect(rng() * S, rng() * S, w, h); }
  g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1.2;
  for (let k = 0; k < 9; k++) { g.beginPath(); let x = rng() * S, y = rng() * S; g.moveTo(x, y); for (let s = 0; s < 7; s++) { x += (rng() - 0.5) * 70; y += (rng() - 0.5) * 70; g.lineTo(x, y); } g.stroke(); }
  for (let k = 0; k < 2600; k++) { g.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.12)'; g.fillRect(rng() * S, rng() * S, 1.5, 1.5); }
}, 512);
const paintPave = () => paintFlat('#8a8b8e', 12, 14, (g, S, rng) => { for (let y = 0; y < S; y += 64) for (let x = 0; x < S; x += 64) { g.fillStyle = `rgba(${rng() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + rng() * 0.05})`; g.fillRect(x, y, 64, 64); } g.fillStyle = 'rgba(0,0,0,.26)'; for (let k = 0; k < S; k += 64) { g.fillRect(k, 0, 1.5, S); g.fillRect(0, k, S, 1.5); } for (let k = 0; k < 60; k++) { g.fillStyle = 'rgba(20,20,20,.12)'; g.beginPath(); g.arc(rng() * S, rng() * S, 1 + rng() * 2.5, 0, TAU); g.fill(); } });
const paintGrass = () => paintFlat('#1f3d1e', 13, 34, (g, S, rng) => { for (let k = 0; k < 300; k++) { g.fillStyle = rng() < 0.5 ? 'rgba(60,110,40,.25)' : 'rgba(0,20,0,.25)'; g.fillRect(rng() * S, rng() * S, 6, 6); } });
const paintStone = () => paintFlat('#d6cebd', 14, 14, (g, S) => { g.fillStyle = 'rgba(0,0,0,.13)'; for (let y = 0; y < S; y += 32) { g.fillRect(0, y, S, 2); for (let x = (y / 32 % 2) * 32; x < S; x += 64) g.fillRect(x, y, 2, 32); } });
const paintConcrete = () => paintFlat('#7d7f82', 15, 18, (g, S, rng) => { g.fillStyle = 'rgba(0,0,0,.2)'; for (let x = 0; x < S; x += 128) g.fillRect(x, 0, 3, S); for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(rng() * S, 0, 6 + rng() * 14, S * (0.3 + rng() * 0.7)); } });
function paintWater() {
  const rng = mulberry32(16), S = 256, c = mkC(S, S), g = c.getContext('2d'), ce = mkC(S, S), e = ce.getContext('2d');
  g.fillStyle = '#0e1d27'; g.fillRect(0, 0, S, S); e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  for (let k = 0; k < 220; k++) { g.fillStyle = rng() < 0.5 ? 'rgba(60,100,120,.22)' : 'rgba(0,0,0,.25)'; g.fillRect(rng() * S, rng() * S, 10 + rng() * 40, 1.5); }
  for (let k = 0; k < 70; k++) { e.fillStyle = rng() < 0.75 ? `rgba(255,${150 + rng() * 60 | 0},70,${0.25 + rng() * 0.5})` : 'rgba(200,220,255,.45)'; e.fillRect(rng() * S, rng() * S, 8 + rng() * 26, 1.5); }
  return { map: mkTex(c), emi: mkTex(ce) };
}
function paintRadial(S, stops) {
  const c = mkC(S, S), g = c.getContext('2d'), gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  for (const s of stops) gr.addColorStop(s[0], s[1]); g.fillStyle = gr; g.fillRect(0, 0, S, S); return mkTex(c, { rep: false });
}
function paintLattice() {
  const S = 128, c = mkC(S, S), g = c.getContext('2d'); g.clearRect(0, 0, S, S); g.strokeStyle = '#fff'; g.lineWidth = 9;
  g.strokeRect(0, 0, S, S); g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(S, S); g.moveTo(S, 0); g.lineTo(0, S); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(0, S / 2); g.lineTo(S, S / 2); g.moveTo(S / 2, 0); g.lineTo(S / 2, S); g.stroke(); return mkTex(c);
}
function paintRail() {
  const c = mkC(256, 128), g = c.getContext('2d'); g.clearRect(0, 0, 256, 128); g.fillStyle = g.strokeStyle = '#0d0f12';
  g.fillRect(0, 2, 256, 7); g.fillRect(0, 112, 256, 6); g.fillRect(0, 31, 256, 3); for (let x = 0; x < 256; x += 16) g.fillRect(x + 6, 2, 3.5, 114);
  g.lineWidth = 2.6; for (let x = 0; x < 256; x += 32) { g.beginPath(); g.arc(x + 15.75, 20, 7, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(x + 8, 36); g.lineTo(x + 24, 110); g.moveTo(x + 24, 36); g.lineTo(x + 8, 110); g.stroke(); g.beginPath(); g.arc(x + 31.75, 72, 9, 0, TAU); g.stroke(); }
  return mkTex(c);
}
// blue enamel street plaques, one cell per street name
function paintPlaques(names) {
  const c = mkC(1024, 1024), g = c.getContext('2d'); g.fillStyle = '#1b3f8f'; g.fillRect(0, 0, 1024, 1024);
  names.forEach((nm, k) => {
    const x = (k % 4) * 256, y = Math.floor(k / 4) * 128; g.fillStyle = '#1e6a3c'; g.fillRect(x, y, 256, 128); g.fillStyle = '#1b3f8f'; g.fillRect(x + 9, y + 9, 238, 110); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.strokeRect(x + 9.5, y + 9.5, 237, 109);
    const t = nm.replace(/^Bd /, 'Boulevard ').replace(/^Av\. /, 'Avenue ').toUpperCase(), sp = t.indexOf(' '), a = sp > 0 ? t.slice(0, sp) : '', b = sp > 0 ? t.slice(sp + 1) : t;
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 22px Arial, Helvetica, sans-serif'; g.fillText(a, x + 128, y + 40);
    let fs = 34; g.font = `700 ${fs}px Arial, Helvetica, sans-serif`; const w = g.measureText(b).width; if (w > 220) { fs *= 220 / w; g.font = `700 ${fs}px Arial, Helvetica, sans-serif`; } g.fillText(b, x + 128, y + 82);
  });
  return mkTex(c, { rep: false });
}
function paintStreak() {
  const c = mkC(32, 128), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.4, 'rgba(255,255,255,.7)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(0.62, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 128);
  const im = g.getImageData(0, 0, 32, 128), d = im.data; for (let y = 0; y < 128; y++) for (let x = 0; x < 32; x++) d[(y * 32 + x) * 4 + 3] *= Math.exp(-Math.pow((x - 15.5) / 3.4, 2)); g.putImageData(im, 0, 0);
  return mkTex(c, { rep: false });
}
function paintClouds() {
  const rng = mulberry32(77), CW = 1024, H = 256, c = mkC(CW, H), g = c.getContext('2d'); g.clearRect(0, 0, CW, H);
  for (let k = 0; k < 64; k++) { const cx = rng() * CW, cy = 46 + rng() * 170, n = 4 + (rng() * 6 | 0); for (let q = 0; q < n; q++) { const x = cx + (rng() - 0.5) * 150, y = cy + (rng() - 0.5) * 22, r = 18 + rng() * 42; for (const ox of [-CW, 0, CW]) { const gr = g.createRadialGradient(x + ox, y, 0, x + ox, y, r); gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x + ox - r, y - r * 0.55, r * 2, r * 1.05); } } }
  return mkTex(c);
}
function paintMoon() {
  const c = mkC(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,250,236,1)'); gr.addColorStop(0.4, 'rgba(255,250,236,1)'); gr.addColorStop(0.45, 'rgba(200,212,255,.26)'); gr.addColorStop(1, 'rgba(160,180,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(120,122,135,.22)'; for (const [x, y, r] of [[52, 54, 9], [74, 48, 6], [68, 74, 11], [48, 76, 5]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  return mkTex(c, { rep: false });
}
function paintBeam() {
  const c = mkC(8, 128), g = c.getContext('2d'), gr = g.createLinearGradient(0, 128, 0, 0);
  gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.25, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 128); return mkTex(c, { rep: false });
}
function signTex(lines, o) {
  o = o || {}; const w = o.w || 512, h = o.h || 192, c = mkC(w, h), g = c.getContext('2d');
  g.fillStyle = o.bg || '#12449a'; g.fillRect(0, 0, w, h);
  if (o.border !== false) { g.strokeStyle = o.fg || '#fff'; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18); }
  g.fillStyle = o.fg || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length, lh = (h - 30) / n;
  lines.forEach((t, k) => { let fs = Math.min(lh * 0.74, o.size || 99); g.font = `700 ${fs}px Arial, Helvetica, sans-serif`; const tw = g.measureText(t).width; if (tw > w - 44) { fs *= (w - 44) / tw; g.font = `700 ${fs}px Arial, Helvetica, sans-serif`; } g.fillText(t, w / 2, 15 + lh * (k + 0.5)); });
  return mkTex(c, { rep: false });
}

// ---- 03b-geo.js ----
// ===== Geometry builder and modelling tools =====
class GB {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.k = 0; }
  v(x, y, z, nx, ny, nz, u, v, col) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); if (col) this.c.push(col[0], col[1], col[2]); else this.c.push(1, 1, 1); return this.k++; }
  // a,b,c,d counter-clockwise seen from the front. uv = [u0,v0,u1,v1]
  quad(a, b, c, d, uv, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const u0 = uv ? uv[0] : 0, v0 = uv ? uv[1] : 0, u1 = uv ? uv[2] : 1, v1 = uv ? uv[3] : 1;
    const i0 = this.v(a[0], a[1], a[2], nx, ny, nz, u0, v0, col), i1 = this.v(b[0], b[1], b[2], nx, ny, nz, u1, v0, col), i2 = this.v(c[0], c[1], c[2], nx, ny, nz, u1, v1, col), i3 = this.v(d[0], d[1], d[2], nx, ny, nz, u0, v1, col);
    this.i.push(i0, i1, i2, i0, i2, i3);
  }
  // vertical wall from A to B (left to right seen from outside)
  wall(ax, az, bx, bz, y0, y1, u0, u1, v0, v1, col) { this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [u0, v0, u1, v1], col); }
  top(x0, z0, x1, z1, y, s, col) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], s ? [x0 / s, -z1 / s, x1 / s, -z0 / s] : [0, 0, 0, 0], col); }
  box(x0, y0, z0, x1, y1, z1, col, s) {
    const U = l => s ? l / s : 0;
    this.wall(x0, z1, x1, z1, y0, y1, 0, U(x1 - x0), U(y0), U(y1), col); this.wall(x1, z1, x1, z0, y0, y1, 0, U(z1 - z0), U(y0), U(y1), col);
    this.wall(x1, z0, x0, z0, y0, y1, 0, U(x1 - x0), U(y0), U(y1), col); this.wall(x0, z0, x0, z1, y0, y1, 0, U(z1 - z0), U(y0), U(y1), col);
    this.top(x0, z0, x1, z1, y1, s, col);
  }
  boxM(m, col) {
    const P = GB.CUBE.map(q => GB.V.set(q[0], q[1], q[2]).applyMatrix4(m).toArray());
    for (const f of GB.FACES) this.quad(P[f[0]], P[f[1]], P[f[2]], P[f[3]], null, col);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.k > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); return g;
  }
}
GB.CUBE = [[-.5, -.5, .5], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5], [-.5, -.5, -.5], [.5, -.5, -.5], [.5, .5, -.5], [-.5, .5, -.5]];
GB.FACES = [[0, 1, 2, 3], [1, 5, 6, 2], [5, 4, 7, 6], [4, 0, 3, 7], [3, 2, 6, 7], [4, 5, 1, 0]];
GB.V = new THREE.Vector3();
const _m4 = () => new THREE.Matrix4();
function C3(hex) { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }
// box from centre + size with optional rotations (rx, ry, rz)
function TRS(x, y, z, sx, sy, sz, rx, ry, rz) { return _m4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), new THREE.Vector3(sx, sy, sz)); }
// box stretched between two points
function LIMB(ax, ay, az, bx, by, bz, t, t2) {
  const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), d = b.clone().sub(a), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
  return _m4().compose(a.add(b).multiplyScalar(0.5), q, new THREE.Vector3(t, t2 || t, len));
}
function frus(gb, ax, az, s0, y0, bx, bz, s1, y1, vr, col) {
  const a = [[ax - s0, az + s0], [ax + s0, az + s0], [ax + s0, az - s0], [ax - s0, az - s0]], b = [[bx - s1, bz + s1], [bx + s1, bz + s1], [bx + s1, bz - s1], [bx - s1, bz - s1]];
  const nu = Math.max(1, Math.round(s0 * 2 / vr)), nv = Math.max(1, Math.round((y1 - y0) / vr));
  for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; gb.quad([a[k][0], y0, a[k][1]], [a[k2][0], y0, a[k2][1]], [b[k2][0], y1, b[k2][1]], [b[k][0], y1, b[k][1]], [0, 0, nu, nv], col); }
}


// ---- extra modelling tools ----
const I4 = new THREE.Matrix4();
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
GB.N3 = new THREE.Matrix3();
// append any three.js geometry, transformed by matrix m, with one vertex colour
GB.prototype.addGeo = function (geo, m, col) {
  m = m || I4; const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, base = this.k, nm = GB.N3.getNormalMatrix(m), v = GB.V, flip = m.determinant() < 0;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); const x = v.x, y = v.y, z = v.z; v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); this.v(x, y, z, v.x, v.y, v.z, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, col); }
  const ix = geo.index ? geo.index.array : null, cnt = ix ? ix.length : p.count;
  for (let i = 0; i < cnt; i += 3) { const a = ix ? ix[i] : i, b = ix ? ix[i + 1] : i + 1, c = ix ? ix[i + 2] : i + 2; if (flip) this.i.push(base + a, base + c, base + b); else this.i.push(base + a, base + b, base + c); }
  geo.dispose(); return this;
};
// split a big merged geometry into map tiles so the renderer can skip what is out of view
GB.prototype.buildChunks = function (size) {
  const P = this.p, I = this.i, tiles = new Map();
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, cx = (P[a] + P[b] + P[c]) / 3, cz = (P[a + 2] + P[b + 2] + P[c + 2]) / 3, key = Math.floor(cx / size) + ',' + Math.floor(cz / size);
    let g = tiles.get(key); if (!g) { g = { gb: new GB(), map: new Map() }; tiles.set(key, g); }
    for (let q = 0; q < 3; q++) { const o = I[t + q]; let ni = g.map.get(o); if (ni === undefined) { ni = g.gb.v(P[o * 3], P[o * 3 + 1], P[o * 3 + 2], this.n[o * 3], this.n[o * 3 + 1], this.n[o * 3 + 2], this.u[o * 2], this.u[o * 2 + 1], null); g.gb.c[ni * 3] = this.c[o * 3]; g.gb.c[ni * 3 + 1] = this.c[o * 3 + 1]; g.gb.c[ni * 3 + 2] = this.c[o * 3 + 2]; g.map.set(o, ni); } g.gb.i.push(ni); }
  }
  const out = []; for (const g of tiles.values()) { const geo = g.gb.build(); geo.computeBoundingSphere(); out.push(geo); } return out;
};
// Smooth body shell through cross-sections. Section: {z, y, w, t, b, n, x} = position along the body, centre height,
// half-width, half-height above/below centre, corner roundness (2 = ellipse, 6 = boxy), sideways offset.
function loft(secs, o) {
  o = o || {}; const seg = o.seg || 14, sub = o.sub || 3, S = secs[0].z <= secs[secs.length - 1].z ? secs : secs.slice().reverse(), KEYS = ['y', 'w', 't', 'b', 'n', 'x'];
  const val = (s, k) => s[k] != null ? s[k] : k === 'b' ? s.t : k === 'n' ? 2.6 : 0;
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), rings = [];
  for (let i = 0; i < S.length - 1; i++) {
    const a = S[Math.max(0, i - 1)], b = S[i], c = S[i + 1], d = S[Math.min(S.length - 1, i + 2)];
    for (let k = 0; k < sub; k++) { const t = k / sub, r = { z: lerp(b.z, c.z, t) }; for (const key of KEYS) r[key] = cr(val(a, key), val(b, key), val(c, key), val(d, key), t); rings.push(r); }
  }
  { const l = S[S.length - 1], r = { z: l.z }; for (const key of KEYS) r[key] = val(l, key); rings.push(r); }
  const pos = [], uv = [], idx = [], R = rings.length;
  const ring = r => { const n = Math.max(1.6, r.n), w = Math.max(1e-3, r.w), t = Math.max(1e-3, r.t), b = Math.max(1e-3, r.b), out = []; for (let k = 0; k < seg; k++) { const a = k / seg * TAU, c = Math.cos(a), s = Math.sin(a); out.push(r.x + w * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), r.y + (s >= 0 ? t : b) * Math.sign(s) * Math.pow(Math.abs(s), 2 / n), r.z); } return out; };
  rings.forEach((r, ri) => { const q = ring(r); for (let k = 0; k < seg; k++) { pos.push(q[k * 3], q[k * 3 + 1], q[k * 3 + 2]); uv.push(k / seg, ri / (R - 1)); } });
  for (let r = 0; r < R - 1; r++) for (let k = 0; k < seg; k++) { const k2 = (k + 1) % seg, a = r * seg + k, b = r * seg + k2, c = (r + 1) * seg + k2, d = (r + 1) * seg + k; idx.push(a, b, c, a, c, d); }
  if (!o.open) for (const end of [0, R - 1]) {
    const q = ring(rings[end]), base = pos.length / 3; for (let k = 0; k < seg; k++) { pos.push(q[k * 3], q[k * 3 + 1], q[k * 3 + 2]); uv.push(0, 0); }
    pos.push(rings[end].x, rings[end].y, rings[end].z); uv.push(0, 0); const ctr = base + seg;
    for (let k = 0; k < seg; k++) { const k2 = (k + 1) % seg; if (end === 0) idx.push(ctr, base + k2, base + k); else idx.push(ctr, base + k, base + k2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function tube(pts, r, seg, closed, tseg) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(p[0], p[1], p[2])), !!closed, 'catmullrom', 0.5), tseg || Math.max(6, pts.length * 5), r, seg || 7, !!closed); }
// box-section ledge pushed out of a wall that runs from A to B
function wallBox(gb, ax, az, bx, bz, y0, y1, d, col) {
  const len = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / len * d, nz = (bx - ax) / len * d;
  gb.wall(ax + nx, az + nz, bx + nx, bz + nz, y0, y1, 0, 0, 0, 0, col);
  gb.quad([ax + nx, y1, az + nz], [bx + nx, y1, bz + nz], [bx, y1, bz], [ax, y1, az], [0, 0, 0, 0], col); gb.quad([ax, y0, az], [bx, y0, bz], [bx + nx, y0, bz + nz], [ax + nx, y0, az + nz], [0, 0, 0, 0], col);
  gb.wall(ax, az, ax + nx, az + nz, y0, y1, 0, 0, 0, 0, col); gb.wall(bx + nx, bz + nz, bx, bz, y0, y1, 0, 0, 0, 0, col);
}
// cylinder (ra at A, rb at B) or capsule between two points
function rodGeo(ax, ay, az, bx, by, bz, ra, rb, seg, cap) {
  const a = V3(ax, ay, az), b = V3(bx, by, bz), d = b.clone().sub(a), len = d.length();
  const g = cap ? new THREE.CapsuleGeometry(ra, len, 4, seg || 10) : new THREE.CylinderGeometry(rb == null ? ra : rb, ra, len, seg || 10);
  g.applyMatrix4(new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1))); return g;
}
// studio-like reflection environment with a ring of warm lamps, used by paint, chrome and glass
function makeEnv(renderer) {
  const pm = new THREE.PMREMGenerator(renderer), sc = new THREE.Scene(), g = new THREE.SphereGeometry(40, 32, 16), col = [], p = g.attributes.position, c = new THREE.Color(), h = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 40; if (y > 0) c.setRGB(0.2, 0.25, 0.36).lerp(h.setRGB(0.85, 0.8, 0.75), Math.pow(1 - y, 5)); else c.setRGB(0.07, 0.065, 0.06).lerp(h.setRGB(0.42, 0.38, 0.34), Math.pow(1 + y, 7)); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const card = (az, el, s, r, gg, b) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, gg, b) })); m.position.set(Math.cos(az) * Math.cos(el) * 30, Math.sin(el) * 30, Math.sin(az) * Math.cos(el) * 30); sc.add(m); };
  for (let k = 0; k < 8; k++) card(k / 8 * TAU + 0.3, 0.45 + (k % 2) * 0.28, 1.5, 16, 10, 5);
  card(1, 1.25, 5, 3.4, 3.8, 4.4);
  const tex = pm.fromScene(sc, 0.03).texture; pm.dispose(); return tex;
}

// ---- 04-build.js ----
// ===== World geometry =====
const W = { scene: null, night: 1, t: 0, env: null, envName: 'night', tiles: [], tileT: 0, pbr: [], dm: new THREE.Object3D(), tables: [], shadowOn: false, shadowAt: null, shadowWant: true };
const ENVS = {
  night: { top: 0x04060d, hor: 0x241c2a, fog: 0x15131f, fn: 70, ff: 850, hs: 0x44548a, hg: 0x8a6240, hi: 2.0, sc: 0x8fa6ff, si: 0.35, sd: [-0.5, 0.42, 0.55], n: 1, ex: 1.05 },
  dusk: { top: 0x18224d, hor: 0xd9805a, fog: 0x5f4f66, fn: 110, ff: 1150, hs: 0x6672b8, hg: 0x7b5b4a, hi: 1.9, sc: 0xffa96b, si: 1.5, sd: [-0.85, 0.24, 0.3], n: 0.75, ex: 1.0 },
  dawn: { top: 0x26365f, hor: 0xf0b08a, fog: 0x8a7f8f, fn: 110, ff: 1250, hs: 0x8291c9, hg: 0x86705f, hi: 2.0, sc: 0xffc79a, si: 1.7, sd: [0.85, 0.24, -0.2], n: 0.5, ex: 1.0 },
  day: { top: 0x2f6fd0, hor: 0xcfe2f3, fog: 0xbfd3e6, fn: 180, ff: 1800, hs: 0xc5d9ff, hg: 0x9a9488, hi: 2.7, sc: 0xfff0d8, si: 3.0, sd: [0.36, 1.0, 0.4], n: 0, ex: 0.95 }
};
const TODNAME = { night: 'Nuit', dusk: 'Crépuscule', dawn: 'Aube', day: 'Jour' };
const SHOPK = ['cafe', 'porte', 'rideau', 'pharma', 'boul', 'tabac', 'rideau', 'epicerie'];
const AWN = { cafe: [0.42, 0.05, 0.05], boul: [0.62, 0.42, 0.1], epicerie: [0.08, 0.34, 0.16] };

function addBuilding(g, x0, z0, x1, z1, floors, style, rng, o) {
  o = o || {}; const shops = o.shops !== false, ext = o.ext, det = shops && !!ext;
  const yS = 0.14, yF = shops ? 4.3 : 0.14, H = yF + floors * 3.2, t = 0.84 + rng() * 0.16, col = [t, t, t * 0.97], F = g.f[style], stone = [0.62 * t, 0.57 * t, 0.48 * t];
  const per = [[x0, z1, x1, z1, 'S'], [x1, z1, x1, z0, 'E'], [x1, z0, x0, z0, 'N'], [x0, z0, x0, z1, 'W']];
  for (const [ax, az, bx, bz, side] of per) {
    const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, nx = -dz, nz = dx; let us = 0, ns = 0;
    if (shops) { ns = Math.max(1, Math.round(len / 4.6)); us = Math.floor(rng() * 8); g.shop.wall(ax, az, bx, bz, yS, yF, us / 8, (us + ns) / 8, 0, 1, col); }
    const nb = Math.max(1, Math.round(len / 3)), u0 = Math.floor(rng() * 4) / 4, v0 = Math.floor(rng() * 4) / 4;
    F.wall(ax, az, bx, bz, yF, H, u0, u0 + nb / 4, v0, v0 + floors / 4, col);
    if (!det || !ext[side]) continue;
    wallBox(g.plain, ax, az, bx, bz, 4.2, 4.46, 0.2, stone);
    if (style < 2) wallBox(g.plain, ax, az, bx, bz, H - 0.28, H + 0.04, 0.3, stone);
    const bal = style === 0 ? [1, floors - 1] : (style === 1 && rng() < 0.45 ? [1] : []);
    for (const f of bal) {
      const y = yF + f * 3.2 - 0.02, px = ax + dx * 0.3, pz = az + dz * 0.3, qx = bx - dx * 0.3, qz = bz - dz * 0.3, ox = nx * 0.55, oz = nz * 0.55;
      wallBox(g.plain, px, pz, qx, qz, y - 0.14, y, 0.6, stone);
      g.rail.wall(px + ox, pz + oz, qx + ox, qz + oz, y, y + 0.95, 0, (len - 0.6) / 2.4, 0, 1); g.rail.wall(px, pz, px + ox, pz + oz, y, y + 0.95, 0, 0.23, 0, 1); g.rail.wall(qx + ox, qz + oz, qx, qz, y, y + 0.95, 0, 0.23, 0, 1);
    }
    for (let k = 0; k < ns; k++) {
      const kind = SHOPK[(us + k) % 8], w = len / ns, a = (k + 0.08) * w, b = (k + 0.92) * w, c = (k + 0.5) * w;
      if (AWN[kind]) {
        const cl = AWN[kind], p0 = [ax + dx * a, 3.55, az + dz * a], p1 = [ax + dx * b, 3.55, az + dz * b], q0 = [p0[0] + nx * 1.25, 2.98, p0[2] + nz * 1.25], q1 = [p1[0] + nx * 1.25, 2.98, p1[2] + nz * 1.25];
        g.plain.quad(q0, q1, p1, p0, [0, 0, 0, 0], cl); g.plain.quad(p0, p1, q1, q0, [0, 0, 0, 0], [cl[0] * 0.6, cl[1] * 0.6, cl[2] * 0.6]);
        g.plain.wall(q0[0], q0[2], q1[0], q1[2], 2.76, 2.98, 0, 0, 0, 0, [cl[0] * 1.15 + 0.03, cl[1] * 1.15 + 0.03, cl[2] * 1.15 + 0.03]);
        if (kind === 'cafe' && rng() < 0.4) for (const f of [0.28, 0.72]) W.tables.push({ x: ax + dx * (a + (b - a) * f) + nx * 0.8, z: az + dz * (a + (b - a) * f) + nz * 0.8, r: Math.atan2(-dz, dx) });
      } else if (kind === 'pharma') {
        const cx = ax + dx * (c + w * 0.38) + nx * 0.6, cz = az + dz * (c + w * 0.38) + nz * 0.6, ex = Math.abs(dx) * 0.04 + Math.abs(nx) * 0.3, ez = Math.abs(dz) * 0.04 + Math.abs(nz) * 0.3, tx = Math.abs(dx) * 0.04 + Math.abs(nx) * 0.09, tz = Math.abs(dz) * 0.04 + Math.abs(nz) * 0.09;
        g.lit.box(cx - tx, 3.5, cz - tz, cx + tx, 4.1, cz + tz, [0.1, 1, 0.35]); g.lit.box(cx - ex, 3.71, cz - ez, cx + ex, 3.89, cz + ez, [0.1, 1, 0.35]);
      } else if (kind === 'tabac') {
        const cx = ax + dx * (c + w * 0.38), cz = az + dz * (c + w * 0.38);
        g.lit.quad([cx + nx * 0.12, 3.8, cz + nz * 0.12], [cx + nx * 0.5, 3.36, cz + nz * 0.5], [cx + nx * 0.88, 3.8, cz + nz * 0.88], [cx + nx * 0.5, 4.24, cz + nz * 0.5], [0, 0, 0, 0], [1, 0.1, 0.06]);
      }
    }
  }
  if (style < 2) {
    const ins = 1.7, hM = 3.1, X0 = x0 + ins, X1 = x1 - ins, Z0 = z0 + ins, Z1 = z1 - ins;
    const q = [[x0, z1, x1, z1, X0, Z1, X1, Z1], [x1, z1, x1, z0, X1, Z1, X1, Z0], [x1, z0, x0, z0, X1, Z0, X0, Z0], [x0, z0, x0, z1, X0, Z0, X0, Z1]];
    for (const [ax, az, bx, bz, cx, cz, dx, dz] of q) { const nb = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 3)); g.roof.quad([ax, H, az], [bx, H, bz], [dx, H + hM, dz], [cx, H + hM, cz], [0, 0, nb / 4, 1], col); }
    g.roof.quad([X0, H + hM, Z1], [X1, H + hM, Z1], [X1, H + hM, Z0], [X0, H + hM, Z0], [0.02, 0.5, 0.02, 0.5], col);
    if (det) { // chimney stacks along the party walls, near each street front
      const y = H + hM, br = rng() < 0.5 ? [0.42, 0.3, 0.24] : [0.5, 0.47, 0.42], pot = [0.5, 0.26, 0.17], ax = (x1 - x0) < (z1 - z0);
      for (const e of [0, 1]) for (const f of [0, 1]) {
        if (rng() < 0.25) continue; const L = 3.5 + rng() * 3;
        let a0, a1, b0, b1; if (ax) { a0 = f ? x1 - ins - 0.9 : x0 + ins + 0.3; a1 = a0 + 0.6; b0 = e ? z1 - ins - 1 - L : z0 + ins + 1; b1 = b0 + L; g.plain.box(a0, y, b0, a1, y + 1.5, b1, br); for (let p = b0 + 0.4; p < b1 - 0.3; p += 0.75) g.plain.box(a0 + 0.14, y + 1.5, p, a0 + 0.46, y + 1.95, p + 0.32, pot); }
        else { a0 = f ? z1 - ins - 0.9 : z0 + ins + 0.3; a1 = a0 + 0.6; b0 = e ? x1 - ins - 1 - L : x0 + ins + 1; b1 = b0 + L; g.plain.box(b0, y, a0, b1, y + 1.5, a1, br); for (let p = b0 + 0.4; p < b1 - 0.3; p += 0.75) g.plain.box(p, y + 1.5, a0 + 0.14, p + 0.32, y + 1.95, a0 + 0.46, pot); }
      }
    }
  } else g.roof.quad([x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0], [0.02, 0.5, 0.02, 0.5], [0.55, 0.55, 0.55]);
}

function genCity(g, lamps, trees) {
  g.asph.top(CX0, CZ0, CX1, RIV0, 0, 9); g.asph.top(CX0, RIV1, CX1, CZ1, 0, 9);
  const F = 4200;
  g.grass.top(-F, CZ0 - F, F, CZ0, -0.3, 30); g.grass.top(-F, CZ1, F, CZ1 + F, -0.3, 30); g.grass.top(-F, CZ0, CX0, CZ1, -0.3, 30); g.grass.top(CX1, CZ0, F, CZ1, -0.3, 30);
  const wl = (x0, z0, x1, z1) => g.conc.box(x0, 0, z0, x1, 5.5, z1, [0.8, 0.8, 0.82], 6);
  wl(CX0 - 0.6, CZ0 - 0.6, CX1 + 0.6, CZ0); wl(CX0 - 0.6, CZ0, CX0, CZ1); wl(CX1, CZ0, CX1 + 0.6, CZ1);
  wl(CX0 - 0.6, CZ1, X[IH] - 13.5, CZ1 + 0.6); wl(X[IH] + 13.5, CZ1, CX1 + 0.6, CZ1 + 0.6);
  const slab = [0.8, 0.8, 0.82], kerb = [1, 1, 1], kw = 0.26, plq = (k, ax, az, bx, bz) => { const u = (k % 4) / 4, v = 1 - Math.floor(k / 4) / 8; g.plaq.wall(ax, az, bx, bz, 3.05, 3.5, u, u + 0.25, v - 0.125, v); };
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const c = CELL[i + ',' + j], x0 = X[i] + XW[i], x1 = X[i + 1] - XW[i + 1], z0 = Z[j] + ZW[j], z1 = Z[j + 1] - ZW[j + 1];
    if (c && c.t === 'water') { g.pave.box(x0, 0, z0, x1, 0.14, RIV0, slab, 2.4); g.pave.box(x0, 0, RIV1, x1, 0.14, z1, slab, 2.4); g.pave.top(x0, z0, x1, z0 + kw, 0.148, 2.4, kerb); g.pave.top(x0, z1 - kw, x1, z1, 0.148, 2.4, kerb); continue; }
    g.pave.box(x0, 0, z0, x1, 0.14, z1, slab, 2.4);
    g.pave.top(x0, z0, x1, z0 + kw, 0.148, 2.4, kerb); g.pave.top(x0, z1 - kw, x1, z1, 0.148, 2.4, kerb); g.pave.top(x0, z0 + kw, x0 + kw, z1 - kw, 0.148, 2.4, kerb); g.pave.top(x1 - kw, z0 + kw, x1, z1 - kw, 0.148, 2.4, kerb);
    if (c && c.t === 'park') {
      g.grass.top(x0 + SW, z0 + SW, x1 - SW, z1 - SW, 0.2, 8);
      const fc = [0.05, 0.12, 0.07]; g.plain.box(x0 + SW, 0.14, z0 + SW, x1 - SW, 1.2, z0 + SW + 0.08, fc); g.plain.box(x0 + SW, 0.14, z1 - SW - 0.08, x1 - SW, 1.2, z1 - SW, fc); g.plain.box(x0 + SW, 0.14, z0 + SW, x0 + SW + 0.08, 1.2, z1 - SW, fc); g.plain.box(x1 - SW - 0.08, 0.14, z0 + SW, x1 - SW, 1.2, z1 - SW, fc);
      const r = mulberry32(i * 31 + j); for (let k = 0; k < 46; k++) trees.push({ x: lerp(x0 + SW + 4, x1 - SW - 4, r()), z: lerp(z0 + SW + 4, z1 - SW - 4, r()), s: 0.9 + r() * 0.7 });
    }
    if (!c) { // street plaques at the four corners of the block
      const R = cellR(i, j), e = 0.04, d = 1.3, w = 0.9, hS = j + 1, hN = j, vW = NZ + 2 + i, vE = NZ + 3 + i;
      plq(hS, R.x0 + d, R.z1 + e, R.x0 + d + w, R.z1 + e); plq(hS, R.x1 - d - w, R.z1 + e, R.x1 - d, R.z1 + e); plq(hN, R.x1 - d, R.z0 - e, R.x1 - d - w, R.z0 - e); plq(hN, R.x0 + d + w, R.z0 - e, R.x0 + d, R.z0 - e);
      plq(vE, R.x1 + e, R.z1 - d, R.x1 + e, R.z1 - d - w); plq(vE, R.x1 + e, R.z0 + d + w, R.x1 + e, R.z0 + d); plq(vW, R.x0 - e, R.z0 + d, R.x0 - e, R.z0 + d + w); plq(vW, R.x0 - e, R.z1 - d - w, R.x0 - e, R.z1 - d);
    }
  }
  const rng = mulberry32(7501);
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    if (CELL[i + ',' + j]) continue;
    const R = cellR(i, j), ring = Math.min(i, NX - 2 - i, j, NZ - 2 - j), ax = (R.x1 - R.x0) >= (R.z1 - R.z0), L = ax ? R.x1 - R.x0 : R.z1 - R.z0;
    let a = 0;
    while (a < L - 1) {
      let w = 18 + rng() * 20; if (L - a - w < 14) w = L - a;
      const r = rng(), first = a === 0, last = a + w >= L - 0.01; let style, floors;
      if (ring === 0) { style = r < 0.55 ? 2 : 1; floors = style === 2 ? 7 + Math.floor(rng() * 9) : 4 + Math.floor(rng() * 3); }
      else if (ring === 1) { style = r < 0.5 ? 1 : r < 0.85 ? 0 : 2; floors = style === 2 ? 6 + Math.floor(rng() * 5) : 5 + Math.floor(rng() * 2); }
      else { style = r < 0.78 ? 0 : 1; floors = 5 + Math.floor(rng() * 2); }
      if (ax) addBuilding(g, R.x0 + a, R.z0, R.x0 + a + w, R.z1, floors, style, rng, { ext: { S: 1, N: 1, W: first, E: last } });
      else addBuilding(g, R.x0, R.z0 + a, R.x1, R.z0 + a + w, floors, style, rng, { ext: { W: 1, E: 1, N: first, S: last } });
      a += w;
    }
  }
  for (let k = 0; k < 70; k++) {
    const side = Math.floor(rng() * 3.4), d = 50 + rng() * 420, w = 18 + rng() * 22, dp = 14 + rng() * 14; let x, z;
    if (side === 0) { x = lerp(CX0, CX1, rng()); z = CZ0 - d; } else if (side === 1) { x = CX0 - d; z = lerp(CZ0, CZ1, rng()); } else if (side === 2) { x = CX1 + d; z = lerp(CZ0, CZ1, rng()); }
    else { x = lerp(CX0, CX1, rng()); z = CZ1 + d; if (Math.abs(x - X[IH]) < 170) continue; }
    addBuilding(g, x - w / 2, z - dp / 2, x + w / 2, z + dp / 2, 6 + Math.floor(rng() * 16), 2, rng, { shops: false });
  }
}

function genMarkings(g) {
  const M = g.mark, y = 0.035, Wc = [1, 1, 1];
  const hq = (x0, x1, z, w) => M.quad([x0, y, z + w / 2], [x1, y, z + w / 2], [x1, y, z - w / 2], [x0, y, z - w / 2], null, Wc);
  const vq = (z0, z1, x, w) => M.quad([x - w / 2, y, z1], [x + w / 2, y, z1], [x + w / 2, y, z0], [x - w / 2, y, z0], null, Wc);
  const dashH = (a, b, z, len, gap, w) => { for (let x = a; x + len <= b; x += len + gap) hq(x, x + len, z, w); };
  const dashV = (a, b, x, len, gap, w) => { for (let z = a; z + len <= b; z += len + gap) vq(z, z + len, x, w); };
  for (let j = 0; j < NZ; j++) {
    const hw = ZW[j], per = j === 0 || j === NZ - 1, bl = hw > 9 && !per;
    for (let i = 0; i < NX - 1; i++) {
      const a = X[i] + XW[i], b = X[i + 1] - XW[i + 1];
      if (per) { for (const s of [-1, 1]) { dashH(a, b, Z[j] + s * 4.1, 3, 7, 0.15); dashH(a, b, Z[j] + s * 7.6, 3, 7, 0.15); hq(a, b, Z[j] + s * 11.1, 0.18); } }
      else if (bl) { hq(a + 5, b - 5, Z[j] - 0.2, 0.14); hq(a + 5, b - 5, Z[j] + 0.2, 0.14); dashH(a + 5, b - 5, Z[j] - 4.4, 3, 5, 0.13); dashH(a + 5, b - 5, Z[j] + 4.4, 3, 5, 0.13); }
      else dashH(a + 5, b - 5, Z[j], 3, 4.5, 0.13);
      if (!per) for (const xc of [a + 1.2, b - 4.2]) for (let zz = Z[j] - hw + 0.6; zz + 0.5 <= Z[j] + hw - 0.6; zz += 1.05) hq(xc, xc + 3, zz + 0.25, 0.5);
    }
  }
  for (let i = 0; i < NX; i++) {
    const hw = XW[i], per = i === 0 || i === NX - 1, bl = hw > 9 && !per;
    for (let j = 0; j < NZ - 1; j++) {
      if (j === JR && !BRIDGES.has(i)) continue;
      const a = Z[j] + ZW[j], b = Z[j + 1] - ZW[j + 1];
      if (per) { for (const s of [-1, 1]) { dashV(a, b, X[i] + s * 4.1, 3, 7, 0.15); dashV(a, b, X[i] + s * 7.6, 3, 7, 0.15); vq(a, b, X[i] + s * 11.1, 0.18); } }
      else if (bl) { vq(a + 5, b - 5, X[i] - 0.2, 0.14); vq(a + 5, b - 5, X[i] + 0.2, 0.14); dashV(a + 5, b - 5, X[i] - 4.4, 3, 5, 0.13); dashV(a + 5, b - 5, X[i] + 4.4, 3, 5, 0.13); }
      else dashV(a + 5, b - 5, X[i], 3, 4.5, 0.13);
      if (!per) for (const zc of [a + 1.2, b - 4.2]) for (let xx = X[i] - hw + 0.6; xx + 0.5 <= X[i] + hw - 0.6; xx += 1.05) vq(zc, zc + 3, xx + 0.25, 0.5);
    }
  }
  const B = g.conc, bc = [0.75, 0.75, 0.76];
  for (const j of [0, NZ - 1]) for (let i = 0; i < NX - 1; i++) B.box(X[i] + XW[i] + 1, 0, Z[j] - 0.3, X[i + 1] - XW[i + 1] - 1, 0.85, Z[j] + 0.3, bc, 4);
  for (const i of [0, NX - 1]) for (let j = 0; j < NZ - 1; j++) B.box(X[i] - 0.3, 0, Z[j] + ZW[j] + 1, X[i] + 0.3, 0.85, Z[j + 1] - ZW[j + 1] - 1, bc, 4);
}

function genRiver(g, lamps) {
  const S = g.stone, sc = [0.78, 0.74, 0.66];
  const seg = (a, b) => {
    if (b - a < 1) return;
    S.box(a, 0, RIV0 - 0.25, b, 1.05, RIV0 + 0.15, sc, 2); S.box(a, 0, RIV1 - 0.15, b, 1.05, RIV1 + 0.25, sc, 2);
    S.wall(a, RIV0 + 0.15, b, RIV0 + 0.15, -5, 0, 0, (b - a) / 4, 0, 1.25, sc); S.wall(b, RIV1 - 0.15, a, RIV1 - 0.15, -5, 0, 0, (b - a) / 4, 0, 1.25, sc);
  };
  let xs = CX0; const br = [...BRIDGES].sort((a, b) => a - b);
  for (const i of br) { const bw = XW[i] + 2.6; seg(xs, X[i] - bw); xs = X[i] + bw; } seg(xs, CX1);
  for (const i of br) {
    const hw = XW[i], bw = hw + 2.6, x = X[i];
    g.asph.top(x - hw, RIV0, x + hw, RIV1, 0, 9);
    g.pave.box(x - bw, 0, RIV0, x - hw, 0.14, RIV1, [0.8, 0.8, 0.82], 2.4); g.pave.box(x + hw, 0, RIV0, x + bw, 0.14, RIV1, [0.8, 0.8, 0.82], 2.4);
    S.box(x - bw - 0.15, 0, RIV0, x - bw + 0.25, 1.05, RIV1, sc, 2); S.box(x + bw - 0.25, 0, RIV0, x + bw + 0.15, 1.05, RIV1, sc, 2);
    S.wall(x - bw - 0.15, RIV0, x - bw - 0.15, RIV1, -1.6, 0, 0, 30, 0, 0.4, sc); S.wall(x + bw + 0.15, RIV1, x + bw + 0.15, RIV0, -1.6, 0, 0, 30, 0, 0.4, sc);
    for (const zp of [-24, 24]) S.box(x - bw, -5, zp - 3, x + bw, -1.6, zp + 3, sc, 3);
    for (let z = RIV0 + 12; z < RIV1 - 6; z += 26) for (const s of [-1, 1]) lamps.push({ x: x + s * (hw + 2.2), z, h: 5.4, ox: -s * 1.3, oz: 0, c: 1 });
  }
}

function genLampsTrees(lamps, trees) {
  const wallOf = (ci, cj, x, z, ry) => (ci >= 0 && ci < NX - 1 && cj >= 0 && cj < NZ - 1 && !CELL[ci + ',' + cj]) ? { x, z, ry } : null;
  for (let j = 0; j < NZ; j++) {
    const hw = ZW[j], per = j === 0 || j === NZ - 1; let side = j % 2 ? 1 : -1;
    for (let i = 0; i < NX - 1; i++) {
      const a = X[i] + XW[i], b = X[i + 1] - XW[i + 1];
      if (per) { for (let x = a + 12; x < b - 6; x += 44) { lamps.push({ x, z: Z[j], h: 11, ox: 0, oz: -2.6, c: 0 }); lamps.push({ x, z: Z[j], h: 11, ox: 0, oz: 2.6, c: 0 }); } continue; }
      for (let x = a + 9; x < b - 6; x += 27) { side = -side; lamps.push({ x, z: Z[j] + side * (hw + 0.8), h: 7.6, ox: 0, oz: -side * 1.6, c: hw > 6 ? 1 : 0, wall: wallOf(i, side > 0 ? j : j - 1, x, Z[j] + side * (hw + SW - 0.07), side > 0 ? Math.PI : 0) }); }
      if (HB.has(j)) for (let x = a + 5; x < b - 4; x += 12.5) for (const s of [-1, 1]) trees.push({ x, z: Z[j] + s * (hw + 1.9), s: 1 });
      if (j === JR || j === JR + 1) { const zr = j === JR ? RIV0 - 1.5 : RIV1 + 1.5; for (let x = a + 6; x < b - 4; x += 15) trees.push({ x, z: zr, s: 1.1 }); }
    }
  }
  for (let i = 0; i < NX; i++) {
    const hw = XW[i], per = i === 0 || i === NX - 1; let side = i % 2 ? 1 : -1;
    for (let j = 0; j < NZ - 1; j++) {
      if (j === JR) continue;
      const a = Z[j] + ZW[j], b = Z[j + 1] - ZW[j + 1];
      if (per) { for (let z = a + 12; z < b - 6; z += 44) { lamps.push({ x: X[i], z, h: 11, ox: -2.6, oz: 0, c: 0 }); lamps.push({ x: X[i], z, h: 11, ox: 2.6, oz: 0, c: 0 }); } continue; }
      for (let z = a + 9; z < b - 6; z += 27) { side = -side; lamps.push({ x: X[i] + side * (hw + 0.8), z, h: 7.6, ox: -side * 1.6, oz: 0, c: hw > 6 ? 1 : 0, wall: wallOf(side > 0 ? i : i - 1, j, X[i] + side * (hw + SW - 0.07), z, side > 0 ? -Math.PI / 2 : Math.PI / 2) }); }
      if (VB.has(i)) for (let z = a + 5; z < b - 4; z += 12.5) for (const s of [-1, 1]) trees.push({ x: X[i] + s * (hw + 1.9), z, s: 1 });
    }
  }
}

function genStation(g, cx, cz, obs, glows, scene) {
  const P = g.plain, Wt = [0.9, 0.91, 0.93], Dk = [0.1, 0.11, 0.13], Ac = C3(0xd9541e);
  P.box(cx - 11, 5.0, cz - 6, cx + 11, 5.6, cz + 6, Wt); P.box(cx - 11.1, 5.12, cz - 6.1, cx + 11.1, 5.4, cz + 6.1, Ac);
  g.lit.quad([cx - 11, 5.0, cz - 6], [cx + 11, 5.0, cz - 6], [cx + 11, 5.0, cz + 6], [cx - 11, 5.0, cz + 6], null, [1, 0.97, 0.9]);
  for (const s of [-1, 1]) {
    const ix = cx + s * 5.5; P.box(ix - 0.6, 0, cz - 3.2, ix + 0.6, 0.18, cz + 3.2, [0.6, 0.6, 0.6]);
    for (const zz of [-1.5, 1.5]) { P.box(ix - 0.42, 0.18, cz + zz - 0.3, ix + 0.42, 1.75, cz + zz + 0.3, Wt); g.lit.quad([ix - 0.3, 1.2, cz + zz + 0.31], [ix + 0.3, 1.2, cz + zz + 0.31], [ix + 0.3, 1.6, cz + zz + 0.31], [ix - 0.3, 1.6, cz + zz + 0.31], null, [0.3, 0.9, 1]); }
    for (const zz of [-2.9, 2.9]) P.box(ix - 0.2, 0.18, cz + zz - 0.2, ix + 0.2, 5.0, cz + zz + 0.2, Dk);
    glows.push({ x: cx + s * 5.5, y: 4.7, z: cz, c: 2, s: 5 });
  }
  P.box(cx - 9, 0, cz - 19, cx + 9, 3.8, cz - 11, [0.75, 0.75, 0.74]);
  g.shop.wall(cx - 9, cz - 10.95, cx + 9, cz - 10.95, 0.1, 3.5, 0.875, 1.375, 0, 1);
  obs.push({ x0: cx - 9.6, x1: cx + 9.6, z0: cz - 19.6, z1: cz - 10.4 });
  const tx = cx + 16, tz = cz + 12; P.box(tx - 0.25, 0, tz - 0.25, tx + 0.25, 7, tz + 0.25, Dk);
  const st = signTex(['SP98   2,04', 'SP95-E10   1,96', 'GAZOLE   1,83'], { bg: '#101216', fg: '#ffe14a', w: 256, h: 256, border: false });
  const sm = new THREE.MeshBasicMaterial({ map: st });
  for (const ry of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), sm); m.position.set(tx + Math.sin(ry) * 0.3, 5.4, tz + Math.cos(ry) * 0.3); m.rotation.y = ry; scene.add(m); }
  W.pools.push({ x: cx, z: cz, r: 20, c: 2 });
}

function addSign(scene, lines, x, y, z, w, h, ry, o) {
  const t = signTex(lines, o), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: (o && o.glow) || 0.3 }));
  m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
}

function genEiffel(g, scene, glows, reds) {
  const c = cellC(2, 7), ex = c.x, ez = c.z, T = g.lat, sp = y => 33 - 0.3254 * y + 0.000987 * y * y, hs = y => 7 - 0.033 * y, ys = [0, 14, 28, 43, 58, 63, 78, 93, 108, 122];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    for (let k = 0; k < ys.length - 1; k++) { const a = ys[k], b = ys[k + 1]; if (a === 58) continue; frus(T, ex + sx * sp(a), ez + sz * sp(a), hs(a), a, ex + sx * sp(b), ez + sz * sp(b), hs(b), b, 3.2); }
    CELL['2,7'].obs.push({ x0: ex + sx * 33 - 8, x1: ex + sx * 33 + 8, z0: ez + sz * 33 - 8, z1: ez + sz * 33 + 8 });
  }
  // the four arches under the first platform
  for (const s of [-1, 1]) for (const ax of [0, 1]) {
    const R0 = 23, R1 = 26.5, n = 14, off = s * 34.5;
    for (let k = 0; k < n; k++) {
      const a0 = k / n * Math.PI, a1 = (k + 1) / n * Math.PI, p = (r, a) => ax ? [ex + off, 30 + Math.sin(a) * r * 0.9, ez + Math.cos(a) * r] : [ex + Math.cos(a) * r, 30 + Math.sin(a) * r * 0.9, ez + off];
      T.quad(p(R0, a0), p(R0, a1), p(R1, a1), p(R1, a0), [k, 0, k + 1, 1]);
    }
  }
  frus(T, ex, ez, 25, 57.5, ex, ez, 24.5, 63, 2.8); frus(T, ex, ez, 26, 63, ex, ez, 26, 64.6, 1.6); frus(T, ex, ez, 12, 120, ex, ez, 11.4, 124.4, 2.2); frus(T, ex, ez, 12.8, 124.4, ex, ez, 12.8, 125.8, 1.4);
  const sq = [124.4, 150, 176, 202, 226, 247];
  for (let k = 0; k < sq.length - 1; k++) { const a = sq[k], b = sq[k + 1], w = y => 2.1 + 7.4 * Math.pow((247 - y) / 122.6, 1.35); frus(T, ex, ez, w(a), a, ex, ez, w(b), b, 3); }
  frus(T, ex, ez, 3.3, 247, ex, ez, 3.3, 254, 1.7); frus(T, ex, ez, 2.2, 254, ex, ez, 1.2, 262, 1.6); frus(T, ex, ez, 0.6, 262, ex, ez, 0.15, 281, 3);
  reds.push(ex, 283, ez);
  for (const [y, r] of [[64, 25], [125, 12.5], [254, 3.3]]) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + 0.39; glows.push({ x: ex + Math.cos(a) * r * 1.2, y: y + 1.5, z: ez + Math.sin(a) * r * 1.2, c: 0, s: 1 }); }
  const bg = new THREE.PlaneGeometry(12, 520); bg.translate(0, 260, 0); bg.rotateX(Math.PI / 2);
  const bm = new THREE.MeshBasicMaterial({ map: W.TX.beam, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, color: 0xfff0c8, opacity: 0.5 });
  const beam = new THREE.Group(), b1 = new THREE.Mesh(bg, bm), b2 = new THREE.Mesh(bg, bm); b2.rotation.y = Math.PI; beam.add(b1, b2); beam.position.set(ex, 264, ez); scene.add(beam); W.beam = beam; W.beamMat = bm;
  W.eiffel = { x: ex, z: ez };
}

function genLandmarks(g, scene, glows, reds) {
  const S = g.stone, cream = [0.95, 0.9, 0.8];
  genEiffel(g, scene, glows, reds);
  { // Arc de Triomphe
    const c = cellC(2, 3), ax = c.x, az = c.z;
    S.box(ax - 22, 0.14, az - 11, ax - 7, 30, az + 11, cream, 4); S.box(ax + 7, 0.14, az - 11, ax + 22, 30, az + 11, cream, 4); S.box(ax - 22, 30, az - 11, ax + 22, 47, az + 11, cream, 4); S.box(ax - 23.2, 47, az - 12.2, ax + 23.2, 50, az + 12.2, cream, 4);
    S.box(ax - 22.6, 28.6, az - 11.6, ax + 22.6, 30.2, az + 11.6, [0.86, 0.81, 0.71], 4); S.box(ax - 22.5, 0.14, az - 11.5, ax - 6.5, 2.6, az + 11.5, [0.86, 0.81, 0.71], 4); S.box(ax + 6.5, 0.14, az - 11.5, ax + 22.5, 2.6, az + 11.5, [0.86, 0.81, 0.71], 4);
    S.quad([ax - 7, 30, az - 11], [ax + 7, 30, az - 11], [ax + 7, 30, az + 11], [ax - 7, 30, az + 11], [0, 0, 3, 5], [0.7, 0.66, 0.58]);
    CELL['2,3'].obs.push({ x0: ax - 22.6, x1: ax - 6.4, z0: az - 11.6, z1: az + 11.6 }, { x0: ax + 6.4, x1: ax + 22.6, z0: az - 11.6, z1: az + 11.6 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) glows.push({ x: ax + sx * 26, y: 1.2, z: az + sz * 15, c: 1, s: 4 });
  }
  { // Sacré-Coeur
    const c = cellC(7, 1), x = c.x, z = c.z, wh = [1, 0.99, 0.96];
    S.box(x - 22, 0.14, z - 18, x + 22, 20, z + 18, wh, 4); S.box(x - 4, 0.14, z - 30, x + 4, 60, z - 22, wh, 4); S.box(x - 9, 20, z - 9, x + 9, 31, z + 9, wh, 4);
    const dm = new THREE.MeshLambertMaterial({ color: 0xf2efe6, emissive: 0x6b4a26 }); W.uplit.push(dm);
    const dome = (dx, dy, dz, r, sy) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10, 0, TAU, 0, Math.PI / 2), dm); m.position.set(x + dx, dy, z + dz); m.scale.y = sy; scene.add(m); };
    dome(0, 31, 0, 9.5, 1.9); dome(0, 60, -26, 4.2, 1.6); for (const sx of [-1, 1]) for (const sz of [-1, 1]) dome(sx * 16, 20, sz * 12, 5, 1.5);
    CELL['7,1'].obs.push({ x0: x - 22.6, x1: x + 22.6, z0: z - 30.6, z1: z + 18.6 });
    for (const sx of [-1, 1]) glows.push({ x: x + sx * 26, y: 1.2, z: z + 22, c: 2, s: 4 });
  }
  { // Pyramide du Louvre
    const c = cellC(7, 5), geo = new THREE.ConeGeometry(25, 21, 4, 1, true); geo.rotateY(Math.PI / 4);
    const pm = new THREE.MeshLambertMaterial({ color: 0xbfd0d8, transparent: true, opacity: 0.6, emissive: 0xffc970, side: THREE.DoubleSide }); W.pyrMat = pm;
    const m = new THREE.Mesh(geo, pm); m.position.set(c.x, 10.6, c.z); scene.add(m);
    const lm = new THREE.MeshBasicMaterial({ map: W.TX.lat, alphaTest: 0.4, side: THREE.DoubleSide, color: 0x30343a }), g2 = geo.clone(), uv = g2.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 24, uv.getY(k) * 6);
    const m2 = new THREE.Mesh(g2, lm); m2.position.copy(m.position); m2.scale.setScalar(1.01); scene.add(m2);
    CELL['7,5'].obs.push({ x: c.x, z: c.z, r: 19 });
  }
  { // Notre-Dame
    const c = cellC(8, 7), x = c.x, z = c.z, st = [0.86, 0.82, 0.74], dk = [0.14, 0.17, 0.2];
    S.box(x - 32, 0.14, z - 17, x - 20, 66, z - 5, st, 4); S.box(x - 32, 0.14, z + 5, x - 20, 66, z + 17, st, 4); S.box(x - 32, 0.14, z - 5, x - 20, 42, z + 5, st, 4); S.box(x - 20, 0.14, z - 9, x + 30, 32, z + 9, st, 4);
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) S.box(x - 16 + k * 8, 0.14, z + s * 9 + (s > 0 ? 0 : -3), x - 14.6 + k * 8, 24, z + s * 9 + (s > 0 ? 3 : 0), [0.8, 0.76, 0.68], 4);
    const P = g.plain; P.quad([x - 20, 32, z + 9], [x + 30, 32, z + 9], [x + 30, 41, z], [x - 20, 41, z], null, dk); P.quad([x + 30, 32, z - 9], [x - 20, 32, z - 9], [x - 20, 41, z], [x + 30, 41, z], null, dk); P.quad([x + 30, 32, z + 9], [x + 30, 32, z - 9], [x + 30, 41, z], [x + 30, 41, z], null, dk);
    frus(P, x + 4, z, 1.8, 41, x + 4, z, 0.1, 92, 50, dk);
    CELL['8,7'].obs.push({ x0: x - 32.6, x1: x + 30.6, z0: z - 17.6, z1: z + 17.6 });
    for (const sz of [-1, 1]) glows.push({ x: x - 37, y: 1.2, z: z + sz * 11, c: 1, s: 4 });
  }
  { // Colonne de Juillet
    const c = cellC(11, 5); S.box(c.x - 3.5, 0.14, c.z - 3.5, c.x + 3.5, 5, c.z + 3.5, cream, 3);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.3, 44, 14), new THREE.MeshLambertMaterial({ color: 0x2f4a3f, emissive: 0x1a2a20 })); col.position.set(c.x, 27, c.z); scene.add(col);
    const gs = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 10), new THREE.MeshLambertMaterial({ color: 0xd9a938, emissive: 0x8a6510 })); gs.position.set(c.x, 51, c.z); scene.add(gs);
    CELL['11,5'].obs.push({ x: c.x, z: c.z, r: 5 });
  }
  { // Tour Montparnasse
    const c = cellC(5, 10), x0 = c.x - 25, x1 = c.x + 25, z0 = c.z - 16, z1 = c.z + 16, H = 209, T = g.mp;
    for (const [ax, az, bx, bz] of [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]]) { const nb = Math.round(Math.hypot(bx - ax, bz - az) / 3); T.wall(ax, az, bx, bz, 0.14, H, 0, nb / 4, 0, 16, [0.55, 0.5, 0.5]); }
    T.quad([x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0], [0.02, 0.02, 0.02, 0.02], [0.2, 0.2, 0.2]);
    CELL['5,10'].obs.push({ x0: x0 - 0.6, x1: x1 + 0.6, z0: z0 - 0.6, z1: z1 + 0.6 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) reds.push(c.x + sx * 24, H + 2, c.z + sz * 15);
  }
  { // building site
    const R = cellR(10, 0), P = g.plain, gr = C3(0x1f5c44), cc = [0.55, 0.55, 0.56];
    P.box(R.x0, 0.14, R.z0, R.x1, 2.5, R.z0 + 0.12, gr); P.box(R.x0, 0.14, R.z1 - 0.12, R.x1, 2.5, R.z1, gr); P.box(R.x0, 0.14, R.z0, R.x0 + 0.12, 2.5, R.z1, gr); P.box(R.x1 - 0.12, 0.14, R.z0, R.x1, 2.5, R.z1, gr);
    for (let k = 1; k <= 4; k++) g.conc.box(R.x0 + 22, k * 3.4, R.z0 + 26, R.x1 - 22, k * 3.4 + 0.3, R.z1 - 34, cc, 5);
    for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) { const x = lerp(R.x0 + 23, R.x1 - 23.5, a / 4), z = lerp(R.z0 + 27, R.z1 - 35, b / 3); g.conc.box(x, 0.14, z, x + 0.5, 13.6, z + 0.5, cc, 5); }
    const mx = R.x1 - 12, mz = R.z0 + 14, T = g.lat2, yl = C3(0xe0b020);
    frus(T, mx, mz, 1.1, 0, mx, mz, 1.1, 58, 2.2, yl); T.box(mx - 48, 58, mz - 0.9, mx + 14, 59.8, mz + 0.9, yl, 1.8); P.box(mx + 8, 55.5, mz - 1.4, mx + 14, 58, mz + 1.4, [0.4, 0.4, 0.42]);
    reds.push(mx, 61, mz, mx - 48, 60.5, mz);
    P.box(R.x0 + 6, 0.14, R.z1 - 10, R.x0 + 18, 2.7, R.z1 - 4, [0.85, 0.86, 0.88]); P.box(R.x0 + 6, 2.7, R.z1 - 10, R.x0 + 18, 5.3, R.z1 - 4, [0.8, 0.82, 0.86]);
    glows.push({ x: R.x0 + 12, y: 9, z: R.z1 - 14, c: 2, s: 7 }, { x: R.x1 - 16, y: 12, z: R.z0 + 40, c: 2, s: 7 });
    W.pools.push({ x: R.x0 + 12, z: R.z1 - 4, r: 22, c: 2 });
    addSign(scene, ['CHANTIER', 'Interdit au public · casque obligatoire'], (R.x0 + R.x1) / 2, 3.2, R.z1 + 0.1, 10, 3, 0, { bg: '#f2c318', fg: '#111', glow: 0.25 });
  }
  { // stations + QG sign
    const a = cellC(10, 11), b = cellC(3, 1);
    genStation(g, a.x, a.z, CELL['10,11'].obs, glows, scene); genStation(g, b.x, b.z, CELL['3,1'].obs, glows, scene);
    const q = PLACES.qg, zq = q.z - ZW[9] - SW, o = { bg: '#15100a', fg: '#ffb23f', glow: 1 };
    addSign(scene, ['LE QG', 'garage · café · mauvaises idées'], q.x, 6.2, zq + 0.24, 8, 2.2, 0, o);
    addSign(scene, ['LE', 'QG'], q.x - 6.02, 7.4, zq + 1.5, 1.8, 2.3, -Math.PI / 2, o); addSign(scene, ['LE', 'QG'], q.x - 5.98, 7.4, zq + 1.5, 1.8, 2.3, Math.PI / 2, o);
    W.pools.push({ x: q.x, z: q.z - 3, r: 11, c: 0 });
  }
}

function genHighway(g, lamps, trees, glows, scene) {
  const A = g.asph, M = g.mark, Cc = g.conc, Wc = [1, 1, 1], gc = [0.72, 0.72, 0.74], step = 10, ZEND = HP + 420, rng = mulberry32(99);
  for (let z = HZ0; z < ZEND; z += step) {
    const z2 = z + step, c1 = hcx(z), c2 = hcx(z2), w1 = hhw(Math.min(z, HP)), w2 = hhw(Math.min(z2, HP)), s = z - HZ0;
    if (z2 > HM - RB && z < HM + RB) continue;
    A.quad([c2 - w2, 0, z2], [c2 + w2, 0, z2], [c1 + w1, 0, z], [c1 - w1, 0, z], [(c2 - w2) / 9, -z2 / 9, (c2 + w2) / 9, -z / 9]);
    const strip = (d, wd) => M.quad([c2 + d - wd / 2, 0.035, z2], [c2 + d + wd / 2, 0.035, z2], [c1 + d + wd / 2, 0.035, z], [c1 - wd / 2 + d, 0.035, z], null, Wc);
    if (!(z > HP - 76 && z < HP)) {
      for (const sg of [-1, 1]) { strip(sg * 1.0, 0.2); strip(sg * 11.6, 0.2); }
      if ((Math.round(s / step) % 2) === 0) for (const sg of [-1, 1]) for (const d of [4.5, 8.0]) { const cm = lerp(c1, c2, 0.4); M.quad([cm + sg * d - 0.08, 0.035, z + 4], [cm + sg * d + 0.08, 0.035, z + 4], [c1 + sg * d + 0.08, 0.035, z], [c1 + sg * d - 0.08, 0.035, z], null, Wc); }
    }
    if ((z > HZ0 + 14 && z2 < HP - 74) || z > HP) {
      Cc.wall(c1 - 0.35, z, c2 - 0.35, z2, 0, 0.85, 0, 2, 0, 0.2, gc); Cc.wall(c2 + 0.35, z2, c1 + 0.35, z, 0, 0.85, 0, 2, 0, 0.2, gc);
      Cc.quad([c2 - 0.35, 0.85, z2], [c2 + 0.35, 0.85, z2], [c1 + 0.35, 0.85, z], [c1 - 0.35, 0.85, z], [0, 0, 0.1, 0.1], gc);
    }
    const near = Math.abs(z - HM) < RB + 170, h = s < 520 ? 4.6 : near ? 3 : z > HP - 80 ? 3 : 0.9;
    Cc.wall(c2 - w2, z2, c1 - w1, z, 0, h, 0, 2.5, 0, h / 4, gc); Cc.wall(c1 + w1, z, c2 + w2, z2, 0, h, 0, 2.5, 0, h / 4, gc);
    if (h < 1 && Math.round(s / step) % 2 === 0) for (const sg of [-1, 1]) trees.push({ x: c1 + sg * (w1 + 7 + rng() * 26), z: z + rng() * 8, s: 1 + rng() * 0.8 });
    if (s < 520 && Math.round(s / step) % 4 === 1) { lamps.push({ x: c1, z, h: 11, ox: -2.6, oz: 0, c: 0 }); lamps.push({ x: c1, z, h: 11, ox: 2.6, oz: 0, c: 0 }); }
  }
  const xr = X[IH];
  A.top(xr - RB, HM - RB, xr + RB, HM + RB, 0, 9); A.top(LX0, HM - 70, LX1, HM + 70, 0, 9);
  const wall = (ax, az, bx, bz, h) => Cc.wall(ax, az, bx, bz, 0, h, 0, Math.hypot(bx - ax, bz - az) / 4, 0, h / 4, gc);
  wall(xr + RB, HM - RB, xr + RB, HM + RB, 3); wall(xr - RB, HM - RB, xr - 13.5, HM - RB, 3); wall(xr + 13.5, HM - RB, xr + RB, HM - RB, 3); wall(xr + RB, HM + RB, xr + 13.5, HM + RB, 3); wall(xr - 13.5, HM + RB, xr - RB, HM + RB, 3);
  wall(LX0, HM - 70, LX1, HM - 70, 1.4); wall(LX1, HM + 70, LX0, HM + 70, 1.4); wall(LX0, HM + 70, LX0, HM - 70, 1.4); wall(LX1, HM - 70, LX1, HM - RB, 1.4); wall(LX1, HM + RB, LX1, HM + 70, 1.4);
  const isl = new THREE.Mesh(new THREE.CylinderGeometry(11.6, 12, 0.5, 28), W.mats.grass); isl.position.set(xr, 0.25, HM); scene.add(isl);
  g.plain.box(xr - 0.4, 0.5, HM - 4, xr + 0.4, 3.4, HM + 4, [0.9, 0.9, 0.92]);
  addSign(scene, ['MASSY'], xr - 0.42, 2, HM, 7.6, 2.4, -Math.PI / 2, { bg: '#f4f4f0', fg: '#123', glow: 0.5, border: false }); addSign(scene, ['MASSY'], xr + 0.42, 2, HM, 7.6, 2.4, Math.PI / 2, { bg: '#f4f4f0', fg: '#123', glow: 0.5, border: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lamps.push({ x: xr + sx * (RB - 2), z: HM + sz * (RB - 2), h: 11, ox: -sx * 1.8, oz: -sz * 1.8, c: 1 });
  for (const [lx, lz] of [[LX0 + 20, HM - 55], [LX0 + 90, HM - 60], [LX0 + 150, HM - 55], [LX0 + 20, HM + 60], [LX0 + 85, HM + 2], [LX0 + 150, HM + 62]]) lamps.push({ x: lx, z: lz, h: 9, ox: 1.6, oz: 0, c: 2 });
  const P = g.plain, bl = C3(0x1b5fc4), wt = [0.92, 0.93, 0.95];
  for (let k = 0; k < 4; k++) { const z = WASHZ + (k - 1.5) * 5; P.box(WASHX - 5, 0, z - 0.15, WASHX + 5, 3.6, z + 0.15, k % 2 ? wt : bl); LOTOBS.push({ x0: WASHX - 5.3, x1: WASHX + 5.3, z0: z - 0.55, z1: z + 0.55 }); }
  P.box(WASHX - 6, 3.6, WASHZ - 8.6, WASHX + 6, 4.2, WASHZ + 8.6, bl);
  g.lit.quad([WASHX - 6, 3.6, WASHZ - 8.6], [WASHX + 6, 3.6, WASHZ - 8.6], [WASHX + 6, 3.6, WASHZ + 8.6], [WASHX - 6, 3.6, WASHZ + 8.6], null, [0.92, 0.97, 1]);
  for (let k = 0; k < 3; k++) { const z = WASHZ + (k - 1) * 5; P.box(WASHX - 0.25, 0, z - 2.3, WASHX + 0.25, 1.5, z - 2.0, [0.85, 0.75, 0.1]); glows.push({ x: WASHX, y: 3.3, z, c: 2, s: 4 }); }
  addSign(scene, ['LAVAGE HAUTE PRESSION', '24 h / 24 · jetons ou carte'], WASHX + 6.05, 5.4, WASHZ, 17, 2.6, Math.PI / 2, { bg: '#1b5fc4', fg: '#fff', glow: 0.9 });
  addSign(scene, ['LAVAGE HAUTE PRESSION', '24 h / 24 · jetons ou carte'], WASHX - 6.05, 5.4, WASHZ, 17, 2.6, -Math.PI / 2, { bg: '#1b5fc4', fg: '#fff', glow: 0.9 });
  W.pools.push({ x: WASHX, z: WASHZ, r: 18, c: 2 });
  genStation(g, STMX, STMZ, LOTOBS, glows, scene);
  for (let k = 0; k < 5; k++) { const x = LX0 - 30 - rng() * 60, z = HM - 80 + k * 44; Cc.box(x - 22, 0, z - 14, x + 22, 9 + rng() * 5, z + 14, [0.6, 0.62, 0.66], 6); }
  for (let k = 0; k < 4; k++) { const x = LX0 + 10 + k * 46; Cc.box(x, 0, HM + 78, x + 38, 8 + rng() * 4, HM + 110, [0.62, 0.6, 0.58], 6); Cc.box(x, 0, HM - 112, x + 38, 8 + rng() * 4, HM - 78, [0.6, 0.6, 0.62], 6); }
  for (let k = -3; k <= 3; k++) { const x = xr + k * 8; Cc.box(x - 0.8, 0, HP - 17, x + 0.8, 0.5, HP - 8, [0.8, 0.8, 0.8], 4); P.box(x - 0.7, 0.5, HP - 15, x + 0.7, 2.8, HP - 12, k % 2 ? wt : bl); glows.push({ x, y: 5.2, z: HP - 12, c: 2, s: 4.5 }); }
  for (let k = -3; k < 3; k++) { const x = xr + k * 8 + 4; P.box(x - 3.1, 0.95, HP - 9.1, x + 3.1, 1.1, HP - 8.95, C3(0xd8261c)); g.lit.quad([x - 0.5, 4.6, HP - 18.05], [x + 0.5, 4.6, HP - 18.05], [x + 0.5, 5.4, HP - 18.05], [x - 0.5, 5.4, HP - 18.05], null, k % 2 ? [0.2, 1, 0.4] : [1, 0.2, 0.15]); }
  P.box(xr - 31, 5.6, HP - 18, xr + 31, 6.6, HP - 6, wt);
  g.lit.quad([xr - 31, 5.6, HP - 18], [xr + 31, 5.6, HP - 18], [xr + 31, 5.6, HP - 6], [xr - 31, 5.6, HP - 6], null, [0.95, 0.95, 0.9]);
  addSign(scene, ['PÉAGE', 'Lyon · Marseille · Perpignan 850 km'], xr, 8.4, HP - 18.1, 26, 3.4, Math.PI, { glow: 0.6 });
  W.pools.push({ x: xr - 12, z: HP - 22, r: 26, c: 2 }, { x: xr + 12, z: HP - 22, r: 26, c: 2 });
  const gantry = (s, side, lines) => {
    const z = HZ0 + s, c = hcx(z), x0 = side < 0 ? c - 13.5 : c + 0.6, x1 = side < 0 ? c - 0.6 : c + 13.5, gm = [0.4, 0.42, 0.45];
    P.box(x0 - 0.2, 0, z - 0.2, x0 + 0.2, 7.6, z + 0.2, gm); P.box(x1 - 0.2, 0, z - 0.2, x1 + 0.2, 7.6, z + 0.2, gm); P.box(x0, 7.2, z - 0.15, x1, 7.6, z + 0.15, gm);
    addSign(scene, lines, (x0 + x1) / 2, 6.2, z + (side < 0 ? -0.25 : 0.25), 11.5, 3.6, side < 0 ? Math.PI : 0, { glow: 0.35 });
  };
  gantry(150, -1, ['A6', 'MASSY · PALAISEAU', 'LYON · BORDEAUX']); gantry(1150, -1, ['MASSY 300 m', 'Lavage haute pression · Station']); gantry(2020, -1, ['PÉAGE 300 m', 'Préparez votre ticket']);
  gantry(1360, 1, ['PARIS', "Porte d'Orléans"]); gantry(260, 1, ["PARIS · Porte d'Orléans", 'Périphérique 50']);
  addSign(scene, ['A6', 'Massy · Lyon'], X[IH] - 4.8, 6.2, Z[NZ - 1] - 60, 8, 3, Math.PI, { glow: 0.35 });
  P.box(X[IH] - 9.4, 0, Z[NZ - 1] - 60.2, X[IH] - 9, 7.4, Z[NZ - 1] - 59.8, [0.4, 0.42, 0.45]); P.box(X[IH] - 9.4, 7, Z[NZ - 1] - 60.15, X[IH] - 0.4, 7.4, Z[NZ - 1] - 59.85, [0.4, 0.42, 0.45]);
}

// group items by map tile and build one instanced mesh (or point cloud) per tile
function tileGroups(items, size) { const m = new Map(); for (const it of items) { const k = Math.floor(it.x / size) + ',' + Math.floor(it.z / size); let a = m.get(k); if (!a) m.set(k, a = []); a.push(it); } return [...m.values()]; }
function addTile(o, bs, far, night) { o.matrixAutoUpdate = false; o.updateMatrix(); W.scene.add(o); W.tiles.push({ o, x: bs.center.x, z: bs.center.z, r: bs.radius, far: far || 0, night: !!night }); }
function instTiles(items, geo, mat, set, far, night) {
  const out = [];
  for (const a of tileGroups(items, 430)) { const im = new THREE.InstancedMesh(geo, mat, a.length); a.forEach((it, n) => set(im, n, it, W.dm)); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); addTile(im, im.boundingSphere, far, night); out.push(im); }
  return out;
}
function pointTiles(items, mat, far, night) {
  for (const a of tileGroups(items, 430)) { const p = [], c = []; for (const it of a) { p.push(it.x, it.y, it.z); c.push(it.col[0], it.col[1], it.col[2]); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.computeBoundingSphere(); addTile(new THREE.Points(geo, mat), geo.boundingSphere, far, night); }
}

function buildWorld(renderer) {
  ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = W.scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x13131f, 70, 850);
  const names = HNAME.concat(['', ''], VNAME);
  const TX = W.TX = {
    f: [paintFacade(0, 101), paintFacade(1, 202), paintFacade(2, 303)], shop: paintShops(404), roof: paintRoof(505), asph: paintAsphalt(), pave: paintPave(), grass: paintGrass(), stone: paintStone(), conc: paintConcrete(), water: paintWater(),
    glow: paintRadial(64, [[0, 'rgba(255,255,255,1)'], [0.22, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']]), pool: paintRadial(128, [[0, 'rgba(255,255,255,.8)'], [0.45, 'rgba(255,255,255,.28)'], [1, 'rgba(255,255,255,0)']]), lat: paintLattice(), beam: paintBeam(),
    blob: paintRadial(64, [[0, 'rgba(255,255,255,.8)'], [0.55, 'rgba(255,255,255,.4)'], [1, 'rgba(255,255,255,0)']]), rail: paintRail(), plaq: paintPlaques(names), streak: paintStreak(), cloud: paintClouds(), moon: paintMoon()
  };
  W.pbr = []; W.envTex = makeEnv(renderer);
  const L = o => new THREE.MeshLambertMaterial(o);
  const M = W.mats = {
    f: TX.f.map(t => L({ map: t.map, emissiveMap: t.emi, emissive: 0xffffff, vertexColors: true })),
    shop: L({ map: TX.shop.map, emissiveMap: TX.shop.emi, emissive: 0xffffff, vertexColors: true }), roof: L({ map: TX.roof.map, emissiveMap: TX.roof.emi, emissive: 0xffffff, vertexColors: true }),
    asph: L({ map: TX.asph }), pave: L({ map: TX.pave, vertexColors: true }), grass: L({ map: TX.grass }), stone: L({ map: TX.stone, vertexColors: true, emissive: 0x6b4a26 }), conc: L({ map: TX.conc, vertexColors: true }),
    mark: L({ color: 0xd4d4cc, emissive: 0x1c1c1a }), water: L({ map: TX.water.map, emissiveMap: TX.water.emi, emissive: 0xffffff }),
    lat: new THREE.MeshBasicMaterial({ map: TX.lat, alphaTest: 0.4, side: THREE.DoubleSide, fog: false, color: 0xffb648 }),
    lat2: L({ map: TX.lat, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true }),
    plain: L({ vertexColors: true }), lit: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    rail: L({ map: TX.rail, alphaTest: 0.45, side: THREE.DoubleSide, color: 0x9a9a9a }), plaq: L({ map: TX.plaq, emissive: 0xffffff, emissiveMap: TX.plaq, emissiveIntensity: 0.12 })
  };
  M.mp = L({ map: TX.f[2].map, emissiveMap: TX.f[2].emi, emissive: 0xffffff, vertexColors: true, fog: false });
  W.emis = [...M.f, M.shop, M.roof, M.mp]; W.uplit = [M.stone]; W.pools = [];
  const g = { f: [new GB(), new GB(), new GB()], shop: new GB(), roof: new GB(), asph: new GB(), pave: new GB(), grass: new GB(), stone: new GB(), conc: new GB(), mark: new GB(), lat: new GB(), lat2: new GB(), plain: new GB(), lit: new GB(), mp: new GB(), rail: new GB(), plaq: new GB() };
  const lamps = [], trees = [], glows = [], reds = [];
  genCity(g, lamps, trees); genMarkings(g); genRiver(g, lamps); genLampsTrees(lamps, trees); genLandmarks(g, scene, glows, reds); genHighway(g, lamps, trees, glows, scene);
  const WHOLE = new Set(['asph', 'grass', 'lat', 'lat2', 'mp']), CAST = new Set(['f', 'shop', 'roof', 'stone', 'conc', 'plain', 'mp']), RECV = new Set(['asph', 'pave', 'f', 'shop', 'mark', 'grass', 'stone', 'conc', 'plain', 'roof']);
  for (const k in g) {
    const list = Array.isArray(g[k]) ? g[k] : [g[k]];
    list.forEach((gb, n) => {
      if (!gb.k) return; const mat = Array.isArray(M[k]) ? M[k][n] : M[k];
      if (WHOLE.has(k)) { const m = new THREE.Mesh(gb.build(), mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = CAST.has(k); m.receiveShadow = RECV.has(k); scene.add(m); }
      else for (const geo of gb.buildChunks(430)) { const m = new THREE.Mesh(geo, mat); m.castShadow = CAST.has(k); m.receiveShadow = RECV.has(k); addTile(m, geo.boundingSphere, k === 'lit' ? 500 : 0); }
    });
  }
  // water
  const wm = new THREE.Mesh(new THREE.PlaneGeometry(CX1 - CX0, RIV1 - RIV0).rotateX(-Math.PI / 2), M.water); wm.position.set(0, -4.5, (RIV0 + RIV1) / 2);
  { const uv = wm.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 60, uv.getY(k) * 5); }
  scene.add(wm);
  // street lamps: posts, lanterns, glow, light pools on the road, washes on the façades, reflections on the wet road
  const LC = [C3(0xffa64d), C3(0xffd6a0), C3(0xe4ecff)], dm = W.dm, tc = new THREE.Color();
  { const p = new GB(), l = new GB(), dk = [0.06, 0.08, 0.07];
    p.addGeo(new THREE.CylinderGeometry(0.055, 0.09, 7.0, 5).translate(0, 3.5, 0), I4, dk); p.addGeo(new THREE.CylinderGeometry(0.12, 0.15, 1.0, 5).translate(0, 0.5, 0), I4, dk);
    p.addGeo(tube([[0, 6.6, 0], [0.25, 7.25, 0], [0.9, 7.5, 0], [1.6, 7.42, 0]], 0.04, 4, false, 6), I4, dk); p.boxM(TRS(1.6, 7.42, 0, 0.62, 0.12, 0.3), dk); l.boxM(TRS(1.6, 7.35, 0, 0.5, 0.04, 0.22), [1, 1, 1]);
    const pm = noRefl(L({ vertexColors: true })), lm = W.lanternMat = noRefl(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const set = (im, n, it) => { const r = Math.hypot(it.ox, it.oz) || 1.6; dm.position.set(it.x, 0, it.z); dm.rotation.set(0, Math.atan2(-it.oz, it.ox), 0); dm.scale.set(r / 1.6, it.h / 7.42, 1); dm.updateMatrix(); im.setMatrixAt(n, dm.matrix); };
    instTiles(lamps, p.build(), pm, set); instTiles(lamps, l.build(), lm, (im, n, it) => { set(im, n, it); tc.setRGB(LC[it.c][0], LC[it.c][1], LC[it.c][2]); im.setColorAt(n, tc); }, 0, true);
  }
  const gp = lamps.map(l => ({ x: l.x + l.ox, y: l.h - 0.12, z: l.z + l.oz, col: LC[l.c] })), gp2 = glows.map(q => ({ x: q.x, y: q.y, z: q.z, col: LC[q.c] }));
  const pmat = (size, o) => new THREE.PointsMaterial(Object.assign({ size, map: TX.glow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: true }, o || {}));
  W.glowMats = [pmat(4.2), pmat(7)]; pointTiles(gp, W.glowMats[0], 900, true); pointTiles(gp2, W.glowMats[1], 1400, true);
  W.reflMat = pmat(12, { map: TX.streak, depthTest: false, stencilWrite: true, stencilWriteMask: 0, stencilFunc: THREE.EqualStencilFunc, stencilRef: 1 });
  pointTiles(lamps.map(l => ({ x: l.x + l.ox, y: -(l.h - 0.12), z: l.z + l.oz, col: LC[l.c] })), W.reflMat, 0, true);
  { const rp = [], rc = []; for (let k = 0; k < reds.length; k += 3) { rp.push(reds[k], reds[k + 1], reds[k + 2]); rc.push(1, 0.1, 0.08); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3)); W.blink = pmat(9); const p = new THREE.Points(geo, W.blink); p.frustumCulled = false; scene.add(p); }
  for (const l of lamps) W.pools.push({ x: l.x + l.ox * 1.7, z: l.z + l.oz * 1.7, r: l.h * 1.9, c: l.c });
  W.poolMat = new THREE.MeshBasicMaterial({ map: TX.pool, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.5 });
  instTiles(W.pools, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), W.poolMat, (im, n, p) => { dm.position.set(p.x, 0.17, p.z); dm.rotation.set(0, 0, 0); dm.scale.set(p.r, 1, p.r); dm.updateMatrix(); im.setMatrixAt(n, dm.matrix); tc.setRGB(LC[p.c][0], LC[p.c][1], LC[p.c][2]); im.setColorAt(n, tc); }, 0, true).forEach(m => { m.renderOrder = 2; });
  W.washMat = new THREE.MeshBasicMaterial({ map: TX.pool, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.3 });
  instTiles(lamps.filter(l => l.wall).map(l => ({ x: l.wall.x, z: l.wall.z, ry: l.wall.ry, c: l.c })), new THREE.PlaneGeometry(1, 1), W.washMat, (im, n, p) => { dm.position.set(p.x, 5.6, p.z); dm.rotation.set(0, p.ry, 0); dm.scale.set(17, 15, 1); dm.updateMatrix(); im.setMatrixAt(n, dm.matrix); tc.setRGB(LC[p.c][0], LC[p.c][1], LC[p.c][2]); im.setColorAt(n, tc); }, 0, true).forEach(m => { m.renderOrder = 2; });
  // trees
  { const rt = mulberry32(5); for (const t of trees) { t.th = 3.8 + rt() * 1.6; t.cy = (2.3 + rt() * 0.8) * t.s; t.ry = rt() * 6; t.g = [0.05 + rt() * 0.04, 0.13 + rt() * 0.08, 0.04 + rt() * 0.03]; t.o = [(rt() - 0.5) * 2.2, (rt() - 0.5) * 2.2]; }
    const lm = noRefl(L({ color: 0xffffff }));
    instTiles(trees, new THREE.CylinderGeometry(0.17, 0.27, 1, 6).translate(0, 0.5, 0), noRefl(L({ color: 0x3a3029 })), (im, n, t) => { dm.position.set(t.x, 0.1, t.z); dm.rotation.set(0, 0, 0); dm.scale.set(t.s, t.th + 1, t.s); dm.updateMatrix(); im.setMatrixAt(n, dm.matrix); });
    instTiles(trees, blobGeo(2, 1.3), lm, (im, n, t) => { dm.position.set(t.x, t.th + 1.9 * t.s, t.z); dm.rotation.set(0, t.ry, 0); dm.scale.set(2.8 * t.s, t.cy, 2.8 * t.s); dm.updateMatrix(); im.setMatrixAt(n, dm.matrix); tc.setRGB(t.g[0], t.g[1], t.g[2]); im.setColorAt(n, tc); }).forEach(m => { m.castShadow = true; });
    instTiles(trees, blobGeo(1, 4.1), lm, (im, n, t) => { dm.position.set(t.x + t.o[0], t.th + 3.2 * t.s, t.z + t.o[1]); dm.rotation.set(0.4, t.ry * 2, 0); dm.scale.set(1.9 * t.s, t.cy * 0.7, 1.9 * t.s); dm.updateMatrix(); im.setMatrixAt(n, dm.matrix); tc.setRGB(t.g[0] * 1.2, t.g[1] * 1.2, t.g[2] * 1.2); im.setColorAt(n, tc); });
  }
  // café terraces
  { const t = new GB(), wd = [0.42, 0.3, 0.14], mt = [0.12, 0.12, 0.13];
    t.addGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 10).translate(0, 0.73, 0), I4, [0.75, 0.74, 0.7]); t.addGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 5).translate(0, 0.36, 0), I4, mt); t.addGeo(new THREE.CylinderGeometry(0.17, 0.2, 0.03, 8).translate(0, 0.02, 0), I4, mt);
    for (const s of [-1, 1]) { t.boxM(TRS(s * 0.55, 0.45, 0, 0.36, 0.04, 0.36), wd); t.boxM(TRS(s * 0.72, 0.68, 0, 0.03, 0.44, 0.36), wd); for (const q of [-1, 1]) t.boxM(TRS(s * 0.55 + q * 0.15, 0.22, 0.15 * q, 0.025, 0.44, 0.025), mt); }
    instTiles(W.tables, t.build(), noRefl(L({ vertexColors: true })), (im, n, p) => { dm.position.set(p.x, 0.14, p.z); dm.rotation.set(0, p.r, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); im.setMatrixAt(n, dm.matrix); });
  }
  // lights
  W.hemi = new THREE.HemisphereLight(0x3a4a78, 0x6b4f3a, 1.5); W.sunL = new THREE.DirectionalLight(0x8fa6ff, 0.35); scene.add(W.hemi, W.sunL, W.sunL.target);
  { const s = W.sunL.shadow, c = s.camera; s.mapSize.set(W.shadowSize || 2048, W.shadowSize || 2048); c.left = c.bottom = -210; c.right = c.top = 210; c.near = 20; c.far = 900; s.bias = -0.0008; s.normalBias = 0.2; s.autoUpdate = false; c.updateProjectionMatrix(); }
  W.head = new THREE.SpotLight(0xfff1d6, 160, 170, 0.44, 1, 1.0); scene.add(W.head, W.head.target);
  // sky, clouds, stars, sun and moon
  const sg = new THREE.SphereGeometry(1, 28, 12); sg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(sg.attributes.position.count * 3), 3));
  W.sky = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); W.sky.scale.setScalar(3900); W.sky.renderOrder = -3; W.sky.frustumCulled = false; scene.add(W.sky);
  W.cloudMat = new THREE.MeshBasicMaterial({ map: TX.cloud, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false });
  W.clouds = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 10, 0, TAU, 0, Math.PI * 0.47), W.cloudMat); W.clouds.scale.set(3700, 1500, 3700); W.clouds.renderOrder = -1; W.clouds.frustumCulled = false; scene.add(W.clouds);
  { const sp = [], rs = mulberry32(3); for (let k = 0; k < 520; k++) { const a = rs() * TAU, e = Math.asin(0.08 + rs() * 0.92), r = 3600; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); W.starMat = new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: 0xffffff, transparent: true, fog: false, depthWrite: false }); W.stars = new THREE.Points(geo, W.starMat); W.stars.frustumCulled = false; W.stars.renderOrder = -2; scene.add(W.stars); }
  W.sunS = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glow, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending })); W.sunS.scale.setScalar(520); W.sunS.renderOrder = -2; scene.add(W.sunS);
  W.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.moon, fog: false, depthWrite: false, transparent: true })); W.moon.scale.setScalar(150); W.moon.renderOrder = -2; scene.add(W.moon);
  // mission beacon
  const bcn = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: TX.beam, color: 0xffb23f, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, opacity: 0.7 }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb23f, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  ring.position.y = 0.22; bcn.add(cyl, ring); bcn.visible = false; scene.add(bcn); W.beacon = bcn; W.bcyl = cyl; W.bring = ring;
  // only the road surface shows lamp reflections
  scene.traverse(o => { const m = o.material; if (!m || m.transparent || m.isPointsMaterial || m.isSpriteMaterial || m.depthWrite === false) return; noRefl(m); });
  M.asph.stencilRef = 1; M.mark.stencilRef = 1;
  const E = ENVS.night;
  W.env = { top: new THREE.Color(E.top), hor: new THREE.Color(E.hor), fog: new THREE.Color(E.fog), hs: new THREE.Color(E.hs), hg: new THREE.Color(E.hg), sc: new THREE.Color(E.sc), fn: E.fn, ff: E.ff, hi: E.hi, si: E.si, n: E.n, ex: E.ex, sd: new THREE.Vector3(...E.sd).normalize(), live: true };
  W.renderer = renderer; applyEnv();
}

const _tc = new THREE.Color(), _tv = new THREE.Vector3();
function setEnv(name, instant) { W.envName = name; W.env.live = true; if (instant) tickEnv(100); }
function tickEnv(dt) {
  const S = W.env; if (!S.live) return;
  const T = ENVS[W.envName], a = 1 - Math.exp(-dt * 1.4);
  for (const k of ['top', 'hor', 'fog', 'hs', 'hg', 'sc']) S[k].lerp(_tc.set(T[k]), a);
  for (const k of ['fn', 'ff', 'hi', 'si', 'n', 'ex']) S[k] = lerp(S[k], T[k], a);
  S.sd.lerp(_tv.set(T.sd[0], T.sd[1], T.sd[2]).normalize(), a).normalize();
  if (Math.abs(S.n - T.n) < 0.003 && Math.abs(S.ff - T.ff) < 2) { for (const k of ['top', 'hor', 'fog', 'hs', 'hg', 'sc']) S[k].set(T[k]); for (const k of ['fn', 'ff', 'hi', 'si', 'n', 'ex']) S[k] = T[k]; S.sd.set(T.sd[0], T.sd[1], T.sd[2]).normalize(); S.live = false; W.shadowAt = null; }
  applyEnv();
}
function applyEnv() {
  const S = W.env, sc = W.scene, n = S.n; W.night = n;
  sc.fog.color.copy(S.fog); sc.fog.near = S.fn; sc.fog.far = S.ff;
  W.hemi.color.copy(S.hs); W.hemi.groundColor.copy(S.hg); W.hemi.intensity = S.hi; W.sunL.color.copy(S.sc); W.sunL.intensity = S.si;
  const p = W.sky.geometry.attributes.position, c = W.sky.geometry.attributes.color;
  for (let k = 0; k < p.count; k++) { const y = p.getY(k); if (y <= 0) _tc.copy(S.fog); else { _tc.copy(S.hor).lerp(S.top, Math.pow(clamp(y * 1.5, 0, 1), 0.55)); if (y < 0.06) _tc.lerp(S.fog, 1 - y / 0.06); } c.setXYZ(k, _tc.r, _tc.g, _tc.b); }
  c.needsUpdate = true;
  W.starMat.opacity = n * n * 0.9; W.stars.visible = n > 0.3;
  W.cloudMat.color.copy(S.hor).lerp(_tc.set(0xffffff), 0.62 - n * 0.5); W.cloudMat.opacity = lerp(0.9, 0.3, n);
  for (const m of W.emis) m.emissiveIntensity = 0.02 + n * 1.05;
  W.mats.water.emissiveIntensity = n * 0.9; W.mats.mp.emissiveIntensity = 0.05 + n * 1.2;
  for (const m of W.uplit) m.emissiveIntensity = n * 0.55;
  const go = clamp(n * 1.4, 0, 1); W.glowMats[0].opacity = go; W.glowMats[1].opacity = go; W.poolMat.opacity = n * 0.85; W.washMat.opacity = n * 0.34; W.reflMat.opacity = clamp(n * 1.2 - 0.3, 0, 0.75);
  W.lanternMat.color.setScalar(0.12 + go * 0.9); W.lightsOn = n > 0.25;
  W.mats.lat.color.set(0x5a4a3c).lerp(_tc.set(0xffb648), clamp(n * 1.3, 0, 1));
  W.pyrMat.emissiveIntensity = n * 0.8; W.beamMat.opacity = n > 0.6 ? 0.42 : 0; W.beam.visible = n > 0.6;
  W.sunS.material.color.copy(S.sc); W.sunS.material.opacity = clamp(1.5 - n * 1.6, 0, 0.95); W.sunS.visible = n < 0.9; W.moon.material.opacity = clamp(n * 2 - 1, 0, 1); W.moon.visible = n > 0.55;
  W.head.intensity = (60 + n * 120) * (W.headK || 1); W.mats.asph.color.setScalar(lerp(1.7, 0.8, n)); W.mats.pave.color.setScalar(lerp(1.0, 0.85, n));
  for (const m of W.pbr) m.envMapIntensity = lerp(0.8, 0.55, n);
  W.renderer.toneMappingExposure = S.ex;
  const want = W.shadowWant && n < 0.85 && !S.live;
  if (want !== W.shadowOn) { W.shadowOn = want; W.sunL.castShadow = want; W.shadowAt = null; }
}
function worldTick(dt, cam) {
  W.t += dt; tickEnv(dt);
  const cp = cam.position, sd = W.env.sd;
  W.sky.position.copy(cp); W.stars.position.copy(cp); W.clouds.position.set(cp.x, 0, cp.z); W.clouds.rotation.y = W.t * 0.0025;
  W.sunS.position.copy(cp).addScaledVector(sd, 3300); W.moon.position.copy(cp).addScaledVector(sd, 3300);
  if (W.shadowOn) { // the shadow map is static: redraw it only after moving a fair distance
    if (!W.shadowAt || Math.abs(cp.x - W.shadowAt.x) > 40 || Math.abs(cp.z - W.shadowAt.z) > 40) { W.shadowAt = { x: cp.x, z: cp.z }; W.sunL.position.set(cp.x, 0, cp.z).addScaledVector(sd, 420); W.sunL.target.position.set(cp.x, 0, cp.z); W.sunL.target.updateMatrixWorld(); W.sunL.shadow.needsUpdate = true; }
  } else { W.sunL.position.copy(cp).addScaledVector(sd, 200); W.sunL.target.position.copy(cp); }
  if (W.beam.visible) W.beam.rotation.y += dt * 0.5;
  W.TX.water.emi.offset.x = W.t * 0.004; W.TX.water.map.offset.y = W.t * 0.002;
  W.blink.opacity = 0.35 + 0.65 * (Math.sin(W.t * 2.6) > 0 ? 1 : 0.15);
  if (W.beacon.visible) { const s = 1 + 0.08 * Math.sin(W.t * 4); W.bring.scale.set(W.beaconR * s, 1, W.beaconR * s); W.bcyl.material.opacity = 0.5 + 0.2 * Math.sin(W.t * 3); }
  W.tileT -= dt;
  if (W.tileT <= 0) { W.tileT = 0.35; const far = W.scene.fog.far * 1.03; for (const t of W.tiles) t.o.visible = (!t.night || W.lightsOn) && Math.hypot(t.x - cp.x, t.z - cp.z) < Math.max(far, t.far) + t.r; }
}
function setBeacon(p) {
  if (!p) { W.beacon.visible = false; return; }
  W.beacon.visible = true; W.beacon.position.set(p.x, 0, p.z); W.beaconR = p.r; W.bcyl.scale.set(p.r * 0.92, 90, p.r * 0.92); W.bring.scale.set(p.r, 1, p.r);
}

// ---- 04c-fx.js ----
// ===== Image finishing: bloom on lights, filmic tone curve, vignette, grain =====
const FX = { on: false, rt: null, a: null, b: null, scene: null, cam: null, quad: null };
function fxInit(renderer) {
  try {
    const gl2 = renderer.capabilities.isWebGL2, hf = gl2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
    const gl = renderer.getContext(), okFB = t => { renderer.setRenderTarget(t); const k = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; renderer.setRenderTarget(null); return k; };
    let type = hf ? THREE.HalfFloatType : THREE.UnsignedByteType, made = false;
    // try the best target first; fall back to plainer ones rather than risk a black screen
    for (const [ty, sm] of [[type, gl2 ? 4 : 0], [type, 0], [THREE.UnsignedByteType, 0]]) {
      const lin = { type: ty, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      FX.rt = new THREE.WebGLRenderTarget(16, 16, { type: ty, depthBuffer: true, stencilBuffer: true, samples: sm }); FX.a = new THREE.WebGLRenderTarget(4, 4, lin); FX.b = new THREE.WebGLRenderTarget(4, 4, lin);
      if (okFB(FX.rt) && okFB(FX.a) && okFB(FX.b)) { made = true; break; } FX.rt.dispose(); FX.a.dispose(); FX.b.dispose();
    }
    if (!made) { FX.on = false; return; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    FX.mBright = mk('uniform sampler2D t; uniform vec2 px; uniform float ex; varying vec2 vUv; void main(){ vec3 c = (texture2D(t, vUv + px * vec2(-1., -1.)).rgb + texture2D(t, vUv + px * vec2(1., -1.)).rgb + texture2D(t, vUv + px * vec2(-1., 1.)).rgb + texture2D(t, vUv + px * vec2(1., 1.)).rgb) * 0.25 * ex; float l = max(c.r, max(c.g, c.b)); c *= smoothstep(1.3, 3.4, l); gl_FragColor = vec4(min(c, vec3(9.)), 1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, ex: { value: 1 } });
    FX.mBlur = mk('uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
    FX.mOut = mk([
      'uniform sampler2D t; uniform sampler2D b; uniform float ex; uniform float bs; uniform float tm; uniform float nt; varying vec2 vUv;',
      'vec3 fit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 d = v * (0.983729 * v + 0.4329510) + 0.238081; return a / d; }',
      'vec3 aces(vec3 c){ const mat3 mi = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777); const mat3 mo = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602); c *= 1.0 / 0.6; c = mi * c; c = fit(c); c = mo * c; return clamp(c, 0.0, 1.0); }',
      'float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
      'void main(){ vec3 c = texture2D(t, vUv).rgb * ex + texture2D(b, vUv).rgb * bs; c = aces(c);',
      '  c = mix(c, c * c * (3.0 - 2.0 * c), 0.14); c = mix(c, c * vec3(0.95, 1.0, 1.07), nt * 0.5);',
      '  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));',
      '  vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.62; c += (hash(vUv * 937.0 + tm) - 0.5) * 0.028;',
      '  gl_FragColor = vec4(c, 1.0); }'].join('\n'), { t: { value: null }, b: { value: null }, ex: { value: 1 }, bs: { value: 0.6 }, tm: { value: 0 }, nt: { value: 0 } });
    FX.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); FX.quad = new THREE.Mesh(geo, FX.mBright); FX.quad.frustumCulled = false; FX.scene = new THREE.Scene(); FX.scene.add(FX.quad); FX.on = true;
  } catch (e) { FX.on = false; }
}
function fxSize(w, h) { if (!FX.on) return; w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h)); FX.rt.setSize(w, h); const qw = Math.max(4, w >> 2), qh = Math.max(4, h >> 2); FX.a.setSize(qw, qh); FX.b.setSize(qw, qh); FX.mBright.uniforms.px.value.set(1 / w, 1 / h); FX.qw = qw; FX.qh = qh; }
// the scene has been drawn into FX.rt; glow the bright parts and put the result on screen
function fxDraw(r) {
  const q = FX.quad, ex = r.toneMappingExposure, n = W.night || 0;
  q.material = FX.mBright; FX.mBright.uniforms.t.value = FX.rt.texture; FX.mBright.uniforms.ex.value = ex; r.setRenderTarget(FX.a); r.render(FX.scene, FX.cam);
  q.material = FX.mBlur; const u = FX.mBlur.uniforms;
  for (let k = 0; k < 2; k++) { const s = k ? 2.2 : 1; u.t.value = FX.a.texture; u.d.value.set(s / FX.qw, 0); r.setRenderTarget(FX.b); r.render(FX.scene, FX.cam); u.t.value = FX.b.texture; u.d.value.set(0, s / FX.qh); r.setRenderTarget(FX.a); r.render(FX.scene, FX.cam); }
  q.material = FX.mOut; const o = FX.mOut.uniforms; o.t.value = FX.rt.texture; o.b.value = FX.a.texture; o.ex.value = ex; o.bs.value = 0.2 + n * 0.26; o.tm.value = (W.t * 7.3) % 50; o.nt.value = n;
  r.setRenderTarget(null); r.render(FX.scene, FX.cam);
}

// a lumpy, smooth-shaded ball for tree crowns
function blobGeo(det, seed) {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 1 + 0.17 * Math.sin(x * 5.1 + seed) * Math.sin(y * 4.3 + seed * 1.7) + 0.11 * Math.sin(z * 6.7 + y * 3.1 + seed * 0.6); p.setXYZ(i, x * d, y * d * 0.94, z * d); n.setXYZ(i, x, y * 1.06, z); }
  n.needsUpdate = true; g.normalizeNormals(); return g;
}

// ---- 05-bikes.js ----
// ===== Riders, bikes, cockpit =====
// Three original machines, one per category. No manufacturer design, badge or livery is reproduced.
const CHARS = {
  anto: { id: 'anto', name: 'Anto', bike: 'Grande routière', kind: 'tour', role: 'En télétravail. Une réunion peut tomber en pleine mission.', col: '#5aa2ff', body: 0x15264d, body2: 0x0b111f, jacket: 0x1b1c20, helmet: 0xe6e7ea, kw: 118, mass: 433, fmax: 6.3, cda: 0.62, leanRate: 1.15, maxLean: 0.70, tank: 26.5, cyl: 6, stats: [0.98, 0.55, 0.8], fw: 0.4, scr: [0.52, 1.6], lens: 'dual', tft: [1.205, -0.69, 0.25, 0.5] },
  yoni: { id: 'yoni', name: 'Yoni', bike: 'Routière', kind: 'tour', role: 'Chef de chantier. Le chantier appelle quand il veut, surtout quand il ne faut pas.', col: '#ffcf3d', body: 0x8f959e, body2: 0x2a2d33, jacket: 0x202329, helmet: 0xf2c318, vest: 0xcfe21c, kw: 107, mass: 371, fmax: 6.0, cda: 0.6, leanRate: 1.35, maxLean: 0.74, tank: 24, cyl: 2, stats: [0.86, 0.74, 0.72], fw: 0.35, scr: [0.46, 1.54], lens: 'single', tft: [1.2, -0.69, 0.23, 0.5] },
  ste: { id: 'ste', name: 'Ste', bike: 'Trail aventure', kind: 'adv', role: 'Monté de Perpignan. Peut devoir redescendre sans prévenir.', col: '#ff6a4d', body: 0xa51d16, body2: 0xe4e4e0, jacket: 0x50565e, helmet: 0xf1f1ef, kw: 107, mass: 359, fmax: 6.1, cda: 0.68, leanRate: 1.5, maxLean: 0.76, tank: 30, cyl: 2, stats: [0.84, 0.9, 1.0], tft: [1.33, -0.73, 0.17, 0.5] },
  bri: { id: 'bri', name: 'Bri', bike: 'Trail aventure', kind: 'adv', role: 'Le nouveau. Sa moto a 80 000 km et des idées bien à elle.', col: '#4fd1a5', body: 0x16181b, body2: 0x3a3d42, jacket: 0x3b4034, helmet: 0x1a1c1f, kw: 100, mass: 365, fmax: 5.9, cda: 0.69, leanRate: 1.45, maxLean: 0.75, tank: 30, cyl: 2, stats: [0.78, 0.88, 1.0], tft: [1.33, -0.73, 0.17, 0.5] }
};
const CHAR_IDS = ['anto', 'yoni', 'ste', 'bri'];
const BM = {};
function noRefl(m) { m.stencilWrite = true; m.stencilRef = 0; m.stencilZPass = THREE.ReplaceStencilOp; return m; }
function bikeMats() {
  if (BM.G) return BM; const e = W.envTex, S = o => noRefl(new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, envMap: e }, o)));
  BM.G = S({ metalness: 0.5, roughness: 0.2 }); BM.Mt = S({ metalness: 0, roughness: 0.8 }); BM.Me = S({ metalness: 0.95, roughness: 0.28 });
  BM.Gl = new THREE.MeshStandardMaterial({ color: 0xa9bccb, transparent: true, opacity: 0.22, roughness: 0.04, metalness: 0.3, envMap: e, side: THREE.DoubleSide, depthWrite: false });
  BM.Em = noRefl(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  BM.Sh = new THREE.MeshBasicMaterial({ map: W.TX.blob, transparent: true, depthWrite: false, color: 0x000000, opacity: 0.6 });
  W.pbr.push(BM.G, BM.Mt, BM.Me, BM.Gl); return BM;
}

// fp = true builds the rider's-eye version: no torso or helmet, front half only, steering assembly kept separate.
function buildBike(ch, fp) {
  const M = bikeMats(), adv = ch.kind === 'adv', lf = adv ? 0.07 : 0, Rf = adv ? 0.345 : 0.3, Rr = adv ? 0.325 : 0.31, fw = ch.fw || 0.3;
  const A = { G: new GB(), Mt: new GB(), Me: new GB(), Gl: new GB(), Em: new GB() }, B = { G: new GB(), Mt: new GB(), Me: new GB(), Em: new GB() };
  const paint = C3(ch.body), paint2 = C3(ch.body2), blk = [0.016, 0.016, 0.018], pl = [0.04, 0.042, 0.045], rub = [0.022, 0.022, 0.024], alu = [0.74, 0.75, 0.77], steel = [0.6, 0.61, 0.63], dkm = [0.11, 0.11, 0.12], chrome = [0.86, 0.87, 0.89], jk = C3(ch.jacket), hel = C3(ch.helmet), glv = [0.028, 0.028, 0.03], denim = [0.035, 0.037, 0.042];
  const add = (g, geo, col) => A[g].addGeo(geo, I4, col), addB = (g, geo, col) => B[g].addGeo(geo, I4, col);
  const L = (g, secs, col, o) => add(g, loft(secs, o), col), LB = (g, secs, col, o) => addB(g, loft(secs, o), col);
  const box = (g, x, y, z, sx, sy, sz, col, rx, ry, rz) => A[g].boxM(TRS(x, y, z, sx, sy, sz, rx, ry, rz), col), boxB = (g, x, y, z, sx, sy, sz, col, rx, ry, rz) => B[g].boxM(TRS(x, y, z, sx, sy, sz, rx, ry, rz), col);
  const up = (secs, dy) => secs.map(s => Object.assign({}, s, { y: s.y + dy }));
  const rear = !fp, acc = ch.acc || {};

  // ---- wheels ----
  const wheel = (zc, R, tw, discs) => {
    add('Mt', new THREE.TorusGeometry(R - tw, tw, 10, 32).scale(1, 1, 1.28).rotateY(Math.PI / 2).translate(0, R, zc), rub);
    const rr = R - tw * 1.85;
    add(adv ? 'Me' : 'Mt', new THREE.CylinderGeometry(rr, rr, tw * 2.2, 28, 1, true).rotateZ(Math.PI / 2).translate(0, R, zc), adv ? alu : blk);
    for (const s of [-1, 1]) add('Me', new THREE.TorusGeometry(rr, 0.011, 6, 28).rotateY(Math.PI / 2).translate(s * tw * 1.1, R, zc), adv ? alu : dkm);
    add('Me', new THREE.CylinderGeometry(0.055, 0.055, 0.16, 14).rotateZ(Math.PI / 2).translate(0, R, zc), dkm);
    if (adv) for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, s = k % 2 ? 1 : -1; add('Me', rodGeo(s * 0.06, R + Math.sin(a) * 0.05, zc + Math.cos(a) * 0.05, -s * 0.02, R + Math.sin(a + 0.5) * rr, zc + Math.cos(a + 0.5) * rr, 0.0045, 0.0045, 4), chrome); }
    else for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; box('Mt', 0, R + Math.sin(a) * rr * 0.5, zc + Math.cos(a) * rr * 0.5, 0.035, rr, 0.07, blk, Math.PI / 2 - a); }
    for (const x of discs) { add('Me', new THREE.CylinderGeometry(R * 0.5, R * 0.5, 0.007, 26).rotateZ(Math.PI / 2).translate(x, R, zc), steel); add('Me', new THREE.CylinderGeometry(R * 0.3, R * 0.3, 0.011, 20).rotateZ(Math.PI / 2).translate(x, R, zc), dkm); }
  };
  wheel(-0.8, Rf, adv ? 0.055 : 0.06, [-0.085, 0.085]);
  if (rear) wheel(0.78, Rr, adv ? 0.078 : 0.09, [0.1]);

  // ---- front end ----
  const hy = adv ? 1.13 : 1.02, hz = -0.5, my = (hy + Rf) / 2 + 0.05, mz = -0.655;
  for (const s of [-1, 1]) {
    add('Me', rodGeo(s * 0.105, hy, hz, s * 0.105, my, mz, 0.022, 0.022, 10), chrome); add(adv ? 'Me' : 'Mt', rodGeo(s * 0.105, my, mz, s * 0.105, Rf, -0.8, 0.031, 0.029, 10), adv ? alu : blk);
    box('Me', s * 0.1, Rf + 0.035, -0.8 + R2(Rf), 0.04, 0.09, 0.06, [0.5, 0.4, 0.12], 0.3);
  }
  function R2(r) { return r * 0.46; }
  box('Mt', 0, hy, hz, 0.28, 0.035, 0.09, blk); box('Mt', 0, hy - 0.2, hz - 0.085, 0.28, 0.03, 0.08, blk);
  add(adv ? 'Mt' : 'G', new THREE.TorusGeometry(Rf + 0.035, 0.05, 8, 16, Math.PI * 0.62).rotateZ(Math.PI * 0.2).rotateY(Math.PI / 2).scale(1.5, 1, 1).translate(0, Rf, -0.8), adv ? pl : paint);

  // ---- engine, exhaust, chassis ----
  L('Me', up([{ z: -0.34, y: 0.5, w: 0.16, t: 0.16, b: 0.16, n: 4 }, { z: -0.1, y: 0.52, w: 0.21, t: 0.2, b: 0.2, n: 4 }, { z: 0.2, y: 0.5, w: 0.2, t: 0.18, b: 0.18, n: 4 }, { z: 0.4, y: 0.5, w: 0.14, t: 0.14, b: 0.14, n: 4 }], lf), dkm);
  L('Me', up([{ z: -0.36, y: 0.74, w: 0.17, t: 0.08, b: 0.1, n: 4 }, { z: -0.1, y: 0.78, w: 0.18, t: 0.08, b: 0.1, n: 4 }, { z: 0.05, y: 0.76, w: 0.15, t: 0.06, b: 0.1, n: 4 }], lf), [0.17, 0.17, 0.18]);
  for (const s of [-1, 1]) {
    add('Me', new THREE.CylinderGeometry(0.1, 0.112, 0.05, 20).rotateZ(Math.PI / 2).translate(s * 0.22, 0.47 + lf, 0.12), alu);
    add('Me', new THREE.CylinderGeometry(0.06, 0.066, 0.04, 16).rotateZ(Math.PI / 2).translate(s * 0.215, 0.6 + lf, -0.14), [0.3, 0.3, 0.31]);
    add('Mt', tube([[s * 0.05, hy - 0.04, -0.46], [s * 0.13, 0.86 + lf, -0.1], [s * 0.13, 0.7 + lf, 0.3]], 0.018), pl);
    add('Me', rodGeo(s * 0.2, 0.37 + lf, 0.2, s * 0.31, 0.37 + lf, 0.2, 0.014, 0.014, 8), steel);
    if (rear) { add('Me', rodGeo(s * 0.1, 0.44 + lf, 0.28, s * 0.12, Rr, 0.78, 0.036, 0.03, 8), dkm); add('Mt', tube([[s * 0.13, 0.82 + lf, 0.2], [s * 0.14, 0.8 + lf, 0.7], [s * 0.1, 0.86 + lf, 1.05]], 0.014), pl); add('Me', rodGeo(s * 0.2, 0.52 + lf, 0.56, s * 0.3, 0.52 + lf, 0.56, 0.012, 0.012, 8), steel); }
  }
  for (const s of (ch.cyl === 6 ? [-1, 1] : [1])) {
    add('Me', tube([[s * 0.1, 0.6 + lf, -0.36], [s * 0.15, 0.42 + lf, -0.34], [s * 0.18, 0.3 + lf, -0.05], [s * 0.2, 0.33 + lf, 0.4]], 0.024), steel);
    if (rear) { add('Me', rodGeo(s * 0.2, 0.34 + lf, 0.42, s * 0.235, 0.47 + lf, acc.pipe ? 0.9 : 1.0, acc.pipe ? 0.05 : 0.058, acc.pipe ? 0.075 : 0.068, 16), acc.pipe ? [0.02, 0.02, 0.024] : [0.4, 0.4, 0.42]); if (acc.pipe) add('Me', rodGeo(s * 0.2345, 0.468 + lf, 0.86, s * 0.2352, 0.471 + lf, 0.9, 0.078, 0.078, 16), [0.75, 0.42, 0.12]); add('Me', rodGeo(s * 0.235, 0.47 + lf, 1.0, s * 0.237, 0.476 + lf, 1.03, 0.068, 0.05, 16), dkm); }
  }

  // ---- tank, seat, tail ----
  const tank = adv ? [{ z: -0.5, y: 1.04, w: 0.15, t: 0.05, b: 0.14, n: 3 }, { z: -0.36, y: 1.08, w: 0.26, t: 0.09, b: 0.26, n: 3.2 }, { z: -0.14, y: 1.08, w: 0.26, t: 0.09, b: 0.24, n: 3 }, { z: 0.06, y: 1.03, w: 0.2, t: 0.07, b: 0.18, n: 3 }, { z: 0.18, y: 0.98, w: 0.13, t: 0.035, b: 0.1, n: 3 }]
    : [{ z: -0.44, y: 0.95, w: 0.14, t: 0.05, b: 0.12, n: 3 }, { z: -0.3, y: 0.98, w: 0.24, t: 0.085, b: 0.2, n: 3 }, { z: -0.1, y: 0.985, w: 0.25, t: 0.09, b: 0.2, n: 3 }, { z: 0.07, y: 0.955, w: 0.19, t: 0.07, b: 0.16, n: 3 }, { z: 0.17, y: 0.91, w: 0.13, t: 0.035, b: 0.1, n: 3 }];
  L('G', tank, paint, { seg: 18 });
  add('Me', new THREE.CylinderGeometry(0.045, 0.048, 0.014, 18).translate(0, (adv ? 1.168 : 1.072), -0.22), alu);
  const sl = adv ? 0.06 : 0;
  L('Mt', up([{ z: 0.12, y: 0.87, w: 0.15, t: 0.03, b: 0.05, n: 3 }, { z: 0.3, y: 0.855, w: 0.2, t: 0.035, b: 0.06, n: 3 }, { z: 0.5, y: 0.87, w: 0.2, t: 0.04, b: 0.06, n: 3 }, { z: 0.58, y: 0.92, w: 0.18, t: 0.035, b: 0.07, n: 3 }].concat(rear ? [{ z: 0.9, y: 0.935, w: 0.17, t: 0.035, b: 0.06, n: 3 }, { z: 1.0, y: 0.93, w: 0.12, t: 0.02, b: 0.04, n: 3 }] : []), sl), blk);
  if (rear) {
    L('G', up([{ z: 0.2, y: 0.79, w: 0.17, t: 0.06, b: 0.07, n: 3.5 }, { z: 0.6, y: 0.8, w: 0.18, t: 0.07, b: 0.08, n: 3.5 }, { z: 1.0, y: 0.84, w: 0.15, t: 0.06, b: 0.06, n: 3.5 }, { z: 1.12, y: 0.86, w: 0.09, t: 0.04, b: 0.04, n: 3 }], sl), adv ? paint2 : paint);
    box('Em', 0, 0.865 + sl, 1.128, 0.17, 0.035, 0.02, [1, 0.05, 0.03]); for (const s of [-1, 1]) box('Em', s * 0.17, 0.82 + sl, 1.07, 0.05, 0.025, 0.03, [1, 0.45, 0.02]);
    box('Mt', 0, 0.66 + sl, 1.2, 0.05, 0.3, 0.03, pl, -0.5); box('G', 0, 0.56 + sl, 1.292, 0.21, 0.13, 0.008, [0.88, 0.88, 0.85], -0.35);
    add('Mt', new THREE.TorusGeometry(Rr + 0.03, 0.05, 8, 14, Math.PI * 0.5).rotateZ(Math.PI * 0.3).rotateY(Math.PI / 2).scale(1.9, 1, 1).translate(0, Rr, 0.78), pl);
  }

  // ---- bodywork per category ----
  const barX = adv ? 0.43 : 0.37, barY = adv ? 1.27 : 1.13, barZ = adv ? -0.36 : -0.38;
  const screen = (wb, wt, zb, yb, zt, yt, bulge) => {
    const g = new THREE.PlaneGeometry(1, 1, 12, 7), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5, w = lerp(wb, wt, v) * (1 - 0.1 * v * v), e = 1 - u * u; p.setXYZ(i, u * w / 2, lerp(yb, yt, v) - (1 - e) * 0.04 * v, lerp(zb, zt, v) - e * bulge * (1 - 0.3 * v) + (1 - e) * 0.06); }
    g.computeVertexNormals(); return g;
  };
  if (!adv) {
    L('G', [{ z: -1.23, y: 1.0, w: 0.05, t: 0.03, b: 0.05, n: 2.6 }, { z: -1.13, y: 1.02, w: fw * 0.5, t: 0.085, b: 0.11, n: 3 }, { z: -0.98, y: 1.05, w: fw * 0.86, t: 0.115, b: 0.16, n: 3.2 }, { z: -0.8, y: 1.06, w: fw, t: 0.12, b: 0.2, n: 3.4 }, { z: -0.58, y: 1.04, w: fw, t: 0.1, b: 0.22, n: 3.4 }, { z: -0.48, y: 1.0, w: fw * 0.88, t: 0.08, b: 0.2, n: 3.4 }], paint, { seg: 20 });
    L('G', [{ z: -0.52, y: 0.64, w: fw * 0.74, t: 0.24, b: 0.26, n: 4 }, { z: -0.2, y: 0.63, w: fw * 0.72, t: 0.23, b: 0.27, n: 4 }, { z: 0.14, y: 0.6, w: fw * 0.6, t: 0.18, b: 0.22, n: 4 }, { z: 0.32, y: 0.56, w: fw * 0.42, t: 0.11, b: 0.14, n: 4 }], paint, { seg: 16 });
    L('Mt', [{ z: -0.6, y: 0.36, w: fw * 0.4, t: 0.04, b: 0.05, n: 4 }, { z: -0.2, y: 0.33, w: fw * 0.5, t: 0.04, b: 0.05, n: 4 }, { z: 0.3, y: 0.34, w: fw * 0.4, t: 0.04, b: 0.04, n: 4 }], pl);
    for (const s of [-1, 1]) L('G', [{ z: -1.0, x: s * fw * 0.55, y: 0.93, w: 0.035, t: 0.08, b: 0.09, n: 3 }, { z: -0.82, x: s * fw * 0.8, y: 0.86, w: 0.06, t: 0.17, b: 0.2, n: 3 }, { z: -0.58, x: s * fw * 0.85, y: 0.8, w: 0.06, t: 0.2, b: 0.25, n: 3 }, { z: -0.44, x: s * fw * 0.78, y: 0.78, w: 0.04, t: 0.17, b: 0.22, n: 3 }], paint, { seg: 12 });
    box('Mt', 0, 0.9, -1.02, fw * 0.9, 0.09, 0.06, blk); box('Mt', 0, 0.7, -0.5, fw * 1.1, 0.3, 0.04, blk, 0.2);
    if (ch.lens === 'dual') for (const s of [-1, 1]) { box('Mt', s * 0.135, 1.03, -1.1, 0.2, 0.075, 0.04, blk, 0, s * -0.62, s * 0.14); box('Em', s * 0.135, 1.03, -1.118, 0.17, 0.045, 0.03, [1, 0.97, 0.88], 0, s * -0.62, s * 0.14); }
    else { box('Mt', 0, 1.035, -1.135, 0.2, 0.085, 0.04, blk); box('Em', 0, 1.035, -1.153, 0.15, 0.055, 0.03, [1, 0.97, 0.88]); for (const s of [-1, 1]) box('Em', s * 0.19, 1.02, -1.06, 0.1, 0.016, 0.03, [0.9, 0.95, 1], 0, s * -0.75, s * 0.2); }
    for (const s of [-1, 1]) {
      box('Mt', s * fw * 0.95, 0.86, -0.64, 0.02, 0.13, 0.2, blk, 0, s * -0.08);
      add('G', rodGeo(s * (fw - 0.06), 1.1, -0.74, s * (fw + 0.07), 1.14, -0.75, 0.026, 0.02, 8), paint);
      L('G', [{ z: -0.8, x: s * (fw + 0.11), y: 1.15, w: 0.05, t: 0.03, n: 3 }, { z: -0.745, x: s * (fw + 0.13), y: 1.15, w: 0.105, t: 0.058, n: 3 }, { z: -0.68, x: s * (fw + 0.135), y: 1.15, w: 0.11, t: 0.06, n: 3 }], paint, { seg: 12 });
      box('Me', s * (fw + 0.135), 1.15, -0.6775, 0.19, 0.1, 0.004, [0.2, 0.24, 0.3]);
      box('Em', s * (fw + 0.02), 1.0, -0.98, 0.03, 0.02, 0.06, [1, 0.45, 0.02], 0, s * -0.5);
    }
    add('Gl', screen(ch.scr[0], ch.scr[0] * 0.76, -0.98, 1.15, fp ? -0.72 : -0.6, fp ? 1.37 : ch.scr[1] + (acc.scr ? 0.13 : 0), 0.1));
    box('Mt', 0, 1.115, -0.68, fw * 1.62, 0.03, 0.36, pl, 0.42);
    L('Mt', [{ z: -0.92, y: 1.2, w: 0.14, t: 0.02, b: 0.05 }, { z: -0.8, y: 1.275, w: 0.19, t: 0.016, b: 0.03 }, { z: -0.7, y: 1.285, w: 0.185, t: 0.012, b: 0.015 }], pl);
    for (const s of [-1, 1]) { add('Mt', new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16).rotateX(0.42).translate(s * fw * 0.6, 1.105, -0.6), blk); add('Me', new THREE.TorusGeometry(0.045, 0.004, 5, 16).rotateX(Math.PI / 2 + 0.42).translate(s * fw * 0.6, 1.11, -0.6), dkm); }
    if (rear) {
      const pan = ch.id === 'anto';
      for (const s of [-1, 1]) {
        L(pan ? 'G' : 'Mt', [{ z: 0.42, x: s * 0.34, y: 0.74, w: 0.08, t: 0.14, b: 0.16, n: 3 }, { z: 0.56, x: s * 0.36, y: 0.74, w: 0.135, t: 0.2, b: 0.21, n: 3.6 }, { z: 0.95, x: s * 0.36, y: 0.75, w: 0.135, t: 0.2, b: 0.2, n: 3.6 }, { z: 1.08, x: s * 0.34, y: 0.76, w: 0.08, t: 0.13, b: 0.14, n: 3 }], pan ? paint : pl);
        if (!pan) L('G', [{ z: 0.5, x: s * 0.37, y: 0.925, w: 0.11, t: 0.035, b: 0.02, n: 3.6 }, { z: 0.76, x: s * 0.375, y: 0.935, w: 0.125, t: 0.04, b: 0.02, n: 3.6 }, { z: 1.02, x: s * 0.36, y: 0.93, w: 0.1, t: 0.03, b: 0.02, n: 3.6 }], paint);
        box('Em', s * 0.36, 0.72, 1.086, 0.07, 0.035, 0.01, [0.5, 0.02, 0.01]);
      }
      L('Mt', [{ z: 0.98, y: 1.16, w: 0.2, t: 0.12, b: 0.13, n: 3.4 }, { z: 1.1, y: 1.17, w: 0.27, t: 0.15, b: 0.14, n: 3.6 }, { z: 1.36, y: 1.17, w: 0.26, t: 0.15, b: 0.14, n: 3.6 }, { z: 1.46, y: 1.16, w: 0.18, t: 0.11, b: 0.12, n: 3.2 }], pl);
      L('G', [{ z: 1.0, y: 1.275, w: 0.19, t: 0.045, b: 0.02, n: 3.6 }, { z: 1.12, y: 1.295, w: 0.265, t: 0.05, b: 0.02, n: 3.6 }, { z: 1.36, y: 1.295, w: 0.255, t: 0.05, b: 0.02, n: 3.6 }, { z: 1.45, y: 1.275, w: 0.17, t: 0.04, b: 0.02, n: 3.2 }], paint);
      box('Mt', 0, 1.2, 0.972, 0.26, 0.17, 0.03, blk); box('Mt', 0, 1.0, 1.16, 0.2, 0.03, 0.42, pl); box('Em', 0, 1.14, 1.468, 0.2, 0.03, 0.01, [0.6, 0.02, 0.01]);
    }
  } else {
    for (const s of [-1, 1]) {
      L('G', [{ z: -0.64, x: s * 0.17, y: 1.0, w: 0.03, t: 0.06, b: 0.1, n: 3 }, { z: -0.5, x: s * 0.215, y: 1.0, w: 0.07, t: 0.1, b: 0.17, n: 3 }, { z: -0.3, x: s * 0.235, y: 0.98, w: 0.07, t: 0.1, b: 0.17, n: 3 }, { z: -0.16, x: s * 0.2, y: 0.96, w: 0.04, t: 0.07, b: 0.1, n: 3 }], paint2, { seg: 12 });
      add('Me', tube([[s * 0.14, 1.0, -0.54], [s * 0.3, 0.95, -0.52], [s * 0.37, 0.72, -0.43], [s * 0.34, 0.5, -0.3], [s * 0.22, 0.4, -0.05]], 0.014), steel);
      add('Me', tube([[s * 0.3, 0.95, -0.52], [s * 0.35, 0.9, -0.3], [s * 0.3, 0.82, -0.12]], 0.012), steel);
      add('Mt', rodGeo(s * 0.345, 0.8, -0.445, s * 0.345, 0.8, -0.5, 0.042, 0.042, 12), blk); add('Em', new THREE.CylinderGeometry(0.034, 0.034, 0.01, 14).rotateX(Math.PI / 2).translate(s * 0.345, 0.8, -0.503), [1, 0.96, 0.85]);
      add('Mt', rodGeo(s * 0.12, 1.32, -0.86, s * 0.1, 1.16, -0.6, 0.01, 0.01, 6), pl);
      box('Em', s * 0.2, 1.16, -0.84, 0.05, 0.02, 0.03, [1, 0.45, 0.02]);
      if (rear) {
        L('Me', [{ z: 0.5, x: s * 0.43, y: 0.8, w: 0.12, t: 0.2, b: 0.2, n: 9 }, { z: 1.02, x: s * 0.43, y: 0.8, w: 0.12, t: 0.2, b: 0.2, n: 9 }], alu, { sub: 1, seg: 20 });
        L('Mt', [{ z: 0.495, x: s * 0.43, y: 0.93, w: 0.124, t: 0.012, b: 0.012, n: 9 }, { z: 1.025, x: s * 0.43, y: 0.93, w: 0.124, t: 0.012, b: 0.012, n: 9 }], pl, { sub: 1, seg: 20 });
        for (const zz of [0.5, 1.02]) for (const yy of [0.62, 0.98]) box('Mt', s * 0.43, yy, zz, 0.245, 0.05, 0.03, pl);
        add('Mt', tube([[s * 0.12, 0.84, 0.5], [s * 0.3, 0.8, 0.52], [s * 0.3, 0.8, 1.0], [s * 0.12, 0.86, 1.02]], 0.011), pl);
      }
    }
    L('G', [{ z: -1.3, y: 1.0, w: 0.035, t: 0.012, b: 0.02 }, { z: -1.05, y: 1.02, w: 0.1, t: 0.03, b: 0.04 }, { z: -0.75, y: 1.05, w: 0.14, t: 0.04, b: 0.06 }, { z: -0.52, y: 1.05, w: 0.17, t: 0.05, b: 0.08 }], paint, { seg: 12 });
    L('Mt', [{ z: -1.0, y: 1.22, w: 0.11, t: 0.085, b: 0.075, n: 4 }, { z: -0.9, y: 1.22, w: 0.14, t: 0.1, b: 0.09, n: 4 }, { z: -0.78, y: 1.22, w: 0.13, t: 0.1, b: 0.09, n: 4 }], pl);
    box('Em', 0, 1.225, -1.008, 0.19, 0.12, 0.012, [1, 0.97, 0.88]); box('Mt', 0, 1.225, -1.016, 0.2, 0.014, 0.012, blk);
    add('Gl', screen(0.36, 0.3, -0.92, 1.32, -0.78, fp ? 1.44 : 1.6 + (acc.scr ? 0.12 : 0), 0.05));
    L('Me', [{ z: -0.42, y: 0.36, w: 0.13, t: 0.02, b: 0.05, n: 4 }, { z: -0.1, y: 0.3, w: 0.18, t: 0.02, b: 0.05, n: 4 }, { z: 0.3, y: 0.3, w: 0.16, t: 0.02, b: 0.04, n: 4 }], alu);
    box('Mt', 0, 1.25, -0.72, 0.24, 0.12, 0.05, pl, 0.5); add('Mt', rodGeo(0, 1.12, -0.56, 0, 1.24, -0.7, 0.014, 0.014, 6), pl);
    if (rear) {
      L('Me', [{ z: 0.98, y: 1.2, w: 0.24, t: 0.15, b: 0.14, n: 9 }, { z: 1.4, y: 1.2, w: 0.24, t: 0.15, b: 0.14, n: 9 }], alu, { sub: 1, seg: 20 });
      L('Mt', [{ z: 0.975, y: 1.29, w: 0.244, t: 0.012, b: 0.012, n: 9 }, { z: 1.405, y: 1.29, w: 0.244, t: 0.012, b: 0.012, n: 9 }], pl, { sub: 1, seg: 20 });
      box('Mt', 0, 1.04, 1.18, 0.3, 0.025, 0.46, pl);
    }
  }

  // ---- steering assembly ----
  addB('Mt', tube(adv ? [[-barX, barY, barZ + 0.03], [-0.2, barY + 0.01, barZ - 0.05], [0, barY - 0.02, barZ - 0.07], [0.2, barY + 0.01, barZ - 0.05], [barX, barY, barZ + 0.03]] : [[-barX, barY, barZ + 0.02], [-0.22, barY + 0.03, barZ - 0.06], [0, barY, barZ - 0.1], [0.22, barY + 0.03, barZ - 0.06], [barX, barY, barZ + 0.02]], 0.013, 8), pl);
  if (adv) addB('Mt', rodGeo(-0.18, barY + 0.03, barZ - 0.045, 0.18, barY + 0.03, barZ - 0.045, 0.008, 0.008, 6), pl);
  for (const s of [-1, 1]) {
    addB('Me', rodGeo(s * 0.07, hy, hz, s * 0.07, barY - 0.01, barZ - 0.08, 0.02, 0.018, 8), dkm);
    addB('Mt', rodGeo(s * (barX - 0.135), barY + 0.004, barZ + 0.003, s * barX, barY, barZ + 0.02, 0.0195, 0.0195, 12), rub);
    addB('Me', rodGeo(s * barX, barY, barZ + 0.02, s * (barX + 0.022), barY - 0.001, barZ + 0.023, 0.02, 0.016, 12), steel);
    boxB('Mt', s * (barX - 0.175), barY + 0.012, barZ - 0.008, 0.05, 0.046, 0.056, pl, 0, s * 0.12);
    boxB('Em', s * (barX - 0.175), barY + 0.036, barZ + 0.0, 0.012, 0.004, 0.012, s > 0 ? [0.9, 0.1, 0.05] : [0.9, 0.6, 0.05]);
    addB('Mt', new THREE.CylinderGeometry(0.02, 0.02, 0.035, 10).translate(s * (barX - 0.21), barY + 0.055, barZ - 0.05), [0.1, 0.1, 0.11]);
    addB('Me', tube([[s * (barX - 0.21), barY + 0.022, barZ - 0.05], [s * (barX - 0.1), barY + 0.012, barZ - 0.068], [s * (barX + 0.005), barY, barZ - 0.056]], 0.006, 6), steel);
    if (adv) {
      addB('Mt', new THREE.CapsuleGeometry(0.05, 0.1, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, 0.5).translate(s * (barX - 0.06), barY + 0.012, barZ - 0.07), pl);
      addB('Mt', rodGeo(s * (barX - 0.12), barY + 0.02, barZ - 0.02, s * (barX + 0.05), barY + 0.17, barZ - 0.05, 0.007, 0.007, 6), pl);
      LB('Mt', [{ z: barZ - 0.075, x: s * (barX + 0.07), y: barY + 0.2, w: 0.035, t: 0.025, n: 3 }, { z: barZ - 0.045, x: s * (barX + 0.075), y: barY + 0.2, w: 0.065, t: 0.042, n: 3 }], pl, { seg: 12, sub: 2 });
      boxB('Me', s * (barX + 0.075), barY + 0.2, barZ - 0.0435, 0.108, 0.066, 0.004, [0.2, 0.24, 0.3]);
    }
    // gloves and forearms follow the bars
    if (!acc.norider) {
    const ex = s * (adv ? 0.34 : 0.3), ey = barY + (adv ? 0.06 : 0.1), ez = barZ + (adv ? 0.3 : 0.28), wx = s * (barX - 0.07), wy = barY + 0.03, wz = barZ + 0.07;
    addB('Mt', rodGeo(s * (barX - 0.12), barY + 0.012, barZ + 0.008, s * (barX - 0.015), barY + 0.008, barZ + 0.02, 0.034, null, 8, true), glv);
    boxB('Mt', s * (barX - 0.065), barY + 0.036, barZ - 0.022, 0.1, 0.03, 0.075, glv, 0.25, s * 0.1); boxB('Mt', s * (barX - 0.065), barY + 0.05, barZ - 0.03, 0.085, 0.014, 0.04, [0.07, 0.07, 0.075], 0.25, s * 0.1);
    addB('Mt', rodGeo(wx, wy, wz, ex, ey, ez, 0.046, 0.058, 10, false), jk); addB('Mt', rodGeo(wx, wy, wz, lerp(wx, ex, 0.16), lerp(wy, ey, 0.16), lerp(wz, ez, 0.16), 0.05, 0.053, 10), glv);
    if (!fp) { const shy = adv ? 1.56 : 1.5, shz = adv ? 0.2 : 0.11; add('Mt', rodGeo(s * 0.225, shy - 0.04, shz, ex, ey, ez, 0.062, null, 10, true), jk); add('Mt', new THREE.SphereGeometry(0.095, 14, 10).translate(s * 0.215, shy - 0.03, shz), jk); }
    }
  }

  // ---- rider ----
  if (!acc.norider) {
  const ls = sl, shy = adv ? 1.56 : 1.5, shz = adv ? 0.2 : 0.11;
  for (const s of [-1, 1]) {
    add('Mt', rodGeo(s * 0.11, 0.99 + ls, 0.32, s * 0.225, 0.9 + ls, -0.1, 0.095, null, 10, true), denim);
    add('Mt', rodGeo(s * 0.225, 0.9 + ls, -0.1, s * 0.25, 0.48 + lf, 0.16, 0.07, null, 10, true), denim);
    add('Mt', new THREE.SphereGeometry(0.085, 12, 8).scale(1, 1, 1.1).translate(s * 0.228, 0.905 + ls, -0.115), [0.03, 0.03, 0.034]);
    add('Mt', rodGeo(s * 0.25, 0.4 + lf, 0.21, s * 0.255, 0.385 + lf, 0.0, 0.058, null, 8, true), blk);
    add('Mt', rodGeo(s * 0.25, 0.4 + lf, 0.2, s * 0.25, 0.6 + lf, 0.17, 0.064, 0.068, 10), blk);
  }
  if (!fp) {
    const tg = new THREE.CapsuleGeometry(0.165, 0.36, 5, 16).scale(1.24, 1, 0.86), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(0, shy - 0.04 - (1.02 + ls), shz - 0.33).normalize());
    A.Mt.addGeo(tg.clone(), new THREE.Matrix4().compose(V3(0, (shy + 1.0 + ls) / 2, (shz + 0.33) / 2), q, V3(1, 1, 1)), jk);
    if (ch.vest) A.Mt.addGeo(tg, new THREE.Matrix4().compose(V3(0, (shy + 1.0 + ls) / 2, (shz + 0.33) / 2), q, V3(1.05, 0.72, 1.07)), C3(ch.vest)); else tg.dispose();
    add('Mt', rodGeo(0, shy, shz, 0, shy + 0.1, shz - 0.03, 0.055, 0.055, 10), blk);
    const hx = 0, hyy = shy + 0.21, hzz = shz - 0.06;
    add('G', new THREE.SphereGeometry(0.14, 22, 16).scale(0.98, 1.02, 1.16).translate(hx, hyy, hzz), hel);
    add('G', new THREE.SphereGeometry(0.1445, 16, 6, Math.PI * 1.5 - 0.95, 1.9, 1.17, 0.62).scale(0.98, 1.02, 1.16).translate(hx, hyy, hzz), [0.012, 0.012, 0.016]);
    add('Mt', new THREE.SphereGeometry(0.143, 14, 4, Math.PI * 1.5 - 0.7, 1.4, 1.82, 0.5).scale(0.98, 1.02, 1.16).translate(hx, hyy, hzz), [0.05, 0.05, 0.055]);
  }

  }
  // ---- fitted extras ----
  if (acc.aux && rear) for (const s of [-1, 1]) { add('Me', new THREE.CylinderGeometry(0.05, 0.042, 0.07, 14).rotateX(Math.PI / 2).translate(s * 0.27, 0.66 + lf, -0.62), blk); add('Em', new THREE.CylinderGeometry(0.04, 0.04, 0.012, 14).rotateX(Math.PI / 2).translate(s * 0.27, 0.66 + lf, -0.66), [1, 0.97, 0.86]); add('Me', rodGeo(s * 0.16, 0.6 + lf, -0.5, s * 0.27, 0.66 + lf, -0.6, 0.012, 0.012, 6), dkm); }
  if (acc.box && rear) { box('Mt', 0, 1.47, 0.95, 1.2, 0.5, 0.56, [0.5, 0.36, 0.2]); box('Mt', 0, 1.47, 0.95, 1.21, 0.07, 0.57, [0.72, 0.6, 0.4]); box('Mt', 0, 1.47, 0.95, 0.09, 0.51, 0.57, [0.72, 0.6, 0.4]); }
  // ---- assemble ----
  const grp = new THREE.Group(), tilt = new THREE.Group(), mesh = (gb, mat) => { const m = new THREE.Mesh(gb.build(), mat); if (mat === M.Gl) m.renderOrder = 3; return m; };
  for (const k in A) if (A[k].k) tilt.add(mesh(A[k], M[k]));
  let barG = null;
  if (fp) { const a = new THREE.Group(), b = new THREE.Group(), c = new THREE.Group(), rake = 0.4; a.position.set(0, hy, hz); a.rotation.x = rake; c.rotation.x = -rake; c.position.set(0, 0, 0); for (const k in B) if (B[k].k) { const m = mesh(B[k], M[k]); m.position.set(0, -hy, -hz); c.add(m); } b.add(c); a.add(b); tilt.add(a); barG = b; }
  else for (const k in B) if (B[k].k) tilt.add(mesh(B[k], M[k]));
  grp.add(tilt);
  const out = { grp, tilt, barG, hs: null, ts: null, glow(n) { if (this.hs) { this.hs.material.opacity = 0.18 + n * 0.8; this.hs.scale.setScalar(1.1 + n * 1.5); this.ts.material.opacity = 0.35 + n * 0.6; } } };
  if (!fp) {
    const mk = (col, x, y, z, s) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.TX.glow, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp.position.set(x, y, z); sp.scale.setScalar(s); tilt.add(sp); return sp; };
    out.hs = mk(0xfff2d0, 0, adv ? 1.22 : 1.03, -1.24, 2.4); out.ts = mk(0xff2010, 0, 0.865 + sl, 1.18, 0.9);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.3).rotateX(-Math.PI / 2), M.Sh); sh.position.y = 0.03; sh.renderOrder = 1; grp.add(sh);
  }
  return out;
}

function nameSprite(text, col) {
  const c = mkC(256, 64), g = c.getContext('2d'); g.font = '700 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(248, g.measureText(text).width + 40); g.fillStyle = 'rgba(8,10,15,.8)'; g.fillRect(128 - w / 2, 8, w, 48); g.fillStyle = col; g.fillRect(128 - w / 2, 8, 7, 48); g.fillStyle = '#fff'; g.fillText(text, 132, 33);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mkTex(c, { rep: false }), transparent: true, depthWrite: false, fog: false })); sp.scale.set(2.6, 0.65, 1); sp.renderOrder = 4; return sp;
}

const TFT = { c: null, g: null, tex: null };
function buildCockpit(ch) {
  const b = buildBike(ch, true), grp = new THREE.Group(), pos = new THREE.Group(); pos.add(b.tilt); grp.add(pos);
  if (!TFT.c) { TFT.c = mkC(512, 224); TFT.g = TFT.c.getContext('2d'); TFT.tex = mkTex(TFT.c, { rep: false }); }
  const [ty, tz, tw, tr] = ch.tft, th = tw * 0.4375;
  const bez = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.03, th + 0.03, 0.02), BM.Mt.clone()); bez.material.vertexColors = false; bez.material.color.set(0x0a0b0c); bez.position.set(0, ty, tz); bez.rotation.x = -tr;
  const tft = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), new THREE.MeshBasicMaterial({ map: TFT.tex, toneMapped: false })); tft.position.set(0, 0, 0.0105); bez.add(tft); b.tilt.add(bez);
  return { grp, pos, barG: b.barG, adv: ch.kind === 'adv' };
}

function drawTFT(ch, kmh, gear, rpm, fuel, lim) {
  const g = TFT.g, w = 512; g.fillStyle = '#04060a'; g.fillRect(0, 0, w, 224);
  const n = 30; for (let k = 0; k < n; k++) { g.fillStyle = k / n < rpm ? (k > n * 0.82 ? '#ff4438' : ch.col) : '#161d27'; g.fillRect(18 + k * 16, 40 - k * 0.7, 11, 14 + k * 0.7); }
  g.textBaseline = 'alphabetic'; g.fillStyle = kmh > lim + 5 ? '#ff6a5e' : '#ffffff'; g.font = '700 124px Arial, Helvetica, sans-serif'; g.textAlign = 'right'; g.fillText(String(kmh), 292, 178);
  g.font = '600 24px Arial, Helvetica, sans-serif'; g.fillStyle = '#8d97a8'; g.textAlign = 'left'; g.fillText('km/h', 302, 178);
  g.fillStyle = ch.col; g.font = '700 76px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.fillText(gear, 436, 136);
  g.fillStyle = '#8d97a8'; g.font = '600 18px Arial, Helvetica, sans-serif'; g.fillText('ROAD', 436, 164);
  g.fillStyle = '#161d27'; g.fillRect(20, 196, 472, 10); g.fillStyle = fuel < 0.15 ? '#ff4438' : '#e9edf5'; g.fillRect(20, 196, 472 * clamp(fuel, 0, 1), 10);
  g.beginPath(); g.arc(60, 120, 30, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#d8261c'; g.stroke(); g.fillStyle = '#111'; g.font = '700 26px Arial, Helvetica, sans-serif'; g.fillText(String(lim), 60, 129);
  TFT.tex.needsUpdate = true;
}

// ---- 06-audio.js ----
// ===== Audio (Web Audio synth, no samples) =====
const SND = { ctx: null, on: store.get('snd', true), master: null, eng: null, wind: null, siren: null, noise: null };
function audioInit() {
  if (SND.ctx) { if (SND.ctx.state === 'suspended') SND.ctx.resume().catch(() => { }); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = SND.ctx = new AC(); SND.master = c.createGain(); SND.master.gain.value = SND.on ? 0.85 : 0; SND.master.connect(c.destination);
    const o1 = c.createOscillator(), o2 = c.createOscillator(), o3 = c.createOscillator(), g1 = c.createGain(), g2 = c.createGain(), g3 = c.createGain(), f = c.createBiquadFilter(), eg = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o3.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 1.1; eg.gain.value = 0;
    o1.connect(g1); o2.connect(g2); o3.connect(g3); g1.connect(f); g2.connect(f); g3.connect(f); f.connect(eg); eg.connect(SND.master); o1.start(); o2.start(); o3.start();
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const ns = c.createBufferSource(); ns.buffer = buf; ns.loop = true; const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = 0.6; const wg = c.createGain(); wg.gain.value = 0; ns.connect(wf); wf.connect(wg); wg.connect(SND.master); ns.start();
    const so = c.createOscillator(), sg = c.createGain(), sf = c.createBiquadFilter(); so.type = 'square'; sg.gain.value = 0; sf.type = 'lowpass'; sf.frequency.value = 1500; so.connect(sf); sf.connect(sg); sg.connect(SND.master); so.start();
    SND.eng = { o1, o2, o3, g1, g2, g3, f, eg }; SND.wind = { wf, wg }; SND.siren = { so, sg }; SND.noise = buf;
    if (c.state === 'suspended') c.resume().catch(() => { });
  } catch (e) { SND.ctx = null; }
}
function audioMute(on) { SND.on = on; store.set('snd', on); if (SND.master) SND.master.gain.value = on ? 0.85 : 0; }
function audioTick(ch, rpm, thr, v, sirenD, active) {
  if (!SND.ctx || !SND.eng) return;
  const t = SND.ctx.currentTime, E = SND.eng, six = ch.cyl === 6;
  const r = 1100 + rpm * (six ? 7400 : 6600), fire = r / 60 * (ch.cyl / 2), base = six ? fire / 2 : fire;
  E.o1.frequency.setTargetAtTime(base, t, 0.04); E.o2.frequency.setTargetAtTime(base * 0.5, t, 0.04); E.o3.frequency.setTargetAtTime(base * (six ? 3.01 : 1.5), t, 0.04);
  E.g1.gain.value = six ? 0.5 : 0.6; E.g2.gain.value = six ? 0.14 : 0.5; E.g3.gain.value = six ? 0.34 : 0.12;
  E.f.frequency.setTargetAtTime(240 + rpm * 1500 + thr * 900, t, 0.06);
  E.eg.gain.setTargetAtTime(active ? 0.06 + thr * 0.11 + rpm * 0.05 : 0, t, 0.08);
  const q = Math.abs(v) / 55; SND.wind.wg.gain.setTargetAtTime(active ? Math.min(0.5, q * q * 0.45) : 0, t, 0.2); SND.wind.wf.frequency.setTargetAtTime(350 + Math.abs(v) * 14, t, 0.2);
  const S = SND.siren;
  if (sirenD >= 0 && active) { S.so.frequency.setTargetAtTime((t % 1.1) < 0.55 ? 435 : 580, t, 0.01); S.sg.gain.setTargetAtTime(clamp(0.15 * (1 - sirenD / 280), 0.02, 0.15), t, 0.1); }
  else S.sg.gain.setTargetAtTime(0, t, 0.1);
}
function tone(freq, dur, type, vol, delay, slide) {
  if (!SND.ctx) return; const c = SND.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || 0.2, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(SND.master); o.start(t); o.stop(t + dur + 0.05);
}
function burst(dur, freq, vol) {
  if (!SND.ctx) return; const c = SND.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = SND.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(120, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(SND.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function sfx(n, vol) {
  const k = vol == null ? 1 : vol;
  if (n === 'horn') { tone(415, 0.42, 'sawtooth', 0.16 * k); tone(520, 0.42, 'sawtooth', 0.14 * k); }
  else if (n === 'carhorn') { tone(350, 0.3, 'square', 0.07 * k); tone(440, 0.3, 'square', 0.06 * k); }
  else if (n === 'ding') { tone(880, 0.16, 'sine', 0.2); tone(1320, 0.3, 'sine', 0.18, 0.11); }
  else if (n === 'step') { tone(660, 0.12, 'triangle', 0.2); tone(990, 0.24, 'triangle', 0.2, 0.1); }
  else if (n === 'ok') { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.2, i * 0.11)); }
  else if (n === 'fail') { tone(300, 0.5, 'sawtooth', 0.14, 0, 110); }
  else if (n === 'warn') { tone(1250, 0.09, 'square', 0.1); tone(1250, 0.09, 'square', 0.1, 0.16); }
  else if (n === 'flash') { burst(0.16, 6000, 0.5); tone(2200, 0.06, 'square', 0.12); }
  else if (n === 'crash') { burst(0.7, 2400, 0.8); tone(90, 0.4, 'sine', 0.4, 0, 40); }
  else if (n === 'bump') burst(0.09, 500, 0.25);
  else if (n === 'ring') { for (let i = 0; i < 3; i++) { tone(1175, 0.11, 'sine', 0.16, i * 0.42); tone(1397, 0.11, 'sine', 0.16, i * 0.42 + 0.13); } }
  else if (n === 'wash') burst(1.4, 5000, 0.2);
}

// ---- 07-traffic.js ----
// ===== Traffic, police, radars, checkpoints =====
const TR = { cars: [], n: 0, body: null, lights: null, ptsPos: null, ptsGeo: null, ptsMat: null, chase: null, cps: [], warn: null, warnD: 0, spawnT: 0, dm: null };
const CAR_COLS = [0xd9d9d9, 0x17181c, 0x8a8d91, 0x25344f, 0x7a1b1b, 0xf2f2f2, 0x3b3f45, 0x5d6066, 0x2c4a3a, 0x101114, 0x1f3e6e, 0x9a9c9f, 0x4a4033];
const RADARS = [
  { x: (X[7] + X[8]) / 2, z: Z[0], ax: 'h', lim: 50 }, { x: (X[10] + X[11]) / 2, z: Z[NZ - 1], ax: 'h', lim: 50 },
  { x: X[0], z: (Z[3] + Z[4]) / 2, ax: 'v', lim: 50 }, { x: X[NX - 1], z: (Z[9] + Z[10]) / 2, ax: 'v', lim: 50 },
  { x: (X[9] + X[10]) / 2, z: Z[JR], ax: 'h', lim: 50 }, { x: X[6], z: (Z[8] + Z[9]) / 2, ax: 'v', lim: 50 },
  { x: (X[5] + X[6]) / 2, z: Z[3], ax: 'h', lim: 50 }, { x: (X[6] + X[7]) / 2, z: Z[5], ax: 'h', lim: 30 },
  { x: hcx(HZ0 + 760), z: HZ0 + 760, ax: 'v', lim: 110, hw: 13.5 }, { x: hcx(HZ0 + 1900), z: HZ0 + 1900, ax: 'v', lim: 130, hw: 13.5 }
];
for (const r of RADARS) { if (!r.hw) { const L = locCity(r.x, r.z); r.hw = r.ax === 'h' ? ZW[L.hj] : XW[L.vi]; } r.last = -99; }

function edgeOK(i, j, di, dj) {
  const i2 = i + di, j2 = j + dj; if (i2 < 0 || i2 >= NX || j2 < 0 || j2 >= NZ) return false;
  return !(di === 0 && Math.min(j, j2) === JR && !BRIDGES.has(i));
}
function carSetEdge(c) {
  c.len = c.di ? Math.abs(X[c.i + c.di] - X[c.i]) : Math.abs(Z[c.j + c.dj] - Z[c.j]);
  const hw = c.di ? ZW[c.j] : XW[c.i], lanes = hw > 11 ? [2.35, 5.85, 9.35] : hw > 9 ? [2.4, 6.2] : hw > 7 ? [3.6] : [2.25];
  c.off = lanes[c.lane % lanes.length]; c.vmax = hw > 11 ? 14.5 - (c.lane % 3) * 1.6 : hw > 9 ? 11.5 : hw > 7 ? 12 : 7.6;
}
function pickDir(c, i, j, di, dj) {
  const opts = [[di, dj, 3], [-dj, di, 1], [dj, -di, 1]].filter(o => edgeOK(i, j, o[0], o[1]));
  if (TR.chase && TR.chase.car === c) {
    let best = null, bd = 1e9;
    for (const o of [...opts, [-di, -dj, 0]]) { if (!edgeOK(i, j, o[0], o[1])) continue; const d = Math.abs(X[i + o[0]] - P.x) + Math.abs(Z[j + o[1]] - P.z); if (d < bd) { bd = d; best = o; } }
    if (best) return best;
  }
  if (!opts.length) return [-di, -dj, 0];
  let t = 0; for (const o of opts) t += o[2]; let r = Math.random() * t; for (const o of opts) { r -= o[2]; if (r <= 0) return o; } return opts[0];
}
function carPos(c) { c.x = X[c.i] + c.di * c.s - c.dj * c.off; c.z = Z[c.j] + c.dj * c.s + c.di * c.off; c.h = Math.atan2(c.di, -c.dj); }
function carLook(c, k) {
  const tc = new THREE.Color();
  if (c.pol) { c.sx = 1; c.sy = 1.05; c.sz = 1; tc.set(0xf4f6fa); }
  else { const r = Math.random(); if (c.mode === 'hwy' && c.lane === 2 && r < 0.45) { c.sx = 1.3; c.sy = 2.3; c.sz = 2.5; tc.set(r < 0.2 ? 0xdcdcdc : 0x4a5a78); } else if (r < 0.16) { c.sx = 1.1; c.sy = 1.5; c.sz = 1.22; tc.set(0xf0f0ee); } else { c.sx = 1; c.sy = 0.95 + Math.random() * 0.12; c.sz = 0.92 + Math.random() * 0.14; tc.set(CAR_COLS[Math.random() * CAR_COLS.length | 0]); } }
  TR.body.setColorAt(k, tc); TR.body.instanceColor.needsUpdate = true;
}
function carStartEdge(c, i, j, di, dj) {
  c.i = i; c.j = j; c.di = di; c.dj = dj; c.lane = Math.random() * 3 | 0; carSetEdge(c); c.nd = pickDir(c, i + di, j + dj, di, dj); c.turn = c.nd[0] !== di || c.nd[1] !== dj;
}
function carSpawnGrid(c, k, minD) {
  const L = locCity(clamp(P.x, X[0], X[NX - 1]), clamp(P.z, Z[0], Z[NZ - 1])), li = L.i, lj = L.j;
  for (let t = 0; t < 14; t++) {
    const i = clamp(li + (Math.random() * 7 | 0) - 3, 0, NX - 1), j = clamp(lj + (Math.random() * 7 | 0) - 3, 0, NZ - 1);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(d => edgeOK(i, j, d[0], d[1])); if (!dirs.length) continue;
    const d = dirs[Math.random() * dirs.length | 0]; carStartEdge(c, i, j, d[0], d[1]); c.s = Math.random() * c.len; carPos(c);
    const dd = Math.hypot(c.x - P.x, c.z - P.z); if (dd < (minD || 110) || dd > 340) continue;
    c.mode = 'grid'; c.v = c.vmax * 0.8; c.rx = c.x; c.rz = c.z; c.rh = c.h; c.stuck = 0; c.ghost = 0; carLook(c, k); return true;
  }
  c.mode = 'off'; return false;
}
function carSpawnHwy(c, k) {
  const jam = stepNow() && stepNow().jam, pd = Math.cos(P.h) < 0 ? 1 : -1, z = jam ? P.z + pd * (Math.random() < 0.88 ? 75 + Math.random() * 170 : -(30 + Math.random() * 40)) : P.z + (Math.random() < 0.5 ? -1 : 1) * (150 + Math.random() * 330);
  if (z < HZ0 + 50 || z > HP - 105 || Math.abs(z - HM) < RB + 35) { c.mode = 'off'; return false; }
  c.mode = 'hwy'; c.dir = Math.random() < 0.5 ? 1 : -1; if (jam && Math.random() < 0.9) c.dir = pd; c.lane = Math.random() * 3 | 0; c.off = [2.75, 6.25, 9.75][c.lane]; c.vmax = (jam && c.dir === pd ? [10, 8, 6.5] : [33, 29, 24])[c.lane] * (0.92 + Math.random() * 0.12);
  if (jam) for (const o of TR.cars) if (o !== c && o.mode === 'hwy' && o.dir === c.dir && o.lane === c.lane && Math.abs(o.z - z) < 11) { c.mode = 'off'; return false; }
  c.z = z; c.x = hcx(z) - c.dir * c.off; c.v = c.vmax; c.h = c.dir > 0 ? Math.PI : 0; c.rx = c.x; c.rz = c.z; c.rh = c.h; carLook(c, k); return true;
}
function aheadLimit(c, fx, fz, tv) {
  const reach = 7 + c.v * 1.2; c.byP = false;
  for (const o of TR.cars) {
    if (o === c || o.mode === 'off') continue; const dx = o.rx - c.rx, dz = o.rz - c.rz, a = dx * fx + dz * fz;
    if (a < 0.8 || a > reach || Math.abs(-dx * fz + dz * fx) > 1.75) continue; tv = Math.min(tv, Math.max(0, (a - 6.2) * 1.3));
  }
  const dx = P.x - c.rx, dz = P.z - c.rz, a = dx * fx + dz * fz;
  if (a > 0.8 && a < reach && Math.abs(-dx * fz + dz * fx) < 1.5) { const q = Math.max(0, (a - 5.5) * 1.3); if (q < tv) { tv = q; c.byP = true; } }
  return tv;
}
function carStepGrid(c, dt) {
  const fx = c.di, fz = c.dj, rem = c.len - c.s, chasing = TR.chase && TR.chase.car === c; let tv = c.vmax * c.agg;
  if (chasing) { tv = Math.min(37, Math.max(14, Math.abs(P.v) + 7)); if (c.turn && rem < 24) tv = Math.min(tv, 8 + rem * 0.5); }
  else { if (c.turn && rem < 16) tv = Math.min(tv, 4 + rem * 0.35); if (c.ghost > 0) c.ghost -= dt; else tv = aheadLimit(c, fx, fz, tv); }
  c.v += clamp(tv - c.v, -10 * dt, (chasing ? 6 : 3) * dt); c.s += c.v * dt;
  if (c.v < 0.4 && !chasing) { c.stuck += dt; if (c.byP && c.stuck > 2.2 && !c.honked) { c.honked = true; sfx('carhorn', clamp(1.4 - Math.hypot(c.rx - P.x, c.rz - P.z) / 20, 0.3, 1)); } if (c.stuck > 6) { c.ghost = 2.5; c.stuck = 0; } } else { c.stuck = 0; c.honked = false; }
  if (chasing) {
    const dx = P.x - c.x, dz = P.z - c.z;
    if (dx * fx + dz * fz < -25 && c.s > 6 && rem > 6) { c.uT = (c.uT || 0) + dt; if (c.uT > 0.7) { c.i += c.di; c.j += c.dj; c.di = -c.di; c.dj = -c.dj; c.s = c.len - c.s; c.v *= 0.3; c.uT = 0; c.nd = pickDir(c, c.i + c.di, c.j + c.dj, c.di, c.dj); c.turn = true; } } else c.uT = 0;
  }
  let guard = 0;
  while (c.s >= c.len && guard++ < 3) {
    c.s -= c.len; c.i += c.di; c.j += c.dj; const nd = (chasing ? null : c.nd) || pickDir(c, c.i, c.j, c.di, c.dj);
    c.di = nd[0]; c.dj = nd[1]; carSetEdge(c); c.nd = pickDir(c, c.i + c.di, c.j + c.dj, c.di, c.dj); c.turn = c.nd[0] !== c.di || c.nd[1] !== c.dj;
  }
  carPos(c);
}
function carFar(c) {
  const d = Math.hypot(c.x - P.x, c.z - P.z); if (c.mode !== 'hwy') return d >= 430; const st = stepNow(); if (!(st && st.jam)) return d >= 560;
  const pd = Math.cos(P.h) < 0 ? 1 : -1, a = (c.z - P.z) * pd; return a < -80 || a > 290 || (c.dir !== pd && d > 150);
}
function carStepHwy(c, dt) {
  const sl = (hcx(c.z + 1) - hcx(c.z - 1)) / 2, inv = 1 / Math.hypot(sl, 1), fx = c.dir * sl * inv, fz = c.dir * inv;
  const tv = aheadLimit(c, fx, fz, c.vmax); c.v += clamp(tv - c.v, -9 * dt, 2.5 * dt); c.z += c.dir * c.v * inv * dt;
  c.x = hcx(c.z) - c.dir * c.off; c.h = Math.atan2(fx, -fz);
  if (c.z < HZ0 + 40 || c.z > HP - 95 || Math.abs(c.z - HM) < RB + 25) c.mode = 'off';
}

function carGeo() {
  const b = new GB(), l = new GB(), wh = [1, 1, 1], gl = [0.05, 0.06, 0.075], tyre = [0.025, 0.025, 0.028], hub = [0.5, 0.5, 0.52];
  b.addGeo(loft([{ z: -2.14, y: 0.52, w: 0.62, t: 0.13, b: 0.2, n: 3 }, { z: -1.98, y: 0.56, w: 0.84, t: 0.2, b: 0.27, n: 3.6 }, { z: -1.2, y: 0.6, w: 0.9, t: 0.24, b: 0.31, n: 4 }, { z: 0, y: 0.62, w: 0.91, t: 0.26, b: 0.33, n: 4 }, { z: 1.3, y: 0.64, w: 0.9, t: 0.28, b: 0.35, n: 4 }, { z: 1.98, y: 0.64, w: 0.84, t: 0.26, b: 0.33, n: 3.6 }, { z: 2.14, y: 0.62, w: 0.66, t: 0.2, b: 0.27, n: 3 }], { seg: 16, sub: 2 }), I4, wh);
  b.addGeo(loft([{ z: -0.85, y: 0.9, w: 0.7, t: 0.05, b: 0.08, n: 3.5 }, { z: -0.4, y: 1.12, w: 0.75, t: 0.2, b: 0.28, n: 3.5 }, { z: 0.3, y: 1.18, w: 0.77, t: 0.23, b: 0.33, n: 3.5 }, { z: 1.15, y: 1.14, w: 0.75, t: 0.21, b: 0.29, n: 3.5 }, { z: 1.75, y: 0.95, w: 0.7, t: 0.07, b: 0.1, n: 3.5 }], { seg: 16, sub: 2 }), I4, gl);
  b.addGeo(loft([{ z: -0.42, y: 1.36, w: 0.66, t: 0.035, b: 0.03, n: 4 }, { z: 0.3, y: 1.4, w: 0.7, t: 0.035, b: 0.03, n: 4 }, { z: 1.12, y: 1.36, w: 0.66, t: 0.035, b: 0.03, n: 4 }], { seg: 12, sub: 2 }), I4, wh);
  for (const sx of [-1, 1]) {
    for (const z of [-1.32, 1.34]) { b.addGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16).rotateZ(Math.PI / 2).translate(sx * 0.81, 0.32, z), I4, tyre); b.addGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 12).rotateZ(Math.PI / 2).translate(sx * 0.925, 0.32, z), I4, hub); }
    for (const z of [-0.5, 0.42, 1.25]) b.boxM(TRS(sx * 0.752, 1.12, z, 0.03, 0.46, 0.07, 0, 0, sx * 0.16), wh);
    l.boxM(TRS(sx * 0.6, 0.67, -2.1, 0.4, 0.11, 0.08, 0, sx * -0.25), [1, 0.96, 0.82]); l.boxM(TRS(sx * 0.62, 0.76, 2.105, 0.36, 0.1, 0.08, 0, sx * 0.2), [1, 0.04, 0.02]);
  }
  return [b.build(), l.build()];
}
const PK = { max: 0, mesh: null, sh: null, key: '' };
function parkedRefresh(force) {
  const L = locCity(clamp(P.x, X[0], X[NX - 1]), clamp(P.z, Z[0], Z[NZ - 1])), ci = L.i, cj = L.j, key = ci + ',' + cj; if (!force && key === PK.key) return; PK.key = key;
  const list = [], add = (kind, i, j) => {
    const sides = pkSides(kind, i, j); if (!sides) return; const n = pkCount(kind, i, j), hw = kind ? XW[i] : ZW[j];
    for (const side of sides) for (let k = 0; k < n; k++) {
      if (!pkUsed(kind, i, j, side, k)) continue; const s = PEND + (k + 0.5) * PSLOT, x = kind ? X[i] + side * (hw - 1.02) : X[i] + XW[i] + s, z = kind ? Z[j] + ZW[j] + s : Z[j] + side * (hw - 1.02);
      list.push({ x, z, h: kind ? (side > 0 ? 0 : Math.PI) : (side > 0 ? Math.PI / 2 : -Math.PI / 2), c: pkHash(k, i * 3 + kind, j, side + 2), d: Math.abs(x - P.x) + Math.abs(z - P.z) });
    }
  };
  for (let j = cj - 2; j <= cj + 3; j++) for (let i = ci - 2; i <= ci + 3; i++) { if (j >= 0 && j < NZ && i >= 0 && i < NX - 1) add(0, i, j); if (i >= 0 && i < NX && j >= 0 && j < NZ - 1) add(1, i, j); }
  list.sort((a, b) => a.d - b.d); const d = TR.dm, tc = new THREE.Color();
  for (let k = 0; k < PK.max; k++) {
    const q = list[k];
    if (!q) { d.position.set(0, -60, 0); d.rotation.set(0, 0, 0); d.scale.set(0.001, 0.001, 0.001); d.updateMatrix(); PK.mesh.setMatrixAt(k, d.matrix); PK.sh.setMatrixAt(k, d.matrix); continue; }
    const van = q.c % 11 === 0; d.position.set(q.x, 0, q.z); d.rotation.set(0, -q.h, 0); d.scale.set(van ? 1.08 : 1, van ? 1.42 : 0.94 + (q.c % 7) * 0.02, van ? 1.14 : 0.9 + (q.c % 5) * 0.035); d.updateMatrix(); PK.mesh.setMatrixAt(k, d.matrix);
    tc.set(van ? 0xeeeeea : CAR_COLS[q.c % CAR_COLS.length]); PK.mesh.setColorAt(k, tc);
    d.position.y = 0.045; d.scale.set(1.25, 1, 1.25); d.updateMatrix(); PK.sh.setMatrixAt(k, d.matrix);
  }
  PK.mesh.instanceMatrix.needsUpdate = true; PK.mesh.instanceColor.needsUpdate = true; PK.sh.instanceMatrix.needsUpdate = true;
}

function initTraffic(scene, n) {
  TR.n = n; TR.dm = new THREE.Object3D();
  const [bg, lg] = carGeo();
  const cm = TR.carMat = noRefl(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.26, envMap: W.envTex })); W.pbr.push(cm);
  TR.body = new THREE.InstancedMesh(bg, cm, n); TR.lights = new THREE.InstancedMesh(lg, noRefl(new THREE.MeshBasicMaterial({ vertexColors: true })), n);
  TR.body.frustumCulled = TR.lights.frustumCulled = false; TR.body.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(TR.body, TR.lights);
  const shm = new THREE.MeshBasicMaterial({ map: W.TX.blob, color: 0x000000, transparent: true, depthWrite: false, opacity: 0.62 }), shg = new THREE.PlaneGeometry(2.1, 4.9).rotateX(-Math.PI / 2);
  TR.sh = new THREE.InstancedMesh(shg, shm, n); TR.sh.frustumCulled = false; TR.sh.renderOrder = 1; scene.add(TR.sh);
  PK.max = UI.touch ? 170 : 240; PK.mesh = new THREE.InstancedMesh(bg, cm, PK.max); PK.mesh.frustumCulled = false; PK.mesh.setColorAt(0, new THREE.Color(1, 1, 1)); PK.sh = new THREE.InstancedMesh(shg, shm, PK.max); PK.sh.frustumCulled = false; PK.sh.renderOrder = 1; scene.add(PK.mesh, PK.sh);
  const col = new Float32Array(n * 6); for (let k = 0; k < n; k++) col.set([1, 0.95, 0.8, 1, 0.07, 0.04], k * 6);
  TR.ptsPos = new Float32Array(n * 6); TR.ptsGeo = new THREE.BufferGeometry(); TR.ptsGeo.setAttribute('position', new THREE.BufferAttribute(TR.ptsPos, 3)); TR.ptsGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  TR.ptsMat = new THREE.PointsMaterial({ size: 3, map: W.TX.glow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const pts = new THREE.Points(TR.ptsGeo, TR.ptsMat); pts.frustumCulled = false; scene.add(pts);
  // headlight and tail-light reflections on the wet road
  TR.refPos = new Float32Array(n * 6); TR.refGeo = new THREE.BufferGeometry(); TR.refGeo.setAttribute('position', new THREE.BufferAttribute(TR.refPos, 3)); TR.refGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const rp = new THREE.Points(TR.refGeo, W.reflMat); rp.frustumCulled = false; scene.add(rp); TR.refPts = rp;
  for (let k = 0; k < n; k++) TR.cars.push({ k, mode: 'off', pol: k < 2, x: 0, z: 0, h: 0, rx: 0, rz: 0, rh: 0, v: 0, s: 0, len: 1, i: 0, j: 0, di: 1, dj: 0, off: 2.25, lane: 0, vmax: 8, agg: 0.85 + Math.random() * 0.25, sx: 1, sy: 1, sz: 1, stuck: 0, ghost: 0, nd: null, turn: false, dir: 1 });
  const blue = noRefl(new THREE.MeshBasicMaterial({ color: 0x2a6bff }));
  const mkBar = () => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.3), blue), b = a.clone(); a.position.set(-0.3, 1.5, 0.3); b.position.set(0.3, 1.5, 0.3); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.TX.glow, color: 0x3d7dff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp.position.set(0, 1.8, 0.3); sp.scale.setScalar(9); g.add(a, b, sp); g.userData = { a, b, sp }; scene.add(g); return g; };
  TR.cars[0].bar = mkBar(); TR.cars[1].bar = mkBar();
  // speed cameras
  const rg = new GB();
  for (const r of RADARS) { const px = r.ax === 'h' ? r.x : r.x + r.hw + 0.9, pz = r.ax === 'h' ? r.z + r.hw + 0.9 : r.z; rg.addGeo(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 8).translate(px, 1.8, pz), I4, [0.25, 0.25, 0.27]); rg.box(px - 0.3, 3.6, pz - 0.3, px + 0.3, 4.5, pz + 0.3, [0.07, 0.07, 0.08]); rg.box(px - 0.32, 3.75, pz - 0.32, px + 0.32, 3.95, pz + 0.32, [0.85, 0.7, 0.05]); r.px = px; r.pz = pz; }
  scene.add(new THREE.Mesh(rg.build(), noRefl(new THREE.MeshLambertMaterial({ vertexColors: true }))));
  TR.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.TX.glow, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, depthTest: false })); TR.flash.scale.setScalar(26); TR.flash.visible = false; scene.add(TR.flash);
  // police checkpoints (reusable)
  const cones = new GB(); for (let q = 0; q < 6; q++) { cones.addGeo(new THREE.ConeGeometry(0.16, 0.62, 10).translate(-1.4 + q * 0.75, 0.33, 2.4 - q * 0.75), I4, [1, 0.38, 0.05]); cones.addGeo(new THREE.CylinderGeometry(0.11, 0.125, 0.12, 10).translate(-1.4 + q * 0.75, 0.36, 2.4 - q * 0.75), I4, [0.95, 0.95, 0.95]); }
  cones.addGeo(new THREE.CapsuleGeometry(0.2, 0.9, 4, 10).translate(0.6, 0.95, -1.2), I4, [0.04, 0.06, 0.16]); cones.addGeo(new THREE.SphereGeometry(0.13, 10, 8).translate(0.6, 1.75, -1.2), I4, [0.75, 0.6, 0.5]); cones.boxM(TRS(0.6, 1.25, -1.2, 0.46, 0.22, 0.44), [0.85, 0.9, 0.2]);
  const cgeo = cones.build(), cmat = noRefl(new THREE.MeshLambertMaterial({ vertexColors: true })), pcm = cm.clone(); pcm.vertexColors = true;
  for (let k = 0; k < 3; k++) {
    const grp = new THREE.Group(), car = new THREE.Mesh(bg, pcm); car.position.set(-3.2, 0, 0); car.rotation.y = 0.5; grp.add(car, new THREE.Mesh(cgeo, cmat)); const bar = mkBar(); scene.remove(bar); bar.position.set(-3.2, 0, 0); bar.rotation.y = 0.5; grp.add(bar); grp.visible = false; scene.add(grp);
    TR.cps.push({ grp, bar, on: false, used: false, seen: false, x: 0, z: 0, key: '', name: '' });
  }
}

function clearCheckpoints() { for (const c of TR.cps) { c.on = false; c.grp.visible = false; } }
function placeCheckpoints(rt, n, rng) {
  const cand = [];
  for (let k = 1; k < rt.nodes.length - 2; k++) { const a = rt.nodes[k], b = rt.nodes[k + 1]; if (a >= NX * NZ || b >= NX * NZ) continue; const A = NODES[a], B = NODES[b]; const per = (A.z === B.z && (A.z === Z[0] || A.z === Z[NZ - 1])) || (A.x === B.x && (A.x === X[0] || A.x === X[NX - 1])); if (!per) cand.push([a, b]); }
  for (let k = 0; k < n && cand.length; k++) {
    const e = cand.splice(Math.floor(rng() * cand.length), 1)[0], A = NODES[e[0]], B = NODES[e[1]], c = TR.cps[k];
    c.x = (A.x + B.x) / 2; c.z = (A.z + B.z) / 2; c.on = true; c.used = false; c.seen = false; c.key = ekey(e[0], e[1]); c.name = roadAt(c.x, c.z).name;
    const hor = A.z === B.z, dir = hor ? Math.sign(B.x - A.x) : Math.sign(B.z - A.z);
    c.grp.position.set(c.x, 0, c.z); c.grp.rotation.y = hor ? (dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (dir > 0 ? Math.PI : 0); c.grp.visible = true;
  }
}

function trafficTick(dt) {
  const onH = P.z > CZ1 + 30;
  TR.spawnT -= dt;
  if (TR.spawnT <= 0) {
    TR.spawnT = 0.3;
    for (const c of TR.cars) {
      if ((TR.chase && TR.chase.car === c) || c === TR.keep) continue;
      if (c.mode !== 'off' && !carFar(c)) continue;
      if (c.pol) { if (!onH && G.state === 'ride') carSpawnGrid(c, c.k, 150); else c.mode = 'off'; }
      else if (P.z > CZ1 - 80 && Math.random() < (onH ? 0.95 : 0.35)) carSpawnHwy(c, c.k); else if (!onH) carSpawnGrid(c, c.k); else c.mode = 'off';
      if (c.mode !== 'off') break;
    }
  }
  parkedRefresh(false);
  const d = TR.dm, a = Math.min(1, dt * 7), fl = Math.floor(W.t * 5) % 2, pp = TR.ptsPos, rf = TR.refPos;
  for (const c of TR.cars) {
    const k = c.k;
    if (c.mode === 'grid') carStepGrid(c, dt); else if (c.mode === 'hwy') carStepHwy(c, dt);
    if (c.mode === 'off') { d.position.set(0, -60, 0); d.scale.set(0.001, 0.001, 0.001); d.rotation.set(0, 0, 0); pp[k * 6 + 1] = pp[k * 6 + 4] = -60; }
    else {
      c.rx += (c.x - c.rx) * a; c.rz += (c.z - c.rz) * a; c.rh += angDiff(c.h, c.rh) * Math.min(1, dt * 5);
      d.position.set(c.rx, 0, c.rz); d.rotation.set(0, -c.rh, 0); d.scale.set(c.sx, c.sy, c.sz);
      const fx = Math.sin(c.rh), fz = -Math.cos(c.rh), l = 2.25 * c.sz;
      pp[k * 6] = c.rx + fx * l; pp[k * 6 + 1] = 0.74 * c.sy; pp[k * 6 + 2] = c.rz + fz * l; pp[k * 6 + 3] = c.rx - fx * l; pp[k * 6 + 4] = 0.82 * c.sy; pp[k * 6 + 5] = c.rz - fz * l;
    }
    d.updateMatrix(); TR.body.setMatrixAt(k, d.matrix); TR.lights.setMatrixAt(k, d.matrix);
    rf[k * 6] = pp[k * 6]; rf[k * 6 + 1] = -pp[k * 6 + 1]; rf[k * 6 + 2] = pp[k * 6 + 2]; rf[k * 6 + 3] = pp[k * 6 + 3]; rf[k * 6 + 4] = -pp[k * 6 + 4]; rf[k * 6 + 5] = pp[k * 6 + 5];
    if (c.mode !== 'off') { d.position.y = 0.045; d.scale.set(c.sx * 1.2, 1, c.sz * 1.2); d.updateMatrix(); } TR.sh.setMatrixAt(k, d.matrix);
    if (c.bar) { const on = c.mode !== 'off', hot = TR.chase && TR.chase.car === c; c.bar.visible = on; if (on) { c.bar.position.set(c.rx, 0, c.rz); c.bar.rotation.y = -c.rh; const u = c.bar.userData; u.a.visible = !hot || fl === 0; u.b.visible = !hot || fl === 1; u.sp.visible = hot && W.night > 0.2; u.sp.material.opacity = fl ? 1 : 0.45; } }
  }
  TR.body.instanceMatrix.needsUpdate = true; TR.lights.instanceMatrix.needsUpdate = true; TR.sh.instanceMatrix.needsUpdate = true; TR.ptsGeo.attributes.position.needsUpdate = true; TR.refGeo.attributes.position.needsUpdate = true; TR.refPts.visible = W.lightsOn;
  TR.ptsMat.opacity = 0.25 + W.night * 0.75;
  for (const c of TR.cps) if (c.on) { const u = c.bar.userData; u.a.visible = fl === 0; u.b.visible = fl === 1; u.sp.material.opacity = fl ? 1 : 0.4; }
  if (TR.flash.visible && W.t > TR.flashEnd) TR.flash.visible = false;
}
function trafficFill() { parkedRefresh(true); for (const c of TR.cars) { if (c.pol) carSpawnGrid(c, c.k, 160); else if (P.z > CZ1 + 30) carSpawnHwy(c, c.k); else carSpawnGrid(c, c.k, 60); } }
function carHit() {
  for (const c of TR.cars) {
    if (c.mode === 'off') continue; const dx = P.x - c.rx, dz = P.z - c.rz; if (dx * dx + dz * dz > 64) continue;
    const fx = Math.sin(c.rh), fz = -Math.cos(c.rh), a = dx * fx + dz * fz, l = -dx * fz + dz * fx;
    if (Math.abs(a) < 2.15 * c.sz + 0.75 && Math.abs(l) < 0.9 * c.sx + 0.42) return { c, a, l, rel: Math.abs(P.v - c.v * Math.cos(angDiff(P.h, c.rh))) };
  }
  return null;
}
function startChase(c, reason) { TR.chase = { car: c, reason, t: 0, stopT: 0, lostT: 0, d: 0 }; c.nd = null; c.ghost = 0; onChaseStart(reason); }
function policeTick(dt) {
  const kmh = Math.abs(P.v) * 3.6, lim = roadAt(P.x, P.z).limit;
  const off = P.wanted ? P.wanted : kmh > lim + 25 ? 'vitesse' : (P.walkT > 0.8 && kmh > 12) ? 'trottoir' : null;
  if (!TR.chase) {
    if (off && P.lockT <= 0) for (const c of [TR.cars[0], TR.cars[1]]) {
      if (c.mode !== 'grid') continue; const dx = P.x - c.rx, dz = P.z - c.rz, d = Math.hypot(dx, dz);
      if (d < 85 && (d < 32 || Math.abs(dx) < 13 || Math.abs(dz) < 13)) { startChase(c, off); break; }
    }
    return;
  }
  const ch = TR.chase, c = ch.car, d = Math.hypot(P.x - c.rx, P.z - c.rz); ch.d = d; ch.t += dt;
  if (off === 'vitesse' && ch.reason === 'trottoir') ch.reason = 'vitesse';
  if (d < 12 && Math.abs(P.v) < 2.2) { ch.stopT += dt; if (ch.stopT > 1) { TR.chase = null; P.wanted = null; onBusted(ch); } } else ch.stopT = 0;
  if (TR.chase && (d > (stepNow() && stepNow().chase ? 165 : 270) || P.z > CZ1 + 90 || c.mode !== 'grid')) { ch.lostT += dt; if (ch.lostT > 5) { TR.chase = null; P.wanted = null; onEscaped(ch); } } else ch.lostT = 0;
}
function checkpointTick() {
  const kmh = Math.abs(P.v) * 3.6;
  for (const c of TR.cps) {
    if (!c.on) continue; const d = Math.hypot(P.x - c.x, P.z - c.z);
    if (!c.seen && d < 200 && (Math.abs(P.x - c.x) < 14 || Math.abs(P.z - c.z) < 14)) { c.seen = true; onCheckpointSeen(c); }
    if (!c.used && d < 15) {
      c.used = true;
      if (kmh > 58) { const car = TR.cars[0]; const L = locCity(c.x, c.z), i = L.vi >= 0 ? L.vi : L.i, j = L.hj >= 0 ? L.hj : L.j; const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(q => edgeOK(i, j, q[0], q[1])); const q = dirs[0]; car.pol = true; carStartEdge(car, i, j, q[0], q[1]); car.s = 2; carPos(car); car.rx = c.x; car.rz = c.z; car.rh = car.h; car.mode = 'grid'; car.v = 6; carLook(car, car.k); P.wanted = 'fuite'; startChase(car, 'fuite'); }
      else onControl(c, kmh);
    }
  }
}
function radarTick(px, pz) {
  let warn = null, wd = 1e9; const fx = Math.sin(P.h), fz = -Math.cos(P.h), kmh = Math.abs(P.v) * 3.6;
  for (const r of RADARS) {
    const dx = r.x - P.x, dz = r.z - P.z, d = Math.hypot(dx, dz); if (d > 320) continue;
    if ((r.ax === 'h' ? Math.abs(dz) : Math.abs(dx)) > r.hw + 1.5) continue;
    if (d < 260 && dx * fx + dz * fz > 0 && d < wd) { wd = d; warn = r; }
    const a = r.ax === 'h' ? px - r.x : pz - r.z, b = r.ax === 'h' ? P.x - r.x : P.z - r.z;
    if (a * b <= 0 && a !== b && W.t - r.last > 4) { r.last = W.t; if (kmh > (r.lim >= 100 ? r.lim * 1.05 : r.lim + 5)) { TR.flash.position.set(r.px, 4, r.pz); TR.flash.visible = true; TR.flashEnd = W.t + 0.14; onFlashed(r, kmh); } }
  }
  if (warn && warn !== TR.warn) sfx('warn'); TR.warn = warn; TR.warnD = wd;
}

// ---- 08-game.js ----
// ===== Game state, bike physics, missions, events =====
const G = { state: 'boot', ch: null, view: 0, money: store.get('eur', 250), pts: store.get('pts', 12), done: store.get('done', 0), M: null, route: null, gps: null, routeT: 0, avoid: new Set(), call: null, callAt: 75, todFree: 'night', overlay: 0, endKey: null, endUntil: 0, ev: null, hand: 1 };
const P = { x: 0, z: 0, h: Math.PI / 2, v: 0, lean: 0, steer: 0, thr: 0, fuel: 0.8, crashT: 0, lockT: 0, immune: 0, gear: 1, rpm: 0, walkT: 0, surf: 0, revT: 0, wanted: null, clean: false, bump: 0, acc: 0, stT: 0, slide: 0, slideT: 0, skT: 0, pitch: 0, rev: false };
const IN = { steer: 0, thr: 0, brk: 0 };
const GEARS = [15, 25, 35, 46, 58, 78];
function save() { store.set('eur', G.money); store.set('pts', G.pts); store.set('done', G.done); }
function fuelRange(ch) { return 9000 * ch.tank / 26.5; }
function others() { return CHAR_IDS.filter(c => c !== G.ch.id); }

function spawnAt(p, h) { const k = G.ch ? Math.max(0, CHAR_IDS.indexOf(G.ch.id)) : 1; P.x = p.x + (k - 1.5) * 2.3; P.z = p.z + 1.9 - Math.abs(k - 1.5) * 0.9; P.h = h == null ? Math.PI / 2 : h; P.v = 0; P.lean = 0; P.steer = 0; if (hitAt(P.x, P.z)) { P.z = p.z; } }
function unstick() {
  const n = NODES[nearestNode(P.x, P.z)]; P.x = n.x + 2.6; P.z = n.z + 2.6; P.v = 0; P.lean = 0;
  if (hitAt(P.x, P.z)) { P.x = n.x; P.z = n.z; }
}

function crash(sp, kind) {
  if (P.immune > 0 || CR.on) return;
  const cost = Math.round(20 + sp * 5); G.money -= cost; if (G.M) G.M.crashes++; sfx('crash');
  crashStart(sp, kind);
  toast(null, (kind === 'slide' ? 'La roue arrière a décroché. ' : sp > 16 ? 'Grosse chute. ' : 'Chute. ') + 'Carénage rayé : −' + cost + ' €.'); save(); mechHit('crash');
}

function stepBike(dt) {
  const B = G.ch; let thr = IN.thr, brk = IN.brk, st = IN.steer;
  if (P.lockT > 0) { P.lockT -= dt; thr = 0; brk = 1; st = 0; P.thr = 0; }
  if (G.overlay > 0) { thr = 0; brk = 1; st = 0; P.thr = 0; }
  if (P.fuel <= 0) thr = 0;
  if (P.immune > 0) P.immune -= dt; if (P.crashT > 0) P.crashT -= dt; if (P.scrT > 0) P.scrT -= dt;
  P.thr += (thr - P.thr) * Math.min(1, dt * 5);
  const v = P.v, av = Math.abs(v);
  const ez = SAVE.assist ? 1 : 0, hard = clamp((Math.abs(st) - 0.5) / 0.5, 0, 1) * clamp((av - 9.5) / 5, 0, 1) * ez;
  P.steer += (st - P.steer) * Math.min(1, dt * (av < 6 ? 11 : 8.5));
  const auth = 1 - 0.5 * clamp((av - 24) / 40, 0, 1), tl = P.steer * B.maxLean * clamp(av / 9, 0, 1) * auth, lr = B.leanRate * (1.5 + 0.35 * ez) * G.hand;
  P.lean += clamp(tl - P.lean, -lr * dt, lr * dt);
  // below ~85 km/h the bike holds a tighter line than pure lean physics would give: town corners without stopping
  const sk = Math.max(clamp((Math.abs(P.steer) - 0.45) / 0.45, 0, 1) * clamp((av - 14.5) / 9, 0, 1), brk * clamp((Math.abs(P.lean) - 0.45) / 0.22, 0, 1) * clamp((av - 13) / 8, 0, 1));
  P.slide += (sk - P.slide) * Math.min(1, dt * (sk > P.slide ? 5 : 2.5));
  if (P.slide > 0.78 && P.lockT <= 0) { P.slideT += dt; if (P.slideT > 0.85) { P.slideT = 0; crash(av, 'slide'); return; } } else P.slideT = Math.max(0, P.slideT - dt * 2);
  if (P.slide > 0.3) { P.skT -= dt; if (P.skT <= 0) { P.skT = 0.3; sfx('wash', 0.2 * P.slide); } }
  const grip = (1 + (0.5 + 0.5 * ez) * clamp((24 - av) / 14, 0, 1)) * (1 - 0.45 * P.slide);
  const wHi = 9.81 * Math.tan(P.lean) * grip / Math.max(av, 4), wLo = v * Math.tan(P.steer * 0.62) / 1.6;
  P.h += lerp(wLo, wHi * (v < 0 ? -1 : 1), clamp((av - 2.5) / 4, 0, 1)) * dt;
  if (P.h > Math.PI) P.h -= TAU; else if (P.h < -Math.PI) P.h += TAU;
  const surf = P.surf = surfAt(P.x, P.z); let a = 0;
  if (v >= 0) a = P.thr * (1 - 0.75 * hard) * G.hand * Math.min(B.fmax, B.kw * 1000 / (B.mass * Math.max(v, 4))) - 0.6 * B.cda * v * v / B.mass - (v > 0.3 ? 0.22 : 0) - (P.thr < 0.05 && v > 1 ? 1.5 : 0) - hard * 4.2 - 3.2 * P.slide;
  if (brk > 0) {
    if (v > 0.3) { a -= brk * (B.brake || 13); P.revT = 0; }
    else if (P.thr < 0.05 && P.lockT <= 0 && G.overlay <= 0) { P.revT += dt; if (P.revT > 0.45) a = v > -2.4 ? -2.2 : 0; else a = 0; }
  } else { P.revT = 0; if (v < 0) a = 3; }
  if (surf === 1) a -= v * 0.4 * (B.id === 'ste' ? 0.45 : 1);
  if (P.rev) { if (v > 0.6) P.rev = false; else a = brk > 0 ? Math.min(9, -v * 8) : P.thr > 0.05 ? (v > -3.2 ? -2.8 * P.thr : 0) : -v * 2; }
  let nv = v + a * dt; if (P.rev) nv = clamp(nv, -3.4, 0);
  if (v > 0 && nv < 0) nv = 0; if (v < 0 && nv > 0 && brk === 0 && P.thr < 0.05) nv = 0;
  if (P.thr < 0.05 && brk === 0 && Math.abs(nv) < 0.2) nv = 0;
  if (brk > 0 && P.thr < 0.05 && v >= 0 && v <= 0.3 && nv > 0) nv = 0;
  P.acc = lerp(P.acc, (nv - v) / Math.max(dt, 0.001), Math.min(1, dt * 6)); P.v = nv;
  P.pitch = lerp(P.pitch, clamp(-P.acc * 0.011, -0.065, 0.095), Math.min(1, dt * 7));
  // sidewalk time, curb bump
  if (surf === 1) P.walkT += dt; else P.walkT = 0;
  if (surf !== P.lastSurf) { if ((surf === 1 || P.lastSurf === 1 || surf === 2 || P.lastSurf === 2) && av > 2 && P.lastSurf != null) { P.bump = 1; sfx('bump'); } P.lastSurf = surf; }
  P.bump *= Math.exp(-dt * 9);
  // move
  const fx = Math.sin(P.h), fz = -Math.cos(P.h); let nx = P.x + fx * P.v * dt, nz = P.z + fz * P.v * dt;
  if (hitAt(nx, nz)) {
    // a glancing touch scrubs speed and straightens the bike; only a real impact (speed into the obstacle) is a fall
    const sp = Math.abs(P.v), okX = !hitAt(nx, P.z), okZ = !okX && !hitAt(P.x, nz), imp = okX ? Math.abs(fz) * sp : okZ ? Math.abs(fx) * sp : sp;
    if (imp > 7.5) { if (P.immune > 0) P.v = 0; else crash(sp); nx = P.x; nz = P.z; }
    else if (okX) { nz = P.z; P.v *= 1 - (2.5 + imp * 0.5) * dt; P.h += angDiff(fx > 0 ? Math.PI / 2 : -Math.PI / 2, P.h) * Math.min(1, dt * 3); }
    else if (okZ) { nx = P.x; P.v *= 1 - (2.5 + imp * 0.5) * dt; P.h += angDiff(fz > 0 ? Math.PI : 0, P.h) * Math.min(1, dt * 3); }
    else { nx = P.x; nz = P.z; P.v = 0; }
    if (imp > 3 && imp <= 7.5 && !(P.scrT > 0)) { P.scrT = 0.6; sfx('bump'); mechHit('wall'); }
  }
  P.x = nx; P.z = nz;
  // fuel
  P.fuel -= av * dt / fuelRange(B) * (0.7 + 0.9 * P.thr) + dt * 0.00004;
  if (P.fuel <= 0) { P.fuel = 0; if (av < 0.5 && !P.dry) { P.dry = true; onDry(); } } else P.dry = false;
  // gears / rpm
  let g = P.gear; const r = av / GEARS[g - 1];
  if (r > 0.74 + P.thr * 0.2 && g < 6) g++; else if (g > 1 && av / GEARS[g - 2] < 0.62) g--;
  P.gear = g; P.rpm = lerp(P.rpm, clamp(0.1 + 0.9 * av / GEARS[g - 1], 0.1, 1), Math.min(1, dt * 12));
}

// ---------- fines, police callbacks ----------
function fine(eur, pts, text) {
  G.money -= eur; G.pts -= pts; if (G.M) { G.M.fines += eur; G.M.ptsLost += pts; }
  toast('police', text + ' ' + eur + ' €' + (pts ? ', ' + pts + ' point' + (pts > 1 ? 's' : '') + ' en moins.' : '.'));
  if (G.pts <= 0) { G.pts = 4; G.money -= 250; const why = 'Permis annulé. Stage de récupération : 250 €, 4 points rendus.'; if (G.M) endMission(false, why); else uiResult(false, 'Permis annulé', why, [['En poche', G.money + ' €']]); }
  save();
}
function onFlashed(r, kmh) {
  uiFlash(); sfx('flash'); const ret = Math.floor(r.lim >= 100 ? kmh * 0.95 : kmh - 5), ex = ret - r.lim;
  const pts = ex < 20 ? 1 : ex < 30 ? 2 : ex < 40 ? 3 : ex < 50 ? 4 : 6, eur = ex >= 50 ? 1500 : (ex < 20 && r.lim > 50) ? 68 : 135;
  fine(eur, pts, 'Flashé à ' + Math.round(kmh) + ' km/h, limité à ' + r.lim + '.');
}
function onChaseStart(reason) { sfx('warn'); toast('police', reason === 'fuite' ? 'Refus d’obtempérer. Ils sont derrière toi.' : reason === 'trottoir' ? 'Sur le trottoir, devant une patrouille. Gyrophare.' : 'Patrouille derrière toi. Gare-toi ou sème-les.'); netSay(1); }
function onBusted(ch) {
  P.lockT = 5;
  const cs = stepNow() && stepNow().chase;
  if (cs) { fine(135, 2, 'Rattrapé. Contrôle complet.'); if (G.M) endMission(false, 'Rattrapé. Ils avaient tout leur temps.'); return; }
  if (ch.reason === 'fuite') fine(750, 6, 'Contrôle après fuite.'); else if (ch.reason === 'trottoir') fine(135, 2, 'Circulation sur le trottoir.'); else fine(135, 3, 'Excès de vitesse constaté par la patrouille.');
}
function onEscaped() { toast(others()[0], 'Semés. Roule normalement maintenant.'); if (G.M) G.M.bonus += 20; }
function onCheckpointSeen(c) { toast(others()[Math.floor(Math.random() * 2)], 'Contrôle de police ' + c.name + '. Passe par ailleurs.'); G.avoid.add(c.key); G.routeT = 0; sfx('warn'); }
function onControl(c, kmh) {
  P.lockT = 7; const lim = roadAt(c.x, c.z).limit;
  toast('police', '« Bonsoir. Papiers du véhicule. » Sept secondes de perdues.');
  if (kmh > lim + 8) fine(90, 1, 'Vous arriviez un peu vite.');
}
function onDry() {
  let best = null, bd = 1e9; for (const k of STATIONS) { const s = PLACES[k], d = Math.hypot(s.x - P.x, s.z - P.z); if (d < bd) { bd = d; best = s; } }
  const ds = stepNow(); if (ds && (ds.fuelTight || ds.fuel)) endMission(false, ds.hidden ? 'Panne sèche. La rampe du parking était tout près, paraît-il.' : 'Panne sèche à ' + fmtDist(bd) + ' de la pompe.');
  G.money -= 150; P.x = best.x; P.z = best.z; P.v = 0; P.fuel = 1; save();
  toast(null, 'Panne sèche. Dépanneuse jusqu’à ' + best.name + ' : −150 €, plein compris.');
}

// ---------- missions ("casse-pipes") ----------
const MISSIONS = [
  { id: 'lbc', title: 'Le bon coin de minuit', from: 'anto', tod: 'night', tags: ['Nuit', 'Police'], reward: 150, brief: 'Top-case à 40 € sur leboncoin. Le vendeur ne répond qu’après 23 h. Qui vient ?', win: 'Une affaire. Il manque juste la clé.',
    build(r) { const item = r.pick(['le top-case 49 L', 'la paire de valises latérales', 'l’intercom « jamais servi »', 'la bulle haute', 'le casque modulable taille M']), who = r.pick(['Momo_75', 'Kévin-du-19', 'Gégé.moto', 'Sandrine92']), at = r.pick(['belleville', 'batignolles', 'montmartre', 'javel', 'nation']);
      return [{ to: at, text: 'Récupérer ' + item + ' chez ' + who, hold: 7, holdText: who + ' : « J’arrive, je suis au 6e sans ascenseur. »', done: 'C’est sanglé sur la selle. 40 €, « prix ferme ».', timed: 1.05 }, { to: 'qg', text: 'Ramener la trouvaille au QG', hold: 2, cp: 1 }]; } },
  { id: 'cles', title: 'Dépôt de clés', from: 'yoni', tod: 'dusk', tags: ['Chrono'], reward: 110, brief: 'J’ai un trousseau à récupérer et à déposer chez le gardien avant qu’il ferme la loge. Vous m’accompagnez ?', win: 'Le gardien n’a même pas levé les yeux.',
    build(r) { const a = r.pick(['opera', 'invalides', 'republique']), b = r.pick(['bercy', 'alesia', 'pigalle', 'trocadero']); return [{ to: a, text: 'Récupérer le trousseau', hold: 3, done: 'Clés en poche.' }, { to: b, text: 'Déposer les clés avant la fermeture de la loge', hold: 3, timed: 0.88, cp: 1 }]; } },
  { id: 'verre', title: 'Un verre en terrasse', from: 'ste', tod: 'night', tags: ['Nuit', 'Groupe', 'Police'], reward: 90, brief: 'On se retrouve en terrasse ? Je paie ma tournée. De Perrier, on roule.', win: 'Tout le monde est rentré, permis intact.',
    build(r) { const bar = r.pick(['oberkampf', 'pigalle', 'bastille', 'stmichel']); return [{ to: bar, text: 'Rejoindre la terrasse', hold: 9, holdText: 'Trois Perrier tranche. On roule, nous.', done: 'Addition : 21 €. Pour trois Perrier.' }, { to: 'qg', text: 'Rentrer au QG en évitant les contrôles', hold: 2, cp: 2 }]; } },
  { id: 'plein', title: 'Le plein sur la réserve', from: 'anto', tod: 'night', tags: ['Nuit', 'Essence'], reward: 70, brief: 'Voyant de réserve allumé depuis hier. Il me faut une pompe ouverte, vite.', win: 'Autonomie retrouvée.',
    build(r) { const s = r.pick(['stItalie', 'stBatignolles']); return [{ to: s, text: 'Atteindre la station avant la panne sèche', hold: 5, holdText: 'SP98 : 2,04 € le litre.', refuel: true, fuelTight: true }, { to: 'qg', text: 'Retour au QG', hold: 2 }]; } },
  { id: 'karcher', title: 'Sortie Kärcher à Massy', from: 'yoni', tod: 'day', tags: ['A6', 'Radar'], reward: 220, brief: 'Les motos sont dégueulasses. Lavage haute pression à Massy, on descend par l’A6.', win: 'Elles brillent. Jusqu’à demain.',
    build() { return [{ to: 'porteOrleans', text: 'Prendre l’A6 à la Porte d’Orléans', pass: true }, { to: 'lavage', text: 'Se garer dans une piste de lavage à Massy', hold: 10, holdText: 'Mousse active, rinçage, finition sans traces.', wash: true, done: 'Moto propre. Plus de trottoir jusqu’au QG.' }, { to: 'porteOrleans', text: 'Remonter sur Paris par l’A6', pass: true }, { to: 'qg', text: 'Rentrer au QG sans salir la moto', hold: 2, cp: 1 }]; } },
  { id: 'chantier', title: 'La toupie de 7 h 30', from: 'yoni', tod: 'dawn', tags: ['Chrono', 'Chantier'], reward: 180, brief: 'La toupie béton arrive à 7 h 30 Porte de la Chapelle. Il me faut les croissants pour l’équipe et être sur place avant elle.', win: 'La toupie arrive. Yoni est déjà en gilet.',
    build(r) { return [{ to: r.pick(['opera', 'republique', 'chatelet']), text: 'Boulangerie : douze croissants pour l’équipe', hold: 5, done: 'Croissants dans le top-case.' }, { to: 'chantier', text: 'Arriver au chantier avant la toupie', hold: 3, timed: 0.92 }]; } },
  { id: 'perpi', title: 'Ste repart à Perpignan', from: 'ste', tod: 'dusk', tags: ['A6', 'Essence', 'Radar'], reward: 160, brief: 'Les gars, faut que je redescende sur Perpignan. Vous m’accompagnez jusqu’au péage ?', win: 'Il rappelle dans trois semaines.',
    build() { return [{ to: 'stItalie', text: 'Plein complet avant la descente', hold: 5, refuel: true, done: 'Plein fait. Prochain arrêt : Montélimar.' }, { to: 'porteOrleans', text: 'Prendre l’A6 direction Lyon', pass: true }, { to: 'peage', text: 'Rouler jusqu’au péage', hold: 4, holdText: 'Perpignan : 850 km.' }]; } },
  { id: 'reunion', title: 'Réunion surprise', from: 'anto', tod: 'day', tags: ['Chrono', 'Télétravail'], reward: 140, brief: 'J’ai une réunion qui vient de tomber et mon chargeur de PC est resté à l’autre bout de Paris.', win: 'Caméra allumée, casque encore sur la tête.',
    build(r) { return [{ to: r.pick(['etoile', 'nation', 'montmartre']), text: 'Récupérer le chargeur du PC', hold: 3, done: 'Chargeur récupéré.' }, { to: 'qg', text: 'Être au QG avant le début de la réunion', hold: 3, timed: 0.95, callSoon: true }]; } }
];

function startMission(id, o) {
  o = o || {}; const def = missionDef(id); if (!def || !G.ch) return;
  if (!o.key && !canStart(def)) return; if (G.M) endMission(false, 'Abandon.', true);
  const key = o.key || (Net.id || 'solo') + '.' + Date.now().toString(36), rng = mulberry32(hashStr(key));
  const steps = def.build({ rng, pick: a => a[Math.floor(rng() * a.length)] });
  G.M = { def, key, grp: !!o.grp, steps, step: -1, t0: o.t0 || Date.now(), hold: 0, fines: 0, ptsLost: 0, crashes: 0, bonus: 0, limit: 0, stepT: 0, dirty: false, extra: [], paid: 0, hits: 0, g: 0, mini: 0, rev: true };
  if (def.pay && !o.key) { G.money -= def.pay; G.M.paid = def.pay; toast(null, 'Cagnotte du voyage versée : −' + def.pay + ' €.'); }
  setEnv(def.tod); P.clean = false;
  if (!o.quiet) toast(def.from, def.brief);
  if (G.M.grp && !o.key && mates().length) toast(null, 'Alerte envoyée aux autres pilotes : ils peuvent te rejoindre.', 4500);
  nextStep(o.step || 0);
}
function nextStep(k) {
  const M = G.M; M.step = k; M.hold = 0;
  if (k >= M.steps.length) return endMission(true);
  const st = M.steps[k], tg = PLACES[st.to], from = k > 0 ? PLACES[M.steps[k - 1].to] : PLACES.qg;
  setBeacon(st.hidden || st.chase || st.collect || st.tail ? null : tg); G.avoid.clear(); clearCheckpoints(); mechStart(st, k);
  if (st.cp) placeCheckpoints(routeTo(from.x, from.z, tg.x, tg.z), st.cp, mulberry32(hashStr(M.key + ':' + k)));
  const rt = routeTo(P.x, P.z, tg.x, tg.z);
  M.limit = st.timed ? Math.round(24 + rt.len / 9.6 * st.timed) : (st.limit || 0); M.stepT = W.t;
  if (st.fuelTight) P.fuel = Math.min(P.fuel, clamp(rt.len * 1.5 / fuelRange(G.ch), 0.05, 0.4));
  if (st.callSoon && G.ch.id === 'anto' && !G.call) G.callAt = 9;
  G.routeT = 0;
}
function completeStep() {
  const M = G.M, st = M.steps[M.step]; sfx('step');
  if (st.refuel) { const l = Math.round((1 - P.fuel) * G.ch.tank), c = Math.round(l * (st.to === 'stSous' ? 2.39 : 2.04)); P.fuel = 1; G.money -= c; toast(null, l + ' litres de SP98 : −' + c + ' €.'); }
  if (st.fast && M.limit) { const rem = Math.max(0, M.limit - (W.t - M.stepT)); if (rem > 1) M.extra.push(['Avance sur l’horaire', Math.round(rem * st.fast)]); }
  if (st.fragile && !M.hits) M.extra.push(['Aucun contact', 40]);
  if (st.wash) { P.clean = true; sfx('wash'); }
  if (st.done) toast(null, st.done);
  nextStep(M.step + 1);
}
function endMission(ok, why, quiet) {
  const M = G.M; if (!M) return; G.M = null; Net.seen.add(M.key); setBeacon(null); clearCheckpoints(); G.avoid.clear(); G.route = null; G.gps = null; mechStop(M);
  if (TR.chase && M.steps[M.step] && M.steps[M.step].chase) { TR.chase = null; P.wanted = null; }
  const lines = []; let gain = 0;
  if (!ok && M.paid) { G.money += M.paid; lines.push(['Cagnotte rendue', '+' + M.paid + ' €']); }
  if (quiet) { save(); setEnv(G.todFree); P.clean = false; return; }
  if (ok) {
    const again = SAVE.done[M.def.id] && CAREER[M.def.id] && CAREER[M.def.id][1] && M.def.reward;
    gain = again ? Math.round(M.def.reward * 0.5) : M.def.reward; if (gain) lines.push([again ? 'Prime (déjà fait)' : 'Prime', '+' + gain + ' €']);
    for (const e of M.extra) { gain += e[1]; lines.push([e[0], '+' + e[1] + ' €']); }
    if (M.def.id === 'karcher') { if (!M.dirty) { gain += 60; lines.push(['Moto rendue propre', '+60 €']); } else lines.push(['Moto salie au retour', '0 €']); }
    if (M.bonus) { gain += M.bonus; lines.push(['Patrouille semée', '+' + M.bonus + ' €']); }
    G.money += gain; G.done++; sfx('ok'); G.endKey = { i: M.def.id, k: M.key, s: M.steps.length, t0: M.t0, g: 0 }; G.endUntil = W.t + 6;
  } else sfx('fail');
  if (M.fines) lines.push(['Amendes', '−' + M.fines + ' €']); if (M.ptsLost) lines.push(['Points de permis', '−' + M.ptsLost]); if (M.crashes) lines.push(['Chutes', String(M.crashes)]);
  careerEnd(M, ok, lines);
  lines.push(['Durée', fmtTime((Date.now() - M.t0) / 1000)]); lines.push(['En poche', G.money + ' €']);
  save(); setEnv(G.todFree); P.clean = false;
  if (P.z > CZ1 + 60) { lines.push(['Retour', 'ramené à Paris']); spawnAt(PLACES.qg); P.fuel = Math.max(P.fuel, 0.35); trafficFill(); G.routeT = 0; }
  uiResult(ok, M.def.title, ok ? M.def.win : why, lines);
}
function missionTick(dt) {
  const M = G.M; if (!M) return;
  const st = M.steps[M.step], tg = PLACES[st.to], d = Math.hypot(P.x - tg.x, P.z - tg.z);
  if (st.chase) { /* ends when the patrol is lost, see mechTick */ }
  else if (st.pass) { if (d < tg.r + 12) completeStep(); }
  else if (d < tg.r && Math.abs(P.v) < 1.3) { M.hold += dt; if (M.hold >= st.hold) { if (st.quiz || st.qte) { if (!M.mini) miniOpen(st); } else completeStep(); } }
  else M.hold = Math.max(0, M.hold - dt * 2);
  if (!G.M || G.M !== M) return;
  if (M.limit && !M.mini && W.t - M.stepT > M.limit) return endMission(false, 'Trop tard. ' + (M.def.late || LATE[M.def.id] || 'La loge est fermée.'));
  if (M.steps[M.step] === st) mechTick(dt); if (!G.M || G.M !== M) return;
  if (P.clean && P.surf === 1 && P.walkT > 0.3) { P.clean = false; M.dirty = true; toast(null, 'Trottoir. La moto est déjà sale.'); }
}
function stationTick(dt) {
  if (Math.abs(P.v) > 1 || P.fuel > 0.9 || (G.M && G.M.steps[G.M.step].refuel)) { P.stT = 0; return; }
  for (const k of STATIONS) { const s = PLACES[k]; if (Math.hypot(P.x - s.x, P.z - s.z) < s.r) { P.stT += dt; if (P.stT > 2.5) { const l = Math.round((1 - P.fuel) * G.ch.tank), c = Math.round(l * 2.04); P.fuel = 1; G.money -= c; P.stT = 0; sfx('step'); toast(null, 'Plein fait. ' + l + ' litres : −' + c + ' €.'); save(); } return; } }
  P.stT = 0;
}

// ---------- navigation ----------
function navTick(dt) {
  G.routeT -= dt; if (G.routeT > 0) return; G.routeT = 0.45;
  const M = G.M; if (M ? (!M.rev || M.steps[M.step].chase) : !G.way) { G.route = null; G.gps = null; return; }
  const tg = M ? (M.tgt || PLACES[M.steps[M.step].to]) : G.way, r = routeTo(P.x, P.z, tg.x, tg.z, G.avoid), p = r.pts; G.route = r;
  if (!M && Math.hypot(P.x - tg.x, P.z - tg.z) < 14) { G.way = null; G.route = null; G.gps = null; return; }
  const hd = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z)); let acc = 0; const gps = { a: 'S', d: r.len, n: tg.name };
  for (let k = 1; k < p.length - 1; k++) {
    acc += Math.hypot(p[k].x - p[k - 1].x, p[k].z - p[k - 1].z); if (Math.hypot(p[k + 1].x - p[k].x, p[k + 1].z - p[k].z) < 14) continue;
    const dd = angDiff(hd(p[k], p[k + 1]), hd(p[k - 1], p[k]));
    if (Math.abs(dd) > 0.6) { const q = 14 / Math.hypot(p[k + 1].x - p[k].x, p[k + 1].z - p[k].z); gps.a = dd > 0 ? 'R' : 'L'; gps.d = acc; gps.n = roadAt(lerp(p[k].x, p[k + 1].x, q), lerp(p[k].z, p[k + 1].z, q)).name || tg.name; break; }
  }
  if (p.length > 1 && Math.hypot(p[1].x - P.x, p[1].z - P.z) > 18 && Math.abs(angDiff(hd(p[0], p[1]), P.h)) > 2.3) { gps.a = 'U'; gps.d = 0; gps.n = 'Demi-tour'; }
  G.gps = gps;
}

// ---------- character events: the phone rings ----------
const CALLS = {
  anto: { chip: 'Réunion visio dans', who: 'Point projet · visio', miss: 'Réunion ratée. Statut « absent » depuis 40 minutes : −30 €.', ok: 'Personne n’a rien vu. Prime de présence : +40 €.', team: 'Anto est en réunion. Il a coupé la caméra.',
    q: [['« Anto, tu nous partages ton écran ? »', 'Partager la bonne fenêtre'], ['« On ne t’entend pas, tu es en muet. »', 'Réactiver le micro'], ['« C’est quoi ce bruit de moteur ? »', 'C’est la VMC']] },
  yoni: { chip: 'Le chantier appelle,', who: 'Chantier · conducteur de travaux', miss: 'Appel manqué. Ils ont coulé sans toi : −30 €.', ok: 'Chantier sous contrôle : +40 €.', team: 'Yoni est au téléphone avec le chantier.',
    q: [['« Chef, la toupie est là. On coule ? »', 'On coule'], ['« Le ferrailleur n’est pas venu. »', 'Je l’appelle'], ['« On a percé une canalisation. »', 'J’arrive']] },
  ste: { chip: 'Perpignan appelle,', who: 'Appel de Perpignan', miss: 'Appel manqué. Tu vas en entendre parler : −30 €.', ok: 'Tout le monde est rassuré : +40 €.', team: 'Ste est au téléphone avec Perpignan.',
    q: [['« Tu redescends quand ? »', 'Bientôt'], ['« Il fait 22 degrés ici. »', 'Ici il pleut'], ['« Ramène du fromage. »', 'Ça marche']] }
};
function eventTick(dt) {
  const c = G.call;
  if (!c) {
    if (G.state !== 'ride' || G.overlay > 0 || TR.chase || P.lockT > 0) return;
    if (Math.abs(P.v) > 3) G.callAt -= dt;
    if (G.callAt <= 0) { G.call = { t: 32, stage: 0, k: 0, qt: 0 }; G.callAt = 95 + Math.random() * 70; sfx('ring'); G.ev = 'call'; }
    return;
  }
  const D = CALLS[G.ch.id];
  if (c.stage === 0) {
    c.t -= dt;
    if (Math.abs(P.v) < 0.8 && G.overlay <= 0) { c.stage = 1; c.qt = 9; uiCall(D, c); }
    else if (c.t <= 0) { G.call = null; G.ev = null; G.money -= 30; toast(null, D.miss); sfx('fail'); save(); }
  } else {
    c.qt -= dt; P.lockT = Math.max(P.lockT, 0.3);
    if (c.qt <= 0) callAnswer(true);
  }
}
function callAnswer(late) {
  const c = G.call; if (!c || c.stage === 0) return; const D = CALLS[G.ch.id];
  if (late) c.late = true; c.k++; c.qt = 7;
  if (c.k >= D.q.length) { G.call = null; G.ev = null; uiCallClose(); if (c.late) { toast(null, 'Tu as laissé des blancs. Ça s’est vu.'); } else { G.money += 40; toast(null, D.ok); sfx('ding'); } save(); }
  else uiCall(D, c);
}

function gameTick(dt) {
  const px = P.x, pz = P.z;
  crashTick(dt); stepBike(dt); trafficTick(dt);
  const hit = P.immune > 0 ? null : carHit();
  if (hit) { if (hit.rel > 5.5) crash(hit.rel); else { const c = hit.c, s = hit.l >= 0 ? 1 : -1, fx = Math.sin(c.rh), fz = -Math.cos(c.rh); P.x += -fz * s * 0.25; P.z += fx * s * 0.25; if (hitAt(P.x, P.z)) { P.x = px; P.z = pz; } P.v *= 0.9; mechHit('car'); } }
  policeTick(dt); checkpointTick(); radarTick(px, pz);
  missionTick(dt); stationTick(dt); eventTick(dt); navTick(dt); botTick(dt); propTick(); zoneTick(dt); lifeTick(dt); offerTick(dt);
}

// ---- 08b-career.js ----
// ===== Career and story, garage, mission mechanics, local riders (guide, actors, virtual friend) =====
const SAVE = Object.assign({ xp: 0, done: {}, chap: 0, seen: -1, cust: {}, steer: 'drag', assist: 1, fin: 0 }, store.get('cp3', null) || {});
function saveC() { store.set('cp3', SAVE); }

// ---------- people who are not riders you can pick ----------
CHARS.mart = { id: 'mart', npc: true, name: 'Mart', bike: 'Trail', kind: 'adv', role: '', col: '#c77dff', body: 0xdedcd6, body2: 0xa3140f, jacket: 0x23252b, helmet: 0xa3140f, kw: 75, mass: 330, fmax: 5.6, cda: 0.68, leanRate: 1.5, maxLean: 0.76, tank: 24, cyl: 2, stats: [0.7, 0.9, 0.8], tft: [1.33, -0.73, 0.17, 0.5] };
function who(id) { const c = CHARS[id]; return c ? { name: c.name, col: c.col } : WHO[id] ? { name: WHO[id].n, col: WHO[id].c } : { name: '', col: '#ffb23f' }; }
CALLS.bri = { chip: 'Le garage appelle,', who: 'Garage · atelier', miss: 'Appel manqué. Ils ont remonté l’ancienne pièce : −30 €.', ok: 'Devis divisé par deux : +40 €.', team: 'Bri négocie avec son garage.',
  q: [['« Votre embrayage est arrivé. Enfin, un embrayage. »', 'C’est le bon modèle ?'], ['« On a trouvé une fuite. Deux, en fait. »', 'Réparez la plus grosse'], ['« Elle a combien de kilomètres, déjà ? »', 'Ne regardez pas']] };

// ---------- extra places ----------
PH('briN', 'Périphérique nord', 0, 8); PV('briE', 'Périphérique est', NX - 1, 3); PH('briS', 'Périphérique sud', NZ - 1, 9);
PH('pN', 'Porte de la Chapelle', 0, 7); PV('pE', 'Porte de Bagnolet', NX - 1, 4); PH('pS', 'Porte d’Italie', NZ - 1, 7); PV('pW', 'Porte Maillot', 0, 8);
PV('boutique', 'Enduro Dépôt', 11, 3); PV('stSous', 'Parking Vendôme · niveau −2', 7, 4); PH('brico', 'Bricolage d’Ivry', 11, 12);

// ---------- levels and chapters ----------
const LEVELS = [[0, 'Permis probatoire'], [150, 'Motard du dimanche'], [400, 'Habitué du QG'], [800, 'Interfile confirmé'], [1300, 'Roi du périph'], [2000, 'Pilier de la bande'], [3000, 'Légende du casse-pipe']];
function level() { let l = 0; for (let k = 0; k < LEVELS.length; k++) if (SAVE.xp >= LEVELS[k][0]) l = k; return l; }
const TRIP = 1500;
const CHAPTERS = [
  { t: 'Les soirées casse-pipe', need: 3, intro: 'Ste est monté de Perpignan pour quelques semaines. Chaque soir, quelqu’un a « un petit truc à faire ». Ça finit toujours pareil : des motos, Paris la nuit, et une mission pas raisonnable. On appelle ça un casse-pipe.' },
  { t: 'La bande s’agrandit', need: 3, intro: 'En terrasse, Ste a lâché l’idée : descendre tous ensemble à Perpignan, par la route. Il faut des motos prêtes, une cagnotte… et du monde. Justement, Bri, Mart et Lélé ont tous un problème ce soir.' },
  { t: 'Les galères', need: 4, intro: 'Le voyage se prépare. Paris fait tout pour le retarder : un clou, des cyclistes, un client pressé, une station introuvable, et des képis un peu trop curieux.' },
  { t: 'Le 77 et les gros bras', need: 4, intro: 'Yoni propose de stocker le matériel du voyage chez lui, à la campagne, à une heure de Paris. Autoroute, bouchons, colis, ciment : c’est lui le chef de chantier.' },
  { t: 'Cap au sud', need: 1, intro: 'Les motos sont prêtes, la bande est au complet. Il reste à réunir la cagnotte du voyage — ' + TRIP + ' € — et à prendre l’autoroute, tous ensemble, au lever du jour.' }
];
// id: [chapter, 1 = story / 0 = odd job, xp]
const CAREER = {
  lbc: [0, 1, 60], cles: [0, 1, 50], verre: [0, 1, 50], plein: [0, 1, 40], pervenche: [0, 0, 30], kebab: [0, 0, 45],
  bri: [1, 1, 90], lele: [1, 1, 70], mart: [1, 1, 90], boutique: [1, 1, 80], chantier: [0, 0, 60], ct: [0, 0, 50],
  crevaison: [2, 1, 80], cyclistes: [2, 1, 80], client: [2, 1, 90], souterrain: [2, 1, 80], flics: [2, 1, 120], reunion: [1, 0, 60], plateau: [1, 0, 60],
  campagne: [3, 1, 120], colis: [3, 1, 100], brico: [3, 1, 90], karcher: [3, 1, 100], perpi: [3, 1, 100], periph: [1, 0, 80],
  depart: [4, 1, 300]
};
function chapOf(id) { return (CAREER[id] || [0])[0]; }
function storyDone(c) { let n = 0, t = 0; for (const id in CAREER) if (CAREER[id][0] === c && CAREER[id][1]) { t++; if (SAVE.done[id]) n++; } return [n, t]; }
function unlocked(id) { return chapOf(id) <= SAVE.chap; }

const LATE = { chantier: 'La toupie a coulé sans les croissants.', reunion: 'La réunion a commencé sans toi.', lbc: 'Le vendeur est parti se coucher.', pervenche: 'Le PV est déjà sous la bulle : 135 €, pour Anto.', kebab: 'Kebab froid. Une étoile, et un commentaire.', cyclistes: 'Trop tard : ça s’est fini en constat et en noms d’oiseaux.', client: 'Le client est reparti. Ste aussi, en claquant sa visière.', periph: 'Trop lent. Ste dit que sa rocade va plus vite.' };
// ---------- quizzes and gestures ----------
const QUIZ = {
  bri: { who: 'bri', q: [
    ['« Elle a coupé net. J’ai rien touché, juré. »', [['Regarder le coupe-circuit', 1, 'Il était sur OFF. Bri regarde ailleurs.'], ['Démonter le réservoir', 0, 'Vingt minutes de perdues. Ce n’était pas ça.'], ['Appeler la dépanneuse', 0, 'Devis : 280 €. On va d’abord réfléchir.']]],
    ['« Bon. Maintenant elle tousse et elle cale. »', [['Changer les bougies', 0, 'Tu n’as pas de bougies sur toi.'], ['Ouvrir le bouchon d’essence', 1, 'Réservoir vide. « La jauge marche plus depuis 2019. »'], ['Taper sur le démarreur', 0, 'Ça soulage. Ça ne répare pas.']]]] },
  lele: { who: 'lele', q: [
    ['Le booster. On branche quoi en premier ?', [['Les deux pinces en même temps', 0, 'Non. Vraiment non.'], ['La pince noire sur le +', 0, 'Étincelles. Lélé recule de trois mètres.'], ['La pince rouge sur le + de la batterie', 1, 'Propre.']]],
    ['Et la pince noire ?', [['Sur une masse du moteur', 1, 'Comme dans le manuel que personne n’a lu.'], ['Sur la carrosserie peinte', 0, 'Ça ne conduit pas. Et ça raye.'], ['Dans la main de Lélé', 0, 'Il veut bien, c’est ça le pire.']]],
    ['Lélé tourne la clé. Rien.', [['Klaxonner', 0, 'Plus de batterie, donc plus de klaxon.'], ['Pousser le SUV', 0, 'Deux tonnes quatre. Bonne chance.'], ['Attendre une minute, réessayer', 1, 'Le démarreur tousse. Le V6 prend.']]]] },
  mart: { who: 'mart', q: [
    ['« Chuis en état… de conduire. »', [['Lui faire la morale', 0, 'Il commande un autre verre.'], ['Lui prendre les clés avec le sourire', 1, 'Il te les donne en croyant que l’idée vient de lui.'], ['Le laisser repartir', 0, 'Hors de question.']]],
    ['« Et ma moto ?! »', [['« Antivol posé, on revient demain. »', 1, 'Il fait un bisou au réservoir. On y va.'], ['« Je la conduis d’une main. »', 0, 'Non.'], ['« On laisse la clé dessus. »', 0, 'À Paris ? Non.']]]] },
  velo: { who: 'yoni', q: [
    ['Le ton monte. Le casque de Yoni est déjà posé sur la selle.', [['Filmer la scène', 0, 'Maintenant ils sont deux à vouloir te parler.'], ['Se mettre entre les deux, calmement', 1, 'Difficile de pousser quelqu’un à travers toi.'], ['Klaxonner en continu', 0, 'Ça n’a jamais calmé personne.']]],
    ['Un cycliste : « Les motards, vous êtes tous pareils. »', [['« On partage la même route, on ne va pas se la disputer. »', 1, 'Il hausse les épaules. C’est déjà ça.'], ['« Et vous, les feux rouges ? »', 0, 'C’est reparti pour un tour.'], ['Faire rugir le moteur', 0, 'Mauvaise idée, bien exécutée.']]],
    ['Yoni : « Il m’a traité de pollueur. »', [['« Il n’a pas tort. »', 0, 'Mauvaise réponse, mauvais moment.'], ['« Rattrape-le ! »', 0, 'Non.'], ['« Viens, je te paie un café. »', 1, 'Argument imparable. Tout le monde repart.']]]] }
};

// ---------- the new casse-pipes ----------
MISSIONS.push(
  { id: 'pervenche', title: 'La pervenche', from: 'anto', tod: 'day', tags: ['Sprint'], reward: 60, brief: 'Ma moto est sur une place livraison. La pervenche est au bout de la rue, carnet sorti. Quelqu’un peut la déplacer ?', win: 'Déplacée de quatre mètres. Légalement, ça compte.',
    build(r) { return [{ to: r.pick(['opera', 'chatelet', 'stmichel', 'republique']), text: 'Arriver avant la pervenche', hold: 2, timed: 0.74 }]; } },
  { id: 'kebab', title: 'Kebabs de 3 h du mat', from: 'ste', tod: 'night', tags: ['Nuit', 'Chrono'], reward: 95, brief: 'Trois kebabs, trois adresses. Le livreur a crevé. Règle du chef : la moto ne descend jamais sous 25 km/h, sinon la sauce blanche fige.', win: 'Trois clients servis. Tu sens l’oignon pour la semaine.',
    build(r) { const all = ['pigalle', 'oberkampf', 'bastille', 'nation', 'stmichel', 'montparnasse', 'republique', 'belleville'], a = []; while (a.length < 3) { const p = r.pick(all); if (a.indexOf(p) < 0) a.push(p); }
      return a.map((p, k) => ({ to: p, text: 'Livrer le kebab n° ' + (k + 1) + ' (' + ['salade tomate oignon', 'sans oignon, sauce blanche', 'supplément frites, pas de salade'][k] + ')', hold: 2, timed: 1.08, minv: 6.4, minvFail: 'Sous 25 km/h, la sauce blanche fige. Le client l’a senti dès la première bouchée.', done: k < 2 ? 'Encore chaud.' : null })); } },
  { id: 'ct', title: 'Contrôle technique', from: 'bri', tod: 'day', tags: ['50 max'], reward: 90, brief: 'Contrôle technique à Javel. Ils mesurent le bruit depuis le bout de la rue : pas plus de 50, et pas un coup de gaz.', win: 'Contre-visite évitée. Le contrôleur n’a pas regardé le compteur.',
    build() { return [{ to: 'javel', name: 'Centre de contrôle technique', text: 'Rejoindre le centre sans dépasser 50 km/h', hold: 6, maxv: 14.3, maxvFail: 'Trop vite, trop fort. Le contrôleur t’a entendu arriver.', holdText: 'Pollution, bruit, éclairage. Il fait trois fois le tour.' }]; } },
  { id: 'plateau', title: 'Le plateau royal', from: 'yoni', tod: 'dusk', tags: ['Douceur'], reward: 130, brief: 'Ma belle-mère a commandé un plateau de fruits de mer à Montparnasse. Il doit arriver à Bercy avec les huîtres encore dans leurs coquilles.', win: 'Quarante-huit huîtres, zéro perte. Belle-maman a souri. Presque.',
    build() { return [{ to: 'montparnasse', text: 'Récupérer le plateau royal', hold: 3, done: 'Quarante-huit huîtres sur la selle passager.' }, { to: 'bercy', text: 'Livrer le plateau sans à-coups', hold: 3, pax: { who: 'Plateau', warn: 'Les huîtres glissent…', fail: 'Le plateau est sur la chaussée. La belle-mère est prévenue.' } }]; } },
  { id: 'periph', title: 'Le tour du périph', from: 'ste', tod: 'night', tags: ['Chrono', 'Radar'], reward: 160, brief: 'Chez nous on fait le tour de Perpignan en dix minutes. Montrez-moi votre périph. Un tour complet, sans se faire flasher.', win: 'Un tour. Ste dit que la rocade de Perpignan est plus jolie.',
    build() { return [{ to: 'pN', text: 'Rejoindre le périph à la Porte de la Chapelle', pass: true }, { to: 'pE', text: 'Périph est : Porte de Bagnolet', pass: true, timed: 0.78 }, { to: 'pS', text: 'Périph sud : Porte d’Italie', pass: true, timed: 0.78 }, { to: 'pW', text: 'Périph ouest : Porte Maillot', pass: true, timed: 0.78 }, { to: 'pN', text: 'Boucler le tour à la Porte de la Chapelle', pass: true, timed: 0.78 }]; } },
  { id: 'bri', title: 'Bri en rade sur le périph', from: 'bri', tod: 'dusk', tags: ['Périph', 'Dépannage'], reward: 170, brief: 'Les gars… elle a coupé net sur le périph, voie de droite. Je suis en warning. Venez avant que la dépanneuse me facture un rein.', win: 'Bri roule. Il dit que c’était « prévu ».',
    build(r) { const g = r.pick(['briN', 'briE', 'briS']); return [{ to: g, text: 'Retrouver Bri, en panne sur le périphérique', hold: 3, actor: 'bri', holdText: 'Bri : « Elle a 80 000, c’est normal qu’elle réfléchisse. »', quiz: 'bri' }, { to: g === 'briN' ? 'stBatignolles' : 'stItalie', text: 'Pousser Bri à la botte jusqu’à la pompe, sans dépasser 50', hold: 5, maxv: 14.3, maxvFail: 'Trop vite : ta botte a glissé du repose-pied de Bri.', side: 'bri', refuel: true, holdText: 'Bri cherche sa carte. Tu avances les 20 €.', done: 'Le plein est fait. La jauge indique toujours zéro.' }]; } },
  { id: 'lele', title: 'Le SUV de Lélé', from: 'lele', tod: 'night', tags: ['Dépannage'], reward: 120, brief: 'Ma batterie est morte. J’ai un booster dans le coffre mais je sais pas m’en servir. Et j’ai laissé les phares allumés. Deux jours.', win: 'Lélé : « Je te revaudrai ça. » Il ne le fera pas.',
    build(r) { return [{ to: r.pick(['montparnasse', 'italie', 'nation', 'etoile']), text: 'Rejoindre Lélé et son gros SUV, en warning', hold: 3, suv: true, quiz: 'lele', holdText: 'Lélé tient le booster à l’envers.', done: 'Le SUV repart. Il consomme déjà.' }, { to: 'qg', text: 'Rentrer au QG', hold: 2 }]; } },
  { id: 'mart', title: 'Mart au bar dansant', from: 'mart', tod: 'night', tags: ['Nuit', 'Passager'], reward: 190, brief: 'Chuis au Tropical. Avec… une fille. J’ai la moto. Faut que… quelqu’un vienne. Vite fait.', win: 'Mart est couché. Son trail dort devant le bar, antivol posé.',
    build(r) { return [{ to: r.pick(['oberkampf', 'bastille', 'pigalle']), name: 'Bar dansant « Le Tropical »', text: 'Retrouver Mart au bar dansant', hold: 4, actor: 'mart', quiz: 'mart', holdText: 'Mart danse. Mal.' }, { to: r.pick(['nation', 'alesia', 'batignolles']), name: 'Chez Mart', text: 'Ramener Mart chez lui, en douceur', hold: 3, weight: 1, pax: { who: 'Mart', warn: 'Mart : « Doucement… »', fail: 'Mart n’a pas supporté le trajet. Ton cuir non plus.' } }]; } },
  { id: 'boutique', title: 'La boutique introuvable', from: 'ste', tod: 'day', tags: ['Sans GPS'], reward: 190, brief: 'Pour la piste il me faut des bottes et un sabot moteur. Il y a une boutique tout-terrain dans Paris : pas de site, pas de téléphone, une enseigne verte.', win: 'Bottes, sabot, deux pneus à crampons. Ste est prêt pour le Dakar. Ou pour le Larzac.',
    build() { return [{ to: 'boutique', hidden: true, text: 'Trouver « Enduro Dépôt » : une petite rue juste au nord d’Oberkampf, côté République', hold: 4, holdText: 'Ste essaie des bottes. Toutes.', done: 'Tout est sanglé. La moto fait un mètre de plus.' }, { to: 'qg', text: 'Rapporter le matériel au QG', hold: 2, weight: 1 }]; } },
  { id: 'crevaison', title: 'Un clou dans 400 kilos', from: 'anto', tod: 'dusk', tags: ['Dépannage'], reward: 180, brief: 'J’ai crevé. À l’arrière. 400 kilos de moto sur la jante. J’ai un kit mèches mais il faut être deux.', win: 'Ça tient. On ne le dira pas à l’assureur.',
    build(r) { return [{ to: r.pick(['denfert', 'italie', 'javel', 'bercy']), text: 'Rejoindre Anto, à plat sur le bas-côté', hold: 2, actor: 'anto', qte: { title: 'Kit mèches', steps: ['Retirer le clou', 'Aléser le trou', 'Enfiler la mèche', 'Regonfler à 2,9 bars'] }, done: 'La mèche tient. Roulez doucement.' }, { to: 'qg', text: 'Escorter Anto au QG sans dépasser 80', hold: 2, maxv: 22.6, maxvFail: 'Trop vite pour une mèche : le pneu d’Anto s’est redégonflé.', side: 'anto' }]; } },
  { id: 'cyclistes', title: 'Yoni contre le peloton', from: 'yoni', tod: 'day', tags: ['Chrono', 'Diplomatie'], reward: 150, brief: 'Y en a un qui m’a tapé le rétro. Ils sont six. J’ai enlevé mes gants. Venez.', win: 'Personne ne s’est battu. Yoni marmonne encore.',
    build(r) { return [{ to: r.pick(['republique', 'bastille', 'chatelet']), text: 'Rejoindre Yoni avant que ça dégénère', hold: 2, timed: 0.92, actor: 'yoni', quiz: 'velo' }]; } },
  { id: 'client', title: 'Le client de Ste', from: 'ste', tod: 'day', tags: ['Chrono', 'Radar'], reward: 170, brief: 'Un client vient d’appeler : rendez-vous avancé, il m’attend déjà. Ouvrez-moi la route, on fonce.', win: 'Ste est arrivé avant le client. Il a même eu le temps d’enlever son casque.',
    build(r) { return [{ to: r.pick(['etoile', 'trocadero', 'montparnasse', 'bercy']), name: 'Rendez-vous client', text: 'Arriver au rendez-vous le plus vite possible', hold: 2, timed: 0.8, cp: 1, fast: 3 }]; } },
  { id: 'souterrain', title: 'La pompe du niveau −2', from: 'bri', tod: 'night', tags: ['Sans GPS', 'Essence'], reward: 150, brief: 'Les stations ferment toutes dans Paris. Il en reste une, sous terre, au niveau −2 d’un parking. Je sais plus lequel. T’es sur la réserve, non ?', win: 'Le plein, sous terre, à 2,39 € le litre.',
    build() { return [{ to: 'stSous', hidden: true, fuel: 0.2, text: 'Trouver la rampe du parking : une petite rue entre Opéra et Châtelet', hold: 5, refuel: true, holdText: 'SP98 : 2,39 € le litre. Souterrain, donc plus cher.' }, { to: 'qg', text: 'Retour au QG', hold: 2 }]; } },
  { id: 'flics', title: 'Papiers du véhicule', from: 'anto', tod: 'night', tags: ['Nuit', 'Police'], reward: 260, brief: 'Je suis arrêté à un contrôle. Ils regardent ma plaque depuis dix minutes. Venez voir, ça sent pas bon.', win: 'Semés. Demain, tout le monde roule au pas.',
    build(r) { return [{ to: r.pick(['chatelet', 'opera', 'stmichel']), text: 'Rejoindre Anto au contrôle', hold: 2, done: '« Coupez le moteur. » Anto a redémarré. Toi aussi.' }, { to: 'qg', chase: true, text: 'Sème la patrouille : prends de la distance, change de rue' }, { to: 'qg', text: 'Rentrer au QG sans repasser devant eux', hold: 2, cp: 2 }]; } },
  { id: 'campagne', title: 'Chez Yoni, à la campagne', from: 'yoni', tod: 'dusk', tags: ['Autoroute', 'Bouchons'], reward: 240, brief: 'J’habite à une heure de Paris, en Seine-et-Marne. Autoroute, bouchons, interfile. Vous venez voir où on stocke le matériel ?', win: 'Sortie d’autoroute. Vingt minutes de départementale et vous êtes chez Yoni.',
    build() { return [{ to: 'porteOrleans', text: 'Prendre l’autoroute à la Porte d’Orléans', pass: true }, { to: 'peage', name: 'Sortie vers la Seine-et-Marne', text: 'Remonter les bouchons jusqu’à la sortie sans accrocher personne', hold: 3, jam: true, fragile: 3, fragName: 'Rétros', fragFail: 'Trois rétros accrochés. Constat à l’amiable sur la bande d’arrêt d’urgence.' }]; } },
  { id: 'colis', title: 'Le gros colis', from: 'yoni', tod: 'day', tags: ['Fragile'], reward: 200, brief: 'J’ai un carton d’un mètre vingt à livrer. Sur la moto. « Fragile » est écrit quatre fois dessus. Pas une voiture, pas un rétro, rien.', win: 'Livré intact. Personne ne saura ce qu’il y avait dedans.',
    build(r) { return [{ to: r.pick(['batignolles', 'javel']), text: 'Récupérer le colis au dépôt', hold: 4, done: 'Sanglé en travers. Tu fais 1,20 m de large.' }, { to: r.pick(['belleville', 'nation', 'italie']), text: 'Livrer le colis sans rien toucher', hold: 3, fragile: 2, fragName: 'Colis', fragFail: 'Le carton est ouvert en deux. C’était de la vaisselle.', box: true, weight: 1 }]; } },
  { id: 'brico', title: 'Suivez le chef', from: 'yoni', tod: 'day', tags: ['Sans GPS', 'Suivre'], reward: 170, brief: 'Il me faut quarante sacs de ciment. Je connais un magasin de bricolage, mais pas l’adresse : je connais le chemin. Collez-moi.', win: 'Quarante sacs commandés. Livrés, heureusement.',
    build() { return [{ to: 'brico', hidden: true, lead: 'yoni', via: ['bastille', 'nation'], text: 'Suivre le chef jusqu’au magasin de bricolage sans le perdre', hold: 3, holdText: 'Yoni compare deux bétonnières.' }, { to: 'qg', text: 'Rentrer au QG', hold: 2 }]; } },
  { id: 'depart', title: 'Le grand départ', from: 'ste', tod: 'dawn', tags: ['Final', 'Autoroute'], reward: 0, pay: TRIP, brief: 'C’est le jour. Plein fait, sacoches bouclées, cagnotte réunie. Direction Perpignan, tous ensemble.', win: 'Le péage se lève. Perpignan : 850 km. Personne ne fait demi-tour.',
    build() { return [{ to: 'stItalie', text: 'Plein complet pour toute la bande', hold: 5, refuel: true, wing: true, done: 'Pleins faits. On ne s’arrête plus avant Montélimar.' }, { to: 'porteOrleans', text: 'Prendre l’A6, direction le sud', pass: true, wing: true }, { to: 'peage', text: 'Rouler ensemble jusqu’au péage', hold: 4, wing: true, holdText: 'Ste paie le péage. Pour une fois.' }]; } }
);

// ---------- garage ----------
const PAINTS = [['Origine', null, 0], ['Noir mat', 0x0e0f11, 150], ['Blanc alpin', 0xe6e6e2, 150], ['Rouge course', 0xa8140f, 200], ['Bleu nuit', 0x0f2a6b, 200], ['Vert anglais', 0x0e3a27, 250], ['Orange rallye', 0xd2560c, 250], ['Jaune chantier', 0xe9b90f, 250], ['Gris ciment', 0x6c7176, 300], ['Or du grand départ', 0xa8842c, 0]];
const HELMETS = [['Origine', null, 0], ['Noir', 0x121315, 60], ['Blanc', 0xeeeeea, 60], ['Rouge', 0xb3140f, 60], ['Jaune fluo', 0xd2ee18, 60], ['Bleu', 0x1c4fb0, 60], ['Orange', 0xe0600f, 60]];
const PARTS = [
  { id: 'aux', t: 'Feux additionnels LED', d: 'Deux projecteurs en bas de fourche. Tu vois plus loin la nuit.', cost: [250], lvl: [0] },
  { id: 'pipe', t: 'Échappement sport noir', d: 'Plus léger, plus rauque. Un peu plus de puissance.', cost: [380], lvl: [1] },
  { id: 'scr', t: 'Bulle haute', d: 'Moins de vent, moins de traînée sur autoroute.', cost: [160], lvl: [0] },
  { id: 'map', t: 'Cartographie moteur', d: 'Plus de couple à chaque étape.', cost: [450, 950], lvl: [1, 3] },
  { id: 'brk', t: 'Freins renforcés', d: 'Durites aviation, puis disques flottants.', cost: [300, 700], lvl: [0, 2] },
  { id: 'tyre', t: 'Pneus sport', d: 'Plus d’angle, et la moto tombe plus vite sur l’angle.', cost: [350, 800], lvl: [0, 2] }
];
function cust(id) { let c = SAVE.cust[id]; if (!c) c = SAVE.cust[id] = { p: 0, h: 0, pp: [0], hh: [0], own: {}, on: {} }; return c; }
function custCode(id) { const c = SAVE.cust[id]; if (!c) return null; const o = c.on || {}; return [c.p | 0, c.h | 0, (o.aux ? 1 : 0) | (o.pipe ? 2 : 0) | (o.scr ? 4 : 0)]; }
// a rider's bike as it really is: paint, helmet, fitted parts and tuned figures
function specOf(id, code, extra) {
  const b = CHARS[id] || CHARS.anto, mine = !code, c = mine ? SAVE.cust[id] : null; code = code || custCode(id);
  if (!code && !extra) return b;
  const s = Object.assign({}, b), p = code ? PAINTS[code[0]] : null, h = code ? HELMETS[code[1]] : null, f = code ? code[2] | 0 : 0;
  if (p && p[1] != null) s.body = p[1]; if (h && h[1] != null) s.helmet = h[1];
  s.acc = Object.assign({ aux: !!(f & 1), pipe: !!(f & 2), scr: !!(f & 4), box: !!(f & 8) }, extra || {}); s.code = (code || []).join('.') + (extra ? JSON.stringify(extra) : '');
  if (mine && c) {
    const o = c.own || {}, m = o.map | 0, bk = o.brk | 0, ty = o.tyre | 0;
    s.kw = b.kw * (1 + 0.07 * m) * (s.acc.pipe ? 1.03 : 1); s.fmax = b.fmax * (1 + 0.05 * m); s.brake = 13 + 1.6 * bk; s.maxLean = b.maxLean + 0.035 * ty; s.leanRate = b.leanRate * (1 + 0.12 * ty); if (s.acc.scr) s.cda = b.cda * 0.94;
  }
  return s;
}
function buyPaint(id, k, helmet) {
  const c = cust(id), list = helmet ? HELMETS : PAINTS, own = helmet ? c.hh : c.pp, it = list[k]; if (!it) return;
  if (own.indexOf(k) < 0) { if (!helmet && k === PAINTS.length - 1 && !SAVE.fin) return toast(null, 'Cette peinture se gagne au bout de l’histoire.'); if (G.money < it[2]) return toast(null, 'Il manque ' + (it[2] - G.money) + ' €.'); G.money -= it[2]; own.push(k); sfx('ok'); }
  if (helmet) c.h = k; else c.p = k; save(); saveC(); custApply(id);
}
function buyPart(id, pid) {
  const c = cust(id), p = PARTS.find(x => x.id === pid); if (!p) return; const have = c.own[pid] | 0;
  if (have >= p.cost.length) { if (p.cost.length === 1) { c.on[pid] = c.on[pid] ? 0 : 1; saveC(); custApply(id); } return; }
  if (level() < p.lvl[have]) return toast(null, 'Débloqué au niveau ' + (p.lvl[have] + 1) + ' : ' + LEVELS[p.lvl[have]][1] + '.');
  if (G.money < p.cost[have]) return toast(null, 'Il manque ' + (p.cost[have] - G.money) + ' €.');
  G.money -= p.cost[have]; c.own[pid] = have + 1; c.on[pid] = 1; sfx('ok'); save(); saveC(); custApply(id);
}
function custApply(id) { riderRefresh(id); if (G.ch && G.ch.id === id) { G.ch = specOf(id); W.headK = G.ch.acc && G.ch.acc.aux ? 1.5 : 1; W.head.intensity = (60 + W.night * 120) * W.headK; } Net.sendT = 0; Net.last = ''; }

// ---------- career bookkeeping ----------
function canStart(def) {
  if (def.pay && G.money < def.pay) { toast(null, 'Cagnotte du voyage : il manque ' + (def.pay - G.money) + ' €. Les petits boulots paient bien.'); return false; }
  return true;
}
function careerEnd(M, ok, lines) {
  const id = M.def.id, meta = metaOf(id); genPlayed(M.def, ok); if (!ok || !meta) return 0;
  const gen = !!M.def.gen, first = gen || !SAVE.done[id], l0 = level(), xp = Math.round(meta[2] * (first ? 1 : 0.35)); if (!gen) SAVE.done[id] = (SAVE.done[id] | 0) + 1; SAVE.xp += xp;
  SAVE.total = (SAVE.total | 0) + 1; if (!SAVE.cool) SAVE.cool = {}; if (!gen && !meta[1]) SAVE.cool[id] = SAVE.total; SAVE.recent = [id].concat(SAVE.recent || []).slice(0, 6);
  lines.push(['Réputation', '+' + xp]);
  if (level() > l0) { lines.push(['Niveau ' + (level() + 1), LEVELS[level()][1]]); UI.pend.push({ k: 'Niveau ' + (level() + 1), t: LEVELS[level()][1], x: 'Nouvelles pièces disponibles au garage.' }); }
  if (id === 'depart' && first) { SAVE.fin = 1; const c = cust(G.ch.id); if (c.pp.indexOf(PAINTS.length - 1) < 0) c.pp.push(PAINTS.length - 1); UI.pend.push({ k: 'Fin de la saison 1', t: 'Cap au sud', x: 'La bande roule vers Perpignan. La peinture « Or du grand départ » t’attend au garage, et tous les casse-pipes restent ouverts : seul, ou avec ceux qui ont la page ouverte. La suite de l’histoire s’écrira sur la route.', b: 'Continuer à rouler' }); }
  while (SAVE.chap < CHAPTERS.length - 1 && storyDone(SAVE.chap)[0] >= CHAPTERS[SAVE.chap].need) { SAVE.chap++; lines.push(['Nouveau chapitre', CHAPTERS[SAVE.chap].t]); }
  saveC(); return first ? 1 : 0;
}
function storyNext() {
  if (UI.pend.length) { const s = UI.pend.shift(); return uiStory(s.k, s.t, s.x, s.b); }
  if (SAVE.seen < SAVE.chap) { SAVE.seen = SAVE.chap; saveC(); const C = CHAPTERS[SAVE.chap]; return uiStory('Chapitre ' + (SAVE.chap + 1), C.t, C.intro, 'C’est parti'); }
}

// ---------- mission mechanics ----------
function stepNow() { const M = G.M; return M && M.steps[M.step] ? M.steps[M.step] : null; }
function mechStart(st, k) {
  const M = G.M; M.hits = 0; M.overT = 0; M.g = 0; M.mini = 0; M.rev = !st.hidden; M.hd = 1e9; M.hot = ''; M.hotT = 0; M.lostT = 0; M.hitT = 0;
  G.hand = st.weight ? 0.84 : 1;
  if (st.fuel) P.fuel = Math.min(P.fuel, st.fuel);
  for (const b of [...BOTS]) if (b.id.indexOf('npc:') === 0) botDel(b.id);
  const tg = PLACES[st.to], me = G.ch.id;
  if (st.actor && st.actor !== me) { const a = actorSpot(tg); botAdd('npc:' + st.actor, st.actor, 'park', { x: a.x, z: a.z, h: a.h }); }
  propShow(st.suv ? tg : null);
  if (st.side && st.side !== me) botAdd('npc:' + st.side, st.side, 'side', { ox: 1.5, ob: 0.4, x: P.x, z: P.z, h: P.h });
  if (st.wing && !mates().length) { const o = others().filter(c => !CHARS[c].npc); o.slice(0, 3).forEach((c, q) => botAdd('npc:' + c, c, 'side', { ox: q % 2 ? 1.7 : -1.7, ob: 7 + q * 6, x: P.x - Math.sin(P.h) * (7 + q * 6), z: P.z + Math.cos(P.h) * (7 + q * 6), h: P.h })); }
  if (st.lead) { const c = st.lead === me ? 'ste' : st.lead, b = botAdd('npc:' + c, c, 'lead', { x: P.x + Math.sin(P.h) * 9, z: P.z - Math.cos(P.h) * 9, h: P.h, tx: tg.x, tz: tg.z }); botPath(b, tg.x, tg.z, st.via); toast(c, 'Je passe devant. Reste dans ma roue.'); }
  if (st.chase) forceChase();
  if (!!st.box !== !!(G.ch.acc && G.ch.acc.box)) { G.ch = specOf(me, null, st.box ? { box: true } : null); riderRefresh(me, G.ch); Net.sendT = 0; }
  if (st.hidden && !st.lead) toast(null, 'Pas d’adresse dans le GPS. Suis l’indice : « chaud » ou « froid » s’affiche en haut.', 6500);
  if (st.jam) toast(null, 'Bouchons. Entre les files, doucement : au-delà de 50, ça ne pardonne pas.', 6500);
  mech2Start(st);
}
function mechStop(M) { mech2Stop(M); G.hand = 1; for (const b of [...BOTS]) if (b.id.indexOf('npc:') === 0) botDel(b.id); propShow(null); miniClose(); if (G.ch && G.ch.acc && G.ch.acc.box) { G.ch = specOf(G.ch.id); riderRefresh(G.ch.id, G.ch); } }
function actorSpot(tg) { const off = tg.hw ? (tg.hw > 11 ? tg.hw - 1.7 : tg.hw - 3.2) : 3; return tg.ax === 'v' ? { x: tg.x - off, z: tg.z + 3, h: Math.PI } : { x: tg.x + 3, z: tg.z + off, h: Math.PI / 2 }; }
// something touched the bike: a fall, a car, a wall
function mechHit(kind) {
  const M = G.M, st = stepNow(); if (!st) return;
  if (st.pax && kind !== 'wall') M.g = Math.min(1.2, M.g + (kind === 'crash' ? 1 : 0.3));
  if (!st.fragile || W.t < M.hitT) return; M.hitT = W.t + 1.6; M.hits += kind === 'crash' ? st.fragile + 1 : 1;
  if (M.hits > st.fragile) return endMission(false, st.fragFail || 'Cassé.');
  sfx('warn'); toast(null, (st.fragName || 'Colis') + ' : ' + (kind === 'car' ? 'touché par une voiture.' : 'ça a frotté.') + ' Encore ' + (st.fragile - M.hits + 1) + ' et c’est fini.');
}
function mechTick(dt) {
  const M = G.M, st = stepNow(); if (!st) return; const av = Math.abs(P.v), tg = PLACES[st.to], d = Math.hypot(P.x - tg.x, P.z - tg.z);
  if (!M.rev && d < 62) { M.rev = true; setBeacon(tg); G.routeT = 0; sfx('step'); toast(null, st.lead ? 'C’est là.' : 'Là ! ' + tg.name + '.'); }
  if (!M.rev) { M.hotT -= dt; if (M.hotT <= 0) { M.hotT = 1.6; M.hot = (d < M.hd - 4 ? 'Tu chauffes' : d > M.hd + 4 ? 'Tu refroidis' : M.hot || 'Cherche') ; M.hd = d; } }
  if (st.maxv) { if (av > st.maxv + 0.9) { if (M.overT === 0) { sfx('warn'); toast(null, 'Trop vite. Ralentis sous ' + Math.round(st.maxv * 3.6 / 10) * 10 + '.', 2500); } M.overT += dt; if (M.overT > 2.6) return endMission(false, st.maxvFail || 'Trop vite.'); } else M.overT = Math.max(0, M.overT - dt * 0.6); }
  if (st.pax) {
    const rough = Math.max(0, Math.abs(P.acc) - 3.6) * 0.055 + Math.max(0, Math.abs(P.lean) - 0.42) * 0.5 + Math.max(0, av - 17.5) * 0.02 + (P.bump > 0.6 ? 0.9 : 0);
    const g0 = M.g; M.g = clamp(M.g + (rough > 0 ? rough : -0.035) * dt, 0, 1.2);
    if (g0 < 0.6 && M.g >= 0.6) { sfx('warn'); toast(st.pax.who === 'Mart' ? 'mart' : null, st.pax.warn, 3000); }
    if (M.g >= 1) return endMission(false, st.pax.fail);
  }
  if (st.lead) { const b = BOTS.find(q => q.mode === 'lead'); if (b && M.step === G.M.step) { const dl = Math.hypot(b.x - P.x, b.z - P.z); if (dl > 150 && !b.done) { M.lostT += dt; if (M.lostT > 9) return endMission(false, 'Perdu de vue. Yoni est déjà au rayon ciment, tout seul.'); } else M.lostT = 0; } }
  if (st.chase) { if (!TR.chase && W.t - M.stepT > 2.5) return completeStep(); }
  mech2Tick(dt, st, M);
}
function forceChase() {
  const c = TR.cars[0]; let ok = false;
  for (let t = 0; t < 12 && !ok; t++) { if (carSpawnGrid(c, c.k, 45)) { const d = Math.hypot(c.x - P.x, c.z - P.z); ok = d < 150 || t > 8; } }
  if (ok && c.mode === 'grid') { P.wanted = 'fuite'; P.lockT = 0; startChase(c, 'fuite'); }
}

// ---------- mini-games: a dialogue with choices, and a timing bar ----------
function miniOpen(st) {
  const M = G.M; M.mini = 1;
  if (st.quiz) { UI.mini = { kind: 'quiz', D: QUIZ[st.quiz], k: 0, err: 0, lock: 0 }; uiQuiz(); }
  else { UI.mini = { kind: 'qte', D: st.qte, k: 0, err: 0, x: 0, dir: 1, z: 0.5, w: 0.26, lock: 0 }; qteNext(); }
}
function miniDone() {
  const m = UI.mini, M = G.M; miniClose(); if (!M || !m) return;
  if (!m.err) M.extra.push(['Sans faute', 30]); M.mini = 2; completeStep();
}
function miniClose() { if (!UI.mini) return; UI.mini = null; $('quiz').hidden = true; $('qte').hidden = true; G.overlay = 0; }
function quizAnswer(i) {
  const m = UI.mini; if (!m || m.kind !== 'quiz' || m.lock) return; const q = m.D.q[m.k], a = q[1][i]; if (!a) return;
  $('quizR').textContent = a[2]; $('quizR').className = 'sub ' + (a[1] ? 'good' : 'bad');
  if (a[1]) { sfx('ding'); m.lock = 1; setTimeout(() => { if (UI.mini !== m) return; m.lock = 0; m.k++; if (m.k >= m.D.q.length) miniDone(); else uiQuiz(); }, 1300); }
  else { sfx('fail'); m.err++; G.money -= 10; if (G.M) G.M.fines += 10; }
}
function qteNext() { const m = UI.mini; m.x = 0; m.dir = 1; m.w = Math.max(0.14, 0.27 - m.k * 0.035); m.z = 0.3 + Math.random() * 0.5; m.sp = 0.95 + m.k * 0.22; uiQte(); }
function qteTick(dt) { const m = UI.mini; if (!m || m.kind !== 'qte' || m.lock) return; m.x += m.dir * m.sp * dt; if (m.x > 1) { m.x = 1; m.dir = -1; } else if (m.x < 0) { m.x = 0; m.dir = 1; } $('qteC').style.left = (m.x * 100) + '%'; }
function qteHit() {
  const m = UI.mini; if (!m || m.kind !== 'qte' || m.lock) return;
  if (Math.abs(m.x - m.z) <= m.w / 2) { sfx('ding'); $('qteR').textContent = 'Bien.'; $('qteR').className = 'sub good'; m.lock = 1; setTimeout(() => { if (UI.mini !== m) return; m.lock = 0; m.k++; if (m.k >= m.D.steps.length) miniDone(); else qteNext(); }, 650); }
  else { sfx('fail'); m.err++; $('qteR').textContent = m.x < m.z ? 'Trop tôt. Recommence.' : 'Trop tard. Recommence.'; $('qteR').className = 'sub bad'; }
}

// ---------- props ----------
const PROP = { suv: null };
function propShow(tg) {
  if (!tg) { if (PROP.suv) PROP.suv.visible = false; return; }
  if (!PROP.suv) { const g = new THREE.Group(), cg = carGeo(), body = new THREE.Mesh(cg[0], TR.carMat), li = new THREE.Mesh(cg[1], new THREE.MeshBasicMaterial({ vertexColors: true })); body.scale.set(1.12, 1.24, 1.08); li.scale.copy(body.scale); g.add(body, li);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 1.15), new THREE.MeshStandardMaterial({ color: 0xdadada, metalness: 0.5, roughness: 0.3, envMap: W.envTex })); hood.position.set(0, 1.5, -1.5); hood.rotation.x = 0.95; g.add(hood);
    const mk = x => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.TX.glow, color: 0xff9a1a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp.position.set(x, 0.95, 2.45); sp.scale.setScalar(1.6); g.add(sp); return sp; };
    g.userData.w = [mk(-0.85), mk(0.85)]; g.traverse(o => { if (o.material && o.material.stencilWrite === false) noRefl(o.material); }); W.scene.add(g); PROP.suv = g; }
  const a = actorSpot(tg); PROP.suv.position.set(a.x, 0, a.z); PROP.suv.rotation.y = -a.h; PROP.suv.visible = true;
}
function propTick() { const s = PROP.suv; if (s && s.visible) { const on = Math.floor(W.t * 2.2) % 2 === 0; s.userData.w[0].visible = s.userData.w[1].visible = on; } }
function propSigns(scene) {
  // blade signs hung over the pavement, readable from both ends of the street
  const S = (key, lines, o) => { const p = PLACES[key], v = p.ax === 'v', off = p.hw + 1.75;
    for (const d of [-1, 1]) { const m = addSign(scene, lines, v ? p.x + off : p.x + d * 0.04, 4.7, v ? p.z + d * 0.04 : p.z + off, 3.1, 1.25, v ? (d > 0 ? 0 : Math.PI) : (d > 0 ? Math.PI / 2 : -Math.PI / 2), o); noRefl(m.material); }
    const arm = new THREE.Mesh(new THREE.BoxGeometry(v ? 1.5 : 0.08, 0.08, v ? 0.08 : 1.5), noRefl(new THREE.MeshLambertMaterial({ color: 0x15171a }))); arm.position.set(v ? p.x + off + 0.8 : p.x, 5.36, v ? p.z : p.z + off + 0.8); scene.add(arm); };
  S('boutique', ['ENDURO DÉPÔT', 'tout-terrain'], { bg: '#0d5a26', glow: 1.1 });
  S('stSous', ['P · CARBURANT', 'niveau −2'], { bg: '#0b3f9c', glow: 1.1 });
  S('brico', ['BRICOLAGE', 'ciment · outillage'], { bg: '#b3540c', glow: 0.9 });
}

// ---------- local riders: they go through the same peer code as real players ----------
const BOTS = [];
function mates() { const a = []; for (const e of Net.peers.values()) if (e.c && e.st === 'ride' && e.peer.indexOf('bot:npc:') !== 0) a.push(e); return a; }
function botAdd(id, c, mode, o) { botDel(id); const b = Object.assign({ id, c, mode, x: P.x, z: P.z, h: P.h, v: 0, l: 0, path: null, pi: 0, m: null, t: 0, idle: 0, at: 0, pt: 0 }, o || {}); BOTS.push(b); botFeed(); return b; }
function botDel(id) { const k = BOTS.findIndex(b => b.id === id); if (k < 0) return; BOTS.splice(k, 1); try { netPeers({ left: [{ peer: 'bot:' + id }], peers: [] }); } catch (e) { /* not shown yet */ } }
function botClear() { for (const b of [...BOTS]) botDel(b.id); }
function botFeed() {
  if (!BOTS.length) return;
  const peers = BOTS.map(b => ({ peer: 'bot:' + b.id, isMe: false, sameTab: false, kind: 'viewer', presence: { g: 1, c: b.c, s: 'ride', x: Math.round(b.x * 10) / 10, z: Math.round(b.z * 10) / 10, h: Math.round(b.h * 100) / 100, v: Math.round(b.v * 10) / 10, l: Math.round(b.l * 100) / 100, m: b.m || (b.end && W.t < b.endT ? b.end : null), say: b.say || null } }));
  try { netPeers({ left: [], peers }); } catch (e) { /* ignore */ }
}
// way-points in the right-hand lane
function lanePts(rt) {
  const w = [];
  for (let k = 1; k < rt.length; k++) {
    const a = rt[k - 1], q = rt[k], n = rt[k + 1]; let ix = q.x - a.x, iz = q.z - a.z; const il = Math.hypot(ix, iz) || 1; ix /= il; iz /= il;
    if (!n) { w.push({ x: q.x, z: q.z, turn: 1 }); break; } let ox = n.x - q.x, oz = n.z - q.z; const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;
    const turn = ix * ox + iz * oz < 0.9; w.push(turn ? { x: q.x + 2.1 * (-iz - oz), z: q.z + 2.1 * (ix + ox), turn: 1 } : { x: q.x - 2.1 * iz, z: q.z + 2.1 * ix, turn: 0 });
  }
  return w;
}
function botPath(b, tx, tz, via) {
  let pts = [], x = b.x, z = b.z; for (const k of (via || []).concat([null])) { const t = k ? PLACES[k] : { x: tx, z: tz }, r = routeTo(x, z, t.x, t.z).pts; pts = pts.concat(pts.length ? r.slice(1) : r); x = t.x; z = t.z; }
  b.path = lanePts(pts); b.pi = 0; b.tx = tx; b.tz = tz; b.done = false;
}
function botDrive(b, dt, vmax) {
  const w = b.path; if (!w || !w.length || b.pi >= w.length) { b.v = Math.max(0, b.v - 8 * dt); b.l *= 0.9; return true; }
  let q = w[b.pi], d = Math.hypot(q.x - b.x, q.z - b.z);
  while (d < 4 && b.pi < w.length - 1) { q = w[++b.pi]; d = Math.hypot(q.x - b.x, q.z - b.z); }
  if (b.pi === w.length - 1 && d < 3) { b.pi = w.length; b.v = 0; return true; }
  const e = angDiff(Math.atan2(q.x - b.x, -(q.z - b.z)), b.h), vt = Math.min(vmax, Math.abs(e) > 0.5 ? 4 : (q.turn && d < 26) ? 5.5 : vmax);
  b.v += clamp(vt - b.v, -7 * dt, 3.4 * dt); if (b.v < 0) b.v = 0;
  const wr = clamp(e * 3.2, -1.9, 1.9) * clamp(b.v / 4, 0.25, 1); b.h += wr * dt; if (b.h > Math.PI) b.h -= TAU; else if (b.h < -Math.PI) b.h += TAU;
  b.l = lerp(b.l, clamp(wr * b.v / 9.81, -0.6, 0.6), Math.min(1, dt * 5)); b.x += Math.sin(b.h) * b.v * dt; b.z -= Math.cos(b.h) * b.v * dt; return false;
}
const BOT_PICKS = ['verre', 'cles', 'kebab', 'pervenche', 'lbc'];
function botTick(dt) {
  if (!BOTS.length) return;
  for (const b of BOTS) {
    const dp = Math.hypot(b.x - P.x, b.z - P.z);
    if (b.mode === 'side') { const fx = Math.sin(P.h), fz = -Math.cos(P.h), tx = P.x - fz * b.ox - fx * b.ob, tz = P.z + fx * b.ox - fz * b.ob, a = Math.min(1, dt * (b.ob > 3 ? 2.2 : 7)); if (dp > 60) { b.x = tx; b.z = tz; } b.x += (tx - b.x) * a; b.z += (tz - b.z) * a; b.h = P.h; b.v = Math.max(0, P.v); b.l = P.lean * 0.7; }
    else if (b.mode === 'lead') { const vmax = dp > 95 ? 0 : dp > 60 ? 3.5 : dp < 16 ? 12.5 : 10.5; b.done = botDrive(b, dt, vmax); if (dp > 95 && W.t > (b.sayT || 0)) { b.sayT = W.t + 14; toast(b.c, 'Je t’attends. Tu vois mon feu arrière ?'); } }
    else if (b.mode === 'race') b.done = botDrive(b, dt, 12.8);
    else if (b.mode === 'pote') botFriend(b, dt, dp);
  }
  BOTS.t = (BOTS.t || 0) - dt; if (BOTS.t <= 0) { BOTS.t = 0.1; botFeed(); }
}
// the virtual friend: follows you, launches a group mission now and then, rides the ones you launch
function botFriend(b, dt, dp) {
  const M = G.M;
  if (b.end && W.t >= b.endT) b.end = null;
  if (b.m && Net.seen.has(b.m.k)) { b.m = null; b.path = null; b.idle = -40; }
  if (M && M.grp && (!b.m || b.m.k !== M.key)) { b.m = { i: M.def.id, k: M.key, s: M.step, t0: M.t0, g: 1 }; b.steps = M.steps; b.own = false; b.path = null; }
  if (b.m && !b.own && (!M || M.key !== b.m.k)) { b.m = null; b.path = null; }
  if (b.m && M && M.key === b.m.k && M.step > b.m.s) { b.m.s = M.step; b.path = null; b.at = 0; }
  if (b.m && b.own && !M && W.t - b.t0 > 75 && !G.join) { b.m = null; b.path = null; b.idle = 0; toast(b.c, 'Bon, j’y vais seul alors.'); }
  if (b.m) {
    const st = b.steps[b.m.s]; if (!st) { b.end = { i: b.m.i, k: b.m.k, s: b.steps.length, t0: b.m.t0, g: 0 }; b.endT = W.t + 6; b.m = null; b.path = null; b.idle = -40; return; }
    const tg = PLACES[st.to], dt2 = Math.hypot(tg.x - b.x, tg.z - b.z), ptg = Math.hypot(tg.x - P.x, tg.z - P.z);
    if (!b.path || b.tx !== tg.x || b.tz !== tg.z) botPath(b, tg.x, tg.z);
    const here = botDrive(b, dt, dt2 < ptg - 70 ? 2.5 : 11.5) || dt2 < tg.r;
    if (here || (st.pass && dt2 < tg.r + 12)) { b.at += dt; if ((st.hold || st.pass) && !st.race && !st.chase && b.at > (st.hold || 1) + 2 && (ptg < 90 || b.at > 60) && !st.quiz && !st.qte) { b.m = Object.assign({}, b.m, { s: b.m.s + 1 }); b.at = 0; b.path = null; } } else b.at = 0;
    return;
  }
  // no mission: stay in your wheel
  b.pt -= dt; if (b.pt <= 0 || !b.path) { b.pt = 1.4; if (dp > 13) botPath(b, P.x - Math.sin(P.h) * 7, P.z + Math.cos(P.h) * 7); else b.path = null; }
  if (dp > 220) { b.x = P.x - Math.sin(P.h) * 12; b.z = P.z + Math.cos(P.h) * 12; b.h = P.h; b.path = null; }
  botDrive(b, dt, dp > 40 ? 15 : dp > 13 ? Math.max(6, Math.abs(P.v) + 1.5) : 0);
  if (G.state === 'ride' && !M && !G.join && G.overlay <= 0 && Math.abs(P.v) > 2) b.idle += dt;
  if (b.idle > 26) { b.idle = 0; const rec = SAVE.recent || [], pool = MISSIONS.filter(m => CAREER[m.id] && CAREER[m.id][0] <= SAVE.chap && !m.pay && rec.indexOf(m.id) < 0 && m.id !== b.last), def = Math.random() < 0.45 || !pool.length ? genDef(SAVE.gn++) : pool[Math.floor(Math.random() * pool.length)], id = def.id, key = 'pote.' + Date.now().toString(36), rng = mulberry32(hashStr(key));
    b.last = id; b.steps = def.build({ rng, pick: a => a[Math.floor(rng() * a.length)] }); b.m = { i: id, k: key, s: 0, t0: Date.now(), g: 1 }; b.own = true; b.t0 = W.t; b.path = null; b.at = 0; Net.declined = null; }
}
function botToggle() {
  const b = BOTS.find(q => q.mode === 'pote'); if (b) { botDel(b.id); toast(null, 'Pote virtuel parti.'); return false; }
  const c = others().filter(q => !CHARS[q].npc)[0]; botAdd('pote', c, 'pote', { x: P.x - Math.sin(P.h) * 9, z: P.z + Math.cos(P.h) * 9, h: P.h });
  toast(c, 'Je te suis. Je lance un casse-pipe en groupe dans un instant : tu verras l’alerte, comme avec un vrai pote.', 7000); return true;
}

// ---- 08c-world.js ----
// ===== Falls, mission halos, curiosities, street life, extra mission mechanics =====

// ---------- falls: the bike goes down, the rider leaves it ----------
const CR = { on: false, t: 0, dur: 0, bike: null, body: null };
function bareBike() {
  const id = G.ch.id, key = id + ':' + (G.ch.code || ''); if (!R.bare) R.bare = {};
  if (!R.bare[key]) { const sp = Object.assign({}, G.ch); sp.acc = Object.assign({}, sp.acc || {}, { norider: true, box: false }); const m = buildBike(sp); m.grp.visible = false; W.scene.add(m.grp); R.bare[key] = m; }
  return R.bare[key];
}
function crashBody() {
  if (!CR.body) {
    const g = new THREE.Group(), S = o => noRefl(new THREE.MeshStandardMaterial(Object.assign({ envMap: W.envTex }, o))), mj = S({ color: 0x222222, roughness: 0.8 }), mh = S({ color: 0xffffff, roughness: 0.25, metalness: 0.3 }), ml = S({ color: 0x0b0c10, roughness: 0.9 });
    const add = (geo, m, x, y, z, rz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(Math.PI / 2, 0, rz || 0); g.add(o); };
    add(new THREE.CapsuleGeometry(0.19, 0.42, 4, 10), mj, 0, 0, -0.18); add(new THREE.SphereGeometry(0.155, 14, 10), mh, 0, 0.02, -0.72);
    const leg = new THREE.CapsuleGeometry(0.085, 0.72, 4, 8), arm = new THREE.CapsuleGeometry(0.065, 0.5, 4, 8);
    add(leg, ml, -0.11, -0.02, 0.62); add(leg, ml, 0.11, -0.02, 0.62); add(arm, mj, -0.34, 0, -0.22, 0.55); add(arm, mj, 0.34, 0, -0.22, -0.55);
    g.visible = false; W.scene.add(g); CR.body = g; CR.mj = mj; CR.mh = mh;
  }
  CR.mj.color.setHex(G.ch.jacket); CR.mh.color.setHex(G.ch.helmet); return CR.body;
}
function crashStart(sp, kind) {
  const fx = Math.sin(P.h), fz = -Math.cos(P.h), rx = Math.cos(P.h), rz = Math.sin(P.h), sl = kind === 'slide', side = (P.lean || P.steer) >= 0 ? 1 : -1;
  CR.on = true; CR.t = 0; CR.dur = sl ? 2.7 : 2.3; CR.side = side; CR.bike = bareBike(); crashBody();
  const v0 = sl ? sp * 0.8 : -Math.min(3, sp * 0.18);
  CR.bx = P.x; CR.bz = P.z; CR.bh = P.h; CR.br = P.lean; CR.bvx = fx * v0; CR.bvz = fz * v0; CR.bs = side * (sl ? 1.3 : 0.5);
  let s2 = side; if (hitAt(P.x + rx * side * 2.2, P.z + rz * side * 2.2)) s2 = -side;
  const rv = sl ? sp * 0.62 : Math.min(6.5, 2 + sp * 0.25);
  CR.rx = P.x; CR.rz = P.z; CR.ry = 1.0; CR.rvy = sl ? 0.6 : 2.6; CR.rrot = 0; CR.rspin = 5 + sp * 0.3; CR.rh = P.h;
  CR.rvx = sl ? fx * rv + rx * s2 * 1.3 : rx * s2 * rv * 0.8 - fx * rv * 0.45; CR.rvz = sl ? fz * rv + rz * s2 * 1.3 : rz * s2 * rv * 0.8 - fz * rv * 0.45;
  let cxp = P.x - fx * 6.5 - rx * s2 * 3.2, czp = P.z - fz * 6.5 - rz * s2 * 3.2; if (hitAt(cxp, czp)) { cxp = P.x - fx * 5.5; czp = P.z - fz * 5.5; } CR.cx = cxp; CR.cz = czp;
  P.v = 0; P.lean = 0; P.steer = 0; P.slide = 0; P.rev = false; P.crashT = 1.2; P.lockT = CR.dur + 0.25; P.immune = CR.dur + 2.8;
}
function crashTick(dt) {
  if (!CR.on) return; CR.t += dt;
  const nbx = CR.bx + CR.bvx * dt, nbz = CR.bz + CR.bvz * dt; if (!hitAt(nbx, nbz)) { CR.bx = nbx; CR.bz = nbz; } else { CR.bvx *= -0.2; CR.bvz *= -0.2; }
  const f = Math.exp(-dt * 1.9); CR.bvx *= f; CR.bvz *= f; CR.br += (CR.side * 1.42 - CR.br) * Math.min(1, dt * 7); CR.bh += CR.bs * dt; CR.bs *= Math.exp(-dt * 1.6);
  const nrx = CR.rx + CR.rvx * dt, nrz = CR.rz + CR.rvz * dt; if (!hitAt(nrx, nrz)) { CR.rx = nrx; CR.rz = nrz; } else { CR.rvx *= -0.25; CR.rvz *= -0.25; }
  CR.rvy -= 9.8 * dt; CR.ry += CR.rvy * dt; if (CR.ry < 0.24) { CR.ry = 0.24; CR.rvy = 0; const g = Math.exp(-dt * 2.6); CR.rvx *= g; CR.rvz *= g; CR.rspin *= Math.exp(-dt * 2.4); }
  CR.rrot += CR.rspin * dt;
  if (CR.t >= CR.dur) { CR.on = false; CR.bike.grp.visible = false; CR.body.visible = false; if (!hitAt(CR.bx, CR.bz)) { P.x = CR.bx; P.z = CR.bz; } P.lean = 0; P.v = 0; W.head.intensity = (60 + W.night * 120) * (W.headK || 1); uiFlash(); }
}
function crashCam(cam) {
  const m = CR.bike, b = CR.body; m.grp.visible = true; m.glow(W.night); m.grp.position.set(CR.bx, 0, CR.bz); m.grp.rotation.y = -CR.bh; m.tilt.rotation.z = -CR.br; m.tilt.rotation.x = 0;
  b.visible = true; b.position.set(CR.rx, CR.ry, CR.rz); b.rotation.set(0, -CR.rh, CR.rrot, 'YXZ');
  cam.position.set(CR.cx, 2.4, CR.cz); cam.rotation.set(0, 0, 0); cam.lookAt((CR.bx + CR.rx) / 2, 0.5, (CR.bz + CR.rz) / 2); cam.rotation.order = 'YXZ';
  if (cam.fov !== R.fov) { cam.fov = R.fov; cam.updateProjectionMatrix(); }
  W.head.position.set(CR.cx, 3.2, CR.cz); W.head.target.position.set(CR.bx, 0.4, CR.bz); W.head.intensity = 40 + W.night * 34;
}

// ---------- mission halos in the street: ride in, press the button ----------
const START = { lbc: ['oberkampf', -1], pervenche: ['opera', 1], kebab: ['pigalle', 1], cles: ['chatelet', 1], verre: ['stmichel', 1], plein: ['montparnasse', 1], pages: ['chatelet', -1],
  bri: ['batignolles', 1], lele: ['invalides', 1], mart: ['republique', 1], boutique: ['bastille', 1], chantier: ['chantier', 1], ct: ['alesia', 1], duel: ['pigalle', -1],
  crevaison: ['denfert', 1], cyclistes: ['oberkampf', 1], client: ['etoile', 1], souterrain: ['trocadero', 1], flics: ['nation', 1], reunion: ['qg', -1], plateau: ['montmartre', 1], filature: ['etoile', -1],
  campagne: ['italie', 1], colis: ['belleville', 1], brico: ['bercy', 1], karcher: ['javel', 1], perpi: ['montparnasse', -1], periph: ['chantier', -1], depart: ['stmichel', -1] };
function spot(key, side) { const p = PLACES[key], off = (p.hw || 6) - 3.3; return p.ax === 'v' ? { x: p.x + side * off, z: p.z + side * 11 } : { x: p.x - side * 11, z: p.z + side * off }; }
function seg(v, i, j) { return v ? { x: X[i] + XW[i] - 3.3, z: (Z[j] + Z[j + 1]) / 2 } : { x: (X[i] + X[i + 1]) / 2, z: Z[j] + ZW[j] - 3.3 }; }
const SPOTS = [
  ['maison', 1, 10, 3, 'La plus petite maison de Paris', '1,10 m de large, 5 m de haut, coincée entre deux immeubles. Construite pour boucher un passage et clore une dispute d’héritage. Le loyer, lui, est normal.'],
  ['jetaime', 1, 7, 1, 'Le mur des je t’aime', '311 « je t’aime » en 250 langues, sur 612 carreaux. Aucun en langage motard : ici on dit « t’as fait le plein ? ».'],
  ['muraille', 0, 5, 2, 'Le Passe-Muraille', 'Un homme en bronze coincé à mi-corps dans un mur, d’après la nouvelle de Marcel Aymé. Sa main est polie par tous les passants qui ont essayé de l’aider.'],
  ['vigne', 0, 8, 2, 'La vigne de Montmartre', 'Un vrai vignoble en pleine ville, vendangé chaque automne. Le vin est vendu aux enchères pour les œuvres du quartier. On l’achète pour la bonne cause.'],
  ['facade', 0, 8, 4, 'L’immeuble qui n’existe pas', 'Au 145 rue La Fayette, une façade haussmannienne sans rien derrière : c’est une bouche d’aération du RER. Pas de gardien, pas de charges, pas de voisins.'],
  ['liberte', 0, 1, 7, 'La statue de la Liberté', 'Une réplique de 11,50 m sur l’île aux Cygnes, tournée vers l’ouest : elle regarde sa grande sœur de New York. Elle, au moins, a vue sur la Seine.'],
  ['zero', 0, 7, 6, 'Le point zéro', 'Une rose des vents en bronze devant Notre-Dame : toutes les distances depuis Paris partent d’ici. Perpignan : 850 km. On sait.'],
  ['arenes', 1, 8, 8, 'Les arènes de Lutèce', 'Un amphithéâtre romain du Ier siècle, caché derrière des immeubles. 15 000 places à l’époque. Aujourd’hui : pétanque.'],
  ['arbre', 0, 7, 7, 'Le plus vieil arbre de Paris', 'Un robinier planté en 1601, soutenu par une béquille en béton. Quatre siècles, et il tient mieux debout que la moto de Bri.'],
  ['cremieux', 1, 12, 5, 'La rue Crémieux', 'Des maisons pastel, zéro voiture, et des riverains qui supplient qu’on arrête de se photographier sous leurs fenêtres. Souris, tu déranges.'],
  ['campagne', 1, 14, 4, 'La Campagne à Paris', 'Des maisonnettes avec jardin sur une butte du 20e, bâties sur d’anciennes carrières remblayées. Un village, à dix minutes du périph.'],
  ['fantome', 1, 11, 5, 'La station fantôme', 'Arsenal, fermée en 1939 et jamais rouverte. Les rames y passent encore, sans s’arrêter. Comme toi devant une pompe ouverte.'],
  ['pagode', 1, 2, 3, 'La Pagode rouge', 'Une pagode chinoise en plein 8e, aménagée en 1926 par un marchand d’art qui trouvait son hôtel particulier trop sage. Les voisins n’ont pas été consultés.'],
  ['chat', 1, 7, 8, 'La rue du Chat-qui-Pêche', 'La rue la plus étroite de Paris : 1,80 m. Une grande routière avec ses valises y passe. En théorie.'],
  ['ceinture', 0, 3, 12, 'La Petite Ceinture', '32 km de voie ferrée abandonnée qui font le tour de Paris. Des renards, des potagers, et pas un seul radar.']
].map(a => ({ id: a[0], pos: seg(a[1], a[2], a[3]), t: a[4], x: a[5] }));
const ZN = { list: [], near: null, sig: '', gc: null, gr: null };
function zLabel(l1, l2, col) {
  const c = mkC(384, 144), g = c.getContext('2d'); g.fillStyle = 'rgba(8,10,15,.88)'; g.fillRect(0, 0, 384, 144); g.fillStyle = col; g.fillRect(0, 0, 384, 9);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = l1.length < 3 ? 86 : 46; g.font = '700 ' + fs + 'px Arial, Helvetica, sans-serif'; const tw = g.measureText(l1).width; if (tw > 356) { fs *= 356 / tw; g.font = '700 ' + fs + 'px Arial, Helvetica, sans-serif'; }
  g.fillText(l1, 192, l1.length < 3 ? 62 : 58); g.fillStyle = col; g.font = '600 25px Arial, Helvetica, sans-serif'; g.fillText(l2, 192, 112);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mkTex(c, { rep: false }), transparent: true, depthWrite: false, fog: false, toneMapped: false })); sp.scale.set(8, 3, 1); return sp;
}
function zMake(x, z, r, col, l1, l2, small) {
  if (!ZN.gc) { ZN.gc = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0); ZN.gr = new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2); }
  const g = new THREE.Group(), o = { color: new THREE.Color(col), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide };
  const cyl = new THREE.Mesh(ZN.gc, new THREE.MeshBasicMaterial(Object.assign({ map: W.TX.beam, opacity: 0.5 }, o))); cyl.scale.set(r, small ? 13 : 34, r);
  const ring = new THREE.Mesh(ZN.gr, new THREE.MeshBasicMaterial(o)); ring.position.y = 0.2; ring.scale.set(r, 1, r);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.TX.glow, color: new THREE.Color(col), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); glow.position.y = 1.4; glow.scale.setScalar(small ? 5 : 8); glow.material.opacity = 0.7;
  const lab = zLabel(l1, l2, col); lab.renderOrder = 6; lab.position.y = small ? 4.6 : 7.4; if (small) lab.scale.set(4.6, 1.72, 1); else lab.scale.set(9.6, 3.6, 1);
  g.add(cyl, ring, glow, lab); g.position.set(x, 0, z); g.visible = false; W.scene.add(g); return g;
}
function zDrop(g) { W.scene.remove(g); g.children[3].material.map.dispose(); for (const o of g.children) o.material.dispose(); }
function zonesRefresh() {
  if (!SAVE.spots) SAVE.spots = {};
  gensEnsure(); const sig = SAVE.chap + ':' + Object.keys(SAVE.done).join() + ':' + Object.keys(SAVE.spots).join() + ':' + SAVE.gens.join() + ':' + (SAVE.total | 0); if (sig === ZN.sig) return; ZN.sig = sig;
  for (const z of ZN.list) zDrop(z.g); ZN.list = []; ZN.near = null;
  for (const m of MISSIONS) {
    const meta = CAREER[m.id], st = START[m.id]; if (!meta || !st || meta[0] > SAVE.chap) continue; if (!meta[1] && SAVE.cool && SAVE.cool[m.id] && (SAVE.total | 0) - SAVE.cool[m.id] < 3) continue;
    const p = spot(st[0], st[1]), done = SAVE.done[m.id], kind = meta[1] ? (done ? 'again' : 'story') : 'job', col = kind === 'story' ? '#ffc53a' : kind === 'job' ? '#35e0c0' : '#8fa8ff';
    ZN.list.push({ id: m.id, kind, x: p.x, z: p.z, r: 4.8, col, def: m, g: zMake(p.x, p.z, 4.8, col, m.title, kind === 'story' ? 'Histoire · ' + who(m.from).name : kind === 'job' ? 'Petit boulot · ' + m.reward + ' €' : 'Rejouer · ' + Math.round(m.reward * 0.5) + ' €') });
  }
  for (const sd of SAVE.gens) { const d = genDef(sd), p = genSpot(sd); ZN.list.push({ id: d.id, kind: 'gen', x: p.x, z: p.z, r: 4.8, col: '#ff7ad9', def: d, g: zMake(p.x, p.z, 4.8, '#ff7ad9', d.title, 'Surprise · ' + d.reward + ' €') }); }
  for (const s of SPOTS) if (!SAVE.spots[s.id]) ZN.list.push({ id: s.id, kind: 'spot', x: s.pos.x, z: s.pos.z, r: 5.5, col: '#c77dff', sp: s, g: zMake(s.pos.x, s.pos.z, 2.6, '#c77dff', '?', 'Lieu insolite', true) });
}
function zoneTick() {
  const hide = !!G.M; let near = null, nd = 1e9;
  for (const z of ZN.list) {
    const d = Math.hypot(z.x - P.x, z.z - P.z), vis = (!hide || z.kind === 'spot') && d < 480 && (z.kind !== 'again' || (G.way && G.way.id === z.id)); if (z.g.visible !== vis) z.g.visible = vis; if (!vis) continue;
    const k = 1 + Math.sin(W.t * 3.2 + z.x) * 0.07, rr = z.kind === 'spot' ? 2.6 : z.r; z.g.children[1].scale.set(rr * k, 1, rr * k);
    if (d < z.r + 0.8 && d < nd) { nd = d; near = z; }
  }
  if (near && near.kind === 'spot') { spotFound(near); near = null; }
  ZN.near = hide ? null : near;
}
function spotFound(z) {
  SAVE.spots[z.id] = 1; SAVE.xp += 15; G.money += 25; save(); saveC(); sfx('ok'); const n = Object.keys(SAVE.spots).length;
  uiStory('Lieu insolite · ' + n + '/' + SPOTS.length, z.sp.t, z.sp.x + ' (+25 €, pour la photo.)', 'Repartir'); zonesRefresh();
}
function zoneGo(grp) { const z = ZN.near; if (!z || G.M) return; G.way = null; startMission(z.id, { grp: !!grp }); }
function wayTo(id) { const z = ZN.list.find(q => q.id === id); if (!z) return toast(null, 'Ce casse-pipe n’est pas encore ouvert.'); G.way = { x: z.x, z: z.z, name: z.def.title, id }; G.routeT = 0; toast(null, 'GPS : ' + z.def.title + '. Roule dans le halo, puis appuie sur Démarrer.', 4200); }
function wayNearest() {
  const rec = SAVE.recent || []; let best = null, bd = 1e9; for (const pass of ['story', 'gen', 'job', 'again']) { for (const z of ZN.list) { if (z.kind !== pass || (G.way && G.way.id === z.id)) continue; const d = Math.hypot(z.x - P.x, z.z - P.z); if (d < 16) continue; if (d < bd) { bd = d; best = z; } } if (best) break; }
  if (best) wayTo(best.id);
}

// ---------- street life: pedestrians and cyclists going round the blocks, other riders on the road ----------
const LIFE = { peds: [], cyc: [], motos: [], t: 0, say: 0, dm: null };
function lifeInit(scene) {
  const NP = UI.touch ? 26 : 42, NC = UI.touch ? 6 : 9, lam = () => noRefl(new THREE.MeshLambertMaterial({ vertexColors: true })); LIFE.dm = new THREE.Object3D();
  const pb = new GB(), ph = new GB(), leg = new THREE.CapsuleGeometry(0.075, 0.6, 3, 6);
  pb.addGeo(new THREE.CapsuleGeometry(0.19, 0.4, 3, 8).scale(1, 1, 0.72).translate(0, 1.17, 0), I4, [1, 1, 1]);
  for (const s of [-1, 1]) { pb.addGeo(new THREE.CapsuleGeometry(0.055, 0.5, 3, 6).translate(s * 0.25, 1.12, 0), I4, [0.92, 0.92, 0.92]); ph.addGeo(leg.clone().translate(s * 0.09, 0.42, 0), I4, [0.09, 0.1, 0.14]); }
  ph.addGeo(new THREE.SphereGeometry(0.115, 10, 8).translate(0, 1.67, 0), I4, [0.74, 0.57, 0.47]); ph.addGeo(new THREE.SphereGeometry(0.12, 10, 6, 0, TAU, 0, 1.5).translate(0, 1.685, 0.012), I4, [0.1, 0.08, 0.07]);
  const cb = new GB(), chh = new GB(), wheel = new THREE.TorusGeometry(0.33, 0.025, 6, 18).rotateY(Math.PI / 2), dk = [0.06, 0.06, 0.07];
  chh.addGeo(wheel.clone().translate(0, 0.35, -0.52), I4, dk); chh.addGeo(wheel.clone().translate(0, 0.35, 0.52), I4, dk);
  chh.addGeo(rodGeo(0, 0.35, 0.52, 0, 0.82, 0.18, 0.02, 0.02, 6), I4, [0.55, 0.57, 0.6]); chh.addGeo(rodGeo(0, 0.82, 0.18, 0, 0.9, -0.42, 0.02, 0.02, 6), I4, [0.55, 0.57, 0.6]); chh.addGeo(rodGeo(0, 0.35, -0.52, 0, 1.02, -0.42, 0.02, 0.02, 6), I4, [0.55, 0.57, 0.6]); chh.addGeo(rodGeo(-0.22, 1.02, -0.42, 0.22, 1.02, -0.42, 0.015, 0.015, 6), I4, dk);
  for (const s of [-1, 1]) chh.addGeo(rodGeo(s * 0.1, 0.95, 0.2, s * 0.11, 0.42, 0.05, 0.065, 0.055, 6), I4, [0.09, 0.1, 0.14]);
  chh.addGeo(new THREE.SphereGeometry(0.125, 10, 8).translate(0, 1.62, -0.12), I4, [0.92, 0.92, 0.9]);
  cb.addGeo(new THREE.CapsuleGeometry(0.18, 0.4, 3, 8).rotateX(-0.5).translate(0, 1.25, 0.03), I4, [1, 1, 1]);
  for (const s of [-1, 1]) cb.addGeo(rodGeo(s * 0.2, 1.36, -0.08, s * 0.2, 1.04, -0.4, 0.05, 0.045, 6), I4, [0.92, 0.92, 0.92]);
  const mk = (gb, n) => { const m = new THREE.InstancedMesh(gb.build(), lam(), n); m.frustumCulled = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(m); return m; };
  LIFE.pB = mk(pb, NP); LIFE.pH = mk(ph, NP); LIFE.cB = mk(cb, NC); LIFE.cH = mk(chh, NC);
  const cols = [0xb8322c, 0x2c4f8a, 0x2f6b46, 0xd8c9a8, 0x1c1d21, 0x7a4a8c, 0xc98a2b, 0x5b6470, 0xe4e4e0, 0x8a2f52, 0x3f7f8c], tc = new THREE.Color();
  for (let k = 0; k < NP; k++) { LIFE.peds.push({ k, on: false, v: 1.1 + Math.random() * 0.6, o: 1.5 + Math.random() * 1.3, dir: Math.random() < 0.5 ? 1 : -1, sc: 0.9 + Math.random() * 0.2, ph: Math.random() * 9 }); tc.setHex(cols[k % cols.length]); LIFE.pB.setColorAt(k, tc); }
  for (let k = 0; k < NC; k++) { LIFE.cyc.push({ k, on: false, v: 4.2 + Math.random() * 2.2, o: 0.75, dir: 1, sc: 1, ph: 0 }); tc.setHex(cols[(k * 3 + 1) % cols.length]); LIFE.cB.setColorAt(k, tc); }
  LIFE.pB.instanceColor.needsUpdate = true; LIFE.cB.instanceColor.needsUpdate = true;
}
function blockOK(i, j) { return i >= 0 && i < NX - 1 && j >= 0 && j < NZ - 1 && !CELL[i + ',' + j]; }
function lifePlace(e, li, lj, far) {
  for (let t = 0; t < 8; t++) { const i = li + (Math.random() * 5 | 0) - 2, j = lj + (Math.random() * 5 | 0) - 2; if (!blockOK(i, j) || (far && Math.abs(i - li) < 1 && Math.abs(j - lj) < 1)) continue;
    e.i = i; e.j = j; e.x0 = X[i] + XW[i] + e.o; e.x1 = X[i + 1] - XW[i + 1] - e.o; e.z0 = Z[j] + ZW[j] + e.o; e.z1 = Z[j + 1] - ZW[j + 1] - e.o; e.w = e.x1 - e.x0; e.h = e.z1 - e.z0; e.per = 2 * (e.w + e.h); if (e.w < 20 || e.h < 20) continue; e.s = Math.random() * e.per; e.on = true; return; }
  e.on = false;
}
function lifePos(e) {
  let s = ((e.s % e.per) + e.per) % e.per, h;
  if (s < e.w) { e.x = e.x0 + s; e.z = e.z0; h = Math.PI / 2; } else if (s < e.w + e.h) { e.x = e.x1; e.z = e.z0 + s - e.w; h = Math.PI; } else if (s < 2 * e.w + e.h) { e.x = e.x1 - (s - e.w - e.h); e.z = e.z1; h = -Math.PI / 2; } else { e.x = e.x0; e.z = e.z1 - (s - 2 * e.w - e.h); h = 0; }
  e.hd = e.dir > 0 ? h : h + Math.PI;
}
function lifeTick(dt) {
  if (!LIFE.dm) return; const d = LIFE.dm, inCity = P.z < CZ1, L = locCity(clamp(P.x, X[0], X[NX - 1]), clamp(P.z, Z[0], Z[NZ - 1])), li = clamp(L.i, 0, NX - 2), lj = clamp(L.j, 0, NZ - 2);
  LIFE.t -= dt; const re = LIFE.t <= 0; if (re) LIFE.t = 0.5; LIFE.say -= dt;
  for (const [list, mb, mh, bike] of [[LIFE.peds, LIFE.pB, LIFE.pH, 0], [LIFE.cyc, LIFE.cB, LIFE.cH, 1]]) {
    for (const e of list) {
      if (re && (!e.on || Math.abs(e.i - li) > 3 || Math.abs(e.j - lj) > 3 || !inCity)) { if (inCity) lifePlace(e, li, lj, e.on || G.state === 'ride'); else e.on = false; }
      if (!e.on) { d.position.set(0, -50, 0); d.scale.setScalar(0.001); d.rotation.set(0, 0, 0); }
      else {
        e.s += e.dir * e.v * dt; lifePos(e); e.ph += dt * (bike ? 0 : e.v * 5.2);
        const dx = e.x - P.x, dz = e.z - P.z;
        if (dx * dx + dz * dz < (bike ? 1.1 : 0.8) && Math.abs(P.v) > 3 && P.immune <= 0 && !CR.on) {
          if (bike) { P.v *= 0.45; sfx('bump'); mechHit('car'); e.s += e.dir * 6; if (LIFE.say <= 0) { LIFE.say = 6; toast(null, '« Oh ! C’est une piste cyclable ! »', 2600); } }
          else { e.s += e.dir * 3.5; if (LIFE.say <= 0) { LIFE.say = 7; toast(null, ['« Le trottoir, c’est pas le périph ! »', '« Et la priorité aux piétons ?! »', '« Mais ça va pas la tête ? »'][Math.random() * 3 | 0], 2600); sfx('carhorn', 0.3); } }
        }
        d.position.set(e.x, bike ? 0 : Math.abs(Math.sin(e.ph)) * 0.035, e.z); d.rotation.set(0, -e.hd, bike ? 0 : Math.sin(e.ph) * 0.03); d.scale.set(e.sc, e.sc, e.sc);
      }
      d.updateMatrix(); mb.setMatrixAt(e.k, d.matrix); mh.setMatrixAt(e.k, d.matrix);
    }
    mb.instanceMatrix.needsUpdate = true; mh.instanceMatrix.needsUpdate = true;
  }
  // two other riders out for the evening
  if (G.state === 'ride' && !LIFE.motos.length) for (let k = 0; k < 2; k++) { const sp = Object.assign({}, CHARS[k ? 'mart' : 'yoni'], { body: [0x2c6e3c, 0x6a2c7e][k], helmet: [0xdadada, 0x18191c][k], jacket: [0x2a2420, 0x3c3f45][k], vest: null }), m = buildBike(sp); m.grp.visible = false; W.scene.add(m.grp); LIFE.motos.push({ m, hi: 0, b: { x: 0, z: 0, h: 0, v: 0, l: 0, path: null, pi: 0, far: true } }); }
  for (const o of LIFE.motos) {
    const b = o.b, dp = Math.hypot(b.x - P.x, b.z - P.z);
    if (!inCity) { o.m.grp.visible = false; continue; }
    if (b.far || dp > 520) { const n = NODES[(Math.random() * NX * NZ) | 0], dn = Math.hypot(n.x - P.x, n.z - P.z); if (dn > 170 && dn < 430) { b.x = n.x; b.z = n.z; b.v = 0; b.path = null; b.far = false; } else { o.m.grp.visible = false; continue; } }
    if (!b.path || b.pi >= b.path.length) { const n = NODES[(Math.random() * NX * NZ) | 0]; if (Math.hypot(n.x - b.x, n.z - b.z) > 120) { b.path = lanePts(routeTo(b.x, b.z, n.x, n.z).pts); b.pi = 0; } }
    botDrive(b, dt, 11.5); o.m.grp.visible = dp < 360; if (dp < 360) { o.m.grp.position.set(b.x, 0, b.z); o.m.grp.rotation.y = -b.h; o.m.tilt.rotation.z = -b.l; o.m.glow(W.night); }
    if (dp < 20 && W.t > o.hi && Math.abs(P.v) > 3) { o.hi = W.t + 45; toast(null, 'Un motard te fait le V. Tu sors le pied, comme il se doit.', 3200); }
  }
}

// ---------- more ways to play a step: honk, never slow down, collect, tail, race ----------
const TAILM = { sp: null };
MISSIONS.push(
  { id: 'pages', title: 'Quarante pages au vent', from: 'anto', tod: 'day', tags: ['Ramassage', 'Chrono'], reward: 110, brief: 'J’avais imprimé ma présentation. Le top-case était mal fermé. Les pages sont éparpillées sur tout le quartier et la balayeuse arrive.', win: 'Il manque la page 12. C’était la seule avec un graphique.',
    build(r) { return [{ to: r.pick(['chatelet', 'opera', 'republique']), collect: 6, limit: 170, item: 'Page', text: 'Rattraper les pages avant la balayeuse' }, { to: 'qg', text: 'Rapporter la présentation au QG', hold: 2 }]; } },
  { id: 'duel', title: 'Le duel du livreur', from: 'yoni', tod: 'dusk', tags: ['Course'], reward: 150, brief: 'Un livreur en scooter vient de dire que les grosses motos, « ça sert à rien en ville ». Premier arrivé. L’honneur du QG est en jeu.', win: 'Il dit qu’il avait une commande à livrer en route. Bien sûr.',
    build(r) { return [{ to: r.pick(['trocadero', 'bastille', 'montparnasse', 'belleville']), race: true, text: 'Arriver avant le livreur', hold: 1 }]; } },
  { id: 'filature', title: 'Les macarons du client', from: 'ste', tod: 'day', tags: ['Filature'], reward: 190, brief: 'Mon client jure qu’il fait ses macarons lui-même. Une camionnette de traiteur vient de sortir de chez lui. Suis-la. Discrètement. Tu as une moto de 250 kilos, débrouille-toi.', win: 'La camionnette s’arrête devant un grossiste en macarons surgelés. Ste tient sa négociation.',
    build() { return [{ to: 'opera', tail: 42, text: 'Suivre la camionnette blanche : ni trop près, ni trop loin' }]; } }
);
Object.assign(CAREER, { pages: [0, 0, 45], duel: [0, 0, 60], filature: [1, 0, 80] });
Object.assign(LATE, { pages: 'La balayeuse est passée. La présentation est dans le caniveau.' });
CHARS.rival = Object.assign({}, CHARS.mart, { id: 'rival', name: 'Livreur', col: '#ff5fa2', body: 0x17a652, body2: 0x0c0d10, helmet: 0x101113, jacket: 0x17a652 });
{ const lbc = MISSIONS.find(m => m.id === 'lbc'), b0 = lbc.build; lbc.build = r => { const s = b0(r); s.unshift({ to: s[0].to, honk: 3, text: 'Klaxonner trois fois sous sa fenêtre : le vendeur s’est endormi' }); return s; }; }
function itemsClear(M) { if (M && M.items) for (const it of M.items) if (it.g) zDrop(it.g); if (M) M.items = null; }
function mech2Start(st) {
  const M = G.M; itemsClear(M); M.honks = 0; M.tgt = null; M.tailT = 0; M.nearT = 0; M.farT = 0; M.armed = false; M.slowT = 0; TR.keep = null; if (TAILM.sp) TAILM.sp.visible = false;
  const tg = PLACES[st.to];
  if (st.collect) {
    const rng = mulberry32(hashStr(M.key + ':c' + M.step)), c = []; for (let k = 0; k < NX * NZ; k++) { const n = NODES[k], d = Math.hypot(n.x - tg.x, n.z - tg.z); if (d < 430 && n.x > X[0] && n.x < X[NX - 1] && n.z > Z[0] && n.z < Z[NZ - 1]) c.push(n); }
    M.items = []; while (M.items.length < st.collect && c.length) { const n = c.splice(Math.floor(rng() * c.length), 1)[0], k = M.items.length + 1; M.items.push({ x: n.x, z: n.z, n: k, g: zMake(n.x, n.z, 2.4, '#ff5fa2', String(k), st.item || 'Objet', true) }); }
    toast(null, 'Roule dans chaque halo rose. L’ordre n’a pas d’importance.', 5000);
  }
  if (st.tail) {
    let c = null, bd = 1e9; for (const o of TR.cars) { if (o.pol || o.mode !== 'grid') continue; const d = Math.hypot(o.x - P.x, o.z - P.z); if (d > 22 && d < 150 && d < bd) { bd = d; c = o; } }
    if (!c) for (const o of TR.cars) { if (o.pol) continue; if (carSpawnGrid(o, o.k, 45) && Math.hypot(o.x - P.x, o.z - P.z) < 190) { c = o; break; } }
    if (!c) c = TR.cars.find(o => !o.pol && o.mode === 'grid');
    if (c) { TR.keep = c; c.sx = 1.06; c.sy = 1.42; c.sz = 1.14; TR.body.setColorAt(c.k, new THREE.Color(0.93, 0.93, 0.9)); TR.body.instanceColor.needsUpdate = true;
      if (!TAILM.sp) { TAILM.sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.TX.glow, color: 0xff7a1a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); TAILM.sp.scale.setScalar(3.4); W.scene.add(TAILM.sp); } TAILM.sp.visible = true; }
    toast(null, 'Reste entre 15 et 80 mètres derrière. Le point orange, c’est elle.', 5500);
  }
  if (st.race) { const b = botAdd('npc:rival', 'rival', 'race', { x: P.x + Math.cos(P.h) * 2.4, z: P.z + Math.sin(P.h) * 2.4, h: P.h }); botPath(b, tg.x, tg.z); toast('rival', 'Tu vas voir ce que ça vaut, 125 centimètres cubes.', 4000); }
}
function mech2Stop(M) { itemsClear(M); TR.keep = null; if (TAILM.sp) TAILM.sp.visible = false; }
function mech2Tick(dt, st, M) {
  const av = Math.abs(P.v), tg = PLACES[st.to], d = Math.hypot(P.x - tg.x, P.z - tg.z);
  if (st.minv) { if (av > st.minv + 2) M.armed = true; if (M.armed && d > 48 && av < st.minv && P.lockT <= 0) { M.slowT += dt; if (M.slowT > 1.8) return endMission(false, st.minvFail || 'Trop lent.'); } else M.slowT = Math.max(0, M.slowT - dt); }
  if (st.collect && M.items) {
    let left = 0, best = null, bd = 1e9; for (const it of M.items) { if (it.done) continue; const di = Math.hypot(it.x - P.x, it.z - P.z); if (di < 5.2) { it.done = true; zDrop(it.g); it.g = null; sfx('step'); continue; } it.g.visible = true; left++; if (di < bd) { bd = di; best = it; } }
    M.left = left; if (!left) return completeStep(); if (!M.tgt || M.tgt.n !== best.n) { M.tgt = { x: best.x, z: best.z, n: best.n, name: (st.item || 'Objet') + ' ' + best.n }; G.routeT = 0; }
  }
  if (st.tail) {
    const c = TR.keep; if (!c || c.mode !== 'grid') return completeStep();
    const dc = Math.hypot(c.rx - P.x, c.rz - P.z); TAILM.sp.position.set(c.rx, 2.9, c.rz); M.tgt = { x: c.rx, z: c.rz, name: 'La camionnette' }; M.dc = dc;
    if (dc > 13 && dc < 82) M.tailT += dt;
    if (dc < 9) { M.nearT += dt; if (M.nearT > 1.7) return endMission(false, 'Repéré. Le chauffeur te fixe dans son rétro et prend un sens interdit.'); } else M.nearT = Math.max(0, M.nearT - dt);
    if (dc > 125) { M.farT += dt; if (M.farT > 7) return endMission(false, 'Perdue de vue. Une camionnette blanche dans Paris : il y en a onze mille.'); } else M.farT = 0;
    if (M.tailT >= st.tail) return completeStep();
  }
  if (st.race) { const b = BOTS.find(q => q.mode === 'race'); if (b) { M.rd = Math.hypot(b.x - tg.x, b.z - tg.z); if (b.done) return endMission(false, 'Le livreur est arrivé avant toi. Il a déjà posté la vidéo.'); } }
}
function mechHorn() {
  const M = G.M, st = stepNow(); if (!st || !st.honk) return; const tg = PLACES[st.to]; if (Math.hypot(P.x - tg.x, P.z - tg.z) > tg.r + 8) return;
  M.honks++; toast(null, ['Une lumière s’allume au 6e.', '« C’est pas bientôt fini, ce cirque ?! »', 'Il descend. En pantoufles.'][Math.min(M.honks - 1, 2)], 2600); if (M.honks >= st.honk) completeStep();
}
// text, fill and alarm of the little gauge under the objective
function gauge2(st, M, d) {
  if (st.honk) return ['Klaxonne ' + M.honks + '/' + st.honk + ' sous la fenêtre', M.honks / st.honk, false];
  if (st.collect) return [(st.item || 'Objet') + 's : encore ' + (M.left || st.collect), 1 - (M.left || st.collect) / st.collect, false];
  if (st.tail) return ['Filature · ' + (M.dc < 13 ? 'trop près !' : M.dc > 82 ? 'trop loin !' : 'bonne distance'), M.tailT / st.tail, M.dc < 13 || M.dc > 82];
  if (st.race) return ['Course · ' + (M.rd != null && M.rd < d ? 'le livreur mène' : 'tu mènes'), 0, M.rd != null && M.rd < d];
  if (st.minv) return ['Jamais sous ' + Math.round(st.minv * 3.6 / 5) * 5 + ' km/h', clamp(Math.abs(P.v) / (st.minv * 2), 0, 1), M.slowT > 0];
  return null;
}

// ---- 08d-gen.js ----
// ===== Surprise missions: endless variety from templates, plus friends who call you with one =====
const GP = ['opera', 'chatelet', 'republique', 'oberkampf', 'bastille', 'nation', 'pigalle', 'montmartre', 'etoile', 'trocadero', 'invalides', 'montparnasse', 'denfert', 'italie', 'bercy', 'belleville', 'batignolles', 'javel', 'alesia', 'stmichel'];
const GEN = [
  { k: 'fragile', tags: ['Fragile'], rew: 150, t: 'Livraison', win: 'Livré intact. Personne ne te croira.', brief: it => 'J’ai ' + it + ' à livrer. À moto. Oui. Pas une voiture, pas un rétro, pas un poteau.',
    items: [['un cactus de 1,50 m', 'Cactus', 'Le cactus est cassé en deux. Il te regarde quand même de travers.'], ['un miroir de 1,60 m', 'Miroir', 'Sept ans de malheur, et 80 € de miroir.'], ['un sapin de Noël de 2 m', 'Sapin', 'Il reste le tronc. Les aiguilles sont sur le boulevard.'], ['un écran de 85 pouces', 'Écran', 'L’écran affiche maintenant une très belle fissure en 4K.'], ['la maquette d’un architecte', 'Maquette', 'L’immeuble a perdu trois étages. L’architecte aussi, un peu.']] },
  { k: 'pax', tags: ['Douceur'], rew: 140, t: 'Transport délicat', win: 'Pas une goutte, pas un poil. Du grand art.', brief: it => 'Il faut livrer ' + it + '. Sans à-coups, sans angle, sans freinage de bourrin.',
    items: [['un aquarium plein', 'L’aquarium', 'Le poisson est sur la chaussée. Il s’appelait Gérard.'], ['une pièce montée de mariage', 'La pièce montée', 'La pièce montée est démontée. La mariée est prévenue.'], ['une soupe à l’oignon sans couvercle', 'La soupe', 'Tu sens l’oignon. Ta selle aussi. Pour toujours.'], ['le chat de la gardienne', 'Le chat', 'Le chat a sauté en marche. Il est rentré seul, vexé.'], ['un fût de bière déjà percé', 'Le fût', 'Le fût s’est vidé sur ton échappement. Odeur de brasserie garantie six mois.']] },
  { k: 'hot', tags: ['Chrono', 'Jamais sous 25'], rew: 160, t: 'Livraison chaude', win: 'Arrivé à température. C’est un métier.', brief: it => 'Livraison de ' + it + '. Règle unique : la moto ne descend jamais sous 25 km/h.',
    items: [['un soufflé au fromage', '', 'Sous 25 km/h, le soufflé retombe. Il est retombé.'], ['douze glaces à l’italienne', '', 'Plus de vent, plus de froid : les glaces ont coulé dans ta botte.'], ['une fondue savoyarde allumée', '', 'Le caquelon s’est éteint. Fromage figé, client aussi.']] },
  { k: 'quiet', tags: ['50 max'], rew: 120, t: 'En silence', win: 'Livré dans un silence de cathédrale.', brief: it => 'À livrer : ' + it + '. Pas plus de 50, pas un coup de gaz.',
    items: [['un gâteau d’anniversaire surprise', '', 'La surprise est gâchée : il t’a entendu arriver à trois rues.'], ['un réveil qui sonne dès qu’on dépasse 50', '', 'Le réveil sonne. Il ne s’arrêtera plus. Jamais.'], ['un perroquet qui répète tout ce qu’il entend', '', 'Le perroquet imite maintenant ton échappement. Son propriétaire te remercie.']] },
  { k: 'hidden', tags: ['Sans GPS'], rew: 170, t: 'Adresse mystère', win: 'C’était bien là. Évidemment.', brief: it => 'Le client a donné pour seule adresse : ' + it + '. Bonne chance.',
    items: [['« la porte verte »'], ['« en face du coiffeur qui s’appelle Créa’Tif »'], ['« là où il y a un vélo sans roue attaché à un poteau »'], ['« l’immeuble avec un digicode »'], ['« juste après le kebab, mais pas celui-là, l’autre »']] },
  { k: 'collect', tags: ['Ramassage', 'Chrono'], rew: 130, t: 'Tout ramasser', win: 'Tout y est. Enfin, presque tout.', brief: it => it + '. Il faut tout récupérer avant le passage de la balayeuse.',
    items: [['Les croissants du chantier sont tombés du top-case', 'Croissant', 'Les pigeons ont fini les croissants.'], ['Les tracts du syndic se sont envolés', 'Tract', 'Le vent a gagné.'], ['Les enjoliveurs de Lélé se sont fait la malle dans un virage', 'Enjoliveur', 'Un ferrailleur est passé avant toi.'], ['Les prospectus de la pizzeria du coin sont partout', 'Prospectus', 'La balayeuse est passée. La pizzeria aussi, à autre chose.']] },
  { k: 'tail', tags: ['Filature'], rew: 180, t: 'Filature', brief: it => 'Suis ' + it + '. Discrètement. Ni trop près, ni trop loin.',
    items: [['le camion de glaces, pour connaître sa tournée', '', 'Il s’arrête devant chez Bri. Tous les jours. Tout s’explique.'], ['le plombier qui « passe demain » depuis mars', '', 'Il rentre chez lui. À 15 h. Tu as la preuve.'], ['la camionnette qui livre le restaurant « fait maison »', '', 'Elle sort d’un entrepôt de surgelés. Sans surprise.']] },
  { k: 'race', tags: ['Course'], rew: 150, t: 'Défi', win: 'Victoire. Courte, mais victoire.', brief: it => 'Défi lancé par ' + it + '. Premier arrivé. Ne perds pas contre ça.',
    items: [['un papa en vélo-cargo, en retard pour la crèche'], ['une trottinette débridée'], ['un coursier qui a parié 20 € avec toi']] },
  { k: 'honk', tags: ['Klaxon', 'Chrono'], rew: 120, t: 'Réveil en fanfare', win: 'Tout le monde est debout. Personne n’est content.', brief: it => it + '. Passe sous leurs fenêtres et klaxonne. Trois coups chacun.',
    items: [['Trois potes dorment encore et le départ est dans dix minutes'], ['Trois voisins ont laissé leurs phares allumés'], ['Trois invités ont oublié l’anniversaire de Mart']] }
];
const GDEF = {};
function genDef(seed) {
  if (GDEF[seed]) return GDEF[seed];
  const rng = mulberry32(hashStr('g' + seed)), pick = a => a[Math.floor(rng() * a.length)], T = pick(GEN), it = pick(T.items), from = pick(['anto', 'yoni', 'ste', 'bri', 'mart', 'lele']);
  const pl = []; while (pl.length < 3) { const p = pick(GP); if (pl.indexOf(p) < 0) pl.push(p); }
  const [a, b, c] = pl, id = 'gen:' + seed, low = s => s.charAt(0).toLowerCase() + s.slice(1); let steps, title = T.t + ' : ' + it[0], late = null;
  if (T.k === 'fragile') steps = [{ to: a, hold: 3, text: 'Récupérer ' + it[0] }, { to: b, hold: 3, fragile: 2, fragName: it[1], fragFail: it[2], box: true, weight: 1, text: 'Livrer sans rien toucher' }];
  else if (T.k === 'pax') steps = [{ to: a, hold: 3, text: 'Récupérer ' + it[0] }, { to: b, hold: 3, pax: { who: it[1], warn: 'Doucement…', fail: it[2] }, text: 'Livrer en douceur' }];
  else if (T.k === 'hot') steps = [{ to: a, hold: 2, text: 'Récupérer ' + it[0] }, { to: b, hold: 2, timed: 1.15, minv: 6.4, minvFail: it[2], text: 'Livrer sans jamais passer sous 25 km/h' }];
  else if (T.k === 'quiet') steps = [{ to: a, hold: 2, text: 'Récupérer ' + it[0] }, { to: b, hold: 3, maxv: 14.3, maxvFail: it[2], text: 'Livrer sans dépasser 50 km/h' }];
  else if (T.k === 'hidden') {
    const near = PLACES[a], v = rng() < 0.5, i = clamp(Math.round((near.x - X[0]) / ((X[NX - 1] - X[0]) / (NX - 1))) + (rng() < 0.5 ? -1 : 1), 1, NX - 2), j = clamp(Math.round((near.z - Z[0]) / ((Z[NZ - 1] - Z[0]) / (NZ - 1))) + (rng() < 0.5 ? -1 : 1), 1, NZ - 3), jj = j === JR ? j + 1 : j;
    const key = 'g' + seed; if (!PLACES[key]) { if (v) PV(key, 'L’adresse mystère', i, jj); else PH(key, 'L’adresse mystère', jj, i); }
    const t = PLACES[key], dx = t.x - near.x, dz = t.z - near.z, dir = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'à l’est' : 'à l’ouest') : (dz > 0 ? 'au sud' : 'au nord');
    steps = [{ to: key, hidden: true, hold: 3, text: 'Trouver ' + it[0] + ' : une rue ' + dir + ' de ' + near.name }]; title = 'Adresse mystère : ' + it[0];
  }
  else if (T.k === 'collect') { steps = [{ to: a, collect: 5, limit: 175, item: it[1], text: 'Tout ramasser avant la balayeuse' }]; title = it[0]; late = it[2]; }
  else if (T.k === 'tail') { steps = [{ to: a, tail: 36, text: 'Suivre le véhicule au point orange, à bonne distance' }]; title = 'Filature : ' + it[0].split(',')[0]; }
  else if (T.k === 'race') steps = [{ to: b, race: true, hold: 1, text: 'Arriver le premier' }];
  else { steps = [a, b, c].map((p, k) => ({ to: p, honk: 3, timed: 1.25, text: 'Klaxonner trois fois : fenêtre n° ' + (k + 1) })); title = it[0]; late = 'Trop tard. Ils dorment toujours, et maintenant c’est toi qu’on attend.'; }
  if (title.length > 56) title = T.t;
  return GDEF[seed] = { id, gen: true, seed, title, from, tod: pick(['day', 'dusk', 'night']), tags: T.tags, reward: T.rew, brief: T.brief(T.k === 'collect' || T.k === 'honk' ? it[0] : it[0]), win: T.k === 'tail' ? it[2] : T.win, late, build() { return steps.map(s => Object.assign({}, s)); } };
}
function missionDef(id) { return typeof id === 'string' && id.indexOf('gen:') === 0 ? genDef(parseInt(id.slice(4), 10) || 1) : MISSIONS.find(m => m.id === id); }
function metaOf(id) { return CAREER[id] || (typeof id === 'string' && id.indexOf('gen:') === 0 ? [0, 0, 40] : null); }
// three surprise halos are always waiting somewhere in town; each one played is replaced by a new one elsewhere
function gensEnsure() { if (!SAVE.gn) SAVE.gn = 1 + Math.floor(Math.random() * 9000); if (!SAVE.gens || SAVE.gens.length !== 3) { SAVE.gens = [SAVE.gn++, SAVE.gn++, SAVE.gn++]; saveC(); } }
function genSpot(seed) { const rng = mulberry32(hashStr('s' + seed)); for (let t = 0; t < 30; t++) { const v = rng() < 0.5, i = 1 + Math.floor(rng() * (NX - 2)), j = 1 + Math.floor(rng() * (NZ - 3)); if (v && (j === JR)) continue; const p = seg(v, i, j); if (!hitAt(p.x, p.z)) return p; } return spot('qg', 1); }
function genPlayed(def, ok) {
  if (!def.gen || !SAVE.gens) return; const k = SAVE.gens.indexOf(def.seed); if (k >= 0 && ok) { SAVE.gens[k] = SAVE.gn++; saveC(); }
}
// a friend calls with a job while you are just riding around
const OFFER = { t: 45 };
function offerTick(dt) {
  if (G.offer) { G.offer.t -= dt; if (G.offer.t <= 0 || G.M || G.join) { G.offer = null; OFFER.t = 70 + Math.random() * 50; } return; }
  if (G.M || G.join || G.overlay > 0 || G.call || ZN.near || P.z > CZ1 || Math.abs(P.v) < 2) return;
  OFFER.t -= dt; if (OFFER.t > 0) return;
  const def = genDef(SAVE.gn++); saveC(); G.offer = { def, t: 22 }; sfx('ring');
}
function offerGo(yes) { const o = G.offer; G.offer = null; OFFER.t = yes ? 120 : 80 + Math.random() * 50; if (o && yes && !G.M) startMission(o.def.id, { grp: mates().length > 0 }); }

// ---- 09-net.js ----
// ===== Multiplayer: everyone who has the page open shares one Paris =====
// Uses the page's `room` capability: each rider publishes their own state as presence; nothing is stored.
const Net = { room: null, id: null, peers: new Map(), status: 'wait', sendT: 0, last: '', lastT: 0, sayI: -1, sayT: 0, hornT: 0, declined: null, seen: new Set(), scene: null, conn: false };
const SAYS = ['On s’arrête ?', 'Y a les flics !', 'Un plein ?', 'Je suis en réunion', 'Go go go', 'Attendez-moi', 'Suivez-moi', 'Bien joué'];
const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : d;

async function netInit(scene) {
  Net.scene = scene;
  if (window.CP_NET) { try { netStandalone(); } catch (e) { Net.status = 'solo'; uiNet(); } return; }
  try {
    for (let k = 0; k < 16 && !(window.claude && typeof window.claude.use === 'function'); k++) await new Promise(r => setTimeout(r, 500));
    if (!window.claude || typeof window.claude.use !== 'function') { Net.status = 'solo'; uiNet(); return; }
    const room = await window.claude.use('room');
    if (!room) { Net.status = 'solo'; uiNet(); return; }
    Net.room = room; Net.status = 'on';
    room.onPeers(ch => { try { netPeers(ch); } catch (e) { /* ignore malformed peers */ } }, () => { Net.status = 'solo'; Net.room = null; for (const k of [...Net.peers.keys()]) netDrop(k); uiNet(); });
    room.onConnection(c => { Net.conn = !!c; uiNet(); }, () => { });
    netSend();
  } catch (e) { Net.status = 'solo'; Net.room = null; }
  uiNet();
}
function netDrop(id) {
  const e = Net.peers.get(id); if (!e) return;
  if (e.model) { Net.scene.remove(e.model.grp); }
  Net.peers.delete(id);
  if (G.join && G.join.peer === id) { G.join = null; }
}
function netModel(e, c, code) {
  if (e.model) { Net.scene.remove(e.model.grp); e.model.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); e.model = null; }
  e.c = c; e.kc = code ? code.join('.') : ''; if (!c) return;
  const m = buildBike(code ? specOf(c, code) : CHARS[c]), lb = nameSprite(CHARS[c].name, CHARS[c].col); lb.position.y = 2.35; m.grp.add(lb); m.grp.visible = false; Net.scene.add(m.grp); e.model = m;
}
function netPeers(ch) {
  for (const p of ch.left) netDrop(p.peer);
  for (const p of ch.peers) {
    if (p.isMe && p.sameTab) { Net.id = p.peer; continue; }
    if (p.kind !== 'viewer') continue;
    const pr = p.presence || {};
    let e = Net.peers.get(p.peer);
    if (!e) { e = { peer: p.peer, c: null, model: null, game: false, st: 'lobby', x: 0, z: 0, h: 0, l: 0, tx: 0, tz: 0, th: 0, tv: 0, tl: 0, rt: 0, hk: 0, sayT: 0, ev: null, m: null, fresh: true, raw: null }; Net.peers.set(p.peer, e); }
    if (e.raw === pr) continue; e.raw = pr;
    e.game = pr.g === 1; if (!e.game) { if (e.model) netModel(e, null); e.st = 'lobby'; continue; }
    const c = typeof pr.c === 'string' && CHARS[pr.c] ? pr.c : null, kc = Array.isArray(pr.k) && pr.k.length === 3 ? [clamp(pr.k[0] | 0, 0, PAINTS.length - 1), clamp(pr.k[1] | 0, 0, HELMETS.length - 1), (pr.k[2] | 0) & 15] : null;
    if (c !== e.c || (kc ? kc.join('.') : '') !== (e.kc || '')) netModel(e, c, kc);
    const wasRide = e.st === 'ride'; e.st = pr.s === 'ride' ? 'ride' : 'lobby';
    e.tx = clamp(num(pr.x, e.tx), -5000, 5000); e.tz = clamp(num(pr.z, e.tz), -5000, 6000); e.th = num(pr.h, e.th); e.tv = clamp(num(pr.v, 0), -5, 90); e.tl = clamp(num(pr.l, 0), -1, 1); e.rt = performance.now();
    if (!wasRide) { e.x = e.tx; e.z = e.tz; e.h = e.th; if (e.st === 'ride' && !e.fresh && c && G.state === 'ride') toast(c, 'En selle.'); }
    const hk = num(pr.hk, 0); if (hk > e.hk) { if (!e.fresh && G.state === 'ride') sfx('horn', clamp(1.2 - Math.hypot(e.x - P.x, e.z - P.z) / 160, 0.12, 1)); e.hk = hk; }
    const sy = Array.isArray(pr.say) ? pr.say : null, st = sy ? num(sy[1], 0) : 0;
    if (st > e.sayT) { if (!e.fresh && c && SAYS[sy[0] | 0] && G.state === 'ride') toast(c, SAYS[sy[0] | 0]); e.sayT = st; }
    if (pr.ev === 'call' && e.ev !== 'call' && c && !e.fresh && G.state === 'ride') toast(c, CALLS[c].team); e.ev = pr.ev === 'call' ? 'call' : null;
    const pm = pr.m && typeof pr.m === 'object' ? pr.m : null;
    e.m = pm ? { i: String(pm.i), k: String(pm.k).slice(0, 80), s: num(pm.s, 0) | 0, t0: num(pm.t0, Date.now()), g: pm.g ? 1 : 0 } : null;
    if (e.m && G.M && e.m.k === G.M.key && e.m.s > G.M.step) { if (c) toast(c, 'Validé : ' + G.M.steps[G.M.step].text); nextStep(Math.min(e.m.s, G.M.steps.length)); }
    e.fresh = false;
  }
  // group mission offers
  if (G.state === 'ride' && (!G.M || !G.M.grp) && !G.join) {
    for (const e of Net.peers.values()) { const m = e.m, def = m && m.g ? missionDef(m.i) : null; if (def && e.c && m.k !== Net.declined && !Net.seen.has(m.k) && e.st === 'ride' && m.s < 9 && !(G.M && G.M.key === m.k)) { G.join = { peer: e.peer, m, def, c: e.c, t: 40, ring: 0 }; break; } }
  }
  uiNet();
}
function netJoin() {
  const j = G.join; if (!j) return; G.join = null; const e = Net.peers.get(j.peer), m = e && e.m && e.m.k === j.m.k ? e.m : j.m;
  startMission(m.i, { key: m.k, t0: m.t0, grp: true, step: Math.max(0, m.s) });
}
// put me on the road right behind a friend
function goNear(e) {
  const fx = Math.sin(e.h), fz = -Math.cos(e.h);
  for (const [b, s] of [[5, 0], [5, 1.6], [5, -1.6], [9, 0], [-6, 0], [0, 2.2], [0, -2.2]]) { const x = e.x - fx * b - fz * s, z = e.z - fz * b + fx * s; if (!hitAt(x, z)) { P.x = x; P.z = z; P.h = e.h; P.v = Math.max(0, e.tv * 0.8); P.lean = 0; G.routeT = 0; toast(G.ch.id, 'Je suis derrière ' + CHARS[e.c].name + '.', 2500); return; } }
  toast(null, 'Pas de place à côté de ' + CHARS[e.c].name + ' pour l’instant.');
}
function netSay(i) { Net.sayI = i; Net.sayT = Date.now(); Net.sendT = 0; }
function netHorn() { Net.hornT = Date.now(); Net.sendT = 0; }
function netSend() {
  if (!Net.room) return; const M = G.M, riding = G.state === 'ride'; let kc = G.ch && riding ? (custCode(G.ch.id) || [0, 0, 0]) : null; if (kc && G.ch.acc && G.ch.acc.box) kc[2] |= 8; if (kc && !kc[0] && !kc[1] && !kc[2]) kc = null;
  const pr = {
    g: 1, c: G.ch && riding ? G.ch.id : null, s: riding ? 'ride' : 'lobby', x: Math.round(P.x * 10) / 10, z: Math.round(P.z * 10) / 10, h: Math.round(P.h * 100) / 100, v: Math.round(P.v * 10) / 10, l: Math.round(P.lean * 100) / 100,
    hk: Net.hornT || null, say: Net.sayI >= 0 ? [Net.sayI, Net.sayT] : null, ev: G.ev || null, k: kc,
    m: M ? { i: M.def.id, k: M.key, s: M.step, t0: M.t0, g: M.grp ? 1 : 0 } : (G.endKey && W.t < G.endUntil ? G.endKey : null)
  };
  const s = JSON.stringify(pr), now = performance.now();
  if (s === Net.last && now - Net.lastT < 1500) return; Net.last = s; Net.lastT = now;
  try { const q = Net.room.presence(pr); if (q && q.catch) q.catch(() => { }); } catch (e) { /* dropped */ }
}
function netTick(dt) {
  Net.sendT -= dt; if (Net.room && Net.sendT <= 0) { Net.sendT = 0.09; netSend(); }
  const now = performance.now(), a = Math.min(1, dt * 9);
  for (const e of Net.peers.values()) {
    if (!e.model) continue; const vis = e.st === 'ride'; e.model.grp.visible = vis; if (!vis) continue;
    const age = Math.min(0.4, (now - e.rt) / 1000), gx = e.tx + Math.sin(e.th) * e.tv * age, gz = e.tz - Math.cos(e.th) * e.tv * age;
    if (Math.hypot(gx - e.x, gz - e.z) > 45) { e.x = gx; e.z = gz; e.h = e.th; } else { e.x += (gx - e.x) * a; e.z += (gz - e.z) * a; e.h += angDiff(e.th, e.h) * a; }
    e.l += (e.tl - e.l) * a; e.model.grp.position.set(e.x, 0, e.z); e.model.grp.rotation.y = -e.h; e.model.tilt.rotation.z = -e.l;
    e.model.glow(W.night); e.model.hs.visible = (R.cam.position.x - e.x) * Math.sin(e.h) - (R.cam.position.z - e.z) * Math.cos(e.h) > 0;
  }
  if (G.join) { G.join.t -= dt; G.join.ring -= dt; if (G.join.ring <= 0 && G.overlay <= 0) { G.join.ring = 5; sfx('ring'); } const e = Net.peers.get(G.join.peer); if (G.join.t <= 0 || !e || !e.m || !e.m.g || e.m.k !== G.join.m.k || (G.M && G.M.key === G.join.m.k)) { if (G.join.t <= 0) Net.declined = G.join.m.k; G.join = null; } }
}

// ---- 09b-rooms.js ----
// ===== Rooms outside Claude: the same three calls (presence, onPeers, onConnection) over a WebSocket relay or peer-to-peer =====
// Used only by the self-hosted build, where config.js defines window.CP_NET. Everyone who opens the same link shares a room.
function roomCode() {
  let c = ''; try { c = new URLSearchParams(location.search).get('salon') || ''; } catch (e) { /* no URL */ }
  c = c.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16);
  if (!c) { const abc = 'abcdefghjkmnpqrstuvwxyz23456789'; for (let k = 0; k < 5; k++) c += abc[Math.floor(Math.random() * abc.length)]; try { history.replaceState(null, '', location.pathname + '?salon=' + c); } catch (e) { /* file:// */ } }
  return c;
}
function roomLink() { return location.origin + location.pathname + '?salon=' + Net.code; }
// a small relay server (server.js in the package): reliable everywhere, including phone networks
function relayRoom(url, code, onFail) {
  const S = { cb: null, conn: null, ws: null, last: null, known: new Set(), ok: false, dead: false };
  const open = () => {
    let ws; try { ws = new WebSocket(url + (url.indexOf('?') < 0 ? '?' : '&') + 'room=' + encodeURIComponent(code)); } catch (e) { if (!S.ok && onFail) onFail(); return; } S.ws = ws;
    // generous: the page can be busy compiling shaders while the socket opens, and a static host refuses the upgrade at once anyway
    // (checked in two steps so that an 'open' event queued behind a busy frame is handled before we give up)
    const t = setTimeout(() => setTimeout(() => { if (ws.readyState !== 1 && !S.ok) try { ws.close(); } catch (e) { /* closing */ } }, 2500), 15000);
    ws.onopen = () => { clearTimeout(t); S.ok = true; if (S.conn) S.conn(true); if (S.last) ws.send(JSON.stringify({ p: S.last })); };
    ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (!m) return;
      if (m.left) { S.known.delete(m.left); if (S.cb) S.cb({ left: [{ peer: m.left }], peers: [] }); } else if (m.id && m.p && typeof m.p === 'object') { S.known.add(m.id); if (S.cb) S.cb({ left: [], peers: [{ peer: m.id, isMe: false, kind: 'viewer', presence: m.p }] }); } };
    ws.onclose = () => { clearTimeout(t); if (S.dead) return; if (!S.ok) { S.dead = true; if (onFail) onFail(); return; }
      if (S.conn) S.conn(false); if (S.cb && S.known.size) S.cb({ left: [...S.known].map(id => ({ peer: id })), peers: [] }); S.known.clear(); setTimeout(open, 1200 + Math.random() * 1800); };
    ws.onerror = () => { try { ws.close(); } catch (e) { /* closing */ } };
  };
  open();
  return { kind: 'relay', presence(o) { S.last = o; if (S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify({ p: o })); }, onPeers(cb) { S.cb = cb; }, onConnection(cb) { S.conn = cb; } };
}
// peer-to-peer through PeerJS: no server of your own. The first rider in the room relays for the others; if he leaves, another takes over.
function p2pRoom(code) {
  const hostId = 'cassepipe-' + code + '-salon', S = { cb: null, conn: null, peer: null, host: false, links: new Map(), up: null, last: null, me: null, known: new Set(), busy: false };
  const opts = Object.assign({ debug: 0 }, (window.CP_NET && window.CP_NET.peer) || {});
  const emit = (peers, left) => { if (S.cb && ((peers && peers.length) || (left && left.length))) S.cb({ peers: peers || [], left: left || [] }); };
  function retry() {
    if (S.busy) return; S.busy = true; if (S.conn) S.conn(false);
    emit(null, [...S.known, ...S.links.keys()].map(id => ({ peer: id }))); S.known.clear(); S.links.clear(); S.up = null;
    try { if (S.peer) S.peer.destroy(); } catch (e) { /* already gone */ }
    setTimeout(() => { S.busy = false; start(true); }, 500 + Math.random() * 2400);
  }
  function join() {
    const c = S.peer.connect(hostId, { reliable: false, serialization: 'json' }); S.up = c; let opened = false;
    c.on('open', () => { opened = true; S.rx = Date.now(); if (S.conn) S.conn(true); if (S.last) c.send({ p: S.last }); });
    c.on('data', m => { S.rx = Date.now(); if (!m) return; if (m.left) { S.known.delete(m.left); emit(null, [{ peer: m.left }]); } else if (m.id && m.p && typeof m.p === 'object') { S.known.add(m.id); emit([{ peer: m.id, isMe: false, kind: 'viewer', presence: m.p }]); } });
    c.on('close', retry); c.on('error', retry); setTimeout(() => { if (!opened && S.up === c) retry(); }, 10000);
  }
  function start(asHost) {
    let peer; try { peer = asHost ? new Peer(hostId, opts) : new Peer(opts); } catch (e) { return; } S.peer = peer; S.host = asHost;
    peer.on('open', id => { S.me = id; if (asHost) { if (S.conn) S.conn(true); } else join(); });
    peer.on('error', e => { const t = e && e.type; if (asHost && t === 'unavailable-id') { try { peer.destroy(); } catch (x) { /* gone */ } start(false); } else if (t === 'peer-unavailable' || t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed' || t === 'webrtc') retry(); });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* destroyed */ } });
    if (asHost) peer.on('connection', c => {
      c.on('open', () => { c.rx = Date.now(); S.links.set(c.peer, c); if (S.last) c.send({ id: S.me, p: S.last }); for (const [oid, o] of S.links) if (oid !== c.peer && o.p) c.send({ id: oid, p: o.p }); });
      c.on('data', m => { c.rx = Date.now(); if (!m || !m.p || typeof m.p !== 'object') return; c.p = m.p; emit([{ peer: c.peer, isMe: false, kind: 'viewer', presence: m.p }]); for (const [oid, o] of S.links) if (oid !== c.peer && o.open) o.send({ id: c.peer, p: m.p }); });
      c.bye = () => { if (!S.links.has(c.peer)) return; S.links.delete(c.peer); emit(null, [{ peer: c.peer }]); for (const o of S.links.values()) if (o.open) o.send({ left: c.peer }); try { c.close(); } catch (e) { /* gone */ } }; c.on('close', c.bye); c.on('error', c.bye);
    });
  }
  setInterval(() => {
    const now = Date.now();
    if (S.host) { for (const c of [...S.links.values()]) { if (now - c.rx > 6500) c.bye(); else if (c.open) try { c.send({ k: 1 }); } catch (e) { /* closing */ } } }
    else if (S.up && S.up.open) { if (now - S.rx > 6500) retry(); else try { S.up.send({ k: 1 }); } catch (e) { /* closing */ } }
  }, 1500);
  window.addEventListener('pagehide', () => { try { if (S.peer) S.peer.destroy(); } catch (e) { /* gone */ } });
  start(true);
  return { kind: 'p2p', presence(o) { S.last = o; if (S.host) { for (const c of S.links.values()) if (c.open) c.send({ id: S.me, p: o }); } else if (S.up && S.up.open) S.up.send({ p: o }); }, onPeers(cb) { S.cb = cb; }, onConnection(cb) { S.conn = cb; } };
}
// self-hosted start-up: try the relay first when there is one, otherwise go peer-to-peer
function netStandalone() {
  const cfg = window.CP_NET || {}, code = Net.code = roomCode(), wire = room => { Net.room = room; Net.kind = room.kind; Net.status = 'on'; Net.conn = false; room.onPeers(ch => { try { netPeers(ch); } catch (e) { /* ignore malformed peers */ } }); room.onConnection(c => { Net.conn = !!c; uiNet(); }); netSend(); uiNet(); };
  const p2p = () => { if (typeof Peer === 'undefined' || cfg.mode === 'relay') { Net.status = 'solo'; uiNet(); return; } wire(p2pRoom(code)); };
  const same = location.protocol.indexOf('http') === 0 ? location.origin.replace(/^http/, 'ws') + '/relay' : '', url = cfg.relay || (cfg.mode === 'p2p' ? '' : same);
  if (url && typeof WebSocket !== 'undefined') wire(relayRoom(url, code, () => { for (const k of [...Net.peers.keys()]) netDrop(k); Net.room = null; p2p(); })); else p2p();
}

// ---- 10-ui.js ----
// ===== HUD, menus, input =====
const UI = { sel: store.get('char', 'anto'), hudT: 0, mapT: 0, mb: null, mg: null, zoom: 0.5, keys: { left: 0, right: 0, up: 0, down: 0 }, tSteer: 0, tThr: 0, tBrk: 0, touch: false, last: {}, tod: 0, pend: [], mini: null, gv: null };
const WHO = { police: { n: 'Police', c: '#4a93ff', i: 'P' }, lele: { n: 'Lélé', c: '#8ecae6', i: 'L' } };
const ARROWS = {
  S: '<path d="M12 21V4M5 11l7-7 7 7"/>', R: '<path d="M6 21v-8a4 4 0 014-4h9M14 4l5 5-5 5"/>', L: '<path d="M18 21v-8a4 4 0 00-4-4H5M10 4L5 9l5 5"/>', U: '<path d="M7 21V9a5 5 0 0110 0v6M13 11l4 4 4-4"/>'
};
function setT(id, s) { if (UI.last[id] !== s) { UI.last[id] = s; $(id).textContent = s; } }
function setH(id, hide) { const k = id + ':h'; if (UI.last[k] !== hide) { UI.last[k] = hide; $(id).hidden = hide; } }

function toast(who, text, dur) {
  const el = document.createElement('div'); el.className = 'toast'; const ch = CHARS[who], w = ch ? { n: ch.name, c: ch.col, i: ch.name[0] } : WHO[who];
  if (w) { el.style.setProperty('--c', w.c); el.innerHTML = '<em>' + esc(w.i) + '</em><b>' + esc(w.n) + '</b><span></span>'; }
  else el.innerHTML = '<span></span>';
  el.lastChild.textContent = text;
  const box = $('toasts'); box.appendChild(el); while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 450); }, dur || 5600);
  if (ch) sfx('ding');
}
function uiFlash() { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = '0.9'; requestAnimationFrame(() => { f.style.transition = 'opacity .5s'; f.style.opacity = '0'; }); }
function openScreen(id) { for (const s of ['missions', 'pause', 'say', 'bigmap', 'result', 'call', 'garage', 'story']) $(s).hidden = s !== id; G.overlay = 1; }
function closeAll() { for (const s of ['missions', 'pause', 'say', 'bigmap', 'result', 'garage', 'story']) $(s).hidden = true; if (R.dbg && R.dbg.gar) { R.dbg = null; W.head.intensity = (60 + W.night * 120) * (W.headK || 1); } if (G.state !== 'ride') $('lobby').hidden = false; else $('hud').hidden = false; if ($('call').hidden && !UI.mini) G.overlay = 0; }

function uiLobby() {
  const box = $('chars'); box.innerHTML = '';
  for (const id of CHAR_IDS) {
    const c = CHARS[id], b = document.createElement('button'); b.type = 'button'; b.className = 'char'; b.id = 'char-' + id; b.style.setProperty('--c', c.col); b.setAttribute('aria-pressed', String(UI.sel === id)); b.dataset.c = id;
    b.innerHTML = `<span class="ch-n">${c.name.toUpperCase()}</span><span class="ch-b">${c.bike}</span><span class="ch-r">${esc(c.role)}</span><span class="ch-s"><span style="--v:${c.stats[0]}">Puissance</span><span style="--v:${c.stats[1]}">Agilité</span><span style="--v:${c.stats[2]}">Autonomie</span></span><span class="ch-t" hidden></span>`;
    b.addEventListener('click', () => { UI.sel = id; store.set('char', id); for (const o of box.children) o.setAttribute('aria-pressed', String(o.dataset.c === id)); $('selR').textContent = c.name + ' · ' + c.role; });
    box.appendChild(b);
  }
  $('howto').textContent = (UI.touch ? 'Pouce gauche : guidon. Pouce droit : gaz et frein. Mieux à l’horizontale.' : 'Flèches ou ZQSD pour rouler, Espace pour freiner.') + ' Ta progression est gardée sur cet appareil.';
  if (!CHARS[UI.sel] || CHARS[UI.sel].npc) UI.sel = 'anto'; $('selR').textContent = CHARS[UI.sel].name + ' · ' + CHARS[UI.sel].role; uiCareer();
}
function uiCareer() {
  const lv = level(), nx = LEVELS[lv + 1], ch = SAVE.chap, n = Object.keys(SAVE.done).length;
  $('lcT').textContent = 'Chapitre ' + (ch + 1) + ' · ' + CHAPTERS[ch].t; $('lcS').textContent = 'Niveau ' + (lv + 1) + ' · ' + LEVELS[lv][1] + ' · ' + G.money + ' € · ' + n + ' casse-pipe' + (n > 1 ? 's' : '') + ' réussi' + (n > 1 ? 's' : '') + ' · ' + Object.keys(SAVE.spots || {}).length + '/' + SPOTS.length + ' lieux insolites';
  $('lcB').style.width = (nx ? clamp((SAVE.xp - LEVELS[lv][0]) / (nx[0] - LEVELS[lv][0]), 0, 1) * 100 : 100) + '%';
}
function uiNet() {
  const list = [...Net.peers.values()].filter(e => e.game && e.peer.indexOf('bot:') !== 0);
  const cls = Net.status === 'on'; if (UI.last.nd !== cls) { UI.last.nd = cls; $('netDot').classList.toggle('on', cls); }
  const own = !!Net.code; setH('netShare', !own || Net.status !== 'on');
  setT('netTxt', own && Net.status === 'on' ? 'Salon « ' + Net.code + ' »' + (Net.conn ? '' : ' · connexion…') + ' · ' + (list.length ? list.length + ' autre' + (list.length > 1 ? 's' : '') + ' pilote' + (list.length > 1 ? 's' : '') + ' : ' + list.map(e => e.c ? CHARS[e.c].name : '…').join(', ') : 'envoie le lien à tes potes, ils arrivent directement ici') : own ? 'Multijoueur indisponible sur cet hébergement : partie solo.' : Net.status === 'wait' ? 'Recherche des autres pilotes…' : Net.status === 'solo' ? 'Mode solo. Le multijoueur s’active pour les personnes invitées sur cette page et connectées à Claude.'
    : !list.length ? 'Multijoueur prêt. Personne d’autre sur la page pour l’instant.' : 'Sur la page : ' + list.map(e => e.c ? CHARS[e.c].name + ' roule' : 'un pilote choisit sa moto').join(' · '));
  const key = list.map(e => e.c + e.st).join();
  if (UI.last.nk !== key) { UI.last.nk = key; for (const b of $('chars').children) { const t = b.querySelector('.ch-t'), by = list.some(e => e.c === b.dataset.c && e.st === 'ride'); t.hidden = !by; t.textContent = by ? 'Déjà en selle sur la page. Tu peux la prendre aussi.' : ''; } }
  setH('bSay', !mates().length);
}

function msCard(m, multi) {
  const c = who(m.from), d = document.createElement('div'), done = SAVE.done[m.id], meta = metaOf(m.id) || [0, 0, 0];
  d.className = 'card ms' + (done ? ' done' : ''); d.style.setProperty('--c', c.col);
  const rew = m.pay ? 'Cagnotte ' + m.pay + ' €' : (done && meta[1] ? Math.round(m.reward * 0.5) : m.reward) + ' €', go = done ? 'Rejouer' : 'Lancer';
  d.innerHTML = `<h3>${esc(m.title)}</h3><p><b>${esc(c.name)}</b> : ${esc(m.brief)}</p><div class="tags">${m.tags.map(t => '<span>' + esc(t) + '</span>').join('')}<span class="eur">${rew}</span></div><div class="acts">${`<button class="go alt" type="button" data-m="${m.id}">M’y guider</button>`}</div>`;
  return d;
}
function uiMissions() {
  const box = $('mlist'); box.innerHTML = ''; const multi = mates().length > 0, ch = SAVE.chap, C = CHAPTERS[ch], sd = storyDone(ch), lv = level();
  $('mH').textContent = 'Chapitre ' + (ch + 1) + ' · ' + C.t;
  $('mSub').textContent = (G.M ? 'En lancer un autre abandonne le casse-pipe en cours. ' : '') + (SAVE.fin ? 'Saison 1 terminée : tout reste rejouable.' : ch === CHAPTERS.length - 1 ? 'Dernière ligne droite : la cagnotte du voyage, puis le grand départ.' : 'Histoire : ' + Math.min(sd[0], C.need) + '/' + C.need + ' pour ouvrir le chapitre suivant.') + ' Niveau ' + (lv + 1) + ' · ' + LEVELS[lv][1] + '. Chaque casse-pipe se lance dans son halo de lumière, en ville : ce carnet règle juste le GPS.';
  const sec = t => { const h = document.createElement('div'); h.className = 'sec'; h.textContent = t; box.appendChild(h); }, live = new Set();
  for (const e of Net.peers.values()) {
    const def = e.m && e.m.g && e.c && e.st === 'ride' ? missionDef(e.m.i) : null; if (!def || (G.M && G.M.key === e.m.k) || Net.seen.has(e.m.k) || live.has(def.id)) continue; live.add(def.id);
    const c = CHARS[e.c], d = document.createElement('div'); d.className = 'card ms'; d.style.setProperty('--c', c.col);
    d.innerHTML = `<h3>${esc(def.title)}</h3><p><b>${c.name}</b> est dessus en ce moment. Tu peux le rejoindre en route.</p><div class="tags"><span>En cours</span><span class="eur">${def.reward} €</span></div><div class="acts"><button class="go" type="button" data-j="${esc(e.peer)}">Rejoindre</button></div>`;
    box.appendChild(d);
  }
  const ok = m => CAREER[m.id] && !live.has(m.id), todo = MISSIONS.filter(m => ok(m) && CAREER[m.id][1] && CAREER[m.id][0] === ch && !SAVE.done[m.id]);
  const jobs = MISSIONS.filter(m => ok(m) && !CAREER[m.id][1] && CAREER[m.id][0] <= ch), old = MISSIONS.filter(m => ok(m) && CAREER[m.id][1] && CAREER[m.id][0] <= ch && todo.indexOf(m) < 0);
  if (todo.length) { sec('L’histoire'); todo.forEach(m => box.appendChild(msCard(m, multi))); }
  if (SAVE.gens) { sec('Surprises du moment'); SAVE.gens.forEach(sd => box.appendChild(msCard(genDef(sd), multi))); }
  if (jobs.length) { sec('Petits boulots · pour la cagnotte'); jobs.forEach(m => box.appendChild(msCard(m, multi))); }
  if (old.length) { sec('Déjà vécu · à rejouer'); old.forEach(m => box.appendChild(msCard(m, multi))); }
  if (ch < CHAPTERS.length - 1) { sec('Ensuite'); const d = document.createElement('div'); d.className = 'card ms lock'; d.innerHTML = `<h3>Chapitre ${ch + 2} · ${esc(CHAPTERS[ch + 1].t)}</h3><p>Encore ${Math.max(0, C.need - sd[0])} casse-pipe${C.need - sd[0] > 1 ? 's' : ''} de l’histoire pour l’ouvrir.</p>`; box.appendChild(d); }
  openScreen('missions');
}
function uiStory(k, t, x, b) { $('stK').textContent = k; $('stT').textContent = t; $('stX').textContent = x; $('stB').textContent = b || 'Continuer'; openScreen('story'); }
function uiQuiz() {
  const m = UI.mini, q = m.D.q[m.k], w = who(m.D.who); $('quizC').style.setProperty('--c', w.col); $('quizW').textContent = w.name + ' · ' + (m.k + 1) + '/' + m.D.q.length; $('quizL').textContent = q[0]; $('quizR').textContent = ''; $('quizR').className = 'sub';
  const box = $('quizA'); box.innerHTML = ''; q[1].forEach((a, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.textContent = a[0]; b.addEventListener('click', () => quizAnswer(i)); box.appendChild(b); });
  for (const s of ['missions', 'pause', 'say', 'bigmap', 'result', 'garage', 'story']) $(s).hidden = true; $('quiz').hidden = false; G.overlay = 1;
}
function uiQte() {
  const m = UI.mini; $('qteW').textContent = m.D.title + ' · ' + (m.k + 1) + '/' + m.D.steps.length; $('qteL').textContent = m.D.steps[m.k]; $('qteR').textContent = 'Appuie quand le trait blanc passe dans le vert.'; $('qteR').className = 'sub';
  $('qteZ').style.left = ((m.z - m.w / 2) * 100) + '%'; $('qteZ').style.width = (m.w * 100) + '%';
  for (const s of ['missions', 'pause', 'say', 'bigmap', 'result', 'garage', 'story']) $(s).hidden = true; $('qte').hidden = false; G.overlay = 1;
}
function uiGarage() {
  const id = G.state === 'ride' ? G.ch.id : UI.sel, c = cust(id), b = CHARS[id], box = $('glist'), hex = v => '#' + ('000000' + v.toString(16)).slice(-6); box.innerHTML = '';
  $('gSub').textContent = b.name + ' · ' + b.bike + ' · ' + G.money + ' € en poche · niveau ' + (level() + 1);
  const sec = t => { const h = document.createElement('div'); h.className = 'sec'; h.textContent = t; box.appendChild(h); };
  const sw = (list, own, cur, helmet) => { const w = document.createElement('div'); w.className = 'sw'; list.forEach((it, k) => { const bt = document.createElement('button'), has = own.indexOf(k) >= 0; bt.type = 'button'; bt.style.setProperty('--c', hex(it[1] == null ? (helmet ? b.helmet : b.body) : it[1])); bt.setAttribute('aria-pressed', String(cur === k)); bt.setAttribute('aria-label', it[0]); bt.innerHTML = '<small>' + (has ? (cur === k ? 'montée' : '') : !helmet && k === PAINTS.length - 1 ? 'fin' : it[2] + ' €') + '</small>'; bt.addEventListener('click', () => { buyPaint(id, k, helmet); uiGarage(); }); w.appendChild(bt); }); box.appendChild(w); };
  sec('Peinture · ' + PAINTS[c.p][0]); sw(PAINTS, c.pp, c.p, false); sec('Casque · ' + HELMETS[c.h][0]); sw(HELMETS, c.hh, c.h, true); sec('Équipement et préparation');
  for (const p of PARTS) {
    const have = c.own[p.id] | 0, max = p.cost.length, d = document.createElement('div'), full = have >= max, lab = full ? (max === 1 ? (c.on[p.id] ? 'Démonter' : 'Remonter') : 'Au maximum') : level() < p.lvl[have] ? 'Niveau ' + (p.lvl[have] + 1) : p.cost[have] + ' €';
    d.className = 'card part'; d.innerHTML = `<b>${esc(p.t)}${max > 1 ? ' · ' + have + '/' + max : have ? (c.on[p.id] ? ' · monté' : ' · démonté') : ''}</b><p>${esc(p.d)}</p><button class="go${full ? ' alt' : ''}" type="button">${lab}</button>`;
    d.querySelector('button').addEventListener('click', () => { buyPart(id, p.id); uiGarage(); }); box.appendChild(d);
  }
  const ride = G.state === 'ride', port = R.aspect < 1, bh = ride ? P.h : 0.5 - Math.PI, a = bh + 2.5, rd = port ? 5.6 : 4.5, cx = Math.sin(a) * rd, cz = -Math.cos(a) * rd, l = Math.hypot(cx, cz), s = port ? 0 : 1.9;
  R.dbg = { gar: 1, c: id, x: cx, y: 1.5, z: cz, tx: cz / l * s, tz: -cx / l * s, ty: port ? -1.0 : 0.75 }; if (!ride) { R.dbg.px = LB.x; R.dbg.pz = LB.z; R.dbg.ph = bh; $('lobby').hidden = true; } else $('hud').hidden = true;
  openScreen('garage');
}
function uiResult(ok, title, sub, lines) {
  $('resK').textContent = ok ? 'Casse-pipe validé' : 'Casse-pipe raté'; $('resK').classList.toggle('ko', !ok); $('resT').textContent = title; $('resS').textContent = sub || '';
  $('resL').innerHTML = lines.map(l => '<div><span>' + esc(l[0]) + '</span><b class="num">' + esc(l[1]) + '</b></div>').join('');
  $('call').hidden = true; openScreen('result');
}
function uiCall(D, c) {
  const q = D.q[c.k]; $('phone').style.setProperty('--c', G.ch.col); $('callW').textContent = D.who; $('callL').textContent = q[0]; $('callA').textContent = q[1];
  for (const s of ['missions', 'pause', 'say', 'bigmap', 'result']) $(s).hidden = true; $('call').hidden = false; G.overlay = 1; UI.callMax = c.qt;
}
function uiCallClose() { $('call').hidden = true; G.overlay = 0; }
function uiPause() {
  $('pInv').hidden = !Net.code; $('pAb').hidden = !G.M; $('pSnd').textContent = SND.on ? 'Activé' : 'Coupé'; $('pSt').textContent = SAVE.steer === 'btn' ? 'Gauche / droite' : 'Glisser'; $('pAs').textContent = SAVE.assist ? 'Activée' : 'Coupée'; $('pBot').textContent = BOTS.some(b => b.mode === 'pote') ? 'En selle' : 'Coupé'; $('pTod').textContent = TODNAME[G.todFree] + (G.M ? ' (après la mission)' : ''); $('pQ').textContent = { auto: 'Auto', low: 'Basse', high: 'Haute' }[R.q];
  $('pInfo').textContent = (UI.touch ? (SAVE.steer === 'btn' ? 'Guidon : appuie à gauche ou à droite de la zone du pouce gauche.' : 'Guidon : pose le pouce gauche et glisse.') + ' Gaz : pouce droit, plus haut = plus fort. Bouton R : marche arrière. Avec l’aide au virage, la moto ralentit seule quand tu braques fort.' : 'Flèches ou ZQSD · Espace frein · R marche arrière · Entrée lancer dans un halo · H klaxon · V vue · M carte · E casse-pipes.') + ' Missions validées : ' + G.done + '.';
  openScreen('pause');
}
function uiSay() {
  const gt = $('gotos'); gt.innerHTML = '';
  for (const e of mates()) { const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.textContent = 'Rejoindre ' + CHARS[e.c].name + ' sur la route'; b.addEventListener('click', () => { goNear(e); closeAll(); }); gt.appendChild(b); }
  const box = $('says'); if (!box.children.length) SAYS.forEach((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.textContent = t; b.addEventListener('click', () => { netSay(i); toast(G.ch.id, t, 2500); closeAll(); }); box.appendChild(b); });
  openScreen('say');
}

// ---------- map ----------
function mapBase() {
  const s = 0.25, x0 = CX0 - 260, z0 = CZ0 - 40, w = Math.ceil((CX1 + 60 - x0) * s), h = Math.ceil((HP + 60 - z0) * s), c = mkC(w, h), g = c.getContext('2d');
  UI.mb = { c, s, x0, z0, w, h };
  const px = x => (x - x0) * s, pz = z => (z - z0) * s, R4 = (a, b, c2, d) => g.fillRect(px(a), pz(b), (c2 - a) * s, (d - b) * s);
  g.fillStyle = '#0c1017'; g.fillRect(0, 0, w, h); g.fillStyle = '#394252'; R4(CX0, CZ0, CX1, CZ1);
  g.fillStyle = '#4c5769'; for (const i of VB) R4(X[i] - XW[i], CZ0, X[i] + XW[i], CZ1); for (const j of HB) R4(CX0, Z[j] - ZW[j], CX1, Z[j] + ZW[j]);
  g.fillStyle = '#5d697d'; R4(CX0, CZ0, CX1, Z[0] + ZW[0]); R4(CX0, Z[NZ - 1] - ZW[NZ - 1], CX1, CZ1); R4(CX0, CZ0, X[0] + XW[0], CZ1); R4(X[NX - 1] - XW[NX - 1], CZ0, CX1, CZ1);
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const cl = CELL[i + ',' + j], t = cl ? cl.t : 'bld'; g.fillStyle = t === 'water' ? '#17486f' : t === 'park' ? '#1c4a2c' : t === 'plaza' ? '#262e3b' : t === 'site' ? '#3d3520' : '#141922';
    R4(X[i] + XW[i], Z[j] + ZW[j], X[i + 1] - XW[i + 1], Z[j + 1] - ZW[j + 1]);
  }
  g.fillStyle = '#17486f'; R4(CX0, RIV0, CX1, RIV1); g.fillStyle = '#394252'; for (const i of BRIDGES) R4(X[i] - XW[i], RIV0, X[i] + XW[i], RIV1);
  g.strokeStyle = '#5d697d'; g.lineWidth = 27 * s; g.lineJoin = 'round'; g.beginPath(); for (let z = HZ0; z <= HP; z += 20) { if (z === HZ0) g.moveTo(px(hcx(z)), pz(z)); else g.lineTo(px(hcx(z)), pz(z)); } g.stroke();
  g.fillStyle = '#394252'; R4(X[IH] - RB, HM - RB, X[IH] + RB, HM + RB); R4(LX0, HM - 70, LX1, HM + 70); R4(X[IH] - 30, HP - 70, X[IH] + 30, HP);
  g.fillStyle = '#c9a44a'; for (const k in LM) { const q = cellC(LM[k][0], LM[k][1]); g.fillRect(px(q.x) - 2.5, pz(q.z) - 2.5, 5, 5); }
}
function drawMapLayer(g, lw) {
  if (G.route) { g.strokeStyle = '#ffb23f'; g.lineWidth = lw * 2.2; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); G.route.pts.forEach((p, k) => k ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z)); g.stroke(); }
  const dot = (x, z, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, z, r, 0, TAU); g.fill(); };
  for (const k of STATIONS) dot(PLACES[k].x, PLACES[k].z, lw * 1.5, '#58d68d');
  for (const r of RADARS) { g.fillStyle = '#ffb23f'; g.fillRect(r.x - lw * 1.3, r.z - lw * 1.3, lw * 2.6, lw * 2.6); g.fillStyle = '#0c1017'; g.fillRect(r.x - lw * 0.5, r.z - lw * 0.5, lw, lw); }
  for (const c of TR.cps) if (c.on && c.seen) dot(c.x, c.z, lw * 2.4, '#4a93ff');
  for (const c of TR.cars) if (c.pol && c.mode !== 'off' && (TR.chase && TR.chase.car === c || Math.hypot(c.rx - P.x, c.rz - P.z) < 150)) dot(c.rx, c.rz, lw * 2, (Math.floor(W.t * 4) % 2) ? '#4a93ff' : '#ff4438');
  if (G.M && G.M.rev && !G.M.steps[G.M.step].chase) { const t = G.M.tgt || PLACES[G.M.steps[G.M.step].to]; dot(t.x, t.z, lw * 3.4, '#ffb23f'); dot(t.x, t.z, lw * 1.6, '#0c1017'); if (G.M.items) for (const it of G.M.items) if (!it.done) dot(it.x, it.z, lw * 1.8, '#ff5fa2'); }
  else if (!G.M) for (const z of ZN.list) { if (z.kind === 'spot') dot(z.x, z.z, lw * 1.3, '#c77dff'); else { dot(z.x, z.z, lw * 2.9, '#0c1017'); dot(z.x, z.z, lw * 2.2, z.col); } }
  for (const e of Net.peers.values()) if (e.c && e.st === 'ride') { dot(e.x, e.z, lw * 2.6, '#0c1017'); dot(e.x, e.z, lw * 2, CHARS[e.c].col); }
}
function drawMini() {
  const g = UI.mg, S = 224, mb = UI.mb, zt = lerp(0.62, 0.34, clamp(Math.abs(P.v) / 36, 0, 1)); UI.zoom = lerp(UI.zoom, zt, 0.1); const z = UI.zoom;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0c1017'; g.fillRect(0, 0, S, S);
  g.translate(S / 2, S * 0.62); g.rotate(-P.h); g.scale(z, z); g.translate(-P.x, -P.z);
  g.drawImage(mb.c, mb.x0, mb.z0, mb.w / mb.s, mb.h / mb.s); drawMapLayer(g, 2.6 / z);
  g.setTransform(1, 0, 0, 1, S / 2, S * 0.62); g.fillStyle = G.ch ? G.ch.col : '#fff'; g.strokeStyle = '#0c1017'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.stroke(); g.fill();
}
function uiBigMap() {
  const cv = $('bigC'), mb = UI.mb, dpr = Math.min(2, window.devicePixelRatio || 1), aw = window.innerWidth - 24, ah = window.innerHeight - 110, k = Math.min(aw / mb.w, ah / mb.h);
  cv.width = Math.round(mb.w * k * dpr); cv.height = Math.round(mb.h * k * dpr); cv.style.width = Math.round(mb.w * k) + 'px'; cv.style.height = Math.round(mb.h * k) + 'px';
  const g = cv.getContext('2d'), sc = k * dpr * mb.s; g.setTransform(sc, 0, 0, sc, -mb.x0 * sc, -mb.z0 * sc); const u = dpr / sc; g.drawImage(mb.c, mb.x0, mb.z0, mb.w / mb.s, mb.h / mb.s); drawMapLayer(g, 2.2 * u);
  g.fillStyle = G.ch.col; g.strokeStyle = '#fff'; g.lineWidth = 2 * u; g.beginPath(); g.arc(P.x, P.z, 6 * u, 0, TAU); g.fill(); g.stroke();
  g.font = '700 ' + (12 * u) + 'px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#eef1f7'; g.strokeStyle = '#0c1017'; g.lineWidth = 3 * u;
  const lab = (t, x, z) => { g.strokeText(t, x, z); g.fillText(t, x, z); };
  lab('QG', PLACES.qg.x, PLACES.qg.z - 9 * u); lab('Massy', LX0 + 40, HM - 80 - 4 * u); lab('Péage', X[IH] + 26 * u, HP - 10); lab('A6', hcx(HZ0 + 750) + 16 * u, HZ0 + 750); lab('Tour Eiffel', W.eiffel.x, W.eiffel.z + 60 + 8 * u);
  g.font = '600 ' + (9.5 * u) + 'px Arial, Helvetica, sans-serif'; g.fillStyle = '#aab3c4'; g.lineWidth = 2.5 * u;
  for (const k of ['opera', 'chatelet', 'republique', 'oberkampf', 'bastille', 'nation', 'pigalle', 'montmartre', 'etoile', 'trocadero', 'invalides', 'montparnasse', 'denfert', 'italie', 'bercy', 'belleville', 'batignolles', 'javel', 'alesia', 'stmichel']) { const t = PLACES[k]; lab(t.name, t.x, t.z - 6 * u); }
  g.fillStyle = '#d9b3ff'; for (const sp of SPOTS) if (SAVE.spots && SAVE.spots[sp.id]) lab(sp.t, sp.pos.x, sp.pos.z + 12 * u);
  if (!G.M) { g.fillStyle = '#ffe2a8'; for (const z of ZN.list) if (z.kind === 'story') lab(z.def.title, z.x, z.z + 14 * u); }
  g.font = '700 ' + (12 * u) + 'px Arial, Helvetica, sans-serif'; g.fillStyle = '#ffd08a'; g.lineWidth = 3 * u;
  if (G.M && G.M.rev && !G.M.steps[G.M.step].chase) { const st = G.M.steps[G.M.step], t = PLACES[st.to]; if (t.key !== 'qg') lab(st.name || t.name, t.x, t.z - 9 * u); }
  openScreen('bigmap');
}

// ---------- HUD ----------
function hudTick(dt) {
  if (UI.mini && UI.mini.kind === 'qte') qteTick(dt);
  UI.mapT -= dt; if (UI.mapT <= 0) { UI.mapT = 0.066; drawMini(); }
  UI.hudT -= dt; if (UI.hudT > 0) return; UI.hudT = 0.1;
  const kmh = Math.round(Math.abs(P.v) * 3.6), rd = roadAt(P.x, P.z), lim = rd.limit, M = G.M;
  setT('spV', String(kmh)); const over = kmh > lim + 5; if (UI.last.over !== over) { UI.last.over = over; $('spV').classList.toggle('over', over); }
  setT('lim', String(lim)); const fw = Math.round(P.fuel * 100); if (UI.last.fw !== fw) { UI.last.fw = fw; $('fuelB').style.width = fw + '%'; $('fuel').classList.toggle('low', fw < 15); }
  setT('cEur', String(G.money)); setT('cPts', String(G.pts));
  if (M) {
    const st = M.steps[M.step], tg = PLACES[st.to], d = Math.hypot(P.x - tg.x, P.z - tg.z);
    setT('objK', M.def.title); setT('objG', M.grp ? 'Groupe' : (M.step + 1) + '/' + M.steps.length); setT('objS', st.text); setH('objD', !!st.chase); setH('objB', true);
    if (!M.rev) { setT('objM', M.hot || 'Cherche'); setT('objP', d < 130 ? 'tout près' : d < 320 ? 'dans le quartier' : d < 700 ? 'encore loin' : 'très loin'); }
    else { setT('objM', G.route ? fmtDist(G.route.len) : fmtDist(d)); setT('objP', (M.tgt && M.tgt.name) || st.name || tg.name); }
    const inz = !st.pass && !st.chase && !!st.hold && d < tg.r; setH('hold', !inz || !!M.mini);
    if (inz) { $('holdR').style.setProperty('--p', String(clamp(M.hold / st.hold, 0, 1))); setT('holdT', Math.abs(P.v) < 1.3 ? (st.holdText || 'Ne bouge plus…') : 'Arrête-toi ici'); }
    setH('timer', !M.limit); if (M.limit) { const rem = M.limit - (W.t - M.stepT); setT('timer', fmtTime(rem)); const hot = rem < 20; if (UI.last.hot !== hot) { UI.last.hot = hot; $('timer').classList.toggle('hot', hot); } }
    let gt = '', gv = 0, gh = false;
    if (st.pax) { gt = st.pax.who + ' · secousses'; gv = M.g; gh = M.g > 0.6; }
    else if (st.fragile) { const left = st.fragile - M.hits + 1; gt = (st.fragName || 'Colis') + ' · encore ' + left + ' contact' + (left > 1 ? 's' : '') + ' permis'; gv = M.hits / (st.fragile + 1); gh = left <= 1; }
    else if (st.maxv) { gt = 'Pas plus de ' + Math.round(st.maxv * 3.6 / 10) * 10 + ' km/h'; gv = clamp(Math.abs(P.v) / (st.maxv + 0.9), 0, 1); gh = M.overT > 0; }
    const g2 = gauge2(st, M, d); if (g2) { gt = g2[0]; gv = g2[1]; gh = g2[2]; }
    setH('gauge', !gt); if (gt) { setT('gaugeT', gt); const w = Math.round(clamp(gv, 0, 1) * 100); if (UI.last.gw !== w) { UI.last.gw = w; $('gaugeB').style.width = w + '%'; } if (UI.last.gh !== gh) { UI.last.gh = gh; $('gauge').classList.toggle('hot', gh); } }
  } else {
    setT('objK', G.way ? 'GPS' : 'Balade'); setT('objG', ''); setT('objS', G.way ? G.way.name : (rd.name || 'Paris est à vous.')); setH('objD', !G.way); if (G.way) { setT('objM', G.route ? fmtDist(G.route.len) : ''); setT('objP', 'jusqu’au halo'); } setH('objB', false); setT('objB', G.way ? 'GPS : casse-pipe suivant' : 'GPS : casse-pipe le plus proche'); setH('hold', true); setH('timer', true); setH('gauge', true);
  }
  const gp = G.gps; setH('gps', !gp);
  if (gp) { if (UI.last.ga !== gp.a) { UI.last.ga = gp.a; $('gpsA').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#ffb23f" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' + ARROWS[gp.a] + '</svg>'; } setT('gpsD', gp.a === 'U' ? '' : fmtDist(gp.d)); setT('gpsN', gp.n); }
  setH('radar', !TR.warn); if (TR.warn) setT('radarD', Math.round(TR.warnD / 10) * 10 + ' m · ' + TR.warn.lim);
  setH('alert', !TR.chase); if (TR.chase) setT('alert', 'Police · ' + Math.round(TR.chase.d / 5) * 5 + ' m · gare-toi ou sème-les');
  const c = G.call; setH('callChip', !(c && c.stage === 0));
  if (c && c.stage === 0) { setT('callChipT', CALLS[G.ch.id].chip + ' ' + Math.ceil(c.t) + ' s : arrête-toi pour répondre'); $('callChipB').style.width = (c.t / 32 * 100) + '%'; }
  else if (c) $('callB').style.width = clamp(c.qt / (UI.callMax || 9), 0, 1) * 100 + '%';
  const of = !ZN.near && G.offer ? G.offer : null, zn = ZN.near || (of ? { id: 'of' + of.def.id, kind: 'call', col: '#ff7ad9', def: of.def } : null), zk = zn ? zn.id + (mates().length ? 'g' : 's') : ''; setH('act', !zn || G.overlay > 0 || !!G.join);
  if (zn && UI.last.act !== zk) { UI.last.act = zk; const grp = mates().length > 0, w = who(zn.def.from); $('act').style.setProperty('--c', zn.col); $('actK').textContent = (zn.kind === 'story' ? 'Histoire' : zn.kind === 'job' ? 'Petit boulot' : zn.kind === 'gen' ? 'Surprise' : zn.kind === 'call' ? 'Appel' : 'Déjà fait · prime réduite') + ' · ' + w.name + ' · ' + (zn.def.pay ? 'cagnotte ' + zn.def.pay + ' €' : (zn.kind === 'again' ? Math.round(zn.def.reward * 0.5) : zn.def.reward) + ' €'); $('actT').textContent = zn.def.title; $('actS').textContent = zn.def.brief; $('actB').textContent = zn.kind === 'call' ? 'J’arrive' : grp ? 'En groupe' : 'Démarrer'; $('actG').hidden = !(grp || zn.kind === 'call'); $('actG').textContent = zn.kind === 'call' ? 'Pas maintenant' : 'Solo'; }
  const rv = !!P.rev; if (UI.last.rv !== rv) { UI.last.rv = rv; $('bRev').classList.toggle('on', rv); }
  const j = G.join; setH('join', !j || G.overlay > 0); if (j) { $('join').style.setProperty('--c', CHARS[j.c].col); setT('joinW', CHARS[j.c].name + ' lance un casse-pipe en groupe'); setT('joinT', j.def.title); }
  let ph = '';
  for (const e of Net.peers.values()) if (e.c && e.st === 'ride') { const dx = e.x - P.x, dz = e.z - P.z, a = Math.round((Math.atan2(dx, -dz) - P.h) * 180 / Math.PI / 15) * 15; ph += '<div class="pc" style="--c:' + CHARS[e.c].col + '"><svg viewBox="0 0 24 24" style="transform:rotate(' + a + 'deg)"><path d="M12 20V5M6 11l6-6 6 6"/></svg>' + CHARS[e.c].name + ' <small>' + fmtDist(Math.hypot(dx, dz)) + (e.m && G.M && e.m.k === G.M.key ? ' · avec toi' : '') + '</small></div>'; }
  if (UI.last.ph !== ph) { UI.last.ph = ph; $('peers').innerHTML = ph; }
  if (G.view === 0 && G.ch) drawTFT(G.ch, kmh, P.v < -0.2 || P.rev ? 'R' : kmh < 1 && P.thr < 0.05 ? 'N' : String(P.gear), P.rpm, P.fuel, lim);
  const vg = P.crashT > 0 ? Math.min(1, P.crashT) : 0; if (UI.last.vg !== vg) { UI.last.vg = vg; $('vig').style.opacity = String(vg); }
}

// ---------- input ----------
function inputInit() {
  UI.touch = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window; document.body.classList.toggle('touch', UI.touch);
  const pad = (el, down, move, up) => {
    let id = null;
    el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { el.setPointerCapture(id); } catch (x) { /* older browsers */ } down(e); e.preventDefault(); });
    el.addEventListener('pointermove', e => { if (e.pointerId === id) { move(e); e.preventDefault(); } });
    const end = e => { if (e.pointerId !== id) return; id = null; up(e); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
  };
  let sx0 = 0; const st = $('steer'), hint = $('steerHint');
  const side = e => { const r = st.getBoundingClientRect(); UI.tSteer = e.clientX < r.left + r.width / 2 ? -0.88 : 0.88; };
  pad(st, e => { if (SAVE.steer === 'btn') return side(e); sx0 = e.clientX; UI.tSteer = 0; const r = st.getBoundingClientRect(); hint.style.left = clamp(e.clientX - r.left - 66, 8, r.width - 140) + 'px'; hint.style.bottom = clamp(r.bottom - e.clientY - 27, 8, r.height - 60) + 'px'; },
    e => { if (SAVE.steer === 'btn') return side(e); const raw = clamp((e.clientX - sx0) / 46, -1, 1); UI.tSteer = Math.sign(raw) * Math.pow(Math.abs(raw), 1.15); }, () => { UI.tSteer = 0; });
  const gas = $('gas'), gset = e => { const r = gas.getBoundingClientRect(); UI.tThr = clamp(0.42 + 0.75 * (1 - (e.clientY - r.top) / r.height), 0.42, 1); };
  pad(gas, gset, gset, () => { UI.tThr = 0; });
  pad($('brk'), () => { UI.tBrk = 1; $('brk').classList.add('on'); }, () => { }, () => { UI.tBrk = 0; $('brk').classList.remove('on'); });
  document.addEventListener('touchmove', e => { if (!e.target.closest || !e.target.closest('.screen')) e.preventDefault(); }, { passive: false });
  document.addEventListener('pointerdown', () => { if (SND.ctx && SND.ctx.state === 'suspended') SND.ctx.resume().catch(() => { }); });
  document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault()); document.addEventListener('contextmenu', e => e.preventDefault());
  const KM = { ArrowLeft: 'left', KeyA: 'left', KeyQ: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', KeyZ: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'down' };
  addEventListener('keydown', e => {
    if (KM[e.code]) { UI.keys[KM[e.code]] = 1; e.preventDefault(); return; }
    if (UI.mini && UI.mini.kind === 'qte' && (e.code === 'Space' || e.code === 'Enter')) { if (!e.repeat) qteHit(); e.preventDefault(); return; }
    if (e.repeat || G.state !== 'ride' || !$('call').hidden || UI.mini) return;
    if (e.code === 'KeyH') horn(); else if (e.code === 'KeyR') revToggle(); else if (e.code === 'Enter' && !G.overlay && (ZN.near || G.offer)) { if (ZN.near) zoneGo(mates().length > 0); else offerGo(true); } else if (e.code === 'KeyV') G.view ^= 1; else if (e.code === 'KeyM') { if ($('bigmap').hidden) uiBigMap(); else closeAll(); }
    else if (e.code === 'KeyE') { if ($('missions').hidden) uiMissions(); else closeAll(); } else if (e.code === 'Escape') { if (G.overlay && $('call').hidden && $('result').hidden) closeAll(); else if (!G.overlay) uiPause(); }
  });
  addEventListener('keyup', e => { if (KM[e.code]) UI.keys[KM[e.code]] = 0; });
  addEventListener('blur', () => { UI.keys.left = UI.keys.right = UI.keys.up = UI.keys.down = 0; });
}
function inputTick() {
  const k = UI.keys, ks = (k.right - k.left) * 0.9;
  IN.steer = UI.tSteer || ks; IN.thr = Math.max(UI.tThr, k.up); IN.brk = Math.max(UI.tBrk, k.down);
  if (UI.touch) { const s = Math.round(IN.steer * 38); if (UI.last.kn !== s) { UI.last.kn = s; $('knob').style.transform = 'translateX(' + s + 'px)'; } const t = Math.round(P.thr * 20) / 20; if (UI.last.gt !== t) { UI.last.gt = t; $('gas').style.setProperty('--t', String(t)); } }
}
function horn() { sfx('horn'); netHorn(); mechHorn(); }
function revToggle() { if (P.rev) P.rev = false; else if (Math.abs(P.v) < 1.6 && P.lockT <= 0) { P.rev = true; toast(null, 'Marche arrière : mets du gaz pour reculer. R pour repasser en avant.', 3200); } else toast(null, 'Arrête-toi d’abord.', 1800); }

function uiInit() {
  inputInit(); uiLobby(); mapBase(); UI.mg = $('mini').getContext('2d');
  $('go').addEventListener('click', startRide);
  $('objB').addEventListener('click', wayNearest); $('actB').addEventListener('click', () => ZN.near ? zoneGo(mates().length > 0) : offerGo(true)); $('actG').addEventListener('click', () => ZN.near ? zoneGo(false) : offerGo(false));
  $('bRev').addEventListener('click', revToggle); $('bMenu').addEventListener('click', uiPause); $('bHorn').addEventListener('click', horn); $('bView').addEventListener('click', () => { G.view ^= 1; }); $('bSay').addEventListener('click', uiSay);
  $('mini').addEventListener('click', uiBigMap); $('bmX').addEventListener('click', closeAll); $('mX').addEventListener('click', closeAll); $('pX').addEventListener('click', closeAll); $('sX').addEventListener('click', closeAll);
  $('mlist').addEventListener('click', e => {
    const j = e.target.closest('button[data-j]'); if (j) { const pe = Net.peers.get(j.dataset.j); closeAll(); if (pe && pe.m) { G.join = { peer: pe.peer, m: pe.m, def: missionDef(pe.m.i), c: pe.c, t: 5 }; netJoin(); } return; }
    const b = e.target.closest('button[data-m]'); if (!b) return; closeAll(); wayTo(b.dataset.m);
  });
  $('joinN').addEventListener('click', () => { if (G.join) { Net.declined = G.join.m.k; G.join = null; } });
  $('resB').addEventListener('click', () => { closeAll(); zonesRefresh(); storyNext(); }); $('callA').addEventListener('click', () => callAnswer(false)); $('joinB').addEventListener('click', netJoin);
  $('stB').addEventListener('click', () => { closeAll(); storyNext(); }); $('qteB').addEventListener('click', qteHit);
  $('pInv').addEventListener('click', () => $('netShare').click());
  $('netShare').addEventListener('click', () => { const u = roomLink(), bt = $('netShare'), done = () => { bt.textContent = 'Lien copié'; setTimeout(() => { bt.textContent = 'Inviter'; }, 2500); toast(null, 'Lien d’invitation copié.', 2500); }; if (navigator.share && UI.touch) navigator.share({ title: 'Casse-Pipe Paris', text: 'Rejoins-moi sur Casse-Pipe', url: u }).catch(() => { }); else if (navigator.clipboard) navigator.clipboard.writeText(u).then(done, done); else done(); });
  $('lobGar').addEventListener('click', uiGarage); $('pGar').addEventListener('click', uiGarage); $('gX').addEventListener('click', () => { closeAll(); uiCareer(); });
  $('pSt').addEventListener('click', () => { SAVE.steer = SAVE.steer === 'btn' ? 'drag' : 'btn'; saveC(); uiPause(); });
  $('pAs').addEventListener('click', () => { SAVE.assist = SAVE.assist ? 0 : 1; saveC(); uiPause(); });
  $('pBot').addEventListener('click', () => { botToggle(); closeAll(); });
  $('pMis').addEventListener('click', uiMissions); $('pMap').addEventListener('click', uiBigMap); $('pFix').addEventListener('click', () => { unstick(); closeAll(); });
  $('pAb').addEventListener('click', () => { closeAll(); endMission(false, 'Abandon. Les autres vont en reparler.'); });
  $('pSnd').addEventListener('click', () => { audioMute(!SND.on); uiPause(); });
  $('pTod').addEventListener('click', () => { const o = ['night', 'dusk', 'day', 'dawn']; G.todFree = o[(o.indexOf(G.todFree) + 1) % 4]; if (!G.M) setEnv(G.todFree); uiPause(); });
  $('pQ').addEventListener('click', () => { const o = ['auto', 'low', 'high']; setQuality(o[(o.indexOf(R.q) + 1) % 3]); uiPause(); });
  $('pQuit').addEventListener('click', () => { closeAll(); if (G.M) endMission(false, 'Abandon.', true); botClear(); closeAll(); G.state = 'lobby'; $('hud').hidden = true; $('lobby').hidden = false; uiCareer(); uiNet(); });
}

// ---- 11-main.js ----
// ===== Boot, camera, render loop =====
const R = { renderer: null, cam: null, cockScene: null, cockCam: null, cockAmb: null, cocks: {}, models: {}, q: store.get('q', 'auto'), spec: {}, pr: 1, prMax: 2, acc: 0, n: 0, last: 0, fov: 70, aspect: 1, lobbyT: 0, resume: null };

function setQuality(q) {
  R.q = q; store.set('q', q); const d = window.devicePixelRatio || 1;
  R.prMax = q === 'high' ? Math.min(d, 2.5) : q === 'low' ? 1 : Math.min(d, 2); R.pr = q === 'low' ? 1 : Math.min(R.prMax, Math.max(1, R.pr || R.prMax)); if (q === 'high') R.pr = R.prMax;
  resize();
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight; if (!w || !h) return;
  R.renderer.setPixelRatio(R.pr); R.renderer.setSize(w, h, false); R.aspect = w / h; fxSize(w * R.pr, h * R.pr);
  R.fov = clamp(2 * Math.atan(Math.tan(46 * Math.PI / 180) / R.aspect) * 180 / Math.PI, 52, 96);
  R.cam.aspect = R.cockCam.aspect = R.aspect; R.cam.fov = R.cockCam.fov = R.fov; R.cam.updateProjectionMatrix(); R.cockCam.updateProjectionMatrix();
}
function rider(id) {
  if (!R.models[id]) { const s = R.spec[id] || specOf(id), m = buildBike(s); m.grp.visible = false; W.scene.add(m.grp); R.models[id] = m; const c = buildCockpit(s); c.grp.visible = false; R.cockScene.add(c.grp); R.cocks[id] = c; }
  return R.models[id];
}
// rebuild a rider after a change at the garage (or a parcel strapped on)
function riderRefresh(id, spec) {
  const m = R.models[id], c = R.cocks[id], drop = o => { if (o.geometry) o.geometry.dispose(); };
  if (m) { W.scene.remove(m.grp); m.grp.traverse(drop); delete R.models[id]; } if (c) { R.cockScene.remove(c.grp); c.grp.traverse(drop); delete R.cocks[id]; }
  R.spec[id] = spec || null; return rider(id);
}
function startRide() {
  audioInit(); G.ch = specOf(CHARS[UI.sel] && !CHARS[UI.sel].npc ? UI.sel : 'anto'); rider(G.ch.id); W.headK = G.ch.acc && G.ch.acc.aux ? 1.5 : 1; G.hand = 1;
  const first = G.state !== 'lobby2'; G.state = 'ride'; G.overlay = 0; $('lobby').hidden = true; $('hud').hidden = false;
  if (R.resume) { P.x = R.resume.x; P.z = R.resume.z; P.h = R.resume.h; R.resume = null; if (hitAt(P.x, P.z)) spawnAt(PLACES.qg); }
  trafficFill(); G.routeT = 0;
  toast(others()[0], 'Bon. On fait quoi ce soir ?'); toast(null, UI.touch ? 'Pouce gauche : guidon. Pouce droit : gaz et frein.' : 'Flèches ou ZQSD pour rouler. E : les casse-pipes.', 7000);
  zonesRefresh(); uiNet(); Net.sendT = 0; storyNext(); return first;
}

const LB = { x: X[3] + 3.2, z: -26 };
function camTick(dt) {
  const cam = R.cam, t = W.t;
  for (const id in R.models) { R.models[id].grp.visible = false; R.cocks[id].grp.visible = false; }
  if (R.dbg) {
    const d = R.dbg, m = rider(d.c || UI.sel), bx = d.px == null ? P.x : d.px, bz = d.pz == null ? P.z : d.pz, bh = d.ph == null ? P.h : d.ph;
    m.grp.visible = true; m.glow(W.night); m.grp.position.set(bx, 0, bz); m.grp.rotation.y = -bh; m.tilt.rotation.z = d.lean || 0; cam.position.set(bx + d.x, d.y, bz + d.z); cam.rotation.set(0, 0, 0); cam.lookAt(bx + (d.tx || 0), d.ty == null ? 0.8 : d.ty, bz + (d.tz || 0)); cam.rotation.order = 'YXZ';
    if (cam.fov !== R.fov) { cam.fov = R.fov; cam.updateProjectionMatrix(); }
    if (d.gar) { W.head.position.set(cam.position.x, 3.4, cam.position.z); W.head.target.position.set(bx, 0.6, bz); W.head.intensity = 34 + W.night * 26; } else { W.head.position.set(bx, 1, bz); W.head.target.position.set(bx + Math.sin(bh) * 30, 0, bz - Math.cos(bh) * 30); }
    return;
  }
  if (CR.on) return crashCam(cam);
  if (G.state !== 'ride') {
    const m = rider(UI.sel), ex = W.eiffel.x - LB.x, ez = W.eiffel.z - LB.z, l = Math.hypot(ex, ez), dx = ex / l, dz = ez / l, a = Math.sin(t * 0.12) * 0.5;
    m.grp.visible = true; m.glow(W.night); m.grp.position.set(LB.x, 0, LB.z); m.grp.rotation.y = Math.PI - 0.5; m.tilt.rotation.z = 0.1;
    const port = R.aspect < 1, ca = 2.5 + a * 0.5, rd = port ? 5.6 : 4.4;
    cam.position.set(LB.x + Math.sin(ca) * rd, 1.25 + Math.sin(t * 0.2) * 0.1, LB.z - Math.cos(ca) * rd);
    cam.rotation.set(0, 0, 0); cam.lookAt(LB.x + dx * 14 + (port ? 0 : 2.5), port ? 7 : 4.6, LB.z + dz * 14); cam.rotation.order = 'YXZ';
    if (cam.fov !== R.fov) { cam.fov = R.fov; cam.updateProjectionMatrix(); }
    W.head.position.set(cam.position.x, 3.2, cam.position.z); W.head.target.position.set(LB.x, 0.6, LB.z);
    return;
  }
  const fx = Math.sin(P.h), fz = -Math.cos(P.h), rx = Math.cos(P.h), rz = Math.sin(P.h), kmh = Math.abs(P.v) * 3.6;
  const wob = P.crashT > 0 ? Math.sin(t * 38) * 0.05 * P.crashT : 0, fov = R.fov + clamp(kmh / 190, 0, 1) * 9;
  if (Math.abs(cam.fov - fov) > 0.15) { cam.fov = R.cockCam.fov = fov; cam.updateProjectionMatrix(); R.cockCam.updateProjectionMatrix(); }
  if (G.view === 0) {
    const sw = Math.sin(P.lean) * 0.5, eye = 1.5 * Math.cos(P.lean * 0.6) + P.bump * 0.035 + (P.crashT > 0 ? -0.5 * Math.min(1, P.crashT) : 0);
    cam.position.set(P.x + rx * sw, eye, P.z + rz * sw);
    const slp = P.slide * (P.steer >= 0 ? 1 : -1) * 0.13;
    cam.rotation.set(-0.115 - P.pitch * 0.6 + wob - P.bump * 0.012, -(P.h + P.lean * 0.22 + slp), -P.lean * 0.66 + wob, 'YXZ');
    const c = R.cocks[G.ch.id], k = clamp((R.fov - 55) / 40, 0, 1); c.grp.visible = true; c.grp.rotation.set(0.115 - P.pitch * 0.35, 0, -P.lean * 0.36);
    c.pos.position.set(0, -((c.adv ? 1.52 : 1.4) + k * 0.15) - P.bump * 0.02 + Math.sin(t * 46) * 0.0012 * (0.3 + P.rpm) + clamp(P.acc * 0.0012, -0.012, 0.012), -(0.15 + k * 0.2) + P.pitch * 0.22);
    c.barG.rotation.y = -P.steer * (kmh < 20 ? 0.45 : 0.12);
  } else {
    const m = R.models[G.ch.id]; m.grp.visible = true; m.glow(W.night); m.grp.position.set(P.x, 0, P.z); m.grp.rotation.y = -(P.h + P.slide * (P.steer >= 0 ? 1 : -1) * 0.22); m.tilt.rotation.z = -P.lean; m.tilt.rotation.x = -P.pitch * 1.25;
    cam.position.set(P.x - fx * 6.4, 2.7, P.z - fz * 6.4); cam.rotation.set(-0.16 + wob, -P.h, wob, 'YXZ');
  }
  W.head.position.set(P.x + fx * 0.9, 1.1, P.z + fz * 0.9); W.head.target.position.set(P.x + fx * 32, -0.2, P.z + fz * 32);
}

function frame(ts) {
  requestAnimationFrame(frame);
  const raw = (ts - R.last) / 1000; R.last = ts; const dt = clamp(raw || 0.016, 0.001, 0.05);
  if (G.state === 'ride') { inputTick(); gameTick(dt); } else { trafficTick(dt); }
  netTick(dt); camTick(dt); worldTick(dt, R.cam);
  const r = R.renderer, fx = FX.on && R.q !== 'low'; if (fx) r.setRenderTarget(FX.rt);
  r.clear(); r.render(W.scene, R.cam); R.tris = r.info.render.triangles; R.calls = r.info.render.calls;
  if (G.state === 'ride' && G.view === 0 && !CR.on && !R.dbg) { R.cockAmb.intensity = 0.7 + (1 - W.night) * 1.9; R.cockDir.intensity = 0.5 + (1 - W.night) * 1.6; r.clearDepth(); r.render(R.cockScene, R.cockCam); }
  if (fx) { try { fxDraw(r); } catch (e) { FX.on = false; r.setRenderTarget(null); } }
  if (G.state === 'ride') hudTick(dt);
  audioTick(G.ch || CHARS.anto, P.rpm, P.thr, P.v, TR.chase ? TR.chase.d : -1, G.state === 'ride');
  // adaptive resolution
  if (R.q === 'auto' && raw > 0 && raw < 0.25) { R.acc += raw; if (++R.n >= 90) { const avg = R.acc / R.n; R.acc = 0; R.n = 0; if (avg > 0.024 && R.pr > 1) { R.pr = Math.max(1, R.pr - 0.25); resize(); } else if (avg < 0.0135 && R.pr < R.prMax) { R.pr = Math.min(R.prMax, R.pr + 0.25); resize(); } } }
}

function boot(data) {
  const cv = $('gl'); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', stencil: true }); }
  catch (e) { const el = $('err'); el.hidden = false; el.textContent = 'Ce navigateur n’arrive pas à démarrer la 3D (WebGL). Essaie Safari ou Chrome à jour.'; return; }
  R.renderer = renderer; renderer.autoClear = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = true;
  R.cam = new THREE.PerspectiveCamera(70, 1, 0.5, 5200); R.cam.rotation.order = 'YXZ';
  R.cockScene = new THREE.Scene(); R.cockCam = new THREE.PerspectiveCamera(70, 1, 0.04, 8); R.cockAmb = new THREE.AmbientLight(0xdfe6ff, 1); R.cockDir = new THREE.DirectionalLight(0xfff3df, 1); R.cockDir.position.set(0.2, 1, 0.5); R.cockScene.add(R.cockAmb, R.cockDir);
  UI.touch = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;
  W.shadowWant = R.q !== 'low'; buildWorld(renderer); fxInit(renderer);
  initTraffic(W.scene, UI.touch ? 20 : 28);
  const d = window.devicePixelRatio || 1; R.prMax = R.q === 'high' ? Math.min(d, 2.5) : R.q === 'low' ? 1 : Math.min(d, 2); R.pr = R.q === 'low' ? 1 : Math.min(R.prMax, UI.touch ? 2 : R.prMax);
  resize(); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
  if (data && CHARS[data.c]) { UI.sel = data.c; if (typeof data.x === 'number') R.resume = { x: data.x, z: data.z, h: data.h || 0 }; }
  spawnAt(PLACES.qg); uiInit(); for (const id of CHAR_IDS) rider(id);
  G.state = 'lobby'; trafficFill(); try { propSigns(W.scene); lifeInit(W.scene); } catch (e) { /* decoration */ } netInit(W.scene);
  const go = $('go'); go.disabled = false; go.textContent = 'En selle';
  try { const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ c: G.ch ? G.ch.id : UI.sel, x: P.x, z: P.z, h: P.h })); } catch (e) { /* not in the viewer */ }
  requestAnimationFrame(frame);
}
{
  const hot = window.claude && window.claude.hot;
  const go = d => { try { boot(d || {}); } catch (e) { const el = $('err'); el.hidden = false; el.textContent = 'Le jeu n’a pas pu démarrer : ' + (e && e.message ? e.message : e); throw e; } };
  setTimeout(() => { if (hot && typeof hot.ready === 'function') hot.ready(go); else go(hot && hot.data ? hot.data : {}); }, 30);
}

})();
