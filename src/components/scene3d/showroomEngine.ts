// Phòng trưng bày 3D đầu phần "Sản phẩm" trang chủ: bàn xoay 4 bệ, mỗi bệ một sản phẩm. Chọn sản phẩm thì bàn xoay
// đưa bệ đó ra trước, máy quay canh theo cỡ sản phẩm. Chỉ nạp qua import() động trong ProductShowroom.tsx.
//  - HSL 2X PRO, HSL 4X: bo thật (cùng GLB với trình xem 3D, boardModel.ts).
//  - Matrix Driver: màn ma trận LED 64 × 32 (productModels.ts, cùng mô hình với ảnh sản phẩm).
//  - POI: thanh Super LED APA102 hai mặt thật (GLB "thanh-led-apa102", bản mạch đen), dựng đứng, LED sáng hai mặt.
//
// Toạ độ: bàn xoay tâm ở gốc, mặt sàn y = 0, bệ đang chọn nằm ở phía +Z (phía máy quay).
import {
  AdditiveBlending,
  AmbientLight,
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
  Scene,
  Vector3,
  type Material,
  type Texture,
} from "three";
import type { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { BOARDS } from "../board3d/boards";
import { boardMaterials, disposeBoards, loadBoards, type Owned } from "./boardModel";
import {
  BLUE,
  PINK,
  buildEnvironment,
  clamp,
  dotTexture,
  dust,
  ledLayer,
  ledPointsMaterial,
  makeBloom,
  makeRenderer,
  palette,
  setLedScale,
  smooth,
  type LedLayer,
} from "./common";
import { buildBarLeds, buildMatrixPanel } from "./productModels";
import type { Quality } from "./support";

/** Thứ tự bệ trên bàn xoay = thứ tự tab trong ProductShowroom.tsx. */
export const SHOWROOM_ITEMS = ["hsl2x-pro", "hsl4x", "matrix", "poi"] as const;
export type ShowroomItem = (typeof SHOWROOM_ITEMS)[number];

export interface ShowroomEngineOptions {
  host: HTMLElement;
  quality: Quality;
  /** Có chuột: máy quay nghiêng nhẹ theo chuột. */
  interactive: boolean;
  /** Bệ đang chọn lúc mở (đặt ngay, không xoay, để khớp ảnh chờ). */
  index: number;
  onReady(): void;
  onError(error: unknown): void;
}

export interface ShowroomEngine {
  setIndex(i: number, instant?: boolean): void;
  snapshot(type?: string, quality?: number): string;
  dispose(): void;
}

const N_ITEMS = SHOWROOM_ITEMS.length;
const R = 3.4;
const TOP = 0.71;
/** Màu nhấn từng bệ, cùng màu viền thẻ sản phẩm (glowColor trong Products.tsx). */
const ACCENT = [new Color("#fbbf24"), new Color("#a855f7"), BLUE, PINK];
/** Máy quay theo từng sản phẩm: độ cao tâm nhìn (trên mặt sàn), khoảng cách, nửa bề rộng / nửa chiều cao cần vừa khung. */
const SHOT = [
  { y: 1.55, d: 7.2, hw: 1.6, hh: 1.0 },
  { y: 1.55, d: 7.2, hw: 1.6, hh: 1.0 },
  { y: 1.75, d: 7.4, hw: 1.6, hh: 1.0 },
  { y: 2.5, d: 8.2, hw: 1.1, hh: 1.9 },
];
/** Thanh LED 430 mm → 3,44 đơn vị cảnh. */
const BAR_S = 0.08;
const angleOf = (k: number) => (k * Math.PI * 2) / N_ITEMS;

export function createShowroomEngine(opts: ShowroomEngineOptions): ShowroomEngine {
  const { host } = opts;
  let quality = opts.quality;

  const renderer = makeRenderer(quality);
  const canvas = renderer.domElement;
  canvas.style.opacity = "0";
  canvas.style.transition = "opacity .8s ease";
  canvas.style.pointerEvents = "none";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const scene = new Scene();
  scene.fog = new FogExp2(0x020204, 0.05);
  const camera = new PerspectiveCamera(30, 1, 0.1, 200);
  scene.add(camera);
  const env = buildEnvironment(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.6;
  scene.add(new AmbientLight(0xffffff, 0.18));
  const key = new DirectionalLight(0xffffff, 1.4);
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
  let composer: EffectComposer | null = quality === "high" ? makeBloom(renderer, scene, camera, 0.85, 0.5, 1.0) : null;

  const owned: Owned = { geometries: [], materials: [] };
  const geo = <T extends (typeof owned.geometries)[number]>(g: T) => (owned.geometries.push(g), g);
  const matl = <T extends Material>(m: T) => (owned.materials.push(m), m);
  const dot: Texture = dotTexture();
  const sky = dust(quality === "high" ? 380 : 200, [-24, 24, -2, 14, -30, -4], 0x7fb8ff, 0.07, dot);
  scene.add(sky);

  // ---- Sàn + bàn xoay ----
  const floor = new Mesh(geo(new CircleGeometry(30, 64)), matl(new MeshStandardMaterial({ color: "#05060a", roughness: 0.32, metalness: 0.65 })));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const grid = new GridHelper(60, 60, 0x1c2636, 0x141c28);
  grid.position.y = 0.002;
  (grid.material as Material).transparent = true;
  (grid.material as Material).opacity = 0.18;
  scene.add(grid);

  const turn = new Group();
  scene.add(turn);
  const metal = matl(new MeshStandardMaterial({ color: "#0b0d14", roughness: 0.3, metalness: 0.85 }));
  const disc = new Mesh(geo(new CylinderGeometry(5.4, 5.6, 0.16, 96)), metal);
  disc.position.y = 0.08;
  turn.add(disc);

  const ledMat = ledPointsMaterial();
  owned.materials.push(ledMat);
  const layers: LedLayer[] = [];
  const layer = (n: number, parent: Group) => {
    const L = ledLayer(n, ledMat);
    owned.geometries.push(L.points.geometry);
    parent.add(L.points);
    layers.push(L);
    return L;
  };
  // Viền LED quanh bàn xoay.
  const EDGE_N = quality === "high" ? 420 : 300;
  const edge = layer(EDGE_N, turn);
  for (let i = 0; i < EDGE_N; i++) {
    const a = (i / EDGE_N) * Math.PI * 2;
    edge.pos.set([Math.sin(a) * 5.52, 0.17, Math.cos(a) * 5.52], i * 3);
    edge.size[i] = 0.07;
  }
  edge.flush(true, true, true);

  // ---- 4 bệ, mỗi bệ một viền LED + quầng sáng dưới chân ----
  const pedGeo = geo(new CylinderGeometry(1.15, 1.3, 0.55, 64));
  const RIM_N = 120;
  const items: Group[] = [];
  const rims: LedLayer[] = [];
  const glows: MeshBasicMaterial[] = [];
  const glowGeo = geo(new CircleGeometry(2.2, 48));
  for (let k = 0; k < N_ITEMS; k++) {
    const a = angleOf(k);
    const slot = new Group();
    slot.position.set(Math.sin(a) * R, 0, Math.cos(a) * R);
    slot.rotation.y = a;
    turn.add(slot);
    const ped = new Mesh(pedGeo, metal);
    ped.position.y = 0.16 + 0.275;
    slot.add(ped);
    const rim = layer(RIM_N, slot);
    for (let i = 0; i < RIM_N; i++) {
      const b = (i / RIM_N) * Math.PI * 2;
      rim.pos.set([Math.sin(b) * 1.17, TOP + 0.01, Math.cos(b) * 1.17], i * 3);
      rim.size[i] = 0.075;
    }
    rim.flush(true, true, true);
    rims.push(rim);
    const gm = matl(new MeshBasicMaterial({ map: dot, color: ACCENT[k], transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    const glow = new Mesh(glowGeo, gm);
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.18;
    slot.add(glow);
    glows.push(gm);
    const item = new Group();
    item.position.y = TOP;
    slot.add(item);
    items.push(item);
  }

  // ---- 0, 1: bo thật, đứng nghiêng mặt về phía trước, lơ lửng trên bệ ----
  const holders = [0, 1].map((k) => {
    const h = new Group();
    h.position.y = 1.0;
    h.rotation.x = Math.PI / 2 - 0.55;
    h.scale.setScalar(k === 0 ? 0.66 : 0.58);
    items[k].add(h);
    return h;
  });
  let disposed = false;
  let failed = false;
  let boardsReady = false;
  const fail = (error: unknown) => {
    if (disposed || failed) return;
    failed = true;
    opts.onError(error);
  };
  // ---- 3: thanh LED cắm trên chân đế, nghiêng như gậy POI đang múa, quay chậm quanh trục đứng (hai mặt cùng hình) ----
  const BAR_TILT = 0.32;
  const barSpin = new Group();
  barSpin.position.y = 0.3;
  items[3].add(barSpin);
  const barTilt = new Group();
  barTilt.rotation.x = -BAR_TILT;
  barSpin.add(barTilt);
  // Đầu pad ở dưới, mặt trước hướng +Z: xoay z 90° (dọc bo → trục đứng) rồi y 90°.
  const barFace = new Group();
  barFace.rotation.y = Math.PI / 2;
  barFace.position.y = 21.5 * BAR_S; // nửa chiều dài thanh (21,5 đơn vị trình xem)
  barTilt.add(barFace);
  const barHolder = new Group();
  barHolder.rotation.z = Math.PI / 2;
  barHolder.scale.setScalar(BAR_S);
  barFace.add(barHolder);
  const socket = new Mesh(geo(new CylinderGeometry(0.11, 0.15, 0.34, 32)), metal);
  socket.position.y = 0.17;
  items[3].add(socket);
  const bar = BOARDS["thanh-led-apa102"];
  const barLeds = buildBarLeds(barHolder, layer, BAR_S, 1.1);

  const mats = boardMaterials(owned);
  const boardRoots = loadBoards(
    [
      { board: BOARDS["hsl2x-pro"], parent: holders[0] },
      { board: BOARDS["hsl4x"], parent: holders[1] },
      { board: bar, parent: barHolder, mats: boardMaterials(owned, bar, "black") },
    ],
    mats,
    owned,
    () => !disposed && !failed,
    () => {
      boardsReady = true;
    },
    fail,
  );

  // ---- 2: màn ma trận LED 64 × 32 ----
  const panel = buildMatrixPanel(0.042, layer, owned);
  items[2].add(panel.group);

  // ---- Chọn bệ: bàn xoay quay tới góc của bệ, máy quay canh theo sản phẩm ----
  let index = clamp(Math.round(opts.index), 0, N_ITEMS - 1);
  let rot = -angleOf(index);
  let rotGoal = rot;
  const cam = { ...SHOT[index] };
  const sel = new Float32Array(N_ITEMS);
  sel[index] = 1;

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (opts.interactive) window.addEventListener("pointermove", onPointer, { passive: true });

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
    camera.updateProjectionMatrix();
    setLedScale(ledMat, renderer, camera, H, composer ? 0.16 : 0.32);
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
  const target = new Vector3();
  const writeC = (L: LedLayer, i: number, c: Color) => {
    L.col[i * 3] = c.r;
    L.col[i * 3 + 1] = c.g;
    L.col[i * 3 + 2] = c.b;
  };
  let clock = 0;
  let last = performance.now();
  let shown = false;
  let probeFrames = 0;
  let probeTime = 0;

  function frame(dt: number) {
    const t = clock;
    const k = 1 - Math.exp(-dt * 3);
    rot += (rotGoal - rot) * k;
    turn.rotation.y = rot + 0.05 * Math.sin(t * 0.35);
    for (let i = 0; i < N_ITEMS; i++) sel[i] += ((i === index ? 1 : 0) - sel[i]) * (1 - Math.exp(-dt * 4));
    const s = SHOT[index];
    cam.y += (s.y - cam.y) * k;
    cam.d += (s.d - cam.d) * k;
    cam.hw += (s.hw - cam.hw) * k;
    cam.hh += (s.hh - cam.hh) * k;

    // Sản phẩm: lơ lửng, lắc nhẹ; bệ đang chọn nhấc cao hơn và lắc rộng hơn để thấy chiều dày.
    // Bệ quay ra sau thu nhỏ lại, để không lấp sản phẩm đang xem.
    for (let i = 0; i < N_ITEMS; i++) {
      const it = items[i];
      const front = Math.cos(angleOf(i) + turn.rotation.y);
      it.scale.setScalar(0.3 + 0.7 * smooth(clamp((front + 0.85) / 1.35)));
      it.position.y = TOP + 0.04 * Math.sin(t * 1.1 + i) + 0.16 * sel[i];
      it.rotation.y = (i === 3 ? 0 : 0.15 + 0.35 * sel[i]) * Math.sin(t * 0.45 + i * 1.3);
    }
    // Pha quay: khoảng giây thứ 2–3 (lúc chụp ảnh chờ) mặt trước hướng ra máy quay.
    barSpin.rotation.y = 0.35 * (t - 2.5);

    // Viền bàn xoay: dải màu chạy vòng + một vệt sáng đuổi.
    for (let i = 0; i < EDGE_N; i++) {
      const u = i / EDGE_N;
      const d = (((t * 0.12 - u) % 1) + 1) % 1;
      palette(u * 2 + t * 0.05, tmp).multiplyScalar(0.3 + 2.4 * Math.exp(-d * 18));
      writeC(edge, i, tmp);
    }
    edge.flush();
    // Viền bệ: màu của sản phẩm, bệ đang chọn sáng + vệt chạy vòng.
    rims.forEach((L, b) => {
      const on = sel[b];
      for (let i = 0; i < RIM_N; i++) {
        const u = i / RIM_N;
        const d = (((t * 0.35 - u) % 1) + 1) % 1;
        tmp.copy(ACCENT[b]).multiplyScalar(0.18 + 0.75 * on + on * 2.2 * Math.exp(-d * 10));
        writeC(L, i, tmp);
      }
      L.flush();
      glows[b].opacity = 0.12 + 0.4 * on;
    });
    panel.update(t, 0.35 + 0.65 * sel[2]);
    barLeds.update(t, 0.85 * (0.35 + 0.65 * sel[3]));

    // Máy quay: nhìn bệ phía trước, lùi đủ xa để sản phẩm vừa cả chiều ngang lẫn chiều dọc của khung.
    if (opts.interactive) {
      const km = 1 - Math.exp(-dt * 3);
      mouse.sx += (mouse.x - mouse.sx) * km;
      mouse.sy += (mouse.y - mouse.sy) * km;
    }
    const tanV = Math.tan(((camera.fov / 2) * Math.PI) / 180);
    const need = Math.max((cam.hw * 1.35) / (tanV * camera.aspect), (cam.hh * 1.3) / tanV);
    const d = Math.max(cam.d, need);
    const elev = 0.2 + mouse.sy * 0.05 + 0.02 * Math.sin(t * 0.3);
    const yaw = mouse.sx * 0.12 + 0.05 * Math.sin(t * 0.21);
    target.set(0, cam.y, R * 0.92);
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(elev) * d, target.y + Math.sin(elev) * d, target.z + Math.cos(yaw) * Math.cos(elev) * d);
    camera.lookAt(target);
    sky.rotation.y = t * 0.01;

    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  let raf = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (!visible || document.hidden || !W || !boardsReady) return;
    clock += dt;
    try {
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
    setIndex(i, instant = false) {
      const next = clamp(Math.round(i), 0, N_ITEMS - 1);
      // Quay đường ngắn nhất tới bệ mới.
      let goal = -angleOf(next);
      const TAU = Math.PI * 2;
      goal += Math.round((rotGoal - goal) / TAU) * TAU;
      index = next;
      rotGoal = goal;
      if (instant) {
        rot = goal;
        Object.assign(cam, SHOT[next]);
        sel.fill(0);
        sel[next] = 1;
      }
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
      window.removeEventListener("pointermove", onPointer);
      composer?.dispose();
      disposeBoards(boardRoots);
      owned.geometries.forEach((g) => g.dispose());
      owned.materials.forEach((m) => m.dispose());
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
