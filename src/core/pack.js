// The map file. paris.json (8 MB of text, 2.8 MB compressed) became paris.bin: every coordinate on a 5 cm grid, written as the difference
// with the point before it, in as few bytes as it takes, everything gzipped once and for all (1.1 MB). pack() runs in tools/build-data.js,
// unpack() at the start of the game; both sides give the same object D: { c, R, w, b, r, s, g, t, l, x, f }.
const Q = 0.05, STREAMS = 6;                                            // streams: counts, x, z, heights and widths, angles, flags
const round = v => Math.round(v * 100) / 100;

export function pack(D) {
  const S = Array.from({ length: STREAMS }, () => []), put = (k, v) => { v = v < 0 ? -v * 2 - 1 : v * 2; const o = S[k]; while (v > 127) { o.push(v & 127 | 128); v = Math.floor(v / 128); } o.push(v); };
  let lx = 0, lz = 0; const names = [''], nid = new Map([['', 0]]);
  const pt = (x, z) => { x = Math.round(x / Q); z = Math.round(z / Q); put(1, x - lx); put(2, z - lz); lx = x; lz = z; }, ring = p => { put(0, p.length / 2); for (let i = 0; i < p.length; i += 2) pt(p[i], p[i + 1]); }, holes = o => { put(5, (o || []).length); (o || []).forEach(ring); };
  // points without an order of their own are walked cell by cell: neighbours are close, differences stay small
  const near = (flat, n) => { const a = []; for (let i = 0; i < flat.length; i += n) a.push(flat.slice(i, i + n)); return a; };
  put(0, D.b.length); for (const b of D.b) { ring(b.p); holes(b.o); put(3, Math.round(b.h * 10)); put(3, Math.round((b.m || 0) * 10)); put(5, (b.k || 0) + 4 * (b.y || 0)); }
  put(0, D.r.length); for (const r of D.r) { ring(r.p); put(3, Math.round(r.w * 10)); if (!nid.has(r.n)) { nid.set(r.n, names.length); names.push(r.n); } put(0, nid.get(r.n)); put(5, r.c); put(5, r.l); put(5, (r.o ? 1 : 0) + (r.j ? 2 : 0) + (r.br ? 4 : 0)); }
  for (const k of ['s', 'w']) { put(0, D[k].length); for (const q of D[k]) { ring(q.p); holes(q.o); if (k === 'w') put(5, q.d ? 1 : 0); } }
  put(0, D.g.length); D.g.forEach(ring);
  { const a = near(D.t, 3); put(0, a.length); for (const [x, z, h] of a) { pt(x, z); put(3, Math.round((h || 0) * 5)); } }
  for (const k of ['l', 'f']) { const a = near(D[k], 2); put(0, a.length); for (const [x, z] of a) pt(x, z); }
  { const a = near(D.x, 4); put(0, a.length); for (const [x, z, q, w] of a) { pt(x, z); put(4, Math.round(q * 100)); put(3, Math.round(w * 10)); } }
  const enc = new TextEncoder().encode(JSON.stringify({ c: D.c, R: D.R, names })), head = new Uint32Array([0x32505043, enc.length, ...S.map(s => s.length)]), out = new Uint8Array(head.byteLength + enc.length + S.reduce((n, s) => n + s.length, 0));
  out.set(new Uint8Array(head.buffer)); let o = head.byteLength; out.set(enc, o); o += enc.length; for (const s of S) { out.set(s, o); o += s.length; } return out;
}

export function unpack(U) {
  const dv = new DataView(U.buffer, U.byteOffset, U.byteLength); if (dv.getUint32(0, true) !== 0x32505043) throw new Error('fichier de carte illisible');
  const jl = dv.getUint32(4, true), at = []; let o = 8 + STREAMS * 4; const J = JSON.parse(new TextDecoder().decode(U.subarray(o, o + jl))); o += jl; for (let k = 0; k < STREAMS; k++) { at.push(o); o += dv.getUint32(8 + k * 4, true); }
  const get = k => { let p = at[k], v = 0, m = 1, c; do { c = U[p++]; v += (c & 127) * m; m *= 128; } while (c > 127); at[k] = p; return v & 1 ? -(v + 1) / 2 : v / 2; };
  let lx = 0, lz = 0; const list = f => { const n = get(0), a = new Array(n); for (let i = 0; i < n; i++) a[i] = f(i); return a; };
  const ring = () => { const n = get(0), a = new Array(n * 2); for (let i = 0; i < n; i++) { lx += get(1); lz += get(2); a[i * 2] = round(lx * Q); a[i * 2 + 1] = round(lz * Q); } return a; }, holes = () => { const n = get(5); if (!n) return undefined; const a = []; for (let i = 0; i < n; i++) a.push(ring()); return a; };
  const D = { c: J.c, R: J.R };
  D.b = list(() => { const b = { p: ring(), o: holes(), h: get(3) / 10 }, m = get(3), f = get(5); if (m) b.m = m / 10; b.k = f & 3; b.y = f >> 2; return b; });
  D.r = list(() => { const r = { p: ring(), w: get(3) / 10, n: J.names[get(0)], c: get(5), l: get(5) }, f = get(5); r.o = f & 1; r.j = f >> 1 & 1; if (f & 4) r.br = 1; return r; });
  for (const k of ['s', 'w']) D[k] = list(() => { const q = { p: ring(), o: holes() }; if (k === 'w') q.d = get(5); return q; });
  D.g = list(ring);
  const flat = (n, f) => { const N = get(0), a = new Array(N * n); for (let i = 0; i < N; i++) { lx += get(1); lz += get(2); a[i * n] = round(lx * Q); a[i * n + 1] = round(lz * Q); if (f) f(a, i * n); } return a; };
  D.t = flat(3, (a, i) => { a[i + 2] = get(3) / 5; }); D.l = flat(2); D.f = flat(2); D.x = flat(4, (a, i) => { a[i + 2] = get(4) / 100; a[i + 3] = get(3) / 10; });
  return D;
}

/* What the site serves is gzip inside the file itself (a host does not compress a .bin on the way): the browser undoes it as it arrives.
   progress(done 0..1) follows the download. */
// the file as it is once unzipped; load() also reads it
export async function bytes(url, progress, inflate) {
  const res = await fetch(url); if (!res.ok) throw new Error(url + ' : ' + res.status); const total = +res.headers.get('content-length') || 1.2e6, parts = []; let n = 0;
  if (res.body && res.body.getReader) { const rd = res.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (progress) progress(Math.min(1, n / total)); } } else parts.push(new Uint8Array(await res.arrayBuffer()));
  const blob = new Blob(parts), head = new Uint8Array(await blob.slice(0, 2).arrayBuffer()); if (head[0] !== 0x1f || head[1] !== 0x8b) return new Uint8Array(await blob.arrayBuffer());        // (already inflated on the way)
  if (typeof DecompressionStream !== 'undefined') return new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return inflate(new Uint8Array(await blob.arrayBuffer()));
}
export const load = async (url, progress, inflate) => unpack(await bytes(url, progress, inflate));
