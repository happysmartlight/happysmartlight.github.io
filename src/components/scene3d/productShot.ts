// Cảnh chụp ảnh sản phẩm (ảnh thẻ, ảnh chia sẻ, ảnh trang chi tiết) từ chính mô hình 3D của trang chủ:
//  - matrix: tấm ma trận LED tự dựng (productModels.ts).
//  - poi: thanh Super LED APA102 thật (GLB "thanh-led-apa102", bản mạch đen) có LED sáng.
// Chỉ dùng trong scripts/scene3d-posters.html (công cụ dev), trang web không nạp file này.
import {
  AdditiveBlending,
  AmbientLight,
  CanvasTexture,
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  Vector3,
  type Object3D,
} from "three";
import type { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { BOARDS } from "../board3d/boards";
import { boardMaterials, disposeBoards, loadBoards, type Owned } from "./boardModel";
import { BLUE, PINK, PURPLE, buildEnvironment, dotTexture, dust, ledLayer, ledPointsMaterial, makeBloom, makeRenderer, setLedScale, type LedLayer } from "./common";
import { buildBarLeds, buildMatrixPanel } from "./productModels";

export type ShotProduct = "matrix" | "poi";

interface View {
  /** Điểm nhìn, góc phương vị quanh trục đứng (0 = chính diện +Z), góc ngẩng, khoảng cách. */
  target: [number, number, number];
  theta: number;
  elev: number;
  dist: number;
  /** Thời điểm hoạt cảnh LED được chụp (giây); scroll = vị trí chữ chạy trên màn ma trận. */
  t: number;
  scroll?: number;
  fov?: number;
}

export const SHOT_VIEWS: Record<ShotProduct, Record<string, View>> = {
  matrix: {
    hero: { target: [0.1, 1.0, 0], theta: 0.6, elev: 0.15, dist: 5.6, t: 1.885, scroll: 0 },
    front: { target: [0, 1.02, 0], theta: 0, elev: 0.05, dist: 5.9, t: 7.3, scroll: 32 },
    side: { target: [-0.1, 0.95, -0.1], theta: -0.95, elev: 0.28, dist: 5.6, t: 4.6, scroll: 4 },
  },
  poi: {
    hero: { target: [-0.8, 0.55, 0], theta: -0.62, elev: 0.5, dist: 3.25, t: 0.8 },
    pads: { target: [-2.12, 0.58, 0.02], theta: -0.5, elev: 0.62, dist: 1.25, t: 2.86 },
    back: { target: [-1.75, 0.52, 0.02], theta: Math.PI + 0.5, elev: -0.62, dist: 1.25, t: 2.6 },
  },
};

export interface ProductShotOptions {
  host: HTMLElement;
  product: ShotProduct;
  onReady(): void;
  onError(error: unknown): void;
}

export interface ProductShot {
  snapshot(view: string, type?: string, quality?: number): string;
  dispose(): void;
}

/** Nền: quầng tím-xanh giữa khung, tối dần ra mép (cùng tông trình xem 3D). */
function backdrop(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(256, 210, 0, 256, 256, 380);
  g.addColorStop(0, "#21174f");
  g.addColorStop(0.45, "#0c0f27");
  g.addColorStop(1, "#020204");
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 512);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export function createProductShot(opts: ProductShotOptions): ProductShot {
  const { host, product } = opts;
  const renderer = makeRenderer("high");
  const canvas = renderer.domElement;
  host.appendChild(canvas);
  const scene = new Scene();
  const bg = backdrop();
  scene.background = bg;
  const camera = new PerspectiveCamera(30, 1, 0.05, 200);
  scene.add(camera);
  const env = buildEnvironment(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.6;
  scene.add(new AmbientLight(0xffffff, 0.16));
  const key = new DirectionalLight(0xffffff, 1.35);
  key.position.set(1.5, 2.5, 1.2);
  camera.add(key);
  for (const [c, k, p] of [
    ["#00e5ff", 1.3, [-7, 4, -2]],
    ["#ff2d95", 1.2, [7, 3, -3]],
    ["#a855f7", 0.6, [0, 5, -8]],
  ] as const) {
    const l = new DirectionalLight(c, k);
    l.position.set(p[0], p[1], p[2]);
    scene.add(l);
  }
  const composer: EffectComposer = makeBloom(renderer, scene, camera, 0.85, 0.5, 1.0);

  const owned: Owned & { textures: CanvasTexture[] } = { geometries: [], materials: [], textures: [] };
  const dot = dotTexture();
  const sky = dust(260, [-14, 14, 0, 9, -16, -3], 0x7fb8ff, 0.05, dot);
  scene.add(sky);
  const glow = (color: Color, r: number, x: number, z: number, opacity: number) => {
    const m = new MeshBasicMaterial({ map: dot, color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const g = new CircleGeometry(r, 48);
    owned.materials.push(m);
    owned.geometries.push(g);
    const mesh = new Mesh(g, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.003, z);
    scene.add(mesh);
  };

  const ledMat = ledPointsMaterial();
  owned.materials.push(ledMat);
  const layers: LedLayer[] = [];
  const layer = (n: number, parent: Object3D) => {
    const L = ledLayer(n, ledMat);
    owned.geometries.push(L.points.geometry);
    parent.add(L.points);
    layers.push(L);
    return L;
  };

  let update: (t: number, scroll?: number) => void = () => {};
  let boardRoots: Group[] = [];
  let disposed = false;
  if (product === "matrix") {
    const panel = buildMatrixPanel(0.05, layer, owned);
    scene.add(panel.group);
    // Mặt bàn tối, ít phản chiếu, mép mờ dần vào nền (không có đường chân trời cứng).
    const fade = document.createElement("canvas");
    fade.width = fade.height = 256;
    const fx = fade.getContext("2d")!;
    const fg = fx.createRadialGradient(128, 128, 0, 128, 128, 128);
    fg.addColorStop(0, "#fff");
    fg.addColorStop(0.45, "#fff");
    fg.addColorStop(1, "#000");
    fx.fillStyle = fg;
    fx.fillRect(0, 0, 256, 256);
    const alpha = new CanvasTexture(fade);
    const floorMat = new MeshStandardMaterial({ color: "#05060b", roughness: 0.55, metalness: 0.3, envMapIntensity: 0.15, alphaMap: alpha, transparent: true });
    owned.textures.push(alpha);
    const floor = new Mesh(new CircleGeometry(7, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    owned.geometries.push(floor.geometry);
    owned.materials.push(floorMat);
    glow(PINK, 1.4, -0.9, 0.65, 0.13);
    glow(BLUE, 1.4, 0.9, 0.65, 0.12);
    glow(PURPLE, 2.6, 0, 0.2, 0.1);
    update = (t, scroll) => panel.update(t, 1, scroll);
    queueMicrotask(() => !disposed && opts.onReady());
  } else {
    // Thanh LED nằm ngang, mặt trước hướng lên, lơ lửng trên sàn; 1 đơn vị trình xem = 10 mm → x0,1 = 4,3 đơn vị cảnh.
    const S = 0.1;
    const holder = new Group();
    holder.scale.setScalar(S);
    holder.position.y = 0.55;
    scene.add(holder);
    const bar = BOARDS["thanh-led-apa102"];
    const leds = buildBarLeds(holder, layer, S);
    update = (t) => leds.update(t, 1);
    boardRoots = loadBoards(
      [{ board: bar, parent: holder }],
      boardMaterials(owned, bar, "black"),
      owned,
      () => !disposed,
      () => opts.onReady(),
      opts.onError,
    );
  }

  const target = new Vector3();
  return {
    snapshot(view, type = "image/webp", q = 0.92) {
      const v = SHOT_VIEWS[product][view];
      if (!v) throw new Error("Không có góc chụp " + view);
      const w = host.clientWidth;
      const h = host.clientHeight;
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      camera.fov = v.fov ?? 30;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      setLedScale(ledMat, renderer, camera, h, 0.16);
      // Chạy hoạt cảnh 2 giây trước thời điểm chụp (chấm đỉnh phổ nhạc rơi tự nhiên).
      for (let s = Math.max(0, v.t - 2); s < v.t; s += 1 / 30) update(s);
      update(v.t, v.scroll);
      target.set(...v.target);
      camera.position.set(
        target.x + Math.sin(v.theta) * Math.cos(v.elev) * v.dist,
        target.y + Math.sin(v.elev) * v.dist,
        target.z + Math.cos(v.theta) * Math.cos(v.elev) * v.dist,
      );
      camera.lookAt(target);
      composer.render();
      return canvas.toDataURL(type, q);
    },
    dispose() {
      disposed = true;
      composer.dispose();
      disposeBoards(boardRoots);
      owned.geometries.forEach((g) => g.dispose());
      owned.materials.forEach((m) => m.dispose());
      owned.textures.forEach((x) => x.dispose());
      sky.geometry.dispose();
      (sky.material as MeshBasicMaterial).dispose();
      dot.dispose();
      bg.dispose();
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
