// Phần "Hệ sinh thái" trang chủ: khung dính full màn hình, sơ đồ truyền dẫn 3D: phần mềm (laptop / điện thoại, màn
// hình vẽ giao diện giả lập) → router Wi-Fi phát sóng → dòng gói dữ liệu → bo HSL 4X thật (GLB) → 4 dải LED toả ra
// từ 4 cổng, mỗi phần mềm một kiểu hiệu ứng. Cuộn tới đâu đổi phần mềm tới đó (mốc 1..4, ecoSteps.ts), máy quay
// vòng quanh sơ đồ; mốc 5 sà vào bo + dải LED (bộ chuyển mức Level Shifter). Nhãn là phần tử HTML của Ecosystem.tsx,
// engine chỉ đặt vị trí theo hình chiếu mỗi khung. Chỉ nạp qua import() động trong Ecosystem.tsx.
import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  FogExp2,
  GridHelper,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  Vector3,
  type Material,
  type Object3D,
} from "three";
import type { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { BOARDS } from "../board3d/boards";
import { boardMaterials, disposeBoards, loadBoards, type Owned } from "./boardModel";
import { BLUE, PINK, PURPLE, WHITE, buildEnvironment, clamp, dotTexture, dust, lerp, ledLayer, ledPointsMaterial, makeBloom, makeRenderer, palette, setLedScale, type LedLayer } from "./common";
import { ECO_HOLD, ECO_INTRO, ECO_SOFTWARE, ECO_STOPS, type EcoSoftware } from "./ecoSteps";
import { createStage, type Box, type StageOverlays } from "./stage";
import type { Quality } from "./support";

export type { EcoSoftware } from "./ecoSteps";

export interface EcoLabels {
  app?: HTMLElement | null;
  router?: HTMLElement | null;
  ctrl?: HTMLElement | null;
  leds?: HTMLElement | null;
}

export interface EcoEngineOptions {
  host: HTMLElement;
  /** Section dài chứa khung dính: vị trí cuộn tính trên section này. */
  section: HTMLElement;
  quality: Quality;
  /** Có chuột: máy quay nghiêng nhẹ theo chuột. */
  interactive: boolean;
  overlays: StageOverlays;
  labels: EcoLabels;
  /** Mốc đang xem (-1 = tiêu đề mở đầu / giữa hai mốc). */
  onStep(step: number): void;
  /** Phần mềm đang chạy trên sơ đồ đổi (để đổi chữ nhãn). */
  onSoftware(id: EcoSoftware): void;
  onReady(): void;
  onError(error: unknown): void;
}

export interface EcoEngine {
  /** Chỉ dùng lúc chụp ảnh chờ: giữ sơ đồ ở vị trí cuộn p (null = theo trang); centered = sơ đồ giữa khung. */
  preview(p: number | null, centered?: boolean): void;
  snapshot(type?: string, quality?: number): string;
  dispose(): void;
}

/** Màu chủ đạo từng phần mềm (cùng particleColor trong Ecosystem.tsx). */
const THEME: Record<EcoSoftware, Color> = {
  xlights: new Color("#ff007f"),
  ledfx: new Color("#00f0ff"),
  wled: PURPLE,
  artnet: new Color("#06b6d4"),
};
const STRIPS = 4;
const STRIP_N = 64;
const STRIP_L = 1.75;
const FLOW_N = 90;
const RING_N = 72;

const DEVICE_Z = -2.75;
const ROUTER_Z = -0.95;
const BOARD_Z = 0.55;
const BOARD_S = 0.36;

// ---- Giao diện giả lập trên màn hình thiết bị (canvas 2D → texture) ----
const UI_W = 512;
const UI_H = 320;
function drawUi(x: CanvasRenderingContext2D, id: EcoSoftware, t: number, w: number, h: number) {
  x.fillStyle = "#07080e";
  x.fillRect(0, 0, w, h);
  const hue = (k: number) => {
    const c = palette(k, new Color());
    return `rgb(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0})`;
  };
  x.font = "bold 15px Arial, sans-serif";
  x.textBaseline = "middle";
  if (id === "xlights") {
    // Timeline: dạng sóng nhạc, các hàng mô hình với khối hiệu ứng, vạch phát chạy ngang.
    x.fillStyle = "#11131c";
    x.fillRect(0, 0, w, 30);
    x.fillStyle = "#e2e8f0";
    x.fillText("xLights · Sequencer", 12, 15);
    x.fillStyle = "#1c2030";
    x.fillRect(0, 34, w, 40);
    x.strokeStyle = "#ff4fa3";
    x.beginPath();
    for (let i = 0; i < w; i += 3) {
      const a = 14 * Math.abs(Math.sin(i * 0.05) * Math.sin(i * 0.013 + 1)) + 2;
      x.moveTo(i, 54 - a);
      x.lineTo(i, 54 + a);
    }
    x.stroke();
    const rows = 8;
    for (let r = 0; r < rows; r++) {
      const y = 82 + r * 28;
      x.fillStyle = r % 2 ? "#0c0e16" : "#0f121b";
      x.fillRect(0, y, w, 26);
      x.fillStyle = "#64748b";
      x.font = "12px Arial, sans-serif";
      x.fillText(`Model ${r + 1}`, 8, y + 13);
      for (let k = 0; k < 6; k++) {
        const x0 = 84 + ((k * 97 + r * 41) % 380);
        const bw = 30 + ((k * 53 + r * 17) % 60);
        x.fillStyle = hue(r * 0.13 + k * 0.21);
        x.globalAlpha = 0.85;
        x.fillRect(x0, y + 4, Math.min(bw, w - x0 - 4), 18);
        x.globalAlpha = 1;
      }
    }
    const px = 84 + ((t * 70) % (w - 90));
    x.fillStyle = "#fff";
    x.fillRect(px, 34, 2, h - 34);
  } else if (id === "ledfx") {
    x.fillStyle = "#e2e8f0";
    x.fillText("LedFx · Energy", 14, 20);
    const bars = 24;
    for (let k = 0; k < bars; k++) {
      const lv = clamp(0.35 + 0.35 * Math.sin(t * 6.1 + k * 0.7) * Math.sin(t * 2.3 + k * 0.31) + 0.25 * Math.sin(t * 9.7 + k * 1.9) ** 2, 0.06, 1);
      const bw = (w - 40) / bars;
      const bh = lv * (h - 80);
      const g = x.createLinearGradient(0, h - 20, 0, h - 20 - (h - 80));
      g.addColorStop(0, "#00f0ff");
      g.addColorStop(0.6, "#a855f7");
      g.addColorStop(1, "#ff2d95");
      x.fillStyle = g;
      x.fillRect(20 + k * bw + 2, h - 20 - bh, bw - 4, bh);
    }
  } else if (id === "artnet") {
    x.fillStyle = "#e2e8f0";
    x.fillText("Art-Net · Universe 1 · DMX512", 14, 20);
    const ch = 12;
    for (let k = 0; k < ch; k++) {
      const cx = 30 + k * ((w - 60) / (ch - 1));
      const lv = 0.5 + 0.45 * Math.sin(t * 0.9 + k * 0.8);
      x.fillStyle = "#1e2433";
      x.fillRect(cx - 3, 50, 6, h - 100);
      x.fillStyle = "#06b6d4";
      x.fillRect(cx - 3, 50 + (1 - lv) * (h - 100), 6, lv * (h - 100));
      x.fillStyle = "#cbd5e1";
      x.fillRect(cx - 12, 44 + (1 - lv) * (h - 100), 24, 12);
      x.fillStyle = "#64748b";
      x.font = "11px Arial, sans-serif";
      x.fillText(String(k + 1), cx - 5, h - 34);
      x.fillText(String(Math.round(lv * 255)), cx - 9, h - 18);
    }
  } else {
    // Ứng dụng điện thoại (khung dọc): vòng màu, thanh độ sáng, các vùng LED.
    x.fillStyle = "#e2e8f0";
    x.fillText("ARGB HSL", 16, 26);
    const cx = w / 2;
    const cy = h * 0.36;
    const r = w * 0.34;
    for (let a = 0; a < 360; a += 3) {
      x.fillStyle = `hsl(${a}, 95%, 55%)`;
      x.beginPath();
      x.moveTo(cx, cy);
      x.arc(cx, cy, r, ((a - 1.5) * Math.PI) / 180, ((a + 2) * Math.PI) / 180);
      x.fill();
    }
    x.fillStyle = "#07080e";
    x.beginPath();
    x.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
    x.fill();
    const ka = t * 0.6;
    x.fillStyle = "#fff";
    x.beginPath();
    x.arc(cx + Math.cos(ka) * r * 0.78, cy + Math.sin(ka) * r * 0.78, 10, 0, Math.PI * 2);
    x.fill();
    const sy = h * 0.66;
    x.fillStyle = "#1e2433";
    x.fillRect(24, sy, w - 48, 10);
    x.fillStyle = "#a855f7";
    x.fillRect(24, sy, (w - 48) * (0.6 + 0.25 * Math.sin(t * 0.8)), 10);
    for (let k = 0; k < 8; k++) {
      const zx = 24 + (k % 4) * ((w - 48) / 4);
      const zy = h * 0.74 + Math.floor(k / 4) * 46;
      x.fillStyle = "#151926";
      x.fillRect(zx + 3, zy, (w - 48) / 4 - 6, 38);
      x.fillStyle = hue(k / 8 + t * 0.05);
      x.fillRect(zx + 9, zy + 15, 10, 10);
      x.fillStyle = "#94a3b8";
      x.font = "12px Arial, sans-serif";
      x.fillText(`Vùng ${k + 1}`, zx + 24, zy + 20);
    }
  }
}

export function createEcoEngine(opts: EcoEngineOptions): EcoEngine {
  const { host, labels, section, overlays } = opts;
  let quality = opts.quality;
  let software: EcoSoftware = ECO_SOFTWARE[0];

  const renderer = makeRenderer(quality);
  const canvas = renderer.domElement;
  canvas.style.opacity = "0";
  canvas.style.transition = "opacity .8s ease";
  canvas.style.pointerEvents = "none";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const scene = new Scene();
  scene.fog = new FogExp2(0x020204, 0.045);
  const camera = new PerspectiveCamera(32, 1, 0.1, 200);
  scene.add(camera);
  const env = buildEnvironment(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.55;
  scene.add(new AmbientLight(0xffffff, 0.2));
  const key = new DirectionalLight(0xffffff, 1.3);
  key.position.set(1.5, 2.5, 1.2);
  camera.add(key);
  for (const [c, k, p] of [
    ["#00e5ff", 0.6, [-7, 4, -2]],
    ["#ff2d95", 0.6, [7, 3, -3]],
  ] as const) {
    const l = new DirectionalLight(c, k);
    l.position.set(p[0], p[1], p[2]);
    scene.add(l);
  }
  let composer: EffectComposer | null = quality === "high" ? makeBloom(renderer, scene, camera, 0.8, 0.5, 1.0) : null;

  const owned: Owned = { geometries: [], materials: [] };
  const geo = <T extends Owned["geometries"][number]>(g: T) => (owned.geometries.push(g), g);
  const matl = <T extends Material>(m: T) => (owned.materials.push(m), m);
  const dot = dotTexture();
  const sky = dust(quality === "high" ? 300 : 160, [-14, 14, 0, 9, -14, -4], 0x7fb8ff, 0.06, dot);
  scene.add(sky);
  const grid = new GridHelper(40, 40, 0x1c2636, 0x141c28);
  (grid.material as Material).transparent = true;
  (grid.material as Material).opacity = 0.2;
  scene.add(grid);
  const floor = new Mesh(geo(new CircleGeometry(24, 48)), matl(new MeshStandardMaterial({ color: "#030308", roughness: 0.5, metalness: 0.5 })));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.002;
  scene.add(floor);
  const metal = matl(new MeshStandardMaterial({ color: "#10131b", roughness: 0.32, metalness: 0.8 }));
  const box = (parent: Object3D, w: number, h: number, d: number, m: Material, x: number, y: number, z: number) => {
    const mesh = new Mesh(geo(new BoxGeometry(w, h, d)), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const glowDisc = (color: Color, r: number, x: number, z: number, opacity: number) => {
    const m = matl(new MeshBasicMaterial({ map: dot, color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    const mesh = new Mesh(geo(new CircleGeometry(r, 40)), m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.004, z);
    scene.add(mesh);
    return m;
  };

  const ledMat = ledPointsMaterial();
  owned.materials.push(ledMat);
  const layer = (n: number, parent: Object3D): LedLayer => {
    const L = ledLayer(n, ledMat);
    owned.geometries.push(L.points.geometry);
    parent.add(L.points);
    return L;
  };

  // ---- Thiết bị phát: laptop (xLights / LedFx / Art-Net) hoặc điện thoại (ứng dụng ARGB HSL) ----
  const uiCanvas = document.createElement("canvas");
  uiCanvas.width = UI_W;
  uiCanvas.height = UI_H;
  const uiCtx = uiCanvas.getContext("2d")!;
  const uiTex = new CanvasTexture(uiCanvas);
  uiTex.colorSpace = SRGBColorSpace;
  const phoneCanvas = document.createElement("canvas");
  phoneCanvas.width = 256;
  phoneCanvas.height = 512;
  const phoneCtx = phoneCanvas.getContext("2d")!;
  const phoneTex = new CanvasTexture(phoneCanvas);
  phoneTex.colorSpace = SRGBColorSpace;
  const screenMat = (map: CanvasTexture) => matl(new MeshBasicMaterial({ map, toneMapped: false, color: new Color(1.25, 1.25, 1.25) }));

  const laptop = new Group();
  laptop.position.set(0, 0, DEVICE_Z);
  laptop.scale.setScalar(1.25);
  scene.add(laptop);
  box(laptop, 2.3, 0.07, 1.5, metal, 0, 0.035, 0);
  const lid = new Group();
  lid.position.set(0, 0.07, -0.72);
  lid.rotation.x = -0.42;
  laptop.add(lid);
  box(lid, 2.3, 1.46, 0.05, metal, 0, 0.73, -0.02);
  const lscreen = new Mesh(geo(new PlaneGeometry(2.14, 1.34)), screenMat(uiTex));
  lscreen.position.set(0, 0.74, 0.007);
  lid.add(lscreen);

  const phone = new Group();
  phone.position.set(0, 0, DEVICE_Z + 0.2);
  phone.scale.setScalar(1.3);
  scene.add(phone);
  box(phone, 0.9, 0.06, 0.55, metal, 0, 0.03, 0);
  const ptilt = new Group();
  ptilt.position.set(0, 0.06, -0.1);
  ptilt.rotation.x = -0.45;
  phone.add(ptilt);
  box(ptilt, 0.8, 1.6, 0.07, metal, 0, 0.8, 0);
  const pscreen = new Mesh(geo(new PlaneGeometry(0.72, 1.48)), screenMat(phoneTex));
  pscreen.position.set(0, 0.8, 0.037);
  ptilt.add(pscreen);
  const deviceGlow = glowDisc(THEME[software], 2.2, 0, DEVICE_Z + 0.4, 0.22);

  // ---- Router: thân + 3 ăng-ten + đèn trạng thái, sóng lan dạng vòng ----
  const router = new Group();
  router.position.set(0, 0, ROUTER_Z);
  scene.add(router);
  box(router, 1.1, 0.22, 0.7, metal, 0, 0.13, 0);
  const antGeo = geo(new CylinderGeometry(0.03, 0.04, 0.75, 12));
  for (const ax of [-0.42, 0, 0.42]) {
    const a = new Mesh(antGeo, metal);
    a.position.set(ax, 0.6, -0.3);
    a.rotation.z = ax * -0.35;
    router.add(a);
  }
  const status = layer(6, router);
  for (let i = 0; i < 6; i++) {
    status.pos.set([-0.3 + i * 0.12, 0.17, 0.355], i * 3);
    status.size[i] = 0.05;
  }
  status.flush(true, true, true);
  const rings = [0, 1, 2].map(() => layer(RING_N, router));
  for (const L of rings) {
    L.size.fill(0.055);
    L.flush(false, false, true);
  }

  // ---- Bo HSL 4X: nằm ngang, cạnh 4 cổng (P15 – P18) quay về phía máy quay, đầu ăng-ten quay về router ----
  const holder = new Group();
  holder.position.set(0, 0.32, BOARD_Z);
  holder.rotation.y = Math.PI / 2;
  holder.scale.setScalar(BOARD_S);
  scene.add(holder);
  const plinth = new Mesh(geo(new CylinderGeometry(0.95, 1.05, 0.2, 48)), metal);
  plinth.position.set(0, 0.1, BOARD_Z);
  scene.add(plinth);
  const boardGlow = glowDisc(THEME[software], 1.6, 0, BOARD_Z, 0.22);

  // ---- 4 dải LED toả hình quạt từ cạnh cổng ----
  const stripRoot = new Group();
  scene.add(stripRoot);
  const stripBase = matl(new MeshStandardMaterial({ color: "#0b0c10", roughness: 0.6, metalness: 0.3 }));
  const ANG = [-0.62, -0.21, 0.21, 0.62];
  const sx0 = 0;
  const sz0 = BOARD_Z + 0.72;
  const strips = ANG.map((a) => {
    const g = new Group();
    g.position.set(sx0 + Math.sin(a) * 0.3, 0.02, sz0);
    g.rotation.y = a;
    stripRoot.add(g);
    box(g, 0.09, 0.02, STRIP_L, stripBase, 0, 0, STRIP_L / 2);
    const L = layer(STRIP_N, g);
    for (let i = 0; i < STRIP_N; i++) {
      L.pos.set([0, 0.035, ((i + 0.5) / STRIP_N) * STRIP_L], i * 3);
      L.size[i] = 0.075;
    }
    L.flush(true, true, true);
    return L;
  });

  // ---- Dòng gói dữ liệu: màn hình → router → ăng-ten bo ----
  const curve = new CatmullRomCurve3([
    new Vector3(0, 0.9, DEVICE_Z + 0.1),
    new Vector3(0, 1.2, (DEVICE_Z + ROUTER_Z) / 2),
    new Vector3(0, 0.8, ROUTER_Z + 0.1),
    new Vector3(0, 0.9, (ROUTER_Z + BOARD_Z) / 2 - 0.15),
    new Vector3(0, 0.42, BOARD_Z - 0.7),
  ]);
  const flowPts = Array.from({ length: 241 }, (_, i) => curve.getPointAt(i / 240));
  const flow = layer(FLOW_N, scene);
  flow.size.fill(0.07);
  flow.flush(false, false, true);

  let disposed = false;
  let failed = false;
  let boardReady = false;
  const fail = (error: unknown) => {
    if (disposed || failed) return;
    failed = true;
    opts.onError(error);
  };
  const boardRoots = loadBoards([{ board: BOARDS["hsl4x"], parent: holder }], boardMaterials(owned), owned, () => !disposed && !failed, () => (boardReady = true), fail);

  // ---- Nhãn HTML bám theo vật thể: điểm neo + căn lề (0 = trái/trên, 0.5 = giữa, 1 = phải/dưới) ----
  const anchors: [HTMLElement | null | undefined, Vector3, number, number][] = [
    [labels.app, new Vector3(0, 1.95, DEVICE_Z - 1.55), 0.5, 1],
    [labels.router, new Vector3(0.7, 0.2, ROUTER_Z), 0, 0.5],
    [labels.ctrl, new Vector3(1.05, 0.3, BOARD_Z), 0, 0.5],
    [labels.leds, new Vector3(0, 0.05, sz0 + STRIP_L + 0.1), 0.5, 0],
  ];
  const proj = new Vector3();

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (opts.interactive) window.addEventListener("pointermove", onPointer, { passive: true });

  // ---- Vị trí cuộn, chữ trên khung, phần màn hình trống (stage.ts) ----
  const stage = createStage({ host, section, overlays, stops: ECO_STOPS, hold: ECO_HOLD, introEnd: ECO_INTRO, onStep: (s) => opts.onStep(s) });
  let W = 0;
  let H = 0;
  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    renderer.setSize(W, H, false);
    composer?.setSize(W, H);
    camera.aspect = W / H;
    camera.fov = W < H ? 36 : 32;
    camera.updateProjectionMatrix();
    setLedScale(ledMat, renderer, camera, H, composer ? 0.16 : 0.32);
    stage.resize(W, H);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();
  let visible = true;
  const io = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
  });
  io.observe(host);

  const tmp = new Color();
  // Điểm biên của sơ đồ (mép trên màn hình, đầu các dải LED): khoảng cách máy quay = nhỏ nhất mà mọi điểm còn nằm
  // trong phần màn hình trống.
  const ALL_PTS = [
    // Chừa chỗ cho nhãn phần mềm phía trên màn hình.
    new Vector3(0, 2.55, DEVICE_Z - 1.6),
    new Vector3(-1.45, 1.95, DEVICE_Z - 1.3),
    new Vector3(1.45, 1.95, DEVICE_Z - 1.3),
    new Vector3(-1.45, 0, DEVICE_Z + 0.6),
    new Vector3(1.45, 0, DEVICE_Z + 0.6),
    new Vector3(-1.25, 0, sz0 + 1.45),
    new Vector3(1.25, 0, sz0 + 1.45),
    new Vector3(-0.4, 0, sz0 + STRIP_L),
    new Vector3(0.4, 0, sz0 + STRIP_L),
  ];
  // Mốc 5: bo + 4 dải LED.
  const BOARD_PTS = [
    new Vector3(-1.0, 0.75, BOARD_Z - 0.9),
    new Vector3(1.0, 0.75, BOARD_Z - 0.9),
    new Vector3(-1.05, 0, BOARD_Z + 0.6),
    new Vector3(1.05, 0, BOARD_Z + 0.6),
    new Vector3(-1.25, 0, sz0 + 1.45),
    new Vector3(1.25, 0, sz0 + 1.45),
    new Vector3(0, 0, sz0 + STRIP_L),
  ];
  /** Máy quay ở từng mốc: hướng quanh sơ đồ (yaw), độ ngẩng, tâm nhìn, các điểm phải vừa khung. */
  interface Key {
    yaw: number;
    elev: number;
    t: Vector3;
    pts: Vector3[];
  }
  const CENTER = new Vector3(0, 0.4, -0.5);
  const INTRO_KEY: Key = { yaw: 0.62, elev: 0.6, t: CENTER, pts: ALL_PTS };
  const KEYS: Key[] = [
    { yaw: -0.22, elev: 0.9, t: CENTER, pts: ALL_PTS },
    { yaw: 0.24, elev: 0.86, t: CENTER, pts: ALL_PTS },
    { yaw: -0.16, elev: 0.92, t: CENTER, pts: ALL_PTS },
    { yaw: 0.3, elev: 0.84, t: CENTER, pts: ALL_PTS },
    { yaw: 0.55, elev: 0.62, t: new Vector3(0, 0.3, BOARD_Z + 0.75), pts: BOARD_PTS },
  ];
  const target = new Vector3();
  const place = (d: number, yaw: number, elev: number) => {
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(elev) * d, target.y + Math.sin(elev) * d, target.z + Math.cos(yaw) * Math.cos(elev) * d);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };
  const toPx = (p: Vector3) => {
    proj.copy(p).project(camera);
    return [(proj.x * 0.5 + 0.5) * W, (-proj.y * 0.5 + 0.5) * H, proj.z] as const;
  };
  /** Khoảng cách nhỏ nhất để mọi điểm pts nằm trong khung trống (đã đặt view offset), cách mép pad px. */
  function fitIn(pts: Vector3[], yaw: number, elev: number, box: Box, pad: number) {
    let lo = 2;
    let hi = 60;
    for (let it = 0; it < 16; it++) {
      const mid = (lo + hi) / 2;
      place(mid, yaw, elev);
      const ok = pts.every((p) => {
        const [x, y, z] = toPx(p);
        return z < 1 && x > box.x0 + pad && x < box.x1 - pad && y > box.y0 + pad && y < box.y1 - pad;
      });
      if (ok) hi = mid;
      else lo = mid;
    }
    return hi;
  }
  const free: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
  const write = (L: LedLayer, i: number, c: Color, k: number) => {
    L.col[i * 3] = c.r * k;
    L.col[i * 3 + 1] = c.g * k;
    L.col[i * 3 + 2] = c.b * k;
  };
  let uiT = -1;
  // Bề rộng / cao nhãn (px), đo lại thỉnh thoảng (chữ nhãn phần mềm đổi theo lựa chọn).
  const labelSize = anchors.map(() => [0, 0]);
  let measureIn = 0;
  let clock = 0;
  let last = performance.now();
  let shown = false;
  let probeFrames = 0;
  let probeTime = 0;

  function stripEffect(k: number, u: number, t: number, out: Color): number {
    if (software === "xlights") {
      // Theo nhịp nhạc: mỗi phách một chớp sáng chạy dọc dải, 4 dải lệch nhau như các track timeline.
      const beat = 0.5;
      const ph = (t + k * 0.125) / beat;
      const age = (ph - Math.floor(ph)) * beat;
      const head = age * 3.2;
      const burst = Math.exp(-(((u * STRIP_L - head) / 0.22) ** 2)) * Math.exp(-age * 1.5);
      palette(k * 0.18 + Math.floor(ph) * 0.07, out);
      return 0.06 + 2.2 * burst;
    }
    if (software === "ledfx") {
      // Phản hồi âm thanh: mức theo dải tần (bass → treble), đầu cột trắng.
      const lv = clamp(0.4 + 0.35 * Math.sin(t * 6.1 + k * 1.7) * Math.sin(t * 2.3 + k) + 0.25 * Math.sin(t * 9.3 + k * 2.1) ** 2, 0.05, 1);
      if (u > lv) return 0.03;
      out.copy(BLUE).lerp(PINK, u);
      if (lv - u < 0.04) out.copy(WHITE);
      return 1.7;
    }
    if (software === "artnet") {
      // DMX: mỗi dải 6 đèn (6 khối màu), cảnh đổi mỗi 1,6 s, chuyển mờ.
      const blk = Math.floor(u * 6);
      const sc = t / 1.6;
      const f = clamp((sc - Math.floor(sc)) / 0.2);
      const a = palette((Math.floor(sc) * 0.27 + blk * 0.11 + k * 0.05) % 1, new Color());
      palette(((Math.floor(sc) - 1) * 0.27 + blk * 0.11 + k * 0.05) % 1, out).lerp(a, f);
      const edge = (u * 6) % 1;
      return edge < 0.12 ? 0.08 : 1.3;
    }
    // Ứng dụng: dải màu trôi mượt + thở nhẹ.
    palette(u * 0.8 - t * 0.12 + k * 0.08, out);
    return 1.1 + 0.35 * Math.sin(t * 1.4);
  }

  const theme = THEME[software].clone();
  /** 0 → 1 trong 0,45 s sau khi đổi thiết bị (laptop ↔ điện thoại): thiết bị mới nở ra. */
  let swap = 1;
  function frame(dt: number) {
    const t = clock;
    const { f, intro, move } = stage;
    // Phần mềm theo mốc gần nhất (mốc 5 giữ phần mềm cuối).
    const next = ECO_SOFTWARE[Math.min(ECO_SOFTWARE.length - 1, Math.round(f))];
    if (next !== software) {
      if ((next === "wled") !== (software === "wled")) swap = 0;
      software = next;
      uiT = -1;
      measureIn = 2;
      opts.onSoftware(next);
    }
    swap = Math.min(1, swap + dt / 0.45);
    const pop = 1 - (1 - swap) ** 3;
    theme.lerp(THEME[software], dt > 0 ? 1 - Math.exp(-dt * 5) : 1);
    laptop.visible = software !== "wled";
    phone.visible = software === "wled";
    laptop.scale.setScalar(1.25 * (0.55 + 0.45 * pop));
    phone.scale.setScalar(1.3 * (0.55 + 0.45 * pop));
    // Màn hình: vẽ lại ~15 lần/giây.
    if (t - uiT > 1 / 15 || uiT < 0) {
      uiT = t;
      if (software === "wled") {
        drawUi(phoneCtx, software, t, 256, 512);
        phoneTex.needsUpdate = true;
      } else {
        drawUi(uiCtx, software, t, UI_W, UI_H);
        uiTex.needsUpdate = true;
      }
    }
    deviceGlow.color.copy(theme);
    boardGlow.color.copy(theme);
    // Mốc 5 (bộ chuyển mức trên bo): quầng sáng dưới bo đậm lên.
    const shifter = clamp(f - (ECO_STOPS.length - 2));
    boardGlow.opacity = 0.22 + 0.06 * shifter * (1 + Math.sin(t * 3));

    // Dòng dữ liệu: "burst" = từng gói dồn cục, "fast" = dày và nhanh, "normal" = đều.
    const mode = software === "xlights" ? "burst" : software === "ledfx" ? "fast" : "normal";
    const speed = mode === "fast" ? 0.55 : 0.3;
    for (let i = 0; i < FLOW_N; i++) {
      const s = (((i / FLOW_N + t * speed) % 1) + 1) % 1;
      const p = flowPts[Math.round(s * 240)];
      flow.pos[i * 3] = p.x + 0.05 * Math.sin(i * 7.1);
      flow.pos[i * 3 + 1] = p.y + 0.04 * Math.sin(i * 3.7);
      flow.pos[i * 3 + 2] = p.z;
      let k = 1.2 * Math.sin(Math.PI * s) + 0.25;
      if (mode === "burst") k *= Math.pow(Math.max(0, Math.sin((s * 5 - t * 1.6) * Math.PI)), 6) * 1.6;
      write(flow, i, i % 7 === 0 ? WHITE : theme, k);
    }
    flow.flush(true, true);
    // Sóng router: 3 vòng nở ra, mờ dần.
    rings.forEach((L, r) => {
      const ph = ((t * 0.6 + r / 3) % 1 + 1) % 1;
      const rad = 0.25 + ph * 1.5;
      for (let i = 0; i < RING_N; i++) {
        const a = (i / RING_N) * Math.PI * 2;
        L.pos[i * 3] = Math.cos(a) * rad;
        L.pos[i * 3 + 1] = 0.95 + ph * 0.1;
        L.pos[i * 3 + 2] = Math.sin(a) * rad * 0.7;
        write(L, i, theme, (1 - ph) * 0.9);
      }
      L.flush(true, true);
    });
    for (let i = 0; i < 6; i++) write(status, i, i < 2 ? theme : tmp.setRGB(0.1, 1, 0.4), 0.6 + 0.6 * (Math.sin(t * 9 + i * 1.7) > 0.3 ? 1 : 0));
    status.flush();
    strips.forEach((L, k) => {
      for (let i = 0; i < STRIP_N; i++) {
        const kk = stripEffect(k, i / (STRIP_N - 1), t, tmp);
        write(L, i, tmp, kk);
      }
      L.flush();
    });

    // Máy quay: trộn 2 mốc kề nhau rồi trộn với toàn cảnh mở đầu; lùi đủ xa để các điểm biên vừa phần màn hình trống,
    // dời khung chiếu để sơ đồ nằm giữa phần đó.
    if (opts.interactive) {
      const km = 1 - Math.exp(-dt * 3);
      mouse.sx += (mouse.x - mouse.sx) * km;
      mouse.sy += (mouse.y - mouse.sy) * km;
    }
    stage.free(free);
    const i0 = Math.floor(f);
    const i1 = Math.min(KEYS.length - 1, i0 + 1);
    const u = f - i0;
    const A = KEYS[i0];
    const B = KEYS[i1];
    const yaw = lerp(lerp(A.yaw, B.yaw, u), INTRO_KEY.yaw, intro) + mouse.sx * 0.12 + 0.06 * Math.sin(t * 0.17);
    const elev = lerp(lerp(A.elev, B.elev, u), INTRO_KEY.elev, intro) + 0.08 * move * (1 - intro) + mouse.sy * 0.05;
    target.copy(A.t).lerp(B.t, u).lerp(INTRO_KEY.t, intro);
    const cx = (free.x0 + free.x1) / 2;
    const cy = (free.y0 + free.y1) / 2;
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    const pad = Math.min(W, H) * 0.03;
    const pts = u < 0.5 && intro < 0.5 ? A.pts : intro >= 0.5 ? INTRO_KEY.pts : B.pts;
    const dA = fitIn(A.pts, yaw, elev, free, pad);
    const dB = B === A ? dA : fitIn(B.pts, yaw, elev, free, pad);
    const dI = intro > 0 ? fitIn(INTRO_KEY.pts, yaw, elev, free, pad) : 0;
    const d = lerp(lerp(dA, dB, u), dI, intro) * (1 + 0.16 * move * (1 - intro));
    place(d, yaw, elev);
    // Sương mù theo khoảng cách máy quay: màn hẹp (điện thoại) phải lùi xa hơn, không thì sơ đồ chìm trong sương.
    (scene.fog as FogExp2).density = Math.min(0.045, 0.5 / d);
    // Canh giữa: dời khung chiếu cho tâm khối điểm biên trùng tâm phần trống.
    let bx0 = Infinity;
    let bx1 = -Infinity;
    let by0 = Infinity;
    let by1 = -Infinity;
    for (const p of pts) {
      const [x, y] = toPx(p);
      bx0 = Math.min(bx0, x);
      bx1 = Math.max(bx1, x);
      by0 = Math.min(by0, y);
      by1 = Math.max(by1, y);
    }
    camera.setViewOffset(W, H, W / 2 - cx + ((bx0 + bx1) / 2 - cx), H / 2 - cy + ((by0 + by1) / 2 - cy), W, H);
    sky.rotation.y = t * 0.01;

    if (composer) composer.render();
    else renderer.render(scene, camera);

    if (--measureIn <= 0) {
      measureIn = 30;
      anchors.forEach(([el], i) => {
        if (el) labelSize[i] = [el.offsetWidth, el.offsetHeight];
      });
    }
    // Nhãn: kẹp trong phần trống (không đè thẻ chữ); điểm neo ra ngoài phần trống (mốc 5 sà vào bo) thì ẩn.
    anchors.forEach(([el, p, ax, ay], i) => {
      if (!el) return;
      const [px, py, pz] = toPx(p);
      const [lw, lh] = labelSize[i];
      const inside = pz < 1 && px > free.x0 && px < free.x1 && py > free.y0 && py < free.y1;
      const x = clamp(px - ax * lw, free.x0 + 4, Math.max(free.x0 + 4, free.x1 - lw - 4));
      const y = clamp(py - ay * lh, free.y0 + 4, Math.max(free.y0 + 4, free.y1 - lh - 4));
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      el.style.opacity = inside ? "1" : "0";
    });
  }

  let raf = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (!visible || document.hidden || !W) return;
    try {
      // Chữ theo tay cuộn cả khi bo chưa tải xong.
      stage.update(dt);
      if (!boardReady) return;
      clock += dt;
      frame(dt);
    } catch (error) {
      cancelAnimationFrame(raf);
      fail(error);
      return;
    }
    if (!shown) {
      shown = true;
      canvas.style.opacity = "1";
      opts.onReady();
    }
    if (composer && probeFrames < 120) {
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

  return {
    preview(p, c = false) {
      stage.preview(p, c);
    },
    snapshot(type = "image/webp", q = 0.9) {
      stage.update(0);
      frame(0);
      return canvas.toDataURL(type, q);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      stage.dispose();
      window.removeEventListener("pointermove", onPointer);
      composer?.dispose();
      disposeBoards(boardRoots);
      owned.geometries.forEach((g) => g.dispose());
      owned.materials.forEach((m) => m.dispose());
      uiTex.dispose();
      phoneTex.dispose();
      sky.geometry.dispose();
      (sky.material as Material).dispose();
      grid.geometry.dispose();
      (grid.material as Material).dispose();
      dot.dispose();
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
