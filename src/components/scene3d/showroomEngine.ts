// Phần "Sản phẩm" trang chủ: khung dính full màn hình, bàn xoay 4 bệ, mỗi bệ một sản phẩm. Cuộn tới đâu bàn xoay quay
// tới đó: mở đầu nhìn toàn cảnh từ trên cao (tiêu đề phần), rồi lần lượt đưa từng bệ ra trước máy quay, thẻ tóm tắt
// của sản phẩm đó hiện theo. Chỉ nạp qua import() động trong Products.tsx.
//  - HSL 2X PRO, HSL 4X: bo thật (cùng GLB với trình xem 3D, boardModel.ts).
//  - Matrix Driver: màn ma trận LED 64 × 32 (productModels.ts, cùng mô hình với ảnh sản phẩm).
//  - POI: thanh Super LED APA102 hai mặt thật (GLB "thanh-led-apa102", bản mạch đen), dựng đứng, LED sáng hai mặt.
//
// Toạ độ: bàn xoay tâm ở gốc, mặt sàn y = 0, bệ đang xem nằm ở phía +Z (phía máy quay).
// Máy quay tự canh: đo khung chữ (khối tiêu đề / thẻ tóm tắt / thanh số) trên trang, đặt sản phẩm vào giữa phần
// màn hình còn trống và lùi đủ xa để vừa phần đó.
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
  lerp,
  palette,
  setLedScale,
  smooth,
  type LedLayer,
} from "./common";
import { buildBarLeds, buildMatrixPanel } from "./productModels";
import { SHOWROOM_HOLD, SHOWROOM_INTRO, SHOWROOM_ITEMS, SHOWROOM_STOPS } from "./showroomSteps";
import type { Quality } from "./support";

export { SHOWROOM_ITEMS } from "./showroomSteps";

export interface ShowroomOverlays {
  /** Khối tiêu đề mở đầu (engine ghi opacity / transform / visibility). */
  intro: HTMLElement | null;
  /** Phần chữ trong khối mở đầu: đo để đặt bàn xoay vào chỗ trống. */
  introBox: HTMLElement | null;
  /** Thẻ tóm tắt từng sản phẩm (engine ghi opacity / transform / visibility); khung ngoài (phần tử cha) được đo. */
  cards: (HTMLElement | null)[];
  /** Thanh số 01–04: đo để chừa chỗ. */
  rail: HTMLElement | null;
  hint: HTMLElement | null;
}

export interface ShowroomEngineOptions {
  host: HTMLElement;
  /** Section dài chứa khung dính: vị trí cuộn tính trên section này. */
  section: HTMLElement;
  quality: Quality;
  /** Có chuột: máy quay nghiêng nhẹ theo chuột. */
  interactive: boolean;
  overlays: ShowroomOverlays;
  /** Sản phẩm đang xem (-1 = đang ở tiêu đề mở đầu / giữa hai sản phẩm). */
  onStep(step: number): void;
  onReady(): void;
  onError(error: unknown): void;
}

export interface ShowroomEngine {
  /** Chỉ dùng lúc chụp ảnh chờ: giữ bàn xoay ở vị trí cuộn p (null = theo trang); centered = sản phẩm giữa khung. */
  preview(p: number | null, centered?: boolean): void;
  snapshot(type?: string, quality?: number): string;
  dispose(): void;
}

const N_ITEMS = SHOWROOM_ITEMS.length;
const R = 3.4;
const TOP = 0.71;
/** Màu nhấn từng bệ, cùng màu viền thẻ sản phẩm (glowColor trong Products.tsx). */
const ACCENT = [new Color("#fbbf24"), new Color("#a855f7"), BLUE, PINK];
/**
 * Máy quay theo từng sản phẩm: tâm nhìn (z = bệ phía trước), độ ngẩng, khoảng cách tối thiểu, nửa bề rộng / nửa chiều
 * cao (đơn vị cảnh) phải nằm gọn trong phần màn hình trống.
 */
