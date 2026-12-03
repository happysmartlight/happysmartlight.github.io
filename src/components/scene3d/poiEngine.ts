// Cảnh POI "vẽ hình bằng ánh sáng": gậy LED quay, mỗi LED đổi màu theo góc quay nên vệt sáng còn lưu trong mắt
// ghép lại thành một hình tròn. Chỉ nạp qua import() động trong PoiLightDemo.tsx.
//
// Cách mô phỏng: mỗi gậy giữ M bước quay gần nhất × NL LED (InstancedMesh). Bước j nằm ở góc −jΔ so với gậy,
// màu lấy từ bảng cực (BINS góc × NL LED) của ảnh tại góc thế giới của bước đó, mờ dần theo j.
// Δ = (tốc độ góc × thời gian lưu ảnh) / M: quay chậm thì vệt ngắn, quay nhanh thì kín vòng.
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  FogExp2,
  GridHelper,
  Group,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  Spherical,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { clamp, dotTexture, dust, lerp, makeBloom, makeRenderer, palette } from "./common";
import type { Quality } from "./support";

export type PoiImage = "logo" | "mandala" | "spiral";

export interface PoiEngineOptions {
  host: HTMLElement;
  quality: Quality;
  /** Có chuột: kéo để xoay góc nhìn. Màn cảm ứng: không bắt chạm (để vuốt trang), máy quay tự lắc nhẹ. */
  interactive: boolean;
  onReady(): void;
  onError(error: unknown): void;
}

export interface PoiEngine {
  setImage(id: PoiImage): void;
  setRpm(rpm: number): void;
  snapshot(type?: string, quality?: number): string;
  dispose(): void;
}

const R0 = 0.55;
const R1 = 4.3;
const BINS = 720;
/** Giây: thời gian vệt sáng còn lưu trong mắt (giá trị minh hoạ). */
const PERSIST = 0.32;
const FOV = 34;

