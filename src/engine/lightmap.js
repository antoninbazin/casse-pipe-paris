// The light of the town as one picture seen from above, painted once in a worker (light.js reads it).
import { cv } from './tex.js';

// ---------- the city seen from above: sky, lamps, shops ----------
// R lamps, G shop fronts, B sky seen (0..1), A height of the roofs (metres x 4); and in a second picture the side the light comes from
export function cityLight(D, touch) {
  const N = touch ? 1024 : 2048, half = D.R + 120, k = N / (2 * half), P = v => (v + half) * k, sheet = w => cv(w, w);
  // how built-up a place is: footprints in white, then blurred at two sizes by shrinking the picture and stretching it back
  const a = sheet(N), g = a.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = '#fff';
  for (const b of D.b) { if ((b.m || 0) > 6) continue; const p = b.p; g.beginPath(); g.moveTo(P(p[0]), P(p[1])); for (let i = 2; i < p.length; i += 2) g.lineTo(P(p[i]), P(p[i + 1])); g.closePath(); if (b.o) for (const h of b.o) { g.moveTo(P(h[0]), P(h[1])); for (let i = 2; i < h.length; i += 2) g.lineTo(P(h[i]), P(h[i + 1])); g.closePath(); } g.fill('evenodd'); }
  const ha = sheet(N), hg = ha.getContext('2d', { willReadFrequently: true }); hg.fillStyle = '#000'; hg.fillRect(0, 0, N, N); for (const b of D.b) { if ((b.m || 0) > 6) continue; const p = b.p, v = Math.max(8, Math.min(255, Math.round((b.h || 18) * 4))); hg.fillStyle = hg.strokeStyle = `rgb(${v},${v},${v})`; hg.lineWidth = 0.7; hg.beginPath(); hg.moveTo(P(p[0]), P(p[1])); for (let i = 2; i < p.length; i += 2) hg.lineTo(P(p[i]), P(p[i + 1])); hg.closePath(); hg.fill(); hg.stroke(); } const tall = hg.getImageData(0, 0, N, N).data;
  const blur = (f, src = a) => { const n = Math.round(N / f), s = sheet(n), q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, n, n); const o = sheet(N), r = o.getContext('2d', { willReadFrequently: true }); r.imageSmoothingQuality = 'high'; r.drawImage(s, 0, 0, N, N); return r.getImageData(0, 0, N, N).data; };
  const near = blur(touch ? 2 : 3), wide = blur(touch ? 7 : 13), out = new Uint8Array(N * N * 4), dir = new Float32Array(N * N * 2), lum = new Float32Array(N * N);
  // the roadway itself, lit from end to end by the tall lamps of the avenues: brighter where the street is wide
  const rc = sheet(N), rg = rc.getContext('2d'); rg.fillStyle = '#000'; rg.fillRect(0, 0, N, N); rg.lineCap = rg.lineJoin = 'round'; for (const rd of D.r) { if (rd.c > 3 || !rd.n) continue; const v = rd.c === 1 ? 118 : rd.c === 2 ? 92 : 62; rg.strokeStyle = `rgb(${v},${v},${v})`; rg.lineWidth = (rd.w + 3) * k; rg.beginPath(); rg.moveTo(P(rd.p[0]), P(rd.p[1])); for (let i = 2; i < rd.p.length; i += 2) rg.lineTo(P(rd.p[i]), P(rd.p[i + 1])); rg.stroke(); } const road = blur(touch ? 2 : 3, rc);
  const R = 13 * k, Ri = Math.ceil(R);
  for (let i = 0; i < D.l.length; i += 2) { const cx = P(D.l[i]), cz = P(D.l[i + 1]), x0 = Math.round(cx), z0 = Math.round(cz); for (let dz = -Ri; dz <= Ri; dz++) for (let dx = -Ri; dx <= Ri; dx++) { const x = x0 + dx, z = z0 + dz; if (x < 0 || z < 0 || x >= N || z >= N) continue; const ux = (cx - x) / k, uz = (cz - z) / k, d2 = ux * ux + uz * uz; if (d2 > 169) continue; const e = 1 - d2 / 169, w = e * e * 30 / (30 + d2), q = z * N + x; lum[q] += w; dir[q * 2] += w * ux; dir[q * 2 + 1] += w * uz; } }
  for (let q = 0; q < N * N; q++) { const o = q * 4, n = near[o] / 255, v = wide[o] / 255, sky = Math.max(0.2, 1 - 0.55 * Math.pow(v, 0.8) - 0.32 * n), l = Math.min(1, lum[q] * 0.68 + road[o] / 255 * 0.62), dl = Math.hypot(dir[q * 2], dir[q * 2 + 1]) || 1, m = Math.min(1, dl / (lum[q] * 5 + 0.01));
    out[o] = l * 255; out[o + 1] = Math.max(0, Math.min(1, n * (1 - n) * 4 - 0.12)) * 255; out[o + 2] = sky * 255; out[o + 3] = tall[o]; lum[q] = m; dir[q * 2] /= dl; dir[q * 2 + 1] /= dl; }
  const D2 = N / 2, dd = new Uint8Array(D2 * D2 * 4); for (let z = 0; z < D2; z++) for (let x = 0; x < D2; x++) { const q = (z * 2 + 1) * N + x * 2 + 1, o = (z * D2 + x) * 4; dd[o] = (dir[q * 2] * lum[q] * 0.5 + 0.5) * 255; dd[o + 1] = (dir[q * 2 + 1] * lum[q] * 0.5 + 0.5) * 255; dd[o + 3] = 255; }
  return { map: out, n: N, side: dd, half };
}
