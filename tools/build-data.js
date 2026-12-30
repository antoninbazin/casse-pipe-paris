// OpenStreetMap extract -> compact scene data in metres (x east, z south), ready for the renderer.
const fs = require('fs'), path = require('path'), ClipperLib = require('clipper-lib');
// The source is data/paris-wide.json, made by tools/merge-osm.js from the tiles of the OpenStreetMap API (data/osm2).
// the source is kept compressed in the repository (51 MB otherwise); a plain .json given by hand is read as it is
const gz = path.join(__dirname, '../data/paris-wide.json.gz'), src = process.argv[2] || (fs.existsSync(gz) ? gz : path.join(__dirname, '../data/paris-wide.json')), out = process.argv[3] || path.join(__dirname, '../public/paris.bin');
const read = f => (f.endsWith('.gz') ? require('zlib').gunzipSync(fs.readFileSync(f)).toString('utf8') : fs.readFileSync(f, 'utf8'));
const LAT0 = 48.87378, LON0 = 2.29504, R = +process.env.MAP_R || 2200;                      // centre: Arc de Triomphe; half-size of the playable square
const EIFFEL = [(2.29448 - LON0) * Math.cos(LAT0 * Math.PI / 180) * 111320, -(48.85837 - LAT0) * 110574];     // the tower has its own model (engine/skyline.js): its mapped parts are left out
const KX = Math.cos(LAT0 * Math.PI / 180) * 111320, KZ = 110574;
const osm = JSON.parse(read(src)), N = new Map(), W = new Map();
for (const e of osm.elements) { if (e.type === 'node') N.set(e.id, [(e.lon - LON0) * KX, -(e.lat - LAT0) * KZ]); else if (e.type === 'way') W.set(e.id, e); }
const r2 = v => Math.round(v * 100) / 100, flat = ring => { const a = []; for (const p of ring) a.push(r2(p[0]), r2(p[1])); return a; };
const pts = way => way.nodes.map(id => N.get(id)).filter(Boolean);
const area = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return s / 2; };   // > 0 : counter-clockwise seen from above (x east, z south)
const ring = way => { const p = pts(way); if (p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p.pop(); return p; };
const centroid = r => { let x = 0, z = 0; for (const p of r) { x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; };
const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const inBox = (p, m) => Math.abs(p[0]) < R + (m || 0) && Math.abs(p[1]) < R + (m || 0);
const num = v => { const f = parseFloat(String(v || '').replace(',', '.')); return isFinite(f) ? f : 0; };
// the rings of a multipolygon: its member ways put end to end (a ring is often cut into several ways). open: what could not be closed.
function stitch(ways) {
  const closed = [], open = [], pool = ways.filter(w => w && w.nodes.length > 1).map(w => w.nodes.slice());
  while (pool.length) {
    let c = pool.pop(), grew = true;
    while (c[0] !== c[c.length - 1] && grew) { grew = false; for (let i = 0; i < pool.length; i++) { const q = pool[i]; if (q[0] === c[c.length - 1]) c = c.concat(q.slice(1)); else if (q[q.length - 1] === c[c.length - 1]) c = c.concat(q.slice(0, -1).reverse()); else if (q[q.length - 1] === c[0]) c = q.concat(c.slice(1)); else if (q[0] === c[0]) c = q.slice(1).reverse().concat(c); else continue; pool.splice(i, 1); grew = true; break; } }
    (c[0] === c[c.length - 1] ? closed : open).push(c);
  }
  const xy = c => { const p = c.map(id => N.get(id)).filter(Boolean); if (p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p.pop(); return p; };
  return { closed: closed.map(xy), open: open.map(c => c.map(id => N.get(id)).filter(Boolean)) };
}
const members = (e, role) => e.members.filter(m => m.type === 'way' && (role === 'inner' ? m.role === 'inner' : m.role !== 'inner')).map(m => W.get(m.ref));

// ---------- buildings ----------
const B = [];
function addBuilding(tags, outer, holes) {
  if (outer.length < 3 || Math.abs(area(outer)) < 14) return; const c = centroid(outer); if (!inBox(c, 30)) return; if (Math.hypot(c[0] - EIFFEL[0], c[1] - EIFFEL[1]) < 95) return;
  if (tags.location === 'underground' || tags.building === 'roof' || tags.layer < 0) return;
  if (area(outer) < 0) outer.reverse(); holes = (holes || []).filter(h => h.length >= 3).map(h => (area(h) > 0 ? h.reverse() : h));
  const part = !!tags['building:part'], lv = num(tags['building:levels']), min = num(tags.min_height) || num(tags['building:min_level']) * 3.1;
  let h = num(tags.height), levels = lv;
  if (!h) { if (!levels) levels = part ? 1 : 6; h = levels <= 2 ? 3.6 * levels : 4.2 + (levels - 1) * 3.1 + 3.3; } else if (!levels) levels = Math.max(1, Math.round((h - 4.5) / 3.1));
  // y: how it is dressed. 0 the stone fronts of the 19th century, 1 a glass and metal office block, 2 the plain white fronts of the 1930s to 1970s
  const year = parseInt((String(tags.start_date || '').match(/\d{4}/) || [])[0], 10) || 0, use = tags.building || '', y = year >= 1975 || (/office|commercial|retail/.test(use) && year > 1950) || (!year && /office|commercial/.test(use) && levels >= 6 && (B.length % 3 === 0)) || h > 38 ? 1 : (year >= 1925 && year < 1975) || levels >= 9 || (!year && levels >= 7 && B.length % 5 === 0) ? 2 : 0;
  B.push({ y, old: /church|chapel|cathedral|synagogue|mosque|triumphal|column/.test(use) || /monument|memorial|city_gate|ruins|fort|column/.test(tags.historic || ''), p: flat(outer), o: holes.length ? holes.map(flat) : undefined, h: r2(h), m: min ? r2(min) : undefined, k: part ? 1 : /church|chapel|cathedral|synagogue|mosque|triumphal|column/.test(use) || /monument|memorial|city_gate|ruins|fort|column/.test(tags.historic || '') ? 2 : 0, lv: levels, ring: outer });
}
for (const e of osm.elements) {
  if (!e.tags) continue; const isB = e.tags.building || e.tags['building:part'];
  if (e.type === 'way' && isB) addBuilding(e.tags, ring(e));
  else if (e.type === 'relation' && isB && e.tags.type === 'multipolygon') { const outs = stitch(members(e)).closed, ins = stitch(members(e, 'inner')).closed; for (const o of outs) addBuilding(e.tags, o, ins.filter(h => h.length >= 3 && inside(centroid(h), o))); }
}
// an outline that has detailed parts inside is drawn through its parts only
const parts = B.filter(b => b.k === 1); for (const b of B) if (b.k !== 1 && parts.some(q => inside(centroid(q.ring), b.ring))) b.skip = true;
const blds = B.filter(b => !b.skip);
// The parts of a monument stay bare stone (k 1: the Arc, k 2: churches…); the parts of an ordinary building wear the front of that building.
for (const q of parts) { const c = centroid(q.ring), host = B.find(b => b.k !== 1 && b.skip && inside(c, b.ring)); if (Math.hypot(c[0], c[1]) < 60) continue; q.k = q.old || (host && host.old) ? 2 : 0; if (host && !q.y) q.y = host.y; }

// ---------- roads ----------
const CLS = { primary: 1, secondary: 1, tertiary: 1, primary_link: 1, secondary_link: 1, tertiary_link: 1, residential: 2, unclassified: 2, living_street: 2, service: 3, pedestrian: 4 }, roads = [], S = 100;
for (const e of osm.elements) {
  if (e.type !== 'way' || !e.tags || !CLS[e.tags.highway] || e.tags.area === 'yes' || e.tags.tunnel || e.tags.access === 'private' || e.tags.service === 'parking_aisle') continue;
  const p = pts(e); if (p.length < 2 || !p.some(q => inBox(q, 40))) continue; const t = e.tags, c = CLS[t.highway], ln = num(t.lanes);
  const w = num(t.width) || (c === 1 ? (ln || 2) * 3.1 + (t.junction ? 2 : 4.2) : c === 2 ? (ln > 1 ? ln * 3 + 2 : 6.4) : c === 3 ? 3.8 : 5);
  roads.push({ p, w: r2(/_link$/.test(t.highway) && !num(t.width) ? (ln || 1) * 3.2 + 1.6 : w), n: t.name || '', c, l: ln || (c === 1 && !/_link$/.test(t.highway) ? 2 : 1), o: t.oneway === 'yes' || !!t.junction ? 1 : 0, j: t.junction ? 1 : 0, ids: e.nodes, br: t.bridge && t.bridge !== 'no' ? 1 : 0 });
}
// road surface = union of the buffered centre lines; blocks (pavements, squares) = everything else inside the square
const toC = r => r.map(p => ({ X: Math.round(p[0] * S), Y: Math.round(p[1] * S) })), fromC = r => r.map(p => [p.X / S, p.Y / S]);
let surf = [];
for (const r of roads) { if (r.c === 4) continue; const co = new ClipperLib.ClipperOffset(2, 0.25 * S); co.AddPath(toC(r.p), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etOpenRound); const sol = []; co.Execute(sol, r.w / 2 * S); surf = surf.concat(sol); }
const cu = new ClipperLib.Clipper(); cu.AddPaths(surf, ClipperLib.PolyType.ptSubject, true); const roadU = []; cu.Execute(ClipperLib.ClipType.ctUnion, roadU, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
const E = R + 60, rect = [[-E, -E], [E, -E], [E, E], [-E, E]], cd = new ClipperLib.Clipper(), tree = new ClipperLib.PolyTree();
// ---------- water: the Seine between its two banks, the lakes of the Bois, ponds and basins. Bridges are land: their decks are cut out of it. ----------
const NZ = ClipperLib.PolyFillType.pftNonZero, EO = ClipperLib.PolyFillType.pftEvenOdd, clip = (type, subj, cl, fs = NZ, fc = NZ) => { const c = new ClipperLib.Clipper(), o = []; c.AddPaths(subj, ClipperLib.PolyType.ptSubject, true); if (cl && cl.length) c.AddPaths(cl, ClipperLib.PolyType.ptClip, true); c.Execute(type, o, fs, fc); return o; };
const pos = r => (area(r) < 0 ? r.slice().reverse() : r), wOut = [], wIn = [], deep = [];
for (const e of osm.elements) {
  const t = e.tags; if (!t || t.natural !== 'water' || t.tunnel || t.covered === 'yes') continue; const river = t.water === 'river' || t.water === 'canal' || /Seine/.test(t.name || '');
  if (e.type === 'way') { const g = ring(e); if (g.length >= 3 && e.nodes[0] === e.nodes[e.nodes.length - 1] && Math.abs(area(g)) > 12) { wOut.push(toC(pos(g))); if (river) deep.push(toC(pos(g))); } }
  else if (e.type === 'relation') {
    const o = stitch(members(e)), rings = o.closed.filter(g => g.length >= 3);
    // a river reaches beyond the extract: its banks come as open lines. Put end to end (nearest ends first) they close around the water we have.
    if (river && o.open.length) { const ch = o.open.map(c => c.slice()); let c = ch.shift(); while (ch.length) { const end = c[c.length - 1]; let bi = 0, bd = 1e18, flip = false; ch.forEach((q, i) => { const d0 = Math.hypot(q[0][0] - end[0], q[0][1] - end[1]), d1 = Math.hypot(q[q.length - 1][0] - end[0], q[q.length - 1][1] - end[1]); if (d0 < bd) { bd = d0; bi = i; flip = false; } if (d1 < bd) { bd = d1; bi = i; flip = true; } }); const q = ch.splice(bi, 1)[0]; c = c.concat(flip ? q.reverse() : q); } if (c.length >= 3) rings.push(c); }
    for (const g of rings) { wOut.push(toC(pos(g))); if (river) deep.push(toC(pos(g))); } for (const g of stitch(members(e, 'inner')).closed) if (g.length >= 3) wIn.push(toC(pos(g)));
  }
}
const decks = [];                                                        // what crosses the water: the mapped outline of a bridge when there is one, and the carriageway with its pavements
for (const e of osm.elements) if (e.type === 'way' && e.tags && e.tags.man_made === 'bridge' && e.nodes[0] === e.nodes[e.nodes.length - 1]) { const g = ring(e); if (g.length >= 3) decks.push(toC(pos(g))); }
for (const r of roads) if (r.br) { const co = new ClipperLib.ClipperOffset(2, 0.25 * S), sol = []; co.AddPath(toC(r.p), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etOpenSquare); co.Execute(sol, (r.w / 2 + (r.c === 4 ? 0.6 : 2.6)) * S); for (const q of sol) decks.push(q); }
let waterU = clip(ClipperLib.ClipType.ctDifference, clip(ClipperLib.ClipType.ctUnion, wOut), clip(ClipperLib.ClipType.ctUnion, wIn.concat(decks)));
waterU = clip(ClipperLib.ClipType.ctIntersection, waterU, [toC(rect)]); const deepU = clip(ClipperLib.ClipType.ctUnion, deep);
const waterT = new ClipperLib.PolyTree(), cw = new ClipperLib.Clipper(); cw.AddPaths(waterU, ClipperLib.PolyType.ptSubject, true); cw.Execute(ClipperLib.ClipType.ctUnion, waterT, NZ, NZ);
const water = [], inDeep = p => deepU.some(q => ClipperLib.Clipper.PointInPolygon({ X: Math.round(p[0] * S), Y: Math.round(p[1] * S) }, q) !== 0);
for (const ex of ClipperLib.JS.PolyTreeToExPolygons(waterT)) {
  const clean = r => fromC(ClipperLib.JS.Lighten(r, 0.3 * S)), o = clean(ex.outer); if (o.length < 3 || Math.abs(area(o)) < 25) continue; if (area(o) < 0) o.reverse();
  const holes = ex.holes.map(clean).filter(h => h.length >= 3 && Math.abs(area(h)) > 12).map(h => (area(h) > 0 ? h.reverse() : h));
  const inRiver = clip(ClipperLib.ClipType.ctIntersection, [toC(o)], deepU).reduce((n, q) => n + Math.abs(ClipperLib.Clipper.Area(q)), 0) / (S * S);      // how much of this piece lies in the river: the centre of a piece cut in a bend can fall on the bank
  water.push({ p: flat(o), o: holes.length ? holes.map(flat) : undefined, d: inRiver > Math.abs(area(o)) * 0.5 ? 1 : undefined });          // d: deep water between quay walls (the river); otherwise a pond or a basin, level with the ground
}
cd.AddPath(toC(rect), ClipperLib.PolyType.ptSubject, true); cd.AddPaths(roadU, ClipperLib.PolyType.ptClip, true); cd.AddPaths(waterU, ClipperLib.PolyType.ptClip, true); cd.Execute(ClipperLib.ClipType.ctDifference, tree, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
const blocks = [];
for (const ex of ClipperLib.JS.PolyTreeToExPolygons(tree)) {
  const clean = r => fromC(ClipperLib.JS.Lighten(r, 0.12 * S)), o = clean(ex.outer); if (o.length < 3 || Math.abs(area(o)) < 3) continue; if (area(o) < 0) o.reverse();
  blocks.push({ p: flat(o), o: ex.holes.map(clean).filter(h => h.length >= 3 && Math.abs(area(h)) > 2).map(h => flat(area(h) > 0 ? h.reverse() : h)) });
}

// ---------- greenery, trees, lamps, crossings ----------
const green = [], woods = [], trees = [], lamps = [], cross = [], signals = [];
const roadAt = new Map(); for (const r of roads) r.ids.forEach((id, k) => { if (!roadAt.has(id) || roadAt.get(id).r.w < r.w) roadAt.set(id, { r, k }); });
for (const e of osm.elements) {
  const t = e.tags; if (!t) continue;
  const isGreen = t.landuse === 'grass' || t.leisure === 'garden' || t.leisure === 'park' || t.landuse === 'flowerbed', isWood = t.landuse === 'forest' || t.natural === 'wood';
  if ((isGreen || isWood) && (e.type === 'way' || e.type === 'relation')) { const rings = e.type === 'way' ? (e.nodes[0] === e.nodes[e.nodes.length - 1] ? [ring(e)] : []) : stitch(members(e)).closed; for (const g0 of rings) { if (g0.length < 3) continue; const g = area(g0) < 0 ? g0.slice().reverse() : g0; if (!g.some(p => inBox(p, 20))) continue; green.push(flat(g)); if (isWood) woods.push(g); } }
  if (e.type !== 'node') continue; const p = N.get(e.id); if (!inBox(p, 30)) continue;
  if (t.natural === 'tree') trees.push(r2(p[0]), r2(p[1]), r2(num(t.height) || 0));
  else if (t.highway === 'street_lamp') lamps.push(r2(p[0]), r2(p[1]));
  else if (t.highway === 'traffic_signals') signals.push(r2(p[0]), r2(p[1]));
  else if (t.highway === 'crossing' && roadAt.has(e.id)) { const { r, k } = roadAt.get(e.id), a = r.p[Math.max(0, k - 1)], b = r.p[Math.min(r.p.length - 1, k + 1)]; if (r.c < 4 && !r.j) cross.push(r2(p[0]), r2(p[1]), r2(Math.atan2(b[0] - a[0], b[1] - a[1])), r.w); }
}
// a wood is mapped as one outline, not tree by tree: trees are planted in it on a loose grid, away from the roads and the water
{ let s = 4242; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, G = 15, RC = 60, rg = new Map(); for (const r of roads) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1]; for (let x = Math.floor((Math.min(a[0], b[0]) - 12) / RC); x <= Math.floor((Math.max(a[0], b[0]) + 12) / RC); x++) for (let z = Math.floor((Math.min(a[1], b[1]) - 12) / RC); z <= Math.floor((Math.max(a[1], b[1]) + 12) / RC); z++) { const k = x + ',' + z; if (!rg.has(k)) rg.set(k, []); rg.get(k).push([a, b, r.w]); } }
  const sd = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, u = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)) : 0; return Math.hypot(p[0] - a[0] - dx * u, p[1] - a[1] - dz * u); };
  const wet = p => waterU.some(q => ClipperLib.Clipper.PointInPolygon({ X: Math.round(p[0] * S), Y: Math.round(p[1] * S) }, q) !== 0), built = new Map(); for (const b of blds) { const c = centroid(b.ring), k = Math.floor(c[0] / 40) + ',' + Math.floor(c[1] / 40); if (!built.has(k)) built.set(k, []); built.get(k).push(b.ring); }
  const inBld = p => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = built.get((Math.floor(p[0] / 40) + i) + ',' + (Math.floor(p[1] / 40) + j)); if (l) for (const r of l) if (inside(p, r)) return true; } return false; };
  let planted = 0; for (const g of woods) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of g) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    for (let x = Math.max(x0, -R - 20); x < Math.min(x1, R + 20); x += G) for (let z = Math.max(z0, -R - 20); z < Math.min(z1, R + 20); z += G) { const p = [x + (rnd() - 0.5) * G * 0.8, z + (rnd() - 0.5) * G * 0.8]; if (!inside(p, g) || wet(p) || inBld(p)) continue; const near = rg.get(Math.floor(p[0] / RC) + ',' + Math.floor(p[1] / RC)); if (near && near.some(q => sd(p, q[0], q[1]) < q[2] / 2 + 4.5)) continue; trees.push(r2(p[0]), r2(p[1]), r2(11 + rnd() * 8)); planted++; } }
  console.log('woods', woods.length, 'trees planted in them', planted); }
