// Nền 3D chung cho nửa dưới trang chủ (Tải ứng dụng, Phân phối, Vì sao chọn, Báo giá, Đối tác): sàn lưới LED rộng nhìn
// về chân trời (đường kẻ dọc + ngang dựng bằng điểm LED), mặt sàn gợn sóng chậm, xung sáng chạy dọc vài cột về phía
// người xem, một hàng sáng quét ngang như dải LED.
// Vị trí cuộn trong vùng nền (Backdrop3D.tsx) đẩy máy quay tiến dần trên sàn và đổi dần tông màu theo từng phần.
// Chỉ là nền: mờ, chậm, không nhận chuột; vẽ tối đa ~30 khung/giây. Chỉ nạp qua import() động trong Backdrop3D.tsx.
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, FogExp2, PerspectiveCamera, Points, Scene, type Material } from "three";
import { clamp, dotTexture, dust, ledPointsMaterial, makeRenderer, palette, setLedScale } from "./common";
import type { Quality } from "./support";

export interface BackdropEngineOptions {
  /** Khung chứa canvas (khung dính h-svh trong Backdrop3D.tsx). */
  host: HTMLElement;
  /** Vùng bao các phần có nền này: vị trí cuộn trong vùng này đẩy máy quay. */
  section: HTMLElement;
  quality: Quality;
  onReady(): void;
  onError(error: unknown): void;
}

export interface BackdropEngine {
  dispose(): void;
}

