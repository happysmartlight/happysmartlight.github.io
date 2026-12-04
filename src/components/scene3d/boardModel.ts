// Bo mạch thật (GLB của trình xem 3D) cho các cảnh trang chủ: cùng cách đổi vật liệu với board3d/engine.ts.
// Chỉ được import từ các scene3d/*Engine (nạp bằng import() động), để three.js không vào gói chính.
import { Color, Group, MeshPhysicalMaterial, MeshStandardMaterial, type BufferGeometry, type Material, type Mesh, type Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { BoardConfig } from "../board3d/boards";

export interface Owned {
  geometries: BufferGeometry[];
  materials: Material[];
}

export interface BoardMats {
  pad: MeshStandardMaterial;
  mask: MeshPhysicalMaterial;
  silk: MeshStandardMaterial;
  substrate: MeshStandardMaterial;
}

/**
 * Phủ hàn trắng, pad mạ vàng, chữ in đen (giống bo thật). Dùng chung cho mọi bo cùng màu của một cảnh.
 * Có board / variant: lấy bề mặt pad và màu phiên bản (vd thanh LED bản mạch đen) như trình xem 3D.
 */
export function boardMaterials(owned: Owned, board?: BoardConfig, variant?: string): BoardMats {
  const pad = new MeshStandardMaterial(board?.padFinish ?? { color: "#f3cf74", metalness: 0.7, roughness: 0.42 });
  const mask = new MeshPhysicalMaterial({ color: "#f4f3ee", roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const silk = new MeshStandardMaterial({ color: "#0b0b0d", roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const substrate = new MeshStandardMaterial({ color: "#e9e6da", roughness: 0.8 });
  const v = variant ? board?.variants?.find((x) => x.id === variant) : undefined;
  if (v) {
    mask.color.set(v.mask);
    mask.roughness = v.maskRoughness ?? 0.42;
    mask.clearcoat = v.maskClearcoat ?? 0.35;
    mask.envMapIntensity = v.maskEnv ?? 1;
    silk.color.set(v.silk);
    if (v.substrate) substrate.color.set(v.substrate);
  }
  owned.materials.push(pad, mask, silk, substrate);
  return { pad, mask, silk, substrate };
}

/**
 * Gắn bo (scene của GLB) vào parent: 1 đơn vị = 10 mm, tâm bo ở gốc, mặt trước hướng +Y (giống boards.ts).
 * Thay vật liệu gốc bằng vật liệu dùng chung + vật liệu linh kiện; trả về nhóm ngoài cùng (để dọn khi dispose).
 */
export function buildBoard(root: Object3D, board: BoardConfig, parent: Object3D, mats: BoardMats, owned: Owned): Group {
  const ledColor = board.powerLedColor ?? "#22ff66";
  const ledOn = new MeshStandardMaterial({ color: ledColor, emissive: ledColor, emissiveIntensity: 5, roughness: 0.4 });
  owned.materials.push(ledOn);
  const old = new Set<Material>();
  const hsl = { h: 0, s: 0, l: 0 };
  const comp = (name: string, src: MeshStandardMaterial) => {
    const color = src.color ? src.color.clone() : new Color("#888888");
    color.getHSL(hsl);
    if (name === board.powerLed && hsl.h > 0.25 && hsl.h < 0.45) return ledOn;
    const m = new MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05 });
    owned.materials.push(m);
    if (name === "U4" && hsl.l > 0.95) {
      m.color.set("#b9bdc4");
      m.metalness = 1;
      m.roughness = 0.36;
    } else if (!/^C\d+$/.test(name) && hsl.s > 0.35 && hsl.h > 0.08 && hsl.h < 0.14 && hsl.l > 0.3) {
      m.metalness = 1;
      m.roughness = 0.3;
    } else if (board.whitePlastic && hsl.s < 0.25 && hsl.l > 0.9) {
      // Thân LED trắng là nhựa (giống trình xem 3D).
      m.color.set("#e8e1cf");
      m.roughness = 0.45;
    } else if (hsl.s < 0.25 && hsl.l > 0.45) {
      m.metalness = 0.95;
      m.roughness = 0.34;
    } else if (hsl.l < 0.12) m.roughness = 0.6;
    return m;
  };
  const outer = new Group();
  outer.scale.setScalar(100);
  const inner = new Group();
  inner.position.set(-board.center[0], -board.center[1], -board.center[2]);
  inner.add(root);
  outer.add(inner);
  parent.add(outer);
  const container = root.getObjectByName("SUBSTRATE")?.parent ?? root;
  for (const obj of container.children) {
    const name = obj.name;
    obj.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => old.add(m));
      owned.geometries.push(mesh.geometry);
      if (name.startsWith("CU_")) mesh.material = mats.pad;
      else if (name.startsWith("MASK")) mesh.material = mats.mask;
      else if (name.startsWith("SILK")) {
        mesh.material = mats.silk;
        mesh.renderOrder = 1;
      } else if (name === "SUBSTRATE") mesh.material = mats.substrate;
      else mesh.material = comp(name, mesh.material as MeshStandardMaterial);
    });
  }
  old.forEach((m) => m.dispose());
  return outer;
}

/**
 * Nạp nhiều bo cùng lúc (mats riêng từng bo nếu có, vd thanh LED bản mạch đen); onDone khi tất cả đã gắn xong. isAlive() sai (đã dispose / đã lỗi) thì bỏ qua kết quả.
 * Trả về danh sách nhóm ngoài cùng của các bo (điền dần khi nạp xong).
 */
export function loadBoards(
  list: { board: BoardConfig; parent: Object3D; mats?: BoardMats }[],
  mats: BoardMats,
  owned: Owned,
  isAlive: () => boolean,
  onDone: () => void,
  onError: (error: unknown) => void,
): Group[] {
  const roots: Group[] = [];
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  let pending = list.length;
  for (const { board, parent, mats: own } of list)
    loader.load(
      board.src,
      (gltf) => {
        if (!isAlive()) return;
        try {
          roots.push(buildBoard(gltf.scene, board, parent, own ?? mats, owned));
        } catch (error) {
          onError(error);
          return;
        }
        if (--pending === 0) onDone();
      },
      undefined,
      onError,
    );
  return roots;
}

/** Dọn hình học của các bo đã nạp (vật liệu nằm trong owned). */
export function disposeBoards(roots: Object3D[]) {
  for (const root of roots)
    root.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) mesh.geometry.dispose();
    });
}
