// Phần three.js dùng chung cho cảnh 3D trang chủ (hero, POI). Chỉ được import từ heroEngine / poiEngine,
// mà hai file đó chỉ được nạp bằng import() động, để three.js không vào gói chính của trang.
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Scene,
  Vector2,
  WebGLRenderer,
  type Camera,
  type Texture,
  type WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import type { Quality } from "./support";

export const PINK = new Color("#ff2d95");
export const PURPLE = new Color("#a855f7");
export const BLUE = new Color("#00e5ff");
export const WHITE = new Color("#ffffff");
export const BG = 0x020204;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x: number) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function makeRenderer(quality: Quality): WebGLRenderer {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === "high" ? 1.75 : 1.5));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setClearColor(BG, 1);
  const c = renderer.domElement;
  c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;outline:none";
  return renderer;
}

/** Bloom chỉ cho LED: ngưỡng ≥ 1 nên bo mạch (sáng < 1 sau khi chiếu) không bị loá. */
export function makeBloom(renderer: WebGLRenderer, scene: Scene, camera: Camera, strength: number, radius: number, threshold: number) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new Vector2(256, 256), strength, radius, threshold);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return composer;
}

/** Môi trường phản chiếu dựng bằng vài tấm sáng (giống board3d/engine.ts, không tải HDR). */
export function buildEnvironment(renderer: WebGLRenderer): WebGLRenderTarget {
  const env = new Scene();
  env.background = new Color("#020108");
  const geometry = new PlaneGeometry(1, 1);
  const materials: MeshBasicMaterial[] = [];
  const panel = (color: string, k: number, pos: [number, number, number], rot: [number, number, number], sc: [number, number]) => {
    const m = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k), side: DoubleSide, toneMapped: false });
    materials.push(m);
    const mesh = new Mesh(geometry, m);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(sc[0], sc[1], 1);
    env.add(mesh);
  };
  panel("#ffffff", 5, [0, 6, 0], [Math.PI / 2, 0, 0], [8, 3]);
  panel("#ffffff", 4, [0, -6, 0], [Math.PI / 2, 0, 0], [8, 3]);
  panel("#00e5ff", 4, [-6, 1, 2], [0, Math.PI / 2, 0], [6, 1.2]);
  panel("#ff2d95", 4, [6, 1, -2], [0, -Math.PI / 2, 0], [6, 1.2]);
  panel("#ffffff", 2, [0, 2, 7], [0, 0, 0], [2.5, 2.5]);
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(env, 0, 0.1, 100);
  pmrem.dispose();
  geometry.dispose();
  materials.forEach((m) => m.dispose());
  return target;
}

/** Chấm tròn mờ dần ra mép: quầng sáng LED, bụi sáng. */
export function dotTexture(): Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,.85)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Vòng tròn sáng, mép trong / ngoài mờ dần: vòng sóng WiFi loé ra từ ăng-ten. */
export function ringTexture(): Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.62, "rgba(255,255,255,0)");
  g.addColorStop(0.8, "rgba(255,255,255,1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Bụi sáng lơ lửng cho chiều sâu. box = [xMin, xMax, yMin, yMax, zMin, zMax]. */
export function dust(count: number, box: number[], color: number, size: number, map: Texture): Points {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = lerp(box[0], box[1], Math.random());
    pos[i * 3 + 1] = lerp(box[2], box[3], Math.random());
    pos[i * 3 + 2] = lerp(box[4], box[5], Math.random());
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  return new Points(g, new PointsMaterial({ color, size, transparent: true, opacity: 0.55, depthWrite: false, map, alphaTest: 0.01 }));
}

/** Lớp quầng sáng cộng màu (additive) đặt đúng chỗ các LED; màu cập nhật mỗi khung. */
export function haloPoints(positions: Float32Array, size: number, map: Texture): Points {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(positions, 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(positions.length), 3));
  return new Points(
    g,
    new PointsMaterial({ size, map, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }),
  );
}

/** Dải màu thương hiệu, lặp vòng: hồng → tím → xanh → tím → hồng. */
const STOPS = [PINK, PURPLE, BLUE, PURPLE, PINK];
export function palette(x: number, out: Color): Color {
  x = ((x % 1) + 1) % 1;
  const f = x * (STOPS.length - 1);
  const i = Math.floor(f);
  return out.copy(STOPS[i]).lerp(STOPS[i + 1], f - i);
}