export function createPoiEngine(opts: PoiEngineOptions): PoiEngine {
  const { host, quality } = opts;
  const NL = quality === "high" ? 48 : 40;
  const M = quality === "high" ? 160 : 110;
  const radii = Array.from({ length: NL }, (_, i) => lerp(R0, R1, i / (NL - 1)));

  const renderer = makeRenderer(quality);
  const canvas = renderer.domElement;
  canvas.style.opacity = "0";
  canvas.style.transition = "opacity .6s ease";
  if (opts.interactive) canvas.style.cursor = "grab";
  host.appendChild(canvas);

  const scene = new Scene();
  scene.fog = new FogExp2(0x020204, 0.025);
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 200);
  const composer: EffectComposer | null = quality === "high" ? makeBloom(renderer, scene, camera, 0.85, 0.45, 1.0) : null;
  const dot = dotTexture();
  const sky = dust(quality === "high" ? 500 : 260, [-22, 22, -10, 10, -25, 4], 0xa78bfa, 0.06, dot);
  scene.add(sky);
  scene.add(new HemisphereLight(0x8899ff, 0x110011, 0.6));
  const grid = new GridHelper(120, 120, 0x111a26, 0x111a26);
  grid.position.y = -6.2;
  (grid.material as Material).transparent = true;
  (grid.material as Material).opacity = 0.25;
  scene.add(grid);

  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const dotGeo = new PlaneGeometry(quality === "high" ? 0.19 : 0.23, quality === "high" ? 0.19 : 0.23);
  // Không bloom thì chấm sáng hơn một chút để vệt vẫn rực.
  const dotMat = new MeshBasicMaterial({ map: dot, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const stickMat = new MeshStandardMaterial({ color: "#0d0f14", roughness: 0.35, metalness: 0.6 });
  const knobMat = new MeshStandardMaterial({ color: "#1c1f27", roughness: 0.3, metalness: 0.8, emissive: "#ff2d95", emissiveIntensity: 0.25 });
  const stickGeo = new BoxGeometry(R1 - 0.2, 0.15, 0.1);
  const knobGeo = new SphereGeometry(0.26, 20, 14);
  geometries.push(dotGeo, stickGeo, knobGeo);
  materials.push(dotMat, stickMat, knobMat);

  interface Poi {
    g: Group;
    spin: Group;
    mesh: InstancedMesh;
    dir: number;
    theta: number;
  }
  function makePoi(dir: number): Poi {
    const g = new Group();
    scene.add(g);
    const spin = new Group();
    g.add(spin);
    const stick = new Mesh(stickGeo, stickMat);
    stick.position.x = (R1 + 0.2) / 2;
    stick.position.z = -0.08;
    spin.add(stick);
    g.add(new Mesh(knobGeo, knobMat));
    const mesh = new InstancedMesh(dotGeo, dotMat, NL * M);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(NL * M * 3), 3);
    mesh.frustumCulled = false;
    spin.add(mesh);
    return { g, spin, mesh, dir, theta: Math.random() * 6 };
  }
  const pois = [makePoi(1), makePoi(-1)];

  const m4 = new Matrix4();
  const weight = new Float32Array(NL * 3);
  let span = 0;
  function layout(next: number) {
    span = next;
    const d = span / M;
    // Gần trục quay, các chấm của vệt chồng lên nhau nhiều hơn → giảm sáng theo khoảng cách 2 chấm liền nhau.
    for (let i = 0; i < NL; i++) {
      const w = clamp((radii[i] * d) / 0.16, 0.06, 1);
      weight[i * 3] = weight[i * 3 + 1] = weight[i * 3 + 2] = w;
    }
    for (const p of pois) {
      for (let j = 0; j < M; j++) {
        const a = -p.dir * j * d;
        const c = Math.cos(a);
        const s = Math.sin(a);
        for (let i = 0; i < NL; i++) p.mesh.setMatrixAt(j * NL + i, m4.makeTranslation(radii[i] * c, radii[i] * s, 0));
      }
      p.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // ---- Ảnh mẫu → bảng màu theo (góc, LED). Ảnh đứng yên, gậy quay qua thì "vẽ" lại. ----
  const polar = new Float32Array(BINS * NL * 3);
  const images: Partial<Record<PoiImage, Float32Array>> = {};
  let current: PoiImage = "logo";
  let imgReady = false;
  const S = 256;
  function sample(draw: (x: CanvasRenderingContext2D) => void): Float32Array {
    const c = document.createElement("canvas");
    c.width = c.height = S;
    const x = c.getContext("2d", { willReadFrequently: true })!;
    x.fillStyle = "#000";
    x.fillRect(0, 0, S, S);
    draw(x);
    const data = x.getImageData(0, 0, S, S).data;
    const out = new Float32Array(BINS * NL * 3);
    for (let b = 0; b < BINS; b++) {
      const a = (b / BINS) * Math.PI * 2;
      for (let i = 0; i < NL; i++) {
        const r = (radii[i] / R1) * (S / 2 - 2);
        const px = Math.round(S / 2 + r * Math.cos(a));
        const py = Math.round(S / 2 - r * Math.sin(a));
        const o = (py * S + px) * 4;
        const q = (b * NL + i) * 3;
        // sRGB → tuyến tính để bloom và tone map ra đúng màu.
        out[q] = Math.pow(data[o] / 255, 2.2);
        out[q + 1] = Math.pow(data[o + 1] / 255, 2.2);
        out[q + 2] = Math.pow(data[o + 2] / 255, 2.2);
      }
    }
    return out;
  }
  function pattern(fn: (r: number, a: number) => number, hue: (r: number, a: number) => number) {
    return (x: CanvasRenderingContext2D) => {
      const id = x.createImageData(S, S);
      const c = new Color();
      for (let py = 0; py < S; py++)
        for (let px = 0; px < S; px++) {
          const dx = px - S / 2;
          const dy = py - S / 2;
          const r = Math.hypot(dx, dy) / (S / 2);
          const a = Math.atan2(dy, dx);
          const v = r > 1 ? 0 : fn(r, a);
          palette(hue(r, a), c);
          const o = (py * S + px) * 4;
          id.data[o] = c.r * 255 * v;
          id.data[o + 1] = c.g * 255 * v;
          id.data[o + 2] = c.b * 255 * v;
          id.data[o + 3] = 255;
        }
      x.putImageData(id, 0, 0);
    };
  }
  const builders: Record<PoiImage, () => Promise<Float32Array>> = {
    logo: async () => {
      const logo = await new Promise<HTMLImageElement | null>((res) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = () => res(null);
        im.src = "/logo_hsl.png";
      });
      return sample((x) => {
        const g = x.createLinearGradient(0, 0, S, S);
        g.addColorStop(0, "#ff2d95");
        g.addColorStop(0.5, "#a855f7");
        g.addColorStop(1, "#00e5ff");
        x.lineWidth = 12;
        x.strokeStyle = g;
        x.beginPath();
        x.arc(S / 2, S / 2, S / 2 - 9, 0, 7);
        x.stroke();
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          x.fillStyle = i % 2 ? "#00e5ff" : "#ff2d95";
          x.beginPath();
          x.arc(S / 2 + 98 * Math.cos(a), S / 2 + 98 * Math.sin(a), 4.5, 0, 7);
          x.fill();
        }
        if (logo) {
          const h = 128;
          const w = (h * logo.width) / logo.height;
          x.drawImage(logo, S / 2 - w / 2, S / 2 - h / 2, w, h);
        }
      });
    },
    mandala: async () =>
      sample(
        pattern(
          (r, a) => {
            const petal = Math.pow(Math.abs(Math.cos(a * 4 + r * 3)), 3) > r * 0.9 ? 1 : 0;
            const rings = 0.5 + 0.5 * Math.cos(r * 34);
            return Math.max(petal * 0.95, rings > 0.92 ? 0.8 : 0) * (r < 0.12 ? 0 : 1);
          },
          (r, a) => r * 1.1 + (a / (Math.PI * 2)) * 0.5,
        ),
      ),
    spiral: async () =>
      sample(
        pattern(
          (r, a) => {
            const arm = ((a / (Math.PI * 2)) * 3 + r * 2.2) % 1;
            return (arm < 0 ? arm + 1 : arm) < 0.42 ? 1 : 0;
          },
          (r, a) => a / (Math.PI * 2) + r * 0.3,
        ),
      ),
  };
  let disposed = false;
  async function show(id: PoiImage) {
    current = id;
    if (!images[id]) images[id] = await builders[id]();
    if (disposed || current !== id) return;
    polar.set(images[id]!);
    if (!imgReady) {
      imgReady = true;
      canvas.style.opacity = "1";
      opts.onReady();
    }
  }
  show("logo").catch((e) => !disposed && opts.onError(e));

  // ---- Máy quay: khung vừa 1 hoặc 2 gậy theo tỉ lệ khung ----
  const target = new Vector3(0, 0, 0);
  const sph = new Spherical(20, 1.48, 0.15);
  let controls: OrbitControls | null = null;
  let touched = false;
  if (opts.interactive) {
    import("three/addons/controls/OrbitControls.js")
      .then(({ OrbitControls }) => {
        if (disposed) return;
        const c = new OrbitControls(camera, canvas);
        c.enableZoom = false;
        c.enablePan = false;
        c.enableDamping = true;
        c.minPolarAngle = 1.05;
        c.maxPolarAngle = 2.0;
        c.minAzimuthAngle = -0.9;
        c.maxAzimuthAngle = 0.9;
        c.target.copy(target);
        c.addEventListener("start", () => {
          touched = true;
          canvas.style.cursor = "grabbing";
        });
        c.addEventListener("end", () => (canvas.style.cursor = "grab"));
        controls = c;
      })
      .catch(() => {});
  }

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
    const single = camera.aspect < 1.15;
    pois[1].g.visible = !single;
    if (single) {
      pois[0].g.position.set(0, 0, 0);
      pois[0].g.rotation.y = 0.12;
    } else {
      pois[0].g.position.set(-5.3, 0, 0);
      pois[0].g.rotation.y = 0.28;
      pois[1].g.position.set(5.3, 0, 0);
      pois[1].g.rotation.y = -0.28;
    }
    // Lùi máy quay vừa đủ để thấy trọn đĩa sáng (cộng lề 14%).
    const halfW = single ? R1 + 0.5 : 5.3 + R1 + 0.6;
    const halfH = R1 + 0.6;
    const t = Math.tan(((FOV / 2) * Math.PI) / 180);
    sph.radius = Math.max(halfH / t, halfW / (t * camera.aspect)) * 1.14;
    if (!touched) camera.position.setFromSpherical(sph).add(target);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  let visible = false;
  const io = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
  });
  io.observe(host);

  let rpm = 150;
  let clock = 0;
  function frame(dt: number) {
    const omega = (rpm / 60) * Math.PI * 2;
    const want = Math.min(Math.PI * 2 * 0.995, omega * PERSIST);
    if (Math.abs(want - span) > 1e-3) layout(want);
    const d = span / M;
    for (const p of pois) {
      if (!p.g.visible) continue;
      p.theta += omega * dt;
      p.spin.rotation.z = p.dir * p.theta;
      const arr = p.mesh.instanceColor!.array as Float32Array;
      for (let j = 0; j < M; j++) {
        const aw = p.dir * (p.theta - j * d);
        const bin = ((Math.floor((aw / (Math.PI * 2)) * BINS) % BINS) + BINS) % BINS;
        const fade = imgReady ? (0.16 + 0.84 * Math.pow(1 - j / M, 1.4)) * (composer ? 1.9 : 2.3) : 0;
        const src = bin * NL * 3;
        const dst = j * NL * 3;
        for (let q = 0; q < NL * 3; q++) arr[dst + q] = polar[src + q] * fade * weight[q];
      }
      p.mesh.instanceColor!.needsUpdate = true;
    }
    if (!touched) {
      // Chưa ai kéo: máy quay lắc nhẹ hai bên để thấy đây là không gian 3D.
      sph.theta = 0.15 + Math.sin(clock * 0.25) * 0.45;
      sph.phi = 1.48 + Math.sin(clock * 0.17) * 0.08;
      camera.position.setFromSpherical(sph).add(target);
      camera.lookAt(target);
    }
    controls?.update(dt);
    sky.rotation.y = clock * 0.01;
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  let raf = 0;
  let last = performance.now();
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    // Mốc của requestAnimationFrame có thể sớm hơn performance.now() lúc tạo engine: không để dt âm.
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (!visible || document.hidden || !W) return;
    clock += dt;
    frame(dt);
  };
  raf = requestAnimationFrame(tick);

  return {
    setImage(id) {
      show(id).catch(() => {});
    },
    setRpm(v) {
      rpm = clamp(v, 10, 400);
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
      controls?.dispose();
      composer?.dispose();
      pois.forEach((p) => p.mesh.dispose());
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      grid.geometry.dispose();
      (grid.material as Material).dispose();
      sky.geometry.dispose();
      (sky.material as Material).dispose();
      dot.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