// lighter outlines: points that move a line by less than a hand are left out; trees and lamps are listed cell by cell (neighbours cost fewer bytes)
const thin = (f, tol) => { if (!f || f.length < 10) return f; const P = []; for (let i = 0; i < f.length; i += 2) P.push([f[i], f[i + 1]]); const n = P.length, keep = new Uint8Array(n), D2 = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)) : 0; return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
  let far = 0, m = 0; for (let i = 1; i < n; i++) { const d = Math.hypot(P[i][0] - P[0][0], P[i][1] - P[0][1]); if (d > m) { m = d; far = i; } } keep[0] = keep[far] = 1; const st = [[0, far], [far, n]]; while (st.length) { const [a, b] = st.pop(), B = P[b % n]; let k = 0, q = tol; for (let i = a + 1; i < b; i++) { const d = D2(P[i], P[a], B); if (d > q) { q = d; k = i; } } if (k) { keep[k] = 1; st.push([a, k], [k, b]); } }
  const o = []; for (let i = 0; i < n; i++) if (keep[i]) o.push(P[i][0], P[i][1]); return o.length >= 6 ? o : f; };
const byCell = (f, n) => { const a = []; for (let i = 0; i < f.length; i += n) a.push(f.slice(i, i + n)); const C = 50, key = p => { const i = Math.floor(p[0] / C), j = Math.floor(p[1] / C); return i * 4096 + (i & 1 ? 2048 - j : 2048 + j); }; a.sort((p, q) => key(p) - key(q) || p[1] - q[1]); return a.flat(); };
for (const b of blds) { b.p = thin(b.p, 0.07); if (b.o) b.o = b.o.map(h => thin(h, 0.1)); } for (const k of blocks) { k.p = thin(k.p, 0.05); if (k.o) k.o = k.o.map(h => thin(h, 0.05)); } for (let i = 0; i < green.length; i++) green[i] = thin(green[i], 0.2);
// Street lamps: the map only knows those of the avenues. The streets without any get theirs, every 27 m, a step behind the kerb, on alternate sides.
{ const G = 30, near = new Map(), key = (x, z) => Math.floor(x / G) * 4096 + Math.floor(z / G), put = (x, z) => { const k = key(x, z); if (!near.has(k)) near.set(k, []); near.get(k).push([x, z]); }, close = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of near.get(key(x + i * G, z + j * G)) || []) if (Math.hypot(q[0] - x, q[1] - z) < r) return true; return false; };
  for (let i = 0; i < lamps.length; i += 2) put(lamps[i], lamps[i + 1]); const box = q => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); z0 = Math.min(z0, q[i + 1]); z1 = Math.max(z1, q[i + 1]); } return [x0, x1, z0, z1]; }, P2 = f => { const a = []; for (let i = 0; i < f.length; i += 2) a.push([f[i], f[i + 1]]); return a; };
  const bl = blocks.map(k => ({ b: box(k.p), r: P2(k.p), h: (k.o || []).map(P2) })), bg = new Map(); for (const b of blds) { const q = box(b.p); for (let i = Math.floor(q[0] / G); i <= Math.floor(q[1] / G); i++) for (let j = Math.floor(q[2] / G); j <= Math.floor(q[3] / G); j++) { const k = i * 4096 + j; if (!bg.has(k)) bg.set(k, []); bg.get(k).push(b); } }
  const paved = (x, z) => bl.some(k => x > k.b[0] && x < k.b[1] && z > k.b[2] && z < k.b[3] && inside([x, z], k.r) && !k.h.some(h => inside([x, z], h))), walled = (x, z) => (bg.get(key(x, z)) || []).some(b => inside([x, z], b.ring)); let n = 0;
  for (const r of roads) { if (r.c > 2 || r.j) continue; let s = 9, side = 1; for (let i = 0; i + 1 < r.p.length; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.1) continue; const ux = (bx - ax) / L, uz = (bz - az) / L; for (; s < L; s += 27) { side = -side; for (const sd of [side, -side]) { const o = r.w / 2 + 0.55, x = ax + ux * s - uz * o * sd, z = az + uz * s + ux * o * sd; if (Math.abs(x) > R || Math.abs(z) > R || close(x, z, 21) || !paved(x, z) || !paved(x - uz * 0.5 * sd, z + ux * 0.5 * sd) || walled(x, z) || walled(x - uz * 0.35 * sd, z + ux * 0.35 * sd)) continue; lamps.push(r2(x), r2(z)); put(x, z); n++; break; } } s -= L; } }
  console.log('lamps added in the streets without any:', n); }
{ const t = byCell(trees, 3); trees.length = 0; for (const v of t) trees.push(v); const l = byCell(lamps, 2); lamps.length = 0; lamps.push(...l); }
const data = { c: [LAT0, LON0], R, w: water, b: blds.map(b => ({ p: b.p, o: b.o, h: b.h, m: b.m, k: b.k || undefined, y: b.y })), r: roads.map(r => ({ p: flat(r.p), w: r.w, n: r.n, c: r.c, l: r.l, o: r.o, j: r.j || undefined, br: r.br || undefined })), s: blocks, g: green, t: trees, l: lamps, x: cross, f: signals };
fs.mkdirSync(path.dirname(out), { recursive: true }); if (out.endsWith('.json')) fs.writeFileSync(out, JSON.stringify(data)); else { const { pack } = require('../src/core/pack.js'); fs.writeFileSync(out, require('zlib').gzipSync(pack(data), { level: 9 })); }
console.log('buildings', blds.length, '(skipped outlines', B.length - blds.length + ')', 'roads', roads.length, 'blocks', blocks.length, 'trees', trees.length / 3, 'lamps', lamps.length / 2, 'crossings', cross.length / 4, 'green', green.length, '->', (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
console.log('water', water.length, 'pieces,', water.filter(w => w.d).length, 'deep (' + Math.round(water.filter(w => w.d).reduce((s, w) => s + Math.abs(area(w.p.reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []))), 0) / 1e4) + ' ha) | bridges', roads.filter(r => r.br).length, '| eiffel at', EIFFEL.map(Math.round).join(','));
console.log('streets:', [...new Set(roads.map(r => r.n).filter(Boolean))].length, '| tallest', Math.max(...blds.map(b => b.h)), '| parts', blds.filter(b => b.k === 1).length);
