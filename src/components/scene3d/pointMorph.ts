// Khung chung cho các cảnh "điểm sáng biến hình" chạy theo cuộn (Giới thiệu, Ứng dụng): đúng 8.192 điểm LED (= số LED
// tối đa của một mạch HSL 4X) xếp thành từng hình; vị trí cuộn trong khung dính (stage.ts) quyết định đang ở hình nào,
// giữa hai hình thì từng điểm bay từ hình cũ sang hình mới (trễ theo khoảng cách tới tâm hình mới, cuộn ngược thì bay
// ngược). Máy quay trộn góc nhìn của hai hình kề nhau, lùi đủ xa cho hình vừa phần màn hình trống và dời khung chiếu
// vào giữa phần đó. Chỉ engine (nạp bằng import() động) dùng file này.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  FogExp2,
  GridHelper,
  PerspectiveCamera,
  Points,
  Scene,
  Spherical,
  Vector3,
  type Material,
} from "three";
import type { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { clamp, dotTexture, dust, ledPointsMaterial, lerp, makeBloom, makeRenderer, setLedScale, smooth } from "./common";
import { createStage, type Box, type StageOverlays } from "./stage";
import type { Quality } from "./support";

/** Số điểm sáng của mỗi hình: 128 × 64 = 8.192 = số LED tối đa của một mạch HSL 4X (4 cổng × 2.048). */
export const MORPH_N = 8192;
const N = MORPH_N;

export type V3 = readonly [number, number, number];
export interface Cam {
  target: V3;
  /** Nửa bề ngang (đơn vị cảnh) của hình khi nhìn từ góc này: phải nằm trọn trong khung. */
  fit: number;
  /** Nửa chiều cao, nếu thấp hơn fit (hình dẹt: chip nhìn chéo, ma trận 2:1). Khung ngang thì hình được to hơn. */
  fitY?: number;
  phi: number;
  theta: number;
}
export interface Form {
  size: Float32Array;
  /** 0..1: thứ tự điểm về chỗ khi bay sang hình này (gần tâm về trước). */
  delay: Float32Array;
  cam: Cam;
  /** Ghi vị trí (P) và màu (C) của cả N điểm tại thời điểm t. */
  update(t: number, P: Float32Array, C: Float32Array): void;
}

/** Ngẫu nhiên có hạt giống: hình dựng ra giống hệt mỗi lần (ảnh chờ khớp cảnh 3D). */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Builder {
  pos: number[] = [];
  size: number[] = [];
  kind: number[] = [];
  a: number[] = [];
  b: number[] = [];
  get n() {
    return this.size.length;
  }
  add(x: number, y: number, z: number, s: number, k: number, a = 0, b = 0) {
    this.pos.push(x, y, z);
    this.size.push(s);
    this.kind.push(k);
    this.a.push(a);
    this.b.push(b);
  }
}

export function finish(bd: Builder, cam: Cam, seed: number, make: (base: Float32Array, kind: Uint8Array, a: Float32Array, b: Float32Array) => Form["update"]): Form {
  if (bd.n !== N) throw new Error(`pointMorph: ${bd.n} điểm, cần ${N}`);
  const base = Float32Array.from(bd.pos);
  const update = make(base, Uint8Array.from(bd.kind), Float32Array.from(bd.a), Float32Array.from(bd.b));
  // Thứ tự về chỗ: theo khoảng cách tới tâm (vị trí lúc t = 0), trộn thêm chút ngẫu nhiên cho tự nhiên.
  const P = new Float32Array(N * 3);
  update(0, P, new Float32Array(N * 3));
  const r = rng(seed);
  const dist = new Float32Array(N);
  let max = 1e-6;
  for (let i = 0; i < N; i++) {
    dist[i] = Math.hypot(P[i * 3] - cam.target[0], P[i * 3 + 1] - cam.target[1], P[i * 3 + 2] - cam.target[2]);
    max = Math.max(max, dist[i]);
  }
  const delay = new Float32Array(N);
  for (let i = 0; i < N; i++) delay[i] = 0.75 * (dist[i] / max) + 0.25 * r();
  return { size: Float32Array.from(bd.size), delay, cam, update };
}

export const TAU = Math.PI * 2;
export const GOLDEN = Math.PI * (3 - Math.sqrt(5));
export const AMBER = new Color("#f59e0b");
export const EMERALD = new Color("#10b981");
export const TEAL = new Color("#2dd4bf");
export const MINT = new Color("#6ee7b7");
export const GOLD = new Color("#f3cf74");
export const write = (C: Float32Array, i: number, c: Color) => {
  C[i * 3] = c.r;
  C[i * 3 + 1] = c.g;
  C[i * 3 + 2] = c.b;
};
export const writeRGB = (C: Float32Array, i: number, r: number, g: number, b: number) => {
  C[i * 3] = r;
  C[i * 3 + 1] = g;
  C[i * 3 + 2] = b;
};
/** Điểm trên mặt cầu Fibonacci (rải đều), chỉ số i trong n. */
export const fib = (i: number, n: number, R: number): [number, number, number] => {
  const y = 1 - ((i + 0.5) / n) * 2;
  const rr = Math.sqrt(1 - y * y);
  const a = i * GOLDEN;
  return [Math.cos(a) * rr * R, y * R, Math.sin(a) * rr * R];
};

/** Xấp xỉ phân bố chuẩn (tổng 4 số ngẫu nhiên đều), độ lệch chuẩn ~1. */
export const gauss = (r: () => number) => (r() + r() + r() + r() - 2) / 0.577;

export interface MorphEngineOptions {
  /** Khung chứa canvas (khung dính full màn hình của component). */
  host: HTMLElement;
  /** Phần cuộn bao ngoài khung dính: vị trí cuộn trong phần này quyết định hình đang xem. */
  section: HTMLElement;
  quality: Quality;
  /** Có chuột: cảnh nghiêng nhẹ theo chuột. Màn cảm ứng: máy quay tự trôi chậm. */
  interactive: boolean;
  overlays: StageOverlays;
  /** Thẻ đang hiện (0..số mốc - 1), -1 khi đang ở tiêu đề mở đầu / giữa hai thẻ. */
  onStep(step: number): void;
  onReady(): void;
  onError(error: unknown): void;
}

export interface MorphEngine {
  /** Ép vị trí cuộn (chụp ảnh chờ); null = theo cuộn thật. centered: đặt hình giữa khung, không chừa chỗ chữ. */
  preview(p: number | null, centered?: boolean): void;
  snapshot(type?: string, quality?: number): string;
  dispose(): void;
}

export interface MorphScene {
  /** Dựng các hình. intro = true: hình 0 là hình riêng của tiêu đề mở đầu, hình 1.. ứng với mốc 1..; false: tiêu đề mở
   *  đầu dùng luôn hình của mốc 1. */
  forms(): Form[];
  intro: boolean;
  stops: readonly number[];
  hold: number;
  introEnd: number;
  /** Màu sương mù (cũng là màu nền xa). */
  fog?: number;
}

export function createMorphEngine(opts: MorphEngineOptions, sceneDef: MorphScene): MorphEngine {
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
  scene.fog = new FogExp2(sceneDef.fog ?? 0x020204, 0.035);
  const camera = new PerspectiveCamera(34, 1, 0.1, 200);
  let composer: EffectComposer | null = quality === "high" ? makeBloom(renderer, scene, camera, 0.95, 0.5, 1.0) : null;

  const dot = dotTexture();
  const sky = dust(quality === "high" ? 420 : 220, [-26, 26, -12, 12, -30, -6], 0x7fb8ff, 0.07, dot);
  scene.add(sky);
  const grid = new GridHelper(90, 90, 0x1c2636, 0x16202e);
  grid.position.y = -4.4;
  (grid.material as Material).transparent = true;
  (grid.material as Material).opacity = 0.22;
  scene.add(grid);

  let forms: Form[];
  try {
    forms = sceneDef.forms();
  } catch (error) {
    // Lỗi dựng hình: trả về một engine rỗng, component tự quay về bản tĩnh.
    queueMicrotask(() => opts.onError(error));
    canvas.remove();
    renderer.dispose();
    dot.dispose();
    return { preview() {}, snapshot: () => "", dispose() {} };
  }
  const LAST = forms.length - 1;

  const geo = new BufferGeometry();
  const posAttr = new BufferAttribute(new Float32Array(N * 3), 3).setUsage(DynamicDrawUsage);
  const colAttr = new BufferAttribute(new Float32Array(N * 3), 3).setUsage(DynamicDrawUsage);
  const sizeAttr = new BufferAttribute(new Float32Array(N), 1).setUsage(DynamicDrawUsage);
  geo.setAttribute("position", posAttr);
  geo.setAttribute("aColor", colAttr);
  geo.setAttribute("size", sizeAttr);
  const mat = ledPointsMaterial();
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  // ---- Bay giữa hai hình theo vị trí cuộn ----
  const P = posAttr.array as Float32Array;
  const C = colAttr.array as Float32Array;
  const S = sizeAttr.array as Float32Array;
  const PA = new Float32Array(N * 3);
  const CA = new Float32Array(N * 3);
  const PB = new Float32Array(N * 3);
  const CB = new Float32Array(N * 3);
  const dirs = new Float32Array(N * 3);
  {
    const r = rng(7);
    for (let i = 0; i < N; i++) {
      const [x, y, z] = fib(Math.floor(r() * N), N, 1);
      dirs[i * 3] = x;
      dirs[i * 3 + 1] = y;
      dirs[i * 3 + 2] = z;
    }
  }
  /** Phần đoạn bay dành cho độ trễ: điểm gần tâm hình mới về chỗ trước, điểm xa về sau. */
  const SPREAD = 0.45;
  let sizeK = 1;

  // ---- Vị trí cuộn, chữ trên khung, phần màn hình trống (stage.ts) ----
  const stage = createStage({
    host,
    section,
    overlays,
    stops: sceneDef.stops,
    hold: sceneDef.hold,
    introEnd: sceneDef.introEnd,
    onStep: (s) => opts.onStep(s),
  });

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
    // Màn nhỏ (điện thoại) thì điểm to hơn một chút cho khỏi lấm tấm; không bloom thì quầng rộng hơn.
    setLedScale(mat, renderer, camera, H, composer ? 0.18 : 0.3);
    sizeK = clamp(520 / Math.min(W, H), 1, 1.45) * (composer ? 1 : 1.1);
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

  const sph = new Spherical();
  const camTarget = new Vector3();
  const free: Box = { x0: 0, y0: 0, x1: 1, y1: 1 };
  let clock = 0;
  let last = performance.now();
  let shown = false;
  let probeFrames = 0;
  let probeTime = 0;

  function frame() {
    const t = clock;
    // Vị trí trên chuỗi hình (có hình mở đầu: 0 mở đầu → 1 mốc 1 → ...; không có: 0 = mốc 1).
    const s = clamp((sceneDef.intro ? 1 - stage.intro : 0) + stage.f, 0, LAST);
    const i0 = Math.min(LAST, Math.floor(s));
    const i1 = Math.min(LAST, i0 + 1);
    const u = i0 === i1 ? 0 : s - i0;
    const A = forms[i0];
    const B = forms[i1];
    if (u < 1e-3 || u > 1 - 1e-3) {
      const F = u < 0.5 ? A : B;
      F.update(t, P, C);
      for (let i = 0; i < N; i++) S[i] = F.size[i] * sizeK;
    } else {
      A.update(t, PA, CA);
      B.update(t, PB, CB);
      const d = B.delay;
      for (let i = 0; i < N; i++) {
        const k = smooth((u - d[i] * SPREAD) / (1 - SPREAD));
        const sw = Math.sin(Math.PI * k);
        const i3 = i * 3;
        let x = lerp(PA[i3], PB[i3], k) + dirs[i3] * 1.5 * sw;
        const y = lerp(PA[i3 + 1], PB[i3 + 1], k) + dirs[i3 + 1] * 1.5 * sw;
        let z = lerp(PA[i3 + 2], PB[i3 + 2], k) + dirs[i3 + 2] * 1.5 * sw;
        // Xoáy quanh trục đứng giữa đường bay.
        const ang = 0.9 * sw;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const xr = x * ca - z * sa;
        z = x * sa + z * ca;
        x = xr;
        P[i3] = x;
        P[i3 + 1] = y;
        P[i3 + 2] = z;
        const glow = 1 + 0.7 * sw;
        C[i3] = lerp(CA[i3], CB[i3], k) * glow;
        C[i3 + 1] = lerp(CA[i3 + 1], CB[i3 + 1], k) * glow;
        C[i3 + 2] = lerp(CA[i3 + 2], CB[i3 + 2], k) * glow;
        S[i] = lerp(A.size[i], B.size[i], k) * sizeK * (1 + 0.35 * sw);
      }
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;

    // Máy quay: trộn góc nhìn của hai hình kề nhau, lùi ra một chút giữa đường bay.
    const ca = A.cam;
    const cb = B.cam;
    camTarget.set(lerp(ca.target[0], cb.target[0], u), lerp(ca.target[1], cb.target[1], u), lerp(ca.target[2], cb.target[2], u));
    const fit = lerp(ca.fit, cb.fit, u);
    const fitY = lerp(ca.fitY ?? ca.fit, cb.fitY ?? cb.fit, u);
    if (opts.interactive) {
      mouse.sx += (mouse.x - mouse.sx) * 0.05;
      mouse.sy += (mouse.y - mouse.sy) * 0.05;
    }
    // Lùi đủ xa để nửa bề ngang (fit) / nửa chiều cao (fitY) của hình vừa phần màn hình trống.
    stage.free(free);
    const fw = Math.max(40, free.x1 - free.x0);
    const fh = Math.max(40, free.y1 - free.y0);
    const tanV = Math.tan(((camera.fov / 2) * Math.PI) / 180);
    const dist = (Math.max((fit * 1.12 * H) / (tanV * fw), (fitY * 1.15 * H) / (tanV * fh)) + fit * 0.35) * (1 + 0.14 * Math.sin(Math.PI * u));
    sph.set(
      dist,
      lerp(ca.phi, cb.phi, u) + 0.05 * Math.sin(t * 0.17) + mouse.sy * 0.08,
      lerp(ca.theta, cb.theta, u) + 0.2 * Math.sin(t * 0.21) + mouse.sx * 0.22,
    );
    camera.position.setFromSpherical(sph).add(camTarget);
    camera.lookAt(camTarget);
    // Dời khung chiếu để tâm hình rơi vào giữa phần trống.
    camera.setViewOffset(W, H, W / 2 - (free.x0 + free.x1) / 2, H / 2 - (free.y0 + free.y1) / 2, W, H);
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
    clock += dt;
    try {
      stage.update(dt);
      frame();
    } catch (error) {
      cancelAnimationFrame(raf);
      opts.onError(error);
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
      frame();
      return canvas.toDataURL(type, q);
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      stage.dispose();
      window.removeEventListener("pointermove", onPointer);
      composer?.dispose();
      geo.dispose();
      mat.dispose();
      sky.geometry.dispose();
      (sky.material as Material).dispose();
      grid.geometry.dispose();
      (grid.material as Material).dispose();
      dot.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