export function createBackdropEngine(opts: BackdropEngineOptions): BackdropEngine {
  const { host, section } = opts;
  const renderer = makeRenderer("low");
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  const canvas = renderer.domElement;
  canvas.style.opacity = "0";
  canvas.style.transition = "opacity 1.2s ease";
  canvas.style.pointerEvents = "none";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const scene = new Scene();
  scene.fog = new FogExp2(0x020204, 0.045);
  const camera = new PerspectiveCamera(50, 1, 0.1, 120);

  // ---- Sàn LED: các đường kẻ dọc (cột) và ngang (hàng) dựng bằng điểm LED; toạ độ z lặp vòng quanh máy quay
  // nên sàn dài vô tận khi máy quay tiến. Cột: kind 0, hàng: kind 1. ----
  const high = opts.quality === "high";
  const WIDTH = 100;
  const DEPTH = 64;
  const COL_GAP = high ? 2 : 2.5;
  const ROW_GAP = high ? 2 : 2.56;
  const COLS = Math.round(WIDTH / COL_GAP) + 1;
  const ROWS = Math.round(DEPTH / ROW_GAP);
  const PER_COL = high ? 160 : 128;
  const PER_ROW = high ? 200 : 160;
  const n = COLS * PER_COL + ROWS * PER_ROW;
  const baseX = new Float32Array(n);
  const baseZ = new Float32Array(n);
  const lane = new Float32Array(n); // > 0: cột có xung sáng chạy (giá trị = pha), 0: không
  let k = 0;
  for (let c = 0; c < COLS; c++) {
    const x = -WIDTH / 2 + c * COL_GAP;
    const phase = c % 3 === 1 ? 1 + ((c * 7.31) % 24) : 0;
    for (let j = 0; j < PER_COL; j++, k++) {
      baseX[k] = x;
      baseZ[k] = (j * DEPTH) / PER_COL;
      lane[k] = phase;
    }
  }
  const ROW0 = k;
  for (let r = 0; r < ROWS; r++) {
    for (let j = 0; j < PER_ROW; j++, k++) {
      baseX[k] = -WIDTH / 2 + (j * WIDTH) / (PER_ROW - 1);
      baseZ[k] = r * ROW_GAP;
    }
  }
  const geo = new BufferGeometry();
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const size = new Float32Array(n).fill(0.07);
  geo.setAttribute("position", new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage));
  geo.setAttribute("aColor", new BufferAttribute(col, 3).setUsage(DynamicDrawUsage));
  geo.setAttribute("size", new BufferAttribute(size, 1).setUsage(DynamicDrawUsage));
  const mat = ledPointsMaterial();
  const floor = new Points(geo, mat);
  floor.frustumCulled = false;
  scene.add(floor);
  const dot = dotTexture();
  const sky = dust(opts.quality === "high" ? 300 : 160, [-40, 40, 2, 18, -70, -20], 0x7fb8ff, 0.09, dot);
  scene.add(sky);

  let scrollP = 0;
  let smoothP = -1;
  const onScroll = () => {
    const total = section.offsetHeight - host.clientHeight;
    scrollP = total > 0 ? clamp(-section.getBoundingClientRect().top / total) : 0;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  let W = 0;
  let H = 0;
  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    setLedScale(mat, renderer, camera, H, 0.35);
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
  let clock = 0;
  let last = performance.now();
  let acc = 0;
  let shown = false;

  function frame(dt: number) {
    const t = clock;
    if (smoothP < 0) smoothP = scrollP;
    smoothP += (scrollP - smoothP) * (1 - Math.exp(-dt * 4));
    // Máy quay tiến trên sàn theo cuộn (+ trôi chậm theo thời gian), nhìn chếch xuống về chân trời.
    const camZ = -smoothP * 40 - t * 0.4;
    camera.position.set(Math.sin(t * 0.05) * 1.5, 2.6 + 0.4 * Math.sin(smoothP * Math.PI), camZ);
    camera.lookAt(camera.position.x * 0.5, 0, camZ - 14);
    // Tông màu đổi dần theo phần: xanh → tím → hồng.
    const hue = 0.5 + smoothP * 0.5;
    // Hàng sáng quét chạy về phía người xem, cứ 22 đơn vị một hàng.
    const scan = t * 2.2;
    for (let i = 0; i < n; i++) {
      const x = baseX[i];
      const zr = (((baseZ[i] - camZ - 4) % DEPTH) + DEPTH) % DEPTH;
      const z = camZ + 4 - zr;
      const wave = Math.sin(x * 0.12 + t * 0.45) * Math.cos(z * 0.14 - t * 0.3);
      pos[i * 3] = x;
      pos[i * 3 + 1] = -0.6 + 0.55 * wave;
      pos[i * 3 + 2] = z;
      // Màu ra màn hình qua mã hoá sRGB (nén tương phản): nền phải rất thấp thì xung mới nổi hẳn lên.
      let v = i < ROW0 ? 0.07 : 0.05;
      v += 0.05 * Math.max(0, wave);
      // Xung sáng: đầu xung to và sáng, đuôi kéo dài ~4 đơn vị về phía chân trời.
      let pulse = 0;
      const ph = lane[i];
      if (ph > 0) {
        const d = (((ph + t * 7 - z) % 24) + 24) % 24;
        pulse = Math.exp(-d * 0.28);
        v += 2.6 * pulse;
      }
      size[i] = 0.07 + 0.13 * pulse;
      const sd = (((scan - z) % 22) + 22) % 22;
      v += 0.9 * Math.exp(-sd * 1.6);
      // Mờ dần về hai mép sàn.
      const ax = Math.abs(x);
      if (ax > 34) v *= Math.max(0, 1 - (ax - 34) / 16);
      palette(hue + x * 0.005 + wave * 0.04, tmp).multiplyScalar(v);
      col[i * 3] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aColor.needsUpdate = true;
    geo.attributes.size.needsUpdate = true;
    sky.rotation.y = t * 0.004;
    renderer.render(scene, camera);
  }


  let raf = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = clamp((now - last) / 1000, 0, 0.1);
    last = now;
    if (!visible || document.hidden || !W) return;
    // Nền: tối đa ~30 khung/giây là đủ, nhường máy cho phần chữ / form.
    acc += dt;
    if (acc < 1 / 31) return;
    const step = acc;
    acc = 0;
    clock += step;
    try {
      frame(step);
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
  };
  raf = requestAnimationFrame(tick);

  return {
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      geo.dispose();
      mat.dispose();
      sky.geometry.dispose();
      (sky.material as Material).dispose();
      dot.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
