// Phần three.js của trình xem 3D: dựng cảnh, vật liệu, máy quay, tách linh kiện. Không dính tới React.
// Vật liệu và toạ độ dùng lại từ phim hướng dẫn HSL 2X PRO (dự án hsl-2x-pro-video, src/three/Board.tsx).
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  Spherical,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
  type WebGLRenderTarget,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { BoardConfig } from "./boards";

export type ViewName = "hero" | "front" | "back";

export interface BoardEngine {
  /** "hero" | "front" | "back" hoặc id một góc nhìn thêm trong config.views. */
  setView(view: string): void;
  /** Đổi màu phủ hàn / chữ in theo id trong config.variants. */
  setVariant(id: string): void;
  setExplode(on: boolean): void;
  /** Bật / tắt phóng to bằng con lăn (tắt khi chưa chạm vào khung để trang vẫn cuộn được). */
  setZoomEnabled(on: boolean): void;
  dispose(): void;
}

export interface BoardEngineOptions {
  host: HTMLElement;
  config: BoardConfig;
  reducedMotion: boolean;
  /** 0..1, hoặc null khi trình duyệt không cho biết tổng dung lượng. */
  onProgress(value: number | null): void;
  onReady(): void;
  onError(error: unknown): void;
  /** Người xem vừa bắt đầu kéo / phóng to. */
  onInteract(): void;
  /** Vị trí điểm chú thích trên khung (px), gọi sau mỗi lần vẽ. */
  onHotspot(id: string, x: number, y: number, visible: boolean, width: number): void;
}

const FOV = 30;
const VIEWS: Record<ViewName, { theta: number; phi: number }> = {
  hero: { theta: -0.55, phi: 0.95 },
  front: { theta: 0, phi: 0.3 },
  // Lật theo cạnh ngắn (như lật trang sách) để chữ in mặt sau đọc xuôi.
  back: { theta: Math.PI, phi: Math.PI - 0.3 },
};
const LAYER = /^(CU_|MASK|SILK|SUBSTRATE)/;
const NEON_BLUE = "#00e5ff";
const NEON_PINK = "#ff2d95";

/** Môi trường phản chiếu dựng bằng vài tấm sáng (không tải HDR từ mạng). */
function buildEnvironment(renderer: WebGLRenderer): WebGLRenderTarget {
  const env = new Scene();
  env.background = new Color("#020108");
  const geometry = new PlaneGeometry(1, 1);
  const materials: Material[] = [];
  const panel = (color: string, intensity: number, pos: [number, number, number], rot: [number, number, number], scale: [number, number]) => {
    const material = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(intensity), side: DoubleSide, toneMapped: false });
    materials.push(material);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(scale[0], scale[1], 1);
    env.add(mesh);
  };
  panel("#ffffff", 5, [0, 6, 0], [Math.PI / 2, 0, 0], [8, 3]);
  panel("#ffffff", 4, [0, -6, 0], [Math.PI / 2, 0, 0], [8, 3]);
  panel(NEON_BLUE, 4, [-6, 1, 2], [0, Math.PI / 2, 0], [6, 1.2]);
  panel(NEON_PINK, 4, [6, 1, -2], [0, -Math.PI / 2, 0], [6, 1.2]);
  panel("#ffffff", 2, [0, 2, 7], [0, 0, 0], [2.5, 2.5]);
  panel("#ffffff", 2, [0, -2, -7], [0, 0, 0], [2.5, 2.5]);
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(env, 0, 0.1, 100);
  pmrem.dispose();
  geometry.dispose();
  materials.forEach((m) => m.dispose());
  return target;
}

function disposeTree(root: Object3D) {
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => m.dispose());
  });
}

