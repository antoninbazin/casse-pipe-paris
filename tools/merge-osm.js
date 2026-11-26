// Merges the OpenStreetMap API tiles of data/osm2 into one compact extract: only what tools/build-data.js reads
// (buildings and their parts, streets, greenery, water, single trees, lamps, lights, crossings), each element once.
const fs = require('fs'), path = require('path'), dir = process.argv[2] || path.join(__dirname, '../data/osm2'), out = process.argv[3] || path.join(__dirname, '../data/paris-wide.json');
const N = new Map(), W = new Map(), Rl = new Map();
const wayOk = t => t && (t.building || t['building:part'] || t.highway || t.landuse === 'grass' || t.landuse === 'flowerbed' || t.landuse === 'forest' || t.landuse === 'railway' || t.leisure === 'garden' || t.leisure === 'park' || t.natural === 'water' || t.natural === 'wood' || t.waterway || t.man_made === 'bridge');
const relOk = t => t && t.type === 'multipolygon' && (t.building || t['building:part'] || t.natural === 'water' || t.waterway || t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'forest' || t.natural === 'wood');
const nodeOk = t => t && (t.natural === 'tree' || t.highway === 'street_lamp' || t.highway === 'traffic_signals' || t.highway === 'crossing' || t.man_made === 'obelisk' || t.historic === 'monument' || t.amenity === 'fountain');
for (const f of fs.readdirSync(dir).filter(f => /^t\d+\.json$/.test(f)).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  for (const e of d.elements) { if (e.type === 'node') { if (!N.has(e.id)) N.set(e.id, e); } else if (e.type === 'way') { if (!W.has(e.id)) W.set(e.id, e); } else if (e.type === 'relation') { if (!Rl.has(e.id)) Rl.set(e.id, e); } }
}
const keepW = new Set(), rels = [];
for (const r of Rl.values()) if (relOk(r.tags)) { rels.push({ type: 'relation', id: r.id, tags: r.tags, members: r.members.filter(m => m.type === 'way').map(m => ({ type: 'way', ref: m.ref, role: m.role })) }); for (const m of r.members) if (m.type === 'way' && W.has(m.ref)) keepW.add(m.ref); }
for (const w of W.values()) if (wayOk(w.tags)) keepW.add(w.id);
const keepN = new Set(), ways = []; for (const id of keepW) { const w = W.get(id); ways.push({ type: 'way', id, nodes: w.nodes, tags: w.tags }); for (const n of w.nodes) keepN.add(n); }
const nodes = []; for (const n of N.values()) { const tagged = nodeOk(n.tags); if (keepN.has(n.id) || tagged) nodes.push(tagged || (n.tags && n.tags.highway) ? { type: 'node', id: n.id, lat: n.lat, lon: n.lon, tags: n.tags } : { type: 'node', id: n.id, lat: n.lat, lon: n.lon }); }
{ const txt = JSON.stringify({ elements: nodes.concat(ways, rels) }); fs.writeFileSync(out, txt); fs.writeFileSync(out + '.gz', require('zlib').gzipSync(txt, { level: 9 })); }          // the .gz is the one kept in the repository and read by build-data.js
console.log('nodes', N.size, '->', nodes.length, '| ways', W.size, '->', ways.length, '| relations', Rl.size, '->', rels.length, '|', (fs.statSync(out).size / 1048576).toFixed(1) + ' MB');
