// KiCad GLB của HSL 2X PRO 1S (export CHỈ có pad + chữ in + phủ hàn + phíp + linh kiện, KHÔNG có đường mạch / vùng đồng / via)
// -> GLB cho trình xem 3D (src/components/board3d), khoá "hsl2x-pro-1s".
//
// 1. Xuất từ KiCad (bản sao bo, không chạy trong repo mạch khi KiCad đang mở):
//      kicad-cli pcb export glb --force --subst-models --no-dnp --include-pads --include-silkscreen --include-soldermask -o raw.glb ARGB_HSL.kicad_pcb
// 2. Chạy từ thư mục có @gltf-transform (vd D:\Github\hsl-2x-pro-video), đọc script qua stdin:
//      SRC=raw.glb OUT=public/models/hsl2x-pro-1s.glb node --input-type=module < prep_glb.mjs
//
// Khác prep_bar_glb.mjs (thanh LED): KHÔNG dùng instancing, mỗi linh kiện giữ một node mang ký hiệu sơ đồ (U4, J1, BTN1, ...)
// để nút "Tách linh kiện" và điểm chú thích bám theo từng linh kiện.
import {NodeIO} from '@gltf-transform/core';
import {EXTMeshoptCompression, KHRMeshQuantization} from '@gltf-transform/extensions';
import {dedup, getBounds, join, meshopt, prune} from '@gltf-transform/functions';
import {MeshoptEncoder} from 'meshoptimizer';

const {SRC, OUT} = process.env;
if (!SRC || !OUT) throw new Error('Cần SRC và OUT');

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({'meshopt.encoder': MeshoptEncoder});
const doc = await io.read(SRC);
const root = doc.getRoot();

// --- 1. tên 6 lớp bo theo độ dày và độ cao y (số thứ tự KiCad đổi theo từng bo)
const layers = root.listNodes().filter((n) => /^=>\[0:1:1:\d+\]$/.test(n.getName()));
if (layers.length !== 6) throw new Error(`Cần 6 lớp bo (có đường mạch / via trong tệp?), tệp có ${layers.length}: ${layers.map((n) => n.getName())}`);
const info = layers.map((n) => {
  const b = getBounds(n);
  return {n, y0: b.min[1] * 1000, y1: b.max[1] * 1000, prims: n.getMesh().listPrimitives().length};
});
const flat = info.filter((l) => l.y1 - l.y0 < 0.01);
const thick = info.filter((l) => l.y1 - l.y0 >= 0.01);
if (thick.length !== 2 || flat.length !== 4) throw new Error('Không nhận ra lớp bo: ' + JSON.stringify(info.map(({y0, y1, prims}) => ({y0, y1, prims}))));
// Hai lớp dày: phíp (ít primitive) và pad (cả hai mặt, rất nhiều primitive).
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

const mm = (v) => (v * 1000).toFixed(3);
const sub = getBounds(thick[0].n);
console.log('PHÍP  bbox mm x', mm(sub.min[0]), mm(sub.max[0]), 'z', mm(sub.min[2]), mm(sub.max[2]));
const all = getBounds(root.listScenes()[0]);
console.log('TOÀN BỘ bbox mm x', mm(all.min[0]), mm(all.max[0]), 'y', mm(all.min[1]), mm(all.max[1]), 'z', mm(all.min[2]), mm(all.max[2]));

// --- 2. gộp các mảnh nhỏ trong từng linh kiện, giữ node có tên
await doc.transform(dedup(), join({keepNamed: true}), prune());

// --- 3. nén Meshopt. Three.js cần MeshoptDecoder để nạp.
await doc.transform(meshopt({encoder: MeshoptEncoder, level: 'medium'}));
await io.write(OUT, doc);

let draws = 0;
for (const n of root.listNodes()) if (n.getMesh()) draws += n.getMesh().listPrimitives().length;
const scene = root.listScenes()[0];
const top = scene.listChildren().flatMap((n) => (n.getName() ? [n] : n.listChildren()));
console.log('nodes', root.listNodes().length, 'meshes', root.listMeshes().length, 'draw calls ~', draws);
console.log('node cấp bo:', top.map((n) => n.getName()).join(' '));