/** Ném lỗi nếu trình duyệt không tạo được WebGL. */
export function createBoardEngine(opts: BoardEngineOptions): BoardEngine {
  const { host, config } = opts;
  const halfW = config.size.w / 20;
  const halfH = config.size.h / 20;

  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline:none;cursor:grab";
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.3, 80);
  scene.add(camera);

  const envTarget = buildEnvironment(renderer);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.6;
  scene.add(new AmbientLight(0xffffff, 0.12));
  // Đèn chính đi theo máy quay: lật sang mặt sau vẫn đủ sáng.
  const key = new DirectionalLight(0xffffff, 1.5);
  key.position.set(2.2, 3.2, 1.5);
  camera.add(key);
  const rims: [string, number, [number, number, number]][] = [
    [NEON_BLUE, 1.4, [-6, 3, -2]],
    [NEON_PINK, 1.2, [6, 2, -5]],
    [NEON_BLUE, 0.9, [-6, -3, 2]],
    [NEON_PINK, 0.8, [6, -2, 5]],
  ];
  for (const [color, intensity, pos] of rims) {
    const light = new DirectionalLight(color, intensity * (config.rimLight ?? 1));
    light.position.set(...pos);
    scene.add(light);
  }

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.rotateSpeed = 0.7;
  controls.zoomToCursor = true;
  controls.enableZoom = false;
  controls.minPolarAngle = 0.04;
  controls.maxPolarAngle = Math.PI - 0.04;
  controls.minDistance = 1.5;
  controls.autoRotate = !opts.reducedMotion && config.autoRotate !== false;
  controls.autoRotateSpeed = 1.1;

  /** Góc nhìn theo tên: góc thêm của bo (config.views) trước, rồi hero riêng của bo, rồi 3 góc mặc định. */
  const viewOf = (name: string): { theta: number; phi: number; distance?: number; target?: readonly number[] } => {
    const extra = config.views?.find((v) => v.id === name);
    if (extra) return extra;
    if (name === "hero" && config.hero) return config.hero;
    return VIEWS[name as ViewName] ?? VIEWS.hero;
  };

  // Vật liệu lớp bo dùng chung cho mọi lưới, để đổi màu phiên bản (đen / trắng) chỉ cần đổi màu vật liệu.
  const pad = new MeshStandardMaterial(config.padFinish ?? { color: "#f3cf74", metalness: 0.7, roughness: 0.42 });
  const mask = new MeshPhysicalMaterial({ color: "#f4f3ee", roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const silk = new MeshStandardMaterial({ color: "#0b0b0d", roughness: 0.7, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const substrate = new MeshStandardMaterial({ color: "#e9e6da", roughness: 0.8, metalness: 0 });
  const applyVariant = (id?: string) => {
    const variant = config.variants?.find((v) => v.id === id) ?? config.variants?.[0];
    if (!variant) return;
    mask.color.set(variant.mask);
    mask.roughness = variant.maskRoughness ?? 0.42;
    mask.clearcoat = variant.maskClearcoat ?? 0.35;
    mask.envMapIntensity = variant.maskEnv ?? 1;
    silk.color.set(variant.silk);
    if (variant.substrate) substrate.color.set(variant.substrate);
  };
  applyVariant();

  /** Khoảng cách để cả bo nằm gọn trong khung, kể cả khi đang tự xoay. */
  const fitDistance = () => {
    const tan = Math.tan(MathUtils.degToRad(FOV / 2));
    const horizontal = (Math.hypot(halfW, halfH) * 1.12) / (tan * camera.aspect);
    const vertical = (halfH * 1.6) / tan;
    return Math.max(horizontal, vertical);
  };

  let disposed = false;
  let dirty = true;
  let inView = true;
  let width = 0;
  let height = 0;
  let fit = 7;
  let boardRoot: Object3D | null = null;
  const parts: { obj: Object3D; y0: number; weight: number; dir: number }[] = [];
  let explodeT = 0;
  let explodeGoal = 0;
  let explodeValue = 0;
  let cameraMove: { t0: number; dur: number; from: Spherical; to: Spherical; fromTarget: Vector3; toTarget: Vector3 } | null = null;
  const tmp = new Vector3();
  const spherical = new Spherical();

  /** Khoảng cách của góc nhìn, lùi ra khi khung hẹp hơn tỉ lệ đã canh (config.viewAspect). */
  const viewDistance = (distance?: number) =>
    distance === undefined ? fit : distance * Math.max(1, (config.viewAspect ?? camera.aspect) / camera.aspect);

  const placeCamera = (view: string) => {
    const v = viewOf(view);
    spherical.set(viewDistance(v.distance), v.phi, v.theta);
    if (v.target) controls.target.set(v.target[0], v.target[1], v.target[2]);
    else controls.target.set(0, 0, 0);
    camera.position.setFromSpherical(spherical).add(controls.target);
    camera.lookAt(controls.target);
  };

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    const first = width === 0;
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const nextFit = fitDistance();
    // Bo dài (vd thanh LED 430 mm) cần mặt phẳng xa lùi theo, kẻo phần cuối bo bị cắt khi thu nhỏ hết cỡ.
    camera.far = Math.max(80, nextFit * 1.5 + Math.hypot(halfW, halfH) * 2.2);
    camera.updateProjectionMatrix();
    if (first) {
      fit = nextFit;
      placeCamera("hero");
    } else {
      // Giữ nguyên mức phóng to tương đối khi khung đổi kích thước (vd bật toàn màn hình).
      tmp.copy(camera.position).sub(controls.target).multiplyScalar(nextFit / fit);
      camera.position.copy(controls.target).add(tmp);
      fit = nextFit;
    }
    controls.maxDistance = fit * 1.5;
    dirty = true;
  };

  controls.addEventListener("start", () => {
    cameraMove = null;
    controls.autoRotate = false;
    canvas.style.cursor = "grabbing";
    opts.onInteract();
  });
  controls.addEventListener("end", () => {
    canvas.style.cursor = "grab";
  });
  controls.addEventListener("change", () => {
    // OrbitControls tự gọi update() ngay trong lúc xử lý con lăn / kéo, nên phải tự đánh dấu cần vẽ lại.
    dirty = true;
    // Không cho kéo bo trôi khỏi khung.
    controls.target.x = MathUtils.clamp(controls.target.x, -halfW, halfW);
    controls.target.y = MathUtils.clamp(controls.target.y, -0.4, 0.4);
    controls.target.z = MathUtils.clamp(controls.target.z, -halfH, halfH);
  });

  const build = (root: Object3D) => {
    const ledColor = config.powerLedColor ?? "#22ff66";
    const ledOn = new MeshStandardMaterial({ color: ledColor, emissive: ledColor, emissiveIntensity: 5, roughness: 0.4 });
    const old = new Set<Material>();
    const hsl = { h: 0, s: 0, l: 0 };

    // Vật liệu linh kiện từ KiCad thiếu metal / roughness -> đặt theo màu.
    const componentMaterial = (name: string, source: MeshStandardMaterial) => {
      const color = source.color ? source.color.clone() : new Color("#888888");
      color.getHSL(hsl);
      if (name === config.powerLed && hsl.h > 0.25 && hsl.h < 0.45) return ledOn;
      const material = new MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05 });
      if (name === "U4" && hsl.l > 0.95) {
        material.color.set("#b9bdc4");
        material.metalness = 1;
        material.roughness = 0.36;
      } else if (!/^C\d+$/.test(name) && hsl.s > 0.35 && hsl.h > 0.08 && hsl.h < 0.14 && hsl.l > 0.3) {
        material.metalness = 1;
        material.roughness = 0.3;
      } else if (config.whitePlastic && hsl.s < 0.25 && hsl.l > 0.9) {
        // Thân LED trắng là nhựa, không phải vỏ kim loại; ngả ấm một chút để không lẫn vào phủ hàn trắng.
        material.color.set("#e8e1cf");
        material.roughness = 0.45;
      } else if (hsl.s < 0.25 && hsl.l > 0.45) {
        material.metalness = 0.95;
        material.roughness = 0.34;
      } else if (hsl.l < 0.12) {
        material.roughness = 0.6;
      }
      return material;
    };

    // GLB tính bằng mét -> x100 để 1 đơn vị = 10 mm, bo nằm giữa gốc toạ độ.
    const outer = new Group();
    outer.scale.setScalar(100);
    const inner = new Group();
    inner.position.set(-config.center[0], -config.center[1], -config.center[2]);
    inner.add(root);
    outer.add(inner);
    scene.add(outer);
    outer.updateMatrixWorld(true);
    boardRoot = outer;

    // Mỗi lớp bo / linh kiện là một node con cùng cấp với SUBSTRATE, tên = ký hiệu trên sơ đồ (U4, J1, ...).
    const container = root.getObjectByName("SUBSTRATE")?.parent ?? root;
    const box = new Box3();
    for (const obj of container.children) {
      const name = obj.name;
      obj.traverse((o) => {
        const mesh = o as Mesh;
        if (!mesh.isMesh) return;
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => old.add(m));
        if (name.startsWith("CU_")) mesh.material = pad;
        else if (name.startsWith("MASK")) mesh.material = mask;
        else if (name.startsWith("SILK")) {
          mesh.material = silk;
          mesh.renderOrder = 1;
        } else if (name === "SUBSTRATE") mesh.material = substrate;
        else mesh.material = componentMaterial(name, mesh.material as MeshStandardMaterial);
      });
      if (!LAYER.test(name)) {
        box.setFromObject(obj);
        parts.push({ obj, y0: obj.position.y, weight: config.lift[name] ?? 0.35, dir: box.getCenter(tmp).y >= 0 ? 1 : -1 });
      }
    }
    old.forEach((m) => m.dispose());
    dirty = true;
  };

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.load(
    config.src,
    (gltf) => {
      if (disposed) {
        disposeTree(gltf.scene);
        return;
      }
      try {
        build(gltf.scene);
        opts.onReady();
      } catch (error) {
        opts.onError(error);
      }
    },
    (event) => {
      if (!disposed) opts.onProgress(event.lengthComputable && event.total > 0 ? event.loaded / event.total : null);
    },
    (error) => {
      if (!disposed) opts.onError(error);
    },
  );

  const placeHotspots = () => {
    for (const spot of config.hotspots) {
      const dir = spot.side === "top" ? 1 : -1;
      const weight = spot.part ? (config.lift[spot.part] ?? 0.35) : 0;
      tmp.set(spot.at[0], spot.at[1] + dir * explodeValue * weight * 0.75, spot.at[2]);
      // Chỉ hiện điểm nằm ở mặt đang quay về phía người xem.
      const facing = ((camera.position.y - tmp.y) * dir) / camera.position.distanceTo(tmp);
      tmp.project(camera);
      const x = (tmp.x * 0.5 + 0.5) * width;
      const y = (-tmp.y * 0.5 + 0.5) * height;
      const visible = boardRoot !== null && facing > 0.14 && tmp.z < 1 && x > 10 && x < width - 10 && y > 10 && y < height - 10;
      opts.onHotspot(spot.id, x, y, visible, width);
    }
  };

  const stepCamera = (now: number) => {
    if (!cameraMove) return false;
    const { t0, dur, from, to, fromTarget, toTarget } = cameraMove;
    const k = dur > 0 ? MathUtils.clamp((now - t0) / dur, 0, 1) : 1;
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    spherical.set(MathUtils.lerp(from.radius, to.radius, e), MathUtils.lerp(from.phi, to.phi, e), MathUtils.lerp(from.theta, to.theta, e));
    controls.target.lerpVectors(fromTarget, toTarget, e);
    camera.position.setFromSpherical(spherical).add(controls.target);
    camera.lookAt(controls.target);
    if (k >= 1) cameraMove = null;
    return true;
  };

  const stepExplode = (dt: number) => {
    if (explodeT === explodeGoal) return false;
    const step = opts.reducedMotion ? 1 : dt / 0.6;
    explodeT = explodeGoal > explodeT ? Math.min(explodeGoal, explodeT + step) : Math.max(explodeGoal, explodeT - step);
    explodeValue = MathUtils.smootherstep(explodeT, 0, 1);
    for (const p of parts) p.obj.position.y = p.y0 + p.dir * explodeValue * p.weight * 0.0075;
    return true;
  };

  let raf = 0;
  let last = performance.now();
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!inView || !width) return;
    const moving = stepCamera(now);
    const lifting = stepExplode(dt);
    // Đang chạy chuyển góc nhìn thì không cho OrbitControls chen quán tính vào.
    const orbiting = moving ? false : controls.update(dt);
    if (!(moving || lifting || orbiting || dirty)) return;
    dirty = false;
    renderer.render(scene, camera);
    placeHotspots();
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  const viewObserver = new IntersectionObserver((entries) => {
    inView = entries[entries.length - 1].isIntersecting;
    if (inView) dirty = true;
  });
  viewObserver.observe(host);
  resize();
  raf = requestAnimationFrame(tick);

  return {
    setView(view) {
      controls.autoRotate = false;
      // Xả quán tính còn lại của lần kéo trước.
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = true;
      const v = viewOf(view);
      const from = new Spherical().setFromVector3(tmp.copy(camera.position).sub(controls.target));
      const delta = v.theta - from.theta;
      const to = new Spherical(viewDistance(v.distance), v.phi, from.theta + Math.atan2(Math.sin(delta), Math.cos(delta)));
      const toTarget = v.target ? new Vector3(v.target[0], v.target[1], v.target[2]) : new Vector3();
      cameraMove = { t0: performance.now(), dur: opts.reducedMotion ? 0 : 850, from, to, fromTarget: controls.target.clone(), toTarget };
    },
    setVariant(id) {
      applyVariant(id);
      dirty = true;
    },
    setExplode(on) {
      explodeGoal = on ? 1 : 0;
    },
    setZoomEnabled(on) {
      controls.enableZoom = on;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      viewObserver.disconnect();
      controls.dispose();
      if (boardRoot) disposeTree(boardRoot);
      [pad, mask, silk, substrate].forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
