// Cảnh 3D phần Tính năng trang chủ: "xưởng công nghệ". Bo HSL 4X thật nằm giữa trên bệ lõi, 6 trạm mô phỏng xếp
// vòng quanh, nối với lõi bằng bó đường mạch phát sáng trên sàn (gói dữ liệu chạy từ lõi ra trạm). Cuộn trong phần
// này thì máy quay bay vòng qua từng trạm, chú thích HTML hiện theo cùng vị trí cuộn:
//   1 Wi-Fi: router + bo HSL 2X PRO + điện thoại, đổi qua lại chế độ Trạm (STA) / Điểm truy cập (AP)
//   2 Đa giao thức: 5 cổng (ARGB HSL, E1.31, DDP, Art-Net, TPM2.net) đổ gói dữ liệu vào một chip giải mã
//   3 Đồng bộ đa điểm: một mạch chủ phát multicast, 7 cột LED khớp nhịp dần theo tay cuộn
//   4 xLights / LedFx: cây thông LED (mega tree) chạy theo timeline xLights, cột phổ nhạc kiểu LedFx
//   5 Mọi kiểu LED: màn ma trận, gậy POI vẽ vệt sáng, thanh LED, LED gầm ô tô
//   6 Web dashboard: điện thoại chỉnh độ sáng, đồng hồ dòng điện chạm ngưỡng giới hạn thì LED không sáng thêm
// Chỉ nạp qua import() động trong Features.tsx. Toạ độ: 1 đơn vị = 10 mm (bo thật), sàn y = 0, lõi ở gốc.
import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  FogExp2,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  QuadraticBezierCurve3,
  RepeatWrapping,
  RingGeometry,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  Shape,
  Sprite,
  SpriteMaterial,
  TubeGeometry,
  Vector3,
  type Curve,
  type Material,
  type Texture,
} from "three";
import type { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { BOARDS, type BoardConfig } from "../board3d/boards";
import { boardMaterials, disposeBoards, loadBoards, type Owned } from "./boardModel";
import {
  BG,
  BLUE,
  PINK,
  PURPLE,
  WHITE,
  buildEnvironment,
  clamp,
  dotTexture,
  dust,
  lerp,
  ledLayer,
  ledPointsMaterial,
  makeBloom,
  makeRenderer,
  palette,
  setLedScale,
  smooth,
  type LedLayer,
} from "./common";
import { FEATURE_HOLD, FEATURE_STOPS } from "./featuresSteps";
import { buildMatrixPanel } from "./productModels";
import type { Quality } from "./support";

export interface FeaturesOverlays {
  /** Khối chữ mở đầu (tiêu đề phần). Engine chỉ đổi opacity / transform. */
  intro: HTMLElement | null;
  /** 6 thẻ chú thích, đúng thứ tự trạm. */
  caps: (HTMLElement | null)[];
  hint: HTMLElement | null;
}

export interface FeaturesEngineOptions {
  /** Lớp phủ kín khung dính (sticky, cao bằng màn hình); canvas được chèn vào đây. */
  host: HTMLElement;
  /** Section cao nhiều màn hình: tính vị trí cuộn 0..1, nhận data-intro. */
  section: HTMLElement;
  quality: Quality;
  overlays: FeaturesOverlays;
  /** Trạm đang xem đổi (-1 = chưa tới trạm nào / toàn cảnh). */
  onStep(step: number): void;
  onReady(): void;
  onError(error: unknown): void;
}

export interface FeaturesEngine {
  /** Chỉ dùng lúc chụp ảnh chờ: giữ máy quay ở vị trí cuộn p (null = theo trang); centered = không dời cảnh chừa chỗ chữ. */
  preview(p: number | null, centered?: boolean): void;
  snapshot(type?: string, quality?: number): string;
  dispose(): void;
}

const SEG = Math.PI / 3;
/** Bán kính vòng trạm (tâm trạm cách lõi). */
const R = 15;
/** Mặt trên bệ trạm. */
const TOP = 0.36;
const PED = 3.4;
/** Khoảng từ tâm bệ lục giác tới cạnh (cạnh phẳng quay về phía máy quay). */
const APO = PED * Math.cos(Math.PI / 6);
const MONO = `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;
const SANS = `"Space Grotesk", "Inter", system-ui, sans-serif`;
const ACCENT = [BLUE, PINK, BLUE, PINK, BLUE, PINK];
const ACCENT_CSS = ["#00e5ff", "#ff2d95", "#00e5ff", "#ff2d95", "#00e5ff", "#ff2d95"];
const FLOOR_TITLES = ["WI-FI · STA / AP", "ĐA GIAO THỨC", "ĐỒNG BỘ ĐA ĐIỂM", "XLIGHTS · LEDFX", "MỌI KIỂU LED", "WEB DASHBOARD"];
const GREEN = new Color("#34d399");
const AMBER = new Color("#fbbf24");
const RED = new Color("#ff3b5c");

/**
 * Máy quay: điểm nhìn ở góc phương vị a quanh lõi, cách lõi r, cao ty; máy quay cách điểm nhìn d, lệch yaw so với
 * hướng từ lõi ra, ngẩng pitch. off = dời cảnh sang phải (màn ngang, chữ bên trái); offY = dời cảnh lên (màn dọc,
 * chữ ở đáy). lift = bay vòng lên cao ở giữa đoạn chuyển trạm. por = giá trị thay cho màn dọc.
 */
interface Shot {
  a: number;
  r: number;
  ty: number;
  d: number;
  yaw: number;
  pitch: number;
  off: number;
  offY: number;
}
interface Key extends Shot {
  p: number;
  lift?: number;
  por?: Partial<Shot>;
}
const OVER: Shot = { a: -SEG / 2, r: 0, ty: -0.5, d: 54, yaw: 0, pitch: 0.76, off: 0.17, offY: 0 };
const OVER_POR: Partial<Shot> = { d: 46, pitch: 0.98, offY: -0.2 };
const stationShot = (i: number, da = 0): Shot => ({ a: i * SEG + da, r: R - 0.3, ty: 1.3, d: 12.6, yaw: 0.12, pitch: 0.48, off: 0.09, offY: 0 });
const STATION_POR: Partial<Shot> = { d: 20, pitch: 0.5, offY: 0.1 };
const KEYS: Key[] = [
  { p: 0, ...OVER, por: OVER_POR },
  { p: 0.03, ...OVER, a: OVER.a + 0.06, por: OVER_POR },
  ...FEATURE_STOPS.flatMap((c, i): Key[] => [
    { p: c - FEATURE_HOLD, ...stationShot(i), lift: i ? 1 : 0, por: STATION_POR },
    { p: c + FEATURE_HOLD, ...stationShot(i, 0.05), por: STATION_POR },
  ]),
  { p: 1, a: 5 * SEG + 0.8, r: 0, ty: 0.4, d: 50, yaw: 0, pitch: 0.82, off: 0, offY: 0, por: { d: 52, pitch: 1.0 } },
];

/** Bó đường mạch trên sàn: mỗi đường một dải phẳng, u = quãng đường dọc dải (gói sáng chạy theo u tăng). */
const TRACE_VERT = /* glsl */ `
attribute float aU;
attribute float aS;
attribute float aSeed;
varying float vU;
varying float vS;
varying float vSeed;
void main() {
  vU = aU; vS = aS; vSeed = aSeed;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const TRACE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uBoost;
varying float vU;
varying float vS;
varying float vSeed;
void main() {
  float edge = 1.0 - smoothstep(0.35, 1.0, abs(vS));
  float f = fract(vU * 0.12 - uTime * (0.4 + 0.35 * uBoost) + vSeed);
  float k = 0.14 + 0.2 * uBoost + pow(f, 26.0) * (1.4 + 2.6 * uBoost) + pow(f, 5.0) * (0.2 + 0.35 * uBoost);
  gl_FragColor = vec4(uColor * k * edge, 1.0);
  #include <colorspace_fragment>
}`;
/** Sàn: lưới mảnh + lưới lớn mờ dần ra xa, vòng quét lan từ lõi, quầng tím quanh lõi. */
const FLOOR_VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FLOOR_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vP;
float grid(vec2 p, float s, float w) {
  vec2 q = p / s;
  vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
  return 1.0 - min(min(g.x, g.y) / w, 1.0);
}
void main() {
  float r = length(vP);
  float fade = 1.0 - smoothstep(10.0, 40.0, r);
  vec3 col = vec3(0.004, 0.005, 0.012);
  col += vec3(0.008, 0.018, 0.032) * grid(vP, 1.0, 0.8) * fade;
  col += vec3(0.02, 0.05, 0.09) * grid(vP, 5.0, 1.0) * fade;
  float wave = mod(uTime * 5.0, 64.0);
  col += vec3(0.04, 0.3, 0.42) * exp(-pow((r - wave) * 0.55, 2.0)) * (1.0 - smoothstep(16.0, 52.0, wave)) * fade * 0.22;
  col += vec3(0.07, 0.025, 0.13) * exp(-r * 0.16);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;
/** Cột sáng mờ trên lõi: đậm ở chân, nhạt dần lên trên, vạch quét chạy lên. */
const BEAM_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BEAM_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
varying vec2 vUv;
void main() {
  float a = pow(1.0 - vUv.y, 2.2) * (0.75 + 0.25 * sin(vUv.y * 46.0 - uTime * 3.0));
  gl_FragColor = vec4(uColor * a * 0.12, 1.0);
  #include <colorspace_fragment>
}`;

interface Station {
  /** act 0..1: trạm đang được xem (canvas vẽ lại, hiệu ứng mạnh hơn); p: vị trí cuộn. */
  update(t: number, act: number, p: number): void;
}

/** Hình chữ nhật bo góc (khung điện thoại). */
function roundedRect(w: number, h: number, r: number): Shape {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function pill(x: CanvasRenderingContext2D, px: number, py: number, w: number, h: number, r: number) {
  x.beginPath();
  x.roundRect(px, py, w, h, r);
}

/**
 * Dải phẳng trên sàn cho mỗi đường (toạ độ xz), nối góc kiểu miter. aU = quãng đường, aS = -1 / 1 hai mép,
 * aSeed = lệch pha gói sáng của từng đường.
 */
function ribbonGeometry(paths: { pts: [number, number][]; seed: number }[], w: number, y: number): BufferGeometry {
  const pos: number[] = [];
  const u: number[] = [];
  const s: number[] = [];
  const sd: number[] = [];
  const idx: number[] = [];
  let base = 0;
  for (const { pts, seed } of paths) {
    let acc = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      if (i > 0) acc += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / tl;
      const nz = (b[0] - a[0]) / tl;
      let k = 1;
      if (i > 0 && i < pts.length - 1) {
        const sx = x - pts[i - 1][0];
        const sz = z - pts[i - 1][1];
        const sl = Math.hypot(sx, sz) || 1;
        k = 1 / Math.max(0.5, nx * (-sz / sl) + nz * (sx / sl));
      }
      for (const side of [-1, 1]) {
        pos.push(x + ((nx * side * w) / 2) * k, y, z + ((nz * side * w) / 2) * k);
        u.push(acc);
        s.push(side);
        sd.push(seed);
      }
      if (i > 0) {
        const v = base + (i - 1) * 2;
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
    base += pts.length * 2;
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("aU", new BufferAttribute(new Float32Array(u), 1));
  g.setAttribute("aS", new BufferAttribute(new Float32Array(s), 1));
  g.setAttribute("aSeed", new BufferAttribute(new Float32Array(sd), 1));
  g.setIndex(idx);
  return g;
}

/** Vòm sóng Wi-Fi bán kính 1: 3 vòng vĩ tuyến + 8 cung kinh tuyến. */
function shellGeometry(): BufferGeometry {
  const v: number[] = [];
  const N = 48;
  for (const el of [0.02, 0.5, 0.95]) {
    const y = Math.sin(el);
    const r = Math.cos(el);
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2;
      const a1 = ((i + 1) / N) * Math.PI * 2;
      v.push(r * Math.cos(a0), y, r * Math.sin(a0), r * Math.cos(a1), y, r * Math.sin(a1));
    }
  }
  for (let m = 0; m < 8; m++) {
    const az = (m / 8) * Math.PI * 2;
    for (let j = 0; j < 10; j++) {
      const e0 = (j / 10) * (Math.PI / 2);
      const e1 = ((j + 1) / 10) * (Math.PI / 2);
      v.push(Math.cos(e0) * Math.cos(az), Math.sin(e0), Math.cos(e0) * Math.sin(az), Math.cos(e1) * Math.cos(az), Math.sin(e1), Math.cos(e1) * Math.sin(az));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(v), 3));
  return g;
}

const fract = (x: number) => x - Math.floor(x);
/** Nhạc giả lập (cho cột phổ LedFx và hiệu ứng VU của cây thông): mức cột k / n. */
function spectrum(t: number, k: number, n: number): number {
  const kick = Math.exp(-fract(t * 2.1) * 6);
  const x = k / n;
  return clamp(0.12 + 0.6 * kick * (1 - x * 0.8) + 0.32 * Math.abs(Math.sin(t * 3.7 + k * 1.3)) * (0.6 + 0.4 * Math.sin(t * 1.1 + k)));
}

export function createFeaturesEngine(opts: FeaturesEngineOptions): FeaturesEngine {
  const { host, section, overlays } = opts;
  let quality = opts.quality;
  const hi = quality === "high";
  const fine = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ?? false;

  const renderer = makeRenderer(quality);
  const canvas = renderer.domElement;
  canvas.style.opacity = "0";
  canvas.style.transition = "opacity .9s ease";
  canvas.style.pointerEvents = "none";
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);

  const scene = new Scene();
  scene.fog = new FogExp2(BG, 0.011);
  const camera = new PerspectiveCamera(32, 1, 0.3, 220);
  scene.add(camera);
  const env = buildEnvironment(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.55;
  scene.add(new AmbientLight(0xffffff, 0.16));
  const key = new DirectionalLight(0xffffff, 1.4);
  key.position.set(2, 3.2, 1.6);
  camera.add(key);
  for (const [c, k, p] of [
    ["#00e5ff", 0.7, [-8, 5, -3]],
    ["#ff2d95", 0.65, [8, 4, -4]],
    ["#a855f7", 0.5, [0, 6, 8]],
  ] as const) {
    const l = new DirectionalLight(c, k);
    l.position.set(p[0], p[1], p[2]);
    scene.add(l);
  }
  let composer: EffectComposer | null = hi ? makeBloom(renderer, scene, camera, 0.9, 0.5, 1.0) : null;

  // ---- Quản lý tài nguyên ----
  const owned: Owned = { geometries: [], materials: [] };
  const textures: Texture[] = [];
  const geo = <T extends BufferGeometry>(g: T): T => (owned.geometries.push(g), g);
  const mat = <T extends Material>(m: T): T => (owned.materials.push(m), m);
  const dot = dotTexture();
  textures.push(dot);
  let disposed = false;
  let failed = false;
  let ready = false;
  let bootT = 0;
  const fail = (error: unknown) => {
    if (disposed || failed) return;
    failed = true;
    opts.onError(error);
  };

  // Vật liệu chung.
  const metal = mat(new MeshStandardMaterial({ color: "#0b0e16", roughness: 0.72, metalness: 0.45, envMapIntensity: 0.5 }));
  const metal2 = mat(new MeshStandardMaterial({ color: "#161b27", roughness: 0.3, metalness: 0.6 }));
  const plastic = mat(new MeshStandardMaterial({ color: "#11141c", roughness: 0.45, metalness: 0.25 }));
  const whitePlastic = mat(new MeshStandardMaterial({ color: "#d8dce4", roughness: 0.38, metalness: 0.05 }));
  const gold = mat(new MeshStandardMaterial({ color: "#c8a04a", roughness: 0.3, metalness: 1 }));
  const chipMat = mat(new MeshStandardMaterial({ color: "#07080b", roughness: 0.55, metalness: 0.2 }));
  const glowMat = (c: Color, k: number, opacity: number, map?: Texture) =>
    mat(new MeshBasicMaterial({ color: c.clone().multiplyScalar(k), ...(map ? { map } : {}), transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide }));
  const lineMat = (c: Color, k: number, opacity: number) =>
    mat(new LineBasicMaterial({ color: c.clone().multiplyScalar(k), transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  const segs = (parent: Object3D, v: number[], m: Material) => {
    const g = geo(new BufferGeometry());
    g.setAttribute("position", new BufferAttribute(new Float32Array(v), 3));
    const o = new LineSegments(g, m);
    parent.add(o);
    return o;
  };
  const loop = (parent: Object3D, pts: Vector3[], m: Material) => {
    const o = new LineLoop(geo(new BufferGeometry().setFromPoints(pts)), m);
    parent.add(o);
    return o;
  };
  const circle = (r: number, n: number, y = 0) => Array.from({ length: n }, (_, i) => new Vector3(r * Math.cos((i / n) * Math.PI * 2), y, r * Math.sin((i / n) * Math.PI * 2)));
  const hexPts = (r: number, y: number) =>
    Array.from({ length: 6 }, (_, k) => new Vector3(r * Math.sin(Math.PI / 6 + (k * Math.PI) / 3), y, r * Math.cos(Math.PI / 6 + (k * Math.PI) / 3)));
  const box = (parent: Object3D, w: number, h: number, d: number, m: Material, x: number, y: number, z: number) => {
    const o = new Mesh(geo(new BoxGeometry(w, h, d)), m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const tube = (parent: Object3D, curve: Curve<Vector3>, r: number, m: Material, seg = 48) => {
    const o = new Mesh(geo(new TubeGeometry(curve, seg, r, 6)), m);
    parent.add(o);
    return o;
  };
  const dotSprite = (parent: Object3D, c: Color, k: number, scale: number) => {
    const s = new Sprite(mat(new SpriteMaterial({ map: dot, color: c.clone().multiplyScalar(k), blending: AdditiveBlending, depthWrite: false, toneMapped: false, transparent: true })));
    s.scale.setScalar(scale);
    parent.add(s);
    return s;
  };
  /** Quầng sáng nằm trên mặt phẳng ngang (sàn / mặt bệ). */
  const floorGlow = (parent: Object3D, c: Color, w: number, h: number, opacity: number, x: number, y: number, z: number) => {
    const o = new Mesh(geo(new PlaneGeometry(w, h)), glowMat(c, 1, opacity, dot));
    o.rotation.x = -Math.PI / 2;
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };

  // ---- Chữ vẽ bằng canvas 2D (vẽ lại khi web font nạp xong) ----
  const redraws: (() => void)[] = [];
  function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, keep = true): { tex: CanvasTexture; redraw: () => void } {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d")!;
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    textures.push(tex);
    const redraw = () => {
      x.clearRect(0, 0, w, h);
      draw(x, w, h);
      tex.needsUpdate = true;
    };
    redraw();
    if (keep) redraws.push(redraw);
    return { tex, redraw };
  }
  interface TextOpts {
    w?: number;
    h?: number;
    size?: number;
    color?: string;
    font?: string;
    weight?: number;
    align?: CanvasTextAlign;
    spacing?: number;
  }
  const setSpacing = (x: CanvasRenderingContext2D, px: number) => ((x as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`);
  const textTex = (text: string, o: TextOpts = {}) =>
    canvasTex(o.w ?? 1024, o.h ?? 128, (x, w, h) => {
      const size = o.size ?? 64;
      x.font = `${o.weight ?? 600} ${size}px ${o.font ?? MONO}`;
      x.fillStyle = o.color ?? "#ffffff";
      x.textBaseline = "middle";
      x.textAlign = o.align ?? "center";
      setSpacing(x, o.spacing ?? 6);
      x.fillText(text, o.align === "left" ? 6 : o.align === "right" ? w - 6 : w / 2, h / 2 + size * 0.05);
    }).tex;
  /** Chữ trên một tấm phẳng (flat = nằm trên mặt ngang, đọc được từ phía máy quay +Z). */
  const label = (parent: Object3D, text: string, width: number, o: TextOpts & { flat?: boolean; k?: number } = {}) => {
    const tex = textTex(text, o);
    const m = mat(new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, color: WHITE.clone().multiplyScalar(o.k ?? 0.95) }));
    const mesh = new Mesh(geo(new PlaneGeometry(width, (width * (o.h ?? 128)) / (o.w ?? 1024))), m);
    if (o.flat) mesh.rotation.x = -Math.PI / 2;
    parent.add(mesh);
    return mesh;
  };
  /** Nhãn viên thuốc (nền tối, viền màu) luôn quay về máy quay. */
  const pillTex = (text: string, accent: string, w = 1024, h = 128) =>
    canvasTex(w, h, (x) => {
      x.fillStyle = "rgba(4,7,16,0.82)";
      pill(x, 4, 4, w - 8, h - 8, (h - 8) / 2);
      x.fill();
      x.strokeStyle = accent;
      x.lineWidth = 4;
      x.stroke();
      x.font = `700 ${Math.round(h * 0.42)}px ${MONO}`;
      x.fillStyle = "#ffffff";
      x.textAlign = "center";
      x.textBaseline = "middle";
      setSpacing(x, 5);
      x.fillText(text, w / 2, h / 2 + 3);
    });
  const spriteOf = (parent: Object3D, tex: Texture, w: number, h: number) => {
    const s = new Sprite(mat(new SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })));
    s.scale.set(w, h, 1);
    parent.add(s);
    return s;
  };

  // ---- Điểm LED (cỡ theo đơn vị cảnh) ----
  const ledMat = mat(ledPointsMaterial());
  const layers: LedLayer[] = [];
  const layer = (n: number, parent: Object3D) => {
    const L = ledLayer(n, ledMat);
    geo(L.points.geometry);
    parent.add(L.points);
    layers.push(L);
    return L;
  };
  const setLed = (L: LedLayer, i: number, c: Color) => {
    L.col[i * 3] = c.r;
    L.col[i * 3 + 1] = c.g;
    L.col[i * 3 + 2] = c.b;
  };
  const placeLeds = (L: LedLayer, pts: Vector3[], size: number) => {
    pts.forEach((p, i) => {
      L.pos[i * 3] = p.x;
      L.pos[i * 3 + 1] = p.y;
      L.pos[i * 3 + 2] = p.z;
      L.size[i] = size;
    });
    L.flush(true, true, true);
  };
  const tmp = new Color();
  const tmp2 = new Color();

  // ---- Sàn, bụi sáng ----
  const floorMat = mat(new ShaderMaterial({ vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG, uniforms: { uTime: { value: 0 } } }));
  const floor = new Mesh(geo(new PlaneGeometry(150, 150)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const sky = dust(hi ? 700 : 300, [-40, 40, 1, 16, -40, 40], 0x7fb8ff, 0.08, dot);
  scene.add(sky);

  // ---- Lõi: bo HSL 4X thật trên bệ, hai vòng LED xoay quanh, cột sáng ----
  const core = new Group();
  scene.add(core);
  const hexMesh = (parent: Object3D, rTop: number, rBot: number, h: number, y: number, m: Material) => {
    const o = new Mesh(geo(new CylinderGeometry(rTop, rBot, h, 6)), m);
    o.rotation.y = Math.PI / 6;
    o.position.y = y;
    parent.add(o);
    return o;
  };
  const coreMetal = mat(new MeshStandardMaterial({ color: "#0d1019", roughness: 0.55, metalness: 0.5, envMapIntensity: 0.45 }));
  hexMesh(core, 4.3, 4.5, 0.3, 0.15, coreMetal);
  hexMesh(core, 3.5, 3.7, 0.3, 0.45, coreMetal);
  loop(core, hexPts(4.32, 0.305), lineMat(PURPLE, 1.6, 0.9));
  loop(core, hexPts(3.52, 0.605), lineMat(BLUE, 1.4, 0.9));
  floorGlow(core, PURPLE, 15, 15, 0.22, 0, 0.02, 0);
  const beamMat = mat(
    new ShaderMaterial({
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      uniforms: { uColor: { value: new Color("#7a5cff") }, uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    }),
  );
  const beam = new Mesh(geo(new CylinderGeometry(3.0, 3.4, 7, 6, 1, true)), beamMat);
  beam.rotation.y = Math.PI / 6;
  beam.position.y = 4.1;
  core.add(beam);
  const coreBoard = new Group();
  coreBoard.position.y = 2.1;
  coreBoard.scale.setScalar(1.5);
  core.add(coreBoard);
  const ringN = hi ? 150 : 96;
  const ringA = new Group();
  ringA.position.y = 2.1;
  core.add(ringA);
  const ledRingA = layer(ringN, ringA);
  placeLeds(ledRingA, circle(4.7, ringN), 0.15);
  const ringB = new Group();
  ringB.position.y = 2.1;
  ringB.rotation.x = 1.15;
  core.add(ringB);
  const ledRingB = layer(ringN, ringB);
  placeLeds(ledRingB, circle(4.15, ringN), 0.13);
  // Tên lõi nằm trên sàn giữa bó mạch của trạm 1 và trạm 6 (phía máy quay ở toàn cảnh mở đầu).
  const coreTag = new Group();
  coreTag.rotation.y = -SEG / 2;
  core.add(coreTag);
  label(coreTag, "LÕI · HSL 4X · ESP32-S3", 4.6, { flat: true, color: "#c4b5fd", size: 56, k: 0.9 }).position.set(0, 0.02, 6.7);

  // ---- Bó đường mạch lõi → trạm + vòng mạch quanh lõi ----
  const traceMats: ShaderMaterial[] = [];
  const traceMat = (c: Color) => {
    const m = mat(
      new ShaderMaterial({
        vertexShader: TRACE_VERT,
        fragmentShader: TRACE_FRAG,
        uniforms: { uColor: { value: c.clone() }, uTime: { value: 0 }, uBoost: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      }),
    );
    traceMats.push(m);
    return m;
  };
  const ringTrace = traceMat(PURPLE);
  {
    const paths = [5.2, 5.55].map((r, j) => ({ pts: circle(r, 120).map((p) => [p.x, p.z] as [number, number]), seed: j * 0.5 }));
    paths.forEach((p) => p.pts.push(p.pts[0]));
    scene.add(new Mesh(geo(ribbonGeometry(paths, 0.12, 0.014)), ringTrace));
  }
  const viaGeo = geo(new RingGeometry(0.09, 0.17, 16));
  // Mặt bệ: lưới mạch mờ (dùng chung cho 6 trạm, màu theo trạm).
  const deckGeo = geo(new CircleGeometry(PED - 0.04, 6));
  const deckTex = canvasTex(512, 512, (x, w) => {
    x.strokeStyle = "rgba(255,255,255,0.16)";
    x.lineWidth = 1;
    for (let k = 1; k < 24; k++) {
      const v = (k / 24) * w;
      x.beginPath();
      x.moveTo(v, 0);
      x.lineTo(v, w);
      x.moveTo(0, v);
      x.lineTo(w, v);
      x.stroke();
    }
    x.fillStyle = "rgba(255,255,255,0.5)";
    for (let i = 4; i < 24; i += 4) for (let j = 4; j < 24; j += 4) x.fillRect((i / 24) * w - 2, (j / 24) * w - 2, 4, 4);
  }, false).tex;

  // ---- Trạm ----
  const boardJobs: { board: BoardConfig; parent: Object3D }[] = [{ board: BOARDS["hsl4x"], parent: coreBoard }];
  const stationGroups: Group[] = [];
  const stationParts: { rim: LedLayer; ring: Object3D; bus: ShaderMaterial }[] = [];
  const RIM_N = 54;
  for (let i = 0; i < 6; i++) {
    const g = new Group();
    g.position.set(R * Math.sin(i * SEG), 0, R * Math.cos(i * SEG));
    g.rotation.y = i * SEG;
    scene.add(g);
    stationGroups.push(g);
    const c = ACCENT[i];
    hexMesh(g, PED, PED + 0.15, TOP, TOP / 2, metal);
    loop(g, hexPts(PED + 0.005, TOP + 0.004), lineMat(c, 1.5, 0.95));
    loop(g, hexPts(PED - 0.35, TOP + 0.004), lineMat(c, 1.1, 0.25));
    floorGlow(g, c, 10, 10, 0.12, 0, 0.015, 0);
    const deck = new Mesh(deckGeo, glowMat(c, 0.7, 0.22, deckTex));
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = TOP + 0.003;
    g.add(deck);
    // Vòng gạch đứt trên sàn quanh bệ, xoay chậm.
    const ring = new Group();
    g.add(ring);
    const dash: number[] = [];
    const DN = 72;
    for (let k = 0; k < DN; k += 2) {
      const a0 = (k / DN) * Math.PI * 2;
      const a1 = ((k + 1) / DN) * Math.PI * 2;
      dash.push(4.25 * Math.cos(a0), 0.02, 4.25 * Math.sin(a0), 4.25 * Math.cos(a1), 0.02, 4.25 * Math.sin(a1));
    }
    segs(ring, dash, lineMat(c, 1.2, 0.45));
    // Dải LED viền bệ.
    const rim = layer(RIM_N, g);
    const hp = hexPts(PED + 0.06, TOP - 0.06);
    const rimPts: Vector3[] = [];
    for (let k = 0; k < RIM_N; k++) {
      const f = (k / RIM_N) * 6;
      const e = Math.floor(f);
      rimPts.push(hp[e].clone().lerp(hp[(e + 1) % 6], f - e));
    }
    placeLeds(rim, rimPts, 0.13);
    // Tên trạm nằm trên sàn trước bệ.
    // Biển tên trạm trên mặt trước của bệ.
    const fl = label(g, `0${i + 1} · ${FLOOR_TITLES[i]}`, 2.5, { color: ACCENT_CSS[i], size: 64, k: 0.9 });
    fl.position.set(0, TOP / 2, APO + 0.01);
    // Bó 3 đường mạch từ vòng mạch quanh lõi tới cạnh sau của bệ, gãy 45° ở giữa (như đường mạch PCB).
    const bus = traceMat(c);
    const J = i % 2 ? 0.9 : -0.9;
    const sgn = Math.sign(J);
    const z0 = -(R - 5.6);
    const zb = -7.2;
    const paths = [-0.42, 0, 0.42].map((xk, k) => {
      const z1 = zb - sgn * xk * 0.4142;
      return { pts: [[xk, z0], [xk, z1], [xk + J, z1 + Math.abs(J)], [xk + J, -APO + 0.05]] as [number, number][], seed: k * 0.31 + i * 0.17 };
    });
    g.add(new Mesh(geo(ribbonGeometry(paths, 0.13, 0.012)), bus));
    const viaM = glowMat(c, 1.2, 0.7);
    for (const p of paths) {
      const v = new Mesh(viaGeo, viaM);
      v.rotation.x = -Math.PI / 2;
      v.position.set(p.pts[0][0], 0.016, p.pts[0][1]);
      g.add(v);
    }
    stationParts.push({ rim, ring, bus });
  }

  const stations: Station[] = [];

  // ================= Trạm 1: Wi-Fi, chế độ Trạm (STA) / Điểm truy cập (AP) =================
  {
    const g = stationGroups[0];
    const c = ACCENT[0];
    // Router: thân tối, 3 ăng-ten, đèn trạng thái.
    const router = new Group();
    router.position.set(-2.0, TOP, 0.15);
    router.rotation.y = 0.4;
    g.add(router);
    box(router, 1.5, 0.32, 0.95, whitePlastic, 0, 0.2, 0);
    box(router, 1.42, 0.03, 0.88, metal2, 0, 0.37, 0);
    const antGeo = geo(new CylinderGeometry(0.035, 0.05, 1.25, 8));
    for (const [x, rz] of [[-0.58, 0.12], [0, 0], [0.58, -0.12]] as const) {
      const a = new Mesh(antGeo, plastic);
      a.position.set(x, 0.95, -0.4);
      a.rotation.z = rz;
      router.add(a);
    }
    const routerLeds = layer(4, router);
    placeLeds(routerLeds, [-0.45, -0.15, 0.15, 0.45].map((x) => new Vector3(x, 0.2, 0.49)), 0.07);
    router.updateMatrix();
    const routerTip = new Vector3(0, 1.45, -0.4).applyMatrix4(router.matrix);
    const routerBase = new Vector3(0, 0.4, 0.1).applyMatrix4(router.matrix);
    // Bo HSL 2X PRO thật, nghiêng mặt trước về phía máy quay, ăng-ten rời cắm ở cổng IPEX.
    const dev = new Group();
    dev.position.set(0.05, TOP + 1.3, -1.2);
    dev.rotation.set(0.95, -0.08, 0);
    dev.scale.setScalar(0.95);
    g.add(dev);
    boardJobs.push({ board: BOARDS["hsl2x-pro"], parent: dev });
    dev.updateMatrix();
    const antAt = BOARDS["hsl2x-pro"].hotspots.find((h) => h.id === "ant")?.at ?? [1.5, 0.42, 0.6];
    const ipex = new Vector3(antAt[0], antAt[1], antAt[2]).applyMatrix4(dev.matrix);
    const rodBase = ipex.clone().add(new Vector3(0.35, 0.25, -0.35));
    tube(g, new QuadraticBezierCurve3(ipex, ipex.clone().add(new Vector3(0.3, 0.02, -0.05)), rodBase), 0.018, plastic, 16);
    const rod = new Mesh(geo(new CylinderGeometry(0.035, 0.045, 1.1, 8)), plastic);
    rod.position.copy(rodBase).add(new Vector3(0, 0.55, 0));
    g.add(rod);
    const devTip = rodBase.clone().add(new Vector3(0, 1.1, 0));
    floorGlow(g, c, 2.6, 2.6, 0.35, 0.05, TOP + 0.01, -1.0);
    // Hai điện thoại, màn hình vẽ sẵn (biểu tượng Wi-Fi + thanh trượt màu).
    const screen = canvasTex(160, 320, (x, w, h) => {
      const gr = x.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "#0b1430");
      gr.addColorStop(1, "#05060d");
      x.fillStyle = gr;
      x.fillRect(0, 0, w, h);
      x.strokeStyle = "#00e5ff";
      x.lineWidth = 7;
      x.lineCap = "round";
      for (let k = 0; k < 3; k++) {
        x.beginPath();
        x.arc(w / 2, 128, 18 + k * 20, Math.PI * 1.22, Math.PI * 1.78);
        x.stroke();
      }
      x.fillStyle = "#00e5ff";
      x.beginPath();
      x.arc(w / 2, 128, 6, 0, Math.PI * 2);
      x.fill();
      x.font = `700 22px ${MONO}`;
      x.textAlign = "center";
      x.fillStyle = "#ffffff";
      x.fillText("HSL", w / 2, 172);
      const bar = x.createLinearGradient(24, 0, w - 24, 0);
      bar.addColorStop(0, "#ff2d95");
      bar.addColorStop(0.5, "#a855f7");
      bar.addColorStop(1, "#00e5ff");
      x.fillStyle = bar;
      pill(x, 24, 214, w - 48, 12, 6);
      x.fill();
      x.fillStyle = "rgba(255,255,255,.18)";
      pill(x, 24, 244, w - 48, 12, 6);
      x.fill();
      pill(x, 24, 274, (w - 48) * 0.6, 12, 6);
      x.fill();
    }).tex;
    const screenMat = mat(new MeshBasicMaterial({ map: screen, toneMapped: false, color: WHITE.clone().multiplyScalar(0.95) }));
    const phoneGeo = geo(new ExtrudeGeometry(roundedRect(0.62, 1.24, 0.09), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 6 }));
    phoneGeo.translate(0, 0, -0.02);
    const screenGeo = geo(new PlaneGeometry(0.56, 1.14));
    const phones = [
      { pos: [2.2, TOP + 1.05, 0.25], rot: [-0.15, -0.55, 0] },
      { pos: [1.15, TOP + 0.7, 1.65], rot: [-0.3, -0.3, 0.05] },
    ].map(({ pos, rot }) => {
      const p = new Group();
      p.position.set(pos[0], pos[1], pos[2]);
      p.rotation.set(rot[0], rot[1], rot[2]);
      g.add(p);
      p.add(new Mesh(phoneGeo, metal2));
      const s = new Mesh(screenGeo, screenMat);
      s.position.z = 0.036;
      p.add(s);
      return p.position.clone();
    });
    // Vòm sóng: 3 lớp nở ra từ ăng-ten router (STA) hoặc ăng-ten bo (AP).
    const shellGeo = geo(shellGeometry());
    const shells = [routerTip, devTip].map((at) =>
      [0, 1, 2].map(() => {
        const m = lineMat(c, 1.5, 0);
        const s = new LineSegments(shellGeo, m);
        s.position.set(at.x, TOP, at.z);
        g.add(s);
        return { s, m };
      }),
    );
    // Đường kết nối + gói dữ liệu.
    const link = (a: Vector3, b: Vector3, mode: 0 | 1) => {
      const curve = new QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).add(new Vector3(0, 0.7, 0)), b);
      const m = glowMat(c, 2, 0);
      tube(g, curve, 0.014, m, 40);
      const pk = [0, 1].map(() => dotSprite(g, WHITE, 1.5, 0.16));
      return { curve, m, pk, mode };
    };
    const links = [
      link(routerBase, dev.position.clone().add(new Vector3(-0.6, 0, 0.2)), 0),
      link(routerBase, phones[0], 0),
      link(routerBase, phones[1], 0),
      link(devTip.clone().add(new Vector3(0, -0.4, 0)), phones[0], 1),
      link(devTip.clone().add(new Vector3(0, -0.4, 0)), phones[1], 1),
    ];
    const modeSta = spriteOf(g, pillTex("CHẾ ĐỘ TRẠM · STA", "#00e5ff").tex, 3.1, 0.39);
    const modeAp = spriteOf(g, pillTex("ĐIỂM TRUY CẬP · AP", "#ff2d95").tex, 3.1, 0.39);
    for (const s of [modeSta, modeAp]) s.position.set(0, TOP + 3.05, -1.0);
    stations.push({
      update(t) {
        const ph = fract(t / 8);
        const sta = ph < 0.44 ? 1 : ph < 0.5 ? 1 - smooth((ph - 0.44) / 0.06) : ph < 0.94 ? 0 : smooth((ph - 0.94) / 0.06);
        const w = [sta, 1 - sta];
        modeSta.material.opacity = sta;
        modeAp.material.opacity = 1 - sta;
        shells.forEach((list, e) =>
          list.forEach(({ s, m }, j) => {
            const f = fract(t * 0.42 + j / 3);
            s.scale.setScalar(0.25 + 2.7 * f);
            m.opacity = w[e] * Math.pow(1 - f, 1.5) * 0.8;
          }),
        );
        for (const L of links) {
          const k = w[L.mode];
          L.m.opacity = 0.55 * k;
          L.pk.forEach((sp, j) => {
            const f = fract(t * 0.6 + j * 0.5);
            L.curve.getPoint(f, sp.position);
            sp.material.opacity = k * Math.sin(f * Math.PI);
          });
        }
        for (let k = 0; k < 4; k++) {
          const on = sta * (0.5 + 0.5 * (Math.sin(t * 9 + k * 2.1) > 0 ? 1 : 0.2));
          tmp.copy(k === 0 ? GREEN : c).multiplyScalar(0.25 + 2.2 * on);
          setLed(routerLeds, k, tmp);
        }
        routerLeds.flush();
      },
    });
  }

  // ================= Trạm 2: đa giao thức, 5 luồng đổ vào chip giải mã =================
  {
    const g = stationGroups[1];
    const c = ACCENT[1];
    const LANES = [
      { name: "ARGB HSL", color: PINK, css: "#ff5fae" },
      { name: "E1.31", color: BLUE, css: "#5cf2ff" },
      { name: "DDP", color: new Color("#7c8cff"), css: "#9aa6ff" },
      { name: "ART-NET", color: PURPLE, css: "#c084fc" },
      { name: "TPM2.NET", color: GREEN, css: "#6ee7b7" },
    ];
    // 5 cổng xếp vòng cung trước chip, mỗi cổng quay mặt ra ngoài (về phía máy quay).
    const chipZ = -1.3;
    const frameGeo = geo(new PlaneGeometry(0.82, 1.1));
    const frameV: number[] = [];
    {
      const hw = 0.41;
      const hh = 0.55;
      const cs = [[-hw, -hh], [hw, -hh], [hw, -hh], [hw, hh], [hw, hh], [-hw, hh], [-hw, hh], [-hw, -hh]];
      for (const [a, b] of cs) frameV.push(a, b, 0);
    }
    const curves = LANES.map((L, k) => {
      const th = (k - 2) * 0.32;
      const gate = new Vector3(2.95 * Math.sin(th), TOP + 0.8, chipZ + 2.95 * Math.cos(th));
      const gg = new Group();
      gg.position.copy(gate);
      gg.rotation.y = th;
      g.add(gg);
      segs(gg, frameV, lineMat(L.color, 1.8, 0.95));
      gg.add(new Mesh(frameGeo, glowMat(L.color, 1, 0.08)));
      const lb = label(gg, L.name, 1.15, { color: L.css, size: 70, w: 512, h: 128, spacing: 3, k: 0.95 });
      lb.position.y = 0.82;
      const end = new Vector3(0.75 * Math.sin(th), TOP + 0.42, chipZ + 0.75 * Math.cos(th));
      const curve = new QuadraticBezierCurve3(gate, gate.clone().lerp(end, 0.5).add(new Vector3(0, 0.3, 0)), end);
      tube(g, curve, 0.012, glowMat(L.color, 1.4, 0.35), 40);
      return curve;
    });
    // Chip giải mã: thân đen, chân vàng 4 cạnh, chữ khắc, viền sáng loé khi gói tới.
    const chip = new Group();
    chip.position.set(0, TOP, chipZ);
    g.add(chip);
    box(chip, 1.75, 0.1, 1.75, metal2, 0, 0.05, 0);
    box(chip, 1.25, 0.22, 1.25, chipMat, 0, 0.21, 0);
    const pins = new InstancedMesh(geo(new BoxGeometry(0.07, 0.045, 0.2)), gold, 28);
    const dummy = new Object3D();
    let n = 0;
    for (let s = 0; s < 4; s++)
      for (let k = 0; k < 7; k++) {
        const along = (k - 3) * 0.16;
        const rot = (s * Math.PI) / 2;
        dummy.position.set(Math.sin(rot) * 0.7 + Math.cos(rot) * along, 0.13, Math.cos(rot) * 0.7 - Math.sin(rot) * along);
        dummy.rotation.set(0, rot, 0);
        dummy.updateMatrix();
        pins.setMatrixAt(n++, dummy.matrix);
      }
    chip.add(pins);
    const mark = label(chip, "HSL", 0.9, { flat: true, color: "#cbd5e1", size: 92, w: 512, h: 256, k: 0.45, font: SANS, weight: 700 });
    mark.position.set(0, 0.325, -0.08);
    const mark2 = label(chip, "AUTO-DETECT", 0.9, { flat: true, color: "#94a3b8", size: 54, w: 1024, h: 128, k: 0.4 });
    mark2.position.set(0, 0.325, 0.3);
    const chipRimM = lineMat(c, 2, 0.6);
    loop(chip, [new Vector3(-0.7, 0.33, -0.7), new Vector3(0.7, 0.33, -0.7), new Vector3(0.7, 0.33, 0.7), new Vector3(-0.7, 0.33, 0.7)], chipRimM);
    const chipGlow = floorGlow(chip, c, 3.4, 3.4, 0.2, 0, 0.11, 0);
    // Gói dữ liệu từng luồng (hộp sáng nhỏ, quay theo hướng chạy).
    const PER = 5;
    const packets = new InstancedMesh(geo(new BoxGeometry(0.11, 0.07, 0.22)), mat(new MeshBasicMaterial({ toneMapped: false })), LANES.length * PER);
    packets.instanceColor = new InstancedBufferAttribute(new Float32Array(LANES.length * PER * 3), 3);
    packets.frustumCulled = false;
    g.add(packets);
    const speeds = [0.34, 0.27, 0.31, 0.24, 0.29];
    // Luồng ra: gói trắng chạy từ chip xuống bó đường mạch về lõi.
    const outCurve = new QuadraticBezierCurve3(new Vector3(0, TOP + 0.3, chipZ - 0.65), new Vector3(0, TOP + 0.3, -APO + 0.1), new Vector3(0, 0.03, -APO - 0.6));
    tube(g, outCurve, 0.03, glowMat(c, 1.6, 0.5), 24);
    const outPk = [0, 1, 2].map(() => dotSprite(g, PINK, 1.4, 0.18));
    const p0 = new Vector3();
    const p1 = new Vector3();
    stations.push({
      update(t) {
        let hit = 0;
        let idx = 0;
        LANES.forEach((L, k) => {
          for (let j = 0; j < PER; j++) {
            const f = fract(t * speeds[k] + j / PER + k * 0.13);
            curves[k].getPoint(f, p0);
            curves[k].getPoint(Math.min(1, f + 0.01), p1);
            dummy.position.copy(p0);
            dummy.lookAt(p1);
            dummy.scale.setScalar(Math.sin(Math.min(1, f * 1.2) * Math.PI) * 0.7 + 0.3);
            dummy.updateMatrix();
            packets.setMatrixAt(idx, dummy.matrix);
            tmp.copy(L.color).multiplyScalar(1.5 * (0.35 + 0.65 * Math.sin(f * Math.PI)));
            packets.setColorAt(idx, tmp);
            idx++;
            if (f > 0.9) hit = Math.max(hit, (f - 0.9) / 0.1);
          }
        });
        packets.instanceMatrix.needsUpdate = true;
        packets.instanceColor!.needsUpdate = true;
        chipRimM.opacity = 0.45 + 0.55 * hit;
        (chipGlow.material as MeshBasicMaterial).opacity = 0.16 + 0.3 * hit;
        outPk.forEach((sp, j) => {
          const f = fract(t * 0.9 + j / 3);
          outCurve.getPoint(f, sp.position);
          sp.material.opacity = Math.sin(f * Math.PI);
        });
      },
    });
  }

  // ================= Trạm 3: đồng bộ đa điểm, multicast từ mạch chủ =================
  {
    const g = stationGroups[2];
    const c = ACCENT[2];
    const master = new Vector3(0, TOP, -2.1);
    box(g, 0.95, 0.3, 0.62, plastic, master.x, TOP + 0.15, master.z);
    box(g, 0.85, 0.03, 0.52, metal2, master.x, TOP + 0.31, master.z);
    const mRod = new Mesh(geo(new CylinderGeometry(0.03, 0.04, 0.9, 8)), plastic);
    mRod.position.set(0.32, TOP + 0.75, master.z - 0.2);
    g.add(mRod);
    const masterLeds = layer(3, g);
    placeLeds(masterLeds, [-0.25, 0, 0.25].map((x) => new Vector3(x, TOP + 0.17, master.z + 0.32)), 0.07);
    const NODES = [
      [-2.4, -0.4, 2.5], [-0.85, -0.75, 2.7], [0.85, -0.75, 2.7], [2.4, -0.4, 2.5], [-1.65, 1.25, 2.0], [0, 1.1, 2.1], [1.65, 1.25, 2.0],
    ] as const;
    const PH = [0.37, 0.71, 0.13, 0.55, 0.92, 0.28, 0.64];
    const NL = 18;
    const bars = layer(NODES.length * NL, g);
    const pts: Vector3[] = [];
    const lineV: number[] = [];
    const ends: Vector3[] = [];
    const from = new Vector3(master.x, TOP + 0.05, master.z + 0.32);
    NODES.forEach(([x, z, h]) => {
      box(g, 0.48, 0.16, 0.36, plastic, x, TOP + 0.08, z);
      box(g, 0.1, h, 0.1, metal2, x, TOP + 0.16 + h / 2, z);
      for (let k = 0; k < NL; k++) pts.push(new Vector3(x, TOP + 0.3 + (k / (NL - 1)) * (h - 0.25), z + 0.065));
      const end = new Vector3(x, TOP + 0.05, z - 0.18);
      ends.push(end);
      lineV.push(from.x, from.y, from.z, end.x, end.y, end.z);
    });
    placeLeds(bars, pts, 0.15);
    const castM = lineMat(c, 1.6, 0.4);
    segs(g, lineV, castM);
    const castPk = ends.map(() => dotSprite(g, BLUE, 1.6, 0.16));
    floorGlow(g, c, 2.4, 2.4, 0.35, master.x, TOP + 0.01, master.z);
    let lastFrame = -1;
    let lastTick = -1;
    let synced = 0;
    const counter = canvasTex(1024, 128, (x, w, h) => {
      x.fillStyle = "rgba(4,7,16,0.82)";
      pill(x, 4, 4, w - 8, h - 8, (h - 8) / 2);
      x.fill();
      x.strokeStyle = synced > 0.95 ? "#34d399" : "#00e5ff";
      x.lineWidth = 4;
      x.stroke();
      x.font = `700 38px ${MONO}`;
      x.textBaseline = "middle";
      x.textAlign = "left";
      setSpacing(x, 2);
      x.fillStyle = "#ffffff";
      x.fillText(`MULTICAST · FRAME ${String(Math.max(0, lastFrame) % 10000).padStart(4, "0")}`, 44, h / 2 + 3);
      x.textAlign = "right";
      x.fillStyle = synced > 0.95 ? "#34d399" : "#fbbf24";
      x.fillText(synced > 0.95 ? "ĐỒNG BỘ ✓" : "KHỚP NHỊP…", w - 44, h / 2 + 3);
    });
    const counterSprite = spriteOf(g, counter.tex, 3.6, 0.45);
    counterSprite.position.set(0, TOP + 3.15, -0.6);
    const c3 = FEATURE_STOPS[2];
    stations.push({
      update(t, act, p) {
        // Khớp nhịp theo tay cuộn: tới trạm thì 7 cột lệch pha co dần về 0.
        synced = smooth((p - (c3 - FEATURE_HOLD - 0.075)) / 0.06);
        const beat = Math.pow(Math.max(0, Math.cos(t * Math.PI * 1.6)), 12) * synced;
        NODES.forEach((_, n) => {
          const ph = t * 0.55 + PH[n] * (1 - synced) * 3;
          const head = fract(ph);
          for (let k = 0; k < NL; k++) {
            const u = k / (NL - 1);
            const d = fract(head - u * 0.98);
            const b = d < 0.38 ? Math.pow(1 - d / 0.38, 2) : 0.05;
            palette(ph * 0.22 + u * 0.25, tmp).multiplyScalar(0.3 + 2.4 * b + 1.4 * beat);
            setLed(bars, n * NL + k, tmp);
          }
          const f = fract(t * 0.8 + PH[n] * (1 - synced));
          castPk[n].position.lerpVectors(from, ends[n], f);
          castPk[n].material.opacity = Math.sin(f * Math.PI);
        });
        bars.flush();
        castM.opacity = 0.25 + 0.5 * beat + 0.2 * synced;
        for (let k = 0; k < 3; k++) setLed(masterLeds, k, tmp.copy(k ? c : GREEN).multiplyScalar(Math.sin(t * 8 + k) > 0 ? 2.2 : 0.3));
        masterLeds.flush();
        if (act > 0.01 && Math.floor(t * 10) !== lastTick) {
          lastTick = Math.floor(t * 10);
          lastFrame = Math.floor(t * 30);
          counter.redraw();
        }
      },
    });
  }

  // ================= Trạm 4: xLights timeline + cây thông LED + phổ nhạc LedFx =================
  {
    const g = stationGroups[3];
    const c = ACCENT[3];
    // Cây thông LED (mega tree): các dây LED toả từ đỉnh xuống vòng chân.
    const STR = hi ? 16 : 12;
    const PER = hi ? 22 : 16;
    const TH = 2.7;
    const TR = 1.1;
    const tree = new Group();
    tree.position.set(-1.3, TOP, 0.1);
    g.add(tree);
    const pole = new Mesh(geo(new CylinderGeometry(0.035, 0.05, TH + 0.2, 8)), metal2);
    pole.position.y = (TH + 0.2) / 2;
    tree.add(pole);
    loop(tree, circle(TR + 0.08, 48, 0.06), lineMat(c, 1.2, 0.5));
    const treeL = layer(STR * PER, tree);
    const treeU: { h: number; a: number }[] = [];
    const tp: Vector3[] = [];
    for (let s = 0; s < STR; s++)
      for (let k = 0; k < PER; k++) {
        const h = 0.12 + (k / (PER - 1)) * (TH - 0.15);
        const r = TR * (1 - h / (TH + 0.1));
        const a = (s / STR) * Math.PI * 2;
        tp.push(new Vector3(r * Math.cos(a), h, r * Math.sin(a)));
        treeU.push({ h: h / TH, a: s / STR });
      }
    placeLeds(treeL, tp, 0.12);
    const star = dotSprite(tree, new Color("#fff2b0"), 1.5, 0.32);
    star.position.y = TH + 0.12;
    floorGlow(tree, PURPLE, 3.6, 3.6, 0.35, 0, 0.012, 0);
    // Bảng timeline xLights: nền tĩnh + dải hiệu ứng cuộn ngang dưới đầu phát.
    const panel = new Group();
    panel.position.set(1.55, TOP + 1.7, -0.6);
    panel.rotation.y = -0.34;
    g.add(panel);
    const PW = 3.3;
    const PHt = 2.0;
    const TRACKS = ["Mega Tree", "Arch", "Matrix", "Audio"];
    const bg = canvasTex(1024, 620, (x, w, h) => {
      x.fillStyle = "rgba(6,9,22,0.9)";
      pill(x, 6, 6, w - 12, h - 12, 26);
      x.fill();
      x.strokeStyle = "rgba(255,45,149,0.75)";
      x.lineWidth = 4;
      x.stroke();
      x.font = `700 40px ${SANS}`;
      x.fillStyle = "#ffffff";
      x.textBaseline = "middle";
      x.fillText("xLights", 40, 62);
      x.font = `500 26px ${MONO}`;
      x.fillStyle = "#94a3b8";
      x.fillText("SEQUENCER · 40 FPS", 210, 64);
      x.fillStyle = "#34d399";
      x.beginPath();
      x.arc(w - 150, 62, 9, 0, Math.PI * 2);
      x.fill();
      x.fillText("PLAY", w - 128, 64);
      x.font = `600 26px ${MONO}`;
      TRACKS.forEach((name, k) => {
        const y = 134 + k * 112;
        x.fillStyle = "rgba(255,255,255,0.04)";
        x.fillRect(24, y, w - 48, 96);
        x.fillStyle = "#cbd5e1";
        x.fillText(name, 40, y + 48);
      });
    });
    const bgMesh = new Mesh(geo(new PlaneGeometry(PW, (PW * 620) / 1024)), mat(new MeshBasicMaterial({ map: bg.tex, transparent: true, depthWrite: false, toneMapped: false, color: WHITE.clone().multiplyScalar(0.95) })));
    panel.add(bgMesh);
    // Dải hiệu ứng: 9,6 s (4 hiệu ứng × 2,4 s), lặp vòng; cửa sổ thấy 4,8 s; đầu phát ở 35% bề ngang.
    const LOOP = 9.6;
    const FX = [
      { name: "Spirals", color: "#ff2d95" },
      { name: "Color Wash", color: "#a855f7" },
      { name: "Bars", color: "#00e5ff" },
      { name: "VU Meter", color: "#34d399" },
    ];
    const lane = canvasTex(2048, 448, (x, w) => {
      const px = w / LOOP;
      x.font = `600 30px ${MONO}`;
      x.textBaseline = "middle";
      FX.forEach((f, k) => {
        x.fillStyle = f.color + "cc";
        pill(x, k * 2.4 * px + 4, 8, 2.4 * px - 8, 96, 14);
        x.fill();
        x.fillStyle = "#04060c";
        x.fillText(f.name, k * 2.4 * px + 26, 58);
      });
      const blocks: [number, number, number, string][] = [
        [1, 0.2, 1.6, "#ff2d95"], [1, 2.2, 2.6, "#00e5ff"], [1, 5.3, 1.4, "#a855f7"], [1, 7.2, 2.0, "#ff2d95"],
        [2, 0.0, 3.0, "#00e5ff"], [2, 3.4, 1.8, "#ff2d95"], [2, 5.8, 3.4, "#a855f7"],
      ];
      for (const [row, s, len, col] of blocks) {
        x.fillStyle = col + "99";
        pill(x, s * px + 4, 8 + row * 112, len * px - 8, 96, 14);
        x.fill();
      }
      // Dạng sóng âm thanh.
      x.strokeStyle = "#34d399";
      x.lineWidth = 3;
      x.beginPath();
      for (let i = 0; i < w; i += 3) {
        const tt = (i / w) * LOOP;
        const a = spectrum(tt, 0, 12) * 40;
        x.moveTo(i, 8 + 3 * 112 + 48 - a);
        x.lineTo(i, 8 + 3 * 112 + 48 + a);
      }
      x.stroke();
    });
    lane.tex.wrapS = RepeatWrapping;
    lane.tex.repeat.x = 0.5;
    const LX0 = 0.24;
    const LW = (0.955 - LX0) * PW;
    const LH = (448 / 620) * ((PW * 620) / 1024);
    const laneMesh = new Mesh(geo(new PlaneGeometry(LW, LH)), mat(new MeshBasicMaterial({ map: lane.tex, transparent: true, depthWrite: false, toneMapped: false, color: WHITE.clone().multiplyScalar(0.92) })));
    const ph = (PW * 620) / 1024;
    laneMesh.position.set(-PW / 2 + LX0 * PW + LW / 2, ph / 2 - ((126 + 224) / 620) * ph, 0.005);
    panel.add(laneMesh);
    const XP = 0.35;
    const head = new Mesh(geo(new PlaneGeometry(0.018, LH + 0.08)), glowMat(WHITE, 1.3, 0.95));
    head.position.set(laneMesh.position.x - LW / 2 + XP * LW, laneMesh.position.y, 0.01);
    panel.add(head);
    const headTip = dotSprite(panel, WHITE, 1.4, 0.14);
    headTip.position.set(head.position.x, laneMesh.position.y + LH / 2 + 0.06, 0.012);
    // Cột phổ nhạc kiểu LedFx trước bảng.
    const NB = 12;
    const specM = mat(new MeshBasicMaterial({ toneMapped: false }));
    const spec = new InstancedMesh(geo(new BoxGeometry(0.13, 1, 0.13)), specM, NB);
    spec.instanceColor = new InstancedBufferAttribute(new Float32Array(NB * 3), 3);
    spec.frustumCulled = false;
    g.add(spec);
    const dummy = new Object3D();
    for (let k = 0; k < NB; k++) spec.setColorAt(k, tmp.copy(BLUE).lerp(PINK, k / (NB - 1)).multiplyScalar(1.15));
    const ledfx = label(g, "LEDFX · AUDIO REACTIVE", 2.3, { flat: true, color: "#6ee7b7", size: 50, k: 0.85 });
    ledfx.position.set(1.55, TOP + 0.006, 1.95);
    stations.push({
      update(t) {
        lane.tex.offset.x = fract(t / LOOP) - XP * 0.5;
        const fx = Math.floor(fract(t / LOOP) * 4);
        const loc = fract(t / 2.4);
        let lvl = 0;
        for (let k = 0; k < NB; k++) {
          const v = spectrum(t, k, NB);
          lvl += v / NB;
          const hh = 0.08 + v * 1.25;
          dummy.position.set(0.4 + k * 0.22, TOP + hh / 2, 1.3 - Math.abs(k - (NB - 1) / 2) * 0.03);
          dummy.scale.set(1, hh, 1);
          dummy.updateMatrix();
          spec.setMatrixAt(k, dummy.matrix);
        }
        spec.instanceMatrix.needsUpdate = true;
        spec.instanceColor!.needsUpdate = true;
        for (let i = 0; i < treeU.length; i++) {
          const { h, a } = treeU[i];
          let b = 0.04;
          if (fx === 0) {
            const s = fract(a + h * 0.9 - t * 0.55);
            b = s < 0.22 ? 1.8 : 0.06;
            palette(a * 0.5 + h * 0.2, tmp);
          } else if (fx === 1) {
            palette(t * 0.35, tmp);
            b = 0.8 + 1.0 * Math.exp(-fract(t * 2.1) * 5);
          } else if (fx === 2) {
            b = fract(h * 2.2 - t * 1.3) < 0.3 ? 1.8 : 0.05;
            tmp.copy(BLUE).lerp(WHITE, 0.15);
          } else {
            const top = lvl * 1.3;
            b = h < top ? 1.6 : 0.04;
            tmp.copy(GREEN).lerp(AMBER, clamp(h * 1.2)).lerp(RED, clamp((h - 0.75) * 4));
          }
          // Mờ vào / ra ở hai mép khối hiệu ứng cho đỡ giật.
          b *= 0.4 + 0.6 * smooth(Math.min(loc, 1 - loc) * 12);
          setLed(treeL, i, tmp.multiplyScalar(b));
        }
        treeL.flush();
        star.material.opacity = 0.7 + 0.3 * Math.sin(t * 3);
      },
    });
  }

  // ================= Trạm 5: mọi kiểu LED — ma trận, POI, thanh LED, gầm ô tô =================
  {
    const g = stationGroups[4];
    const c = ACCENT[4];
    // Màn ma trận LED 64 × 32 (cùng mô hình phòng trưng bày).
    const panel = buildMatrixPanel(0.031, layer, owned);
    panel.group.position.set(-1.2, TOP, -0.95);
    panel.group.rotation.y = 0.14;
    g.add(panel.group);
    // Gậy POI quay, vệt sáng lưu ảnh vẽ thành hoa văn.
    const poi = new Group();
    poi.position.set(1.35, TOP + 1.45, -0.9);
    poi.rotation.y = -0.18;
    g.add(poi);
    const wand = new Mesh(geo(new BoxGeometry(0.06, 1.72, 0.04)), metal2);
    poi.add(wand);
    const hub = new Mesh(geo(new CylinderGeometry(0.06, 0.06, 0.12, 12)), plastic);
    hub.rotation.x = Math.PI / 2;
    poi.add(hub);
    const NR = 12;
    const NT = hi ? 40 : 24;
    const trail = layer(NR * 2 * NT, poi);
    for (let i = 0; i < NR * 2 * NT; i++) trail.size[i] = 0.06;
    trail.flush(false, false, true);
    floorGlow(g, PURPLE, 2.6, 2.6, 0.3, 1.35, TOP + 0.01, -0.9);
    // Thanh LED uốn sóng.
    const NS = 36;
    const stripPts: Vector3[] = [];
    for (let i = 0; i < NS; i++) {
      const x = -1.0 + (i / (NS - 1)) * 2.0;
      stripPts.push(new Vector3(-1.25 + x, TOP + 0.42 + 0.2 * Math.sin(x * 3.1), 1.2 + 0.12 * Math.cos(x * 2.6)));
    }
    for (let i = 0; i < NS - 1; i++) {
      const a = stripPts[i];
      const b = stripPts[i + 1];
      const seg = box(g, a.distanceTo(b) + 0.01, 0.03, 0.12, plastic, (a.x + b.x) / 2, (a.y + b.y) / 2 - 0.03, (a.z + b.z) / 2);
      seg.lookAt(b.x, b.y - 0.03, b.z);
      seg.rotateY(Math.PI / 2);
    }
    const strip = layer(NS, g);
    placeLeds(strip, stripPts, 0.12);
    // Ô tô khung dây, LED gầm sáng đổi màu.
    const car = new Group();
    car.position.set(1.35, TOP, 1.2);
    car.rotation.y = -0.45;
    car.scale.setScalar(1.08);
    g.add(car);
    const prof: [number, number][] = [
      [-1.0, 0.22], [-1.02, 0.42], [-0.9, 0.5], [-0.5, 0.54], [-0.22, 0.76], [0.3, 0.78], [0.58, 0.54], [0.95, 0.47], [1.02, 0.3], [0.98, 0.22],
    ];
    const carV: number[] = [];
    const ZW = 0.4;
    for (let i = 0; i < prof.length; i++) {
      const [x0, y0] = prof[i];
      const [x1, y1] = prof[(i + 1) % prof.length];
      for (const z of [-ZW, ZW]) carV.push(x0, y0, z, x1, y1, z);
      carV.push(x0, y0, -ZW, x0, y0, ZW);
    }
    for (const wx of [-0.62, 0.62])
      for (const z of [-ZW - 0.01, ZW + 0.01])
        for (let k = 0; k < 16; k++) {
          const a0 = (k / 16) * Math.PI * 2;
          const a1 = ((k + 1) / 16) * Math.PI * 2;
          carV.push(wx + 0.17 * Math.cos(a0), 0.19 + 0.17 * Math.sin(a0), z, wx + 0.17 * Math.cos(a1), 0.19 + 0.17 * Math.sin(a1), z);
        }
    segs(car, carV, lineMat(c, 1.5, 0.9));
    const UG = 34;
    const under = layer(UG, car);
    const ugPts: Vector3[] = [];
    for (let i = 0; i < UG; i++) {
      const f = (i / UG) * 2 * (1.7 + 0.6);
      let x: number;
      let z: number;
      if (f < 1.7) [x, z] = [-0.85 + f, -0.3];
      else if (f < 2.3) [x, z] = [0.85, -0.3 + (f - 1.7)];
      else if (f < 4.0) [x, z] = [0.85 - (f - 2.3), 0.3];
      else [x, z] = [-0.85, 0.3 - (f - 4.0)];
      ugPts.push(new Vector3(x, 0.1, z));
    }
    placeLeds(under, ugPts, 0.11);
    const ugGlow = floorGlow(car, c, 2.6, 1.4, 0.55, 0, 0.012, 0);
    const tags: [string, number, number][] = [
      ["MA TRẬN LED", -1.2, -0.25],
      ["GẬY POI", 1.35, -0.25],
      ["THANH LED", -1.25, 2.0],
      ["GẦM Ô TÔ", 1.35, 2.15],
    ];
    for (const [text, x, z] of tags) {
      const l = label(g, text, 1.35, { flat: true, color: "#a5f3fc", size: 60, w: 512, h: 96, spacing: 3, k: 0.85 });
      l.position.set(x, TOP + 0.006, z);
    }
    stations.push({
      update(t) {
        panel.update(t, 1);
        // POI: 2,2 vòng / giây; vệt lưu ảnh NT bước về sau, mờ dần.
        const th = t * Math.PI * 2 * 2.2;
        wand.rotation.z = th - Math.PI / 2;
        let n = 0;
        for (let k = 0; k < NT; k++) {
          const a = th - k * 0.14;
          const fade = Math.pow(1 - k / NT, 1.6);
          for (let s = 0; s < 2; s++)
            for (let i = 0; i < NR; i++) {
              const r = (0.14 + i * 0.062) * (s ? -1 : 1);
              const phi = a + (s ? Math.PI : 0);
              trail.pos[n * 3] = r * Math.cos(a);
              trail.pos[n * 3 + 1] = r * Math.sin(a);
              trail.pos[n * 3 + 2] = 0;
              const petal = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.cos(5 * phi + Math.abs(r) * 7 - t * 1.3), 2);
              palette(Math.abs(r) * 1.1 + t * 0.05, tmp).multiplyScalar(2.3 * petal * fade);
              setLed(trail, n, tmp);
              n++;
            }
        }
        trail.flush(true, true);
        // Thanh LED: sao chổi chạy, đuôi đổi màu.
        for (let i = 0; i < NS; i++) {
          const u = i / (NS - 1);
          const d = fract(t * 0.45 - u);
          const b = d < 0.35 ? Math.pow(1 - d / 0.35, 2) * 2.6 : 0.05;
          palette(u * 0.6 - t * 0.2, tmp).multiplyScalar(b + 0.05);
          setLed(strip, i, tmp);
        }
        strip.flush();
        palette(t * 0.12, tmp2);
        for (let i = 0; i < UG; i++) setLed(under, i, tmp.copy(tmp2).lerp(WHITE, 0.1).multiplyScalar(1.8 + 0.6 * Math.sin(t * 4 + i * 0.5)));
        under.flush();
        (ugGlow.material as MeshBasicMaterial).color.copy(tmp2).multiplyScalar(1.1);
      },
    });
  }

  // ================= Trạm 6: web dashboard trên điện thoại, giới hạn dòng điện =================
  {
    const g = stationGroups[5];
    const c = ACCENT[5];
    const LIMIT = 4.0;
    const MAXA = 8.0;
    const DRAW = 6.4;
    const CHIPS = ["WS2812", "SK6812", "GS8208"];
    const state = { b: 0.5, cur: 0, lim: false, chip: 0 };
    const fmt = (v: number) => v.toFixed(1).replace(".", ",");
    const ui = canvasTex(360, 768, (x, w) => {
      x.fillStyle = "#05070f";
      x.fillRect(0, 0, w, 768);
      x.textBaseline = "middle";
      x.font = `600 15px ${SANS}`;
      x.fillStyle = "#94a3b8";
      x.fillText("9:41", 26, 26);
      x.fillRect(w - 58, 20, 30, 12);
      x.font = `700 30px ${SANS}`;
      x.fillStyle = "#ffffff";
      x.fillText("HSL Dashboard", 26, 78);
      x.font = `500 15px ${SANS}`;
      x.fillStyle = "#34d399";
      x.beginPath();
      x.arc(32, 112, 5, 0, Math.PI * 2);
      x.fill();
      x.fillText("Đang kết nối · trình duyệt", 44, 113);
      const card = (y: number, h: number, title: string) => {
        x.fillStyle = "rgba(255,255,255,0.05)";
        pill(x, 18, y, w - 36, h, 18);
        x.fill();
        x.font = `600 14px ${MONO}`;
        x.fillStyle = "#94a3b8";
        setSpacing(x, 1);
        x.fillText(title, 34, y + 26);
        setSpacing(x, 0);
      };
      card(146, 116, "LOẠI CHIP LED");
      CHIPS.forEach((name, k) => {
        const px = 34 + k * 100;
        const on = k === state.chip;
        x.fillStyle = on ? "rgba(255,45,149,0.25)" : "rgba(255,255,255,0.06)";
        pill(x, px, 186, 90, 50, 14);
        x.fill();
        if (on) {
          x.strokeStyle = "#ff2d95";
          x.lineWidth = 2;
          x.stroke();
        }
        x.font = `700 16px ${MONO}`;
        x.fillStyle = on ? "#ffffff" : "#94a3b8";
        x.textAlign = "center";
        x.fillText(name, px + 45, 212);
        x.textAlign = "left";
      });
      const slider = (y: number, title: string, value: string, f: number, color: string) => {
        card(y, 120, title);
        x.font = `700 34px ${SANS}`;
        x.fillStyle = "#ffffff";
        x.textAlign = "right";
        x.fillText(value, w - 34, y + 30);
        x.textAlign = "left";
        x.fillStyle = "rgba(255,255,255,0.1)";
        pill(x, 34, y + 80, w - 68, 10, 5);
        x.fill();
        x.fillStyle = color;
        pill(x, 34, y + 80, (w - 68) * f, 10, 5);
        x.fill();
        x.fillStyle = "#ffffff";
        x.beginPath();
        x.arc(34 + (w - 68) * f, y + 85, 13, 0, Math.PI * 2);
        x.fill();
      };
      slider(278, "ĐỘ SÁNG", `${Math.round(state.b * 100)}%`, state.b, "#ff2d95");
      slider(414, "GIỚI HẠN DÒNG", `${fmt(LIMIT)} A`, LIMIT / MAXA, "#00e5ff");
      card(550, 150, "DÒNG ĐIỆN TIÊU THỤ");
      x.font = `700 40px ${SANS}`;
      x.fillStyle = state.lim ? "#fbbf24" : "#ffffff";
      x.fillText(`${fmt(state.cur)} A`, 34, 620);
      x.fillStyle = "rgba(255,255,255,0.1)";
      pill(x, 34, 660, w - 68, 14, 7);
      x.fill();
      x.fillStyle = state.lim ? "#fbbf24" : "#34d399";
      pill(x, 34, 660, (w - 68) * (state.cur / LIMIT), 14, 7);
      x.fill();
      x.font = `700 14px ${MONO}`;
      x.textAlign = "right";
      x.fillText(state.lim ? "ĐANG GIỚI HẠN" : "AN TOÀN", w - 34, 620);
      x.textAlign = "left";
    });
    const phone = new Group();
    phone.position.set(-1.25, TOP + 1.6, 0.05);
    phone.rotation.set(-0.08, 0.34, 0);
    g.add(phone);
    const PWd = 1.2;
    const PHh = 2.5;
    const pGeo = geo(new ExtrudeGeometry(roundedRect(PWd, PHh, 0.16), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 8 }));
    pGeo.translate(0, 0, -0.03);
    phone.add(new Mesh(pGeo, metal2));
    const scr = new Mesh(geo(new PlaneGeometry(PWd - 0.08, ((PWd - 0.08) * 768) / 360)), mat(new MeshBasicMaterial({ map: ui.tex, toneMapped: false, color: WHITE.clone().multiplyScalar(0.95) })));
    scr.position.z = 0.054;
    phone.add(scr);
    floorGlow(g, c, 2.6, 2.6, 0.2, -1.25, TOP + 0.01, 0.1);
    // Tấm LED 8 × 8: độ sáng theo thanh trượt nhưng không vượt ngưỡng dòng.
    const pn = new Group();
    pn.position.set(1.05, TOP + 1.55, -0.85);
    pn.rotation.y = -0.22;
    g.add(pn);
    box(pn, 1.35, 1.35, 0.08, chipMat, 0, 0, -0.05);
    loop(pn, [new Vector3(-0.69, -0.69, 0), new Vector3(0.69, -0.69, 0), new Vector3(0.69, 0.69, 0), new Vector3(-0.69, 0.69, 0)], lineMat(c, 1.4, 0.8));
    const post = new Mesh(geo(new CylinderGeometry(0.04, 0.05, 0.9, 8)), metal2);
    post.position.set(0, -1.1, -0.06);
    pn.add(post);
    const grid = layer(64, pn);
    const gp: Vector3[] = [];
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) gp.push(new Vector3((i - 3.5) * 0.155, (j - 3.5) * 0.155, 0.01));
    placeLeds(grid, gp, 0.14);
    // Đồng hồ dòng điện (vòng cung, vùng đỏ trên ngưỡng giới hạn, kim).
    const gauge = new Group();
    gauge.position.set(1.45, TOP + 0.45, 1.25);
    gauge.rotation.set(-0.25, -0.3, 0);
    g.add(gauge);
    const GR = 0.78;
    const ang = (v: number) => Math.PI * (1 - v / MAXA);
    const arcV: number[] = [];
    const redV: number[] = [];
    for (let k = 0; k < 48; k++) {
      const v0 = (k / 48) * MAXA;
      const v1 = ((k + 1) / 48) * MAXA;
      (v0 >= LIMIT ? redV : arcV).push(GR * Math.cos(ang(v0)), GR * Math.sin(ang(v0)), 0, GR * Math.cos(ang(v1)), GR * Math.sin(ang(v1)), 0);
    }
    for (let k = 0; k <= 16; k++) {
      const a = ang((k / 16) * MAXA);
      const r0 = k % 4 === 0 ? GR - 0.16 : GR - 0.08;
      ((k / 16) * MAXA > LIMIT ? redV : arcV).push(r0 * Math.cos(a), r0 * Math.sin(a), 0, GR * Math.cos(a), GR * Math.sin(a), 0);
    }
    segs(gauge, arcV, lineMat(BLUE, 1.6, 0.95));
    segs(gauge, redV, lineMat(RED, 1.8, 0.95));
    const needle = new Group();
    gauge.add(needle);
    const nd = new Mesh(geo(new PlaneGeometry(0.03, GR - 0.06)), glowMat(WHITE, 2, 0.95));
    nd.position.y = (GR - 0.06) / 2;
    needle.add(nd);
    dotSprite(gauge, WHITE, 2, 0.16);
    const reading = canvasTex(512, 160, (x, w, h) => {
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.font = `700 64px ${MONO}`;
      x.fillStyle = state.lim ? "#fbbf24" : "#ffffff";
      x.fillText(`${fmt(state.cur)} A`, w / 2, h * 0.38);
      x.font = `600 30px ${MONO}`;
      x.fillStyle = state.lim ? "#fbbf24" : "#94a3b8";
      x.fillText(state.lim ? "CHẠM NGƯỠNG" : `NGƯỠNG ${fmt(LIMIT)} A`, w / 2, h * 0.8);
    });
    const rd = new Mesh(geo(new PlaneGeometry(1.0, 0.31)), mat(new MeshBasicMaterial({ map: reading.tex, transparent: true, depthWrite: false, toneMapped: false })));
    rd.position.set(0, -0.2, 0);
    gauge.add(rd);
    // Kết nối điện thoại → tấm LED.
    phone.updateMatrix();
    const fromP = new Vector3(0, PHh / 2, 0).applyMatrix4(phone.matrix);
    const toP = new Vector3(1.05, TOP + 2.25, -0.85);
    const wl = new QuadraticBezierCurve3(fromP, fromP.clone().lerp(toP, 0.5).add(new Vector3(0, 0.9, 0)), toP);
    tube(g, wl, 0.012, glowMat(c, 1.6, 0.4), 40);
    const wpk = [0, 1, 2].map(() => dotSprite(g, WHITE, 1.5, 0.15));
    let lastUi = -1;
    stations.push({
      update(t, act) {
        state.b = 0.2 + 0.8 * (0.5 - 0.5 * Math.cos((t * Math.PI * 2) / 7));
        state.cur = Math.min(LIMIT, state.b * DRAW);
        state.lim = state.b * DRAW >= LIMIT - 0.001;
        state.chip = Math.floor(t / 3) % 3;
        const eff = state.cur / DRAW;
        for (let j = 0; j < 8; j++)
          for (let i = 0; i < 8; i++) {
            const a = Math.atan2(j - 3.5, i - 3.5) / (Math.PI * 2);
            const d = Math.hypot(i - 3.5, j - 3.5) / 5;
            palette(a + d * 0.6 - t * 0.25, tmp).multiplyScalar(0.15 + 3.2 * eff);
            setLed(grid, j * 8 + i, tmp);
          }
        grid.flush();
        needle.rotation.z = ang(state.cur) - Math.PI / 2;
        wpk.forEach((sp, j) => {
          const f = fract(t * 0.7 + j / 3);
          wl.getPoint(f, sp.position);
          sp.material.opacity = Math.sin(f * Math.PI);
        });
        const tick = Math.floor(t * 12);
        if (act > 0.01 && tick !== lastUi) {
          lastUi = tick;
          ui.redraw();
          reading.redraw();
        }
      },
    });
  }

  // ---- Nạp bo thật (lõi 4X + 2X PRO của trạm Wi-Fi) ----
  const mats = boardMaterials(owned);
  const boardRoots = loadBoards(
    boardJobs,
    mats,
    owned,
    () => !disposed && !failed,
    () => {
      ready = true;
      bootT = clock;
      canvas.style.opacity = "1";
      opts.onReady();
    },
    fail,
  );
  document.fonts?.ready.then(() => {
    if (!disposed) redraws.forEach((r) => r());
  });

  // ---- Máy quay theo vị trí cuộn ----
  let W = 0;
  let H = 0;
  let portrait = false;
  const cur: Shot = { ...OVER };
  const shotOf = (k: Key): Shot => (portrait && k.por ? { ...k, ...k.por } : k);
  const FIELDS = ["a", "r", "ty", "d", "yaw", "pitch", "off", "offY"] as const;
  function camAt(p: number) {
    let i = 0;
    while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
    const A = shotOf(KEYS[i]);
    const B = shotOf(KEYS[i + 1]);
    const k = smooth((p - KEYS[i].p) / (KEYS[i + 1].p - KEYS[i].p));
    for (const f of FIELDS) cur[f] = lerp(A[f], B[f], k);
    const arc = Math.sin(Math.PI * k) * (KEYS[i + 1].lift ?? 0);
    cur.d += arc * 4;
    cur.pitch += arc * 0.16;
  }
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (fine) window.addEventListener("pointermove", onPointer, { passive: true });

  let scrollP = 0;
  let smoothP = -1;
  let forcedP: number | null = null;
  let centered = false;
  const onScroll = () => {
    const total = section.offsetHeight - host.clientHeight;
    scrollP = total > 0 ? clamp(-section.getBoundingClientRect().top / total) : 0;
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  const band = (p: number, a: number, b: number, c: number, d: number) => smooth((p - a) / (b - a)) * (1 - smooth((p - c) / (d - c)));
  let lastOverlay = -1;
  let step = -2;
  function applyOverlays(p: number) {
    let s = -1;
    FEATURE_STOPS.forEach((c, i) => {
      if (Math.abs(p - c) < FEATURE_HOLD + 0.045) s = i;
    });
    if (s !== step) {
      step = s;
      opts.onStep(s);
    }
    if (Math.abs(p - lastOverlay) < 0.0005) return;
    lastOverlay = p;
    const o0 = 1 - smooth((p - 0.012) / 0.05);
    section.dataset.intro = o0 > 0.5 ? "1" : "0";
    const { intro, caps, hint } = overlays;
    if (intro) {
      intro.style.opacity = String(o0);
      intro.style.transform = `translate3d(0, ${-(1 - o0) * 40}px, 0)`;
      intro.style.pointerEvents = o0 < 0.3 ? "none" : "";
      intro.style.visibility = o0 < 0.01 ? "hidden" : "";
    }
    if (hint) hint.style.opacity = String(o0);
    caps.forEach((el, i) => {
      if (!el) return;
      const c = FEATURE_STOPS[i];
      const o = band(p, c - FEATURE_HOLD - 0.035, c - FEATURE_HOLD, c + FEATURE_HOLD, c + FEATURE_HOLD + 0.035);
      el.style.opacity = String(o);
      el.style.transform = `translate3d(0, ${(1 - o) * 24}px, 0)`;
      el.style.pointerEvents = o > 0.5 ? "auto" : "none";
      el.style.visibility = o < 0.01 ? "hidden" : "";
    });
  }

  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    portrait = W / H < 1;
    renderer.setSize(W, H, false);
    composer?.setSize(W, H);
    camera.aspect = W / H;
    camera.fov = portrait ? 32 + (1 - camera.aspect) * 28 : 32 + Math.max(0, 16 / 9 - camera.aspect) * 12;
    camera.updateProjectionMatrix();
    setLedScale(ledMat, renderer, camera, H, composer ? 0.18 : 0.34);
    onScroll();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  let visible = true;
  const io = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
  });
  io.observe(host);

  let clock = 0;
  let last = performance.now();
  let probeFrames = 0;
  let probeTime = 0;
  const target = new Vector3();

  function frame(dt: number) {
    const t = clock;
    if (smoothP < 0) smoothP = scrollP;
    smoothP += (scrollP - smoothP) * (1 - Math.exp(-dt * 6));
    const p = forcedP ?? smoothP;
    applyOverlays(p);
    camAt(p);
    if (fine) {
      const k = 1 - Math.exp(-dt * 3);
      mouse.sx += (mouse.x - mouse.sx) * k;
      mouse.sy += (mouse.y - mouse.sy) * k;
    } else {
      mouse.sx = Math.sin(t * 0.3) * 0.4;
      mouse.sy = Math.sin(t * 0.21) * 0.3;
    }
    target.set(cur.r * Math.sin(cur.a), cur.ty, cur.r * Math.cos(cur.a));
    const dir = cur.a + cur.yaw + mouse.sx * 0.07;
    const pitch = cur.pitch + mouse.sy * 0.04;
    camera.position.set(
      target.x + cur.d * Math.cos(pitch) * Math.sin(dir),
      target.y + cur.d * Math.sin(pitch),
      target.z + cur.d * Math.cos(pitch) * Math.cos(dir),
    );
    camera.lookAt(target);
    const off = centered ? 0 : cur.off;
    const offY = centered ? 0 : cur.offY;
    if (portrait) camera.setViewOffset(W, H, 0, H * offY, W, H);
    else camera.setViewOffset(W, H, -off * W, 0, W, H);

    const on = ready ? clamp((t - bootT) / 0.6) : 0;
    floorMat.uniforms.uTime.value = t;
    beamMat.uniforms.uTime.value = t;
    // Trạm đang xem: đường mạch sáng mạnh hơn, LED viền bệ chạy nhanh.
    stations.forEach((st, i) => {
      const c = FEATURE_STOPS[i];
      const act = band(p, c - 0.11, c - FEATURE_HOLD, c + FEATURE_HOLD, c + 0.11);
      const parts = stationParts[i];
      parts.bus.uniforms.uTime.value = t;
      parts.bus.uniforms.uBoost.value = act;
      parts.ring.rotation.y = t * 0.05 * (i % 2 ? 1 : -1);
      for (let k = 0; k < RIM_N; k++) {
        const d = fract(t * (0.25 + 0.35 * act) - k / RIM_N);
        tmp.copy(ACCENT[i]).multiplyScalar((0.25 + (d < 0.12 ? (1 - d / 0.12) * 2.4 : 0) + act * 0.5) * on);
        setLed(parts.rim, k, tmp);
      }
      parts.rim.flush();
      st.update(t, act, p);
    });
    ringTrace.uniforms.uTime.value = t;
    ringTrace.uniforms.uBoost.value = 0.4;
    // Lõi: bo bồng bềnh, xoay chậm; hai vòng LED chảy màu.
    coreBoard.position.y = 2.1 + Math.sin(t * 0.8) * 0.08;
    coreBoard.rotation.y = t * 0.12;
    ringA.rotation.y = -t * 0.25;
    ringB.rotation.y = t * 0.18;
    ringB.rotation.z = Math.sin(t * 0.3) * 0.25;
    for (let k = 0; k < ringN; k++) {
      palette(k / ringN + t * 0.08, tmp).multiplyScalar(1.9 * on);
      setLed(ledRingA, k, tmp);
      palette(k / ringN * 2 - t * 0.12 + 0.5, tmp).multiplyScalar(1.6 * on);
      setLed(ledRingB, k, tmp);
    }
    ledRingA.flush();
    ledRingB.flush();
    sky.rotation.y = t * 0.008;
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  let raf = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (!visible || document.hidden || !W) return;
    clock += dt;
    try {
      frame(dt);
    } catch (error) {
      cancelAnimationFrame(raf);
      fail(error);
      return;
    }
    if (composer && ready && probeFrames < 120) {
      probeFrames++;
      probeTime += dt;
      if (probeFrames === 120 && probeTime / 120 > 1 / 40) {
        composer.dispose();
        composer = null;
        quality = "low";
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
        W = 0;
        resize();
      }
    }
  };
  raf = requestAnimationFrame(tick);
  // Đặt chữ đúng vị trí cuộn ngay (engine dựng lại giữa chừng thì không thấy nhảy).
  onScroll();
  applyOverlays(scrollP);

  return {
    preview(p, c = false) {
      forcedP = p;
      centered = c;
      lastOverlay = -1;
    },
    snapshot(type = "image/webp", q = 0.9) {
      frame(0);
      return canvas.toDataURL(type, q);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      composer?.dispose();
      disposeBoards(boardRoots);
      owned.geometries.forEach((g) => g.dispose());
      owned.materials.forEach((m) => m.dispose());
      textures.forEach((x) => x.dispose());
      sky.geometry.dispose();
      (sky.material as Material).dispose();
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      // Về trạng thái ban đầu của trang (tiêu đề hiện, chú thích ẩn): engine có thể được dựng lại khi cuộn quay lại.
      delete section.dataset.intro;
      for (const el of [overlays.intro, overlays.hint]) {
        if (!el) continue;
        el.style.opacity = "";
        el.style.transform = "";
        el.style.pointerEvents = "";
        el.style.visibility = "";
      }
      for (const el of overlays.caps) {
        if (!el) continue;
        el.style.opacity = "0";
        el.style.transform = "";
        el.style.pointerEvents = "none";
        el.style.visibility = "hidden";
      }
    },
  };
}
