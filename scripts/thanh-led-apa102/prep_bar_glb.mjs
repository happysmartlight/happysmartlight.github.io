// KiCad GLB (export chỉ có pad + chữ in + phủ hàn + phíp + linh kiện, KHÔNG có đường mạch / vùng đồng / via)
// -> GLB cho trình xem 3D của happysmartlight.github.io (src/components/board3d).
//
// Chạy từ thư mục có @gltf-transform (vd D:\Github\hsl-2x-pro-video), đọc script qua stdin:
//   SRC=raw.glb OUT=web.glb node --input-type=module < prep_bar_glb.mjs
//
// 1. Đặt tên 6 lớp bo theo độ cao y (không theo số thứ tự KiCad): CU_PADS, SILK_TOP, SILK_BOT, MASK_TOP, MASK_BOT, SUBSTRATE.
// 2. Gộp các mảnh nhỏ trong mỗi linh kiện (mỗi LED từ KiCad là ~90 primitive), gộp lưới trùng nhau,
//    rồi dùng EXT_mesh_gpu_instancing: 320 LED + 320 tụ chỉ còn vài lệnh vẽ.
// 3. Nén Meshopt. Three.js cần MeshoptDecoder để nạp.
import {NodeIO} from '@gltf-transform/core';
import {EXTMeshGPUInstancing, EXTMeshoptCompression, KHRMeshQuantization} from '@gltf-transform/extensions';
import {dedup, getBounds, instance, join, meshopt, prune} from '@gltf-transform/functions';
import {MeshoptEncoder} from 'meshoptimizer';

const {SRC, OUT} = process.env;
if (!SRC || !OUT) throw new Error('Cần SRC và OUT');

await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions([EXTMeshGPUInstancing, EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({'meshopt.encoder': MeshoptEncoder});
const doc = await io.read(SRC);
const root = doc.getRoot();

// --- 1. tên lớp bo
const layers = root.listNodes().filter((n) => /^=>\[0:1:1:\d+\]$/.test(n.getName()));
if (layers.length !== 6) throw new Error(`Cần 6 lớp bo, tệp có ${layers.length}: ${layers.map((n) => n.getName())}`);
const info = layers.map((n) => {
  const b = getBounds(n);
  return {n, y0: b.min[1] * 1000, y1: b.max[1] * 1000, prims: n.getMesh().listPrimitives().length};
});
const flat = info.filter((l) => l.y1 - l.y0 < 0.01);
const thick = info.filter((l) => l.y1 - l.y0 >= 0.01);
// Hai lớp dày: phíp (một primitive lớn, 0..1.51 mm) và pad (cả hai mặt, rất nhiều primitive).
if (thick.length !== 2 || flat.length !== 4) throw new Error('Không nhận ra lớp bo: ' + JSON.stringify(info.map(({y0, y1, prims}) => ({y0, y1, prims}))));
thick.sort((a, b) => a.prims - b.prims);
thick[0].n.setName('SUBSTRATE');
thick[1].n.setName('CU_PADS');
// Phủ hàn nằm sát phíp, chữ in nằm ngoài cùng: trên = y lớn nhất, dưới = y nhỏ nhất.
flat.sort((a, b) => a.y0 - b.y0);
flat[0].n.setName('SILK_BOT');
flat[1].n.setName('MASK_BOT');
flat[2].n.setName('MASK_TOP');
flat[3].n.setName('SILK_TOP');
for (const l of info) console.log(l.n.getName().padEnd(10), 'y', l.y0.toFixed(3), l.y1.toFixed(3), 'prims', l.prims);

const sub = getBounds(thick[0].n);
console.log('BOARD bbox mm x', (sub.min[0] * 1000).toFixed(3), (sub.max[0] * 1000).toFixed(3), 'z', (sub.min[2] * 1000).toFixed(3), (sub.max[2] * 1000).toFixed(3));

// --- 2. gộp + instancing
await doc.transform(dedup(), join({keepNamed: true}), dedup(), instance({min: 2}), prune());

// --- 3. nén
await doc.transform(meshopt({encoder: MeshoptEncoder, level: 'medium'}));
await io.write(OUT, doc);

let draws = 0;
for (const n of root.listNodes()) if (n.getMesh()) draws += n.getMesh().listPrimitives().length;
const names = root.listNodes().map((n) => n.getName()).filter(Boolean);
console.log('nodes', root.listNodes().length, 'meshes', root.listMeshes().length, 'draw calls ~', draws);
console.log('named:', names.slice(0, 20).join(' '), names.length > 20 ? `... (${names.length})` : '');
