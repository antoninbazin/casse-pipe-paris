// Street furniture from Poly Haven (CC0): keep the useful parts, simplify the meshes for a game, pack each prop into one small .glb
import { NodeIO } from '@gltf-transform/core';
import { weld, simplify, flatten, join, prune, dedup } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'fs';
const SRC = '/home/claude/assets/work/', OUT = new URL('../public/props/', import.meta.url).pathname; fs.mkdirSync(OUT, { recursive: true }); await MeshoptSimplifier.ready;
const io = new NodeIO();
async function make(id, out, o) {
  const doc = await io.read(`${SRC}${id}/${id}.gltf`), root = doc.getRoot();
  for (const n of root.listNodes()) { if (o.keep && !o.keep.includes(n.getName())) { n.dispose(); continue; } if (o.edit) o.edit(n); if (o.shift) { const t = n.getTranslation(); n.setTranslation([t[0] + o.shift[0], t[1] + o.shift[1], t[2] + o.shift[2]]); } }
  for (const m of root.listMaterials()) if (o.noNormal && o.noNormal.test(m.getName())) m.setNormalTexture(null);
  await doc.transform(prune(), flatten(), join(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: o.ratio, error: o.error || 0.05 }), prune(), dedup());
  let tris = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) tris += p.getIndices().getCount() / 3;
  await io.write(OUT + out + '.glb', doc); console.log(out, tris, 'triangles,', root.listMeshes().length, 'mesh(es),', root.listMaterials().length, 'material(s),', Math.round(fs.statSync(OUT + out + '.glb').size / 1024), 'KB');
}
await make('street_lamp_01', 'lamp', { ratio: 0.02, error: 0.035 });
await make('modular_street_seating', 'bench', { keep: ['crossbar', 'legs_double', 'legs_single', 'suspended_support_01', 'back_support_r', 'back_support_l', 'arm_rest_01', 'arm_rest_02', 'seat', 'seat_back'], shift: [1.16, 0, 0], ratio: 0.05, error: 0.05, noNormal: /armrests|supports/ });
await make('metal_trash_can', 'bin', { keep: ['metal_trash_can', 'metal_trash_can_lid', 'metal_trash_can_handle_left', 'metal_trash_can_handle_right'], shift: [-0.5, 0, 0], ratio: 0.08, error: 0.02, edit: n => { if (n.getName() === 'metal_trash_can_lid') { n.setRotation([0, 0, 0, 1]); n.setTranslation([0.5, 0.93, 0]); } } });
