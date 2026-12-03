// Cảnh 3D của hero trang chủ: bo HSL 4X + bo HSL 2X PRO thật (cùng GLB với trình xem 3D), mỗi cổng LED nối
// ra một dải LED quấn quanh bo (4X: P15–P18, 2X PRO: P15–P16). Cuộn trong hero thì máy quay bay vào chip 4X,
// sang 4 cổng 4X rồi sang bo 2X PRO (4 mốc), chữ trên cảnh mờ / hiện theo cùng vị trí cuộn.
// Chỉ nạp qua import() động trong Hero.tsx.
//
// Toạ độ: 1 đơn vị = 10 mm, gốc ở tâm bo 4X, mặt trước hướng +Y (giống board3d/boards.ts).
import {
  AdditiveBlending,
  AmbientLight,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  Euler,
  FogExp2,
  GridHelper,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  QuadraticBezierCurve3,
  Scene,
  SphereGeometry,
  Spherical,
  Sprite,
  SpriteMaterial,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
  type Texture,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { BOARDS, type BoardConfig } from "../board3d/boards";
import { BLUE, PINK, PURPLE, WHITE, buildEnvironment, clamp, dotTexture, dust, haloPoints, lerp, makeBloom, makeRenderer, palette, ringTexture, smooth } from "./common";
import type { Quality } from "./support";

export type HeroEffect = "flow" | "comet" | "music" | "fire";

export interface HeroOverlays {
  /** Khối chữ chính (tiêu đề, nút). Engine chỉ đổi opacity / transform của phần tử này. */
  copy: HTMLElement | null;
  cap1: HTMLElement | null;
  cap2: HTMLElement | null;
  /** Chú thích bo 2X PRO. */
  cap3?: HTMLElement | null;
  /** Thẻ nhịp cuối (hai bo chạy chung một show). */
  cap4?: HTMLElement | null;
  hint: HTMLElement | null;
}

export interface HeroEngineOptions {
  /** Lớp phủ kín khung dính (sticky, cao bằng màn hình); canvas được chèn vào đây. */
  host: HTMLElement;
  /** Section cao nhiều màn hình: tính vị trí cuộn 0..1, nhận biến CSS --hero-intro + data-intro. */
  section: HTMLElement;
  quality: Quality;
  overlays: HeroOverlays;
  onReady(): void;
  onError(error: unknown): void;
}

export interface HeroEngine {
  setEffect(fx: HeroEffect): void;
  /** Vẽ một khung và trả ảnh (dùng để làm ảnh chờ / ảnh tĩnh). */
  snapshot(type?: string, quality?: number): string;
  dispose(): void;
}

type V3 = readonly [number, number, number];
/** Một dải LED: pad cổng (toạ độ của bo), vòng bán kính R quanh tâm (0, yc, zc) nghiêng rot, dây đi ra x = exitX. */
interface StripDef {
  pad: V3;
  R: number;
  yc: number;
  zc: number;
  rot: V3;
  exitX: number;
}
interface UnitDef {
  board: BoardConfig;
  /** Vị trí / góc xoay của bo trong cảnh (bo 4X ở gốc). */
  pos: V3;
  rot: V3;
  strips: StripDef[];
}

const B4 = BOARDS["hsl4x"];
const B2 = BOARDS["hsl2x-pro"];
const padOf = (b: BoardConfig, x: number, y: number, side: 1 | -1): V3 => [(x - b.size.w / 2) / 10, side * 0.1, (y - b.size.h / 2) / 10];
/** Bo 2X PRO nằm sau, bên phải bo 4X (nhìn từ mốc đầu), nhỏ hơn đúng tỉ lệ thật. */
const DUO_POS: V3 = [5.0, 0.45, -2.85];
const UNITS: UnitDef[] = [
  {
    board: B4,
    pos: [0, 0, 0],
    rot: [0, 0, 0],
    // P17, P18 ở mặt trước; P15, P16 ở mặt sau (x = 5,75 mm, đúng toạ độ KiCad trong boards.ts).
    strips: [
      { pad: padOf(B4, 5.75, 19.78, 1), R: 3.7, yc: 0.75, zc: -0.6, rot: [0.38, 0, 0.1], exitX: -2.55 },
      { pad: padOf(B4, 5.75, 23.75, 1), R: 4.5, yc: -0.45, zc: -0.6, rot: [-0.28, 0, -0.14], exitX: -2.55 },
      { pad: padOf(B4, 5.75, 19.78, -1), R: 5.3, yc: 1.45, zc: -0.6, rot: [0.62, 0, 0.18], exitX: -2.55 },
      { pad: padOf(B4, 5.75, 23.75, -1), R: 6.1, yc: -1.3, zc: -0.6, rot: [-0.52, 0, -0.06], exitX: -2.55 },
    ],
  },
  {
    board: B2,
    pos: DUO_POS,
    rot: [0.1, -0.35, 0.06],
    // P15, P16 ở mặt trước, x = 2,62 mm (boards.ts).
    strips: [
      { pad: padOf(B2, 2.62, 10.62, 1), R: 2.5, yc: 0.45, zc: -0.3, rot: [0.42, 0, 0.12], exitX: -2.3 },
      { pad: padOf(B2, 2.62, 14.38, 1), R: 3.2, yc: -0.4, zc: -0.3, rot: [-0.34, 0, -0.1], exitX: -2.3 },
    ],
  },
];

/**
 * 5 mốc máy quay theo vị trí cuộn: toàn cảnh → chip 4X → 4 cổng 4X → bo 2X PRO → nhịp cuối (hai bo chạy chung
 * một show, nhìn cao). off = dời cảnh sang phải (màn ngang: chữ bên trái).
 * offY = dời cảnh lên (màn dọc): âm ở mốc đầu vì chữ nằm nửa trên, dương sau đó để chừa chỗ chú thích dưới đáy.
 * arc = lùi máy quay thêm ở giữa đoạn bay tới mốc này (không thì máy quay sượt qua bo 4X khi sang bo 2X PRO).
 * por = giá trị thay thế cho màn dọc.
 */
interface Shot {
  target: V3;
  r: number;
  theta: number;
  phi: number;
}
const KEYFRAMES: (Shot & { p: number; off: number; offY: number; arc?: number; por?: Partial<Shot> & { offY?: number } })[] = [
  // Màn dọc: chữ chiếm nửa trên, chỉ còn một dải thấp cho cảnh. Nhìn thấp hơn, lùi xa hơn, nhắm vào giữa hai bo
  // để hai bo nằm cạnh nhau (4X trái, 2X PRO phải) thay vì 2X PRO nằm cao, bị khối chữ che.
  { p: 0.0, target: [0, 0, 0], r: 13, theta: -0.64, phi: 1.12, off: 0.24, offY: -0.24, por: { target: [2.0, 0.3, -1.2], r: 18.2, theta: -0.35, phi: 1.28, offY: -0.28 } },
  { p: 0.25, target: [0.7, 0.25, 0.35], r: 6.2, theta: 0.32, phi: 0.72, off: 0.12, offY: 0.1 },
  { p: 0.5, target: [-1.25, 0, 0.7], r: 7.6, theta: -1.35, phi: 0.98, off: -0.2, offY: 0.1 },
  // Nhìn thấp từ phía pad: vòng LED to nhất của 4X đi ngang phía trên bo 2X PRO, nhìn cao sẽ bị nó che.
  { p: 0.75, target: [DUO_POS[0] - 0.15, DUO_POS[1], DUO_POS[2] + 0.15], r: 8.2, theta: -0.95, phi: 1.1, off: 0.18, offY: 0.1, arc: 5, por: { r: 11, offY: 0.15 } },
  // Nhịp cuối: vòng sang phía trước bên phải, hai bo nằm ngang hàng (4X trái, 2X PRO phải), đường sóng nối hai
  // ăng-ten thành vòm ở giữa, 6 dải LED cùng một nhịp. Màn dọc: nhìn từ bên trái, hai bo xếp trên dưới.
  { p: 1.0, target: [3.0, 0.7, -1.5], r: 17.5, theta: 0.5, phi: 0.95, off: 0.2, offY: 0.12, por: { target: [2.5, 0.6, -1.4], r: 21, theta: -0.9, phi: 0.9, offY: 0.2 } },
];
/** Từ đâu (vị trí cuộn) các dải LED bắt đầu khớp nhịp, tới đâu thì khớp hẳn. */
const SYNC_FROM = 0.8;
const SYNC_TO = 0.95;
/** Chu kỳ nhịp chớp chung của nhịp cuối (giây). */
const BEAT = 1.5;

const COMET = [PINK, BLUE, PURPLE, new Color("#22e8ff"), new Color("#ff5ad1"), new Color("#5cf2ff")];
const FIRE_A = new Color("#ff2a00");
const FIRE_B = new Color("#ffb020");
const DIM = new Color(0.012, 0.012, 0.02);

export function createHeroEngine(opts: HeroEngineOptions): HeroEngine {
  const { host, section, overlays } = opts;
  let quality = opts.quality;
  const fine = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ?? false;

  const renderer = makeRenderer(quality);
  const canvas = renderer.domElement;
  canvas.style.opacity = "0";
  canvas.style.transition = "opacity .9s ease";
  canvas.style.pointerEvents = "none";
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);

  const scene = new Scene();
  scene.fog = new FogExp2(0x020204, 0.03);
  const camera = new PerspectiveCamera(32, 1, 0.1, 200);
  scene.add(camera);
  const env = buildEnvironment(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.6;
  scene.add(new AmbientLight(0xffffff, 0.15));
  const key = new DirectionalLight(0xffffff, 1.5);
  key.position.set(2.2, 3.2, 1.5);
  camera.add(key);
  for (const [c, k, p] of [
    ["#00e5ff", 1.4, [-6, 3, -2]],
    ["#ff2d95", 1.2, [6, 2, -5]],
    ["#00e5ff", 0.9, [-6, -3, 2]],
    ["#ff2d95", 0.8, [6, -2, 5]],
  ] as const) {
    const l = new DirectionalLight(c, k);
    l.position.set(p[0], p[1], p[2]);
    scene.add(l);
  }
  let composer: EffectComposer | null = quality === "high" ? makeBloom(renderer, scene, camera, 1.05, 0.55, 1.0) : null;

  const dot: Texture = dotTexture();
  const rig = new Group();
  scene.add(rig);

  const grid = new GridHelper(140, 140, 0x1c2636, 0x16202e);
  grid.position.y = -3.4;
  (grid.material as Material).transparent = true;
  (grid.material as Material).opacity = 0.32;
  scene.add(grid);
  const sky = dust(quality === "high" ? 900 : 380, [-30, 30, -6, 12, -30, 12], 0x7fb8ff, 0.07, dot);
  scene.add(sky);

  // ---- Bo mạch: cùng GLB và cách đổi vật liệu như board3d/engine.ts ----
  const owned: { geometries: BufferGeometry[]; materials: Material[] } = { geometries: [], materials: [] };
  const boardRoots: Object3D[] = [];
  let disposed = false;
  let failed = false;
  let boardReady = false;
  let bootT = 0;
  const fail = (error: unknown) => {
    if (disposed || failed) return;
    failed = true;
    opts.onError(error);
  };

  // Cả hai bo phủ hàn trắng, pad mạ vàng (giống bo thật): dùng chung vật liệu.
  const pad = new MeshStandardMaterial({ color: "#f3cf74", metalness: 0.7, roughness: 0.42 });
  const mask = new MeshPhysicalMaterial({ color: "#f4f3ee", roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const silk = new MeshStandardMaterial({ color: "#0b0b0d", roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const substrate = new MeshStandardMaterial({ color: "#e9e6da", roughness: 0.8 });
  owned.materials.push(pad, mask, silk, substrate);

  // Mỗi bo một nhóm đặt sẵn vị trí; dải LED của bo dựng trong toạ độ của nhóm đó.
  const groups = UNITS.map((u) => {
    const g = new Group();
    g.position.set(...u.pos);
    g.rotation.set(...u.rot);
    g.updateMatrix();
    rig.add(g);
    return g;
  });

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  let pending = UNITS.length;
  UNITS.forEach((u, i) =>
    loader.load(
      u.board.src,
      (gltf) => {
        if (disposed || failed) return;
        try {
          buildBoard(gltf.scene, u.board, groups[i]);
        } catch (error) {
          fail(error);
          return;
        }
        if (--pending > 0) return;
        boardReady = true;
        bootT = clock;
        canvas.style.opacity = "1";
        opts.onReady();
      },
      undefined,
      fail,
    ),
  );

  function buildBoard(root: Object3D, board: BoardConfig, parent: Group) {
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
    boardRoots.push(outer);
    const container = root.getObjectByName("SUBSTRATE")?.parent ?? root;
    for (const obj of container.children) {
      const name = obj.name;
      obj.traverse((o) => {
        const mesh = o as Mesh;
        if (!mesh.isMesh) return;
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => old.add(m));
        owned.geometries.push(mesh.geometry);
        if (name.startsWith("CU_")) mesh.material = pad;
        else if (name.startsWith("MASK")) mesh.material = mask;
        else if (name.startsWith("SILK")) {
          mesh.material = silk;
          mesh.renderOrder = 1;
        } else if (name === "SUBSTRATE") mesh.material = substrate;
        else mesh.material = comp(name, mesh.material as MeshStandardMaterial);
      });
    }
    old.forEach((m) => m.dispose());
  }

  // ---- Dải LED + dây nối cổng (4 dải của 4X, 2 dải của 2X PRO) ----
  const spacing = quality === "high" ? 0.25 : 0.33;
  const stripMat = new MeshStandardMaterial({ color: "#121419", roughness: 0.45, metalness: 0.3 });
  const wireMat = new MeshStandardMaterial({ color: "#2b303b", roughness: 0.5, metalness: 0.2 });
  owned.materials.push(stripMat, wireMat);
  const ledStrip: number[] = [];
  const ledU: number[] = [];
  const ledPos: Vector3[] = [];
  /** Dây nối cổng, trong toạ độ của bo; m đưa điểm trên dây về toạ độ của rig (cho gói dữ liệu chạy trên dây). */
  const wires: { curve: CatmullRomCurve3; m: Matrix4 }[] = [];
  let k = 0;
  UNITS.forEach((u, ui) => {
    const group = groups[ui];
    for (const s of u.strips) {
      const e = new Euler(s.rot[0], s.rot[1], s.rot[2]);
      const ring = (phi: number) => new Vector3(s.R * Math.cos(phi), 0, s.R * Math.sin(phi)).applyEuler(e).add(new Vector3(0, s.yc, s.zc));
      const pts: Vector3[] = [];
      for (let i = 0; i <= 72; i++) pts.push(ring(Math.PI + (i / 72) * Math.PI * 1.42));
      const curve = new CatmullRomCurve3(pts);
      const tube = new TubeGeometry(curve, quality === "high" ? 360 : 200, 0.055, 6);
      owned.geometries.push(tube);
      group.add(new Mesh(tube, stripMat));
      const padAt = new Vector3(s.pad[0], s.pad[1], s.pad[2]);
      const a = new Vector3(s.exitX, s.pad[1] * 4, s.pad[2]);
      const b = a.clone().lerp(pts[0], 0.55).add(new Vector3(0, 0, 0.35));
      const wire = new CatmullRomCurve3([padAt, a, b, pts[0]]);
      const wireGeo = new TubeGeometry(wire, 64, 0.022, 6);
      owned.geometries.push(wireGeo);
      group.add(new Mesh(wireGeo, wireMat));
      wires.push({ curve: wire, m: group.matrix });
      const n = Math.floor(curve.getLength() / spacing);
      curve.getSpacedPoints(n - 1).forEach((p, i) => {
        ledPos.push(p.applyMatrix4(group.matrix));
        ledStrip.push(k);
        ledU.push(i / (n - 1));
      });
      k++;
    }
  });
  const LEDS = ledPos.length;
  const ledGeo = new SphereGeometry(0.078, 12, 8);
  const ledMat = new MeshBasicMaterial({ toneMapped: false });
  owned.geometries.push(ledGeo);
  owned.materials.push(ledMat);
  const leds = new InstancedMesh(ledGeo, ledMat, LEDS);
  const m4 = new Matrix4();
  const flat = new Float32Array(LEDS * 3);
  ledPos.forEach((p, i) => {
    leds.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z));
    flat[i * 3] = p.x;
    flat[i * 3 + 1] = p.y;
    flat[i * 3 + 2] = p.z;
  });
  leds.instanceColor = new InstancedBufferAttribute(new Float32Array(LEDS * 3), 3);
  rig.add(leds);
  // Quầng sáng: máy không bloom vẫn thấy LED "toả sáng".
  const halos = haloPoints(flat, 0.55, dot);
  rig.add(halos);
  owned.geometries.push(halos.geometry);
  owned.materials.push(halos.material as Material);
  // Gói dữ liệu chạy trên dây, từ cổng ra dải LED.
  const packets = wires.map((_, k) => {
    const mat = new SpriteMaterial({ map: dot, color: (k % 2 ? BLUE : PINK).clone().multiplyScalar(3), blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    owned.materials.push(mat);
    const sp = new Sprite(mat);
    sp.scale.setScalar(0.32);
    rig.add(sp);
    return sp;
  });

  // ---- Nhịp cuối: đường sóng WiFi nối ăng-ten IPEX của hai bo (điểm chú thích "ant" trong boards.ts) ----
  const antOf = (b: BoardConfig, m: Matrix4) => {
    const at = b.hotspots.find((h) => h.id === "ant")?.at ?? [0, 0.5, 0];
    return new Vector3(at[0], at[1] + 0.1, at[2]).applyMatrix4(m);
  };
  const antA = antOf(B4, groups[0].matrix);
  const antB = antOf(B2, groups[1].matrix);
  const linkCurve = new QuadraticBezierCurve3(antA, antA.clone().lerp(antB, 0.5).add(new Vector3(0, 3.6, 0)), antB);
  // Tia liền (không chấm như dải LED, để không lẫn vào các vòng LED): lõi sáng + quầng mờ cho máy không bloom.
  const add = (o: Object3D) => (rig.add(o), o);
  const linkCore = new MeshBasicMaterial({ color: new Color("#8ff8ff").multiplyScalar(2.2), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const linkGlow = new MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const linkCoreGeo = new TubeGeometry(linkCurve, 96, 0.022, 6);
  const linkGlowGeo = new TubeGeometry(linkCurve, 96, 0.1, 8);
  owned.geometries.push(linkCoreGeo, linkGlowGeo);
  owned.materials.push(linkCore, linkGlow);
  const linkMeshes = [add(new Mesh(linkCoreGeo, linkCore)), add(new Mesh(linkGlowGeo, linkGlow))];
  // Hạt sáng chạy hai chiều trên tia: hai mạch nhận chung một luồng.
  const linkPackets = [0, 1, 2, 3].map((j) => {
    const mat = new SpriteMaterial({ map: dot, color: (j % 2 ? PINK : WHITE).clone().multiplyScalar(3), blending: AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 });
    owned.materials.push(mat);
    return add(new Sprite(mat)) as Sprite;
  });
  // Vòng sóng loé ra từ hai ăng-ten theo cùng nhịp chớp của LED.
  const ring: Texture = ringTexture();
  const pings = [antA, antB].map((at) => {
    const mat = new SpriteMaterial({ map: ring, color: BLUE.clone().multiplyScalar(2), blending: AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 });
    owned.materials.push(mat);
    const sp = add(new Sprite(mat)) as Sprite;
    sp.position.copy(at);
    return sp;
  });
  for (const o of [...linkMeshes, ...linkPackets, ...pings]) o.visible = false;

  let effect: HeroEffect = "flow";
  const tmp = new Color();
  /**
   * Màu LED thứ u (0..1) của dải k. sync 0..1 (nhịp cuối): độ lệch pha giữa các dải co dần về 0, nên cuộn tới đâu
   * 6 dải khớp nhịp tới đó; sync = 1 thì cả hai bo hiện cùng một khung hình.
   */
  function ledColor(k: number, u: number, t: number, out: Color, sync: number): Color {
    const kk = k * (1 - sync);
    switch (effect) {
      case "flow":
        return palette(u * 2.4 - t * 0.32 + kk * 0.17, out).multiplyScalar(2.3);
      case "comet": {
        let b = 0.035;
        for (let c = 0; c < 2; c++) {
          const head = ((t * 0.22 + kk * 0.29 + c * 0.5) % 1) * 1.15;
          const d = head - u;
          if (d >= 0 && d < 0.2) b = Math.max(b, Math.pow(1 - d / 0.2, 2.4) * 3.4);
        }
        out.copy(COMET[k]).lerp(COMET[0], sync).multiplyScalar(b);
        if (b > 3) out.lerp(WHITE, 0.5);
        return out;
      }
      case "music": {
        const lvl = 0.12 + 0.75 * Math.abs(0.55 * Math.sin(t * 2.3 + kk * 1.7) + 0.45 * Math.sin(t * 5.1 + kk * 0.9)) * (0.75 + 0.25 * Math.sin(t * 9.7));
        if (u > lvl) return out.setRGB(0.02, 0.02, 0.04);
        return out.copy(BLUE).lerp(PINK, u / Math.max(lvl, 0.01)).multiplyScalar(u > lvl - 0.03 ? 3.6 : 2.2);
      }
      case "fire": {
        const h = 0.5 + 0.5 * Math.sin(u * 37 - t * 6.3 + kk * 2) * Math.sin(u * 11 + t * 3.1 + kk);
        const heat = clamp(h * (1.15 - u * 0.5) + 0.08 * Math.sin(t * 23 + u * 90));
        return out.copy(FIRE_A).lerp(FIRE_B, heat).multiplyScalar(0.15 + heat * 2.8);
      }
    }
    return out;
  }

  // ---- Máy quay theo vị trí cuộn + nghiêng theo chuột ----
  const cam = { target: new Vector3(), r: 13, theta: -0.55, phi: 1.12, off: 0.24, offY: 0.2 };
  const shot = (f: (typeof KEYFRAMES)[number]) => (portrait && f.por ? { ...f, ...f.por } : f);
  function camAt(p: number) {
    let i = 0;
    while (i < KEYFRAMES.length - 2 && p > KEYFRAMES[i + 1].p) i++;
    const A = shot(KEYFRAMES[i]);
    const B = shot(KEYFRAMES[i + 1]);
    const k = smooth((p - A.p) / (B.p - A.p));
    cam.target.set(lerp(A.target[0], B.target[0], k), lerp(A.target[1], B.target[1], k), lerp(A.target[2], B.target[2], k));
    cam.r = lerp(A.r, B.r, k) + (B.arc ?? 0) * Math.sin(Math.PI * k);
    cam.theta = lerp(A.theta, B.theta, k);
    cam.phi = lerp(A.phi, B.phi, k);
    cam.off = lerp(A.off, B.off, k);
    cam.offY = lerp(A.offY, B.offY, k);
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
  const onScroll = () => {
    const total = section.offsetHeight - host.clientHeight;
    scrollP = total > 0 ? clamp(-section.getBoundingClientRect().top / total) : 0;
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  const band = (p: number, a: number, b: number, c: number, d: number) => smooth((p - a) / (b - a)) * (1 - smooth((p - c) / (d - c)));
  let lastOverlay = -1;
  function applyOverlays(p: number) {
    if (Math.abs(p - lastOverlay) < 0.0005) return;
    lastOverlay = p;
    const o0 = 1 - smooth(p / 0.085);
    // Lớp tối sau chữ + thanh hiệu ứng trên điện thoại đọc 2 giá trị này bằng CSS (Hero.tsx).
    section.style.setProperty("--hero-intro", o0.toFixed(3));
    section.dataset.intro = o0 > 0.5 ? "1" : "0";
    const { copy, cap1, cap2, cap3, cap4, hint } = overlays;
    if (copy) {
      copy.style.opacity = String(o0);
      copy.style.transform = `translate3d(0, ${-(1 - o0) * 40}px, 0)`;
      copy.style.pointerEvents = o0 < 0.3 ? "none" : "";
      copy.style.visibility = o0 < 0.01 ? "hidden" : "";
    }
    if (hint) hint.style.opacity = String(o0);
    // Mỗi chú thích hiện quanh mốc máy quay của nó (0,25 / 0,5 / 0,75 / 1).
    const o1 = band(p, 0.14, 0.2, 0.29, 0.33);
    const o2 = band(p, 0.39, 0.45, 0.54, 0.58);
    const o3 = band(p, 0.64, 0.7, 0.79, 0.83);
    const o4 = band(p, 0.88, 0.95, 1.1, 1.2);
    // Chú thích nằm trong lớp pointer-events: none; chỉ nhận bấm khi đang hiện (có liên kết bên trong).
    for (const [el, o] of [[cap1, o1], [cap2, o2], [cap3, o3], [cap4, o4]] as const) {
      if (!el) continue;
      el.style.opacity = String(o);
      el.style.transform = `translate3d(0, ${(1 - o) * 24}px, 0)`;
      el.style.pointerEvents = o > 0.5 ? "auto" : "none";
      el.style.visibility = o < 0.01 ? "hidden" : "";
    }
  }

  let W = 0;
  let H = 0;
  let portrait = false;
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
    // Màn dọc (điện thoại): mở rộng góc nhìn để bo không bị cắt hai bên. Màn ngang hẹp hơn 16:9 (16:10, máy tính
    // bảng ngang) cũng mở rộng một chút, không thì bo 2X PRO ở mép phải bị cắt.
    camera.fov = portrait ? 32 + (1 - camera.aspect) * 28 : 32 + Math.max(0, 16 / 9 - camera.aspect) * 12;
    camera.updateProjectionMatrix();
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

  const sph = new Spherical();
  let clock = 0;
  let last = performance.now();
  // Đo tốc độ khung hình sau khi hiện: máy "high" mà chậm thì bỏ bloom.
  let probeFrames = 0;
  let probeTime = 0;

  function frame(dt: number) {
    const t = clock;
    if (smoothP < 0) smoothP = scrollP;
    smoothP += (scrollP - smoothP) * (1 - Math.exp(-dt * 6));
    applyOverlays(smoothP);
    camAt(smoothP);
    if (fine) {
      const k = 1 - Math.exp(-dt * 3);
      mouse.sx += (mouse.x - mouse.sx) * k;
      mouse.sy += (mouse.y - mouse.sy) * k;
    } else {
      mouse.sx = Math.sin(t * 0.35) * 0.45;
      mouse.sy = Math.sin(t * 0.23) * 0.3;
    }
    // Nhịp cuối: 0 → 1 theo vị trí cuộn. Máy quay trôi chậm qua lại để cảnh rộng không đứng im.
    const fin = smooth((smoothP - SYNC_FROM) / (SYNC_TO - SYNC_FROM));
    const drift = fin * 0.22 * Math.sin(t * 0.25);
    const narrowScale = portrait ? 1.08 : 1;
    sph.set(cam.r * narrowScale, cam.phi + mouse.sy * 0.06, cam.theta + mouse.sx * 0.14 + drift);
    camera.position.setFromSpherical(sph).add(cam.target);
    camera.lookAt(cam.target);
    if (portrait) camera.setViewOffset(W, H, 0, H * cam.offY, W, H);
    else camera.setViewOffset(W, H, -cam.off * W, 0, W, H);

    rig.position.y = Math.sin(t * 0.8) * 0.06;
    rig.rotation.y = Math.sin(t * 0.25) * 0.05;
    sky.rotation.y = t * 0.01;

    // Bo chưa nạp xong thì dải LED tối; nạp xong sáng dần trong 0,6 s (ảnh chờ phía dưới cũng đang sáng).
    const on = boardReady ? clamp((t - bootT) / 0.6) : 0;
    const arr = leds.instanceColor!.array as Float32Array;
    const halo = halos.geometry.getAttribute("color");
    const harr = halo.array as Float32Array;
    const haloK = composer ? 0.18 : 0.45;
    // Nhịp chớp chung: khi đã khớp nhịp, cả 6 dải của hai bo cùng loé sáng một lúc.
    const beat = Math.pow(Math.max(0, Math.cos((t / BEAT) * Math.PI * 2)), 10);
    const flash = 1 + fin * 1.1 * beat;
    for (let i = 0; i < LEDS; i++) {
      ledColor(ledStrip[i], ledU[i], t, tmp, fin).multiplyScalar(flash);
      if (on < 1) tmp.lerp(DIM, 1 - on);
      arr[i * 3] = tmp.r;
      arr[i * 3 + 1] = tmp.g;
      arr[i * 3 + 2] = tmp.b;
      harr[i * 3] = tmp.r * haloK;
      harr[i * 3 + 1] = tmp.g * haloK;
      harr[i * 3 + 2] = tmp.b * haloK;
    }
    leds.instanceColor!.needsUpdate = true;
    halo.needsUpdate = true;
    packets.forEach((sp, k) => {
      const f = (t * 0.9 + k * 0.23) % 1;
      wires[k].curve.getPoint(f, sp.position).applyMatrix4(wires[k].m);
      sp.material.opacity = boardReady ? Math.sin(f * Math.PI) : 0;
    });
    // Tia nối hai ăng-ten: chỉ vẽ ở nhịp cuối, sáng lên cùng nhịp chớp của LED.
    const linkOn = boardReady && fin > 0.01;
    for (const o of linkMeshes) o.visible = linkOn;
    linkCore.opacity = fin * (0.55 + 0.45 * beat);
    linkGlow.opacity = fin * 0.16 * (1 + beat);
    linkPackets.forEach((sp, j) => {
      sp.visible = linkOn;
      if (!linkOn) return;
      const f = (t * 0.42 + Math.floor(j / 2) * 0.5) % 1;
      linkCurve.getPoint(j % 2 ? 1 - f : f, sp.position);
      sp.scale.setScalar(0.5);
      sp.material.opacity = fin * Math.sin(f * Math.PI);
    });
    // Mỗi nhịp một vòng sóng nở ra từ ăng-ten (pha 0 = lúc LED loé sáng).
    const ph = (t / BEAT) % 1;
    pings.forEach((sp) => {
      sp.visible = linkOn;
      sp.scale.setScalar(lerp(0.4, 2.8, ph));
      sp.material.opacity = fin * 0.85 * Math.pow(1 - ph, 1.6);
    });
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  let raf = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    // Mốc của requestAnimationFrame có thể sớm hơn performance.now() lúc tạo engine: không để dt âm.
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (!visible || document.hidden || !W) return;
    clock += dt;
    frame(dt);
    if (composer && boardReady && probeFrames < 120) {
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
    setEffect(fx) {
      effect = fx;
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
      for (const root of boardRoots)
        root.traverse((o) => {
          const mesh = o as Mesh;
          if (mesh.isMesh) mesh.geometry.dispose();
        });
      owned.geometries.forEach((g) => g.dispose());
      owned.materials.forEach((m) => m.dispose());
      grid.geometry.dispose();
      (grid.material as Material).dispose();
      sky.geometry.dispose();
      (sky.material as Material).dispose();
      dot.dispose();
      ring.dispose();
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      section.style.removeProperty("--hero-intro");
      delete section.dataset.intro;
      for (const el of [overlays.copy, overlays.cap1, overlays.cap2, overlays.cap3, overlays.cap4, overlays.hint]) {
        if (!el) continue;
        el.style.opacity = "";
        el.style.transform = "";
        el.style.pointerEvents = "";
        el.style.visibility = "";
      }
    },
  };
}
