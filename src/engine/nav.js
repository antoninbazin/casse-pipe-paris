// Finding one's way: street graph and shortest route, the named places of the game pinned to real streets, and the GPS map.
import { rng } from './tex.js';
import { PLACES } from '../content/places.js';

const plain = s => String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function makeNav(D, world, rOut) {
  // ---- graph: one node per street vertex ----
  const idx = new Map(), N = [], adj = [];
  const node = (x, z) => { const k = x + ',' + z; let i = idx.get(k); if (i === undefined) { i = N.length; idx.set(k, i); N.push([x, z]); adj.push([]); } return i; };
  /* only what can be ridden: the data reaches further than the edge of the map, and a few passages run under a building */
  const open = (a, b) => { if (Math.max(Math.abs(a[0]), Math.abs(a[1]), Math.abs(b[0]), Math.abs(b[1])) > world.lim - 3) return false; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.5)); for (let i = 0; i <= n; i++) if (world.hit(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, 0.2)) return false; return true; };
  for (const rd of D.r) { if (rd.c > 3) continue; let p = -1; for (let i = 0; i < rd.p.length; i += 2) { const n = node(rd.p[i], rd.p[i + 1]); if (p >= 0 && p !== n && open(N[p], N[n])) { const d = Math.hypot(N[n][0] - N[p][0], N[n][1] - N[p][1]) * (rd.c === 3 ? 1.7 : 1); adj[p].push([n, d]); adj[n].push([p, d]); } p = n; } }
  /* Streets that cannot be reached from the rest (a gated lane, an alley whose only link is a footpath, the end of a street cut by the edge of the map)
     are left out: a route from or to one of them would be a straight line through the houses. What remains is one network, the one of the Étoile. */
  const main = new Uint8Array(N.length); { let s = 0, bd = 1e18; N.forEach((p, i) => { const d = (p[0] - 200) ** 2 + (p[1] - 100) ** 2; if (adj[i].length && d < bd) { bd = d; s = i; } }); const q = [s]; main[s] = 1; while (q.length) { const u = q.pop(); for (const e of adj[u]) if (!main[e[0]]) { main[e[0]] = 1; q.push(e[0]); } } }
  for (let u = 0; u < N.length; u++) if (!main[u]) adj[u].length = 0;
  const CELL = 80, grid = new Map(); N.forEach((p, i) => { if (!main[i]) return; const k = Math.floor(p[0] / CELL) * 4096 + Math.floor(p[1] / CELL); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  const nearest = (x, z) => { let b = -1, bd = 1e18; const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL); for (let r = 0; r < 30 && (b < 0 || r < 2); r++) for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) { if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue; const c = grid.get(i * 4096 + j); if (c) for (const n of c) { const d = (N[n][0] - x) ** 2 + (N[n][1] - z) ** 2; if (d < bd) { bd = d; b = n; } } } return Math.max(0, b); };
  // Dijkstra with a binary heap: the map is large and the GPS asks often
  const dist = new Float64Array(N.length), prev = new Int32Array(N.length), heap = [];        /* 64 bits: with 32 the stored distance was rounded, came out smaller than the one in the heap, and the node was skipped as stale */
  const push = (n, d) => { let i = heap.length; heap.push([d, n]); while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  /* Each end is tied to the nearest stretch of street, not to the nearest corner: the nearest corner can be on the other side of a block,
     and the line would then cross the buildings. The search starts from both ends of the first stretch and stops at the last one. */
  const E = []; adj.forEach((l, u) => { for (const e of l) if (e[0] > u) E.push([u, e[0], e[1] / (Math.hypot(N[e[0]][0] - N[u][0], N[e[0]][1] - N[u][1]) || 1)]); });
  const EC = 120, egrid = new Map(); E.forEach((e, i) => { const a = N[e[0]], b = N[e[1]]; for (let x = Math.floor(Math.min(a[0], b[0]) / EC); x <= Math.floor(Math.max(a[0], b[0]) / EC); x++) for (let z = Math.floor(Math.min(a[1], b[1]) / EC); z <= Math.floor(Math.max(a[1], b[1]) / EC); z++) { const k = x * 4096 + z; if (!egrid.has(k)) egrid.set(k, []); egrid.get(k).push(i); } });
  const onto = (x, z) => {
    let best = null, bd = 1e18; const ci = Math.floor(x / EC), cj = Math.floor(z / EC);
    for (let r = 0; r < 40 && (!best || bd > (Math.max(0, r - 1) * EC) ** 2); r++) for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) { if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue; const c = egrid.get(i * 4096 + j); if (!c) continue;
      for (const ei of c) { const e = E[ei], a = N[e[0]], b = N[e[1]], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), px = a[0] + dx * u, pz = a[1] + dz * u, d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; const L = Math.sqrt(l2); best = { e: ei, a: e[0], b: e[1], x: px, z: pz, da: L * u * e[2], db: L * (1 - u) * e[2], off: Math.sqrt(d) }; } } }
    return best;
  };
  function route(ax, az, bx, bz) {
    const s = onto(ax, az), t = onto(bx, bz), mid = [];
    if (s && t && s.e !== t.e) {
      {
        dist.fill(1e9); prev.fill(-1); heap.length = 0; dist[s.a] = s.da; push(s.a, s.da); dist[s.b] = s.db; push(s.b, s.db); let left = 2;
        while (heap.length) { const [d, u] = pop(); if (d > dist[u]) continue; if ((u === t.a || u === t.b) && --left <= 0) break; for (const e of adj[u]) { const nd = d + e[1]; if (nd < dist[e[0]]) { dist[e[0]] = nd; prev[e[0]] = u; push(e[0], nd); } } }
        const end = dist[t.a] + t.da <= dist[t.b] + t.db ? t.a : t.b; if (dist[end] < 1e9) for (let u = end; u >= 0; u = prev[u]) mid.push(N[u]); mid.reverse();
      }
    }
    const raw = [[ax, az]]; if (s) raw.push([s.x, s.z]); for (const q of mid) raw.push(q); if (t) raw.push([t.x, t.z]); raw.push([bx, bz]);
    const pts = [raw[0]]; for (let i = 1; i < raw.length; i++) if (i === raw.length - 1 || Math.hypot(raw[i][0] - pts[pts.length - 1][0], raw[i][1] - pts[pts.length - 1][1]) > 0.5) pts.push(raw[i]);
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { pts, len };
  }
  // a walking line beside a driving route: each point is pushed sideways onto the nearest pavement
  function kerbPath(pts) {
    const out = [];
    for (let i = 1; i < pts.length; i++) { const ax = pts[i - 1][0], az = pts[i - 1][1], dx = pts[i][0] - ax, dz = pts[i][1] - az, L = Math.hypot(dx, dz); if (L < 0.5) continue; const ux = dx / L, uz = dz / L;
      for (let s = 0; s < L; s += 5) { const x = ax + ux * s, z = az + uz * s; let got = null; for (let d = 2; d < 24 && !got; d += 1) for (const g of [1, -1]) { const px = x + uz * d * g, pz = z - ux * d * g; if (world.kerb(px, pz) && !world.hit(px, pz, 0.6)) { got = [px + uz * g * 1.2, pz - ux * g * 1.2]; if (world.hit(got[0], got[1], 0.6)) got = [px, pz]; break; } } if (got && (!out.length || Math.hypot(got[0] - out[out.length - 1][0], got[1] - out[out.length - 1][1]) < 40)) out.push(got); } }
    return out.length > 1 ? out : pts;
  }

  // ---- places: kerbside points of named streets ----
  const cand = [], R = rng(2026), byStreet = new Map();
  for (const rd of D.r) { if (!rd.n || rd.c > 3 || rd.j) continue; for (let i = 0; i + 3 < rd.p.length; i += 2) { const ax = rd.p[i], az = rd.p[i + 1], bx = rd.p[i + 2], bz = rd.p[i + 3], L = Math.hypot(bx - ax, bz - az); if (L < 10) continue; const ux = (bx - ax) / L, uz = (bz - az) / L, o = rd.o ? 0 : rd.w / 4, x = (ax + bx) / 2 - uz * o, z = (az + bz) / 2 + ux * o; if (Math.max(Math.abs(x), Math.abs(z)) > D.R - 28 || Math.hypot(x, z) < rOut + 22 || world.kerb(x, z) || world.hit(x, z, 1.5)) continue; const c = { x, z, name: rd.n, c: rd.c, a: Math.atan2(ux, uz), k: R() }, key = plain(rd.n); cand.push(c); if (!byStreet.has(key)) byStreet.set(key, []); byStreet.get(key).push(c); } }
  const CORE = 672, core = c => Math.max(Math.abs(c.x), Math.abs(c.z)) <= CORE;
  const P = { etoile: { x: 0, z: rOut - 14, name: 'Place Charles de Gaulle', a: Math.PI / 2 } }, missing = [];
  for (const k in PLACES) {
    const [street, hx, hz] = PLACES[k], all = byStreet.get(plain(street)) || [...byStreet].filter(e => e[0].includes(plain(street))).flatMap(e => e[1]), inCore = all.filter(core);
    const list = typeof hx === 'number' || !inCore.length ? all : inCore; let pick = null;          /* 'mid' and 'far' are read on the quarter around the Étoile, where the story was written: the map has grown since */
    if (!list.length) { missing.push(k + ' (' + street + ')'); pick = cand[Math.floor(R() * cand.length)]; }
    else if (hx === 'far') pick = list.reduce((b, c) => (Math.hypot(c.x, c.z) > Math.hypot(b.x, b.z) ? c : b));
    else if (hx === 'mid' || hx === undefined) { const s = list.slice().sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)); pick = s[s.length >> 1]; }
    else pick = list.reduce((b, c) => (Math.hypot(c.x - hx, c.z - hz) < Math.hypot(b.x - hx, b.z - hz) ? c : b));
    P[k] = { x: pick.x, z: pick.z, name: pick.name, a: pick.a };
  }
  if (missing.length) console.warn('places without a street on this map:', missing.join(', '));
  // spots spread over the whole map, for the halos of the side jobs
  // (these stay in the quarter around the Étoile; `far` holds as many again in the rest of the map, for the jobs that send the player across town)
  cand.sort((a, b) => a.k - b.k); const spare = []; for (const gap of [150, 110, 80]) for (const c of cand) if (c.c <= 2 && core(c) && spare.length < 44 && !spare.some(p => Math.hypot(p.x - c.x, p.z - c.z) < gap)) spare.push(c);
  const far = []; for (const c of cand) if (c.c <= 2 && !core(c) && far.length < 90 && !far.some(p => Math.hypot(p.x - c.x, p.z - c.z) < 330) && !spare.some(p => Math.hypot(p.x - c.x, p.z - c.z) < 250)) far.push(c);
  const compass = (x, z) => ['au nord', 'au nord-est', 'à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest'][Math.round((Math.atan2(x, -z) / (Math.PI / 4)) + 8) % 8];

  // ---- GPS map: heading up, route in amber; only the streets in range are drawn ----
  const box = D.r.map(rd => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < rd.p.length; i += 2) { x0 = Math.min(x0, rd.p[i]); x1 = Math.max(x1, rd.p[i]); z0 = Math.min(z0, rd.p[i + 1]); z1 = Math.max(z1, rd.p[i + 1]); } return [x0, x1, z0, z1]; });
  // The small map breathes with the speed: close in at a walk or in traffic (110 m from the middle to the edge), wider as it goes faster so the next
  // turns show up in time (about 190 m at 55 km/h, 340 m flat out). Eased, and a little slower to close in than to open out, so braking does not make it pump.
  let zoomR = 0, zoomAt = 0;
  const zoom = v => {
    const t = Math.min(1, Math.abs(v || 0) / 40), want = 110 + 230 * t * t * (3 - 2 * t), now = performance.now(), dt = Math.min(1, (now - zoomAt) / 1000); zoomAt = now;
    if (!zoomR || dt >= 1) zoomR = want; else zoomR += (want - zoomR) * (1 - Math.exp(-dt / (want > zoomR ? 0.45 : 1.1)));
    return zoomR;
  };
  // the player's own bike on a map, when they are not on it: a light-blue badge with a small motorbike and a ring that breathes (s = size)
  const motoMark = (g, x, y, s = 1) => {
    const t = performance.now() / 280, pr = (10 + Math.sin(t) * 1.6) * s;
    g.save(); g.translate(x, y); g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = 'rgba(143,208,255,' + (0.62 - Math.sin(t) * 0.18) + ')'; g.lineWidth = 2 * s; g.beginPath(); g.arc(0, 0, pr + 5 * s, 0, 7); g.stroke();
    g.fillStyle = '#8fd0ff'; g.strokeStyle = '#0b0d12'; g.lineWidth = 2.6 * s; g.beginPath(); g.arc(0, 0, 11 * s, 0, 7); g.fill(); g.stroke();
    g.lineWidth = 1.8 * s; g.beginPath(); g.arc(-5.2 * s, 3.4 * s, 2.7 * s, 0, 7); g.stroke(); g.beginPath(); g.arc(5.2 * s, 3.4 * s, 2.7 * s, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(-5.2 * s, 3.4 * s); g.lineTo(-1.2 * s, -1.6 * s); g.lineTo(3.2 * s, -1.6 * s); g.lineTo(5.2 * s, 3.4 * s); g.moveTo(3.2 * s, -1.6 * s); g.lineTo(4.6 * s, -4.8 * s); g.stroke();
    g.restore();
  };
  function draw(g, size, S, o) {
    const range = o.range || zoom(S.v), sc = size / 2 / range, ca = Math.cos(S.a), sa = Math.sin(S.a), T = (x, z) => { const dx = x - S.x, dz = z - S.z; return [size / 2 + (-dx * ca + dz * sa) * sc, size * 0.62 - (dx * sa + dz * ca) * sc]; }, far = range * 1.7;
    g.clearRect(0, 0, size, size); g.save(); g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, 7); g.clip(); g.fillStyle = 'rgba(14,17,22,.82)'; g.fillRect(0, 0, size, size); g.lineCap = g.lineJoin = 'round';
    for (const pass of [0, 1]) D.r.forEach((rd, ri) => { const b = box[ri]; if (rd.c > 3 || (pass ? rd.c !== 1 : rd.c === 1) || b[0] > S.x + far || b[1] < S.x - far || b[2] > S.z + far || b[3] < S.z - far) return; g.strokeStyle = rd.c === 1 ? '#8b93a1' : rd.c === 2 ? '#596170' : '#3d4350'; g.lineWidth = Math.max(1.2, rd.w * sc * (rd.j ? 0.9 : 0.8)); g.beginPath(); for (let i = 0; i < rd.p.length; i += 2) { const p = T(rd.p[i], rd.p[i + 1]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke(); });
    if (o.route) { g.strokeStyle = '#ffb23f'; g.lineWidth = 3.4; g.beginPath(); o.route.forEach((q, i) => { const p = T(q[0], q[1]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke(); }
    for (const d of o.dots || []) { let p = T(d.x, d.z); const dx = p[0] - size / 2, dy = p[1] - size / 2, l = Math.hypot(dx, dy), m = size / 2 - (d.icon ? 20 * (d.s || 1) : 7); if (l > m) { if (d.near) continue; p = [size / 2 + dx / l * m, size / 2 + dy / l * m]; } if (d.icon === 'moto') { motoMark(g, p[0], p[1], d.s || 1); continue; } g.fillStyle = d.col; g.beginPath(); g.arc(p[0], p[1], d.r || 4.5, 0, 7); g.fill(); g.strokeStyle = '#0b0d12'; g.lineWidth = 1.5; g.stroke(); if (d.t) { g.fillStyle = '#0b0d12'; g.font = '800 ' + Math.round((d.r || 4.5) * 1.5) + 'px system-ui, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.t, p[0], p[1] + 0.5); } }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(size / 2, size * 0.62 - 9); g.lineTo(size / 2 + 6, size * 0.62 + 6); g.lineTo(size / 2, size * 0.62 + 3); g.lineTo(size / 2 - 6, size * 0.62 + 6); g.closePath(); g.fill(); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2; g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, 7); g.stroke();
  }
  return { route, kerbPath, places: P, spare, far, core: (x, z) => Math.max(Math.abs(x), Math.abs(z)) <= CORE, compass, draw, motoMark, nearest, nodes: N, missing, linked: main.reduce((n, v) => n + v, 0) };
}
