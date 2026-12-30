// Street furniture from Poly Haven (CC0): keep the useful parts, simplify the meshes for a game, shrink the pictures to WebP and pack
// everything into one binary file, public/props.glb (one named node per prop). Run by hand when a prop is added:
//   node tools/props.mjs <folder with the downloaded glTF models> <folder with lamp.glb, bench.glb, bin.glb>
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, flatten, join, prune, dedup, textureCompress, quantize, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'fs';
const sharp = (await import(process.env.SHARP || 'sharp')).default, SRC = process.argv[2], OLD = process.argv[3], OUT = new URL('../public/props.glb', import.meta.url).pathname; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), all = new Document();
async function make(file, name, o = {}) {
  const doc = await io.read(file), root = doc.getRoot();
  for (const n of root.listNodes()) if (n.getMesh() && ((o.keep && !o.keep.test(n.getName())) || (o.drop && o.drop.test(n.getName())))) n.setMesh(null);
  for (const m of root.listMaterials()) { if (!o.normal) m.setNormalTexture(null); m.setOcclusionTexture(null); if (!o.rough) { m.setMetallicRoughnessTexture(null); if (!o.keepPbr) { m.setMetallicFactor(o.metal || 0); m.setRoughnessFactor(o.roughness ?? 0.75); } } }
  await doc.transform(prune(), flatten(), join({ keepNamed: false }), weld(), ...(o.ratio ? [simplify({ simplifier: MeshoptSimplifier, ratio: o.ratio, error: o.error || 0.03 })] : []), prune(), dedup(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [o.size || 256, o.size || 256], quality: o.q || 72, slots: /^(?!normal)/ }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [o.nsize || 256, o.nsize || 256], quality: 80, slots: /^normal/ }));
  let tris = 0, tex = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) tris += p.getIndices().getCount() / 3; for (const t of root.listTextures()) tex += t.getImage().byteLength;
  // one node, named: the loader finds each prop by its name
  const scene = root.listScenes()[0], top = doc.createNode(name); for (const n of scene.listChildren()) { scene.removeChild(n); top.addChild(n); } scene.addChild(top);
  console.log(name.padEnd(10), Math.round(tris), 'triangles,', root.listMaterials().length, 'materials,', Math.round(tex / 1024), 'KB of pictures');
  mergeDocuments(all, doc);
}
for (const n of ['lamp', 'bench', 'bin']) await make(`${OLD}/${n}.glb`, n, { normal: n !== 'bin', rough: 1, size: n === 'lamp' ? 256 : 256, nsize: 256 });
const P = n => `${SRC}/${n}/${n}.gltf`;
await make(P('planter_box_02'), 'planter', { ratio: 0.035, error: 0.06, size: 256 });
await make(P('utility_box_02'), 'cabinet', { ratio: 0.05, error: 0.05, size: 256, roughness: 0.55, metal: 0.2 });
await make(P('trashbag'), 'trash', { ratio: 0.06, error: 0.06, size: 128, normal: 1, nsize: 256, roughness: 0.3 });
await make(P('covered_car'), 'covered', { ratio: 0.1, error: 0.03, size: 512, normal: 1, nsize: 512, roughness: 0.8 });
await make(P('concrete_road_barrier'), 'barrier', { ratio: 0.006, error: 0.08, size: 256, normal: 1, nsize: 256 });
await make(P('cardboard_box_01'), 'carton', { ratio: 0.02, error: 0.06, size: 256 });
const root = all.getRoot(), sc = root.listScenes(), first = sc[0]; for (const s of sc.slice(1)) { for (const n of s.listChildren()) { s.removeChild(n); first.addChild(n); } s.dispose(); }
await all.transform(dedup(), quantize(), unpartition()); await io.write(OUT, all); console.log('props.glb', Math.round(fs.statSync(OUT).size / 1024), 'KB');