interface Shot {
  y: number;
  z: number;
  elev: number;
  d: number;
  hw: number;
  hh: number;
}
const SHOT: Shot[] = [
  { y: 1.55, z: R * 0.92, elev: 0.2, d: 6.4, hw: 1.35, hh: 0.9 },
  { y: 1.55, z: R * 0.92, elev: 0.2, d: 6.4, hw: 1.35, hh: 0.9 },
  { y: 1.75, z: R * 0.92, elev: 0.2, d: 6.6, hw: 1.5, hh: 0.95 },
  { y: 2.5, z: R * 0.92, elev: 0.18, d: 7.2, hw: 0.95, hh: 1.85 },
];
/** Toàn cảnh mở đầu: nhìn từ trên cao xuống cả bàn xoay. */
const OVERVIEW: Shot = { y: 0.9, z: 0.5, elev: 0.6, d: 12, hw: 5.5, hh: 3.3 };
/** Thanh LED 430 mm → 3,44 đơn vị cảnh. */
const BAR_S = 0.08;
const angleOf = (k: number) => (k * Math.PI * 2) / N_ITEMS;

export function createShowroomEngine(opts: ShowroomEngineOptions): ShowroomEngine {
  const { host, section, overlays } = opts;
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

  // ---- Vị trí cuộn → sản phẩm đang xem ----
  // f = chỉ số sản phẩm (số thực, 0..3: đang quay giữa hai bệ), intro = 1 ở tiêu đề mở đầu → 0 khi tới sản phẩm 1.
  const view = { f: 0, intro: 1, move: 0 };
  function viewAt(p: number) {
    const S = SHOWROOM_STOPS;
    const H = SHOWROOM_HOLD;
    view.intro = 1 - smooth((p - 0.015) / (S[0] - H - 0.015));
    view.f = 0;
    view.move = 0;
    for (let i = 0; i < N_ITEMS - 1; i++) {
      const a = S[i] + H;
      const b = S[i + 1] - H;
      if (p <= a) break;
      const u = clamp((p - a) / (b - a));
      view.f = i + smooth(u);
      view.move = Math.sin(Math.PI * u);
    }
  }

  // ---- Chữ trên khung (ghi thẳng vào phần tử, không qua React) ----
  const band = (p: number, a: number, b: number, c: number, d: number) => smooth((p - a) / (b - a)) * (1 - smooth((p - c) / (d - c)));
  let lastOverlay = -1;
  let step = -2;
  function applyOverlays(p: number) {
    let s = -1;
    SHOWROOM_STOPS.forEach((c, i) => {
      if (Math.abs(p - c) < SHOWROOM_HOLD + 0.05 || (i === N_ITEMS - 1 && p > c)) s = i;
    });
    if (s !== step) {
      step = s;
      opts.onStep(s);
    }
    if (Math.abs(p - lastOverlay) < 0.0005) return;
    lastOverlay = p;
    const o0 = 1 - smooth((p - 0.01) / (SHOWROOM_INTRO - 0.01));
    section.dataset.intro = o0 > 0.5 ? "1" : "0";
    const { intro, cards, hint } = overlays;
    if (intro) {
      intro.style.opacity = String(o0);
      intro.style.transform = `translate3d(0, ${-(1 - o0) * 40}px, 0)`;
      intro.style.pointerEvents = o0 < 0.3 ? "none" : "";
      intro.style.visibility = o0 < 0.01 ? "hidden" : "";
    }
    if (hint) hint.style.opacity = String(o0);
    cards.forEach((el, i) => {
      if (!el) return;
      const c = SHOWROOM_STOPS[i];
      // Thẻ cuối giữ tới hết phần (khung dính nhả ra thì thẻ trôi lên cùng trang).
      const out = i === N_ITEMS - 1 ? 2 : c + SHOWROOM_HOLD;
      const o = band(p, c - SHOWROOM_HOLD - 0.04, c - SHOWROOM_HOLD, out, out + 0.04);
      el.style.opacity = String(o);
      el.style.transform = `translate3d(0, ${(1 - o) * 24}px, 0)`;
      el.style.pointerEvents = o > 0.5 ? "auto" : "none";
      el.style.visibility = o < 0.01 ? "hidden" : "";
    });
  }

  // ---- Phần màn hình còn trống (px, trong khung) cho mở đầu và cho từng thẻ ----
  interface Box {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  }
  /** Thanh menu cố định trên cùng. */
  const TOPBAR = 72;
  let W = 0;
  let H = 0;
  let centered = false;
  let introFree: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
  let cardFree: Box[] = [];
  const area = (b: Box) => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
  /** Khung trống lớn nhất quanh box (bên phải / dưới / trên), trừ thanh menu và thanh số. */
  function freeAround(box: Box | null, rail: Box | null): Box {
    const m = Math.max(12, Math.min(W, H) * 0.03);
    const f: Box = { x0: m, y0: TOPBAR, x1: W - m, y1: H - m };
    if (rail) {
      if (rail.x0 > W * 0.55) f.x1 = Math.min(f.x1, rail.x0 - m);
      else if (rail.y1 < H * 0.4) f.y0 = Math.max(f.y0, rail.y1 + 8);
    }
    if (!box) return f;
    const options: Box[] = [
      { ...f, x0: Math.max(f.x0, box.x1 + m) },
      { ...f, y0: Math.max(f.y0, box.y1 + 8) },
      { ...f, y1: Math.min(f.y1, box.y0 - 8) },
    ];
    return options.reduce((a, b) => (area(b) > area(a) ? b : a));
  }
  function measure() {
    if (!W || !H) return;
    const hr = host.getBoundingClientRect();
    const rel = (el: Element | null | undefined): Box | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return null;
      return { x0: r.left - hr.left, y0: r.top - hr.top, x1: r.right - hr.left, y1: r.bottom - hr.top };
    };
    const portrait = W < H;
    // Không có phần tử (trang chụp ảnh chờ): chữ mở đầu chiếm nửa trái (màn ngang) / 45% trên (màn dọc).
    const introBox = rel(overlays.introBox) ?? (portrait ? { x0: 0, y0: 0, x1: W, y1: H * 0.45 } : { x0: 0, y0: H * 0.3, x1: W * 0.46, y1: H * 0.7 });
    const rail = rel(overlays.rail);
    introFree = freeAround(introBox, null);
    cardFree = SHOWROOM_ITEMS.map((_, i) => {
      const el = overlays.cards[i]?.parentElement;
      const box = rel(el) ?? (portrait ? { x0: 0, y0: H * 0.56, x1: W, y1: H } : { x0: 0, y0: H * 0.2, x1: W * 0.36, y1: H * 0.8 });
      return freeAround(box, rail);
    });
  }

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (opts.interactive) window.addEventListener("pointermove", onPointer, { passive: true });

  let scrollP = 0;
  let smoothP = -1;
  let forcedP: number | null = null;
  const onScroll = () => {
    const total = section.offsetHeight - host.clientHeight;
    scrollP = total > 0 ? clamp(-section.getBoundingClientRect().top / total) : 0;
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    renderer.setSize(W, H, false);
    composer?.setSize(W, H);
    camera.aspect = W / H;
    camera.fov = W < H ? 34 + (1 - camera.aspect) * 10 : 30;
    camera.updateProjectionMatrix();
    setLedScale(ledMat, renderer, camera, H, composer ? 0.16 : 0.32);
    measure();
    onScroll();
  }
  const ro = new ResizeObserver(() => {
    resize();
    measure();
  });
  ro.observe(host);
  for (const el of [overlays.introBox, overlays.rail, ...overlays.cards.map((c) => c?.parentElement)]) if (el) ro.observe(el);
  resize();
  document.fonts?.ready.then(() => {
    if (!disposed) measure();
  });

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
  const sel = new Float32Array(N_ITEMS);
  const shot: Shot = { ...OVERVIEW };
  const free: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
  const FIELDS = ["y", "z", "elev", "d", "hw", "hh"] as const;
  let clock = 0;
  let last = performance.now();
  let shown = false;
  let probeFrames = 0;
  let probeTime = 0;

  /** Cập nhật vị trí cuộn + chữ (chạy cả khi bo chưa tải xong, để chữ luôn theo tay cuộn). */
  function track(dt: number) {
    if (smoothP < 0) smoothP = scrollP;
    smoothP += (scrollP - smoothP) * (1 - Math.exp(-dt * 6));
    const p = forcedP ?? smoothP;
    applyOverlays(p);
    viewAt(p);
  }

  function frame(dt: number) {
    const t = clock;
    const { f, intro, move } = view;
    const i0 = Math.floor(f);
    const i1 = Math.min(N_ITEMS - 1, i0 + 1);
    const u = f - i0;
    // Bàn xoay: bệ f ra trước; lúc mở đầu lệch thêm 45° để cả 4 bệ cùng thấy từ trên cao.
    turn.rotation.y = -angleOf(f) - (Math.PI / 4) * intro + 0.04 * Math.sin(t * 0.35);
    for (let i = 0; i < N_ITEMS; i++) sel[i] = lerp(clamp(1 - Math.abs(f - i)), 0.5, intro);

    // Sản phẩm: lơ lửng, lắc nhẹ; bệ đang xem nhấc cao hơn và lắc rộng hơn để thấy chiều dày.
    // Bệ quay ra sau thu nhỏ lại (không lấp sản phẩm đang xem); toàn cảnh mở đầu thì cả 4 cùng cỡ.
    for (let i = 0; i < N_ITEMS; i++) {
      const it = items[i];
      const front = Math.cos(angleOf(i) + turn.rotation.y);
      it.scale.setScalar(lerp(0.3 + 0.7 * smooth(clamp((front + 0.85) / 1.35)), 0.92, intro));
      it.position.y = TOP + 0.04 * Math.sin(t * 1.1 + i) + 0.16 * sel[i];
      // Toàn cảnh mở đầu: mọi sản phẩm quay mặt về phía máy quay (bệ phía sau không lộ mặt lưng).
      const face = -(angleOf(i) + turn.rotation.y) * intro;
      it.rotation.y = face + (i === 3 ? 0 : 0.15 + 0.35 * sel[i]) * Math.sin(t * 0.45 + i * 1.3);
    }
    // Pha quay: khoảng giây thứ 2–3 (lúc chụp ảnh chờ) mặt trước hướng ra máy quay.
    barSpin.rotation.y = 0.35 * (t - 2.5);

    // Viền bàn xoay: dải màu chạy vòng + một vệt sáng đuổi.
    for (let i = 0; i < EDGE_N; i++) {
      const uu = i / EDGE_N;
      const d = (((t * 0.12 - uu) % 1) + 1) % 1;
      palette(uu * 2 + t * 0.05, tmp).multiplyScalar(0.3 + 2.4 * Math.exp(-d * 18));
      writeC(edge, i, tmp);
    }
    edge.flush();
    // Viền bệ: màu của sản phẩm, bệ đang xem sáng + vệt chạy vòng.
    rims.forEach((L, b) => {
      const on = sel[b];
      for (let i = 0; i < RIM_N; i++) {
        const uu = i / RIM_N;
        const d = (((t * 0.35 - uu) % 1) + 1) % 1;
        tmp.copy(ACCENT[b]).multiplyScalar(0.18 + 0.75 * on + on * 2.2 * Math.exp(-d * 10));
        writeC(L, i, tmp);
      }
      L.flush();
      glows[b].opacity = 0.12 + 0.4 * on;
    });
    panel.update(t, 0.35 + 0.65 * sel[2]);
    barLeds.update(t, 0.85 * (0.35 + 0.65 * sel[3]));

    // Máy quay: trộn khung của 2 sản phẩm kề nhau, rồi trộn với toàn cảnh mở đầu.
    const A = SHOT[i0];
    const B = SHOT[i1];
    for (const k of FIELDS) shot[k] = lerp(lerp(A[k], B[k], u), OVERVIEW[k], intro);
    const m = Math.max(12, Math.min(W, H) * 0.04);
    const FA = centered ? null : cardFree[i0];
    const FB = centered ? null : cardFree[i1];
    for (const k of ["x0", "y0", "x1", "y1"] as const) {
      const full = k === "x0" || k === "y0" ? m : k === "x1" ? W - m : H - m;
      const card = FA && FB ? lerp(FA[k], FB[k], u) : full;
      free[k] = lerp(card, centered ? full : introFree[k], intro);
    }
    // Giữa hai sản phẩm: lùi ra, ngẩng lên một chút cho thấy bàn xoay đang quay.
    const swing = move * (1 - intro);
    shot.elev += 0.1 * swing;

    if (opts.interactive) {
      const km = 1 - Math.exp(-dt * 3);
      mouse.sx += (mouse.x - mouse.sx) * km;
      mouse.sy += (mouse.y - mouse.sy) * km;
    }
    // Lùi đủ xa để nửa bề rộng / nửa chiều cao của sản phẩm vừa khung trống (sản phẩm chiếm khoảng 70% phần trống,
    // còn thấy bệ và hai bệ bên cạnh; toàn cảnh thì vừa sát bàn xoay).
    // Màn dọc: phần trống thấp (thẻ ở đáy), không thấy bệ bên cạnh nên cho sản phẩm to hơn, toàn cảnh được cắt
    // bớt mép bàn xoay.
    const portrait = W < H;
    const fit = lerp(portrait ? 1.18 : 1.42, portrait ? 0.86 : 1.06, intro);
    const tanV = Math.tan(((camera.fov / 2) * Math.PI) / 180);
    const fw = Math.max(40, free.x1 - free.x0);
    const fh = Math.max(40, free.y1 - free.y0);
    const need = Math.max((shot.hw * fit * H) / (tanV * fw), (shot.hh * fit * H) / (tanV * fh));
    const d = Math.max(shot.d, need) * (1 + 0.3 * swing);
    const elev = shot.elev + mouse.sy * 0.05 + 0.02 * Math.sin(t * 0.3);
    const yaw = mouse.sx * 0.12 + 0.05 * Math.sin(t * 0.21);
    target.set(0, shot.y, shot.z);
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(elev) * d, target.y + Math.sin(elev) * d, target.z + Math.cos(yaw) * Math.cos(elev) * d);
    camera.lookAt(target);
    // Dời khung chiếu để tâm nhìn rơi vào giữa phần trống.
    const cx = (free.x0 + free.x1) / 2;
    const cy = (free.y0 + free.y1) / 2;
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    sky.rotation.y = t * 0.01;

    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  let raf = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (!visible || document.hidden || !W) return;
    try {
      track(dt);
      if (!boardsReady) return;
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
      forcedP = p;
      centered = c;
      lastOverlay = -1;
      if (p !== null) viewAt(p);
    },
    snapshot(type = "image/webp", q = 0.9) {
      track(0);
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
      sky.geometry.dispose();
      (sky.material as Material).dispose();
      grid.geometry.dispose();
      (grid.material as Material).dispose();
      dot.dispose();
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      delete section.dataset.intro;
      for (const el of [overlays.intro, overlays.hint, ...overlays.cards]) {
        if (!el) continue;
        el.style.opacity = "";
        el.style.transform = "";
        el.style.pointerEvents = "";
        el.style.visibility = "";
      }
    },
  };
}
